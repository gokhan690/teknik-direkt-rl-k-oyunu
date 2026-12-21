import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { leagueSeasonRules, validatePack, type PackLeague } from '../datapack/schema';
import { stateProblems } from '../model/integrity';
import type { Competition, Fixture, GameState, LeagueRules, TableRow } from '../model/state';
import { START_YEAR } from '../sim/newGame';
import { runQuery } from '../sim/queries';
import { newGame, newWorldGame, play, playUntilSeason } from '../testkit';
import { squadOf } from '../world/lookup';
import { CUP, playoffCupOf } from './cup';
import { leagueRules } from './rules';
import { applyHeadToHead, applyResult, compareRows, createTable } from './table';

const base: LeagueRules = { pointsWin: 3, pointsDraw: 1, promoted: 0, relegated: 0, subs: 5, bench: 9, yellowLimit: 4, h2h: true, playoff: 0, cards: { redBan: [1, 2], carryRed: true, wipeAfterTies: 0, wipeAfterQual: false } };

function fixture(id: number, home: number, away: number, hg: number, ag: number): Fixture {
  return { id, comp: 0, cup: -1, round: 1, day: id, home, away, played: true, hg, ag, att: 0, goals: [] };
}

/** Maçları sırayla tabloya işler (her maçtan sonra ikili averaj uygulanır); oynanan fikstürleri döndürür. */
function playAll(table: TableRow[], rules: LeagueRules, results: [number, number, number, number][]): Fixture[] {
  const fixtures: Fixture[] = [];
  results.forEach(([home, away, hg, ag], i) => {
    fixtures.push(fixture(i, home, away, hg, ag));
    applyResult(table, rules, home, away, hg, ag);
    applyHeadToHead(table, rules, fixtures, 0);
  });
  return fixtures;
}

describe('ikili averaj', () => {
  // 1 ve 2 puanda eşit; genel averajda 1 önde, aralarındaki maçlarda 2 önde.
  const results: [number, number, number, number][] = [
    [1, 2, 0, 1], [3, 4, 0, 0], [1, 3, 5, 0], [2, 4, 1, 0], [1, 4, 3, 0], [2, 3, 1, 0],
    [2, 1, 1, 1], [4, 3, 0, 0], [3, 1, 0, 2], [4, 2, 2, 0], [4, 1, 1, 0], [3, 2, 1, 0],
  ];

  it('aralarındaki maçlar bitince puanı eşit iki kulübü aralarındaki sonuç ayırır', () => {
    const table = createTable([1, 2, 3, 4]);
    playAll(table, base, results);
    const one = table.find((r) => r.club === 1)!;
    const two = table.find((r) => r.club === 2)!;
    expect([one.pts, two.pts]).toEqual([10, 10]);
    // Genel averajda 1 açık ara önde; yine de aralarındaki maçlarda 4 puan toplayan 2 üsttedir.
    expect(one.gf - one.ga).toBeGreaterThan(two.gf - two.ga);
    expect(table.map((r) => r.club).indexOf(2)).toBeLessThan(table.map((r) => r.club).indexOf(1));
  });

  it('kural genel averajsa sıra değişmez', () => {
    const table = createTable([1, 2, 3, 4]);
    playAll(table, { ...base, h2h: false }, results);
    expect(table.map((r) => r.club).indexOf(1)).toBeLessThan(table.map((r) => r.club).indexOf(2));
    expect([...table].sort(compareRows)).toEqual(table);
  });

  it('aralarındaki iki maç da oynanmadan genel averaj geçerlidir', () => {
    const table = createTable([1, 2, 3, 4]);
    // Rövanş (2–1) oynanmadan önce durulur: 1 ve 2 eşit puanda olsa bile ikili averaj henüz işlemez.
    const first = results.filter(([home, away]) => !(home === 2 && away === 1));
    playAll(table, base, first);
    expect([...table].sort(compareRows)).toEqual(table);
  });

  it('üç kulüp eşitse aralarındaki maçlardan küçük bir puan durumu kurulur', () => {
    // 1, 2, 3 sekizer puanda. Aralarındaki maçlar: 1 → 8 puan, 2 → 5 puan, 3 → 2 puan; genel averaj ise 3'ten yanadır.
    const three: [number, number, number, number][] = [
      [1, 2, 1, 0], [2, 1, 1, 1], [1, 3, 1, 0], [3, 1, 0, 0], [2, 3, 1, 0], [3, 2, 1, 1],
      [4, 1, 3, 0], [1, 4, 0, 1], [2, 4, 1, 0], [4, 2, 1, 0], [3, 4, 6, 0], [4, 3, 0, 5],
    ];
    const table = createTable([1, 2, 3, 4]);
    const fixtures = playAll(table, base, three);
    const pts = (club: number) => table.find((r) => r.club === club)!.pts;
    // Kurgu: üçü de aynı puanda olmalı (değilse test verisi bozulmuştur).
    expect([pts(1), pts(2), pts(3)]).toEqual([8, 8, 8]);
    const mini = new Map<number, number>();
    for (const f of fixtures) {
      if (f.home === 4 || f.away === 4) continue;
      mini.set(f.home, (mini.get(f.home) ?? 0) + (f.hg > f.ag ? 3 : f.hg === f.ag ? 1 : 0));
      mini.set(f.away, (mini.get(f.away) ?? 0) + (f.ag > f.hg ? 3 : f.hg === f.ag ? 1 : 0));
    }
    const order = table.map((r) => r.club).filter((c) => c !== 4);
    expect(order).toEqual([...order].sort((a, b) => mini.get(b)! - mini.get(a)!));
    expect(order).toEqual([1, 2, 3]);
    // Genel averaja göre sıralansaydı 3 en üstte olurdu; ikili averajda en altta.
    expect([...table].sort(compareRows).map((r) => r.club).filter((c) => c !== 4)[0]).toBe(3);
    expect(order[2]).toBe(3);
  });
});

describe('lig kuralları', () => {
  const league: PackLeague = { name: 'Deneme', short: 'DNM', clubs: 18, promoted: 3, relegated: 0, weekday: 6, repTop: 4000, repBottom: 3000, playoff: 4 };

  it('paketten çözülür; sezona göre değişiklikler başladığı sezondan itibaren geçerlidir', () => {
    const changing: PackLeague = { ...league, changes: [{ from: 2028, playoff: 0, h2h: true }, { from: 2030, yellowLimit: 5 }] };
    expect(leagueRules(changing, 2027)).toMatchObject({ promoted: 3, playoff: 4, h2h: false, yellowLimit: 4, subs: 5, bench: 9 });
    expect(leagueRules(changing, 2028)).toMatchObject({ playoff: 0, h2h: true, yellowLimit: 4 });
    expect(leagueRules(changing, 2031)).toMatchObject({ playoff: 0, h2h: true, yellowLimit: 5 });
    expect(leagueSeasonRules(league, 2026)).toEqual({ promoted: 3, relegated: 0, h2h: false, playoff: 4, relPlayoff: 0 });
  });

  it('paket doğrulaması tutarsız play-off ve sezon değişikliğini reddeder', () => {
    const withLeague = (patch: (tier2: Record<string, unknown>, tier1: Record<string, unknown>) => void): unknown => {
      const raw = JSON.parse(JSON.stringify(DEFAULT_PACK)) as { nations: { leagues: Record<string, unknown>[] }[] };
      patch(raw.nations[0]!.leagues[1]!, raw.nations[0]!.leagues[0]!);
      return raw;
    };
    expect(() => validatePack(withLeague(() => undefined))).not.toThrow();
    expect(() => validatePack(withLeague((l) => (l.playoff = 3)))).toThrow();
    // En üst ligde yükselme yoktur: play-off da olamaz.
    expect(() => validatePack(withLeague((_, top) => (top.playoff = 4)))).toThrow();
    // Yalnızca alt ligin çıkan sayısını değiştirmek üst ligin düşen sayısıyla çelişir.
    expect(() => validatePack(withLeague((l) => (l.changes = [{ from: 2028, promoted: 2 }])))).toThrow();
    expect(() => validatePack(withLeague((l, top) => {
      l.changes = [{ from: 2028, promoted: 2 }];
      top.changes = [{ from: 2028, relegated: 2 }];
    }))).not.toThrow();
    expect(() => validatePack(withLeague((l) => (l.changes = [{ from: 2028, h2h: false }, { from: 2027, h2h: true }])))).toThrow();
  });

  it('yerleşik pakette ülkeye göre ayrışır: ikili averaj ve yükselme play-off\'u', () => {
    const g = newWorldGame('lig-kurallari', 0, [0, 1, 2, 3, 4, 5]);
    const rules = (code: string, tier: number) => {
      const nation = g.nations.find((n) => n.code === code)!.id;
      return g.comps.find((c) => c.nation === nation && c.tier === tier)!.rules;
    };
    expect(['TUR', 'ESP', 'ITA'].map((c) => rules(c, 1).h2h)).toEqual([true, true, true]);
    expect(['ENG', 'GER', 'FRA'].map((c) => rules(c, 1).h2h)).toEqual([false, false, false]);
    expect(['TUR', 'ENG', 'ESP', 'ITA', 'GER', 'FRA'].map((c) => rules(c, 2).playoff)).toEqual([4, 4, 4, 4, 0, 0]);
    expect(['TUR', 'ENG'].map((c) => rules(c, 1).playoff)).toEqual([0, 0]);
    // Play-off kupaları en sonda kurulur ve lig bitene kadar boştur. Almanya ve Fransa'da (ligler) yükselme
    // play-off'u yerine düşme play-off'u vardır: tek eşleşme, çift maç.
    const playoffs = g.cups.filter((c) => c.kind === CUP.playoff);
    expect(playoffs.map((c) => g.nations[c.nation]!.code)).toEqual(['TUR', 'ENG', 'GER', 'ESP', 'ITA', 'FRA']);
    const relegation = (c: (typeof playoffs)[number]) => ['GER', 'FRA'].includes(g.nations[c.nation]!.code);
    expect(playoffs.filter((c) => !relegation(c)).every((c) => c.clubs.length === 0 && c.rounds.length === 2 && c.rounds.every((r) => r.legs === 1 && r.ties.length === 0))).toBe(true);
    expect(playoffs.filter(relegation).every((c) => c.clubs.length === 0 && c.rounds.length === 1 && c.rounds[0]!.legs === 2 && c.rounds[0]!.ties.length === 0)).toBe(true);
    expect(playoffs.map((c) => c.id)).toEqual(g.cups.slice(-6).map((c) => c.id));
  });
});

/** Puanı eşit ve aralarındaki maçları bitmiş kulüp gruplarında sıranın küçük puan durumuna uyduğunu denetler. */
function headToHeadHolds(g: GameState, comp: Competition): { groups: number; changed: number } {
  let groups = 0;
  let changed = 0;
  for (let i = 0; i < comp.table.length; ) {
    let j = i + 1;
    while (j < comp.table.length && comp.table[j]!.pts === comp.table[i]!.pts) j++;
    if (j - i >= 2) {
      const clubs = comp.table.slice(i, j).map((r) => r.club);
      const mini = new Map<number, [number, number]>(clubs.map((c) => [c, [0, 0]]));
      let played = 0;
      for (const f of g.fixtures) {
        if (f.comp !== comp.id || f.cup >= 0 || !f.played || !mini.has(f.home) || !mini.has(f.away)) continue;
        played++;
        mini.get(f.home)![0] += f.hg > f.ag ? 3 : f.hg === f.ag ? 1 : 0;
        mini.get(f.away)![0] += f.ag > f.hg ? 3 : f.hg === f.ag ? 1 : 0;
        mini.get(f.home)![1] += f.hg - f.ag;
        mini.get(f.away)![1] += f.ag - f.hg;
      }
      if (played === clubs.length * (clubs.length - 1)) {
        groups++;
        for (let k = 0; k + 1 < clubs.length; k++) {
          const a = mini.get(clubs[k]!)!;
          const b = mini.get(clubs[k + 1]!)!;
          expect(a[0] > b[0] || (a[0] === b[0] && a[1] >= b[1])).toBe(true);
        }
        const plain = [...comp.table.slice(i, j)].sort(compareRows).map((r) => r.club);
        if (plain.join() !== clubs.join()) changed++;
      }
    }
    i = j;
  }
  return { groups, changed };
}

describe('sezon: ikili averaj ve yükselme play-off\'u', () => {
  // Kullanıcı ikinci ligde: play-off'a kalırsa kendi maçını da oynar.
  const g = newGame('playoff-sezonu', 20);
  const second = g.comps.find((c) => c.tier === 2)!;
  const first = g.comps.find((c) => c.tier === 1)!;
  const cup = playoffCupOf(g, second)!;

  it('lig bitince 3–6. sıradaki kulüpler play-off oynar; final galibi üçüncü yükselen olur', () => {
    expect(cup.kind).toBe(CUP.playoff);
    expect(playoffCupOf(g, first)).toBeUndefined();
    const view = runQuery(g, 'table', { comp: second.id });
    expect(view).toMatchObject({ promoted: 2, playoff: 4, relegated: 0, h2h: true });
    expect(runQuery(g, 'table', { comp: first.id })).toMatchObject({ promoted: 0, playoff: 0, relegated: 3, h2h: true });

    // Lig bitene kadar: play-off boş bekler.
    let guard = 0;
    while (second.table.some((r) => r.p < second.rounds) && guard++ < 400) {
      expect(cup.clubs).toEqual([]);
      play(g, 1);
    }
    expect(stateProblems(g)).toEqual([]);
    const order = second.table.map((r) => r.club);
    const seeds = order.slice(2, 6);
    expect([...cup.clubs].sort((a, b) => a - b)).toEqual([...seeds].sort((a, b) => a - b));
    // Yarı final: 3. sıradaki 6. ile, 4. sıradaki 5. ile; üstte bitiren ev sahibi.
    expect(cup.rounds[0]!.ties.map((t) => [t.home, t.away])).toEqual([[seeds[0], seeds[3]], [seeds[1], seeds[2]]]);
    const lastLeague = Math.max(...g.fixtures.filter((f) => f.comp === second.id).map((f) => f.day));
    expect(cup.rounds.map((r) => r.day - lastLeague)).toEqual([3, 7]);
    expect(g.news.some((n) => n.key === 'news.playoffStart')).toBe(true);
    // Ligin son hâli ikili averaj kuralına uyar.
    headToHeadHolds(g, second);
    headToHeadHolds(g, first);

    while (cup.winner < 0 && guard++ < 800) play(g, 1);
    expect(stateProblems(g)).toEqual([]);
    const semis = cup.rounds[0]!.ties;
    const final = cup.rounds[1]!.ties[0]!;
    expect([final.home, final.away].sort((a, b) => a - b)).toEqual(semis.map((t) => t.winner).sort((a, b) => a - b));
    // Final de üstte bitirenin sahasında.
    expect(order.indexOf(final.home)).toBeLessThan(order.indexOf(final.away));
    expect(seeds).toContain(cup.winner);
    expect(g.news.some((n) => n.key === 'news.playoffWinner')).toBe(true);
    // Play-off maçları ligin kart cezası kapsamındadır ve tek maçtır.
    for (const round of cup.rounds) for (const f of round.fixtures) expect(g.fixtures[f]!.played).toBe(true);

    playUntilSeason(g, START_YEAR + 1);
    const archive = g.archive[g.archive.length - 1]!;
    const summary = archive.comps.find((c) => c.comp === second.id)!;
    expect(summary.promoted).toEqual([order[0], order[1], cup.winner]);
    expect(archive.comps.find((c) => c.comp === first.id)!.relegated).toHaveLength(3);
    for (const id of summary.promoted) expect(g.clubs[id]!.comp).toBe(first.id);
    // Play-off'u kaybedenler (üçüncü bitirse bile) ligde kalır.
    for (const id of seeds) if (id !== cup.winner) expect(g.clubs[id]!.comp).toBe(second.id);
    expect(first.clubs).toHaveLength(18);
    expect(second.clubs).toHaveLength(18);
    // Arşivde play-off bir kupa satırı olarak durur ama kariyer şampiyonluğu sayılmaz.
    expect(archive.cups.some((c) => c.kind === CUP.playoff && c.winner === cup.winner)).toBe(true);
    expect(g.user.history[g.user.history.length - 1]!.titles).toBeLessThanOrEqual(2);
    expect(stateProblems(g)).toEqual([]);
    // Yeni sezonda play-off yeniden kurulur.
    expect(playoffCupOf(g, second)!.clubs).toEqual([]);
  }, 120_000);

  it('kayıtlı senaryo: kullanıcı play-off\'a kalır, yarı finali ve finali kazanıp üst lige çıkar', () => {
    // Senaryo elle kurulur (tohum aranmaz): sabit tohumlu dünyada ligin en iyi iki kulübüne ve kullanıcının kulübüne
    // yüksek, ötekilere düşük düzey verilir; kullanıcı ilk iki sıranın hemen arkasında (3.) biter ve play-off'a kalır.
    // Güç farkı maç sonuçlarını belirler ama tohum aramaz: önkoşul aşağıda açıkça doğrulanır.
    const game = newGame('playoff-kullanici-sabit', 18);
    {
      const table = game.comps.find((c) => c.tier === 2)!;
      const others = table.clubs.filter((id) => id !== 18).slice(0, 2);
      for (const id of table.clubs) {
        const level = others.includes(id) ? 190 : id === 18 ? 150 : 60;
        for (const p of squadOf(game, game.clubs[id]!)) {
          p.attrs = p.attrs.map(() => level);
          p.ca = level;
          p.cond = 100;
        }
      }
      let guard = 0;
      while (table.table.some((r) => r.p < table.rounds) && guard++ < 400) play(game, 1);
      expect(game.user.clubId).toBe(18);
      expect(playoffCupOf(game, table)!.clubs).toContain(18);
    }
    const league = game.comps.find((c) => c.tier === 2)!;
    const top = game.comps.find((c) => c.tier === 1)!;
    const playoff = playoffCupOf(game, league)!;
    const user = game.user.clubId;
    // Yarı final eşleşmesi gelen kutusuna düşer.
    expect(game.inbox.some((m) => m.key === 'inbox.cupDraw' && m.ref?.t === 'cup' && m.ref.id === playoff.id)).toBe(true);
    // Sonuç senaryonun parçası olsun diye güç farkı açılır: kullanıcının kadrosu en üst, rakipleri en alt düzeyde.
    for (const id of playoff.clubs) {
      for (const p of squadOf(game, game.clubs[id]!)) {
        p.attrs = p.attrs.map(() => (id === user ? 200 : 10));
        p.ca = id === user ? 200 : 10;
        p.cond = 100;
      }
    }
    let guard = 0;
    while (playoff.winner < 0 && guard++ < 40) play(game, 1);
    expect(playoff.winner).toBe(user);
    const won = game.inbox.find((m) => m.key === 'inbox.playoffWon');
    expect(won?.params).toMatchObject({ comp: top.name, club: game.clubs[user]!.name });
    expect(game.news.find((n) => n.key === 'news.playoffWinner')?.params).toMatchObject({ club: game.clubs[user]!.name, comp: top.name });
    const pos = league.table.findIndex((r) => r.club === user) + 1;
    expect(pos).toBeGreaterThanOrEqual(3);
    const titles = game.cups.filter((c) => c.winner === user && c.kind !== CUP.playoff).length;
    playUntilSeason(game, START_YEAR + 1);
    expect(game.clubs[user]!.comp).toBe(top.id);
    // Kariyer satırı ligdeki sırayı yazar; play-off şampiyonluk sayılmaz.
    expect(game.user.history[game.user.history.length - 1]).toMatchObject({ pos, titles });
    expect(stateProblems(game)).toEqual([]);
  }, 120_000);

  it('sezona göre değişen kural yeni sezonda devreye girer', () => {
    const game = newGame('kural-degisimi', 0);
    const nations = DEFAULT_PACK.nations.map((n, i) => (i !== 0 ? n : {
      ...n,
      leagues: n.leagues.map((l, tier) => (tier === 1 ? { ...l, changes: [{ from: START_YEAR + 1, playoff: 0, h2h: false, yellowLimit: 5 }] } : l)),
    }));
    game.pack = { ...DEFAULT_PACK, nations };
    const lower = game.comps.find((c) => c.tier === 2)!;
    expect(lower.rules).toMatchObject({ playoff: 4, h2h: true, yellowLimit: 4 });
    playUntilSeason(game, START_YEAR + 1);
    expect(lower.rules).toMatchObject({ playoff: 0, h2h: false, yellowLimit: 5, promoted: 3 });
    expect(game.cups.some((c) => c.kind === CUP.playoff)).toBe(false);
    expect(runQuery(game, 'table', { comp: lower.id })).toMatchObject({ promoted: 3, playoff: 0, h2h: false });
    expect(stateProblems(game)).toEqual([]);
  }, 120_000);
});
