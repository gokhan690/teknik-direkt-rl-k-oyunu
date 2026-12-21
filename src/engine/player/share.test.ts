/**
 * A5: süre payının payı ve paydası aynı yarışmayı ve aynı dönemi kapsar. Lig payı = lig dakikası / (oyuncunun
 * kulüplerinde bulunduğu günlerde oynanan lig maçı × 90); kupa dakikası lig payını şişirmez; sezon içinde kulüp
 * değiştiren oyuncunun paydası kulüp dönemlerinden gelir; geçen sezon gerçek dakikayla girer; sezon devrinde ve
 * transfer gününde pay sıçramaz.
 */

import { describe, expect, it } from 'vitest';
import { fromYmd } from '../core/gameDate';
import type { GameState, Player, PlayerStats } from '../model/state';
import { newGame, play, playUntilSeason } from '../testkit';
import { standardTerms } from '../transfer/contract';
import { cashDeal } from '../transfer/deal';
import { executeTransfer } from '../transfer/market';
import { emptyStats } from './generate';
import { SCOPE_LEAGUE } from './stats';
import { availability, marketContext, marketValue, trackRecord, type MarketContext } from './value';

function stats(mins: number, apps: number, rated = 0, avg = 0): PlayerStats {
  return { ...emptyStats(), apps, mins, rated, ratingSum: rated * avg };
}

/** Kulübü en az `games` lig maçı oynamış, kullanıcıya ait olmayan bir oyuncu (oynanmış fikstüre kadar ilerletilir). */
function clubWithLeagueGames(g: GameState, games: number): number {
  for (let i = 0; i < 200; i++) {
    const ctx = marketContext(g);
    const club = g.clubs.find((c) => c.id !== g.user.clubId && ctx.played[c.id]! >= games);
    if (club) return club.id;
    play(g, 3);
  }
  throw new Error('lig ilerlemedi');
}

describe('süre payı: aynı yarışma, aynı dönem', () => {
  it('takım 10 lig maçı oynamışken yalnız kupada 900 dakika oynayan oyuncunun lig payı %0; kupa katkısı kendi payında kalır', () => {
    const g = newGame('pay-kupa', 0);
    const clubId = clubWithLeagueGames(g, 10);
    const ctx = marketContext(g);
    const leagueGames = ctx.played[clubId]!;
    const p: Player = { ...g.players.find((x) => x.clubId === clubId)!, rec: undefined, history: [], seasonAvail: null };
    p.stats = stats(900, 10, 10, 70);
    p.lines = [{ club: clubId, scope: 1, comp: 0, stats: stats(900, 10, 10, 70) }];
    const avail = availability(p, ctx)!;
    expect(avail.league).toBe(leagueGames);
    const track = trackRecord(p, ctx);
    expect(track.share).toBe(0);
    // Bütün yarışmalarda: 900 dk / (oynayabileceği lig + kupa maçı × 90).
    expect(track.allShare).toBeCloseTo(Math.min(1, 900 / (avail.all * 90)), 6);
    // Değer lig payıyla biçilir: aynı 900 dakikayı ligde oynayan oyuncu daha değerlidir.
    const league: Player = { ...p, lines: [{ club: clubId, scope: SCOPE_LEAGUE, comp: g.clubs[clubId]!.comp, stats: stats(900, 10, 10, 70) }] };
    expect(trackRecord(league, ctx).share).toBeCloseTo(Math.min(1, 900 / (leagueGames * 90)), 6);
    expect(marketValue(league, g.today, ctx)).toBeGreaterThan(marketValue(p, g.today, ctx));
  });

  it('sezon içinde kulüp değiştiren oyuncunun paydası kulüp dönemlerinin toplamıdır; transfer günü pay sıçramaz', () => {
    const g = newGame('pay-donem', 0);
    const fromId = clubWithLeagueGames(g, 8);
    const p = g.players.find((x) => x.clubId === fromId && x.contract !== null && !x.loan && x.stats.mins > 300)!;
    const ctx0 = marketContext(g);
    const before = trackRecord(p, ctx0);
    const games0 = availability(p, ctx0)!.league;
    // Başka kulübe, oynadığı lig maçı sayısı farklı olsa da: o güne kadarki pay aynı kalır.
    const to = g.clubs.find((c) => c.id !== fromId && c.id !== g.user.clubId)!;
    const moved = g.today;
    executeTransfer(g, p, to, cashDeal(0), standardTerms(g, p, to, 3));
    const ctx1 = marketContext(g);
    expect(availability(p, ctx1)!.league).toBe(games0);
    expect(trackRecord(p, ctx1).share).toBeCloseTo(before.share!, 9);
    // Yeni kulübün sonraki maçları paydaya eklenir, eski kulübünkiler eklenmez.
    play(g, 21);
    const ctx2 = marketContext(g);
    const after = availability(p, ctx2)!.league;
    const newGames = g.fixtures.filter((f) => f.played && f.cup < 0 && f.day >= moved && (f.home === to.id || f.away === to.id)).length;
    expect(after).toBe(games0 + newGames);
    expect(newGames).toBeGreaterThan(0);
  });

  it('geçen sezon gerçek dakikayla girer: on kez birer dakikalık yedeklik on tam maç sayılmaz', () => {
    const g = newGame('pay-gecen', 0);
    const base = g.players.find((x) => x.clubId !== null && x.clubId !== g.user.clubId)!;
    const ctx: MarketContext = { played: [], total: [], heat: [], leagueDays: g.clubs.map(() => []), allDays: g.clubs.map(() => []) };
    const line = (mins: number, apps: number) => ({ season: g.season - 1, clubId: base.clubId, scope: SCOPE_LEAGUE, apps, goals: 0, assists: 0, avg: 0, comp: 0, mins, starts: mins >= 90 * apps ? apps : 0 });
    const avail = { season: g.season - 1, league: 34, all: 36, rated: 0, ratingSum: 0 };
    const subs: Player = { ...base, rec: undefined, stats: emptyStats(), lines: [], history: [line(10, 10)], seasonAvail: avail };
    const full: Player = { ...base, rec: undefined, stats: emptyStats(), lines: [], history: [line(900, 10)], seasonAvail: avail };
    expect(trackRecord(subs, ctx).share).toBeCloseTo(10 / (34 * 90), 9);
    expect(trackRecord(full, ctx).share).toBeCloseTo(900 / (34 * 90), 9);
  });

  it('sezon devrinde süre payı ve performans sıçramaz: biten sezonun son günü ile yeni sezonun ilk günü aynıdır', () => {
    const g = newGame('pay-devir', 0);
    const start = g.season;
    // Biten sezonun son maç gününden sonra, devirden önce.
    let last = 0;
    for (const f of g.fixtures) if (f.day > last) last = f.day;
    play(g, last + 1 - g.today);
    const ctx0 = marketContext(g);
    const watched = g.players.filter((p) => p.clubId !== null && p.clubId !== g.user.clubId && p.contract !== null && p.contract.end > fromYmd(start + 2, 1, 1));
    const before = new Map(watched.map((p) => [p.id, trackRecord(p, ctx0)]));
    playUntilSeason(g, start + 1);
    const ctx1 = marketContext(g);
    let compared = 0;
    for (const p of watched) {
      const b = before.get(p.id)!;
      const a = trackRecord(p, ctx1);
      if (b.share === null) continue;
      expect(a.share).toBeCloseTo(b.share, 9);
      expect(a.perf).toBeCloseTo(b.perf, 9);
      compared++;
    }
    expect(compared).toBeGreaterThan(200);
  });
});
