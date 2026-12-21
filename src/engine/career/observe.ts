/**
 * Rakip gözlemi: hocanın rakip hakkında bilebildiği oyun. Rakibin taktik talimatı gizlidir; buradaki hiçbir
 * fonksiyon `club.tactic` içindeki talimatları (pres, pas, tempo, hat…) okumaz. Kaynaklar yalnızca şunlardır:
 *
 * - Kulübün tam motorla oynanan son maçlarda sahada gösterdiği oyun (`club.shown`): diziliş, pres ve oynanan
 *   uzun top payından sınıflanan pas oyunu. Maç oynandıktan sonra herkes görür.
 * - Gözlemleyen kulübün analiz ekibi (gözlemciler): kaç maç geriye bakılabildiğini belirler.
 * - Hiç kayıt yoksa (rakibin maçları hızlı sonuçla geçiyorsa) rakip hocanın bilinen anlayışı: hocalar tarzını
 *   kulüpten kulübe taşır, herkes tanır. Kullanıcının ya da menajersiz kulübün kaydı yoksa tahmin de yoktur.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { passingClass as passingClass_i } from '../match/reading';
import type { MatchTeam } from '../match/types';
import type { Club, GameState } from '../model/state';
import { ROLE as ROLE_i, staffOf as staffOf_i } from '../staff/staff';
import { managerOf as managerOf_i } from './managers';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const passingClass = passingClass_i;
const ROLE = ROLE_i;
const staffOf = staffOf_i;
const managerOf = managerOf_i;

const K = BALANCE.plan;
const STRIDE = 3;

/** Tahminin kaynağı. */
export const SOURCE = { none: 0, matches: 1, profile: 2 } as const;

export interface StyleEstimate {
  /** SOURCE: gözlem yok / son maçlar / hocanın bilinen anlayışı. */
  source: number;
  /** Bakılan maç sayısı (kaynak maç değilse 0). */
  of: number;
  /** Beklenen diziliş (FORMATIONS indeksi); bilinmiyorsa -1. */
  formation: number;
  /** Beklenen pres ve pas oyunu (1..3); belirgin bir eğilim yoksa 0. */
  pressing: number;
  passing: number;
  /** Eğilimin görüldüğü maç sayısı [diziliş, pres, pas]. */
  seen: number[];
}

/** Maç bitince kulübün sahada gösterdiği oyunu kaydeder (en çok `seenMax` maç saklanır). */
export function noteShown(club: Club, team: MatchTeam): void {
  const passes = team.stats.passes;
  const passing = passes >= BALANCE.match.read.formPasses ? passingClass(team.longs, passes) : team.tactic.passing;
  club.shown.push(team.tactic.formation, team.tactic.pressing, passing);
  if (club.shown.length > K.seenMax * STRIDE) club.shown.splice(0, club.shown.length - K.seenMax * STRIDE);
}

/** Analiz ekibinin kaç maç geriye bakabildiği. */
export function analysisDepth(observer: Club): number {
  const scouts = staffOf(observer, ROLE.scout);
  if (scouts.length === 0) return K.seenDepth[0]!;
  let sum = 0;
  for (const s of scouts) sum += s.skill;
  const avg = sum / scouts.length;
  return avg < 8 ? K.seenDepth[1]! : avg < 14 ? K.seenDepth[2]! : K.seenDepth[3]!;
}

/** Bakılan maçların yarısından fazlasında görülen değer ve görülme sayısı; yoksa [none, 0]. */
function majority(values: readonly number[], none: number): [number, number] {
  for (const v of values) {
    let n = 0;
    for (const w of values) if (w === v) n++;
    if (n * 2 > values.length) return [v, n];
  }
  return [none, 0];
}

/** `observer` kulübünün `target` hakkındaki maç önü tahmini. */
export function estimateStyle(state: GameState, observer: Club, target: Club): StyleEstimate {
  const matches = Math.floor(target.shown.length / STRIDE);
  const of = Math.min(matches, analysisDepth(observer));
  if (of > 0) {
    const cols: number[][] = [[], [], []];
    for (let i = matches - of; i < matches; i++) for (let c = 0; c < STRIDE; c++) cols[c]!.push(target.shown[i * STRIDE + c]!);
    const [formation, f] = majority(cols[0]!, -1);
    const [pressing, p] = majority(cols[1]!, 0);
    const [passing, q] = majority(cols[2]!, 0);
    return { source: SOURCE.matches, of, formation, pressing, passing, seen: [f, p, q] };
  }
  const manager = target.id === state.user.clubId ? undefined : managerOf(state, target);
  if (!manager) return { source: SOURCE.none, of: 0, formation: -1, pressing: 0, passing: 0, seen: [0, 0, 0] };
  return { source: SOURCE.profile, of: 0, formation: manager.formation, pressing: manager.pressing, passing: manager.passing, seen: [0, 0, 0] };
}
