/** Transfer ve finans görünümleri. */

import { expectedIncome, wageBill } from '../finance/finance';
import { ledgerExpense, ledgerIncome } from '../finance/ledger';
import type { GameState, Offer, TransferRecord } from '../model/state';
import { isWindowOpen } from '../transfer/market';
import { findPlayer } from '../world/lookup';
import { clubRefById, dateView, playerRow, type ClubRef, type DateView, type PlayerRow } from './common';

export interface OfferView {
  id: number;
  player: number;
  playerName: string;
  ovr: number;
  /** Karşı taraf: giden teklifte satıcı, gelen teklifte alıcı. */
  club: ClubRef | null;
  fee: number;
  counter: number;
  wage: number;
  status: Offer['status'];
  date: DateView;
  /** Giden teklifte: oyuncunun maaş beklentisi bilinsin diye (anlaşma aşamasında). */
  value: number;
}

export interface TransferRecordView extends Omit<TransferRecord, 'from' | 'to' | 'day'> {
  date: DateView;
  from: ClubRef | null;
  to: ClubRef | null;
}

export interface OffersView {
  /** 0 kapalı, 1 yaz, 2 kış. */
  window: number;
  windowOpen: boolean;
  transferBudget: number;
  wageBudget: number;
  wageBill: number;
  outgoing: OfferView[];
  incoming: OfferView[];
  shortlist: PlayerRow[];
  /** Bu sezonun bedelli ve kullanıcıyı ilgilendiren işlemleri, yeniden eskiye. */
  history: TransferRecordView[];
}

function offerView(state: GameState, offer: Offer, outgoing: boolean): OfferView | null {
  const p = findPlayer(state, offer.player);
  if (!p) return null;
  const row = playerRow(state, p);
  return {
    id: offer.id, player: p.id, playerName: `${p.first} ${p.last}`, ovr: row.ovr,
    club: clubRefById(state, outgoing ? offer.to : offer.from), fee: offer.fee, counter: offer.counter, wage: offer.wage,
    status: offer.status, date: dateView(offer.day), value: p.value,
  };
}

export function offersView(state: GameState): OffersView {
  const user = state.user.clubId;
  const club = state.clubs[user]!;
  const outgoing: OfferView[] = [];
  const incoming: OfferView[] = [];
  for (let i = state.transfers.offers.length - 1; i >= 0; i--) {
    const offer = state.transfers.offers[i]!;
    if (offer.from === user) {
      const view = offerView(state, offer, true);
      if (view) outgoing.push(view);
    } else if (offer.to === user) {
      const view = offerView(state, offer, false);
      if (view) incoming.push(view);
    }
  }
  const shortlist: PlayerRow[] = [];
  for (const id of state.transfers.shortlist) {
    const p = findPlayer(state, id);
    if (p) shortlist.push(playerRow(state, p));
  }
  const history: TransferRecordView[] = [];
  for (let i = state.transfers.history.length - 1; i >= 0 && history.length < 60; i--) {
    const t = state.transfers.history[i]!;
    if (t.fee <= 0 && t.from !== user && t.to !== user) continue;
    history.push({
      player: t.player, name: t.name, fee: t.fee, kind: t.kind, date: dateView(t.day),
      from: clubRefById(state, t.from), to: clubRefById(state, t.to),
    });
  }
  return {
    window: state.transfers.window,
    windowOpen: isWindowOpen(state),
    transferBudget: club.fin.transferBudget,
    wageBudget: club.fin.wageBudget,
    wageBill: wageBill(state, club),
    outgoing,
    incoming,
    shortlist,
    history,
  };
}

export interface FinanceView {
  balance: number;
  transferBudget: number;
  wageBudget: number;
  wageBill: number;
  /** Beklenen yıllık gelir (itibardan). */
  expected: number;
  /** LEDGER sırasıyla bu sezon ve geçen sezon. */
  ledger: number[];
  prev: number[];
  income: number;
  expense: number;
  prevIncome: number;
  prevExpense: number;
}

export function financeView(state: GameState): FinanceView {
  const club = state.clubs[state.user.clubId]!;
  const fin = club.fin;
  return {
    balance: fin.balance,
    transferBudget: fin.transferBudget,
    wageBudget: fin.wageBudget,
    wageBill: wageBill(state, club),
    expected: expectedIncome(state, club),
    ledger: [...fin.ledger],
    prev: [...fin.prev],
    income: ledgerIncome(fin.ledger),
    expense: ledgerExpense(fin.ledger),
    prevIncome: ledgerIncome(fin.prev),
    prevExpense: ledgerExpense(fin.prev),
  };
}
