import i18n, { type TFunction } from 'i18next';
import type { DateView } from '../../engine';

export type DateStyle = 'long' | 'medium';

/** Etkin dilin sayı biçimi için yerel ayar. */
export function currentLocale(): string {
  return i18n.language || 'tr';
}

/** Sayı: 25000 → "25.000" (tr) / "25,000" (en). */
export function formatNumber(value: number, minDigits = 0): string {
  return value.toLocaleString(currentLocale(), { minimumFractionDigits: minDigits });
}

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

/** Açıklanan sözleşme tutarı: oyunun para birimine çevrilmeden, açıklandığı para biriminde. */
export function formatDisclosed(amount: number, currency: string, locale = currentLocale()): string {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
}

/** Para: 1 250 000 → "€1,3 Mn", 350 000 → "€350 B", 800 → "€800". Kısaltmalar çeviriden gelir. */
/** Yüzde: Türkçede işaret başta (%46), öbür dillerde sonda (46%). */
export function formatPercent(value: number): string {
  return currentLocale().startsWith('tr') ? `%${value}` : `${value}%`;
}

export function formatMoney(t: TFunction, amount: number, locale = currentLocale()): string {
  const abs = Math.abs(amount);
  const sign = amount < 0 ? '−' : '';
  const num = (value: number, digits: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);
  if (abs >= 1_000_000) return sign + t('money.mn', { v: num(abs / 1_000_000, abs >= 100_000_000 ? 0 : abs >= 10_000_000 ? 1 : 2) });
  if (abs >= 10_000) return sign + t('money.k', { v: num(abs / 1000, 0) });
  if (abs >= 1000) return sign + t('money.k', { v: num(abs / 1000, 1) });
  return sign + t('money.plain', { v: num(abs, 0) });
}

/** Maç puanı ×10 → "7,2" (oynamadıysa "–"). */
export function formatRating(value: number, locale = currentLocale()): string {
  if (value <= 0) return '–';
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(value / 10);
}

/** Kısa tarih: "15 Ağu". */
export function formatShortDate(t: TFunction, date: DateView): string {
  return t('date.short', { day: date.day, month: t(`date.monthsShort.${date.month - 1}`) });
}
