/**
 * Kulüp sahibi ve mali durum. Sezon sonunda sahip kasaya müdahale eder: tavanı aşan parayı (satış kazancı hariç)
 * tutumuna göre çeker (uzun vadeli borç varken cebine koymaz, borca yatırır), tabanın altındaki açığı tutumuna göre kapatır; kapatmadığı kısım banka kredisine, kredi
 * sınırı da yetmezse eksi kasaya kalır. Müdahaleden sonra kulübün mali durumu (sağlam / baskı / kriz) belirlenir:
 * baskıda maaş bütçesi bugünkü yükte donar ve transfer bütçesi kısılır, krizde kulüp satış yapmak zorundadır.
 * Her karar gerekçe kodlarıyla `club.fin.ownerNote`'a yazılır (finans ekranı bunları gösterir).
 */

import { BALANCE } from '../balance';
import { stableUnit } from '../core/rng';
import type { Club, GameState, OwnerNote } from '../model/state';
import { roundMoney } from '../player/value';
import { annualIncome } from './income';
import { earn, L, spend } from './ledger';
import { longDebtYear } from './longDebt';
import { packNation } from '../world/pack';
import { installmentTotals } from '../transfer/deal';
import { addInboxItem } from '../sim/inbox';

const F = BALANCE.finance;

/** Sahibin kararının gerekçe kodları (sıra kayıt biçiminin parçasıdır; yalnızca sona eklenir). */
export const OWNER_REASON = {
  /** Kasa tavanı aştı, fazlanın bir kısmı çekildi. */
  surplus: 0,
  /** Sezonun net satış kazancı kasada bırakıldı. */
  salesKept: 1,
  /** Açık sahibin cebinden kapatıldı. */
  covered: 2,
  /** Açığın kalanı krediye çevrildi. */
  loan: 3,
  /** Kredi sınırı doldu: kulüp eksi kasayla sezona giriyor. */
  noCredit: 4,
  /** Maaş / gelir oranı kural sınırını aştı. */
  wageRule: 5,
  /** Borç kredi sınırına yaklaştı. */
  debt: 6,
  /** Kıta kupası geliri maaş bütçesine katıldı. */
  euro: 7,
  /** Kriz: bu sezon satış zorunlu. */
  mustSell: 8,
  /** Kasa tavan ile taban arasında: müdahale yok. */
  none: 9,
  /**
   * Karar yalnızca kasaya bakılarak verilmedi: gelecek sezonlara kalan transfer taksitleri (ödenecek ve alınacak)
   * hesaba katıldı (bkz. `settleOwner`).
   */
  obligations: 10,
  /** Düzenli gelir, maaş + işletme + tesis + faiz giderini karşılamıyor ve kasa bir sezonluk açığı taşımıyor (V4.1 / EKONOMI). */
  deficit: 11,
  /** Fazla çekilmedi, kulübün uzun vadeli borcuna yatırıldı. */
  longDebt: 12,
} as const;

/**
 * Kulüp bu devirde alt lige düştü mü (aynı ülkenin bir alt kademesi)? Son sezon satırının yarışması ile bugünkü yarışma
 * karşılaştırılır; küme değişimi devirde, sahibin kararından önce uygulanmıştır.
 */
export function relegatedNow(state: GameState, club: Club): boolean {
  const last = club.history[club.history.length - 1];
  const before = last ? state.comps[last.comp] : undefined;
  const now = state.comps[club.comp];
  return !!before && !!now && before.nation === now.nation && now.tier > before.tier;
}

/** Kulüp sahibinin tutumu (0 temkinli, 1 dengeli, 2 yatırımcı); kariyer tohumu ve kulüpten türer. */
export function ownerKind(seed: string, nation: number, clubId: number): number {
  const u = stableUnit(seed, 'owner', nation, clubId);
  return u < F.ownerMix[0]! ? 0 : u < F.ownerMix[1]! ? 1 : 2;
}

function income(state: GameState, club: Club): number {
  return annualIncome(club.rep, packNation(state, club.nation).wealth);
}

/** Kıta kupası geliri: ödül kalemine yazılır ve ayrıca sayılır (ertesi sezonun maaş bütçesine katılır). */
export function earnEuro(club: Club, amount: number): void {
  earn(club, L.prize, amount);
  club.fin.euro += amount;
}

/** Krizdeki kulübün bu sezon hâlâ satıştan toplaması gereken tutar (yoksa 0). */
export function sellNeeded(club: Club): number {
  if (club.fin.mustSell <= 0) return 0;
  return Math.max(0, club.fin.mustSell - (club.fin.ledger[L.sales] ?? 0));
}

/**
 * Sezon sonu (defter kapanmadan önce): sahibin müdahalesi ve kulübün yeni mali durumu. `debtLimit` kulübün
 * kredi sınırıdır; `ratio` sezonun maaş / işletme geliri oranı.
 *
 * Sahip kasanın yalnızca bugünkü tutarına bakmaz: gelecek sezonlara kalan transfer taksitleri de hesaptadır.
 * Çekilebilecek fazla, ödenecek taksitler düşüldükten sonra kalan nakittir (alınacak taksit henüz kasada olmadığı
 * için çekilmez). Açık ve mali durum ise net konumla (kasa − ödenecek + alınacak taksit) değerlendirilir: taksitle
 * satış yapmış kulüp kasası geçici düşük diye krize girmez, taksitle alım yapmış kulübün dolu kasası da sağlam
 * sayılmaz.
 */
export function settleOwner(state: GameState, club: Club, debtLimit: number, ratio: number): OwnerNote {
  const fin = club.fin;
  const e = income(state, club);
  // V4.1 / EKONOMI: alt lige düşen kulübün beklenen geliri devirde birkaç kat küçülür (itibar alt ligin tavanına iner); tavan
  // yeni küçük gelire göre hesaplanırsa sahip, kulübün düşme sezonunu karşılayacak kasayı tam o anda çeker (ölçüm: 106 milyonluk
  // kasadan 59 milyon, maaş/gelir 1,7'ye çıkacak kulüpten). Düşen kulüpte tavan, bitmiş sezonun gerçekleşen düzenli gelirine
  // (kıta kupası hariç) göre de en az o kadar yüksektir; açığı kapatma tabanı değişmez.
  const ended = (fin.ledger[L.tickets] ?? 0) + (fin.ledger[L.tv] ?? 0) + (fin.ledger[L.sponsor] ?? 0) + (fin.ledger[L.prize] ?? 0) - fin.euro;
  const cap = (relegatedNow(state, club) ? Math.max(e, ended) : e) * F.ownerCap;
  const floor = e * F.ownerFloor;
  const sales = fin.ledger[L.sales] ?? 0;
  const purchases = fin.ledger[L.purchases] ?? 0;
  const { owed, due } = installmentTotals(state, club.id);
  const note: OwnerNote = {
    season: state.season, before: Math.round(fin.balance), cap: Math.round(cap), floor: Math.round(floor),
    take: 0, kept: 0, repaid: 0, give: 0, loan: 0, sales, purchases, euro: fin.euro, wageRatio: Math.round(ratio * 100), reasons: [],
    owed, due,
  };
  const kind = Math.max(0, Math.min(2, fin.owner));
  fin.reinvest = 0;
  const free = fin.balance - owed;
  const net = free + due;
  if (owed > 0 || due > 0) note.reasons.push(OWNER_REASON.obligations);
  if (free > cap) {
    const excess = free - cap;
    // Başarılı satışın kazancı kasada kalır: sahip yalnızca satış dışı birikimden pay çeker.
    const kept = Math.min(excess, Math.max(0, sales - purchases) * F.ownerKeepSales);
    const surplus = Math.round((excess - kept) * F.ownerTake[kind]!);
    // Kulübün uzun vadeli borcu varken sahip fazlayı cebine koymaz, önce borcu kapatır: kasadan çıkan tutar aynıdır.
    const repaid = Math.min(surplus, fin.longDebt);
    if (repaid > 0) {
      fin.longDebt -= repaid;
      spend(club, L.principal, repaid);
      note.repaid = repaid;
      note.reasons.push(OWNER_REASON.longDebt);
    }
    const take = surplus - repaid;
    if (take > 0) {
      spend(club, L.otherOut, take);
      note.take = take;
      note.reasons.push(OWNER_REASON.surplus);
    }
    if (kept > 0) {
      note.kept = Math.round(kept);
      fin.reinvest = note.kept;
      note.reasons.push(OWNER_REASON.salesKept);
    }
  } else if (net < floor) {
    const deficit = floor - net;
    const give = Math.round(deficit * F.ownerGive[kind]!);
    if (give > 0) {
      earn(club, L.otherIn, give);
      note.give = give;
      note.reasons.push(OWNER_REASON.covered);
    }
    const rest = deficit - give;
    const room = Math.max(0, debtLimit - fin.debt);
    const loan = Math.round(Math.min(rest, room));
    if (loan > 0) {
      fin.debt += loan;
      earn(club, L.loan, loan);
      note.loan = loan;
      note.reasons.push(OWNER_REASON.loan);
    }
    if (rest - loan > 1) note.reasons.push(OWNER_REASON.noCredit);
  } else note.reasons.push(OWNER_REASON.none);

  // Mali durum.
  const debtShare = debtLimit > 0 ? fin.debt / debtLimit : 0;
  const overRule = ratio > F.wageRule;
  let stress = 0;
  if (overRule || debtShare > F.stressDebt[0]!) stress = 1;
  if (fin.balance - owed + due < floor || (overRule && debtShare > F.stressDebt[1]!)) stress = 2;
  // V4.1 / EKONOMI: sezonun düzenli geliri maaş, işletme, tesis bakımı ve faizi karşılamıyorsa (alım-satım hariç) kasa, bu
  // açık bir sezon daha sürerse nereye varır? Bugünkü net konuma sezonun açığı eklenir: eksiye inecekse mali baskı, sahibin
  // tabanının altına inecekse kriz bir sezon önceden ilan edilir (eskiden yalnız bugünkü konuma bakılırdı: kulüp açığı
  // finanse ederek eksi kasaya yıllarca inebilirdi). Para eklenmez; yalnız bütçe kısıtı ve zorunlu satış erken devreye girer.
  const l = fin.ledger;
  const operating = (l[L.tickets] ?? 0) + (l[L.tv] ?? 0) + (l[L.sponsor] ?? 0) + (l[L.prize] ?? 0)
    - (l[L.wages] ?? 0) - (l[L.operations] ?? 0) - (l[L.facilities] ?? 0) - (l[L.interest] ?? 0) - (l[L.agent] ?? 0)
    // Uzun vadeli borcun anaparası gelecek yılın planından alınır (faizi yukarıdaki kalemdedir). Defterdeki anapara kalemi
    // toplanmaz: erken ödemeyi ve sahibin yatırdığını da içerir, bunlar gelecek sezon yinelenmez.
    - longDebtYear(fin.longDebt, e, fin.longPlan).principal;
  let deficitFlag = false;
  if (operating < 0) {
    const projected = fin.balance - owed + due + operating;
    if (projected < floor) {
      stress = 2;
      deficitFlag = true;
    } else if (projected < 0 && stress < 1) {
      stress = 1;
      deficitFlag = true;
    }
  }
  fin.stress = stress;
  if (deficitFlag) note.reasons.push(OWNER_REASON.deficit);
  if (overRule) note.reasons.push(OWNER_REASON.wageRule);
  if (debtShare > F.stressDebt[0]!) note.reasons.push(OWNER_REASON.debt);
  if (fin.euro > 0) note.reasons.push(OWNER_REASON.euro);
  fin.mustSell = stress === 2 ? roundMoney(Math.max(0, owed - due - fin.balance) + e * F.crisisSell) : 0;
  if (fin.mustSell > 0) note.reasons.push(OWNER_REASON.mustSell);
  fin.ownerNote = note;
  return note;
}

/** Sezon devrinde kullanıcıya sahibin kararı ve kulübün mali durumu (yalnızca bir şey olduysa). */
export function ownerInbox(state: GameState): void {
  const fin = state.clubs[state.user.clubId]!.fin;
  const note = fin.ownerNote;
  if (!note || note.season !== state.season) return;
  const link = { t: 'finance', id: 0 } as const;
  // Her ileti yalnız olan şeyi söyler: çekilen ya da kasada kalan tutar 0 ise o cümle kurulmaz.
  if (note.take > 0 && note.kept > 0) addInboxItem(state, 'inbox.ownerTook', { take: note.take, kept: note.kept }, link);
  else if (note.take > 0) addInboxItem(state, 'inbox.ownerDrew', { take: note.take }, link);
  else if (note.kept > 0) addInboxItem(state, 'inbox.ownerKept', { kept: note.kept }, link);
  if (note.repaid > 0) addInboxItem(state, 'inbox.ownerRepaid', { amount: note.repaid }, link);
  if (note.give > 0 || note.loan > 0) addInboxItem(state, 'inbox.ownerCovered', { give: note.give, loan: note.loan }, link);
  if (fin.stress === 2) addInboxItem(state, 'inbox.finCrisis', { amount: fin.mustSell }, link);
  else if (fin.stress === 1) addInboxItem(state, 'inbox.finPressure', {}, link);
}
