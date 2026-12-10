import { describe, expect, it } from 'vitest';
import { P, POS_COUNT } from '../model/attrs';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { FORMATIONS, pickFormation } from './formations';
import { defaultRole, roleAllowed, ROLES, ROLES_BY_POS } from './roles';
import { pickLineup, selectionScore } from './select';
import { changeFormation, cloneTactic, createTactic, tacticProblems } from './tactic';

describe('dizilişler ve roller', () => {
  it('her dizilişte 11 mevki vardır, ilki kalecidir, tek kaleci bulunur', () => {
    for (const f of FORMATIONS) {
      expect(f.slots).toHaveLength(11);
      expect(f.slots[0]!.pos).toBe(P.GK);
      expect(f.slots.filter((s) => s.pos === P.GK)).toHaveLength(1);
      for (const s of f.slots) {
        expect(s.x).toBeGreaterThanOrEqual(0);
        expect(s.x).toBeLessThanOrEqual(1);
      }
    }
    expect(new Set(FORMATIONS.map((f) => f.key)).size).toBe(FORMATIONS.length);
  });

  it('22 diziliş: üçlü, dörtlü ve beşli savunmalar; ilk dokuzun sırası kayıt biçimidir', () => {
    expect(FORMATIONS.slice(0, 9).map((f) => f.key)).toEqual(['4-4-2', '4-2-3-1', '4-3-3', '4-1-4-1', '3-5-2', '5-3-2', '4-4-1-1', '3-4-3', '4-3-1-2']);
    expect(FORMATIONS).toHaveLength(22);
    expect(BALANCE.tactics.formationWeight).toHaveLength(FORMATIONS.length);
    for (const f of FORMATIONS) {
      // Ad, sahadaki oyuncu sayılarıyla tutarlıdır: ilk rakam savunma hattı, toplam 10 saha oyuncusu.
      const lines = f.key.split('-').map(Number);
      expect(lines.reduce((a, b) => a + b, 0), f.key).toBe(10);
      const backs = f.slots.filter((s) => s.pos === P.DL || s.pos === P.DC || s.pos === P.DR || ((s.pos === P.WBL || s.pos === P.WBR) && lines[0] === 5)).length;
      expect(backs, f.key).toBe(lines[0]);
      // Aynı mevkide iki oyuncu aynı yatay konumda durmaz.
      expect(new Set(f.slots.map((s) => `${s.pos}:${s.x}`)).size, f.key).toBe(11);
    }
  });

  it('YZ diziliş tercihi: her diziliş seçilebilir, yaygın olanlar daha sık gelir', () => {
    const rng = deriveRng('dizilis', 'test');
    const seen = new Array<number>(FORMATIONS.length).fill(0);
    for (let i = 0; i < 6000; i++) seen[pickFormation(rng)]!++;
    for (const n of seen) expect(n).toBeGreaterThan(0);
    expect(seen[1]!).toBeGreaterThan(seen[14]! * 4);
    // Seçilen her dizilişte YZ geçerli bir 11 kurabilir.
    const g = newGame('dizilis');
    for (let f = 0; f < FORMATIONS.length; f++) {
      const club = g.clubs[f]!;
      const tactic = createTactic(f);
      pickLineup(tactic, squadOf(g, club), () => true, 9);
      expect(tacticProblems(tactic, new Set(club.squad)), FORMATIONS[f]!.key).toEqual([]);
    }
  });

  it('her mevkinin en az bir rolü vardır ve varsayılan rol o mevkide oynanabilir', () => {
    for (let pos = 0; pos < POS_COUNT; pos++) {
      expect(ROLES_BY_POS[pos]!.length).toBeGreaterThan(0);
      expect(roleAllowed(defaultRole(pos), pos)).toBe(true);
    }
    expect(roleAllowed(0, P.ST)).toBe(false);
    expect(new Set(ROLES.map((r) => r.key)).size).toBe(ROLES.length);
  });
});

describe('taktik doğrulama', () => {
  it('yeni taktik yapısal olarak geçerlidir, yalnızca oyuncular eksiktir', () => {
    for (let f = 0; f < FORMATIONS.length; f++) expect(tacticProblems(createTactic(f))).toEqual(['empty']);
  });

  it('sorunları tek tek bildirir', () => {
    const g = newGame();
    const club = g.clubs[0]!;
    const squad = new Set(club.squad);
    expect(tacticProblems(club.tactic, squad, () => true)).toEqual([]);

    const dup = cloneTactic(club.tactic);
    dup.slots[1]!.player = dup.slots[2]!.player;
    expect(tacticProblems(dup, squad)).toContain('duplicate');

    const foreign = cloneTactic(club.tactic);
    foreign.slots[1]!.player = g.clubs[1]!.squad[0]!;
    expect(tacticProblems(foreign, squad)).toContain('notInSquad');

    const role = cloneTactic(club.tactic);
    role.slots[0]!.role = 17;
    expect(tacticProblems(role, squad)).toContain('role');

    const instruction = cloneTactic(club.tactic);
    instruction.mentality = 9;
    expect(tacticProblems(instruction, squad)).toContain('instruction');

    expect(tacticProblems(club.tactic, squad, () => false)).toContain('unavailable');
    expect(tacticProblems({ ...club.tactic, formation: 99 })).toEqual(['formation']);
  });

  it('yeni takım talimatları varsayılanla doğar ve aralık dışı değerleri reddedilir', () => {
    const base = createTactic(0);
    expect(base).toMatchObject({ counter: 0, counterPress: 0, timeWasting: 1, offsideTrap: 0 });
    const only = (patch: Partial<typeof base>) => tacticProblems({ ...createTactic(0), ...patch }).includes('instruction');
    expect(only({})).toBe(false);
    expect(only({ counter: 1, counterPress: 1, timeWasting: 3, offsideTrap: 1 })).toBe(false);
    expect(only({ counter: 2 })).toBe(true);
    expect(only({ counterPress: -1 })).toBe(true);
    expect(only({ timeWasting: 0 })).toBe(true);
    expect(only({ offsideTrap: 0.5 })).toBe(true);
  });

  it('diziliş değişince oyuncular yerinde kalır, roller yeni mevkiye uyar', () => {
    const g = newGame();
    const tactic = cloneTactic(g.clubs[0]!.tactic);
    const before = tactic.slots.map((s) => s.player);
    for (let f = 0; f < FORMATIONS.length; f++) {
      changeFormation(tactic, f);
      expect(tactic.slots.map((s) => s.player)).toEqual(before);
      expect(tacticProblems(tactic, new Set(g.clubs[0]!.squad))).toEqual([]);
    }
  });
});

describe('kadro seçimi', () => {
  it('11 farklı oynayabilir oyuncu ve yedekler seçer; kaleye kaleci koyar', () => {
    const g = newGame('secim');
    for (const club of g.clubs.slice(0, 6)) {
      const squad = squadOf(g, club);
      const injured = new Set(squad.slice(0, 4).map((p) => p.id));
      for (let f = 0; f < FORMATIONS.length; f++) {
        const tactic = createTactic(f);
        pickLineup(tactic, squad, (p) => !injured.has(p.id), 9);
        const ids = tactic.slots.map((s) => s.player!);
        expect(new Set([...ids, ...tactic.bench]).size).toBe(11 + tactic.bench.length);
        expect(tactic.bench.length).toBe(9);
        for (const id of [...ids, ...tactic.bench]) expect(injured.has(id)).toBe(false);
        const keeper = squad.find((p) => p.id === ids[0])!;
        expect(keeper.pos[P.GK]!).toBeGreaterThanOrEqual(15);
        expect(tacticProblems(tactic, new Set(club.squad))).toEqual([]);
      }
    }
  });

  it('keep=true geçerli oyunculara dokunmaz, yalnızca boşalanı doldurur', () => {
    const g = newGame('koru');
    const club = g.clubs[2]!;
    const squad = squadOf(g, club);
    const tactic = cloneTactic(club.tactic);
    const before = tactic.slots.map((s) => s.player);
    const out = before[5]!;
    pickLineup(tactic, squad, (p) => p.id !== out, 9, true);
    tactic.slots.forEach((slot, i) => {
      if (i !== 5) expect(slot.player).toBe(before[i]);
    });
    expect(tactic.slots[5]!.player).not.toBe(out);
    expect(tactic.bench).not.toContain(out);
  });

  it('yorgun oyuncunun seçim puanı düşer', () => {
    const g = newGame();
    const p = squadOf(g, g.clubs[0]!)[5]!;
    const fresh = selectionScore(p, P.MC);
    p.cond = 50;
    expect(selectionScore(p, P.MC)).toBeLessThan(fresh);
  });
});
