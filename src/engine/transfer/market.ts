/**
 * Transfer pazarı (Faz 1: yalın model): değer tabanlı bedel, tek adımlı kabul/ret/karşı teklif, yalın
 * sözleşme, serbest oyuncular ve YZ kulüplerinin kendi aralarındaki alım-satımı.
 */

import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { earn, L, spend } from '../finance/ledger';
import { wageBill } from '../finance/finance';
import { EngineError } from '../model/errors';
import type { Club, GameState, Offer, Player, SquadRole, TransferKind } from '../model/state';
import { bestPosition } from '../player/rating';
import { marketValue, roundMoney, wageDemand } from '../player/value';
import { addInboxItem } from '../sim/inbox';
import { findPlayer, playerOf, squadOf } from '../world/lookup';

const T = BALANCE.transfer;

/** Mevki grubu: 0 kaleci, 1 stoper, 2 bek, 3 merkez orta saha, 4 kanat, 5 forvet. */
export const GROUP_OF_POS: readonly number[] = [0, 2, 1, 2, 2, 2, 3, 4, 3, 4, 4, 3, 4, 5];
export const GROUP_MIN: readonly number[] = [2, 3, 3, 4, 3, 2];
export const GROUP_TARGET: readonly number[] = [3, 4, 4, 6, 4, 4];

export function groupOf(player: Player): number {
  return GROUP_OF_POS[bestPosition(player.attrs, player.pos)]!;
}

export function fullName(p: Player): string {
  return `${p.first} ${p.last}`;
}

export function groupCounts(squad: readonly Player[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const p of squad) counts[groupOf(p)]!++;
  return counts;
}

/** Sözleşmenin bittiği gün: içinde bulunulan sezonun sonundan `years − 1` yıl sonrası (30 Haziran). */
export function contractEnd(state: GameState, years: number): number {
  return fromYmd(state.season + Math.max(1, years), 6, 30);
}

/** Oyuncunun kadrodaki yetenek sırası (0 = en iyi). */
function rankInSquad(squad: readonly Player[], player: Player): number {
  let rank = 0;
  for (const p of squad) if (p.id !== player.id && p.ca > player.ca) rank++;
  return rank;
}

/** Satıcı kulübün istediği bedel. */
export function askingPrice(state: GameState, player: Player): number {
  if (player.clubId === null) return 0;
  const club = state.clubs[player.clubId]!;
  const rank = rankInSquad(squadOf(state, club), player);
  let factor = T.asking;
  if (player.listed) factor *= T.listedFactor;
  else if (rank < 4) factor *= T.keyFactor;
  else if (rank < 11) factor *= 1.2;
  return roundMoney(player.value * factor);
}

/** Oyuncu bu kulübe gitmeyi düşünür mü (itibar farkı). */
export function isInterested(state: GameState, player: Player, club: Club): boolean {
  if (player.clubId === null) return true;
  const current = state.clubs[player.clubId]!;
  return club.rep >= current.rep * T.minRepRatio;
}

/** Oyuncunun bu kulüpten isteyeceği haftalık maaş: daha küçük kulüp daha fazla öder. */
export function wageDemandFor(state: GameState, player: Player, club: Club): number {
  let demand = wageDemand(player, state.today);
  if (player.contract) demand = Math.max(demand, Math.round(player.contract.wage * 1.05));
  if (player.clubId !== null) {
    const current = state.clubs[player.clubId]!;
    if (club.rep < current.rep) demand *= 1 + ((current.rep - club.rep) / current.rep) * 1.5;
  }
  return roundMoney(demand);
}

function roleFor(squad: readonly Player[], player: Player, today: number): SquadRole {
  if (ageOn(player.birth, today) <= 19 && player.pa - player.ca >= 12) return 4;
  const rank = rankInSquad(squad, player);
  return rank < 3 ? 0 : rank < 11 ? 1 : rank < 18 ? 2 : 3;
}

/** Oyuncuyu kulübün taktiğinden ve kadrosundan çıkarır. */
export function detachFromClub(state: GameState, player: Player): void {
  if (player.clubId === null) return;
  const club = state.clubs[player.clubId]!;
  club.squad = club.squad.filter((id) => id !== player.id);
  const t = club.tactic;
  for (const slot of t.slots) if (slot.player === player.id) slot.player = null;
  t.bench = t.bench.filter((id) => id !== player.id);
  if (t.pens === player.id) t.pens = null;
  if (t.freeKicks === player.id) t.freeKicks = null;
  if (t.corners === player.id) t.corners = null;
  if (t.captain === player.id) t.captain = null;
  player.clubId = null;
}

function record(state: GameState, player: Player, from: number | null, to: number | null, fee: number, kind: TransferKind): void {
  state.transfers.history.push({ day: state.today, player: player.id, name: fullName(player), from, to, fee, kind });
}

function closeOffersFor(state: GameState, playerId: number, except = -1): void {
  for (const offer of state.transfers.offers) {
    if (offer.player === playerId && offer.id !== except && (offer.status === 'pending' || offer.status === 'countered' || offer.status === 'agreed')) {
      offer.status = 'withdrawn';
    }
  }
}

/** Transferi gerçekleştirir: para el değiştirir, oyuncu yeni kulübüne geçer. */
export function executeTransfer(state: GameState, player: Player, to: Club, fee: number, wage: number, years: number): void {
  const fromId = player.clubId;
  const user = state.user.clubId;
  if (fromId !== null) {
    const from = state.clubs[fromId]!;
    detachFromClub(state, player);
    if (fee > 0) {
      earn(from, L.sales, fee);
      from.fin.transferBudget += Math.round(fee * 0.7);
    }
  }
  if (fee > 0) {
    spend(to, L.purchases, fee);
    to.fin.transferBudget = Math.max(0, to.fin.transferBudget - fee);
  }
  player.clubId = to.id;
  to.squad.push(player.id);
  player.contract = {
    wage, start: state.today, end: contractEnd(state, years), role: roleFor(squadOf(state, to), player, state.today), clause: null,
  };
  player.joined = state.today;
  player.listed = false;
  player.morale = Math.max(player.morale, 65);
  player.value = marketValue(player, state.today);
  record(state, player, fromId, to.id, fee, fromId === null ? 'free' : 'transfer');
  closeOffersFor(state, player.id);
  state.transfers.shortlist = state.transfers.shortlist.filter((id) => id !== player.id);
  if (fromId === user) {
    addInboxItem(state, 'inbox.playerSold', { player: fullName(player), club: to.name, fee }, { t: 'club', id: to.id });
  } else if (to.id === user) {
    addInboxItem(state, 'inbox.playerSigned', { player: fullName(player), fee }, { t: 'player', id: player.id });
  }
}

/** Oyuncuyu serbest bırakır (sözleşme feshi ya da sözleşme bitimi). */
export function releasePlayer(state: GameState, player: Player, kind: TransferKind = 'release'): void {
  const fromId = player.clubId;
  detachFromClub(state, player);
  player.contract = null;
  player.joined = state.today;
  player.listed = false;
  player.value = marketValue(player, state.today);
  record(state, player, fromId, null, 0, kind);
  closeOffersFor(state, player.id);
}

export function isWindowOpen(state: GameState): boolean {
  return state.transfers.window !== 0;
}

// ---------------------------------------------------------------------------------------------
// YZ kulüpleri

function squadAverage(squad: readonly Player[]): number {
  if (squad.length === 0) return 0;
  const top = [...squad].sort((a, b) => b.ca - a.ca).slice(0, 16);
  return top.reduce((s, p) => s + p.ca, 0) / top.length;
}

/** Kulübün bir mevki grubundaki ihtiyacını karşılayacak en iyi adayı bulur ve alımı gerçekleştirir. */
function aiBuy(state: GameState, rng: Rng, club: Club): boolean {
  const squad = squadOf(state, club);
  if (squad.length >= T.squadMax) return false;
  const counts = groupCounts(squad);
  let group = -1;
  let worst = 0;
  for (let g = 0; g < 6; g++) {
    const deficit = GROUP_TARGET[g]! - counts[g]!;
    if (deficit > worst || (deficit === worst && deficit > 0 && rng.float() < 0.5)) {
      worst = deficit;
      group = g;
    }
  }
  const need = group >= 0;
  if (!need) {
    if (rng.float() < 0.35) return false;
    group = rng.int(0, 5);
  }
  const average = squadAverage(squad);
  let bestInGroup = 0;
  for (const p of squad) if (groupOf(p) === group) bestInGroup = Math.max(bestInGroup, p.ca);
  const minCa = need ? average - 12 : Math.max(average - 2, bestInGroup - 4);
  const wageRoom = club.fin.wageBudget - wageBill(state, club);
  const budget = Math.min(club.fin.transferBudget, Math.max(0, club.fin.balance));

  let best: Player | null = null;
  let bestScore = -1e9;
  let bestPrice = 0;
  const pool = state.players;
  for (let n = 0; n < T.sample; n++) {
    const p = pool[rng.int(0, pool.length - 1)]!;
    if (p.clubId === club.id || p.ca < minCa || groupOf(p) !== group) continue;
    if (p.injury !== null && p.injury.until - state.today > 30) continue;
    const age = ageOn(p.birth, state.today);
    if (age > 32) continue;
    if (p.clubId === state.user.clubId) continue; // kullanıcıya teklif ayrı yoldan gelir
    if (p.clubId !== null) {
      if (!isWindowOpen(state)) continue;
      if (state.today - p.joined < 120) continue;
      const seller = state.clubs[p.clubId]!;
      const sellerSquad = squadOf(state, seller);
      if (sellerSquad.length <= T.squadMin) continue;
      if (groupCounts(sellerSquad)[group]! <= GROUP_MIN[group]!) continue;
    }
    if (!isInterested(state, p, club)) continue;
    const price = askingPrice(state, p);
    if (price > budget) continue;
    if (wageDemandFor(state, p, club) > Math.max(wageRoom, 0)) continue;
    const score = p.ca + (age <= 23 ? (p.pa - p.ca) * 0.3 : 0) - (budget > 0 ? (price / budget) * 6 : 0) - (age >= 30 ? (age - 29) * 2 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = p;
      bestPrice = price;
    }
  }
  if (!best) return false;
  const years = ageOn(best.birth, state.today) >= 30 ? rng.int(1, 2) : rng.int(2, 4);
  executeTransfer(state, best, club, bestPrice, wageDemandFor(state, best, club), years);
  return true;
}

/** Kadrosu kalabalık kulüp en zayıf fazlalığını satış listesine koyar; çok kalabalıksa serbest bırakır. */
function aiTrim(state: GameState, club: Club): void {
  const squad = squadOf(state, club);
  if (squad.length <= T.squadMax - 2) return;
  const counts = groupCounts(squad);
  const candidates = squad
    .filter((p) => counts[groupOf(p)]! > GROUP_TARGET[groupOf(p)]! - 1 && !p.listed)
    .sort((a, b) => a.ca - b.ca || a.id - b.id);
  const target = candidates[0];
  if (!target) return;
  if (squad.length > T.squadMax) releasePlayer(state, target);
  else target.listed = true;
}

/** YZ kulübünün kullanıcının oyuncusuna teklifi (kullanıcı yanıtlar). */
function aiOfferToUser(state: GameState, rng: Rng, club: Club): boolean {
  const userClub = state.clubs[state.user.clubId]!;
  const squad = squadOf(state, userClub);
  if (squad.length <= 16) return false;
  const mine = squadOf(state, club);
  const average = squadAverage(mine);
  const budget = Math.min(club.fin.transferBudget, Math.max(0, club.fin.balance));
  const candidates = squad.filter((p) => {
    if (p.ca < average - 6 || ageOn(p.birth, state.today) > 31) return false;
    if (!isInterested(state, p, club)) return false;
    if (state.transfers.offers.some((o) => o.player === p.id && o.status === 'pending')) return false;
    return p.value * 0.9 <= budget;
  });
  if (candidates.length === 0) return false;
  const player = rng.pick(candidates);
  const fee = roundMoney(Math.min(budget, player.value * rng.range(player.listed ? 0.7 : 0.9, 1.35)));
  const offer: Offer = {
    id: state.transfers.nextOfferId++, player: player.id, from: club.id, to: userClub.id, fee, counter: 0,
    wage: wageDemandFor(state, player, club), years: 3, day: state.today, status: 'pending',
  };
  state.transfers.offers.push(offer);
  addInboxItem(state, 'inbox.offerReceived', { player: fullName(player), club: club.name, fee }, { t: 'offer', id: offer.id });
  return true;
}

/**
 * Günlük transfer işlemleri: YZ alımları ve kullanıcı tekliflerinin yanıtlanması.
 * Kullanıcının dikkatini gerektiren bir şey olduysa true döner.
 */
export function transferDay(state: GameState): boolean {
  let attention = false;
  const rng = deriveRng(state.meta.seed, 'transfer', state.today);
  const open = isWindowOpen(state);
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) continue;
    // Dönem dışında yalnızca serbest oyuncu alınır (daha seyrek).
    if (rng.float() >= (open ? T.aiDaily : T.aiDaily * 0.15)) continue;
    if (open && rng.float() < 0.04 && aiOfferToUser(state, rng, club)) {
      attention = true;
      continue;
    }
    aiBuy(state, rng, club);
    aiTrim(state, club);
  }
  if (resolveOffers(state)) attention = true;
  return attention;
}

/** Bekleyen teklifleri yanıtlar. Kullanıcıyı ilgilendiren bir yanıt varsa true döner. */
export function resolveOffers(state: GameState): boolean {
  let attention = false;
  const user = state.user.clubId;
  for (const offer of state.transfers.offers) {
    if (offer.status !== 'pending' && offer.status !== 'countered' && offer.status !== 'agreed') continue;
    const player = findPlayer(state, offer.player);
    const age = state.today - offer.day;
    if (!player || player.clubId !== offer.to) {
      offer.status = 'withdrawn';
      continue;
    }
    if (offer.from === user && offer.status === 'pending' && age >= 1) {
      const seller = state.clubs[offer.to!]!;
      const u = deriveRng(state.meta.seed, 'offer', offer.id).float();
      const asking = askingPrice(state, player);
      const sellerSquad = squadOf(state, seller);
      const thin = sellerSquad.length <= T.squadMin - 2 || groupCounts(sellerSquad)[groupOf(player)]! <= GROUP_MIN[groupOf(player)]! - 1;
      if (!thin && offer.fee >= asking * (0.9 + 0.15 * u)) {
        offer.status = 'agreed';
        addInboxItem(state, 'inbox.offerAccepted', { player: fullName(player), club: seller.name, fee: offer.fee }, { t: 'offer', id: offer.id });
      } else if (!thin && offer.fee >= asking * 0.55) {
        offer.status = 'countered';
        offer.counter = roundMoney(asking * (1 + 0.1 * u));
        addInboxItem(state, 'inbox.offerCountered', { player: fullName(player), club: seller.name, fee: offer.counter }, { t: 'offer', id: offer.id });
      } else {
        offer.status = 'rejected';
        addInboxItem(state, 'inbox.offerRejected', { player: fullName(player), club: seller.name }, { t: 'offer', id: offer.id });
      }
      attention = true;
    } else if (age > 10 || (!isWindowOpen(state) && player.clubId !== null && offer.status !== 'agreed' && age > 3)) {
      offer.status = 'withdrawn';
      if (offer.from === user || offer.to === user) {
        addInboxItem(state, 'inbox.offerExpired', { player: fullName(player) }, { t: 'offer', id: offer.id });
      }
    }
  }
  // Kapanmış tekliflerden yalnızca son 30'u tutulur.
  const closed = state.transfers.offers.filter((o) => o.status === 'rejected' || o.status === 'withdrawn' || o.status === 'done');
  if (closed.length > 30) {
    const drop = new Set(closed.slice(0, closed.length - 30).map((o) => o.id));
    state.transfers.offers = state.transfers.offers.filter((o) => !drop.has(o.id));
  }
  return attention;
}

// ---------------------------------------------------------------------------------------------
// Kullanıcı işlemleri

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

function userClub(state: GameState): Club {
  return state.clubs[state.user.clubId]!;
}

function activeOffer(state: GameState, playerId: number): Offer | undefined {
  return state.transfers.offers.find(
    (o) => o.player === playerId && o.from === state.user.clubId && (o.status === 'pending' || o.status === 'countered' || o.status === 'agreed'),
  );
}

/** Kullanıcı bir oyuncu için bonservis teklifi yapar (serbest oyuncuda doğrudan sözleşme aşamasına geçer). */
export function makeOffer(state: GameState, playerId: number, fee: number): Offer {
  const club = userClub(state);
  const player = findPlayer(state, playerId) ?? bad('noPlayer');
  if (player.clubId === club.id) bad('ownPlayer');
  if (activeOffer(state, playerId)) bad('offerExists');
  if (!Number.isFinite(fee) || fee < 0) bad('fee');
  const amount = player.clubId === null ? 0 : Math.round(fee);
  if (player.clubId !== null) {
    if (!isWindowOpen(state)) bad('windowClosed');
    if (amount > club.fin.transferBudget) bad('budget');
  }
  const offer: Offer = {
    id: state.transfers.nextOfferId++, player: playerId, from: club.id, to: player.clubId, fee: amount, counter: 0,
    wage: 0, years: 0, day: state.today, status: player.clubId === null ? 'agreed' : 'pending',
  };
  state.transfers.offers.push(offer);
  return offer;
}

function ownOffer(state: GameState, offerId: number): Offer {
  const offer = state.transfers.offers.find((o) => o.id === offerId);
  if (!offer || offer.from !== state.user.clubId) bad('noOffer');
  return offer;
}

export function acceptCounter(state: GameState, offerId: number): void {
  const offer = ownOffer(state, offerId);
  if (offer.status !== 'countered') bad('offerState');
  if (offer.counter > userClub(state).fin.transferBudget) bad('budget');
  offer.fee = offer.counter;
  offer.status = 'agreed';
}

export function withdrawOffer(state: GameState, offerId: number): void {
  const offer = ownOffer(state, offerId);
  if (offer.status === 'done') bad('offerState');
  offer.status = 'withdrawn';
}

export interface ContractAnswer {
  accepted: boolean;
  /** Oyuncunun istediği haftalık maaş. */
  demand: number;
  /** Ret nedeni: 'wage' | 'notInterested' | 'wageBudget' | ''. */
  reason: string;
}

/** Bedelde anlaşılan (ya da serbest) oyuncuya sözleşme önerir; kabul ederse transfer tamamlanır. */
export function proposeContract(state: GameState, offerId: number, wage: number, years: number): ContractAnswer {
  const offer = ownOffer(state, offerId);
  if (offer.status !== 'agreed') bad('offerState');
  if (!Number.isInteger(years) || years < 1 || years > 5 || !Number.isFinite(wage) || wage <= 0) bad('contract');
  const club = userClub(state);
  const player = playerOf(state, offer.player);
  if (player.clubId !== offer.to) bad('offerState');
  if (player.clubId !== null && !isWindowOpen(state)) bad('windowClosed');
  if (offer.fee > club.fin.transferBudget) bad('budget');
  const demand = wageDemandFor(state, player, club);
  if (!isInterested(state, player, club) && wage < demand * 1.3) return { accepted: false, demand: roundMoney(demand * 1.3), reason: 'notInterested' };
  if (wage < demand) return { accepted: false, demand, reason: 'wage' };
  if (wageBill(state, club) + wage > club.fin.wageBudget) return { accepted: false, demand, reason: 'wageBudget' };
  executeTransfer(state, player, club, offer.fee, Math.round(wage), years);
  offer.status = 'done';
  offer.wage = Math.round(wage);
  offer.years = years;
  return { accepted: true, demand, reason: '' };
}

/** Kullanıcı, oyuncusu için gelen teklifi yanıtlar. */
export function respondOffer(state: GameState, offerId: number, accept: boolean): void {
  const offer = state.transfers.offers.find((o) => o.id === offerId);
  if (!offer || offer.to !== state.user.clubId || offer.status !== 'pending') bad('noOffer');
  if (!accept) {
    offer.status = 'rejected';
    return;
  }
  const player = playerOf(state, offer.player);
  if (userClub(state).squad.length <= 14) bad('squadTooSmall');
  executeTransfer(state, player, state.clubs[offer.from]!, offer.fee, offer.wage, offer.years);
  offer.status = 'done';
}

function ownPlayer(state: GameState, playerId: number): Player {
  const player = findPlayer(state, playerId);
  if (!player || player.clubId !== state.user.clubId) bad('noPlayer');
  return player;
}

export function setListed(state: GameState, playerId: number, listed: boolean): void {
  ownPlayer(state, playerId).listed = listed;
}

/** Fesih bedeli: kalan sözleşme maaşının bir payı. */
export function releaseCost(state: GameState, player: Player): number {
  if (!player.contract) return 0;
  const weeks = Math.max(0, (player.contract.end - state.today) / 7);
  return roundMoney(player.contract.wage * weeks * T.releaseShare);
}

export function releaseOwnPlayer(state: GameState, playerId: number): void {
  const player = ownPlayer(state, playerId);
  const club = userClub(state);
  if (club.squad.length <= 14) bad('squadTooSmall');
  const cost = releaseCost(state, player);
  spend(club, L.otherOut, cost);
  releasePlayer(state, player);
}

/** Sözleşme yenileme: oyuncu, maaş beklentisi karşılanırsa kabul eder. */
export function renewContract(state: GameState, playerId: number, wage: number, years: number): ContractAnswer {
  const player = ownPlayer(state, playerId);
  if (!Number.isInteger(years) || years < 1 || years > 5 || !Number.isFinite(wage) || wage <= 0) bad('contract');
  const club = userClub(state);
  const demand = roundMoney(Math.max(wageDemand(player, state.today), (player.contract?.wage ?? 0) * 0.9));
  if (wage < demand) return { accepted: false, demand, reason: 'wage' };
  const current = player.contract?.wage ?? 0;
  if (wageBill(state, club) - current + wage > club.fin.wageBudget) return { accepted: false, demand, reason: 'wageBudget' };
  player.contract = {
    wage: Math.round(wage), start: state.today, end: contractEnd(state, years + (state.today > fromYmd(state.season + 1, 1, 1) ? 1 : 0)),
    role: player.contract?.role ?? 2, clause: null,
  };
  player.value = marketValue(player, state.today);
  return { accepted: true, demand, reason: '' };
}

export function toggleShortlist(state: GameState, playerId: number): boolean {
  const list = state.transfers.shortlist;
  const index = list.indexOf(playerId);
  if (index >= 0) {
    list.splice(index, 1);
    return false;
  }
  if (!findPlayer(state, playerId)) bad('noPlayer');
  if (list.length >= 50) list.shift();
  list.push(playerId);
  return true;
}

