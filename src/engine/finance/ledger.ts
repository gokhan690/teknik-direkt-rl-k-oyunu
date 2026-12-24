/**
 * Sezonluk gelir/gider kalemleri. Sıra kayıt formatının parçasıdır; yeni kalem ilgili bloğun sonuna eklenmez, diziye eklenir.
 * Defter kasa defteridir: kasayı değiştiren her tutar bir kaleme yazılır, yani gelir − gider = kasadaki değişim. Borcun
 * anaparası (kredi, uzun vadeli borç, erken ödeme, sahibin borca yatırdığı) ve çekilen kredi de bu yüzden kalemdir.
 */

import type { Club, Ledger } from '../model/state';

export const LEDGER_KEYS = [
  'tickets', 'tv', 'sponsor', 'prize', 'sales', 'otherIn',
  'wages', 'purchases', 'operations', 'facilities', 'signing', 'otherOut', 'interest', 'agent',
  'principal', 'loan',
] as const;

export type LedgerKey = (typeof LEDGER_KEYS)[number];

export const L = {
  tickets: 0, tv: 1, sponsor: 2, prize: 3, sales: 4, otherIn: 5,
  wages: 6, purchases: 7, operations: 8, facilities: 9, signing: 10, otherOut: 11, interest: 12, agent: 13,
  principal: 14, loan: 15,
} as const satisfies Record<LedgerKey, number>;

/** Dizinin başındaki gelir bloğunun uzunluğu; sonradan eklenen gelir kalemleri için `isIncome`. */
export const LEDGER_INCOME_COUNT = 6;

export function isIncome(key: number): boolean {
  return key < LEDGER_INCOME_COUNT || key === L.loan;
}

export function emptyLedger(): Ledger {
  return new Array<number>(LEDGER_KEYS.length).fill(0);
}

/** Kulübe gelir yazar (kasa artar). */
export function earn(club: Club, key: number, amount: number): void {
  club.fin.balance += amount;
  club.fin.ledger[key] = (club.fin.ledger[key] ?? 0) + amount;
}

/** Kulübe gider yazar (kasa azalır). */
export function spend(club: Club, key: number, amount: number): void {
  club.fin.balance -= amount;
  club.fin.ledger[key] = (club.fin.ledger[key] ?? 0) + amount;
}

export function ledgerIncome(ledger: Ledger): number {
  let sum = 0;
  for (let i = 0; i < ledger.length; i++) if (isIncome(i)) sum += ledger[i] ?? 0;
  return sum;
}

export function ledgerExpense(ledger: Ledger): number {
  let sum = 0;
  for (let i = 0; i < ledger.length; i++) if (!isIncome(i)) sum += ledger[i] ?? 0;
  return sum;
}
