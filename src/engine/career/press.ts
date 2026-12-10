/**
 * Basın toplantısı: kullanıcının maçından önce ve sonra iki soru. Yanıtın tonu kadronun moralini ve
 * yönetimin güvenini etkiler; maç önünde verilen iddialı söz maçtan sonra tutulmuş ya da tutulmamış olur.
 * Toplantıya katılmak isteğe bağlıdır; yanıtlanmayan toplantının etkisi yoktur.
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { deriveRng } from '../core/rng';
import { EngineError } from '../model/errors';
import type { Fixture, GameState } from '../model/state';

const P = BALANCE.press;

/** Maç önü (0..2) ve maç sonu (3..5) soru konuları. */
export const PRESS_TOPICS = 6;
/** Yanıt tonları: 0 sert/temkinli, 1 sakin, 2 iddialı/sahiplenen. */
export const PRESS_TONES = 3;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

function opponentOf(state: GameState, fixture: Fixture): number {
  return fixture.home === state.user.clubId ? fixture.away : fixture.home;
}

/** Kullanıcının maçı için toplantı açar (`phase` 0 maç önü, 1 maç sonu). */
export function openPress(state: GameState, fixture: Fixture, phase: 0 | 1): void {
  const rng = deriveRng(state.meta.seed, 'press', fixture.id, phase);
  const skip = rng.int(0, 2);
  const topics = [0, 1, 2].filter((t) => t !== skip).map((t) => t + phase * 3);
  state.press = { fixture: fixture.id, phase, topics, promised: phase === 1 ? 0 : (state.press?.fixture === fixture.id ? state.press.promised : 0) };
}

/** Maç bitti: maç önünde verilen söz hesaplaşır, maç sonu toplantısı açılır. */
export function pressAfterMatch(state: GameState, fixture: Fixture): void {
  const promised = state.press !== null && state.press.fixture === fixture.id ? state.press.promised : 0;
  if (promised > 0) {
    const mine = fixture.home === state.user.clubId ? fixture.hg : fixture.ag;
    const theirs = fixture.home === state.user.clubId ? fixture.ag : fixture.hg;
    const board = state.clubs[state.user.clubId]!.board;
    board.confidence = clamp(board.confidence + promised * (mine > theirs ? P.promiseKept : P.promiseBroken), 0, 100);
  }
  openPress(state, fixture, 1);
}

/** Gece: eski maçın toplantısı kapanır. */
export function expirePress(state: GameState): void {
  const press = state.press;
  if (press === null) return;
  const fixture = state.fixtures[press.fixture];
  if (!fixture || (press.phase === 1 && fixture.day < state.today)) state.press = null;
}

/** 0 mağlubiyet, 1 beraberlik, 2 galibiyet (kullanıcı açısından). */
export function pressResult(state: GameState, fixture: Fixture): number {
  const mine = fixture.home === state.user.clubId ? fixture.hg : fixture.ag;
  const theirs = fixture.home === state.user.clubId ? fixture.ag : fixture.hg;
  return mine > theirs ? 2 : mine === theirs ? 1 : 0;
}

export function isFavourite(state: GameState, fixture: Fixture): boolean {
  return state.clubs[state.user.clubId]!.rep >= state.clubs[opponentOf(state, fixture)]!.rep;
}

export interface PressOutcome {
  morale: number;
  board: number;
  promised: number;
}

/** Yanıtların toplam etkisi (durumu değiştirmez). */
export function pressEffect(state: GameState, tones: readonly number[]): PressOutcome {
  const press = state.press;
  if (press === null) bad('noPress');
  const fixture = state.fixtures[press.fixture]!;
  let morale = 0;
  let board = 0;
  let promised = 0;
  for (const tone of tones) {
    if (press.phase === 0) {
      const column = isFavourite(state, fixture) ? 0 : 1;
      morale += P.preMorale[tone]![column]!;
      if (tone === 2) promised++;
    } else {
      const result = pressResult(state, fixture);
      morale += P.postMorale[tone]![result]!;
      board += P.postBoard[tone]![result]!;
    }
  }
  return { morale, board, promised };
}

/** Toplantıyı yanıtlar: her soru için bir ton. Etki uygulanır, toplantı kapanır (söz maç sonuna kadar saklanır). */
export function answerPress(state: GameState, tones: readonly number[]): PressOutcome {
  const press = state.press;
  if (press === null) bad('noPress');
  if (state.live !== null) bad('matchInProgress');
  if (!Array.isArray(tones) || tones.length !== press.topics.length || tones.some((t) => !Number.isInteger(t) || t < 0 || t >= PRESS_TONES)) bad('pressAnswer');
  if (press.topics.length === 0) bad('noPress');
  const outcome = pressEffect(state, tones);
  const club = state.clubs[state.user.clubId]!;
  if (outcome.morale !== 0) {
    for (const p of state.players) if (p.clubId === club.id) p.morale = clamp(p.morale + outcome.morale, 0, 100);
  }
  club.board.confidence = clamp(club.board.confidence + outcome.board, 0, 100);
  // Yanıtlandı: sorular boşalır; maç önü sözü maç bitene kadar durur.
  press.topics = [];
  press.promised = outcome.promised;
  if (press.phase === 1) state.press = null;
  return outcome;
}
