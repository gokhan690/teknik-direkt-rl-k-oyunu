import { describe, expect, it } from 'vitest';
import { labWorld } from '../planLab';
import type { GameState } from '../model/state';
import { P } from '../model/attrs';
import { finishUserMatch, loadPreset, rivalOf, savePreset, setUserPlan, setUserWatch, startUserMatch, stepUserMatch, undoUserTactic } from '../sim/userMatch';
import { nextMatchOf } from '../model/friendly';
import { findPlayer } from '../world/lookup';
import { watchView } from './watchView';

const USER = 3;
function game(): GameState {
  const g = labWorld('panel', USER);
  g.friendlies = [];
  return g;
}
/** Sıradaki lig maçını maç gününe getirir. */
function matchday(g: GameState): void {
  const f = nextMatchOf(g, USER)!;
  g.today = f.day;
  g.pending = { kind: 'match', fixture: f.id };
}
const orders = (g: GameState) => g.clubs[USER]!.tactic.watch;

describe('Rakibe özel talimat paneli ve komutu', () => {
  it('maç önü: rakibin ilk 11 saha oyuncusu listelenir, hücumcular başta; emir verilir, değişir, kalkar', () => {
    const g = game();
    const view = watchView(g)!;
    expect(view.opponent.id).toBe(rivalOf(g));
    expect(view.live).toBe(false);
    expect(view.targets).toHaveLength(10);
    expect(view.targets.every((x) => x.pos !== P.GK && x.mode === 0)).toBe(true);
    const [a, b, c, d] = view.targets.map((x) => x.id);
    setUserWatch(g, a!, 1);
    setUserWatch(g, b!, 2);
    setUserWatch(g, a!, 2);
    expect(orders(g)).toEqual([{ id: a, mode: 2 }, { id: b, mode: 2 }]);
    setUserWatch(g, c!, 1);
    expect(() => setUserWatch(g, d!, 1)).toThrow();
    expect(watchView(g)!.used).toBe(3);
    setUserWatch(g, b!, 0);
    expect(orders(g).map((w) => w.id)).toEqual([a, c]);
    expect(() => setUserWatch(g, g.clubs[USER]!.squad[0]!, 1)).toThrow();
    expect(() => setUserWatch(g, a!, 3)).toThrow();
  });

  it('başka rakipten kalan emir yeni emir verilince temizlenir', () => {
    const g = game();
    const other = g.clubs.find((club) => club.id !== USER && club.id !== rivalOf(g))!;
    orders(g).push({ id: other.squad[0]!, mode: 1 });
    setUserWatch(g, watchView(g)!.targets[0]!.id, 1);
    expect(orders(g)).toHaveLength(1);
  });

  it('düzenle saklanmaz, geri almayla bozulmaz', () => {
    const g = game();
    const id = watchView(g)!.targets[0]!.id;
    setUserWatch(g, id, 1);
    savePreset(g, 0);
    expect(g.user.presets[0]!.watch).toEqual([]);
    setUserPlan(g, 1);
    loadPreset(g, 0);
    undoUserTactic(g);
    expect(orders(g)).toEqual([{ id, mode: 1 }]);
  });

  it('canlı maçta kimin izlediği görünür, maç içi emir yalnız o maçadır ve maç bitince hepsi silinir', () => {
    const g = game();
    const id = watchView(g)!.targets[0]!.id;
    setUserWatch(g, id, 1);
    setUserPlan(g, 1, true);
    matchday(g);
    startUserMatch(g);
    stepUserMatch(g, 60);
    const live = watchView(g)!;
    expect(live.live).toBe(true);
    const on = live.targets.find((x) => x.id === id);
    if (on) {
      expect(on.mode).toBe(1);
      expect(on.by).not.toBe('');
    }
    const next = live.targets.find((x) => x.mode === 0)!;
    setUserWatch(g, next.id, 2);
    expect(watchView(g)!.targets.find((x) => x.id === next.id)!).toMatchObject({ mode: 2 });
    expect(orders(g)).toEqual([{ id, mode: 1 }]);

    // Yedekte bekleyen ya da oyundan çıkan oyuncunun emri de yer tutar: listede görünür ("sahada değil") ve kaldırılabilir.
    const ms = g.live!;
    const keeper = (who: number) => { const { pos } = findPlayer(g, who)!; return pos.indexOf(Math.max(...pos)) === P.GK; };
    const side = ms.players.find((p) => p.id === id)!.side;
    const away = ms.players.find((p, i) => p.side === side && !ms.teams[side]!.xi.includes(i) && !live.targets.some((x) => x.id === p.id) && !keeper(p.id))!;
    setUserWatch(g, away.id, 1);
    const full = watchView(g)!;
    expect(full.used).toBe(3);
    expect(full.targets.find((x) => x.id === away.id)).toMatchObject({ mode: 1, by: '' });
    const fourth = full.targets.find((x) => x.mode === 0)!;
    expect(() => setUserWatch(g, fourth.id, 1)).toThrow();
    setUserWatch(g, away.id, 0);
    expect(watchView(g)!.targets.some((x) => x.id === away.id)).toBe(false);
    setUserWatch(g, fourth.id, 1);
    expect(watchView(g)!.used).toBe(3);
    finishUserMatch(g);
    expect(orders(g)).toEqual([]);
  });
});
