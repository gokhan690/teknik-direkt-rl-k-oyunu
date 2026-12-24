/**
 * Sözleşme şartları: paketin haftalık karşılığı, oyuncunun beklentisi ve görüşme turları.
 *
 * Oyuncu paketi tek bir sayıya indirger (haftalık karşılık): maaş + imza parasının haftaya düşen payı +
 * beklenen maç ücreti ve gol primi. Kabul kuralı bu sayı üzerinden çalışır; kullanıcı aynı beklentiyi
 * maaşla, imza parasıyla ya da primlerle karşılayabilir.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i, fromYmd as fromYmd_i, toYmd as toYmd_i } from '../core/gameDate';
import { deriveRng as deriveRng_i } from '../core/rng';
import { H as H_i } from '../model/attrs';
import type { Club, Contract, ContractTerms, GameState, Offer, Player, SquadRole } from '../model/state';
import { groupOf as groupOf_i, rankInSquad as rankInSquad_i } from '../player/groups';
import { contractLeverage as contractLeverage_i, promiseAt as promiseAt_i, promiseRoom as promiseRoom_i, roundMoney as roundMoney_i, splitDemand as splitDemand_i } from '../player/value';
import { isYouthRoleAge as isYouthRoleAge_i } from '../player/groups';
import { europeAppeal as europeAppeal_i } from '../comp/cup';
import { annualIncome as annualIncome_i, payFactor as payFactor_i } from '../finance/income';
import { packNation as packNation_i } from '../world/pack';

export { splitDemand };
import { squadOf as squadOf_i } from '../world/lookup';
import { contractClubOf as contractClubOf_i } from './owner';
import { demandFactor as demandFactor_i, dropFactor as dropFactor_i, interestShift as interestShift_i, patienceShift as patienceShift_i } from '../player/personality';
import { anchorToStructure as anchorToStructure_i, baseDemand as baseDemand_i, freeAgentFactor as freeAgentFactor_i } from './wages';
import { clauseAnswer as clauseAnswer_i, relCutOf as relCutOf_i, validRelCut as validRelCut_i } from './relClause';

const clauseAnswer = clauseAnswer_i;
const relCutOf = relCutOf_i;
const validRelCut = validRelCut_i;
const contractLeverage = contractLeverage_i;

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const deriveRng = deriveRng_i;
const H = H_i;
const groupOf = groupOf_i;
const rankInSquad = rankInSquad_i;
const roundMoney = roundMoney_i;
const promiseAt = promiseAt_i;
const promiseRoom = promiseRoom_i;
const splitDemand = splitDemand_i;
const isYouthRoleAge = isYouthRoleAge_i;
const europeAppeal = europeAppeal_i;
const annualIncome = annualIncome_i;
const payFactor = payFactor_i;
const packNation = packNation_i;
const squadOf = squadOf_i;
const contractClubOf = contractClubOf_i;
const demandFactor = demandFactor_i;
const dropFactor = dropFactor_i;
const interestShift = interestShift_i;
const patienceShift = patienceShift_i;
const anchorToStructure = anchorToStructure_i;
const baseDemand = baseDemand_i;
const freeAgentFactor = freeAgentFactor_i;

const C = BALANCE.contract;
const T = BALANCE.transfer;

export const MAX_CONTRACT_YEARS = 5;

/** Sözleşmenin bittiği gün: içinde bulunulan sezonun sonundan `years − 1` yıl sonrası (30 Haziran). */
export function contractEnd(state: GameState, years: number): number {
  return fromYmd(state.season + Math.max(1, years), 6, 30);
}

/** Oyuncunun bu kadroda hak ettiği rol (yetenek sırasına ve yaşa göre). */
export function deservedRole(squad: readonly Player[], player: Player, today: number): SquadRole {
  const rank = rankInSquad(squad, player);
  // Genç rolü kadrodaki yerine bakar, gizli potansiyele değil: rol talebi potansiyeli ele vermez.
  if (isYouthRoleAge(ageOn(player.birth, today)) && rank >= 11) return 4;
  return rank < 3 ? 0 : rank < 11 ? 1 : rank < 18 ? 2 : 3;
}

/**
 * Yenilemede başlangıç rolü: sözleşmesindeki rol; "Genç" rolüyle imzalayıp büyümüş oyuncuda kadrodaki yerinin rolü (yoksa
 * "Genç" rolü yenilemeden yenilemeye otuzlu yaşlara taşınırdı).
 */
export function renewalRole(state: GameState, player: Player, club: Club): SquadRole | undefined {
  const role = player.contract?.role;
  return role === 4 && !isYouthRoleAge(ageOn(player.birth, state.today)) ? deservedRole(squadOf(state, club), player, state.today) : role;
}

/** Ekranda gösterilen sözleşme rolü: eski kayıttan kalan, yaşı geçmiş oyuncudaki "Genç" rolü "Yedek" okunur. */
export function shownRole(player: Player, today: number): SquadRole {
  const role = player.contract?.role ?? 3;
  return role === 4 && ageOn(player.birth, today) > C.youthRoleShown ? 3 : role;
}

/**
 * Sürekli "hak edilen rol" (0 yıldız … 3 yedek): `deservedRole` basamakları (sıra < 3, < 11, < 18) oyuncunun CA'sının
 * ±`contract.roleSpan` aralığındaki karşılıklarının ortalamasıdır. Rol, kadro sırası bir kademe sınırını geçtiği anda
 * `roleWorse` / `roleBetter` kadar bir anda sıçramaz, birkaç CA boyunca yayılır; sınırdan uzakta sonuç tam sayı rolün ta kendisidir.
 */
export function fairRole(squad: readonly Player[], player: Player): number {
  const span = C.roleSpan;
  let sum = 0;
  for (let d = -span; d <= span; d++) {
    const rank = rankInSquad(squad, d === 0 ? player : { ...player, ca: player.ca + d });
    sum += rank < 3 ? 0 : rank < 11 ? 1 : rank < 18 ? 2 : 3;
  }
  return sum / (2 * span + 1);
}

/** Paketin haftalık karşılığı. */
export function weeklyEquivalent(player: Player, terms: ContractTerms): number {
  const apps = C.expectedApps[terms.role]!;
  const goals = apps * C.goalsPerApp[groupOf(player)]!;
  return terms.wage + terms.signing / (52 * Math.max(1, terms.years)) + (terms.appFee * apps + terms.goalBonus * goals) / 52;
}

/** Kulübün oyuncu gözündeki çekiciliği: itibarı ve bu sezon kıta kupasında oynuyorsa onun payı. */
export function clubAppeal(state: GameState, club: Club): number {
  return club.rep + europeAppeal(state, club.id);
}

/**
 * Serbest oyuncunun kendine yakıştırdığı kulüp düzeyi (itibar ölçeğinde): kadrosunun ortası o yetenekte olan kulüp (kadrolar da itibardan
 * aynı eşlemeyle kurulur, `worldgen.ts`). Gençte maaş beklentisindeki gelişme payı burada da sayılır (`wages.ts qualityWage`). Kulüpsüz
 * kaldıkça iner, sonunda her kulübe açıktır.
 */
function freeLevel(state: GameState, player: Player): number {
  const age = ageOn(player.birth, state.today);
  const hope = age <= BALANCE.economy.youngAge ? promiseAt(age) * promiseRoom(player.ca) * BALANCE.economy.wagePromise : 0;
  const level = (player.ca + hope - BALANCE.world.caBase) / BALANCE.world.caPerRep;
  const idle = Math.max(0, state.today - player.joined);
  return level * Math.max(0, 1 - (T.freeLevel.fade * idle) / 30);
}

/**
 * Oyuncu bu kulübe gitmeyi düşünür mü (çekicilik farkı). Serbest oyuncuda kulübünün yerine kendi düzeyi geçer (`freeLevel`): bedelsiz
 * diye kendisinden çok küçük kulübe hemen gitmez. Yanıt YZ kulübü için de kullanıcı için de bağlayıcıdır (`ai.ts`, `offers.ts makeOffer`).
 */
export function isInterested(state: GameState, player: Player, club: Club, neutral = false): boolean {
  if (player.clubId === null) return clubAppeal(state, club) >= freeLevel(state, player) * (T.minRepRatio + (neutral ? 0 : interestShift(player)));
  const current = state.clubs[contractClubOf(player)!]!;
  // Kişilik (V3): hırslı oyuncu daha büyük kulübe bakar, sadık oyuncu kulübünden zor kopar. `neutral`: kişilik ortalama
  // sayılır (görünür tahmin, `demandEstimate`).
  return current.id === club.id || clubAppeal(state, club) >= clubAppeal(state, current) * (T.minRepRatio + (neutral ? 0 : interestShift(player)));
}

/**
 * Oyuncunun bu kulüpten isteyeceği haftalık karşılık. Taban: oyuncu düzeyi × kulübün ödeme gücü, kulübün gelirinden
 * doğan ücret yapısına (kadrodaki sırasına göre) kısmen çekilmiş (`transfer/wages.ts`); uzun süre kulüpsüz kalan
 * oyuncu daha az ister. Üstüne önceki sözleşme tabanı, küçük kulübe geçişin payı ve kişilik uygulanır. `floor` false
 * (V4.1 / P1c): eski maaşın taban etkisi yok sayılır — düşüşteki veteran YZ kulübüyle yenilerken talebi bugünkü
 * düzeyinden ve yaşından çıkar (`transfer/renewal.ts`).
 */
export function wageDemandFor(state: GameState, player: Player, club: Club, neutral = false, floor = true): number {
  const pay = clubPay(state, club);
  // Taban talep tek yerde (`transfer/wages.ts baseDemand`): ücret tahmini ve sözleşme talebi aynı etkenleri kullanır.
  let demand = anchorToStructure(state, club, player, baseDemand(state, player, club)) * freeAgentFactor(state, player);
  const owner = contractClubOf(player);
  // V4.1: kendi kulübüyle yenilemede sözleşmenin kalan süresi ve yaşı (`wageModel`).
  const lever = contractLeverage(player, state.today, state.season);
  if (owner === club.id) demand *= lever.raise;
  if (player.contract && floor) {
    const veteran = ageOn(player.birth, state.today) >= 31;
    const floor = (veteran ? C.veteranFloor : owner === club.id ? C.renewFloor : C.moveRaise) * lever.floor;
    // Daha az ödeyebilen kulübe giden oyuncu eski maaşında diretmez: taban ödeme gücü oranında iner.
    const scale = owner !== null && owner !== club.id ? Math.min(1, pay / clubPay(state, state.clubs[owner]!)) : 1;
    demand = Math.max(demand, Math.round(player.contract.wage * floor * scale));
  }
  if (owner !== null && owner !== club.id) {
    const from = clubAppeal(state, state.clubs[owner]!);
    const to = clubAppeal(state, club);
    // Küçük kulübe geçişin payı; hırslı oyuncu düşüşü daha pahalıya kabul eder.
    if (to < from) demand *= 1 + ((from - to) / from) * 1.5 * (neutral ? 1 : dropFactor(player));
  }
  // Kişilik (V3): para önceliği; kendi kulübüyle yenilerken sadakat indirimi, ayrılırken sadakat primi. `neutral`:
  // kişilik ortalama sayılır (görünür tahmin; saklı kişilik ve gerçek taban ekrana sızmaz).
  if (!neutral) demand *= demandFactor(player, owner === club.id, owner !== null && owner !== club.id);
  return roundMoney(demand);
}

/** Kulübün ödeme gücü çarpanı (beklenen gelirden). */
export function clubPay(state: GameState, club: Club): number {
  return payFactor(annualIncome(club.rep, packNation(state, club.nation).wealth));
}

/** YZ kulüplerinin önerdiği standart sözleşme. */
export function standardTerms(
  state: GameState, player: Player, club: Club, years: number, role?: SquadRole, neutral = false, floor = true,
): ContractTerms {
  const squad = squadOf(state, club);
  const r = role ?? deservedRole(squad, player, state.today);
  const split = splitDemand(wageDemandFor(state, player, club, neutral, floor), r, groupOf(player));
  return { wage: split.wage, years, role: r, signing: 0, appFee: split.appFee, goalBonus: split.goalBonus, clause: 0 };
}

/**
 * Şartlardan sözleşme kaydı. `extraYears`: sezonun ikinci yarısında yapılan yenilemede süre bir yıl ileri sayılır.
 * Yeni sözleşme sabit ücretlidir ve kendi kaydıdır: önceki sözleşmenin tarifesi, menajer payı, opsiyonu ve
 * "açıklanan sözleşme" işareti taşınmaz.
 */
export function makeContract(state: GameState, terms: ContractTerms, extraYears = 0): Contract {
  return {
    wage: Math.round(terms.wage), start: state.today, end: contractEnd(state, terms.years + extraYears), role: terms.role,
    clause: terms.clause > 0 ? Math.round(terms.clause) : null, signing: Math.round(terms.signing),
    appFee: Math.round(terms.appFee), goalBonus: Math.round(terms.goalBonus),
    steps: [], wageSeason: state.season, agentBp: 0, option: 0, disclosed: false, relCut: relCutOf(terms),
  };
}

// ---------------------------------------------------------------------------------------------
// Sezona göre ücret, menajer payı, opsiyon

/**
 * Sözleşmenin `season` sezonundaki haftalık ücreti: tarifede o sezonun, yoksa en yakın önceki (o da yoksa ilk)
 * basamağı. Tarifesi olmayan (sabit ücretli) sözleşmede bugünkü ücret.
 */
export function wageInSeason(contract: Contract, season: number): number {
  if (contract.steps.length === 0) return contract.wage;
  let wage = contract.steps[0]!.wage;
  for (const step of contract.steps) if (step.season <= season) wage = step.wage;
  return wage;
}

/** Sözleşmenin son sezonu (başladığı yıl): 30 Haziran 2030'da biten sözleşmenin son sezonu 2029'dur. */
export function lastSeasonOf(contract: Contract): number {
  const end = toYmd(contract.end);
  return end.month >= 7 ? end.year : end.year - 1;
}

/** Bugünkü sezondan sonra yürürlüğe girecek ilk farklı ücret (sözleşme o sezonda sürüyorsa); yoksa null. */
export function nextWageStep(contract: Contract, season: number): { season: number; wage: number } | null {
  const last = lastSeasonOf(contract);
  for (const step of contract.steps) {
    if (step.season > season && step.season <= last && step.wage !== wageInSeason(contract, step.season - 1)) return { ...step };
  }
  return null;
}

/**
 * Sezon devri: yürürlükte kalan her sözleşmenin ücreti yeni sezonun basamağına geçer. Ücret tarifeden **atanır**
 * (üstüne eklenmez) ve sözleşme hangi sezonun ücretini taşıdığını tutar (`wageSeason`): aynı sezon için ikinci kez
 * çağrılırsa hiçbir şey değişmez. Sabit ücretli sözleşmenin ücretine dokunulmaz. Değişen sözleşme sayısı ve
 * kullanıcının kulübündeki haftalık yük farkı döner.
 */
export function applySeasonWages(state: GameState): { changed: number; userCount: number; userDelta: number } {
  const out = { changed: 0, userCount: 0, userDelta: 0 };
  for (const p of state.players) {
    const c = p.contract;
    if (!c || c.wageSeason >= state.season) continue;
    c.wageSeason = state.season;
    if (c.steps.length === 0) continue;
    const wage = wageInSeason(c, state.season);
    if (wage === c.wage) continue;
    const owner = p.loan ? p.loan.from : p.clubId;
    out.changed++;
    if (owner === state.user.clubId) {
      out.userCount++;
      out.userDelta += wage - c.wage;
    }
    c.wage = wage;
  }
  return out;
}

/** Kalan sözleşme süresinde (yarından son güne kadar) ödenecek toplam ücret: tarifeye göre, sezon sezon. */
export function remainingWages(state: GameState, contract: Contract): number {
  let sum = 0;
  let from = state.today + 1;
  for (let season = state.season; from <= contract.end; season++) {
    const until = Math.min(contract.end, fromYmd(season + 1, 6, 30));
    if (until >= from) sum += (wageInSeason(contract, season) * (until - from + 1)) / 7;
    from = fromYmd(season + 1, 7, 1);
  }
  return sum;
}

/** Menajer ücretinin haftalık karşılığı (brüt ücretin payı). */
export function agentFee(contract: Contract): number {
  return contract.agentBp <= 0 ? 0 : Math.round((contract.wage * contract.agentBp) / 10000);
}

/** Kulüp uzatma opsiyonunu kullanır: bitiş `option` yıl ileri gider, aynı sözleşme (ücret, tarife, primler) sürer. */
export function exerciseOption(contract: Contract): void {
  if (contract.option <= 0) return;
  const end = toYmd(contract.end);
  contract.end = fromYmd(end.year + contract.option, end.month, end.day);
  contract.option = 0;
}

function money(value: number): boolean {
  return Number.isFinite(value) && value >= 0;
}

export function validTerms(terms: ContractTerms): boolean {
  return (
    Number.isInteger(terms.years) && terms.years >= 1 && terms.years <= MAX_CONTRACT_YEARS && Number.isFinite(terms.wage) &&
    terms.wage > 0 && Number.isInteger(terms.role) && terms.role >= 0 && terms.role <= 4 && money(terms.signing) &&
    money(terms.appFee) && money(terms.goalBonus) && money(terms.clause) && validRelCut(relCutOf(terms))
  );
}

function cleanTerms(terms: ContractTerms): ContractTerms {
  return {
    wage: Math.round(terms.wage), years: terms.years, role: terms.role, signing: Math.round(terms.signing),
    appFee: Math.round(terms.appFee), goalBonus: Math.round(terms.goalBonus), clause: Math.round(terms.clause),
    ...(relCutOf(terms) > 0 ? { relCut: relCutOf(terms) } : {}),
  };
}

/** Oyuncunun bu şartlarda (rol, süre, serbest kalma bedeli) kabul edeceği en düşük haftalık karşılık. */
export function reservationFor(state: GameState, player: Player, club: Club, terms: ContractTerms, neutral = false): number {
  let need = wageDemandFor(state, player, club, neutral);
  if (!isInterested(state, player, club, neutral)) need *= C.notInterested;
  const squad = squadOf(state, club);
  const deserved = deservedRole(squad, player, state.today);
  // "Genç" rolü yalnızca gerçekten genç oyuncuya uyar; diğerlerinde yedekten de kötü sayılır.
  const offered = terms.role === 4 && deserved !== 4 ? 5 : terms.role;
  // V8 / MAAS8: hak edilen rol CA aralığı ortalamasıyla sürekli türer (`fairRole`): sıra bir kademe sınırını geçince beklenti
  // `roleWorse` / `roleBetter` kadar bir anda sıçramaz, birkaç CA boyunca yayılır.
  const fair = deserved === 4 ? 3 : fairRole(squad, player);
  if (terms.role !== 4 || deserved !== 4) {
    if (offered > fair) need *= 1 + C.roleWorse * (offered - fair);
    else if (offered < fair) need *= 1 - C.roleBetter * (fair - offered);
  }
  const age = ageOn(player.birth, state.today);
  const wanted = askedYears(player, state.today);
  if (age >= 30 && terms.years < wanted) need *= 1 + C.yearsShort * (wanted - terms.years);
  if (terms.clause > 0) {
    const ratio = terms.clause / Math.max(1, player.value);
    if (ratio < 1.5) need *= 1 - C.clauseLow;
    else if (ratio < 3) need *= 1 - C.clauseMid;
  }
  // Küme düşme maddesi (V4.1 / EKONOMI-2): oyuncu beklenen kaybının karşılığını ister (`transfer/relClause.ts`).
  const cut = relCutOf(terms);
  if (cut > 0) need *= 1 + clauseAnswer(state, player, club, cut, terms.role).premium;
  return roundMoney(need);
}

export interface ContractAnswer {
  accepted: boolean;
  /** Oyuncunun bu şartlarda beklediği haftalık karşılık (şu anki talebi). */
  demand: number;
  /** Oyuncunun karşı önerisi (kabul etmediyse ve masadaysa). */
  ask: ContractTerms | null;
  /** Ret nedeni: 'wage' | 'relCut' | 'walkedAway' | 'wageBudget' | 'rival' | 'rivalSigned' | ''. */
  reason: string;
  patience: number;
  rounds: number;
  /**
   * Oyuncu başka bir kulübün paketini seçtiyse ('rival', 'rivalSigned'): hangi kulüp ve hangi ölçüyle
   * (0 kazanç, 1 forma süresi, 2 kulüp düzeyi).
   */
  rival?: { club: number; name: string; why: number };
}

/** Görüşmenin kaçıncı turunda oyuncunun talebinin beklentiye oranı. */
function askFactor(state: GameState, offer: Offer, rounds: number): number {
  const u = deriveRng(state.meta.seed, 'talks', offer.id).float();
  const opening = C.askBase + C.askSpread * u;
  const t = Math.min(1, rounds / C.askRounds);
  return opening - (opening - 1) * t;
}

function initialPatience(player: Player): number {
  const calm = (player.hidden[H.professionalism]! + player.hidden[H.temperament]!) / 40;
  // Para önceliği yüksek oyuncu pazarlıkta daha az tur bekler (en az bir tur).
  return Math.max(1, C.patience[0] + Math.round((C.patience[1] - C.patience[0]) * calm) + patienceShift(player));
}

/** Şartları, haftalık karşılığı `target` olacak biçimde maaşı yükselterek düzeltir. */
function raiseTo(player: Player, terms: ContractTerms, target: number): ContractTerms {
  const gap = target - weeklyEquivalent(player, terms);
  if (gap <= 0) return cleanTerms(terms);
  let wage = roundMoney(terms.wage + gap);
  const out = { ...cleanTerms(terms), wage };
  // Yuvarlama talebin altında bıraktıysa bir basamak yukarı.
  for (let guard = 0; guard < 20 && weeklyEquivalent(player, out) < target; guard++) {
    wage = roundMoney(wage * 1.03 + 1);
    out.wage = wage;
  }
  return out;
}

/**
 * Oyuncuya bir sözleşme önerir ve yanıtını döndürür. Görüşmenin durumu teklifte (`offer.talks`) tutulur:
 * her ret sabrı azaltır, sabır bitince oyuncu masadan kalkar (teklif reddedilir). Kabulde sözleşmeyi
 * uygulamak çağıranın işidir.
 */
export function negotiate(state: GameState, offer: Offer, player: Player, club: Club, terms: ContractTerms): ContractAnswer {
  // Rakip talip (V4.1, B5.2): masada başka kulübün paketi varsa oyuncu beklentisini yükseltir (en çok iki rakip sayılır).
  const rivals = offer.kind === 'renew' ? 0 : Math.min(C.rivalDemandCap, offer.rivals.length);
  // Küme düşme maddesi oyuncunun sınırını aşıyorsa oyuncu maddeyi sınırına indirerek konuşur ve bu bir ret turudur.
  const cl = clauseAnswer(state, player, club, relCutOf(terms), terms.role);
  const usable: ContractTerms = cl.ok ? terms : { ...terms, relCut: cl.limit };
  const need = reservationFor(state, player, club, usable) * (1 + C.rivalDemand * rivals);
  if (offer.talks === null) {
    offer.talks = { rounds: 0, patience: initialPatience(player), ask: raiseTo(player, usable, need * askFactor(state, offer, 0)) };
  }
  const talks = offer.talks;
  if (!cl.ok) {
    talks.patience -= 1;
    talks.rounds++;
    if (talks.patience <= 0) {
      talks.patience = 0;
      offer.status = 'rejected';
      offer.day = state.today;
      return { accepted: false, demand: roundMoney(need), ask: null, reason: 'walkedAway', patience: 0, rounds: talks.rounds };
    }
    talks.ask = raiseTo(player, usable, need * askFactor(state, offer, talks.rounds));
    return { accepted: false, demand: roundMoney(need), ask: talks.ask, reason: 'relCut', patience: talks.patience, rounds: talks.rounds };
  }
  const asked = need * askFactor(state, offer, talks.rounds);
  const eq = weeklyEquivalent(player, terms);
  if (eq >= asked * 0.995) {
    talks.rounds++;
    talks.ask = cleanTerms(terms);
    return { accepted: true, demand: roundMoney(asked), ask: null, reason: '', patience: talks.patience, rounds: talks.rounds };
  }
  talks.patience -= eq < need * C.insult ? 2 : 1;
  talks.rounds++;
  if (talks.patience <= 0) {
    talks.patience = 0;
    offer.status = 'rejected';
    offer.day = state.today;
    return { accepted: false, demand: roundMoney(asked), ask: null, reason: 'walkedAway', patience: 0, rounds: talks.rounds };
  }
  const next = need * askFactor(state, offer, talks.rounds);
  talks.ask = raiseTo(player, terms, next);
  return { accepted: false, demand: roundMoney(next), ask: talks.ask, reason: 'wage', patience: talks.patience, rounds: talks.rounds };
}

/** Oyuncunun görüşme açılmadan önceki tahmini talebi (arayüzde başlangıç değeri olarak). */
export function openingAsk(state: GameState, player: Player, club: Club, years: number): ContractTerms {
  const base = standardTerms(state, player, club, years);
  return raiseTo(player, base, reservationFor(state, player, club, base) * (C.askBase + C.askSpread / 2));
}

/**
 * Görüşmeden önce kullanıcıya gösterilen ücret beklentisi TAHMİNİ (V4.1, R1b-K1): `reservationFor` ile aynı görünür
 * etkenler (oyuncunun düzeyi ve yaşı, kulübün ödeme gücü ve ücret yapısı, önceki sözleşme, kulüpler arası çekicilik farkı,
 * rol ve süre) ama saklı kişilik ortalama sayılır. Oyuncunun gerçek tabanı (görüşmenin varacağı en düşük ücret) saklı
 * kalır, yalnız görüşmede ortaya çıkar. YZ kulüpleri kendi kararında gerçek değeri kullanır.
 */
export function demandEstimate(state: GameState, player: Player, club: Club, years: number, role?: SquadRole): number {
  return reservationFor(state, player, club, standardTerms(state, player, club, years, role, true), true);
}

/**
 * Oyuncunun istediği sözleşme süresi (yıl): 33 yaş ve üstü 1, 30–32 yaş 2, daha genç 3. Rezervasyonda daha kısa süre
 * pahalıya kabul edilir; transfer masası ve karşılaştırma ekranı maliyeti bu süreyle hesaplar.
 */
export function askedYears(player: Player, today: number): number {
  const age = ageOn(player.birth, today);
  return age >= 33 ? 1 : age >= 30 ? 2 : 3;
}

/**
 * Görüşme öncesi ücret beklentisi (W1b): transfer masası, "bütçeme uyanlar" süzgeci, karşılaştırma, oyuncu ve ücret
 * ekranları ile sözleşme formu bunu kullanır; tek hesap. Süre oyuncunun istediği (`askedYears`), rol verilmezse hak ettiği
 * rol. Gösterilen rakam oyuncunun söyleyeceği taleptir (`negotiate`, `askFactor`), en zor kişilik varsayımı değildir:
 * - Kulübün açık (anlaşılmış) teklifi varsa oyuncu masadadır: `low` = `high` = o turda söyleyeceği talep (rakip paketler dahil).
 * - Masada değilse ama kişiliği kullanıcıya açıksa (kendi oyuncusu ya da yeterince tanınan oyuncu): ilk talebinin aralığı;
 *   `terms` (üst uç) ilk turda imzalatır ve söyleyeceği talebin en çok `askSpread` / `askBase` üstündedir.
 * - Az tanınan oyuncuda saklı kişilik ortalama sayılır (R1b-K1: gerçek talep yalnız görüşmede ortaya çıkar): `low` taban,
 *   `high` ortalama kişiliğin en yüksek ilk talebi. Bonservis işlemlerinde form ancak teklif anlaşılınca (ilk durum) açılır.
 * Süzgeç ve masa `high` ile hesaplar.
 */
export interface SigningEstimate {
  role: SquadRole;
  years: number;
  low: number;
  high: number;
  /** Kişiliği bilinen oyuncu: ilk talebi aralığın dışına çıkmaz. Az tanınan oyuncuda false (görüşmede değişebilir). */
  firm: boolean;
  /** `high` haftalık karşılığa yükseltilmiş standart şartlar (gösterilen ve süzgecin saydığı sözleşme). */
  terms: ContractTerms;
}

export function signingEstimate(state: GameState, player: Player, club: Club, role?: SquadRole): SigningEstimate {
  const years = askedYears(player, state.today);
  const offer = state.transfers.offers.find((o) => o.player === player.id && o.from === club.id && o.status === 'agreed');
  // Kişiliği profilde görünen oyuncu: kadrodaki oyuncu her zaman, öteki yeterince tanınıyorsa (`personality.knownToSee`; views/squad.ts ve
  // views/fog.ts `knownOf` ile aynı kural). Kiraya verdiğimiz kendi oyuncumuz kadroda değildir: profili kişiliğini gizliyorsa ücret
  // beklentisi de gizli kişilikten okunmaz (yoksa saklı değer ücretten sızardı, `tests/veri/sizinti.test.ts`).
  const open = offer !== undefined || player.clubId === club.id || player.known >= BALANCE.personality.knownToSee;
  const base = standardTerms(state, player, club, years, role, !open);
  const need = reservationFor(state, player, club, base, !open);
  const rivals = offer === undefined || offer.kind === 'renew' ? 0 : Math.min(C.rivalDemandCap, offer.rivals.length);
  const target = offer ? need * (1 + C.rivalDemand * rivals) * askFactor(state, offer, offer.talks?.rounds ?? 0) : need * (C.askBase + C.askSpread);
  const terms = raiseTo(player, base, target);
  const high = roundMoney(weeklyEquivalent(player, terms));
  const low = offer ? high : Math.min(high, open ? roundMoney(need * C.askBase) : need);
  return { role: base.role, years, low, high, firm: open, terms };
}

/** Görüşme öncesi gösterilen sözleşme (tahminin üst ucu, `signingEstimate`). */
export function openingAskEstimate(state: GameState, player: Player, club: Club, role?: SquadRole): ContractTerms {
  return signingEstimate(state, player, club, role).terms;
}

/**
 * Rol vaatleri (ayda bir): yıldız ya da ilk 11 rolü vaat edilip yeterince oynatılmayan oyuncunun morali
 * düşer. Kullanıcının kulübünde etkilenen oyuncu sayısını döndürür.
 */
export function checkRolePromises(state: GameState): number {
  let mine = 0;
  for (const club of state.clubs) {
    const row = state.comps[club.comp]!.table.find((r) => r.club === club.id);
    const played = row ? row.p : 0;
    if (played < C.promiseAfter) continue;
    for (const p of squadOf(state, club)) {
      const role = p.contract?.role ?? 4;
      if (role > 1 || p.injury !== null || p.loan !== null || state.today - p.joined < 60) continue;
      if (p.stats.apps / played >= C.promiseShare[role === 0 ? 0 : 1]) continue;
      p.morale = Math.max(0, p.morale - C.promiseMorale);
      if (club.id === state.user.clubId) mine++;
    }
  }
  return mine;
}
