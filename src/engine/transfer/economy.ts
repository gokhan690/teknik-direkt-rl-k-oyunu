/**
 * Transfer ekonomisi (V4.1 / T1): YZ kulübünün harcama tavanı, kimliğin yavaş kayması ve hafif kıta kulüplerinin bedelli
 * dış takviyesi.
 *
 * Harcama tavanı sabit bir bonservis sınırı değildir; kulübün beklenen gelirinden, son üç sezonun net satışından, mali
 * durumundan ve kimliğinden çıkar:
 *
 *   tavan = gelir × kimlik payı + net satış × yeniden yatırım payı  (net alıcıda: − net alım × geri ödeme payı)
 *           × altyapı kulübü çarpanı × mali baskı çarpanı (krizde 0)
 *
 * Sezon devrinde YZ kulübünün transfer bütçesi tavana indirilir (tavan bütçeyi yükseltmez: kasa ve gelir sınırı
 * `finance.ts setBudgets` içinde kalır). Sezon içindeki satışın bütçeye dönen payı kimliğe göredir (`saleReinvest`).
 * Tek bir alım tavanın `single` payını aşamaz: geliştir-sat kulübü gelirinin üçte birini tek oyuncuya veremez.
 * Küme tehlikesi geçici önceliktir: o kulüp gelirinin `surviveExtra` payı kadar ek harcayabilir (kasayla sınırlı).
 *
 * Bonservis dünya içinde el değiştirir (alıcının gideri satıcının geliri); dünya dışına ödenen bonservis yok olur, dünya
 * dışından para gelmez. Hafif kulübün dış takviyesi bedellidir ve kayda geçer (köken, bedel, maaş).
 */

import { BALANCE as BALANCE_i } from '../balance';
import { deriveRng as deriveRng_i } from '../core/rng';
import { expectedIncome as expectedIncome_i, wageBill as wageBill_i } from '../finance/finance';
import { L as L_i } from '../finance/ledger';
import type { Club, GameState, Player } from '../model/state';
import { createPlayer as createPlayer_i } from '../player/generate';
import { lightShiftCa as lightShiftCa_i } from '../player/levelStep';
import { pushDeal as pushDeal_i } from '../player/deals';
import { roundMoney as roundMoney_i, valueOf as valueOf_i } from '../player/value';
import { clubLevel as clubLevel_i, YOUTH_POSITIONS as YOUTH_POSITIONS_i } from '../youth/u19';
import { addPlayer as addPlayer_i, squadOf as squadOf_i } from '../world/lookup';
import { pickName as pickName_i } from '../world/names';
import { packNation as packNation_i } from '../world/pack';
import { makeContract as makeContract_i, standardTerms as standardTerms_i } from './contract';
import { withRelClause as withRelClause_i } from './relClause';
import { termsCost as termsCost_i } from './contractCost';
import { PAY as PAY_i, payClub as payClub_i } from './deal';
import { identOf as identOf_i, isAcademyClub as isAcademyClub_i, noteLightSigning as noteLightSigning_i, TRANSFER_ID as TRANSFER_ID_i } from './identity';
import { POLICY as POLICY_i, type Policy } from './policy';
import { noteWhy as noteWhy_i, WHY as WHY_i } from './squadPlan';
import { GROUP_MIN as GROUP_MIN_i, groupCounts as groupCounts_i, groupOf as groupOf_i } from '../player/groups';
import { ageOn as ageOn_i } from '../core/gameDate';
import { releasePlayer as releasePlayer_i } from './market';
import { isPlanned as isPlanned_i } from './planned';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const deriveRng = deriveRng_i;
const expectedIncome = expectedIncome_i;
const wageBill = wageBill_i;
const L = L_i;
const createPlayer = createPlayer_i;
const lightShiftCa = lightShiftCa_i;
const pushDeal = pushDeal_i;
const roundMoney = roundMoney_i;
const valueOf = valueOf_i;
const clubLevel = clubLevel_i;
const YOUTH_POSITIONS = YOUTH_POSITIONS_i;
const addPlayer = addPlayer_i;
const squadOf = squadOf_i;
const pickName = pickName_i;
const packNation = packNation_i;
const makeContract = makeContract_i;
const withRelClause = withRelClause_i;
const standardTerms = standardTerms_i;
const termsCost = termsCost_i;
const PAY = PAY_i;
const payClub = payClub_i;
const identOf = identOf_i;
const isAcademyClub = isAcademyClub_i;
const noteLightSigning = noteLightSigning_i;
const TRANSFER_ID = TRANSFER_ID_i;
const POLICY = POLICY_i;
const noteWhy = noteWhy_i;
const WHY = WHY_i;
const GROUP_MIN = GROUP_MIN_i;
const groupCounts = groupCounts_i;
const groupOf = groupOf_i;
const ageOn = ageOn_i;
const releasePlayer = releasePlayer_i;
const isPlanned = isPlanned_i;

const CI = BALANCE.clubIdent;
const F = BALANCE.finance;
const W = BALANCE.world;
const Y = BALANCE.youth;

/** Tamamlanmış sezonların [satış, alım] geçmişi (en yeni başta, en çok üç sezon). */
export function tradeOf(club: Club): readonly number[] {
  return club.trade ?? [];
}

/** Sezon devrinde, defter kapanmadan: biten sezonun bonservis satışı ve alımı geçmişin başına eklenir. */
export function noteSeasonTrade(club: Club): void {
  const rows = club.trade ?? [];
  club.trade = [club.fin.ledger[L.sales] ?? 0, club.fin.ledger[L.purchases] ?? 0, ...rows].slice(0, 6);
}

/** Son üç tamamlanmış sezonun net satışı (satış − alım); `current` verilirse bu sezonun defteri de eklenir. */
export function netSales(club: Club, current = false): number {
  const rows = tradeOf(club);
  let net = 0;
  for (let i = 0; i + 1 < rows.length; i += 2) net += rows[i]! - rows[i + 1]!;
  if (current) net += (club.fin.ledger[L.sales] ?? 0) - (club.fin.ledger[L.purchases] ?? 0);
  return net;
}

/**
 * Kulübün sezonluk bonservis tavanı (yukarıdaki formül). `current`: bu sezonun satış ve alımı da net satışa katılır
 * (sezon içinde tek alım sınırı için; sezon devrinde defter boştur).
 */
export function spendCeiling(state: GameState, club: Club, current = false): number {
  const kind = identOf(club).transfer;
  const income = expectedIncome(state, club);
  const net = netSales(club, current);
  let cap = income * CI.incomeShare[kind]! + (net >= 0 ? net * CI.netReinvest[kind]! : net * CI.netPayback[kind]!);
  if (isAcademyClub(club)) cap *= CI.academyShare;
  cap *= F.stressBudget[club.fin.stress]!;
  return Math.max(0, roundMoney(cap));
}

/**
 * Tek alımın üst sınırı (toplam bedel, peşin + taksit): tavanın (bu sezonun net satışı dahil) ya da yönetimin verdiği
 * bugünkü transfer bütçesinin büyüğünün kimlik payı. Küme tehlikesinde geçici ek pay eklenir.
 */
export function singleCeiling(state: GameState, club: Club, policy: Policy | null = null): number {
  const room = Math.max(spendCeiling(state, club, true), club.fin.transferBudget);
  const base = room * CI.single[identOf(club).transfer]!;
  return roundMoney(base + (policy === POLICY.survive ? surviveExtra(state, club) : 0));
}

/** Alıcının aciliyeti (V4.1 / P1c): mevkide sayıca eksik, şampiyonluk/kümede kalma hedefi, dönemin son günleri. */
export interface BuyUrgency {
  shortage: boolean;
  policy: Policy;
  deadline: boolean;
}

/**
 * YZ alıcının bir oyuncuya ödemeye razı olduğu en yüksek toplam bedel (V4.1 / P1c). Alıcı
 * beklenen gelirinin `shareCap` payına kadar her bedele razıdır (olağan pazarlık, satıcının tutumu belirler); bedel bunu
 * aşıyorsa en çok oyuncunun değeri × (1 + aciliyet payı) öder: gelirinin büyük payını tutan oyuncuya değerinin ancak
 * mevki eksiği, hedef ya da son gün kadar üstünü verir. Toplam bedel gelirin `hardCap` payını hiç aşmaz. Satıcının
 * kabul sınırı bunun üstündeyse anlaşma olmaz (oyuncu kalır; huzursuzlanınca ya da sözleşmesi azalınca ucuzlar).
 * Serbest kalma bedeli bu sınırı aşmaz. Kapalıysa (yalnız ölçüm) sınır yoktur.
 */
export function willingToPay(state: GameState, club: Club, player: Player, urgency: BuyUrgency): number {
  const WP = BALANCE.willing;
  if (!WP.on) return Infinity;
  const value = Math.max(0, player.value);
  let premium = 0;
  if (urgency.shortage) premium += WP.shortage;
  if (urgency.policy === POLICY.win || urgency.policy === POLICY.survive) premium += WP.win;
  if (urgency.deadline) premium += WP.deadline;
  // Gelirin `shareCap` payına kadar olağan pazarlık serbesttir (sınır bağlamaz); bunu aşan bedel ancak değer × aciliyet payı.
  // Toplam bedel (taksitli de olsa) hiçbir durumda gelirin `hardCap` payını aşmaz: değeri bunun üstündeki oyuncuyu bu kulüp
  // alamaz (ödeme gücü sınırı; olağan alımlarda bağlamaz).
  const income = expectedIncome(state, club);
  // V4.1 / T3 (üst uç gerçekçiliği): (a) olağan pazarlık bandı da değerin `askCap` katıyla sınırlıdır: zengin kulübün gelir
  // payı (`shareCap` × gelir yüzlerce milyon) değeri çok altında bir oyuncuya iki katını ödemeyi haklı kılmaz (alıcı değerin
  // piyasa tahminini bilir); (b) aciliyet payı, oyuncunun değeri gelirin büyük bir parçasıysa söner: kasasının çeyreğini
  // tek oyuncuya yatıran kulüp son gün ya da mevki sıkıntısı yüzünden ek ödeyemez (`premiumFrom` payına kadar tam, `premiumTo`
  // payında sıfır). Toplam yine gelirin `hardCap` payını aşmaz.
  const share = income > 0 ? value / income : 1;
  const fade = Math.max(0, Math.min(1, (WP.premiumTo - share) / (WP.premiumTo - WP.premiumFrom)));
  const haggle = Math.min(income * WP.shareCap, value * WP.askCap);
  return roundMoney(Math.min(income * WP.hardCap, Math.max(haggle, value * (1 + premium * fade))));
}

/** Küme tehlikesindeki kulübün bütçesine eklenebilecek geçici ek harcama (kasayla sınırlı). */
export function surviveExtra(state: GameState, club: Club): number {
  if (club.fin.stress >= 2) return 0;
  return roundMoney(Math.min(Math.max(0, club.fin.balance - club.fin.transferBudget), expectedIncome(state, club) * CI.surviveExtra));
}

/** Sezon devrinde (bütçeler kurulduktan sonra) YZ kulüplerinin transfer bütçesi kimlik tavanına iner. */
export function applyCeilings(state: GameState): void {
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) continue;
    club.fin.transferBudget = Math.min(club.fin.transferBudget, spendCeiling(state, club));
  }
}

/**
 * Kimliğin yavaş kayması (C8.1), sezon devrinde, mali durum belirlendikten sonra. Her kulübün kendi akışı vardır
 * (`kimlik-kayma`); bir kulübün kayması başka kulübün çekilişini kaydırmaz. Kullanıcının kulübü kaymaz.
 */
export function driftIdentities(state: GameState): number {
  let moved = 0;
  for (const club of state.clubs) {
    if (club.id === state.user.clubId || !club.ident) continue;
    const u = deriveRng(state.meta.seed, 'kimlik-kayma', state.season, club.id).float();
    const kind = club.ident.transfer;
    const income = expectedIncome(state, club);
    const net = netSales(club);
    const last = club.history[club.history.length - 1];
    const top = last !== undefined && last.pos <= 3 && (state.comps[last.comp]?.tier ?? 1) === 1;
    let next = kind;
    if (club.fin.stress >= 2 || (club.fin.stress >= 1 && net < -CI.driftBuyer * income)) {
      // Kriz: yıldız kulübü satmak zorunda kalır (geliştir-sat), ötekiler düşük bütçeye iner.
      if (u < CI.driftCrisis) next = kind === TRANSFER_ID.star ? TRANSFER_ID.develop : TRANSFER_ID.frugal;
    } else if ((kind === TRANSFER_ID.frugal || kind === TRANSFER_ID.domestic) && club.fin.stress === 0 && net > CI.driftSeller * income) {
      if (u < CI.driftSell) next = TRANSFER_ID.develop;
    } else if (kind === TRANSFER_ID.develop && club.fin.stress === 0 && top && club.fin.balance > CI.driftRich * income) {
      if (u < CI.driftStar) next = TRANSFER_ID.star;
    }
    if (next !== kind) {
      club.ident = { ...club.ident, transfer: next };
      moved++;
    }
  }
  return moved;
}

// ---------------------------------------------------------------------------------------------
// Hafif kıta kulüplerinin dış takviyesi

/**
 * Hafif kulübün hedef yetenek düzeyi: itibar karşılığı + `lightLift` (V4.1 / T2: başlangıç kadroları itibar karşılığının
 * ortalama ~5 CA üstündedir; hedef itibarın tam karşılığı olunca kulüpler on sezonda o farkı yitiriyordu). Kadroları düzey
 * adımıyla kurulmuş dünyada hedef de liginin payı kadar kayar (yoksa kulüpler kadroyu eski düzeye geri çekerdi).
 */
function lightAnchor(state: GameState, club: Club): number {
  return W.caBase + club.rep * W.caPerRep + (state.transfers.leagues === undefined ? CI.lightLift : CI.lightLiftMarket) + lightShiftCa(state, club);
}

/** Hafif kulübün dünya içinden karşılayamadığı ihtiyaç: kadro hedefin altındaysa eksik sayısı, düzeyi düşükse açığa göre. */
export function lightNeed(state: GameState, club: Club): number {
  const squad = squadOf(state, club);
  if (squad.length >= BALANCE.transfer.squadMax && !CI.lightRoom) return 0;
  let need = Math.max(0, CI.lightTarget - squad.length);
  if (need === 0) {
    const deficit = lightAnchor(state, club) - CI.lightBand - clubLevel(state, club);
    if (deficit > 0) need = 1 + Math.floor(deficit / CI.lightStep);
  }
  return Math.min(CI.lightMax, need);
}

/**
 * Dolu kadroda dış takviyeye yer açmak için bırakılacak oyuncu (V4.1 / P1c, `lightRoom`): kiralık, ön sözleşmeli ya da
 * planlı değil, mevkisi alt sınırın üstünde, en az `lightSpareAge` yaşında ve CA'sı `below` altında olanların en zayıfı.
 */
function lightSpare(state: GameState, club: Club, below: number): Player | null {
  const squad = squadOf(state, club);
  const counts = groupCounts(squad);
  let best: Player | null = null;
  for (const p of squad) {
    const g = groupOf(p);
    if (p.loan !== null || p.pre !== null || isPlanned(state, p.id) || counts[g]! <= GROUP_MIN[g]!) continue;
    if (p.ca >= below || ageOn(p.birth, state.today) < CI.lightSpareAge) continue;
    if (!best || p.ca < best.ca || (p.ca === best.ca && p.id < best.id)) best = p;
  }
  return best;
}

/**
 * Hafif kıta kulübünün dünya dışı pazardan (ligi oynanmayan yurt içi pazarı) bonservisli alımı. Ligi oynanmadığı için
 * yurt içi pazarı dünyada yoktur; kulüp önce dünya içinden alır (`ai.ts aiBuy`), yaz döneminin son günlerinde hâlâ
 * eksikse buradan tamamlar. Bedel oyuncunun değeri × `lightFee`, kulübün bütçesinden dünya dışına ödenir; maaş maaş
 * bütçesine sığmalıdır. Ödeyemeyen ya da transfer yasağındaki kulüp almaz (kadro güvencesi altyapıdan genç çıkarır). Kendi RNG akışı vardır.
 * Alınan oyuncu sayısını döndürür.
 */
export function lightImport(state: GameState, club: Club): number {
  const need = lightNeed(state, club);
  if (need <= 0 || club.fin.ban > 0) return 0;
  const rng = deriveRng(state.meta.seed, 'hafif-takviye', `${state.season}-${club.id}-${state.today}`);
  const nation = packNation(state, club.nation);
  const squadLevel = clubLevel(state, club);
  const anchor = lightAnchor(state, club);
  // Kayma önlemi (C8): kadro düzeyi itibar karşılığını `lightBand` CA'dan fazla aşarsa takviye düzeyi fazlanın
  // `lightPull` katı kadar geri çekilir.
  const over = squadLevel - anchor - CI.lightBand;
  const level = Math.max(squadLevel, anchor) - (over > 0 ? over * CI.lightPull : 0);
  const start = rng.int(0, YOUTH_POSITIONS.length - 1);
  let bought = 0;
  for (let i = 0; i < need + 2 && bought < need; i++) {
    const age = rng.int(Y.lightSignAge[0]!, Y.lightSignAge[1]!);
    const ca = level + rng.normal(Y.lightSignShift, Y.lightSignSpread);
    const pos = YOUTH_POSITIONS[(start + i * 5) % YOUTH_POSITIONS.length]!;
    const player = createPlayer(rng, {
      id: state.nextPlayerId, ...pickName(rng, nation), nation: club.nation, pos, age, ca, pa: ca + (age <= 23 ? rng.range(0, 10) : 0), today: state.today,
    });
    player.clubId = club.id;
    player.sharp = 60;
    player.joined = state.today;
    player.known = club.id === state.user.clubId ? 100 : BALANCE.scouting.knownNew;
    const terms = withRelClause(state, club, player, standardTerms(state, player, club, rng.int(2, 3), 2));
    player.contract = makeContract(state, terms);
    player.value = valueOf(state, player);
    const fee = roundMoney(player.value * CI.lightFee);
    const budget = Math.min(club.fin.transferBudget, Math.max(0, club.fin.balance));
    const load = termsCost(state, player, terms).weeklyLoad;
    // Dolu kadro (`lightRoom`): gelenden belirgin zayıf bir oyuncu bırakılarak yer açılır; bırakılacak kimse yoksa alım yok.
    const full = CI.lightRoom && club.squad.length >= BALANCE.transfer.squadMax;
    const spare = full ? lightSpare(state, club, player.ca - CI.lightRoomGap) : null;
    if (full && !spare) break;
    const freed = spare?.contract?.wage ?? 0;
    // Ödeyemiyorsa oyuncu dünyaya hiç girmez (kimlik tüketilmez; para ve oyuncu üretilmez).
    if (fee > budget || fee > singleCeiling(state, club) || wageBill(state, club) - freed + load > club.fin.wageBudget) continue;
    if (spare) {
      noteWhy(state, spare.id, club.id, null, 0, groupOf(spare), WHY.surplus);
      releasePlayer(state, spare);
    }
    state.nextPlayerId++;
    addPlayer(state, player);
    club.squad.push(player.id);
    payClub(state, club.id, null, PAY.abroad, fee, player.id);
    club.fin.transferBudget = Math.max(0, club.fin.transferBudget - fee);
    state.transfers.history.push({ day: state.today, player: player.id, name: `${player.first} ${player.last}`, from: null, to: club.id, fee, kind: 'transfer' });
    pushDeal(state, player, null, club.id, fee, 'transfer');
    noteLightSigning(state, player, age, squadLevel, fee);
    noteWhy(state, player.id, null, club.id, WHY.outside, groupOf(player), 0);
    bought++;
  }
  return bought;
}

// ---------------------------------------------------------------------------------------------
// Kulübe son gelenler (görünüm yardımcıları)

/** Oyuncunun bu kulübe son gelişinin kaydı (yoksa null). */
export function arrivalOf(player: Player, clubId: number): Player['deals'][number] | null {
  for (let i = player.deals.length - 1; i >= 0; i--) {
    const d = player.deals[i]!;
    if (d.to === clubId && d.kind !== 'loanEnd') return d;
  }
  return null;
}
