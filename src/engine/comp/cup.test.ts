import { describe, expect, it } from 'vitest';
import { H } from '../model/attrs';
import { BALANCE } from '../balance';
import { weekdayOf } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { stateProblems } from '../model/integrity';
import { runQuery } from '../sim/queries';
import type { Cup, GameState } from '../model/state';
import { newGame, newWorldGame, play, playUntilSeason } from '../testkit';
import { choose } from '../transfer/choice';
import { clubAppeal, isInterested, standardTerms, wageDemandFor } from '../transfer/contract';
import { benchFor, canPlay, squadOf } from '../world/lookup';
import {
  applyEuropeReputation, continentalCupOf, continentalEntrants, CUP, europeAppeal, fixtureOutcome, fixtureRules, isNeutral, knockoutPlan, nationRanking, setEuroList, shootout,
} from './cup';
import { leaguePhase } from './schedule';

/** İtibarın üst sınırı (`club.rep` en çok bu değere kırpılır). */
const CEILING = 10000;

/** Kıta kupası şampiyonunun itibar satırı: galibiyetli oyun ile 0-0 ikizi, sezon devrinden önce ve sonra. */
interface RepRow { club: number; before: number; probe: number; edge: number; after: number; twinAfter: number }

/**
 * Kupaları bitmiş bir dünyada (kıta şampiyonları belli) aynı sezonun 0-0 ikizini kurar; sezon sonu itibarını iki oyunda hesaplar ve
 * ikisini de 2027 devrine kadar oynatır. Ligde kalmayan (küme düşen) şampiyonlar çıkarılır: itibarları iki oyunda da alt ligin tavanına çekilir.
 * Dünya (`w`) 2027'ye ilerler.
 */
function championReputation(w: GameState): RepRow[] {
  const twin = JSON.parse(JSON.stringify(w)) as GameState;
  for (const f of twin.fixtures) {
    if (f.cup >= 0 && f.played && twin.cups[f.cup]!.nation < 0) {
      f.hg = 0;
      f.ag = 0;
    }
  }
  const probe = JSON.parse(JSON.stringify(w)) as GameState;
  applyEuropeReputation(probe);
  const flat = JSON.parse(JSON.stringify(twin)) as GameState;
  applyEuropeReputation(flat);
  const winners = w.cups.filter((x) => x.nation < 0).map((x) => x.winner);
  const before = winners.map((club) => w.clubs[club]!.rep);
  const comp = winners.map((club) => w.clubs[club]!.comp);
  playUntilSeason(w, 2027);
  playUntilSeason(twin, 2027);
  const rows: RepRow[] = [];
  winners.forEach((club, i) => {
    if (w.clubs[club]!.comp !== comp[i] || twin.clubs[club]!.comp !== comp[i]) return;
    rows.push({ club, before: before[i]!, probe: probe.clubs[club]!.rep, edge: probe.clubs[club]!.rep - flat.clubs[club]!.rep, after: w.clubs[club]!.rep, twinAfter: twin.clubs[club]!.rep });
  });
  return rows;
}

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
    // Ulusal kupa, süper kupa ve ikinci ligin yükselme play-off'u (lig bitene kadar boş).
    expect(g.cups.map((c) => c.kind)).toEqual([CUP.national, CUP.super, CUP.playoff]);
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
    // Kupa maçları hafta içi oynanır (play-off finali ligin maç gününde); hiçbir kulüp aynı gün iki maça çıkmaz.
    const busy = new Set<string>();
    for (const f of g.fixtures) {
      if (f.cup >= 0 && g.cups[f.cup]!.kind !== CUP.playoff) expect([1, 2, 3]).toContain(weekdayOf(f.day));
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
    const first = shootout(g, fixture);
    const [h, a] = first.score;
    expect(h).not.toBe(a);
    expect(Math.max(h, a)).toBeGreaterThanOrEqual(3);
    expect(first.kicks.filter((k) => k.ok && k.s === 0)).toHaveLength(h);
    expect(first.kicks.filter((k) => k.ok && k.s === 1)).toHaveLength(a);
    expect(shootout(g, fixture)).toEqual(first);
  });

  it('kupa görünümü: turlar, eşleşmeler ve fikstür etiketi', () => {
    const g = newGame('kupa-gorunum');
    const cups = runQuery(g, 'cups');
    expect(cups.map((c) => c.kind)).toEqual([CUP.national, CUP.super, CUP.playoff]);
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

describe('lig aşaması fikstürü', () => {
  it('her takım farklı rakiplerle, yarısı içeride yarısı dışarıda oynar; her maç gününde herkes sahadadır', () => {
    for (const [count, matches] of [[16, 6], [12, 6], [8, 6], [36, 8]] as const) {
      const teams = Array.from({ length: count }, (_, i) => 100 + i);
      const pairings = leaguePhase(teams, matches, deriveRng('lig-asamasi', 'test', count));
      expect(pairings).toHaveLength((count * matches) / 2);
      for (const team of teams) {
        const mine = pairings.filter((p) => p.home === team || p.away === team);
        expect(mine).toHaveLength(matches);
        expect(mine.filter((p) => p.home === team)).toHaveLength(matches / 2);
        expect(new Set(mine.map((p) => (p.home === team ? p.away : p.home))).size).toBe(matches);
        expect(new Set(mine.map((p) => p.round)).size).toBe(matches);
      }
    }
  });
});

describe('kıta kupaları', () => {
  const ALL = [0, 1, 2, 3, 4, 5];
  const continental = (g: GameState) => g.cups.filter((c) => c.nation < 0);

  it('dört ülkeden azsa kurulmaz', () => {
    const g = newWorldGame('kita-yok', 0, [0, 1, 2]);
    expect(continental(g)).toEqual([]);
    expect(continentalEntrants(g, undefined)).toEqual([]);
  });

  it('katılım yolları ülke sırasına göredir: doğrudan lig aşaması, ön eleme ve kupa şampiyonu yeri', () => {
    const g = newWorldGame('kita', 0, ALL, [0]);
    // Yalnızca Türkiye oynanır; öbür ülkelerin kulüpleri arka planda vardır ve kupalara girer.
    expect(g.world.active).toEqual([0]);
    const ranking = nationRanking(g);
    expect(ranking).toHaveLength(6);
    // Başlangıç sıralaması paketteki 2026/27 ülke sırasıdır: İngiltere, İtalya, İspanya, Almanya, Fransa, Türkiye.
    expect(ranking.map((n) => g.nations[n]!.code)).toEqual(['ENG', 'ITA', 'ESP', 'GER', 'FRA', 'TUR']);
    const [upper, middle, lower] = continentalEntrants(g, undefined);
    expect([upper!.direct.length, upper!.qual.length]).toEqual([21, 2]);
    expect([middle!.direct.length, middle!.qual.length]).toEqual([10, 2]);
    expect([lower!.direct.length, lower!.qual.length]).toEqual([6, 6]);
    const all = [upper!, middle!, lower!].flatMap((e) => [...e.direct, ...e.qual]);
    expect(new Set(all).size).toBe(47);
    const count = (list: number[], nation: number) => list.filter((id) => g.clubs[id]!.nation === nation).length;
    // Üst kupa (2026/27 erişim listesi): ilk dört ülkenin ilk dört kulübü doğrudan lig aşamasında; beşinci ülke üç
    // doğrudan + bir ön eleme, son ülke iki doğrudan + bir ön eleme.
    expect(ranking.map((n) => count(upper!.direct, n))).toEqual([4, 4, 4, 4, 3, 2]);
    expect(ranking.map((n) => count(upper!.qual, n))).toEqual([0, 0, 0, 0, 1, 1]);
    expect(ranking.map((n) => count(all, n))).toEqual([8, 8, 8, 8, 8, 7]);
    // İlk sezonda sıra, paketteki önceki sezon (2025/26) sonuçlarıdır. Son sıradaki ülke (Türkiye): ilk iki kulüp
    // doğrudan üst kupada, üçüncü üst kupanın ön elemesinde; kupa şampiyonu üçüncü olduğundan yeri sıradaki kulübe
    // geçer (orta kupa, doğrudan), sonraki orta kupanın ön elemesine, ardından iki kulüp alt kupaya girer.
    const last = ranking[5]!;
    const prev = g.world.prev.find((x) => x.nation === last)!;
    const order = prev.order;
    expect(order.slice(0, 3).map((id) => g.clubs[id]!.name)).toEqual(['Galatasaroy', 'Fenerbahça', 'Trabzanspor']);
    expect(prev.cup).toBe(order[2]);
    expect(upper!.direct).toEqual(expect.arrayContaining([order[0], order[1]]));
    expect(upper!.qual).toContain(order[2]);
    expect(middle!.direct).toContain(order[3]);
    expect(middle!.qual).toContain(order[4]);
    expect(lower!.direct).toContain(order[5]);
    expect(lower!.qual).toContain(order[6]);

    // Kurulum: ön eleme kurası çekilmiş (çift maç), lig aşaması ve eleme turları yer tutucu.
    const [a, b, c] = continental(g);
    expect([a!.kind, b!.kind, c!.kind]).toEqual([CUP.contA, CUP.contB, CUP.contC]);
    const ties = [1, 1, 3];
    const phase = [22, 12, 10];
    for (const cup of [a!, b!, c!]) {
      const i = cup.kind - CUP.contA;
      expect(cup.qual!.legs).toBe(2);
      expect(cup.qual!.ties).toHaveLength(ties[i]!);
      expect(cup.qual!.fixtures).toHaveLength(2 * ties[i]!);
      for (const tie of cup.qual!.ties) {
        // Ön elemede aynı ülkenin iki kulübü eşleşmez.
        expect(g.clubs[tie.home]!.nation).not.toBe(g.clubs[tie.away]!.nation);
        const first = g.fixtures[tie.fixture]!;
        const second = g.fixtures[tie.second]!;
        expect([second.home, second.away]).toEqual([first.away, first.home]);
        expect(second.day).toBeGreaterThan(first.day);
        // Seri başı (itibarı yüksek) rövanşı kendi sahasında oynar.
        expect(g.clubs[second.home]!.rep).toBeGreaterThanOrEqual(g.clubs[second.away]!.rep);
      }
      expect(cup.groups).toEqual([]);
      // Lig aşaması: üst ve orta kupada 8, alt kupada 6 maç günü (2026/27 düzeni).
      expect(cup.groupRounds).toBe(i === 2 ? 6 : 8);
      expect(g.fixtures.filter((f) => f.cup === cup.id && f.round >= 1 && f.round <= cup.groupRounds)).toHaveLength((cup.groupRounds * phase[i]!) / 2);
    }
    // Play-off, çeyrek final, yarı final çift maç; final tek maç.
    expect(a!.direct).toBe(4);
    expect(a!.rounds.map((r) => [r.fixtures.length, r.legs])).toEqual([[8, 2], [8, 2], [4, 2], [1, 1]]);
    for (const cup of [b!, c!]) {
      expect(cup.direct).toBe(2);
      expect(cup.rounds.map((r) => [r.fixtures.length, r.legs])).toEqual([[4, 2], [4, 2], [1, 1]]);
    }
    // Görünüm: ülke sıralaması yalnızca kıta kupalarında gelir.
    expect(runQuery(g, 'cup', { id: a!.id }).ranking.map((r) => r.nation)).toEqual(ranking);
    expect(runQuery(g, 'cup', { id: g.cups.find((x) => x.kind === CUP.national)!.id }).ranking).toEqual([]);
    expect(runQuery(g, 'cup', { id: a!.id }).qual!.ties).toHaveLength(1);
    expect(stateProblems(g)).toEqual([]);
  });

  it('bir sezon oynanır: ön eleme, lig aşaması, çift maçlı eleme, tek maçlı final; gelir, itibar ve katsayı işlenir', () => {
    const g = newWorldGame('kita-sezon', 0, ALL, [0]);
    const before = g.nations.map((n) => n.coef.length);
    const [a, b, c] = continental(g);
    // Ön eleme bitene kadar oyna: kaybedenler bir alt kupanın lig aşamasına düşer.
    while (b!.groups.length === 0 || c!.groups.length === 0) play(g, 1);
    const losers = (cup: Cup) => cup.qual!.ties.map((t) => (t.winner === t.home ? t.away : t.home));
    expect(a!.groups[0]!.clubs).toHaveLength(22);
    expect(b!.groups[0]!.clubs).toHaveLength(12);
    expect(c!.groups[0]!.clubs).toHaveLength(10);
    for (const id of losers(a!)) {
      expect(a!.groups[0]!.clubs).not.toContain(id);
      expect(b!.groups[0]!.clubs).toContain(id);
    }
    for (const id of losers(b!)) expect(c!.groups[0]!.clubs).toContain(id);
    // Lig aşamasında her takımın üst ve orta kupada sekiz, alt kupada altı maçı vardır: yarısı içeride. Aynı ülkenin
    // kulüpleri lig aşamasında eşleşmez.
    for (const cup of [a!, b!, c!]) {
      const games = g.fixtures.filter((f) => f.cup === cup.id && f.round >= 1 && f.round <= cup.groupRounds && f.home >= 0);
      const each = cup.kind === CUP.contC ? 6 : 8;
      for (const id of cup.groups[0]!.clubs) {
        expect(games.filter((f) => f.home === id || f.away === id)).toHaveLength(each);
        expect(games.filter((f) => f.home === id)).toHaveLength(each / 2);
      }
      expect(games.filter((f) => g.clubs[f.home]!.nation === g.clubs[f.away]!.nation)).toEqual([]);
    }
    // Kıta listesi lig aşaması kurasında kurulur.
    const user = g.clubs[0]!;
    expect(a!.groups[0]!.clubs).toContain(0);
    expect(user.euro.length).toBeGreaterThanOrEqual(11);
    expect(user.euro.length).toBeLessThanOrEqual(25);
    const prizeEarly = user.fin.ledger[3]!;
    expect(prizeEarly).toBeGreaterThanOrEqual(BALANCE.cup.moneyEntry[0]!);

    playUntilSeason(g, 2027);
    const archive = g.archive[0]!;
    for (const kind of [CUP.contA, CUP.contB, CUP.contC]) {
      const summary = archive.cups.find((x) => x.kind === kind)!;
      expect(summary.nation).toBe(-1);
      expect(summary.winner).toBeGreaterThanOrEqual(0);
      expect(summary.runnerUp).not.toBe(summary.winner);
    }
    expect(archive.cups.filter((x) => x.kind === CUP.national)).toHaveLength(6);
    // Katsayı yalnızca kulübü olan (ligi bulunan) ülkelerde güncellenir.
    g.nations.forEach((n, i) => expect(n.coef.length).toBe(before[i]! + (i < 6 ? 1 : 0)));
    expect(stateProblems(g)).toEqual([]);
    // Yeni sezon: her ülkenin lig şampiyonu üst kupada doğrudan lig aşamasında; ulusal kupayı kazanan bir kıta kupasında.
    const next = continental(g);
    const entrants = new Set(next.flatMap((x) => x.clubs));
    const upperQual = new Set(next[0]!.qual!.ties.flatMap((t) => [t.home, t.away]));
    for (const comp of g.comps.filter((x) => x.tier === 1)) {
      const order = archive.comps.find((x) => x.comp === comp.id)!.order;
      expect(next[0]!.clubs).toContain(order[0]);
      expect(upperQual.has(order[0]!)).toBe(false);
    }
    for (const summary of archive.cups) if (summary.kind === CUP.national) expect(entrants.has(summary.winner)).toBe(true);
    // Türkiye'nin beş kulübü: şampiyon ve ikinci üst kupada, kupa şampiyonu en az orta kupada.
    const tur = [...entrants].filter((id) => g.clubs[id]!.nation === 0);
    expect(tur.length).toBe(nationRanking(g).indexOf(0) === 5 ? 7 : 8);
    // Liste yeni sezonda sıfırlanır (yeni lig aşaması kurasına kadar kısıt yok).
    expect(g.clubs.every((club) => club.euro.length === 0)).toBe(true);
  }, 240000);

  it('çift maçlı turda toplam skor, eşitlikte rövanşta penaltılar; final tek maç ve tarafsız', () => {
    // Sezon devrinde kupalar yeniden kurulur: sonuçlar, son final oynandığı gün okunur.
    const h = newWorldGame('kita-rovans', 0, ALL, [0]);
    while (h.cups.filter((x) => x.nation < 0).some((x) => x.winner < 0)) play(h, 1);
    let twoLegged = 0;
    let shootouts = 0;
    for (const cup of h.cups.filter((x) => x.nation < 0)) {
      const rounds = cup.qual ? [cup.qual, ...cup.rounds] : cup.rounds;
      rounds.forEach((round, r) => {
        const final = round === cup.rounds[cup.rounds.length - 1];
        expect(round.legs).toBe(final ? 1 : 2);
        for (const tie of round.ties) {
          const first = h.fixtures[tie.fixture]!;
          expect(first.played).toBe(true);
          if (round.legs === 1) {
            expect(isNeutral(h, first)).toBe(true);
            if (first.hg !== first.ag) expect(tie.winner).toBe(first.hg > first.ag ? first.home : first.away);
            else expect(tie.pens).toHaveLength(2);
            continue;
          }
          twoLegged++;
          const second = h.fixtures[tie.second]!;
          expect(isNeutral(h, second)).toBe(false);
          const home = first.hg + second.ag;
          const away = first.ag + second.hg;
          if (home !== away) {
            expect(tie.winner, `kupa ${cup.kind} tur ${r}`).toBe(home > away ? tie.home : tie.away);
            expect(tie.pens).toEqual([]);
          } else {
            shootouts++;
            // Atışlar rövanşın sahasında: [rövanşın ev sahibi, deplasman].
            expect(tie.pens).toHaveLength(2);
            expect(tie.winner).toBe(tie.pens[0]! > tie.pens[1]! ? second.home : second.away);
          }
          // Rövanş maçının sonucu tur atlayana göre okunur; berabere biten ilk maç beraberliktir.
          if (first.hg === first.ag) expect(fixtureOutcome(h, first, tie.home)).toBe(1);
          if (second.hg === second.ag) expect(fixtureOutcome(h, second, tie.winner)).toBe(2);
        }
      });
      // Lig aşamasından doğrudan çıkanlar play-off oynamaz, ikinci turda play-off'u geçenlerle eşleşir.
      const table = cup.groups[0]!.table.map((row) => row.club);
      expect([...cup.byes].sort((x, y) => x - y)).toEqual(table.slice(0, cup.direct).sort((x, y) => x - y));
      const playoff = cup.rounds[0]!.ties.flatMap((t) => [t.home, t.away]);
      expect([...playoff].sort((x, y) => x - y)).toEqual(table.slice(cup.direct, cup.direct + playoff.length).sort((x, y) => x - y));
      for (const tie of cup.rounds[1]!.ties) {
        expect(cup.byes).toContain(tie.away);
        expect(cup.rounds[0]!.ties.map((t) => t.winner)).toContain(tie.home);
      }
    }
    // Ön elemeler (1 + 1 + 3), üst kupada play-off + çeyrek + yarı final (4 + 4 + 2), orta ve alt kupada (2 + 2).
    expect(twoLegged).toBe(1 + 1 + 3 + (4 + 4 + 2) + (2 + 2) * 2);
    expect(shootouts).toBeGreaterThanOrEqual(0);
    expect(stateProblems(h)).toEqual([]);

    // İtibar: aynı sezonun ikizi kurulur, tek farkı kıta maçlarının hepsinin 0-0 sayılmasıdır. Sezon devrinden sonra
    // kupayı kazanan kulübün itibarı, galibiyetleri sayılan asıl oyunda daha yüksektir. Karşılaştırma tek dünyaya ve tek kulübe
    // dayanmaz: sabit üç dünyada (`kita-rovans`, `-2`, `-3`; seçme yok, ilk üçü) tavan altı şampiyonlar toplanır (ayrıntı aşağıda).
    const worlds = [h, ...['kita-rovans-2', 'kita-rovans-3'].map((seed) => {
      const w = newWorldGame(seed, 0, ALL, [0]);
      while (w.cups.filter((x) => x.nation < 0).some((x) => x.winner < 0)) play(w, 1);
      return w;
    })];
    const results = worlds.map((w) => championReputation(w));
    // Kullanıcı kararı (19 Aralık): iki oyunda da itibarı tavanda (10000) olan şampiyon karşılaştırma dışında kalır (iki oyunda da
    // 10000 olunca fark sıfıra kırpılır; küme düşen şampiyon kuralıyla aynı mantık). Dışlama, "edge'i en büyük şampiyon" seçiminden ÖNCE
    // yapılır. Üç dünyada 9 şampiyonun 2'si tavandadır (`kita-rovans` ve `-3`'te kulüp 108; `-2`'de 108 tavana 9 puan kala kalır);
    // geriye 7 tavan altı şampiyon kalır. Eşitlikle geçirme yok: uygun şampiyon sayısı açıkça sınanır, hiç kalmazsa test kırılır.
    const eligible = results.map((rows) => rows.filter((row) => !(row.after === CEILING && row.twinAfter === CEILING)));
    const all = eligible.flat();
    expect(all.length, 'tavan altı şampiyon sayısı').toBeGreaterThanOrEqual(6);
    for (const rows of eligible) expect(rows.length, 'dünya başına tavan altı şampiyon').toBeGreaterThanOrEqual(1);
    for (const rows of eligible) {
      // Çift maçlı turlar toplam skorla geçildiği için bir şampiyonun kıta galibiyeti yenilgisinden çok olmayabilir
      // (6 galibiyet 6 yenilgiyle kazanan görüldü); dünya başına karşılaştırma, galibiyetleri en çok fark yaratan şampiyonla yapılır.
      // Ligde küme düşen şampiyonun itibarı iki oyunda da alt ligin tavanına çekilir (comp/season.ts), karşılaştırma dışında kalır.
      const champion = rows.reduce((best, row) => (row.edge > best.edge ? row : best));
      expect(champion.edge).toBeGreaterThan(0);
      expect(champion.probe).toBeGreaterThan(champion.before);
      expect(champion.after).toBeGreaterThan(champion.twinAfter);
    }
    // Hiçbir tavan altı şampiyonun itibarı, galibiyetleri sayılan oyunda ikizinden düşük olmaz; en az üçünde kesin yüksektir.
    for (const row of all) expect(row.after, `kulüp ${row.club}`).toBeGreaterThanOrEqual(row.twinAfter);
    expect(all.filter((row) => row.after > row.twinAfter).length).toBeGreaterThanOrEqual(3);
    expect(h.archive[0]!.cups.filter((x) => x.nation < 0)).toHaveLength(3);
  }, 240000);

  it('kıta kupasında oynamak transferde kulübü daha çekici yapar', () => {
    const g = newWorldGame('kita-cazibe', 0, ALL, [0]);
    const inEurope = new Set(continental(g).flatMap((cup) => cup.clubs));
    const tur = g.comps.find((x) => x.nation === 0 && x.tier === 1)!.clubs.map((id) => g.clubs[id]!);
    const euro = tur.find((club) => continentalCupOf(g, club.id)?.kind === CUP.contA && club.id !== 0)!;
    const plain = tur.find((club) => !inEurope.has(club.id))!;
    expect(europeAppeal(g, euro.id)).toBe(BALANCE.cup.appeal[0]);
    expect(europeAppeal(g, plain.id)).toBe(0);
    expect(clubAppeal(g, euro)).toBe(euro.rep + BALANCE.cup.appeal[0]!);
    // İlgi eşiği: itibarı eşiğin biraz altında kalan kulüp, kıta kupasında oynadığı için yine de düşünülür.
    const current = g.clubs.find((club) => !inEurope.has(club.id) && club.id !== plain.id && club.nation !== 0)!;
    const player = squadOf(g, current)[0]!;
    // İlgi eşiğini kaydıran kişilik özellikleri (V3: hırs, sadakat) ortada; para önceliği talebi etkiler.
    player.hidden[H.ambition] = 11;
    player.hidden[H.loyalty] = 11;
    player.hidden[H.moneyFocus] = 11;
    const need = clubAppeal(g, current) * BALANCE.transfer.minRepRatio;
    euro.rep = Math.floor(need) - 100;
    plain.rep = Math.floor(need) - 100;
    expect(isInterested(g, player, plain)).toBe(false);
    expect(isInterested(g, player, euro)).toBe(true);
    // Aynı itibar ve aynı paket: oyuncu, kıta kupasında oynayan kulübü itibar ölçüsünde öne koyar; küçük kulüp primi de azalır.
    expect(wageDemandFor(g, player, euro)).toBeLessThanOrEqual(wageDemandFor(g, player, plain));
    const terms = standardTerms(g, player, plain, 3, 1);
    const scores = choose(g, player, [{ club: plain.id, terms }, { club: euro.id, terms }]).scores;
    const cup = continentalCupOf(g, euro.id)!;
    cup.clubs = cup.clubs.filter((id) => id !== euro.id);
    const without = choose(g, player, [{ club: plain.id, terms }, { club: euro.id, terms }]).scores;
    expect(scores[0]!).toBeLessThan(without[0]!);
    expect(scores[1]! - scores[0]!).toBeGreaterThan(without[1]! - without[0]!);
    // Tek ülkeli oyunda kıta kupası yoktur: çekicilik itibarın kendisidir.
    const solo = newGame('kita-cazibe-tek', 0);
    expect(solo.clubs.every((club) => clubAppeal(solo, club) === club.rep)).toBe(true);
  });

  it('kıta listesi: listede olmayan yaşı büyük oyuncu kıta maçında oynayamaz; liste ilk maça kadar değişir', () => {
    const g = newWorldGame('kita-liste', 0, ALL, [0]);
    const cup = continental(g)[0]!;
    const user = g.clubs[0]!;
    while (cup.groups.length === 0) play(g, 1);
    expect(continentalCupOf(g, 0)).toBe(cup);
    const view = runQuery(g, 'cup', { id: cup.id });
    expect(view.list).not.toBeNull();
    expect(view.list!.open).toBe(true);
    expect(view.phase).toBe(true);
    expect([view.advance, view.playoff]).toEqual([4, 8]);
    const older = view.list!.players.filter((p) => p.listed && !p.youth);
    const target = g.players.find((p) => p.id === older[older.length - 1]!.id)!;
    target.injury = null;
    target.away = 0;
    target.susp = [0, 0, 0];
    expect(canPlay(g, user, target, 2)).toBe(true);
    setEuroList(g, target.id, false);
    expect(user.euro).not.toContain(target.id);
    // Lig ve ulusal kupada oynar, kıta kupasında oynayamaz.
    expect(canPlay(g, user, target, 0)).toBe(true);
    expect(canPlay(g, user, target, 1)).toBe(true);
    expect(canPlay(g, user, target, 2)).toBe(false);
    // Genç oyuncu listede olmasa da oynar.
    const youth = view.list!.players.find((p) => p.youth);
    if (youth) {
      const y = g.players.find((p) => p.id === youth.id)!;
      if (user.euro.includes(y.id)) setEuroList(g, y.id, false);
      y.injury = null;
      y.away = 0;
      y.susp = [0, 0, 0];
      expect(canPlay(g, user, y, 2)).toBe(true);
    }
    setEuroList(g, target.id, true);
    expect(canPlay(g, user, target, 2)).toBe(true);
    // Kıta maçında yedek kulübesi geniştir; lig maçında ligin kuralı geçer.
    expect(benchFor(g, user, 2)).toBe(12);
    expect(benchFor(g, user, 0)).toBe(g.comps[user.comp]!.rules.bench);
    const phaseMatch = g.fixtures.find((f) => f.cup === cup.id && f.round === 1)!;
    expect(fixtureRules(g, phaseMatch)).toMatchObject({ subs: 5, bench: 12 });
    // İlk lig aşaması maçından sonra (transfer dönemi kapalıyken) liste kilitlenir.
    while (!phaseMatch.played || g.transfers.window !== 0) play(g, 1);
    expect(runQuery(g, 'cup', { id: cup.id }).list!.open).toBe(false);
    expect(() => setEuroList(g, target.id, false)).toThrow();
    expect(stateProblems(g)).toEqual([]);
  }, 120000);
});
