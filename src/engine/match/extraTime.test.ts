import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { canonicalParse, canonicalStringify } from '../core/hash';
import { P, POS_LINE } from '../model/attrs';
import type { GameState } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { newGame } from '../testkit';
import { cloneTactic } from '../tactics/tactic';
import { EXTRA_END, nextPeriod, PERIOD } from './clock';
import { applyMatchTactic, isFinished, playToEnd, stepMatch, substitute } from './engine';
import { matchRatings, minutesPlayed, positionPlayed, ratingOf } from './rating';
import { penSideOfMatch } from './shootout';
import { lineShares, positionSeconds } from './stints';
import { CT, EV, type MatchPlayer, type MatchState } from './types';

/**
 * B8 / C12 kabul sınamaları — tam maç motoru: uzatma, penaltıya çıkacaklar, oynanan mevki ve dakikaya göre puan,
 * değişen kaleci, skora göre değişiklik planı ve çıkan oyuncunun asisti.
 */

const game = (() => {
  let g: GameState | null = null;
  return () => (g ??= newGame('b8-uzatma'));
})();

/** Fikstürü maç olarak kurar. `agg` verilirse turu belirleyen kupa maçı gibi oynanır (eşleşmenin önceki skoru). */
function match(fixture: number, agg: number[] | null = null, verbose = false): MatchState {
  const g = game();
  const ms = setupMatch(g, g.fixtures[fixture]!, verbose, [true, true]);
  if (agg) ms.tieAgg = [...agg];
  return ms;
}

const copy = (ms: MatchState) => canonicalParse(canonicalStringify(ms)) as MatchState;
const on = (ms: MatchState, side: number) => ms.players.filter((p) => p.side === side && p.slot >= 0);
const bench = (ms: MatchState, side: number) => ms.players.map((p, i) => ({ p, i })).filter((x) => x.p.side === side && x.p.slot === -1 && x.p.onAt < 0);
const count = (ms: MatchState, type: number) => ms.events.filter((e) => e.t === type).length;
/** Maç saatiyle `sec` saniyesine kadar oynatır (aralardan geçerek). */
function toClock(ms: MatchState, sec: number): void {
  while (!isFinished(ms) && (ms.sec < sec || nextPeriod(ms.period) !== null)) {
    if (nextPeriod(ms.period) !== null && nextPeriod(ms.period)!.start >= sec) break;
    stepMatch(ms, sec);
  }
}
/** Bir sonraki araya ya da maç sonuna kadar oynatır. */
function toBreak(ms: MatchState): void {
  stepMatch(ms, Infinity);
}
/** Duraklatılan maçı `seconds` kadar sürdürür (aradaysa sonraki devreyi başlatır). */
function resume(ms: MatchState, seconds: number): void {
  stepMatch(ms, (nextPeriod(ms.period)?.start ?? ms.sec) + seconds);
}

describe('uzatma (tam motor)', () => {
  it('turu belirleyen maçta 90 dakika eşit biterse iki 15 dakikalık devre oynanır; eşit değilse oynanmaz', () => {
    let extra = 0;
    let plain = 0;
    // Eşikler en az kaç maçın iki dalı da sınadığını söyler. 40 fikstürde birleşik dünyada yalnız 3 maç berabere
    // bitiyordu (200 fikstürde 42 = %21; önceki dünyada 43 = %21.5, ilk 40'ta 7): oran aynı, örnek küçük. 60 fikstür.
    for (let fixture = 0; fixture < 60; fixture++) {
      const ms = match(fixture, [0, 0], true);
      playToEnd(ms);
      expect(isFinished(ms)).toBe(true);
      if (ms.reg.length === 2) {
        extra++;
        // Normal süre ayrı saklanır ve eşittir; uzatmanın golleri son skor − normal süre skorudur.
        expect(ms.reg[0]).toBe(ms.reg[1]);
        expect(ms.sec).toBeGreaterThanOrEqual(EXTRA_END);
        expect(ms.score[0]).toBeGreaterThanOrEqual(ms.reg[0]!);
        expect(ms.score[1]).toBeGreaterThanOrEqual(ms.reg[1]!);
        expect(count(ms, EV.normalEnd)).toBe(1);
        expect(count(ms, EV.extraStart)).toBe(1);
        expect(count(ms, EV.extraHalf)).toBe(1);
        expect(count(ms, EV.extraSecond)).toBe(1);
        expect(count(ms, EV.fullTime)).toBe(1);
        // Uzatmanın golleri 91. dakikadan sonradır ve sayıları tutar.
        const late = ms.events.filter((e) => (e.t === EV.goal || e.t === EV.ownGoal) && e.m > 90).length;
        expect(late).toBe(ms.score[0] + ms.score[1] - ms.reg[0]! - ms.reg[1]!);
        // Uzatmasız turda aynı maç 90 dakikada, aynı skorla biter: eşitliği penaltılar bozar.
        if (extra <= 3) {
          const short = match(fixture, [0, 0], true);
          short.noExtra = true;
          playToEnd(short);
          expect(short.score).toEqual(ms.reg);
          expect(short.reg).toEqual([]);
          expect(short.sec).toBeLessThan(EXTRA_END);
          expect(count(short, EV.normalEnd)).toBe(0);
          expect(count(short, EV.fullTime)).toBe(1);
        }
      } else {
        plain++;
        expect(ms.score[0]).not.toBe(ms.score[1]);
        expect(ms.sec).toBeLessThan(EXTRA_END);
        expect(count(ms, EV.normalEnd)).toBe(0);
        expect(ms.events.some((e) => e.m > 90)).toBe(false);
      }
    }
    expect(extra).toBeGreaterThan(3);
    expect(plain).toBeGreaterThan(15);
  });

  it('lig maçında ve çift maçlı turun ilk maçında uzatma yoktur; rövanşta toplam skora bakılır', () => {
    for (let fixture = 0; fixture < 30; fixture++) {
      const league = match(fixture);
      playToEnd(league);
      expect(league.reg).toEqual([]);
      expect(league.sec).toBeLessThan(EXTRA_END);
      // Rövanş: ilk maçı ev sahibi (bu maçın deplasmanı) 1–0 kazanmış. 90 dakika 1–0 biterse toplam 1–1'dir.
      const second = match(fixture, [0, 1]);
      playToEnd(second);
      const normal = second.reg.length === 2 ? second.reg : second.score;
      expect(second.reg.length === 2).toBe(normal[0]! + 0 === normal[1]! + 1);
    }
  });

  it('uzatmada bir değişiklik hakkı daha tanınır ve duraklat → kaydet → yükle sonucu değiştirmez', () => {
    let seen = 0;
    for (let fixture = 0; fixture < 40 && seen < 3; fixture++) {
      const straight = match(fixture, [0, 0]);
      toBreak(straight);
      toBreak(straight);
      if (straight.period !== PERIOD.extraBreak) continue;
      seen++;
      const allowed = straight.subsAllowed;
      const leftAtBreak = [straight.teams[0].subsLeft, straight.teams[1].subsLeft];
      let paused = copy(straight);
      // Uzatma başlarken iki takıma da bir hak daha tanınır.
      resume(straight, 1);
      expect(straight.period).toBe(PERIOD.extraFirst);
      expect(straight.subsAllowed).toBe(allowed + BALANCE.cup.extraSubs);
      for (const side of [0, 1]) expect(straight.teams[side]!.subsLeft).toBe(leftAtBreak[side]! + BALANCE.cup.extraSubs);
      playToEnd(straight);
      for (const side of [0, 1]) {
        expect(straight.events.filter((e) => e.t === EV.sub && e.s === side).length).toBeLessThanOrEqual(straight.subsAllowed);
      }
      for (let guard = 0; guard < 200 && !isFinished(paused); guard++) {
        resume(paused, 211);
        paused = copy(paused);
      }
      expect(paused.score).toEqual(straight.score);
      expect(paused.rng).toEqual(straight.rng);
    }
    expect(seen).toBe(3);
  });
});

describe('penaltıya çıkacaklar (tam motor)', () => {
  it('yalnızca maçı sahada bitirenler atar: çıkan, atılan ve hiç girmeyen oyuncu listede yoktur', () => {
    let reds = 0;
    let subs = 0;
    for (let fixture = 0; fixture < 60; fixture++) {
      const ms = match(fixture, [0, 0]);
      playToEnd(ms);
      for (const side of [0, 1]) {
        const pen = penSideOfMatch(ms, side);
        const finishers = on(ms, side).map((p) => p.id).sort((a, b) => a - b);
        expect(pen.takers.map((t) => t.id).sort((a, b) => a - b)).toEqual(finishers);
        const takers = new Set(pen.takers.map((t) => t.id));
        for (const p of ms.players.filter((q) => q.side === side)) {
          if (p.red) {
            reds++;
            expect(takers.has(p.id)).toBe(false);
          }
          if (p.offAt >= 0) expect(takers.has(p.id)).toBe(false);
          if (p.onAt > 0 && p.slot >= 0) {
            subs++;
            expect(takers.has(p.id)).toBe(true);
          }
        }
        // Kalede maçı bitiren oyuncu bekler ve en son atar.
        const last = ms.players[ms.teams[side]!.xi[0]!];
        expect(pen.keeper?.id).toBe(last?.id);
        if (last) expect(pen.takers[pen.takers.length - 1]!.id === last.id || ms.teams[side]!.tactic.pens === last.id).toBe(true);
      }
    }
    expect(reds).toBeGreaterThan(0);
    expect(subs).toBeGreaterThan(100);
  });

  it('son kaleci: 65. dakikada değişen kalecinin yerine giren bekler; penaltıcı çıkınca sıra değişir', () => {
    const ms = match(2, [0, 0]);
    ms.auto = [false, true];
    const team = ms.teams[0];
    const starter = ms.players[team.xi[0]!]!;
    const spare = bench(ms, 0).find((x) => x.p.fam[P.GK]! >= 15)!;
    expect(spare).toBeDefined();
    // Belirlenmiş penaltıcı: ilk 11'deki bir saha oyuncusu.
    const taker = ms.players[team.xi[9]!]!;
    team.tactic.pens = taker.id;
    toClock(ms, 65 * 60);
    expect(ms.period).toBe(PERIOD.second);
    expect(penSideOfMatch(ms, 0).takers[0]!.id).toBe(taker.id);
    expect(penSideOfMatch(ms, 0).keeper!.id).toBe(starter.id);
    expect(substitute(ms, 0, 0, spare.i)).toBe(true);
    const field = bench(ms, 0).find((x) => x.p.fam[P.GK]! < 15)!;
    expect(substitute(ms, 0, 9, field.i)).toBe(true);
    playToEnd(ms);
    const pen = penSideOfMatch(ms, 0);
    expect(pen.keeper!.id).toBe(spare.p.id);
    expect(pen.takers.some((t) => t.id === starter.id)).toBe(false);
    // Çıkan penaltıcı atamaz; sıra beceriye göre yeniden kurulur. Yeni penaltıcı seçilirse o başa geçer.
    expect(pen.takers.some((t) => t.id === taker.id)).toBe(false);
    expect(pen.takers[0]!.id).not.toBe(taker.id);
    team.tactic.pens = field.p.id;
    expect(penSideOfMatch(ms, 0).takers[0]!.id).toBe(field.p.id);
  });
});

describe('oyuncu puanı: gerçekten oynanan mevki ve dakika', () => {
  it("65'te çıkan kaleciye sonraki şutlar ve goller yazılmaz", () => {
    let checked = 0;
    for (let fixture = 0; fixture < 12; fixture++) {
      const ms = match(fixture);
      ms.auto = [false, true];
      const first = ms.players[ms.teams[0].xi[0]!]!;
      const spare = bench(ms, 0).find((x) => x.p.fam[P.GK]! >= 15);
      if (!spare) continue;
      toClock(ms, 65 * 60);
      const frozen = [first.c[CT.xgFaced]!, first.c[CT.conceded]!, first.c[CT.save]!];
      const goalsThen = ms.score[1];
      // Oynanan gerçek süre (ilk yarının uzatması dahil): kalecinin dakikası buna göre yazılır.
      const left = ms.elapsed;
      expect(substitute(ms, 0, 0, spare.i)).toBe(true);
      playToEnd(ms);
      expect([first.c[CT.xgFaced], first.c[CT.conceded], first.c[CT.save]]).toEqual(frozen);
      expect(first.c[CT.conceded]).toBe(goalsThen);
      // Sonraki goller ve fırsatlar giren kalecinindir.
      expect(spare.p.c[CT.conceded]).toBe(ms.score[1] - goalsThen);
      expect(minutesPlayed(ms, first)).toBe(Math.round(left / 60));
      expect(positionSeconds(ms, first)[P.GK]).toBeCloseTo(left, 6);
      expect(positionSeconds(ms, spare.p)[P.GK]).toBeCloseTo(ms.elapsed - left, 6);
      expect(positionSeconds(ms, spare.p)[P.GK]).toBeLessThan(3600);
      // 25 dakika kalede duran yedek, "beklenenden az gol" primini almaz (en az 60 dakika kalede durana verilir).
      const before = ratingOf(ms, spare.i);
      spare.p.c[CT.xgFaced] = spare.p.c[CT.xgFaced]! + 2;
      expect(ratingOf(ms, spare.i)).toBe(before);
      checked++;
    }
    expect(checked).toBeGreaterThan(5);
  });

  it('maç içinde mevki değiştiren oyuncunun süreleri mevki mevki tutulur; puan hat paylarıyla karışır', () => {
    const ms = match(4);
    ms.auto = [false, true];
    const team = ms.teams[0];
    toClock(ms, 60 * 60);
    const moved = ms.elapsed;
    // Bir savunmacı ile bir forvet yer değiştirir (60. dakika).
    const slots = team.tactic.slots;
    const back = slots.findIndex((s, i) => i > 0 && POS_LINE[s.pos] === 1);
    const front = slots.findIndex((s) => POS_LINE[s.pos] === 3);
    expect(back).toBeGreaterThan(0);
    expect(front).toBeGreaterThan(0);
    const defender = ms.players[team.xi[back]!]!;
    const index = team.xi[back]!;
    const posBack = slots[back]!.pos;
    const posFront = slots[front]!.pos;
    const next = cloneTactic(team.tactic);
    const a = next.slots[back]!.player;
    next.slots[back]!.player = next.slots[front]!.player;
    next.slots[front]!.player = a;
    expect(applyMatchTactic(ms, 0, next)).toBe(true);
    playToEnd(ms);
    const seconds = positionSeconds(ms, defender);
    expect(seconds[posBack]).toBeCloseTo(moved, 6);
    expect(seconds[posFront]).toBeCloseTo(ms.elapsed - moved, 6);
    // En uzun süre oynadığı mevkiyle anılır (maçı bitirdiği mevkiyle değil).
    expect(positionPlayed(ms, index)).toBe(posBack);
    const w = lineShares(seconds);
    expect(w[1]).toBeCloseTo(moved / ms.elapsed, 6);
    expect(w[3]).toBeCloseTo(1 - moved / ms.elapsed, 6);
    // Puan iki hattın katsayılarının karışımıdır: tümüyle savunmacı ya da tümüyle forvet sayılsaydı çıkacak
    // puanların arasında kalır.
    const mixed = ratingOf(ms, index);
    const as = (pos: number) => {
      const c = copy(ms);
      const p: MatchPlayer = c.players[index]!;
      p.posSec = p.posSec.map(() => 0);
      p.posSec[pos] = c.elapsed;
      p.stintPos = -1;
      p.slot = -2;
      p.offAt = c.elapsed;
      return ratingOf(c, index);
    };
    const lo = Math.min(as(posBack), as(posFront));
    const hi = Math.max(as(posBack), as(posFront));
    expect(mixed).toBeGreaterThanOrEqual(lo);
    expect(mixed).toBeLessThanOrEqual(hi);
  });

  it('kısa süre alan yedeğin puanı düşük ağırlıkla hesaplanır', () => {
    // 15 dakikadan az oynayanların puanı 6.0 çevresinde toplanır (ağırlık yarıya yakın): sezon ortalamasına
    // yazılmamasının gerekçesi budur (bkz. sim/matchday `rating.minRated`).
    const cameo: number[] = [];
    const full: number[] = [];
    for (let fixture = 0; fixture < 40; fixture++) {
      const ms = match(fixture);
      playToEnd(ms);
      const { ratings } = matchRatings(ms);
      ms.players.forEach((p, i) => {
        if (p.onAt < 0) return;
        const mins = minutesPlayed(ms, p);
        if (mins < BALANCE.rating.minRated) cameo.push(ratings[i]!);
        else if (mins >= 60) full.push(ratings[i]!);
      });
    }
    const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
    expect(cameo.length).toBeGreaterThan(10);
    expect(mean(cameo)).toBeLessThan(mean(full) - 3);
  });
});

describe('skora göre değişiklik planı (tam motor)', () => {
  it('0–2 gerideki ve 2–0 öndeki hoca son yarım saatte aynı planı uygulamaz', () => {
    const lines = { behind: [0, 0, 0, 0], ahead: [0, 0, 0, 0] };
    let differ = 0;
    let n = 0;
    let mentality = 0;
    for (let fixture = 0; fixture < 40; fixture++) {
      const base = match(fixture);
      toClock(base, 60 * 60);
      const at = base.elapsed;
      const plans: string[] = [];
      const final: number[] = [];
      for (const [key, score] of [['behind', [0, 2]], ['ahead', [2, 0]]] as const) {
        const ms = copy(base);
        ms.score = [score[0], score[1]];
        playToEnd(ms);
        const off = ms.players.filter((p) => p.side === 0 && p.offAt >= at && !p.red && p.injury <= 0 && p.playedPos >= 0);
        for (const p of off) lines[key][POS_LINE[p.playedPos]!]!++;
        plans.push(off.map((p) => `${p.id}@${Math.round(p.offAt / 300)}`).sort().join(','));
        final.push(ms.teams[0].tactic.mentality);
      }
      n++;
      if (plans[0] !== plans[1]) differ++;
      mentality += final[0]! - final[1]!;
    }
    const share = (xs: number[], line: number) => xs[line]! / Math.max(1, xs[1]! + xs[2]! + xs[3]!);
    // Aynı maç, aynı 60. dakika: yalnızca skor farklı. 40 maç: alışkanlıklar ve 54 özellikle (V3) 30 maçta hat payı
    // farkı eşiğin hemen altına (0.419 / 0.42) düşüyordu, ölçüm gürültüsü küçültüldü.
    // Plan maçların çoğunda ayrışır (V3 gerçek kadrolarıyla 30 maçın 24'ü;
    // yedek kulübesi aynı mevkiden seçenek sunmadığında iki plan aynı oyuncuyu çıkarabilir).
    expect(differ / n).toBeGreaterThanOrEqual(0.75);
    // Gerideki hoca savunmacıyı sahada tutar, öndeki hoca forveti: çıkanların hat payları ayrışır.
    expect(share(lines.ahead, 1)).toBeGreaterThan(share(lines.behind, 1) + 0.08);
    expect(share(lines.behind, 3)).toBeGreaterThan(share(lines.ahead, 3) + 0.08);
    // Gerideki takım açılır, öndeki kapanır.
    expect(mentality / n).toBeGreaterThan(0.5);
  });

  it('sahadan çıkan futbolcu sonradan gol ya da asist yapamaz; son pası yerine girene yazılmaz', () => {
    // 1) Asist sırasındaki oyuncu değişince sıra silinir.
    let dropped = 0;
    for (let fixture = 0; fixture < 20 && dropped < 5; fixture++) {
      const ms = match(fixture);
      ms.auto = [false, false];
      toBreak(ms);
      for (let t = 2760; t < 5000 && dropped < 5; t += 7) {
        toClock(ms, t);
        const side = ms.side;
        if (ms.assist <= 0 || ms.teams[side]!.xi[ms.assist]! < 0) continue;
        const spare = bench(ms, side).find((x) => x.p.fam[P.GK]! < 15);
        if (!spare || ms.teams[side]!.subsLeft <= 0) break;
        const slot = ms.assist;
        const passer = ms.players[ms.teams[side]!.xi[slot]!]!;
        const had = passer.c[CT.assist]!;
        expect(substitute(ms, side, slot, spare.i)).toBe(true);
        expect(ms.assist).toBe(-1);
        playToEnd(ms);
        expect(passer.c[CT.assist]).toBe(had);
        dropped++;
        break;
      }
    }
    expect(dropped).toBe(5);
    // 2) Bütün maçta: çıkan oyuncunun gol ve asist sayısı çıktığı andan sonra değişmez.
    for (let fixture = 20; fixture < 32; fixture++) {
      const ms = match(fixture, [0, 0]);
      const seen = new Map<number, [number, number]>();
      for (let guard = 0; guard < 400 && !isFinished(ms); guard++) {
        resume(ms, 60);
        for (const p of ms.players) {
          if (p.offAt < 0) continue;
          const now: [number, number] = [p.c[CT.goal]!, p.c[CT.assist]!];
          const then = seen.get(p.id);
          if (then) expect(now).toEqual(then);
          else seen.set(p.id, now);
        }
      }
      expect(isFinished(ms)).toBe(true);
      expect(seen.size).toBeGreaterThan(0);
    }
  });
});
