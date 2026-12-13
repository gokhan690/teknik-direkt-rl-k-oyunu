import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import type { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { runQuery } from '../sim/queries';
import { newGame, play } from '../testkit';
import { shownAttrs } from '../views/common';
import { fogWidth, rawExtra } from '../views/fog';
import { cancelScouting, SCOUT, scoutCount, scoutWeek, startScouting } from './scouting';

const S = BALANCE.scouting;

function reason(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as EngineError).params?.reason;
  }
  return null;
}

describe('scouting', () => {
  it('başlangıç bilgisi: kendi oyuncusu tam, ligdeki rakip iyi, öteki lig ve serbestler az bilinir', () => {
    const g = newGame();
    const user = g.clubs[g.user.clubId]!;
    for (const p of g.players) {
      if (p.clubId === null) expect(p.known).toBe(S.knownFree);
      else if (p.clubId === user.id) expect(p.known).toBe(100);
      else expect(p.known).toBe(g.clubs[p.clubId]!.comp === user.comp ? S.knownLeague : S.knownNation);
    }
  });

  it('sis genişliği bilgiyle daralır, tam bilgide sıfırdır', () => {
    expect(fogWidth(100)).toBe(0);
    expect(fogWidth(S.exact)).toBe(0);
    let last = 99;
    for (let known = 0; known <= 100; known += 5) {
      const w = fogWidth(known);
      expect(w).toBeLessThanOrEqual(last);
      last = w;
    }
    expect(fogWidth(0)).toBeGreaterThanOrEqual(5);
  });

  it('sisli oyuncunun aralığı gerçeği içerir, sorgular arasında değişmez; kendi oyuncusu kesindir', () => {
    const g = newGame();
    const own = g.players.find((p) => p.clubId === g.user.clubId)!;
    const mine = runQuery(g, 'player', { id: own.id });
    expect(mine.known).toBe(100);
    expect(mine.attrs).toEqual(mine.attrsHi);
    expect(mine.ovr).toBe(mine.ovrHi);

    let wide = 0;
    for (const p of g.players.filter((x) => x.clubId !== g.user.clubId).slice(0, 60)) {
      const v = runQuery(g, 'player', { id: p.id });
      // Az maç oynamış gencin aralığı ayrıca genişler (madde 8).
      const w = fogWidth(p.known) + rawExtra(g, p);
      expect(w).toBeGreaterThan(0);
      const shown = shownAttrs(p);
      v.attrs.forEach((lo, i) => {
        const truth = shown[i]!;
        expect(lo).toBeLessThanOrEqual(truth);
        expect(v.attrsHi[i]!).toBeGreaterThanOrEqual(truth);
        expect(v.attrsHi[i]! - lo).toBeLessThanOrEqual(w);
        if (v.attrsHi[i]! > lo) wide++;
      });
      expect(v.ovrHi).toBeGreaterThanOrEqual(v.ovr);
      expect(v.potHi).toBeGreaterThanOrEqual(v.pot);
      expect(runQuery(g, 'player', { id: p.id })).toEqual(v);
    }
    expect(wide).toBeGreaterThan(500);
  });

  it('oyuncu görevi: süre sonunda tam bilgi ve rapor', () => {
    const g = newGame();
    const target = g.players.find((p) => p.clubId !== null && p.clubId !== g.user.clubId)!;
    const id = startScouting(g, SCOUT.player, target.id);
    expect(g.scouting.missions).toHaveLength(1);
    expect(runQuery(g, 'player', { id: target.id }).scouted).toBe(true);
    expect(reason(() => startScouting(g, SCOUT.player, target.id))).toBe('scoutDuplicate');
    play(g, S.days[0]! + 7);
    expect(g.scouting.missions).toHaveLength(0);
    expect(target.known).toBe(100);
    expect(g.scouting.reports[0]).toMatchObject({ kind: SCOUT.player, target: target.id, players: [target.id] });
    expect(g.scouting.reports[0]!.id).toBeGreaterThan(id);
    expect(g.inbox.some((m) => m.key === 'inbox.scoutReport')).toBe(true);
    const view = runQuery(g, 'player', { id: target.id });
    expect(view.attrs).toEqual(view.attrsHi);
    expect(stateProblems(g)).toEqual([]);
  }, 60000);

  it('lig, genç ve serbest görevleri kapsamındaki oyuncuları tanıtır ve en iyilerini önerir', () => {
    const g = newGame();
    const user = g.clubs[g.user.clubId]!;
    const otherComp = g.comps.find((c) => c.id !== user.comp)!;
    while (scoutCount(g) < 3) user.staff.push({ ...user.staff.find((s) => s.role === 2)!, id: g.nextStaffId++ });
    expect(scoutCount(g)).toBe(3);
    startScouting(g, SCOUT.comp, otherComp.id);
    startScouting(g, SCOUT.young, -1);
    startScouting(g, SCOUT.free, 0);
    expect(reason(() => startScouting(g, SCOUT.comp, 0))).toBe('scoutsBusy');
    for (let week = 0; week < 6; week++) {
      g.today += 7;
      scoutWeek(g);
    }
    expect(g.scouting.missions).toHaveLength(0);
    expect(g.scouting.reports).toHaveLength(3);
    const by = (kind: number) => g.scouting.reports.find((r) => r.kind === kind)!;
    const players = (kind: number) => by(kind).players.map((id) => g.players.find((p) => p.id === id)!);
    expect(players(SCOUT.comp)).toHaveLength(S.reportSize);
    expect(players(SCOUT.comp).every((p) => g.clubs[p.clubId!]!.comp === otherComp.id && p.known > S.knownNation)).toBe(true);
    expect(players(SCOUT.young).every((p) => ageOn(p.birth, g.today) <= 22 && p.clubId !== user.id)).toBe(true);
    expect(players(SCOUT.free).every((p) => p.clubId === null && p.known > S.knownFree)).toBe(true);
    const view = runQuery(g, 'scouting');
    expect(view.reports).toHaveLength(3);
    expect(view.reports.find((r) => r.kind === SCOUT.comp)!.name).toBe(otherComp.name);
    expect(view.busy).toBe(0);
  });

  it('geçersiz görevler reddedilir, görev iptal edilebilir', () => {
    const g = newGame();
    const own = g.players.find((p) => p.clubId === g.user.clubId)!;
    expect(reason(() => startScouting(g, 9, 0))).toBe('scoutKind');
    expect(reason(() => startScouting(g, SCOUT.player, 999999))).toBe('noPlayer');
    expect(reason(() => startScouting(g, SCOUT.player, own.id))).toBe('ownPlayer');
    expect(reason(() => startScouting(g, SCOUT.comp, 99))).toBe('noComp');
    const id = startScouting(g, SCOUT.free, 0);
    expect(reason(() => cancelScouting(g, id + 1))).toBe('noMission');
    cancelScouting(g, id);
    expect(g.scouting.missions).toHaveLength(0);
  });

  it('kullanıcının maçında oynayan rakipler daha iyi tanınır', () => {
    const g = newGame();
    const user = g.user.clubId;
    play(g, 60);
    const fixture = g.fixtures.find((f) => f.played && (f.home === user || f.away === user))!;
    const rival = fixture.home === user ? fixture.away : fixture.home;
    const known = g.players.filter((p) => p.clubId === rival).map((p) => p.known);
    expect(Math.max(...known)).toBeGreaterThan(S.knownLeague);
    expect(Math.max(...known)).toBeLessThanOrEqual(S.matchCap);
  }, 60000);
});
