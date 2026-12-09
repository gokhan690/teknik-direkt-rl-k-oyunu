/** Oyuncu maç puanı: olay sayaçlarından 1–10 ölçeğinde (×10 tam sayı). */

import { BALANCE } from '../balance';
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
  // Oyundan çıktıysa en yatkın olduğu mevki raporlanır.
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
  let r = 0;
  r += c[CT.passOk]! * R.passOk - (c[CT.pass]! - c[CT.passOk]!) * R.passFail;
  r += c[CT.key]! * R.key;
  r += c[CT.dribOk]! * R.dribOk - (c[CT.drib]! - c[CT.dribOk]!) * R.dribFail;
  r += c[CT.tackle]! * R.tackle + c[CT.intercept]! * R.intercept + c[CT.aerialWon]! * R.aerialWon;
  r += c[CT.onTarget]! * R.onTarget - (c[CT.shot]! - c[CT.onTarget]!) * R.shotOff;
  r += c[CT.goal]! * R.goal + c[CT.assist]! * R.assist + c[CT.save]! * R.save;
  r -= c[CT.foul]! * R.foul + c[CT.lost]! * R.lost;
  r -= p.yellow > 0 ? R.yellow : 0;
  r -= p.red ? R.red : 0;
  r -= c[CT.conceded]! * R.conceded[line === 0 ? 0 : line === 1 ? 1 : 2]!;
  const minutes = minutesPlayed(ms, p);
  if (c[CT.conceded] === 0 && minutes >= 60 && line <= 1) r += R.cleanSheet[line]!;
  if (mine > theirs) r += R.win;
  else if (mine < theirs) r -= R.loss;
  const weight = Math.min(1, minutes / R.fullMinutes);
  const rating = R.base + r * (0.5 + 0.5 * weight);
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
