/**
 * Maç saati: devreler ve dakika hesabı. Normal süre iki 45 dakikalık yarıdır; turu belirleyen kupa maçında
 * toplam skor eşitse iki 15 dakikalık uzatma devresi oynanır.
 *
 * Devre numaraları (kayıt formatının parçası): 0 başlamadı, 1 ilk yarı, 2 devre arası, 3 ikinci yarı, 4 maç
 * bitti, 5 uzatma öncesi ara, 6 uzatmanın ilk devresi, 7 uzatma arası, 8 uzatmanın ikinci devresi.
 */

export const HALF = 2700;
export const EXTRA_HALF = 900;
export const NORMAL_END = HALF * 2;
export const EXTRA_END = NORMAL_END + EXTRA_HALF * 2;

export const PERIOD = { pre: 0, first: 1, halfTime: 2, second: 3, done: 4, extraBreak: 5, extraFirst: 6, extraHalf: 7, extraSecond: 8 } as const;

/** Top oyunda mı (dört oyun devresinden biri). */
export function isPlaying(period: number): boolean {
  return period === 1 || period === 3 || period === 6 || period === 8;
}

/** Ara mı (devre arası, uzatma öncesi, uzatma arası): bir sonraki adım yeni devreyi başlatır. */
export function isBreak(period: number): boolean {
  return period === 2 || period === 5 || period === 7;
}

export function isExtra(period: number): boolean {
  return period >= 5;
}

/**
 * Devrenin normal bitiş saniyesi (uzatma dakikaları hariç). Arada, biten devreninki; maç bittiyse son oynanan
 * devreninki (`extra`: uzatma oynandı mı).
 */
export function periodBase(period: number, extra: boolean): number {
  if (period <= 2) return HALF;
  if (period === 3 || period === 5) return NORMAL_END;
  if (period === 6 || period === 7) return NORMAL_END + EXTRA_HALF;
  if (period === 8) return EXTRA_END;
  return extra ? EXTRA_END : NORMAL_END;
}

/** Aradan sonra başlayacak devre ve başlangıç saniyesi; ara değilse null. */
export function nextPeriod(period: number): { period: number; start: number } | null {
  if (period === 2) return { period: 3, start: HALF };
  if (period === 5) return { period: 6, start: NORMAL_END };
  if (period === 7) return { period: 8, start: NORMAL_END + EXTRA_HALF };
  return null;
}

/** Olay dakikası: [dakika, uzatma dakikası] (45+2 → [45, 2]; uzatmada 91–120). */
export function clockMinute(period: number, sec: number, extra: boolean): [number, number] {
  const base = periodBase(period, extra);
  if (sec >= base) return [base / 60, Math.floor((sec - base) / 60) + 1];
  return [Math.floor(sec / 60) + 1, 0];
}
