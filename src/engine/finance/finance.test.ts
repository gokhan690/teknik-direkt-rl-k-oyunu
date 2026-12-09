import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { newGame } from '../testkit';
import { expectedIncome, monthlyFinance, payPrizes, rolloverFinance, setBudgets, wageBill } from './finance';
import { annualIncome } from './income';
import { earn, emptyLedger, L, LEDGER_INCOME_COUNT, LEDGER_KEYS, ledgerExpense, ledgerIncome, spend } from './ledger';

describe('defter', () => {
  it('gelir ve gider kasaya ve kaleme işlenir', () => {
    const g = newGame();
    const club = g.clubs[0]!;
    const before = club.fin.balance;
    earn(club, L.tickets, 1000);
    spend(club, L.wages, 400);
    expect(club.fin.balance).toBe(before + 600);
    expect(club.fin.ledger[L.tickets]).toBe(1000);
    expect(club.fin.ledger[L.wages]).toBe(400);
    expect(ledgerIncome(club.fin.ledger)).toBe(1000);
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

describe('kulüp finansı', () => {
  it('aylık işlem: maaş gerçek sözleşmelerden, gelirler beklenen gelirden', () => {
    const g = newGame('finans');
    const club = g.clubs[4]!;
    const bill = wageBill(g, club);
    expect(bill).toBeGreaterThan(0);
    monthlyFinance(g);
    const ledger = club.fin.ledger;
    expect(ledger[L.wages]).toBe(Math.round((bill * 52) / 12));
    expect(ledger[L.sponsor]).toBe(Math.round((expectedIncome(g, club) * BALANCE.finance.sponsorShare) / 12));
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

  it('sezon devri: defter kapanır, kasa sahip sınırları içine çekilir', () => {
    const g = newGame('finans');
    const rich = g.clubs[0]!;
    const poor = g.clubs[1]!;
    rich.fin.balance = 10_000_000_000;
    poor.fin.balance = -10_000_000_000;
    earn(g.clubs[2]!, L.tickets, 5000);
    rolloverFinance(g);
    expect(rich.fin.balance).toBe(Math.round(expectedIncome(g, rich) * BALANCE.finance.ownerCap));
    expect(poor.fin.balance).toBe(Math.round(expectedIncome(g, poor) * BALANCE.finance.ownerFloor));
    expect(g.clubs[2]!.fin.prev[L.tickets]).toBe(5000);
    expect(g.clubs[2]!.fin.ledger[L.tickets]).toBe(0);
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
