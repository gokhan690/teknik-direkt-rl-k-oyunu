/**
 * B7: kart birikimi ve men cezaları yarışmanın kendi kapsamında ve o sezonun kuralıyla işler. Lig cezası Avrupa
 * (ya da ulusal kupa) maçında azalmaz; tam motor ve hızlı sonuç aynı kuralı kullanır.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { isContinental } from '../comp/cup';
import { endSeason, startSeason } from '../comp/season';
import { stateProblems } from '../model/integrity';
import type { Fixture, GameState, Player } from '../model/state';
import { simulateFixture } from '../sim/matchday';
import { quickFixture } from '../sim/quick';
import { newGame, newWorldGame } from '../testkit';
import { standardTerms } from '../transfer/contract';
import { cashDeal } from '../transfer/deal';
import { executeTransfer } from '../transfer/market';
import { playerOf } from '../world/lookup';
import { cardRules, carryBans, wipesAfterRound } from './discipline';
import { bookCards, fixtureDisc, serveBan, yellowLimitOf } from './stats';

const RED = BALANCE.sim.redBan;
let world: GameState | null = null;
const base = (): GameState => (world ??= newWorldGame('ceza', 0, [0, 1, 2, 3, 4, 5], [0]));
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const copy = (): GameState => clone(base());
const noIncome = () => 0;

const continentalFixture = (g: GameState): Fixture =>
  g.fixtures.find((f) => f.cup >= 0 && isContinental(g.cups[f.cup]!) && f.home >= 0 && f.away >= 0 && !f.played)!;

describe('ceza yalnızca kendi kapsamındaki maçta azalır', () => {
  for (const [name, run] of [['tam motor', simulateFixture], ['hızlı sonuç', quickFixture]] as const) {
    it(`${name}: lig ve ulusal kupa cezası Avrupa maçında azalmaz, kıta cezası azalır`, () => {
      const g = copy();
      const f = continentalFixture(g);
      expect(fixtureDisc(g, f)).toBe(2);
      const squad = g.clubs[f.home]!.squad.map((id) => playerOf(g, id));
      const [league, cup, euro] = [squad[0]!, squad[1]!, squad[2]!];
      league.susp = [2, 0, 0];
      league.suspRed = [2, 0, 0];
      cup.susp = [0, 1, 0];
      euro.susp = [0, 0, 1];
      run(g, f, noIncome);
      expect(f.played).toBe(true);
      // Lig ve kupa cezalısı bu maçta oynayabilir ve kart görebilir: kıta hanesi yalnız o zaman dolar, öbür haneler değişmez.
      expect(league.susp.slice(0, 2)).toEqual([2, 0]);
      expect(league.suspRed!.slice(0, 2)).toEqual([2, 0]);
      expect(cup.susp.slice(0, 2)).toEqual([0, 1]);
      for (const p of [league, cup]) if (p.stats.reds === 0) expect(p.susp[2]).toBe(0);
      // Kıta cezalısı bu maçı kaçırdı: cezası düştü, sahaya çıkmadı.
      expect(euro.susp).toEqual([0, 0, 0]);
      expect(euro.stats.apps + euro.stats.subs).toBe(0);
      expect(stateProblems(g)).toEqual([]);
    });

    it(`${name}: lig maçında yalnızca lig cezası azalır`, () => {
      const g = copy();
      const f = g.fixtures.find((x) => x.cup < 0 && !x.played)!;
      const squad = g.clubs[f.away]!.squad.map((id) => playerOf(g, id));
      const [league, euro] = [squad[0]!, squad[1]!];
      league.susp = [2, 0, 0];
      league.suspRed = [1, 0, 0];
      euro.susp = [0, 0, 2];
      run(g, f, noIncome);
      expect(league.susp).toEqual([1, 0, 0]);
      expect(league.suspRed).toEqual([1, 0, 0]);
      expect(euro.susp[2]).toBe(2);
    });
  }
});

describe('kart → ceza çevirisi', () => {
  const fresh = (): Player => clone(base().players[0]!);

  it('sarı kartı olan oyuncu doğrudan kırmızı görürse sarısı birikimde kalır; ikinci sarıdan kırmızıda kalmaz', () => {
    const direct = fresh();
    expect(bookCards(direct, 1, true, 0, 4, RED)).toBe(2);
    expect(direct.yellowAcc).toEqual([1, 0, 0]);
    expect(direct.susp).toEqual([RED[1], 0, 0]);
    expect(direct.suspRed).toEqual([RED[1], 0, 0]);
    const second = fresh();
    expect(bookCards(second, 2, true, 0, 4, RED)).toBe(2);
    expect(second.yellowAcc).toEqual([0, 0, 0]);
    expect(second.susp).toEqual([RED[0], 0, 0]);
  });

  it('sarı birikimi yarışmanın kendi sınırıyla cezaya döner; kapsamlar birbirine karışmaz', () => {
    const g = base();
    const league = g.fixtures.find((f) => f.cup < 0)!;
    const euro = continentalFixture(g);
    const p = fresh();
    const leagueLimit = yellowLimitOf(g, league);
    const euroLimit = yellowLimitOf(g, euro);
    expect(leagueLimit).toBe(g.comps[league.comp]!.rules.yellowLimit);
    expect(euroLimit).toBe(g.cups[euro.cup]!.yellowLimit);
    for (let i = 0; i < leagueLimit - 1; i++) expect(bookCards(p, 1, false, 0, leagueLimit, RED)).toBe(0);
    for (let i = 0; i < euroLimit - 1; i++) expect(bookCards(p, 1, false, 2, euroLimit, RED)).toBe(0);
    expect(p.susp).toEqual([0, 0, 0]);
    expect(bookCards(p, 1, false, 2, euroLimit, RED)).toBe(1);
    expect(p.susp).toEqual([0, 0, 1]);
    expect(p.suspRed).toEqual([0, 0, 0]);
    expect(p.yellowAcc).toEqual([leagueLimit - 1, 0, 0]);
  });

  it('ceza çekilirken önce sarıdan gelen pay düşer', () => {
    const p = fresh();
    p.susp = [3, 0, 0];
    p.suspRed = [2, 0, 0];
    serveBan(p, 0);
    expect([p.susp[0], p.suspRed[0]]).toEqual([2, 2]);
    serveBan(p, 0);
    expect([p.susp[0], p.suspRed[0]]).toEqual([1, 1]);
    serveBan(p, 2);
    expect(p.susp).toEqual([1, 0, 0]);
  });
});

describe('sezon ve federasyon kuralları', () => {
  it('sezon devrinde birikim ve sarıdan gelen ceza biter, kırmızıdan kalan ceza aynı kapsamda taşınır', () => {
    const g = newGame('ceza-devir');
    const p = g.players.find((x) => x.clubId === 0)!;
    p.susp = [3, 1, 2];
    p.suspRed = [2, 0, 2];
    p.yellowAcc = [3, 1, 2];
    const q = g.players.find((x) => x.clubId === 1)!;
    q.susp = [1, 0, 0];
    q.yellowAcc = [2, 0, 0];
    endSeason(g);
    startSeason(g);
    expect(p.susp).toEqual([2, 0, 2]);
    expect(p.suspRed).toEqual([2, 0, 2]);
    expect(p.yellowAcc).toEqual([0, 0, 0]);
    expect(q.susp).toEqual([0, 0, 0]);
    expect(q.yellowAcc).toEqual([0, 0, 0]);
    expect(stateProblems(g)).toEqual([]);
    // Taşınan ceza yeni sezonun ilk lig maçında çekilir.
    const first = g.fixtures.find((f) => f.cup < 0 && (f.home === p.clubId || f.away === p.clubId))!;
    simulateFixture(g, first, noIncome);
    expect(p.susp).toEqual([1, 0, 2]);
    expect(p.stats.apps + p.stats.subs).toBe(0);
  });

  it('taşınma kartın görüldüğü yarışmanın kuralıdır: taşımayan yarışmada görülen kırmızının cezası sezonla biter', () => {
    const p = clone(base().players[0]!);
    // Lig kuralı taşır (2 maç doğrudan kırmızı); ulusal kupanın kuralı taşımaz; kıta kupası taşır.
    bookCards(p, 0, true, 0, 4, [1, 2], true);
    bookCards(p, 0, true, 1, 2, [1, 3], false);
    bookCards(p, 2, true, 2, 3, [1, 2], true);
    expect(p.susp).toEqual([2, 3, 1]);
    expect(p.suspRed).toEqual([2, 0, 1]);
    carryBans(p);
    expect(p.susp).toEqual([2, 0, 1]);
    expect(p.suspRed).toEqual([2, 0, 1]);
    expect(p.yellowAcc).toEqual([0, 0, 0]);
  });

  it('yarışmaların varsayılan kart kuralları denge sabitlerinden kurulur; yalnızca kıta kupası sezon içinde sarı siler', () => {
    for (let disc = 0; disc < 3; disc++) {
      const rules = cardRules(disc);
      expect(rules.redBan).toEqual(BALANCE.sim.redBan);
      expect(rules.carryRed).toBe(BALANCE.discipline.carryRed[disc]);
      expect(rules.wipeAfterTies).toBe(disc === 2 ? BALANCE.discipline.wipeAfterTies : 0);
      expect(rules.wipeAfterQual).toBe(disc === 2);
    }
    expect(cardRules(0, { redBan: [2, 4], carryRed: false })).toMatchObject({ redBan: [2, 4], carryRed: false });
  });

  it('başka ülkeye giden oyuncunun lig ve ulusal kupa cezası kalkar, kıta cezası sürer; aynı ülkede ceza sürer', () => {
    const g = copy();
    const home = g.clubs.find((c) => c.nation === 0)!;
    const abroad = g.clubs.find((c) => c.nation === 1)!;
    const sameNation = g.clubs.find((c) => c.nation === 0 && c.id !== home.id && c.comp !== home.comp)!;
    const [a, b] = home.squad.map((id) => playerOf(g, id));
    for (const p of [a!, b!]) {
      p.susp = [2, 1, 1];
      p.suspRed = [2, 0, 1];
      p.yellowAcc = [3, 1, 2];
    }
    executeTransfer(g, a!, abroad, cashDeal(1_000_000), standardTerms(g, a!, abroad, 3));
    expect(a!.susp).toEqual([0, 0, 1]);
    expect(a!.suspRed).toEqual([0, 0, 1]);
    expect(a!.yellowAcc).toEqual([0, 0, 2]);
    executeTransfer(g, b!, sameNation, cashDeal(1_000_000), standardTerms(g, b!, sameNation, 3));
    expect(b!.susp).toEqual([2, 1, 1]);
    expect(b!.yellowAcc).toEqual([3, 1, 2]);
    expect(stateProblems(g)).toEqual([]);
  });

  it('kupada tek sarıların silindiği tur kupanın kendi kuralıdır (kıta kupasında çeyrek final; ulusal kupada yok)', () => {
    const g = base();
    const continental = g.cups.find((c) => c.nation < 0)!;
    const national = g.cups.find((c) => c.nation >= 0 && c.kind === 0)!;
    expect(continental.cards).toMatchObject({ wipeAfterTies: 4, wipeAfterQual: true });
    expect(national.cards).toMatchObject({ wipeAfterTies: 0, wipeAfterQual: false });
    expect(wipesAfterRound(continental, 4)).toBe(true);
    expect(wipesAfterRound(continental, 2)).toBe(false);
    expect(wipesAfterRound(continental, 8)).toBe(false);
    expect(wipesAfterRound(national, 4)).toBe(false);
    // Kural kupayla birlikte saklanır: başka bir turda silen kupa o turu bekler.
    expect(wipesAfterRound({ ...continental, cards: { ...continental.cards, wipeAfterTies: 2 } }, 2)).toBe(true);
  });
});
