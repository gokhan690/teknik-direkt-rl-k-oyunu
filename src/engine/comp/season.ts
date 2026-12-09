/**
 * Sezon döngüsü: fikstürün kurulması, sezon sonu (arşiv, ödüller, para, itibar) ve yeni sezona geçiş
 * (küme değişimi, emeklilik, sözleşme bitimleri, altyapıdan gelenler, kadro düzeni, bütçeler).
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { ageOn, fromYmd, nextWeekday } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { payPrizes, rolloverFinance, settleSponsors, wageBill } from '../finance/finance';
import { P } from '../model/attrs';
import type {
  Club, Competition, Fixture, GameState, Player, SeasonArchive, SeasonAward, SeasonCompSummary,
} from '../model/state';
import { retirementChance } from '../player/develop';
import { createPlayer, emptyStats } from '../player/generate';
import { bestPosition } from '../player/rating';
import { marketValue, roundMoney, wageDemand } from '../player/value';
import { addInboxItem } from '../sim/inbox';
import { PRIORITY, scheduleEvent } from '../sim/queue';
import { pickLineup } from '../tactics/select';
import { GROUP_MIN, groupCounts, groupOf } from '../player/groups';
import { makeContract, standardTerms } from '../transfer/contract';
import { dropClauses } from '../transfer/deal';
import { completePreContract, detachFromClub, fullName, releasePlayer, returnLoans } from '../transfer/market';
import { addPlayer, removePlayers, squadOf } from '../world/lookup';
import { pickName } from '../world/names';
import { packNation } from '../world/pack';
import { leagueRep } from '../world/worldgen';
import { doubleRoundRobin, roundDays } from './schedule';
import { createTable } from './table';

const Y = BALANCE.youth;
const T = BALANCE.transfer;
const W = BALANCE.world;
const R = BALANCE.reputation;

/** Kariyer geçmişinde tutulan en fazla sezon satırı. */
const HISTORY_LIMIT = 25;
/** Kulüpsüz kalan oyuncu bu kadar gün sonra oyundan ayrılır. */
const FREE_AGENT_DAYS = 400;
const AWARD_MIN_GAMES = 15;

/** Sezonun fikstürünü kurar ve puan tablolarını sıfırlar. */
export function scheduleFixtures(state: GameState): void {
  const fixtures: Fixture[] = [];
  for (const comp of state.comps) {
    comp.table = createTable(comp.clubs);
    comp.rounds = (comp.clubs.length - 1) * 2;
    const rng = deriveRng(state.meta.seed, 'fixtures', state.season, comp.id);
    const pairings = doubleRoundRobin(comp.clubs, rng);
    const days = roundDays(state.season, comp.weekday, comp.rounds);
    for (const pairing of pairings) {
      fixtures.push({
        id: 0, comp: comp.id, round: pairing.round, day: days[pairing.round - 1]!, home: pairing.home, away: pairing.away,
        played: false, hg: 0, ag: 0, att: 0, goals: [],
      });
    }
  }
  fixtures.sort((a, b) => a.day - b.day || a.comp - b.comp || a.home - b.home);
  fixtures.forEach((f, i) => (f.id = i));
  state.fixtures = fixtures;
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
}

/** Oyunun başında bir kez: haftalık ve aylık işlerin ilk olayları (kendilerini yeniden kurarlar). */
export function scheduleRecurring(state: GameState): void {
  scheduleEvent(state, nextWeekday(state.today, 0, false), 'week', PRIORITY.weekly);
  scheduleEvent(state, fromYmd(state.season, 8, 1), 'month', PRIORITY.monthly);
}

// ---------------------------------------------------------------------------------------------
// Sezon sonu

function compAwards(state: GameState, comp: Competition): SeasonAward[] {
  const inComp = new Set(comp.clubs);
  let scorer: Player | null = null;
  let assister: Player | null = null;
  let best: Player | null = null;
  let bestAvg = 0;
  for (const p of state.players) {
    if (p.clubId === null || !inComp.has(p.clubId)) continue;
    const s = p.stats;
    if (s.goals > 0 && (!scorer || s.goals > scorer.stats.goals || (s.goals === scorer.stats.goals && s.mins < scorer.stats.mins))) scorer = p;
    if (s.assists > 0 && (!assister || s.assists > assister.stats.assists || (s.assists === assister.stats.assists && s.mins < assister.stats.mins))) assister = p;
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
    if (p) out.push({ kind, comp: comp.id, player: p.id, name: fullName(p), club: p.clubId, value });
  };
  add('topScorer', scorer, scorer?.stats.goals ?? 0);
  add('topAssist', assister, assister?.stats.assists ?? 0);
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
    const promoted = upper ? order.slice(0, Math.min(comp.rules.promoted, upper.rules.relegated)) : [];
    const relegated = lower ? order.slice(order.length - Math.min(comp.rules.relegated, lower.rules.promoted)) : [];
    comps.push({ comp: comp.id, order, pts: comp.table.map((r) => r.pts), promoted, relegated });
    awards.push(...compAwards(state, comp));
    payPrizes(state, comp);

    const league = packNation(state, comp.nation).leagues[comp.tier - 1];
    comp.table.forEach((row, index) => {
      const club = state.clubs[row.club]!;
      club.history.push({ season: state.season, comp: comp.id, pos: index + 1, pts: row.pts });
      if (club.history.length > HISTORY_LIMIT) club.history.shift();
      if (league) {
        const target = leagueRep(league, index);
        club.rep = clamp(Math.round(club.rep + (target - club.rep) * R.drift), 1, 10000);
      }
    });
  }
  // İtibarlar güncellendikten sonra: sponsor primleri ve süresi biten anlaşmalar için yeni teklifler.
  let sponsorNews = false;
  for (const comp of state.comps) sponsorNews = settleSponsors(state, comp) || sponsorNews;
  if (sponsorNews) addInboxItem(state, 'inbox.sponsorOffers', { count: userClub.fin.sponsorOffers.length }, { t: 'finance', id: 0 });
  const userComp = userClub.comp;
  const userPos = state.comps[userComp]!.table.findIndex((r) => r.club === userClub.id) + 1;
  const archive: SeasonArchive = { season: state.season, comps, awards, userClub: userClub.id, userPos, userComp };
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
  for (const p of state.players) {
    const s = p.stats;
    if (s.apps + s.subs > 0) {
      p.history.push({
        season: endedSeason, clubId: p.clubId, apps: s.apps + s.subs, goals: s.goals, assists: s.assists,
        avg: s.rated > 0 ? Math.round(s.ratingSum / s.rated) : 0,
      });
      if (p.history.length > HISTORY_LIMIT) p.history.shift();
    }
    p.stats = emptyStats();
    p.yellowAcc = 0;
    p.susp = 0;
    p.cond = 100;
    p.form = [];
  }
}

function retirePlayers(state: GameState, rng: Rng): void {
  const gone = new Set<number>();
  const user = state.user.clubId;
  for (const p of state.players) {
    const age = ageOn(p.birth, state.today);
    const keeper = bestPosition(p.attrs, p.pos) === P.GK;
    let leave = rng.float() < retirementChance(age, keeper);
    // Uzun süre kulüp bulamayan oyuncu futbolu bırakır (havuz sınırsız büyümesin).
    if (!leave && p.clubId === null && state.today - p.joined > FREE_AGENT_DAYS) leave = true;
    if (!leave) continue;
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
    for (const p of squad) {
      if (!p.contract || p.contract.end >= state.today) continue;
      if (p.pre && completePreContract(state, p)) continue;
      if (club.id === user) {
        addInboxItem(state, 'inbox.contractExpired', { player: fullName(p) });
        releasePlayer(state, p);
        continue;
      }
      const age = ageOn(p.birth, state.today);
      const wanted = rank.get(p.id)! < 20 || (age <= 22 && p.pa - p.ca >= 10);
      if (wanted && age < 35) {
        const years = age >= 31 ? 1 : rng.int(1, 3);
        p.contract = makeContract(state, standardTerms(state, p, club, years, p.contract.role));
      } else {
        releasePlayer(state, p);
      }
    }
  }
}

const YOUTH_POSITIONS: readonly number[] = [
  P.GK, P.DL, P.DC, P.DC, P.DR, P.DM, P.MC, P.MC, P.ML, P.MR, P.AML, P.AMC, P.AMR, P.ST, P.ST,
];

/** Kulübün yetenek düzeyi (ilk 16 oyuncunun ortalaması; kadro boşsa itibardan). */
function clubLevel(state: GameState, club: Club): number {
  const squad = squadOf(state, club).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 16);
  if (squad.length < 11) return W.caBase + club.rep * W.caPerRep;
  return squad.reduce((s, p) => s + p.ca, 0) / squad.length;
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
  player.contract = makeContract(state, {
    wage: roundMoney(wageDemand(player, state.today)), years: emergency ? 1 : 3, role: emergency ? 3 : 4, signing: 0,
    appFee: 0, goalBonus: 0, clause: 0,
  });
  player.value = marketValue(player, state.today);
  addPlayer(state, player);
  club.squad.push(player.id);
  state.transfers.history.push({ day: state.today, player: player.id, name: fullName(player), from: null, to: club.id, fee: 0, kind: 'youth' });
  return player;
}

function youthIntake(state: GameState, rng: Rng): void {
  for (const club of state.clubs) {
    const count = rng.int(Y.intake[0]!, Y.intake[1]!);
    const start = rng.int(0, YOUTH_POSITIONS.length - 1);
    for (let i = 0; i < count; i++) {
      // Her kulüpte her yıl en az bir kaleci adayı çıkmaz; mevkiler listeden kaydırılarak seçilir.
      const pos = YOUTH_POSITIONS[(start + i * 4) % YOUTH_POSITIONS.length]!;
      createYouth(state, rng, club, pos, false);
    }
    if (club.id === state.user.clubId) addInboxItem(state, 'inbox.youthIntake', { count }, { t: 'club', id: club.id });
  }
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
        if (p.clubId !== null || groupOf(p) !== group || p.ca < level - 18) continue;
        if (ageOn(p.birth, state.today) > 33) continue;
        if (!best || p.ca > best.ca) best = p;
      }
      if (best && wageBill(state, club) + wageDemand(best, state.today) <= club.fin.wageBudget * 1.1) {
        best.clubId = club.id;
        club.squad.push(best.id);
        best.contract = makeContract(state, standardTerms(state, best, club, rng.int(1, 2), 3));
        best.joined = state.today;
        state.transfers.history.push({ day: state.today, player: best.id, name: fullName(best), from: null, to: club.id, fee: 0, kind: 'free' });
        signed = true;
      }
    }
    if (!signed) createYouth(state, rng, club, GROUP_POSITIONS[group]!, true);
    added++;
  }
  if (added > 0 && isUser) addInboxItem(state, 'inbox.emergencyPlayers', { count: added }, { t: 'club', id: club.id });
  return added;
}

/** YZ kulübü kalabalık kadrosunu toplar: en az işe yarayanlar serbest bırakılır. */
function trimSquad(state: GameState, club: Club): void {
  const limit = T.squadMax - 2;
  for (let guard = 0; guard < 20; guard++) {
    const squad = squadOf(state, club);
    if (squad.length <= limit) return;
    const counts = groupCounts(squad);
    let target: Player | null = null;
    let worst = 1e9;
    for (const p of squad) {
      if (counts[groupOf(p)]! <= GROUP_MIN[groupOf(p)]!) continue;
      const age = ageOn(p.birth, state.today);
      // Gelecek vadeden genç korunur.
      const keep = p.ca + (age <= 21 ? Math.min(25, (p.pa - p.ca) * 0.6) : 0) - (age >= 32 ? (age - 31) * 3 : 0);
      if (keep < worst) {
        worst = keep;
        target = p;
      }
    }
    if (!target) return;
    releasePlayer(state, target);
  }
}

/** 1 Temmuz: yeni sezona geçiş. */
export function startSeason(state: GameState): void {
  const ended = state.season;
  const archive = state.archive[state.archive.length - 1];
  state.season = ended + 1;
  const rng = deriveRng(state.meta.seed, 'season', state.season);

  if (archive && archive.season === ended) applyPromotion(state, archive);
  closePlayerSeason(state, ended);
  state.transfers.history = [];
  state.transfers.offers = [];
  returnLoans(state);
  retirePlayers(state, rng);
  expireContracts(state, rng);
  youthIntake(state, rng);
  for (const club of state.clubs) {
    if (club.id !== state.user.clubId) trimSquad(state, club);
    ensureSquad(state, club, rng);
  }
  for (const p of state.players) p.value = marketValue(p, state.today);
  const notes = rolloverFinance(state);
  if (notes.sponsorAuto) {
    const sponsor = state.clubs[state.user.clubId]!.fin.sponsor;
    addInboxItem(state, 'inbox.sponsorAuto', { amount: sponsor.amount, years: sponsor.until - state.season + 1 }, { t: 'finance', id: 0 });
  }
  if (notes.wageRule > 0) addInboxItem(state, 'inbox.wageRule', { ratio: notes.wageRule, limit: Math.round(BALANCE.finance.wageRule * 100) }, { t: 'finance', id: 0 });
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) continue;
    pickLineup(club.tactic, squadOf(state, club), () => true, state.comps[club.comp]!.rules.bench);
  }
  scheduleFixtures(state);
  scheduleSeasonEvents(state);
  state.transfers.window = 1;
  state.lastMatch = null;
  const user = state.clubs[state.user.clubId]!;
  addInboxItem(state, 'inbox.newSeason', { season: state.season, comp: state.comps[user.comp]!.name }, { t: 'season', id: state.season });
}
