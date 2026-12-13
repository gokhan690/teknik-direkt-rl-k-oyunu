/**
 * Hızlı motorda duran top golleri, sahada geçen süreye göre puan / gol yememe ve dakika ölçeği. Tam motor aynı
 * kuralları olay olay işler; burada hızlı motorun aynı sonuca vardığı ve iki motorda da "çıkan oyuncuyu sonraki
 * goller etkilemez" kuralının istatistiğe yansıdığı sınanır (fikstürler oyunun kendi yolundan oynatılır).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { playToEnd } from '../match/engine';
import { minutesPlayed, positionPlayed } from '../match/rating';
import { CT } from '../match/types';
import { P, POS_LINE } from '../model/attrs';
import type { Fixture, GameState } from '../model/state';
import { newGame } from '../testkit';
import { setupMatch, simulateFixture } from './matchday';
import { quickCredits, quickFixture, quickMatch, quickMinutes, type QuickPart } from './quick';

const Q = BALANCE.quick;
const clone = (g: GameState): GameState => JSON.parse(JSON.stringify(g)) as GameState;
const noIncome = () => 0;
const base = newGame('hizli-duran-top');
const league = (g: GameState, count: number): Fixture[] => g.fixtures.filter((f) => f.cup < 0 && !f.played).slice(0, count);
const quickOf = (g: GameState, f: Fixture) => quickMatch(g, f, deriveRng(g.meta.seed, 'quick', g.season, f.id)).match;

describe('hızlı motor: duran top golleri', () => {
  it('penaltı ve serbest vuruş gollerinin payı tam motorun ölçülen payına yakındır; bu gollere asist yazılmaz', () => {
    let goals = 0;
    let pens = 0;
    let freeKicks = 0;
    for (const f of league(base, 240)) {
      const rng = deriveRng(base.meta.seed, 'quick', base.season, f.id);
      const { match } = quickMatch(base, f, rng);
      for (let s = 0; s < 2; s++) {
        const club = base.clubs[s === 0 ? f.home : f.away]!;
        const credit = quickCredits(rng, match.parts[s]!, match.goals[s]!, club.tactic.pens, club.tactic.freeKicks);
        const side = match.goals[s]!.length;
        expect(credit.scored.reduce((a, b) => a + b, 0)).toBe(side);
        // Duran top golü asistsizdir: asist sayısı akan oyun gollerini geçemez.
        expect(credit.assisted.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(side - credit.penalties - credit.freeKickGoals);
        goals += side;
        pens += credit.penalties;
        freeKicks += credit.freeKickGoals;
      }
    }
    expect(goals).toBeGreaterThan(450);
    // Tam motorda ölçülen: penaltı %7,5, serbest vuruş %3,1–3,5 (örneklem gürültüsü için geniş aralık).
    expect(pens / goals).toBeGreaterThan(0.045);
    expect(pens / goals).toBeLessThan(0.11);
    expect(freeKicks / goals).toBeGreaterThan(0.012);
    expect(freeKicks / goals).toBeLessThan(0.065);
  });

  it('belirlenmiş penaltıcı sahadaysa penaltıyı o atar; çıktıysa ya da kadroda değilse sahadaki en iyi duran topçu atar', () => {
    // Maçı baştan sona oynayan bir stoper penaltıcı seçilir: normalde az gol atan biri.
    const f = league(base, 40).find((x) => quickOf(base, x).parts[0].some((part) => part.pos === P.DC && part.from === 0 && part.to >= 90))!;
    const match = quickOf(base, f);
    const parts = match.parts[0];
    const back = parts.findIndex((part) => part.pos === P.DC && part.from === 0 && part.to >= 90);
    const taker = parts[back]!.p.id;
    const minutes = new Array<number>(30).fill(20);
    let withTaker = 0;
    let without = 0;
    let penalties = 0;
    for (let i = 0; i < 40; i++) {
      const a = quickCredits(deriveRng('penalti', i), parts, minutes, taker, null);
      const b = quickCredits(deriveRng('penalti', i), parts, minutes, null, null);
      withTaker += a.scored[back]!;
      without += b.scored[back]!;
      penalties += a.penalties;
      // Aynı çekilişte penaltı sayısı aynıdır; yalnızca kimin attığı değişir.
      expect(a.penalties).toBe(b.penalties);
      // Kadroda olmayan bir oyuncu penaltıcı yazılmışsa seçim "belirlenmemiş" ile aynıdır.
      expect(quickCredits(deriveRng('penalti', i), parts, minutes, -99, null)).toEqual(b);
    }
    expect(penalties).toBeGreaterThan(40);
    // Penaltıların hepsi ona yazılır: belirlenmemişken attığından en az penaltı sayısına yakın fazlası.
    expect(withTaker).toBeGreaterThanOrEqual(penalties);
    expect(withTaker - without).toBeGreaterThan(penalties * 0.7);

    // Penaltıcı 60. dakikada çıktı: sonraki penaltılar ona yazılmaz.
    const early: QuickPart[] = parts.map((part, i) => (i === back ? { ...part, to: 60 } : part));
    const late = new Array<number>(30).fill(70);
    for (let i = 0; i < 20; i++) {
      const c = quickCredits(deriveRng('penalti-cikti', i), early, late, taker, taker);
      expect(c.scored[back]).toBe(0);
      expect(c.assisted[back]).toBe(0);
      expect(c.scored.reduce((x, y) => x + y, 0)).toBe(late.length);
    }
  });
});

describe('dakika ölçeği: hızlı motor da uzatma dakikalarını sayar', () => {
  it('ilk yarının sonunda ve normal sürenin sonunda sahada olana ölçülen ortalama uzatma eklenir', () => {
    const part = quickOf(base, league(base, 1)[0]!).parts[0][0]!;
    const [first, second] = Q.added;
    expect(quickMinutes({ ...part, from: 0, to: 90 })).toBe(90 + first! + second!);
    expect(quickMinutes({ ...part, from: 0, to: 60 })).toBe(60 + first!);
    expect(quickMinutes({ ...part, from: 0, to: 30 })).toBe(30);
    expect(quickMinutes({ ...part, from: 60, to: 90 })).toBe(30 + second!);
    expect(quickMinutes({ ...part, from: 45, to: 75 })).toBe(30);
    expect(quickMinutes({ ...part, from: 0, to: 120 })).toBe(120 + first! + second!);
  });

  it('bir maçı baştan sona oynayanın dakikası iki motorda aynı ölçektedir', () => {
    const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
    const full: number[] = [];
    const quick: number[] = [];
    for (const f of league(base, 40)) {
      const ms = setupMatch(base, f, false, [true, true]);
      playToEnd(ms);
      for (const mp of ms.players) if (mp.onAt === 0 && mp.offAt < 0 && !mp.red) full.push(minutesPlayed(ms, mp));
      for (const parts of quickOf(base, f).parts) for (const x of parts) if (x.from === 0 && x.to >= 90 && !x.red) quick.push(quickMinutes(x));
    }
    expect(mean(quick)).toBe(90 + Q.added[0]! + Q.added[1]!);
    expect(Math.abs(mean(full) - mean(quick))).toBeLessThan(1.5);
  });
});

describe('gol yememe hanesi ve puan sahada geçen süreye bakar', () => {
  it('hızlı sonuç: çıkan savunmacı ya da kaleciyi sonraki goller etkilemez; maçı bitiren aynı hattaki oyuncunun hanesi boş kalır', () => {
    // Senaryo araması: 45+ dakika oynayıp çıkan bir savunmacı / kaleci, rakibin bütün golleri o çıktıktan sonra.
    let found: { fixture: number; side: number; off: number; stay: number; to: number } | null = null;
    for (const f of league(base, 200)) {
      const match = quickOf(base, f);
      for (let s = 0; s < 2 && !found; s++) {
        const against = match.goals[1 - s]!;
        if (against.length === 0) continue;
        const parts = match.parts[s]!;
        const off = parts.find((x) => x.from === 0 && x.to >= 45 && x.to < 90 && !x.red && POS_LINE[x.pos]! <= 1 && against.every((m) => m >= x.to));
        const stay = parts.find((x) => x.from === 0 && x.to >= match.end && POS_LINE[x.pos]! <= 1);
        if (off && stay) found = { fixture: f.id, side: s, off: off.p.id, stay: stay.p.id, to: off.to };
      }
      if (found) break;
    }
    expect(found).not.toBeNull();
    const g = clone(base);
    quickFixture(g, g.fixtures[found!.fixture]!, noIncome);
    const off = g.players.find((p) => p.id === found!.off)!;
    const stay = g.players.find((p) => p.id === found!.stay)!;
    expect(off.stats.cleanSheets).toBe(1);
    expect(off.stats.mins).toBe(found!.to + Q.added[0]!);
    expect(stay.stats.cleanSheets).toBe(0);
    expect(stay.stats.mins).toBeGreaterThanOrEqual(90 + Q.added[0]! + Q.added[1]!);
  });

  it('tam motor: aynı kural — sahadayken gol yemeyen savunmacı çıktıktan sonra yenen golden sorumlu tutulmaz', () => {
    let found: { fixture: number; off: number; stay: number } | null = null;
    for (const f of league(base, 200)) {
      const ms = setupMatch(base, f, false, [true, true]);
      playToEnd(ms);
      for (let s = 0; s < 2 && !found; s++) {
        if (ms.score[1 - s]! === 0) continue;
        const line = (i: number) => POS_LINE[Math.max(0, positionPlayed(ms, i))]!;
        const mine = ms.players.map((mp, i) => ({ mp, i })).filter((x) => x.mp.side === s && x.mp.onAt === 0 && positionPlayed(ms, x.i) >= 0 && line(x.i) <= 1);
        const off = mine.find((x) => x.mp.offAt >= 0 && !x.mp.red && x.mp.c[CT.conceded] === 0 && minutesPlayed(ms, x.mp) >= 45);
        const stay = mine.find((x) => x.mp.offAt < 0 && !x.mp.red && x.mp.c[CT.conceded]! > 0);
        if (off && stay) found = { fixture: f.id, off: off.mp.id, stay: stay.mp.id };
      }
      if (found) break;
    }
    expect(found).not.toBeNull();
    const g = clone(base);
    const f = g.fixtures[found!.fixture]!;
    simulateFixture(g, f, noIncome);
    expect(g.players.find((p) => p.id === found!.off)!.stats.cleanSheets).toBe(1);
    expect(g.players.find((p) => p.id === found!.stay)!.stats.cleanSheets).toBe(0);
  });
});

describe('hızlı motor: on kişi kalma ve değişiklik hakkı', () => {
  it('değişiklik hakkı aşılmaz, sahada 11 kişiden fazlası olmaz; kırmızı kart gören takım eksik kalır ve o andan sonra daha çok yer', () => {
    let reds = 0;
    let forAfter = 0;
    let againstAfter = 0;
    let minutesAfter = 0;
    let evenFor = 0;
    let evenMinutes = 0;
    /** Eşit maçlarda takım başına 5 dakikalık dilimlerde atılan gol ve takım-maç sayısı; kırmızı kart pencereleri. */
    const evenBuckets = new Array<number>(26).fill(0);
    let evenTeams = 0;
    const windows: [number, number][] = [];
    // Örnek bir sezonun bütün lig maçlarıdır (iki lig, 612 maç), her biri dört ayrı akışla: 240 maçlık örnekte erken
    // kırmızı kart ~30 kez görülür ve on kişilik takımın gol hızı gürültü içinde kalabiliyordu (V3 kadrolarıyla ölçüldü).
    for (const [r, f] of [0, 1, 2, 3].flatMap((r) => league(base, 612).map((x) => [r, x] as const))) {
      const match = quickMatch(base, f, deriveRng(base.meta.seed, 'quick-kirmizi', r, f.id)).match;
      const subs = base.comps[f.comp]!.rules.subs;
      for (let s = 0; s < 2; s++) {
        const parts = match.parts[s]!;
        expect(parts.filter((x) => !x.started).length).toBeLessThanOrEqual(subs);
        for (const minute of [0, 30, 46, 61, 76, 89]) {
          expect(parts.filter((x) => x.from <= minute && minute < x.to).length).toBeLessThanOrEqual(11);
        }
        const sentOff = parts.filter((x) => x.red);
        const finishers = parts.filter((x) => x.to >= match.end && !x.red).length;
        // Atılan oyuncunun yerine kimse girmez: maçı bitirenler 11 − kırmızı kart sayısını geçemez.
        expect(finishers).toBeLessThanOrEqual(11 - sentOff.length);
        const other = match.parts[1 - s]!.some((x) => x.red);
        if (sentOff.length > 0 && !other) {
          const at = Math.min(...sentOff.map((x) => x.to));
          if (at <= 75) {
            reds++;
            forAfter += match.goals[s]!.filter((m) => m >= at).length;
            againstAfter += match.goals[1 - s]!.filter((m) => m >= at).length;
            minutesAfter += match.end - at;
            windows.push([at, match.end]);
          }
        } else if (sentOff.length === 0 && !other) {
          evenFor += match.goals[s]!.length;
          evenMinutes += match.end;
          for (const m of match.goals[s]!) evenBuckets[Math.min(25, Math.floor(m / 5))]!++;
          evenTeams++;
        }
      }
    }
    expect(reds).toBeGreaterThan(10);
    // On kişi kalan takım, kalan sürede attığından belirgin biçimde fazlasını yer; gol hızı da eşit maçların altındadır.
    expect(againstAfter).toBeGreaterThan(forAfter);
    // Taban: eşit maçlarda aynı dakikalarda (kırmızı kartın ardından maç sonuna dek) atılan gol. Gol maçın sonuna doğru
    // sıklaştığından maç ortalamasıyla karşılaştırma on kişilik takım lehine yanlıydı.
    const rateAt = (m: number) => evenBuckets[Math.min(25, Math.floor(m / 5))]! / evenTeams / 5;
    let expected = 0;
    for (const [from, end] of windows) for (let m = from; m < end; m++) expected += rateAt(m);
    expect(forAfter).toBeLessThan(expected);
    expect(againstAfter).toBeGreaterThan(expected);
    expect(againstAfter / minutesAfter).toBeGreaterThan(evenFor / evenMinutes);
  });
});
