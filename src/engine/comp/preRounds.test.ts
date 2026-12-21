/**
 * Kıta kupası ön turları (V4.1 / D9.2): 36 takımlı, 8 / 8 / 6 maçlı lig aşaması korunur; üst kupanın şampiyonlar
 * yolunda play-off'tan önce iki ön tur oynanır (temmuzda, salı haftaları). En güçlüler bay geçer, bay geçen o tur için
 * ödül almaz; ön turda elenen alt kupanın play-off'una düşer (ikinci kez ön eleme ödülü almaz). Play-off kurası ön
 * turlar bitince çekilir.
 */
import { describe, expect, it } from 'vitest';
import { toYmd } from '../core/gameDate';
import { stateProblems } from '../model/integrity';
import type { Cup, GameState } from '../model/state';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { acknowledgeSeasonEnd } from '../sim/userMatch';
import { resolveStop } from '../testkit';
import { CUP, isContinental, prePlan } from './cup';

const continental = (g: GameState): Cup[] => g.cups.filter(isContinental).sort((a, b) => a.kind - b.kind);

function playUntil(g: GameState, done: () => boolean, maxWeeks: number): void {
  const deadline = g.today + maxWeeks * 7;
  while (g.today < deadline && !done()) {
    const result = advance(g, { maxDays: 7 });
    if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(g);
    else resolveStop(g, result.stop);
  }
}

describe('prePlan', () => {
  it('17 kulüpten 6 çıkış: 8 ve 3 eşleşme; çıkış sayısı tutar; çıkış yoksa ya da havuz yetmiyorsa tur yok', () => {
    expect(prePlan(17, 6)).toEqual([8, 3]);
    for (const [count, adv] of [[17, 6], [12, 6], [9, 4], [5, 2], [3, 1]] as const) {
      let pool = count;
      for (const ties of prePlan(count, adv)) {
        expect(ties).toBeGreaterThan(0);
        expect(ties * 2).toBeLessThanOrEqual(pool);
        pool -= ties;
      }
      expect(pool).toBe(adv);
    }
    expect(prePlan(6, 6)).toEqual([]);
    expect(prePlan(6, 0)).toEqual([]);
  });
});

describe('havuzlu dünya: ön turlar', () => {
  const g = createGame({ seed: 'on-tur', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5], light: true });
  const [top, mid, low] = continental(g);

  it('kuruluş: üst kupada iki ön tur (8 + 3 eşleşme), salı günleri temmuzda; play-off kurası bekler', () => {
    expect(top!.pre!.map((r) => r.size)).toEqual([8, 3]);
    expect(top!.pre!.map((r) => toYmd(r.day))).toEqual([
      { year: g.season, month: 7, day: 7 },
      { year: g.season, month: 7, day: 21 },
    ]);
    expect(top!.pre![0]!.enter).toHaveLength(17);
    expect(top!.wait!.length).toBeGreaterThan(0);
    expect(top!.qual!.ties).toEqual([]);
    expect(mid!.pre ?? []).toEqual([]);
    expect(low!.pre ?? []).toEqual([]);
    expect(low!.late).toBe(11);
    for (const r of top!.pre!) for (const id of r.fixtures) expect(g.fixtures[id]!.round).toBeLessThan(0);
    expect(stateProblems(g)).toEqual([]);
  });

  it('ön turlar oynanır: bay geçen oynamaz, 6 kulüp play-off\'a çıkar; 11 elenen alt kupanın play-off\'una düşer', () => {
    playUntil(g, () => top!.qual!.ties.length > 0, 12);
    const pre = top!.pre!;
    for (const r of pre) {
      expect(r.ties).toHaveLength(r.size);
      for (const t of r.ties) expect(t.winner).toBeGreaterThanOrEqual(0);
      for (const id of r.fixtures) expect(g.fixtures[id]!.played).toBe(true);
    }
    // Tur 1: 17 kulüpten 16'sı oynar, 1 bay; tur 2: 8 kazanan + 1 bay = 9, 6'sı oynar, 3 bay.
    const played1 = new Set(pre[0]!.ties.flatMap((t) => [t.home, t.away]));
    const bye1 = pre[0]!.enter.filter((c) => !played1.has(c));
    expect(bye1).toHaveLength(1);
    const pool2 = [...pre[0]!.ties.map((t) => t.winner), ...bye1, ...pre[1]!.enter];
    expect(pool2).toHaveLength(9);
    const played2 = new Set(pre[1]!.ties.flatMap((t) => [t.home, t.away]));
    const bye2 = pool2.filter((c) => !played2.has(c));
    expect(bye2).toHaveLength(3);
    const through = [...pre[1]!.ties.map((t) => t.winner), ...bye2].sort((a, b) => a - b);
    expect(through).toHaveLength(6);
    // Play-off: ön turdan çıkanlar + bekleyenler, 7 eşleşme.
    const po = new Set(top!.qual!.ties.flatMap((t) => [t.home, t.away]));
    expect(top!.qual!.ties).toHaveLength(7);
    for (const c of through) expect(po.has(c)).toBe(true);
    for (const c of top!.wait!) expect(po.has(c)).toBe(true);
    // Elenenler: alt kupanın play-off'unda, orta kupada değil.
    const losers = [...pre[0]!.ties, ...pre[1]!.ties].map((t) => (t.winner === t.home ? t.away : t.home));
    expect(losers).toHaveLength(11);
    for (const c of losers) {
      expect(low!.clubs).toContain(c);
      expect(mid!.clubs).not.toContain(c);
    }
    expect(low!.qual!.ties.length).toBeGreaterThan(0);
    const lowPo = new Set(low!.qual!.ties.flatMap((t) => [t.home, t.away]));
    for (const c of losers) expect(lowPo.has(c)).toBe(true);
    expect(stateProblems(g)).toEqual([]);
  });

  it('lig aşamaları 36\'şar; bir kulüp tek lig aşamasında; ön tur maçları sezon içi kupa kaydında', () => {
    playUntil(g, () => continental(g).every((c) => (c.groups[0]?.clubs.length ?? 0) > 0), 12);
    const phases = continental(g).map((c) => c.groups[0]!.clubs);
    expect(phases.map((p) => p.length)).toEqual([36, 36, 36]);
    const all = phases.flat();
    expect(new Set(all).size).toBe(all.length);
    expect(top!.kind).toBe(CUP.contA);
    expect(stateProblems(g)).toEqual([]);
  });
});

describe('küçük dünya (havuzsuz, hafif ülke yok)', () => {
  it('ön tur yerine doğrudan play-off; kurulum sağlam', () => {
    const g = createGame({ seed: 'on-tur-kucuk', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] });
    for (const cup of continental(g)) expect((cup.pre ?? []).length).toBe(0);
    expect(stateProblems(g)).toEqual([]);
  });
});
