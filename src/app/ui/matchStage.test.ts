import { beforeAll, describe, expect, it } from 'vitest';
import { cloneTree, runQuery, startUserMatch, stepUserMatch, type CatalogView, type MatchView } from '../../engine';
import { newGame, playToFirstMatch } from '../../engine/testkit';
import { lastGoal, motionEvent, nextStage, type Stage } from './matchStage';
import { isGoal, isHeld } from './pitchMotion';

const PACE = { goalMs: 2600, nearMs: 1700 };
const STEP = 500;
const EMPTY: Stage = { match: null, scene: null, startedAt: 0, from: 0, hidden: Infinity, board: null };

let catalog: CatalogView;
/** Gol gören bir maçın adım adım görünümleri. */
let views: MatchView[];

beforeAll(() => {
  for (let i = 0; ; i++) {
    const game = newGame(`sahne-${i}`, 0);
    catalog = runQuery(game, 'catalog', undefined as never) as CatalogView;
    playToFirstMatch(game);
    startUserMatch(game);
    views = [cloneTree(runQuery(game, 'match', undefined as never) as MatchView)];
    for (let k = 0; k < 60 && views.at(-1)!.score[0] + views.at(-1)!.score[1] === 0; k++) {
      stepUserMatch(game, 60);
      views.push(cloneTree(runQuery(game, 'match', undefined as never) as MatchView));
    }
    if (views.at(-1)!.score[0] + views.at(-1)!.score[1] > 0) return;
  }
});

describe('canlı maçın sahnesi', () => {
  it('ekrana dönünce eski olaylar yeniden oynatılmaz, skor beklemez', () => {
    const last = views.at(-1)!;
    const stage = nextStage(EMPTY, last, catalog, PACE, STEP, 10);
    expect(stage.from).toBe(last.eventCount);
    expect(stage.hidden).toBe(Infinity);
    expect(stage.board).toBe(last);
    expect(stage.scene!.reveals).toEqual([]);
  });

  it('gol adımında skor satırı önceki adımda kalır, gol olayı sahadaki anına kadar gizlidir', () => {
    let stage = EMPTY;
    views.forEach((view, i) => (stage = nextStage(stage, view, catalog, PACE, STEP, i * STEP)));
    const last = views.at(-1)!;
    const before = views.at(-2)!;
    const events = last.events.map((e, i) => motionEvent(catalog, e, i));
    const goal = events.findIndex((e) => isGoal(e.name));
    expect(goal).toBeGreaterThanOrEqual(before.eventCount);
    expect(stage.from).toBe(before.eventCount);
    expect(stage.board!.score).toEqual(before.score);
    expect(stage.hidden).toBeLessThanOrEqual(goal);
    expect(isHeld(events[stage.hidden]!.name)).toBe(true);
    // Açılışlar sıralıdır; sonuncusu bütün olayları gösterir ve sahnenin içinde kalır.
    const { reveals, hold } = stage.scene!;
    expect(hold).toBe(PACE.goalMs);
    expect(reveals.map((r) => r.at)).toEqual(reveals.map((r) => r.at).sort((a, b) => a - b));
    expect(reveals.at(-1)!.count).toBe(last.eventCount);
    expect(reveals.at(-1)!.at).toBeLessThan(stage.scene!.end);
    // Tekrar da golü önceden göstermez.
    expect(lastGoal(last, catalog, stage.hidden, 4500)).toBeNull();
    expect(lastGoal(last, catalog, Infinity, 4500)!.id).toBe(-1 - goal);
  });

  it('bekletilen olay yoksa skor satırı hemen yeni adımı gösterir', () => {
    let stage = EMPTY;
    let plain = 0;
    views.forEach((view, i) => {
      stage = nextStage(stage, view, catalog, PACE, STEP, i * STEP);
      if (stage.hidden !== Infinity) return;
      plain++;
      expect(stage.board).toBe(view);
      expect(stage.scene!.hold).toBe(0);
    });
    expect(plain).toBeGreaterThan(0);
  });
});
