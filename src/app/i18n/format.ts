import type { TFunction } from 'i18next';
import type { DateView } from '../../engine';

export type DateStyle = 'long' | 'medium';

/** Oyun tarihini çeviri anahtarlarındaki ay/gün adlarıyla biçimlendirir. */
export function formatDate(t: TFunction, date: DateView, style: DateStyle = 'medium'): string {
  return t(`date.${style}`, {
    day: date.day,
    year: date.year,
    month: t(`date.months.${date.month - 1}`),
    weekday: t(`date.weekdays.${date.weekday}`),
  });
}

/** Bayt sayısını okunur boyuta çevirir: 1536 → "1,5 KB". */
export function formatBytes(bytes: number, locale: string): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  const digits = unit === 0 || value >= 100 ? 0 : 1;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value)} ${units[unit]}`;
}

/** Gerçek dünya zaman damgasını (kayıt zamanı) kısa biçimde yazar. */
export function formatTimestamp(ms: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(ms));
}
