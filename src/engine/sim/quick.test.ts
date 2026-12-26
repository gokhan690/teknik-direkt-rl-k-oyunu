import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { P, POS_LINE } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { bestPosition } from '../player/rating';
import { newWorldGame, resolveStop } from '../testkit';
import { advance } from './advance';
import { quickSide } from './quick';
import { finishUserMatch } from './userMatch';

/** İki ülkeli oyun: Türkiye tam motorla, İngiltere hızlı sonuçla. Bir sezon oynanır (testler paylaşır). */
let cached: GameState | null = null;
function played(): GameState {
  if (!cached) {
    cached = newWorldGame('hizli', 0, [0, 1]);
    // Kullanıcı kovulup İngiltere'de iş alırsa etkin ülke değişir; test hızlı modeli sınadığı için yönetim sabit tutulur.
    const g = cached;
    const season = g.season;
    while (g.season === season) {
      g.clubs[g.user.clubId!]!.board.confidence = 100;
      resolveStop(g, advance(g, { maxDays: 30 }).stop);
    }
  }
  return cached;
}

/** Aynı iki ülkeli oyun, sezon devrinden hemen önce: oyuncuların sezon istatistikleri henüz sıfırlanmamıştır. */
let late: GameState | null = null;
function lateSeason(): GameState {
  if (!late) {
    late = newWorldGame('hizli-istatistik', 0, [0, 1]);
    const season = late.season;
    while (late.season === season && late.pending?.kind !== 'seasonEnd') {
      late.clubs[late.user.clubId!]!.board.confidence = 100;
      playUntilPending(late);
    }
  }
  return late;
}

describe('hızlı sonuç modeli', () => {
  it('kadro seçimi: bir kaleci, 11 oyuncu, sakatlar dışarıda', () => {
    const g = newWorldGame('hizli-kadro', 0, [0, 1]);
    const club = g.clubs.find((c) => c.nation === 1)!;
    const side = quickSide(g, club);
    expect(side.eleven).toHaveLength(11);
    expect(side.eleven.filter((p) => p.pos[0]! >= 15)).toHaveLength(1);
    const star = side.eleven[1]!;
    star.injury = { kind: 0, until: g.today + 20 };
    expect(quickSide(g, club).eleven).not.toContain(star);
    expect(quickSide(g, club).strength).toBeLessThanOrEqual(side.strength);
  });

  it('yalnızca etkin olmayan ülkenin maçları hızlı oynanır; dünya tutarlı kalır', () => {
    const g = played();
    expect(g.world.active).toEqual([0]);
    expect(g.comps.map((c) => c.nation)).toEqual([0, 0, 1, 1]);
    expect(stateProblems(g)).toEqual([]);
    const archive = g.archive[g.archive.length - 1]!;
    expect(archive).toBeDefined();
  }, 120000);

  it('gol, ev sahibi ve beraberlik oranları tam motorun hedef aralıklarına yakındır; güçlü takım üstte bitirir', () => {
    const g = newWorldGame('s3', 0, [0, 1]);
    const strength = new Map(g.clubs.map((c) => [c.id, quickSide(g, c).strength]));
    const season = g.season;
    // Sezon devrinden hemen önce dur: fikstür ve tablo o sezona aittir.
    while (g.season === season && g.pending?.kind !== 'seasonEnd') {
      // Kullanıcının kovulması sezonu yarıda keser; bu test lig oranlarını ölçer, yönetim güveni sabit tutulur.
      g.clubs[g.user.clubId!]!.board.confidence = 100;
      playUntilPending(g);
    }
    const englishOf = (game: GameState) => {
      const english = new Set(game.comps.filter((c) => c.nation === 1).map((c) => c.id));
      return game.fixtures.filter((f) => english.has(f.comp) && f.played);
    };
    const season1 = 20 * 19 + 18 * 17;
    expect(englishOf(g)).toHaveLength(season1);
    // Oranlar dört sezonluk örneklemde (686 × 4 maç) ölçülür. Tek sezon (yalnız 's3') gürültülüydü: V4 ücret slot
    // ağırlığı (1) dünyayı değiştirince 's3'te ev galibiyeti 0,505 çıktı, aynı ayarla 's3-b' / 's3-c' / 's3-d'
    // 0,462 / 0,459 / 0,449. Eşikler aynı; tablo ve oyuncu denetimleri yine 's3' sezonunda.
    const matches = [...englishOf(g)];
    for (const seed of ['s3-b', 's3-c', 's3-d']) {
      const other = newWorldGame(seed, 0, [0, 1]);
      const first = other.season;
      while (other.season === first && other.pending?.kind !== 'seasonEnd') {
        other.clubs[other.user.clubId!]!.board.confidence = 100;
        playUntilPending(other);
      }
      matches.push(...englishOf(other));
    }
    expect(matches).toHaveLength(4 * season1);
    const goals = matches.reduce((s, f) => s + f.hg + f.ag, 0) / matches.length;
    const home = matches.filter((f) => f.hg > f.ag).length / matches.length;
    const draw = matches.filter((f) => f.hg === f.ag).length / matches.length;
    expect(goals).toBeGreaterThan(2.4);
    expect(goals).toBeLessThan(3.0);
    expect(home).toBeGreaterThan(0.41);
    expect(home).toBeLessThan(0.5);
    expect(draw).toBeGreaterThan(0.21);
    expect(draw).toBeLessThan(0.3);
    const top = g.comps.find((c) => c.nation === 1 && c.tier === 1)!;
    const table = [...top.table].sort((a, b) => b.pts - a.pts);
    const upper = table.slice(0, 6).reduce((s, r) => s + strength.get(r.club)!, 0);
    const lower = table.slice(-6).reduce((s, r) => s + strength.get(r.club)!, 0);
    expect(upper).toBeGreaterThan(lower);
    // Tek sezonluk şampiyon ortalaması tohuma göre oynar (altı tohumda eski motor 1.82–2.18, yeni 1.76–2.03;
    // ortalamalar 1.90 / 1.89, güç–puan eğimi yeni motorda daha dik). Alt sınır tek tohumun oynaklığına göre.
    const last = table.length - 1;
    const games = 2 * last;
    expect(table[0]!.pts / games).toBeGreaterThan(1.7);
    expect(table[0]!.pts / games).toBeLessThan(2.6);
    expect(table[last]!.pts / games).toBeGreaterThan(0.4);
    expect(table[last]!.pts / games).toBeLessThan(1.05);
    // Oyunculara maç ve gol dağıtılmıştır.
    const players = g.players.filter((p) => p.clubId !== null && g.clubs[p.clubId]!.nation === 1);
    // (Sezon içinde ülke değiştiren oyuncular yüzünden toplam birebir tutmaz.)
    const scored = players.reduce((s, p) => s + p.stats.goals, 0);
    const total = englishOf(g).reduce((s, f) => s + f.hg + f.ag, 0);
    expect(scored).toBeGreaterThan(total * 0.85);
    expect(scored).toBeLessThan(total * 1.15);
    expect(Math.max(...players.map((p) => p.stats.goals))).toBeLessThan(45);
    const rated = players.filter((p) => p.stats.rated > 10);
    const avg = rated.reduce((s, p) => s + p.stats.ratingSum / p.stats.rated, 0) / rated.length;
    expect(avg).toBeGreaterThan(62);
    expect(avg).toBeLessThan(70);
  }, 300_000);
  it('kadro dizilişe uyar: her oyuncu dizilişteki bir mevkide, kulübede yedek kaleci ve saha oyuncuları var', () => {
    const g = newWorldGame('hizli-dizilis', 0, [0, 1]);
    for (const club of g.clubs.filter((c) => c.nation === 1).slice(0, 12)) {
      const side = quickSide(g, club, 9);
      expect(side.pos).toEqual(club.tactic.slots.map((s) => s.pos));
      expect(side.pos[0]).toBe(P.GK);
      // Seçilenlerin çoğu oynadığı mevkiye yatkındır (yatkınlık 20 üzerinden en az 15).
      const natural = side.eleven.filter((p, i) => p.pos[side.pos[i]!]! >= 15).length;
      expect(natural).toBeGreaterThanOrEqual(9);
      expect(side.bench.length).toBeLessThanOrEqual(9);
      expect(side.bench.filter((p) => p.pos[P.GK]! >= 15).length).toBeLessThanOrEqual(1);
      expect(new Set([...side.eleven, ...side.bench]).size).toBe(side.eleven.length + side.bench.length);
    }
  });

  it('istatistikler tam motorlu ligle karşılaştırılabilir: yedekler, dakikalar, gol ve asist dağılımı, şut ve kartlar', () => {
    const g = lateSeason();
    const measure = (nation: number) => {
      const players = g.players.filter((p) => p.clubId !== null && g.clubs[p.clubId]!.nation === nation);
      const line = (p: (typeof players)[number]) => POS_LINE[bestPosition(p.attrs, p.pos)]!;
      const sum = (f: (p: (typeof players)[number]) => number, of = players) => of.reduce((s, p) => s + f(p), 0);
      const mins = sum((p) => p.stats.mins);
      const goals = sum((p) => p.stats.goals);
      const assists = sum((p) => p.stats.assists);
      const share = (l: number, f: (p: (typeof players)[number]) => number, total: number) => sum(f, players.filter((p) => line(p) === l)) / total;
      const teamMatches = mins / (11 * 90);
      return {
        subsPerMatch: sum((p) => p.stats.subs) / teamMatches,
        shotsPerMatch: sum((p) => p.stats.shots) / teamMatches,
        yellowsPerMatch: sum((p) => p.stats.yellows) / teamMatches,
        redsPerMatch: sum((p) => p.stats.reds) / teamMatches,
        assistsPerGoal: assists / goals,
        goalShare: [0, 1, 2, 3].map((l) => share(l, (p) => p.stats.goals, goals)),
        assistShare: [0, 1, 2, 3].map((l) => share(l, (p) => p.stats.assists, assists)),
        topScorer: Math.max(...players.map((p) => p.stats.goals)),
        // Hiç değişmeden her maçı 90 dakika oynayan saha oyuncusu (eski modelde herkes böyleydi).
        ironmen: players.filter((p) => line(p) > 0 && p.stats.apps >= 20 && p.stats.subs === 0 && p.stats.mins === 90 * p.stats.apps).length,
        cameo: players.filter((p) => p.stats.subs >= 5).length / players.length,
      };
    };
    const full = measure(0);
    const quick = measure(1);
    const near = (a: number, b: number, tolerance: number) => expect(Math.abs(a - b)).toBeLessThan(tolerance);
    near(quick.subsPerMatch, full.subsPerMatch, 0.8);
    near(quick.shotsPerMatch, full.shotsPerMatch, 2);
    near(quick.yellowsPerMatch, full.yellowsPerMatch, 0.5);
    near(quick.redsPerMatch, full.redsPerMatch, 0.07);
    near(quick.assistsPerGoal, full.assistsPerGoal, 0.1);
    for (let l = 0; l < 4; l++) {
      near(quick.goalShare[l]!, full.goalShare[l]!, 0.08);
      near(quick.assistShare[l]!, full.assistShare[l]!, 0.08);
    }
    // Kaleciler asist kralı olmaz, forvetler gollerin en büyük payını atar.
    expect(quick.assistShare[0]).toBeLessThan(0.01);
    expect(quick.goalShare[3]).toBeGreaterThan(quick.goalShare[2]!);
    expect(quick.topScorer).toBeGreaterThanOrEqual(15);
    expect(quick.topScorer).toBeLessThan(40);
    expect(quick.ironmen).toBeLessThan(10);
    expect(quick.cameo).toBeGreaterThan(0.2);
  }, 120000);

  it('kartlar cezaya döner: kırmızı kart gören sonraki maçta oynamaz, sarılar birikir', () => {
    const g = lateSeason();
    const english = g.players.filter((p) => p.clubId !== null && g.clubs[p.clubId]!.nation === 1);
    expect(english.some((p) => p.stats.reds > 0)).toBe(true);
    expect(english.some((p) => p.yellowAcc[0]! > 0)).toBe(true);
    // Sarı birikimi sınırın altında kalır (sınıra ulaşan ceza alıp sıfırlanır).
    expect(Math.max(...english.map((p) => p.yellowAcc[0]!))).toBeLessThan(BALANCE.sim.yellowLimit);
  }, 120000);
});

/** Bir adım ilerler; maçları hızlı geçer ama sezon sonu onayında durur. */
function playUntilPending(g: GameState): void {
  const result = advance(g, { maxDays: 30 });
  if (result.stop === 'match') finishUserMatch(g);
}
