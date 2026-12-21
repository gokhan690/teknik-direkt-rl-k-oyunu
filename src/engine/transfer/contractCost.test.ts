import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { wageBill } from '../finance/finance';
import type { Contract, GameState, Player } from '../model/state';
import { groupOf } from '../player/groups';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { contractEnd, standardTerms, wageDemandFor } from './contract';
import { aiWeeklyLoad, contractCostOf, costOf, fitsWageRoom, termsCost } from './contractCost';
import { simpleTerms } from './offers';
import { canBid } from './rivals';
import { askingPrice } from './market';

const C = BALANCE.contract;
const g: GameState = newGame('maliyet', 0);
const club = g.clubs[g.user.clubId]!;
const player: Player = squadOf(g, club).find((p) => p.contract && p.loan === null && groupOf(p) >= 4)!;

describe('kulübe toplam maliyet: dört satır', () => {
  it('sabit ücret: bu sezon kalan günler, yıllık garanti, sözleşme boyunca garanti, olası primler', () => {
    const terms = { ...simpleTerms(10_000, 3, 1), appFee: 1_000, goalBonus: 2_000 };
    const cost = termsCost(g, player, terms);
    const end = contractEnd(g, 3);
    const seasonEnd = fromYmd(g.season + 1, 6, 30);
    expect(cost.thisSeason).toBe(Math.round((10_000 * (seasonEnd - g.today + 1)) / 7));
    expect(cost.annual).toBe(10_000 * 52);
    expect(cost.total).toBe(Math.round((10_000 * (end - g.today + 1)) / 7));
    const apps = C.expectedApps[1]!;
    const perSeason = 1_000 * apps + 2_000 * apps * C.goalsPerApp[groupOf(player)]!;
    expect(cost.contingent).toBe(Math.round((perSeason * (end - g.today + 1)) / 365));
    expect(cost.parts.appFees + cost.parts.goalBonuses).toBeGreaterThanOrEqual(cost.contingent - 1);
    expect(cost.weeklyLoad).toBe(Math.round(10_000 + perSeason / 52));
    expect(cost.seasons.map((s) => s.season)).toEqual([g.season, g.season + 1, g.season + 2]);
  });

  it('imza parası ve primler satırları anında değiştirir; garanti ve olası ayrı kalır', () => {
    const base = simpleTerms(10_000, 3, 1);
    const a = termsCost(g, player, base);
    const signed = termsCost(g, player, { ...base, signing: 300_000 });
    expect(signed.thisSeason - a.thisSeason).toBe(300_000);
    expect(signed.total - a.total).toBe(300_000);
    expect(signed.annual).toBe(a.annual);
    expect(signed.contingent).toBe(a.contingent);
    const bonus = termsCost(g, player, { ...base, appFee: 5_000 });
    expect(bonus.contingent).toBeGreaterThan(a.contingent);
    expect(bonus.total).toBe(a.total);
    expect(bonus.thisSeason).toBe(a.thisSeason);
    expect(bonus.weeklyLoad).toBeGreaterThan(a.weeklyLoad);
  });

  it('kademeli ücret sezon sezon sayılır; ödenmiş imza parası kalan maliyete girmez', () => {
    const s = g.season;
    const contract: Contract = {
      wage: 10_000, start: g.today, end: fromYmd(s + 3, 6, 30), role: 1, clause: null, signing: 500_000, appFee: 0, goalBonus: 0,
      steps: [{ season: s, wage: 10_000 }, { season: s + 1, wage: 20_000 }, { season: s + 2, wage: 30_000 }], wageSeason: s, agentBp: 0,
      option: 0, disclosed: false, relCut: 0,
    };
    const cost = contractCostOf(g, player, contract)!;
    expect(cost.seasons.map((x) => x.weekly)).toEqual([10_000, 20_000, 30_000]);
    const full = (w: number, y: number) => (w * (fromYmd(y + 1, 6, 30) - fromYmd(y, 7, 1) + 1)) / 7;
    const first = (10_000 * (fromYmd(s + 1, 6, 30) - g.today)) / 7;
    expect(cost.total).toBe(Math.round(first + full(20_000, s + 1) + full(30_000, s + 2)));
    expect(cost.parts.signing).toBe(0);
    expect(cost.annual).toBe(10_000 * 52);
    // Menajer payı ücretle birlikte garantidir.
    const agent = contractCostOf(g, player, { ...contract, agentBp: 500 })!;
    expect(agent.total).toBe(Math.round((first + full(20_000, s + 1) + full(30_000, s + 2)) * 1.05));
  });

  it('bonservis: peşin ve bu sezona düşen taksitler kasadan çıkar; maç sayısı bonusu olası maliyettir', () => {
    const terms = simpleTerms(10_000, 2, 1);
    const plain = termsCost(g, player, terms);
    const deal = { fee: 2_000_000, later: 1_200_000, months: 12, bonus: 400_000 };
    const cost = termsCost(g, player, terms, { deal });
    expect(cost.total - plain.total).toBe(3_200_000);
    expect(cost.contingent - plain.contingent).toBe(400_000);
    expect(cost.parts.feeThisSeason).toBeGreaterThan(0);
    expect(cost.parts.feeThisSeason).toBeLessThanOrEqual(1_200_000);
    expect(cost.thisSeason - plain.thisSeason).toBe(2_000_000 + cost.parts.feeThisSeason);
  });

  it('ön anlaşma gelecek sezon başlar: bu sezon kasadan bir şey çıkmaz', () => {
    const cost = termsCost(g, player, { ...simpleTerms(10_000, 2, 1), signing: 100_000 }, { pre: true });
    expect(cost.thisSeason).toBe(0);
    expect(cost.seasons[0]!.season).toBe(g.season + 1);
    expect(cost.total).toBe(Math.round((10_000 * (fromYmd(g.season + 3, 6, 30) - fromYmd(g.season + 1, 7, 1) + 1)) / 7) + 100_000);
  });

  it('biten sözleşmenin kalan maliyeti sıfırdır; sözleşmesizde null', () => {
    const contract = { ...player.contract!, end: g.today, steps: [] };
    expect(contractCostOf(g, player, contract)!.total).toBe(0);
    expect(contractCostOf(g, player, null)).toBeNull();
  });

  it('costOf saf: aynı girdi aynı sonuç', () => {
    const input = {
      start: g.today, end: contractEnd(g, 2), wageIn: () => 5_000, signing: 0, signingDue: true, appFee: 100, goalBonus: 0, role: 2 as const,
      group: 3, agentBp: 0, fee: null,
    };
    expect(costOf(g.today, g.season, input)).toEqual(costOf(g.today, g.season, input));
  });
});

describe('YZ aynı maliyet hesabını kullanır', () => {
  it('standart sözleşmenin haftalık yükü talebin haftalık karşılığıdır (yuvarlama payıyla)', () => {
    const other = g.clubs.find((c) => c.id !== club.id)!;
    for (const p of squadOf(g, club).slice(0, 8)) {
      const load = aiWeeklyLoad(g, p, other);
      expect(load).toBe(termsCost(g, p, standardTerms(g, p, other, 3)).weeklyLoad);
      expect(Math.abs(load - wageDemandFor(g, p, other))).toBeLessThanOrEqual(Math.max(50, wageDemandFor(g, p, other) * 0.03));
    }
  });

  it('YZ talipliği maaş bütçesi boşluğunu aynı yükle ölçer: boşluk yükün bir altına inince teklif yok', () => {
    let found = false;
    for (const p of g.players) {
      if (found || p.clubId === null || p.clubId === club.id) continue;
      for (const buyer of g.clubs) {
        if (buyer.id === p.clubId || buyer.id === club.id) continue;
        const saved = buyer.fin.wageBudget;
        const load = aiWeeklyLoad(g, p, buyer);
        buyer.fin.wageBudget = wageBill(g, buyer) + load + 10_000_000;
        buyer.fin.transferBudget += 1e12;
        const open = canBid(g, buyer, p, askingPrice(g, p));
        if (open) {
          buyer.fin.wageBudget = wageBill(g, buyer) + load;
          expect(canBid(g, buyer, p, askingPrice(g, p))).toBe(true);
          buyer.fin.wageBudget = wageBill(g, buyer) + load - 1;
          expect(canBid(g, buyer, p, askingPrice(g, p))).toBe(false);
          found = true;
        }
        buyer.fin.transferBudget -= 1e12;
        buyer.fin.wageBudget = saved;
        if (found) break;
      }
    }
    expect(found).toBe(true);
  });

  it('fitsWageRoom aynı yükü bütçe boşluğuyla karşılaştırır', () => {
    const terms = simpleTerms(10_000, 2, 3);
    const load = termsCost(g, player, terms).weeklyLoad;
    expect(fitsWageRoom(g, player, terms, load)).toBe(true);
    expect(fitsWageRoom(g, player, terms, load - 1)).toBe(false);
  });
});
