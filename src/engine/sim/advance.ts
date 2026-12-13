/**
 * Oyun döngüsü: zamanı gün gün ilerletir.
 *
 * Her gün sabit sırayla işlenir: gece toparlanması → takvim ilerler → kuyruk olayları (hafta, ay,
 * transfer dönemi, sezon sonu, yeni sezon) → transfer pazarı → günün maçları. Kullanıcının maçı
 * oynanmaz; `pending` olarak bırakılır ve ilerleme durur.
 */

import { developU19, playU19Round } from '../youth/u19';
import { scoutWeek } from '../scout/scouting';
import { completeProjects } from '../finance/facilities';
import { dynamicsWeek } from '../dynamics/dynamics';
import { monthAward } from '../career/records';
import { intlDay } from '../intl/intl';
import { coachFactor, ensureStaff, physioFactor } from '../staff/staff';
import { BALANCE } from '../balance';
import { boardMonth, fillVacancies } from '../career/managers';
import { expirePress, openPress } from '../career/press';
import { fixtureIsActive, refreshEuroLists } from '../comp/cup';
import { SEASON_KICKOFF } from '../comp/schedule';
import { endSeason, ensureSquad, startSeason } from '../comp/season';
import { fromYmd, toYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { expectedIncome, monthlyFinance } from '../finance/finance';
import { A, H } from '../model/attrs';
import type { MatchState } from '../match/types';
import type { Club, Fixture, GameState, ScheduledEvent } from '../model/state';
import { developPlayer, retrainPlayer } from '../player/develop';
import { trainHabit } from '../player/habits';
import { settling } from '../player/personality';
import { ILLNESS, INJURIES, injuryDays, pickInjuryKind } from '../player/injury';
import { marketContext, marketValue } from '../player/value';
import { transferDay } from '../transfer/ai';
import { watchWeek } from '../transfer/insight';
import { coolHeat } from '../transfer/market';
import { checkRolePromises } from '../transfer/contract';
import { payInstallments } from '../transfer/deal';
import { fullName } from '../transfer/market';
import { addInboxItem } from './inbox';
import { fixturesOn, simulateFixture } from './matchday';
import { popDueEvent, PRIORITY, scheduleEvent } from './queue';
import { quickFixture } from './quick';

const S = BALANCE.sim;
const TR = BALANCE.training;

/** Gün ilerlemesinin neden durduğu. */
export type StopReason = 'maxDays' | 'match' | 'inbox' | 'seasonEnd' | 'fired';

export interface AdvanceOptions {
  /** En fazla kaç gün ilerlenecek (varsayılan 1). Durma noktasına gelinirse daha erken biter. */
  maxDays?: number;
  /** Her gün işlendikten sonra çağrılır (ilerleme göstergesi için). Durumu değiştirmemelidir. */
  onDay?: (done: number, total: number) => void;
  /** Arka planda oynanan her maçtan sonra çağrılır (denge ölçümleri için). Durumu değiştirmemelidir. */
  onMatch?: (match: MatchState, fixture: Fixture) => void;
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
  let back = 0;
  for (const p of state.players) {
    if (p.away !== 0 && p.away <= today) {
      p.away = 0;
      if (p.clubId === user) back++;
    }
    if (p.injury !== null && p.injury.until <= today) {
      // Hastalıktan dönen oyuncu sakatlıktan dönmüş sayılmaz: tekrar sakatlanma riski artmaz, ama zayıf düşmüştür.
      if (p.injury.kind === ILLNESS) {
        p.ill = today;
        p.cond = Math.min(p.cond, S.illnessCond);
        p.sharp = Math.max(S.sharpFloor, p.sharp - S.illnessSharp);
      } else p.back = today;
      p.injury = null;
      if (p.clubId === user) addInboxItem(state, 'inbox.recovered', { player: fullName(p) }, { t: 'player', id: p.id });
    }
    if (p.cond < 100) {
      const regime = p.clubId === null ? 1 : state.clubs[p.clubId]!.regime.intensity;
      // Ağır maçtan sonraki ilk geceler toparlanma yavaştır.
      const heavy = p.played > 0 && today - p.played <= S.slowNights ? S.slowRecovery : 1;
      // Toparlanma: doğal kondisyon (V3) ağır basar, dayanıklılık da katkı verir.
      const fitness = p.attrs[A.naturalFitness]! * 0.6 + p.attrs[A.stamina]! * 0.4;
      const gain = S.recovery * heavy * (0.6 + (0.4 * fitness) / 100) * (p.injury !== null ? 0.5 : 1) * TR.recovery[regime]!;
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
  const coach = state.clubs.map((c) => coachFactor(c));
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
  for (const p of state.players) {
    const before = p.clubId === user ? attrTotal(p.attrs) : 0;
    const learning = p.retrain;
    if (learning >= 0 && retrainPlayer(retrainRng, p, state.today) && p.clubId === user) {
      addInboxItem(state, 'inbox.retrained', { player: fullName(p), learned: learning }, { t: 'player', id: p.id });
    }
    const club = p.clubId === null ? null : state.clubs[p.clubId]!;
    const drill = p.habitTrain;
    if (drill && trainHabit(habitRng, p, state.today, club ? club.training : 0) && p.clubId === user) {
      addInboxItem(state, drill.learn ? 'inbox.habitLearned' : 'inbox.habitDropped', { player: fullName(p), habit: drill.habit }, { t: 'player', id: p.id });
    }
    const level = club ? club.regime.intensity : 1;
    const plan = club ? { rate: TR.growth[level]! * coach[club.id]!, team: club.regime.focus, own: p.focus } : undefined;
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
      p.sharp = Math.max(S.sharpFloor, Math.round(p.sharp - S.sharpDecay * TR.sharpDecay[level]!));
    }
    if (club && p.injury === null && p.away <= state.today && rng.float() < (S.trainingInjury * TR.injury[level]! * p.hidden[H.injuryProne]!) / 10) {
      const kind = pickInjuryKind(rng);
      const days = Math.max(1, Math.round(injuryDays(rng, kind) * physio[club.id]!));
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
  const month = toYmd(state.today).month;
  if (month !== 6 && month !== 7) playU19Round(state);
  scoutWeek(state);
  watchWeek(state);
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
function handleEvent(state: GameState, event: ScheduledEvent): StopReason | null {
  switch (event.type) {
    case 'week':
      weekly(state);
      scheduleEvent(state, event.day + 7, 'week', PRIORITY.weekly);
      return null;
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
      if ((month === 1 || month === 4) && contractWarnings(state)) return 'inbox';
      return board ? 'inbox' : null;
    }
    case 'windowOpen':
      state.transfers.window = event.arg;
      addInboxItem(state, 'inbox.windowOpen', { window: event.arg });
      return null;
    case 'windowClose':
      addInboxItem(state, 'inbox.windowClosed', { window: state.transfers.window });
      state.transfers.window = 0;
      refreshEuroLists(state);
      return null;
    case 'seasonEnd':
      endSeason(state);
      return 'seasonEnd';
    case 'newSeason':
      startSeason(state);
      return 'inbox';
  }
}

/** Bir sonraki güne geçer ve o günün boru hattını çalıştırır. */
function runDay(state: GameState, onMatch?: (match: MatchState, fixture: Fixture) => void): StopReason | null {
  nightly(state);
  state.today += 1;
  expirePress(state);
  let stop: StopReason | null = null;
  for (let event = popDueEvent(state, state.today); event; event = popDueEvent(state, state.today)) {
    const reason = handleEvent(state, event);
    if (reason === 'seasonEnd' || (reason !== null && stop === null)) stop = reason;
  }
  if (transferDay(state) && stop === null) stop = 'inbox';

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
  intlDay(state);
  return stop;
}

function pendingStop(state: GameState): StopReason | null {
  // Kovulan menajer yeni kulübünü seçmeden gün ilerlemez (sezon sonu özeti önce kapanır).
  if (state.pending === null && state.user.fired) state.pending = { kind: 'fired' };
  if (state.pending === null) return null;
  return state.pending.kind === 'match' ? 'match' : state.pending.kind === 'fired' ? 'fired' : 'seasonEnd';
}

export function advance(state: GameState, options: AdvanceOptions = {}): AdvanceResult {
  const maxDays = Math.min(Math.max(1, Math.floor(options.maxDays ?? 1)), MAX_ADVANCE_DAYS);
  const inboxBefore = state.nextInboxId;
  let days = 0;
  let stop: StopReason = pendingStop(state) ?? 'maxDays';
  if (stop !== 'maxDays') return { daysAdvanced: 0, stop, newInboxItems: 0 };
  while (days < maxDays) {
    const reason = runDay(state, options.onMatch);
    days++;
    options.onDay?.(days, maxDays);
    const fired = pendingStop(state) === 'fired';
    if (fired || reason !== null) {
      stop = fired ? 'fired' : reason!;
      break;
    }
  }
  return { daysAdvanced: days, stop, newInboxItems: state.nextInboxId - inboxBefore };
}
