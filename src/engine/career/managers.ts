/**
 * YZ menajerler ve yönetim kurulu: her kulübün bir menajeri, bir sezon beklentisi ve menajere güveni vardır.
 * Güven lig sırasının beklentiye göre durumuyla ay ay değişir; düşerse menajer kovulur, koltuk bir süre boş
 * kalır ve boştaki ya da daha küçük bir kulüpte başarılı olmuş bir menajerle dolar.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i } from '../core/detMath';
import { ageOn as ageOn_i, fromYmd as fromYmd_i, toYmd as toYmd_i } from '../core/gameDate';
import { deriveRng as deriveRng_i, type Rng } from '../core/rng';
import {
  BOARD_NOTE as BOARD_NOTE_i, budgetResult as budgetResult_i, cupUpsets as cupUpsets_i, dangerZone as dangerZone_i, europeResult as europeResult_i,
  leagueMonthDelta as leagueMonthDelta_i, leagueSeasonDelta as leagueSeasonDelta_i, logBoard as logBoard_i, seasonZone as seasonZone_i, zoneOf as zoneOf_i,
} from './board';
import { coachStyle as coachStyle_i, coachTraits as coachTraits_i } from './coach';
import { shownKind } from '../comp/cup';
import type { Club, GameState, Manager } from '../model/state';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { addNews as addNews_i } from '../sim/news';
import { pickFormation as pickFormation_i } from '../tactics/formations';
import { pickLineup as pickLineup_i, selectionScore as selectionScore_i } from '../tactics/select';
import { createTactic as createTactic_i } from '../tactics/tactic';
import { nextDisc as nextDisc_i } from '../player/stats';
import { benchFor as benchFor_i, canPlay as canPlay_i, squadOf as squadOf_i } from '../world/lookup';
import { packNation as packNation_i } from '../world/pack';
import { pickName as pickName_i } from '../world/names';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const deriveRng = deriveRng_i;
const BOARD_NOTE = BOARD_NOTE_i;
const budgetResult = budgetResult_i;
const europeResult = europeResult_i;
const logBoard = logBoard_i;
const cupUpsets = cupUpsets_i;
const dangerZone = dangerZone_i;
const leagueMonthDelta = leagueMonthDelta_i;
const leagueSeasonDelta = leagueSeasonDelta_i;
const seasonZone = seasonZone_i;
const zoneOf = zoneOf_i;
const coachStyle = coachStyle_i;
const coachTraits = coachTraits_i;
const addInboxItem = addInboxItem_i;
const addNews = addNews_i;
const pickFormation = pickFormation_i;
const pickLineup = pickLineup_i;
const selectionScore = selectionScore_i;
const createTactic = createTactic_i;
const nextDisc = nextDisc_i;
const benchFor = benchFor_i;
const canPlay = canPlay_i;
const squadOf = squadOf_i;
const packNation = packNation_i;
const pickName = pickName_i;

const B = BALANCE.board;

export function managerOf(state: GameState, club: Club): Manager | undefined {
  return club.manager === null ? undefined : state.managers.find((m) => m.id === club.manager);
}

export function isVacant(state: GameState, club: Club): boolean {
  return club.manager === null && club.id !== state.user.clubId;
}

/** Kulübün maçını yöneten menajerin karakteri; menajeri yoksa (kullanıcı, boş koltuk) null. */
export function coachOf(state: GameState, club: Club): number[] | null {
  const manager = managerOf(state, club);
  return manager ? [manager.risk, manager.patience, manager.adapt] : null;
}

function createManager(state: GameState, rng: Rng, nation: number, rep: number, formation: number): Manager {
  const name = pickName(rng, packNation(state, nation));
  const year = state.season - rng.int(36, 62);
  const [risk, patience, adapt] = coachTraits(state.meta.seed, state.nextManagerId);
  const style = coachStyle(state.meta.seed, state.nextManagerId, formation);
  const manager: Manager = {
    id: state.nextManagerId++, first: name.first, last: name.last, nation,
    birth: fromYmd(year, rng.int(1, 12), rng.int(1, 28)),
    rep: clamp(Math.round(rep), 1, 10000),
    formation,
    mentality: clamp(Math.round(rng.normal(3, 0.8)), 2, 4),
    tempo: rng.int(1, 3),
    pressing: rng.int(1, 3),
    passing: rng.int(1, 3),
    risk, patience, adapt,
    ...style, memo: [], subMins: [],
    clubId: null,
    since: state.today,
  };
  state.managers.push(manager);
  return manager;
}

/** Menajerin anlayışını kulübün taktiğine işler. `rebuild` ise diziliş de menajerin tercihine çevrilir. */
export function applyStyle(state: GameState, club: Club, manager: Manager, rebuild: boolean): void {
  if (rebuild) {
    // Hoca iki diziliş ailesinden kadroya daha iyi oturanı seçer (C6); eşitlikte birinci tercih.
    const family = preferredFamily(state, club, manager);
    if (club.tactic.formation !== family) {
      club.tactic = createTactic(family);
      const disc = nextDisc(state, club.id);
      pickLineup(club.tactic, squadOf(state, club), (p) => canPlay(state, club, p, disc), benchFor(state, club, disc));
    }
  }
  club.tactic.mentality = manager.mentality;
  club.tactic.tempo = manager.tempo;
  club.tactic.pressing = manager.pressing;
  club.tactic.passing = manager.passing;
  // Tarzdan türeyen talimatlar: kapalı oynayan kontraya çıkar, yoğun pres yapan kaybedince de basar.
  club.tactic.counter = manager.mentality <= 2 || (manager.passing === 3 && manager.tempo === 3) ? 1 : 0;
  club.tactic.counterPress = manager.pressing === 3 ? 1 : 0;
  club.tactic.offsideTrap = manager.pressing === 3 && manager.mentality >= 4 ? 1 : 0;
  club.tactic.width = manager.passing === 3 ? 3 : manager.passing === 1 && manager.mentality <= 2 ? 1 : 2;
}

/**
 * Hocanın iki diziliş ailesinden (`formation`, `alt`) kulübün kadrosuna daha iyi oturanı: her iki dizilişle en iyi 11
 * kurulur, ilk 11'in mevkideki ortalama puanı karşılaştırılır. İkinci aile ancak belirgin üstünse (%2) seçilir.
 */
export function preferredFamily(state: GameState, club: Club, manager: Manager): number {
  const alt = manager.alt ?? manager.formation;
  if (alt === manager.formation) return manager.formation;
  const squad = squadOf(state, club);
  if (squad.length < 11) return manager.formation;
  const fit = (formation: number): number => {
    const tactic = createTactic(formation);
    pickLineup(tactic, squad, () => true, 0);
    let sum = 0;
    for (const slot of tactic.slots) {
      const p = squad.find((x) => x.id === slot.player);
      if (p) sum += selectionScore(p, slot.pos);
    }
    return sum;
  };
  return fit(alt) > fit(manager.formation) * 1.02 ? alt : manager.formation;
}

function appoint(state: GameState, club: Club, manager: Manager, rebuild: boolean): void {
  manager.clubId = club.id;
  manager.since = state.today;
  club.manager = manager.id;
  club.board.confidence = Math.max(club.board.confidence, 60);
  club.board.warned = false;
  state.jobs = state.jobs.filter((j) => j.club !== club.id);
  // Eski hocanın sahada gösterdiği oyun yeni hocayı anlatmaz: rakipler yeni hocayı bilinen anlayışıyla tanır.
  club.shown = [];
  applyStyle(state, club, manager, rebuild);
}

/** Menajeri görevden ayırır (boşa çıkar); koltuk boş kalır. */
export function dismiss(state: GameState, club: Club, repFactor = 1): void {
  const manager = managerOf(state, club);
  club.manager = null;
  if (manager) {
    manager.clubId = null;
    manager.since = state.today;
    manager.rep = clamp(Math.round(manager.rep * repFactor), 1, 10000);
  }
  if (club.id !== state.user.clubId && !state.jobs.some((j) => j.club === club.id)) state.jobs.push({ club: club.id, day: state.today });
}

/** Yönetim menajerin görevine son verir (haber olur). */
function sack(state: GameState, club: Club): void {
  const manager = managerOf(state, club);
  if (manager) addNews(state, 'news.sacked', { club: club.name, manager: `${manager.first} ${manager.last}` }, { t: 'club', id: club.id });
  dismiss(state, club, 0.95);
}

function poolSize(state: GameState): number {
  return Math.max(4, Math.round(state.clubs.length * B.pool));
}

function topUpPool(state: GameState, rng: Rng): void {
  let free = 0;
  for (const m of state.managers) if (m.clubId === null) free++;
  if (state.clubs.length === 0) return;
  for (; free < poolSize(state); free++) {
    const club = state.clubs[rng.int(0, state.clubs.length - 1)]!;
    createManager(state, rng, club.nation, club.rep * rng.range(0.6, 1.05), pickFormation(rng));
  }
}

/**
 * Menajeri olmayan her YZ kulübüne menajer verir (oyunun başında ve eski kayıtlarda) ve boştaki havuzu
 * tamamlar. Başlangıçta menajer kulübün var olan dizilişini benimser.
 */
export function ensureManagers(state: GameState, rng: Rng): void {
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) {
      club.manager = null;
      continue;
    }
    if (club.manager !== null || state.jobs.some((j) => j.club === club.id)) continue;
    const manager = createManager(state, rng, club.nation, club.rep * rng.range(0.85, 1.08), club.tactic.formation);
    appoint(state, club, manager, false);
  }
  topUpPool(state, rng);
}

/**
 * Sezon başı: her ligde itibar sırası beklenen lig sırasıdır; en zayıf kulüplerden de tehlike bölgesinin (düşme hattı ya da son üç
 * sıra) üstünde bitirmeleri beklenir: hiçbir kulübün hedefi sonuncu olmak değildir. Güven ortalamaya doğru çekilir.
 */
export function setTargets(state: GameState): void {
  for (const comp of state.comps) {
    const ranked = [...comp.clubs].sort((a, b) => state.clubs[b]!.rep - state.clubs[a]!.rep || a - b);
    const line = Math.max(1, ranked.length - dangerZone(state, comp).size);
    ranked.forEach((id, index) => {
      const board = state.clubs[id]!.board;
      board.target = Math.min(index + 1, line);
      board.confidence = Math.round(50 + (board.confidence - 50) * 0.6);
      board.warned = false;
      // Sezon başında tanınan maaş bütçesi: sezon sonunda bütçe buna göre değerlendirilir.
      board.wageGoal = state.clubs[id]!.fin.wageBudget;
    });
  }
}

function positionOf(state: GameState, club: Club): { pos: number; played: number } {
  const table = state.comps[club.comp]!.table;
  const index = table.findIndex((r) => r.club === club.id);
  return { pos: index + 1, played: index >= 0 ? table[index]!.p : 0 };
}

function fireUser(state: GameState, club: Club): void {
  const user = state.user;
  user.fired = true;
  user.rep = clamp(Math.round(user.rep * B.firedRep), 1, 10000);
  // Kapısı açık kulüpler: menajer itibarının altındaki en itibarlı kulüpler (yoksa en küçük kulüpler).
  const others = state.clubs.filter((c) => c.id !== club.id && !state.world.background.includes(c.nation));
  const within = others.filter((c) => c.rep <= user.rep).sort((a, b) => b.rep - a.rep || a.id - b.id);
  const fallback = [...others].sort((a, b) => a.rep - b.rep || a.id - b.id);
  user.offers = (within.length >= B.firedOffers ? within : fallback).slice(0, B.firedOffers).map((c) => c.id);
  addInboxItem(state, 'inbox.fired', { club: club.name }, { t: 'board', id: 0 });
  addNews(state, 'news.sacked', { club: club.name, manager: state.meta.managerName }, { t: 'club', id: club.id });
}

/** Kulüplerin son `days` günde oynadığı lig maçı sayısı (bugünün maçları henüz oynanmamıştır). */
function recentGames(state: GameState, days: number): Map<number, number> {
  const out = new Map<number, number>();
  for (const f of state.fixtures) {
    if (!f.played || f.comp < 0 || f.day < state.today - days || f.day >= state.today) continue;
    for (const id of [f.home, f.away]) out.set(id, (out.get(id) ?? 0) + 1);
  }
  return out;
}

/** Sezon bitti, yenisi başlamadı: biten sezonun hesabı sezon sonunda görüldü, aynı tablo ikinci kez tartılmaz. */
function seasonClosed(state: GameState): boolean {
  const last = state.archive[state.archive.length - 1];
  return last !== undefined && last.season === state.season;
}

/**
 * Sezonun ilk lig değerlendirmesi: kulübün `minGames`. lig maçını izleyen hafta başında (ay başı beklenmez; Ağustos'ta başlayan ligde
 * ay başı 3. ya da 7. maça denk gelir). Kural aylık notla aynıdır; ardından gelen `firstGap` gün içindeki ay başı değerlendirmesi atlanır.
 */
export function boardFirst(state: GameState): boolean {
  if (seasonClosed(state)) return false;
  let attention = false;
  const recent = recentGames(state, 7);
  for (const club of state.clubs) {
    if (club.board.target === 0) continue;
    const { pos, played } = positionOf(state, club);
    if (pos === 0 || played < B.minGames || played - (recent.get(club.id) ?? 0) >= B.minGames) continue;
    if (reviewLeague(state, club, pos, played)) attention = true;
  }
  return attention;
}

/**
 * Aylık güven güncellemesi ve gereğinde kovulma. Kullanıcının dikkatini gerektiren bir şey olduysa (uyarı,
 * kovulma) true döner.
 */
export function boardMonth(state: GameState): boolean {
  let attention = false;
  if (seasonClosed(state)) return false;
  // Geçen ay başından bu yana biten erken kupa turlarının sürprizleri (alt lig takımına elenmek, üst lig takımını elemek).
  const { year, month } = toYmd(state.today);
  const recent = recentGames(state, B.firstGap);
  const upsets = cupUpsets(state, month === 1 ? fromYmd(year - 1, 12, 1) : fromYmd(year, month - 1, 1), (id) => sinceOf(state, state.clubs[id]!));
  for (const club of state.clubs) {
    const board = club.board;
    if (board.target === 0) continue;
    const isUser = club.id === state.user.clubId;
    const upset = upsets.get(club.id) ?? 0;
    const shock = upset < 0 ? B.cupShock : upset > 0 ? B.cupFeat : 0;
    if (shock !== 0 && isUser && !state.user.fired) logBoard(state, club, BOARD_NOTE.cupUpset, shock, upset < 0 ? 0 : 1);
    const { pos, played } = positionOf(state, club);
    // İlk değerlendirmesini henüz almamış ya da yeni almış kulüpte (`boardFirst`) yalnız kupa yazılır.
    if (pos === 0 || played - (recent.get(club.id) ?? 0) < B.minGames) {
      board.confidence = clamp(board.confidence + shock, 0, 100);
      continue;
    }
    if (reviewLeague(state, club, pos, played, shock)) attention = true;
  }
  return attention;
}

/** Menajerin (kullanıcının ya da YZ'nin) kulüpteki görevine başladığı gün. */
function sinceOf(state: GameState, club: Club): number {
  return club.id === state.user.clubId ? state.user.since : managerOf(state, club)?.since ?? state.today;
}

/** Bir kulübün lig sırasını değerlendirir: güven notu, uyarı ve kovulma. Kullanıcının dikkatini gerektiriyorsa true döner. */
function reviewLeague(state: GameState, club: Club, pos: number, played: number, shock = 0): boolean {
  const board = club.board;
  const isUser = club.id === state.user.clubId;
  const zone = zoneOf(state, state.comps[club.comp]!, pos);
  const delta = leagueMonthDelta(board.target, pos, zone, played);
  board.confidence = clamp(board.confidence + shock + delta, 0, 100);
  if (isUser && !state.user.fired) logBoard(state, club, BOARD_NOTE.leagueMonth, delta, board.target, pos, zone);
  const settled = state.today - sinceOf(state, club) >= B.grace;
  if (isUser) {
    if (state.user.fired) return false;
    if (board.confidence < B.fireAt && settled) {
      fireUser(state, club);
      return true;
    }
    if (board.confidence < B.warnAt && !board.warned) {
      board.warned = true;
      addInboxItem(state, 'inbox.boardWarning', { target: board.target, pos }, { t: 'board', id: 0 });
      return true;
    }
  } else if (club.manager !== null && board.confidence < B.fireAt && settled) sack(state, club);
  return false;
}

/** Performansın karşılığı olan itibar: beklentinin her basamak üstü/altı kulüp itibarının %2'si. */
function earnedRep(club: Club, pos: number): number {
  return club.rep * (1 + clamp(club.board.target - pos, -10, 10) * 0.02);
}

/**
 * Sezon sonu: güvenin son hâli, menajer itibarları ve sezon sonu ayrılıkları. Kupayı kazananın güveni artar.
 * Kullanıcı kovulduysa true döner.
 */
export function boardSeasonEnd(state: GameState): boolean {
  let fired = false;
  const winners = new Map<number, number>();
  // Süper kupa ve yükselme play-off'u kupa primi sayılmaz (play-off'un karşılığı ligdeki hedeftir); şampiyonluk play-off'u sayılır.
  for (const cup of state.cups) if (cup.winner >= 0 && cup.kind !== 1 && (cup.kind !== 5 || shownKind(state, cup) !== 5) && !winners.has(cup.winner)) winners.set(cup.winner, cup.kind);
  for (const club of state.clubs) {
    const board = club.board;
    if (board.target === 0) continue;
    const { pos } = positionOf(state, club);
    if (pos === 0) continue;
    const isUser = club.id === state.user.clubId;
    // Lig, kupa, kıta kupası ve bütçe ayrı ayrı değerlendirilir; güvene toplamı işlenir.
    const zone = seasonZone(state, state.comps[club.comp]!, club.id, pos);
    const league = leagueSeasonDelta(board.target, pos, zone);
    const cup = winners.has(club.id) ? B.cupBonus : 0;
    const europe = europeResult(state, club);
    const budget = isUser && !state.user.fired ? budgetResult(state, club) : null;
    const delta = league + cup + (europe ? europe.delta : 0) + (budget ? budget.delta : 0);
    board.confidence = clamp(board.confidence + delta, 0, 100);
    const earned = earnedRep(club, pos);
    if (isUser) {
      const user = state.user;
      user.rep = clamp(Math.round(user.rep + (earned - user.rep) * B.repDrift), 1, 10000);
      if (!user.fired) {
        logBoard(state, club, BOARD_NOTE.leagueSeason, league, board.target, pos, zone);
        if (europe) logBoard(state, club, BOARD_NOTE.europe, europe.delta, europe.goalStage, europe.reachedStage, europe.startKind * 10 + europe.finalKind);
        if (cup !== 0) logBoard(state, club, BOARD_NOTE.cup, cup, winners.get(club.id)!);
        if (budget) logBoard(state, club, BOARD_NOTE.budget, budget.delta, budget.status, budget.pct);
        addInboxItem(state, 'inbox.boardReview', {
          target: board.target, pos, zone, league, cupBonus: cup, euro: europe ? 1 : 0, europe: europe ? europe.delta : 0,
          euroCup: europe ? europe.startKind : -1, goal: europe ? europe.goalStage : 0, reached: europe ? europe.reachedStage : 0,
          endCup: europe ? europe.finalKind : -1, budget: budget ? budget.delta : 0, status: budget ? budget.status : -1,
          pct: budget ? budget.pct : 0, total: delta, confidence: board.confidence,
        }, { t: 'board', id: 0 });
      }
      if (!user.fired && board.confidence < B.fireAtSeason && state.today - user.since >= B.grace) {
        fireUser(state, club);
        fired = true;
      }
      continue;
    }
    const manager = managerOf(state, club);
    if (!manager) continue;
    manager.rep = clamp(Math.round(manager.rep + (earned - manager.rep) * B.repDrift), 1, 10000);
    if (board.confidence < B.fireAtSeason && state.today - manager.since >= B.grace) sack(state, club);
  }
  return fired;
}

export function fillVacancies(state: GameState): number {
  let filled = 0;
  const due = state.jobs.filter((j) => state.today - j.day >= B.vacancyDays);
  for (const job of due) {
    const club = state.clubs[job.club]!;
    if (!isVacant(state, club)) {
      state.jobs = state.jobs.filter((j) => j !== job);
      continue;
    }
    let best: Manager | null = null;
    let bestScore = -1e9;
    // Koltuğun boşaldığı gün görevden ayrılan hoca (kulübün az önce yolladığı) bu koltuğa dönmez; başka aday hiç yoksa kural aranmaz.
    const left = (m: Manager): boolean => m.clubId === null && m.since === job.day;
    const others = state.managers.some((m) => m.clubId === null && !left(m));
    for (const m of state.managers) {
      if (others && left(m)) continue;
      let score = -Math.abs(m.rep - club.rep * 0.95);
      if (m.clubId !== null) {
        const current = state.clubs[m.clubId]!;
        // Görevdeki menajer ancak belirgin biçimde büyük bir kulübe ve yerleştikten sonra gider.
        if (current.rep > club.rep * 0.85 || m.rep < current.rep * 1.03 || state.today - m.since < 300) continue;
        score -= 150;
      }
      if (score > bestScore || (score === bestScore && best !== null && m.id < best.id)) {
        best = m;
        bestScore = score;
      }
    }
    if (!best) continue;
    if (best.clubId !== null) dismiss(state, state.clubs[best.clubId]!);
    appoint(state, club, best, true);
    addNews(state, 'news.appointed', { club: club.name, manager: `${best.first} ${best.last}` }, { t: 'club', id: club.id });
    filled++;
  }
  return filled;
}

/** Sezon başı: yaşı gelen menajerler emekli olur, havuz tamamlanır, beklentiler belirlenir. */
export function managersNewSeason(state: GameState): void {
  const rng = deriveRng(state.meta.seed, 'managers', state.season);
  for (const m of state.managers) {
    if (ageOn(m.birth, state.today) < B.retireAge) continue;
    if (m.clubId !== null) dismiss(state, state.clubs[m.clubId]!);
    m.rep = 0;
  }
  state.managers = state.managers.filter((m) => m.rep > 0);
  ensureManagers(state, rng);
  setTargets(state);
}
