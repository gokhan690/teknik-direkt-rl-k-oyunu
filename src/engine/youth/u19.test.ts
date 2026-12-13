import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import type { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { newGame, play, playUntilSeason } from '../testkit';
import { deriveRng } from '../core/rng';
import { createGame } from '../sim/newGame';
import { agingOut, playU19Round, promoteUserYouth, releaseUserYouth, u19NewSeason, u19Pairings, u19Strength } from './u19';

const Y = BALANCE.youth;

function reason(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as EngineError).params?.reason;
  }
  return null;
}

describe('altyapı (U19)', () => {
  it('yeni oyunda her kulübün U19 kadrosu vardır; gençler A takım listesinde değildir', () => {
    const g = newGame();
    const ids = new Set(g.players.map((p) => p.id));
    for (const club of g.clubs) {
      expect(club.u19).toHaveLength(Y.u19Start);
      for (const p of club.u19) {
        expect(ids.has(p.id)).toBe(false);
        expect(p.clubId).toBe(club.id);
        expect(p.contract).toBeNull();
        const age = ageOn(p.birth, g.today);
        expect(age).toBeGreaterThanOrEqual(15);
        expect(age).toBeLessThan(Y.u19MaxAge);
      }
    }
    expect(stateProblems(g)).toEqual([]);
  });

  it('fikstür: her turda her takım bir kez oynar, iki devrede herkes herkesle ev ve deplasmanda karşılaşır', () => {
    const clubs = [0, 1, 2, 3, 4, 5];
    const seen = new Set<string>();
    for (let round = 0; round < 10; round++) {
      const pairs = u19Pairings(clubs, round);
      expect(pairs).toHaveLength(3);
      expect(new Set(pairs.flat()).size).toBe(6);
      for (const [h, a] of pairs) seen.add(`${h}-${a}`);
    }
    expect(seen.size).toBe(30);
    expect(u19Pairings([0, 1, 2], 0)).toHaveLength(1);
  });

  it('U19 ligi oynanır: puan durumu dolar, güçlü altyapı daha çok puan toplar', () => {
    const g = newGame();
    const comp = g.comps[0]!;
    const total = 2 * (comp.clubs.length - 1);
    for (let i = 0; i < total + 3; i++) playU19Round(g);
    expect(comp.u19.round).toBe(total);
    expect(comp.u19.table.every((r) => r.p === total)).toBe(true);
    const byStrength = [...comp.clubs].sort((a, b) => u19Strength(g.clubs[b]!) - u19Strength(g.clubs[a]!));
    const pts = (ids: number[]) => ids.reduce((s, id) => s + comp.u19.table.find((r) => r.club === id)!.pts, 0);
    expect(pts(byStrength.slice(0, 6))).toBeGreaterThan(pts(byStrength.slice(-6)));
    expect(g.clubs[comp.clubs[0]!]!.u19.some((p) => p.stats.apps > 0)).toBe(true);
  });

  it('kullanıcı genci A takıma çıkarır: yeni kimlik, sözleşme, kadro; küçük yaş ve dolu kadro reddedilir', () => {
    const g = newGame();
    const club = g.clubs[g.user.clubId]!;
    const young = club.u19.find((p) => ageOn(p.birth, g.today) < Y.promoteAge);
    if (young) expect(reason(() => promoteUserYouth(g, young.id))).toBe('tooYoung');
    const ready = club.u19.find((p) => ageOn(p.birth, g.today) >= Y.promoteAge)!;
    const oldId = ready.id;
    const squad = club.squad.length;
    const id = promoteUserYouth(g, oldId);
    expect(id).not.toBe(oldId);
    expect(club.squad).toContain(id);
    expect(club.squad).toHaveLength(squad + 1);
    expect(club.u19.some((p) => p.id === oldId || p.id === id)).toBe(false);
    const p = g.players[g.players.length - 1]!;
    expect(p.id).toBe(id);
    expect(p.contract).not.toBeNull();
    expect(p.known).toBe(100);
    expect(g.transfers.history.at(-1)).toMatchObject({ player: id, kind: 'youth', to: club.id });
    expect(stateProblems(g)).toEqual([]);
    expect(reason(() => promoteUserYouth(g, 999999))).toBe('noPlayer');

    const other = club.u19.find((y) => ageOn(y.birth, g.today) >= Y.promoteAge)!;
    const keep = club.squad;
    club.squad = Array.from({ length: BALANCE.transfer.squadMax }, (_, i) => keep[i % keep.length]!);
    expect(reason(() => promoteUserYouth(g, other.id))).toBe('squadFull');
    club.squad = keep;

    const count = club.u19.length;
    releaseUserYouth(g, other.id);
    expect(club.u19).toHaveLength(count - 1);
  });

  it('sezon devri: YZ kulüpleri genç çıkarır, yaşı dolanlar ayrılır, yeni kuşak gelir; kullanıcıya haber verilir', () => {
    const g = newGame();
    const user = g.clubs[g.user.clubId]!;
    const start = g.today;
    expect(agingOut(user, start + 365)).toBeGreaterThanOrEqual(0);
    playUntilSeason(g, g.season + 1);
    expect(stateProblems(g)).toEqual([]);
    const youthMoves = g.transfers.history.filter((t) => t.kind === 'youth');
    expect(youthMoves.length).toBeGreaterThanOrEqual((g.clubs.length - 1) * Y.intake[0]!);
    // Kullanıcının kulübüne altyapıdan otomatik oyuncu çıkmaz; yalnızca sözleşmeler bitince kadro güvencesinin birkaç acil oyuncusu gelebilir.
    expect(youthMoves.filter((t) => t.to === user.id).length).toBeLessThanOrEqual(4);
    for (const club of g.clubs) {
      expect(club.u19.length).toBeGreaterThanOrEqual(Y.u19Intake[0]!);
      expect(club.u19.length).toBeLessThanOrEqual(Y.u19Max);
      expect(club.u19.every((p) => ageOn(p.birth, g.today) < Y.u19MaxAge)).toBe(true);
    }
    expect(g.inbox.some((m) => m.key === 'inbox.youthIntake')).toBe(true);
    expect(g.comps.every((c) => c.u19.round === 0)).toBe(true);
  }, 60000);

  it('gençler sezon içinde gelişir', () => {
    const g = newGame();
    const club = g.clubs[3]!;
    const before = club.u19.reduce((s, p) => s + p.ca, 0);
    play(g, 120);
    const ids = new Set(club.u19.map((p) => p.id));
    expect(ids.size).toBe(Y.u19Start);
    expect(club.u19.reduce((s, p) => s + p.ca, 0)).toBeGreaterThan(before);
    expect(g.comps[club.comp]!.u19.round).toBeGreaterThan(5);
  }, 60000);
});

describe('hafif kıta kulübünün yurt içi takviyesi', () => {
  // Hafif kulübün ligi oynanmaz: sezon başında gençlerin yanında itibar düzeyinden birkaç yetişkin oyuncu gelir.
  const g = createGame({ seed: 'hafif-takviye', managerName: 'Test', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });
  const light = new Set(g.world.light);
  const firstId = g.nextPlayerId;
  const before = new Map(g.clubs.map((c) => [c.id, c.squad.length]));
  u19NewSeason(g, deriveRng(g.meta.seed, 'u19', 'test'));
  const signed = g.transfers.history.filter((t) => t.kind === 'free' && t.player >= firstId);

  it('her hafif kulübe 2–3 yetişkin, kulübün ülkesinden ve sözleşmeli gelir; lig kulübüne gelmez', () => {
    expect(light.size).toBeGreaterThan(0);
    for (const club of g.clubs) {
      const mine = signed.filter((t) => t.to === club.id);
      if (!light.has(club.nation)) {
        expect(mine).toHaveLength(0);
        continue;
      }
      expect(mine.length).toBeGreaterThanOrEqual(BALANCE.youth.lightSigns[0]!);
      expect(mine.length).toBeLessThanOrEqual(BALANCE.youth.lightSigns[1]!);
      expect(club.squad.length).toBeGreaterThan(before.get(club.id)!);
      for (const t of mine) {
        const p = g.players.find((x) => x.id === t.player)!;
        expect(p.clubId).toBe(club.id);
        expect(p.nation).toBe(club.nation);
        expect(p.contract).not.toBeNull();
        const age = ageOn(p.birth, g.today);
        expect(age).toBeGreaterThanOrEqual(BALANCE.youth.lightSignAge[0]!);
        expect(age).toBeLessThanOrEqual(BALANCE.youth.lightSignAge[1]!);
      }
    }
  });

  it('takviyenin düzeyi kulübün itibar düzeyine yakındır (gençlerden belirgin yüksek)', () => {
    const W = BALANCE.world;
    const gaps = signed.map((t) => {
      const p = g.players.find((x) => x.id === t.player)!;
      return p.ca - (W.caBase + g.clubs[t.to!]!.rep * W.caPerRep);
    });
    const mean = gaps.reduce((s, x) => s + x, 0) / gaps.length;
    expect(mean).toBeGreaterThan(-8);
    expect(stateProblems(g)).toEqual([]);
  });
});
