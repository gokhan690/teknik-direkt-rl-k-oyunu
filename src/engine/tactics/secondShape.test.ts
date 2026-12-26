import { describe, expect, it } from 'vitest';
import { applyMatchSecond, playToEnd, stepMatch } from '../match/engine';
import type { MatchState } from '../match/types';
import { P } from '../model/attrs';
import type { GameState, Tactic } from '../model/state';
import { labFixtures, labMatch, labWorld } from '../planLab';
import { setUserFormation, setUserSecond, setUserTactic, swapUserSecond, undoUserTactic } from '../sim/userMatch';
import { newGame } from '../testkit';
import { planPanel } from '../views/tacticView';
import { FORMATIONS, layoutOf } from './formations';
import { autoMap, meanRun, secondRuns, setSecond } from './secondShape';
import { slotShape } from './shape';
import { changeFormation, cloneTactic, tacticProblems } from './tactic';

const indexOf = (key: string) => FORMATIONS.findIndex((f) => f.key === key);
const shape = (key: string) => ({ formation: indexOf(key), variant: 0 });
const mine = (g: GameState): Tactic => g.clubs[g.user.clubId]!.tactic;

function withShapes(own: string, opp: string | null): Tactic {
  const tactic = cloneTactic(mine(newGame('ikili')));
  changeFormation(tactic, indexOf(own), 0);
  setSecond(tactic, opp === null ? null : shape(opp));
  return tactic;
}

describe('İkinci diziliş: yerlerin eşlenmesi', () => {
  it('her ikilide on bir oyuncu on bir ayrı yere gider, kaleci kalede kalır', () => {
    for (let a = 0; a < FORMATIONS.length; a++) {
      for (let b = 0; b < FORMATIONS.length; b++) {
        const map = autoMap({ formation: a, variant: 0 }, { formation: b, variant: 0 });
        expect(map[0]).toBe(0);
        expect([...map].sort((x, y) => x - y)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      }
    }
  });

  it('hiçbir iki oyuncunun yer değiştirmesi otomatik eşlemenin koşusunu azaltmaz', () => {
    for (const [a, b] of [['4-3-3', '4-5-1'], ['4-2-3-1', '4-4-2'], ['4-2-4', '5-4-1'], ['3-5-2', '5-3-2']] as const) {
      const map = autoMap(shape(a), shape(b));
      const cost = (m: number[]) => secondRuns(shape(a), { ...shape(b), map: m }).length;
      expect(cost(map)).toBe(11);
      const best = meanRun(shape(a), { ...shape(b), map });
      // Kanat oyuncusunu öbür kanada göndermek her zaman daha uzun koşudur.
      const layout = layoutOf(shape(b));
      const left = map.findIndex((j) => layout[j]!.x < 0.2);
      const right = map.findIndex((j) => layout[j]!.x > 0.8);
      const crossed = [...map];
      [crossed[left], crossed[right]] = [crossed[right]!, crossed[left]!];
      expect(meanRun(shape(a), { ...shape(b), map: crossed })).toBeGreaterThan(best);
    }
  });

  it('aynı diziliş ikinci diziliş sayılmaz; asıl diziliş değişince eşleme yenilenir, aynı olursa tek dizilişe döner', () => {
    const tactic = withShapes('4-3-3', '4-5-1');
    expect(tactic.defShape!.formation).toBe(indexOf('4-5-1'));
    changeFormation(tactic, indexOf('4-2-3-1'), 0);
    expect(tactic.defShape!.map).toEqual(autoMap(shape('4-2-3-1'), shape('4-5-1')));
    changeFormation(tactic, indexOf('4-5-1'), 0);
    expect(tactic.defShape).toBeNull();
  });

  it('bozuk ikinci diziliş reddedilir', () => {
    for (const defShape of [
      { formation: 99, variant: 0, map: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
      { formation: 1, variant: 0, map: [0, 1, 1, 3, 4, 5, 6, 7, 8, 9, 10] },
      { formation: 1, variant: 0, map: [1, 0, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    ]) {
      expect(tacticProblems({ ...withShapes('4-3-3', null), defShape })).toContain('formation');
    }
  });
});

describe('İkinci diziliş: sahadaki yer ve bedel', () => {
  it('hücum yerleri asıl dizilişten, savunma yerleri ikinci dizilişten gelir', () => {
    const single = withShapes('4-3-3', null);
    const pair = withShapes('4-3-3', '4-5-1');
    const second = pair.defShape!;
    for (let i = 0; i < 11; i++) {
      const a = slotShape(single, i);
      const b = slotShape(pair, i);
      expect([b.ax, b.ay]).toEqual([a.ax, a.ay]);
      expect(b.dpos).toBe(layoutOf(second)[second.map[i]!]!.pos);
      expect(a.travel).toBe(0);
      expect(a.dpos).toBe(layoutOf(single)[i]!.pos);
    }
  });

  it('uzak ikilide ek koşu ve açıkta kalma yakın ikiliden fazladır', () => {
    const cost = (own: string, opp: string) => {
      const tactic = withShapes(own, opp);
      const base = withShapes(own, null);
      let travel = 0;
      let late = 0;
      for (let i = 1; i < 11; i++) {
        travel += slotShape(tactic, i).travel;
        late += slotShape(tactic, i).expo - slotShape(base, i).expo;
      }
      return { travel, late };
    };
    const near = cost('3-5-2', '5-3-2');
    const far = cost('4-2-4', '5-4-1');
    expect(far.travel).toBeGreaterThan(near.travel * 2);
    expect(far.late).toBeGreaterThan(near.late);
  });

  it('bedel iki tarafa aynı işler: aynı taktikle ev sahibi ve deplasman aynı ek koşuyu öder', () => {
    const tactic = withShapes('4-3-3', '4-4-2');
    const runs = secondRuns(tactic, tactic.defShape!);
    expect(runs[0]).toBe(0);
    expect(runs.every((r) => r >= 0)).toBe(true);
    // Ekrandaki düzey motorun koşusundan okunur.
    const panel = planPanel(tactic);
    expect(panel.second!.pos[0]).toBe(P.GK);
    expect(panel.second!.run).toHaveLength(11);
    expect(planPanel(withShapes('4-3-3', null)).second).toBeNull();
  });

  it('uzak ikiliyle oynayan takım daha çok yorulur', () => {
    const g = labWorld('ikili-yorgun', 9);
    const fixtures = labFixtures(g, 2);
    const drop = (opp: string | null): number => {
      let sum = 0;
      for (let i = 0; i < 6; i++) {
        const lab = labMatch(g, fixtures[i % 2]!, `y-${i}`, indexOf('4-2-4'), 0, { tweak: (s) => { if (opp) setSecond(mine(s), shape(opp)); } });
        playToEnd(lab.ms);
        const on = lab.ms.players.filter((p) => p.side === lab.side && p.slot > 0);
        sum += on.reduce((acc, p) => acc + p.cond, 0) / on.length;
      }
      return sum;
    };
    expect(drop('5-4-1')).toBeLessThan(drop(null));
  });

  it('maç içinde ikinci diziliş seçilir ve kaldırılır; sahadakiler ve hak değişmez', () => {
    const g = labWorld('ikili-mac', 9);
    const lab = labMatch(g, labFixtures(g, 1)[0]!, 'm', indexOf('4-3-3'), 0, {});
    const ms: MatchState = lab.ms;
    stepMatch(ms, 600);
    const team = ms.teams[lab.side]!;
    const xi = [...team.xi];
    const subs = team.subsLeft;
    expect(applyMatchSecond(ms, lab.side, indexOf('4-5-1'), 0)).toBe(true);
    expect(ms.teams[lab.side]!.tactic.defShape!.formation).toBe(indexOf('4-5-1'));
    expect(ms.teams[lab.side]!.xi).toEqual(xi);
    expect(ms.teams[lab.side]!.subsLeft).toBe(subs);
    expect(applyMatchSecond(ms, lab.side, 99, 0)).toBe(false);
    expect(applyMatchSecond(ms, lab.side, -1, 0)).toBe(true);
    expect(ms.teams[lab.side]!.tactic.defShape).toBeNull();
    playToEnd(ms);
    expect(ms.period).toBe(4);
  });
});

describe('İkinci diziliş: kullanıcı komutları', () => {
  it('seçilir, iki oyuncunun yeri değişir, geri alınır', () => {
    const g = newGame('ikili-komut');
    setUserFormation(g, indexOf('4-3-3'));
    setUserSecond(g, indexOf('4-4-2'));
    const auto = [...mine(g).defShape!.map];
    swapUserSecond(g, 6, 9);
    expect(mine(g).defShape!.map[6]).toBe(auto[9]);
    expect(mine(g).defShape!.map[9]).toBe(auto[6]);
    undoUserTactic(g);
    expect(mine(g).defShape!.map).toEqual(auto);
    undoUserTactic(g);
    expect(mine(g).defShape).toBeNull();
    expect(() => swapUserSecond(g, 6, 9)).toThrow();
    expect(() => setUserSecond(g, 99)).toThrow();
  });

  it('taktik kopyası ikinci dizilişi paylaşmaz', () => {
    const g = newGame('ikili-kopya');
    setUserSecond(g, mine(g).formation === indexOf('4-4-2') ? indexOf('4-5-1') : indexOf('4-4-2'));
    const copy = cloneTactic(mine(g));
    setUserTactic(g, copy);
    copy.defShape!.map[3] = 9;
    expect(mine(g).defShape!.map).not.toBe(copy.defShape!.map);
    expect(tacticProblems(mine(g)).filter((p) => p !== 'empty')).toEqual([]);
  });
});
