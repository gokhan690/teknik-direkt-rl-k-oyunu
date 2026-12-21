/**
 * Hocanın istediği diziliş ve oyun: transferde kadro ihtiyacının ve aday sırasının taktik yanı.
 *
 *  - Diziliş: mevki grubu hedefleri dizilişin o gruptan kaç oyuncu oynattığına göre kayar (üçlü savunma bir stoper
 *    fazla ister, kanatsız diziliş kanat hedefini düşürür). Asgari sayılar (`GROUP_MIN`) değişmez.
 *  - Oyun anlayışı: kulübün taktiğinden okunur (YZ kulübünde menajerin kalıcı tercihi taktiğe yazılıdır; kullanıcının
 *    kulübünde kullanıcının kurduğu taktik). Beş anlayış birlikte bulunabilir (V4.1 / T3):
 *      topa sahip olma (kısa pas, yavaş ya da olağan tempo) → pas, ilk dokunuş, soğukkanlılık, karar, vizyon;
 *      kontra (`tactic.counter`) → hız, hızlanma, dayanıklılık, topsuz oyun, çalışkanlık;
 *      önde baskı (`pressing` 3) → dayanıklılık, çalışkanlık, saldırganlık, takım oyunu;
 *      kanat oyunu (`width` 3 ya da hücum yönü kanat) → orta, dripling, hız, çeviklik;
 *      direkt / havadan oyun (`passing` 3) → kafa, güç, sıçrama.
 *    Her anlayışın profili yalnızca onu arayan mevkilerde aranır (`BALANCE.transfer.policy.fitGroupW`).
 *
 * Uygunluk oyuncunun görünen özelliklerinden hesaplanır (gizli alan kullanılmaz) ve yeteneğin yerini tutmaz:
 * aday puanına birkaç CA puanı ekler ya da çıkarır (`BALANCE.transfer.policy.styleFit / styleCap`).
 */

import { BALANCE as BALANCE_i } from '../balance';
import { A as A_i } from '../model/attrs';
import type { Club, Player } from '../model/state';
import { GROUP_COUNT as GROUP_COUNT_i, GROUP_MIN as GROUP_MIN_i, GROUP_OF_POS as GROUP_OF_POS_i, GROUP_TARGET as GROUP_TARGET_i, groupOf as groupOf_i } from '../player/groups';
import { FORMATIONS as FORMATIONS_i } from '../tactics/formations';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const A = A_i;
const GROUP_COUNT = GROUP_COUNT_i;
const GROUP_MIN = GROUP_MIN_i;
const GROUP_OF_POS = GROUP_OF_POS_i;
const GROUP_TARGET = GROUP_TARGET_i;
const groupOf = groupOf_i;
const FORMATIONS = FORMATIONS_i;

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
/** Önde baskı: dayanıklılık, çalışkanlık, saldırganlık, takım oyunu. */
const PRESSER: readonly number[] = [A.stamina, A.workRate, A.aggression, A.teamwork];
/** Kanat oyunu: orta, dripling, hız, çeviklik. */
const WIDE: readonly number[] = [A.crossing, A.dribbling, A.pace, A.agility];
/** Direkt / havadan oyun: kafa, güç, sıçrama. */
const AERIAL: readonly number[] = [A.heading, A.strength, A.jumping];
/** Saha oyuncusunun özellikleri (kaleci özellikleri hariç): karşılaştırmanın tabanı. */
const OUTFIELD = A.reflexes;

/** Birlikte bulunabilen oyun anlayışları (`styleFit` sırası; `PO.fitGroupW` bu sıradadır). */
export const PHIL = { possession: 0, counter: 1, press: 2, wings: 3, direct: 4 } as const;
export const PHIL_COUNT = 5;
const PHIL_KEYS: readonly (readonly number[])[] = [PASSER, RUNNER, PRESSER, WIDE, AERIAL];

/** Kulübün taktiğinden okunan oyun anlayışları (bir kulüp birden çoğuna sahip olabilir): [0/1 × PHIL_COUNT]. */
export function philosophies(club: Club): number[] {
  const t = club.tactic;
  return [
    t.passing === 1 && t.tempo <= 2 ? 1 : 0,
    t.counter === 1 ? 1 : 0,
    t.pressing >= 3 ? 1 : 0,
    t.width >= 3 || t.focus === 1 ? 1 : 0,
    t.passing >= 3 ? 1 : 0,
  ];
}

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

/** Anlayışın aradığı profil: oyuncunun anlayışa ait özelliklerinin kendi saha özellikleri ortalamasından farkı. */
export function philosophyProfile(p: Player, phil: number): number {
  return profile(p, PHIL_KEYS[phil]!);
}

/**
 * Adayın kulübün oyununa uygunluğu, CA puanı cinsinden [−styleCap, +styleCap]: kulübün her anlayışı için (mevki
 * ağırlığı × (profil − o mevkinin tipik profili) / o mevkinin profil standart sapması) toplamı × `styleFit`. Anlayışı olmayan kulüpte ve profilin aranmadığı
 * mevkide 0; mevkinin tipik adayı 0 alır, profili ondan güçlü olan artı, zayıf olan eksi.
 */
export function styleFit(club: Club, p: Player): number {
  const on = philosophies(club);
  const group = groupOf(p);
  let sum = 0;
  for (let i = 0; i < PHIL_COUNT; i++) {
    if (on[i] === 0) continue;
    const w = PO.fitGroupW[i]![group]!;
    if (w !== 0) sum += (w * (philosophyProfile(p, i) - PO.fitBase[i]![group]!)) / PO.fitSd[i]![group]!;
  }
  return Math.max(-PO.styleCap, Math.min(PO.styleCap, sum * PO.styleFit));
}
