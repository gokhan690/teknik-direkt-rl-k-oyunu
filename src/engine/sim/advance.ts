/**
 * Oyun döngüsü: zamanı gün gün ilerletir.
 *
 * Her gün sabit sırayla işlenir: gece toparlanması → takvim ilerler → kuyruk olayları (hafta, ay,
 * transfer dönemi, sezon sonu, yeni sezon) → transfer pazarı → günün maçları. Kullanıcının maçı
 * oynanmaz; `pending` olarak bırakılır ve ilerleme durur.
 */

import { developU19 as developU19_i, playU19Round as playU19Round_i } from '../youth/u19';
import { developReserve } from '../youth/reserve';
import { scoutWeek as scoutWeek_i } from '../scout/scouting';
import { completeProjects as completeProjects_i } from '../finance/facilities';
import { closePenaltyWindow as closePenaltyWindow_i, penaltyRisk as penaltyRisk_i } from '../finance/penalty';
import { dynamicsWeek as dynamicsWeek_i } from '../dynamics/dynamics';
import { monthAward as monthAward_i } from '../career/records';
import { intlDay as intlDay_i } from '../intl/intl';
import { lapseNationalOffer, nationalOfferMonth, openNationalMatch } from '../intl/job';
import {
  coachRate as coachRate_i, ensureStaff as ensureStaff_i, fitnessFactor as fitnessFactor_i, physioFactor as physioFactor_i, preventFactor as preventFactor_i,
  refreshPool as refreshPool_i, retrainFactor as retrainFactor_i, SKILL as SKILL_i,
} from '../staff/staff';
import { directorReport as directorReport_i, expiringStaff as expiringStaff_i, lapseStaffBids as lapseStaffBids_i, staffBidMonth as staffBidMonth_i } from '../staff/staffDeals';
import { BALANCE as BALANCE_i } from '../balance';
import { boardFirst as boardFirst_i, boardMonth as boardMonth_i, fillVacancies as fillVacancies_i } from '../career/managers';
import { expirePress as expirePress_i, openPress as openPress_i } from '../career/press';
import { fixtureIsActive as fixtureIsActive_i, refreshEuroLists as refreshEuroLists_i } from '../comp/cup';
import { SEASON_KICKOFF as SEASON_KICKOFF_i } from '../comp/schedule';
import { syncRegistrations as syncRegistrations_i } from '../comp/lists';
import { reviewRest as reviewRest_i } from '../comp/postpone';
import { endSeason as endSeason_i, ensureSquad as ensureSquad_i, startSeason as startSeason_i } from '../comp/season';
import { ageOn as ageOn_i, fromYmd as fromYmd_i, toYmd as toYmd_i } from '../core/gameDate';
import { deriveRng as deriveRng_i } from '../core/rng';
import { expectedIncome as expectedIncome_i, monthlyFinance as monthlyFinance_i } from '../finance/finance';
import { A as A_i, H as H_i } from '../model/attrs';
import type { MatchState } from '../match/types';
import type { Club, Fixture, GameState, ScheduledEvent } from '../model/state';
import { youthCareWeek } from '../youth/aiDevelop';
import { groupOf as groupOf_i } from '../player/groups';
import { developPlayer as developPlayer_i, retrainPlayer as retrainPlayer_i } from '../player/develop';
import { trainHabit as trainHabit_i } from '../player/habits';
import { withRatingTrust } from '../player/rating';
import { settling as settling_i } from '../player/personality';
import { jobsFrom as jobsFrom_i, nightFactor as nightFactor_i, PROGRAM as PROGRAM_i, programOf as programOf_i, weekEffect as weekEffect_i, weekFocus as weekFocus_i } from '../player/weekPlan';
import { ILLNESS as ILLNESS_i, INJURIES as INJURIES_i, injuryDays as injuryDays_i, pickInjuryKind as pickInjuryKind_i } from '../player/injury';
import { marketContext as marketContext_i, marketValue as marketValue_i, recordInjury } from '../player/value';
import { runPlannedMoves as runPlannedMoves_i } from '../transfer/planned';
import { transferDay as transferDay_i } from '../transfer/ai';
import { watchWeek as watchWeek_i } from '../transfer/insight';
import { coolHeat as coolHeat_i } from '../transfer/market';
import { checkRolePromises as checkRolePromises_i } from '../transfer/contract';
import { payInstallments as payInstallments_i } from '../transfer/deal';
import { fullName as fullName_i } from '../transfer/market';
import { windowDaysLeft as windowDaysLeft_i } from '../transfer/readiness';
import { addInboxItem as addInboxItem_i } from './inbox';
import { playFriendlies } from './friendly';
import { fixturesOn as fixturesOn_i, simulateFixture as simulateFixture_i } from './matchday';
import { popDueEvent as popDueEvent_i, PRIORITY as PRIORITY_i, scheduleEvent as scheduleEvent_i } from './queue';
import { quickFixture as quickFixture_i } from './quick';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const developU19 = developU19_i;
const playU19Round = playU19Round_i;
const scoutWeek = scoutWeek_i;
const completeProjects = completeProjects_i;
const closePenaltyWindow = closePenaltyWindow_i;
const penaltyRisk = penaltyRisk_i;
const dynamicsWeek = dynamicsWeek_i;
const monthAward = monthAward_i;
const intlDay = intlDay_i;
const coachRate = coachRate_i;
const ensureStaff = ensureStaff_i;
const physioFactor = physioFactor_i;
const preventFactor = preventFactor_i;
const fitnessFactor = fitnessFactor_i;
const refreshPool = refreshPool_i;
const retrainFactor = retrainFactor_i;
const SKILL = SKILL_i;
const directorReport = directorReport_i;
const expiringStaff = expiringStaff_i;
const lapseStaffBids = lapseStaffBids_i;
const staffBidMonth = staffBidMonth_i;
const BALANCE = BALANCE_i;
const boardFirst = boardFirst_i;
const boardMonth = boardMonth_i;
const fillVacancies = fillVacancies_i;
const expirePress = expirePress_i;
const openPress = openPress_i;
const fixtureIsActive = fixtureIsActive_i;
const refreshEuroLists = refreshEuroLists_i;
const SEASON_KICKOFF = SEASON_KICKOFF_i;
const syncRegistrations = syncRegistrations_i;
const reviewRest = reviewRest_i;
const endSeason = endSeason_i;
const ensureSquad = ensureSquad_i;
const startSeason = startSeason_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const deriveRng = deriveRng_i;
const expectedIncome = expectedIncome_i;
const monthlyFinance = monthlyFinance_i;
const A = A_i;
const H = H_i;
const groupOf = groupOf_i;
const developPlayer = developPlayer_i;
const retrainPlayer = retrainPlayer_i;
const trainHabit = trainHabit_i;
const settling = settling_i;
const ILLNESS = ILLNESS_i;
const INJURIES = INJURIES_i;
const injuryDays = injuryDays_i;
const pickInjuryKind = pickInjuryKind_i;
const marketContext = marketContext_i;
const marketValue = marketValue_i;
const runPlannedMoves = runPlannedMoves_i;
const transferDay = transferDay_i;
const watchWeek = watchWeek_i;
const coolHeat = coolHeat_i;
const checkRolePromises = checkRolePromises_i;
const payInstallments = payInstallments_i;
const fullName = fullName_i;
const windowDaysLeft = windowDaysLeft_i;
const addInboxItem = addInboxItem_i;
const fixturesOn = fixturesOn_i;
const simulateFixture = simulateFixture_i;
const popDueEvent = popDueEvent_i;
const PRIORITY = PRIORITY_i;
const scheduleEvent = scheduleEvent_i;
const quickFixture = quickFixture_i;

const jobsFrom = jobsFrom_i;
const nightFactor = nightFactor_i;
const PROGRAM = PROGRAM_i;
const programOf = programOf_i;
const weekEffect = weekEffect_i;
const weekFocus = weekFocus_i;

const S = BALANCE.sim;
const TR = BALANCE.training;

/** Gün ilerlemesinin neden durduğu. */
export type StopReason = 'maxDays' | 'match' | 'intl' | 'inbox' | 'seasonEnd' | 'fired';

export interface AdvanceOptions {
  /** En fazla kaç gün ilerlenecek (varsayılan 1). Durma noktasına gelinirse daha erken biter. */
  maxDays?: number;
  /** Her gün işlendikten sonra çağrılır (ilerleme göstergesi için). Durumu değiştirmemelidir. */
  onDay?: (done: number, total: number) => void;
  /** Arka planda oynanan her maçtan sonra çağrılır (denge ölçümleri için). Durumu değiştirmemelidir. */
  onMatch?: (match: MatchState, fixture: Fixture) => void;
  /** Uzun süren günün (sezon devri) içinde, biten payıyla (0..1) çağrılır (ilerleme göstergesi için). Durumu değiştirmemelidir. */
  onPart?: (part: number) => void;
}

export interface AdvanceResult {
  daysAdvanced: number;
  stop: StopReason;
  newInboxItems: number;
}

export const MAX_ADVANCE_DAYS = 366;

/** Gece: kondisyon toparlanır, iyileşen sakatlar döner. */
function nightly(state: GameState): void {
  const today = state.today + 1;
  const user = state.user.clubId;
  // Kullanıcının günlük programı: biten günün işi o gecenin toparlanmasını belirler ve haftalık hesaba yazılır.
  const own = state.clubs[user]!;
  const job = jobsFrom(state, own, state.today, 1)[0];
  if (job !== undefined) {
    own.regime.done.push(job);
    if (own.regime.done.length > 7) own.regime.done.shift();
  }
  let back = 0;
  const fitness = state.clubs.map((c) => fitnessFactor(c));
  for (const p of state.players) {
    if (p.away !== 0 && p.away <= today) {
      p.away = 0;
      if (p.clubId === user) back++;
    }
    if (p.injury !== null && p.injury.until <= today) {
      // Hastalıktan dönen oyuncu sakatlıktan dönmüş sayılmaz: tekrar sakatlanma riski artmaz, ama zayıf düşmüştür.
      const ill = p.injury.kind === ILLNESS;
      if (ill) {
        p.ill = today;
        p.cond = Math.min(p.cond, S.illnessCond);
        p.sharp = Math.max(S.sharpFloor, p.sharp - S.illnessSharp);
      } else p.back = today;
      p.injury = null;
      if (p.clubId === user) addInboxItem(state, ill ? 'inbox.recoveredIll' : 'inbox.recovered', { player: fullName(p) }, { t: 'player', id: p.id });
    }
    if (p.cond < 100) {
      const night = p.clubId === user && job !== undefined ? nightFactor(job) : TR.recovery[p.clubId === null ? 1 : state.clubs[p.clubId]!.regime.intensity]!;
      // Ağır maçtan sonraki ilk geceler toparlanma yavaştır.
      const heavy = p.played > 0 && today - p.played <= S.slowNights ? S.slowRecovery : 1;
      // Toparlanma: doğal kondisyon (V3) ağır basar, dayanıklılık da katkı verir.
      const body = p.attrs[A.naturalFitness]! * 0.6 + p.attrs[A.stamina]! * 0.4;
      const gain = S.recovery * heavy * (0.6 + (0.4 * body) / 100) * (p.injury !== null ? 0.5 : 1) * night * (p.clubId === null ? 1 : fitness[p.clubId]!);
      p.cond = Math.min(100, Math.round(p.cond + gain));
    }
  }
  if (back > 0) addInboxItem(state, 'inbox.intlBack', { count: back }, { t: 'intl', id: 0 });
}

/** Sezon öncesi kampı: 1 Temmuz ile ligin başladığı gün arası (başlangıç günü dahil). */
export function inPreSeason(day: number): boolean {
  const { year, month } = toYmd(day);
  return month >= 7 && day <= fromYmd(year, SEASON_KICKOFF[0], SEASON_KICKOFF[1]);
}

function attrTotal(attrs: readonly number[]): number {
  let sum = 0;
  for (const v of attrs) sum += v;
  return sum;
}

/** Pazartesi: gelişim, değer, maç hazırlığı, moral, antrenman sakatlıkları, kadro güvencesi. */
function weekly(state: GameState): void {
  const rng = deriveRng(state.meta.seed, 'week', state.today);
  const user = state.user.clubId;
  // Eski kayıtta personel yoksa ilk haftada oluşur.
  if (state.nextStaffId === 1) ensureStaff(state, deriveRng(state.meta.seed, 'staff', 0));
  refreshPool(state);
  lapseStaffBids(state);
  // Antrenörlerin üç alanı ayrı işler: hücumcular, savunmacılar (orta saha ikisinin ortası) ve gençler.
  const attack = state.clubs.map((c) => coachRate(c, SKILL.coach.attack));
  const defence = state.clubs.map((c) => coachRate(c, SKILL.coach.defence));
  const young = state.clubs.map((c) => coachRate(c, SKILL.coach.youth));
  const prevent = state.clubs.map((c) => preventFactor(c));
  const learn = state.clubs.map((c) => retrainFactor(c));
  const physio = state.clubs.map((c) => physioFactor(c));
  const retrainRng = deriveRng(state.meta.seed, 'retrain', state.today);
  // Hastalık kendi RNG akışını kullanır: gelişim ve antrenman sakatlığı çekilişlerini kaydırmaz.
  const illRng = deriveRng(state.meta.seed, 'illness', state.today);
  const log: { id: number; d: number }[] = [];
  coolHeat(state);
  const market = marketContext(state);
  const camp = inPreSeason(state.today);
  // Alışkanlık antrenmanı (V3) kendi RNG akışını kullanır.
  const habitRng = deriveRng(state.meta.seed, 'habit', state.today);
  // Antrenman planı oyuncu başına yeniden kullanılan tek nesnedir (`developPlayer` planı saklamaz).
  const planScratch = { rate: 0, team: 0, own: 0 };
  // Günlük programla geçen haftanın etkisi (yalnız kullanıcının kulübü; program kapalıysa null).
  const ownClub = state.clubs[user]!;
  const done = ownClub.regime.done;
  const program = programOf(state, ownClub) !== PROGRAM.basic && done.length > 0 ? weekEffect(done) : null;
  const weekNo = Math.floor(state.today / 7);
  for (const p of state.players) {
    const before = p.clubId === user ? attrTotal(p.attrs) : 0;
    const learning = p.retrain;
    if (learning >= 0 && retrainPlayer(retrainRng, p, state.today, p.clubId === null ? 1 : learn[p.clubId]!) && p.clubId === user) {
      addInboxItem(state, 'inbox.retrained', { player: fullName(p), learned: learning }, { t: 'player', id: p.id });
    }
    const club = p.clubId === null ? null : state.clubs[p.clubId]!;
    const drill = p.habitTrain;
    if (drill && trainHabit(habitRng, p, state.today, club ? club.training : 0) && p.clubId === user) {
      addInboxItem(state, drill.learn ? 'inbox.habitLearned' : 'inbox.habitDropped', { player: fullName(p), habit: drill.habit }, { t: 'player', id: p.id });
    }
    const level = club ? club.regime.intensity : 1;
    const effect = p.clubId === user ? program : null;
    let plan: typeof planScratch | undefined;
    if (club) {
      const group = groupOf(p);
      const coach = ageOn(p.birth, state.today) <= BALANCE.staff.youthAge ? young[club.id]!
        : group <= 2 ? defence[club.id]! : group === 3 ? (attack[club.id]! + defence[club.id]!) / 2 : attack[club.id]!;
      planScratch.rate = (effect ? effect.growth : TR.growth[level]!) * coach;
      planScratch.team = effect ? weekFocus(done, p.id, weekNo) : club.regime.focus;
      planScratch.own = p.focus;
      plan = planScratch;
    }
    developPlayer(rng, p, state.today, club ? club.training : 0, plan, settling(state, p, club));
    if (p.clubId === user) {
      const d = attrTotal(p.attrs) - before;
      if (d !== 0) log.push({ id: p.id, d });
    }
    p.value = marketValue(p, state.today, market);
    if (camp && club && p.injury === null && p.away <= state.today) {
      // Sezon öncesi kampı: çalışan oyuncu maç hazırlığı kazanır; izinli ya da sakat oyuncu kampı kaçırır.
      if (p.sharp < S.prepCap) p.sharp = Math.min(S.prepCap, p.sharp + S.prepGain);
    } else {
      p.sharp = Math.max(S.sharpFloor, Math.round(p.sharp - S.sharpDecay * (effect ? effect.sharpDecay : TR.sharpDecay[level]!)));
    }
    if (club && p.injury === null && p.away <= state.today && rng.float() < (S.trainingInjury * (effect ? effect.injury : TR.injury[level]!) * prevent[club.id]! * p.hidden[H.injuryProne]!) / 10) {
      const kind = pickInjuryKind(rng);
      const days = Math.max(1, Math.round(injuryDays(rng, kind) * physio[club.id]!));
      recordInjury(state, p, kind, state.today + days);
      p.injury = { kind, until: state.today + days };
      if (p.clubId === user) addInboxItem(state, 'inbox.trainingInjury', { player: fullName(p), kind, days }, { t: 'player', id: p.id });
    }
    if (club && p.injury === null && p.away <= state.today && illRng.chance(S.illness)) {
      const days = illRng.int(INJURIES[ILLNESS]!.min, INJURIES[ILLNESS]!.max);
      p.injury = { kind: ILLNESS, until: state.today + days };
      if (p.clubId === user) addInboxItem(state, 'inbox.illness', { player: fullName(p), days }, { t: 'player', id: p.id });
    }
  }
  state.user.trainLog = log;
  dynamicsWeek(state);
  for (const club of state.clubs) ensureSquad(state, club, rng);
  // Altyapı: gençler gelişir, sezon içinde U19 ligi bir tur oynar. Kendi RNG akışları vardır.
  developU19(state, deriveRng(state.meta.seed, 'u19dev', state.today));
  developReserve(state, deriveRng(state.meta.seed, 'reservedev', state.today));
  ownClub.regime.done = [];
  const month = toYmd(state.today).month;
  if (month !== 6 && month !== 7) playU19Round(state);
  scoutWeek(state);
  watchWeek(state);
  // V4.1 / T2 (C8.3): YZ kulüplerinin genç yönetimi (odak, mevki eğitimi, kış döneminde geri çağırma, plan yenilemesi).
  youthCareWeek(state);
  fillVacancies(state);
  for (const kind of completeProjects(state)) addInboxItem(state, 'inbox.projectDone', { facility: kind }, { t: 'club', id: user });
}

function contractWarnings(state: GameState): boolean {
  const club = state.clubs[state.user.clubId]!;
  const seasonEnd = fromYmd(state.season + 1, 6, 30);
  let count = 0;
  for (const p of state.players) {
    if (p.clubId === club.id && p.contract && p.contract.end <= seasonEnd) count++;
  }
  if (count === 0) return false;
  addInboxItem(state, 'inbox.contractsExpiring', { count }, { t: 'club', id: club.id });
  return true;
}

/** Olayı işler; kullanıcının dikkatini gerektiriyorsa durma nedenini döndürür. */
function handleEvent(state: GameState, event: ScheduledEvent, onPart?: (part: number) => void): StopReason | null {
  switch (event.type) {
    case 'week':
      weekly(state);
      scheduleEvent(state, event.day + 7, 'week', PRIORITY.weekly);
      return boardFirst(state) ? 'inbox' : null;
    case 'month': {
      monthlyFinance(state);
      payInstallments(state);
      const unhappy = checkRolePromises(state);
      if (unhappy > 0) addInboxItem(state, 'inbox.promisesBroken', { count: unhappy }, { t: 'club', id: state.user.clubId });
      const { year, month } = toYmd(event.day);
      scheduleEvent(state, month === 12 ? fromYmd(year + 1, 1, 1) : fromYmd(year, month + 1, 1), 'month', PRIORITY.monthly);
      const club = state.clubs[state.user.clubId]!;
      if (club.fin.balance < 0) addInboxItem(state, 'inbox.inDebt', { balance: club.fin.balance }, { t: 'finance', id: 0 });
      monthAward(state, month);
      const board = boardMonth(state);
      staffBidMonth(state);
      const nationalOffer = nationalOfferMonth(state);
      if (month === 4 || month === 6) {
        const ending = expiringStaff(state);
        if (ending > 0) addInboxItem(state, 'inbox.staffExpiring', { count: ending }, { t: 'staff', id: 0 });
      }
      if ((month === 1 || month === 4) && contractWarnings(state)) return 'inbox';
      return board || nationalOffer ? 'inbox' : null;
    }
    case 'windowOpen':
      state.transfers.window = event.arg;
      addInboxItem(state, 'inbox.windowOpen', { window: event.arg });
      if (event.arg === 2) penaltyRisk(state);
      directorReport(state);
      return null;
    case 'windowClose':
      addInboxItem(state, 'inbox.windowClosed', { window: state.transfers.window });
      state.transfers.window = 0;
      closePenaltyWindow(state);
      refreshEuroLists(state);
      return null;
    case 'seasonEnd':
      endSeason(state);
      return 'seasonEnd';
    case 'newSeason':
      startSeason(state, onPart);
      return 'inbox';
  }
}

/** Bir sonraki güne geçer ve o günün boru hattını çalıştırır. */
function runDay(state: GameState, { onMatch, onPart }: Pick<AdvanceOptions, 'onMatch' | 'onPart'>): StopReason | null {
  nightly(state);
  state.today += 1;
  expirePress(state);
  let stop: StopReason | null = null;
  for (let event = popDueEvent(state, state.today); event; event = popDueEvent(state, state.today)) {
    const reason = handleEvent(state, event, onPart);
    if (reason === 'seasonEnd' || (reason !== null && stop === null)) stop = reason;
  }
  // Dönemin son günleri: bir kez hatırlatılır, açılış ve kapanış haberleri gibi oyunu durdurmaz. İleti günler sonra okunabildiği
  // için kalan gün değil kapanış tarihi yazılır (tarih parametreleri `inboxParams`ın ortak adlarını taşır).
  if (windowDaysLeft(state) === BALANCE.transfer.closingNotice) {
    const close = toYmd(state.today + BALANCE.transfer.closingNotice);
    addInboxItem(state, 'inbox.windowClosing', { window: state.transfers.window, joinDay: close.day, joinMonth: close.month, joinYear: close.year });
  }
  // Planlı geçişler günün olaylarından (dönem açılışı, sezon devri) sonra, transfer gününden ve maçlardan önce işler.
  if (runPlannedMoves(state) && stop === null) stop = 'inbox';
  if (transferDay(state) && stop === null) stop = 'inbox';
  // Lig/kıta kayıt listeleri günün transferlerinden sonra eşitlenir; kupa yükü dinlenmeyi kısaltan lig maçı ertelenir.
  syncRegistrations(state);
  reviewRest(state);

  const [from, to] = fixturesOn(state, state.today);
  if (to > from) {
    const incomes = new Map<number, number>();
    const income = (club: Club) => {
      let value = incomes.get(club.id);
      if (value === undefined) {
        value = expectedIncome(state, club);
        incomes.set(club.id, value);
      }
      return value;
    };
    const user = state.user.clubId;
    for (let i = from; i < to; i++) {
      const fixture = state.fixtures[i]!;
      if (fixture.played || fixture.home < 0) continue;
      if (fixture.home === user || fixture.away === user) {
        state.pending = { kind: 'match', fixture: fixture.id };
        openPress(state, fixture, 0);
        stop = 'match';
      } else {
        if (fixtureIsActive(state, fixture)) {
          const match = simulateFixture(state, fixture, income);
          onMatch?.(match, fixture);
        } else quickFixture(state, fixture, income);
      }
    }
  }
  // Hazırlık maçları kulübün resmî maçıyla aynı güne düşmez (`comp/friendlies.ts`).
  if (playFriendlies(state)) stop = 'match';
  lapseNationalOffer(state);
  intlDay(state);
  return stop;
}

function pendingStop(state: GameState): StopReason | null {
  // Kovulan menajer yeni kulübünü seçmeden gün ilerlemez (sezon sonu özeti önce kapanır).
  if (state.pending === null && state.user.fired) state.pending = { kind: 'fired' };
  // Yönetilen milli takımın maçı: aynı güne kulüp maçı düştüyse o bittikten sonra sıraya girer.
  openNationalMatch(state);
  if (state.pending === null) return null;
  return state.pending.kind;
}

/** Yarım kalabilen gün ilerlemesi: `advance` bunu tek seferde, Worker'ın önden hazırlaması gün gün bitirir. */
export interface AdvanceRun {
  readonly state: GameState;
  readonly maxDays: number;
  readonly inboxBefore: number;
  /** Şimdiye kadar geçen gün. */
  days: number;
  /** Durma nedeni; ilerleme sürüyorsa null. */
  stop: StopReason | null;
}

export function beginAdvance(state: GameState, maxDays = 1): AdvanceRun {
  const max = Math.min(Math.max(1, Math.floor(maxDays)), MAX_ADVANCE_DAYS);
  return { state, maxDays: max, inboxBefore: state.nextInboxId, days: 0, stop: pendingStop(state) };
}

/** Bir gün ilerler. İlerleme sürüyorsa true; durma noktasında (ya da zaten durmuşsa) false. */
export function stepAdvance(run: AdvanceRun, options: Omit<AdvanceOptions, 'maxDays'> = {}): boolean {
  if (run.stop !== null) return false;
  const { state } = run;
  // Gün boyunca özellikler yalnızca haftalık gelişimle değişir (`develop.ts` satırları bildirir): mevki puanı satırları
  // gün içinde bir kez doğrulanır (`withRatingTrust`).
  const reason = withRatingTrust(() => runDay(state, options));
  run.days++;
  options.onDay?.(run.days, run.maxDays);
  const halt = pendingStop(state);
  if (halt === 'fired' || halt === 'intl') run.stop = halt;
  else if (reason !== null) run.stop = reason;
  else if (run.days >= run.maxDays) run.stop = 'maxDays';
  return run.stop === null;
}

export function advanceResult(run: AdvanceRun): AdvanceResult {
  return { daysAdvanced: run.days, stop: run.stop ?? 'maxDays', newInboxItems: run.state.nextInboxId - run.inboxBefore };
}

/** Sıradaki gün yeni sezonu mu kuruyor (yılın açık ara en ağır günü). */
export function seasonStartsNext(state: GameState): boolean {
  return state.queue.some((event) => event.type === 'newSeason' && event.day <= state.today + 1);
}

export function advance(state: GameState, options: AdvanceOptions = {}): AdvanceResult {
  const run = beginAdvance(state, options.maxDays ?? 1);
  while (stepAdvance(run, options));
  return advanceResult(run);
}
