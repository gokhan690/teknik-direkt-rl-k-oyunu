/**
 * Sezon döngüsü: fikstürün kurulması, sezon sonu (arşiv, ödüller, para, itibar) ve yeni sezona geçiş
 * (küme değişimi, emeklilik, sözleşme bitimleri, altyapıdan gelenler, kadro düzeni, bütçeler).
 */

import { BALANCE as BALANCE_i } from '../balance';
import { setEuropeGoals as setEuropeGoals_i } from '../career/board';
import { boardSeasonEnd as boardSeasonEnd_i, managersNewSeason as managersNewSeason_i } from '../career/managers';
import { directorReport as directorReport_i, staffNewSeason as staffNewSeason_i } from '../staff/staffDeals';
import { managerAward as managerAward_i, updateRecords as updateRecords_i, closeCareerSpell as closeCareerSpell_i } from '../career/records';
import { nationalNewSeason } from '../intl/job';
import { clamp as clamp_i } from '../core/detMath';
import { ageOn as ageOn_i, fromYmd as fromYmd_i, nextWeekday as nextWeekday_i } from '../core/gameDate';
import { deriveRng as deriveRng_i, type Rng } from '../core/rng';
import { payPrizes as payPrizes_i, rolloverFinance as rolloverFinance_i, settleSponsors as settleSponsors_i, wageBill as wageBill_i } from '../finance/finance';
import { ownerInbox as ownerInbox_i } from '../finance/owner';
import { P as P_i } from '../model/attrs';
import type {
  Club, Competition, Fixture, GameState, Player, PlayerStats, SeasonArchive, SeasonAward, SeasonCompSummary,
} from '../model/state';
import { retirementChance as retirementChance_i } from '../player/develop';
import { createPlayer as createPlayer_i, emptyStats as emptyStats_i } from '../player/generate';
import { lightShiftCa as lightShiftCa_i } from '../player/levelStep';
import { bestPosition as bestPosition_i } from '../player/rating';
import { carryBans as carryBans_i } from '../player/discipline';
import { leagueClubs as leagueClubs_i, leagueStats as leagueStats_i } from '../player/stats';
import { pushDeal as pushDeal_i } from '../player/deals';
import { markValues, marketContext as marketContext_i, marketValue as marketValue_i, seasonAvailOf as seasonAvailOf_i, valueOf as valueOf_i, wageDemand as wageDemand_i, withHeldMarket as withHeldMarket_i } from '../player/value';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { addNews as addNews_i } from '../sim/news';
import { PRIORITY as PRIORITY_i, scheduleEvent as scheduleEvent_i } from '../sim/queue';
import { pickLineup as pickLineup_i } from '../tactics/select';
import { GROUP_MIN as GROUP_MIN_i, groupCounts as groupCounts_i, groupOf as groupOf_i } from '../player/groups';
import { applySeasonWages as applySeasonWages_i, exerciseOption as exerciseOption_i, makeContract as makeContract_i, standardTerms as standardTerms_i } from '../transfer/contract';
import { withRelClause as withRelClause_i } from '../transfer/relClause';
import { dropClauses as dropClauses_i } from '../transfer/deal';
import { aiPotential as aiPotential_i, aiUpside as aiUpside_i } from '../transfer/insight';
import { wageAtClub as wageAtClub_i } from '../transfer/wages';
import { completePreContract as completePreContract_i, detachFromClub as detachFromClub_i, dropPre, fullName as fullName_i, hasForeignRoom as hasForeignRoom_i, releasePlayer as releasePlayer_i, returnLoans as returnLoans_i } from '../transfer/market';
import { addPlayer as addPlayer_i, removePlayers as removePlayers_i, squadOf as squadOf_i } from '../world/lookup';
import { pickName as pickName_i } from '../world/names';
import { packNation as packNation_i, packOf as packOf_i } from '../world/pack';
import { repLeague, repTarget as repTarget_i } from '../world/worldgen';
import { clubLevel as clubLevel_i, u19NewSeason as u19NewSeason_i } from '../youth/u19';
import { reserveFill, reserveNewSeason } from '../youth/reserve';
import { applyEuropeReputation as applyEuropeReputation_i, bindCupFixtures as bindCupFixtures_i, buildCups as buildCups_i, cupSummaries as cupSummaries_i, hasRelPlayoff as hasRelPlayoff_i, playoffCupOf as playoffCupOf_i, relPlayoffPair as relPlayoffPair_i, titleRounds, updateCoefficients as updateCoefficients_i } from './cup';
import { refreshLeagueRules as refreshLeagueRules_i } from './rules';
import { conferenceRounds, doubleRoundRobin as doubleRoundRobin_i, lightRoundRobin as lightRoundRobin_i, roundDays as roundDays_i, spreadDays as spreadDays_i } from './schedule';
import { scheduleFriendlies } from './friendlies';
import { createTable as createTable_i, sortTable as sortTable_i } from './table';
import { penaltyNews as penaltyNews_i } from '../finance/penalty';
import { applyCeilings as applyCeilings_i, driftIdentities as driftIdentities_i, noteSeasonTrade as noteSeasonTrade_i } from '../transfer/economy';
import { runSeasonMoves } from '../transfer/planned';
import { aiRenewal } from '../transfer/renewal';
import { yearsFor } from '../transfer/policy';
import { squadLevel } from '../transfer/outgrow';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const setEuropeGoals = setEuropeGoals_i;
const boardSeasonEnd = boardSeasonEnd_i;
const managersNewSeason = managersNewSeason_i;
const directorReport = directorReport_i;
const staffNewSeason = staffNewSeason_i;
const managerAward = managerAward_i;
const updateRecords = updateRecords_i;
const closeCareerSpell = closeCareerSpell_i;
const clamp = clamp_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const nextWeekday = nextWeekday_i;
const deriveRng = deriveRng_i;
const payPrizes = payPrizes_i;
const rolloverFinance = rolloverFinance_i;
const applyCeilings = applyCeilings_i;
const driftIdentities = driftIdentities_i;
const noteSeasonTrade = noteSeasonTrade_i;
const settleSponsors = settleSponsors_i;
const wageBill = wageBill_i;
const ownerInbox = ownerInbox_i;
const P = P_i;
const retirementChance = retirementChance_i;
const createPlayer = createPlayer_i;
const lightShiftCa = lightShiftCa_i;
const emptyStats = emptyStats_i;
const bestPosition = bestPosition_i;
const carryBans = carryBans_i;
const leagueClubs = leagueClubs_i;
const leagueStats = leagueStats_i;
const pushDeal = pushDeal_i;
const marketContext = marketContext_i;
const marketValue = marketValue_i;
const seasonAvailOf = seasonAvailOf_i;
const valueOf = valueOf_i;
const wageDemand = wageDemand_i;
const wageAtClub = wageAtClub_i;
const withHeldMarket = withHeldMarket_i;
const addInboxItem = addInboxItem_i;
const addNews = addNews_i;
const PRIORITY = PRIORITY_i;
const scheduleEvent = scheduleEvent_i;
const pickLineup = pickLineup_i;
const GROUP_MIN = GROUP_MIN_i;
const groupCounts = groupCounts_i;
const groupOf = groupOf_i;
const applySeasonWages = applySeasonWages_i;
const exerciseOption = exerciseOption_i;
const makeContract = makeContract_i;
const withRelClause = withRelClause_i;
const standardTerms = standardTerms_i;
const dropClauses = dropClauses_i;
const aiPotential = aiPotential_i;
const aiUpside = aiUpside_i;
const completePreContract = completePreContract_i;
const detachFromClub = detachFromClub_i;
const fullName = fullName_i;
const hasForeignRoom = hasForeignRoom_i;
const releasePlayer = releasePlayer_i;
const returnLoans = returnLoans_i;
const addPlayer = addPlayer_i;
const removePlayers = removePlayers_i;
const squadOf = squadOf_i;
const pickName = pickName_i;
const packNation = packNation_i;
const packOf = packOf_i;
const repTarget = repTarget_i;
const clubLevel = clubLevel_i;
const u19NewSeason = u19NewSeason_i;
const applyEuropeReputation = applyEuropeReputation_i;
const bindCupFixtures = bindCupFixtures_i;
const buildCups = buildCups_i;
const cupSummaries = cupSummaries_i;
const hasRelPlayoff = hasRelPlayoff_i;
const playoffCupOf = playoffCupOf_i;
const relPlayoffPair = relPlayoffPair_i;
const updateCoefficients = updateCoefficients_i;
const refreshLeagueRules = refreshLeagueRules_i;
const doubleRoundRobin = doubleRoundRobin_i;
const lightRoundRobin = lightRoundRobin_i;
const roundDays = roundDays_i;
const spreadDays = spreadDays_i;
const createTable = createTable_i;
const sortTable = sortTable_i;
const penaltyNews = penaltyNews_i;

const Y = BALANCE.youth;
const T = BALANCE.transfer;
const R = BALANCE.reputation;

/** Kariyer geçmişinde tutulan en fazla sezon satırı. */
const HISTORY_LIMIT = 25;
/** Oyuncu geçmişi yarışma başına bir satır tutar; sınır da ona göre geniştir. */
const PLAYER_HISTORY_LIMIT = 80;
/** Kulüpsüz kalan oyuncu bu kadar gün sonra oyundan ayrılır. */
const FREE_AGENT_DAYS = 400;
const AWARD_MIN_GAMES = 15;

/** Sezonun fikstürünü kurar ve puan tablolarını sıfırlar. */
export function scheduleFixtures(state: GameState): void {
  const fixtures: Fixture[] = [];
  for (const comp of state.comps) {
    comp.table = createTable(comp.clubs);
    // Mali cezayla silinen puan (`finance/penalty.ts`): kulüp sezona eksiyle başlar.
    for (const row of comp.table) row.pts -= state.clubs[row.club]!.fin.points;
    sortTable(comp.table);
    const rng = deriveRng(state.meta.seed, 'fixtures', state.season, comp.id);
    // Hafif kıta ülkesinin kısa ligi: kulüp sayısı tek olabilir, çift devre tekrarlanır ve sezona yayılır.
    const light = state.world.light.includes(comp.nation) ? lightRoundRobin(comp.clubs, rng, BALANCE.cup.lightMatches) : null;
    const conf = comp.conf ? conferenceRounds(comp.conf, rng) : null;
    comp.rounds = (light ?? conf)?.rounds ?? (comp.clubs.length - 1) * 2;
    const pairings = (light ?? conf)?.pairings ?? doubleRoundRobin(comp.clubs, rng);
    const days = light ? spreadDays(state.season, comp.weekday, comp.rounds) : roundDays(state.season, comp.weekday, comp.rounds, titleRounds(comp.rules));
    for (const pairing of pairings) {
      fixtures.push({
        id: 0, comp: comp.id, cup: -1, round: pairing.round, day: days[pairing.round - 1]!, home: pairing.home, away: pairing.away,
        played: false, hg: 0, ag: 0, att: 0, goals: [],
      });
    }
  }
  // Kupalar: geçen sezonun arşivi katılımcıları belirler (ilk sezonda itibar sırası).
  const archive = state.archive[state.archive.length - 1];
  fixtures.push(...buildCups(state, archive && archive.season === state.season - 1 ? archive : undefined));
  // Sıralama kararlıdır: aynı günün kupa yer tutucuları eklendikleri sırayı korur.
  fixtures.sort((a, b) => a.day - b.day || a.cup - b.cup || a.comp - b.comp || a.round - b.round || a.home - b.home);
  fixtures.forEach((f, i) => (f.id = i));
  state.fixtures = fixtures;
  bindCupFixtures(state);
  setEuropeGoals(state);
  scheduleFriendlies(state);
}

/** Sezonun takvim olaylarını kuyruğa koyar: transfer dönemleri, sezon sonu, yeni sezon. */
export function scheduleSeasonEvents(state: GameState): void {
  const year = state.season;
  let last = 0;
  for (const f of state.fixtures) if (f.day > last) last = f.day;
  scheduleEvent(state, fromYmd(year, 9, 1), 'windowClose', PRIORITY.calendar);
  scheduleEvent(state, fromYmd(year + 1, 1, 1), 'windowOpen', PRIORITY.calendar, 2);
  scheduleEvent(state, fromYmd(year + 1, 2, 1), 'windowClose', PRIORITY.calendar);
  scheduleEvent(state, last + 1, 'seasonEnd', PRIORITY.season);
  scheduleEvent(state, fromYmd(year + 1, 7, 1), 'newSeason', PRIORITY.season);
  nationalNewSeason(state);
}

/** Oyunun başında bir kez: haftalık ve aylık işlerin ilk olayları (kendilerini yeniden kurarlar). */
export function scheduleRecurring(state: GameState): void {
  scheduleEvent(state, nextWeekday(state.today, 0, false), 'week', PRIORITY.weekly);
  scheduleEvent(state, fromYmd(state.season, 8, 1), 'month', PRIORITY.monthly);
}

// ---------------------------------------------------------------------------------------------
// Sezon sonu

function compAwards(state: GameState, comp: Competition): SeasonAward[] {
  // Lig ödülleri yalnızca o ligde oynanan maçlara bakar: kupa golleri gol krallığına sayılmaz.
  let scorer: Player | null = null;
  let scorerStats: PlayerStats | null = null;
  let assister: Player | null = null;
  let assisterStats: PlayerStats | null = null;
  let best: Player | null = null;
  let bestAvg = 0;
  // Ödül oyuncunun o ligde oynadığı döneme bağlıdır: sezon içinde serbest kalan ya da başka lige / ülkeye giden
  // oyuncu da o ligdeki maçlarıyla adaydır (bugünkü kulübüne bakılmaz).
  for (const p of state.players) {
    if (p.stats.apps + p.stats.subs === 0) continue;
    const s = leagueStats(p, comp.id);
    if (!s) continue;
    if (s.goals > 0 && (!scorerStats || s.goals > scorerStats.goals || (s.goals === scorerStats.goals && s.mins < scorerStats.mins))) {
      scorer = p;
      scorerStats = s;
    }
    if (s.assists > 0 && (!assisterStats || s.assists > assisterStats.assists || (s.assists === assisterStats.assists && s.mins < assisterStats.mins))) {
      assister = p;
      assisterStats = s;
    }
    if (s.rated >= AWARD_MIN_GAMES) {
      const avg = s.ratingSum / s.rated;
      if (avg > bestAvg) {
        bestAvg = avg;
        best = p;
      }
    }
  }
  const out: SeasonAward[] = [];
  const add = (kind: string, p: Player | null, value: number) => {
    if (!p) return;
    // Kulüp hanesi: o ligde forma giydiği kulüpler (aynı ligde iki kulüpte oynadıysa ikisi de); `club` sonuncusu.
    const clubs = leagueClubs(p, comp.id);
    out.push({ kind, comp: comp.id, player: p.id, name: fullName(p), club: clubs[clubs.length - 1] ?? null, clubs, value });
  };
  add('topScorer', scorer, scorerStats?.goals ?? 0);
  add('topAssist', assister, assisterStats?.assists ?? 0);
  add('bestPlayer', best, Math.round(bestAvg));
  return out;
}

/** Müsabakanın bir alt/üst kademesi (aynı ülke). */
function compAtTier(state: GameState, nation: number, tier: number): Competition | undefined {
  return state.comps.find((c) => c.nation === nation && c.tier === tier);
}

/**
 * Sezonu kapatır: sıralamalar arşive yazılır, ödüller dağıtılır, itibarlar güncellenir. Küme değişimi
 * burada yalnızca belirlenir; yeni sezon başlarken uygulanır (arada tablolar son hâliyle görünür).
 */
export function endSeason(state: GameState): void {
  const userClub = state.clubs[state.user.clubId]!;
  const comps: SeasonCompSummary[] = [];
  const awards: SeasonAward[] = [];
  for (const comp of state.comps) {
    const order = comp.table.map((r) => r.club);
    const upper = compAtTier(state, comp.nation, comp.tier - 1);
    const lower = compAtTier(state, comp.nation, comp.tier + 1);
    let promoted = upper ? order.slice(0, Math.min(comp.rules.promoted, upper.rules.relegated)) : [];
    // Play-off oynandıysa son yükselme yeri galibindir (doğrudan çıkanlar yerini korur).
    const playoff = promoted.length > 0 && comp.rules.playoff > 0 ? playoffCupOf(state, comp) : undefined;
    if (playoff && playoff.winner >= 0 && !promoted.includes(playoff.winner)) promoted = [...promoted.slice(0, -1), playoff.winner];
    let relegated = lower ? order.slice(order.length - Math.min(comp.rules.relegated, lower.rules.promoted)) : [];
    // --- ligler başlangıç ---
    // Düşme play-off'u oynandıysa son düşme / son yükselme yeri galibine göre belirlenir: üst lig kulübü kazandıysa
    // o kalır ve alt ligin kulübü çıkamaz. Play-off oynanmadıysa (eski kayıt, yarım sezon) düz kural geçerlidir.
    if (lower && hasRelPlayoff(state, comp)) {
      const pair = relPlayoffPair(state, comp);
      const cup = playoffCupOf(state, comp);
      if (pair && cup && cup.winner === pair[0]) relegated = relegated.filter((id) => id !== pair[0]);
    }
    if (upper && hasRelPlayoff(state, upper)) {
      const pair = relPlayoffPair(state, upper);
      const cup = playoffCupOf(state, upper);
      if (pair && cup && cup.winner === pair[0]) promoted = promoted.filter((id) => id !== pair[1]);
    }
    // --- ligler son ---
    // İki konferanslı ligin şampiyonu play-off'un galibidir; haberi finalde yazılmıştır (`finishCup`).
    const champ = titleRounds(comp.rules) > 0 ? (playoffCupOf(state, comp)?.winner ?? -1) : -1;
    comps.push({ comp: comp.id, order, pts: comp.table.map((r) => r.pts), promoted, relegated, ...(champ >= 0 ? { champ } : {}) });
    awards.push(...compAwards(state, comp));
    const manager = managerAward(state, comp);
    if (manager) awards.push(manager);
    if (order.length > 0 && champ < 0) addNews(state, 'news.champion', { club: state.clubs[order[0]!]!.name, comp: comp.name }, { t: 'club', id: order[0]! });
    payPrizes(state, comp);

    // V4.1 / P1c-2: hafif kıta ülkesinin kısa ligi de itibar basamağıdır (`repLeague`).
    const league = repLeague(packNation(state, comp.nation), comp.tier);
    comp.table.forEach((row, index) => {
      const club = state.clubs[row.club]!;
      club.history.push({ season: state.season, comp: comp.id, pos: index + 1, pts: row.pts });
      if (club.history.length > HISTORY_LIMIT) club.history.shift();
      if (league) {
        const target = repTarget(league, index);
        club.rep = clamp(Math.round(club.rep + (target - club.rep) * R.drift), 1, 10000);
      }
    });
  }
  // Kıta kupasındaki başarı itibarı ayrıca yükseltir (lig sırasına doğru kaymadan sonra eklenir).
  applyEuropeReputation(state);
  // İtibarlar güncellendikten sonra: sponsor primleri ve süresi biten anlaşmalar için yeni teklifler.
  let sponsorNews = false;
  for (const comp of state.comps) sponsorNews = settleSponsors(state, comp) || sponsorNews;
  if (sponsorNews) addInboxItem(state, 'inbox.sponsorOffers', { count: userClub.fin.sponsorOffers.length }, { t: 'finance', id: 0 });
  const userComp = userClub.comp;
  const userPos = state.comps[userComp]!.table.findIndex((r) => r.club === userClub.id) + 1;
  updateCoefficients(state);
  updateRecords(state);
  closeCareerSpell(state);
  boardSeasonEnd(state);
  const archive: SeasonArchive = { season: state.season, comps, awards, cups: cupSummaries(state), userClub: userClub.id, userPos, userComp };
  state.archive.push(archive);
  if (state.archive.length > HISTORY_LIMIT) state.archive.shift();
  addInboxItem(state, 'inbox.seasonEnd', { season: state.season, pos: userPos, comp: state.comps[userComp]!.name }, { t: 'season', id: state.season });
  state.pending = { kind: 'seasonEnd', season: state.season };
}

// ---------------------------------------------------------------------------------------------
// Yeni sezon

function applyPromotion(state: GameState, archive: SeasonArchive): void {
  for (const summary of archive.comps) {
    const comp = state.comps[summary.comp]!;
    const upper = compAtTier(state, comp.nation, comp.tier - 1);
    const lower = compAtTier(state, comp.nation, comp.tier + 1);
    const leagues = packNation(state, comp.nation).leagues;
    const move = (ids: readonly number[], to: Competition | undefined, up: boolean) => {
      if (!to) return;
      const league = leagues[to.tier - 1];
      for (const id of ids) {
        const club = state.clubs[id]!;
        comp.clubs = comp.clubs.filter((c) => c !== id);
        to.clubs.push(id);
        club.comp = to.id;
        // Küme değişimi itibarı hemen etkiler: çıkan kulüp yeni liginin tabanına yaklaşır (geliri ve
        // bütçesi büyür), düşen kulüp alt ligin tavanının çok üstünde kalmaz.
        if (league && up) club.rep = Math.max(club.rep, league.repBottom - R.promotedGap);
        if (league && !up) club.rep = Math.min(club.rep, league.repTop + R.relegatedGap);
      }
    };
    move(summary.promoted, upper, true);
    move(summary.relegated, lower, false);
  }
  for (const comp of state.comps) comp.clubs.sort((a, b) => a - b);
}

function closePlayerSeason(state: GameState, endedSeason: number): void {
  // Biten sezonun maçları ve dönemleri: süre payının paydası oyuncuyla birlikte saklanır (bkz. value.ts).
  const ended = marketContext(state, endedSeason);
  // Kıta havuzu kulüplerinin oyuncuları kısa geçmiş tutar (kayıt boyutu): yalnızca son satırlar saklanır.
  const light = new Set(state.world.light);
  for (const p of state.players) {
    p.seasonAvail = seasonAvailOf(p, ended, endedSeason);
    // Geçmişe kulüp + yarışma başına bir satır düşer: sezon içinde takım değiştiren ya da kupada oynayan
    // oyuncunun hangi formayla, hangi yarışmada ne yaptığı ayrı ayrı görünür.
    for (const line of p.lines) {
      const s = line.stats;
      if (s.apps + s.subs === 0) continue;
      p.history.push({
        season: endedSeason, clubId: line.club, scope: line.scope, apps: s.apps + s.subs, goals: s.goals, assists: s.assists,
        avg: s.rated > 0 ? Math.round(s.ratingSum / s.rated) : 0, comp: line.comp, mins: s.mins, starts: s.apps,
      });
    }
    // Satırı olmayan ama sezon toplamı olan oyuncu (ayrımı bilinmeyen eski veri) tek satırla yazılır.
    const total = p.stats;
    if (p.lines.length === 0 && total.apps + total.subs > 0) {
      p.history.push({
        season: endedSeason, clubId: p.clubId, scope: -1, apps: total.apps + total.subs, goals: total.goals, assists: total.assists,
        avg: total.rated > 0 ? Math.round(total.ratingSum / total.rated) : 0, comp: -1, mins: total.mins, starts: total.apps,
      });
    }
    const kept = p.clubId !== null && light.has(state.clubs[p.clubId]!.nation) ? BALANCE.cup.lightHistory : PLAYER_HISTORY_LIMIT;
    while (p.history.length > kept) p.history.shift();
    p.stats = emptyStats();
    p.lines = [];
    // Kart birikimi ve sarıdan gelen ceza sezonla biter; kırmızı karttan kalan ceza aynı kapsamda taşınır.
    carryBans(p);
    p.cond = 100;
    p.form = [];
    // Tatil: maç hazırlığı düşer, sezon öncesi kampında yeniden kazanılır.
    p.sharp = Math.min(p.sharp, BALANCE.sim.prepHoliday);
  }
}

/** `joined`: bugün anlaşmayla yeni kulübüne geçenler; anlaşma iki tarafı da bağlar, o gün futbolu bırakmazlar (çekiliş yine yapılır). */
function retirePlayers(state: GameState, rng: Rng, joined: ReadonlySet<number>): void {
  const gone = new Set<number>();
  const user = state.user.clubId;
  for (const p of state.players) {
    const age = ageOn(p.birth, state.today);
    const keeper = bestPosition(p.attrs, p.pos) === P.GK;
    let leave = rng.float() < retirementChance(age, keeper);
    // Uzun süre kulüp bulamayan oyuncu futbolu bırakır (havuz sınırsız büyümesin).
    if (!leave && p.clubId === null && state.today - p.joined > FREE_AGENT_DAYS) leave = true;
    if (!leave || joined.has(p.id)) continue;
    dropPre(state, p, 3);
    if (p.clubId !== null) {
      if (p.clubId === user) addInboxItem(state, 'inbox.retired', { player: fullName(p), age });
      state.transfers.history.push({ day: state.today, player: p.id, name: fullName(p), from: p.clubId, to: null, fee: 0, kind: 'retire' });
      detachFromClub(state, p);
    }
    dropClauses(state, p.id, null);
    gone.add(p.id);
  }
  if (gone.size > 0) {
    state.transfers.shortlist = state.transfers.shortlist.filter((id) => !gone.has(id));
    removePlayers(state, gone);
  }
}

function expireContracts(state: GameState, rng: Rng): void {
  const user = state.user.clubId;
  for (const club of state.clubs) {
    const squad = squadOf(state, club);
    const sorted = [...squad].sort((a, b) => b.ca - a.ca || a.id - b.id);
    const rank = new Map<number, number>();
    sorted.forEach((p, i) => rank.set(p.id, i));
    let level: number | undefined;
    for (const p of squad) {
      if (!p.contract || p.contract.end >= state.today) continue;
      // Kulübün uzatma opsiyonu: YZ kulübü tutmak istediği oyuncuda opsiyonu kullanır; aynı sözleşme (ücret tarifesi,
      // primler) sürer, yeni imza parası ödenmez. Kullanıcı opsiyonu süre dolmadan kendisi kullanır (`useContractOption`).
      // V4.1 / P1c: opsiyon da yenileme de tek karardan geçer (`transfer/renewal.ts`); düşüşteki veterana tepe ücretini
      // sürdüren opsiyon kullanılmaz, yeni (bugünkü düzeye göre) ücretle yenilenir.
      if (p.contract.option > 0 && club.id !== user && !p.pre) {
        const age = ageOn(p.birth, state.today);
        if (age < 35 && (rank.get(p.id)! < 20 || (age <= 22 && aiUpside(state, club, p) >= 10))) {
          level ??= squadLevel(squad);
          if (aiRenewal(state, club, p, { wanted: true, years: 1, budgetAlways: false, level, allowOption: true }).option) {
            exerciseOption(p.contract);
            continue;
          }
        }
      }
      if (p.pre && completePreContract(state, p)) continue;
      if (club.id === user) {
        addInboxItem(state, 'inbox.contractExpired', { player: fullName(p) });
        releasePlayer(state, p);
        continue;
      }
      const age = ageOn(p.birth, state.today);
      const wanted = rank.get(p.id)! < 20 || (age <= 22 && aiUpside(state, club, p) >= 10);
      if (wanted && age < 35) {
        // V4.1 / P1c-3: süre yaşa göre (`policy.ts yearsFor`: 30 yaş üstü kısa, genç ve olgun oyuncuda 2-4 yıl; sözleşme en
        // geç `endAge` yaşında biter); YZ alımları ve bahar yenilemeleriyle aynı bant. Çağrı sayısı aynı kalır.
        const [yLo, yHi] = yearsFor(age);
        const years = age >= 31 ? 1 : rng.int(yLo, yHi);
        // Mali baskıdaki YZ kulübü (maaş kuralı aşımı ya da ağır borç, bkz. finance/owner.ts) yenilemeyi maaş
        // bütçesine sığdırır: sığmayan ücret artışını veremez, oyuncu serbest kalır. Yoksa kuralı aşan kulüp biten
        // her sözleşmeyi piyasa ücretiyle yeniler, maaş yükü hiç düşmez ve kasa sahibin tabanına yapışır.
        // V4.1 / P1c: oyuncunun tarafı da sorulur (huzursuz ya da kulübünü aşmış hırslı oyuncu büyük kulübün ücretini
        // ister; karşılanamazsa yenilemez) ve veteran eski maaşının tabanını taşımaz (`transfer/renewal.ts`).
        level ??= squadLevel(squad);
        const decision = aiRenewal(state, club, p, { wanted: true, years, budgetAlways: false, level, allowOption: false });
        if (!decision.terms) {
          releasePlayer(state, p);
          continue;
        }
        p.contract = makeContract(state, decision.terms);
      } else {
        releasePlayer(state, p);
      }
    }
  }
}

/** Altyapıdan (ya da acil durumda) kulübe oyuncu üretir. */
export function createYouth(state: GameState, rng: Rng, club: Club, pos: number, emergency: boolean): Player {
  const nation = packNation(state, club.nation);
  const level = clubLevel(state, club);
  const age = emergency ? rng.int(18, 21) : rng.int(16, 18);
  const ca = emergency ? level - 16 + rng.normal(0, 4) : level * Y.caRatio + rng.normal(0, Y.caSpread) + (age - 16) * 3;
  const gain = emergency ? rng.range(0, 12) : rng.range(Y.paGain[0]!, Y.paGain[1]!) * rng.range(0.5, 1) + club.youth * Y.facilityBonus;
  const player = createPlayer(rng, {
    id: state.nextPlayerId++, ...pickName(rng, nation), nation: club.nation, pos, age, ca, pa: ca + gain, today: state.today,
  });
  player.clubId = club.id;
  player.sharp = 50;
  player.known = club.id === state.user.clubId ? 100 : BALANCE.scouting.knownNew;
  player.contract = makeContract(state, {
    wage: wageAtClub(state, club, player), years: emergency ? 1 : 3, role: emergency ? 3 : 4, signing: 0,
    appFee: 0, goalBonus: 0, clause: 0,
  });
  player.value = valueOf(state, player);
  addPlayer(state, player);
  club.squad.push(player.id);
  state.transfers.history.push({ day: state.today, player: player.id, name: fullName(player), from: null, to: club.id, fee: 0, kind: 'youth' });
  pushDeal(state, player, null, club.id, 0, 'youth');
  return player;
}


const GROUP_POSITIONS: readonly number[] = [P.GK, P.DC, P.DL, P.MC, P.AMR, P.ST];

/**
 * Kadro güvencesi: bir mevki grubunda asgari sayının altına düşen ya da çok küçülen kadro, önce serbest
 * oyuncularla (yalnızca YZ kulüpleri) sonra altyapıdan takviyeyle tamamlanır. Kullanıcının kulübünde
 * yalnızca maça çıkılamayacak kadar eksik varsa çalışır.
 */
export function ensureSquad(state: GameState, club: Club, rng: Rng): number {
  const isUser = club.id === state.user.clubId;
  const minSize = isUser ? 16 : T.squadMin;
  let added = 0;
  for (let guard = 0; guard < 30; guard++) {
    const squad = squadOf(state, club);
    const counts = groupCounts(squad);
    let group = -1;
    for (let g = 0; g < 6; g++) {
      const min = isUser ? (g === 0 ? 2 : 1) : GROUP_MIN[g]!;
      if (counts[g]! < min) {
        group = g;
        break;
      }
    }
    if (group < 0 && squad.length >= minSize) break;
    if (group < 0) {
      // En az dolu grubu tamamla.
      let worst = 1e9;
      for (let g = 0; g < 6; g++) {
        const ratio = counts[g]! / GROUP_MIN[g]!;
        if (ratio < worst) {
          worst = ratio;
          group = g;
        }
      }
    }
    let signed = false;
    if (!isUser) {
      const level = clubLevel(state, club);
      let best: Player | null = null;
      for (const p of state.players) {
        // Ucuz yetenek eşiği mevki grubundan önce sınanır (ikisi de saf: sonuç aynı).
        if (p.clubId !== null || p.ca < level - 18 || groupOf(p) !== group) continue;
        if (!hasForeignRoom(state, club, p)) continue;
        if (!best || p.ca > best.ca) best = p;
      }
      if (best && wageBill(state, club) + wageDemand(best, state.today) <= club.fin.wageBudget * 1.1) {
        best.clubId = club.id;
        club.squad.push(best.id);
        best.contract = makeContract(state, withRelClause(state, club, best, standardTerms(state, best, club, rng.int(1, 2), 3)));
        best.joined = state.today;
        state.transfers.history.push({ day: state.today, player: best.id, name: fullName(best), from: null, to: club.id, fee: 0, kind: 'free' });
        pushDeal(state, best, null, club.id, 0, 'free');
        signed = true;
      }
    }
    if (!signed) createYouth(state, rng, club, GROUP_POSITIONS[group]!, true);
    added++;
  }
  if (added > 0 && isUser) addInboxItem(state, 'inbox.emergencyPlayers', { count: added }, { t: 'club', id: club.id });
  return added;
}

/** YZ kulübü kalabalık kadrosunu toplar: en az işe yarayanlar serbest bırakılır (bugün anlaşmayla gelen `joined` oyuncu değil). */
function trimSquad(state: GameState, club: Club, joined: ReadonlySet<number>): void {
  const limit = T.squadMax - 2;
  for (let guard = 0; guard < 20; guard++) {
    const squad = squadOf(state, club);
    if (squad.length <= limit) return;
    const counts = groupCounts(squad);
    let target: Player | null = null;
    let worst = 1e9;
    for (const p of squad) {
      if (counts[groupOf(p)]! <= GROUP_MIN[groupOf(p)]! || joined.has(p.id)) continue;
      const age = ageOn(p.birth, state.today);
      // Gelecek vadeden genç korunur.
      const keep = p.ca + (age <= 21 ? Math.min(25, (aiPotential(state, club, p) - p.ca) * 0.6) : 0) - (age >= 32 ? (age - 31) * 3 : 0);
      if (keep < worst) {
        worst = keep;
        target = p;
      }
    }
    if (!target) return;
    releasePlayer(state, target);
  }
}

const IMPORT_POSITIONS: readonly number[] = [P.ST, P.MC, P.DC, P.AML, P.DM, P.AMR, P.DL, P.AMC, P.DR, P.GK, P.ST, P.MC, P.DC];

/**
 * Dış pazar: dünyada yüklenmemiş ligler varsa (tek ülkeli oyun gibi) her sezon o liglerden, bütün ligler yüklüyse
 * dünyanın geri kalanından gelen birkaç yabancı serbest oyuncu belirir. Düzeyleri ülkenin en büyük kulüplerine
 * göredir; böylece büyük kulüplerin yıldız kadrosu, yüklenmemiş dünyadan beslenir ve zamanla erimez. Kendi RNG
 * akışı vardır.
 */
export function importPlayers(state: GameState): number {
  const W = BALANCE.world;
  const pack = packOf(state).nations;
  const loaded = new Set<number>();
  for (const club of state.clubs) loaded.add(club.nation);
  const abroad: number[] = [];
  for (let index = 0; index < pack.length; index++) if (!loaded.has(index)) abroad.push(index);
  let missingLeagues = 0;
  for (const index of abroad) if (pack[index]!.leagues.length > 0) missingLeagues++;
  // Paketteki bütün ligler yüklüyken de dış pazar vardır: ligi pakette olmayan ülkeler (dünyanın geri kalanı). Yoksa
  // altı ülkeli dünyaya dışarıdan hiç oyuncu gelmez; başlangıçtaki yıldızların yarısı bu ülkelerde doğmuştur ve
  // altyapı yalnızca kulübün ülkesinden üretir: yıldız sayısı sezonlar boyunca erir (bkz. `importsWorld`).
  const world = missingLeagues === 0;
  const count = !world
    ? Math.round((W.importsPerSeason * missingLeagues * loaded.size) / Math.max(1, missingLeagues + loaded.size - 1))
    : abroad.length > 0 ? W.importsWorld : 0;
  if (count === 0) return 0;
  const rng = deriveRng(state.meta.seed, 'imports', state.season);
  const top = [...state.clubs].sort((a, b) => b.rep - a.rep || a.id - b.id).slice(0, W.importClubs);
  for (let i = 0; i < count; i++) {
    const origin = rng.pick(abroad);
    const club = rng.pick(top);
    const age = rng.int(22, 29);
    // Dünyanın geri kalanından gelenlerin düzeyi kulübün itibarına da bağlıdır (itibar paketteki sıraya çekilir):
    // yalnız kadro düzeyine bağlı olsaydı seçkinler inceldikçe gelenler de zayıflar, erime kendini besler.
    const level = world ? Math.max(clubLevel(state, club), W.caBase + club.rep * W.caPerRep + lightShiftCa(state, club)) : clubLevel(state, club);
    const ca = level + rng.normal(W.importCaShift, W.importCaSpread);
    const player = createPlayer(rng, {
      id: state.nextPlayerId++, ...pickName(rng, pack[origin]!), nation: origin, pos: IMPORT_POSITIONS[i % IMPORT_POSITIONS.length]!,
      age, ca, pa: ca + (age <= 24 ? rng.range(0, 10) : 0), today: state.today,
    });
    player.sharp = 60;
    player.known = BALANCE.scouting.knownNew;
    addPlayer(state, player);
  }
  return count;
}

/** 1 Temmuz: yeni sezona geçiş. */
export function startSeason(state: GameState, onPart?: (part: number) => void): void {
  const ended = state.season;
  const archive = state.archive[state.archive.length - 1];
  state.season = ended + 1;
  const rng = deriveRng(state.meta.seed, 'season', state.season);

  if (archive && archive.season === ended) applyPromotion(state, archive);
  // Kurallar sezonluktur: yeni sezonun kuralları paketten yeniden okunur.
  refreshLeagueRules(state);
  closePlayerSeason(state, ended);
  state.transfers.history = [];
  state.transfers.offers = [];
  onPart?.(0.1);
  returnLoans(state);
  // Dönem kapalıyken anlaşılan oyuncular (planlı geçiş) biten sözleşmelerden, emekliliklerden ve yeni bütçelerden önce geçer.
  const joined = runSeasonMoves(state);
  retirePlayers(state, rng, joined);
  onPart?.(0.2);
  // Yeni sezonda henüz maç oynanmadı: bu adımlar boyunca piyasa bağlamı sabittir (bkz. withHeldMarket).
  const youth = withHeldMarket(state, () => {
    expireContracts(state, rng);
    reserveNewSeason(state);
    return u19NewSeason(state, rng);
  });
  onPart?.(0.3);
  // Yürürlükte kalan sözleşmelerde yeni sezonun ücreti (sezona göre değişen tarife): bütçelerden ve maaş ödemesinden
  // önce, sezon başına bir kez. Biten sözleşmeler yukarıda kapandı; yeni imzalananların tarifesi kendi kaydıdır.
  const stepped = applySeasonWages(state);
  if (stepped.userCount > 0) {
    addInboxItem(state, 'inbox.seasonWages', { count: stepped.userCount, amount: stepped.userDelta }, { t: 'finance', id: 0 });
  }
  addInboxItem(state, 'inbox.youthIntake', { count: youth.joined }, { t: 'youth', id: 0 });
  if (youth.left > 0) addInboxItem(state, 'inbox.youthReleased', { count: youth.left }, { t: 'youth', id: 0 });
  withHeldMarket(state, () => {
    for (const club of state.clubs) {
      if (club.id !== state.user.clubId) trimSquad(state, club, joined);
      reserveFill(state, club);
      ensureSquad(state, club, rng);
    }
  });
  onPart?.(0.4);
  importPlayers(state);
  const market = marketContext(state);
  for (const p of state.players) p.value = marketValue(p, state.today, market);
  onPart?.(0.5);
  // V4.1 (W1): sezon başı değerlemesi ve etkenleri değer geçmişine yazılır ("değer neden değişti?").
  markValues(state, market);
  // V4.1 / T1: biten sezonun bonservis satışı ve alımı kulübün üç sezonluk geçmişine yazılır (defter kapanmadan); sezon
  // devrinden sonra kimlik (mali duruma göre) yavaşça kayabilir ve YZ bütçesi kimliğin harcama tavanına iner.
  for (const club of state.clubs) noteSeasonTrade(club);
  onPart?.(0.6);
  const notes = rolloverFinance(state);
  driftIdentities(state);
  applyCeilings(state);
  if (notes.sponsorAuto) {
    const sponsor = state.clubs[state.user.clubId]!.fin.sponsor;
    addInboxItem(state, 'inbox.sponsorAuto', { amount: sponsor.amount, years: sponsor.until - state.season + 1 }, { t: 'finance', id: 0 });
  }
  penaltyNews(state, notes.wageRule);
  if (notes.relegation.count > 0) {
    addInboxItem(state, 'inbox.relegationClause', { count: notes.relegation.count, amount: notes.relegation.weekly }, { t: 'finance', id: 0 });
  }
  ownerInbox(state);
  onPart?.(0.7);
  managersNewSeason(state);
  staffNewSeason(state);
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) continue;
    pickLineup(club.tactic, squadOf(state, club), () => true, state.comps[club.comp]!.rules.bench);
  }
  onPart?.(0.8);
  scheduleFixtures(state);
  onPart?.(0.9);
  scheduleSeasonEvents(state);
  state.transfers.window = 1;
  state.lastMatch = null;
  const user = state.clubs[state.user.clubId]!;
  addInboxItem(state, 'inbox.newSeason', { season: state.season, comp: state.comps[user.comp]!.name }, { t: 'season', id: state.season });
  directorReport(state);
}
