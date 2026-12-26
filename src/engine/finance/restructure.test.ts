import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { hashGame, runQuery } from '../sim/queries';
import { newGame } from '../testkit';
import { REPAY, repayLoan } from './commands';
import { debtLimit, expectedIncome, monthlyFinance } from './finance';
import { L } from './ledger';
import { LONG_PLAN, LONG_PLANS, longDebtAhead, longDebtDue, longDebtLoad } from './longDebt';
import { aiRestructure, planBlock, planBudget, planFee, restructureDebt, userPlanBlock } from './restructure';

const F = BALANCE.finance;
const E = 100_000_000;

function reason(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as EngineError).params?.reason;
  }
  return null;
}

/** Kullanıcının kulübü, gelirinin `share` katı uzun vadeli borçla ve dolu kasayla. */
function debtor(share = 1): { g: GameState; club: GameState['clubs'][number]; e: number } {
  const g = newGame('yapilandirma');
  const club = g.clubs[g.user.clubId]!;
  const e = expectedIncome(g, club);
  club.fin.debt = 0;
  club.fin.longDebt = Math.round(e * share);
  club.fin.balance = Math.round(e);
  club.fin.stress = 0;
  return { g, club, e };
}

describe('borç planları', () => {
  it('uzun vadede yıllık ödeme düşer, on yılda ödenen faiz ve kalan borç artar; kısada tersi. Hiçbir plan paketteki borcu büyütmez', () => {
    for (const share of [0.3, 1, 2, 3.4]) {
      const debt = Math.round(E * share);
      const [standard, long, short] = [LONG_PLAN.standard, LONG_PLAN.long, LONG_PLAN.short].map((plan) => ({ year: longDebtLoad(debt, E, plan), ...longDebtAhead(debt, E, plan) }));
      expect(long!.year).toBeLessThan(standard!.year);
      expect(short!.year).toBeGreaterThan(standard!.year);
      expect(long!.interest).toBeGreaterThan(standard!.interest);
      expect(short!.interest).toBeLessThan(standard!.interest);
      expect(long!.left).toBeGreaterThan(standard!.left);
      expect(short!.left).toBeLessThan(standard!.left);
      for (const plan of [0, 1, 2]) expect(longDebtDue(debt, E, plan).added).toBe(0);
    }
    expect(LONG_PLANS).toHaveLength(3);
  });

  it('on yıllık hesap ay ay ödemeyle aynıdır; o süreden önce biten borçta kalan 0', () => {
    let debt = 80_000_000;
    let interest = 0;
    for (let month = 0; month < 120; month++) {
      const due = longDebtDue(debt, E, LONG_PLAN.short);
      interest += due.interest;
      debt += due.added - due.principal;
    }
    expect(longDebtAhead(80_000_000, E, LONG_PLAN.short)).toEqual({ interest, principal: 80_000_000 - debt, left: debt });
    expect(longDebtAhead(2_000_000, E, LONG_PLAN.short)).toMatchObject({ principal: 2_000_000, left: 0 });
    expect(longDebtAhead(0, E, 0)).toEqual({ interest: 0, principal: 0, left: 0 });
  });
});

describe('yapılandırma', () => {
  it('borç silinmez, para gelmez: yalnız plan değişir ve masraf kasadan çıkar; aylık ödeme yeni plandandır', () => {
    const { g, club, e } = debtor();
    const debt = club.fin.longDebt;
    const balance = club.fin.balance;
    const fee = planFee(club);
    const limit = debtLimit(g, club);
    expect(fee).toBe(Math.round(debt * F.longPlanFee));
    restructureDebt(g, LONG_PLAN.long);
    expect(club.fin).toMatchObject({ longDebt: debt, longPlan: LONG_PLAN.long, planSeason: g.season, balance: balance - fee });
    expect(club.fin.ledger[L.otherOut]).toBe(fee);
    // Yıllık ödeme düştüğü için banka kredisi odası daralmaz.
    expect(debtLimit(g, club)).toBeGreaterThanOrEqual(limit);
    expect(stateProblems(g)).toEqual([]);
    const due = longDebtDue(debt, e, LONG_PLAN.long);
    monthlyFinance(g);
    expect(club.fin.longDebt).toBe(debt - due.principal);
  });

  it('sezonda bir kez; borçsuz, aynı plan, masrafa yetmeyen kasa ve geçersiz plan reddedilir', () => {
    const { g, club } = debtor();
    expect(reason(() => restructureDebt(g, 9))).toBe('planSame');
    expect(reason(() => restructureDebt(g, LONG_PLAN.standard))).toBe('planSame');
    const balance = club.fin.balance;
    club.fin.balance = planFee(club) - 1;
    expect(reason(() => restructureDebt(g, LONG_PLAN.long))).toBe('cash');
    club.fin.balance = balance;
    restructureDebt(g, LONG_PLAN.short);
    expect(reason(() => restructureDebt(g, LONG_PLAN.long))).toBe('planSeason');
    g.season++;
    expect(reason(() => restructureDebt(g, LONG_PLAN.long))).toBe(null);
    club.fin.longDebt = 0;
    g.season++;
    expect(reason(() => restructureDebt(g, LONG_PLAN.standard))).toBe('noDebt');
  });

  it('yıllık ödemeyi artıran geçiş farkı bu sezonun transfer bütçesinden düşer; düşüren geçiş bütçeyi büyütmez', () => {
    const { g, club, e } = debtor();
    const load = (plan: number) => longDebtLoad(club.fin.longDebt, e, plan);
    club.fin.transferBudget = Math.round(e);
    expect(planBudget(g, club, LONG_PLAN.long)).toBe(0);
    restructureDebt(g, LONG_PLAN.long);
    expect(club.fin.transferBudget).toBe(Math.round(e));
    // Yeni sezona uzun vadenin bütçesiyle girip hemen kısa vadeye dönmek bütçe kazandırmaz.
    g.season++;
    const more = planBudget(g, club, LONG_PLAN.short);
    expect(more).toBe(Math.round(load(LONG_PLAN.short) - load(LONG_PLAN.long)));
    expect(more).toBeGreaterThan(0);
    restructureDebt(g, LONG_PLAN.short);
    expect(club.fin.transferBudget).toBe(Math.round(e) - more);
    // Bütçesini harcayan kulüp farkı ödemeden dönemez: geçiş gelecek sezona kalır, bütçe eksiye düşmez.
    club.fin.longPlan = LONG_PLAN.long;
    g.season++;
    club.fin.transferBudget = planBudget(g, club, LONG_PLAN.short) - 1;
    expect(userPlanBlock(g, club, LONG_PLAN.short)).toBe('planBudget');
    expect(runQuery(g, 'finance').plans[LONG_PLAN.short]!.block).toBe('planBudget');
    const hash = hashGame(g);
    expect(reason(() => restructureDebt(g, LONG_PLAN.short))).toBe('planBudget');
    expect(hashGame(g)).toBe(hash);
    club.fin.transferBudget += 1;
    restructureDebt(g, LONG_PLAN.short);
    expect(club.fin.transferBudget).toBe(0);
    expect(stateProblems(g)).toEqual([]);
  });

  it('banka: baskıda kısaltmaz; krizde kasası ekside ya da kredisi yüksek kulübün vadesini uzatmaz, değilse uzatır', () => {
    const { g, club } = debtor();
    club.fin.stress = 1;
    expect(planBlock(g, club, LONG_PLAN.short)).toBe('planRefused');
    expect(planBlock(g, club, LONG_PLAN.long)).toBe(null);
    club.fin.stress = 2;
    expect(planBlock(g, club, LONG_PLAN.long)).toBe(null);
    club.fin.debt = Math.round(debtLimit(g, club) * (F.longPlanLoan + 0.1));
    expect(planBlock(g, club, LONG_PLAN.long)).toBe('planRefused');
    club.fin.debt = 0;
    club.fin.balance = -1;
    expect(planBlock(g, club, LONG_PLAN.long)).toBe('planRefused');
  });

  it('YZ kulübü aynı kuralla: baskıda uzatır, düzelince bekleyip olağan vadeye döner; borçsuz ve sağlam kulüp dokunmaz', () => {
    const { g, club } = debtor();
    aiRestructure(g, club);
    expect(club.fin.longPlan).toBe(LONG_PLAN.standard);
    club.fin.stress = 1;
    aiRestructure(g, club);
    expect(club.fin).toMatchObject({ longPlan: LONG_PLAN.long, planSeason: g.season });
    const after = club.fin.balance;
    aiRestructure(g, club);
    expect(club.fin.balance).toBe(after);
    club.fin.stress = 0;
    g.season++;
    aiRestructure(g, club);
    expect(club.fin.longPlan).toBe(LONG_PLAN.long);
    g.season += F.longPlanBack;
    aiRestructure(g, club);
    expect(club.fin.longPlan).toBe(LONG_PLAN.standard);
    club.fin.longDebt = 0;
    club.fin.stress = 2;
    const free = hashGame(g);
    aiRestructure(g, club);
    expect(hashGame(g)).toBe(free);
  });
});

describe('erken ödeme', () => {
  it('hedef seçilir: önce kredi, yalnız kredi, yalnız uzun vadeli borç; borçtan fazlası alınmaz', () => {
    const pay = (target?: number) => {
      const { g, club } = debtor(0.1);
      club.fin.debt = 1_000_000;
      const long = club.fin.longDebt;
      repayLoan(g, 3_000_000, target);
      return { loan: 1_000_000 - club.fin.debt, long: long - club.fin.longDebt, out: club.fin.ledger[L.principal] };
    };
    expect(pay()).toEqual({ loan: 1_000_000, long: 2_000_000, out: 3_000_000 });
    expect(pay(REPAY.both)).toEqual(pay());
    expect(pay(REPAY.loan)).toEqual({ loan: 1_000_000, long: 0, out: 1_000_000 });
    expect(pay(REPAY.long)).toEqual({ loan: 0, long: 3_000_000, out: 3_000_000 });
    const { g, club } = debtor(0);
    expect(reason(() => repayLoan(g, 1000, REPAY.long))).toBe('noDebt');
    expect(club.fin.ledger[L.principal]).toBe(0);
  });

  it('ekrandaki önizleme ödemeden sonraki durumla aynıdır; sorgu durumu değiştirmez', () => {
    const { g, club } = debtor(0.5);
    club.fin.debt = 2_000_000;
    const amount = Math.round(club.fin.longDebt / 4);
    const hash = hashGame(g);
    const view = runQuery(g, 'debtPreview', { amount, target: REPAY.long });
    expect(hashGame(g)).toBe(hash);
    expect(view).toMatchObject({ loan: 0, long: amount });
    expect(view.after).toBeLessThan(view.before);
    repayLoan(g, amount, REPAY.long);
    const now = runQuery(g, 'debtPreview', { amount: 0, target: REPAY.long });
    // Kredinin en az anaparası kredi sınırına bağlıdır, sınır da borçla birkaç bin değişir.
    expect(Math.abs(now.before - view.after)).toBeLessThan(view.after * 0.01);
    const plans = runQuery(g, 'finance').plans;
    expect(plans.map((p) => p.current)).toEqual([true, false, false]);
    expect(plans[1]!.fee).toBe(planFee(club));
    expect(plans[0]!.block).toBe(null);
  });
});
