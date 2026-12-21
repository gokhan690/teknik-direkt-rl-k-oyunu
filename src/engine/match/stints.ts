/**
 * Mevki süreleri: oyuncunun maçta hangi mevkide kaç saniye oynadığı. Maç içinde yer değiştiren (kaleye geçen
 * saha oyuncusu, diziliş değişikliğiyle kayan, kırmızı karttan sonra geri çekilen) oyuncunun puanı son
 * durduğu mevkiye göre değil, her mevkide geçirdiği süreye göre hesaplanır.
 */

import { POS_COUNT as POS_COUNT_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import type { MatchPlayer, MatchState } from './types';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const POS_COUNT = POS_COUNT_i;
const POS_LINE = POS_LINE_i;

export function emptyPosSec(): number[] {
  return new Array<number>(POS_COUNT).fill(0);
}

function currentPos(ms: MatchState, p: MatchPlayer): number {
  return p.slot >= 0 ? ms.teams[p.side]!.tactic.slots[p.slot]!.pos : -1;
}

/** Açık süreyi kapatır: sahadan çıkan oyuncuda çıkış anına, sahada kalanda şu ana kadar. */
function close(ms: MatchState, p: MatchPlayer): void {
  if (p.stintPos < 0) return;
  const end = p.slot < 0 && p.offAt >= 0 ? p.offAt : ms.elapsed;
  p.posSec[p.stintPos]! += Math.max(0, end - p.stintAt);
}

/**
 * Son eşitlemeden beri mevkisi değişmemiş maçlar. Mevkiyi değiştiren her şey (oyuncu değişikliği, kırmızı kart,
 * taktik, yer değişimi) maç haritasını da geçersiz kılar (`prepare.invalidateCache`), o da bu kaydı siler. Yeni
 * kurulan ya da kayıttan yüklenen maç kayıtlı değildir: ilk eşitleme her zaman bütün oyunculara bakar.
 */
const synced = new WeakSet<MatchState>();

export function markStintsDirty(ms: MatchState): void {
  synced.delete(ms);
}

/** Her eylemden sonra çağrılır: mevkisi değişen (giren, çıkan, kayan) oyuncunun süresini kapatır / açar. */
export function syncStints(ms: MatchState): void {
  if (synced.has(ms)) return;
  synced.add(ms);
  for (const p of ms.players) {
    const pos = currentPos(ms, p);
    if (pos === p.stintPos) continue;
    close(ms, p);
    // Oyuna yeni giren oyuncunun süresi giriş anından başlar.
    p.stintAt = p.stintPos < 0 && p.onAt >= 0 && p.onAt > p.stintAt ? p.onAt : ms.elapsed;
    p.stintPos = pos;
  }
}

/** Mevkiye göre oynanan saniye (açık süre dahil). Hiç oynamadıysa hepsi sıfırdır. */
export function positionSeconds(ms: MatchState, p: MatchPlayer): number[] {
  const out = [...p.posSec];
  while (out.length < POS_COUNT) out.push(0);
  const pos = currentPos(ms, p);
  if (pos >= 0) {
    // Süre kaydı güncel değilse (eski kayıttan süren maç) açık süre o anki mevkiye yazılır.
    const from = p.stintPos === pos ? p.stintAt : Math.max(0, p.onAt);
    out[pos]! += Math.max(0, ms.elapsed - from);
  }
  return out;
}

/** En uzun süre oynanan mevki; kayıt yoksa -1. */
export function mainPosition(seconds: readonly number[]): number {
  let best = -1;
  for (let pos = 0; pos < seconds.length; pos++) if (seconds[pos]! > 0 && (best < 0 || seconds[pos]! > seconds[best]!)) best = pos;
  return best;
}

/** Hatta göre süre payı [kaleci, savunma, orta saha, hücum]; toplamı 1 (kayıt yoksa hepsi 0). */
export function lineShares(seconds: readonly number[]): number[] {
  const out = [0, 0, 0, 0];
  let total = 0;
  for (let pos = 0; pos < seconds.length; pos++) {
    out[POS_LINE[pos]!]! += seconds[pos]!;
    total += seconds[pos]!;
  }
  if (total > 0) for (let line = 0; line < 4; line++) out[line]! /= total;
  return out;
}
