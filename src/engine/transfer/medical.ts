/**
 * Sağlık kontrolü: bonservisli transferde (ve kiralamada) alıcı kulübün imzadan önceki muayenesi. Sonuç oyuncunun
 * o günkü sakatlığından ve sakatlığa yatkınlığından okunur (rastgele değildir: aynı gün aynı oyuncu aynı sonucu
 * verir). Karar yalnızca sonuca değil, transfer döneminin kapanmasına kalan süreye de bağlıdır: şüpheli sonuçta
 * ikinci muayene zaman ister; son günlerde alıcı riski almaz.
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { H } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { addNews } from '../sim/news';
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

// ---------------------------------------------------------------------------------------------
// V4.1 / T2 (D10.2): alıcının sağlık raporu

const MU = BALANCE.transfer.medicalUser;

/** Rapor bulgusu: 0 temiz, 1 hafif, 2 ciddi, 3 kaldı. */
export const MED_FINDING = { clean: 0, minor: 1, concern: 2, fail: 3 } as const;
/** Bulgu bitleri: sürmekte olan sakatlık, yakın geçmişte sakatlık, tekrarlayan sorun eğilimi, yaşla artan yıpranma. */
export const MED_FLAG = { injured: 1, recent: 2, prone: 4, wear: 8 } as const;

export interface MedicalReport {
  finding: number;
  flags: number;
}

/**
 * İmzadan önceki muayenenin raporu. Kulüp doktorları sürmekte olan sakatlığı, yakın geçmişteki sakatlığı (son
 * `historyDays` gün içinde dönüş) ve muayenede görülen tekrarlayan sorun eğilimini (gizli yatkınlık; sayı olarak
 * değil yalnızca nitel bulgu olarak) yazar. Aynı gün aynı oyuncu aynı raporu verir (rastgele değildir).
 */
export function medicalReport(state: GameState, player: Player): MedicalReport {
  let finding: number = MED_FINDING.clean;
  let flags = 0;
  const out = player.injury ? player.injury.until - state.today : 0;
  if (out > 0) {
    flags |= MED_FLAG.injured;
    finding = out > M.failDays ? MED_FINDING.fail : out > M.doubtDays ? MED_FINDING.concern : MED_FINDING.minor;
  }
  if (player.back > 0 && state.today - player.back <= MU.historyDays) {
    flags |= MED_FLAG.recent;
    finding = Math.max(finding, MED_FINDING.minor);
  }
  if (player.hidden[H.injuryProne]! >= M.proneFrom) {
    flags |= MED_FLAG.prone;
    const old = ageOn(player.birth, state.today) >= M.proneAge;
    if (old) flags |= MED_FLAG.wear;
    finding = Math.max(finding, old ? MED_FINDING.concern : MED_FINDING.minor);
  }
  return { finding, flags };
}

/**
 * YZ kulüpleri arasındaki alımda sadeleştirilmiş sağlık kontrolü: kalan oyuncu alınmaz; şüpheli sonuçta ikinci muayeneye
 * vakit yoksa ya da (kendi akışından) `aiConcernFail` olasılıkla alıcı vazgeçer. Anlaşma bozulursa haber olur; para el
 * değiştirmez. Bozulduysa true.
 */
export function aiMedicalFails(state: GameState, player: Player, buyer: { id: number; name: string }): boolean {
  const result = medicalOf(state, player);
  if (result === MEDICAL.clean) return false;
  const fails = !medicalPasses(state, player) || deriveRng(state.meta.seed, 'ai-saglik', player.id, state.today).float() < MU.aiConcernFail;
  if (!fails) return false;
  addNews(state, 'news.medicalCollapsed', { player: `${player.first} ${player.last}`, club: buyer.name }, { t: 'player', id: player.id });
  return true;
}
