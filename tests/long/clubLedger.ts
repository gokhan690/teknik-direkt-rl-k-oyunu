/**
 * Uzun koşuda kulüp bazlı sezon defteri (V4.1 / EKONOMI): her sezon sonunda (devirden önce) her kulübün gelir/gider
 * kalemleri, borcu, taksitleri, mali durumu, maaş yükü ve o sezonun transfer hareketleri. Yalnız okur, durumu değiştirmez.
 * İflas incelemesi (kulüp kulüp) ve "kaç kulüp sınırda" ölçümü bunun üzerinden yapılır.
 */

import type { GameState } from '../../src/engine';
import { expectedIncome, wageBill } from '../../src/engine/finance/finance';
import { staffWages } from '../../src/engine/staff/staff';
import { installmentTotals } from '../../src/engine/transfer/deal';

export interface ClubSeason {
  id: number;
  season: number;
  nation: string;
  tier: number;
  pos: number;
  rep: number;
  ledger: number[];
  balance: number;
  debt: number;
  owed: number;
  due: number;
  stress: number;
  mustSell: number;
  expected: number;
  wageWeekly: number;
  staffWeekly: number;
  wageBudget: number;
  transferBudget: number;
  squad: number;
  /** Son devirde (bu satırdan önceki sezon sonunda) sahibin kararı: bu satırın sezonununki bir sonraki satırda görünür. */
  owner: { season: number; before: number; floor: number; take: number; give: number; loan: number; reasons: number[] } | null;
  bought: number;
  boughtFee: number;
  sold: number;
  soldFee: number;
  free: number;
  released: number;
  months: number[];
}

export interface ClubLedgerMemo {
  seen: number;
  season: number;
  trades: Map<number, number[]>;
}

export function newClubLedgerMemo(): ClubLedgerMemo {
  return { seen: 0, season: -1, trades: new Map() };
}

function trade(memo: ClubLedgerMemo, id: number): number[] {
  let t = memo.trades.get(id);
  if (!t) {
    t = [0, 0, 0, 0, 0, 0];
    memo.trades.set(id, t);
  }
  return t;
}

/** Her gün sonrası: yeni transfer kayıtlarını kulüp bazında toplar. */
export function clubLedgerOnDay(game: GameState, memo: ClubLedgerMemo): void {
  const history = game.transfers.history;
  if (game.season !== memo.season || history.length < memo.seen) {
    memo.season = game.season;
    memo.seen = 0;
  }
  for (; memo.seen < history.length; memo.seen++) {
    const t = history[memo.seen]!;
    if (t.kind === 'transfer') {
      if (t.to !== null) { const a = trade(memo, t.to); a[0]!++; a[1]! += t.fee; }
      if (t.from !== null) { const a = trade(memo, t.from); a[2]!++; a[3]! += t.fee; }
    } else if (t.kind === 'free') {
      if (t.to !== null) trade(memo, t.to)[4]!++;
    } else if (t.kind === 'release') {
      if (t.from !== null) trade(memo, t.from)[5]!++;
    }
  }
}

/** Sezon sonu: bütün kulüplerin satırı; transfer toplamları sıfırlanır. */
export function clubLedgerSeason(game: GameState, memo: ClubLedgerMemo): ClubSeason[] {
  const pos = new Map<number, number>();
  for (const comp of game.comps) comp.table.forEach((row, i) => pos.set(row.club, i + 1));
  const rows = game.clubs.map((club): ClubSeason => {
    const { owed, due } = installmentTotals(game, club.id);
    const t = trade(memo, club.id);
    const note = club.fin.ownerNote;
    return {
      id: club.id, season: game.season, nation: game.nations[club.nation]!.code, tier: game.comps[club.comp]?.tier ?? 0,
      pos: pos.get(club.id) ?? 0, rep: club.rep, ledger: [...club.fin.ledger], balance: Math.round(club.fin.balance),
      debt: Math.round(club.fin.debt), owed, due, stress: club.fin.stress, mustSell: club.fin.mustSell,
      expected: Math.round(expectedIncome(game, club)), wageWeekly: wageBill(game, club), staffWeekly: staffWages(club),
      wageBudget: club.fin.wageBudget, transferBudget: club.fin.transferBudget, squad: club.squad.length,
      owner: note ? { season: note.season, before: note.before, floor: note.floor, take: note.take, give: note.give, loan: note.loan, reasons: [...note.reasons] } : null,
      bought: t[0]!, boughtFee: t[1]!, sold: t[2]!, soldFee: t[3]!, free: t[4]!, released: t[5]!,
      months: club.fin.months.slice(-12).map((m) => Math.round(m.balance)),
    };
  });
  memo.trades.clear();
  return rows;
}
