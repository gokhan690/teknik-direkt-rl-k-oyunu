import { describe, expect, it } from 'vitest';
import { startOfWeek } from '../core/gameDate';
import type { GameState } from '../model/state';
import { hashGame } from '../sim/queries';
import { newGame, play } from '../testkit';
import { trainingView } from '../views/staff';
import { setProgram, setProgramDay, setProgramPreset, setTraining } from './training';
import {
  assistantJob, DAY_JOB as J, drillOf, jobsFrom, matchesBetween, nightFactor, presetWeek, PROGRAM, programOf, WEEK_PRESET, weekEffect, weekFocus,
} from './weekPlan';

const club = (g: GameState) => g.clubs[g.user.clubId]!;
/** Yedi gecenin ortalama toparlanması. */
const nights = (week: number[]) => week.reduce((sum, job) => sum + nightFactor(job), 0) / week.length;
/** Tek maçlı hafta: toparlanma, dinlenme, fizik, teknik, taktik, hazırlık, maç. */
const NORMAL: number[] = [J.recover, J.rest, J.physical, J.technical, J.tactical, J.prep, J.match];

describe('Gün gün antrenman: haftanın etkisi', () => {
  it('tek maçlı hazır hafta eski "Normal" düzene denktir', () => {
    const e = weekEffect(NORMAL);
    expect(e.growth).toBeCloseTo(1, 6);
    expect(e.injury).toBeCloseTo(1, 6);
    expect(e.sharpDecay).toBeCloseTo(1, 6);
    const night = nights(NORMAL);
    expect(night).toBeGreaterThan(0.98);
    expect(night).toBeLessThan(1.02);
  });

  it('ağır hafta geliştirir ama sakatlık riskini büyütür ve geceleri zayıflatır; dinlenme haftası tersidir', () => {
    const heavy = weekEffect([J.physical, J.physical, J.physical, J.physical, J.physical, J.physical, J.match]);
    const light = weekEffect([J.rest, J.rest, J.rest, J.recover, J.rest, J.prep, J.match]);
    expect(heavy.growth).toBeGreaterThan(1.1);
    expect(heavy.injury).toBeGreaterThan(1.8);
    expect(light.growth).toBeLessThan(0.85);
    expect(light.injury).toBeLessThan(0.5);
    expect(light.sharpDecay).toBeGreaterThan(1.1);
    expect(nightFactor(J.physical)).toBeLessThan(0.85);
    expect(nightFactor(J.recover)).toBeGreaterThan(1);
  });

  it('hiçbir hafta hem gelişimde hem sakatlıkta hem toparlanmada Normal haftayı geçmez', () => {
    // Yedinci gün maç; kalan altı güne dokuz işin bütün karışımları (3.003 hafta).
    const normalNight = nights(NORMAL);
    let weeks = 0;
    const walk = (from: number, week: number[]): void => {
      if (week.length === 6) {
        weeks++;
        const full = [...week, J.match];
        const e = weekEffect(full);
        expect(e.growth > 1.005 && e.injury < 0.995 && nights(full) > normalNight + 0.002, full.join(',')).toBe(false);
        return;
      }
      for (let job = from; job < 9; job++) walk(job, [...week, job]);
    };
    walk(0, []);
    expect(weeks).toBe(3003);
  });

  it('eksik günler olağan gün sayılır; alanlar oyunculara günleri oranında dağılır', () => {
    expect(weekEffect([]).growth).toBeCloseTo(1, 6);
    const week = [J.technical, J.technical, J.technical, J.attack, J.rest];
    const seen = Array.from({ length: 40 }, (_, id) => weekFocus(week, id, 7));
    expect(seen.filter((f) => f === 1)).toHaveLength(30);
    expect(seen.filter((f) => f === 4)).toHaveLength(10);
    expect(weekFocus([J.rest, J.match], 3, 1)).toBe(0);
  });
});

describe('Gün gün antrenman: program', () => {
  it('açılıp kapatılan program haftalık düzende hiçbir iz bırakmaz', () => {
    const a = newGame('program-iz');
    const b = newGame('program-iz');
    setProgram(b, PROGRAM.own);
    setProgramDay(b, 2, J.attack);
    setProgram(b, PROGRAM.basic);
    play(a, 21);
    play(b, 21);
    expect(hashGame(b)).toBe(hashGame(a));
  });

  it('kullanıcının kurduğu hafta yardımcıya bırakılıp geri alınınca durur', () => {
    const g = newGame('program-geri');
    setProgram(g, PROGRAM.own);
    setProgramDay(g, 2, J.attack);
    setProgramDay(g, 3, J.setPiece);
    const own = [...club(g).regime.week];
    setProgram(g, PROGRAM.assistant);
    setProgram(g, PROGRAM.own);
    expect(club(g).regime.week).toEqual(own);
  });

  it('hazır hafta kulübün maç gününe göre yerleşir', () => {
    const g = newGame('program-hazir');
    play(g, 60);
    const [next] = matchesBetween(g, g.user.clubId, g.today, g.today + 14);
    const at = next!.day - startOfWeek(next!.day);
    const one = presetWeek(g, club(g), WEEK_PRESET.one);
    expect(one).toHaveLength(7);
    expect(one[(at + 6) % 7]).toBe(J.prep);
    expect(one[(at + 1) % 7]).toBe(J.recover);
    expect(one[(at + 2) % 7]).toBe(J.rest);
    const heavy = (week: number[]) => week.filter((x) => x === J.physical).length;
    expect(heavy(one)).toBe(1);
    expect(heavy(presetWeek(g, club(g), WEEK_PRESET.two))).toBe(0);
    expect(heavy(presetWeek(g, club(g), WEEK_PRESET.recovery))).toBe(0);
  });

  it('yardımcı hoca: maçtan önce hazırlık, ertesi gün toparlanma, araya ağır gün yalnız uzun arada', () => {
    expect(assistantJob(3, 0, 0)).toBe(J.match);
    expect(assistantJob(2, 1, 0)).toBe(J.prep);
    expect(assistantJob(1, 2, 0)).toBe(J.recover);
    expect(assistantJob(2, 5, 0)).toBe(J.rest);
    expect(assistantJob(3, 4, 0)).toBe(J.physical);
    for (let gap = 2; gap <= 4; gap++) for (let d = 1; d < gap; d++) expect(assistantJob(d, gap - d, 0)).not.toBe(J.physical);
  });

  it('gün gün işlenir: maç günü takvimden gelir, pazartesi hesap kapanır', () => {
    const g = newGame('program-gun');
    setProgram(g, PROGRAM.assistant);
    play(g, 40);
    const today = g.today;
    const jobs = jobsFrom(g, club(g), today, 14);
    const days = new Set(matchesBetween(g, g.user.clubId, today, today + 13).map((f) => f.day - today));
    jobs.forEach((job, k) => expect(job === J.match).toBe(days.has(k)));
    expect(club(g).regime.done).toHaveLength(g.today - startOfWeek(g.today));
    const view = trainingView(g);
    expect(view.program.mode).toBe(2);
    expect(view.program.days).toHaveLength(7);
    for (const d of view.program.days) expect(d.job === J.match).toBe(d.match !== null);
  });

  it('yalnız kullanıcının kulübünde işler; duran top ve taktik günleri maça ancak haftada üç günle yansır', () => {
    const g = newGame('program-baska');
    const other = g.clubs.find((c) => c.id !== g.user.clubId)!;
    other.regime.week = [...NORMAL.slice(0, 6), J.rest];
    expect(programOf(g, other)).toBe(PROGRAM.basic);
    expect(jobsFrom(g, other, g.today, 7)).toEqual([]);
    setTraining(g, 1, 6);
    expect(drillOf(g, club(g))).toBe(6);
    setProgram(g, PROGRAM.own);
    expect(drillOf(g, club(g))).toBe(0);
    for (const day of [0, 1, 2]) setProgramDay(g, day, J.setPiece);
    expect(drillOf(g, club(g))).toBe(6);
  });

  it('geçersiz seçim reddedilir', () => {
    const g = newGame('program-red');
    expect(() => setProgramDay(g, 0, J.rest)).toThrow();
    expect(() => setProgram(g, 3)).toThrow();
    setProgram(g, PROGRAM.own);
    expect(() => setProgramDay(g, 7, J.rest)).toThrow();
    expect(() => setProgramDay(g, 0, J.match)).toThrow();
    expect(() => setProgramPreset(g, 3)).toThrow();
  });
});
