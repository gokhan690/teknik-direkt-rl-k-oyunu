import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { returnLegOf, tieOf } from '../comp/cup';
import { stateProblems } from '../model/integrity';
import { fixtureById } from '../model/friendly';
import type { Fixture, GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { autoPickUserLineup, finishUserMatch, setUserTactic, startUserMatch } from '../sim/userMatch';
import { cloneTactic } from '../tactics/tactic';
import { findSeed, newWorldGame } from '../testkit';
import { managerOf } from './managers';
import { LEG_WHYS, planMatch } from './matchPlan';
import { REACT_COUNT } from '../match/reading';
import { playToEnd } from '../match/engine';

/**
 * Kayıtlı senaryo: kullanıcı (kulüp 3) kıta kupası ön eleme turunda iki ayaklı eşleşme oynar. İlk maçta sol
 * kanada yüklenir; rakip hoca ilk maçtan ders çıkaran biridir (uyum 5). Rövanş bekleyen durumda durulur.
 */
const ALL = [0, 1, 2, 3, 4, 5];
const USER = 3; // Üst kupanın ön elemesindeki kulüp: 2025/26 sırasıyla üst kupanın ön elemesinde (b9 erişimi); dünya üretiminden bağımsız iki ayaklı eşleşme
const K = BALANCE.plan;

interface Scene {
  g: GameState;
  fixture: Fixture;
  opp: number;
}

/** Ölçülen sayıları test çıktısına yazar (motor tiplerinde `console` yok). */
declare const console: { log: (...args: unknown[]) => void };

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
    const fixture = fixtureById(g, g.pending.fixture)!;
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
  it('ders çıkaran hoca rövanşta çok gelinen kanadını kapatır; kulübün kayıtlı taktiği değişmez', () => {
    // V4.1 / P1a: iddia tek bir "dersi olan" sahnede değil, sabit ve yazılı tohum listesinin her sahnesinde sınanır; sahne
    // sonuca (ders notu çıktı mı) göre seçilmez. Önkoşul ilk maçın kaydından okunur: bir kanattan en az `lessonDanger`
    // tehlike ve öbür kanattan en az `lessonMargin` fazlası. Önkoşul tutuyorsa hoca o kanadı kapatır; tutmuyorsa ders notu
    // yoktur. İki kolda da en az üç sahne zorunludur. Ölçüm (V4.1): 10 sahnenin 3'ünde ders önkoşulu tuttu, 7'sinde tutmadı
    // (sahne pahalıdır: tohum başına tam dünya ve bir kıta eşleşmesi, ~1,2 sn).
    // Ortak sahne (`lessonScene`, birkaç tam dünya) bu uzun süreli testte kurulur; sonrakiler hazır sahneyi okur.
    expect(lessonScene().opp).toBeGreaterThanOrEqual(0);
    const SEEDS = Array.from({ length: 10 }, (_, i) => `rovans-ders-${i + 1}`);
    let lesson = 0;
    let none = 0;
    for (const seed of SEEDS) {
      const s = scene(seed);
      if (!s) continue;
      const leg = returnLegOf(s.g, s.fixture, s.opp)!;
      const p = plan(s);
      const notes = p.notes.filter((n) => n.why === 'lessonGuard');
      expect(s.g.clubs[s.opp]!.tactic.guard, seed).toBe(0);
      const [left, , right] = leg.conceded!;
      const standout = Math.max(left!, right!) >= K.lessonDanger && Math.abs(left! - right!) >= K.lessonMargin;
      if (!standout) {
        none++;
        expect(notes, seed).toEqual([]);
        continue;
      }
      lesson++;
      expect(notes, seed).toHaveLength(1);
      const note = notes[0]!;
      const lane = note.to === 1 ? 0 : 2;
      expect(note.field, seed).toBe('guard');
      expect(p.tactic.guard, seed).toBe(note.to);
      // Kapatılan kanat, ilk maçta belirgin biçimde çok tehlike yediği kanattır.
      expect(leg.conceded![lane], seed).toBeGreaterThanOrEqual(K.lessonDanger);
      expect(leg.conceded![lane]! - leg.conceded![2 - lane]!, seed).toBeGreaterThanOrEqual(K.lessonMargin);
    }
    expect(lesson).toBeGreaterThanOrEqual(3);
    expect(none).toBeGreaterThanOrEqual(3);
  }, 300_000);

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

  // V4.1 / M1b: eski iddia rakibin maç içinde uyum sağlamadığı varsayımına dayanıyordu. Rakip hoca artık maç içinde
  // tepki veriyor (açık kanada dönen kullanıcıya karşı kanadı kapatmak dahil), bu yüzden iddia ikiye ayrıldı; ikisi de
  // aynı 64 tohumun toplamıyla ölçülür (tohum ve eşik eskisiyle aynı).
  // `reactions`: 'off' = V4.1 tepkileri kapalı (C6 maç içi kanat kapatma açık: eski iddianın koşulu); 'on' = hepsi açık;
  // 'silent' = rakip maç içinde hiç cevap vermez (C6 kanat kapatma dahil her tepki türü maç başında engelli).
  const lessonRuns = (reactions: 'off' | 'on' | 'silent', N = 64): { lesson: number; none: number; stay: number; turn: number; gains: number[] } => {
    const s = lessonScene();
    const note = plan(s).notes.find((n) => n.why === 'lessonGuard')!;
    const lane = note.to === 1 ? 0 : 2;
    const oppSide = s.fixture.home === s.opp ? 0 : 1;
    // Rakibin kendi sol koridoru (0) bizim sağ kanadımızdır (2).
    const flankFor = (oppLane: number) => (oppLane === 2 ? 1 : 2);
    // 16 tohum gürültülüydü: dünyadaki hızlı sonuç değişince (oduller: plan yükü, kondisyon) ilk 16 tohumda oran
    // 68 / 74 çıktı; 32 tohumda 116 / 151 (eşik aynı, örneklem iki katı). V4 ücret slot ağırlığı (1) dünyayı değiştirince
    // 32 tohumda 150 / 162 çıktı (ikinci 32 tohum 126 / 163); 64 tohumda 276 / 325 (eşik yine aynı, örneklem iki katı).
    // M3b: 64 tohumda tepkiler açık kazanç 123, sessiz 114 çıktı (iddia tutmadı); 256 tohumda 296 / 405 (oran 0,73; tohum
    // başına fark -0,43, %95 GA [-0,89; +0,04]): etki gerçek ama küçük, 64 tohumun gürültüsü ±0,5 oranında. Eşik aynı (0,75).
    // Dünya (14 MB) her maçta değil bir kez kopyalanır: maç yalnız oynanır, sonucu dünyaya işlenmez. Sayılar maç başına
    // kopyayla birebir aynıdır (24 Aralık'ta 256 tohumda karşılaştırıldı); sürenin %95'i kopyalamaydı.
    const g = clone(s.g);
    const tie = tieOf(g, g.fixtures[s.fixture.id]!)!;
    const firstLeg = tie.memo;
    const seed0 = g.meta.seed;
    // Maç kurulumu iki kulübün dizilişini ve menajerin notlarını (geri alma, dinlendirme) yazar: her maçtan önce sahnedeki hâline döner.
    const user = JSON.stringify(g.user);
    const clubs = [USER, s.opp].map((id) => [id, JSON.stringify(g.clubs[id])] as const);
    const restore = () => {
      for (const [id, raw] of clubs) g.clubs[id] = JSON.parse(raw);
      g.user = JSON.parse(user);
    };
    const before = JSON.stringify(g);
    const run = (seed: string, memo: boolean, flank: number): number[] => {
      restore();
      g.meta.seed = seed;
      tie.memo = memo ? firstLeg : [];
      const tactic = cloneTactic(g.clubs[USER]!.tactic);
      tactic.flank = flank;
      setUserTactic(g, tactic);
      const ms = startUserMatch(g);
      expect(ms.teams[oppSide]!.tactic.guard).toBe(memo ? note.to : 0);
      // Rakibin V4.1 maç içi tepkileri (merkez, kanat değiştirme, arka, pres…) kapatılabilir; C6 kanat kapatma ayrıdır.
      if (reactions === 'off') delete ms.teams[oppSide]!.react;
      if (reactions === 'silent') ms.teams[oppSide]!.react![8] = (1 << REACT_COUNT) - 1; // 8 = engine.ts REC.blocked
      ms.auto = [true, true];
      playToEnd(ms);
      g.live = null;
      return ms.teams[oppSide]!.danger;
    };
    const out = { lesson: 0, none: 0, stay: 0, turn: 0, gains: [] as number[] };
    for (let i = 0; i < N; i++) {
      const seed = `rovans-${i}`;
      // Aynı yüklenme (kapatılan kanada), ders var / yok.
      out.lesson += run(seed, true, flankFor(lane))[lane]!;
      out.none += run(seed, false, flankFor(lane))[lane]!;
      // Ders varken kullanıcının iki seçeneği: kapatılan kanatta ısrar ya da açık kanada dönüş.
      const a = run(seed, true, flankFor(lane));
      const b = run(seed, true, flankFor(2 - lane));
      out.stay += a[0]! + a[2]!;
      out.turn += b[0]! + b[2]!;
      out.gains.push(b[0]! + b[2]! - a[0]! - a[2]!);
    }
    // Maçlar dünyaya iz bırakmadı: sıradaki tohum hep aynı sahneden başladı.
    restore();
    g.meta.seed = seed0;
    tie.memo = firstLeg;
    expect(JSON.stringify(g) === before).toBe(true);
    return out;
  };

  it('kayıtlı maç, rakibin V4.1 maç içi tepkileri kapalı (C6 maç içi kanat kapatma açık): kapatılan kanattan tehlike azalır; açık kanada dönen kullanıcı daha çok pozisyon bulur', () => {
    // 1024 tohum (kullanıcı onayı, 19 Aralık). Oran (ders / ders yok) birçok dünyada 0,82–0,93 arasındadır ve C6 kapatması ders-yok kolunu da
    // seyreltir; 256 tohumda örnekleme hatası ≈ 0,04 idi: V8 sonrası bir sahnede ilk 256 tohum 0,909 verdi (1148 / 1263, eşiğin üstünde), aynı
    // sahnede 1024 tohum 0,819 (4386 / 5355): etki gerçek (kanat kapatma tehlikeyi ≈ %18 azaltır), 256'lık çekiliş eşiğe yakın düştü.
    // Bugünkü kodda sahne `rovans-4`: 1024 tohum 0,836 (5050 / 6043); test dışında başka tohum ailesiyle (`dogr-{i}`) aynı sahnede 0,889
    // (5102 / 5740), başka sahne (`rovdogr`) ve aile ile 0,718. Üçü de 0,9'un altında. Eşik (0,9) aynı kalır; tohumlar mevcut `rovans-{i}`
    // kuralının ilk 1024'üdür (seçme yok). Süre ≈ 15 sn (24 Aralık'a kadar ≈ 10 dk).
    const off = lessonRuns('off', 1024);
    console.log('rövanş dersi, tepkiler kapalı:', JSON.stringify({ ...off, gains: undefined }));
    expect(off.lesson).toBeLessThan(off.none * 0.9);
    expect(off.turn).toBeGreaterThan(off.stay);
  }, 1_800_000);

  it('kayıtlı maç, rakibin maç içi tepkileri açık: rakibin cevabı açık kanada dönüşün kazancını ölçülebilir biçimde azaltır', () => {
    // 24 Aralık: 256 → 1024 tohum (üstteki testle aynı kural ve sayı; eşikler aynı). Ders etkisi bu sahnede sınıra yakındır: 256'lık
    // dört dilimde 0,902 / 0,907 / 0,907 / 0,851, 1024 tohumda 0,892. Maç içi cevabın geri aldığı pay açık ara tutar (0,36 < 0,75).
    const silent = lessonRuns('silent', 1024);
    const on = lessonRuns('on', 1024);
    const spread = (g: number[]): string => {
      const mean = g.reduce((a, b) => a + b, 0) / g.length;
      const se = Math.sqrt(g.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (g.length - 1) / g.length);
      return `${mean.toFixed(3)} ± ${(1.96 * se).toFixed(3)} (tohum başına, %95 GA)`;
    };
    console.log('kazanç (açık kanada dönüş − ısrar): tepkiler açık', spread(on.gains), '; sessiz', spread(silent.gains));
    console.log('rövanş dersi, tepkiler açık:', JSON.stringify({ ...on, gains: undefined }), 'rakip maç içinde sessiz:', JSON.stringify({ ...silent, gains: undefined }));
    // Kazanç = açık kanada dönüşte bulunan pozisyon − kapatılan kanatta ısrarda bulunan (aynı tohumlar). Rakibin cevabı
    // (yeni açılan kanadı da kapatması) kazancın en az dörtte birini geri alır.
    expect((on.turn - on.stay) * 4).toBeLessThan((silent.turn - silent.stay) * 3);
    // Rövanş dersi (maç önü kanat kapatma) tepkilerden bağımsız olarak işler.
    expect(on.lesson).toBeLessThan(on.none * 0.9);
    // Süre sınırı 8 → 15 dk (kullanıcı onayı, 22 Aralık 2026): yavaş CI makinesinde 510 sn sürdü; iddialar ve tohumlar aynı.
  }, 900_000);
});
