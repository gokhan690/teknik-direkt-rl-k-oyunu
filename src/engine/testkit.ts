/** Testler için ortak yardımcılar (yalnızca *.test.ts dosyaları kullanır). */

import type { GameState } from './model/state';
import { advance, type StopReason } from './sim/advance';
import { createGame } from './sim/newGame';
import { acknowledgeSeasonEnd, finishUserMatch } from './sim/userMatch';

export function newGame(seed = 'test', clubId = 0): GameState {
  return createGame({ seed, managerName: 'Test Menajer', clubId });
}

/** Kullanıcı maçlarını hızlı sonuçla geçerek `days` gün ilerler. */
export function play(state: GameState, days: number): void {
  const target = state.today + days;
  while (state.today < target) {
    const result = advance(state, { maxDays: target - state.today });
    resolveStop(state, result.stop);
  }
}

export function resolveStop(state: GameState, stop: StopReason): void {
  if (stop === 'match') finishUserMatch(state);
  else if (stop === 'seasonEnd') acknowledgeSeasonEnd(state);
}

/** Verilen sezon başlayana kadar oynar. */
export function playUntilSeason(state: GameState, season: number): void {
  while (state.season < season) {
    const result = advance(state, { maxDays: 30 });
    resolveStop(state, result.stop);
  }
}

/** İlk kullanıcı maçına kadar ilerler (maç bekler durumda bırakır). */
export function playToFirstMatch(state: GameState): void {
  for (let guard = 0; guard < 400 && state.pending === null; guard++) advance(state, { maxDays: 30 });
}
