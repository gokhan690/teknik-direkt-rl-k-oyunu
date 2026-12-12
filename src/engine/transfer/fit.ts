/**
 * Hocanın istediği diziliş ve oyun: transferde kadro ihtiyacının ve aday sırasının taktik yanı.
 *
 *  - Diziliş: mevki grubu hedefleri dizilişin o gruptan kaç oyuncu oynattığına göre kayar (üçlü savunma bir stoper
 *    fazla ister, kanatsız diziliş kanat hedefini düşürür). Asgari sayılar (`GROUP_MIN`) değişmez.
 *  - Oyun anlayışı: kulübün taktiğinden okunur (YZ kulübünde menajerin kalıcı tercihi taktiğe yazılıdır; kullanıcının
 *    kulübünde kullanıcının kurduğu taktik). Topa sahip olan (kısa pas, yavaş ya da olağan tempo) takım merkez orta
 *    sahada baskı altında pas yapabilen oyuncuyu; kontra oynayan takım orta saha, kanat ve forvette koşucuyu arar.
 *
 * Uygunluk oyuncunun görünen özelliklerinden hesaplanır (gizli alan kullanılmaz) ve yeteneğin yerini tutmaz:
 * aday puanına birkaç CA puanı ekler ya da çıkarır (`BALANCE.transfer.policy.styleFit / styleCap`).
 */

import { BALANCE } from '../balance';
import { A } from '../model/attrs';
import type { Club, Player } from '../model/state';
import { GROUP_COUNT, GROUP_MIN, GROUP_OF_POS, GROUP_TARGET, groupOf } from '../player/groups';
import { FORMATIONS } from '../tactics/formations';

const PO = BALANCE.transfer.policy;

/** Oyun anlayışı: 0 dengeli, 1 topa sahip olma, 2 kontra. */
export const STYLE = { balanced: 0, possession: 1, counter: 2 } as const;
export type Style = (typeof STYLE)[keyof typeof STYLE];

/** `GROUP_TARGET` hedeflerinin dayandığı olağan 11: 1 kaleci, 2 stoper, 2 bek, 3 merkez orta saha, 2 kanat, 1 forvet. */
const BASE_SLOTS: readonly number[] = [1, 2, 2, 3, 2, 1];

/** Baskı altında pas: pas, ilk dokunuş, soğukkanlılık, karar, vizyon. */
const PASSER: readonly number[] = [A.passing, A.firstTouch, A.composure, A.decisions, A.vision];
/** Koşucu: hız, hızlanma, dayanıklılık, topsuz oyun, çalışkanlık. */
const RUNNER: readonly number[] = [A.pace, A.acceleration, A.stamina, A.offTheBall, A.workRate];
/** Saha oyuncusunun özellikleri (kaleci özellikleri hariç): karşılaştırmanın tabanı. */
const OUTFIELD = A.reflexes;

export function styleOf(club: Club): Style {
  const t = club.tactic;
  if (t.counter === 1) return STYLE.counter;
  if (t.passing === 1 && t.tempo <= 2) return STYLE.possession;
  return STYLE.balanced;
}

/** Dizilişin mevki grubu başına oynattığı oyuncu sayısı. */
export function formationSlots(formation: number): number[] {
  const counts = [0, 0, 0, 0, 0, 0];
  const f = FORMATIONS[formation] ?? FORMATIONS[0]!;
  for (const slot of f.slots) counts[GROUP_OF_POS[slot.pos]!]!++;
  return counts;
}

/** Kulübün dizilişine göre mevki grubu hedefleri (olağan hedef + dizilişin o gruptaki oyuncu farkı; asgarinin altına inmez). */
export function groupTargets(club: Club): number[] {
  const slots = formationSlots(club.tactic.formation);
  const targets: number[] = [];
  for (let g = 0; g < GROUP_COUNT; g++) targets.push(Math.max(GROUP_MIN[g]!, GROUP_TARGET[g]! + slots[g]! - BASE_SLOTS[g]!));
  return targets;
}

function mean(attrs: readonly number[], keys: readonly number[]): number {
  let sum = 0;
  for (const k of keys) sum += attrs[k]!;
  return sum / keys.length;
}

/** Profilin oyuncunun kendi saha özellikleri ortalamasından farkı (özellik puanı). */
function profile(p: Player, keys: readonly number[]): number {
  let all = 0;
  for (let i = 0; i < OUTFIELD; i++) all += p.attrs[i]!;
  return mean(p.attrs, keys) - all / OUTFIELD;
}

/** Baskı altında pas yapabilen oyuncu profili ve koşucu profili (özellik puanı farkı; ekranda ve testte kullanılır). */
export function passerProfile(p: Player): number {
  return profile(p, PASSER);
}

export function runnerProfile(p: Player): number {
  return profile(p, RUNNER);
}

/**
 * Adayın kulübün oyununa uygunluğu, CA puanı cinsinden [−styleCap, +styleCap]. Dengeli oyunda ve profilin
 * aranmadığı mevkide 0.
 */
export function styleFit(club: Club, p: Player): number {
  const style = styleOf(club);
  if (style === STYLE.balanced) return 0;
  const group = groupOf(p);
  let diff: number;
  if (style === STYLE.possession) {
    if (group !== 3) return 0;
    diff = passerProfile(p);
  } else {
    if (group < 3) return 0;
    diff = runnerProfile(p);
  }
  return Math.max(-PO.styleCap, Math.min(PO.styleCap, diff * PO.styleFit));
}
