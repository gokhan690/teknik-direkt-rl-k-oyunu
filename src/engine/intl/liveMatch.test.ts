/** Milli maçın canlı oynanması ve maç/taktik/rapor görünümleri: kulüp maçıyla aynı motor, kulüpten ayrı kayıt. */
import { beforeAll, describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { P } from '../model/attrs';
import { INTL_ID, nationTeam } from '../model/friendly';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { hashGame, runQuery } from '../sim/queries';
import {
  autoPickUserLineup, finishUserMatch, loadPreset, savePreset, setUserFormation, setUserPlan, setUserTactic, setUserWatch, startUserMatch, stepUserMatch, undoUserTactic, userMatchPlan, userMatchTactic, userSubstitute,
} from '../sim/userMatch';
import { newWorldGame, resolveStop } from '../testkit';
import { cloneTactic, tacticProblems } from '../tactics/tactic';
import { toggleShortlist } from '../transfer/offers';
import { toOverall } from '../views/common';
import { ROLES } from '../tactics/roles';
import { findPlayer } from '../world/lookup';
import { FILLER_ID, isFiller } from './filler';
import { acceptNational, startNational, swapNational } from './job';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** Türkiye'nin başında, ilk milli maç durağında duran dünya. */
let world: GameState;
beforeAll(() => {
  world = newWorldGame('milli-canli', 0, [0, 1], [0]);
  startNational(world, 0);
  for (let guard = 0; guard < 400 && world.pending?.kind !== 'intl'; guard++) {
    if (world.pending) resolveStop(world, world.pending.kind);
    else advance(world, { maxDays: 30 });
  }
  expect(world.pending?.kind).toBe('intl');
});
const copy = () => clone(world);
const sideIn = (state: GameState) => (state.live!.clubs[0] === nationTeam(0) ? 0 : 1);

describe('milli maç durağı', () => {
  it('ana ekran, takvim satırı ve kabuk milli maçı bildirir; kulübün sıradaki maçı yerinde durur', () => {
    const state = copy();
    expect(runQuery(state, 'shell').pending).toBe('intl');
    const home = runQuery(state, 'home');
    expect(home.national).not.toBeNull();
    const { fixture } = home.national!;
    expect(fixture.id).toBeGreaterThanOrEqual(INTL_ID);
    expect(fixture.intl).toMatchObject({ stage: 0, pens: -1 });
    expect([fixture.home.id, fixture.away.id]).toContain(nationTeam(0));
    expect(fixture.home.name).not.toBe('');
    expect(fixture.friendly || fixture.cup).toBeFalsy();
    if (home.next) expect(home.next.id).toBeLessThan(INTL_ID);
  });

  it('taktik ekranı milli takımın kadrosunu gösterir, değişiklik kulübün taktiğine dokunmaz', () => {
    const state = copy();
    const club = JSON.stringify(state.clubs[0]!.tactic);
    const view = runQuery(state, 'tactic');
    expect(view.national?.id).toBe(0);
    expect(view.players).toHaveLength(23);
    expect(view.problems).toEqual([]);
    expect([view.euro, view.swaps, view.plan.oneOff]).toEqual([null, [], null]);
    setUserFormation(state, (view.tactic.formation + 1) % 5);
    expect(state.intl.job!.tactic.formation).not.toBe(view.tactic.formation);
    undoUserTactic(state);
    expect(state.intl.job!.tactic.formation).toBe(view.tactic.formation);
    setUserPlan(state, 2);
    expect(runQuery(state, 'tactic').tactic.plan).toBe(2);
    autoPickUserLineup(state);
    expect(JSON.stringify(state.clubs[0]!.tactic)).toBe(club);
    expect(runQuery(state, 'planPreview', { plan: 1 })).not.toBeNull();
    // Kayıtlı düzenler kulübündür: milli gün üstlerine yazılmaz, ama milli takıma yüklenebilir.
    state.user.presets[0] = clone(state.clubs[0]!.tactic);
    expect(() => savePreset(state, 0)).toThrow();
    loadPreset(state, 0);
    expect(tacticProblems(state.intl.job!.tactic, new Set(state.intl.job!.squad))).toEqual([]);
    expect(JSON.stringify(state.user.presets[0])).toBe(club);
    expect(stateProblems(state)).toEqual([]);
  });

  it('başka kulübün oyuncusunun gizli gücü ele verilmez, kendi oyuncusu tam görünür', () => {
    const state = copy();
    const players = runQuery(state, 'tactic').players;
    const table = new Map(runQuery(state, 'national').job!.squad.map((r) => [r.id, r]));
    let foggy = 0;
    for (const p of players) {
      const row = table.get(p.id)!;
      const shown = p.posOvr[p.bestPos]!;
      expect(shown).toBeGreaterThanOrEqual(row.ovr);
      expect(shown).toBeLessThanOrEqual(row.ovrHi);
      if (row.ovr !== row.ovrHi) foggy++;
      if (row.mine || row.filler) expect(row.ovr).toBe(row.ovrHi);
    }
    expect(foggy).toBeGreaterThan(0);
    // Rol uyumu da gerçek değeri ele vermez: az tanınan oyuncuda ekrandaki güçle aynı kadar kayar.
    const view = runQuery(state, 'tactic');
    let shifted = 0;
    view.tactic.slots.forEach((slot, i) => {
      const p = findPlayer(state, slot.player!)!;
      const keys = ROLES[slot.role]!.keyAttrs;
      const exact = toOverall(keys.reduce((sum, k) => sum + p.attrs[k]!, 0) / keys.length);
      const row = table.get(p.id)!;
      if (row.ovr === row.ovrHi) expect(view.fits[i]!.role).toBe(exact);
      else if (view.fits[i]!.role !== exact) shifted++;
    });
    expect(shifted).toBeGreaterThan(0);
  });

  it('rakibe özel talimat rakip milli takımın oyuncusuna verilir, maç bitince silinir', () => {
    const state = copy();
    const watch = runQuery(state, 'watch')!;
    expect(watch.opponent.id).toBeLessThan(0);
    expect(watch.targets.length).toBeGreaterThan(5);
    const target = watch.targets[0]!;
    expect(findPlayer(state, target.id)!.nation).toBe(-1 - watch.opponent.id);
    setUserWatch(state, target.id, 1);
    expect(runQuery(state, 'watch')!.used).toBe(1);
    startUserMatch(state);
    expect(state.live!.teams[sideIn(state)]!.tactic.watch).toEqual([{ id: target.id, mode: 1 }]);
    finishUserMatch(state);
    expect(state.intl.job!.tactic.watch).toEqual([]);
  });
});

describe('canlı milli maç', () => {
  it('adım adım oynanır: değişiklik, plan ve taktik işler; sonuç kulüp kaydına geçmez', () => {
    const state = copy();
    const club = state.clubs[0]!;
    const before = JSON.stringify([club.tactic, club.fin, club.board, club.history, state.comps, state.lastMatch, state.user.undo]);
    const lines = new Map(state.players.map((p) => [p.id, JSON.stringify([p.stats, p.susp, p.form])]));
    startUserMatch(state);
    const side = sideIn(state);
    stepUserMatch(state, 1800);
    let view = runQuery(state, 'match', { from: 0 })!;
    expect(view.intl).not.toBeNull();
    expect([view.friendly, view.cup, view.rival]).toEqual([false, null, null]);
    expect(view.userSide).toBe(side);
    expect(view.clubs[side].id).toBe(nationTeam(0));
    const bench = view.players.filter((p) => p.side === side && p.slot === -1);
    expect(bench).toHaveLength(11);
    expect(bench.every((p) => p.at!.ovr.length > 0)).toBe(true);
    // Maç sürerken milli takımın kalıcı kadrosu değişmez.
    expect(() => swapNational(state, state.intl.job!.squad[5]!, state.intl.job!.squad[6]!)).toThrow();
    const live = state.live!;
    const slot = live.players.find((p) => p.side === side && p.slot > 0)!.slot;
    const outfield = bench.find((b) => findPlayer(state, b.id)!.pos[P.GK]! < 15)!;
    userSubstitute(state, slot, outfield.id);
    userMatchPlan(state, 3);
    const tactic = cloneTactic(live.teams[side]!.tactic);
    tactic.tempo = tactic.tempo === 2 ? 0 : 2;
    userMatchTactic(state, tactic);
    expect(state.live!.teams[side]!.tactic.tempo).toBe(tactic.tempo);
    expect(() => setUserTactic(state, tactic)).toThrow();
    // Kayıt maçın ortasında alınıp açılınca maç aynı sürer.
    const other = deserializeGame(serializeGame(state));
    expect(hashGame(other)).toBe(hashGame(state));
    for (const s of [state, other]) {
      while (s.live!.period < 3) stepUserMatch(s, 3600);
      finishUserMatch(s);
    }
    expect(hashGame(other)).toBe(hashGame(state));
    expect([state.pending, state.live]).toEqual([null, null]);
    expect(JSON.stringify([club.tactic, club.fin, club.board, club.history, state.comps, state.lastMatch, state.user.undo])).toBe(before);
    for (const p of state.players) expect(JSON.stringify([p.stats, p.susp, p.form])).toBe(lines.get(p.id));
    expect(state.intl.job!.p).toBe(1);
    view = runQuery(state, 'match', { from: 0 })!;
    expect(view).toBeNull();
    expect(stateProblems(state)).toEqual([]);
  });

  it('rapor milli maçın kendisidir; kulübün son maçının raporu durur, görevden ayrılınca da okunur', () => {
    const state = copy();
    const mine = runQuery(state, 'report');
    finishUserMatch(state);
    expect(runQuery(state, 'report')).toEqual(mine);
    const report = runQuery(state, 'report', { intl: true })!;
    const f = state.intl.fixtures.find((x) => x.played && (x.home === 0 || x.away === 0))!;
    expect(report.intl).toMatchObject({ stage: 0, kind: expect.any(Number) as number });
    expect(report.score).toEqual([f.hg, f.ag]);
    expect(report.userSide).toBe(f.home === 0 ? 0 : 1);
    expect(report.clubs[report.userSide]!.id).toBe(nationTeam(0));
    expect(report.players.filter((p) => p.started)).toHaveLength(22);
    state.intl.job = null;
    expect(runQuery(state, 'report', { intl: true })!.userSide).toBe(report.userSide);
    expect(runQuery(state, 'report', { intl: true })!.friendly).toBe(false);
  });

  it('aynı komutlar aynı sonucu verir', () => {
    const run = () => {
      const state = copy();
      setUserPlan(state, 1);
      startUserMatch(state);
      stepUserMatch(state, 3000);
      finishUserMatch(state);
      return hashGame(state);
    };
    expect(run()).toBe(run());
  });
});

describe('görev görünümleri', () => {
  it('kadro satırları, aday listesi ve kariyer satırı', () => {
    const state = copy();
    const view = runQuery(state, 'national');
    expect(view.job).toMatchObject({ p: 0, turn: true, live: false, auto: true, cycleEnd: state.intl.cycle + BALANCE.intl.cycle });
    expect(view.job!.squad).toHaveLength(23);
    expect(view.job!.squad.filter((r) => r.lineup === 0)).toHaveLength(11);
    expect(view.needs).toEqual([]);
    const out = view.job!.squad.find((r) => r.positions[0] === P.GK && r.lineup !== 0)!;
    const keepers = runQuery(state, 'nationalPick', { out: out.id });
    expect(keepers.out!.id).toBe(out.id);
    expect(keepers.list.length).toBeGreaterThan(0);
    expect(keepers.list.every((r) => r.positions[0] === P.GK)).toBe(true);
    const field = view.job!.squad.find((r) => r.positions[0] !== P.GK)!;
    const pick = runQuery(state, 'nationalPick', { out: field.id });
    expect(pick.list.every((r) => r.positions[0] !== P.GK && !r.filler && r.lineup === -1)).toBe(true);
    swapNational(state, field.id, pick.list[0]!.id);
    expect(runQuery(state, 'national').job!.squad.some((r) => r.id === pick.list[0]!.id)).toBe(true);
    expect(runQuery(state, 'nationalPick', { out: field.id }).list).toEqual([]);
    expect(runQuery(state, 'career').national.job).toMatchObject({ nation: { id: 0 }, p: 0 });
    // Milli takım sekmesi aynı kadroyu gösterir.
    expect(runQuery(state, 'intl', { nation: 0 }).squad.map((r) => r.id).sort()).toEqual([...state.intl.job!.squad].sort());
  });

  it('görev yokken ülkelerin aradığı itibar ve teklif görünür', () => {
    const state = newWorldGame('milli-teklif', 0, [0], [0]);
    expect(runQuery(state, 'national')).toMatchObject({ job: null, offer: null, past: [] });
    expect(runQuery(state, 'national').needs.length).toBeGreaterThan(3);
    state.intl.offer = { nation: 0, until: state.today + 10 };
    expect(runQuery(state, 'national').offer).toMatchObject({ nation: { id: 0 }, days: 10 });
    expect(runQuery(state, 'home').nationalOffer!.days).toBe(10);
    acceptNational(state);
    expect(runQuery(state, 'national').job!.nation.id).toBe(0);
  });

  it('geçici oyuncunun sayfası yoktur, izlenemez', () => {
    const state = copy();
    startNational(state, 5);
    const filler = state.intl.job!.squad.find(isFiller) ?? FILLER_ID + 5 * 32;
    expect(findPlayer(state, filler)).toBeDefined();
    expect(runQuery(state, 'playerPage', { id: filler }).view).toBeNull();
    expect(() => runQuery(state, 'player', { id: filler })).toThrow();
    expect(() => toggleShortlist(state, filler)).toThrow();
  });
});
