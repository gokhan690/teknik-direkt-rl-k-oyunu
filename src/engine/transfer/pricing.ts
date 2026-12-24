/**
 * Fiyat modeli (V4): dört nicelik ayrı hesaplanır.
 *
 *  1. Piyasa değeri (`player.value`, player/value.ts): emsal bedeller, yaş, mevki, sözleşme, süre, form ve görünen
 *     sakatlık geçmişi. Kimseye özel değildir.
 *  2. Satıcının açılış talebi (`SellerStance.opening`): değer × satıcının pazarlık payı × kadrodaki yeri / yedek
 *     hazırlığı × kalan süre ve oyuncunun gitme isteği × belgelenmiş diğer talipler × doğrudan rakip. Ekranda
 *     gerekçeleriyle gösterilir.
 *  3. Satıcının kabul edebileceği paket (`judgeDeal`, gizli): açılış talebinin teklif başına çekilen bir payı; nakit
 *     sıkıntısı bu sınırı düşürür, vadeli parayı değersizleştirir ve peşin payı yükseltir. Hiçbir görünüme yazılmaz.
 *  4. Alıcının ödeyebileceği tutar (`buyerAbility`): bugün harcanabilecek para ve gelecek bütçelerin taksit odası.
 *
 * Kontrat maddesi (serbest kalma bedeli) doğru koşulda önce gelir: bedelin tamamı peşin ödenirse satıcı reddedemez.
 *
 * Aynı gerekçe iki kez çarpılmaz:
 *  - Kadrodaki yer (kilit / ilk 11) ile yedek hazırlığı aynı sorudur ("yerine kim oynar"): ikisinin büyüğü alınır;
 *    yedeği hazırsa kadrodaki yer payının yalnız bir kısmı kalır.
 *  - Son gün ayrı çarpan değildir: yedek hazırlığı hesabında son günlerde listedeki seçenekler sayılmaz (seviye
 *    yükselir) ve açıkta kalan satıcı satmaz. Gerekçe anahtarı yalnızca adını değiştirir (`deadline`).
 *
 * Döngü yoktur: yedek hazırlığı (readiness.ts) pazardaki seçenekleri satıcının *durağan* talebiyle
 * (`askingPrice`, market.ts) tartar; o talep yedek hazırlığına ve bu modüle hiç bakmaz. Bu modül yedek hazırlığını
 * çağırır, yedek hazırlığı bu modülü çağırmaz.
 *
 * Kullanıcı ve YZ kulüpleri aynı işlevleri kullanır: kullanıcının teklifine satıcının yanıtı (offers.ts), YZ
 * alımları (ai.ts `aiBuy`) ve rakibin transferi tamamlaması (rivals.ts `rivalSigns`).
 */

import { BALANCE as BALANCE_i } from '../balance';
import { sellNeeded as sellNeeded_i } from '../finance/owner';
import type { Club, DealTerms, GameState, Player } from '../model/state';
import { GROUP_MIN as GROUP_MIN_i, groupCounts as groupCounts_i, groupOf as groupOf_i, rankInSquad as rankInSquad_i } from '../player/groups';
import { roundMoney as roundMoney_i } from '../player/value';
import { squadOf as squadOf_i } from '../world/lookup';
import { stayingSquad } from './pending';
import { budgetCost as budgetCost_i, sellOnValue as sellOnValue_i } from './deal';
import { identOf as identOf_i, sellerPolicy as sellerPolicy_i, TRANSFER_ID as TRANSFER_ID_i } from './identity';
import { watchKnow as watchKnow_i } from './insight';
import { isSettling as isSettling_i } from './market';
import { ownerOf as ownerOf_i } from './owner';
import { replacementReadiness as replacementReadiness_i, type Readiness } from './readiness';
import { canPay as canPay_i, deferRoom as deferRoom_i, spendable as spendable_i } from './rivals';
import { resaleRate as resaleRate_i } from './sellOn';

const TRANSFER_ID = TRANSFER_ID_i;

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const sellNeeded = sellNeeded_i;
const GROUP_MIN = GROUP_MIN_i;
const groupCounts = groupCounts_i;
const groupOf = groupOf_i;
const rankInSquad = rankInSquad_i;
const roundMoney = roundMoney_i;
const squadOf = squadOf_i;
const budgetCost = budgetCost_i;
const ownerOf = ownerOf_i;
const isSettling = isSettling_i;
const identOf = identOf_i;
const sellerPolicy = sellerPolicy_i;
const watchKnow = watchKnow_i;
const replacementReadiness = replacementReadiness_i;
const canPay = canPay_i;
const deferRoom = deferRoom_i;
const spendable = spendable_i;
const sellOnValue = sellOnValue_i;
const resaleRate = resaleRate_i;

const T = BALANCE.transfer;
const E = BALANCE.economy;
const P = T.pricing;

/**
 * Gerekçe anahtarları; sıra kayıt formatının parçasıdır (teklifte `why` indeksleri), yeni anahtar sona eklenir.
 * Çarpan taşıyanlar açılış talebinin dökümüdür; `cashNeed` ve `readyCover` çarpan taşımaz, kararı açıklar.
 */
export const PRICE_REASONS = [
  'markup', 'listed', 'key', 'starter', 'cover', 'deadline', 'longContract', 'shortContract', 'wantsAway', 'rivalBid',
  'directRival', 'clause', 'cashNeed', 'readyCover', 'policySell', 'policyKeep', 'homegrown', 'leaving',
  // Kullanıcıya verilen fiyat sözü (`quotedAsk`); kadro satışı kaldırmaz.
  'quoted', 'thinSquad',
  // Kiralama kararının nedenleri (`loanTerms.ts`).
  'loanNeeded', 'loanNoPlay', 'loanFull', 'loanShare', 'loanOption', 'loanFee', 'loanWage', 'loanBudget',
  // Oyuncu kulübüne yeni katıldı (`market.ts isSettling`).
  'settling',
] as const;

export type PriceReason = (typeof PRICE_REASONS)[number];

export interface PricePart {
  key: PriceReason;
  factor: number;
}

export interface SellerStance {
  seller: number;
  /** Piyasa değeri (açılış talebinin tabanı). */
  value: number;
  /** Değeri açılış talebine çeviren çarpanlar (çarpımları × değer ≈ açılış). */
  parts: PricePart[];
  /** Satıcının açılış talebi. */
  opening: number;
  /** Çarpan taşımayan gerekçeler (nakit ihtiyacı, yedeği hazır, yıldızını kışın satmaz). */
  notes: PriceReason[];
  /**
   * Satmaz: 'thin' kadro kaldırmaz, 'noCover' bu dönem bırakmaz (dönem kapanırken yerine adam bulamaz ya da kışın yıldız, `keepsStar`:
   * ikincisinde gerekçeler 'policyKeep' taşır), 'academy' altyapı kulübü kendi yetiştirdiği as gencini satmaz (V4.1), 'settling' oyuncu
   * kulübüne yeni katıldı (kullanıcı alıcıya; YZ alıcı o oyuncuyu aday saymaz, `ai.ts`); satarsa null.
   */
  refuse: 'thin' | 'noCover' | 'academy' | 'settling' | null;
  /** Bağlayan serbest kalma bedeli (peşin ödenirse satıcı reddedemez); yoksa 0. */
  clause: number;
  /** Satıcının nakit sıkıntısı var mı. */
  cashNeed: boolean;
  /** Satıcının gözünde taksitin değeri: [12 aya kadar, daha uzun] ve istediği en az peşin pay. */
  laterWorth: [number, number];
  minUpfront: number;
  /** Bu alıcıdan beklenen sonraki satışın bugünkü değere oranı (`sellOn.ts`): satış payının değeri buradan çıkar. */
  resale: number;
  /** Belgelenmiş gerçek talip sayısı (alıcı hariç). */
  bidders: number;
  /** Satıcının yedek hazırlığı (readiness.ts): 0 hazır, 1 riskli, 2 açıkta; hesaplanmadıysa (dar kadro, kullanıcı) −1. */
  coverLevel: number;
}

export interface StanceOptions {
  /**
   * Teklif dışında bilinen talip sayısı (ör. YZ alımında oyuncuyu izleyen ve ödeyebilen kulüpler). Verilirse izleme
   * listesindeki talipler ayrıca sayılmaz (çağıran onları zaten saymıştır).
   */
  bidders?: number;
  /** İzleme listeleri dizini (oyuncu → izleyen kulüpler); çok oyuncuya bakan görünüm bir kez kurar. */
  watchers?: ReadonlyMap<number, readonly number[]>;
  /** Değerlendirilen teklif: kendisi talip sayılmaz. */
  offerId?: number;
  /** Aynı durumda az önce hesaplanmış satıcı yedek hazırlığı (yeniden hesaplanmaz; sonuç aynıdır). */
  ready?: Readiness;
  /** Verilen fiyat sözünü (`quotedAsk`) yeni gelen talipler kadar aşabilir: yalnız teklife yanıt anında (`risenStance`). */
  grow?: boolean;
}

/** Satıcının kadrosu bu oyuncuyu veremeyecek kadar dar mı (kadro ya da mevki grubu asgarisi). */
export function sellerThin(state: GameState, seller: Club, player: Player): boolean {
  const squad = stayingSquad(state, seller);
  const group = groupOf(player);
  return squad.length <= T.squadMin - 2 || groupCounts(squad)[group]! <= GROUP_MIN[group]! - 1;
}

/**
 * Bugün anlaşılan bonservisin tamamlanacağı dönem kış mı: kış dönemi açıkken ya da dönem kapalıyken sıradaki dönem kışsa
 * (Eylül–Aralık'ta anlaşılan oyuncu Ocak'ta katılır).
 */
export function winterDeal(state: GameState): boolean {
  if (state.transfers.window !== 0) return state.transfers.window === 2;
  let day = Infinity;
  let arg = 0;
  for (const e of state.queue) {
    if (e.type === 'windowOpen' && e.day >= state.today && e.day < day) {
      day = e.day;
      arg = e.arg;
    }
  }
  return arg === 2;
}

/**
 * YZ kulübü yıldızını (kadronun en yetenekli `winterStars` oyuncusu) sezon ortasında satmaz. Kapıyı yalnız kulübün nakit
 * sıkıntısı, oyuncunun ayrılma isteği ya da kulübün onu satış listesine koyması açar; serbest kalma bedeli ayrıca bağlar
 * (`sellerStance`). Alıcı kullanıcı da olsa YZ de olsa kural aynıdır. Kullanıcının oyuncusunda karar kullanıcınındır.
 */
export function keepsStar(state: GameState, seller: Club, player: Player): boolean {
  if (seller.id === state.user.clubId || player.listed || player.wantAway || cashNeed(seller) || !winterDeal(state)) return false;
  return rankInSquad(squadOf(state, seller), player) < T.winterStars;
}

/**
 * Kulübüne yeni katılan oyuncu kullanıcıya da satılmaz: YZ alıcı onu aday saymaz (`ai.ts` aynı süre), kullanıcının yeni oyuncusuna da teklif
 * gelmez. Yalnız zorunlu satıştaki kulüp en az bir ay önce gelen oyuncusunu satar (`ai.ts aiForcedSale`).
 */
function settlesIn(state: GameState, seller: Club, player: Player, buyer: Club | null): boolean {
  if (buyer?.id !== state.user.clubId || seller.id === state.user.clubId || !isSettling(state, player)) return false;
  const forced = sellNeeded(seller) > 0 || (seller.fin.stress > 0 && seller.fin.balance < 0);
  return !forced || state.today - player.joined < 30;
}

/** Satıcının nakit sıkıntısı: mali kriz ya da baskı, eksi kasa ya da kapanmamış zorunlu satış borcu. */
export function cashNeed(club: Club): boolean {
  return club.fin.stress > 0 || club.fin.balance < 0 || sellNeeded(club) > 0;
}

/** Alıcının ödeme gücü: bugün harcanabilecek para ve gelecek bütçelerin taksit odası. */
export function buyerAbility(state: GameState, club: Club): { now: number; deferred: number } {
  return { now: spendable(club), deferred: deferRoom(state, club) };
}

/** Teklifin alıcısı bu şartları bugün ödeyebilir mi (gerçek talip ölçüsü). */
function genuine(state: GameState, club: Club, terms: DealTerms): boolean {
  if (club.id === state.user.clubId) return budgetCost(terms) <= club.fin.transferBudget;
  const ability = buyerAbility(state, club);
  return budgetCost(terms) <= ability.now && terms.later <= ability.deferred;
}

/**
 * Oyuncu için belgelenmiş talipler (V4.1'de genişledi): açık bonservis teklifi ya da ön anlaşma görüşmesi olan ve
 * ödeyebilen kulüpler; `watch` verilirse ayrıca oyuncuyu gözlemcisiyle yakından izleyen (bilgi ≥ `watchDocumented`),
 * kadrosunda yeri olan ve değerinin yarısını bugün ödeyebilen YZ kulüpleri. Söylenti sayılmaz: yalnız kayıtta duran
 * teklif ve izleme.
 */
export function documentedBidders(
  state: GameState, player: Player, buyer: number, seller: number, except = -1, watch = false,
  watchers?: ReadonlyMap<number, readonly number[]>,
): number {
  const seen = new Set<number>();
  for (const o of state.transfers.offers) {
    if (o.player !== player.id || o.id === except || (o.kind !== 'transfer' && o.kind !== 'pre') || o.from === buyer || o.from === seller) continue;
    if (o.status !== 'pending' && o.status !== 'countered' && o.status !== 'agreed') continue;
    if (seen.has(o.from)) continue;
    const club = state.clubs[o.from];
    if (club && genuine(state, club, o.terms)) seen.add(o.from);
  }
  if (!watch) return seen.size;
  const check = (club: Club | undefined): void => {
    if (!club || club.id === buyer || club.id === seller || club.id === state.user.clubId || seen.has(club.id)) return;
    if (watchKnow(club, player.id) < BALANCE.clubIdent.watchDocumented || club.squad.length >= T.squadMax) return;
    if (spendable(club) * 2 < player.value) return;
    seen.add(club.id);
  };
  if (watchers) for (const id of watchers.get(player.id) ?? []) check(state.clubs[id]);
  else for (const club of state.clubs) check(club);
  return seen.size;
}

/** İzleme listeleri dizini: oyuncu → onu izleyen kulüpler (bir kez kurulur, çok oyunculu görünümler için). */
export function watcherIndex(state: GameState): Map<number, number[]> {
  const out = new Map<number, number[]>();
  for (const club of state.clubs) {
    for (const w of club.watch) {
      const list = out.get(w.player);
      if (list) list.push(club.id);
      else out.set(w.player, [club.id]);
    }
  }
  return out;
}

/** Alıcı satıcının doğrudan rakibi mi: aynı ligde ve itibarı satıcınınkine yakın. */
export function directRival(seller: Club, buyer: Club | null): boolean {
  if (!buyer || buyer.id === seller.id || buyer.comp !== seller.comp) return false;
  const ratio = buyer.rep / Math.max(1, seller.rep);
  return ratio >= P.directRep && ratio <= 1 / P.directRep;
}

/**
 * Fiyat sözü: kullanıcı teklif verirken gördüğü açılış talebi teklifte durur (`Offer.ask`) ve o teklif açık kaldıkça tavandır;
 * bütün ekranlar aynı rakamı gösterir. Yalnız `grow` (teklife yanıt anı) ile, teklif verildikten sonra çıkan yeni talipler kadar
 * yükselebilir. YZ alıcı aynı gün konuşup anlaştığı için söz ile talep hep aynıdır. Söz yoksa null.
 */
function quotedAsk(state: GameState, player: Player, buyer: Club, bidders: number, grow: boolean): number | null {
  const offer = state.transfers.offers.find(
    (o) => o.player === player.id && o.from === buyer.id && o.kind === 'transfer' && (o.status === 'pending' || o.status === 'countered' || o.status === 'agreed'),
  );
  if (!offer || offer.ask === undefined) return null;
  const before = offer.bids ?? bidders;
  return grow && bidders > before ? roundMoney((offer.ask * (1 + P.rivalBid * bidders)) / (1 + P.rivalBid * before)) : offer.ask;
}

/**
 * Satıcının bu alıcıya karşı tutumu: açılış talebi, gerekçeleri, satmama nedeni ve paket tartısı. Satıcısı olmayan
 * (serbest) oyuncuda null. Durum değişmez.
 */
export function sellerStance(state: GameState, player: Player, buyer: Club | null, opts: StanceOptions = {}): SellerStance | null {
  const owner = ownerOf(player);
  if (owner === null) return null;
  const seller = state.clubs[owner]!;
  const value = player.value;
  const parts: PricePart[] = [{ key: 'markup', factor: T.asking }];
  const notes: PriceReason[] = [];
  const thin = sellerThin(state, seller, player);
  let refuse: SellerStance['refuse'] = thin ? 'thin' : null;
  // Kullanıcının kendi oyuncusunda karar kullanıcınındır: yedek hesabı satıcı tutumuna girmez (gelen teklif ekranı
  // yedek durumunu ayrıca gösterir).
  const ready = thin || seller.id === state.user.clubId ? null : (opts.ready ?? replacementReadiness(state, seller, player, true));
  const deadline = ready !== null && ready.daysLeft >= 0 && ready.daysLeft <= T.deadlineDays;
  if (ready && ready.level === 2 && deadline) refuse = 'noCover';
  const star = keepsStar(state, seller, player);
  if (star && refuse === null) refuse = 'noCover';

  if (player.listed) parts.push({ key: 'listed', factor: T.listedFactor });
  else {
    // Kadrodaki yer ve yedek hazırlığı tek gerekçedir: büyüğü çarpılır.
    const rank = rankInSquad(squadOf(state, seller), player);
    let rankFactor = rank < 4 ? T.keyFactor : rank < 11 ? E.askStarter : 1;
    if (ready && ready.starter && ready.level === 0 && rankFactor > 1) {
      rankFactor = 1 + (rankFactor - 1) * P.readyShare;
      notes.push('readyCover');
    }
    const coverFactor = ready && ready.level > 0 ? T.coverPremium[ready.level - 1]! : 1;
    // Satıcının kalıcı kimliği (V4.1 / T1): geliştir-sat olgun oyuncusunu satmaya istekli, yıldız kulübü ilk 11'ini tutar,
    // altyapı kulübü kendi yetiştirdiği genci pahalı satar ya da hiç satmaz.
    const policy = sellerPolicy(state, seller, player, rank);
    // V4.1 / T2: yıldız kulübünün "ilk 11'ini tutar" tutumu kadrodaki yerle aynı gerekçedir (önemli oyuncu): ikisi
    // çarpılmaz, büyüğü alınır (önceden "kilit oyuncu" × "kimlik tutar" aynı nedeni iki kez sayıyordu).
    const keep = policy.key === 'policyKeep' ? policy.factor : 1;
    let top = Math.max(coverFactor, rankFactor, keep);
    // Kulübünü aşıp ayrılmak isteyen oyuncuda (`outgrow.ts`) "tutarım" payı zayıflar: talep değere yaklaşır.
    const away = player.wantAway && seller.id !== state.user.clubId;
    if (away && top > 1) top = 1 + (top - 1) * BALANCE.outgrow.keepShare;
    if (top > 1) {
      const key: PriceReason = top === coverFactor ? (deadline ? 'deadline' : 'cover') : top === rankFactor ? (rank < 4 ? 'key' : 'starter') : 'policyKeep';
      parts.push({ key, factor: top });
    }
    const left = player.contract ? player.contract.end - state.today : 0;
    if (left >= E.askLongYears * 365) parts.push({ key: 'longContract', factor: E.askLong });
    else if (left < 365) parts.push({ key: 'shortContract', factor: E.askShort });
    if (policy.key !== null && policy.key !== 'policyKeep') parts.push({ key: policy.key, factor: policy.factor });
    // Satıcı kimliği: geliştir-sat kulübü kendisini aşan oyuncuya adil bedeli erken kabul eder (olgunluk yaşı beklenmez).
    else if (away && policy.key === null && identOf(seller).transfer === TRANSFER_ID.develop) parts.push({ key: 'policySell', factor: BALANCE.clubIdent.peakSell });
    if (policy.refuse && refuse === null) refuse = 'academy';
  }
  if (player.wantAway) parts.push({ key: 'wantsAway', factor: P.wantsAway });
  const documented = documentedBidders(state, player, buyer?.id ?? -1, seller.id, opts.offerId, opts.bidders === undefined, opts.watchers);
  const bidders = Math.min(P.rivalCap, documented + (opts.bidders ?? 0));
  if (bidders > 0) parts.push({ key: 'rivalBid', factor: 1 + P.rivalBid * bidders });
  if (directRival(seller, buyer)) parts.push({ key: 'directRival', factor: P.directRival });

  let factor = 1;
  for (const part of parts) factor *= part.factor;
  // V4.1 / P1c-2: huzursuz yıldızın sözleşmesinin son `leaveYears` yılında kulüp onu yenileyemez (outgrow.ts), yakında
  // bedelsiz kaybedecektir: talep değerin en çok `leaveCap` katıdır; geliştir-sat kimlikli satıcı değeri kabul eder.
  // Bu sınır öbür bütün gerekçelerin (rakip talip dahil) üstündedir; serbest kalma bedeli ayrıca bağlar.
  const leaving = BALANCE.outgrow.leaveCap > 0 && player.wantAway && seller.id !== state.user.clubId
    && player.contract !== null && player.contract.end - state.today < BALANCE.outgrow.leaveYears * 365;
  if (leaving) {
    const cap = identOf(seller).transfer === TRANSFER_ID.develop ? 1 : BALANCE.outgrow.leaveCap;
    if (factor > cap) {
      parts.push({ key: 'leaving', factor: cap / factor });
      factor = cap;
    }
  }
  let opening = roundMoney(value * factor);

  // Verilen söz: kullanıcının açık teklifinde ekranda yazan talep, teklif sürdükçe yükselmez.
  const quote = buyer !== null && buyer.id === state.user.clubId ? quotedAsk(state, player, buyer, bidders, opts.grow === true) : null;
  if (quote !== null && opening > quote) {
    parts.push({ key: 'quoted', factor: quote / opening });
    opening = quote;
  }

  // Serbest kalma bedeli: açılış talebi onu aşamaz; kadro ya da yedek nedeniyle satmayacak satıcı bile bedelin peşin
  // ödenmesine karşı koyamaz (sözleşme maddesi). Kullanıcının oyuncusunun maddesi kullanıcının kararını bağlamaz.
  const raw = player.contract?.clause ?? 0;
  const settling = settlesIn(state, seller, player, buyer);
  if (settling) refuse = 'settling';
  const clause = raw > 0 && seller.id !== state.user.clubId && !settling ? raw : 0;
  if (clause > 0 && (refuse !== null || clause < opening)) {
    parts.splice(0, parts.length, { key: 'clause', factor: clause / Math.max(1, value) });
    opening = clause;
    refuse = null;
  }

  // Kışın satılmayan yıldızın gerekçesi ekranda "yıldızını tutar" olarak görünür (dökümde zaten varsa yinelenmez); satmayan
  // kulüpte "yedeği hazır" notu yanıltır, düşer.
  if (star && refuse !== null) {
    const ready = notes.indexOf('readyCover');
    if (ready >= 0) notes.splice(ready, 1);
    if (!parts.some((p) => p.key === 'policyKeep')) notes.push('policyKeep');
  }

  const need = cashNeed(seller);
  if (need) notes.push('cashNeed');
  return {
    seller: seller.id, value, parts, opening, notes, refuse, clause, cashNeed: need,
    laterWorth: need ? [T.laterWorth[0] * P.cashLater, T.laterWorth[1] * P.cashLater] : [T.laterWorth[0], T.laterWorth[1]],
    minUpfront: need ? Math.max(T.minUpfront, P.cashUpfront) : T.minUpfront, resale: resaleRate(state, player, seller, buyer), bidders, coverLevel: ready ? ready.level : -1,
  };
}

/** Paketin satıcının gözündeki değeri (nakit ihtiyacındaki satıcı vadeli parayı daha az sayar). */
export function packageWorth(stance: SellerStance, terms: DealTerms, playerValue: number): number {
  const later = terms.later * (terms.months <= 12 ? stance.laterWorth[0] : stance.laterWorth[1]);
  return terms.fee + later + terms.bonus * T.bonusWorth + sellOnValue(terms.sellOn, playerValue, stance.resale);
}

/**
 * Satıcının gizli kabul sınırı (paket değeri cinsinden). Açılış talebini aşmaz: talebi tam karşılayan paket kabul edilir,
 * kalan pay pazarlıkla inilebilecek aralıktır. `u` teklif başına adlandırılmış akıştan gelir. Yalnızca
 * karar anında, motor içinde hesaplanır; hiçbir görünüme ve kayda yazılmaz.
 */
export function reserveOf(stance: SellerStance, u: number): number {
  return stance.opening * Math.min(1, P.reserveBase + P.reserveSpread * u) * (stance.cashNeed ? P.cashReserve : 1);
}

export interface Judgement {
  /** 'accept' kabul, 'counter' karşı teklif verilebilir, 'reject' reddeder. */
  verdict: 'accept' | 'counter' | 'reject';
  /** Serbest kalma bedeli peşin ödendi: satıcı reddedemez. */
  clausePaid: boolean;
  /** Peşin pay yetmediği için reddedildi / karşı teklif. */
  upfrontShort: boolean;
}

/** Satıcının pakete kararı: kullanıcının teklifine de YZ alımına da aynı kural. */
export function judgeDeal(stance: SellerStance, terms: DealTerms, playerValue: number, u: number): Judgement {
  if (stance.clause > 0 && terms.fee >= stance.clause) return { verdict: 'accept', clausePaid: true, upfrontShort: false };
  if (stance.refuse !== null) return { verdict: 'reject', clausePaid: false, upfrontShort: false };
  const worth = packageWorth(stance, terms, playerValue);
  const upfrontShort = terms.fee < stance.opening * stance.minUpfront * 0.9;
  if (worth >= reserveOf(stance, u) && !upfrontShort) return { verdict: 'accept', clausePaid: false, upfrontShort };
  if (worth >= stance.opening * P.counterFloor) return { verdict: 'counter', clausePaid: false, upfrontShort };
  return { verdict: 'reject', clausePaid: false, upfrontShort };
}

/**
 * Satıcının karşı teklifi: hedef, açılış talebinden turlar ilerledikçe iner ama gizli sınırın altına inmez ve açılış talebini
 * aşmaz; peşinat satıcının istediği peşin payını karşılar (taksit ve bonus o kadar kısılır). Döndürülen paket, kabul sınırını açığa
 * vurmaz (hiçbir zaman altında değildir).
 */
export function counterTerms(stance: SellerStance, terms: DealTerms, playerValue: number, u: number, rounds: number): DealTerms {
  const cap = stance.opening;
  const reserve = reserveOf(stance, u);
  const target = Math.min(cap, Math.max(cap * (1 + P.counterSpread * u - P.counterStep * (rounds + 1)), reserve * 1.02));
  const out = { ...terms };
  const least = Math.ceil(target * stance.minUpfront);
  // Peşin pay yükselince paket açılış talebini aşmasın: önce taksit, sonra bonus kısılır.
  const over = () => least + packageWorth(stance, { ...out, fee: 0 }, playerValue) - cap;
  if (over() > 0 && out.later > 0) {
    out.later = Math.max(0, Math.floor(out.later - over() / (out.months <= 12 ? stance.laterWorth[0] : stance.laterWorth[1])));
    if (out.later === 0) out.months = 0;
  }
  if (over() > 0 && out.bonus > 0) out.bonus = Math.max(0, Math.floor(out.bonus - over() / T.bonusWorth));
  const extras = packageWorth(stance, { ...out, fee: 0 }, playerValue);
  // Okunur basamağa yuvarlanan peşinat ne açılış talebini aşar ne de kabul sınırının altında kalır.
  const want = Math.max(target - extras, least);
  let fee = roundMoney(want);
  if (fee < least || fee + extras < reserve) fee = roundMoneyUp(want);
  out.fee = Math.max(Math.min(fee, Math.max(least, Math.ceil(cap - extras))), terms.fee);
  return out;
}

/**
 * Teklif verildikten sonra yeni bir talip çıktıysa satıcının yükselen tutumu (söz, yeni talipler kadar aşılır); fiyat
 * yükselmediyse null. Verilen sözü karşılayan teklif bundan önce kabul edilmiştir (`offers.ts respondTransfer`).
 */
export function risenStance(state: GameState, player: Player, buyer: Club, offer: { id: number; ask?: number }): SellerStance | null {
  if (offer.ask === undefined) return null;
  const now = sellerStance(state, player, buyer, { offerId: offer.id, grow: true });
  return now !== null && now.refuse === null && now.opening > offer.ask ? now : null;
}

/** Gerekçelerin kayıt indeksleri (teklifte `why`); markup her talepte olduğu için yazılmaz. */
export function reasonCodes(stance: SellerStance, extra: readonly PriceReason[] = []): number[] {
  const keys = new Set<PriceReason>();
  for (const part of stance.parts) if (part.key !== 'markup') keys.add(part.key);
  for (const note of stance.notes) keys.add(note);
  for (const key of extra) keys.add(key);
  return [...keys].map((k) => PRICE_REASONS.indexOf(k)).filter((i) => i >= 0).sort((a, b) => a - b);
}

/** Okunur basamağa yukarı yuvarlama: artış aşağı yuvarlanıp `aiRaise`ın altında kalmasın. */
export function roundMoneyUp(amount: number): number {
  const r = roundMoney(amount);
  if (r >= amount) return r;
  let step = 1;
  while (amount / step >= 100) step *= 10;
  return r + (step / 2 >= 1 ? step / 2 : 1);
}

/**
 * YZ alıcının pazarlığı: ilk paketi satıcı kabul ederse o, etmezse aynı paketi bir kez `aiRaise` kadar artırır
 * (rastgele çekiliş yok); ödeyemiyorsa ya da yine kabul edilmezse null. YZ alıcı gizli sınırı bilmez, yalnız yanıtı görür.
 */
export function aiPackage(
  state: GameState, buyer: Club, stance: SellerStance, first: DealTerms, playerValue: number, u: number, cap = Infinity,
): DealTerms | null {
  if (judgeDeal(stance, first, playerValue, u).verdict === 'accept') return first;
  const raise = 1 + P.aiRaise;
  const better = { ...first, fee: roundMoneyUp(first.fee * raise), later: roundMoneyUp(first.later * raise) };
  // V4.1 / P1c: artırım alıcının ödemeye razı olduğu bedeli (`economy.ts willingToPay`, vadeli kısım ve satış payı bugünkü
  // değeriyle) aşamaz.
  if (better.fee + better.later * T.laterWorth[better.months <= 12 ? 0 : 1]! + sellOnValue(better.sellOn, playerValue, stance.resale) > cap) return null;
  if (!canPay(state, buyer, better) || judgeDeal(stance, better, playerValue, u).verdict !== 'accept') return null;
  return better;
}
