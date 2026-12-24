/**
 * Arayüzsüz denge testi koşum takımı.
 *
 * Motoru Worker ve arayüz olmadan doğrudan çalıştırır, sezonlar boyunca simüle eder ve metrikleri
 * toplar. Kullanıcının kulübünü basit bir "bot menajer" yönetir: maçtan önce kadroyu otomatik seçer,
 * maçları hızlı sonuçla geçer, biten sözleşmeleri yeniler, kalabalık kadroyu toplar.
 */
import { performance } from 'node:perf_hooks';
import {
  acknowledgeSeasonEnd, takeJob, advance, autoPickUserLineup, createGame, encodeSaveFile, finishUserMatch, hashGame,
  promoteUserYouth, releaseOwnPlayer, renewContract, runQuery, serializeGame, stateProblems, type GameState, type MatchState,
  type TeamStats,
} from '../../src/engine';
import { ageOn } from '../../src/engine/core/gameDate';
import { expectedIncome, wageBill } from '../../src/engine/finance/finance';
import { matchRatings, minutesPlayed, positionPlayed } from '../../src/engine/match/rating';
import { POS_LINE } from '../../src/engine/model/attrs';
import { FRIENDLY_ID } from '../../src/engine/model/friendly';

export interface Metric {
  id: string;
  label: string;
  value: number;
  /** Kabul aralığı (uçlar dahil). */
  min: number;
  max: number;
  unit?: string;
}

export interface MatchTotals {
  matches: number;
  goals: number;
  home: number;
  draw: number;
  away: number;
  nilNil: number;
  bigMargin: number;
  shots: number;
  onTarget: number;
  xg: number;
  /** Penaltı dışı gol ve xG (sapma hesabı için hepsi dahil tutulur). */
  yellows: number;
  reds: number;
  pens: number;
  corners: number;
  fouls: number;
  offsides: number;
  passes: number;
  passOk: number;
  possExtreme: number;
  /** Hatta göre (kaleci, savunma, orta saha, hücum) maç puanı toplamı ve sayısı; 8,0+ ve 6,0 altı sayısı; maçın adamının hattı. */
  lineRating: number[];
  lineRated: number[];
  ratedHigh: number;
  ratedLow: number;
  motmLine: number[];
}

export interface SeasonSnapshot {
  season: number;
  hash: string;
  /** Üst lig: şampiyon ve sonuncunun maç başına puanı, gol kralı. */
  championPpg: number;
  bottomPpg: number;
  topScorer: number;
  /** Kadro gücü ↔ puan sırası korelasyonu (ligler ortalaması). */
  strengthCorrelation: number;
  avgRating: number;
  avgCa: number;
  avgAge: number;
  squadMin: number;
  squadMax: number;
  totalBalance: number;
  wageToIncome: number;
  valueMedian: number;
  valueTop: number;
  bankrupt: number;
  players: number;
  freeAgents: number;
  injuriesPerTeam: number;
  transfers: number;
  loans: number;
  /** Sezon başında A takıma çıkan genç sayısı (kulüp başına) ve U19 kadrolarının ortalama büyüklüğü, CA'sı. */
  youthPromoted: number;
  u19Size: number;
  u19Ca: number;
  /** Sezon içinde göreve başlayan menajer sayısı (kulüp başına) ve boş koltuk sayısı. */
  managerChanges: number;
  vacancies: number;
  /** Kulüplü oyuncuların ortalama morali ve morali 35'in altında olanların oranı. */
  moraleAvg: number;
  moraleLow: number;
  /** Kullanıcı (bot) bu sezon kovuldu mu. */
  userFired: number;
  /** Hızlı sonuçla oynanan (etkin olmayan ülke) lig maçları: maç başına gol ve ev sahibi galibiyeti oranı; yoksa 0. */
  quickGoals: number;
  quickHome: number;
  problems: string[];
}

export interface SimulationRun {
  game: GameState;
  seasons: SeasonSnapshot[];
  /** Oyun başındaki dünya (1 Temmuz). */
  start: { avgCa: number; avgAge: number; valueMedian: number; valueTop: number };
  /** Başlangıçta kulübü olan 21 yaş ve altı oyuncular: kimlik, CA, hafif kıta kulübünde mi (V3 Avrupa gelişimi). */
  startYoung: { id: number; ca: number; light: boolean }[];
  /** Başlangıçtan sonra dünyaya giren oyuncuların (altyapı, dış dünya, serbest) ilk kimliği. */
  firstNewId: number;
  totals: MatchTotals;
  weeks: number;
  /** Simülasyonun toplam süresi (ms). */
  elapsedMs: number;
  /** En yavaş haftanın süresi (ms). */
  slowestWeekMs: number;
  /**
   * Sezon devrini (1 Temmuz) içermeyen en yavaş hafta ve devri içeren en yavaş hafta (ms). Devri içermeyen hafta
   * yalnız başlangıçtaki dünyada ölçülür: bot menajer kovulup yurt dışına geçerse o ülke de tam motora girer
   * (`world.active` büyür) ve sonraki haftalar `moved…` alanlarında ayrı tutulur.
   */
  slowestNormalWeekMs: number;
  rolloverWeekMs: number;
  /** Başlangıçtaki dünyada (etkin ülkeler büyümeden) geçen tam haftalar ve o ana kadarki süre (ms). */
  fastWeeks: number;
  fastElapsedMs: number;
  /** Bot yurt dışına geçtikten sonra (etkin ülkeler büyümüş): hafta sayısı, süre ve devri içermeyen en yavaş hafta. */
  movedWeeks: number;
  movedElapsedMs: number;
  movedSlowestWeekMs: number;
}

function emptyTotals(): MatchTotals {
  return {
    matches: 0, goals: 0, home: 0, draw: 0, away: 0, nilNil: 0, bigMargin: 0, shots: 0, onTarget: 0, xg: 0, yellows: 0,
    reds: 0, pens: 0, corners: 0, fouls: 0, offsides: 0, passes: 0, passOk: 0, possExtreme: 0,
    lineRating: [0, 0, 0, 0], lineRated: [0, 0, 0, 0], ratedHigh: 0, ratedLow: 0, motmLine: [0, 0, 0, 0],
  };
}

/** Maç puanı dağılımı: en az 45 dakika oynayanlar, oynadıkları hatta göre (kaleci, savunma, orta saha, hücum). */
function addRatings(t: MatchTotals, ms: MatchState): void {
  const { ratings, motm } = matchRatings(ms);
  const lineOf = (i: number) => POS_LINE[Math.max(0, positionPlayed(ms, i))]!;
  for (let i = 0; i < ratings.length; i++) {
    if (ratings[i]! <= 0 || minutesPlayed(ms, ms.players[i]!) < 45) continue;
    const line = lineOf(i);
    t.lineRating[line]! += ratings[i]! / 10;
    t.lineRated[line]!++;
    if (ratings[i]! >= 80) t.ratedHigh++;
    if (ratings[i]! < 60) t.ratedLow++;
  }
  if (motm >= 0) t.motmLine[lineOf(motm)]!++;
}

/**
 * Maç toplamları 90 dakika üzerinden tutulur: uzatmaya giden kupa maçında (`reg` dolu) skor normal sürenin
 * skorudur ve istatistikler 90/120 ile ölçeklenir; aksi halde 120 dakikalık maçlar "maç başına" ortalamaları şişirir.
 */
function addMatch(t: MatchTotals, final: readonly number[], stats: readonly TeamStats[], reg: readonly number[] = []): void {
  const extra = reg.length === 2;
  const score = extra ? reg : final;
  const k = extra ? 0.75 : 1;
  const [hg, ag] = [score[0]!, score[1]!];
  t.matches++;
  t.goals += hg + ag;
  if (hg > ag) t.home++;
  else if (hg < ag) t.away++;
  else t.draw++;
  if (hg + ag === 0) t.nilNil++;
  if (Math.abs(hg - ag) >= 5) t.bigMargin++;
  const poss = stats[0]!.poss / Math.max(1, stats[0]!.poss + stats[1]!.poss);
  if (poss < 0.3 || poss > 0.7) t.possExtreme++;
  for (const s of stats) {
    t.shots += s.shots * k;
    t.onTarget += s.onTarget * k;
    t.xg += s.xg * k;
    t.yellows += s.yellows * k;
    t.reds += s.reds * k;
    t.pens += s.pens * k;
    t.corners += s.corners * k;
    t.fouls += s.fouls * k;
    t.offsides += s.offsides * k;
    t.passes += s.passes * k;
    t.passOk += s.passOk * k;
  }
}

const AGE_DAYS = 365.2425;

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]!;
}

function spearman(a: number[], b: number[]): number {
  const rank = (values: number[]) => {
    const order = values.map((v, i) => ({ v, i })).sort((x, y) => y.v - x.v);
    const out = new Array<number>(values.length);
    order.forEach((o, r) => (out[o.i] = r));
    return out;
  };
  const ra = rank(a);
  const rb = rank(b);
  const n = a.length;
  let d2 = 0;
  for (let i = 0; i < n; i++) d2 += (ra[i]! - rb[i]!) * (ra[i]! - rb[i]!);
  return 1 - (6 * d2) / (n * (n * n - 1));
}

function worldStats(game: GameState) {
  const signed = game.players.filter((p) => p.clubId !== null);
  const values = signed.map((p) => p.value).sort((x, y) => x - y);
  return {
    avgCa: signed.reduce((s, p) => s + p.ca, 0) / signed.length,
    avgAge: signed.reduce((s, p) => s + (game.today - p.birth) / AGE_DAYS, 0) / signed.length,
    valueMedian: quantile(values, 0.5),
    valueTop: quantile(values, 0.99),
  };
}

function clubStrength(game: GameState, clubId: number): number {
  const top = game.players.filter((p) => p.clubId === clubId).map((p) => p.ca).sort((x, y) => y - x).slice(0, 14);
  return top.reduce((s, v) => s + v, 0) / Math.max(1, top.length);
}

/** Bot menajer: sözleşmesi bu sezon biten işe yarar oyuncuları yeniler, kalabalık kadroyu toplar. */
function manageSquad(game: GameState, promote: boolean): void {
  if (promote) {
    // YZ kulüpleri gibi: sezon başında en yetenekli üç genç A takıma çıkar; kadro inceldiyse daha fazlası.
    const size = runQuery(game, 'squad', {}).players.length;
    const ready = runQuery(game, 'youth').players.filter((p) => p.age >= 17 && !p.foreignFull).slice(0, Math.max(3, 23 - size));
    for (const row of ready) {
      try {
        promoteUserYouth(game, row.id);
      } catch {
        break;
      }
    }
  }
  const squad = runQuery(game, 'squad', {}).players.sort((a, b) => b.ovr - a.ovr);
  // Maaş yükü gelirin %58'ini aştıysa (aklı başında bir menajer gibi) yalnızca çekirdek kadro yenilenir.
  const club = game.clubs[game.user.clubId!]!;
  const heavy = () => wageBill(game, club) * 52 > 0.58 * expectedIncome(game, club);
  const core = new Set(squad.slice(0, 14).map((p) => p.id));
  const keep = new Set(squad.slice(0, 24).map((p) => p.id));
  for (const row of squad) {
    if (row.contractYear > game.season + 1) continue;
    if (!keep.has(row.id) && row.age > 22) continue;
    if (!core.has(row.id) && heavy()) continue;
    const view = runQuery(game, 'player', { id: row.id });
    try {
      const answer = renewContract(game, row.id, { ...view.renewal!.ask, years: row.age >= 31 ? 1 : 3 });
      if (!answer.accepted && answer.ask) renewContract(game, row.id, answer.ask);
    } catch {
      // Bütçe yetmezse oyuncu sezon sonunda ayrılır.
    }
  }
  for (const row of squad.slice(30).reverse()) {
    try {
      releaseOwnPlayer(game, row.id);
    } catch {
      break;
    }
  }
}

function snapshot(game: GameState, startBalance: number, injuries: number, hash: string, autumn: Map<number, number>, seasonStart = 0): SeasonSnapshot {
  const top = game.comps[0]!;
  const games = top.rounds;
  const inTop = new Set(top.clubs);
  let topScorer = 0;
  let ratingSum = 0;
  let rated = 0;
  for (const p of game.players) {
    if (p.clubId !== null && inTop.has(p.clubId) && p.stats.goals > topScorer) topScorer = p.stats.goals;
    ratingSum += p.stats.ratingSum;
    rated += p.stats.rated;
  }
  let correlation = 0;
  for (const comp of game.comps) {
    // Kadro gücü: yaz dönemi kapandıktan sonraki ve sezon sonundaki gücün ortalaması (kış transferleri kadroyu değiştirir).
    const strength = (club: number) => (clubStrength(game, club) + (autumn.get(club) ?? clubStrength(game, club))) / 2;
    correlation += spearman(comp.table.map((r) => strength(r.club)), comp.table.map((r) => r.pts));
  }
  const stats = worldStats(game);
  const sizes = game.clubs.map((c) => c.squad.length);
  let income = 0;
  let wages = 0;
  let bankrupt = 0;
  let balance = 0;
  for (const club of game.clubs) {
    const ledger = club.fin.ledger;
    // Kalem sırası: tickets, tv, sponsor, prize, sales, otherIn | wages, purchases, …
    income += ledger[0]! + ledger[1]! + ledger[2]! + ledger[3]!;
    wages += ledger[6]!;
    balance += club.fin.balance;
    const yearly = ledger[0]! + ledger[1]! + ledger[2]! + ledger[3]!;
    if (club.fin.balance < -0.5 * yearly) bankrupt++;
  }
  void startBalance;
  const signed = game.players.filter((p) => p.clubId !== null);
  const quick = game.fixtures.filter((f) => f.played && f.cup < 0 && !game.world.active.includes(game.comps[f.comp]!.nation));
  return {
    season: game.season,
    hash,
    championPpg: top.table[0]!.pts / games,
    bottomPpg: top.table[top.table.length - 1]!.pts / games,
    topScorer,
    strengthCorrelation: correlation / game.comps.length,
    avgRating: rated === 0 ? 0 : ratingSum / rated / 10,
    avgCa: stats.avgCa,
    avgAge: stats.avgAge,
    squadMin: Math.min(...sizes),
    squadMax: Math.max(...sizes),
    totalBalance: balance,
    wageToIncome: wages / Math.max(1, income),
    valueMedian: stats.valueMedian,
    valueTop: stats.valueTop,
    bankrupt,
    players: game.players.length,
    freeAgents: game.players.filter((p) => p.clubId === null).length,
    injuriesPerTeam: injuries / game.clubs.length,
    transfers: game.transfers.history.filter((t) => t.kind === 'transfer' || t.kind === 'free').length,
    loans: game.transfers.history.filter((t) => t.kind === 'loan').length,
    youthPromoted: game.transfers.history.filter((t) => t.kind === 'youth').length / game.clubs.length,
    u19Size: game.clubs.reduce((s, c) => s + c.u19.length, 0) / game.clubs.length,
    u19Ca: game.clubs.reduce((s, c) => s + c.u19.reduce((x, p) => x + p.ca, 0), 0) / Math.max(1, game.clubs.reduce((s, c) => s + c.u19.length, 0)),
    managerChanges: game.managers.filter((m) => m.clubId !== null && m.since > seasonStart).length / game.clubs.length,
    vacancies: game.jobs.length,
    moraleAvg: signed.reduce((n, p) => n + p.morale, 0) / Math.max(1, signed.length),
    moraleLow: signed.filter((p) => p.morale < 35).length / Math.max(1, signed.length),
    userFired: 0,
    quickGoals: quick.length === 0 ? 0 : quick.reduce((s, f) => s + f.hg + f.ag, 0) / quick.length,
    quickHome: quick.length === 0 ? 0 : quick.filter((f) => f.hg > f.ag).length / quick.length,
    problems: stateProblems(game, 3),
  };
}

/**
 * Uzun koşu ölçümleri için kancalar (`npm run long`). `onDay` her ilerleyen günden sonra, `onSeasonEnd` sezon
 * sonunda (defter henüz biten sezonunkiyken, devirden önce) çağrılır. Simülasyonu değiştirmezler.
 */
export interface SimulationHooks {
  onDay?: (game: GameState) => void;
  onSeasonEnd?: (game: GameState) => void;
}

/** Verilen tohumla `seasons` sezonu gün gün simüle eder. */
export function simulateSeasons(
  seed: string, seasons: number, clubId = 0, withHash = true, world?: { nations: number[]; active?: number[]; light?: boolean },
  hooks?: SimulationHooks,
): SimulationRun {
  const game = createGame({ seed, managerName: 'Denge Testi', clubId, ...world });
  const start = worldStats(game);
  const startYoung = game.players
    .filter((p) => p.clubId !== null && ageOn(p.birth, game.today) <= 21)
    .map((p) => ({ id: p.id, ca: p.ca, light: game.world.light.includes(game.clubs[p.clubId!]!.nation) }));
  const firstNewId = game.nextPlayerId;
  const totals = emptyTotals();
  const snapshots: SeasonSnapshot[] = [];
  const onMatch = (ms: MatchState) => {
    addMatch(totals, ms.score, [ms.teams[0].stats, ms.teams[1].stats], ms.reg);
    addRatings(totals, ms);
  };
  const injuredUntil = new Map<number, number>();
  let injuries = 0;
  let slowestWeekMs = 0;
  let weekMs = 0;
  let slowestNormalWeekMs = 0;
  let rolloverWeekMs = 0;
  let weekHasRollover = false;
  const startActive = game.world.active.length;
  let fastWeeks = 0;
  let fastElapsedMs = 0;
  let movedSlowestWeekMs = 0;
  let days = 0;
  let renewedIn = -1;
  let firedCount = 0;
  let lastSnapshot = game.today;
  let autumnOf = -1;
  const autumn = new Map<number, number>();
  const t0 = performance.now();
  const finalSeason = game.season + seasons;
  const startBalance = game.clubs.reduce((s, c) => s + c.fin.balance, 0);

  while (game.season < finalSeason) {
    const dayStart = performance.now();
    const seasonBefore = game.season;
    const result = advance(game, { maxDays: 1, onMatch });
    if (game.season !== seasonBefore) weekHasRollover = true;
    if (result.stop === 'match') {
      autoPickUserLineup(game);
      const report = finishUserMatch(game);
      // Hazırlık maçı ölçütlere girmez (resmî maç değildir).
      if (report.fixture < FRIENDLY_ID) addMatch(totals, report.score, report.stats, report.reg);
    }
    weekMs += performance.now() - dayStart;
    if (result.daysAdvanced > 0) {
      days++;
      if (days % 7 === 0) {
        slowestWeekMs = Math.max(slowestWeekMs, weekMs);
        // Bot bu hafta içinde (ya da daha önce) yurt dışına geçtiyse hafta artık başka bir dünyanın haftasıdır.
        const moved = game.world.active.length > startActive;
        if (weekHasRollover) rolloverWeekMs = Math.max(rolloverWeekMs, weekMs);
        else if (moved) movedSlowestWeekMs = Math.max(movedSlowestWeekMs, weekMs);
        else slowestNormalWeekMs = Math.max(slowestNormalWeekMs, weekMs);
        if (!moved) {
          fastWeeks = days / 7;
          fastElapsedMs = performance.now() - t0;
        }
        weekHasRollover = false;
        weekMs = 0;
      }
    }
    // Ölçüm (süreye dahil değil): yeni sakatlıklar.
    for (const p of game.players) {
      if (p.injury === null || p.clubId === null) continue;
      if (injuredUntil.get(p.id) !== p.injury.until) {
        injuredUntil.set(p.id, p.injury.until);
        injuries++;
      }
    }
    if (result.stop === 'fired') {
      firedCount++;
      // Bot menajer kovulursa tam motorla oynanan ülkelerden birindeki teklifi seçer (yoksa ilk teklifi): yurt dışındaki
      // işe geçmek o ülkeyi de tam motora alır (`world.active` küçülmez) ve "hızlı mod" ölçümü (yalnız kullanıcının
      // ülkesi tam motorla) başka bir dünyayı ölçmüş olur. Birleşik ağaçta `dunya-2026` tohumunda bot kulüp 0'dan
      // 2028'de kovulup üç ülke değiştirdi; aktif ülke 1'den 4'e çıkınca hafta süresi 2 katına çıktı. V2 dünyasında
      // aynı tohumda bot 2029 ve 2030'da yalnız yurt dışından teklif aldı (1 → 3 ülke): hızlı mod ölçümleri bu andan
      // sonrasını `moved…` alanlarında ayrı tutar.
      const offers = game.user.offers;
      takeJob(game, offers.find((id) => game.world.active.includes(game.clubs[id]!.nation)) ?? offers[0]!);
    }
    if (result.daysAdvanced > 0) hooks?.onDay?.(game);
    if (result.stop === 'seasonEnd') {
      hooks?.onSeasonEnd?.(game);
      snapshots.push(snapshot(game, startBalance, injuries, withHash ? hashGame(game) : '', autumn, lastSnapshot));
      lastSnapshot = game.today;
      snapshots[snapshots.length - 1]!.userFired = firedCount;
      firedCount = 0;
      injuries = 0;
      injuredUntil.clear();
      acknowledgeSeasonEnd(game);
    }
    // Nisan uyarısından sonra (ve sezon başında) bot kadrosunu düzenler.
    const month = runQuery(game, 'shell').date.month;
    if (month === 9 && autumnOf !== game.season) {
      autumnOf = game.season;
      for (const club of game.clubs) autumn.set(club.id, clubStrength(game, club.id));
    }
    if ((month === 4 || month === 7) && renewedIn !== game.season * 100 + month) {
      renewedIn = game.season * 100 + month;
      manageSquad(game, month === 7);
    }
  }
  const weeks = Math.floor(days / 7);
  const elapsedMs = performance.now() - t0;
  return {
    game, seasons: snapshots, start, startYoung, firstNewId, totals, weeks, elapsedMs, slowestWeekMs, slowestNormalWeekMs, rolloverWeekMs,
    fastWeeks, fastElapsedMs, movedWeeks: weeks - fastWeeks, movedElapsedMs: elapsedMs - fastElapsedMs, movedSlowestWeekMs,
  };
}

/** Kayıt dosyasının sıkıştırılmamış boyutu (bayt). */
export function saveSizeBytes(game: GameState): number {
  return Buffer.byteLength(encodeSaveFile(serializeGame(game)), 'utf8');
}

export function isInRange(metric: Metric): boolean {
  return metric.value >= metric.min && metric.value <= metric.max;
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : Math.abs(n) >= 100 ? n.toFixed(1) : n.toFixed(3));

/** Metrikleri hizalı bir tablo olarak yazar. */
export function formatReport(title: string, metrics: Metric[]): string {
  const rows = metrics.map((m) => [
    isInRange(m) ? 'OK ' : 'DIŞ',
    m.label,
    `${fmt(m.value)}${m.unit ? ' ' + m.unit : ''}`,
    `${fmt(m.min)} – ${fmt(m.max)}`,
  ]);
  const header = ['', 'Metrik', 'Değer', 'Hedef'];
  const widths = header.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i]!.length)));
  const line = (cells: string[]) => cells.map((c, i) => c.padEnd(widths[i]!)).join('  ');
  return [`\n${title}`, line(header), line(widths.map((w) => '-'.repeat(w))), ...rows.map(line), ''].join('\n');
}
