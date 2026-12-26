/**
 * Maç günü: kadroların hazırlanması, maçın kurulması ve sonucun dünyaya işlenmesi.
 * Kullanıcının maçı da arka plandaki maçlar da buradan geçer.
 */

import { drillOf } from '../player/weekPlan';
import { watchMatch as watchMatch_i } from '../scout/scouting';
import { BALANCE as BALANCE_i } from '../balance';
import { applyCupResult as applyCupResult_i, applyLeagueResult as applyLeagueResult_i, fixtureRules as fixtureRules_i, hasVar, isBigMatch as isBigMatch_i, isContinental as isContinental_i, isNeutral as isNeutral_i, noteFirstLeg as noteFirstLeg_i, tieContext as tieContext_i, wipeYellowsAfter as wipeYellowsAfter_i } from '../comp/cup';
import { applyTravel as applyTravel_i } from '../comp/travel';
import { applyRestRisk as applyRestRisk_i } from '../comp/restRisk';
import { stakeOutcome as stakeOutcome_i } from '../comp/tie';
import { coachOf as coachOf_i, managerOf as managerOf_i } from '../career/managers';
import { planMatch as planMatch_i } from '../career/matchPlan';
import { chooseShape as chooseShape_i, SHAPE_WHY as SHAPE_WHY_i, shapeContext as shapeContext_i, type ShapeChoice } from '../career/shapeChoice';
import { avoidMask as avoidMask_i, coachLens as coachLens_i, matchStyle as matchStyle_i, noteMeeting as noteMeeting_i } from '../career/coachStyle';
import { youthLens } from '../youth/aiDevelop';
import { noteShown as noteShown_i } from '../career/observe';
import { deriveRng as deriveRng_i } from '../core/rng';
import { earn as earn_i, L as L_i, spend as spend_i } from '../finance/ledger';
import { attendance as attendance_i, matchdayIncome as matchdayIncome_i } from '../finance/tickets';
import { P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import { isFriendly } from '../model/friendly';
import type { Club, Fixture, GameState, Player, Tactic } from '../model/state';
import { createMatch as createMatch_i, playToEnd as playToEnd_i } from '../match/engine';
import { matchRatings as matchRatings_i, minutesPlayed as minutesPlayed_i, positionPlayed as positionPlayed_i } from '../match/rating';
import { planLog as planLog_i } from '../match/planLog';
import { keeperLine as keeperLine_i } from '../match/keeper';
import { penSideOfMatch as penSideOfMatch_i } from '../match/shootout';
import { weatherOf } from '../match/weather';
import { COACH as COACH_i, CT as CT_i, EV as EV_i, SHOT as SHOT_i, type MatchReport, type MatchState, type ReportPlayer } from '../match/types';
import { injuryDays as injuryDays_i } from '../player/injury';
import { pickLineup as pickLineup_i } from '../tactics/select';
import { changeFormation as changeFormation_i, cloneTactic as cloneTactic_i, tacticProblems as tacticProblems_i } from '../tactics/tactic';
import { physioFactor as physioFactor_i } from '../staff/staff';
import { noteAppearance as noteAppearance_i } from '../transfer/deal';
import { bookCards as bookCards_i, cardRulesOf as cardRulesOf_i, fixtureComp as fixtureComp_i, fixtureDisc as fixtureDisc_i, fixtureScope as fixtureScope_i, recordMatch as recordMatch_i, serveBan as serveBan_i, statLine as statLine_i, yellowLimitOf as yellowLimitOf_i } from '../player/stats';
import { benchFor as benchFor_i, canPlay as canPlay_i, findPlayer as findPlayer_i, squadOf as squadOf_i } from '../world/lookup';
import { addInboxItem as addInboxItem_i } from './inbox';
import { recordInjury } from '../player/value';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const watchMatch = watchMatch_i;
const BALANCE = BALANCE_i;
const applyCupResult = applyCupResult_i;
const applyLeagueResult = applyLeagueResult_i;
const fixtureRules = fixtureRules_i;
const isBigMatch = isBigMatch_i;
const isContinental = isContinental_i;
const isNeutral = isNeutral_i;
const noteFirstLeg = noteFirstLeg_i;
const tieContext = tieContext_i;
const wipeYellowsAfter = wipeYellowsAfter_i;
const applyTravel = applyTravel_i;
const applyRestRisk = applyRestRisk_i;
const stakeOutcome = stakeOutcome_i;
const coachOf = coachOf_i;
const planMatch = planMatch_i;
const chooseShape = chooseShape_i;
const SHAPE_WHY = SHAPE_WHY_i;
const shapeContext = shapeContext_i;
const coachLens = coachLens_i;
const matchStyle = matchStyle_i;
const avoidMask = avoidMask_i;
const managerOf = managerOf_i;
const noteMeeting = noteMeeting_i;
const noteShown = noteShown_i;
const deriveRng = deriveRng_i;
const earn = earn_i;
const L = L_i;
const spend = spend_i;
const attendance = attendance_i;
const matchdayIncome = matchdayIncome_i;
const P = P_i;
const POS_LINE = POS_LINE_i;
const createMatch = createMatch_i;
const playToEnd = playToEnd_i;
const matchRatings = matchRatings_i;
const minutesPlayed = minutesPlayed_i;
const positionPlayed = positionPlayed_i;
const planLog = planLog_i;
const keeperLine = keeperLine_i;
const penSideOfMatch = penSideOfMatch_i;
const CT = CT_i;
const COACH = COACH_i;
const EV = EV_i;
const SHOT = SHOT_i;
const injuryDays = injuryDays_i;
const pickLineup = pickLineup_i;
const cloneTactic = cloneTactic_i;
const changeFormation = changeFormation_i;
const tacticProblems = tacticProblems_i;
const physioFactor = physioFactor_i;
const noteAppearance = noteAppearance_i;
const bookCards = bookCards_i;
const cardRulesOf = cardRulesOf_i;
const fixtureComp = fixtureComp_i;
const fixtureDisc = fixtureDisc_i;
const fixtureScope = fixtureScope_i;
const recordMatch = recordMatch_i;
const serveBan = serveBan_i;
const statLine = statLine_i;
const yellowLimitOf = yellowLimitOf_i;
const benchFor = benchFor_i;
const canPlay = canPlay_i;
const findPlayer = findPlayer_i;
const squadOf = squadOf_i;
const addInboxItem = addInboxItem_i;

const S = BALANCE.sim;

/**
 * Kıta kupası haftası mı: bu maç kıta kupası maçı değilse ve kulübün `rotation.gapDays` gün ya da daha yakınında
 * (önce ya da sonra) bir kıta kupası maçı varsa doğru. Kıta kupası maçının kendisinde hoca en güçlü 11'ini sürer.
 */
export function nearContinental(state: GameState, club: Club, fixture: Fixture): boolean {
  const own = fixture.cup >= 0 ? state.cups[fixture.cup] : undefined;
  if (own && isContinental(own)) return false;
  const gap = BALANCE.rotation.gapDays;
  for (let day = fixture.day - gap; day <= fixture.day + gap; day++) {
    if (day === fixture.day) continue;
    const [from, to] = fixturesOn(state, day);
    for (let i = from; i < to; i++) {
      const f = state.fixtures[i]!;
      if (f.cup < 0 || (f.home !== club.id && f.away !== club.id)) continue;
      if (isContinental(state.cups[f.cup]!)) return true;
    }
  }
  return false;
}

/**
 * YZ hocasının kıta kupası haftasındaki seçim gözlüğü: yorgun (kondisyonu `tiredAt` altındaki) oyuncu olduğundan
 * daha yorgun sayılır, böylece yakın değerdeki dinç yedek ilk 11'e girer. Oyuncuların kendisi değişmez (kopya).
 */
function congestedSquad(squad: readonly Player[]): Player[] {
  const R = BALANCE.rotation;
  return squad.map((p) => (p.cond < R.tiredAt ? { ...p, cond: Math.max(1, Math.round(p.cond - R.aiCongestRest * (R.tiredAt - p.cond))) } : p));
}

/**
 * M1b: iki YZ hocasının maç önü yerleşim kararı, ikisi de maçtan önceki aynı durumdan (biri öbürünün yeni kadrosunu
 * görmeden). Tam motor (`setupMatch`) ve hızlı maç (`quick.ts`) bu tek fonksiyonu kullanır: iki model aynı kararı verir.
 */
export function preMatchShapes(state: GameState, fixture: Fixture, disc: number): [ShapeChoice | null, ShapeChoice | null] {
  const pick = (id: number, oppId: number): ShapeChoice | null => {
    const club = state.clubs[id];
    if (!club || club.id === state.user.clubId) return null;
    const available = (p: Player) => canPlay(state, club, p, disc);
    const loaded = nearContinental(state, club, fixture);
    return chooseShape(state, club, oppId >= 0 ? state.clubs[oppId] : undefined, squadOf(state, club).filter(available), shapeContext(state, club, fixture, loaded));
  };
  return [pick(fixture.home, fixture.away), pick(fixture.away, fixture.home)];
}

/**
 * Maçtan önce kadroyu hazırlar. YZ kulübü baştan seçer. Kullanıcının kalıcı taktiğinde yalnızca kulüpten ayrılanların
 * yeri onarılır; sakat, cezalı ya da kayıtsız oyuncu ilk 11'de kalır ve yalnız o maçın kopyasında değiştirilir
 * (bkz. `fillForMatch`), böylece dönünce yerini kendiliğinden geri alır.
 */
export function prepareLineup(state: GameState, club: Club, disc = 0, fixture?: Fixture, pre?: ShapeChoice | null): ShapeChoice | null {
  const squad = squadOf(state, club);
  const bench = benchFor(state, club, disc);
  // Ceza kapsama göredir: ligde cezalı oyuncu kupada, kupada cezalı oyuncu ligde oynayabilir.
  const available = (p: Player) => canPlay(state, club, p, disc);
  if (club.id !== state.user.clubId) {
    const loaded = fixture !== undefined && nearContinental(state, club, fixture);
    // V4.1 / M1: maç önü diziliş ve varyant seçimi (kadro, hocanın anlayışı, rakibin görülen oyunu, yük).
    let choice: ShapeChoice | null = pre ?? null;
    if (fixture && pre === undefined) {
      const oppId = fixture.home === club.id ? fixture.away : fixture.home;
      choice = chooseShape(state, club, oppId >= 0 ? state.clubs[oppId] : undefined, squad.filter(available), shapeContext(state, club, fixture, loaded));
    }
    if (choice && (choice.formation !== club.tactic.formation || choice.variant !== club.tactic.variant)) changeFormation(club.tactic, choice.formation, choice.variant);
    // Hocanın gözlüğü (C6): gençlere güveni ve rotasyon eğilimi seçimi biraz iter.
    // V4.1 / T2 (C8.3): süre hedefinin gerisindeki genç biraz öne alınır (`youth/aiDevelop.ts`).
    const cupOwn = fixture !== undefined && fixture.cup >= 0 ? state.cups[fixture.cup] : undefined;
    const domesticCup = cupOwn !== undefined && !isContinental(cupOwn);
    pickLineup(club.tactic, youthLens(state, club, coachLens(state, club, loaded ? congestedSquad(squad) : squad), domesticCup), available, bench, false);
    return choice;
  }
  const tactic = club.tactic;
  const ids = new Set(squad.map((p) => p.id));
  const inXi = new Set<number>();
  for (const slot of tactic.slots) if (slot.player !== null && ids.has(slot.player)) inXi.add(slot.player);
  if (inXi.size < tactic.slots.length || tactic.bench.length === 0 || tactic.bench.some((id) => !ids.has(id))) {
    refill(tactic, squad, (p) => inXi.has(p.id) || available(p), (id) => ids.has(id), bench);
  }
  // Kıta kupası için kurulan geniş kulübe lig maçına taşınmaz.
  if (tactic.bench.length > bench) tactic.bench.length = bench;
  return null;
}

/**
 * Taktiğin boş ve geçersiz yerlerini doldurur; `ok` oyuncuların yeri oynamaz. Kullanıcının seçtiği yedekler, kaptan ve
 * duran top oyuncuları `stays` dediği sürece korunur; kulübede boşalan yerler otomatik seçimle tamamlanır.
 */
function refill(tactic: Tactic, squad: readonly Player[], ok: (p: Player) => boolean, stays: (id: number) => boolean, limit: number): void {
  const chosen = tactic.bench;
  const takers = [tactic.pens, tactic.freeKicks, tactic.corners, tactic.captain];
  pickLineup(tactic, squad, ok, limit, true);
  const taken = new Set<number>();
  for (const slot of tactic.slots) if (slot.player !== null) taken.add(slot.player);
  const bench: number[] = [];
  const add = (id: number): void => {
    if (bench.length >= limit || taken.has(id)) return;
    taken.add(id);
    bench.push(id);
  };
  const isKeeper = (id: number): boolean => squad.some((p) => p.id === id && p.pos[P.GK]! >= 15);
  for (const id of chosen) if (stays(id)) add(id);
  const keeper = bench.some(isKeeper);
  for (const id of tactic.bench) if (!keeper || !isKeeper(id)) add(id);
  tactic.bench = bench;
  const [pens, freeKicks, corners, captain] = takers.map((id) => (id !== null && stays(id) ? id : null)) as [number | null, number | null, number | null, number | null];
  Object.assign(tactic, { pens, freeKicks, corners, captain });
}

/**
 * Taktiğin yalnız bu maçta kullanılacak kopyası: oynayamayanların (sakat, cezalı, izinli, kayıtsız, ayrılmış) yeri ve
 * yedek kulübesi doldurulur, oynayabilenlerin yeri oynamaz. Verilen taktik değişmez.
 */
function fillForMatch(state: GameState, club: Club, base: Tactic, disc: number): Tactic {
  const next = cloneTactic(base);
  const squad = squadOf(state, club);
  const limit = benchFor(state, club, disc);
  const fit = new Set<number>();
  for (const p of squad) if (canPlay(state, club, p, disc)) fit.add(p.id);
  const valid = next.slots.every((s) => s.player !== null && fit.has(s.player)) && next.bench.length > 0 && next.bench.every((id) => fit.has(id));
  if (!valid) {
    refill(next, squad, (p) => fit.has(p.id), (id) => fit.has(id), limit);
    // Oynayabilen 11 kişi yoksa eksik yerler oynayamayanlarla tamamlanır: onlar da kendi yerinde kalır.
    base.slots.forEach((slot, i) => {
      if (slot.player === null || fit.has(slot.player)) return;
      const j = next.slots.findIndex((s) => s.player === slot.player);
      if (j < 0 || j === i) return;
      next.slots[j]!.player = next.slots[i]!.player;
      next.slots[i]!.player = slot.player;
    });
  }
  if (next.bench.length > limit) next.bench.length = limit;
  return next;
}

/**
 * Kullanıcının bu maç için seçtiği taktik (yeni nesne): "yalnızca bu maç" planı varsa o, yoksa kalıcı taktik. Tek maçlık
 * plan kalıcı taktikle aynı dizilişteyse ilk 11, yedekler, kaptan ve duran top oyuncuları kalıcı taktikten alınır (plan
 * kurulduktan sonra yapılan kadro değişiklikleri geçerli kalsın); yapısı bozuk tek maçlık plan yok sayılır. Duran top düzeni
 * plana aittir (kayıtlı düzenle gelebilir); sonradan elle değiştirilen ayarı `setUserTactic` plana da yazar.
 */
function chosenTactic(state: GameState, club: Club): Tactic {
  const once = state.user.oneOff;
  const base = club.tactic;
  if (!once) return cloneTactic(base);
  const next = cloneTactic(once);
  // Rakibe özel talimat sıradaki rakibe verilir: hangi düzenle çıkılırsa çıkılsın geçerlidir.
  next.watch = base.watch.map((w) => ({ ...w }));
  if (next.formation === base.formation && next.variant === base.variant) {
    next.slots.forEach((slot, i) => (slot.player = base.slots[i]!.player));
    next.bench = [...base.bench];
    next.captain = base.captain;
    next.pens = base.pens;
    next.freeKicks = base.freeKicks;
    next.corners = base.corners;
    return next;
  }
  const broken = tacticProblems(next).some((p) => p !== 'empty');
  return broken ? cloneTactic(base) : next;
}

export type SwapReason = 'injury' | 'suspension' | 'left' | 'other';

/** Kullanıcının seçtiği ilk 11'de bu maçta oynayamayacak oyuncular ve yalnız bu maçlık yerlerine girecekler. */
export function lineupSwaps(state: GameState, club: Club, disc: number): { out: number; in: number; reason: SwapReason }[] {
  const base = chosenTactic(state, club);
  const next = fillForMatch(state, club, base, disc);
  const playing = new Set(next.slots.map((s) => s.player));
  const out: { out: number; in: number; reason: SwapReason }[] = [];
  base.slots.forEach((slot, i) => {
    const id = slot.player;
    const sub = next.slots[i]!.player;
    if (id === null || sub === null || playing.has(id)) return;
    const p = findPlayer(state, id);
    const reason = !p || p.clubId !== club.id ? 'left' : p.injury !== null && p.injury.until > state.today ? 'injury' : p.susp[disc]! > 0 ? 'suspension' : 'other';
    out.push({ out: id, in: sub, reason });
  });
  return out;
}

/** Hocanın bu rakibe karşı denemeyeceği tepkiler (kullanıcının kulübünde ve menajersiz kulüpte 0). */
function rivalAvoid(state: GameState, club: Club, opp: Club): number {
  return club.id === state.user.clubId ? 0 : avoidMask(state, managerOf(state, club), opp);
}

export function setupMatch(state: GameState, fixture: Fixture, verbose: boolean, auto: [boolean, boolean]): MatchState {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const disc = fixtureDisc(state, fixture);
  // Kullanıcının tarafı: yardımcı hoca orada yalnızca zorunlu işleri yapar, oyun planına dokunmaz (bkz. aiTick).
  const hands = home.id === state.user.clubId ? 0 : away.id === state.user.clubId ? 1 : -1;
  const mine = hands < 0 ? null : hands === 0 ? home : away;
  if (mine) prepareLineup(state, mine, disc, fixture);
  const own = mine ? fillForMatch(state, mine, chosenTactic(state, mine), disc) : null;
  // Rakip hoca kullanıcının sahaya çıkacak (sakatların yeri dolmuş) ilk 11'ini görür: kalıcı taktiğin yerine hazırlık
  // boyunca maçlık kopya durur, sonra kalıcı taktik geri konur. Tek maçlık plan rakibe gösterilmez.
  const kept = mine ? mine.tactic : null;
  if (mine) mine.tactic = fillForMatch(state, mine, mine.tactic, disc);
  const pre = preMatchShapes(state, fixture, disc);
  const prep = (club: Club, choice: ShapeChoice | null) => (club === mine ? null : prepareLineup(state, club, disc, fixture, choice));
  const shapes = [prep(home, pre[0]), prep(away, pre[1])];
  // YZ menajer o maça özel plan kurar; kullanıcının taktiğine dokunulmaz.
  const homePlan = planMatch(state, home, away, true, fixture, nearContinental(state, home, fixture));
  const awayPlan = planMatch(state, away, home, false, fixture, nearContinental(state, away, fixture));
  if (mine && kept) mine.tactic = kept;
  // V4.1: yerleşimini bu maç için değiştiren hocanın karar kaydı (ana etken, bakılan yerleşim sayısı).
  [homePlan, awayPlan].forEach((plan, i) => {
    const c = shapes[i];
    if (c && c.why !== SHAPE_WHY.keep) plan.log.push(COACH.planShape, c.why, c.candidates);
  });
  const tieAgg = fixture.cup >= 0 ? tieContext(state, fixture) : null;
  if (own) (hands === 0 ? homePlan : awayPlan).tactic = own;
  const ms = createMatch({
    fixture: fixture.id,
    seed: state.meta.seed,
    season: state.season,
    clubs: [home.id, away.id],
    tactics: [homePlan.tactic, awayPlan.tactic],
    coaches: [coachOf(state, home), coachOf(state, away)],
    styles: [matchStyle(state, home), matchStyle(state, away)],
    // V4.1 / M1b: bu rakibe karşı geçen sefer işe yaramayıp geri alınan tepkiler bu maçta denenmez.
    avoid: [rivalAvoid(state, home, away), rivalAvoid(state, away, home)],
    reads: [homePlan.read, awayPlan.read],
    logs: [homePlan.log, awayPlan.log],
    squads: [squadOf(state, home), squadOf(state, away)],
    subsAllowed: fixtureRules(state, fixture).subs,
    verbose,
    auto,
    drills: [drillOf(state, home), drillOf(state, away)],
    neutral: isNeutral(state, fixture),
    big: isBigMatch(state, fixture),
    today: state.today,
    hands,
    weather: weatherOf(state, fixture),
    video: hasVar(state, fixture),
    // Turu belirleyen kupa maçı: toplam skor eşit biterse uzatma oynanır.
    ...(tieAgg ? { tieAgg } : {}),
  });
  // V4.1 / D9.4: kısa dinlenme ve kıta kupası yolculuğu maç içi sakatlık olasılığını doğrudan büyütür.
  applyRestRisk(state, ms);
  // Hazırlık maçı düşük tempoda geçer: sakatlık olasılığı hızlı modeldeki kadar düşer.
  if (isFriendly(fixture)) for (const mp of ms.players) mp.relapse *= BALANCE.friendly.injury;
  return ms;
}

export function bump(list: number[], value: number, max: number): void {
  list.push(value);
  if (list.length > max) list.shift();
}

/** Biten maçın sonucunu dünyaya işler: fikstür, tablo, oyuncu istatistikleri, kondisyon, kart, sakatlık, gelir. */
/** Yalnız oynanan maç için verilenler biter: tek maçlık plan ve rakibe özel talimat. */
export function closeOneMatch(state: GameState): void {
  state.user.oneOff = null;
  state.clubs[state.user.clubId]!.tactic.watch = [];
}

export function applyMatchResult(
  state: GameState, fixture: Fixture, ms: MatchState, expectedIncome: (club: Club) => number,
): MatchReport {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const [hg, ag] = ms.score;
  const userClub = state.user.clubId;
  const involvesUser = home.id === userClub || away.id === userClub;
  // Yalnızca bu maç için kurulan plan maçla birlikte biter.
  if (involvesUser) closeOneMatch(state);

  fixture.played = true;
  fixture.hg = hg;
  fixture.ag = ag;
  fixture.att = attendance(state, home, away);
  fixture.goals = [];
  for (const e of ms.events) {
    // Bayraklar (views/rivalAnalysis.ts GOAL_FLAG): taraf, 2 penaltı; V4.1: 8 türü yazılı, 16 kafa, 32 doğrudan serbest vuruş, 64 kornerden, 128 korner bilgisi var
    // (rakip analizinde duran top ve hava topu bulgusu; eski kayıttaki gollerde 8 yoktur, türü bilinmez sayılır).
    if (e.t === EV.goal) {
      const kind = (e.x === SHOT.penalty ? 2 : 0) + 8 + (e.x === SHOT.header ? 16 : 0) + (e.x === SHOT.freeKick ? 32 : 0) + (e.ck === 1 ? 64 : 0) + 128;
      fixture.goals.push(e.m, e.p, e.s + kind);
    }
  }
  applyLeagueResult(state, fixture);
  earn(home, L.tickets, matchdayIncome(state, home, fixture.att, expectedIncome(home)));
  // Penaltılara giderse maçı bitiren oyuncular atar, maçı bitiren kaleci bekler (rövanş berabere bitmese de
  // toplam skor eşit olabilir: atıcılar her kupa maçında maçı bitirenlerden kurulur). Uzatma golleri ayrıca yazılır.
  const extraGoals = ms.reg.length === 2 ? [hg - ms.reg[0]!, ag - ms.reg[1]!] : undefined;
  const pens = applyCupResult(state, fixture, fixture.cup >= 0 ? [penSideOfMatch(ms, 0), penSideOfMatch(ms, 1)] : undefined, extraGoals);
  // Sonucun takımlar için anlamı: turu belirleyen maçta tur atlayan kazanmış, elenen kaybetmiş sayılır.
  const stakes = [stakeOutcome(state, fixture, home.id), stakeOutcome(state, fixture, away.id)];
  // Çift maçlı eşleşmenin ilk maçıysa rövanş için ders çıkarılır (hangi kanattan ne kadar tehlike geldi).
  if (fixture.cup >= 0) noteFirstLeg(state, fixture, [ms.teams[0]!.danger, ms.teams[1]!.danger]);
  // Sahada gösterilen oyun herkesin gözü önündedir: rakip hocalar sonraki maç önü tahminini buradan kurar.
  noteShown(home, ms.teams[0]!);
  noteShown(away, ms.teams[1]!);
  // YZ hocaları rakibe dair öğrendiklerini saklar (C6, rövanş ve sonraki karşılaşma için).
  noteMeeting(state, ms);

  const scope = fixtureScope(state, fixture);
  const compKey = fixtureComp(fixture);
  const disc = fixtureDisc(state, fixture);
  const yellowLimit = yellowLimitOf(state, fixture);
  // Kırmızı kart cezası ve taşınma kuralı maçın oynandığı yarışmanın o sezonki kuralıdır.
  const cards = cardRulesOf(state, fixture);
  // Maça çıkmayan cezalıların o kapsamdaki cezası bir maç azalır (yeni cezalar eklenmeden önce).
  const played = new Set<number>();
  for (const mp of ms.players) if (mp.onAt >= 0) played.add(mp.id);
  if (involvesUser) watchMatch(state, played);
  for (const club of [home, away]) {
    for (const id of club.squad) {
      const p = findPlayer(state, id);
      if (p && p.susp[disc]! > 0 && !played.has(id)) serveBan(p, disc);
    }
  }

  const { ratings, motm } = matchRatings(ms);
  const injuryRng = deriveRng(state.meta.seed, 'injury', state.season, fixture.id);
  const reportPlayers: ReportPlayer[] = [];
  ms.players.forEach((mp, index) => {
    const p = findPlayer(state, mp.id);
    if (!p) return;
    const mins = minutesPlayed(ms, mp);
    const started = mp.onAt === 0;
    const pos = positionPlayed(ms, index);
    const rating = ratings[index]!;
    if (mp.onAt >= 0) {
      // İstatistik hem sezon toplamına hem de o gün forması giyilen kulüp + yarışma satırına yazılır.
      // Gol yememe hanesi oyuncunun sahada olduğu süreye bakar: çıkan kaleciyi / savunmacıyı sonraki goller etkilemez.
      const clean = mp.c[CT.conceded] === 0 && mins >= 45 && pos >= 0 && POS_LINE[pos]! <= 1;
      const line = statLine(p, mp.side === 0 ? home.id : away.id, scope, compKey);
      // Birkaç dakika oynayan yedeğin puanı sezon ortalamasına ve form listesine yazılmaz (bkz. rating.minRated).
      const counted = mins >= BALANCE.rating.minRated;
      for (const st of [p.stats, line]) {
        recordMatch(st, started, mins, mp.c[CT.goal]!, mp.c[CT.assist]!, mp.c[CT.shot]!, mp.yellow, mp.red, counted ? rating : 0, clean);
        if (index === motm) st.motm++;
      }
      // Sözleşme primleri (kulübü öder) ve transfer anlaşmasındaki maç sayısı bonusu.
      const deal = p.contract;
      if (deal && p.clubId !== null) {
        const bonus = (started ? deal.appFee : 0) + deal.goalBonus * mp.c[CT.goal]!;
        if (bonus > 0) spend(state.clubs[p.clubId]!, L.wages, bonus);
      }
      noteAppearance(state, p);
      p.cond = Math.max(1, Math.round(mp.cond));
      if (mins >= S.heavyMins) p.played = fixture.day;
      p.sharp = Math.min(100, p.sharp + Math.round((S.sharpGain * Math.min(90, mins)) / 90));
      if (counted) bump(p.form, rating, 5);

      // Tur atlayan (penaltılarla ya da toplam skorla) kazanmış, elenen kaybetmiş sayılır.
      const outcome = stakes[mp.side]!;
      const delta = outcome === 2 ? S.moraleResult[0] : outcome === 1 ? S.moraleResult[1] : S.moraleResult[2];
      p.morale = Math.max(0, Math.min(100, p.morale + delta + (rating >= 75 ? 1 : rating < 60 ? -1 : 0)));

      // Kartlar ve ceza.
      const ban = bookCards(p, mp.yellow, mp.red, disc, yellowLimit, cards.redBan, cards.carryRed);
      if (ban === 2 && p.clubId === userClub) addInboxItem(state, 'inbox.suspended', { player: `${p.first} ${p.last}`, matches: p.susp[disc]! }, { t: 'player', id: p.id });
      if (ban === 1 && p.clubId === userClub) addInboxItem(state, 'inbox.suspendedYellows', { player: `${p.first} ${p.last}` }, { t: 'player', id: p.id });
      if (mp.injury >= 0) {
        const days = Math.max(1, Math.round(injuryDays(injuryRng, mp.injury) * (p.clubId === null ? 1 : physioFactor(state.clubs[p.clubId]!))));
        const until = state.today + days;
        if (!p.injury || p.injury.until < until) {
          recordInjury(state, p, mp.injury, until);
          p.injury = { kind: mp.injury, until };
        }
        if (p.clubId === userClub) {
          addInboxItem(state, 'inbox.injury', { player: `${p.first} ${p.last}`, kind: mp.injury, days }, { t: 'player', id: p.id });
        }
      }
    }
    if (involvesUser) reportPlayers.push(reportPlayer(ms, index, p, rating));
  });
  // Deplasman yolculuğu: maç kadrosuna (sahaya çıkan ve kulübede bekleyen) uzaklığa göre küçük bir kondisyon yükü.
  for (const side of [0, 1]) {
    const squad: Player[] = [];
    for (const mp of ms.players) {
      const p = mp.side === side ? findPlayer(state, mp.id) : undefined;
      if (p) squad.push(p);
    }
    applyTravel(state, fixture, side === 0 ? home.id : away.id, squad);
  }
  // Kartlar işlendikten sonra: bu maç kupanın kuralındaki turu bitirdiyse tek sarılar silinir.
  wipeYellowsAfter(state, fixture);

  const report = matchReport(fixture, ms, reportPlayers, motm, pens, involvesUser);
  if (involvesUser) state.lastMatch = report;
  return report;
}

/** Maç raporundaki oyuncu satırı. */
export function reportPlayer(ms: MatchState, index: number, p: Player, rating: number): ReportPlayer {
  const mp = ms.players[index]!;
  return {
    id: p.id, name: `${p.first} ${p.last}`, side: mp.side, pos: positionPlayed(ms, index), started: mp.onAt === 0, mins: mp.onAt >= 0 ? minutesPlayed(ms, mp) : 0, rating,
    goals: mp.c[CT.goal]!, assists: mp.c[CT.assist]!, yellow: mp.yellow, red: mp.red, shots: mp.c[CT.shot]!,
    passes: mp.c[CT.pass]!, passOk: mp.c[CT.passOk]!, tackles: mp.c[CT.tackle]! + mp.c[CT.intercept]!,
    saves: mp.c[CT.save]!,
  };
}

/** Biten maçın raporu; olaylar ve plan kaydı yalnızca kullanıcının maçında (`involvesUser`) saklanır. */
export function matchReport(
  fixture: Fixture, ms: MatchState, reportPlayers: ReportPlayer[], motm: number, pens: ReturnType<typeof applyCupResult_i>, involvesUser: boolean,
): MatchReport {
  const report: MatchReport = {
    fixture: fixture.id,
    comp: fixture.comp,
    round: fixture.round,
    day: fixture.day,
    clubs: [fixture.home, fixture.away],
    score: [ms.score[0]!, ms.score[1]!],
    stats: [{ ...ms.teams[0].stats }, { ...ms.teams[1].stats }],
    players: reportPlayers,
    events: involvesUser ? ms.events.map((e) => ({ ...e })) : [],
    motm: motm >= 0 ? ms.players[motm]!.id : -1,
    att: fixture.att,
    shootout: pens && involvesUser ? { score: [pens.score[0], pens.score[1]], kicks: pens.kicks.map((k) => ({ ...k })) } : null,
    reg: ms.reg.length === 2 ? [ms.reg[0]!, ms.reg[1]!] : [],
    plans: involvesUser ? planLog(ms) : [],
  };
  // Kaleci hareketleri (V4.1 M2b): yalnızca kullanıcının maçında saklanır (kayıtta tek rapor, ~60 bayt).
  if (involvesUser) {
    const home = keeperLine(ms.teams[0].gk);
    const away = keeperLine(ms.teams[1].gk);
    if (home && away) report.keeper = [home, away];
  }
  return report;
}

/** Arka plan maçı: kurar, sonuna kadar oynatır, sonucu işler. */
export function simulateFixture(state: GameState, fixture: Fixture, expectedIncome: (club: Club) => number): MatchState {
  const ms = setupMatch(state, fixture, false, [true, true]);
  playToEnd(ms);
  applyMatchResult(state, fixture, ms, expectedIncome);
  return ms;
}

/** Verilen günün fikstürlerinin `fixtures` dizisindeki aralığı [başlangıç, bitiş). Dizi güne göre sıralıdır. */
export function fixturesOn(state: GameState, day: number): [number, number] {
  const list = state.fixtures;
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]!.day < day) lo = mid + 1;
    else hi = mid;
  }
  let end = lo;
  while (end < list.length && list[end]!.day === day) end++;
  return [lo, end];
}
