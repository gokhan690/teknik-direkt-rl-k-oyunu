/** Müsabaka görünümleri: puan durumu, fikstür, istatistikler, kulüp detayı, sezon özeti. */

import { hasRelPlayoff } from '../comp/cup';
import { packNation, packOf, packTeam } from '../world/pack';
import { BALANCE } from '../balance';
import { tieMode } from '../comp/table';
import { isSourced, PACK_RULE_KEYS, RULE_GUESS } from '../datapack/schema';
import { ageOn } from '../core/gameDate';
import { managerOf } from '../career/managers';
import { expectedIncome, wageBill } from '../finance/finance';
import { EngineError } from '../model/errors';
import type { ClubSeasonLine, Fixture, GameState, Player, PlayerStats, SeasonAward } from '../model/state';
import { leagueClubs, leagueStats } from '../player/stats';
import { FORMATIONS } from '../tactics/formations';
import { squadOf } from '../world/lookup';
import { clubRef, clubRefById, dateView, playerRow, repStars, type ClubRef, type DateView, type PlayerRow } from './common';
import { cupTag, type CupTag } from './cup';

export interface CompRef {
  id: number;
  name: string;
  short: string;
  tier: number;
  nation: number;
  nationCode: string;
  nationName: string;
}

export interface TableRowView {
  club: ClubRef;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
  form: number[];
}

export interface TableView {
  comp: CompRef;
  comps: CompRef[];
  rows: TableRowView[];
  /** Doğrudan yükselme, play-off ve düşme hattındaki sıra sayıları (play-off sıraları doğrudan çıkanlardan sonra gelir). */
  promoted: number;
  playoff: number;
  relegated: number;
  /** Düşme play-off'u sırası (0 ya da 1): doğrudan düşenlerin hemen üstündeki sıra alt ligin kulübüyle çift maç oynar. */
  relPlayoff: number;
  /** Bu ligin play-off sırası üst ligin düşme play-off'una mı çıkıyor (yükselme play-off'u değil). */
  playoffVsUpper: boolean;
  /** Puan eşitliğinde ikili averaj mı (true) genel averaj mı (false) geçerli. */
  h2h: boolean;
  /** Eşitlik bozma zinciri kodu (0–3; bkz. `LeagueRules.tie`). */
  tie: number;
  rules: CompRulesView;
  userClub: number;
  played: number;
  rounds: number;
}

/** Ligin o sezonki kuralları ve her başlığın doğrulama durumu (0 kaynaklı, 1 tahmin, 2 kaynağa ulaşılamadı). */
export interface CompRulesView {
  /** Ülkenin yabancı oyuncu sınırı (0: sınır yok). */
  foreign: number;
  subs: number;
  bench: number;
  yellowLimit: number;
  /** Kırmızı kart cezası (maç) [ikinci sarıdan, doğrudan] ve çekilmeyen cezanın yeni sezona taşınıp taşınmadığı (o sezonun kuralı). */
  redBan: number[];
  carryRed: boolean;
  /** Kadro üst sınırı (oyun geneli; lig kayıt listesi ayrıca modellenmez). */
  squadMax: number;
  /** Başlık sırası: eşitlik, düşme, yükselme, play-off, yabancı, değişiklik, kayıt listesi, kart cezası. */
  status: number[];
  /** Hedef sezonda gerçek ligdeki kulüp sayısı; bilinmiyorsa 0. */
  realClubs: number;
  /** Resmî kuralın oyunda uygulanmayan ya da ölçeklenen yanları (kod). */
  notes: string[];
  /** Kaynağın adı ve verinin tarihi; kaynak gösterilmediyse boş. */
  source: string;
  date: string;
}

function compRules(state: GameState, comp: GameState['comps'][number]): CompRulesView {
  const pack = packOf(state);
  const record = pack.nations[comp.nation]?.leagues[comp.tier - 1]?.official;
  // Kaynağı paketin kaynak listesinde olmayan kayıt kaynaksız sayılır: bütün başlıklar tahmindir.
  const official = record && isSourced(pack, record.src) ? record : undefined;
  return {
    foreign: packNation(state, comp.nation).foreignLimit,
    subs: comp.rules.subs,
    bench: comp.rules.bench,
    yellowLimit: comp.rules.yellowLimit,
    redBan: [...comp.rules.cards.redBan],
    carryRed: comp.rules.cards.carryRed,
    squadMax: BALANCE.transfer.squadMax,
    status: PACK_RULE_KEYS.map((key) => official?.status[key] ?? RULE_GUESS),
    realClubs: record?.clubs ?? 0,
    notes: [...(record?.notes ?? [])],
    source: official ? (pack.sources?.find((x) => x.id === official.src)?.name ?? official.src) : '',
    date: official?.date ?? '',
  };
}

export function compRef(state: GameState, id: number): CompRef {
  const comp = state.comps[id];
  if (!comp) throw new EngineError('game.badCommand', { reason: 'noComp' });
  const nation = state.nations[comp.nation]!;
  return { id: comp.id, name: comp.name, short: comp.short, tier: comp.tier, nation: nation.id, nationCode: nation.code, nationName: nation.name };
}

function userComp(state: GameState): number {
  return state.clubs[state.user.clubId]!.comp;
}

export function tableView(state: GameState, compId?: number): TableView {
  const id = compId ?? userComp(state);
  const comp = state.comps[id];
  if (!comp) throw new EngineError('game.badCommand', { reason: 'noComp' });
  const hasUpper = state.comps.some((c) => c.nation === comp.nation && c.tier === comp.tier - 1);
  const hasLower = state.comps.some((c) => c.nation === comp.nation && c.tier === comp.tier + 1);
  let played = 0;
  for (const row of comp.table) if (row.p > played) played = row.p;
  // Düşme play-off'u: üst ligin son düşme yeri ile alt ligin son yükselme yeri doğrudan değil, çift maçla belirlenir.
  const relPlayoff = hasRelPlayoff(state, comp) ? 1 : 0;
  const upperComp = state.comps.find((c) => c.nation === comp.nation && c.tier === comp.tier - 1);
  const playoffVsUpper = upperComp !== undefined && hasRelPlayoff(state, upperComp) && comp.rules.promoted > 0;
  const playoff = playoffVsUpper ? 1 : hasUpper && comp.rules.promoted > 0 ? comp.rules.playoff : 0;
  return {
    comp: compRef(state, id),
    comps: state.comps.map((c) => compRef(state, c.id)),
    rows: comp.table.map((r) => ({
      club: clubRef(state.clubs[r.club]!), p: r.p, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, pts: r.pts, form: [...r.form],
    })),
    promoted: hasUpper ? comp.rules.promoted - (playoff > 0 ? 1 : 0) : 0,
    playoff,
    relegated: hasLower ? comp.rules.relegated - relPlayoff : 0,
    relPlayoff,
    playoffVsUpper,
    h2h: comp.rules.h2h,
    tie: tieMode(comp.rules),
    rules: compRules(state, comp),
    userClub: state.user.clubId,
    played,
    rounds: comp.rounds,
  };
}

export interface FixtureView {
  id: number;
  /** Ligin kısa adı; kupa maçında boş (bkz. `cup`). */
  comp: string;
  cup: CupTag | null;
  round: number;
  date: DateView;
  home: ClubRef;
  away: ClubRef;
  played: boolean;
  hg: number;
  ag: number;
}

export function fixtureView(state: GameState, f: Fixture): FixtureView {
  return {
    id: f.id, comp: state.comps[f.comp]?.short ?? '', cup: cupTag(state, f), round: f.round, date: dateView(f.day),
    home: clubRef(state.clubs[f.home]!), away: clubRef(state.clubs[f.away]!), played: f.played, hg: f.hg, ag: f.ag,
  };
}

export interface FixturesArgs {
  /** Kulübün sezon fikstürü (verilmezse ve `comp` yoksa kullanıcının kulübü). */
  clubId?: number;
  /** Müsabakanın bir haftası. */
  comp?: number;
  round?: number;
}

export interface FixturesView {
  club: ClubRef | null;
  comp: CompRef | null;
  comps: CompRef[];
  round: number;
  rounds: number;
  list: FixtureView[];
  userClub: number;
}

export function fixturesView(state: GameState, args: FixturesArgs): FixturesView {
  const comps = state.comps.map((c) => compRef(state, c.id));
  if (args.comp !== undefined) {
    const comp = state.comps[args.comp];
    if (!comp) throw new EngineError('game.badCommand', { reason: 'noComp' });
    let round = args.round ?? 0;
    if (round <= 0) {
      // Sıradaki hafta: oynanmamış ilk maçın haftası (sezon bittiyse son hafta).
      round = comp.rounds;
      for (const f of state.fixtures) {
        if (f.comp === comp.id && !f.played) {
          round = f.round;
          break;
        }
      }
    }
    round = Math.max(1, Math.min(comp.rounds, round));
    const list = state.fixtures.filter((f) => f.comp === comp.id && f.round === round).map((f) => fixtureView(state, f));
    return { club: null, comp: compRef(state, comp.id), comps, round, rounds: comp.rounds, list, userClub: state.user.clubId };
  }
  const club = state.clubs[args.clubId ?? state.user.clubId];
  if (!club) throw new EngineError('game.badCommand', { reason: 'noClub' });
  const list = state.fixtures.filter((f) => f.home === club.id || f.away === club.id).map((f) => fixtureView(state, f));
  return {
    club: clubRef(club), comp: compRef(state, club.comp), comps, round: 0, rounds: state.comps[club.comp]!.rounds, list,
    userClub: state.user.clubId,
  };
}

export interface StatLine {
  player: number;
  name: string;
  /** O ligde forma giydiği son kulüp (oyuncunun bugünkü kulübü değil); `clubs` aynı ligdeki bütün kulüpleri sırayla verir. */
  club: ClubRef | null;
  clubs: ClubRef[];
  value: number;
  apps: number;
}

export interface StatsView {
  comp: CompRef;
  comps: CompRef[];
  goals: StatLine[];
  assists: StatLine[];
  /** Ortalama puan ×10 (en az 5 maç). */
  ratings: StatLine[];
  cleanSheets: StatLine[];
  cards: StatLine[];
}

interface LeagueLine {
  p: Player;
  s: PlayerStats;
}

function topBy(state: GameState, comp: number, lines: LeagueLine[], value: (s: PlayerStats) => number, count: number): StatLine[] {
  return lines
    .map((x) => ({ p: x.p, s: x.s, v: value(x.s) }))
    .filter((x) => x.v > 0)
    .sort((a, b) => b.v - a.v || a.s.mins - b.s.mins || a.p.id - b.p.id)
    .slice(0, count)
    .map(({ p, s, v }) => {
      // Kulüp hanesi o ligde oynadığı kulüp(ler)dir: lig değiştiren ya da serbest kalan oyuncu eski kulübüyle görünür.
      const clubs = leagueClubs(p, comp).map((id) => clubRef(state.clubs[id]!));
      return { player: p.id, name: `${p.first} ${p.last}`, club: clubs[clubs.length - 1] ?? null, clubs, value: v, apps: s.apps + s.subs };
    });
}

export function statsView(state: GameState, compId?: number): StatsView {
  const id = compId ?? userComp(state);
  const comp = state.comps[id];
  if (!comp) throw new EngineError('game.badCommand', { reason: 'noComp' });
  // Yalnızca bu ligde oynanan maçlar sayılır: kupa ve Avrupa golleri gol krallığına girmez; sezon içinde
  // ligden ayrılan oyuncu da ligde yaptıklarıyla listede kalır.
  const players: LeagueLine[] = [];
  for (const p of state.players) {
    if (p.stats.apps + p.stats.subs === 0) continue;
    const s = leagueStats(p, id);
    if (s) players.push({ p, s });
  }
  const N = 20;
  return {
    comp: compRef(state, id),
    comps: state.comps.map((c) => compRef(state, c.id)),
    goals: topBy(state, id, players, (s) => s.goals, N),
    assists: topBy(state, id, players, (s) => s.assists, N),
    ratings: topBy(state, id, players, (s) => (s.rated >= 5 ? Math.round(s.ratingSum / s.rated) : 0), N),
    cleanSheets: topBy(state, id, players, (s) => s.cleanSheets, N),
    cards: topBy(state, id, players, (s) => s.yellows + s.reds * 3, N),
  };
}

export interface ClubView {
  club: ClubRef;
  city: string;
  nation: string;
  stadium: number;
  /** Stadyum adı ve kulüp başkanı; pakette yoksa boş. */
  ground: string;
  president: string;
  /** İtibar, yarım yıldız 1..10. */
  rep: number;
  comp: CompRef;
  pos: number;
  own: boolean;
  formation: string;
  /** YZ kulübünün menajeri; koltuk boşsa ya da kullanıcının kulübüyse null. */
  manager: { name: string; since: DateView; rep: number } | null;
  squadSize: number;
  avgAge: number;
  squadValue: number;
  training: number;
  youth: number;
  /** Yalnızca kendi kulübünde dolu. */
  finance: { balance: number; transferBudget: number; wageBudget: number; wageBill: number; income: number } | null;
  history: (ClubSeasonLine & { compName: string })[];
  top: PlayerRow[];
  next: FixtureView[];
  last: FixtureView[];
}

export function clubView(state: GameState, clubId?: number): ClubView {
  const club = state.clubs[clubId ?? state.user.clubId];
  if (!club) throw new EngineError('game.badCommand', { reason: 'noClub' });
  const own = club.id === state.user.clubId;
  const team = packTeam(state, club);
  const manager = managerOf(state, club);
  const squad = squadOf(state, club);
  const comp = state.comps[club.comp]!;
  const mine = state.fixtures.filter((f) => f.home === club.id || f.away === club.id);
  const top = squad.map((p) => playerRow(state, p)).sort((a, b) => b.ovr - a.ovr || a.id - b.id).slice(0, 5);
  return {
    club: clubRef(club),
    city: club.city,
    nation: state.nations[club.nation]?.name ?? '',
    stadium: club.stadium,
    ground: team?.ground ?? '',
    president: team?.president ?? '',
    rep: repStars(club.rep),
    comp: compRef(state, comp.id),
    pos: comp.table.findIndex((r) => r.club === club.id) + 1,
    own,
    formation: FORMATIONS[club.tactic.formation]?.key ?? '',
    manager: manager ? { name: `${manager.first} ${manager.last}`, since: dateView(manager.since), rep: repStars(manager.rep) } : null,
    squadSize: squad.length,
    avgAge: squad.length === 0 ? 0 : Math.round((squad.reduce((s, p) => s + ageOn(p.birth, state.today), 0) / squad.length) * 10) / 10,
    squadValue: squad.reduce((s, p) => s + p.value, 0),
    training: club.training,
    youth: club.youth,
    finance: own
      ? {
          balance: club.fin.balance, transferBudget: club.fin.transferBudget, wageBudget: club.fin.wageBudget,
          wageBill: wageBill(state, club), income: expectedIncome(state, club),
        }
      : null,
    history: club.history.map((h) => ({ ...h, compName: state.comps[h.comp]?.short ?? '' })).reverse(),
    top,
    next: mine.filter((f) => !f.played).slice(0, 3).map((f) => fixtureView(state, f)),
    last: mine.filter((f) => f.played).slice(-5).reverse().map((f) => fixtureView(state, f)),
  };
}

export interface SeasonSummaryView {
  season: number;
  seasons: number[];
  userClub: ClubRef | null;
  userPos: number;
  userComp: CompRef;
  comps: {
    comp: CompRef;
    champion: ClubRef;
    top: { club: ClubRef; pts: number }[];
    promoted: ClubRef[];
    relegated: ClubRef[];
  }[];
  awards: (SeasonAward & { clubName: string; compName: string })[];
}

/** Ödülün kulüp hanesi: o ligde forma giyilen kulüpler (iki kulüp varsa "A / B"). */
function awardClubs(state: GameState, a: SeasonAward): string {
  const ids = a.clubs.length > 0 ? a.clubs : a.club === null ? [] : [a.club];
  return ids.map((id) => state.clubs[id]?.name ?? '').filter((n) => n !== '').join(' / ');
}

export function seasonSummaryView(state: GameState, season?: number): SeasonSummaryView | null {
  const archive = season === undefined ? state.archive[state.archive.length - 1] : state.archive.find((a) => a.season === season);
  if (!archive) return null;
  return {
    season: archive.season,
    seasons: state.archive.map((a) => a.season),
    userClub: clubRefById(state, archive.userClub),
    userPos: archive.userPos,
    userComp: compRef(state, archive.userComp),
    comps: archive.comps.map((c) => ({
      comp: compRef(state, c.comp),
      champion: clubRef(state.clubs[c.order[0]!]!),
      top: c.order.slice(0, 3).map((id, i) => ({ club: clubRef(state.clubs[id]!), pts: c.pts[i]! })),
      promoted: c.promoted.map((id) => clubRef(state.clubs[id]!)),
      relegated: c.relegated.map((id) => clubRef(state.clubs[id]!)),
    })),
    awards: archive.awards.map((a) => ({
      ...a, clubName: awardClubs(state, a), compName: state.comps[a.comp]?.short ?? '',
    })),
  };
}
