import { describe, expect, it } from 'vitest';
import { fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { A, H, P } from '../model/attrs';
import { HABIT_COUNT, HABIT_MAX, HB, habitsConflict, KEEPER_HABITS } from '../model/habits';
import { stateProblems } from '../model/integrity';
import type { Player } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { runQuery } from '../sim/queries';
import { newGame, play } from '../testkit';
import { canTrainHabit, generateHabits, habitAffinity, profileOf, trainHabit } from './habits';
import { bestPosition } from './rating';
import { learnableHabits, setPlayerHabit } from './training';

const g = newGame('aliskanlik');

describe('alışkanlık üretimi', () => {
  it('her oyuncuda sıralı, en çok 4, çelişmeyen ve mevkiye uyan alışkanlıklar; dünyada 30+ farklı alışkanlık görülür', () => {
    const seen = new Set<number>();
    let withAny = 0;
    for (const p of g.players) {
      expect(p.habits.length).toBeLessThanOrEqual(HABIT_MAX);
      expect([...p.habits].sort((a, b) => a - b)).toEqual(p.habits);
      for (let i = 0; i < p.habits.length; i++) for (let j = i + 1; j < p.habits.length; j++) expect(habitsConflict(p.habits[i]!, p.habits[j]!)).toBe(false);
      const keeper = bestPosition(p.attrs, p.pos) === P.GK;
      for (const h of p.habits) {
        if (keeper) expect(KEEPER_HABITS).toContain(h);
        seen.add(h);
      }
      if (p.habits.length > 0) withAny++;
    }
    expect(seen.size).toBeGreaterThanOrEqual(30);
    const share = withAny / g.players.length;
    expect(share).toBeGreaterThan(0.35);
    expect(share).toBeLessThan(0.97);
    expect(stateProblems(g)).toEqual([]);
  });

  it('yatkınlık profile bağlıdır: ters ayaklı kanat içeri kat eder, yüksek uzaktan şutçu uzaktan dener', () => {
    const p = g.players.find((x) => bestPosition(x.attrs, x.pos) === P.ML)!;
    const prof = profileOf(p);
    const right = habitAffinity({ ...prof, pos: P.ML, foot: 0 })[HB.cutsInside]!;
    const left = habitAffinity({ ...prof, pos: P.ML, foot: 1 })[HB.cutsInside]!;
    expect(right).toBeGreaterThan(left);
    const shooter = prof.attrs.map((v, i) => (i === A.longShots || i === A.shotPower ? 180 : v));
    expect(habitAffinity({ ...prof, attrs: shooter })[HB.shootsFromDistance]!).toBeGreaterThan(habitAffinity(prof)[HB.shootsFromDistance]!);
    // Kaleci saha oyuncusu alışkanlığı taşımaz.
    const keeper = habitAffinity({ ...prof, pos: P.GK });
    for (let h = 0; h < HABIT_COUNT; h++) if (!KEEPER_HABITS.includes(h)) expect(keeper[h]).toBe(0);
    // Aynı tohum aynı listeyi verir.
    expect(generateHabits(deriveRng('a', 'b'), prof)).toEqual(generateHabits(deriveRng('a', 'b'), prof));
  });
});

describe('alışkanlık antrenmanı', () => {
  it('kazandırma: haftalık ilerler, tamamlanınca eklenir ve gelen kutusuna yazılır; kayıt/yüklemede ilerleme korunur', () => {
    const game = newGame('aliskanlik-antrenman');
    const own = game.players.filter((p) => p.clubId === game.user.clubId && bestPosition(p.attrs, p.pos) !== P.GK);
    const p = own.find((x) => learnableHabits(x).length > 0 && x.habits.length < HABIT_MAX)!;
    const habit = learnableHabits(p)[0]!;
    setPlayerHabit(game, p.id, habit, true);
    expect(p.habitTrain).toEqual({ habit, learn: true, progress: 0 });
    play(game, 14);
    const mid = p.habitTrain;
    expect(mid === null || mid.progress > 0).toBe(true);
    const copy = deserializeGame(serializeGame(game));
    expect(copy.players.find((x) => x.id === p.id)!.habitTrain).toEqual(p.habitTrain);
    // Aynı çalışma yeniden seçilirse ilerleme silinmez.
    if (p.habitTrain) {
      const before = p.habitTrain.progress;
      setPlayerHabit(game, p.id, habit, true);
      expect(p.habitTrain.progress).toBe(before);
    }
    for (let week = 0; week < 60 && p.habitTrain; week++) play(game, 7);
    expect(p.habits).toContain(habit);
    expect(p.habitTrain).toBeNull();
    expect(runQuery(game, 'inbox', {}).some((i) => i.key === 'inbox.habitLearned' && i.params.habit === habit)).toBe(true);
    // Bıraktırma da aynı yoldan işler.
    setPlayerHabit(game, p.id, habit, false);
    for (let week = 0; week < 80 && p.habitTrain; week++) play(game, 7);
    expect(p.habits).not.toContain(habit);
    expect(stateProblems(game)).toEqual([]);
  }, 120000);

  it('hız yaşa ve zihniyete bağlıdır; çelişen ya da başkasının oyuncusu için çalışma başlatılamaz', () => {
    const base = g.players.find((x) => x.clubId === g.user.clubId && bestPosition(x.attrs, x.pos) !== P.GK && learnableHabits(x).length > 0)!;
    const habit = learnableHabits(base)[0]!;
    const weeks = (tweak: (p: Player) => void): number => {
      const p = (JSON.parse(JSON.stringify(base)) as Player);
      tweak(p);
      p.habitTrain = { habit, learn: true, progress: 0 };
      let n = 0;
      const rng = deriveRng('hiz', 1);
      while (p.habitTrain && n < 500) {
        trainHabit(rng, p, fromYmd(2026, 8, 1) + n * 7, 5);
        n++;
      }
      return n;
    };
    const young = weeks((p) => {
      p.birth = fromYmd(2007, 1, 1);
      p.hidden[H.professionalism] = 18;
      p.hidden[H.adaptability] = 17;
    });
    const old = weeks((p) => {
      p.birth = fromYmd(1993, 1, 1);
      p.hidden[H.professionalism] = 5;
      p.hidden[H.adaptability] = 5;
    });
    expect(young).toBeLessThan(old);
    // Çelişen alışkanlık seçilemez.
    const p = (JSON.parse(JSON.stringify(base)) as Player);
    p.habits = [HB.staysBack];
    expect(canTrainHabit(p, HB.getsForward, true)).toBe(false);
    expect(canTrainHabit(p, HB.staysBack, false)).toBe(true);
    const other = g.players.find((x) => x.clubId !== null && x.clubId !== g.user.clubId)!;
    expect(() => setPlayerHabit(g, other.id, learnableHabits(other)[0] ?? 0, true)).toThrow();
  });
});
