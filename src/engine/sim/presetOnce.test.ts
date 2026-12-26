import { describe, expect, it } from 'vitest';
import { FORMATIONS } from '../tactics/formations';
import { PLAN } from '../tactics/plans';
import { cloneTactic } from '../tactics/tactic';
import { newGame, playToFirstMatch } from '../testkit';
import { tacticView } from '../views/tacticView';
import { finishUserMatch, loadPreset, savePreset, setUserFormation, setUserPlan, setUserTactic, startUserMatch, userSide } from './userMatch';

const F433 = FORMATIONS.findIndex((f) => f.key === '4-3-3');
const F541 = FORMATIONS.findIndex((f) => f.key === '5-4-1');

describe('kayıtlı düzen: yalnızca bu maç / kalıcı', () => {
  it('A 4-3-3 Atak, B 4-3-3 Rölanti, C 5-4-1 Defans; C yalnız bu maç için yüklenir, kalıcı taktik değişmez', () => {
    const g = newGame('duzen-tek-mac');
    playToFirstMatch(g);
    const club = g.clubs[g.user.clubId]!;
    setUserFormation(g, F433);
    setUserPlan(g, PLAN.attack);
    savePreset(g, 0);
    setUserPlan(g, PLAN.hold);
    savePreset(g, 1);
    setUserFormation(g, F541);
    setUserPlan(g, PLAN.defend);
    savePreset(g, 2);

    const view = tacticView(g);
    expect(view.presetPlans.map((p) => (p ? [p.formation, p.plan, p.custom] : null))).toEqual([
      [F433, PLAN.attack, false],
      [F433, PLAN.hold, false],
      [F541, PLAN.defend, false],
    ]);

    // Kalıcı olarak A yüklenir; sonra C yalnızca bu maç için.
    loadPreset(g, 0);
    expect(club.tactic.formation).toBe(F433);
    expect(club.tactic.plan).toBe(PLAN.attack);
    const undoBefore = g.user.undo.length;
    loadPreset(g, 2, true);
    expect(club.tactic.formation).toBe(F433);
    expect(club.tactic.plan).toBe(PLAN.attack);
    expect(g.user.undo.length).toBe(undoBefore);
    expect(tacticView(g).plan.oneOff).toEqual({ plan: PLAN.defend, custom: false, formation: F541, variant: 0 });

    // Maça 5-4-1 Defans ile çıkılır; maç bitince tek maçlık düzen silinir, kalıcı taktik 4-3-3 Atak kalır.
    const ms = startUserMatch(g);
    const fixture = g.fixtures[ms.fixture]!;
    const side = userSide(g, fixture);
    expect(ms.teams[side]!.tactic.formation).toBe(F541);
    expect(ms.teams[side]!.tactic.plan).toBe(PLAN.defend);
    finishUserMatch(g);
    expect(g.user.oneOff).toBeNull();
    expect(club.tactic.formation).toBe(F433);
    expect(club.tactic.plan).toBe(PLAN.attack);
  });

  it('tek maçlık düzen kendi korner düzeniyle çıkar; sonradan elle değiştirilen ayar o maça da işler', () => {
    const g = newGame('duzen-duran-top');
    playToFirstMatch(g);
    const club = g.clubs[g.user.clubId]!;
    const short = cloneTactic(club.tactic);
    short.pieces = { att: 3, def: 1, men: 0, fk: 0 };
    setUserTactic(g, short);
    savePreset(g, 0);
    setUserTactic(g, { ...cloneTactic(club.tactic), pieces: { att: 0, def: 0, men: 0, fk: 0 } });
    loadPreset(g, 0, true);
    expect(club.tactic.pieces.att).toBe(0);
    setUserTactic(g, { ...cloneTactic(club.tactic), pieces: { ...club.tactic.pieces, fk: 2 } });
    const ms = startUserMatch(g);
    expect(ms.teams[userSide(g, g.fixtures[ms.fixture]!)]!.tactic.pieces).toEqual({ att: 3, def: 1, men: 0, fk: 2 });
    finishUserMatch(g);
    expect(club.tactic.pieces).toEqual({ att: 0, def: 0, men: 0, fk: 2 });
  });

  it('kalıcı yükleme bekleyen tek maçlık planı siler', () => {
    const g = newGame('duzen-kalici');
    playToFirstMatch(g);
    setUserPlan(g, PLAN.attack);
    savePreset(g, 0);
    setUserPlan(g, PLAN.counter, true);
    expect(g.user.oneOff).not.toBeNull();
    loadPreset(g, 0);
    expect(g.user.oneOff).toBeNull();
    expect(g.clubs[g.user.clubId]!.tactic.plan).toBe(PLAN.attack);
  });
});
