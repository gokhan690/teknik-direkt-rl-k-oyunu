/**
 * Kulüp finansı (Faz 1: yalın model). Gelirler kulübün itibarından türeyen beklenen yıllık gelirin
 * kalemlere dağıtılmasıyla oluşur; maaş gerçek sözleşmelerden ödenir.
 */

import { BALANCE } from '../balance';
import type { Club, Competition, GameState } from '../model/state';
import { roundMoney } from '../player/value';
import { findPlayer } from '../world/lookup';
import { packNation } from '../world/pack';
import { annualIncome } from './income';
import { earn, emptyLedger, L, spend } from './ledger';

const F = BALANCE.finance;

export function expectedIncome(state: GameState, club: Club): number {
  return annualIncome(club.rep, packNation(state, club.nation).wealth);
}

/** Kulübün haftalık maaş yükü (kiralıklarda maaş payı kadar). */
export function wageBill(state: GameState, club: Club): number {
  let sum = 0;
  for (const id of club.squad) {
    const p = findPlayer(state, id);
    if (!p?.contract) continue;
    sum += p.loan ? Math.round((p.contract.wage * p.loan.share) / 100) : p.contract.wage;
  }
  // Kiralık gönderilen oyuncunun maaşının kalanını sahibi öder.
  for (const id of club.loanedOut) {
    const p = findPlayer(state, id);
    if (p?.contract && p.loan) sum += p.contract.wage - Math.round((p.contract.wage * p.loan.share) / 100);
  }
  return sum;
}

/** Ay başı: maaşlar, sponsor, yayın geliri ve işletme gideri. */
export function monthlyFinance(state: GameState): void {
  for (const comp of state.comps) {
    let pool = 0;
    let total = 0;
    for (const id of comp.clubs) {
      const e = expectedIncome(state, state.clubs[id]!);
      pool += e * F.tvShare;
      total += e;
    }
    for (const id of comp.clubs) {
      const club = state.clubs[id]!;
      const e = expectedIncome(state, club);
      const tv = pool * (F.tvEqual / comp.clubs.length + ((1 - F.tvEqual) * e) / total);
      earn(club, L.tv, Math.round(tv / 12));
      earn(club, L.sponsor, Math.round((e * F.sponsorShare) / 12));
      spend(club, L.operations, Math.round((e * F.operationsShare) / 12));
      spend(club, L.wages, Math.round((wageBill(state, club) * 52) / 12));
    }
  }
}

/** Sezon sonu sıralama ödülleri: havuz, şampiyondan sonuncuya doğrusal azalan paylarla dağıtılır. */
export function payPrizes(state: GameState, comp: Competition): void {
  const n = comp.table.length;
  let pool = 0;
  for (const id of comp.clubs) pool += expectedIncome(state, state.clubs[id]!) * F.prizeShare;
  let weightSum = 0;
  const weight = (i: number) => (n <= 1 ? 1 : F.prizeTopRatio - ((F.prizeTopRatio - 1) * i) / (n - 1));
  for (let i = 0; i < n; i++) weightSum += weight(i);
  comp.table.forEach((row, i) => earn(state.clubs[row.club]!, L.prize, Math.round((pool * weight(i)) / weightSum)));
}

/**
 * Sezon devri: defter kapanır, kulüp sahibi kasayı dengeler (fazlayı çeker, açığı kapatır) ve yeni
 * sezonun bütçeleri belirlenir. Sahip müdahalesi sistemdeki toplam paranın sınırsız büyümesini önler.
 */
export function rolloverFinance(state: GameState): void {
  for (const club of state.clubs) {
    const e = expectedIncome(state, club);
    const cap = e * F.ownerCap;
    const floor = e * F.ownerFloor;
    if (club.fin.balance > cap) spend(club, L.otherOut, Math.round(club.fin.balance - cap));
    else if (club.fin.balance < floor) earn(club, L.otherIn, Math.round(floor - club.fin.balance));
    club.fin.prev = club.fin.ledger;
    club.fin.ledger = emptyLedger();
    setBudgets(state, club);
  }
}

export function setBudgets(state: GameState, club: Club): void {
  const e = expectedIncome(state, club);
  const bill = wageBill(state, club);
  club.fin.transferBudget = Math.max(0, roundMoney(Math.min(club.fin.balance * 0.6, e * 0.25)));
  // Kasasında birikmiş parası olan kulüp bunun bir kısmını maaşa ayırır: alt sıradaki kulüpler parayı
  // biriktirmek yerine kadroya yatırır, lig içi güç farkı açılmaz.
  const reserve = Math.max(0, club.fin.balance) * F.reserveWageShare;
  club.fin.wageBudget = roundMoney(Math.max((e * F.wageBudgetShare + reserve) / 52, bill * 1.02));
}
