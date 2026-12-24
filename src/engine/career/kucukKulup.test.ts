/**
 * Küçük kulüpte baskı: hiçbir kulübün hedefi sonuncu olmak değildir, yönetim ilk maçlardan sonra değerlendirir, son sıraların (düşme
 * olsun olmasın) aylık ve sezon sonu sonucu vardır, ulusal kupanın erken tur sürprizi güvene yazılır. Kurallar YZ menajerlerine de aynıdır.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { CUP, playoffCupOf, relPlayoffPair } from '../comp/cup';
import { fromYmd, toYmd } from '../core/gameDate';
import type { GameState } from '../model/state';
import { runQuery } from '../sim/queries';
import { newGame, newWorldGame, play } from '../testkit';
import { BOARD_NOTE, cupUpsets, dangerZone, leagueMonthDelta, leagueSeasonDelta, seasonZone, ZONE, zoneOf } from './board';
import { boardMonth, boardSeasonEnd, managerOf } from './managers';

const B = BALANCE.board;

/** Bir ligin en düşük itibarlı kulübü kullanıcının olan yeni oyun. */
function weakest(seed: string, comp: number): { g: GameState; id: number } {
  const probe = newGame(seed, 0);
  const id = [...probe.comps[comp]!.clubs].sort((a, b) => probe.clubs[a]!.rep - probe.clubs[b]!.rep || b - a)[0]!;
  return { g: newGame(seed, id), id };
}

/** Kulübü lig tablosunda `pos`. sıraya koyar, ligde `played` maç oynanmış sayar. */
function place(g: GameState, id: number, pos: number, played: number): void {
  const table = g.comps[g.clubs[id]!.comp]!.table;
  const row = table.splice(table.findIndex((r) => r.club === id), 1)[0]!;
  table.splice(pos - 1, 0, row);
  for (const r of table) r.p = played;
}

describe('hedef: hiçbir kulüpten sonunculuk beklenmez', () => {
  it('altı ülkenin her liginde en düşük hedef tehlike bölgesinin hemen üstüdür; güçlü kulüplerin hedefi itibar sırasıdır', () => {
    const g = newWorldGame('hedef-hat', 0, [0, 1, 2, 3, 4, 5], [0]);
    let real = 0;
    let bottom = 0;
    for (const comp of g.comps) {
      const zone = dangerZone(g, comp);
      const line = comp.clubs.length - zone.size;
      const lower = g.comps.some((c) => c.nation === comp.nation && c.tier === comp.tier + 1);
      expect(zone.real).toBe(lower && comp.rules.relegated > 0);
      expect(zone.size).toBeGreaterThan(0);
      if (zone.real) real++;
      else bottom++;
      const ranked = [...comp.clubs].sort((a, b) => g.clubs[b]!.rep - g.clubs[a]!.rep || a - b);
      expect(ranked.map((id) => g.clubs[id]!.board.target)).toEqual(ranked.map((_, i) => Math.min(i + 1, line)));
      expect(zoneOf(g, comp, line)).toBe(zone.real ? ZONE.near : ZONE.none);
      expect(zoneOf(g, comp, line - 1)).toBe(ZONE.none);
      expect(zoneOf(g, comp, line + 1)).toBe(zone.real ? ZONE.relegation : ZONE.bottom);
    }
    expect(real).toBeGreaterThan(0);
    expect(bottom).toBeGreaterThan(0);
  });

  it('düşmenin olmadığı ligin en zayıf kulübü: hedef 15., ekran tehlike hattını ve ilk değerlendirmeyi söyler', () => {
    const { g } = weakest('kucuk-hedef', 1);
    const board = runQuery(g, 'career').board;
    expect(board.target).toBe(15);
    expect(board.danger).toEqual({ from: 16, real: false });
    expect(board.firstAt).toBe(B.minGames);
    expect(runQuery(newGame('kucuk-hedef', 0), 'career').board.danger).toEqual({ from: 16, real: true });
  });
});

describe('aylık değerlendirme', () => {
  it('sıra kötüleştikçe not hiç artmaz; bölgeye girmek belirgin eksi, hedefin üstü artı', () => {
    for (const [comp, target] of [[0, 15], [1, 15], [0, 9], [1, 1]] as const) {
      const g = newGame('ay-notu', 0);
      let previous = Infinity;
      for (let pos = 1; pos <= 18; pos++) {
        const delta = leagueMonthDelta(target, pos, zoneOf(g, g.comps[comp]!, pos), 20);
        expect(delta, `lig ${comp} hedef ${target} sıra ${pos}`).toBeLessThanOrEqual(previous);
        expect(delta).toBeGreaterThanOrEqual(-B.maxDrop);
        expect(delta).toBeLessThanOrEqual(B.maxGain);
        previous = delta;
      }
    }
    // En zayıf kulüp: hedefin üstünde ödül, bölgede ceza.
    expect(leagueMonthDelta(15, 10, ZONE.none, 20)).toBe(B.maxGain);
    expect(leagueMonthDelta(15, 14, ZONE.none, 20)).toBe(1);
    expect(leagueMonthDelta(15, 16, ZONE.bottom, 20)).toBe(-B.zoneDrop);
    expect(leagueMonthDelta(15, 18, ZONE.bottom, 20)).toBe(-B.maxDrop);
    // Düşme hattının hemen üstü: hedefte olan kulüp artı alamaz, hedefin altındaki biraz kaybeder.
    expect(leagueMonthDelta(15, 15, ZONE.near, 20)).toBe(0);
    expect(leagueMonthDelta(14, 15, ZONE.near, 20)).toBe(-B.nearDrop);
  });

  it('dört maçtan sonra değerlendirilir; ilk notlarda düşüş sınırlıdır: en kötü başlangıç tek ayda kovulmaya götürmez', () => {
    expect(B.minGames).toBe(4);
    expect(leagueMonthDelta(1, 18, ZONE.relegation, B.minGames)).toBe(-B.earlyDrop);
    expect(leagueMonthDelta(1, 18, ZONE.relegation, B.fullGames)).toBe(-B.maxDrop);
    const g = newGame('erken', 0);
    const club = g.clubs[0]!;
    g.user.since = g.today - 400;
    // Sezon başında güven en az 38'dir (30'un altı sezon sonunda kovulur, kalan ortalamaya çekilir): iki ay üst üste en kötü not kovdurmaz.
    club.board.confidence = Math.round(50 + (B.fireAtSeason - 50) * 0.6);
    place(g, 0, 18, B.minGames);
    boardMonth(g);
    expect(g.user.fired).toBe(false);
    place(g, 0, 18, B.fullGames);
    boardMonth(g);
    expect(g.user.fired).toBe(false);
    expect(club.board.confidence).toBeLessThan(B.warnAt);
  });

  it('gerçek takvimde ilk not 4. maçı izleyen hafta başında gelir (4-5 maç), sonrakiler ay başındadır ve ilk nota yapışmaz', () => {
    const first: number[] = [];
    for (const user of [0, 20]) {
      const g = newGame('ilk-not', user);
      const comp = g.comps[g.clubs[user]!.comp]!;
      const notes = () => g.clubs[user]!.board.notes.filter((n) => n.kind === BOARD_NOTE.leagueMonth);
      while (toYmd(g.today).month !== 11) {
        const before = notes().length;
        // Değerlendirme günün maçlarından önce yapılır: o güne kadar oynanmış maç sayısı.
        const games = comp.table.find((r) => r.club === user)!.p;
        play(g, 1);
        if (notes().length > before && before === 0) {
          first.push(games);
          expect(notes()[0]!.day).toBe(g.today);
        }
      }
      const days = notes().map((n) => n.day);
      expect(days.length).toBeGreaterThanOrEqual(2);
      days.slice(1).forEach((day, i) => {
        expect(toYmd(day).day).toBe(1);
        expect(day - days[i]!).toBeGreaterThan(B.firstGap - 7);
      });
    }
    for (const games of first) {
      expect(games).toBeGreaterThanOrEqual(4);
      expect(games).toBeLessThanOrEqual(5);
    }
    expect(first.length).toBe(2);
  }, 120_000);

  it('en zayıf kulüp son sırada: üçüncü ayda uyarı, sürerse beşinci ayda kovulma; 14. sırada güven artar', () => {
    const run = (pos: number) => {
      const { g, id } = weakest('kucuk-gidis', 1);
      g.user.since = g.today - 400;
      const curve = [g.clubs[id]!.board.confidence];
      let warned = 0;
      let fired = 0;
      for (let month = 1; month <= 8 && fired === 0; month++) {
        place(g, id, pos, month === 1 ? 6 : 6 + month * 3);
        boardMonth(g);
        curve.push(g.clubs[id]!.board.confidence);
        if (warned === 0 && g.clubs[id]!.board.warned) warned = month;
        if (g.user.fired) fired = month;
      }
      return { g, id, curve, warned, fired };
    };
    const last = run(18);
    expect(last.curve[0]).toBe(56);
    expect(last.warned).toBe(3);
    expect(last.fired).toBe(5);
    const notes = last.g.clubs[last.id]!.board.notes;
    expect(notes.every((n) => n.kind === BOARD_NOTE.leagueMonth && n.c === ZONE.bottom && n.a === 15 && n.b === 18)).toBe(true);
    const above = run(16);
    expect(above.warned).toBe(5);
    expect(above.fired).toBeGreaterThan(5);
    const fine = run(14);
    expect(fine.warned).toBe(0);
    expect(fine.curve[8]).toBe(64);
  });

  it('YZ menajeri de aynı kuralla değerlendirilir ve kovulur', () => {
    const { id } = weakest('kucuk-yz', 1);
    const g = newGame('kucuk-yz', 0);
    managerOf(g, g.clubs[id]!)!.since = g.today - 400;
    let months = 0;
    while (g.clubs[id]!.manager !== null && months < 12) {
      place(g, id, 18, months === 0 ? 6 : 20);
      boardMonth(g);
      months++;
    }
    expect(months).toBe(5);
    expect(g.news.some((n) => n.key === 'news.sacked')).toBe(true);
  });
});

describe('sezon sonu: son sıraların sonucu', () => {
  it('düşmenin olmadığı ligde de son üç sıra ek ceza getirir; hemen üstünde bitirmek getirmez', () => {
    const end = (pos: number) => {
      const { g, id } = weakest('kucuk-son', 1);
      const board = g.clubs[id]!.board;
      board.wageGoal = 0;
      board.confidence = 50;
      place(g, id, pos, 34);
      boardSeasonEnd(g);
      const note = board.notes.find((n) => n.kind === BOARD_NOTE.leagueSeason)!;
      const mail = g.inbox.find((x) => x.key === 'inbox.boardReview')!;
      expect(mail.params).toMatchObject({ league: note.delta, zone: note.c });
      return { delta: board.confidence - 50, note };
    };
    expect(end(15)).toMatchObject({ delta: 0, note: { c: ZONE.none } });
    expect(end(16)).toMatchObject({ delta: -(B.seasonPerPlace + B.zoneSeason), note: { c: ZONE.bottom } });
    expect(end(18)).toMatchObject({ delta: -(3 * B.seasonPerPlace + B.zoneSeason), note: { c: ZONE.bottom } });
    expect(end(12).delta).toBe(3 * B.seasonPerPlace);
    expect(leagueSeasonDelta(1, 18, ZONE.relegation)).toBe(-B.seasonMax);
  });

  it("düşme play-off'unu kazanıp ligde kalan kulüp bölgede sayılmaz, kaybeden sayılır", () => {
    const g = newWorldGame('dusme-playoff', 72, [2], [2]);
    const upper = g.comps.find((c) => c.nation === 2 && c.tier === 1)!;
    const pair = relPlayoffPair(g, upper)!;
    const pos = upper.table.findIndex((r) => r.club === pair[0]) + 1;
    const cup = playoffCupOf(g, upper)!;
    expect(pos).toBe(16);
    cup.winner = pair[1];
    expect(seasonZone(g, upper, pair[0], pos)).toBe(ZONE.relegation);
    cup.winner = pair[0];
    expect(seasonZone(g, upper, pair[0], pos)).toBe(ZONE.none);
    expect(seasonZone(g, upper, upper.table[17]!.club, 18)).toBe(ZONE.relegation);
  });
});

describe('ulusal kupanın erken tur sürprizi', () => {
  it('alt ligden takıma elenmek güveni düşürür, üst ligden takımı elemek yükseltir; her olay bir kez sayılır', () => {
    const g = newGame('kupa-surpriz', 0);
    const cup = g.cups.find((c) => c.kind === CUP.national)!;
    const round = cup.rounds.find((r) => r.fixtures.length >= B.cupEarlyTies)!;
    const small = g.comps[1]!.clubs[3]!;
    const fixture = g.fixtures[round.fixtures[0]!]!;
    // Tur: kullanıcının üst lig kulübü alt lig kulübüne elenir; öteki eşleşmeler aynı ligden.
    round.ties = Array.from({ length: B.cupEarlyTies }, (_, i) => ({
      fixture: round.fixtures[i]!, second: -1, home: i === 0 ? 0 : g.comps[0]!.clubs[2 * i]!, away: i === 0 ? small : g.comps[0]!.clubs[2 * i + 1]!,
      winner: i === 0 ? small : g.comps[0]!.clubs[2 * i]!, pens: [], extra: [], memo: [],
    }));
    g.today = fromYmd(g.season, 12, 1);
    for (const id of round.fixtures) g.fixtures[id]!.day = fromYmd(g.season, 11, 10);
    expect([...cupUpsets(g, fromYmd(g.season, 11, 1)).entries()]).toEqual([[0, -1], [small, 1]]);
    // Bir sonraki ay başında aynı eşleşme yeniden sayılmaz.
    expect(cupUpsets(g, fixture.day + 1).size).toBe(0);
    // Göreve o maçtan sonra gelen menajerin hesabına yazılmaz.
    expect([...cupUpsets(g, fromYmd(g.season, 11, 1), (id) => (id === small ? fixture.day + 1 : 0)).keys()]).toEqual([0]);
    const before = [g.clubs[0]!.board.confidence, g.clubs[small]!.board.confidence];
    boardMonth(g); // lig maçı oynanmadı: yalnız kupa yazılır
    expect(g.clubs[0]!.board.confidence).toBe(before[0]! + B.cupShock);
    expect(g.clubs[small]!.board.confidence).toBe(before[1]! + B.cupFeat);
    expect(g.clubs[0]!.board.notes).toEqual([{ day: g.today, kind: BOARD_NOTE.cupUpset, delta: B.cupShock, a: 0, b: 0, c: 0 }]);
    // Kariyer ekranında kupa başlığında görünür.
    expect(runQuery(g, 'career').board.sources.find((s) => s.source === 2)).toMatchObject({ delta: B.cupShock, count: 1 });
    // Üst ligden rakibe ya da aynı ligden takıma elenmek değişiklik yazmaz; geç turlar sayılmaz.
    round.ties[0]!.winner = 0;
    expect(cupUpsets(g, fromYmd(g.season, 11, 1)).size).toBe(0);
    round.ties[0]!.winner = small;
    round.ties = round.ties.slice(0, B.cupEarlyTies - 1);
    expect(cupUpsets(g, fromYmd(g.season, 11, 1)).size).toBe(0);
  });
});
