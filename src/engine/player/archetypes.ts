/**
 * Rol arketipleri (V4 A3): aynı mevkide farklı oynayan oyuncu tipleri. Bir arketip yeni bir kural değildir; var olan
 * alışkanlıkların (`model/habits.ts`) adlandırılmış bir demetidir ve etkisini maç motorundaki alışkanlık tablosundan
 * (`match/habits.ts`) alır. Paket bir oyuncuya arketip verebilir (`PackSquadPlayer.prof`); verilmeyen oyuncuda
 * arketip, taşıdığı alışkanlıklardan okunur (`archetypeOf`).
 *
 * Adlar tasarım tanımıdır: bir oyuncunun bir arketipe yazılması ölçüm değil, dayanağı pakette belirtilen bir
 * değerlendirmedir (istatistikten hesap ya da editör tahmini).
 */

import { P } from '../model/attrs';
import { HB, HABIT_KEYS, HABIT_MAX, habitsConflict } from '../model/habits';

export interface Archetype {
  key: string;
  /** Arketipin anlamlı olduğu asıl mevkiler. */
  pos: readonly number[];
  /** Arketipi tanımlayan alışkanlıklar; boşsa arketip "alışkanlık taşımamak" demektir (çizgi kalecisi). */
  habits: readonly number[];
  /** Aynı mevkideki karşıt arketip (eşli deneylerde karşılaştırılır). */
  rival: string;
}

export const ARCHETYPES: readonly Archetype[] = [
  // Savunma arkasına koşan, ceza sahasında hava topunu kovalayan santrfor.
  { key: 'runnerStriker', pos: [P.ST], habits: [HB.runsBehind, HB.attacksAerial], rival: 'linkStriker' },
  // Geriye gelip pas bağlantısı kuran santrfor.
  { key: 'linkStriker', pos: [P.ST, P.AMC], habits: [HB.dropsDeep, HB.oneTouch], rival: 'runnerStriker' },
  // Bire bir arayan, içe kat edip şut ya da son pas seçen kanat.
  { key: 'invertedWinger', pos: [P.AML, P.AMR, P.ML, P.MR], habits: [HB.cutsInside, HB.tightDribble], rival: 'touchlineWinger' },
  // Çizgide kalan, orta fırsatı arayan kanat.
  { key: 'touchlineWinger', pos: [P.AML, P.AMR, P.ML, P.MR], habits: [HB.hugsLine, HB.crossesEarly], rival: 'invertedWinger' },
  // Merkeze girip oyunun yönünü değiştiren oyun kurucu bek.
  { key: 'invertedFullback', pos: [P.DL, P.DR, P.WBL, P.WBR], habits: [HB.cutsInside, HB.switchesPlay], rival: 'overlappingFullback' },
  // Bindirip genişliği sağlayan bek.
  { key: 'overlappingFullback', pos: [P.DL, P.DR, P.WBL, P.WBR], habits: [HB.overlaps, HB.getsForward], rival: 'invertedFullback' },
  // Savunma arkasını süpüren, oyunu geriden kuran kaleci.
  { key: 'sweeperKeeper', pos: [P.GK], habits: [HB.sweeperKeeper, HB.buildsFromBack], rival: 'lineKeeper' },
  // Çizgisinde kalan kaleci: süpürme alışkanlığı taşımaz.
  { key: 'lineKeeper', pos: [P.GK], habits: [], rival: 'sweeperKeeper' },
];

export const ARCHETYPE_KEYS: readonly string[] = ARCHETYPES.map((a) => a.key);

export function archetype(key: string): Archetype | undefined {
  return ARCHETYPES.find((a) => a.key === key);
}

/**
 * Paket profilinin alışkanlık listesi: arketipin alışkanlıkları, sonra ayrıca yazılanlar. Kota DOLDURULMAZ; yalnızca
 * verilenler döner. Çelişen ya da sınırı aşan giriş atılır (paket doğrulaması bunu zaten hata sayar).
 */
export function profileHabits(arch: string | undefined, extra: readonly string[] | undefined): number[] {
  const out: number[] = [];
  const add = (h: number): void => {
    if (h < 0 || out.includes(h) || out.length >= HABIT_MAX || out.some((x) => habitsConflict(x, h))) return;
    out.push(h);
  };
  for (const h of (arch !== undefined ? archetype(arch)?.habits : undefined) ?? []) add(h);
  for (const key of extra ?? []) add((HABIT_KEYS as readonly string[]).indexOf(key));
  return out.sort((a, b) => a - b);
}

/**
 * Oyuncunun taşıdığı alışkanlıklardan okunan arketip (asıl mevkisine göre). Tanımlayıcı alışkanlıkların hepsini
 * taşıyorsa o arketiptir; kalecide süpürme alışkanlığı yoksa çizgi kalecisidir. Uymuyorsa null.
 */
export function archetypeOf(habits: readonly number[], pos: number): string | null {
  for (const a of ARCHETYPES) {
    if (!a.pos.includes(pos) || a.habits.length === 0) continue;
    if (a.habits.every((h) => habits.includes(h))) return a.key;
  }
  if (pos === P.GK && !habits.includes(HB.sweeperKeeper)) return 'lineKeeper';
  return null;
}
