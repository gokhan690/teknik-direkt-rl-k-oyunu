import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { COACH } from '../match/types';
import type { Tactic } from '../model/state';
import { labFixtures, labMatch, labWorld } from '../planLab';
import { FORMATIONS } from '../tactics/formations';
import { profile } from '../tactics/shapeProfile';
import { changeFormation, cloneTactic, tacticProblems } from '../tactics/tactic';
import { newGame } from '../testkit';
import { chooseSecond, partnersOf } from './secondChoice';

const indexOf = (key: string) => FORMATIONS.findIndex((f) => f.key === key);
const S = BALANCE.coachAi.second;

function tacticOf(key: string): { g: ReturnType<typeof newGame>; tactic: Tactic } {
  const g = newGame('ikili-hoca');
  const tactic = cloneTactic(g.clubs[3]!.tactic);
  changeFormation(tactic, indexOf(key), 0);
  // Kadrosuz taktik: yalnız yerleşimin kendisi tartılır (yatkınlık bedeli yok).
  for (const slot of tactic.slots) slot.player = null;
  return { g, tactic };
}

describe('Rakip hocanın ikinci dizilişi', () => {
  it('yalnız yakın ve belirgin daha savunmacı dizilişler adaydır', () => {
    for (let f = 0; f < FORMATIONS.length; f++) {
      const base = profile(f, 0);
      for (const c of partnersOf(f, 0)) {
        expect(c.run).toBeLessThanOrEqual(S.maxRun);
        expect(c.shape.attackers).toBeLessThan(base.attackers);
        expect(c.shape.defenders).toBeGreaterThanOrEqual(base.defenders);
        expect(c.shape.defIndex).toBeGreaterThanOrEqual(base.defIndex + S.deeper);
      }
    }
    // Zaten geride oynayanın adayı yoktur.
    expect(partnersOf(indexOf('5-4-1'), 0)).toEqual([]);
  });

  it('uyumu düşük hoca ve belirgin güçlü takım tek dizilişle kalır; zayıf ve temkinli olan geriye yaslanır', () => {
    const { g, tactic } = tacticOf('4-3-3');
    const rival = { formation: indexOf('4-3-3'), variant: 0 };
    expect(chooseSecond(g, tactic, rival, -0.15, S.adaptFrom - 1, 2)).toBeNull();
    expect(chooseSecond(g, tactic, rival, 0.2, 5, -1)).toBeNull();
    const pick = chooseSecond(g, tactic, rival, -0.15, 4, 1)!;
    expect(profile(pick.formation, pick.variant).defIndex).toBeGreaterThan(profile(tactic.formation, 0).defIndex);
    expect(tacticProblems({ ...tactic, defShape: pick }).filter((p) => p !== 'empty')).not.toContain('formation');
    // Saf karar: aynı girdi aynı sonuç, taktik değişmez.
    expect(tactic.defShape).toBeNull();
    expect(chooseSecond(g, tactic, rival, -0.15, 4, 1)).toEqual(pick);
  });

  it('maç önünde seçilen ikinci diziliş yalnız o maçın kopyasındadır ve karar kaydına yazılır; herkes her maç kullanmaz', () => {
    let seen = 0;
    let used = 0;
    for (const club of [2, 6, 9]) {
      const world = labWorld(`koc-${club}`, club);
      for (const id of labFixtures(world, 34)) {
        const { g, ms, side } = labMatch(world, id, 'p', world.clubs[club]!.tactic.formation, 0, {});
        const rival = ms.teams[1 - side]!;
        seen++;
        expect(ms.teams[side]!.tactic.defShape).toBeNull();
        expect(g.clubs[rival.club]!.tactic.defShape).toBeNull();
        const logged = rival.log.some((value, i) => i % 3 === 0 && value === COACH.planSecond);
        expect(logged).toBe(rival.tactic.defShape !== null);
        if (logged) used++;
      }
    }
    expect(used).toBeGreaterThan(0);
    expect(used / seen).toBeLessThan(0.35);
  }, 60000);
});
