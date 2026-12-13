/**
 * Sözleşme şartları: paketin haftalık karşılığı, oyuncunun beklentisi ve görüşme turları.
 *
 * Oyuncu paketi tek bir sayıya indirger (haftalık karşılık): maaş + imza parasının haftaya düşen payı +
 * beklenen maç ücreti ve gol primi. Kabul kuralı bu sayı üzerinden çalışır; kullanıcı aynı beklentiyi
 * maaşla, imza parasıyla ya da primlerle karşılayabilir.
 */

import { BALANCE } from '../balance';
import { ageOn, fromYmd, toYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { H } from '../model/attrs';
import type { Club, Contract, ContractTerms, GameState, Offer, Player, SquadRole } from '../model/state';
import { groupOf, rankInSquad } from '../player/groups';
import { roundMoney, splitDemand, wageDemand } from '../player/value';
import { europeAppeal } from '../comp/cup';
import { annualIncome, payFactor } from '../finance/income';
import { packNation } from '../world/pack';

export { splitDemand };
import { squadOf } from '../world/lookup';
import { contractClubOf } from './owner';
import { demandFactor, dropFactor, interestShift, patienceShift } from '../player/personality';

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
  if (ageOn(player.birth, today) <= 19 && rank >= 11) return 4;
  return rank < 3 ? 0 : rank < 11 ? 1 : rank < 18 ? 2 : 3;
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

/** Oyuncu bu kulübe gitmeyi düşünür mü (çekicilik farkı). */
export function isInterested(state: GameState, player: Player, club: Club): boolean {
  if (player.clubId === null) return true;
  const current = state.clubs[contractClubOf(player)!]!;
  // Kişilik (V3): hırslı oyuncu daha büyük kulübe bakar, sadık oyuncu kulübünden zor kopar.
  return current.id === club.id || clubAppeal(state, club) >= clubAppeal(state, current) * (T.minRepRatio + interestShift(player));
}

/** Oyuncunun bu kulüpten isteyeceği haftalık karşılık: daha küçük kulüp daha fazla öder. */
export function wageDemandFor(state: GameState, player: Player, club: Club): number {
  const pay = clubPay(state, club);
  let demand = wageDemand(player, state.today) * pay;
  const owner = contractClubOf(player);
  if (player.contract) {
    const veteran = ageOn(player.birth, state.today) >= 31;
    const floor = veteran ? C.veteranFloor : owner === club.id ? C.renewFloor : C.moveRaise;
    // Daha az ödeyebilen kulübe giden oyuncu eski maaşında diretmez: taban ödeme gücü oranında iner.
    const scale = owner !== null && owner !== club.id ? Math.min(1, pay / clubPay(state, state.clubs[owner]!)) : 1;
    demand = Math.max(demand, Math.round(player.contract.wage * floor * scale));
  }
  if (owner !== null && owner !== club.id) {
    const from = clubAppeal(state, state.clubs[owner]!);
    const to = clubAppeal(state, club);
    // Küçük kulübe geçişin payı; hırslı oyuncu düşüşü daha pahalıya kabul eder.
    if (to < from) demand *= 1 + ((from - to) / from) * 1.5 * dropFactor(player);
  }
  // Kişilik (V3): para önceliği; kendi kulübüyle yenilerken sadakat indirimi, ayrılırken sadakat primi.
  demand *= demandFactor(player, owner === club.id, owner !== null && owner !== club.id);
  return roundMoney(demand);
}

/** Kulübün ödeme gücü çarpanı (beklenen gelirden). */
export function clubPay(state: GameState, club: Club): number {
  return payFactor(annualIncome(club.rep, packNation(state, club.nation).wealth));
}

/** YZ kulüplerinin önerdiği standart sözleşme. */
export function standardTerms(state: GameState, player: Player, club: Club, years: number, role?: SquadRole): ContractTerms {
  const squad = squadOf(state, club);
  const r = role ?? deservedRole(squad, player, state.today);
  const split = splitDemand(wageDemandFor(state, player, club), r, groupOf(player));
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
    steps: [], wageSeason: state.season, agentBp: 0, option: 0, disclosed: false,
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
    money(terms.appFee) && money(terms.goalBonus) && money(terms.clause)
  );
}

function cleanTerms(terms: ContractTerms): ContractTerms {
  return {
    wage: Math.round(terms.wage), years: terms.years, role: terms.role, signing: Math.round(terms.signing),
    appFee: Math.round(terms.appFee), goalBonus: Math.round(terms.goalBonus), clause: Math.round(terms.clause),
  };
}

/** Oyuncunun bu şartlarda (rol, süre, serbest kalma bedeli) kabul edeceği en düşük haftalık karşılık. */
export function reservationFor(state: GameState, player: Player, club: Club, terms: ContractTerms): number {
  let need = wageDemandFor(state, player, club);
  if (!isInterested(state, player, club)) need *= C.notInterested;
  const squad = squadOf(state, club);
  const deserved = deservedRole(squad, player, state.today);
  // "Genç" rolü yalnızca gerçekten genç oyuncuya uyar; diğerlerinde yedekten de kötü sayılır.
  const offered = terms.role === 4 && deserved !== 4 ? 5 : terms.role;
  const fair = deserved === 4 ? 3 : deserved;
  if (terms.role !== 4 || deserved !== 4) {
    if (offered > fair) need *= 1 + C.roleWorse * (offered - fair);
    else if (offered < fair) need *= 1 - C.roleBetter * (fair - offered);
  }
  const age = ageOn(player.birth, state.today);
  const wanted = age >= 33 ? 1 : age >= 30 ? 2 : 3;
  if (age >= 30 && terms.years < wanted) need *= 1 + C.yearsShort * (wanted - terms.years);
  if (terms.clause > 0) {
    const ratio = terms.clause / Math.max(1, player.value);
    if (ratio < 1.5) need *= 1 - C.clauseLow;
    else if (ratio < 3) need *= 1 - C.clauseMid;
  }
  return roundMoney(need);
}

export interface ContractAnswer {
  accepted: boolean;
  /** Oyuncunun bu şartlarda beklediği haftalık karşılık (şu anki talebi). */
  demand: number;
  /** Oyuncunun karşı önerisi (kabul etmediyse ve masadaysa). */
  ask: ContractTerms | null;
  /** Ret nedeni: 'wage' | 'walkedAway' | 'wageBudget' | 'rival' | 'rivalSigned' | ''. */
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
  const need = reservationFor(state, player, club, terms);
  if (offer.talks === null) {
    offer.talks = { rounds: 0, patience: initialPatience(player), ask: raiseTo(player, terms, need * askFactor(state, offer, 0)) };
  }
  const talks = offer.talks;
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
