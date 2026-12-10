import { describe, expect, it } from 'vitest';
import { weekdayOf } from '../core/gameDate';
import { stateProblems } from '../model/integrity';
import { runQuery } from '../sim/queries';
import { newGame, newWorldGame, playUntilSeason } from '../testkit';
import { continentalEntrants, CUP, knockoutPlan, nationRanking, shootout } from './cup';

describe('eleme planı', () => {
  it('ikinin kuvveti olmayan sayıda ön eleme oynanır', () => {
    expect(knockoutPlan(36)).toEqual([4, 16, 8, 4, 2, 1]);
    expect(knockoutPlan(32)).toEqual([16, 8, 4, 2, 1]);
    expect(knockoutPlan(8)).toEqual([4, 2, 1]);
    expect(knockoutPlan(6)).toEqual([2, 2, 1]);
    expect(knockoutPlan(2)).toEqual([1]);
    expect(knockoutPlan(1)).toEqual([]);
  });
});

describe('ulusal kupa ve süper kupa', () => {
  it('sezon başında kurulur: ön eleme kurası çekilmiş, sonraki turlar yer tutucu', () => {
    const g = newGame('kupa');
    const national = g.cups.find((c) => c.kind === CUP.national)!;
    const sup = g.cups.find((c) => c.kind === CUP.super)!;
    expect(g.cups).toHaveLength(2);
    expect(national.clubs).toHaveLength(36);
    expect(national.byes).toHaveLength(28);
    expect(national.rounds.map((r) => r.fixtures.length)).toEqual([4, 16, 8, 4, 2, 1]);
    expect(national.rounds[0]!.ties).toHaveLength(4);
    expect(national.rounds[1]!.ties).toHaveLength(0);
    // Ön elemeyi en düşük itibarlı sekiz kulüp oynar.
    const prelim = national.rounds[0]!.ties.flatMap((t) => [t.home, t.away]);
    const weakest = [...g.clubs].sort((a, b) => a.rep - b.rep || b.id - a.id).slice(0, 8).map((c) => c.id);
    expect([...prelim].sort((a, b) => a - b)).toEqual(weakest.sort((a, b) => a - b));
    expect(sup.clubs).toHaveLength(2);
    expect(sup.rounds[0]!.ties).toHaveLength(1);
    // Kupa maçları hafta içi oynanır; hiçbir kulüp aynı gün iki maça çıkmaz.
    const busy = new Set<string>();
    for (const f of g.fixtures) {
      if (f.cup >= 0) expect([1, 2, 3]).toContain(weekdayOf(f.day));
      if (f.home < 0) continue;
      for (const club of [f.home, f.away]) {
        expect(busy.has(`${club}:${f.day}`)).toBe(false);
        busy.add(`${club}:${f.day}`);
      }
    }
    expect(stateProblems(g)).toEqual([]);
  });

  it('bir sezon oynanır: her turda doğru sayıda eşleşme, şampiyon arşive yazılır', () => {
    const g = newGame('kupa-sezon', 3);
    playUntilSeason(g, 2027);
    const archive = g.archive[0]!;
    const national = archive.cups.find((c) => c.kind === CUP.national)!;
    const sup = archive.cups.find((c) => c.kind === CUP.super)!;
    expect(national.winner).toBeGreaterThanOrEqual(0);
    expect(national.runnerUp).not.toBe(national.winner);
    expect(sup.winner).toBeGreaterThanOrEqual(0);
    expect(stateProblems(g)).toEqual([]);
    // Yeni sezonun süper kupası: lig şampiyonu ile kupa şampiyonu (aynıysa lig ikincisi).
    const order = archive.comps[0]!.order;
    const next = g.cups.find((c) => c.kind === CUP.super)!;
    const rival = national.winner === order[0] ? order[1]! : national.winner;
    expect([...next.clubs].sort((a, b) => a - b)).toEqual([order[0]!, rival].sort((a, b) => a - b));
    // Kullanıcıya kura ve sonuç bildirimi gelmiştir.
    expect(g.inbox.some((i) => i.key === 'inbox.cupDraw')).toBe(true);
  }, 120000);

  it('eleme maçı berabere biterse penaltılar kazananı belirler (belirlenimci)', () => {
    const g = newGame('penalti');
    const tie = g.cups.find((c) => c.kind === CUP.super)!.rounds[0]!.ties[0]!;
    const fixture = g.fixtures[tie.fixture]!;
    const [h, a] = shootout(g, fixture);
    expect(h).not.toBe(a);
    expect(Math.max(h, a)).toBeGreaterThanOrEqual(3);
    expect(shootout(g, fixture)).toEqual([h, a]);
  });

  it('kupa görünümü: turlar, eşleşmeler ve fikstür etiketi', () => {
    const g = newGame('kupa-gorunum');
    const cups = runQuery(g, 'cups');
    expect(cups.map((c) => c.kind)).toEqual([CUP.national, CUP.super]);
    const view = runQuery(g, 'cup', { id: cups[0]!.id });
    expect(view.rounds.map((r) => r.left)).toEqual([-1, 16, 8, 4, 2, 1]);
    expect(view.rounds[0]!.ties).toHaveLength(4);
    expect(view.groups).toEqual([]);
    const fixture = g.fixtures.find((f) => f.cup === cups[1]!.id)!;
    const club = runQuery(g, 'fixtures', { clubId: fixture.home });
    const row = club.list.find((f) => f.id === fixture.id)!;
    expect(row.cup).toMatchObject({ kind: CUP.super, left: 1, pens: [] });
    expect(row.comp).toBe('');
  });
});

describe('kıta kupaları', () => {
  it('dört ülkeden azsa kurulmaz', () => {
    const g = newWorldGame('kita-yok', 0, [0, 1, 2]);
    expect(g.cups.filter((c) => c.nation < 0)).toEqual([]);
    expect(continentalEntrants(g, undefined)).toEqual([[], []]);
  });

  it('katılım katsayı sırasına göredir; gruplar ve yer tutucular kurulur', () => {
    const g = newWorldGame('kita', 0, [0, 1, 2, 3, 4, 5]);
    const ranking = nationRanking(g);
    expect(ranking).toHaveLength(6);
    const [upper, lower] = continentalEntrants(g, undefined);
    expect(upper).toHaveLength(16);
    expect(lower).toHaveLength(16);
    expect(new Set([...upper, ...lower]).size).toBe(32);
    // İlk dört ülke üçer, son iki ülke ikişer kulüp gönderir.
    const count = (list: number[], nation: number) => list.filter((id) => g.clubs[id]!.nation === nation).length;
    expect(ranking.map((n) => count(upper, n))).toEqual([3, 3, 3, 3, 2, 2]);
    // Görünüm: ülke sıralaması yalnızca kıta kupalarında gelir.
    const cont = g.cups.find((c) => c.kind === CUP.contA)!;
    expect(runQuery(g, 'cup', { id: cont.id }).ranking.map((r) => r.nation)).toEqual(ranking);
    expect(runQuery(g, 'cup', { id: g.cups.find((c) => c.kind === CUP.national)!.id }).ranking).toEqual([]);
    for (const kind of [CUP.contA, CUP.contB]) {
      const cup = g.cups.find((c) => c.kind === kind)!;
      expect(cup.groups).toHaveLength(4);
      for (const group of cup.groups) expect(group.clubs).toHaveLength(4);
      expect(cup.rounds.map((r) => r.fixtures.length)).toEqual([4, 2, 1]);
      expect(cup.rounds[0]!.ties).toEqual([]);
      const games = g.fixtures.filter((f) => f.cup === cup.id && f.round <= cup.groupRounds);
      expect(games).toHaveLength(4 * 12);
      for (const club of cup.clubs) expect(games.filter((f) => f.home === club || f.away === club)).toHaveLength(6);
    }
    expect(stateProblems(g)).toEqual([]);
  });

  it('bir sezon oynanır: gruplardan sekiz takım çıkar, şampiyon belli olur, katsayılar güncellenir', () => {
    const g = newWorldGame('kita-sezon', 0, [0, 1, 2, 3, 4, 5]);
    const before = g.nations.map((n) => n.coef.length);
    playUntilSeason(g, 2027);
    const archive = g.archive[0]!;
    for (const kind of [CUP.contA, CUP.contB]) {
      const summary = archive.cups.find((c) => c.kind === kind)!;
      expect(summary.nation).toBe(-1);
      expect(summary.winner).toBeGreaterThanOrEqual(0);
    }
    expect(archive.cups.filter((c) => c.kind === CUP.national)).toHaveLength(6);
    // Katsayı yalnızca kulübü olan (ligi bulunan) ülkelerde güncellenir.
    g.nations.forEach((n, i) => expect(n.coef.length).toBe(before[i]! + (i < 6 ? 1 : 0)));
    expect(stateProblems(g)).toEqual([]);
    // Yeni sezonda ulusal kupayı kazanan kıta kupalarından birindedir.
    const entrants = new Set(g.cups.filter((c) => c.nation < 0).flatMap((c) => c.clubs));
    for (const summary of archive.cups) if (summary.kind === CUP.national) expect(entrants.has(summary.winner)).toBe(true);
  }, 240000);
});
