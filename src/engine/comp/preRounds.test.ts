/**
 * Kıta kupası ön eleme turları (V4.1 / D9.2; üçüncü tur Paket 4): üst ve orta kupada play-off'tan önce üç tur oynanır.
 * Güçlü ülkenin kulübü sonraki turdan girer; elenen, resmî düzendeki yerden bir alt kupaya geçer. Play-off kurası ön
 * turlar (ve üstten düşecekler) belli olunca çekilir; ön eleme primi bir kez ödenir.
 */
import { describe, expect, it } from 'vitest';
import { toYmd } from '../core/gameDate';
import { stateProblems } from '../model/integrity';
import type { Cup, CupTie, Fixture, GameState } from '../model/state';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { acknowledgeSeasonEnd } from '../sim/userMatch';
import { resolveStop } from '../testkit';
import { applyCupResult, buildCups, CUP, isContinental, nationRanking } from './cup';

const continental = (g: GameState): Cup[] => g.cups.filter(isContinental).sort((a, b) => a.kind - b.kind);
const loser = (t: CupTie): number => (t.winner === t.home ? t.away : t.home);
const md = (day: number): string => `${toYmd(day).month}/${toYmd(day).day}`;

function playUntil(g: GameState, done: () => boolean, maxWeeks: number): void {
  const deadline = g.today + maxWeeks * 7;
  while (g.today < deadline && !done()) {
    const result = advance(g, { maxDays: 1 });
    if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(g);
    else resolveStop(g, result.stop);
  }
}

describe('havuzlu dünya: ön eleme turları', () => {
  const g = createGame({ seed: 'on-tur', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5], light: true });
  const [top, mid, low] = continental(g);
  const rank = (club: number): number => nationRanking(g).indexOf(g.clubs[club]!.nation) + 1;
  const turkish = (list: readonly number[]): number[] => list.filter((id) => g.clubs[id]!.nation === 0);

  it('kuruluş: günler 2026/27 takvimi; ilk turların kurası çekilmiş, öbürleri bekliyor', () => {
    expect(top!.pre!.map((r) => [r.path ?? r.size, r.size])).toEqual([[2, 2], [4, 6], [6, 10]]);
    expect(mid!.pre!.map((r) => r.size)).toEqual([2, 5, 13]);
    expect(low!.pre ?? []).toEqual([]);
    expect(top!.pre!.map((r) => md(r.day))).toEqual(['7/7', '7/21', '8/4']);
    expect(mid!.pre!.map((r) => md(r.day))).toEqual(['7/9', '7/23', '8/6']);
    expect([top!, mid!, low!].map((c) => md(c.qual!.day))).toEqual(['8/18', '8/20', '8/20']);
    expect(top!.pre![0]!.ties).toHaveLength(2);
    expect(mid!.pre![0]!.ties).toHaveLength(2);
    for (const r of [top!.pre![1]!, top!.pre![2]!, mid!.pre![1]!, mid!.pre![2]!, top!.qual!, mid!.qual!, low!.qual!]) expect(r.ties).toEqual([]);
    expect(stateProblems(g)).toEqual([]);
  });

  it('Türk kulüpleri de ön turda: üst kupada lig ikincisi ikinci turdan, orta kupada lig üçüncüsü üçüncü turdan girer', () => {
    expect(rank(turkish(top!.clubs)[0]!)).toBe(10);
    expect(turkish(top!.pre![1]!.enter)).toHaveLength(1);
    expect(turkish(mid!.pre!.flatMap((r) => r.enter))).toHaveLength(1);
    expect(turkish(mid!.pre![2]!.enter)).toHaveLength(1);
    expect(turkish([...top!.clubs, ...mid!.clubs, ...low!.clubs])).toHaveLength(5);
    // Şampiyonlar yolunda zayıf ülke daha erken girer.
    const enter = top!.pre!.map((r) => r.enter.filter((id) => top!.champs!.includes(id)).map(rank));
    expect(Math.min(...enter[0]!)).toBeGreaterThan(Math.max(...enter[1]!));
    expect(Math.min(...enter[1]!)).toBeGreaterThan(Math.max(...enter[2]!));
  });

  it('turlar oynanır: kimse bay geçmez, yollar karışmaz, elenen planlanan kupaya ve tura geçer', () => {
    playUntil(g, () => low!.qual!.ties.length > 0, 12);
    for (const cup of [top!, mid!]) {
      cup.pre!.forEach((round, j) => {
        expect(round.ties).toHaveLength(round.size);
        const players = round.ties.flatMap((t) => [t.home, t.away]);
        const before = j > 0 ? cup.pre![j - 1]!.ties.map((t) => t.winner) : [];
        expect([...players].sort((a, b) => a - b)).toEqual([...round.enter, ...before].sort((a, b) => a - b));
        for (const t of round.ties) expect(t.winner).toBeGreaterThanOrEqual(0);
      });
    }
    top!.pre!.forEach((round) => {
      const own = round.path ?? round.size;
      round.ties.forEach((t, i) => expect([t.home, t.away].filter((id) => top!.champs!.includes(id))).toHaveLength(i < own ? 2 : 0));
    });
    // Üst kupa 1. tur → alt kupanın play-off'u; 2. tur → orta kupanın 3. turu; 3. tur → play-off / lig aşaması.
    const [q1, q2, q3] = top!.pre!;
    const po = (cup: Cup): Set<number> => new Set(cup.qual!.ties.flatMap((t) => [t.home, t.away]));
    for (const t of q1!.ties) expect(po(low!).has(loser(t))).toBe(true);
    for (const t of q2!.ties) expect(mid!.pre![2]!.enter).toContain(loser(t));
    q3!.ties.forEach((t, i) => {
      expect(mid!.clubs).toContain(loser(t));
      expect(po(mid!).has(loser(t))).toBe(i < q3!.path!);
    });
    for (const r of mid!.pre!) for (const t of r.ties) expect(po(low!).has(loser(t))).toBe(true);
    // Play-off: üst kupada 6 + 4 üçüncü tur kazananı ve bekleyen 4 şampiyon; beş eşleşme şampiyonlar yolunda.
    expect(top!.qual!.ties).toHaveLength(7);
    for (const t of q3!.ties) expect(po(top!).has(t.winner)).toBe(true);
    expect(top!.qual!.ties.filter((t) => top!.champs!.includes(t.home) && top!.champs!.includes(t.away))).toHaveLength(5);
    expect(mid!.qual!.ties).toHaveLength(12);
    expect(low!.qual!.ties).toHaveLength(24);
    expect(stateProblems(g)).toEqual([]);
  });

  it('lig aşamaları 36\'şar; bir kulüp tek lig aşamasında; ön tur maçlarının hepsi oynanmış', () => {
    playUntil(g, () => continental(g).every((c) => (c.groups[0]?.clubs.length ?? 0) > 0), 12);
    const phases = continental(g).map((c) => c.groups[0]!.clubs);
    expect(phases.map((p) => p.length)).toEqual([36, 36, 36]);
    const all = phases.flat();
    expect(new Set(all).size).toBe(all.length);
    // Üst kupada lig yolunun üçüncü turunda elenen doğrudan orta kupanın lig aşamasındadır.
    top!.pre![2]!.ties.forEach((t, i) => i >= top!.pre![2]!.path! && expect(phases[1]).toContain(loser(t)));
    for (const cup of continental(g)) for (const r of cup.pre ?? []) for (const id of r.fixtures) expect(g.fixtures[id]!.played).toBe(true);
    expect(stateProblems(g)).toEqual([]);
  });

  it('bir kulübün iki resmî maçı arasında en az üç gün vardır (süper kupa, ön turlar ve play-off dahil)', () => {
    const last = continental(g).reduce((n, c) => Math.max(n, c.qual!.day + 9), 0);
    const days = new Map<number, number[]>();
    for (const f of [...g.fixtures].sort((a, b) => a.day - b.day)) {
      if (f.home < 0 || f.day > last) continue;
      for (const id of [f.home, f.away]) days.set(id, [...(days.get(id) ?? []), f.day]);
    }
    const close: string[] = [];
    for (const [club, list] of days) for (let i = 1; i < list.length; i++) if (list[i]! - list[i - 1]! < 3) close.push(`${g.clubs[club]!.name}: ${md(list[i - 1]!)} – ${md(list[i]!)}`);
    expect(close).toEqual([]);
  });
});

describe('süper kupa günü', () => {
  it('kulüplerden biri o hafta üçüncü ön eleme turunu oynayabilecekse önceki hafta sonuna alınır, yoksa sezon öncesinin son çarşambası', () => {
    const g = createGame({ seed: 'super-gun', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5], light: true });
    const superCup = (): Cup => g.cups.find((c) => c.kind === CUP.super && c.nation === 0)!;
    const rebuild = (winner: number): string => {
      g.world.prev.find((p) => p.nation === 0)!.cup = winner;
      buildCups(g, undefined);
      return md(superCup().rounds[0]!.day);
    };
    const order = g.world.prev.find((p) => p.nation === 0)!.order;
    const pre = (kind: number): number[] => continental(g).find((c) => c.kind === kind)!.pre!.flatMap((r) => r.enter);
    // Kupayı başka bir kulüp aldı: iki kulüp de doğrudan lig aşamasında, gün değişmez.
    expect(superCup().clubs.some((id) => [...pre(CUP.contA), ...pre(CUP.contB)].includes(id))).toBe(false);
    expect(md(superCup().rounds[0]!.day)).toBe('8/5');
    // Çifte kupa: rakip lig ikincisidir, üst kupanın ikinci turundan başlar (üçüncü tur ya salı ya perşembe).
    expect(rebuild(order[0]!)).toBe('8/1');
    expect(superCup().clubs).toContain(order[1]);
    expect(pre(CUP.contA)).toContain(order[1]);
  });
});

describe('küçük dünya (havuzsuz, hafif ülke yok)', () => {
  it('ön tur yerine doğrudan play-off; kurulum sağlam', () => {
    const g = createGame({ seed: 'on-tur-kucuk', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] });
    for (const cup of continental(g)) expect((cup.pre ?? []).length).toBe(0);
    expect(stateProblems(g)).toEqual([]);
  });
});

describe('şema 24 ve öncesinde kurulmuş kupa süren sezonda eski düzeniyle biter', () => {
  /** Eski düzen: üst kupada iki ön tur (2 + 1 eşleşme), alt kupanın play-off'u onların kaybedenlerini (`late`) bekler. */
  function oldCups(late: number) {
    const g = createGame({ seed: 'eski-kupa', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] });
    const [a, b, c] = continental(g);
    g.fixtures = [];
    const fixture = (cup: Cup, round: number): number => {
      const f: Fixture = { id: g.fixtures.length, comp: -1, cup: cup.id, round, day: g.today, home: -1, away: -1, played: false, hg: 0, ag: 0, att: 0, goals: [] };
      g.fixtures.push(f);
      return f.id;
    };
    const slots = (cup: Cup, round: number, ties: number): number[] => Array.from({ length: ties * 2 }, () => fixture(cup, round));
    const ids = g.clubs.filter((x) => x.nation !== 0).map((x) => x.id);
    const take = (n: number): number[] => ids.splice(0, n);
    const wait = take(1);
    const enter = take(4);
    a!.clubs = [...take(8), ...wait, ...enter];
    a!.groups = [];
    a!.pre = [
      { day: g.today, legs: 2, fixtures: slots(a!, -1, 2), ties: [], enter, size: 2 },
      { day: g.today, legs: 2, fixtures: slots(a!, -2, 1), ties: [], enter: [], size: 1 },
    ];
    a!.qual = { day: g.today, legs: 2, fixtures: slots(a!, 0, 1), ties: [] };
    a!.wait = wait;
    a!.champs = [];
    b!.clubs = take(8);
    b!.qual = null;
    b!.groups = [];
    const own = take(4 - late);
    c!.clubs = [...take(6), ...own];
    c!.groups = [];
    c!.qual = { day: g.today, legs: 2, fixtures: slots(c!, 0, 2), ties: [] };
    c!.wait = [...own];
    c!.champs = [];
    c!.late = late;
    // İlk turun kurası çekilmiş kayıt gibi: eşleşmeler ve fikstürler dolu.
    const r = a!.pre[0]!;
    [[enter[0]!, enter[1]!], [enter[2]!, enter[3]!]].forEach(([home, away], i) => {
      const first = g.fixtures[r.fixtures[i]!]!;
      const second = g.fixtures[r.fixtures[2 + i]!]!;
      Object.assign(first, { home, away });
      Object.assign(second, { home: away, away: home });
      r.ties.push({ home: home!, away: away!, winner: -1, fixture: first.id, second: second.id, pens: [], extra: [], memo: [] });
    });
    const play = (list: readonly number[]): void => {
      for (const id of list) {
        const f = g.fixtures[id]!;
        const tie = [...a!.pre!.flatMap((x) => x.ties)].find((t) => t.fixture === id || t.second === id)!;
        Object.assign(f, { played: true, hg: f.home === tie.home ? 1 : 0, ag: f.away === tie.home ? 1 : 0 });
        applyCupResult(g, f);
      }
    };
    return { g, a: a!, b: b!, c: c!, own, play };
  }

  it('ön turların bütün kaybedenleri son tur bitince alt kupanın play-off\'una düşer', () => {
    const { a, b, c, own, play } = oldCups(3);
    play(a.pre![0]!.fixtures);
    expect(a.pre![1]!.ties).toHaveLength(1);
    // Kaybedenler ilk turdan sonra henüz düşmez; alt kupa bekler.
    expect(c.qual!.ties).toEqual([]);
    play(a.pre![1]!.fixtures);
    expect(a.qual!.ties).toHaveLength(1);
    const out = a.pre!.flatMap((r) => r.ties.map(loser));
    expect(out).toHaveLength(3);
    expect(c.qual!.ties.flatMap((t) => [t.home, t.away]).sort((x, y) => x - y)).toEqual([...own, ...out].sort((x, y) => x - y));
    for (const id of out) expect(b.clubs).not.toContain(id);
  });

  it('yer azsa itibarı yüksek olanlar düşer, kalan elenir', () => {
    const { g, a, c, own, play } = oldCups(2);
    play(a.pre![0]!.fixtures);
    play(a.pre![1]!.fixtures);
    const out = a.pre!.flatMap((r) => r.ties.map(loser)).sort((x, y) => g.clubs[y]!.rep - g.clubs[x]!.rep || x - y);
    expect(c.qual!.ties.flatMap((t) => [t.home, t.away]).sort((x, y) => x - y)).toEqual([...own, ...out.slice(0, 2)].sort((x, y) => x - y));
    expect(c.clubs).not.toContain(out[2]);
  });
});
