import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd, toYmd, weekdayOf } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { advance } from '../sim/advance';
import { finishUserMatch } from '../sim/userMatch';
import { newGame, playUntilSeason } from '../testkit';
import { squadOf } from '../world/lookup';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { newWorldGame } from '../testkit';
import { createYouth, endSeason, ensureSquad, importPlayers, scheduleFixtures, startSeason } from './season';

describe('fikstür', () => {
  it('her kulüp 34 maç oynar: her hafta bir maç, 17 iç saha 17 deplasman', () => {
    const g = newGame('fikstur');
    const league = g.fixtures.filter((f) => f.cup < 0);
    expect(league).toHaveLength(2 * 18 * 17);
    for (const club of g.clubs) {
      const mine = league.filter((f) => f.home === club.id || f.away === club.id);
      expect(mine).toHaveLength(34);
      expect(mine.filter((f) => f.home === club.id)).toHaveLength(17);
      expect(new Set(mine.map((f) => f.round)).size).toBe(34);
      expect(new Set(mine.map((f) => f.day)).size).toBe(34);
      for (const f of mine) expect(f.comp).toBe(club.comp);
    }
  });

  it('maçlar güne göre sıralıdır, kimlik indekstir, lig günleri kademeye göredir', () => {
    const g = newGame('fikstur');
    g.fixtures.forEach((f, i) => {
      expect(f.id).toBe(i);
      if (i > 0) expect(f.day).toBeGreaterThanOrEqual(g.fixtures[i - 1]!.day);
      if (f.cup < 0) expect(weekdayOf(f.day)).toBe(g.comps[f.comp]!.weekday);
      else if (g.cups[f.cup]!.kind === 5) expect([2, 6]).toContain(weekdayOf(f.day)); // play-off: çarşamba yarı final, pazar final
      else expect([1, 2, 3]).toContain(weekdayOf(f.day));
    });
    expect(toYmd(g.fixtures[0]!.day).month).toBe(8);
    expect(g.fixtures[g.fixtures.length - 1]!.day).toBeLessThanOrEqual(fromYmd(2027, 5, 31));
  });

  it('aynı tohum aynı fikstürü verir; yeni sezonda fikstür değişir', () => {
    const a = newGame('fikstur');
    const b = newGame('fikstur');
    expect(a.fixtures).toEqual(b.fixtures);
    const opening = () => a.fixtures.filter((f) => f.cup < 0).slice(0, 9).map((f) => [f.home, f.away]);
    const first = opening();
    a.season++;
    scheduleFixtures(a);
    expect(opening()).not.toEqual(first);
  });
});

describe('sezon sonu ve yeni sezon', () => {
  it('sezon sonu arşiv yazar, küme değişimini belirler ve kullanıcıdan onay bekler', () => {
    const g = newGame('sezon');
    // Tabloyu elle sırala: kimlik sırası = puan sırası.
    for (const comp of g.comps) comp.table.forEach((row, i) => (row.pts = 100 - i));
    endSeason(g);
    expect(g.pending).toEqual({ kind: 'seasonEnd', season: 2026 });
    const archive = g.archive[0]!;
    expect(archive.season).toBe(2026);
    const [top, second] = archive.comps;
    expect(top!.relegated).toEqual(top!.order.slice(-3));
    expect(top!.promoted).toEqual([]);
    expect(second!.promoted).toEqual(second!.order.slice(0, 3));
    expect(second!.relegated).toEqual([]);
    for (const club of g.clubs) expect(club.history).toHaveLength(1);
    expect(g.inbox.some((i) => i.key === 'inbox.seasonEnd')).toBe(true);
  });

  it('yeni sezon: küme değişimi uygulanır, istatistikler sıfırlanır, durum tutarlı kalır', () => {
    const g = newGame('sezon');
    for (const comp of g.comps) comp.table.forEach((row, i) => (row.pts = 100 - i));
    for (const p of g.players) p.stats.apps = 3;
    endSeason(g);
    const archive = g.archive[0]!;
    const down = archive.comps[0]!.relegated;
    const up = archive.comps[1]!.promoted;
    g.pending = null;
    g.today = fromYmd(2027, 7, 1);
    const before = g.players.length;
    startSeason(g);

    expect(g.season).toBe(2027);
    for (const id of down) expect(g.clubs[id]!.comp).toBe(1);
    for (const id of up) expect(g.clubs[id]!.comp).toBe(0);
    expect(g.comps.map((c) => c.clubs.length)).toEqual([18, 18]);
    expect(stateProblems(g)).toEqual([]);
    expect(g.fixtures.filter((f) => f.cup < 0)).toHaveLength(612);
    expect(g.fixtures.every((f) => !f.played)).toBe(true);
    expect(g.transfers.window).toBe(1);
    for (const p of g.players) {
      expect(p.stats.apps).toBe(0);
      if (p.clubId !== null) expect(p.contract!.end).toBeGreaterThanOrEqual(g.today);
    }
    const veteran = g.players.find((p) => p.history.length > 0)!;
    expect(veteran.history[0]).toMatchObject({ season: 2026, apps: 3 });
    // Altyapıdan gelenler var, emekli olanlar ayrıldı.
    expect(g.players.some((p) => ageOn(p.birth, g.today) <= 18 && p.history.length === 0)).toBe(true);
    expect(g.players.length).not.toBe(before);
    expect(g.transfers.history.some((t) => t.kind === 'youth')).toBe(true);
  });

  it('tam bir sezon oynanınca durum tutarlıdır ve herkes 34 maç yapmıştır', () => {
    const g = newGame('tam-sezon', 20);
    while (g.pending?.kind !== 'seasonEnd') playUntilSeasonEndStep(g);
    for (const comp of g.comps) {
      for (const row of comp.table) expect(row.p).toBe(34);
      const pts = comp.table.map((r) => r.pts);
      expect([...pts].sort((a, b) => b - a)).toEqual(pts);
    }
    expect(stateProblems(g)).toEqual([]);
    playUntilSeason(g, 2027);
    expect(stateProblems(g)).toEqual([]);
    for (const club of g.clubs) {
      expect(club.squad.length).toBeGreaterThanOrEqual(16);
      expect(club.squad.length).toBeLessThanOrEqual(45);
    }
  }, 60000);
});

/** testkit.play sezon sonunu da onaylar; burada onaydan önce durmak isteniyor. */
function playUntilSeasonEndStep(g: GameState): void {
  g.clubs[g.user.clubId!]!.board.confidence = 100; // kovulma sezon döngüsünü kilitlemesin
  const result = advance(g, { maxDays: 30 });
  if (result.stop === 'match') finishUserMatch(g);
}

describe('kadro güvencesi ve altyapı', () => {
  it('altyapı oyuncusu genç, sözleşmeli ve kulübün kadrosundadır', () => {
    const g = newGame('altyapi');
    const club = g.clubs[3]!;
    const p = createYouth(g, deriveRng('y'), club, 13, false);
    expect(ageOn(p.birth, g.today)).toBeLessThanOrEqual(18);
    expect(club.squad).toContain(p.id);
    expect(p.contract).not.toBeNull();
    expect(p.pa).toBeGreaterThan(p.ca);
    expect(stateProblems(g)).toEqual([]);
  });

  it('kalecisiz kalan YZ kulübü kaleci bulur; kullanıcının kulübü yalnızca çok eksikse tamamlanır', () => {
    const g = newGame('guvence', 0);
    const ai = g.clubs[5]!;
    for (const p of squadOf(g, ai)) {
      if (p.pos[0]! >= 15) {
        ai.squad = ai.squad.filter((id) => id !== p.id);
        ai.tactic.slots.forEach((s) => (s.player = s.player === p.id ? null : s.player));
        ai.tactic.bench = ai.tactic.bench.filter((id) => id !== p.id);
        p.clubId = null;
        p.contract = null;
      }
    }
    expect(ensureSquad(g, ai, deriveRng('g'))).toBeGreaterThanOrEqual(2);
    expect(squadOf(g, ai).filter((p) => p.pos[0]! >= 15).length).toBeGreaterThanOrEqual(2);

    const user = g.clubs[0]!;
    expect(ensureSquad(g, user, deriveRng('g'))).toBe(0);
    expect(stateProblems(g)).toEqual([]);
  });
});

describe('dış pazar', () => {
  it('yüklenmeyen ligli ülke varsa her sezon o ülkelerden, hepsi yüklüyse dünyanın geri kalanından yabancı serbest oyuncu gelir', () => {
    const g = newGame('dis-pazar');
    const before = g.players.length;
    const count = importPlayers(g);
    expect(count).toBeGreaterThan(0);
    const fresh = g.players.slice(before);
    expect(fresh.length).toBe(count);
    for (const p of fresh) {
      expect(p.clubId).toBeNull();
      expect(p.nation).not.toBe(0);
      expect(ageOn(p.birth, g.today)).toBeGreaterThanOrEqual(22);
      expect(ageOn(p.birth, g.today)).toBeLessThanOrEqual(29);
    }
    // Aynı tohum ve sezon aynı oyuncuları verir (kendi RNG akışı).
    const again = newGame('dis-pazar');
    importPlayers(again);
    expect(again.players.slice(before).map((p) => `${p.first} ${p.last} ${p.ca}`)).toEqual(fresh.map((p) => `${p.first} ${p.last} ${p.ca}`));
    expect(stateProblems(g)).toEqual([]);
    const playable = DEFAULT_PACK.nations.map((n, i) => (n.leagues.length > 0 ? i : -1)).filter((i) => i >= 0);
    // Bütün ligli ülkeler yüklüyken de birkaç oyuncu gelir: ligi pakette olmayan ülkelerden, en büyük kulüplerin düzeyinde.
    const world = newWorldGame('dis-pazar', 0, playable);
    const start = world.players.length;
    expect(importPlayers(world)).toBe(BALANCE.world.importsWorld);
    const abroad = world.players.slice(start);
    expect(abroad).toHaveLength(BALANCE.world.importsWorld);
    for (const p of abroad) {
      expect(p.clubId).toBeNull();
      expect(DEFAULT_PACK.nations[p.nation]!.leagues).toHaveLength(0);
    }
    expect(Math.max(...abroad.map((p) => p.ca))).toBeGreaterThanOrEqual(140);
    expect(stateProblems(world)).toEqual([]);
  });
});
