import { describe, expect, it } from 'vitest';
import {
  ageOn, daysInMonth, fromYmd, isLeapYear, isValidYmd, nextWeekday, startOfWeek, toYmd, weekdayOf,
} from './gameDate';

const MS_PER_DAY = 86_400_000;
const EPOCH_2000 = Date.UTC(2000, 0, 1);

describe('gameDate', () => {
  it('0. gün 1 Ocak 2000 Cumartesi', () => {
    expect(fromYmd(2000, 1, 1)).toBe(0);
    expect(toYmd(0)).toEqual({ year: 2000, month: 1, day: 1 });
    expect(weekdayOf(0)).toBe(5);
  });

  it('artık yıl kuralları', () => {
    expect(isLeapYear(2000)).toBe(true);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 12)).toBe(31);
  });

  it('1950–2150 arasındaki her gün yerleşik Date ile aynı sonucu verir', () => {
    const from = fromYmd(1950, 1, 1);
    const to = fromYmd(2150, 12, 31);
    let previous = from - 1;
    for (let day = from; day <= to; day++) {
      const ref = new Date(EPOCH_2000 + day * MS_PER_DAY);
      const ymd = toYmd(day);
      if (
        ymd.year !== ref.getUTCFullYear() || ymd.month !== ref.getUTCMonth() + 1 ||
        ymd.day !== ref.getUTCDate() || weekdayOf(day) !== (ref.getUTCDay() + 6) % 7 ||
        fromYmd(ymd.year, ymd.month, ymd.day) !== day
      ) {
        throw new Error(`Uyuşmazlık: gün ${day} → ${JSON.stringify(ymd)}`);
      }
      expect(day).toBe(previous + 1);
      previous = day;
    }
  });

  it('bilinen tarihler', () => {
    expect(weekdayOf(fromYmd(2026, 7, 1))).toBe(2); // Çarşamba
    expect(weekdayOf(fromYmd(2026, 12, 9))).toBe(2);
    expect(fromYmd(2027, 1, 1) - fromYmd(2026, 1, 1)).toBe(365);
    expect(fromYmd(2029, 1, 1) - fromYmd(2028, 1, 1)).toBe(366);
  });

  it('geçersiz tarihleri reddeder', () => {
    expect(isValidYmd(2026, 2, 29)).toBe(false);
    expect(isValidYmd(2026, 13, 1)).toBe(false);
    expect(() => fromYmd(2026, 2, 30)).toThrow(RangeError);
    expect(() => fromYmd(2026, 0, 1)).toThrow(RangeError);
  });

  it('hafta yardımcıları', () => {
    const wed = fromYmd(2026, 7, 1);
    expect(startOfWeek(wed)).toBe(fromYmd(2026, 6, 29));
    expect(nextWeekday(wed, 2)).toBe(wed);
    expect(nextWeekday(wed, 2, false)).toBe(wed + 7);
    expect(nextWeekday(wed, 0)).toBe(fromYmd(2026, 7, 6));
    expect(nextWeekday(wed, 6)).toBe(fromYmd(2026, 7, 5));
    expect(startOfWeek(-1)).toBe(-5); // negatif günlerde de Pazartesi
    expect(weekdayOf(-5)).toBe(0);
  });

  it('yaş hesabı', () => {
    const birth = fromYmd(2000, 8, 15);
    expect(ageOn(birth, fromYmd(2026, 8, 14))).toBe(25);
    expect(ageOn(birth, fromYmd(2026, 8, 15))).toBe(26);
    const leap = fromYmd(2004, 2, 29);
    expect(ageOn(leap, fromYmd(2026, 2, 28))).toBe(21);
    expect(ageOn(leap, fromYmd(2026, 3, 1))).toBe(22);
  });

  it('yaş hesabı takvim çevrimiyle birebir aynıdır (nesnesiz hızlı yol)', () => {
    const reference = (birth: number, today: number) => {
      const b = toYmd(birth);
      const t = toYmd(today);
      return t.year - b.year - (t.month < b.month || (t.month === b.month && t.day < b.day) ? 1 : 0);
    };
    let checked = 0;
    for (let birth = fromYmd(1965, 1, 1); birth < fromYmd(2012, 1, 1); birth += 37) {
      for (let today = birth - 400; today < birth + 40 * 366; today += 173) {
        expect(ageOn(birth, today)).toBe(reference(birth, today));
        checked++;
      }
    }
    // Yılbaşı ve 1 Mart çevresi (29 Şubat doğumlular) gün gün.
    for (const birth of [fromYmd(1996, 2, 29), fromYmd(1999, 12, 31), fromYmd(2001, 1, 1), fromYmd(2003, 3, 1)]) {
      for (let year = 2005; year <= 2040; year++) {
        for (const anchor of [fromYmd(year, 1, 1), fromYmd(year, 3, 1)]) {
          for (let d = -3; d <= 3; d++) expect(ageOn(birth, anchor + d)).toBe(reference(birth, anchor + d));
        }
      }
    }
    expect(checked).toBeGreaterThan(30000);
  });
});
