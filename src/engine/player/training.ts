/** Antrenman düzeni komutları: takımın yoğunluğu ve odağı, oyuncunun bireysel odağı. */

import { EngineError } from '../model/errors';
import { P, POS_COUNT, POS_NATURAL } from '../model/attrs';
import { HABIT_COUNT } from '../model/habits';
import type { GameState, Player } from '../model/state';
import { findPlayer } from '../world/lookup';
import { canTrainHabit } from './habits';
import { DAY_JOB_COUNT, presetWeek, PROGRAM, programOf, WEEK_PRESET, WEEK_PRESET_COUNT } from './weekPlan';

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

const inRange = (value: number, max: number) => Number.isInteger(value) && value >= 0 && value <= max;

/** Takım odağı sayısı: dengeli, teknik, zihinsel, fiziksel, hücum, savunma, duran top, taktik uyum. */
export const TEAM_FOCUS_COUNT = 8;

/** Yoğunluk 0 hafif, 1 normal, 2 ağır; odak 0..7 (bkz. `TEAM_FOCUS_COUNT`). */
export function setTraining(state: GameState, intensity: number, focus: number): void {
  if (!inRange(intensity, 2)) bad('trainingIntensity');
  if (!inRange(focus, TEAM_FOCUS_COUNT - 1)) bad('trainingFocus');
  const regime = state.clubs[state.user.clubId]!.regime;
  regime.intensity = intensity;
  regime.focus = focus;
}

/** Programın düzeni (`PROGRAM`): haftalık düzen, kullanıcının günleri ya da yardımcı hoca. İlk kez açılan program hazır haftayla başlar. */
export function setProgram(state: GameState, mode: number): void {
  if (!inRange(mode, 2)) bad('trainingProgram');
  const club = state.clubs[state.user.clubId]!;
  const was = programOf(state, club);
  if (was === mode) return;
  club.regime.assist = mode === PROGRAM.assistant;
  // Yardımcıdan dönen kullanıcı kendi haftasını bulur.
  if (mode === PROGRAM.own && club.regime.week.length !== 7) club.regime.week = presetWeek(state, club, WEEK_PRESET.one);
  else if (mode === PROGRAM.basic) club.regime.week = [];
  if (mode === PROGRAM.basic) club.regime.done = [];
}

/** Kullanıcının programında bir günün işi (`weekday` 0 pazartesi … 6 pazar). */
export function setProgramDay(state: GameState, weekday: number, job: number): void {
  const club = state.clubs[state.user.clubId]!;
  if (programOf(state, club) !== PROGRAM.own || !inRange(weekday, 6) || !inRange(job, DAY_JOB_COUNT - 1)) bad('trainingProgram');
  club.regime.week[weekday] = job;
}

/** Hazır haftayı (`WEEK_PRESET`) kullanıcının programına yazar. */
export function setProgramPreset(state: GameState, preset: number): void {
  if (!inRange(preset, WEEK_PRESET_COUNT - 1)) bad('trainingProgram');
  const club = state.clubs[state.user.clubId]!;
  club.regime.assist = false;
  club.regime.week = presetWeek(state, club, preset);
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

/** Oyuncunun öğrenebileceği mevkiler: saha oyuncusu için henüz doğal olmayan saha mevkileri; kaleci öğrenemez. */
export function retrainable(p: Player): number[] {
  const out: number[] = [];
  if (p.pos[P.GK]! >= POS_NATURAL) return out;
  for (let pos = 1; pos < POS_COUNT; pos++) if (p.pos[pos]! < POS_NATURAL) out.push(pos);
  return out;
}

/** Kullanıcının A takım oyuncusuna yeni mevki çalıştırır (`pos` -1 = çalışmayı bırak). */
export function setPlayerRetrain(state: GameState, playerId: number, pos: number): void {
  const p = findPlayer(state, playerId);
  if (!p || p.clubId !== state.user.clubId) bad('noPlayer');
  if (pos !== -1 && !retrainable(p).includes(pos)) bad('retrainPosition');
  p.retrain = pos;
}

/** Oyuncunun antrenmanla kazanabileceği alışkanlıklar (yer varsa, çelişmiyorsa, mevkisine uyuyorsa). */
export function learnableHabits(p: Player): number[] {
  const out: number[] = [];
  for (let h = 0; h < HABIT_COUNT; h++) if (canTrainHabit(p, h, true)) out.push(h);
  return out;
}

/**
 * Kullanıcının A takım oyuncusuna alışkanlık kazandırır (`learn`) ya da bıraktırır (V3). `habit` -1 çalışmayı bırakır.
 * Aynı çalışma yeniden seçilirse ilerleme korunur.
 */
export function setPlayerHabit(state: GameState, playerId: number, habit: number, learn: boolean): void {
  const p = findPlayer(state, playerId);
  if (!p || p.clubId !== state.user.clubId) bad('noPlayer');
  if (habit === -1) {
    p.habitTrain = null;
    return;
  }
  if (!Number.isInteger(habit) || !canTrainHabit(p, habit, learn)) bad('habitTraining');
  if (p.habitTrain && p.habitTrain.habit === habit && p.habitTrain.learn === learn) return;
  p.habitTrain = { habit, learn, progress: 0 };
}
