/**
 * Alışkanlıkların maç etkisi (V3): talimatla etkileşim, plana uyum ve eşleştirilmiş maçlarda ölçülen etkiler.
 */
import { describe, expect, it } from 'vitest';
import { A, ATTR_COUNT, P } from '../model/attrs';
import { HABIT_COUNT, HB } from '../model/habits';
import type { TacticSlot } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { createTactic } from '../tactics/tactic';
import { newGame } from '../testkit';
import { playToEnd } from './engine';
import { habitAxis, habitFit, habitLoad, habitMods, habitStance, obeyShare } from './habits';
import { cacheOf } from './prepare';
import { SK } from './skills';
import { CT, EV, SHOT, type MatchState } from './types';

const attrsWith = (discipline: number, teamwork = 100): number[] => {
  const a = new Array<number>(ATTR_COUNT).fill(100);
  a[A.discipline] = discipline;
  a[A.teamwork] = teamwork;
  return a;
};
const slotWith = (ins: number[], mv: number[] = [1, 1, 1, 1]): TacticSlot => ({ pos: P.MC, role: 9, duty: 1, player: null, ins, mv, lock: 0 }) as TacticSlot;

const g = newGame('aliskanlik-etkisi');
const league = g.fixtures.filter((f) => f.comp === g.clubs[0]!.comp);

/** Ev sahibinin bütün saha oyuncularına (ya da kalecisine) alışkanlık ve isteğe bağlı talimat/özellik verilir. */
function play(fixture: number, habits: number[] | null, tweak?: (ms: MatchState) => void, keeper = false): MatchState {
  const ms = setupMatch(g, league[fixture]!, true, [false, true]);
  if (habits) {
    for (const p of ms.players) {
      if (p.side !== 0) continue;
      const isKeeper = ms.teams[0]!.xi[0] === ms.players.indexOf(p);
      if (isKeeper === keeper) p.habits = [...habits];
    }
  }
  tweak?.(ms);
  playToEnd(ms);
  return ms;
}

const N = 50;
const sum = (habits: number[] | null, read: (ms: MatchState) => number, tweak?: (ms: MatchState) => void, keeper = false): number => {
  let s = 0;
  for (let f = 0; f < N; f++) s += read(play(f, habits, tweak, keeper));
  return s;
};
const longShots = (ms: MatchState) =>
  ms.events.filter((e) => e.s === 0 && e.x === SHOT.long && (e.t === EV.goal || e.t === EV.shotSaved || e.t === EV.shotOff || e.t === EV.shotBlocked || e.t === EV.post)).length;

describe('alışkanlıklar ve talimatlar', () => {
  it('talimat ekseni: aynı yöndeki talimat alışkanlığı güçlendirir, ters talimat disiplin oranında bastırır', () => {
    expect(habitAxis(HB.shootsFromDistance)).toEqual([0, 1]);
    expect(habitAxis(HB.staysBack)).toEqual([3, -1]);
    expect(habitAxis(HB.arguesWithReferee)).toBeNull();
    const more = slotWith([2, 1, 1]);
    const less = slotWith([0, 1, 1]);
    const neutral = slotWith([1, 1, 1]);
    expect(habitStance(HB.shootsFromDistance, more)).toBe(1);
    expect(habitStance(HB.shootsFromDistance, less)).toBe(-1);
    expect(habitStance(HB.shootsFromDistance, neutral)).toBe(0);
    // Uyma payı taktik disiplinle (ve biraz takım oyunuyla) artar, sınırlar içinde kalır.
    expect(obeyShare(attrsWith(180))).toBeGreaterThan(obeyShare(attrsWith(100)));
    expect(obeyShare(attrsWith(100, 180))).toBeGreaterThan(obeyShare(attrsWith(100)));
    expect(obeyShare(attrsWith(10, 10))).toBeGreaterThanOrEqual(0.15);
    expect(obeyShare(attrsWith(200, 200))).toBeLessThanOrEqual(0.95);
    const t = createTactic(0);
    const far = (ts: TacticSlot, d: number) => habitMods([HB.shootsFromDistance], attrsWith(d), ts, t).far;
    expect(far(more, 100)).toBeGreaterThan(far(neutral, 100));
    expect(far(neutral, 100)).toBeGreaterThan(far(less, 100));
    // Ters talimatta disiplinsiz oyuncu kendi bildiğini daha çok yapar ve bu bir çatışma sayılır.
    expect(far(less, 30)).toBeGreaterThan(far(less, 180));
    expect(habitMods([HB.shootsFromDistance], attrsWith(30), less, t).clashes).toBe(1);
    expect(habitMods([HB.shootsFromDistance], attrsWith(190), less, t).clashes).toBe(0);
    expect(habitMods([HB.shootsFromDistance], attrsWith(30), more, t).clashes).toBe(0);
    // Çatışma oyuncunun becerilerine küçük bir bedel yazar.
    expect(habitMods([HB.shootsFromDistance], attrsWith(30), less, t).fit).toBeLessThan(1);
  });

  it('plana uyum: tek pas hızlı tempoya uyar, topu ayakta tutmak ters düşer; uyum beceri çarpanına yansır', () => {
    const t = createTactic(0);
    t.tempo = 3;
    expect(habitFit(HB.oneTouch, t, P.MC)).toBe(1);
    expect(habitFit(HB.holdsBall, t, P.MC)).toBe(-1);
    t.pressing = 1;
    expect(habitFit(HB.pressesHard, t, P.MC)).toBe(-1);
    t.pressing = 3;
    expect(habitFit(HB.pressesHard, t, P.MC)).toBe(1);
    const ts = slotWith([1, 1, 1]);
    expect(habitMods([HB.oneTouch], attrsWith(100), ts, t).fit).toBeGreaterThan(1);
    expect(habitMods([HB.holdsBall], attrsWith(100), ts, t).fit).toBeLessThan(1);
    // Her alışkanlık en az bir yoldan etki eder: eğilim, konum, beceri, yorulma ya da olay anı.
    const eventOnly = new Set<number>([HB.chipsKeeper, HB.placesShots, HB.powerShots, HB.arguesWithReferee]);
    const base = habitMods([], attrsWith(100), ts, t);
    for (let h = 0; h < HABIT_COUNT; h++) {
      if (eventOnly.has(h)) continue;
      const m = habitMods([h], attrsWith(100), ts, t);
      const moved =
        m.shoot !== 1 || m.far !== 1 || m.dribble !== 1 || m.through !== 1 || m.cross !== 1 || m.long !== 1 || m.target !== 1 ||
        m.box !== 1 || m.ay !== 0 || m.wide !== 0 || m.expo !== 0 || m.press !== 0 || m.sk.some((x, k) => x !== base.sk[k]) ||
        habitLoad([h]) !== 1;
      expect(moved, `alışkanlık ${h}`).toBe(true);
    }
  });

  it('eşleştirilmiş maçlar: uzaktan şut, hakemle tartışma, yoğun baskı ve sert müdahale ölçülür', () => {
    expect(sum([HB.shootsFromDistance], longShots)).toBeGreaterThan(sum(null, longShots) * 1.2);
    const yellows = (ms: MatchState) => ms.teams[0]!.stats.yellows;
    expect(sum([HB.arguesWithReferee], yellows)).toBeGreaterThan(sum(null, yellows));
    const fouls = (ms: MatchState) => ms.teams[0]!.stats.fouls;
    expect(sum([HB.divesIn], fouls)).toBeGreaterThan(sum(null, fouls));
    // Sahada kalan saha oyuncularının ortalama kondisyonu: toplam, sakatlanıp ya da kırmızı kartla çıkan (yerine kimse
    // girmeyen) oyuncu sayısına bağlı kalırdı. Veri 2026.12.4 dünyasında bu 50 maçta baskısız takımda 11, baskılıda 5
    // sakatlık çıktı ve toplam yorulmayı gizledi.
    const cond = (ms: MatchState) => {
      const on = ms.players.filter((p) => p.side === 0 && p.slot > 0);
      return on.reduce((s, p) => s + p.cond, 0) / Math.max(1, on.length);
    };
    expect(sum([HB.pressesHard], cond)).toBeLessThan(sum(null, cond));
  }, 60000);

  it('talimat × disiplin: "az şut" talimatına karşın uzaktan şut alışkanlığını disiplinsiz takım daha çok sürdürür', () => {
    const order = (discipline: number) => (ms: MatchState) => {
      for (const s of ms.teams[0]!.tactic.slots) s.ins[0] = 0;
      for (const p of ms.players) if (p.side === 0) p.attrs[A.discipline] = discipline;
    };
    const loose = sum([HB.shootsFromDistance], longShots, order(30));
    const strict = sum([HB.shootsFromDistance], longShots, order(190));
    expect(loose).toBeGreaterThan(strict);
    const cache = (discipline: number) => {
      const ms = setupMatch(g, league[0]!, false, [false, true]);
      for (const p of ms.players) if (p.side === 0) p.habits = [HB.shootsFromDistance];
      order(discipline)(ms);
      return cacheOf(ms)[0]!;
    };
    expect(cache(30).clashes).toBeGreaterThan(cache(190).clashes);
  }, 60000);

  it('kaleci: hızlı oyuna sokan kaleci daha az top taşır, süpüren kaleci çıkış becerisi kazanır', () => {
    const keeperPasses = (ms: MatchState) => ms.players[ms.teams[0]!.xi[0]!]!.c[CT.pass]!;
    expect(sum([HB.quickDistribution], keeperPasses, undefined, true)).toBeLessThan(sum(null, keeperPasses));
    const ms = setupMatch(g, league[0]!, false, [false, true]);
    const before = cacheOf(ms)[0]!.sk[SK.gkOut * 11]!;
    const ms2 = setupMatch(g, league[0]!, false, [false, true]);
    ms2.players[ms2.teams[0]!.xi[0]!]!.habits = [HB.sweeperKeeper];
    expect(cacheOf(ms2)[0]!.sk[SK.gkOut * 11]!).toBeGreaterThan(before);
  }, 60000);
});
