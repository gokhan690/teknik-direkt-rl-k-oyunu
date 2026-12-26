/**
 * Ertelenen lig maçı (V4.1 / D9.4b): taşıma dizinin düzenini ve kimlik bağlarını korur; dinlenme kuralını bozan maç
 * uygun boş güne alınır ve bildirilir; eksik maç sayılır; tam sezonda hiçbir kulübün aynı gün iki maçı olmaz ve her maç
 * bir kez oynanır (gelir / ödül tek kez).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { stateProblems } from '../model/integrity';
import type { Fixture, GameState } from '../model/state';
import { nextFixtureOf } from '../player/stats';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { resolveStop } from '../testkit';
import { matchesInHand, relocateFixture, reviewRest } from './postpone';

const R = BALANCE.rest;

function orderOk(g: GameState): void {
  g.fixtures.forEach((f, i) => {
    expect(f.id).toBe(i);
    if (i > 0) expect(g.fixtures[i - 1]!.day).toBeLessThanOrEqual(f.day);
  });
}

/** Kupa turlarındaki her fikstür kimliği o kupanın fikstürünü gösterir. */
function cupRefsOk(g: GameState): void {
  for (const cup of g.cups) {
    const rounds = [...(cup.pre ?? []), ...(cup.qual ? [cup.qual] : []), ...cup.rounds];
    for (const r of rounds) {
      for (const id of r.fixtures) expect(g.fixtures[id]!.cup).toBe(cup.id);
      for (const t of r.ties) {
        if (t.fixture >= 0) expect(g.fixtures[t.fixture]!.cup).toBe(cup.id);
        if (t.second >= 0) expect(g.fixtures[t.second]!.cup).toBe(cup.id);
      }
    }
  }
}

function leagueOf(g: GameState, club: number): Fixture[] {
  return g.fixtures.filter((f) => f.cup < 0 && (f.home === club || f.away === club));
}

describe('fikstür taşıma', () => {
  it('ileri ve geri taşımada dizi güne göre sıralı, kimlik = sıra; kupa bağları ve bekleyen maç yeni kimliği gösterir', () => {
    const g = createGame({ seed: 'erteleme-tasima', managerName: 'Test Menajer', clubId: 0 });
    const before = g.fixtures.map((f) => `${f.comp}:${f.cup}:${f.home}:${f.away}:${f.day}`);
    const f = leagueOf(g, 3)[2]!;
    const key = `${f.comp}:${f.cup}:${f.home}:${f.away}`;
    const old = f.day;
    const moved = relocateFixture(g, f.id, old + 10);
    expect(moved.day).toBe(old + 10);
    expect(moved.orig).toBe(old);
    orderOk(g);
    cupRefsOk(g);
    expect(stateProblems(g)).toEqual([]);
    // Geri taşıma: asıl gün ilk erteleme günü olarak kalır.
    relocateFixture(g, moved.id, old + 4);
    expect(moved.orig).toBe(old);
    orderOk(g);
    cupRefsOk(g);
    // Fikstür kümesi değişmedi: yalnızca bir maçın günü.
    const after = g.fixtures.map((x) => `${x.comp}:${x.cup}:${x.home}:${x.away}:${x.day}`);
    expect(after.length).toBe(before.length);
    expect(after.filter((s) => !before.includes(s))).toEqual([`${key}:${old + 4}`]);
  });

  it('eksik maç: asıl günü geçen, oynanmamış ertelenmiş maç iki kulüpte de sayılır', () => {
    const g = createGame({ seed: 'erteleme-eksik', managerName: 'Test Menajer', clubId: 0 });
    const f = leagueOf(g, 4)[1]!;
    const old = f.day;
    relocateFixture(g, f.id, old + 9);
    g.today = old - 1;
    expect(matchesInHand(g, f.home, f.comp)).toBe(0);
    g.today = old + 1;
    expect(matchesInHand(g, f.home, f.comp)).toBe(1);
    expect(matchesInHand(g, f.away, f.comp)).toBe(1);
    const other = g.clubs.find((c) => c.comp === f.comp && c.id !== f.home && c.id !== f.away)!;
    expect(matchesInHand(g, other.id, f.comp)).toBe(0);
    // Yapay zekânın rotasyonu sıradaki maçı gerçek gününden okur.
    for (const x of g.fixtures) if ((x.home === f.home || x.away === f.home) && x !== f && x.day < f.day) x.played = true;
    expect(nextFixtureOf(g, f.home)).toBe(f);
    expect(nextFixtureOf(g, f.home)!.day).toBe(old + 9);
  });
});

describe('dinlenme kuralı: erteleme', () => {
  it('iki maçı arasında minGap gün olmayan kulübün lig maçı uygun boş güne alınır; kullanıcıya gelen kutusu kaydı gider', () => {
    const g = createGame({ seed: 'erteleme-kural', managerName: 'Test Menajer', clubId: 0 });
    const mine = leagueOf(g, 0);
    const [a, b] = [mine[0]!, mine[1]!];
    // İkinci maç birincinin ertesi gününe çekilir: kural bozulur.
    g.today = a.day - 3;
    relocateFixture(g, b.id, a.day + 1);
    delete b.orig;
    const inbox = g.inbox.length;
    const moved = reviewRest(g);
    expect(moved).toBeGreaterThan(0);
    orderOk(g);
    cupRefsOk(g);
    expect(stateProblems(g)).toEqual([]);
    const shifted = g.fixtures.filter((f) => f.orig !== undefined);
    expect(shifted.length).toBe(moved);
    for (const f of shifted) {
      expect(f.day).toBeGreaterThan(f.orig!);
      expect(f.day - f.orig!).toBeLessThanOrEqual(R.maxShift);
    }
    // Taşınan maçların kulüplerinde, pencerede iki maç arası en az minGap gün.
    const clubs = new Set(shifted.flatMap((f) => [f.home, f.away]));
    for (const club of clubs) {
      const days = g.fixtures.filter((f) => (f.home === club || f.away === club) && f.day >= g.today + 2 && f.day <= g.today + R.horizon).map((f) => f.day);
      for (let i = 1; i < days.length; i++) expect(days[i]! - days[i - 1]!).toBeGreaterThanOrEqual(R.minGap);
    }
    const items = g.inbox.slice(inbox).filter((i) => i.key === 'inbox.leaguePostponed' || i.key === 'inbox.leaguePostponedOpp');
    expect(items.length).toBeGreaterThan(0);
    for (const k of ['oldDay', 'oldMonth', 'oldYear', 'newDay', 'newMonth', 'newYear', 'comp', 'opp']) expect(items[0]!.params).toHaveProperty(k);
    // Kural artık bozulmadığından ikinci tarama bir şey taşımaz (belirlenimci, kendini tekrar etmez).
    expect(reviewRest(g)).toBe(0);
  });

  it('üç günlük boşluk hiç yoksa: iki gün üst üste oynayacak kulübün maçı iki gün arayla alınır, iki gün arası olan yerinde kalır', () => {
    const leagueAndCup = (g: GameState, club: number) => g.fixtures.filter((f) => f.home === club || f.away === club).map((f) => f.day);
    /** Kulüp 0: lig maçı `day`, kupa maçı `day + cupGap`, sonra her dört günde bir lig maçı (üç gün arayla boş gün kalmaz). */
    const crowded = (cupGap: number, slot?: number) => {
      const g = createGame({ seed: 'erteleme-ustuste', managerName: 'Test Menajer', clubId: 0 });
      const mine = leagueOf(g, 0);
      const day = g.today + 10;
      const at = (f: Fixture, d: number, cup = -1): Fixture => ({ ...f, day: d, cup });
      const list = [at(mine[0]!, day), at(mine[1]!, day + cupGap, 0)];
      for (let i = 0; i < 7; i++) list.push(at(mine[2 + i]!, day + 5 + 4 * i));
      list.push(at(mine[9]!, day + 60));
      const cup = g.cups.findIndex((c) => c.clubs.includes(0));
      if (slot !== undefined) list.push({ ...at(mine[10]!, day + slot, cup), home: -1, away: -1 });
      g.fixtures = list.sort((x, y) => x.day - y.day).map((f, id) => ({ ...f, id }));
      const opp = [mine[0]!.home, mine[0]!.away];
      reviewRest(g);
      orderOk(g);
      const first = g.fixtures.find((f) => f.cup < 0 && f.home === opp[0] && f.away === opp[1])!;
      const days = leagueAndCup(g, 0);
      return { shift: first.day - day, least: Math.min(...days.slice(1).map((d, i) => d - days[i]!)) };
    };
    expect(crowded(1)).toEqual({ shift: 3, least: 2 });
    // Kurası çekilmemiş kupa turunun bir gün öncesine de konmaz: sıradaki uygun gün.
    expect(crowded(1, 4)).toEqual({ shift: 7, least: 2 });
    expect(crowded(2)).toEqual({ shift: 0, least: 2 });
  });

  it('bugünün ve yarının maçına dokunulmaz', () => {
    const g = createGame({ seed: 'erteleme-yakin', managerName: 'Test Menajer', clubId: 0 });
    const mine = leagueOf(g, 0);
    const [a, b] = [mine[0]!, mine[1]!];
    relocateFixture(g, b.id, a.day + 1);
    delete b.orig;
    g.today = a.day;
    reviewRest(g);
    // a bugün, b yarın: ikisi de yerinde.
    expect(a.day).toBe(g.today);
    expect(b.day).toBe(g.today + 1);
    expect(a.orig).toBeUndefined();
    expect(b.orig).toBeUndefined();
  });
});

describe('tam sezon, havuzlu dünya', () => {
  it('hiçbir kulübün aynı gün iki maçı yok; her lig maçı bir kez oynanır, tablo maç sayısı fikstürle eşit', () => {
    const g = createGame({ seed: 'erteleme-sezon', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5], light: true });
    const season = g.season;
    let guard = 0;
    while (g.season === season && guard++ < 200) {
      const result = advance(g, { maxDays: 7 });
      if (result.stop === 'seasonEnd') break;
      resolveStop(g, result.stop);
    }
    expect(g.pending?.kind).toBe('seasonEnd');
    const seen = new Set<string>();
    let twice = 0;
    for (const f of g.fixtures) {
      for (const club of [f.home, f.away]) {
        if (club < 0) continue;
        const key = `${f.day}:${club}`;
        if (seen.has(key)) twice++;
        seen.add(key);
      }
    }
    expect(twice).toBe(0);
    // Her lig maçı oynandı; tablodaki maç sayısı kulübün fikstür sayısına eşit (ertelenen maç bir kez sayılır).
    for (const comp of g.comps) {
      const fixtures = g.fixtures.filter((f) => f.comp === comp.id && f.cup < 0);
      if (fixtures.length === 0) continue;
      expect(fixtures.every((f) => f.played)).toBe(true);
      for (const row of comp.table) {
        const n = fixtures.filter((f) => f.home === row.club || f.away === row.club).length;
        expect(row.p).toBe(n);
      }
    }
    for (const comp of g.comps) expect(matchesInHand(g, comp.table[0]?.club ?? 0, comp.id)).toBe(0);
    const postponed = g.fixtures.filter((f) => f.orig !== undefined);
    for (const f of postponed) expect(f.day).toBeGreaterThan(f.orig!);
    expect(stateProblems(g)).toEqual([]);
    // Ertelemeler gerçekten oldu (kupa haftasından sonraki lig maçları).
    expect(postponed.length).toBeGreaterThan(0);
  }, 600_000);
});
