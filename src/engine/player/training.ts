/** Antrenman düzeni komutları: takımın yoğunluğu ve odağı, oyuncunun bireysel odağı. */

import { EngineError } from '../model/errors';
import type { GameState } from '../model/state';
import { findPlayer } from '../world/lookup';

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

const inRange = (value: number, max: number) => Number.isInteger(value) && value >= 0 && value <= max;

/** Yoğunluk 0 hafif, 1 normal, 2 ağır; odak 0 dengeli, 1 teknik, 2 zihinsel, 3 fiziksel. */
export function setTraining(state: GameState, intensity: number, focus: number): void {
  if (!inRange(intensity, 2)) bad('trainingIntensity');
  if (!inRange(focus, 3)) bad('trainingFocus');
  state.clubs[state.user.clubId]!.regime = { intensity, focus };
}

/** Kullanıcının oyuncusuna (A takım ya da U19) bireysel odak verir. */
export function setPlayerFocus(state: GameState, playerId: number, focus: number): void {
  if (!inRange(focus, 3)) bad('trainingFocus');
  const club = state.clubs[state.user.clubId]!;
  const p = findPlayer(state, playerId);
  const target = p && p.clubId === club.id ? p : club.u19.find((y) => y.id === playerId);
  if (!target) bad('noPlayer');
  target.focus = focus;
}
