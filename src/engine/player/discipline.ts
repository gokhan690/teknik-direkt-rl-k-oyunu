/**
 * Kart birikimi ve men cezalarının yarışma düzenine göre kuralları (maç içi kart → ceza çevirisi `stats.ts`
 * içindedir):
 *
 * - Kurallar yarışmanındır ve sezonluktur (`CardRules`: kırmızı kart cezası, taşınma, sıfırlanma; sarı sınırı
 *   `yellowLimit`): lig kuralıyla / kupayla birlikte her sezon yeniden yazılır, maçta oradan okunur.
 * - Sezon devri: sarı kart birikimi ve sarı birikiminden gelen ceza sezonla biter; kırmızı karttan gelen ve
 *   çekilmemiş ceza, kartın görüldüğü yarışmanın kuralı izin veriyorsa aynı kapsamda yeni sezona taşınır.
 * - Federasyon değişimi: lig ve ulusal kupa cezası / birikimi oyuncunun oynadığı ülkeye aittir; başka ülkenin
 *   kulübüne geçen oyuncu orada temiz başlar. Kıta kupası cezası kulüp değişse de sürer.
 * - Kıta kupaları: tek sarılar ön eleme bitince ve çeyrek finalden sonra silinir (ceza değil, birikim); hangi
 *   turda silineceği kupanın kendi kuralıdır.
 */

import { BALANCE } from '../balance';
import type { CardRules, ClubId, Cup, GameState, Player } from '../model/state';
import { findPlayer } from '../world/lookup';
import { DISC_COUNT, discOf } from './stats';

const D = BALANCE.discipline;
/** Kıta kupalarının ceza kapsamı (bkz. `stats.ts`). */
const DISC_CONTINENTAL = 2;

/**
 * Bir yarışmanın kart kuralları, kurulduğu sezon için (ceza kapsamı: 0 lig, 1 ulusal kupalar, 2 kıta kupaları).
 * Varsayılanlar `BALANCE`tan gelir; sonuç yarışmayla birlikte saklanır, o sezon boyunca oradan okunur.
 */
export function cardRules(disc: number, over?: { redBan?: readonly number[]; carryRed?: boolean }): CardRules {
  const continental = disc === DISC_CONTINENTAL;
  return {
    redBan: [...(over?.redBan ?? BALANCE.sim.redBan)],
    carryRed: over?.carryRed ?? D.carryRed[disc] ?? true,
    wipeAfterTies: continental ? D.wipeAfterTies : 0,
    wipeAfterQual: continental,
  };
}

/**
 * Sezon devri: sarı birikimi ve sarıdan gelen ceza biter; yalnızca taşınacak pay (`suspRed`: taşıma kuralı olan
 * yarışmada görülen kırmızı karttan kalan ceza) aynı kapsamda yeni sezona geçer. Kural kartın görüldüğü an
 * okunmuştur (`bookCards`): yeni sezonda kural değişse de eski ceza kendi sezonunun kuralıyla taşınır.
 */
export function carryBans(p: Player): void {
  const next = new Array<number>(DISC_COUNT).fill(0);
  for (let d = 0; d < DISC_COUNT; d++) next[d] = Math.min(p.suspRed[d] ?? 0, p.susp[d] ?? 0);
  p.susp = next;
  p.suspRed = [...next];
  p.yellowAcc = new Array<number>(DISC_COUNT).fill(0);
}

/** Oyuncu kulüp değiştirdi: başka ülkeye gittiyse ulusal kapsamlardaki (lig, ulusal kupa) ceza ve birikim kalkar. */
export function changeFederation(state: GameState, p: Player, from: ClubId | null, to: ClubId): void {
  if (from === null || state.clubs[from]!.nation === state.clubs[to]!.nation) return;
  for (let d = 0; d < DISC_CONTINENTAL; d++) {
    p.susp[d] = 0;
    p.suspRed[d] = 0;
    p.yellowAcc[d] = 0;
  }
}

/** Kupada tek sarıların silindiği an (kupanın kuralı): o kupanın ceza kapsamındaki birikim sıfırlanır, ceza kalır. */
export function wipeCupYellows(state: GameState, cup: Cup, clubs: readonly ClubId[]): void {
  const disc = discOf(cup.kind + 1);
  for (const id of clubs) {
    if (id < 0) continue;
    for (const pid of state.clubs[id]!.squad) {
      const p = findPlayer(state, pid);
      if (p) p.yellowAcc[disc] = 0;
    }
  }
}

/** Eleme turu bittiğinde (eşleşme sayısı `ties`) bu kupada sarılar silinir mi (kupanın o sezonki kuralı). */
export function wipesAfterRound(cup: Cup, ties: number): boolean {
  return cup.cards.wipeAfterTies > 0 && ties === cup.cards.wipeAfterTies;
}
