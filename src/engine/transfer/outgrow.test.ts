import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import type { Club, GameState, Player } from '../model/state';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { spreadDeal, yearOneCost } from './ai';
import { TRANSFER_ID } from './identity';
import { outgrowWeek, outgrows, squadLevel } from './outgrow';
import { sellerStance } from './pricing';

const OG = BALANCE.outgrow;

/** Kullanıcının olmayan, en düşük itibarlı kulüp ve onun en iyi oyuncusu (kulübünü aşacak kadar güçlendirilir). */
function setup(seed: string): { g: GameState; club: Club; star: Player; big: Club } {
  const g = newGame(seed);
  const ai = g.clubs.filter((c) => c.id !== g.user.clubId);
  const club = [...ai].sort((a, b) => a.rep - b.rep || a.id - b.id)[0]!;
  const big = [...ai].sort((a, b) => b.rep - a.rep || a.id - b.id)[0]!;
  const squad = squadOf(g, club);
  const star = [...squad].sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
  star.birth = g.today - 25 * 365;
  star.ca = Math.round(squadLevel(squad)) + OG.gap + 6;
  return { g, club, star, big };
}

describe('kulübünü aşan oyuncu (V4.1 / T2)', () => {
  it('daha büyük kulüp izleyince huzursuzlanır; talep değere yaklaşır, geliştir-sat kulübü daha da ucuz verir', () => {
    const { g, club, star, big } = setup('t2-asan');
    expect(big.rep).toBeGreaterThanOrEqual(club.rep * OG.bigRep);
    expect(outgrows(g, star, squadLevel(squadOf(g, club)))).toBe(true);
    g.transfers.window = 0;
    outgrowWeek(g, [star]);
    expect(star.wantAway).toBe(false); // ilgi yok, dönem kapalı
    const calm = sellerStance(g, star, big)!.opening;
    big.watch.push({ player: star.id, know: 60 });
    outgrowWeek(g, [star]);
    expect(star.wantAway).toBe(true);
    const unsettled = sellerStance(g, star, big)!;
    expect(unsettled.opening).toBeLessThan(calm);
    expect(unsettled.parts.some((p) => p.key === 'wantsAway')).toBe(true);
    // Satıcı kimliği: geliştir-sat kulübü kendisini aşan oyuncuya adil bedeli erken kabul eder.
    const ident = club.ident;
    club.ident = { ...ident, transfer: TRANSFER_ID.develop };
    const develop = sellerStance(g, star, big)!.opening;
    club.ident = { ...ident, transfer: TRANSFER_ID.star };
    const keeper = sellerStance(g, star, big)!.opening;
    expect(develop).toBeLessThan(keeper);
    club.ident = ident;
    // Kadro düzeyine inince yatışır.
    star.ca = Math.round(squadLevel(squadOf(g, club)));
    outgrowWeek(g, [star]);
    expect(star.wantAway).toBe(false);
  });

  it('son sözleşme yılında huzursuz yıldız büyük kulüple ön sözleşme imzalar', () => {
    const { g, club, star } = setup('t2-asan-on');
    star.contract!.end = fromYmd(g.season + 1, 6, 30);
    star.wantAway = true;
    g.today = fromYmd(g.season + 1, 2, 1);
    expect(outgrowWeek(g, [star])).toBe(1);
    expect(star.pre).not.toBeNull();
    expect(g.clubs[star.pre!.club]!.rep).toBeGreaterThanOrEqual(club.rep * OG.bigRep);
  });

  it('taksitli büyük alım: tavan ilk yılın taahhüdüne uygulanır, toplam bedel küçülmez', () => {
    const price = 100_000_000;
    const d = spreadDeal(price);
    expect(d.fee).toBe(Math.round(price * BALANCE.transfer.minUpfront));
    expect(d.months).toBe(BALANCE.transfer.maxMonths);
    expect(d.fee + d.later).toBeGreaterThan(price);
    expect(yearOneCost(d)).toBeLessThan(price);
    expect(yearOneCost({ ...d, later: 0, months: 0 })).toBe(d.fee);
  });
});
