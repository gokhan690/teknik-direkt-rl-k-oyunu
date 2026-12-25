/** İşlem günü oyuncunun değeri sıçramaz: ayrıldığı ligin piyasa payı işlem kaydından okunur (`player/value.ts leagueShare`). */
import { describe, expect, it } from 'vitest';
import { exp } from '../core/detMath';
import { fromYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import type { Club, Player } from '../model/state';
import { marketContext, marketValue, valueOf } from '../player/value';
import { deserializeGame, serializeGame } from '../save/save';
import { newWorldGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { releaseReserve } from '../youth/reserve';
import { standardTerms } from './contract';
import { cashDeal } from './deal';
import { completePreContract, executeTransfer, releasePlayer } from './market';

const ENG = DEFAULT_PACK.nations.findIndex((n) => n.code === 'ENG');
/** Piyasa payı çok farklı iki lig (`BALANCE.valueModel.leagueMarket`): İngiltere Türkiye'nin iki katından pahalıdır. */
const state = newWorldGame('pay-gecis', 0, [0, ENG], [0]);
const rich = state.clubs.find((c) => c.nation === ENG)!;
const cheap = state.clubs.find((c) => c.nation === 0 && c.id !== state.user.clubId)!;
const worthOf = (p: Player, days = 0): number => marketValue(p, state.today + days, marketContext(state));
/** Kulübün henüz işlem görmemiş en değerli oyuncularından `at` sırasındaki. */
const star = (club: Club, at: number): Player =>
  squadOf(state, club).filter((p) => p.loan === null && !p.pre && p.deals.length === 0).sort((a, b) => b.value - a.value || a.id - b.id)[at]!;
/** Sözleşme ve kulüp değişince küçük fark olabilir; ligin payı (iki kat) farkı olamaz. */
function sameValue(p: Player, before: number, what: string): void {
  expect(p.value / before, what).toBeGreaterThan(0.9);
  expect(p.value / before, what).toBeLessThan(1.1);
  // Yazılan değer, haftalık güncellemenin hesaplayacağı değerdir.
  expect(p.value, what).toBe(valueOf(state, p));
  expect(Math.abs(worthOf(p, 7) / p.value - 1), what).toBeLessThan(0.05);
}

describe('işlem günü değer sıçramaz', () => {
  it('serbest kalan oyuncu eski liginin payını taşır (A takım ve rezerv)', () => {
    for (const club of [rich, cheap]) {
      const p = star(club, 2);
      const before = worthOf(p);
      releasePlayer(state, p);
      expect(p.deals.map((d) => [d.kind, d.from, d.to])).toEqual([['release', club.id, null]]);
      sameValue(p, before, `${club.name} serbest`);
      const spare = club.reserve.find((q) => q.deals.length === 0)!;
      const was = worthOf(spare);
      releaseReserve(state, club, spare);
      expect(spare.deals.map((d) => [d.kind, d.from, d.to])).toEqual([['release', club.id, null]]);
      sameValue(spare, was, `${club.name} rezervden serbest`);
    }
  });

  it('transferde değer eski ligin düzeyinde kalır, bir yılda yeni lige yaklaşır', () => {
    for (const [from, to] of [[rich, cheap], [cheap, rich]] as const) {
      const p = star(from, 3);
      const before = worthOf(p);
      executeTransfer(state, p, to, cashDeal(before), standardTerms(state, p, to, 3));
      sameValue(p, before, `${from.name} → ${to.name}`);
      if (to === cheap) expect(worthOf(p, 365)).toBeLessThan(p.value * 0.8);
      else expect(worthOf(p, 365)).toBeGreaterThan(p.value * 1.1);
    }
  });

  it('ön anlaşmayla gelen oyuncunun eski kulübü işlem kaydında kalır', () => {
    const p = star(cheap, 3);
    const before = worthOf(p);
    p.pre = { club: rich.id, terms: standardTerms(state, p, rich, 3) };
    expect(completePreContract(state, p)).toBe(true);
    expect(p.deals.map((d) => [d.kind, d.from, d.to])).toEqual([['release', cheap.id, null], ['free', null, rich.id]]);
    sameValue(p, before, 'ön anlaşma');
  });

  it('kariyere serbest başlayan oyuncu ilk kulübünün ligine de yavaş yaklaşır', () => {
    const p = state.players.filter((q) => q.clubId === null && q.deals.length === 0).sort((a, b) => b.value - a.value || a.id - b.id)[0]!;
    const before = worthOf(p);
    executeTransfer(state, p, rich, cashDeal(0), standardTerms(state, p, rich, 2));
    sameValue(p, before, 'ilk imza');
  });
});

describe('küme değişimi', () => {
  it('düşen ve çıkan kulübün piyasa payı bir günde yeni kümeninkine sıçramaz, yıllar içinde yaklaşır', () => {
    for (const nation of [0, ENG]) {
      const [top, low] = [1, 2].map((tier) => state.comps.find((c) => c.nation === nation && c.tier === tier)!);
      for (const [from, to] of [[top!, low!], [low!, top!]] as const) {
        const s = deserializeGame(serializeGame(state));
        const club = s.clubs[from.clubs[4]!]!;
        const share = (): number => marketContext(s).leagueOf!(club.id)!;
        const before = share();
        const target = marketContext(s).leagueOf!(to.clubs[4]!)!;
        expect(Math.abs(target - before)).toBeGreaterThan(0.05); // iki kümenin payı farklıdır
        const endSeason = (): void => {
          club.history.push({ season: s.season, comp: club.comp, pos: 9, pts: 40 });
        };
        endSeason();
        expect(share()).toBe(before); // lig bitti, devir henüz olmadı
        s.season += 1;
        s.today = fromYmd(s.season, 7, 1);
        club.comp = to.id;
        expect(share()).toBe(before);
        s.today = fromYmd(s.season + 1, 6, 30);
        expect((share() - before) / (target - before)).toBeCloseTo(1 - exp(-0.6), 2);
        for (let i = 0; i < 9; i++) {
          endSeason();
          s.season += 1;
        }
        s.today = fromYmd(s.season, 7, 1);
        expect(share()).toBeCloseTo(target, 2);
      }
    }
  });
});
