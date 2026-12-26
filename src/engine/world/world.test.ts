import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { hashValue } from '../core/hash';
import { deriveRng } from '../core/rng';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { annualIncome } from '../finance/income';
import { P } from '../model/attrs';
import { newGame } from '../testkit';
import { tacticProblems } from '../tactics/tactic';
import { addPlayer, findPlayer, isAvailable, playerOf, removePlayers, squadOf } from './lookup';
import { pickName } from './names';
import { packNation, packOf, packTeam } from './pack';
import { packSquadTeams, type DataPack } from '../datapack/schema';
import { generateWorld, leagueRep, planSquad, repTarget, worldRoster } from './worldgen';
import { startStatus } from './startStatus';

const START = fromYmd(2026, 7, 1);
const world = (seed: string) => generateWorld(DEFAULT_PACK, seed, START, 2026, [0]);
const wholeWorld = (seed: string) => generateWorld(DEFAULT_PACK, seed, START, 2026);
const roster = worldRoster(DEFAULT_PACK, START);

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
      // Kadro 26'dır; başlangıçta eski kulübüne dönen kayıtlı oyuncu dolu kadroyu aşabilir (adlı oyuncu düşmez).
      const named = club.squad.filter((id) => w.players.find((p) => p.id === id)!.data !== null).length;
      expect(club.squad).toHaveLength(Math.max(BALANCE.world.squadSize, named));
      expect(club.id).toBe(w.clubs.indexOf(club));
      expect(w.comps[club.comp]!.clubs).toContain(club.id);
    }
    const free = w.players.filter((p) => p.clubId === null);
    // Paketteki, başlangıçta kulüpsüz olduğu kaynakla bilinen oyuncular rastgele serbest oyunculara eklenir.
    const namedFree = DEFAULT_PACK.nations[0]!.leagues.flatMap((l) => l.teams ?? []).flatMap((t) => t.players)
      .filter((p) => p.move?.free === true && p.move.date > '2026-07-01').length;
    expect(free.filter((p) => p.data)).toHaveLength(namedFree);
    expect(free).toHaveLength(BALANCE.world.freeAgents + namedFree);
    expect(w.players).toHaveLength(w.clubs.reduce((n, c) => n + c.squad.length, 0) + free.length);
    // V4: geliş tarihi öne alınmaz. Sonradan başka kulübe giden kayıtlı oyuncu 1 Temmuz'da eski kulübündedir; kadro
    // planı doluysa kulüp geçici olarak plandan kalabalık başlar. Fazlalık yalnız bu dönenlerden doğar.
    const returning = new Map<string, number>();
    for (const s of startStatus(DEFAULT_PACK, fromYmd(2026, 7, 1))) if (s.reason === 'oldClub' && s.at) returning.set(s.at, (returning.get(s.at) ?? 0) + 1);
    let surplus = 0;
    for (const club of w.clubs) {
      const over = Math.max(0, club.squad.length - BALANCE.world.squadSize);
      surplus += over;
      expect(over, club.name).toBeLessThanOrEqual(returning.get(`${DEFAULT_PACK.nations[0]!.code}|${club.name}`) ?? 0);
    }
    expect(w.clubs.reduce((n, c) => n + c.squad.length, 0)).toBe(36 * 26 + surplus);
    // V3: kadro planına sığmayan adlı gençler U19'da başlar; kimlikleri A takım oyuncularından sonra gelir.
    const youth = w.clubs.flatMap((c) => c.u19);
    expect(youth.length).toBeGreaterThan(0);
    for (const p of youth) expect(p.data !== null && p.contract === null && w.clubs[p.clubId!]!.u19.includes(p)).toBe(true);
    expect(Math.min(...youth.map((p) => p.id))).toBe(w.players.length + 1);
    // V4.1: rezerv (kadro dışı) oyuncuların kimlikleri gençlerden sonra gelir.
    expect(w.nextPlayerId).toBe(w.players.length + youth.length + w.clubs.reduce((n, c) => n + c.reserve.length, 0) + 1);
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

  it('bütün ülkeler: 222 kulüp, adlar ve kısaltmalar benzersiz, gerçek kulüp adı yok, kodlar yalın harf', () => {
    const w = wholeWorld('hepsi');
    expect(w.clubs).toHaveLength(222);
    expect(w.comps).toHaveLength(12);
    expect(new Set(w.clubs.map((c) => c.name)).size).toBe(222);
    expect(new Set(w.clubs.map((c) => c.code)).size).toBe(222);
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
      if (limit > 0) expect(foreign(club.id)).toBeLessThanOrEqual(limit);
    }
    const share = (tier: number) => {
      const clubs = w.clubs.filter((c) => w.comps[c.comp]!.tier === tier);
      return clubs.reduce((n, c) => n + foreign(c.id), 0) / (clubs.length * BALANCE.world.squadSize);
    };
    expect(share(1)).toBeGreaterThan(0.15);
    expect(share(1)).toBeLessThan(0.7);
    expect(share(2)).toBeLessThan(share(1));
    // Üretilen (pakette adı verilmemiş) yabancı oyuncunun adı kendi ülkesinin havuzundan gelir.
    const listed = new Set(packSquadTeams(DEFAULT_PACK.nations).flatMap((t) => t.players.map((q) => `${q.first} ${q.last}`)));
    const sample = w.players.find((p) => !p.data && !listed.has(`${p.first} ${p.last}`) && p.clubId !== null && p.nation !== w.clubs[p.clubId]!.nation)!;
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
        expect(age).toBeLessThanOrEqual(42);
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
  it('kulüp künyesi paketten gelir: stad kapasitesi, stad adı ve başkan', () => {
    const g = newGame('kunye');
    let checked = 0;
    for (const club of g.clubs) {
      const team = packTeam(g, club);
      if (!team) continue;
      checked++;
      if (team.cap !== undefined) expect(club.stadium, club.name).toBe(team.cap);
      expect(team.ground ?? '', club.name).not.toBe('');
      expect(team.president ?? '', club.name).not.toBe('');
    }
    expect(checked).toBe(g.clubs.length);
    expect(packTeam(g, { ...g.clubs[0]!, name: 'Olmayan Kulüp' })).toBeNull();
  });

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
          // Başlangıç kadrosu `worldRoster`dan: başlangıçtan (1 Temmuz) sonra bu kulübe gelen oyuncu başlangıçta burada
          // değildir (eski kulübünde ya da serbesttir); eski kulübü dolu olsa da geliş öne alınmaz (V4).
          const expected = roster.squads.get(`${nation.code}|${team.name}`)!;
          for (const p of team.players.filter((q) => q.move && q.move.date > '2026-07-01')) {
            expect(full.has(`${p.first} ${p.last}`), `${team.name}: ${p.first} ${p.last}`).toBe(false);
          }
          for (const p of expected) expect(full.has(`${p.first} ${p.last}`), `${team.name}: ${p.first} ${p.last}`).toBe(true);
          // Adlı oyuncu kendi uyruğuyla doğar: sınır dolsa da uyruk değişmez, bilinmeyen kod yoktur.
          const byName = new Map(squad.map((p) => [`${p.first} ${p.last}`, p]));
          for (const p of expected) {
            const born = DEFAULT_PACK.nations[byName.get(`${p.first} ${p.last}`)!.nation]!.code;
            expect(born, `${team.name}: ${p.first} ${p.last}`).toBe(p.nat ?? nation.code);
          }
          // Gerçek kadrolarda dördüncü kaleci olağandır; dördü yalnız tahminsiz (kaynaklı) kaleciler aşabilir.
          const keepers = expected.filter((p) => p.pos === 'G');
          expect(keepers.length).toBeLessThanOrEqual(Math.max(4, keepers.filter((p) => !p.est).length));
          const limit = nation.foreignLimit;
          if (limit > 0) expect(squad.filter((p) => p.nation !== ni).length, team.name).toBeLessThanOrEqual(limit);
        }
      }
    });
    expect(clubId).toBe(222);
  });

  it('kulüp itibarı paketten gelir (±60); itibar merdiveni lig sırasına göre azalır', () => {
    const w = wholeWorld('itibar');
    let clubId = 0;
    for (const nation of DEFAULT_PACK.nations) {
      for (const league of nation.leagues) {
        for (const team of league.teams ?? []) {
          const club = w.clubs[clubId++]!;
          expect(team.rep, team.name).toBeDefined();
          expect(Math.abs(club.rep - team.rep!), team.name).toBeLessThanOrEqual(60);
        }
        expect(repTarget(league, 0)).toBe(Math.max(...league.teams!.map((t) => t.rep!)));
        expect(repTarget(league, league.clubs - 1)).toBe(Math.min(...league.teams!.map((t) => t.rep!)));
        for (let i = 1; i < league.clubs; i++) expect(repTarget(league, i)).toBeLessThanOrEqual(repTarget(league, i - 1));
        // Kulüp itibarı verilmemiş ligde merdiven lig eğrisine düşer.
        const bare = { ...league, teams: league.teams!.map((t) => ({ ...t, rep: undefined })) };
        expect(repTarget(bare, 0)).toBe(leagueRep(bare, 0));
      }
    }
  });

  it('başlangıç maaş yükü kulübün taşıyabileceği payı aşmaz', () => {
    const w = wholeWorld('maas-yuku');
    for (const club of w.clubs) {
      const bill = w.players.filter((p) => p.clubId === club.id).reduce((sum, p) => sum + p.contract!.wage, 0) * 52;
      const income = annualIncome(club.rep, DEFAULT_PACK.nations[club.nation]!.wealth);
      expect(bill, club.name).toBeLessThanOrEqual(income * BALANCE.world.startWageShare * 1.04);
    }
  });

  it('kadro planı: adlılar güce göre baştan yerleşir, kaleci kaleci yuvasına; boş yuvalar eksik mevkileri kapatır', () => {
    const slots = planSquad([
      { first: 'A', last: 'Zayıf', pos: 'F', p: 'ST', ovr: 60 },
      { first: 'B', last: 'Güçlü', pos: 'F', p: 'AML', ovr: 90 },
      { first: 'C', last: 'Kaleci', pos: 'G', p: 'GK', ovr: 70 },
      { first: 'D', last: 'Bek', pos: 'D', p: 'WBR', ovr: 80 },
    ], 26);
    expect(slots).toHaveLength(26);
    expect(slots[0]!.named?.last).toBe('Kaleci');
    expect(slots.filter((x) => x.named).map((x) => x.named!.last)).toEqual(['Kaleci', 'Güçlü', 'Bek', 'Zayıf']);
    expect(slots[1]).toMatchObject({ pos: P.AML });
    expect(slots[2]).toMatchObject({ pos: P.WBR });
    expect(slots.filter((x) => x.pos === P.GK)).toHaveLength(3);
    // Mevki dengesi: şablondaki hat sayıları korunur (8 savunma, 8 orta saha, 7 hücum).
    const count = (from: number, to: number) => slots.filter((x) => x.pos >= from && x.pos <= to).length;
    expect([count(P.DL, P.WBR), count(P.DM, P.MR), count(P.AML, P.ST)]).toEqual([8, 8, 7]);
    // Şablonun üç kaleci yuvasını aşan kayıtlı kaleci düşmez, sondaki boş saha yuvasını alır; kadro boyunu aşan yerleşmez.
    const many = Array.from({ length: 30 }, (_, i) => ({ first: 'X', last: `Y${i}`, pos: 'G' as const, p: 'GK' }));
    expect(planSquad(many, 26)).toHaveLength(26);
    expect(planSquad(many, 26).filter((x) => x.named)).toHaveLength(26);
    const four = Array.from({ length: 4 }, (_, i) => ({ first: 'X', last: `K${i}`, pos: 'G' as const, p: 'GK' }));
    const planned = planSquad(four, 26);
    expect(planned.filter((x) => x.named)).toHaveLength(4);
    expect(planned.filter((x) => x.pos === P.GK)).toHaveLength(4);
    // İki kaleci + 24 saha oyuncusu: kullanılmayan üçüncü kaleci yuvası saha yuvası olur, kimse düşmez.
    const outfield = [
      ...Array.from({ length: 2 }, (_, i) => ({ first: 'X', last: `G${i}`, pos: 'G' as const, p: 'GK' })),
      ...Array.from({ length: 24 }, (_, i) => ({ first: 'X', last: `M${i}`, pos: 'M' as const, p: 'MC' })),
    ];
    const filled = planSquad(outfield, 26);
    expect(filled.filter((x) => x.named)).toHaveLength(26);
    expect(filled.filter((x) => x.pos === P.GK)).toHaveLength(2);
  });

  it('adlı oyuncu: paketteki mevki, yaş ve uyrukla doğar; en güçlü ad kadronun en yeteneklilerindendir', () => {
    const pack = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
    for (const nation of pack.nations) for (const league of nation.leagues) delete league.teams;
    // Ligi olmayan ülke: yalnızca uyruk olarak kullanılır.
    pack.nations = pack.nations.filter((n) => n.leagues.length > 0);
    const extra = pack.nations.length;
    pack.nations.push({ ...pack.nations[1]!, code: 'XYZ', name: 'Deneme Ülkesi', leagues: [], cities: [], clubPatterns: [], clubWords: [], blockedClubs: [], blockedNames: [] });
    pack.nations[0]!.leagues[0]!.teams = [{
      name: 'Deneme Kulübü', short: 'Deneme', city: 'Ankara', colors: ['#112233', '#ffffff'],
      players: [
        { first: 'Bir', last: 'Forvet', pos: 'F', p: 'AMR', nat: pack.nations[extra]!.code, born: 1996, ovr: 92, pot: 92 },
        { first: 'İki', last: 'Kaleci', pos: 'G', p: 'GK', nat: 'TUR', born: 1990, ovr: 80, pot: 80 },
        { first: 'Üç', last: 'Genç', pos: 'D', p: 'DL', nat: 'ENG', born: 2008, ovr: 62, pot: 90 },
        { first: 'Dört', last: 'Bilinmez', pos: 'M', p: 'DM', nat: 'ZZZ', born: 2000, ovr: 70, pot: 72 },
      ],
    }];
    const w = generateWorld(pack, 'kadro', START, 2026, [0]);
    const squad = w.players.filter((p) => p.clubId === 0);
    expect(squad).toHaveLength(26);
    const by = (last: string) => squad.find((p) => p.last === last)!;
    const primary = (pos: number[]) => pos.indexOf(Math.max(...pos));
    const star = by('Forvet');
    expect(primary(star.pos)).toBe(P.AMR);
    expect(ageOn(star.birth, START)).toBe(30);
    expect(star.nation).toBe(extra);
    expect(squad.filter((p) => p.ca > star.ca).length).toBeLessThan(11);
    expect(primary(by('Kaleci').pos)).toBe(P.GK);
    expect(by('Kaleci').nation).toBe(0);
    const kid = by('Genç');
    expect(primary(kid.pos)).toBe(P.DL);
    expect(ageOn(kid.birth, START)).toBe(18);
    expect(kid.pa - kid.ca).toBeGreaterThan(30);
    expect(kid.nation).toBe(pack.nations.findIndex((n) => n.code === 'ENG'));
    // Bilinmeyen kod doğrulamada reddedilir; doğrulanmamış pakette oyuncu rastgele ülkeye değil ev ülkesine yazılır.
    expect(by('Bilinmez').nation).toBe(0);
    expect(tacticProblems(w.clubs[0]!.tactic, new Set(w.clubs[0]!.squad))).toEqual([]);
    // Adı verilmeyen kulüpler yalnızca ligi olan ülkelerden yabancı üretir.
    const others = w.players.filter((p) => p.clubId !== null && p.clubId !== 0);
    expect(others.every((p) => pack.nations[p.nation]!.leagues.length > 0)).toBe(true);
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
    p.susp[0] = 1;
    expect(isAvailable(p, g.today)).toBe(false);
    // Ceza kapsama göredir: ligde cezalı oyuncu kupada oynayabilir.
    expect(isAvailable(p, g.today, 1)).toBe(true);
  });

  it('paket: yerleşik pakette durum paketi taşımaz', () => {
    const g = newGame('paket');
    expect(g.pack).toBeNull();
    expect(packOf(g)).toBe(DEFAULT_PACK);
    expect(packNation(g, 0).code).toBe('TUR');
    expect(packNation(g, 5).code).toBe('FRA');
    expect(() => packNation(g, 999)).toThrow();
  });
});
