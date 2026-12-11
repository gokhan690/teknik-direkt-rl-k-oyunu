/** Oyuncu maç puanı: olay sayaçlarından 1–10 ölçeğinde (×10 tam sayı). */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { POS_LINE } from '../model/attrs';
import { CT, type MatchPlayer, type MatchState } from './types';

const R = BALANCE.rating;

/** Oyuncunun oynadığı süre (dakika). */
export function minutesPlayed(ms: MatchState, p: MatchPlayer): number {
  if (p.onAt < 0) return 0;
  const end = p.offAt >= 0 ? p.offAt : ms.elapsed;
  return Math.max(1, Math.round((end - p.onAt) / 60));
}

/** Oyuncunun maçtaki mevkisi (POS indeksi); oynamadıysa -1. */
export function positionPlayed(ms: MatchState, index: number): number {
  const p = ms.players[index]!;
  if (p.onAt < 0) return -1;
  const team = ms.teams[p.side]!;
  if (p.slot >= 0) return team.tactic.slots[p.slot]!.pos;
  // Oyundan çıktıysa çıkarken oynadığı mevki sayılır (yatkın olduğu mevki değil, gerçekten oynadığı yer).
  if (p.playedPos >= 0) return p.playedPos;
  let best = 0;
  for (let i = 1; i < p.fam.length; i++) if (p.fam[i]! > p.fam[best]!) best = i;
  return best;
}

export function ratingOf(ms: MatchState, index: number): number {
  const p = ms.players[index]!;
  if (p.onAt < 0) return 0;
  const c = p.c;
  const pos = positionPlayed(ms, index);
  const line = pos < 0 ? 2 : POS_LINE[pos]!;
  const mine = ms.score[p.side]!;
  const theirs = ms.score[1 - p.side]!;
  // Hat: 0 kaleci, 1 savunma, 2 orta saha, 3 hücum. Katsayı tabloları hatta göre seçilir.
  const L = pos < 0 ? 2 : line;
  let r = 0;
  r += c[CT.passOk]! * R.passOk[L]! - (c[CT.pass]! - c[CT.passOk]!) * R.passFail[L]!;
  r += c[CT.key]! * R.key[L]!;
  r += c[CT.dribOk]! * R.dribOk[L]! - (c[CT.drib]! - c[CT.dribOk]!) * R.dribFail[L]!;
  r += c[CT.tackle]! * R.tackle[L]! + c[CT.intercept]! * R.intercept[L]! + c[CT.aerialWon]! * R.aerialWon[L]!;
  r += c[CT.onTarget]! * R.onTarget[L]! - (c[CT.shot]! - c[CT.onTarget]!) * R.shotOff[L]!;
  r += c[CT.goal]! * R.goal[L]! + c[CT.assist]! * R.assist[L]! + c[CT.save]! * R.save[L]!;
  r -= c[CT.foul]! * R.foul + c[CT.lost]! * R.lost[L]!;
  r -= p.yellow > 0 ? R.yellow : 0;
  r -= p.red ? R.red : 0;
  r -= c[CT.conceded]! * R.conceded[L]!;
  const minutes = minutesPlayed(ms, p);
  if (c[CT.conceded] === 0 && minutes >= 60) r += R.cleanSheet[L]!;
  // Kaleci, karşılaştığı pozisyonların kalitesine göre değerlendirilir: beklenenden az gol yediyse artı.
  // Yalnızca kendisi kaledeyken gelen fırsatlar sayılır: değişen kaleciyi sonraki şutlar etkilemez.
  if (L === 0 && minutes >= 60) r += clamp(c[CT.xgFaced]! - c[CT.conceded]!, -2, 2) * R.keeperXg;
  if (mine > theirs) r += R.win;
  else if (mine < theirs) r -= R.loss;
  const weight = Math.min(1, minutes / R.fullMinutes);
  const rating = R.base + r * R.spread * (0.5 + 0.5 * weight);
  return Math.max(10, Math.min(100, Math.round(rating * 10)));
}

/** Bütün oyuncuların puanı (oynamayan 0) ve maçın oyuncusu. */
export function matchRatings(ms: MatchState): { ratings: number[]; motm: number } {
  const ratings = ms.players.map((_, i) => ratingOf(ms, i));
  let motm = -1;
  for (let i = 0; i < ratings.length; i++) {
    if (ratings[i]! > 0 && (motm < 0 || ratings[i]! > ratings[motm]!)) motm = i;
  }
  return { ratings, motm };
}
