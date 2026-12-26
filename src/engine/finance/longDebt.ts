/**
 * Uzun vadeli (yapılandırılmış) borç: kulübün kariyer başındaki gerçek borcu (`club.fin.longDebt`). Banka kredisinden
 * (`club.fin.debt`) ayrıdır: kredi sınırına, baskı ve kriz eşiklerine "sınırı aşmış kredi" olarak girmez; etkisini her ay
 * kasadan çıkan ödemeyle gösterir.
 *
 * Ödeme planı bütün kulüplerde aynıdır: her ay borcun yıllık `longDebtRate` faizi ile yıllık `longDebtRepay` anaparası
 * ödenir. Yapılandırma sözleşmesi ödemeyi gelire bağlar: yıllık toplam, kulübün beklenen gelirinin `longDebtCap` payını
 * aşmaz. Sınıra takılan ödemeden önce faiz karşılanır; karşılanmayan faiz silinmez, borca eklenir (borç büyür).
 * Beklenen gelirin `longDebtFloor` payı en az anaparadır: küçülen borç gerçekten biter.
 *
 * Plan yapılandırılabilir (`plan`: 0 olağan, 1 uzun, 2 kısa vade; bkz. `restructure.ts`): faiz, anapara payı, üst sınır ve en az
 * anapara plana göre değişir.
 *
 * Bütün işlevler yalnız sayı alır ve verir; borç 0 iken hepsi 0 döner (borçsuz kulübün hiçbir hesabı değişmez).
 */

import { BALANCE } from '../balance';

const F = BALANCE.finance;

/** Ödeme planları: 0 olağan, 1 uzun vade, 2 kısa vade. */
export const LONG_PLAN = { standard: 0, long: 1, short: 2 } as const;

/** Planların karşılaştırıldığı süre (yıl): ödeme borçla birlikte azaldığı için büyük borcun kesin bir bitişi yoktur. */
export const LONG_HORIZON = 10;

export interface LongPlan {
  /** Yıllık faiz ve anapara (borcun payı), yıllık ödemenin üst sınırı ve en az anapara (beklenen gelirin payı). */
  rate: number;
  repay: number;
  cap: number;
  floor: number;
}

export const LONG_PLANS: readonly LongPlan[] = [
  { rate: F.longDebtRate, repay: F.longDebtRepay, cap: F.longDebtCap, floor: F.longDebtFloor },
  ...F.longPlans.map((p) => ({ rate: p[0]!, repay: p[1]!, cap: p[2]!, floor: p[3]! })),
];

export interface LongDebtDue {
  /** Kasadan ödenen faiz ve anapara. */
  interest: number;
  principal: number;
  /** Ödenemeyip borca eklenen faiz (ödeme gelir sınırına takıldıysa). */
  added: number;
}

/** Bu ayın ödemesi. `expected`: kulübün beklenen yıllık geliri. */
export function longDebtDue(debt: number, expected: number, plan = 0): LongDebtDue {
  if (debt <= 0) return { interest: 0, principal: 0, added: 0 };
  const P = LONG_PLANS[plan]!;
  const cap = Math.round((expected * P.cap) / 12);
  const accrued = Math.round((debt * P.rate) / 12);
  const interest = Math.min(accrued, cap);
  const due = Math.round(Math.max(debt * P.repay, expected * P.floor) / 12);
  return { interest, principal: Math.min(debt, due, cap - interest), added: accrued - interest };
}

/** Önümüzdeki on iki ayın ödemesi (faiz ve anapara ayrı): borç her ay azaldığı için ay ay hesaplanır. */
export function longDebtYear(debt: number, expected: number, plan = 0): { interest: number; principal: number } {
  const out = { interest: 0, principal: 0 };
  let left = debt;
  for (let month = 0; month < 12 && left > 0; month++) {
    const due = longDebtDue(left, expected, plan);
    out.interest += due.interest;
    out.principal += due.principal;
    left += due.added - due.principal;
  }
  return out;
}

/**
 * Yıllık ödeme bütünüyle gelir sınırındaysa, aylık ödemenin azalmaya başladığı borç tutarı; değilse 0. Borç bu tutarın üstünde
 * kaldıkça erken ödeme borcu küçültür ama ödemeyi (dolayısıyla bütçeleri ve kredi sınırını) değiştirmez.
 */
export function longDebtCapped(debt: number, expected: number, plan = 0): number {
  const P = LONG_PLANS[plan]!;
  const cap = Math.round((expected * P.cap) / 12);
  if (cap <= 0 || longDebtLoad(debt, expected, plan) < 12 * cap) return 0;
  return Math.round((expected * P.cap) / (P.rate + P.repay));
}

/** Önümüzdeki yılın borç yükü (faiz + anapara): bütçe planı ve kredi sınırı bunu sabit gider sayar. */
export function longDebtLoad(debt: number, expected: number, plan = 0): number {
  const year = longDebtYear(debt, expected, plan);
  return year.interest + year.principal;
}

/** Bugünkü gelir ve planla `LONG_HORIZON` yılda ödenecek faiz ve anapara, o günkü borç. */
export function longDebtAhead(debt: number, expected: number, plan: number): { interest: number; principal: number; left: number } {
  const out = { interest: 0, principal: 0, left: debt };
  for (let month = 0; month < LONG_HORIZON * 12 && out.left > 0; month++) {
    const due = longDebtDue(out.left, expected, plan);
    out.interest += due.interest;
    out.principal += due.principal;
    out.left += due.added - due.principal;
  }
  return out;
}
