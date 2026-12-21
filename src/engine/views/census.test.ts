import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packSquadTeams } from '../datapack/schema';
import { deserializeGame, serializeGame } from '../save/save';
import { createGame } from '../sim/newGame';
import { dataInfoView } from './data';
import { startStatus } from '../world/startStatus';
import { CENSUS_MISSING, worldCensus } from './census';

const SIX = [0, 1, 2, 3, 4, 5];
const WORLDS = [
  ['tek ülke', {}],
  ['altı ülke', { nations: SIX }],
  ['altı ülke + kıta havuzu', { nations: SIX, light: true }],
] as const;

describe('dünya sayımı (V4 A1): rapor ve ekran aynı sorguyu okur', () => {
  const status = startStatus(DEFAULT_PACK, fromYmd(2026, 7, 1));
  const packTotal = packSquadTeams(DEFAULT_PACK.nations).reduce((n, t) => n + t.players.length, 0);

  for (const [name, options] of WORLDS) {
    it(`${name}: her futbolcu bir kez sayılır; kiralıklar iki kez sayılmaz; sayım başlangıç durumuyla tutar`, () => {
      const game = createGame({ seed: 'v4-ayar-1', managerName: 'Test Menajer', clubId: 0, ...options });
      const c = worldCensus(game);
      expect(c.pack).toBe(packTotal);
      const parts = [c.league, c.light].reduce((n, g) => n + g.club.named + g.club.generated + g.u19.named + g.u19.generated + g.reserveGroup.named + g.reserveGroup.generated, 0) + c.free.named + c.free.generated;
      expect(c.total).toBe(parts);
      // Tek kopya: A takım + serbest = oyuncu listesi; U19 ayrı listede. Kiralık oyuncu yalnız oynadığı kulüpte sayılır.
      expect(c.total).toBe(game.players.length + game.clubs.reduce((n, club) => n + club.u19.length + club.reserve.length, 0));
      expect(c.league.club.named + c.league.club.generated + c.light.club.named + c.light.club.generated).toBe(game.clubs.reduce((n, club) => n + club.squad.length, 0));
      const loans = game.players.filter((p) => p.loan !== null).length;
      expect(c.league.loans + c.league.loansExternal + c.light.loans + c.light.loansExternal).toBe(loans);
      for (const club of game.clubs) for (const id of club.loanedOut) expect(club.squad).not.toContain(id);
      // Adlı oyuncular: başlangıç durumu listesindeki (`startStatus`) dünyalarla birebir.
      const pool = 'light' in options && options.light === true;
      // Yüklü ülkeler: kulübü dünyada olan ülkeler (ligi oynananlar ve, havuz açıksa, hafif kıta ülkeleri).
      const loaded = new Set(game.clubs.map((club) => game.nations[club.nation]!.code));
      const expected = status.filter((s) => (s.world === 'league' || (pool && s.world === 'pool')) && (s.at === null ? loaded.has(s.nation) : loaded.has(s.at.slice(0, s.at.indexOf('|')))));
      const expectedFree = expected.filter((s) => s.reason === 'free').length;
      expect(c.free.named).toBe(expectedFree);
      expect(c.inWorld).toBe(expected.filter((s) => s.reason !== 'free').length + expectedFree);
      // Geçici kadro fazlası: yalnız planı aşan kulüplerden; tescil sayımı ayrı.
      const over = game.clubs.filter((club) => !game.world.light.includes(club.nation)).map((club) => club.squad.length - BALANCE.world.squadSize).filter((n) => n > 0);
      expect(c.surplus).toMatchObject({ plan: BALANCE.world.squadSize, clubs: over.length, players: over.reduce((a, b) => a + b, 0), max: Math.max(0, ...over) });
      // Dünyaya girmeyenler nedene göre (V4 A1.1): paket = giren + girmeyen; başlangıçta sonradan ayrılan yok.
      expect(c.inWorld + c.missing.reduce((a, b) => a + b, 0)).toBe(c.pack);
      expect(c.missing[CENSUS_MISSING.indexOf('left')]).toBe(0);
      for (const reason of ['capped', 'abroad'] as const) expect(c.missing[CENSUS_MISSING.indexOf(reason)]).toBe(status.filter((s) => s.reason === reason).length);
      // Ekran aynı sayımı gösterir; kayıt yükleme sayımı değiştirmez.
      expect(dataInfoView(game).census).toEqual(c);
      if (name === 'tek ülke') expect(worldCensus(deserializeGame(serializeGame(game)))).toEqual(c);
    });
  }
});
