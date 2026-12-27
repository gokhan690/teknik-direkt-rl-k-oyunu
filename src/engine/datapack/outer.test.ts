/** Avrupa dışı ligler (şema v26): ayrı veri dosyası ana paketin üstüne eksiksiz biner, ana paketi hiç değiştirmez. */

import { describe, expect, it } from 'vitest';
import { leagueRules } from '../comp/rules';
import { DEFAULT_PACK } from './defaultPack';
import { OUTER_NATIONS, withOuter } from './outer';
import { OUTER_LEAGUES, OUTER_NATIONALITIES } from './outerLeagues';
import { packKeys, packRules, packSquadTeams, validatePack, withRules } from './schema';

const plain = (name: string) => name.normalize('NFD').replace(/[^\p{L}\p{N}]/gu, '').toLocaleLowerCase('en');

describe('Avrupa dışı ligler: veri', () => {
  const full = withOuter(OUTER_NATIONS);

  it('seçim yokken paketin kendisidir; aynı seçim hep aynı nesnedir; bilinmeyen ülke bir şey açmaz', () => {
    expect(withOuter([])).toBe(DEFAULT_PACK);
    expect(withOuter([0, 1])).toBe(DEFAULT_PACK);
    expect(withOuter(OUTER_NATIONS)).toBe(full);
    expect(withOuter([...OUTER_NATIONS].reverse())).toBe(full);
    expect(withOuter([OUTER_NATIONS[0]!])).not.toBe(full);
  });

  it('paket doğrulamasından geçer: 18 + 20 + 30 kulüp, her kadroda en az üç kaleci ve en çok 32 oyuncu', () => {
    expect(() => validatePack(JSON.parse(JSON.stringify(full)))).not.toThrow();
    expect(OUTER_NATIONS.map((n) => full.nations[n]!.code)).toEqual(['BRA', 'USA', 'KSA']);
    const teams = OUTER_NATIONS.map((n) => full.nations[n]!.leagues[0]!.teams!);
    expect(teams.map((t) => t.length)).toEqual([20, 30, 18]);
    for (const team of teams.flat()) {
      expect(team.players!.length, team.name).toBeGreaterThanOrEqual(18);
      expect(team.players!.length, team.name).toBeLessThanOrEqual(32);
      expect(team.players!.filter((p) => p.pos === 'G').length, team.name).toBeGreaterThanOrEqual(2);
    }
    const usa = teams[1]!;
    expect([usa.filter((t) => t.conf === 0).length, usa.filter((t) => t.conf === 1).length]).toEqual([15, 15]);
  });

  it('ana pakete dokunmaz: ülke sırası, kulüpler ve oyuncu kimlikleri aynıdır; yeni kimlikler çakışmaz', () => {
    expect(full.nations.slice(0, DEFAULT_PACK.nations.length).map((n) => n.code)).toEqual(DEFAULT_PACK.nations.map((n) => n.code));
    DEFAULT_PACK.nations.forEach((nation, i) => {
      if (!OUTER_NATIONS.includes(i)) expect(full.nations[i]).toBe(nation);
    });
    const before = packKeys(DEFAULT_PACK);
    const after = packKeys(full);
    for (const [player, key] of before) expect(after.get(player)).toBe(key);
    expect(new Set(after.values()).size).toBe(after.size);
    const mine = OUTER_NATIONS.flatMap((n) => full.nations[n]!.leagues[0]!.teams!.flatMap((t) => t.players!));
    expect(mine.length).toBeGreaterThan(1850);
    expect(after.size - before.size).toBe(mine.length);
    expect(mine.filter((p) => after.get(p)!.includes('~'))).toEqual([]);
  });

  it('adlar benzetilmiştir ve bütün pakette tektir: kulüp adı, kısa adı ve kodu öbür kulüplerle çakışmaz', () => {
    const teams = packSquadTeams(full.nations).map((t) => plain(t.name));
    expect(new Set(teams).size).toBe(teams.length);
    // Gerçek adla karşılaştırma `tests/veri/gercekDeger.test.ts` içindedir (gerçek adlar yalnız gömülü isim dosyasında durur).
  });

  it('kayıtta saklanan kurallar ligin bütün alanlarını taşır: veri sürümü değişse de lig aynı kurallarla sürer', () => {
    const saved = packRules(full);
    const again = withRules({ ...full, dataVersion: 'yeni' }, saved);
    full.nations.forEach((nation, i) => {
      nation.leagues.forEach((league, j) => {
        const { teams: _teams, ...rules } = league;
        expect(saved[i]!.leagues[j], nation.code).toEqual(rules);
        expect(leagueRules(again.nations[i]!.leagues[j]!, 2030), nation.code).toEqual(leagueRules(league, 2030));
      });
    });
    expect(again.nations[OUTER_NATIONS[1]!]!.leagues[0]!.title).toBe(8);
  });

  it('ek uyrukların ligi yoktur ve ana pakette bulunmazlar', () => {
    const known = new Set(DEFAULT_PACK.nations.map((n) => n.code));
    for (const nation of OUTER_NATIONALITIES) {
      expect(known.has(nation.code)).toBe(false);
      expect(nation.leagues).toEqual([]);
    }
    const all = new Set(full.nations.map((n) => n.code));
    for (const league of OUTER_LEAGUES) for (const team of league.leagues![0]!.teams!) for (const p of team.players!) if (p.nat !== undefined) expect(all.has(p.nat), p.nat).toBe(true);
  });
});
