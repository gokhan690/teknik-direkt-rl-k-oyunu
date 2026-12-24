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
 * Bütün işlevler yalnız sayı alır ve verir; borç 0 iken hepsi 0 döner (borçsuz kulübün hiçbir hesabı değişmez).
 */

import { BALANCE } from '../balance';

const F = BALANCE.finance;

export interface LongDebtDue {
  /** Kasadan ödenen faiz ve anapara. */
  interest: number;
  principal: number;
  /** Ödenemeyip borca eklenen faiz (ödeme gelir sınırına takıldıysa). */
  added: number;
}

/** Bu ayın ödemesi. `expected`: kulübün beklenen yıllık geliri. */
export function longDebtDue(debt: number, expected: number): LongDebtDue {
  if (debt <= 0) return { interest: 0, principal: 0, added: 0 };
  const cap = Math.round((expected * F.longDebtCap) / 12);
  const accrued = Math.round((debt * F.longDebtRate) / 12);
  const interest = Math.min(accrued, cap);
  const plan = Math.round(Math.max(debt * F.longDebtRepay, expected * F.longDebtFloor) / 12);
  return { interest, principal: Math.min(debt, plan, cap - interest), added: accrued - interest };
}

/** Önümüzdeki on iki ayın ödemesi (faiz ve anapara ayrı): borç her ay azaldığı için ay ay hesaplanır. */
export function longDebtYear(debt: number, expected: number): { interest: number; principal: number } {
  const out = { interest: 0, principal: 0 };
  let left = debt;
  for (let month = 0; month < 12 && left > 0; month++) {
    const due = longDebtDue(left, expected);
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
export function longDebtCapped(debt: number, expected: number): number {
  const cap = Math.round((expected * F.longDebtCap) / 12);
  if (cap <= 0 || longDebtLoad(debt, expected) < 12 * cap) return 0;
  return Math.round((expected * F.longDebtCap) / (F.longDebtRate + F.longDebtRepay));
}

/** Önümüzdeki yılın borç yükü (faiz + anapara): bütçe planı ve kredi sınırı bunu sabit gider sayar. */
export function longDebtLoad(debt: number, expected: number): number {
  const year = longDebtYear(debt, expected);
  return year.interest + year.principal;
}
