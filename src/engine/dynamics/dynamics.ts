/**
 * Kadro dinamikleri: moralin etkenleri, hiyerarşi, uyum, sözler ve ayrılma isteği.
 * Moral her hafta, etkenlerin toplamından çıkan hedefe doğru kayar; maç sonuçları ve konuşmalar anlık oynatır.
 * Hiyerarşi ve gruplar durumda tutulmaz, kadrodan türetilir.
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { A, H } from '../model/attrs';
import type { Club, GameState, Player } from '../model/state';
import { addInboxItem } from '../sim/inbox';
import { fullName } from '../transfer/market';
import { squadOf } from '../world/lookup';
import {
  awayShift, benchFactor, harmonyFactor, resultsFactor, settleMood, settling, squadHarmony, wageMoodFactor,
} from '../player/personality';

const D = BALANCE.dynamics;
const C = BALANCE.contract;

const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);

/** Etken anahtarları (arayüz `mood.<anahtar>` ile çevirir). */
export type MoodKey = 'playing' | 'results' | 'wage' | 'leaders' | 'cohesion' | 'promise' | 'wantAway' | 'listed' | 'contract' | 'settling';

export interface MoodFactor {
  key: MoodKey;
  value: number;
}

/** Kulübün o haftaki ortak ölçüleri (oyuncu başına yeniden hesaplanmasın diye). */
export interface ClubMood {
  club: Club;
  squad: Player[];
  /** Kulübün bu sezon oynadığı lig maçı. */
  played: number;
  /** Son 5 lig maçının puanı; hiç oynamadıysa -1. */
  formPts: number;
  /** Etki sırasına göre oyuncu kimlikleri (en etkili başta). */
  order: number[];
  leaders: Set<number>;
  leaderMorale: number;
  cohesion: number;
  /** Yetenek ve maaş sırası (0 = en iyi / en yüksek). */
  caRank: Map<number, number>;
  wageRank: Map<number, number>;
}

/** Oyuncunun soyunma odasındaki ağırlığı: yaş, kulüpteki yıl, takım oyunu, profesyonellik, yetenek, kaptanlık. */
export function influence(state: GameState, club: Club, p: Player): number {
  const age = ageOn(p.birth, state.today);
  const years = Math.min(6, Math.floor((state.today - p.joined) / 365));
  return (
    Math.min(age, 34) * 2 + years * 5 + Math.round(p.attrs[A.teamwork]! / 10) + p.hidden[H.professionalism]! + Math.round(p.ca / 8) +
    (club.tactic.captain === p.id ? 12 : 0)
  );
}

function ranks(squad: readonly Player[], score: (p: Player) => number): Map<number, number> {
  // Puan bir kez hesaplanır; kimlik eşitliği bozduğu için sıra tektir.
  const sorted = squad.map((p) => ({ id: p.id, s: score(p) })).sort((a, b) => b.s - a.s || a.id - b.id);
  const map = new Map<number, number>();
  sorted.forEach((x, i) => map.set(x.id, i));
  return map;
}

/** Uyum 0..100: birlikte geçen yıllar ve liderlerin kalitesi artırır, yeni gelenler düşürür. */
function cohesionOf(state: GameState, squad: readonly Player[], leaders: readonly Player[]): number {
  if (squad.length === 0) return 50;
  let years = 0;
  let fresh = 0;
  for (const p of squad) {
    const days = state.today - p.joined;
    years += Math.min(4, days / 365);
    if (days < 120) fresh++;
  }
  let lead = 0;
  for (const p of leaders) lead += p.hidden[H.professionalism]! + p.attrs[A.teamwork]! / 10;
  const leadAvg = leaders.length > 0 ? lead / leaders.length : 20;
  // Kişilik (V3): takım arkadaşlarıyla uyumlu oyuncuların ağırlıkta olduğu kadro daha kolay kaynaşır.
  return Math.round(clamp(22 + (years / squad.length) * 11 + leadAvg * 0.8 - (fresh / squad.length) * 40 + squadHarmony(squad), 0, 100));
}

export function clubMood(state: GameState, club: Club): ClubMood {
  const squad = squadOf(state, club);
  const row = state.comps[club.comp]?.table.find((r) => r.club === club.id);
  let formPts = -1;
  if (row && row.form.length > 0) {
    formPts = 0;
    for (const f of row.form) formPts += f;
    // Beşten az maç varsa eksikler "orta" sayılır.
    formPts += Math.round(((5 - row.form.length) * D.resultsMid) / 5);
  }
  const scored = squad.map((p) => ({ p, s: influence(state, club, p) })).sort((a, b) => b.s - a.s || a.p.id - b.p.id);
  const top = scored.slice(0, D.leaders).map((x) => x.p);
  let leaderMorale = 0;
  for (const p of top) leaderMorale += p.morale;
  return {
    club,
    squad,
    played: row ? row.p : 0,
    formPts,
    order: scored.map((x) => x.p.id),
    leaders: new Set(top.map((p) => p.id)),
    leaderMorale: top.length > 0 ? leaderMorale / top.length : D.base,
    cohesion: cohesionOf(state, squad, top),
    caRank: ranks(squad, (p) => p.ca),
    wageRank: ranks(squad, (p) => p.contract?.wage ?? 0),
  };
}

/** Oyuncunun moral etkenleri (sıfır olanlar listede yer almaz). */
export function moodFactors(state: GameState, mood: ClubMood, p: Player): MoodFactor[] {
  const out: MoodFactor[] = [];
  const add = (key: MoodKey, value: number) => {
    const v = Math.round(value);
    if (v !== 0) out.push({ key, value: v });
  };
  const role = p.contract?.role ?? 4;
  if (mood.played >= D.minPlayed && p.injury === null && state.today - p.joined >= D.minDays) {
    const share = Math.min(1, p.stats.apps / mood.played);
    const expected = C.expectedApps[role]! / 34;
    const value = clamp((share - expected) * D.playingScale, D.playingMin, D.playingMax);
    // Kişilik (V3): yedek kalmaya toleransı düşük oyuncu forma süresinden daha çabuk yakınır.
    const felt = value < 0 ? Math.max(D.playingMin * 1.5, value * benchFactor(p)) : value;
    add('playing', role === 4 ? Math.max(0, felt) : felt);
  }
  // Hırslı oyuncu sonuçlara daha duyarlıdır.
  if (mood.formPts >= 0) add('results', (mood.formPts - D.resultsMid) * D.resultsScale * resultsFactor(p));
  const gap = (mood.wageRank.get(p.id) ?? 0) - (mood.caRank.get(p.id) ?? 0);
  // Para önceliği yüksek oyuncu maaş kıyasına daha çok bakar.
  if (gap >= D.wageGap) add('wage', D.wageLow * wageMoodFactor(p));
  else if (gap <= -D.wageGap) add('wage', D.wageHigh * wageMoodFactor(p));
  // Uyumlu oyuncu liderlerin havasını ve takımın uyumunu daha çok taşır.
  const harmony = harmonyFactor(p);
  if (!mood.leaders.has(p.id)) add('leaders', clamp((mood.leaderMorale - D.base) * D.leaderShare * harmony, -D.leaderMax, D.leaderMax));
  add('cohesion', (mood.cohesion - 50) * D.cohesionShare * harmony);
  // Yeni ülkeye alışma (adaptasyon).
  add('settling', settleMood(p, settling(state, p, mood.club)));
  if (p.promise !== null) add('promise', D.hope);
  if (p.wantAway) add('wantAway', D.wantAway);
  else if (p.listed) add('listed', D.listed);
  if (p.contract && role <= 2 && p.pre === null && p.loan === null && p.contract.end - state.today <= D.contractDays) add('contract', D.contract);
  return out;
}

export function moodTarget(factors: readonly MoodFactor[]): number {
  let sum = D.base;
  for (const f of factors) sum += f.value;
  return clamp(sum, D.targetMin, D.targetMax);
}

/** En ağır olumsuz etken (yoksa null). */
export function mainConcern(factors: readonly MoodFactor[]): MoodKey | null {
  let worst: MoodFactor | null = null;
  for (const f of factors) if (f.value < 0 && (worst === null || f.value < worst.value)) worst = f;
  return worst ? worst.key : null;
}

function drift(p: Player, target: number): void {
  const step = (target - p.morale) * BALANCE.sim.moraleDrift;
  p.morale = clamp(p.morale + (step > 0 ? Math.ceil(step) : Math.floor(step)), 0, 100);
}

/** Verilen sözlerin takibi: tutulan söz morali yükseltir, süresi dolan tutulmamış söz düşürür. */
function settlePromise(state: GameState, p: Player): void {
  const promise = p.promise;
  if (promise === null) return;
  const ref = { t: 'player', id: p.id } as const;
  const kept =
    promise.kind === 0 ? p.stats.apps - promise.base >= D.promiseApps : promise.kind === 1 ? (p.contract?.end ?? 0) > promise.base : false;
  if (kept) {
    p.promise = null;
    p.morale = clamp(p.morale + D.promiseKept, 0, 100);
    addInboxItem(state, 'inbox.promiseKept', { player: fullName(p), promise: promise.kind }, ref);
    return;
  }
  if (state.today < promise.due) return;
  // Ayrılma sözü: oyuncu satış listesindeyse bir kez uzar (alıcı çıkmamış olabilir).
  if (promise.kind === 2 && p.listed && promise.base === 0) {
    p.promise = { kind: 2, due: state.today + D.promiseDays[2]!, base: 1 };
    return;
  }
  p.promise = null;
  p.morale = clamp(p.morale + D.promiseBroken, 0, 100);
  p.wantAway = true;
  addInboxItem(state, 'inbox.promiseBroken', { player: fullName(p), promise: promise.kind }, ref);
}

/** Haftalık: bütün oyuncuların morali hedefe kayar; kullanıcının kulübünde sözler ve ayrılma isteği izlenir. */
export function dynamicsWeek(state: GameState): void {
  const user = state.user.clubId;
  for (const club of state.clubs) {
    const mood = clubMood(state, club);
    for (const p of mood.squad) {
      if (club.id === user) settlePromise(state, p);
      const factors = moodFactors(state, mood, p);
      const target = moodTarget(factors);
      drift(p, target);
      if (club.id !== user || p.loan !== null) continue;
      // Sadık oyuncu daha geç kopar (eşik aşağı), sadakatsiz daha çabuk.
      const away = awayShift(p);
      if (!p.wantAway && p.morale <= D.awayMorale + away && target <= D.awayTarget + away) {
        p.wantAway = true;
        addInboxItem(state, 'inbox.wantAway', { player: fullName(p), mood: mainConcern(factors) ?? 'results' }, { t: 'player', id: p.id });
      } else if (p.wantAway && p.promise === null && p.morale >= D.settleMorale && target - D.wantAway >= D.settleTarget) {
        p.wantAway = false;
        addInboxItem(state, 'inbox.settled', { player: fullName(p) }, { t: 'player', id: p.id });
      }
    }
  }
  for (const p of state.players) if (p.clubId === null) drift(p, D.base);
}
