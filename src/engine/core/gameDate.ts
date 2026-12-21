/**
 * Oyun takvimi. Tarih, 1 Ocak 2000'den itibaren geçen gün sayısıdır (tam sayı).
 * Motor `Date` kullanmaz; çevrim tam sayı aritmetiğiyle yapılır (proleptik Gregoryen takvim).
 */

export type Day = number;

export interface Ymd {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
}

/** 0 = Pazartesi … 6 = Pazar */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

// 1970-01-01 ile 2000-01-01 arası gün sayısı
const EPOCH_SHIFT = 10957;

function floorDiv(a: number, b: number): number {
  return Math.floor(a / b);
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function daysInMonth(year: number, month: number): number {
  if (month === 2) return isLeapYear(year) ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

export function isValidYmd(year: number, month: number, day: number): boolean {
  return (
    Number.isInteger(year) && Number.isInteger(month) && Number.isInteger(day) &&
    month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month)
  );
}

/** Yıl/ay/gün → gün sayısı (Howard Hinnant, days_from_civil). */
export function fromYmd(year: number, month: number, day: number): Day {
  if (!isValidYmd(year, month, day)) throw new RangeError(`Geçersiz tarih: ${year}-${month}-${day}`);
  const y = month <= 2 ? year - 1 : year;
  const era = floorDiv(y, 400);
  const yoe = y - era * 400;
  const doy = floorDiv(153 * (month + (month > 2 ? -3 : 9)) + 2, 5) + day - 1;
  const doe = yoe * 365 + floorDiv(yoe, 4) - floorDiv(yoe, 100) + doy;
  return era * 146097 + doe - 719468 - EPOCH_SHIFT;
}

/** Gün sayısı → yıl/ay/gün (civil_from_days). */
export function toYmd(date: Day): Ymd {
  const z = date + EPOCH_SHIFT + 719468;
  const era = floorDiv(z, 146097);
  const doe = z - era * 146097;
  const yoe = floorDiv(doe - floorDiv(doe, 1460) + floorDiv(doe, 36524) - floorDiv(doe, 146096), 365);
  const doy = doe - (365 * yoe + floorDiv(yoe, 4) - floorDiv(yoe, 100));
  const mp = floorDiv(5 * doy + 2, 153);
  const day = doy - floorDiv(153 * mp + 2, 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return { year, month, day };
}

/** Haftanın günü; 1 Ocak 2000 Cumartesi'dir. */
export function weekdayOf(date: Day): Weekday {
  return ((((date + 5) % 7) + 7) % 7) as Weekday;
}

/** Tarihin içinde bulunduğu haftanın Pazartesi günü. */
export function startOfWeek(date: Day): Day {
  return date - weekdayOf(date);
}

/** Verilen günden (kendisi dahil) sonraki ilk istenen hafta günü. */
export function nextWeekday(date: Day, weekday: Weekday, inclusive = true): Day {
  const from = inclusive ? date : date + 1;
  return from + ((weekday - weekdayOf(from) + 7) % 7);
}

/** `toYmd` ile aynı çevrim, nesne ayırmadan: yıl × 10000 + ay × 100 + gün (sık çağrılan yaş hesabı için). */
function ymdKey(date: Day): number {
  const z = date + EPOCH_SHIFT + 719468;
  const era = floorDiv(z, 146097);
  const doe = z - era * 146097;
  const yoe = floorDiv(doe - floorDiv(doe, 1460) + floorDiv(doe, 36524) - floorDiv(doe, 146096), 365);
  const doy = doe - (365 * yoe + floorDiv(yoe, 4) - floorDiv(yoe, 100));
  const mp = floorDiv(5 * doy + 2, 153);
  const day = doy - floorDiv(153 * mp + 2, 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  const year = yoe + era * 400 + (month <= 2 ? 1 : 0);
  return year * 10000 + month * 100 + day;
}

/** Son sorulan günün anahtarı: yaş çoğunlukla aynı gün için binlerce oyuncuya sorulur (saf önbellek). */
let keyDay = Number.NaN;
let keyOfDay = 0;

/**
 * Doğum günü → anahtar tablosu (saf önbellek): oyuncuların doğum günleri sınırlı bir aralıktadır ve aynı değer her yaş
 * sorusunda yeniden çevrilirdi. 0 = henüz hesaplanmadı (anahtarlar hiçbir zaman 0 değildir). Aralık dışı gün doğrudan hesaplanır.
 */
const BIRTH_SPAN = 100000;
const BIRTH_SHIFT = 50000;
const birthKeys = new Int32Array(BIRTH_SPAN);

/** Doğum gününe göre tam yaş. 29 Şubat doğumlular artık olmayan yıllarda 1 Mart'ta yaş alır. */
export function ageOn(birth: Day, today: Day): number {
  if (today !== keyDay) {
    keyOfDay = ymdKey(today);
    keyDay = today;
  }
  const slot = birth + BIRTH_SHIFT;
  let b: number;
  if (slot >= 0 && slot < BIRTH_SPAN && slot === (slot | 0)) {
    b = birthKeys[slot]!;
    if (b === 0) {
      b = ymdKey(birth);
      birthKeys[slot] = b;
    }
  } else b = ymdKey(birth);
  const t = keyOfDay;
  const bYear = floorDiv(b, 10000);
  const tYear = floorDiv(t, 10000);
  let age = tYear - bYear;
  // Ay ve gün aynı anahtarın son dört hanesidir: ay önce, gün sonra karşılaştırılmış olur.
  if (t - tYear * 10000 < b - bYear * 10000) age--;
  return age;
}
