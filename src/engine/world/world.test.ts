import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { hashValue } from '../core/hash';
import { deriveRng } from '../core/rng';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { P } from '../model/attrs';
import { newGame } from '../testkit';
import { tacticProblems } from '../tactics/tactic';
import { addPlayer, findPlayer, isAvailable, playerOf, removePlayers, squadOf } from './lookup';
import { pickName } from './names';
import { packNation, packOf } from './pack';
import type { DataPack } from '../datapack/schema';
import { generateWorld, leagueRep } from './worldgen';

const START = fromYmd(2026, 7, 1);
const world = (seed: string) => generateWorld(DEFAULT_PACK, seed, START, 2026, [0]);
const wholeWorld = (seed: string) => generateWorld(DEFAULT_PACK, seed, START, 2026);

describe('dünya üretimi', () => {
  it('aynı tohum aynı dünyayı, farklı tohum farklı dünyayı verir', () => {
    expect(hashValue(world('a'))).toBe(hashValue(world('a')));
    expect(hashValue(world('a'))).not.toBe(hashValue(world('b')));
  });

  it('36 kulüp, 2 lig, kulüp başına 26 oyuncu ve serbest oyuncular', () => {
    const w = world('sayim');
    expect(w.clubs).toHaveLength(36);
    expect(w.comps.map((c) => c.clubs.length)).toEqual([18, 18]);
    for (const club of w.clubs) {
      expect(club.squad).toHaveLength(BALANCE.world.squadSize);
      expect(club.id).toBe(w.clubs.indexOf(club));
      expect(w.comps[club.comp]!.clubs).toContain(club.id);
    }
    const free = w.players.filter((p) => p.clubId === null);
    expect(free).toHaveLength(BALANCE.world.freeAgents);
    expect(w.players).toHaveLength(36 * 26 + free.length);
    expect(w.nextPlayerId).toBe(w.players.length + 1);
  });

  it('kulüp adları ve kısaltmaları benzersizdir; gerçek kulüp adı üretilmez', () => {
    for (const seed of ['bir', 'iki', 'üç']) {
      const w = world(seed);
      expect(new Set(w.clubs.map((c) => c.name)).size).toBe(w.clubs.length);
      expect(new Set(w.clubs.map((c) => c.code)).size).toBe(w.clubs.length);
      const blocked = new Set(DEFAULT_PACK.nations[0]!.blockedClubs);
      for (const club of w.clubs) {
        expect(blocked.has(club.name), club.name).toBe(false);
        expect(club.code).toHaveLength(3);
        expect(club.name.length).toBeGreaterThan(3);
      }
    }
  });

  it('bütün ülkeler: 216 kulüp, adlar ve kısaltmalar benzersiz, gerçek kulüp adı yok, kodlar yalın harf', () => {
    const w = wholeWorld('hepsi');
    expect(w.clubs).toHaveLength(216);
    expect(w.comps).toHaveLength(12);
    expect(new Set(w.clubs.map((c) => c.name)).size).toBe(216);
    expect(new Set(w.clubs.map((c) => c.code)).size).toBe(216);
    const blocked = new Set(DEFAULT_PACK.nations.flatMap((n) => n.blockedClubs));
    for (const club of w.clubs) {
      expect(blocked.has(club.name), club.name).toBe(false);
      expect(club.code).toMatch(club.nation === 0 ? /^[A-ZÇĞİÖŞÜ0-9]{3}$/ : /^[A-Z0-9]{3}$/);
    }
    // Yalnızca Türkiye yüklendiğinde aynı Türk kulüpleri çıkar.
    const tur = world('hepsi');
    expect(w.clubs.filter((c) => c.nation === 0).map((c) => `${c.name}:${c.code}:${c.rep}`)).toEqual(tur.clubs.map((c) => `${c.name}:${c.code}:${c.rep}`));
    // Oyuncular kulübünün ülkesindendir; güçlü lig daha güçlü kadro kurar.
    const avg = (nation: number) => {
      const list = w.players.filter((p) => p.clubId !== null && w.clubs[p.clubId]!.nation === nation);
      return list.reduce((s, p) => s + p.ca, 0) / list.length;
    };
    expect(avg(1)).toBeGreaterThan(avg(0));
  });

  it('yabancı oyuncular: itibarlı kulüplerde daha çok, ülkenin yabancı sınırının altında', () => {
    const w = wholeWorld('yabanci');
    const foreign = (clubId: number) => w.players.filter((p) => p.clubId === clubId && p.nation !== w.clubs[clubId]!.nation).length;
    for (const club of w.clubs) {
      const limit = DEFAULT_PACK.nations[club.nation]!.foreignLimit;
      if (limit > 0) expect(foreign(club.id)).toBeLessThan(limit);
    }
    const share = (tier: number) => {
      const clubs = w.clubs.filter((c) => w.comps[c.comp]!.tier === tier);
      return clubs.reduce((n, c) => n + foreign(c.id), 0) / (clubs.length * BALANCE.world.squadSize);
    };
    expect(share(1)).toBeGreaterThan(0.15);
    expect(share(1)).toBeLessThan(0.45);
    expect(share(2)).toBeLessThan(share(1));
    // Üretilen (pakette adı verilmemiş) yabancı oyuncunun adı kendi ülkesinin havuzundan gelir.
    const listed = new Set(DEFAULT_PACK.nations.flatMap((n) => n.leagues.flatMap((l) => (l.teams ?? []).flatMap((t) => t.players.map((q) => `${q.first} ${q.last}`)))));
    const sample = w.players.find((p) => !listed.has(`${p.first} ${p.last}`) && p.clubId !== null && p.nation !== w.clubs[p.clubId]!.nation)!;
    expect(DEFAULT_PACK.nations[sample.nation]!.lastNames).toContain(sample.last);
  });

  it('her ülkenin ad havuzunda engelli birleşim üretilmez', () => {
    for (const nation of DEFAULT_PACK.nations) {
      const blocked = new Set(nation.blockedNames);
      const rng = deriveRng('adlar', nation.code);
      for (let i = 0; i < 2000; i++) {
        const name = pickName(rng, nation);
        expect(blocked.has(`${name.first} ${name.last}`)).toBe(false);
      }
    }
  });

  it('engelli ad-soyad birleşimi üretilmez', () => {
    const nation = DEFAULT_PACK.nations[0]!;
    const blocked = new Set(nation.blockedNames);
    const rng = deriveRng('adlar');
    for (let i = 0; i < 5000; i++) {
      const name = pickName(rng, nation);
      expect(blocked.has(`${name.first} ${name.last}`)).toBe(false);
    }
  });

  it('her kadroda en az iki kaleci ve geçerli bir ilk 11 vardır', () => {
    const w = world('kadro');
    const byId = new Map(w.players.map((p) => [p.id, p]));
    for (const club of w.clubs) {
      const keepers = club.squad.filter((id) => byId.get(id)!.pos[P.GK]! >= 15);
      expect(keepers.length).toBeGreaterThanOrEqual(2);
      expect(tacticProblems(club.tactic, new Set(club.squad))).toEqual([]);
      for (const id of club.squad) {
        const p = byId.get(id)!;
        expect(p.clubId).toBe(club.id);
        expect(p.contract).not.toBeNull();
        expect(p.contract!.end).toBeGreaterThan(START);
        const age = ageOn(p.birth, START);
        expect(age).toBeGreaterThanOrEqual(16);
        expect(age).toBeLessThanOrEqual(38);
      }
      expect(club.fin.wageBudget).toBeGreaterThan(0);
      expect(club.fin.balance).toBeGreaterThan(0);
    }
  });

  it('üst lig alt ligden, itibarlı kulüp itibarsızdan güçlüdür', () => {
    const w = world('guc');
    const avg = (clubId: number) => {
      const squad = w.players.filter((p) => p.clubId === clubId).sort((a, b) => b.ca - a.ca).slice(0, 11);
      return squad.reduce((s, p) => s + p.ca, 0) / squad.length;
    };
    const tier = (comp: number) => w.comps[comp]!.clubs.reduce((s, id) => s + avg(id), 0) / 18;
    expect(tier(0)).toBeGreaterThan(tier(1) + 5);
    const league = DEFAULT_PACK.nations[0]!.leagues[0]!;
    expect(leagueRep(league, 0)).toBe(league.repTop);
    expect(leagueRep(league, 17)).toBe(league.repBottom);
    expect(leagueRep(league, 5)).toBeGreaterThan(leagueRep(league, 6));
  });
});

describe('hazır kadro adları', () => {
  const line = (pos: number[]) => {
    const best = pos.indexOf(Math.max(...pos));
    return best === P.GK ? 'G' : best <= P.WBR ? 'D' : best <= P.MR ? 'M' : 'F';
  };

  it('yerleşik paket: kulüpler paketteki sırayla ve adla gelir; adlı oyuncular kadrodadır', () => {
    const w = wholeWorld('adlar');
    let clubId = 0;
    DEFAULT_PACK.nations.forEach((nation, ni) => {
      for (const league of nation.leagues) {
        for (const team of league.teams ?? []) {
          const club = w.clubs[clubId++]!;
          expect(club.name).toBe(team.name);
          expect(club.city).toBe(team.city);
          expect(club.nation).toBe(ni);
          const squad = w.players.filter((p) => p.clubId === club.id);
          const full = new Set(squad.map((p) => `${p.first} ${p.last}`));
          const keepers = team.players.filter((p) => p.pos === 'G').length;
          const expected = team.players.filter((p, i) => p.pos !== 'G' || team.players.slice(0, i).filter((q) => q.pos === 'G').length < 3);
          for (const p of expected) expect(full.has(`${p.first} ${p.last}`), `${team.name}: ${p.first} ${p.last}`).toBe(true);
          expect(keepers).toBeLessThanOrEqual(3);
          const limit = nation.foreignLimit;
          if (limit > 0) expect(squad.filter((p) => p.nation !== ni).length, team.name).toBeLessThanOrEqual(limit - 2);
        }
      }
    });
    expect(clubId).toBe(216);
  });

  it('ilk ad hattının en yetenekli oyuncusuna gider; yetenekler değişmez; uyruk paketteyse uygulanır', () => {
    const pack = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
    for (const nation of pack.nations) for (const league of nation.leagues) delete league.teams;
    const plain = generateWorld(pack, 'kadro', START, 2026, [0]);
    pack.nations[0]!.leagues[0]!.teams = [{
      name: 'Deneme Kulübü', short: 'Deneme', city: 'Ankara', colors: ['#112233', '#ffffff'],
      players: [
        { first: 'Bir', last: 'Forvet', pos: 'F', nat: 'ENG' },
        { first: 'İki', last: 'Kaleci', pos: 'G', nat: 'TUR' },
        { first: 'Üç', last: 'Bilinmez', pos: 'D', nat: 'BRA' },
      ],
    }];
    const named = generateWorld(pack, 'kadro', START, 2026, [0]);
    const before = plain.players.filter((p) => p.clubId === 0);
    const after = named.players.filter((p) => p.clubId === 0);
    expect(after.map((p) => p.ca)).toEqual(before.map((p) => p.ca));
    expect(after.map((p) => p.attrs)).toEqual(before.map((p) => p.attrs));
    // Diğer kulüpler etkilenmez.
    expect(hashValue(named.players.filter((p) => p.clubId === 1))).toBe(hashValue(plain.players.filter((p) => p.clubId === 1)));
    const forward = after.find((p) => p.last === 'Forvet')!;
    expect(line(forward.pos)).toBe('F');
    expect(forward.ca).toBe(Math.max(...before.filter((p) => line(p.pos) === 'F').map((p) => p.ca)));
    expect(forward.nation).toBe(pack.nations.findIndex((n) => n.code === 'ENG'));
    const keeper = after.find((p) => p.last === 'Kaleci')!;
    expect(line(keeper.pos)).toBe('G');
    expect(keeper.nation).toBe(0);
    expect(line(after.find((p) => p.last === 'Bilinmez')!.pos)).toBe('D');
    expect(after.filter((p) => ['Forvet', 'Kaleci', 'Bilinmez'].includes(p.last))).toHaveLength(3);
  });
});

describe('oyuncu dizini', () => {
  it('kimlikten oyuncu bulur; ekleme ve çıkarmadan sonra güncel kalır', () => {
    const g = newGame('dizin');
    const first = g.players[0]!;
    expect(findPlayer(g, first.id)).toBe(first);
    expect(findPlayer(g, 999999)).toBeUndefined();
    expect(() => playerOf(g, 999999)).toThrow();

    const copy = { ...g.players[1]!, id: g.nextPlayerId++, clubId: null, contract: null };
    addPlayer(g, copy);
    expect(findPlayer(g, copy.id)).toBe(copy);

    removePlayers(g, new Set([copy.id]));
    expect(findPlayer(g, copy.id)).toBeUndefined();
    expect(findPlayer(g, first.id)).toBe(first);
  });

  it('squadOf kadrodaki oyuncuları kadro sırasıyla verir', () => {
    const g = newGame('dizin');
    const club = g.clubs[7]!;
    expect(squadOf(g, club).map((p) => p.id)).toEqual(club.squad);
  });

  it('sakat ve cezalı oyuncu oynayamaz; iyileşme günü oynayabilir', () => {
    const g = newGame('dizin');
    const p = g.players[0]!;
    expect(isAvailable(p, g.today)).toBe(true);
    p.injury = { kind: 1, until: g.today + 3 };
    expect(isAvailable(p, g.today + 2)).toBe(false);
    expect(isAvailable(p, g.today + 3)).toBe(true);
    p.injury = null;
    p.susp = 1;
    expect(isAvailable(p, g.today)).toBe(false);
  });

  it('paket: yerleşik pakette durum paketi taşımaz', () => {
    const g = newGame('paket');
    expect(g.pack).toBeNull();
    expect(packOf(g)).toBe(DEFAULT_PACK);
    expect(packNation(g, 0).code).toBe('TUR');
    expect(packNation(g, 5).code).toBe('FRA');
    expect(() => packNation(g, 6)).toThrow();
  });
});
