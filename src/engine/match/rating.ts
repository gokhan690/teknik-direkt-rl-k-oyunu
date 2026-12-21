/** Oyuncu maç puanı: olay sayaçlarından 1–10 ölçeğinde (×10 tam sayı). */

import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i } from '../core/detMath';
import { POS_LINE as POS_LINE_i } from '../model/attrs';
import { lineShares as lineShares_i, mainPosition as mainPosition_i, positionSeconds as positionSeconds_i } from './stints';
import { CT as CT_i, type MatchPlayer, type MatchState } from './types';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const POS_LINE = POS_LINE_i;
const lineShares = lineShares_i;
const mainPosition = mainPosition_i;
const positionSeconds = positionSeconds_i;
const CT = CT_i;

const R = BALANCE.rating;

/** Oyuncunun oynadığı süre (dakika). */
export function minutesPlayed(ms: MatchState, p: MatchPlayer): number {
  if (p.onAt < 0) return 0;
  const end = p.offAt >= 0 ? p.offAt : ms.elapsed;
  return Math.max(1, Math.round((end - p.onAt) / 60));
}

/**
 * Oyuncunun maçtaki mevkisi (POS indeksi): en uzun süre oynadığı yer; oynamadıysa -1. Maçı başka bir mevkide
 * bitiren oyuncu (son dakikada kaleye geçen saha oyuncusu gibi) asıl oynadığı mevkiyle anılır.
 */
export function positionPlayed(ms: MatchState, index: number): number {
  const p = ms.players[index]!;
  if (p.onAt < 0) return -1;
  const main = mainPosition(positionSeconds(ms, p));
  if (main >= 0) return main;
  const team = ms.teams[p.side]!;
  if (p.slot >= 0) return team.tactic.slots[p.slot]!.pos;
  // Süre kaydı yoksa (eski kayıttan süren maç) çıkarken oynadığı mevki, o da yoksa en yatkın olduğu mevki.
  if (p.playedPos >= 0) return p.playedPos;
  let best = 0;
  for (let i = 1; i < p.fam.length; i++) if (p.fam[i]! > p.fam[best]!) best = i;
  return best;
}

/** Hat katsayısı: oyuncunun her hatta geçirdiği süre payıyla ağırlıklı ortalama. */
function blend(table: readonly number[], w: readonly number[]): number {
  return table[0]! * w[0]! + table[1]! * w[1]! + table[2]! * w[2]! + table[3]! * w[3]!;
}

/**
 * Maç puanı. Hat katsayıları (0 kaleci, 1 savunma, 2 orta saha, 3 hücum) oyuncunun gerçekten oynadığı mevkilere
 * ve sürelere göre karışır: 70 dakika orta sahada, 20 dakika kalede duran oyuncu 7/9 orta saha, 2/9 kaleci
 * katsayısıyla değerlendirilir (eskiden maçı bitirdiği mevkinin katsayıları bütün maça uygulanırdı).
 */
export function ratingOf(ms: MatchState, index: number): number {
  const p = ms.players[index]!;
  if (p.onAt < 0) return 0;
  const c = p.c;
  const seconds = positionSeconds(ms, p);
  let w = lineShares(seconds);
  if (w[0]! + w[1]! + w[2]! + w[3]! <= 0) {
    const pos = positionPlayed(ms, index);
    w = [0, 0, 0, 0];
    w[pos < 0 ? 2 : POS_LINE[pos]!] = 1;
  }
  const mine = ms.score[p.side]!;
  const theirs = ms.score[1 - p.side]!;
  let r = 0;
  r += c[CT.passOk]! * blend(R.passOk, w) - (c[CT.pass]! - c[CT.passOk]!) * blend(R.passFail, w);
  r += c[CT.key]! * blend(R.key, w);
  r += c[CT.dribOk]! * blend(R.dribOk, w) - (c[CT.drib]! - c[CT.dribOk]!) * blend(R.dribFail, w);
  r += c[CT.tackle]! * blend(R.tackle, w) + c[CT.intercept]! * blend(R.intercept, w) + c[CT.aerialWon]! * blend(R.aerialWon, w);
  r += c[CT.onTarget]! * blend(R.onTarget, w) - (c[CT.shot]! - c[CT.onTarget]!) * blend(R.shotOff, w);
  r += c[CT.goal]! * blend(R.goal, w) + c[CT.assist]! * blend(R.assist, w) + c[CT.save]! * blend(R.save, w);
  r -= c[CT.foul]! * R.foul + c[CT.lost]! * blend(R.lost, w);
  r -= p.yellow > 0 ? R.yellow : 0;
  r -= p.red ? R.red : 0;
  r -= c[CT.conceded]! * blend(R.conceded, w);
  const minutes = minutesPlayed(ms, p);
  if (c[CT.conceded] === 0 && minutes >= 60) r += blend(R.cleanSheet, w);
  // Kaleci, karşılaştığı pozisyonların kalitesine göre değerlendirilir: beklenenden az gol yediyse artı.
  // Yalnızca kendisi kaledeyken gelen fırsatlar sayılır: değişen kaleciyi sonraki şutlar etkilemez. Prim en az
  // 60 dakika kalede duran oyuncuya verilir (kalede geçen süreye bakılır, sahada geçen toplam süreye değil).
  if (seconds[0]! >= 3600) r += clamp(c[CT.xgFaced]! - c[CT.conceded]!, -2, 2) * R.keeperXg;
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
