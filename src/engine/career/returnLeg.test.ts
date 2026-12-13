import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { returnLegOf, tieOf } from '../comp/cup';
import { stateProblems } from '../model/integrity';
import type { Fixture, GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { autoPickUserLineup, finishUserMatch, setUserTactic, startUserMatch } from '../sim/userMatch';
import { cloneTactic } from '../tactics/tactic';
import { findSeed, newWorldGame } from '../testkit';
import { managerOf } from './managers';
import { LEG_WHYS, planMatch } from './matchPlan';

/**
 * Kayıtlı senaryo: kullanıcı (kulüp 3) kıta kupası ön eleme turunda iki ayaklı eşleşme oynar. İlk maçta sol
 * kanada yüklenir; rakip hoca ilk maçtan ders çıkaran biridir (uyum 5). Rövanş bekleyen durumda durulur.
 */
const ALL = [0, 1, 2, 3, 4, 5];
const USER = 3; // Trabzanspor: 2025/26 sırasıyla üst kupanın ön elemesinde (b9 erişimi); dünya üretiminden bağımsız iki ayaklı eşleşme
const K = BALANCE.plan;

interface Scene {
  g: GameState;
  fixture: Fixture;
  opp: number;
}

function clone(g: GameState): GameState {
  return JSON.parse(JSON.stringify(g)) as GameState;
}

function scene(seed: string): Scene | null {
  const g = newWorldGame(seed, USER, ALL, [0]);
  for (let guard = 0; guard < 300; guard++) {
    if (g.pending === null) {
      advance(g, { maxDays: 30 });
      continue;
    }
    if (g.pending.kind !== 'match') return null;
    const fixture = g.fixtures[g.pending.fixture]!;
    const tie = tieOf(g, fixture);
    const opp = g.clubs[fixture.home === USER ? fixture.away : fixture.home]!;
    if (!tie || tie.second < 0) {
      finishUserMatch(g);
      continue;
    }
    if (tie.fixture !== fixture.id) return { g, fixture, opp: opp.id };
    managerOf(g, opp)!.adapt = 5;
    autoPickUserLineup(g);
    const tactic = cloneTactic(g.clubs[USER]!.tactic);
    tactic.flank = 1;
    setUserTactic(g, tactic);
    finishUserMatch(g);
  }
  return null;
}

const plan = (s: Scene, g = s.g) => planMatch(g, g.clubs[s.opp]!, g.clubs[USER]!, s.fixture.home === s.opp, g.fixtures[s.fixture.id]!);

let cached: Scene | null = null;
/** Rakibin ilk maçta bir kanattan belirgin biçimde çok tehlike yediği (ders çıkarılacak) sahne. */
function lessonScene(): Scene {
  if (cached) return cached;
  let found: Scene | null = null;
  findSeed('rovans', (seed) => {
    const s = scene(seed);
    if (!s || !plan(s).notes.some((n) => n.why === 'lessonGuard')) return false;
    found = s;
    return true;
  }, 12);
  cached = found!;
  return cached;
}

describe('rövanş: rakip ilk maça uyum sağlar', () => {
  it('ilk maçın kanat kanat tehlike kaydı eşleşmeye yazılır ve kayıtla taşınır', () => {
    const s = lessonScene();
    const tie = tieOf(s.g, s.fixture)!;
    expect(tie.memo).toHaveLength(6);
    expect(tie.memo.every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
    expect(stateProblems(s.g)).toEqual([]);
    const loaded = deserializeGame(JSON.parse(JSON.stringify(serializeGame(s.g))));
    expect(tieOf(loaded, loaded.fixtures[s.fixture.id]!)!.memo).toEqual(tie.memo);
    // Aynı kayıt iki kulübe ayna görüntüsüyle görünür: bizim ürettiğimiz, rakibin verdiğidir.
    const mine = returnLegOf(s.g, s.fixture, USER)!;
    const theirs = returnLegOf(s.g, s.fixture, s.opp)!;
    expect(mine.created).toEqual([theirs.conceded![2], theirs.conceded![1], theirs.conceded![0]]);
    expect(mine.lead + theirs.lead).toBe(0); // ilk maç berabereyse -0 ile +0 ayrışmasın
  });

  it('ders çıkaran hoca rövanşta çok gelinen kanadını kapatır; kulübün kayıtlı taktiği değişmez', () => {
    const s = lessonScene();
    const leg = returnLegOf(s.g, s.fixture, s.opp)!;
    const p = plan(s);
    const note = p.notes.find((n) => n.why === 'lessonGuard')!;
    const lane = note.to === 1 ? 0 : 2;
    expect(note.field).toBe('guard');
    expect(p.tactic.guard).toBe(note.to);
    expect(s.g.clubs[s.opp]!.tactic.guard).toBe(0);
    // Kapatılan kanat, ilk maçta belirgin biçimde çok tehlike yediği kanattır.
    expect(leg.conceded![lane]).toBeGreaterThanOrEqual(K.lessonDanger);
    expect(leg.conceded![lane]! - leg.conceded![2 - lane]!).toBeGreaterThanOrEqual(K.lessonMargin);
  });

  it('uyumu düşük hoca ilk maçtan kanat dersi çıkarmaz', () => {
    const s = lessonScene();
    const g = clone(s.g);
    managerOf(g, g.clubs[s.opp]!)!.adapt = 1;
    expect(plan(s, g).notes.some((n) => n.why === 'lessonGuard' || n.why === 'lessonAttack')).toBe(false);
  });

  it('toplam skor planı belirler: gerideki takım yüklenir, öndeki korur', () => {
    const s = lessonScene();
    const firstId = tieOf(s.g, s.fixture)!.fixture;
    const base = 3;
    const withScore = (oppGoals: number, userGoals: number) => {
      const g = clone(s.g);
      // Plan kulübün kayıtlı mentalitesinden başlar: toplam skorun itişi iki yönde de görünsün diye orta başlangıç
      // (V3 sahnesinde rakip güç farkıyla tavana, 5'e çıkıyordu: tavanda "yüklenme", tabanda (1) "koru" notu düşmez).
      g.clubs[s.opp]!.tactic.mentality = base;
      const first = g.fixtures[firstId]!;
      const oppHome = first.home === s.opp;
      first.hg = oppHome ? oppGoals : userGoals;
      first.ag = oppHome ? userGoals : oppGoals;
      return plan(s, g);
    };
    const behind = withScore(0, 2);
    expect(behind.notes.filter((n) => n.why === 'chase').map((n) => n.field)).toContain('mentality');
    const ahead = withScore(2, 0);
    expect(ahead.notes.some((n) => n.why === 'protect')).toBe(true);
    expect(behind.tactic.mentality).toBeGreaterThan(ahead.tactic.mentality);
    expect(behind.tactic.mentality).toBeGreaterThanOrEqual(Math.min(5, base));
    expect(withScore(1, 1).notes.some((n) => n.why === 'chase' || n.why === 'protect')).toBe(false);
  });

  it('ana sayfa özeti ilk maçı, kanat tablosunu ve beklenen değişiklikleri gösterir', () => {
    const s = lessonScene();
    const leg = runQuery(s.g, 'brief').leg!;
    const mine = returnLegOf(s.g, s.fixture, USER)!;
    expect(leg.opponent.id).toBe(s.opp);
    expect(leg.first).toEqual(mine.first);
    expect(leg.lead).toBe(mine.lead);
    expect(leg.created).toEqual(mine.created);
    expect(leg.expect.some((n) => n.why === 'lessonGuard')).toBe(true);
    expect(leg.expect.every((n) => LEG_WHYS.includes(n.why))).toBe(true);
    expect(leg.rival!.coach[2]).toBe(5);
  });

  it('kayıtlı maç: kapatılan kanattan tehlike azalır; açık kanada dönen kullanıcı daha çok pozisyon bulur', () => {
    const s = lessonScene();
    const note = plan(s).notes.find((n) => n.why === 'lessonGuard')!;
    const lane = note.to === 1 ? 0 : 2;
    const oppSide = s.fixture.home === s.opp ? 0 : 1;
    // Rakibin kendi sol koridoru (0) bizim sağ kanadımızdır (2).
    const flankFor = (oppLane: number) => (oppLane === 2 ? 1 : 2);
    // 16 tohum gürültülüydü: dünyadaki hızlı sonuç değişince (oduller: plan yükü, kondisyon) ilk 16 tohumda oran
    // 68 / 74 çıktı; 32 tohumda 116 / 151 (eşik aynı, örneklem iki katı).
    const N = 32;
    const run = (seed: string, memo: boolean, flank: number): number[] => {
      const g = clone(s.g);
      g.meta.seed = seed;
      if (!memo) tieOf(g, g.fixtures[s.fixture.id]!)!.memo = [];
      const tactic = cloneTactic(g.clubs[USER]!.tactic);
      tactic.flank = flank;
      setUserTactic(g, tactic);
      const ms = startUserMatch(g);
      expect(ms.teams[oppSide]!.tactic.guard).toBe(memo ? note.to : 0);
      finishUserMatch(g);
      return ms.teams[oppSide]!.danger;
    };
    let lesson = 0;
    let none = 0;
    let stay = 0;
    let turn = 0;
    for (let i = 0; i < N; i++) {
      const seed = `rovans-${i}`;
      // Aynı yüklenme (kapatılan kanada), ders var / yok.
      lesson += run(seed, true, flankFor(lane))[lane]!;
      none += run(seed, false, flankFor(lane))[lane]!;
      // Ders varken kullanıcının iki seçeneği: kapatılan kanatta ısrar ya da açık kanada dönüş.
      const a = run(seed, true, flankFor(lane));
      const b = run(seed, true, flankFor(2 - lane));
      stay += a[0]! + a[2]!;
      turn += b[0]! + b[2]!;
    }
    expect(lesson).toBeLessThan(none * 0.9);
    expect(turn).toBeGreaterThan(stay);
  }, 120_000);
});
