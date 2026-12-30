/**
 * Avrupa dışı kıta kupaları (şema v27): Suudi, Brezilya ve ABD ligi açılan yeni kariyerde o kıtanın üst kupası da oynanır.
 * Ev sahibi ligin rakipleri, o kıtadan dünyaya hafif kayıtla giren kulüplerdir (`datapack/outerPools.ts`); süren kariyerde o kulüpler
 * bulunmadığı için kupa da kurulmaz. Para, itibar ve çekicilik `BALANCE.cup` tablolarındadır (`contIndex` sırasıyla).
 *
 * Basitleştirildi: Asya'da gerçekteki Batı bölgesinin düzeni vardır (Doğu Asya yok); Güney Amerika'da ön eleme yok ve gerçekteki 32 kulüp
 * yerine 16 kulüp oynar; Kuzey Amerika'da deplasman golü kuralı yok ve kupa 27 yerine 16 kulüple son 16'dan başlar.
 */

import type { Cup } from '../model/state';

/** Kupa türleri: 6 şampiyonluk play-off'unun gösterim türüdür (`shownKind`), o yüzden 7'den başlar. */
export const REGION_KIND = { asia: 7, south: 8, north: 9 } as const;

export interface RegionCup {
  kind: number;
  /** Ligi açılınca kupanın kurulduğu ülke. */
  host: string;
  /** Ülke kodu → kulüp sayısı; yerler ülkenin lig sırasıyla dolar. Toplam 16'dır. */
  slots: readonly (readonly [string, number])[];
  /** Biçim: tek tablolu lig aşaması, dörderli gruplar ya da baştan eleme. */
  form: 'table' | 'groups' | 'knockout';
  /** Tabloda / grupta takım başına maç. */
  matches: number;
  /** Eleme turunda uzatma: `all` her turda, `final` yalnız finalde (öncesinde doğrudan penaltılar). */
  extra: 'all' | 'final';
}

export const REGION_CUPS: readonly RegionCup[] = [
  { kind: REGION_KIND.asia, host: 'KSA', slots: [['KSA', 5], ['UAE', 4], ['QAT', 3], ['IRN', 2], ['UZB', 2]], form: 'table', matches: 8, extra: 'all' },
  { kind: REGION_KIND.south, host: 'BRA', slots: [['BRA', 6], ['ARG', 5], ['URU', 2], ['COL', 2], ['CHI', 1]], form: 'groups', matches: 6, extra: 'final' },
  { kind: REGION_KIND.north, host: 'USA', slots: [['USA', 7], ['MEX', 7], ['CRC', 2]], form: 'knockout', matches: 0, extra: 'all' },
];

/** Kupanın bölge kaydı; Avrupa kupalarında ve ulusal kupalarda undefined. */
export function regionOf(cup: { kind: number; nation: number }): RegionCup | undefined {
  return cup.nation < 0 && cup.kind >= REGION_KIND.asia ? REGION_CUPS.find((r) => r.kind === cup.kind) : undefined;
}

/** Avrupa kıta kupası mı (üst, orta, alt). */
export function isEuropean(cup: Cup): boolean {
  return cup.nation < 0 && cup.kind < REGION_KIND.asia;
}

/** Kıta kupasının `BALANCE.cup` dizilerindeki yeri: 0–2 Avrupa (üst, orta, alt), 3 Asya, 4 Güney Amerika, 5 Kuzey Amerika. */
export function contIndex(kind: number): number {
  return kind >= REGION_KIND.asia ? kind - REGION_KIND.asia + 3 : kind - 2;
}

/** Lig aşamasından sonra play-off turu var mı: yalnız Avrupa kupalarında (Asya'da ilk sekiz doğrudan çeyrek finaldedir). */
export function hasPlayoffRound(cup: Cup): boolean {
  return cup.direct > 0 && isEuropean(cup);
}
