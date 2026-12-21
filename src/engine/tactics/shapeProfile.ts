/**
 * Dizilişlerin ve varyantların yapısal profili (V4.1 / M1): YZ hocası 22 diziliş ve 47 varyantı (altı planla 282
 * birleşim) yalnızca yerleşimin kendisinden okunan bu özelliklerle karşılaştırır. Profil tablodan değil yerleşimden
 * hesaplanır: mevkiler, hatlar ve yatay konumlar. C7 düzeneğinin (tactics/shapeLab.ts) sahada ölçtüğü farklar bu
 * özelliklerin sonucudur (merkezde daha çok adam → merkezde daha çok dokunuş; iki forvet → forvetlerin şut payı…).
 *
 * Maç içi şekil değişiklikleri de buradan hedef seçer (`twoStrikerTarget`, `defendTarget`, `centreTarget`): hedef her
 * zaman var olan bir diziliş / varyanttır ve yerleşimin en az `MIN_OVERLAP` mevkisi aynı kalır (oyuncular yerinde
 * kalır, birkaç kişi yer değiştirir). Saf ve belirlenimcidir; ilk kullanımda bir kez hesaplanır.
 */

import { P, POS_LINE } from '../model/attrs';
import { FORMATIONS, layoutOf } from './formations';

export interface ShapeProfile {
  formation: number;
  variant: number;
  /** 11 mevki (POS). */
  pos: number[];
  /** Savunma hattındaki oyuncu sayısı (stoper, bek, kanat beki) ve stoper sayısı. */
  defenders: number;
  centreBacks: number;
  /** Ön libero, forvet ve hücum hattındaki oyuncu sayısı. */
  dm: number;
  strikers: number;
  attackers: number;
  /**
   * Merkez ağırlığı: orta saha ve hücumdaki oyuncuların merkeze yakınlığı toplamı (çizgideki oyuncu 0, tam ortadaki 1).
   * Dar varyant mevkileri değiştirmese de kenar oyuncusunu içeri aldığı için bu sayı artar.
   */
  central: number;
  /** Kanat ağırlığı: orta saha ve hücumda çizgiye yakın oyuncular (0 … oyuncu sayısı). */
  wide: number;
  /** Savunma ağırlığı: savunmacılar, ön liberolar ve geride kalan orta saha (hücumcu eksi). */
  defIndex: number;
  /** Varyantın türü ('base', 'narrow', 'wide', 'anchor', 'double', 'ten', 'stagger', 'asym', 'flat'). */
  key: string;
}

/** Maç içi şekil değişikliğinde yerinde kalması gereken en az mevki sayısı (11 üzerinden). */
export const MIN_OVERLAP = 8;

function profileOf(formation: number, variant: number): ShapeProfile {
  const layout = layoutOf({ formation, variant });
  let defenders = 0;
  let centreBacks = 0;
  let dm = 0;
  let strikers = 0;
  let attackers = 0;
  let central = 0;
  let wide = 0;
  let mids = 0;
  for (let i = 1; i < layout.length; i++) {
    const { pos, x } = layout[i]!;
    const line = POS_LINE[pos]!;
    if (line === 1) defenders++;
    if (pos === P.DC) centreBacks++;
    if (pos === P.DM) dm++;
    if (pos === P.ST) strikers++;
    if (line === 3) attackers++;
    if (line >= 2) {
      const off = Math.abs(x - 0.5);
      central += Math.max(0, 1 - off / 0.4);
      if (off >= 0.3) wide++;
      if (line === 2 && pos !== P.DM) mids++;
    }
  }
  const defIndex = defenders * 1.5 + dm * 1.2 + mids * 0.6 - attackers * 0.8;
  const key = FORMATIONS[formation]!.variants[variant]!.key;
  return {
    formation, variant, pos: layout.map((s) => s.pos), defenders, centreBacks, dm, strikers, attackers,
    central: Math.round(central * 100) / 100, wide, defIndex: Math.round(defIndex * 100) / 100, key,
  };
}

let table: ShapeProfile[][] | null = null;

/** Bütün dizilişlerin bütün varyantlarının profili ([diziliş][varyant]). */
export function shapeProfiles(): readonly (readonly ShapeProfile[])[] {
  if (!table) table = FORMATIONS.map((f, formation) => f.variants.map((_, variant) => profileOf(formation, variant)));
  return table;
}

export function profile(formation: number, variant: number): ShapeProfile {
  const row = shapeProfiles()[formation];
  return row?.[variant] ?? row![0]!;
}

/** İki yerleşimde aynı sırada aynı mevkide duran yer sayısı (kaleci dahil 11 üzerinden). */
export function sameSlots(a: ShapeProfile, b: ShapeProfile): number {
  let n = 0;
  for (let i = 0; i < 11; i++) if (a.pos[i] === b.pos[i]) n++;
  return n;
}

/** İki yerleşimde ortak mevki sayısı (sıra gözetmeden; oyuncular yeni yerlerine uyuma göre dağıtılır). */
export function overlap(a: ShapeProfile, b: ShapeProfile): number {
  const count = overlapScratch;
  count.fill(0);
  for (const pos of a.pos) count[pos]!++;
  let n = 0;
  for (const pos of b.pos) {
    if (count[pos]! > 0) {
      count[pos]!--;
      n++;
    }
  }
  return n;
}

/** `overlap` için yeniden kullanılan sayım tamponu (işlev yeniden girişsizdir). */
const overlapScratch = new Int8Array(14);

/**
 * Hedef aramaları (`twoStrikerTarget`, `defendTarget`, `centreTarget`) yalnızca (diziliş, varyant) çiftine ve sabit
 * profil tablosuna bağlıdır; maç içinde her değerlendirmede 47 profil taranırdı. Sonuç çiftin kendisi için bir kez bulunur
 * (saf önbellek). Önbellek her çağrıda yeni bir çift döndürür (çağıran diziyi değiştirse de önbellek bozulmaz).
 */
function cachedTarget(cache: Map<number, [number, number] | null>, formation: number, variant: number, find: (formation: number, variant: number) => [number, number] | null): [number, number] | null {
  const key = formation * 64 + variant;
  let hit = cache.get(key);
  if (hit === undefined) {
    hit = find(formation, variant);
    cache.set(key, hit);
  }
  return hit === null ? null : [hit[0], hit[1]];
}

const twoCache = new Map<number, [number, number] | null>();
const defendCache = new Map<number, [number, number] | null>();
const centreCache = new Map<number, [number, number] | null>();

/** `score` en yüksek, eşitlikte daha çok ortak mevkili, sonra küçük indeksli hedef (yoksa null). */
function bestTarget(from: ShapeProfile, score: (p: ShapeProfile) => number): [number, number] | null {
  let best: ShapeProfile | null = null;
  let bestScore = 0;
  let bestOverlap = -1;
  for (const row of shapeProfiles()) {
    for (const p of row) {
      if (p.formation === from.formation && p.variant === from.variant) continue;
      const shared = overlap(from, p);
      if (shared < MIN_OVERLAP) continue;
      const s = score(p);
      if (s <= 0) continue;
      if (s > bestScore + 1e-9 || (Math.abs(s - bestScore) <= 1e-9 && shared > bestOverlap)) {
        best = p;
        bestScore = s;
        bestOverlap = shared;
      }
    }
  }
  return best ? [best.formation, best.variant] : null;
}

/**
 * Çift forvete dönüş: aynı savunma hattıyla (savunmacı sayısı aynı) en az iki forvetli, yerleşimin en çok değiştiği
 * değil en az değiştiği hedef. Zaten iki forvet varsa null. Bedeli orta sahadan eksilen adamdır.
 *
 * M1c: hücum hattı (forvet + ileri kanat / on numara) azalamaz. Eskiden 4-2-3-1 → 4-4-2 gibi hedefler ikinci forveti
 * ileri kanatlardan alıyordu: ceza sahasındaki varlık değişmiyor (ölçüm: −0,05), yalnızca pas sayısı düşüyordu. Artık
 * ikinci forvet orta sahadan gelir; ön hattı zaten üç kişi olan ve böyle hedefi olmayan yerleşimde hamle yoktur (null).
 */
export function twoStrikerTarget(formation: number, variant: number): [number, number] | null {
  return cachedTarget(twoCache, formation, variant, findTwo);
}

function findTwo(formation: number, variant: number): [number, number] | null {
  const from = profile(formation, variant);
  if (from.strikers >= 2) return null;
  return bestTarget(from, (p) =>
    p.defenders === from.defenders && p.strikers >= 2 && p.attackers > from.attackers ? 10 + overlap(from, p) : 0,
  );
}

/**
 * Skoru koruma: savunma ağırlığı en çok artan hedef (önce aynı dizilişin varyantları — ön libero / çift ön libero —,
 * yoksa beşli savunma ya da hücumcusu eksilen yakın diziliş). Savunma ağırlığı artmıyorsa null.
 */
export function defendTarget(formation: number, variant: number): [number, number] | null {
  return cachedTarget(defendCache, formation, variant, findDefend);
}

function findDefend(formation: number, variant: number): [number, number] | null {
  const from = profile(formation, variant);
  return bestTarget(from, (p) => {
    const gain = p.defIndex - from.defIndex;
    if (gain <= 0.5 || p.strikers < 1) return 0;
    return gain + (p.formation === from.formation ? 1 : 0);
  });
}

/**
 * Merkezde üstünlük: merkez ağırlığı en çok artan hedef (dar varyant, ön libero / 10 numara varyantı ya da kenar
 * oyuncusu merkeze alınan yakın diziliş). Savunma hattı değişmez. Bedeli kanatların açılmasıdır.
 */
export function centreTarget(formation: number, variant: number): [number, number] | null {
  return cachedTarget(centreCache, formation, variant, findCentre);
}

function findCentre(formation: number, variant: number): [number, number] | null {
  const from = profile(formation, variant);
  return bestTarget(from, (p) => {
    const gain = p.central - from.central;
    if (gain < 0.3 || p.defenders !== from.defenders || p.strikers < 1) return 0;
    return gain + (p.formation === from.formation ? 0.5 : 0);
  });
}

/** Önbelleksiz hedef aramaları [çift forvet, savunma, merkez] (önbelleğin denetimi için; testler okur). */
export function targetsUncached(formation: number, variant: number): ([number, number] | null)[] {
  return [findTwo(formation, variant), findDefend(formation, variant), findCentre(formation, variant)];
}
