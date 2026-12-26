/** Transfer ve finans görünümleri. */

import { medicalOf, medicalPasses } from '../transfer/medical';
import { BALANCE } from '../balance';
import { debtLimit, debtPayment, expectedIncome, loanYear, wageBill, wageRatio } from '../finance/finance';
import { SHIFT_WEEKS, shiftLimits } from '../finance/budgetShift';
import { splitRepay } from '../finance/commands';
import { LONG_PLANS, longDebtCapped, longDebtDue, longDebtLoad, longDebtAhead, LONG_HORIZON, longDebtYear } from '../finance/longDebt';
import { penaltyStep, ratioForecast } from '../finance/penalty';
import { planBudget, planFee, userPlanBlock, type PlanBlock } from '../finance/restructure';
import { seatPrice } from '../finance/tickets';
import { sellNeeded } from '../finance/owner';
import { ledgerExpense, ledgerIncome } from '../finance/ledger';
import type { Club, ContractTerms, DealTerms, GameState, Offer, OwnerNote, Player, Sponsor, Talks, TransferRecord } from '../model/state';
import { careerGoal } from '../transfer/choice';
import { installmentTotals } from '../transfer/deal';
import { resaleRate, sellOnTable, type SellOnRow } from '../transfer/sellOn';
import { sellOnDues, sellOnLedger, sellOnWaived, type SellOnClauseView, type SellOnLedgerView } from './sellOn';
import { isWindowOpen, loansIn, ownerOf } from '../transfer/market';
import { nextWindowDay } from '../transfer/planned';
import { replacementReadiness } from '../transfer/readiness';
import { PRICE_REASONS, sellerStance, type PriceReason } from '../transfer/pricing';
import { findPlayer } from '../world/lookup';
import { clubRefById, dateView, fullName, joinName, playerRow, toOverall, type ClubRef, type DateView, type PlayerRow } from './common';
import { knownOf } from './fog';

const F = BALANCE.finance;

/** Gelen teklifte "yerine kim oynar": oyuncu giderse kadronun durumu (bkz. transfer/readiness.ts). */
export interface CoverView {
  /** Oyuncu en iyi 11'de mi, hangi mevkide ve o mevkideki genel puanı. */
  starter: boolean;
  pos: number;
  ovr: number;
  /** Yerine 11'e girecek oyuncu ve oynayacağı mevkideki genel puanı. */
  cover: { id: number; name: string; ovr: number } | null;
  /** En iyi 11'in toplam kaybı, genel puan cinsinden. */
  loss: number;
  /** Transfer döneminin kapanmasına kalan gün; kapalıysa −1. */
  daysLeft: number;
  /** Pazarda yedekten iyi seçenekler: serbest / satış listesinde (bütçeye sığan, vakit yeten). */
  free: number;
  listed: number;
  thin: boolean;
  /** 0 hazır, 1 riskli, 2 açıkta. */
  level: number;
}

export interface OfferView {
  id: number;
  player: number;
  playerName: string;
  /** Genel güç; az tanınan oyuncuda `ovr`–`ovrHi` aralığı (listelerdeki satırla aynı). */
  ovr: number;
  ovrHi: number;
  /** Karşı taraf: giden teklifte satıcı, gelen teklifte alıcı. */
  club: ClubRef | null;
  kind: Offer['kind'];
  terms: DealTerms;
  /** Karşı tarafın karşı teklifi (status = countered). */
  counter: DealTerms | null;
  /** Peşinat + taksit toplamı. */
  total: number;
  rounds: number;
  /** Önerilen / anlaşılan sözleşme ve süren görüşme. */
  contract: ContractTerms | null;
  talks: Talks | null;
  status: Offer['status'];
  date: DateView;
  /** Giden teklifte: oyuncunun maaş beklentisi bilinsin diye (anlaşma aşamasında). */
  value: number;
  /** Oyuncunun bu sezonki haftalık maaşı (kiralamada kimin ne ödeyeceği görünsün diye). */
  wage: number;
  /** Oyuncumuz "satılık değil" işaretli mi. */
  keep: boolean;
  /** Aynı oyuncuya talip olan diğer kulüpler (oyuncu paketler arasında seçer). Paketleri gösterilmez. */
  rivals: ClubRef[];
  /** Oyuncunun kariyer hedefi (0 kazanç, 1 forma süresi, 2 üst düzey kulüp); yeterince tanınmıyorsa −1. */
  goal: number;
  /** Gelen, yanıt bekleyen teklifte: oyuncu giderse yerine kim oynar. */
  cover: CoverView | null;
  /**
   * Sağlık kontrolü (bonservis ve kiralamada; gelen yanıt bekleyen teklifte alıcının, bedelde anlaşılmış giden teklifte
   * bizim muayenemiz): `result` 0 temiz, 1 şüpheli, 2 kaldı; `passes`: bugün imzaya gidilirse kontrol engel olur mu
   * (şüpheli sonuçta dönemin son günlerinde ikinci muayeneye vakit kalmaz). Muayene aşamasında değilse null.
   */
  medical: { result: number; passes: boolean } | null;
  /**
   * V4 fiyat modeli (giden bonservis teklifinde): satıcının açılış talebi ve gerekçe anahtarları (nakit
   * ihtiyacı, yedek yok, son gün, başka talip, oyuncu ayrılmak istiyor, doğrudan rakip…). Gizli kabul sınırı yoktur.
   * Süren teklifte bütün ekranlarla aynı rakamdır; gerekçeler satıcı yanıtlayınca gelir.
   */
  ask: number | null;
  why: PriceReason[];
  /**
   * Kullanıcının alımında şartlar uzlaşınca yapılan sağlık muayenesinin raporu (D10.2), karar bekliyorsa: `finding`
   * 1 hafif bulgu, 2 ciddi bulgu, 3 kaldı; `flags` MED_FLAG bitleri (1 sakat, 2 yakın geçmişte sakatlık, 4 sakatlığa yatkın görünüm,
   * 8 yaş yıpranması); `share` bedelin forma başı ödemeye çevrilecek payı (yüzde); `restructured` bu yol denendi.
   */
  report: { finding: number; flags: number; share: number; restructured: boolean } | null;
  /** Gelen bonservis teklifinde: bu bedelden eski kulübe gidecek satış payı (yoksa boş). */
  sellOnDue: SellOnClauseView[];
  /** Gelen bonservis teklifini satış payının sahibi yaptıysa ödenmeyecek payın yüzdesi (yoksa 0). */
  sellOnWaived: number;
  /** Gelen bonservis teklifinde: isteyeceğimiz payın alıcının gözündeki karşılığı (onar onar); diğerlerinde boş. */
  sellOnTable: SellOnRow[];
  /** Gelen bonservis teklifinde, dönem kapalıyken: kabul edilirse oyuncunun ayrılacağı gün (sıradaki dönemin ilk günü; para da o gün gelir). Yoksa null. */
  leaves: DateView | null;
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
  /** Mali ceza: bu dönem bonservisli ve kiralık alım kapalı (`finance/penalty.ts`). */
  banned: boolean;
  transferBudget: number;
  wageBudget: number;
  wageBill: number;
  outgoing: OfferView[];
  incoming: OfferView[];
  shortlist: PlayerRow[];
  /** Kiralık gönderdiğimiz oyuncular (satır, bulundukları kulüple). */
  loanedOut: PlayerRow[];
  loansIn: number;
  maxLoansIn: number;
  /** Bu sezonun bedelli ve kullanıcıyı ilgilendiren işlemleri, yeniden eskiye. */
  history: TransferRecordView[];
  /** Planlı geçişler (V4): anlaşıldı, katılış günü gelmedi. Önce kullanıcının kulübününkiler, sonra katılış gününe göre. */
  planned: PlannedMoveView[];
}

/**
 * Planlı geçişin üç ayrı günü vardır: anlaşma (`agreed`), kulübe katılış (`join`) ve oynama hakkı (`eligible`).
 * Oyuncu katılış gününe kadar eski kulübünün oyuncusudur; para ve sözleşme o gün işler.
 */
export interface PlannedMoveView {
  id: number;
  player: number;
  name: string;
  ovr: number;
  ovrHi: number;
  from: ClubRef | null;
  to: ClubRef;
  kind: 'transfer' | 'loan';
  agreed: DateView;
  join: DateView;
  eligible: DateView;
  /** Oynama hakkı katılıştan sonra başlıyor. */
  eligibleLater: boolean;
  /** Bedel; katılış günü piyasa değerinden hesaplanacaksa (kaynakta bedel yok) null. */
  fee: number | null;
  /** Gün ya da bedel kaynakta yok: tahmin. */
  est: boolean;
  /** 0 oyun içinde anlaşıldı, 1 gerçek takvimden. */
  origin: number;
  /** Kullanıcının kulübüne göre yön: 1 geliyor, 2 gidiyor, 0 ilgisiz. */
  side: number;
}

function coverView(state: GameState, offer: Offer): CoverView | null {
  const p = findPlayer(state, offer.player);
  const club = state.clubs[state.user.clubId]!;
  if (!p || p.clubId !== club.id || offer.status !== 'pending' || (offer.kind !== 'transfer' && offer.kind !== 'loan')) return null;
  const r = replacementReadiness(state, club, p);
  const cover = r.cover === null ? undefined : findPlayer(state, r.cover);
  return {
    starter: r.starter, pos: r.pos, ovr: toOverall(r.rating),
    cover: cover ? { id: cover.id, name: fullName(cover), ovr: toOverall(r.coverRating) } : null,
    loss: Math.round(r.loss / 2), daysLeft: r.daysLeft, free: r.free, listed: r.listed, thin: r.thin, level: r.level,
  };
}

/** Süren bonservis teklifinde satıcının bugünkü talebi: oyuncu ekranı ve transfer masasıyla aynı hesap; kapanan teklifte son yazılan. */
function offerAsk(state: GameState, p: Player, offer: Offer): number | null {
  const live = offer.kind === 'transfer' && offer.to !== null && offer.to === ownerOf(p) && (offer.status === 'pending' || offer.status === 'countered');
  if (offer.kind !== 'transfer') return null;
  return (live ? sellerStance(state, p, state.clubs[offer.from]!, { offerId: offer.id })?.opening : undefined) ?? offer.ask ?? null;
}

function offerView(state: GameState, offer: Offer, outgoing: boolean): OfferView | null {
  const p = findPlayer(state, offer.player);
  if (!p) return null;
  const row = playerRow(state, p);
  return {
    id: offer.id, player: p.id, playerName: joinName(p.first, p.last), ovr: row.ovr, ovrHi: row.ovrHi,
    club: clubRefById(state, outgoing ? offer.to : offer.from), kind: offer.kind, terms: { ...offer.terms },
    counter: offer.counter ? { ...offer.counter } : null, total: offer.terms.fee + offer.terms.later, rounds: offer.rounds,
    contract: offer.contract ? { ...offer.contract } : null,
    talks: offer.talks ? { ...offer.talks, ask: { ...offer.talks.ask } } : null,
    status: offer.status, date: dateView(offer.day), value: p.value, wage: p.contract?.wage ?? 0, keep: p.keep === true,
    rivals: outgoing ? offer.rivals.map((r) => clubRefById(state, r.club)).filter((c): c is ClubRef => c !== null) : [],
    goal: outgoing && knownOf(state, p) >= BALANCE.scouting.knownLeague ? careerGoal(state, p) : -1,
    cover: outgoing ? null : coverView(state, offer),
    ask: outgoing ? offerAsk(state, p, offer) : null,
    why: outgoing && offer.why ? offer.why.map((i) => PRICE_REASONS[i]).filter((k): k is PriceReason => k !== undefined) : [],
    medical:
      (offer.kind === 'transfer' || offer.kind === 'loan') && p.clubId !== null && (outgoing ? offer.status === 'agreed' : offer.status === 'pending')
        ? { result: medicalOf(state, p), passes: medicalPasses(state, p) }
        : null,
    report: outgoing && offer.med
      ? {
        finding: offer.med[0]!, flags: offer.med[1]!, restructured: offer.med[2] === 1,
        share: Math.round(BALANCE.transfer.medicalUser.restructure[Math.max(1, Math.min(3, offer.med[0]!)) - 1]! * 100),
      }
      : null,
    sellOnDue: outgoing || offer.kind !== 'transfer' ? [] : sellOnDues(state, p.id, state.user.clubId, offer.terms.fee + offer.terms.later, offer.from),
    sellOnWaived: outgoing || offer.kind !== 'transfer' ? 0 : sellOnWaived(state, p.id, state.user.clubId, offer.from),
    sellOnTable: outgoing || offer.kind !== 'transfer' ? [] : sellOnTable(p.value, resaleRate(state, p, state.clubs[state.user.clubId]!, state.clubs[offer.from]!)),
    leaves: outgoing || offer.kind !== 'transfer' || isWindowOpen(state) ? null : dateView(nextWindowDay(state)),
  };
}

export function offersView(state: GameState): OffersView {
  const user = state.user.clubId;
  const club = state.clubs[user]!;
  const outgoing: OfferView[] = [];
  const incoming: OfferView[] = [];
  for (let i = state.transfers.offers.length - 1; i >= 0; i--) {
    const offer = state.transfers.offers[i]!;
    if (offer.kind === 'renew') continue;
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
  const loanedOut: PlayerRow[] = [];
  for (const id of club.loanedOut) {
    const p = findPlayer(state, id);
    if (p) loanedOut.push(playerRow(state, p));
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
    banned: club.fin.ban > 0,
    transferBudget: club.fin.transferBudget,
    wageBudget: club.fin.wageBudget,
    wageBill: wageBill(state, club),
    outgoing,
    incoming,
    shortlist,
    loanedOut,
    loansIn: loansIn(state, club),
    maxLoansIn: BALANCE.transfer.loansIn,
    history,
    planned: plannedView(state),
  };
}

const PLANNED_SHOWN = 40;

function plannedView(state: GameState): PlannedMoveView[] {
  const user = state.user.clubId;
  const rows: PlannedMoveView[] = [];
  const moves = [...state.transfers.moves].sort((a, b) => {
    const mine = (m: typeof a) => (m.to === user || m.from === user ? 0 : 1);
    return mine(a) - mine(b) || a.join - b.join || a.id - b.id;
  });
  for (const m of moves) {
    if (rows.length >= PLANNED_SHOWN) break;
    const p = findPlayer(state, m.player);
    const to = clubRefById(state, m.to);
    if (!p || !to) continue;
    const row = playerRow(state, p);
    rows.push({
      id: m.id, player: p.id, name: joinName(p.first, p.last), ovr: row.ovr, ovrHi: row.ovrHi, from: clubRefById(state, m.from), to, kind: m.kind,
      agreed: dateView(m.agreed), join: dateView(m.join), eligible: dateView(m.eligible), eligibleLater: m.eligible > m.join,
      fee: m.feeAtJoin ? null : m.deal.fee + m.deal.later, est: m.est, origin: m.origin, side: m.to === user ? 1 : m.from === user ? 2 : 0,
    });
  }
  return rows;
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
  /** Kalan transfer taksitleri: ödenecek ve alınacak. */
  installmentsOwed: number;
  installmentsDue: number;
  /** Sonraki satış payları: bu sezon alınan ve ödenen, süren maddeler (bizim alacaklarımız ve borçlu olduklarımız). */
  sellOn: SellOnLedgerView;
  /**
   * Net konum: kasa − kredi borcu − uzun vadeli borç − ödenecek taksitler + alınacak taksitler. Mali denge kasanın tek başına
   * bugünkü (ya da sezon başındaki) tutarından değil bundan okunur; sahibin kararı da taksitleri hesaba katar.
   */
  netPosition: number;
  /** Bilet: fiyat düzeyi 0..4, her düzeyin koltuk fiyatı, bu sezonun kombine sayısı ve kapasite. */
  ticket: number;
  ticketPrices: number[];
  seasonTickets: number;
  stadium: number;
  sponsor: Sponsor;
  /** Gelecek sezon için bekleyen teklifler; tek kaldıysa seçim yapılmıştır. */
  sponsorOffers: Sponsor[];
  /** Kredi: anapara, sınır, bu ayın faizi ve zorunlu anapara ödemesi, yıllık oranlar (%). */
  debt: number;
  debtLimit: number;
  debtInterest: number;
  debtPrincipal: number;
  debtRate: number;
  /**
   * Uzun vadeli (yapılandırılmış) borç: kalan tutar, bu ayın faizi ve anaparası, ödeme gelir sınırına takıldığı için borca
   * eklenen faiz, önümüzdeki on iki ayın toplam ödemesi (faizi ve anaparası ayrıca), yıllık faiz (%) ve yıllık ödemenin gelire oranla üst sınırı (%).
   * `longCapped`: ödeme gelir sınırındaysa azalmaya başlayacağı borç tutarı, değilse 0.
   */
  longDebt: number;
  longInterest: number;
  longPrincipal: number;
  longAdded: number;
  longYear: number;
  longYearInterest: number;
  longYearPrincipal: number;
  longRate: number;
  longCap: number;
  longCapped: number;
  /** Uzun vadeli borcun ödeme planları (0 olağan, 1 uzun, 2 kısa vade); borç yoksa boş. */
  plans: LongPlanView[];
  overdraftRate: number;
  /**
   * Transfer bütçesini maaşa kaydırma: haftalık maaşın transfer bütçesindeki karşılığı (hafta), bu sezon kaydırılmış haftalık tutar,
   * iki yönde kaydırılabilecek en büyük transfer bütçesi tutarı ve bütçelerin mali baskıyla dondurulup dondurulmadığı.
   */
  shift: { weeks: number; moved: number; covered: number; toWage: number; toTransfer: number; frozen: boolean };
  /** Aylık kapanışlar, eskiden yeniye. */
  months: { date: DateView; balance: number; income: number; expense: number }[];
  /** Bu sezonun maaş / işletme geliri oranı (%), kural sınırı (%) ve geçen sezonun ihlali. */
  wageRatio: number;
  wageRule: number;
  warned: boolean;
  penalty: PenaltyView;
  /** A6: kulüp sahibinin tutumu (0 temkinli, 1 dengeli, 2 yatırımcı), mali durum (0 sağlam, 1 baskı, 2 kriz). */
  owner: number;
  stress: number;
  /** Zorunlu satış hedefi ve bu sezon kalan kısmı. */
  mustSell: number;
  sellLeft: number;
  /** Bu sezonun ve geçen sezonun kıta kupası geliri; geçen sezondan korunan satış kazancı. */
  euro: number;
  prevEuro: number;
  reinvest: number;
  /** Sahibin son sezon devrindeki kararı ve gerekçe kodları (bkz. finance/owner.ts OWNER_REASON). */
  ownerNote: OwnerNote | null;
}

/** Uzun vadeli borcun bir ödeme planı ve bugün o plana geçmenin sonucu. */
export interface LongPlanView {
  plan: number;
  current: boolean;
  /** Yıllık faiz (%), önümüzdeki ayın ve on iki ayın ödemesi. */
  rate: number;
  monthly: number;
  year: number;
  /** Bugünkü gelirle `horizon` yılda ödenecek toplam, bunun faizi ve o gün kalan borç. */
  horizon: number;
  total: number;
  interest: number;
  left: number;
  /** Bankaya peşin ödenecek masraf, bu sezonun transfer bütçesinden düşecek tutar ve geçişin engeli. */
  fee: number;
  budget: number;
  block: PlanBlock | null;
}

/** Mali ceza durumu (bkz. `finance/penalty.ts`). */
export interface PenaltyView {
  /** Üst üste aşılan sezon sayısı, süren transfer yasağı (dönem) ve bu sezona eksi başlanan puan. */
  breach: number;
  ban: number;
  points: number;
  /** Bu sezon da aşılırsa gelecek basamak (1 uyarı, 2 yasak, 3 yasak ve puan). */
  next: number;
  /** Sezon sonu maaş/gelir tahmini (%) ve sınırda bitmek için haftalık maaşın ne kadar inmesi gerektiği (aşım beklenmiyorsa 0). */
  forecast: number;
  cut: number;
}

function planRows(state: GameState, club: Club, expected: number): LongPlanView[] {
  const debt = club.fin.longDebt;
  if (debt <= 0) return [];
  return LONG_PLANS.map((p, plan) => {
    const due = longDebtDue(debt, expected, plan);
    const ahead = longDebtAhead(debt, expected, plan);
    const current = club.fin.longPlan === plan;
    return {
      plan, current, rate: Math.round(p.rate * 1000) / 10, monthly: due.interest + due.principal, year: longDebtLoad(debt, expected, plan),
      horizon: LONG_HORIZON, total: ahead.interest + ahead.principal, interest: ahead.interest, left: ahead.left, fee: current ? 0 : planFee(club), budget: planBudget(state, club, plan), block: current ? null : userPlanBlock(state, club, plan),
    };
  });
}

export interface DebtPreview {
  /** Ödemenin krediye ve uzun vadeli borca giden kısmı. */
  loan: number;
  long: number;
  /** Önümüzdeki on iki ayın toplam borç ödemesi (kredi + uzun vadeli borç): bugünkü durumda ve bu ödemeden sonra. */
  before: number;
  after: number;
}

/** Erken ödemenin yıllık ödemeye etkisi (`finance/commands.ts repayLoan` ile aynı dağılım). */
export function debtPreview(state: GameState, amount: number, target: number): DebtPreview {
  const club = state.clubs[state.user.clubId]!;
  const { debt, longDebt, longPlan } = club.fin;
  const { loan, long } = splitRepay(club, Math.max(0, amount), target);
  const expected = expectedIncome(state, club);
  const limit = debtLimit(state, club);
  const year = (a: number, b: number) => loanYear(a, limit) + longDebtLoad(b, expected, longPlan);
  return { loan, long, before: year(debt, longDebt), after: year(debt - loan, longDebt - long) };
}

export function financeView(state: GameState): FinanceView {
  const club = state.clubs[state.user.clubId]!;
  const fin = club.fin;
  const installments = installmentTotals(state, club.id);
  const expected = expectedIncome(state, club);
  const due = debtPayment(state, club);
  const long = longDebtDue(fin.longDebt, expected, fin.longPlan);
  const year = longDebtYear(fin.longDebt, expected, fin.longPlan);
  const plan = LONG_PLANS[fin.longPlan]!;
  const forecast = ratioForecast(state, club);
  const shift = shiftLimits(state, club);
  return {
    balance: fin.balance,
    transferBudget: fin.transferBudget,
    wageBudget: fin.wageBudget,
    wageBill: wageBill(state, club),
    expected,
    ledger: [...fin.ledger],
    prev: [...fin.prev],
    income: ledgerIncome(fin.ledger),
    expense: ledgerExpense(fin.ledger),
    prevIncome: ledgerIncome(fin.prev),
    prevExpense: ledgerExpense(fin.prev),
    installmentsOwed: installments.owed,
    installmentsDue: installments.due,
    sellOn: sellOnLedger(state),
    netPosition: Math.round(fin.balance - fin.debt - fin.longDebt - installments.owed + installments.due),
    ticket: fin.ticket,
    ticketPrices: F.ticketPrice.map((_, level) => Math.round(seatPrice(state, { ...club, fin: { ...fin, ticket: level } }, expected))),
    seasonTickets: fin.seasonTickets,
    stadium: club.stadium,
    sponsor: { ...fin.sponsor },
    sponsorOffers: fin.sponsorOffers.map((offer) => ({ ...offer })),
    debt: fin.debt,
    debtLimit: debtLimit(state, club),
    debtInterest: due.interest,
    debtPrincipal: due.principal,
    debtRate: Math.round(F.debtRate * 100),
    longDebt: fin.longDebt,
    longInterest: long.interest,
    longPrincipal: long.principal,
    longAdded: long.added,
    longYear: year.interest + year.principal,
    longYearInterest: year.interest,
    longYearPrincipal: year.principal,
    // Faiz yarım puanlı olabilir: bir ondalıkla.
    longRate: Math.round(plan.rate * 1000) / 10,
    longCap: Math.round(plan.cap * 1000) / 10,
    longCapped: longDebtCapped(fin.longDebt, expected, fin.longPlan),
    plans: planRows(state, club, expected),
    overdraftRate: Math.round(F.overdraftRate * 100),
    shift: {
      weeks: SHIFT_WEEKS, moved: fin.wageShift, covered: fin.shiftCovered, toWage: shift.toWage * SHIFT_WEEKS, toTransfer: shift.toTransfer * SHIFT_WEEKS, frozen: shift.frozen,
    },
    // Kapanış ay başında yazılır; gösterilen tarih kapanan dönemin son günüdür.
    months: fin.months.map((m) => ({ date: dateView(m.day - 1), balance: m.balance, income: m.income, expense: m.expense })),
    wageRatio: Math.round(wageRatio(fin.ledger) * 100),
    wageRule: Math.round(F.wageRule * 100),
    warned: fin.warned,
    penalty: {
      breach: fin.breach, ban: fin.ban, points: fin.points, next: penaltyStep(fin.breach + 1, 0), forecast: Math.round(forecast.ratio * 100), cut: forecast.cut,
    },
    owner: fin.owner,
    stress: fin.stress,
    mustSell: fin.mustSell,
    sellLeft: sellNeeded(club),
    euro: fin.euro,
    prevEuro: fin.prevEuro,
    reinvest: fin.reinvest,
    ownerNote: fin.ownerNote ? { ...fin.ownerNote, reasons: [...fin.ownerNote.reasons] } : null,
  };
}
