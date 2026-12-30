/** Müsabaka görünümleri: puan durumu, fikstür, istatistikler, kulüp detayı, sezon özeti. */

import { whyFor } from '../transfer/squadPlan';
import { identOf } from '../transfer/identity';
import { arrivalOf } from '../transfer/economy';
import { championOf, CUP, hasRelPlayoff } from '../comp/cup';
import { matchesInHand } from '../comp/postpone';
import { regionOf } from '../comp/regions';
import { leagueListRule } from '../comp/ruleBook';
import { leagueRegView, type RegListView } from './regList';
import { packNation, packOf, packTeam } from '../world/pack';
import { BALANCE } from '../balance';
import { tieMode } from '../comp/table';
import { isSourced, PACK_RULE_KEYS, RULE_GUESS } from '../datapack/schema';
import { ageOn } from '../core/gameDate';
import { managerOf } from '../career/managers';
import { expectedIncome, wageBill } from '../finance/finance';
import { EngineError } from '../model/errors';
import { clubMatches, isFriendly } from '../model/friendly';
import type { ClubSeasonLine, Fixture, GameState, Player, PlayerStats, SeasonArchive, SeasonAward } from '../model/state';
import { leagueClubs, leagueStats } from '../player/stats';
import { FORMATIONS } from '../tactics/formations';
import { squadOf } from '../world/lookup';
import { intlTag, teamRef, type IntlTag } from './national';
import { clubRef, clubRefById, dateView, joinName, playerRow, repStars, type ClubRef, type DateView, type PlayerRow } from './common';
import { cupTag, type CupTag } from './cup';
import { displayGround, displayManagerFull, displayPresident } from '../names/active';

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
  /** Mali cezayla silinen puan (`pts` bunu düşülmüş sayar); yoksa 0. */
  ded: number;
  form: number[];
  /** Ertelenmiş, asıl günü geçmiş lig maçı sayısı ("eksik maç", V4.1 / D9.4). */
  inHand: number;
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
  /** İki konferanslı ligde konferansların kulüpleri (ligin sırasıyla) ve şampiyonluk play-off'una giren kulüp sayısı; tek tablolu ligde null. */
  conf: { clubs: number[][]; title: number } | null;
  /** Bu ligin play-off sırası üst ligin düşme play-off'una mı çıkıyor (yükselme play-off'u değil). */
  playoffVsUpper: boolean;
  /** Puan eşitliğinde ikili averaj mı (true) genel averaj mı (false) geçerli. */
  h2h: boolean;
  /** Eşitlik bozma zinciri kodu (0–4; bkz. `LeagueRules.tie`). */
  tie: number;
  rules: CompRulesView;
  userClub: number;
  played: number;
  rounds: number;
  /** Kullanıcının bu ligdeki kayıt listesi (ligde liste kuralı varsa; V4.1 / D9.1); yoksa null. */
  list: RegListView | null;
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
  /** Ligde uygulanan kayıt listesi kuralı (yetişmiş oyuncu kotası; V4.1 / D9.1); ligde liste yoksa null. */
  regList: { max: number; local: number; club: number; status: number } | null;
}

function compRules(state: GameState, comp: GameState['comps'][number]): CompRulesView {
  const pack = packOf(state);
  const record = pack.nations[comp.nation]?.leagues[comp.tier - 1]?.official;
  // Kaynağı paketin kaynak listesinde olmayan kayıt kaynaksız sayılır: bütün başlıklar tahmindir.
  const official = record && isSourced(pack, record.src) ? record : undefined;
  const code = state.nations[comp.nation]?.code ?? '';
  const reg = state.world.light.includes(comp.nation) ? null : leagueListRule(code, comp.tier);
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
    // Yetişmiş oyuncu kotası artık uygulanıyor: "uygulanmaz" notu yerine uygulandığını söyleyen not.
    // Kendi kıtasının kupası bu kariyerde oynanıyorsa "o kupalar yok" notu yazılmaz (v26'da başlayan kariyerde oynanmaz).
    notes: (record?.notes ?? []).filter((n) => n !== 'noCont' || !state.cups.some((c) => regionOf(c)?.host === code)).map((n) => (n === 'homegrown' && reg ? 'homegrownApplied' : n)),
    source: official ? (pack.sources?.find((x) => x.id === official.src)?.name ?? official.src) : '',
    date: official?.date ?? '',
    regList: reg ? { max: reg.max, local: reg.local, club: reg.club, status: reg.status } : null,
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
      club: clubRef(state.clubs[r.club]!), p: r.p, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, pts: r.pts, ded: state.clubs[r.club]!.fin.points, form: [...r.form],
      inHand: matchesInHand(state, r.club, comp.id),
    })),
    promoted: hasUpper ? comp.rules.promoted - (playoff > 0 ? 1 : 0) : 0,
    playoff,
    relegated: hasLower ? comp.rules.relegated - relPlayoff : 0,
    relPlayoff,
    conf: comp.conf ? { clubs: comp.conf.map((list) => comp.table.filter((r) => list.includes(r.club)).map((r) => r.club)), title: comp.rules.title ?? 0 } : null,
    playoffVsUpper,
    h2h: comp.rules.h2h,
    tie: tieMode(comp.rules),
    rules: compRules(state, comp),
    userClub: state.user.clubId,
    played,
    rounds: comp.rounds,
    list: id === userComp(state) ? leagueRegView(state) : null,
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
  /** Ertelenen lig maçının asıl günü (V4.1 / D9.4); ertelenmediyse null. */
  orig: DateView | null;
  /** Hazırlık maçı (`comp` ve `cup` boştur). */
  friendly: boolean;
  /** Yönetilen milli takımın maçı (`comp` ve `cup` boştur). */
  intl: IntlTag | null;
}

export function fixtureView(state: GameState, f: Fixture): FixtureView {
  return {
    id: f.id, comp: state.comps[f.comp]?.short ?? '', cup: cupTag(state, f), round: f.round, date: dateView(f.day),
    home: teamRef(state, f.home), away: teamRef(state, f.away), played: f.played, hg: f.hg, ag: f.ag,
    orig: f.orig !== undefined ? dateView(f.orig) : null, friendly: isFriendly(f), intl: intlTag(state, f),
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
  const list = clubMatches(state, club.id).map((f) => fixtureView(state, f));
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
      return { player: p.id, name: joinName(p.first, p.last), club: clubs[clubs.length - 1] ?? null, clubs, value: v, apps: s.apps + s.subs };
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
  manager: { name: string; /** Resmi tam ad (gerçek isim modunda, paket verdiyse). */ fullName?: string; since: DateView; rep: number } | null;
  squadSize: number;
  avgAge: number;
  squadValue: number;
  /** Kulübün uzun vadeli borcu; yoksa 0. */
  longDebt: number;
  training: number;
  youth: number;
  /**
   * Kulübün kalıcı transfer ve altyapı kimliği (C8; `transfer/identity.ts`): transfer yaklaşımı 0 geliştirip satan,
   * 1 yıldız alan, 2 yerli çekirdek, 3 düşük bütçe; altyapıya güven 1..5; altyapı profili 0 dengeli, 1 savunma,
   * 2 oyun kurucu, 3 hücum. Hoca değişse de değişmez.
   */
  ident: { transfer: number; youth: number; profile: number };
  /** Yalnızca kendi kulübünde dolu. */
  finance: { balance: number; transferBudget: number; wageBudget: number; wageBill: number; income: number } | null;
  history: (ClubSeasonLine & { compName: string })[];
  top: PlayerRow[];
  next: FixtureView[];
  last: FixtureView[];
  /**
   * Kadroya son iki yılda katılanların kaynağı (V4.1, C8.4): 'outside' dünyanın dışından bedelle alınan (bedel kasadan
   * dünyanın dışına gider), 'club' dünyadaki bir kulüpten bonservisle, 'free' bedelsiz (serbest ya da sözleşmesi biten),
   * 'youth' altyapıdan, 'loan' kiralık. Bedel ve oyuncunun bugünkü haftalık ücreti; en yeni önce, en çok `ARRIVAL_ROWS`.
   */
  arrivals: ArrivalRow[];
}

/** Kulübe son gelen oyuncunun satırı. */
export interface ArrivalRow {
  player: number;
  name: string;
  day: DateView;
  origin: 'outside' | 'club' | 'free' | 'youth' | 'loan';
  from: ClubRef | null;
  fee: number;
  wage: number;
  /** YZ kulübünün alım gerekçesi (`transfer/squadPlan.ts WHY`; 0 yok) ve parametresi (mevki grubu ya da kiralık türü). */
  why: number;
  whyParam: number;
}

/** Kulüp ekranında gösterilen en çok son gelen sayısı ve geriye bakılan gün sayısı. */
export const ARRIVAL_ROWS = 12;
const ARRIVAL_DAYS = 730;

function arrivalRows(state: GameState, squad: readonly Player[], clubId: number): ArrivalRow[] {
  const rows: ArrivalRow[] = [];
  for (const p of squad) {
    const d = arrivalOf(p, clubId);
    if (!d || state.today - d.day > ARRIVAL_DAYS) continue;
    const reason = clubId === state.user.clubId ? null : whyFor(state, p.id, clubId);
    const origin: ArrivalRow['origin'] =
      d.kind === 'youth' ? 'youth' : d.kind === 'loan' ? 'loan' : d.kind === 'transfer' ? (d.from === null ? 'outside' : 'club') : 'free';
    rows.push({
      player: p.id, name: joinName(p.first, p.last), day: dateView(d.day), origin,
      from: d.from === null ? null : clubRefById(state, d.from), fee: d.fee, wage: p.contract?.wage ?? 0,
      why: reason?.buy ?? 0, whyParam: reason?.param ?? 0,
    });
  }
  rows.sort((a, b) => b.day.dayNumber - a.day.dayNumber || a.player - b.player);
  return rows.slice(0, ARRIVAL_ROWS);
}

export function clubView(state: GameState, clubId?: number): ClubView {
  const club = state.clubs[clubId ?? state.user.clubId];
  if (!club) throw new EngineError('game.badCommand', { reason: 'noClub' });
  const own = club.id === state.user.clubId;
  const team = packTeam(state, club);
  const manager = managerOf(state, club);
  const squad = squadOf(state, club);
  const comp = state.comps[club.comp]!;
  const mine = clubMatches(state, club.id);
  const top = squad.map((p) => playerRow(state, p)).sort((a, b) => b.ovr - a.ovr || a.id - b.id).slice(0, 5);
  return {
    club: clubRef(club),
    city: club.city,
    nation: state.nations[club.nation]?.name ?? '',
    stadium: club.stadium,
    ground: displayGround(club, team?.ground ?? ''),
    president: displayPresident(club, team?.president ?? ''),
    rep: repStars(club.rep),
    comp: compRef(state, comp.id),
    pos: comp.table.findIndex((r) => r.club === club.id) + 1,
    own,
    formation: FORMATIONS[club.tactic.formation]?.key ?? '',
    manager: manager ? { name: joinName(manager.first, manager.last), ...(displayManagerFull(manager.id) !== undefined ? { fullName: displayManagerFull(manager.id)! } : {}), since: dateView(manager.since), rep: repStars(manager.rep) } : null,
    squadSize: squad.length,
    avgAge: squad.length === 0 ? 0 : Math.round((squad.reduce((s, p) => s + ageOn(p.birth, state.today), 0) / squad.length) * 10) / 10,
    squadValue: squad.reduce((s, p) => s + p.value, 0),
    longDebt: club.fin.longDebt,
    training: club.training,
    youth: club.youth,
    ident: { ...identOf(club) },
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
    arrivals: arrivalRows(state, squad, club.id),
  };
}

export interface SeasonSummaryView {
  season: number;
  seasons: number[];
  userClub: ClubRef | null;
  userPos: number;
  userComp: CompRef;
  /** Kullanıcının o sezon kazandıkları: lig şampiyonluğu ve kupalar (yükselme maçı kupa sayılmaz). */
  userTitles: { league: boolean; cups: { kind: number; nationName: string }[] };
  comps: {
    comp: CompRef;
    /** Başlık: kullanıcının ülkesi dışındaki ligde ülke adıyla (aynı adlı ligler ayrılsın). */
    label: string;
    /** Arka plan ülkesinin kısa ligi: kulüp ve maç sayısı az, puanları da az olur. */
    short: boolean;
    champion: ClubRef;
    /** Şampiyon play-off ile belli oldu: tablonun ilk sırası şampiyon demek değildir. */
    playoff: boolean;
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

function leagueLabel(state: GameState, id: number, home: number): string {
  const comp = state.comps[id];
  if (!comp) return '';
  const nation = state.nations[comp.nation]!;
  return comp.nation === home || comp.name.includes(nation.name) ? comp.name : `${nation.name} · ${comp.name}`;
}

/**
 * Kullanıcının o sezon kazandıkları. Kulübün göreve gelinmeden önce aldığı kupa sayılmaz: kariyer satırı hocanın kaç kupası olduğunu
 * söyler, sayı kulübünkinden azsa takvimde sonra gelenler onundur (süper kupa sezon başında oynanır). Satırı yazılmamış kulüp (son
 * maçtan sonra geçilen) o sezon yönetilmemiştir; hiç satırı kalmamış eski sezonda kulübün kazandıkları gösterilir.
 */
function userTitlesOf(state: GameState, archive: SeasonArchive): SeasonSummaryView['userTitles'] {
  const cups = archive.cups
    .filter((c) => c.winner === archive.userClub && c.kind !== CUP.playoff)
    .sort((a, b) => Number(b.kind === CUP.super) - Number(a.kind === CUP.super));
  const league = archive.userClub !== null && archive.comps.some((c) => c.comp === archive.userComp && championOf(c) === archive.userClub);
  const lines = state.user.history.filter((h) => h.season === archive.season);
  const total = cups.length + (league ? 1 : 0);
  const mine = lines.length === 0 ? total : Math.min(total, lines.find((h) => h.club === archive.userClub)?.titles ?? 0);
  return {
    league: league && mine > 0,
    cups: cups.slice(total - mine).map((c) => ({ kind: c.kind, nationName: state.nations[c.nation]?.name ?? '' })),
  };
}

export function seasonSummaryView(state: GameState, season?: number): SeasonSummaryView | null {
  const archive = season === undefined ? state.archive[state.archive.length - 1] : state.archive.find((a) => a.season === season);
  if (!archive) return null;
  const home = state.comps[archive.userComp]!.nation;
  return {
    season: archive.season,
    seasons: state.archive.map((a) => a.season),
    userClub: clubRefById(state, archive.userClub),
    userPos: archive.userPos,
    userComp: compRef(state, archive.userComp),
    userTitles: userTitlesOf(state, archive),
    comps: archive.comps.map((c) => ({
      comp: compRef(state, c.comp),
      label: leagueLabel(state, c.comp, home),
      short: state.world.background.includes(state.comps[c.comp]!.nation),
      champion: clubRef(state.clubs[championOf(c)]!),
      playoff: c.champ !== undefined,
      top: c.order.slice(0, 3).map((id, i) => ({ club: clubRef(state.clubs[id]!), pts: c.pts[i]! })),
      promoted: c.promoted.map((id) => clubRef(state.clubs[id]!)),
      relegated: c.relegated.map((id) => clubRef(state.clubs[id]!)),
    })),
    awards: archive.awards.map((a) => ({
      ...a, clubName: awardClubs(state, a), compName: leagueLabel(state, a.comp, home),
    })),
  };
}
