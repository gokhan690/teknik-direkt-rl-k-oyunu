import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { COACH } from '../match/types';
import { EV } from '../match/types';
import { stepMatch } from '../match/engine';
import { A, P, POS_LINE } from '../model/attrs';
import type { GameState, Tactic } from '../model/state';
import { labFixtures, labMatch, labWorld } from '../planLab';
import { WATCH } from '../tactics/tactic';
import { newGame } from '../testkit';
import { findPlayer } from '../world/lookup';
import { choosePieces, chooseWatch } from './setChoice';

const W = BALANCE.coachAi.watch;
const S = BALANCE.coachAi.pieces;

/** Bütün saha oyuncuları aynı güçte bir ilk 11 (tek oyuncuyla oynamak için). */
function flat(seed: string, club: number): { g: GameState; tactic: Tactic } {
  const g = newGame(seed);
  const tactic = g.clubs[club]!.tactic;
  for (const slot of tactic.slots) {
    const p = findPlayer(g, slot.player!)!;
    p.attrs = p.attrs.map(() => 100);
  }
  return { g, tactic };
}
const at = (g: GameState, tactic: Tactic, slot: number) => findPlayer(g, tactic.slots[slot]!.player!)!;
const slotIn = (tactic: Tactic, line: number) => tactic.slots.findIndex((s) => POS_LINE[s.pos] === line && s.pos !== P.DM);

describe('Rakip hocanın özel talimatı', () => {
  it('öne çıkan yoksa kimseye adam vermez; yıldız forvete markaj, oyun kurucuya pres verir', () => {
    const { g, tactic } = flat('secim', 5);
    expect(chooseWatch(g, tactic, 5)).toEqual([]);
    const front = at(g, tactic, slotIn(tactic, 3));
    front.attrs = front.attrs.map(() => 160);
    expect(chooseWatch(g, tactic, 5)).toEqual([{ id: front.id, mode: WATCH.mark }]);
    front.attrs = front.attrs.map(() => 100);
    const mid = tactic.slots.findIndex((s) => s.pos === P.MC);
    const maker = at(g, tactic, mid);
    maker.attrs = maker.attrs.map(() => 160);
    expect(chooseWatch(g, tactic, 5)).toEqual([{ id: maker.id, mode: WATCH.press }]);
  });

  it('uyumu düşük hoca kendi oyununu oynar', () => {
    const { g, tactic } = flat('secim', 5);
    const front = at(g, tactic, slotIn(tactic, 3));
    front.attrs = front.attrs.map(() => 180);
    expect(chooseWatch(g, tactic, W.adaptFrom - 1)).toEqual([]);
    expect(chooseWatch(g, tactic, W.adaptFrom)).toHaveLength(1);
  });
});

describe('Rakip hocanın duran top düzeni', () => {
  it('kadrosunun yapısına göre seçer; vasat kadro karışık kalır', () => {
    const { g, tactic: own } = flat('duran', 5);
    const foe = g.clubs[6]!.tactic;
    for (const slot of foe.slots) findPlayer(g, slot.player!)!.attrs = findPlayer(g, slot.player!)!.attrs.map(() => 100);
    for (let s = 1; s < 11; s++) {
      const p = at(g, own, s);
      p.attrs[A.acceleration] = 100 + (S.near + S.far) / 2;
      p.attrs[A.anticipation] = 100 + (S.near + S.far) / 2;
    }
    expect(choosePieces(g, own, foe, 3, 4)).toEqual({ att: 0, def: 0, men: 0, fk: 0 });
    // Hava topunda ezilen takım kısa korner oynar; ezen takım cesur hocayla çok adam yollar.
    for (let s = 1; s < 11; s++) for (const k of [A.jumping, A.heading, A.strength]) at(g, own, s).attrs[k] = 60;
    expect(choosePieces(g, own, foe, 3, 4).att).toBe(3);
    // Uyumu düşük hoca rakibin hava gücüne bakmaz.
    expect(choosePieces(g, own, foe, 3, 2)).toMatchObject({ men: 0, fk: 0 });
    expect(choosePieces(g, own, foe, 3, 2).att).not.toBe(3);
    for (let s = 1; s < 11; s++) for (const k of [A.jumping, A.heading, A.strength]) at(g, own, s).attrs[k] = 150;
    expect(choosePieces(g, own, foe, 3, 4)).toMatchObject({ att: 2, men: 2, fk: 1 });
    expect(choosePieces(g, own, foe, 1, 4).men).toBe(1);
    for (let s = 1; s < 11; s++) at(g, own, s).attrs[A.marking] = 140;
    expect(choosePieces(g, own, foe, 3, 4).def).toBe(1);
    at(g, own, 8).attrs[A.setPieces] = 180;
    expect(choosePieces(g, own, foe, 3, 4).fk).toBe(2);
  });

  it('seçim yalnız o maçın kopyasındadır, maç başında anlatılır; her hoca her maç kullanmaz', () => {
    let seen = 0;
    let used = 0;
    let special = 0;
    for (const club of [2, 6, 9]) {
      const world = labWorld(`emir-${club}`, club);
      for (const id of labFixtures(world, 20)) {
        const { g, ms, side } = labMatch(world, id, 'p', world.clubs[club]!.tactic.formation, 0, { adapt: true, verbose: true });
        const rival = ms.teams[1 - side]!;
        seen++;
        expect(ms.teams[side]!.tactic.watch).toEqual([]);
        expect(ms.teams[side]!.tactic.pieces).toEqual({ att: 0, def: 0, men: 0, fk: 0 });
        expect(g.clubs[rival.club]!.tactic.watch).toEqual([]);
        expect(rival.tactic.watch.length).toBeLessThanOrEqual(1);
        stepMatch(ms, 60);
        const told = ms.events.some((e) => e.t === EV.coach && e.s === 1 - side && (e.x === COACH.watchMark || e.x === COACH.watchPress));
        expect(told).toBe(rival.tactic.watch.length > 0);
        if (told) used++;
        if (Object.values(rival.tactic.pieces).some((v) => v !== 0)) special++;
      }
    }
    expect(used / seen).toBeLessThan(0.5);
    expect(special).toBeGreaterThan(0);
  }, 60000);
});
