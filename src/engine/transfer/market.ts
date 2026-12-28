/**
 * Transfer pazarının çekirdeği: istenen bedel, transferin ve kiralamanın uygulanması, serbest bırakma,
 * ön anlaşmaların tamamlanması. Kimin neyi neden yaptığı (YZ kararları, kullanıcı komutları) burada değil
 * `ai.ts` ve `offers.ts` içindedir.
 */

import { noteLightArrival as noteLightArrival_i } from './identity';
import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i } from '../core/detMath';
import { fromYmd as fromYmd_i } from '../core/gameDate';
import { wageBill as wageBill_i } from '../finance/finance';
import { L as L_i, spend as spend_i } from '../finance/ledger';
import { EXTERNAL_OWNER as EXTERNAL_OWNER_i, type Club, type ContractTerms, type DealTerms, type GameState, type Player, type TransferKind, type TransferRecord } from '../model/state';
import { pushDeal as pushDeal_i } from '../player/deals';
import { changeFederation as changeFederation_i } from '../player/discipline';
import { groupOf as groupOfPlayer_i, rankInSquad as rankInSquad_i } from '../player/groups';
import { coolScopedHeat as coolScopedHeat_i, feedScopedHeat as feedScopedHeat_i, roundMoney as roundMoney_i, updateCaAnchor as updateCaAnchor_i, valueOf as valueOf_i } from '../player/value';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { addNews as addNews_i } from '../sim/news';
import { benchNewcomer as benchNewcomer_i } from '../tactics/newcomer';
import { playerOf as playerOf_i, removePlayers as removePlayers_i, squadOf as squadOf_i } from '../world/lookup';
import { packNation as packNation_i } from '../world/pack';
import { makeContract as makeContract_i, standardTerms as standardTerms_i } from './contract';
import { withRelClause as withRelClause_i } from './relClause';
import { cashDeal as cashDeal_i, dropClauses as dropClauses_i, PAY as PAY_i, payClub as payClub_i, paySellOn as paySellOn_i, sellOnValue as sellOnValue_i, settleDeal as settleDeal_i } from './deal';
import { resaleRate as resaleRate_i } from './sellOn';
import { ownerOf as ownerOf_i } from './owner';
import { heldForeignPlaces as heldForeignPlaces_i } from './pending';
import { applyWageReaction as applyWageReaction_i } from './wageReaction';

const coolScopedHeat = coolScopedHeat_i;
const feedScopedHeat = feedScopedHeat_i;
const updateCaAnchor = updateCaAnchor_i;

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const noteLightArrival = noteLightArrival_i;
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const fromYmd = fromYmd_i;
const wageBill = wageBill_i;
const L = L_i;
const spend = spend_i;
const EXTERNAL_OWNER = EXTERNAL_OWNER_i;
const pushDeal = pushDeal_i;
const changeFederation = changeFederation_i;
const groupOfPlayer = groupOfPlayer_i;
const rankInSquad = rankInSquad_i;
const roundMoney = roundMoney_i;
const valueOf = valueOf_i;
const addInboxItem = addInboxItem_i;
const addNews = addNews_i;
const playerOf = playerOf_i;
const removePlayers = removePlayers_i;
const squadOf = squadOf_i;
const packNation = packNation_i;
const makeContract = makeContract_i;
const withRelClause = withRelClause_i;
const standardTerms = standardTerms_i;
const cashDeal = cashDeal_i;
const dropClauses = dropClauses_i;
const PAY = PAY_i;
const payClub = payClub_i;
const paySellOn = paySellOn_i;
const settleDeal = settleDeal_i;
const sellOnValue = sellOnValue_i;
const resaleRate = resaleRate_i;
const ownerOf = ownerOf_i;
const heldForeignPlaces = heldForeignPlaces_i;
const applyWageReaction = applyWageReaction_i;
const benchNewcomer = benchNewcomer_i;

export { GROUP_MIN, GROUP_OF_POS, GROUP_TARGET, groupCounts, groupOf } from '../player/groups';
export { contractEnd, isInterested, wageDemandFor } from './contract';
export { contractClubOf, isExternalLoan, ownerOf } from './owner';

const T = BALANCE.transfer;
const E = BALANCE.economy;

export function fullName(p: Player): string {
  return `${p.first} ${p.last}`;
}


/** İstenen bedelin bir bileşeni: anahtar (ekranda açıklanır) ve çarpan. */
export interface AskPart {
  key: 'markup' | 'listed' | 'key' | 'starter' | 'longContract' | 'shortContract';
  factor: number;
}

/**
 * Satıcının istediği bedelin dökümü: piyasa tahmini × satıcı payı × kadrodaki yeri × sözleşmenin kalan süresi.
 * Hepsi herkesin gördüğü bilgidir; gizli potansiyel (PA) bedele girmez, gözlemci fiyattan potansiyel çözemez.
 */
export function askingBreakdown(state: GameState, player: Player): { value: number; parts: AskPart[]; price: number } {
  const owner = ownerOf(player);
  if (owner === null) return { value: player.value, parts: [], price: 0 };
  const parts: AskPart[] = [{ key: 'markup', factor: T.asking }];
  if (player.listed) parts.push({ key: 'listed', factor: T.listedFactor });
  else {
    const rank = rankInSquad(squadOf(state, state.clubs[owner]!), player);
    if (rank < 4) parts.push({ key: 'key', factor: T.keyFactor });
    else if (rank < 11) parts.push({ key: 'starter', factor: E.askStarter });
    const left = player.contract ? player.contract.end - state.today : 0;
    if (left >= E.askLongYears * 365) parts.push({ key: 'longContract', factor: E.askLong });
    else if (left < 365) parts.push({ key: 'shortContract', factor: E.askShort });
  }
  let factor = 1;
  for (const part of parts) factor *= part.factor;
  return { value: player.value, parts, price: roundMoney(player.value * factor) };
}

/** Satıcı kulübün istediği bedel (bkz. `askingBreakdown`). */
export function askingPrice(state: GameState, player: Player): number {
  return askingBreakdown(state, player).price;
}

/**
 * Emsal: ödenen bonservis, oyuncunun mevki grubundaki piyasa çarpanını bedel / tahmin oranına doğru iter (üstel ortalama:
 * çarpan en çok son satışların oranına varır, küçük bir sapma üst üste birikmez). Tek bir uç
 * bedel grubu sürükleyemez: oran `pricing.heatClip` aralığına kırpılır, adım `heatAlpha` ile sınırlıdır ve az emsalli
 * grup değerlemede bütün grupların ortalamasına yaklaşır (bkz. player/value.ts `comparableHeat`).
 */
export function feedHeat(state: GameState, player: Player, fee: number): void {
  if (fee <= 0 || player.value <= 0) return;
  const heat = state.transfers.heat;
  const group = groupOfPlayer(player);
  const clip = T.pricing.heatClip;
  const ratio = clamp(fee / (player.value * E.feeNorm), clip[0]!, clip[1]!);
  heat[group] = clamp(heat[group]! + E.heatAlpha * (ratio - heat[group]!), E.heatRange[0]!, E.heatRange[1]!);
  const counts = (state.transfers.heatN ??= heat.map(() => 0));
  counts[group] = (counts[group] ?? 0) + 1;
  // V4.1 (B4.2): satıcının ligi ve ülkesi kapsamında da aynı oran (değerlemede lig → ülke → dünya).
  if (player.clubId !== null) feedScopedHeat(state, player.clubId, group, ratio);
}

/** Emsal çarpanları haftada bir 1'e doğru geri çekilir; emsal sayıları aynı oranla söner. */
export function coolHeat(state: GameState): void {
  const heat = state.transfers.heat;
  for (let g = 0; g < heat.length; g++) heat[g] = heat[g]! + E.heatBack * (1 - heat[g]!);
  const counts = state.transfers.heatN;
  if (counts) for (let g = 0; g < counts.length; g++) counts[g] = Math.round(counts[g]! * (1 - E.heatBack) * 1000) / 1000;
  coolScopedHeat(state);
  // V4.1 / P1c-2: para ölçeğinin dünya çapası (dünyanın üst diliminin yetenek düzeyi).
  updateCaAnchor(state);
}

function removeFromSquad(club: Club, playerId: number): void {
  club.squad = club.squad.filter((id) => id !== playerId);
  const t = club.tactic;
  for (const slot of t.slots) if (slot.player === playerId) slot.player = null;
  t.bench = t.bench.filter((id) => id !== playerId);
  if (t.pens === playerId) t.pens = null;
  if (t.freeKicks === playerId) t.freeKicks = null;
  if (t.corners === playerId) t.corners = null;
  if (t.captain === playerId) t.captain = null;
}

/** Oyuncuyu kulübünün taktiğinden ve kadrosundan çıkarır; kiralıksa kiralama da biter. */
export function detachFromClub(state: GameState, player: Player): void {
  if (player.clubId === null) return;
  removeFromSquad(state.clubs[player.clubId]!, player.id);
  if (player.loan) {
    const owner = state.clubs[player.loan.from];
    if (owner) owner.loanedOut = owner.loanedOut.filter((id) => id !== player.id);
    player.loan = null;
  }
  player.clubId = null;
  player.promise = null;
  player.wantAway = false;
  player.talked = 0;
}

/** Gerçekleşen işlemi yazar. Kulüp değişikliğinde değerden ÖNCE çağrılır: değer, ayrıldığı ligin piyasa payını işlem kaydından okur (`value.ts leagueShare`). */
function record(
  state: GameState, player: Player, from: number | null, to: number | null, fee: number, kind: TransferKind, value = player.value,
  terms?: DealTerms,
): void {
  state.transfers.history.push({ day: state.today, player: player.id, name: fullName(player), from, to, fee, kind });
  if (kind === 'transfer' || kind === 'free' || kind === 'loan' || kind === 'release') {
    pushDeal(state, player, from, to, fee, kind, value, kind === 'transfer' ? terms : undefined);
  }
  if (kind === 'transfer' && fee >= BALANCE.news.feeMin && from !== null && to !== null) {
    addNews(state, 'news.transfer', { player: fullName(player), from: state.clubs[from]!.name, to: state.clubs[to]!.name, fee }, { t: 'player', id: player.id });
  }
}

export function closeOffersFor(state: GameState, playerId: number, except = -1): void {
  for (const offer of state.transfers.offers) {
    if (offer.player === playerId && offer.id !== except && (offer.status === 'pending' || offer.status === 'countered' || offer.status === 'agreed')) {
      offer.status = 'withdrawn';
    }
  }
}

/** Transferi gerçekleştirir: para el değiştirir, oyuncu yeni kulübüne ve yeni sözleşmesine geçer. */
export function executeTransfer(state: GameState, player: Player, to: Club, deal: DealTerms, terms: ContractTerms): void {
  // Kiralık oyuncu (satın alma opsiyonu) önce sahibine döner, satış oradan yapılır. Sahibi dünyada değilse bedel
  // dünyadan çıkar: alıcı öder, hiçbir yüklü kulüp tahsil etmez.
  let abroad = 0;
  // Kiraladığı oyuncunun satın alma opsiyonunu kullanan kulüp: peşinat defterde opsiyon olarak ayrı izlenir.
  const option = player.loan !== null && player.loan.option > 0 && player.clubId === to.id && deal.fee === player.loan.option;
  if (player.loan?.from === EXTERNAL_OWNER) {
    abroad = Math.round(deal.fee + deal.later);
    detachFromClub(state, player);
    if (abroad > 0) payClub(state, to.id, null, PAY.abroad, abroad, player.id);
  } else if (player.loan) endLoan(state, player, false);
  const fromId = player.clubId;
  const user = state.user.clubId;
  // Hafif kıta kulübüne dünya içinden gelen oyuncu ayrı sayılır (C8; dünya dışı pazardan gelenler `u19.ts` içinde).
  if (state.world.light.includes(to.nation)) noteLightArrival(state);
  const total = fromId === null ? abroad : deal.fee + deal.later;
  const estimate = player.value;
  // Emsal bedel: satış payı karşılığı bedelden düşülen tutar da ödenen fiyatın parçasıdır (yoksa paylı satışlar değerleri aşağı çeker).
  const share = fromId !== null && deal.sellOn > 0 ? sellOnValue(deal.sellOn, player.value, resaleRate(state, player, state.clubs[fromId]!, to)) : 0;
  if (fromId !== null) feedHeat(state, player, total + share);
  if (fromId !== null) {
    detachFromClub(state, player);
    paySellOn(state, player.id, fromId, total, to.id);
    dropClauses(state, player.id, fromId);
    settleDeal(state, player, to.id, fromId, deal, option ? PAY.option : PAY.down);
    // Krizdeki kulübün maaş bütçesi yükün altında kalır (bkz. finance.ts `setBudgets`): sezon içindeki zorunlu satış
    // yükü düşürünce bütçe de yeni yükün `crisisWage` payına iner, satışın boşalttığı maaş yeni yük olarak alınamaz.
    const seller = state.clubs[fromId]!;
    if (seller.fin.stress === 2) {
      seller.fin.wageBudget = Math.min(seller.fin.wageBudget, roundMoney(wageBill(state, seller) * BALANCE.finance.crisisWage));
    }
  } else {
    dropClauses(state, player.id, null);
  }
  player.clubId = to.id;
  to.squad.push(player.id);
  changeFederation(state, player, fromId, to.id);
  player.contract = makeContract(state, terms);
  if (terms.signing > 0) spend(to, L.signing, Math.round(terms.signing));
  // V4: yeni gelen kaptanın iki katını alıyorsa soyunma odası tepki verebilir (transfer/wageReaction.ts).
  applyWageReaction(state, to, player);
  player.joined = state.today;
  player.listed = false;
  player.forLoan = false;
  delete player.keep;
  dropPre(state, player, 0, to.id);
  player.promise = null;
  player.wantAway = false;
  player.talked = 0;
  player.morale = Math.max(player.morale, 65);
  record(state, player, fromId, to.id, total, fromId === null && abroad === 0 ? 'free' : 'transfer', estimate, deal);
  player.value = valueOf(state, player);
  closeOffersFor(state, player.id);
  state.transfers.shortlist = state.transfers.shortlist.filter((id) => id !== player.id);
  if (fromId === user) {
    addInboxItem(state, 'inbox.playerSold', { player: fullName(player), club: to.name, fee: total }, { t: 'club', id: to.id });
  } else if (to.id === user) {
    benchNewcomer(state, player);
    if (total > 0) addInboxItem(state, 'inbox.playerSigned', { player: fullName(player), fee: total }, { t: 'player', id: player.id });
    else addInboxItem(state, 'inbox.playerSignedFree', { player: fullName(player) }, { t: 'player', id: player.id });
  }
}

/**
 * Oyuncunun ön anlaşması gerçekleşmeden biter. Kullanıcı imzalattıysa haber gelir; `cause`: `planned.ts MOVE_FAIL` (0 oyuncu artık o
 * kulüpte değil, 1 yabancı sınırı, 3 futbolu bıraktı). `to`: oyuncunun bugün geçtiği kulüp (ön anlaşmanın kulübüyse kayıp yoktur).
 */
export function dropPre(state: GameState, player: Player, cause: number, to = -1): void {
  const pre = player.pre;
  player.pre = null;
  if (!pre || pre.club !== state.user.clubId || pre.club === to) return;
  addInboxItem(state, 'inbox.preContractFailed', { player: fullName(player), cause }, cause === 3 ? null : { t: 'player', id: player.id });
}

/** Oyuncu kendi kulübüyle yeni sözleşme imzalar. */
/**
 * `refreshValue` false: değer hemen yeniden hesaplanmaz (pahalı bağlam kurulumu); haftalık değer güncellemesi yazar.
 * YZ'nin plan yenilemeleri toplu olduğundan böyle çağırır (`youth/aiDevelop.ts planRenewals`).
 */
export function signRenewal(state: GameState, player: Player, club: Club, terms: ContractTerms, refreshValue = true): void {
  const secondHalf = state.today > fromYmd(state.season + 1, 1, 1);
  player.contract = makeContract(state, terms, secondHalf ? 1 : 0);
  if (terms.signing > 0) spend(club, L.signing, Math.round(terms.signing));
  player.pre = null;
  player.morale = Math.min(100, player.morale + 5);
  if (refreshValue) player.value = valueOf(state, player);
}

/** Oyuncuyu serbest bırakır (sözleşme feshi ya da sözleşme bitimi). */
export function releasePlayer(state: GameState, player: Player, kind: TransferKind = 'release'): void {
  if (player.loan) endLoan(state, player, false);
  const fromId = player.clubId;
  detachFromClub(state, player);
  dropClauses(state, player.id, null);
  player.contract = null;
  player.joined = state.today;
  player.listed = false;
  player.forLoan = false;
  delete player.keep;
  record(state, player, fromId, null, 0, kind);
  player.value = valueOf(state, player);
  closeOffersFor(state, player.id);
}

/**
 * Kullanıcının oyuncusu kulübe yeni mi katıldı: `settleDays` boyunca bonservis teklifi gelmez (YZ kulüpleri arasındaki alımda da aynı
 * bekleme vardır, `ai.ts`). Kariyerin başlangıç kadrosu yeni gelmiş sayılmaz: onların katılma günü kariyerin ilk günü ya da daha öncesidir (`world/joinDay.ts`).
 * İlk gün gerçekten imzalanan oyuncunun ise o güne ait transfer kaydı vardır (`deals`).
 */
export function isSettling(state: GameState, player: Player): boolean {
  if (state.today - player.joined >= T.settleDays) return false;
  return player.joined > state.meta.startDay || player.deals.some((d) => d.day === player.joined && d.to === player.clubId && d.kind !== 'loan');
}

export function isWindowOpen(state: GameState): boolean {
  return state.transfers.window !== 0;
}

// ---------------------------------------------------------------------------------------------
// Kiralama

/** Kulübün kiraladığı (gelen) oyuncu sayısı. */
export function loansIn(state: GameState, club: Club): number {
  let n = 0;
  for (const p of squadOf(state, club)) if (p.loan) n++;
  return n;
}

/**
 * Kiralamada kiralayanın ücretten payı bütçeye göre ayarlanır (V4.1 / EKONOMI-2): kiralayan kulüp `roll` payını ister,
 * ama kiralayan maaş yükünü sürdürülebilir bütçenin üstüne taşıyan kulüpse (ya da mali baskıdaysa) payı düşürmez: ücreti
 * yükünden en çok atmak ister. Aksi halde maaş bütçesi boşluğu (`wageBudget − wageBill`) istenen payı karşılamıyorsa
 * kiralayan, ücretin kalanını kendi öder: borçlanan kulübün payı boşluğa sığacak en yüksek 5'in katına iner (en az
 * `transfer.loanMinShare`). Eskiden pay sabit çekilir, sığmayan her kiralama düşerdi; bütçe daraldıkça (gerçek gelire dayalı,
 * sabit gider payı düşülmüş maaş bütçesi) kiralık sayısı da kendiliğinden azalıyordu. Sığmıyorsa 0 (kiralama yapılmaz).
 */
export function loanShareFor(state: GameState, lender: Club, borrower: Club, wage: number, roll: number): number {
  const room = borrower.fin.wageBudget - wageBill(state, borrower);
  if (Math.round((wage * roll) / 100) <= room) return roll;
  if (lender.fin.stress > 0 || wageBill(state, lender) > lender.fin.wageBudget || wage <= 0) return 0;
  const fit = Math.floor((room * 100) / wage / 5) * 5;
  return fit >= T.loanMinShare ? Math.min(roll, fit) : 0;
}

/** Oyuncuyu sezon sonuna kadar `to` kulübüne kiralar. Sözleşmesi sahibinde kalır; maaş paylaşılır. */
export function startLoan(state: GameState, player: Player, to: Club, deal: DealTerms): void {
  const from = state.clubs[player.clubId!]!;
  const user = state.user.clubId;
  removeFromSquad(from, player.id);
  from.loanedOut.push(player.id);
  player.clubId = to.id;
  to.squad.push(player.id);
  changeFederation(state, player, from.id, to.id);
  player.loan = { from: from.id, owner: null, until: fromYmd(state.season + 1, 6, 30), share: deal.share, option: Math.round(deal.option) };
  if (deal.fee > 0) {
    payClub(state, to.id, from.id, PAY.loanFee, deal.fee, player.id);
    to.fin.transferBudget = Math.max(0, to.fin.transferBudget - deal.fee);
  }
  player.listed = false;
  player.forLoan = false;
  record(state, player, from.id, to.id, deal.fee, 'loan');
  closeOffersFor(state, player.id);
  state.transfers.shortlist = state.transfers.shortlist.filter((id) => id !== player.id);
  if (from.id === user) {
    addInboxItem(state, 'inbox.loanedOut', { player: fullName(player), club: to.name }, { t: 'club', id: to.id });
  } else if (to.id === user) {
    benchNewcomer(state, player);
    addInboxItem(state, 'inbox.loanedIn', { player: fullName(player), club: from.name }, { t: 'player', id: player.id });
  }
}

/** Kiralamayı bitirir: oyuncu sahibi kulübe döner. */
export function endLoan(state: GameState, player: Player, withRecord = true): void {
  if (!player.loan || player.clubId === null) return;
  const borrower = state.clubs[player.clubId]!;
  if (player.loan.from === EXTERNAL_OWNER) {
    // Sahibi dünyada değil: oyuncu sahibine döner, yani dünyadan ayrılır (serbest kalmaz, kiralayanın oyuncusu olmaz).
    const name = player.loan.owner;
    detachFromClub(state, player);
    dropClauses(state, player.id, null);
    closeOffersFor(state, player.id);
    state.transfers.shortlist = state.transfers.shortlist.filter((id) => id !== player.id);
    if (withRecord) {
      state.transfers.history.push({ day: state.today, player: player.id, name: fullName(player), from: borrower.id, to: null, fee: 0, kind: 'loanEnd' });
      if (borrower.id === state.user.clubId) {
        addInboxItem(state, name === null ? 'inbox.loanReturnedAbroad' : 'inbox.loanReturnedOwner', { player: fullName(player), club: name ?? '' });
      }
    }
    removePlayers(state, new Set([player.id]));
    return;
  }
  const owner = state.clubs[player.loan.from]!;
  removeFromSquad(borrower, player.id);
  owner.loanedOut = owner.loanedOut.filter((id) => id !== player.id);
  player.clubId = owner.id;
  owner.squad.push(player.id);
  changeFederation(state, player, borrower.id, owner.id);
  player.loan = null;
  if (!withRecord) return;
  record(state, player, borrower.id, owner.id, 0, 'loanEnd');
  const user = state.user.clubId;
  if (owner.id === user || borrower.id === user) {
    addInboxItem(state, 'inbox.loanReturned', { player: fullName(player), club: owner.id === user ? borrower.name : owner.name }, { t: 'player', id: player.id });
  }
}

/**
 * Süren kiralama bu kış döneminde mi yapıldı? Öyleyse kaydı, değilse null. Transfer geçmişi sezon başında boşalır ve olay
 * sırasındadır: oyuncunun son kiralama satırı süren kiralamasıdır.
 */
export function winterLoan(state: GameState, player: Player): TransferRecord | null {
  if (player.loan === null) return null;
  const start = fromYmd(state.season + 1, 1, 1);
  const { history } = state.transfers;
  for (let i = history.length - 1; i >= 0 && history[i]!.day >= start; i--) if (history[i]!.player === player.id && history[i]!.kind === 'loan') return history[i]!;
  return null;
}

/** Sahibi oyuncusunu erken geri çağırır. Aynı kış alınan kira bedeli kiralayan kulübe geri ödenir. */
export function recallFromLoan(state: GameState, player: Player): void {
  const fee = winterLoan(state, player)?.fee ?? 0;
  if (player.loan === null || player.clubId === null) return;
  const owner = player.loan.from;
  const borrower = state.clubs[player.clubId]!;
  endLoan(state, player);
  if (fee <= 0) return;
  payClub(state, owner, borrower.id, PAY.loanFee, fee, player.id);
  borrower.fin.transferBudget += fee;
}

/**
 * Süresi dolan kiralamalar biter. YZ kulübü, kadrosuna yerleşmiş ve karşılayabildiği oyuncunun satın
 * alma opsiyonunu kullanır; kullanıcı opsiyonu süre dolmadan kendisi kullanmalıdır.
 */
export function returnLoans(state: GameState): void {
  // Önce toplanır: sahibi dünyada olmayan kiralık dönerken oyuncu listesinden çıkar, liste gezilirken değişmemeli.
  const due = state.players.filter((p) => p.loan !== null && p.loan.until < state.today && p.clubId !== null);
  for (const p of due) {
    if (!p.loan || p.clubId === null) continue;
    const borrower = state.clubs[p.clubId]!;
    const option = p.loan.option;
    if (option > 0 && borrower.id !== state.user.clubId && option <= Math.min(borrower.fin.transferBudget, borrower.fin.balance)) {
      if (rankInSquad(squadOf(state, borrower), p) < 14) {
        executeTransfer(state, p, borrower, cashDeal(option), withRelClause(state, borrower, p, standardTerms(state, p, borrower, 3)));
        continue;
      }
    }
    endLoan(state, p);
  }
}

/** Sözleşmesi biten ve ön anlaşması olan oyuncu yeni kulübüne geçer. */
export function completePreContract(state: GameState, player: Player): boolean {
  const pre = player.pre;
  if (!pre) return false;
  const club = state.clubs[pre.club];
  // Yabancı sınırı dolduysa ön anlaşma düşer (oyuncu sözleşmesi biten herkes gibi işlem görür).
  if (!club || !hasForeignRoom(state, club, player)) {
    dropPre(state, player, 1);
    return false;
  }
  player.pre = null;
  const fromId = player.clubId;
  if (fromId !== null) {
    detachFromClub(state, player);
    dropClauses(state, player.id, null);
    player.contract = null;
    // Sözleşmesi biten oyuncunun eski kulübü işlem kaydında kalır (değeri eski liginin payından yeni lige geçer).
    pushDeal(state, player, fromId, null, 0, 'release');
    if (fromId === state.user.clubId) {
      addInboxItem(state, 'inbox.preContractLeft', { player: fullName(player), club: club.name }, { t: 'club', id: club.id });
    }
  }
  executeTransfer(state, player, club, cashDeal(0), pre.terms);
  return true;
}

/** Ülkenin kulüp başına yabancı oyuncu sınırı (0 = sınır yok). */
export function foreignLimit(state: GameState, club: Club): number {
  return packNation(state, club.nation).foreignLimit;
}

/** Kulübün kadrosundaki yabancı (kulübün ülkesinden olmayan) oyuncu sayısı; kiralık gelenler dahil. */
export function foreignCount(state: GameState, club: Club): number {
  let count = 0;
  for (const p of squadOf(state, club)) if (p.nation !== club.nation) count++;
  return count;
}

/** Oyuncu bu kulübe yabancı sınırına takılmadan katılabilir mi. */
export function hasForeignRoom(state: GameState, club: Club, player: Player): boolean {
  return player.clubId === club.id || hasSquadPlace(state, club, player);
}

/**
 * A takıma çıkış (altyapı, rezerv): oyuncu zaten kulübündür ama kadroda yer tutmuyordur; yabancıysa boş yabancı yeri gerekir.
 * Kural YZ kulübünde de kullanıcıda da aynıdır.
 */
export function hasSquadPlace(state: GameState, club: Club, player: Player): boolean {
  if (player.nation === club.nation) return true;
  const limit = foreignLimit(state, club);
  if (limit === 0) return true;
  // Kiradaki kendi yabancıları da yer tutar: döndüklerinde sınır aşılmasın.
  let away = 0;
  for (const id of club.loanedOut) if (playerOf(state, id).nation !== club.nation) away++;
  // Dönem kapalıyken anlaşılmış, katılma gününü bekleyen yabancının yeri de ayrılmıştır.
  return foreignCount(state, club) + away + heldForeignPlaces(state, club, player.id) < limit;
}

