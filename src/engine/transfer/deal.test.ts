import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { GameState } from '../model/state';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import {
  budgetCost, cashDeal, dealCost, dealValue, installmentSchedule, installmentTotals, noteAppearance, payInstallments, validDeal,
} from './deal';
import { executeTransfer, releasePlayer } from './market';
import { simpleTerms } from './offers';

const T = BALANCE.transfer;
const totalMoney = (g: GameState) => g.clubs.reduce((sum, c) => sum + c.fin.balance, 0);

describe('anlaşma şartları', () => {
  it('geçersiz şartlar reddedilir', () => {
    expect(validDeal(cashDeal(1000), 'transfer')).toBe(true);
    expect(validDeal({ ...cashDeal(1000), later: 500, months: 12 }, 'transfer')).toBe(true);
    expect(validDeal({ ...cashDeal(1000), later: 500 }, 'transfer')).toBe(false);
    expect(validDeal({ ...cashDeal(1000), months: 6 }, 'transfer')).toBe(false);
    expect(validDeal({ ...cashDeal(1000), later: 500, months: T.maxMonths + 1 }, 'transfer')).toBe(false);
    expect(validDeal({ ...cashDeal(1000), sellOn: T.maxSellOn + 1 }, 'transfer')).toBe(false);
    expect(validDeal({ ...cashDeal(-1) }, 'transfer')).toBe(false);
    expect(validDeal({ ...cashDeal(0), option: 100 }, 'transfer')).toBe(false);
    expect(validDeal({ ...cashDeal(0), share: 50, option: 100 }, 'loan')).toBe(true);
    expect(validDeal({ ...cashDeal(0), share: 150 }, 'loan')).toBe(false);
    expect(validDeal({ ...cashDeal(0), sellOn: 10 }, 'loan')).toBe(false);
  });

  it('satıcı vadeli ve koşullu parayı peşinden değersiz sayar; bütçeden taksitin bir payı düşer', () => {
    const cash = cashDeal(1_000_000);
    const spread = { ...cashDeal(400_000), later: 600_000, months: 12 };
    const long = { ...spread, months: 24 };
    expect(dealValue(cash, 1_000_000, 0.5)).toBe(1_000_000);
    expect(dealValue(spread, 1_000_000, 0.5)).toBeLessThan(1_000_000);
    expect(dealValue(long, 1_000_000, 0.5)).toBeLessThan(dealValue(spread, 1_000_000, 0.5));
    expect(dealCost(spread, 1_000_000, 0.5)).toBe(1_000_000);
    expect(budgetCost(spread)).toBe(400_000 + 600_000 * T.laterBudgetShare);
    expect(dealValue({ ...cash, sellOn: 20, bonus: 100_000 }, 1_000_000, 0.5)).toBe(1_000_000 + 100_000 * T.bonusWorth + 200_000 * (1 - 0.2 * T.sellOn.damp) * 0.5);
  });
});

describe('para korunumu', () => {
  it('peşinat, taksitler, maç bonusu ve sonraki satış payı: kulüplerin toplam parası değişmez', () => {
    const g = newGame('korunum');
    const [a, b, c] = [g.clubs[1]!, g.clubs[2]!, g.clubs[3]!];
    const player = squadOf(g, a)[5]!;
    const start = totalMoney(g);
    const balances = () => [a.fin.balance, b.fin.balance, c.fin.balance];
    const before = balances();

    executeTransfer(g, player, b, { ...cashDeal(1_000_000), later: 1_200_000, months: 12, sellOn: 20, bonus: 300_000 }, simpleTerms(5000, 3));
    expect(totalMoney(g)).toBe(start);
    expect(a.fin.balance).toBe(before[0]! + 1_000_000);
    expect(installmentTotals(g, b.id)).toEqual({ owed: 1_200_000, due: 0 });
    expect(installmentTotals(g, a.id)).toEqual({ owed: 0, due: 1_200_000 });
    expect(g.transfers.clauses).toHaveLength(2);

    for (let m = 0; m < 5; m++) payInstallments(g);
    expect(a.fin.balance).toBe(before[0]! + 1_500_000);
    expect(installmentTotals(g, b.id).owed).toBe(700_000);
    expect(totalMoney(g)).toBe(start);

    for (let n = 0; n < T.bonusApps - 1; n++) noteAppearance(g, player);
    expect(a.fin.balance).toBe(before[0]! + 1_500_000);
    noteAppearance(g, player);
    expect(a.fin.balance).toBe(before[0]! + 1_800_000);
    noteAppearance(g, player);
    expect(a.fin.balance).toBe(before[0]! + 1_800_000);
    expect(g.transfers.clauses).toHaveLength(1);
    expect(totalMoney(g)).toBe(start);

    // Oyuncu yeniden satılır: ilk kulübü satışın %20'sini alır; taksitler işlemeye devam eder.
    executeTransfer(g, player, c, { ...cashDeal(2_000_000), later: 1_000_000, months: 10 }, simpleTerms(5000, 3));
    expect(a.fin.balance).toBe(before[0]! + 1_800_000 + 600_000);
    expect(g.transfers.clauses).toHaveLength(0);
    for (let m = 0; m < 12; m++) payInstallments(g);
    expect(g.transfers.installments).toHaveLength(0);
    expect(totalMoney(g)).toBe(start);
    expect(a.fin.balance).toBe(before[0]! + 1_000_000 + 1_200_000 + 300_000 + 600_000);
    expect(c.fin.balance).toBe(before[2]! - 3_000_000);
    expect(b.fin.balance).toBe(before[1]! - 2_500_000 + 3_000_000 - 600_000);
  });

  it('oyuncu serbest kalınca koşullu maddeler düşer, kalan taksitler ödenmeye devam eder', () => {
    const g = newGame('madde-duser');
    const [a, b] = [g.clubs[1]!, g.clubs[2]!];
    const player = squadOf(g, a)[5]!;
    executeTransfer(g, player, b, { ...cashDeal(100_000), later: 120_000, months: 12, sellOn: 10, bonus: 50_000 }, simpleTerms(5000, 3));
    releasePlayer(g, player);
    expect(g.transfers.clauses).toHaveLength(0);
    expect(g.transfers.installments).toHaveLength(1);
  });
});

describe('taksit takvimi', () => {
  it('bölünmeyen tutar tam ay sayısına yayılır, hiçbir ay çift taksit ödenmez', () => {
    for (const [later, months] of [[10_000_007, 12], [1_000_000, 12], [999_999, 6], [5, 12], [7, 3]] as const) {
      const plan = installmentSchedule({ later, months });
      expect(plan.reduce((a, b) => a + b, 0)).toBe(later);
      const base = Math.floor(later / months);
      if (base > 0) {
        expect(plan).toHaveLength(months);
        // İlk ay yalnız birkaç birimlik artığı taşır; sonraki aylar eşittir.
        expect(plan[0]! - base).toBeLessThan(months);
        for (let k = 1; k < plan.length; k++) expect(plan[k]).toBe(base);
      } else {
        expect(plan).toEqual([later]);
      }
    }
  });
});
