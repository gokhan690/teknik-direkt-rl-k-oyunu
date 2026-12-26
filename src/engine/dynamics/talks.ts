/**
 * Konuşmalar: oyuncuyla birebir görüşme (övgü, eleştiri, sözler, ikna) ve takım konuşması
 * (maç önü, devre arası, maç sonu). Etkiler `balance.dynamics` tablosundan gelir.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { deriveRng as deriveRng_i } from '../core/rng';
import { stakeOutcome as stakeOutcome_i } from '../comp/tie';
import { aggLead as aggLead_i } from '../match/lead';
import { invalidateCache as invalidateCache_i } from '../match/prepare';
import { H as H_i } from '../model/attrs';
import { EngineError as EngineError_i } from '../model/errors';
import type { Fixture, GameState, Player } from '../model/state';
import { assistantSkill as assistantSkill_i, SKILL as SKILL_i } from '../staff/staff';
import { findPlayer as findPlayer_i } from '../world/lookup';
import { clubMood as clubMood_i, moodFactors as moodFactors_i } from './dynamics';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const deriveRng = deriveRng_i;
const stakeOutcome = stakeOutcome_i;
const aggLead = aggLead_i;
const invalidateCache = invalidateCache_i;
const H = H_i;
const EngineError = EngineError_i;
const assistantSkill = assistantSkill_i;
const SKILL = SKILL_i;
const findPlayer = findPlayer_i;
const clubMood = clubMood_i;
const moodFactors = moodFactors_i;

const D = BALANCE.dynamics;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

/** Görüşme konuları. Sıra kayıt/protokol parçasıdır. */
export const TALK = { praise: 0, criticise: 1, promisePlay: 2, promiseContract: 3, promiseLeave: 4, persuade: 5 } as const;
export const TALK_COUNT = 6;

export interface TalkOutcome {
  /** Moral değişimi. */
  delta: number;
  /** Tepki anahtarı (arayüz `talk.reaction.<anahtar>` ile çevirir). */
  reaction: string;
  /** Verilen sözün türü; söz yoksa -1. */
  promise: number;
}

function formAvg(p: Player): number {
  if (p.form.length === 0) return 0;
  let sum = 0;
  for (const f of p.form) sum += f;
  return sum / p.form.length;
}

function ownPlayer(state: GameState, playerId: number): Player {
  const p = findPlayer(state, playerId);
  if (!p || p.clubId !== state.user.clubId) bad('notYourPlayer');
  return p;
}

/** Oyuncuyla şu an açılabilecek konular (bekleme süresi dolmadıysa boş). */
export function talkTopics(state: GameState, p: Player): number[] {
  if (p.clubId !== state.user.clubId || p.loan !== null) return [];
  if (p.talked > 0 && state.today - p.talked < D.talkCooldown) return [];
  const topics: number[] = [TALK.praise, TALK.criticise];
  if (p.promise === null) {
    if (!p.wantAway) {
      const mood = clubMood(state, state.clubs[p.clubId]!);
      if (moodFactors(state, mood, p).some((f) => f.key === 'playing' && f.value < 0)) topics.push(TALK.promisePlay);
    }
    if (p.contract && p.contract.end - state.today <= D.contractTalkDays) topics.push(TALK.promiseContract);
    if (p.wantAway) topics.push(TALK.promiseLeave);
  }
  if (p.wantAway) topics.push(TALK.persuade);
  return topics;
}

export function talkToPlayer(state: GameState, playerId: number, topic: number): TalkOutcome {
  if (state.live !== null) bad('matchInProgress');
  const p = ownPlayer(state, playerId);
  if (p.talked > 0 && state.today - p.talked < D.talkCooldown) bad('talkTooSoon');
  if (!talkTopics(state, p).includes(topic)) bad('talkTopic');
  const form = formAvg(p);
  let delta = 0;
  let reaction = 'unmoved';
  let promise = -1;
  switch (topic) {
    case TALK.praise: {
      const tier = form >= D.praiseForm[0]! ? 0 : form >= D.praiseForm[1]! ? 1 : 2;
      delta = D.praise[tier]!;
      reaction = tier === 0 ? 'delighted' : tier === 1 ? 'pleased' : 'unmoved';
      break;
    }
    case TALK.criticise: {
      const poor = form > 0 && form < D.criticiseForm;
      const tier = !poor ? 2 : p.hidden[H.professionalism]! >= D.criticisePro ? 0 : 1;
      delta = D.criticise[tier]!;
      reaction = tier === 0 ? 'firedUp' : tier === 1 ? 'hurt' : 'unfair';
      break;
    }
    case TALK.promisePlay:
      promise = 0;
      p.promise = { kind: 0, due: state.today + D.promiseDays[0]!, base: p.stats.apps };
      break;
    case TALK.promiseContract:
      promise = 1;
      p.promise = { kind: 1, due: state.today + D.promiseDays[1]!, base: p.contract?.end ?? 0 };
      break;
    case TALK.promiseLeave:
      promise = 2;
      p.promise = { kind: 2, due: state.today + D.promiseDays[2]!, base: 0 };
      break;
    default: {
      const roll = deriveRng(state.meta.seed, 'talk', p.id, state.today).int(0, 10);
      const stays = p.hidden[H.loyalty]! + p.hidden[H.professionalism]! + roll >= D.persuadeNeed;
      delta = D.persuade[stays ? 0 : 1]!;
      reaction = stays ? 'convinced' : 'refused';
      if (stays) p.wantAway = false;
    }
  }
  if (promise >= 0) {
    delta = D.promiseNow[promise]!;
    reaction = 'trusts';
  }
  p.morale = clamp(p.morale + delta, 0, 100);
  p.talked = state.today;
  return { delta, reaction, promise };
}

// ---------------------------------------------------------------------------------------------
// Takım konuşması

export const TEAM_TONES = 4;
/** Konuşma anları (bit değerleri). */
export const TALK_PHASE = { pre: 1, half: 2, post: 4 } as const;

export interface TeamTalkOutcome {
  phase: number;
  /** Etkilenen oyuncu sayısı ve toplam moral değişimi. */
  players: number;
  total: number;
  /** 'good' | 'flat' | 'bad' */
  reaction: string;
}

function userFixture(state: GameState): { fixture: Fixture; phase: number } | null {
  const user = state.user.clubId;
  if (state.pending?.kind === 'match') {
    // Hazırlık maçı bu listede yoktur: takım konuşması ve moral etkisi yalnızca resmî maçta vardır.
    const fixture = state.fixtures[state.pending.fixture];
    if (!fixture) return null;
    const ms = state.live;
    if (ms === null || ms.period === 0) return { fixture, phase: TALK_PHASE.pre };
    if (ms.period === 2) return { fixture, phase: TALK_PHASE.half };
    return null;
  }
  const report = state.lastMatch;
  if (report === null || state.today - report.day > 1 || (report.clubs[0] !== user && report.clubs[1] !== user)) return null;
  const fixture = state.fixtures[report.fixture];
  if (!fixture || fixture.day !== report.day || fixture.home !== report.clubs[0]) return null;
  return { fixture, phase: TALK_PHASE.post };
}

/** Şu an yapılabilecek takım konuşmasının anı (yoksa ya da yapıldıysa 0). */
export function teamTalkPhase(state: GameState): number {
  const now = userFixture(state);
  if (now === null) return 0;
  if (state.talk.fixture === now.fixture.id && (state.talk.used & now.phase) !== 0) return 0;
  return now.phase;
}

/**
 * Bağlam: maç önünde 0 favori, 1 denk, 2 zayıf; devre ve maç sonunda 0 geride, 1 berabere, 2 önde. Çift maçlı
 * eşleşmenin rövanşında "önde / geride" toplam skordur; turu belirleyen maçın sonunda turun sonucudur.
 */
export function teamTalkContext(state: GameState): number {
  const now = userFixture(state);
  if (now === null) return 1;
  const { fixture, phase } = now;
  const home = fixture.home === state.user.clubId;
  if (phase === TALK_PHASE.pre) {
    const gap = state.clubs[state.user.clubId]!.rep - state.clubs[home ? fixture.away : fixture.home]!.rep;
    return gap >= D.favGap ? 0 : gap <= -D.favGap ? 2 : 1;
  }
  // Rövanşta takımın durumu toplam skordur: devrede 0–1 gerideyken turu geçen takıma "geridesiniz" denmez.
  if (phase === TALK_PHASE.half) {
    const diff = aggLead(state.live!, home ? 0 : 1);
    return diff < 0 ? 0 : diff === 0 ? 1 : 2;
  }
  // Maç sonunda turu belirleyen eleme maçında tur atlayan kazanmış, elenen kaybetmiştir (toplam skor, uzatma, penaltılar).
  return stakeOutcome(state, fixture, state.user.clubId);
}

/** Tona kişiliğe göre küçük düzeltme: sert konuşma profesyonele yarar, övgü gevşeği rehavete sokar. */
function personal(p: { pro: number; morale: number }, tone: number): number {
  if (tone === 2) return p.pro >= 14 ? 1 : p.pro <= 7 ? -1 : 0;
  if (tone === 1) return p.morale < 45 ? 1 : 0;
  if (tone === 3) return p.pro <= 7 ? -1 : 0;
  return 0;
}

/**
 * Yardımcı antrenörün ton önerisi (yoksa -1). İyi yardımcı tablodaki en iyi tonu bilir; vasat yardımcı
 * zarar vermeyen ama en iyi olmayabilen güvenli tonu (yüreklendir ya da sakin) önerir.
 */
export function suggestTone(state: GameState): number {
  const phase = teamTalkPhase(state);
  const skill = assistantSkill(state.clubs[state.user.clubId]!, SKILL.assistant.people);
  if (phase === 0 || skill < BALANCE.staff.adviceMin) return -1;
  const row = D.team[phase === TALK_PHASE.pre ? 0 : phase === TALK_PHASE.half ? 1 : 2]![teamTalkContext(state)]!;
  if (skill >= BALANCE.staff.adviceSharp) {
    let best = 0;
    for (let tone = 1; tone < TEAM_TONES; tone++) if (row[tone]! > row[best]!) best = tone;
    return best;
  }
  return row[1]! >= row[0]! ? 1 : 0;
}

export function teamTalk(state: GameState, tone: number): TeamTalkOutcome {
  if (!Number.isInteger(tone) || tone < 0 || tone >= TEAM_TONES) bad('talkTopic');
  const phase = teamTalkPhase(state);
  if (phase === 0) bad('noTalk');
  const { fixture } = userFixture(state)!;
  const context = teamTalkContext(state);
  const base = D.team[phase === TALK_PHASE.pre ? 0 : phase === TALK_PHASE.half ? 1 : 2]![context]![tone]!;
  const club = state.clubs[state.user.clubId]!;
  const side = fixture.home === club.id ? 0 : 1;
  let players = 0;
  let total = 0;
  const apply = (p: Player | undefined, scale: number): number => {
    if (!p) return 0;
    const delta = (base + personal({ pro: p.hidden[H.professionalism]!, morale: p.morale }, tone)) * scale;
    players++;
    total += delta;
    return delta;
  };
  if (phase === TALK_PHASE.half) {
    // Yalnızca bu maçtaki moral değişir (sahadakiler ve yedekler).
    const ms = state.live!;
    for (const mp of ms.players) {
      if (mp.side !== side || mp.slot < -1) continue;
      mp.morale = clamp(mp.morale + apply(findPlayer(state, mp.id), D.halfScale), 0, 100);
    }
    invalidateCache(ms);
  } else if (phase === TALK_PHASE.pre) {
    const ids = new Set<number>(club.tactic.bench);
    for (const slot of club.tactic.slots) if (slot.player !== null) ids.add(slot.player);
    for (const id of [...ids].sort((a, b) => a - b)) {
      const p = findPlayer(state, id);
      const delta = apply(p, 1);
      if (p) p.morale = clamp(p.morale + delta, 0, 100);
    }
    const ms = state.live;
    if (ms !== null) {
      for (const mp of ms.players) {
        const p = mp.side === side ? findPlayer(state, mp.id) : undefined;
        if (p) mp.morale = p.morale;
      }
      invalidateCache(ms);
    }
  } else {
    for (const rp of state.lastMatch!.players) {
      if (rp.side !== side || rp.mins <= 0) continue;
      const p = findPlayer(state, rp.id);
      if (!p || p.clubId !== club.id) continue;
      p.morale = clamp(p.morale + apply(p, 1), 0, 100);
    }
  }
  state.talk = { fixture: fixture.id, used: (state.talk.fixture === fixture.id ? state.talk.used : 0) | phase };
  return { phase, players, total, reaction: total > 0 ? 'good' : total < 0 ? 'bad' : 'flat' };
}
