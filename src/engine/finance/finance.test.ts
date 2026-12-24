import { staffWages } from '../staff/staff';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { newDebtFreeGame as newGame } from '../testkit';
import { chooseSponsor, repayLoan, setTicketPrice, startUserProject, takeLoan } from './commands';
import { aiInvest, completeProjects, PROJECT, stadiumGain, upgradeCost, upgradeDays, upkeep } from './facilities';
import {
  closeMonth, debtLimit, debtPayment, expectedIncome, monthlyFinance, payPrizes, rolloverFinance, setBudgets, settleSponsors, wageBill, wageRatio,
} from './finance';
import { annualIncome } from './income';
import { earn, emptyLedger, L, LEDGER_INCOME_COUNT, LEDGER_KEYS, ledgerExpense, ledgerIncome, spend } from './ledger';
import { sponsorOffers } from './sponsor';
import { attendance, matchdayIncome, referenceCapacity, seasonTicketCount, seasonTicketIncome, seatPrice } from './tickets';
import { deriveRng } from '../core/rng';
import { EngineError } from '../model/errors';
import { play, playUntilSeason } from '../testkit';

describe('defter', () => {
  it('gelir ve gider kasaya ve kaleme işlenir', () => {
    const g = newGame();
    const club = g.clubs[0]!;
    const before = club.fin.balance;
    const sold = club.fin.ledger[L.tickets]!;
    earn(club, L.tickets, 1000);
    spend(club, L.wages, 400);
    expect(club.fin.balance).toBe(before + 600);
    expect(club.fin.ledger[L.tickets]).toBe(sold + 1000);
    expect(club.fin.ledger[L.wages]).toBe(400);
    expect(ledgerIncome(club.fin.ledger)).toBe(sold + 1000);
    expect(ledgerExpense(club.fin.ledger)).toBe(400);
  });

  it('kalem sayısı ve gelir/gider ayrımı tutarlıdır', () => {
    expect(emptyLedger()).toHaveLength(LEDGER_KEYS.length);
    expect(LEDGER_KEYS.slice(0, LEDGER_INCOME_COUNT)).toContain('tickets');
    expect(LEDGER_KEYS.slice(LEDGER_INCOME_COUNT)).toContain('wages');
  });
});

describe('gelir modeli', () => {
  it('itibarla artar ve ülke ölçeğiyle çarpılır', () => {
    expect(annualIncome(8000, 1)).toBeGreaterThan(annualIncome(4000, 1) * 2);
    expect(annualIncome(5000, 2)).toBeCloseTo(annualIncome(5000, 1) * 2, -2);
  });
});

describe('gelir ölçeği (gerçeğe kalibrasyon)', () => {
  it('Avrupa devi ≈ 700–1000 mn, Türkiye\'nin en büyüğü ≈ 200–300 mn, lig ortası ≈ 25–60 mn, 2. lig ≈ 3–12 mn', () => {
    const g = newGame('gelir');
    const income = g.clubs.map((c) => expectedIncome(g, c));
    const top = g.comps[0]!.clubs.map((id) => income[id]!).sort((a, b) => b - a);
    const second = g.comps[1]!.clubs.map((id) => income[id]!).sort((a, b) => b - a);
    expect(top[0]).toBeGreaterThan(200e6);
    expect(top[0]).toBeLessThan(300e6);
    expect(top[9]).toBeGreaterThan(25e6);
    expect(top[9]).toBeLessThan(60e6);
    expect(second[9]).toBeGreaterThan(3e6);
    expect(second[9]).toBeLessThan(12e6);
    // En zengin paket kulübü (itibar 9960, ülke ölçeği 1,2).
    expect(annualIncome(9960, 1.2)).toBeGreaterThan(700e6);
    expect(annualIncome(9960, 1.2)).toBeLessThan(1100e6);
  });

  it('transfer bütçesi: kasanın ve gelirin payıyla sınırlı; büyük kulüpte gelirin %8–26\'sı', () => {
    const g = newGame('gelir');
    const F = BALANCE.finance;
    for (const club of g.clubs) {
      const e = expectedIncome(g, club);
      setBudgets(g, club);
      expect(club.fin.transferBudget).toBeLessThanOrEqual(e * F.transferBudgetIncome * 1.05);
      expect(club.fin.transferBudget).toBeLessThanOrEqual(Math.max(0, club.fin.balance) * F.transferBudgetCash * 1.05);
    }
    const big = g.clubs[g.comps[0]!.clubs[0]!]!;
    const share = big.fin.transferBudget / expectedIncome(g, big);
    expect(share).toBeGreaterThan(0.08);
    expect(share).toBeLessThan(0.26);
  });
});

describe('kulüp finansı', () => {
  it('aylık işlem: maaş gerçek sözleşmelerden, gelirler beklenen gelirden', () => {
    const g = newGame('finans');
    const club = g.clubs[4]!;
    const bill = wageBill(g, club);
    expect(bill).toBeGreaterThan(0);
    monthlyFinance(g);
    const ledger = club.fin.ledger;
    expect(ledger[L.wages]).toBe(Math.round(((bill + staffWages(club)) * 52) / 12));
    expect(ledger[L.sponsor]).toBe(Math.round(club.fin.sponsor.amount / 12));
    expect(ledger[L.facilities]!).toBeGreaterThan(0);
    expect(ledger[L.interest]).toBe(0);
    expect(ledger[L.tv]!).toBeGreaterThan(0);
    expect(ledger[L.operations]!).toBeGreaterThan(0);
  });

  it('yayın havuzu ligdeki kulüplere tam dağıtılır', () => {
    const g = newGame('finans');
    monthlyFinance(g);
    const comp = g.comps[0]!;
    let pool = 0;
    let paid = 0;
    for (const id of comp.clubs) {
      pool += expectedIncome(g, g.clubs[id]!) * BALANCE.finance.tvShare;
      paid += g.clubs[id]!.fin.ledger[L.tv]!;
    }
    expect(Math.abs(paid - pool / 12)).toBeLessThan(comp.clubs.length);
  });

  it('sıralama ödülü şampiyona en çok, sonuncuya en az verilir', () => {
    const g = newGame('finans');
    const comp = g.comps[0]!;
    payPrizes(g, comp);
    const prizes = comp.table.map((r) => g.clubs[r.club]!.fin.ledger[L.prize]!);
    for (let i = 1; i < prizes.length; i++) expect(prizes[i]!).toBeLessThan(prizes[i - 1]!);
    expect(prizes[0]! / prizes[prizes.length - 1]!).toBeCloseTo(BALANCE.finance.prizeTopRatio, 1);
  });

  it('sezon devri: defter kapanır, sahip tavanı aşan parayı tutumuna göre çeker, açığı tutumuna göre kapatır', () => {
    const g = newGame('finans');
    const rich = g.clubs[0]!;
    const poor = g.clubs[1]!;
    rich.fin.balance = 10_000_000_000;
    poor.fin.balance = -10_000_000_000;
    const third = g.clubs[2]!;
    const sold = third.fin.ledger[L.tickets]!;
    earn(third, L.tickets, 5000);
    const F = BALANCE.finance;
    const richCap = expectedIncome(g, rich) * F.ownerCap;
    const poorFloor = expectedIncome(g, poor) * F.ownerFloor;
    rolloverFinance(g);
    // A6: satış kazancı yoksa fazlanın sahibin tutumuna düşen payı çekilir; sonra yeni sezonun kombine geliri eklenir.
    const take = Math.round((10_000_000_000 - richCap) * F.ownerTake[rich.fin.owner]!);
    expect(rich.fin.ownerNote!.take).toBe(take);
    expect(rich.fin.balance).toBe(10_000_000_000 - take + rich.fin.ledger[L.tickets]!);
    // Açık: sahip payını koyar, kalanı kredi sınırına kadar krediye döner; kulüp krize girer ve satışa zorlanır.
    const give = Math.round((poorFloor + 10_000_000_000) * F.ownerGive[poor.fin.owner]!);
    expect(poor.fin.ownerNote!.give).toBe(give);
    expect(poor.fin.balance).toBe(-10_000_000_000 + give + poor.fin.ownerNote!.loan + poor.fin.ledger[L.tickets]!);
    expect(poor.fin.stress).toBe(2);
    expect(poor.fin.mustSell).toBeGreaterThan(0);
    expect(third.fin.prev[L.tickets]).toBe(sold + 5000);
    expect(third.fin.ledger[L.tickets]).toBe(seasonTicketIncome(g, third, third.fin.seasonTickets, expectedIncome(g, third)));
    expect(third.fin.ledgerFrom).toBe(g.today);
  });

  it('bütçeler: maaş bütçesi mevcut maaş yükünün altına inmez', () => {
    const g = newGame('finans');
    for (const club of g.clubs) {
      setBudgets(g, club);
      expect(club.fin.wageBudget).toBeGreaterThanOrEqual(wageBill(g, club));
      expect(club.fin.transferBudget).toBeGreaterThanOrEqual(0);
    }
  });
});

function reason(fn: () => void): string {
  try {
    fn();
  } catch (e) {
    if (e instanceof EngineError) return String(e.params?.reason ?? e.code);
    throw e;
  }
  return '';
}

describe('bilet ve kombine', () => {
  it('fiyat arttıkça koltuk pahalanır, seyirci ve kombine azalır', () => {
    const g = newGame('bilet');
    const club = g.clubs[20]!;
    const away = g.clubs[21]!;
    const e = expectedIncome(g, club);
    club.fin.seasonTickets = 0;
    const rows = [0, 1, 2, 3, 4].map((level) => {
      club.fin.ticket = level;
      return { price: seatPrice(g, club, e), crowd: attendance(g, club, away), season: seasonTicketCount(g, club) };
    });
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]!.price).toBeGreaterThan(rows[i - 1]!.price);
      expect(rows[i]!.crowd).toBeLessThanOrEqual(rows[i - 1]!.crowd);
      expect(rows[i]!.season).toBeLessThan(rows[i - 1]!.season);
    }
  });

  it('seyirci stadyumu aşmaz, kombineliler hep sayılır; maç günü geliri yalnızca kombinesizlerden', () => {
    const g = newGame('bilet');
    const club = g.clubs[0]!;
    const away = g.clubs[1]!;
    const e = expectedIncome(g, club);
    expect(club.fin.seasonTickets).toBeGreaterThan(0);
    expect(club.fin.seasonTickets).toBeLessThanOrEqual(club.stadium * 0.7);
    const att = attendance(g, club, away);
    expect(att).toBeLessThanOrEqual(club.stadium);
    expect(att).toBeGreaterThanOrEqual(club.fin.seasonTickets);
    expect(matchdayIncome(g, club, att, e)).toBe(Math.round(seatPrice(g, club, e) * (att - club.fin.seasonTickets)));
    expect(matchdayIncome(g, club, club.fin.seasonTickets - 5, e)).toBe(0);
  });

  it('talep stadyumu aşıyorsa genişletme seyirciyi artırır', () => {
    const g = newGame('bilet');
    const club = g.clubs[0]!;
    club.stadium = Math.round(referenceCapacity(club.rep) * 0.5);
    club.fin.seasonTickets = 0;
    const before = attendance(g, club, g.clubs[1]!);
    expect(before).toBe(club.stadium);
    club.stadium += stadiumGain(club);
    expect(attendance(g, club, g.clubs[1]!)).toBeGreaterThan(before);
  });

  it('bir sezonda bilet geliri beklenen payın makul yakınındadır', () => {
    const g = newGame('bilet-sezon');
    playUntilSeason(g, g.season + 1);
    let ratio = 0;
    for (const club of g.clubs) ratio += club.fin.prev[L.tickets]! / (expectedIncome(g, club) * BALANCE.finance.ticketShare);
    ratio /= g.clubs.length;
    expect(ratio).toBeGreaterThan(0.8);
    expect(ratio).toBeLessThan(1.2);
  }, 120000);
});

describe('sponsor', () => {
  it('teklifler: kısa ve yüksek, uzun ve güvenli, primli; sıra iyiyse tutar artar', () => {
    const g = newGame('sponsor');
    const club = g.clubs[3]!;
    const e = expectedIncome(g, club);
    const top = sponsorOffers(g, club, e, 0, 18);
    const bottom = sponsorOffers(g, club, e, 17, 18);
    expect(top).toHaveLength(3);
    expect(top[0]!.amount).toBeGreaterThan(top[1]!.amount);
    expect(top[1]!.until - g.season).toBe(3);
    expect(top[2]!.bonus).toBeGreaterThan(0);
    expect(top[0]!.amount).toBeGreaterThan(bottom[0]!.amount);
    expect(sponsorOffers(g, club, e, 0, 18)).toEqual(top);
  });

  it('süresi biten anlaşmaya teklif gelir, kullanıcı seçer; seçmezse ikinci teklif imzalanır', () => {
    const g = newGame('sponsor');
    const mine = g.clubs[0]!;
    mine.fin.sponsor.until = g.season;
    const comp = g.comps[mine.comp]!;
    expect(settleSponsors(g, comp)).toBe(true);
    expect(mine.fin.sponsorOffers).toHaveLength(3);
    const offers = mine.fin.sponsorOffers.map((o) => ({ ...o }));
    expect(reason(() => chooseSponsor(g, 7))).toBe('noSponsorOffer');
    chooseSponsor(g, 2);
    expect(mine.fin.sponsorOffers).toEqual([offers[2]]);
    expect(rolloverFinance(g).sponsorAuto).toBe(false);
    expect(mine.fin.sponsor).toEqual(offers[2]);
    expect(mine.fin.sponsorOffers).toHaveLength(0);

    mine.fin.sponsor.until = g.season;
    settleSponsors(g, comp);
    const second = { ...mine.fin.sponsorOffers[1]! };
    expect(rolloverFinance(g).sponsorAuto).toBe(true);
    expect(mine.fin.sponsor).toEqual(second);
  });

  it('prim yalnızca üst yarıda bitirene ödenir', () => {
    const g = newGame('sponsor');
    const comp = g.comps[0]!;
    const first = g.clubs[comp.table[0]!.club]!;
    const last = g.clubs[comp.table[comp.table.length - 1]!.club]!;
    for (const club of [first, last]) club.fin.sponsor = { amount: 1_000_000, until: g.season + 2, bonus: 250_000 };
    const before = [first.fin.ledger[L.sponsor]!, last.fin.ledger[L.sponsor]!];
    settleSponsors(g, comp);
    expect(first.fin.ledger[L.sponsor]! - before[0]!).toBe(250_000);
    expect(last.fin.ledger[L.sponsor]! - before[1]!).toBe(0);
  });
});

describe('borç ve aylık kapanış', () => {
  it('kredi sınırla alınır; faiz gider yazılır, anapara kasadan düşer', () => {
    const g = newGame('borc');
    const club = g.clubs[0]!;
    const limit = debtLimit(g, club);
    expect(reason(() => takeLoan(g, limit + 1))).toBe('debtLimit');
    expect(reason(() => takeLoan(g, -5))).toBe('amount');
    const cash = club.fin.balance;
    takeLoan(g, limit);
    expect(club.fin.balance).toBe(cash + limit);
    const due = debtPayment(g, club);
    expect(due.interest).toBe(Math.round((limit * BALANCE.finance.debtRate) / 12));
    expect(due.principal).toBeGreaterThan(0);
    monthlyFinance(g);
    expect(club.fin.ledger[L.interest]).toBe(due.interest);
    expect(club.fin.debt).toBe(limit - due.principal);
    repayLoan(g, club.fin.debt * 2);
    expect(club.fin.debt).toBe(0);
    expect(reason(() => repayLoan(g, 1000))).toBe('noDebt');
  });

  it('eksi kasa faiz işletir', () => {
    const g = newGame('borc');
    const club = g.clubs[5]!;
    club.fin.balance = -50_000_000;
    monthlyFinance(g);
    expect(club.fin.ledger[L.interest]!).toBeGreaterThan(0);
  });

  it('aylık kapanışlar o ayın gelir ve giderini tutar; toplamı defterle aynıdır', () => {
    const g = newGame('kapanis');
    play(g, 150);
    const fin = g.clubs[0]!.fin;
    expect(fin.months.length).toBeGreaterThanOrEqual(4);
    closeMonth(g, g.clubs[0]!);
    let income = 0;
    let expense = 0;
    for (const m of fin.months) {
      income += m.income;
      expense += m.expense;
    }
    expect(income).toBe(ledgerIncome(fin.ledger));
    expect(expense).toBe(ledgerExpense(fin.ledger));
    const count = fin.months.length;
    closeMonth(g, g.clubs[0]!);
    expect(fin.months).toHaveLength(count);
  }, 60000);

  it('maaş/gelir kuralını aşan kulübün gelecek sezon transfer bütçesi kısılır', () => {
    const g = newGame('kural');
    const club = g.clubs[0]!;
    club.fin.ledger = emptyLedger();
    earn(club, L.tv, 1_000_000);
    spend(club, L.wages, 900_000);
    expect(wageRatio(club.fin.ledger)).toBeCloseTo(0.9);
    const notes = rolloverFinance(g);
    expect(notes.wageRule).toBe(90);
    expect(club.fin.warned).toBe(true);
    const cut = club.fin.transferBudget;
    club.fin.warned = false;
    setBudgets(g, club);
    expect(cut).toBeLessThan(club.fin.transferBudget);
    expect(g.clubs[1]!.fin.warned).toBe(false);
  });
});

describe('tesisler', () => {
  it('yatırım: bedel peşin ödenir, süre sonunda seviye artar', () => {
    const g = newGame('tesis');
    const club = g.clubs[0]!;
    club.training = 4;
    const e = expectedIncome(g, club);
    const cost = upgradeCost(club, PROJECT.training, e);
    const days = upgradeDays(club, PROJECT.training);
    expect(cost).toBeGreaterThan(0);
    club.fin.balance = cost - 1;
    expect(reason(() => startUserProject(g, PROJECT.training))).toBe('cash');
    club.fin.balance = cost * 3;
    startUserProject(g, PROJECT.training);
    expect(club.fin.balance).toBe(cost * 2);
    expect(club.fin.ledger[L.facilities]).toBe(cost);
    expect(reason(() => startUserProject(g, PROJECT.training))).toBe('projectRunning');
    expect(completeProjects(g)).toEqual([]);
    expect(club.training).toBe(4);
    g.today += days;
    expect(completeProjects(g)).toEqual([PROJECT.training]);
    expect(club.training).toBe(5);
    expect(club.projects).toHaveLength(0);
  });

  it('üst seviye pahalıdır; en üst seviyede yatırım yapılamaz; stadyum kapasiteyi büyütür', () => {
    const g = newGame('tesis');
    const club = g.clubs[0]!;
    const e = expectedIncome(g, club);
    club.youth = 2;
    const low = upgradeCost(club, PROJECT.youth, e);
    club.youth = 8;
    expect(upgradeCost(club, PROJECT.youth, e)).toBeGreaterThan(low);
    club.youth = 10;
    expect(reason(() => startUserProject(g, PROJECT.youth))).toBe('maxLevel');
    expect(reason(() => startUserProject(g, 9))).toBe('projectKind');
    club.fin.balance = e * 5;
    const seats = club.stadium;
    const gain = stadiumGain(club);
    startUserProject(g, PROJECT.stadium);
    g.today += upgradeDays(club, PROJECT.stadium);
    completeProjects(g);
    expect(club.stadium).toBe(seats + gain);
  });

  it('bakım gideri seviyeyle artar', () => {
    const g = newGame('tesis');
    const club = g.clubs[0]!;
    const e = expectedIncome(g, club);
    club.training = 3;
    const low = upkeep(club, e);
    club.training = 9;
    expect(upkeep(club, e)).toBeGreaterThan(low);
  });

  it('YZ kulübü kasası doluysa ve tesisi geride kaldıysa yatırım yapar', () => {
    const g = newGame('tesis');
    const club = g.clubs[2]!;
    const e = expectedIncome(g, club);
    club.training = 1;
    club.youth = 1;
    club.fin.balance = e;
    aiInvest(g, deriveRng('t', 1), club, e);
    expect(club.projects).toHaveLength(1);
    const poor = g.clubs[3]!;
    poor.fin.balance = 0;
    aiInvest(g, deriveRng('t', 1), poor, expectedIncome(g, poor));
    expect(poor.projects).toHaveLength(0);
  });

  it('bilet fiyatı komutu düzeyi doğrular', () => {
    const g = newGame('tesis');
    expect(reason(() => setTicketPrice(g, 5))).toBe('ticketLevel');
    setTicketPrice(g, 4);
    expect(g.clubs[0]!.fin.ticket).toBe(4);
  });
});
