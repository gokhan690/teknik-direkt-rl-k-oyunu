/**
 * Sağlık kontrolü: bonservisli transferde (ve kiralamada) alıcı kulübün imzadan önceki muayenesi. Sonuç oyuncunun
 * o günkü sakatlığından ve sakatlığa yatkınlığından okunur (rastgele değildir: aynı gün aynı oyuncu aynı sonucu
 * verir). Karar yalnızca sonuca değil, transfer döneminin kapanmasına kalan süreye de bağlıdır: şüpheli sonuçta
 * ikinci muayene zaman ister; son günlerde alıcı riski almaz.
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { H } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { windowDaysLeft } from './readiness';

const M = BALANCE.transfer.medical;

/** 0 temiz, 1 şüpheli (ikinci muayene gerekir), 2 kaldı. */
export const MEDICAL = { clean: 0, doubt: 1, fail: 2 } as const;
export type Medical = (typeof MEDICAL)[keyof typeof MEDICAL];

export function medicalOf(state: GameState, player: Player): Medical {
  const out = player.injury ? player.injury.until - state.today : 0;
  if (out > M.failDays) return MEDICAL.fail;
  if (out > M.doubtDays) return MEDICAL.doubt;
  if (player.hidden[H.injuryProne]! >= M.proneFrom && ageOn(player.birth, state.today) >= M.proneAge) return MEDICAL.doubt;
  return MEDICAL.clean;
}

/**
 * Alıcı bu sonuçla ve kalan süreyle imzaya gider mi. Temiz: evet. Kaldı: hayır. Şüpheli: ikinci muayeneye vakit
 * varsa evet; dönem kapalıyken (serbest oyuncu) süre baskısı yoktur.
 */
export function medicalPasses(state: GameState, player: Player): boolean {
  const result = medicalOf(state, player);
  if (result === MEDICAL.clean) return true;
  if (result === MEDICAL.fail) return false;
  const left = windowDaysLeft(state);
  return left < 0 || left >= M.secondOpinionDays;
}
