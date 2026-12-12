/**
 * Kart kuralları yarışmanın o sezonki organizasyon kuralıdır (lig: `comp.rules.cards`, kupa: `cup.cards`): kırmızı
 * kart cezasının uzunluğu, cezanın yeni sezona taşınması ve tek sarıların silindiği tur oradan okunur. Senaryolar
 * oyunun normal yolundan (fikstürü iki motordan biriyle oynat, sezonu devret) kurulur; kural değiştirilince aynı
 * maçın aynı kartı başka cezaya döner.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { CUP } from '../comp/cup';
import { leagueRules } from '../comp/rules';
import { endSeason, startSeason } from '../comp/season';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { validatePack, type PackLeague } from '../datapack/schema';
import { stateProblems } from '../model/integrity';
import type { CardRules, Fixture, GameState, Player } from '../model/state';
import { simulateFixture } from '../sim/matchday';
import { quickFixture } from '../sim/quick';
import { newGame, newWorldGame } from '../testkit';
import { cardRulesOf } from './stats';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const noIncome = () => 0;
const ENGINES = [['tam motor', simulateFixture], ['hızlı sonuç', quickFixture]] as const;
type Run = (typeof ENGINES)[number][1];

const squads = (g: GameState, f: Fixture): Player[] => g.players.filter((p) => p.clubId === f.home || p.clubId === f.away);

/** Kırmızı kart çıkan ilk fikstür (aday listesinden; her aday kopya dünyada oynanarak aranır). */
function redCardFixture(base: GameState, run: Run, candidates: Fixture[]): { id: number; player: number; ban: number } {
  for (const f of candidates) {
    const g = clone(base);
    const fixture = g.fixtures[f.id]!;
    const disc = fixture.cup < 0 ? 0 : g.cups[fixture.cup]!.nation < 0 ? 2 : 1;
    run(g, fixture, noIncome);
    // Yalnızca kırmızıdan gelen ceza aranır: aynı maçta sarı sınırını da dolduran oyuncu senaryoyu bulandırır.
    const sent = squads(g, fixture).find((p) => p.stats.reds === 1 && p.susp[disc]! > 0 && p.susp[disc] === p.suspRed[disc]);
    if (sent) return { id: f.id, player: sent.id, ban: sent.susp[disc]! };
  }
  throw new Error('kırmızı kartlı fikstür bulunamadı');
}

describe('kırmızı kart cezası ve taşınması yarışmanın o sezonki kuralıdır (normal akış)', () => {
  const base = newGame('kart-kurali');
  const league = base.fixtures.filter((f) => f.cup < 0 && !f.played).slice(0, 60);

  for (const [name, run] of ENGINES) {
    it(`${name}: aynı maçın aynı kırmızı kartı, ligin kuralı değişince başka uzunlukta cezaya döner`, () => {
      const found = redCardFixture(base, run, league);
      const [second, direct] = BALANCE.sim.redBan;
      expect([second, direct]).toContain(found.ban);

      const g = clone(base);
      const f = g.fixtures[found.id]!;
      const rules: CardRules = { ...g.comps[f.comp]!.rules.cards, redBan: [3, 5], carryRed: false };
      g.comps[f.comp]!.rules.cards = rules;
      expect(cardRulesOf(g, f)).toBe(rules);
      run(g, f, noIncome);
      const p = g.players.find((x) => x.id === found.player)!;
      expect(p.stats.reds).toBe(1);
      expect(p.susp[0]).toBe(found.ban === second ? 3 : 5);
      // Bu ligin kuralı cezayı yeni sezona taşımaz: taşınacak pay yazılmaz.
      expect(p.suspRed[0]).toBe(0);
      // Öbür kapsamlara (ulusal kupa, kıta) dokunulmaz.
      expect(p.susp.slice(1)).toEqual([0, 0]);
      expect(stateProblems(g)).toEqual([]);
    });

    it(`${name}: ceza, kartın görüldüğü sezonun kuralıyla taşınır ya da biter`, () => {
      const found = redCardFixture(base, run, league);
      const season = (carryRed: boolean): Player => {
        const g = clone(base);
        const f = g.fixtures[found.id]!;
        g.comps[f.comp]!.rules.cards = { ...g.comps[f.comp]!.rules.cards, redBan: [4, 4], carryRed };
        run(g, f, noIncome);
        endSeason(g);
        startSeason(g);
        expect(stateProblems(g)).toEqual([]);
        // Yeni sezonun kuralı paketten yeniden okunur; eski sezonda görülen kartın cezası eski kuralla işlem görür.
        expect(g.comps[f.comp]!.rules.cards.redBan).toEqual(BALANCE.sim.redBan);
        return g.players.find((x) => x.id === found.player)!;
      };
      expect(season(true).susp[0]).toBe(4);
      expect(season(false).susp[0]).toBe(0);
    });
  }

  it('kupa maçında kupanın kuralı geçerlidir: ligin kuralı değişse de kupadaki kırmızının cezası kupanınkidir', () => {
    const world = newWorldGame('kart-kurali-kupa', 0, [0, 1, 2, 3, 4, 5], [0]);
    const cupTies = world.fixtures.filter((f) => f.cup >= 0 && f.home >= 0 && f.away >= 0 && !f.played);
    const found = redCardFixture(world, quickFixture, cupTies);
    const g = clone(world);
    const f = g.fixtures[found.id]!;
    const cup = g.cups[f.cup]!;
    const disc = cup.nation < 0 ? 2 : 1;
    // Lig kuralları bambaşka: kupa maçını etkilememeli.
    for (const comp of g.comps) comp.rules.cards = { ...comp.rules.cards, redBan: [6, 6], carryRed: false };
    cup.cards = { ...cup.cards, redBan: [3, 3] };
    expect(cardRulesOf(g, f)).toBe(cup.cards);
    quickFixture(g, f, noIncome);
    const p = g.players.find((x) => x.id === found.player)!;
    expect(p.susp[disc]).toBe(3);
    expect(p.suspRed[disc]).toBe(3);
    expect(p.susp[0]).toBe(0);
  });
});

describe('tek sarıların silindiği tur kupanın kendi kuralıdır (normal akış)', () => {
  // Turun son maçında görülen sarılar da silinir: silme, o maçın kartları işlendikten sonra yapılır.
  const base = newGame('kart-kurali-silme');
  const cupId = base.cups.find((c) => c.kind === CUP.national && c.rounds.length > 0)!.id;
  const firstRound = (g: GameState): Fixture[] => {
    const round = g.cups[cupId]!.rounds[0]!;
    return round.ties.map((t) => g.fixtures[t.fixture]!).filter((f) => f.home >= 0 && f.away >= 0);
  };

  /** İlk turun bütün maçları oynanır; turu geçen kulüplerin oyuncularındaki ulusal kupa sarı birikimi döner. */
  function playRound(run: Run, wipeAfterTies: number): number[] {
    const g = clone(base);
    const cup = g.cups[cupId]!;
    cup.cards = { ...cup.cards, wipeAfterTies };
    for (const f of firstRound(g)) run(g, f, noIncome);
    expect(cup.rounds[0]!.ties.every((t) => t.winner >= 0)).toBe(true);
    expect(stateProblems(g)).toEqual([]);
    const acc: number[] = [];
    for (const t of cup.rounds[0]!.ties) for (const id of g.clubs[t.winner]!.squad) acc.push(g.players.find((p) => p.id === id)!.yellowAcc[1]!);
    return acc;
  }

  for (const [name, run] of ENGINES) {
    it(`${name}: kural bu turu gösteriyorsa turu geçenlerin tek sarıları silinir; göstermiyorsa birikim sonraki tura taşınır`, () => {
      const ties = base.cups[cupId]!.rounds[0]!.ties.length;
      expect(ties).toBeGreaterThan(0);
      // Ulusal kupanın varsayılan kuralı (silme yok): bu turda sarı gören oyuncunun birikimi durur.
      expect(base.cups[cupId]!.cards.wipeAfterTies).toBe(0);
      expect(playRound(run, 0).some((n) => n === 1)).toBe(true);
      // Kural bu turu gösteriyor: turun son maçında görülen sarılar dahil hepsi silinir.
      const wiped = playRound(run, ties);
      expect(wiped.length).toBeGreaterThan(0);
      expect(wiped.every((n) => n === 0)).toBe(true);
      // Başka bir turu gösteren kural bu turda silmez.
      expect(playRound(run, ties * 2).some((n) => n === 1)).toBe(true);
    });
  }
});

describe('lig kart kuralları veri paketinden sezona göre okunur', () => {
  const league: PackLeague = { name: 'Deneme', short: 'DNM', clubs: 18, promoted: 3, relegated: 0, weekday: 6, repTop: 4000, repBottom: 3000 };

  it('paket vermediyse oyun varsayılanı; sezon değişikliği başladığı sezondan itibaren geçerlidir', () => {
    const changing: PackLeague = { ...league, changes: [{ from: 2028, redBan: [1, 3] }, { from: 2030, carryRed: false }] };
    const defaults = { redBan: BALANCE.sim.redBan, carryRed: BALANCE.discipline.carryRed[0], wipeAfterTies: 0, wipeAfterQual: false };
    expect(leagueRules(league, 2030).cards).toEqual(defaults);
    expect(leagueRules(changing, 2027).cards).toEqual(defaults);
    expect(leagueRules(changing, 2028).cards).toMatchObject({ redBan: [1, 3], carryRed: defaults.carryRed });
    expect(leagueRules(changing, 2031).cards).toMatchObject({ redBan: [1, 3], carryRed: false });
  });

  it('paket doğrulaması bozuk kart kuralını reddeder', () => {
    const withChange = (change: Record<string, unknown>): unknown => {
      const raw = JSON.parse(JSON.stringify(DEFAULT_PACK)) as { nations: { leagues: Record<string, unknown>[] }[] };
      raw.nations[0]!.leagues[0]!.changes = [{ from: 2028, ...change }];
      return raw;
    };
    expect(() => validatePack(withChange({ redBan: [1, 3], carryRed: false }))).not.toThrow();
    expect(() => validatePack(withChange({ redBan: [0, 2] }))).toThrow();
    expect(() => validatePack(withChange({ redBan: [1, 2, 3] }))).toThrow();
    expect(() => validatePack(withChange({ redBan: [1, 9] }))).toThrow();
    expect(() => validatePack(withChange({ carryRed: 1 }))).toThrow();
  });
});
