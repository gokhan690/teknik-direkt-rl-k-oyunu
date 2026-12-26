/**
 * Dönem kapalıyken yapılan bonservis anlaşmaları (planlı geçiş, `planned.ts`): kuralın açık olup olmadığı ve katılma gününü
 * bekleyen oyuncuların iki kulübe bugünkü etkisi. Alıcı kulüp anlaştığı oyuncunun yerini, bedelini ve ücretini bugünden ayırır;
 * satıcı, gideceği kesin oyuncuyu kadrosunda saymaz. Kurallar kullanıcının ve YZ'nin kulübünde aynıdır.
 *
 * Yalnız oyun içi anlaşmalar (`origin` 0) sayılır; bekleyen anlaşma yoksa bütün işlevler girdiyi olduğu gibi bırakır. Yaprak
 * modüldür (market, rivals, pricing, reserve buradan okur; döngü kurmaz).
 */

import { BALANCE as BALANCE_i } from '../balance';
import type { Club, GameState, OfferKind, PlannedMove, Player } from '../model/state';
import { findPlayer as findPlayer_i, squadOf as squadOf_i } from '../world/lookup';

// Yerel sabitler: sıcak döngülerde modül erişimcisi okunmasın (davranış aynı; bkz. öteki transfer modülleri).
const BALANCE = BALANCE_i;
const findPlayer = findPlayer_i;
const squadOf = squadOf_i;

/**
 * Kulüplü oyuncu için bugün bonservis anlaşması yapılabilir mi: dönem açıkken hep, kapalıyken `transfer.closedWindowDeals`
 * açıksa (oyuncu sıradaki dönemin ilk günü katılır). Kullanıcı, YZ kulüpleri ve görünümler yalnız bu işleve bakar. Kiralama
 * bunun dışındadır: yalnız dönem açıkken konuşulur.
 */
export function dealsOpen(state: GameState): boolean {
  return state.transfers.window !== 0 || BALANCE.transfer.closedWindowDeals;
}

/**
 * Başka kulübün oyuncusuna bu tür teklif dönem kuralı yüzünden bugün verilemiyorsa nedeni, verilebiliyorsa null (`makeOffer`, transfer
 * masası ve oyuncu ekranı aynı kuralı okur). Kiralama yalnız dönem açıkken konuşulur. Sıradaki dönemi bekleyecek bonservis anlaşması,
 * oyuncunun sezon sonu için imzaladığı ön anlaşmayı çiğnemez (YZ kulüpleri de böyle oyuncuya bakmaz). Mali ceza alan kullanıcı
 * kulübü o dönem bonservisli ve kiralık alım yapamaz ('transferBan', `finance/penalty.ts`); bedelsiz ön anlaşma açıktır.
 */
export function closedBlock(state: GameState, kind: OfferKind, player: Player): 'windowClosed' | 'preSigned' | 'transferBan' | null {
  if (kind !== 'pre' && state.clubs[state.user.clubId]!.fin.ban > 0) return 'transferBan';
  if (state.transfers.window !== 0) return null;
  if (kind === 'loan' || (kind === 'transfer' && !dealsOpen(state))) return 'windowClosed';
  return kind === 'transfer' && player.pre ? 'preSigned' : null;
}

function agreed(m: PlannedMove): boolean {
  return m.origin === 0 && m.kind === 'transfer';
}

/** Kulübün anlaştığı, katılma gününü bekleyen alımlar. */
export function arrivals(state: GameState, clubId: number): PlannedMove[] {
  const moves = state.transfers.moves;
  return moves.length === 0 ? moves : moves.filter((m) => m.to === clubId && agreed(m));
}

/** Oyuncu kulübünden ayrılmak üzere anlaştı mı (katılma gününü bekliyor): kulübü onu artık yenileyemez, bırakamaz, satamaz. */
export function isSoldAhead(state: GameState, playerId: number): boolean {
  for (const m of state.transfers.moves) if (m.player === playerId && agreed(m)) return true;
  return false;
}

/** Kulübün kadrosu, gideceği kesinleşen oyuncular düşülmüş (yoksa kadronun kendisi). */
export function stayingSquad(state: GameState, club: Club, squad: Player[] = squadOf(state, club)): Player[] {
  if (!state.transfers.moves.some((m) => m.from === club.id && agreed(m))) return squad;
  return squad.filter((p) => !isSoldAhead(state, p.id));
}

/** Kulübün katılma gününden sonraki kadrosu: gidecekler düşülmüş, gelecekler eklenmiş (bekleyen yoksa kadronun kendisi). */
export function futureSquad(state: GameState, club: Club, squad: Player[] = squadOf(state, club)): Player[] {
  const staying = stayingSquad(state, club, squad);
  const coming: Player[] = [];
  for (const m of arrivals(state, club.id)) {
    const p = findPlayer(state, m.player);
    if (p) coming.push(p);
  }
  return coming.length === 0 ? staying : [...staying, ...coming];
}

/** Gelecek yabancıların tuttuğu yer (`except` dışında): sınır dolunca anlaşılan oyuncu katılma günü dışarıda kalmasın. */
export function heldForeignPlaces(state: GameState, club: Club, except: number): number {
  let n = 0;
  for (const m of state.transfers.moves) {
    if (m.to !== club.id || m.player === except || !agreed(m)) continue;
    const p = findPlayer(state, m.player);
    if (p && p.nation !== club.nation) n++;
  }
  return n;
}

/** Anlaşılmış alımların katılma günü ödenecek peşinatı ve sonra doğacak taksitleri. */
export function promisedFees(state: GameState, clubId: number): { fee: number; later: number } {
  let fee = 0;
  let later = 0;
  for (const m of state.transfers.moves) {
    if (m.to !== clubId || !agreed(m)) continue;
    fee += m.deal.fee;
    later += m.deal.later;
  }
  return { fee, later };
}
