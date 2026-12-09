/**
 * Bilet ve kombine. Talep kulübün itibarından doğar (itibarın hak ettiği "ölçü kapasite" × doluluk);
 * stadyum yalnızca üst sınırdır. Böylece itibarı büyüyen kulüpte stadyum dar gelir, genişletmek kazandırır.
 */

import { BALANCE } from '../balance';
import type { Club, GameState } from '../model/state';

const F = BALANCE.finance;
const W = BALANCE.world;

/** İtibarın hak ettiği kapasite: bilet talebinin ve koltuk fiyatının ölçüsü. */
export function referenceCapacity(rep: number): number {
  return W.stadiumBase + (rep / 10000) * (rep / 10000) * W.stadiumScale;
}

function level(club: Club): number {
  return Math.max(0, Math.min(F.ticketPrice.length - 1, club.fin.ticket));
}

function typicalCrowd(club: Club): number {
  const fill = F.fillBase + (F.fillHomeRep * club.rep) / 9000 + F.fillAwayRep * 0.5;
  return referenceCapacity(club.rep) * Math.max(0.15, Math.min(1, fill));
}

/** Bir koltuğun maç başı fiyatı (fiyat düzeyi dahil). */
export function seatPrice(state: GameState, club: Club, expected: number): number {
  const homeGames = state.comps[club.comp]!.rounds / 2;
  return ((expected * F.ticketShare) / homeGames / typicalCrowd(club)) * F.ticketPrice[level(club)]!;
}

/** Maçın seyirci sayısı: talep (itibar, rakip, form, fiyat) stadyumla sınırlanır; kombineliler hep sayılır. */
export function attendance(state: GameState, home: Club, away: Club): number {
  const row = state.comps[home.comp]!.table.find((r) => r.club === home.id);
  let form = 0;
  if (row && row.form.length > 0) form = row.form.reduce((a, b) => a + b, 0) / row.form.length - 1.3;
  const fill = F.fillBase + (F.fillHomeRep * home.rep) / 9000 + (F.fillAwayRep * away.rep) / 9000 + F.fillForm * form;
  const demand = referenceCapacity(home.rep) * Math.max(0.15, fill) * F.ticketCrowd[level(home)]!;
  return Math.min(home.stadium, Math.max(home.fin.seasonTickets, Math.round(demand)));
}

/** Maç günü geliri: kombinesi olmayan seyircinin bileti. */
export function matchdayIncome(state: GameState, home: Club, att: number, expected: number): number {
  return Math.round(seatPrice(state, home, expected) * Math.max(0, att - home.fin.seasonTickets));
}

/** Sezon başında satılacak kombine sayısı. */
export function seasonTicketCount(state: GameState, club: Club): number {
  const last = club.history[club.history.length - 1];
  const size = last ? state.comps[last.comp]?.clubs.length ?? 0 : 0;
  const standing = last && size > 1 ? 1 - (last.pos - 1) / (size - 1) : 0.5;
  const share = F.seasonBase + (F.seasonRep * club.rep) / 9000 + F.seasonPos * standing;
  const wanted = referenceCapacity(club.rep) * share * F.seasonCrowd[level(club)]!;
  return Math.round(Math.min(club.stadium * 0.7, wanted));
}

/** Kombinenin sezonluk bedeli (bütün iç saha maçları, indirimli). */
export function seasonTicketIncome(state: GameState, club: Club, count: number, expected: number): number {
  const homeGames = state.comps[club.comp]!.rounds / 2;
  return Math.round(count * seatPrice(state, club, expected) * homeGames * F.seasonDiscount);
}
