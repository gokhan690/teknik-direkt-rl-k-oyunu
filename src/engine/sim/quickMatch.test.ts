import { describe, expect, it } from 'vitest';
import { deriveRng } from '../core/rng';
import { penSideOfPlayers } from '../match/shootout';
import { playToEnd } from '../match/engine';
import { minutesPlayed, positionPlayed } from '../match/rating';
import { CT, EV } from '../match/types';
import { P, POS_LINE } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { newGame } from '../testkit';
import { setupMatch } from './matchday';
import { playQuick, quickCredits, quickFinishers, quickKeeper, quickMatch, quickSide, type QuickMatch, type QuickPart, type QuickSide } from './quick';

/**
 * B8 / C12 kabul sınamaları — hızlı maç motoru: uzatma, acil kaleci değişimi, penaltıya çıkacaklar, skora göre
 * değişiklik, çıkan oyuncunun gol / asist yapamaması ve tam motorla karşılaştırma.
 */

const game = (() => {
  let g: GameState | null = null;
  return () => (g ??= newGame('c12-hizli'));
})();

const sidesOf = (home: number, away: number): [QuickSide, QuickSide] => {
  const g = game();
  return [quickSide(g, g.clubs[home]!), quickSide(g, g.clubs[away]!)];
};
const rngOf = (i: number) => deriveRng('c12-hizli', 'quick', 1, i);
const run = (i: number, sides: readonly [QuickSide, QuickSide], tie: number[] | null = null): QuickMatch =>
  playQuick(rngOf(i), sides, [null, null], 5, 0.11, tie, game().today);
const isKeeper = (p: Player) => p.pos[P.GK]! >= 15;
const leadAt = (m: QuickMatch, side: number, minute: number) =>
  m.goals[side]!.filter((x) => x < minute).length - m.goals[1 - side]!.filter((x) => x < minute).length;

describe('hızlı maç: uzatma ve penaltıya çıkacaklar', () => {
  it('turu belirleyen maçta 90 dakika eşit biterse uzatma oynanır; lig maçında oynanmaz', () => {
    const sides = sidesOf(2, 3);
    let extra = 0;
    let decided = 0;
    for (let i = 0; i < 400; i++) {
      const league = run(i, sides);
      expect(league.end).toBe(90);
      expect(league.reg).toEqual([]);
      expect(league.goals.flat().every((m) => m < 90)).toBe(true);
      const cup = run(i, sides, [0, 0]);
      const at90 = [cup.goals[0].filter((m) => m < 90).length, cup.goals[1].filter((m) => m < 90).length];
      if (at90[0] === at90[1]) {
        extra++;
        expect(cup.end).toBe(120);
        expect(cup.reg).toEqual(at90);
        // Maçı bitirenlerin süresi 120 dakikaya uzar.
        for (const parts of cup.parts) expect(parts.some((x) => x.to === 120)).toBe(true);
        if (cup.goals[0].length !== cup.goals[1].length) decided++;
      } else {
        expect(cup.end).toBe(90);
        expect(cup.reg).toEqual([]);
      }
      // Rövanş: ilk maç 1–0 (bu maçın deplasmanı önde); toplam skor eşitse uzatma.
      const second = run(i, sides, [0, 1]);
      const s90 = [second.goals[0].filter((m) => m < 90).length, second.goals[1].filter((m) => m < 90).length];
      expect(second.end === 120).toBe(s90[0]! === s90[1]! + 1);
    }
    expect(extra).toBeGreaterThan(60);
    // Uzatmaların bir kısmı golle çözülür, kalanı penaltılara gider.
    expect(decided).toBeGreaterThan(5);
    expect(decided).toBeLessThan(extra);
  });

  it('acil kaleci değişimi: kaleci oyundan çıkınca yedek kaleci girer; kulübede kaleci yoksa bir saha oyuncusu eldiveni giyer', () => {
    const full = sidesOf(4, 5);
    const bare: [QuickSide, QuickSide] = [
      { ...full[0], bench: full[0].bench.filter((p) => !isKeeper(p)) },
      { ...full[1], bench: full[1].bench.filter((p) => !isKeeper(p)) },
    ];
    expect(full[0].bench.some(isKeeper)).toBe(true);
    let spare = 0;
    let gloves = 0;
    for (let i = 0; i < 6000 && (spare < 8 || gloves < 8); i++) {
      for (const [sides, withKeeper] of [[full, true], [bare, false]] as const) {
        const m = run(i, sides, [0, 0]);
        for (let s = 0; s < 2; s++) {
          const parts = m.parts[s]!;
          const first = parts[0]!;
          expect(first.pos).toBe(P.GK);
          if (first.to >= m.end) continue;
          // Kaleci çıktı (kırmızı kart ya da sakatlık): maçın sonunda kalede biri vardır.
          const keeper = quickKeeper(parts, m.end);
          expect(keeper).not.toBeNull();
          expect(keeper).not.toBe(first.p);
          const finishers = quickFinishers(parts, m.end);
          expect(finishers).toContain(keeper);
          expect(finishers).not.toContain(first.p);
          const glove = parts.find((x) => x.goalFrom >= 0);
          if (withKeeper && isKeeper(keeper!)) {
            spare++;
            const x = parts.find((q) => q.p === keeper)!;
            expect(x.pos).toBe(P.GK);
            expect(x.from).toBe(first.to);
            expect(glove).toBeUndefined();
            // Kırmızı kartta bir saha oyuncusu feda edilir: sahada eksik kalınır.
            if (first.red) expect(finishers.length).toBeLessThanOrEqual(10);
          } else if (!withKeeper) {
            gloves++;
            expect(glove).toBeDefined();
            expect(glove!.p).toBe(keeper);
            expect(glove!.goalFrom).toBe(first.to);
            expect(isKeeper(glove!.p)).toBe(false);
          }
          // Penaltılarda kaleyi maçı kalede bitiren korur ve en son o atar.
          const pen = penSideOfPlayers(finishers, null, keeper);
          expect(pen.keeper!.id).toBe(keeper!.id);
          expect(pen.takers[pen.takers.length - 1]!.id).toBe(keeper!.id);
        }
      }
    }
    expect(spare).toBeGreaterThanOrEqual(8);
    expect(gloves).toBeGreaterThanOrEqual(8);
  });

  it('penaltıları maçı sahada bitirenler atar: çıkan ve atılan oyuncu listede yoktur; penaltıcı çıktıysa sıra değişir', () => {
    const sides = sidesOf(6, 7);
    let reds = 0;
    let changed = 0;
    for (let i = 0; i < 600; i++) {
      const m = run(i, sides, [0, 0]);
      for (let s = 0; s < 2; s++) {
        const parts = m.parts[s]!;
        const finishers = quickFinishers(parts, m.end);
        const ids = new Set(finishers.map((p) => p.id));
        expect(finishers.length).toBeLessThanOrEqual(11);
        for (const x of parts) {
          expect(ids.has(x.p.id)).toBe(x.to >= m.end && !x.red);
          if (x.red) reds++;
        }
        // Belirlenmiş penaltıcı: ilk 11'in forveti. Sahadaysa ilk atar; çıktıysa listede yoktur.
        const taker = parts.filter((x) => x.started).sort((a, b) => POS_LINE[b.pos]! - POS_LINE[a.pos]! || a.p.id - b.p.id)[0]!;
        const pen = penSideOfPlayers(finishers, taker.p.id, quickKeeper(parts, m.end));
        if (ids.has(taker.p.id)) expect(pen.takers[0]!.id).toBe(taker.p.id);
        else {
          changed++;
          expect(pen.takers.some((t) => t.id === taker.p.id)).toBe(false);
        }
        expect(pen.takers).toHaveLength(finishers.length);
      }
    }
    expect(reds).toBeGreaterThan(20);
    expect(changed).toBeGreaterThan(50);
  });
});

describe('hızlı maç: skor ve değişiklikler', () => {
  it('sahadan çıkan, atılan ya da henüz girmemiş oyuncu gol atamaz, asist yapamaz', () => {
    const side = sidesOf(8, 9)[0];
    const part = (p: Player, pos: number, from: number, to: number, red = false): QuickPart =>
      ({ p, pos, from, to, started: from === 0, yellow: 0, red, goalFrom: -1, hurt: -1, due: -1 });
    // Forvet 60'ta çıkar, yerine yedek girer; bir orta saha 50'de atılır.
    const parts: QuickPart[] = side.eleven.map((p, k) => part(p, side.pos[k]!, 0, 90));
    const striker = parts.findIndex((x) => POS_LINE[x.pos] === 3);
    const mid = parts.findIndex((x) => POS_LINE[x.pos] === 2);
    parts[striker]!.to = 60;
    parts[mid]!.to = 50;
    parts[mid]!.red = true;
    parts.push(part(side.bench.find((p) => !isKeeper(p))!, parts[striker]!.pos, 60, 90));
    const sub = parts.length - 1;
    let early = 0;
    let late = 0;
    for (let i = 0; i < 300; i++) {
      // 61–89. dakikaların golleri: çıkan forvete ve atılan orta sahaya yazılamaz.
      const after = quickCredits(rngOf(i), parts, [61, 70, 80, 89]);
      expect(after.scored[striker]).toBe(0);
      expect(after.assisted[striker]).toBe(0);
      expect(after.scored[mid]).toBe(0);
      expect(after.assisted[mid]).toBe(0);
      expect(after.scored.reduce((a, b) => a + b, 0)).toBe(4);
      late += after.scored[sub]! + after.assisted[sub]!;
      // İlk yarının golleri: henüz girmemiş yedeğe yazılamaz; forvet atabilir.
      const before = quickCredits(rngOf(i), parts, [5, 20, 40]);
      expect(before.scored[sub]).toBe(0);
      expect(before.assisted[sub]).toBe(0);
      early += before.scored[striker]!;
    }
    expect(early).toBeGreaterThan(50);
    expect(late).toBeGreaterThan(50);
  });

  it('skor değişiklikleri etkiler: gerideki hoca hücumcu, öndeki savunmacı sokar; 0–2 ile 2–0 aynı planı görmez', () => {
    const tally = { behind: { n: 0, subs: 0, att: 0, def: 0, minute: 0 }, ahead: { n: 0, subs: 0, att: 0, def: 0, minute: 0 } };
    for (const [home, away] of [[0, 1], [2, 3], [4, 5], [6, 7], [8, 9], [10, 11]] as const) {
      const sides = sidesOf(home, away);
      for (let i = 0; i < 1500; i++) {
        const m = run(i, sides);
        for (let s = 0; s < 2; s++) {
          const d = leadAt(m, s, 60);
          if (d > -2 && d < 2) continue;
          const t = d < 0 ? tally.behind : tally.ahead;
          t.n++;
          const parts = m.parts[s]!;
          for (const x of parts) {
            if (x.started || x.from <= 60) continue;
            const off = parts.find((o) => o !== x && o.to === x.from && !o.red && o.hurt <= 0);
            if (!off) continue;
            t.subs++;
            t.minute += x.from;
            const moved = POS_LINE[x.pos]! - POS_LINE[off.pos]!;
            if (moved > 0) t.att++;
            else if (moved < 0) t.def++;
          }
        }
      }
    }
    const { behind, ahead } = tally;
    expect(behind.n).toBeGreaterThan(500);
    expect(ahead.n).toBeGreaterThan(500);
    // İki farkla gerideki hocanın son yarım saatteki değişikliklerinin büyük kısmı hücuma dönüktür; öndekinin
    // savunmaya dönüktür (eski motorda ikisi de aynıydı: skor değişikliği hiç etkilemezdi).
    expect(behind.att / behind.subs).toBeGreaterThan(0.25);
    expect(behind.def / behind.subs).toBeLessThan(0.05);
    expect(ahead.def / ahead.subs).toBeGreaterThan(0.2);
    expect(ahead.att / ahead.subs).toBeLessThan(0.08);
    // Gerideki hoca daha erken değiştirir.
    expect(behind.minute / behind.subs).toBeLessThan(ahead.minute / ahead.subs);
  });

  it('değişiklikler de skoru etkiler: hücuma dönen takım daha çok atar ve daha çok yer', () => {
    // Aynı iki kadro; 60. dakikada iki farkla geride olan takımların son yarım saati, öndekilerle karşılaştırılır:
    // gerideki takım (rakibinden zayıf olduğu hâlde) açıldığı için maç başına gol toplamı artar.
    const sides = sidesOf(12, 13);
    const open = { n: 0, goals: 0 };
    const level = { n: 0, goals: 0 };
    for (let i = 0; i < 6000; i++) {
      const m = run(i, sides);
      const d = leadAt(m, 0, 60);
      const late = m.goals[0].filter((x) => x >= 60).length + m.goals[1].filter((x) => x >= 60).length;
      const t = d === 0 ? level : d <= -2 || d >= 2 ? open : null;
      if (!t) continue;
      t.n++;
      t.goals += late;
    }
    expect(open.n).toBeGreaterThan(400);
    expect(open.goals / open.n).toBeGreaterThan((level.goals / level.n) * 1.08);
  });
});

describe('hızlı ve tam motor karşılaştırması', () => {
  it('maç başına gol, kart, sakatlık, hatta göre asist ve yedek süreleri birbirine yakındır; oyuncular uygun mevkide oynar', () => {
    const g = newGame('c12-karsilastir');
    const fixtures = g.fixtures.filter((f) => f.cup < 0 && !f.played).slice(0, 300);
    const full = { goals: 0, yellow: 0, red: 0, hurt: 0, subs: 0, subMin: 0, assists: [0, 0, 0, 0], scored: [0, 0, 0, 0] };
    const quick = { goals: 0, yellow: 0, red: 0, hurt: 0, subs: 0, subMin: 0, assists: [0, 0, 0, 0], scored: [0, 0, 0, 0], fit: 0, mins: 0 };
    for (const f of fixtures) {
      const ms = setupMatch(g, f, true, [true, true]);
      playToEnd(ms);
      full.goals += ms.score[0] + ms.score[1];
      for (const e of ms.events) {
        if (e.t !== EV.sub) continue;
        full.subs++;
        full.subMin += e.m;
      }
      ms.players.forEach((p, i) => {
        if (p.onAt < 0) return;
        if (p.yellow > 0) full.yellow++;
        if (p.red) full.red++;
        if (p.injury >= 0) full.hurt++;
        const line = POS_LINE[positionPlayed(ms, i)]!;
        full.assists[line]! += p.c[CT.assist]!;
        full.scored[line]! += p.c[CT.goal]!;
        expect(minutesPlayed(ms, p)).toBeGreaterThan(0);
      });
      const rng = deriveRng(g.meta.seed, 'quick', g.season, f.id);
      const { match } = quickMatch(g, f, rng);
      for (let s = 0; s < 2; s++) {
        const parts = match.parts[s]!;
        const credit = quickCredits(rng, parts, match.goals[s]!);
        quick.goals += match.goals[s]!.length;
        parts.forEach((x, i) => {
          if (x.yellow > 0) quick.yellow++;
          if (x.red) quick.red++;
          if (x.hurt >= 0) quick.hurt++;
          if (!x.started) {
            quick.subs++;
            quick.subMin += x.from;
          }
          const line = POS_LINE[x.pos]!;
          quick.assists[line]! += credit.assisted[i]!;
          quick.scored[line]! += credit.scored[i]!;
          quick.mins += x.to - x.from;
          if (x.p.pos[x.pos]! >= 10) quick.fit += x.to - x.from;
        });
      }
    }
    const n = fixtures.length;
    const share = (xs: number[]) => xs.map((x) => x / xs.reduce((a, b) => a + b, 0));
    // 600 maçlık ölçüm (OZET): tam 2.66 gol, 3.80 sarı, 0.18 kırmızı, 0.30 sakatlık, 5.15 değişiklik @66';
    // hızlı 2.63 gol, 3.64 sarı, 0.23 kırmızı, 0.28 sakatlık, 5.40 değişiklik @67'. Sınırlar 150 maçın oynaklığına göre çizildi; örnek 300 maçtır (kaynaklı kadrolarla 150 maçta hat payı farkı 0.09'a kadar oynadı).
    expect(Math.abs(full.goals - quick.goals) / n).toBeLessThan(0.5);
    expect(Math.abs(full.yellow - quick.yellow) / n).toBeLessThan(0.7);
    expect(Math.abs(full.red - quick.red) / n).toBeLessThan(0.15);
    expect(Math.abs(full.hurt - quick.hurt) / n).toBeLessThan(0.2);
    expect(Math.abs(full.subs - quick.subs) / n).toBeLessThan(1);
    expect(Math.abs(full.subMin / full.subs - quick.subMin / quick.subs)).toBeLessThan(5);
    const fa = share(full.assists);
    const qa = share(quick.assists);
    const fg = share(full.scored);
    const qg = share(quick.scored);
    // Hat payı sınırı 0.09: V3 gerçek kadrolarıyla 300 maçlık örnekte bir hatta 0.081 ölçüldü (eski kadrolarla 150 maçta 0.09'a kadar).
    for (let line = 0; line < 4; line++) {
      expect(Math.abs(fa[line]! - qa[line]!)).toBeLessThan(0.09);
      expect(Math.abs(fg[line]! - qg[line]!)).toBeLessThan(0.09);
    }
    // Asist üretimi: gol başına asist iki motorda da 0.75–0.9 arasındadır.
    const perGoal = (xs: number[], goals: number) => xs.reduce((a, b) => a + b, 0) / goals;
    expect(perGoal(quick.assists, quick.goals)).toBeGreaterThan(0.72);
    expect(perGoal(quick.assists, quick.goals)).toBeLessThan(0.92);
    expect(Math.abs(perGoal(full.assists, full.goals) - perGoal(quick.assists, quick.goals))).toBeLessThan(0.08);
    // Hızlı maçta dakikaların neredeyse tamamı oyuncunun yatkın olduğu mevkide oynanır.
    expect(quick.fit / quick.mins).toBeGreaterThan(0.98);
  });
});
