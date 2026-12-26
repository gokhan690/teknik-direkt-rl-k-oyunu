/**
 * Oyuncu ekranının sabit işlem çubuğu: bu oyuncuda bugün hangi transfer işlemi var ve düğme kapalıysa neden. Nedenler
 * komutların kendi kurallarından okunur (`makeOffer`, `openRenewal`, `setListed`); arayüz tahmin yürütmez. Bir oyuncunun
 * birden çok engeli olabilir: `blocks` en kalıcı olandan başlar, çubuk ilkini yazar.
 */

import { BALANCE } from '../balance';
import type { GameState, Player } from '../model/state';
import { inCooldown } from '../transfer/acquisition';
import { isInterested } from '../transfer/contract';
import { hasForeignRoom, isSettling, isWindowOpen, loansIn, ownerOf } from '../transfer/market';
import { loanRefused } from '../transfer/offers';
import { closedBlock, dealsOpen, isSoldAhead } from '../transfer/pending';
import { isPlanned, nextWindowDay, plannedFor } from '../transfer/planned';
import { dateView, type DateView } from './common';

/**
 * 'offer' kulüplü oyuncuya teklif, 'contract' serbest oyuncuya sözleşme, 'view' süren teklif ya da bekleyen geçiş, 'option'
 * kiraladığımız oyuncunun satın alma opsiyonu, 'renew' kendi oyuncumuzla yenileme (yanında satış/kiralık listesi işlemleri).
 */
export type DealAction = 'offer' | 'contract' | 'view' | 'option' | 'renew';

/**
 * Düğmenin kapalı olma nedeni: 'onLoan' başka kulüpte kiralık, 'planned' bekleyen geçiş anlaşması var, 'cooldown'
 * masadan kalktı, 'windowClosed' bonservisle satılık değil ve kiralama dönem açılınca konuşulur, 'dealsClosed' dönem kapalı ve kapalı dönemde
 * bonservis anlaşması kuralı kapalı (`transfer.closedWindowDeals`), 'foreignFull' yabancı sınırı dolu, 'notForSale' kulübü ne satıyor ne kiraya
 * veriyor, 'noOption' opsiyonsuz kiralık, 'budget' opsiyon bedeli bütçeyi aşıyor, 'loanedOut' kendi oyuncumuz kirada,
 * 'preSigned' oyuncu başka kulüple ön anlaşma imzaladı (başkasının oyuncusunda yalnız dönem kapalıyken engeldir), 'refusesClub' serbest oyuncu şimdilik kulübümüze gelmiyor,
 * 'transferBan' mali ceza: bu dönem bonservisli ve kiralık alım kapalı.
 */
export type DealBlock =
  | 'onLoan' | 'planned' | 'cooldown' | 'windowClosed' | 'dealsClosed' | 'foreignFull' | 'notForSale' | 'noOption' | 'budget' | 'loanedOut' | 'preSigned' | 'refusesClub' | 'transferBan';

export interface DealActionView {
  action: DealAction;
  /** Ana düğmeyi kapatan nedenler (boş = basılabilir). */
  blocks: DealBlock[];
  /** Gelecek sezon için ön anlaşma düğmesi: yapılabiliyorsa engelleri (boş = basılabilir), söz konusu değilse null. */
  pre: DealBlock[] | null;
  /** Kendi oyuncumuza gelen, yanıt bekleyen teklifler (id). */
  incoming: number[];
  /** Oyuncu kulübüne yeni katıldıysa bu güne kadar satılmaz (bizimkine teklif gelmez, başkasınınkine biz teklif veremeyiz); yoksa null. */
  settled: DateView | null;
  /**
   * Dönem kapalıyken yapılan bonservis anlaşmasında oyuncunun katılacağı gün (sıradaki dönemin ilk günü); dönem açıksa, kapalı dönem
   * anlaşmaları kapalıysa (`dealsOpen`) ya da işlem kulübüne teklif değilse null. Anlaşma iki kulübü de bağlar: oyuncunun sözleşmesi
   * o günden önce bitse de geçiş anlaşılan bedelle olur (`planned.ts`).
   */
  join: { date: DateView } | null;
  /** Satışında anlaşılan kendi oyuncumuz (`blocks` 'planned'): gideceği kulüp ve gün. */
  leaves?: { club: string; date: DateView };
}

/** `refused`: satıcının bonservis talebi modeli bu oyuncuyu satmıyor (`askView`); `canPre`: ön anlaşma süresi geldi. */
export function dealActionView(state: GameState, p: Player, offerId: number, refused: boolean, canPre: boolean): DealActionView {
  const club = state.clubs[state.user.clubId]!;
  const view = (action: DealAction, blocks: DealBlock[] = [], pre: DealBlock[] | null = null): DealActionView => ({ action, blocks, pre, incoming: [], settled: null, join: null });
  const cooldown: DealBlock[] = inCooldown(state, p.id, club.id) ? ['cooldown'] : [];

  if (ownerOf(p) === club.id) {
    if (p.loan) return view('renew', ['loanedOut']);
    const sale = isSoldAhead(state, p.id) ? plannedFor(state, p.id) : undefined;
    if (sale) return { ...view('renew', ['planned']), leaves: { club: state.clubs[sale.to]!.name, date: dateView(sale.join) } };
    const incoming = state.transfers.offers.filter((o) => o.player === p.id && o.to === club.id && o.from !== club.id && o.status === 'pending').map((o) => o.id);
    return { ...view('renew', [...(p.pre ? (['preSigned'] as const) : []), ...cooldown]), incoming, settled: settledDay(state, p) };
  }
  // Dönem kapalıyken anlaşılan oyuncu sıradaki dönemin ilk günü katılır (planlı geçiş); kural kapalıysa (`dealsOpen`) katılma günü de yoktur.
  const open = isWindowOpen(state);
  const join = open || !dealsOpen(state) || p.clubId === null || p.clubId === club.id ? null : { date: dateView(nextWindowDay(state)) };
  if (offerId > 0 || state.transfers.moves.some((m) => m.player === p.id && m.to === club.id)) return { ...view('view'), join };
  if (p.clubId === club.id) {
    const option = p.loan?.option ?? 0;
    if (option <= 0) return view('option', ['noOption']);
    return view('option', [...cooldown, ...(club.fin.ban > 0 ? (['transferBan'] as const) : []), ...(option > club.fin.transferBudget ? (['budget'] as const) : [])]);
  }

  const foreign: DealBlock[] = hasForeignRoom(state, club, p) ? [] : ['foreignFull'];
  if (p.clubId === null) return view('contract', [...cooldown, ...foreign, ...(isInterested(state, p, club) ? [] : (['refusesClub'] as const))]);
  const blocks: DealBlock[] = [];
  if (p.loan) blocks.push('onLoan');
  if (isPlanned(state, p.id)) blocks.push('planned');
  // Dönem kuralı `makeOffer` ile aynı yerden okunur: kapalı dönem anlaşmaları kapalıysa 'dealsClosed', oyuncu başka kulüple ön anlaşmalıysa 'preSigned'.
  const closed = closedBlock(state, 'transfer', p);
  if (closed) blocks.push(closed === 'windowClosed' ? 'dealsClosed' : closed);
  blocks.push(...cooldown);
  blocks.push(...foreign);
  // Satılık olmayan oyuncu kiralanabiliyorsa düğme açık kalır; iki yol da kapalıysa her teklif reddedilir.
  if (refused && (loansIn(state, club) >= BALANCE.transfer.loansIn || loanRefused(state, p, state.clubs[p.clubId]!, club))) blocks.push('notForSale');
  // Dönem kapalıyken kiralama konuşulmaz: satılık olmayan oyuncuda konuşulacak bir şey kalmaz.
  else if (refused && !open && closed !== 'windowClosed') blocks.push('windowClosed');
  return { ...view('offer', blocks, canPre ? [...cooldown, ...foreign] : null), join, settled: settledDay(state, p) };
}

function settledDay(state: GameState, p: Player): DateView | null {
  return isSettling(state, p) ? dateView(p.joined + BALANCE.transfer.settleDays) : null;
}
