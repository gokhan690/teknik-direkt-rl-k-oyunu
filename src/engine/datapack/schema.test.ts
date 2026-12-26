import { describe, expect, it } from 'vitest';
import { EngineError } from '../model/errors';
import { DEFAULT_PACK } from './defaultPack';
import { createGame, previewClubs } from '../sim/newGame';
import { packStats, validatePack, type DataPack } from './schema';

const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as typeof DEFAULT_PACK;

function pathOf(raw: unknown): string {
  try {
    validatePack(raw);
  } catch (e) {
    if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
    throw e;
  }
  return '';
}

describe('veri paketi', () => {
  it('yerleşik paket geçerlidir ve doğrulama onu değiştirmez', () => {
    expect(validatePack(clone())).toEqual(DEFAULT_PACK);
  });

  it('yerleşik paket: 18 + 18 takım, 3 düşer 3 çıkar', () => {
    const tr = DEFAULT_PACK.nations[0]!;
    expect(tr.code).toBe('TUR');
    expect(tr.leagues.map((l) => l.clubs)).toEqual([18, 18]);
    expect(tr.leagues[0]!.relegated).toBe(3);
    expect(tr.leagues[1]!.promoted).toBe(3);
  });

  it('yabancı sınırı: verilmezse 0 (sınırsız) sayılır, geçersiz değer reddedilir', () => {
    expect(DEFAULT_PACK.nations.slice(0, 6).map((n) => n.foreignLimit)).toEqual([16, 0, 0, 0, 0, 0]);
    const old = clone() as unknown as { nations: Record<string, unknown>[] };
    delete old.nations[0]!.foreignLimit;
    expect(validatePack(old).nations[0]!.foreignLimit).toBe(0);
    const bad = clone();
    bad.nations[0]!.foreignLimit = -1;
    expect(pathOf(bad)).toBe('nations[0].foreignLimit');
  });

  it('adlı oyuncunun uyruk kodu pakette tanımlı olmalıdır', () => {
    const codes = new Set(DEFAULT_PACK.nations.map((n) => n.code));
    for (const nation of DEFAULT_PACK.nations) {
      for (const league of nation.leagues) {
        for (const team of league.teams ?? []) {
          for (const p of team.players) if (p.nat !== undefined) expect(codes.has(p.nat), `${team.name}: ${p.nat}`).toBe(true);
        }
      }
    }
    const bad = clone();
    const team = bad.nations[0]!.leagues[0]!.teams![0]!;
    team.players[0]!.nat = 'XXX';
    expect(pathOf(bad)).toBe(`nations.TUR.teams.${team.name}.nat`);
  });

  it('kulüp sözcükleri engelli gerçek kulüp adlarıyla çakışmaz', () => {
    const tr = DEFAULT_PACK.nations[0]!;
    const blocked = new Set(tr.blockedClubs.map((n) => n.toLocaleLowerCase('tr')));
    for (const city of tr.cities) {
      for (const word of tr.clubWords) {
        for (const pattern of tr.clubPatterns) {
          const name = pattern.replace('{city}', city.name).replace('{word}', word).toLocaleLowerCase('tr');
          expect(blocked.has(name), name).toBe(false);
        }
      }
    }
  });

  it('basın teyidi (press): bilinen alan, tekrarsız, resmî kaynaklı alanla çakışmaz, ansiklopedi ya da biyografi kaynağı ister', () => {
    const find = (pack: DataPack) => pack.nations[1]!.leagues[0]!.teams!.flatMap((t) => t.players).find((p) => p.wiki !== undefined && p.press !== undefined)!;
    expect(pathOf(clone())).toBe('');
    const unknown = clone();
    (find(unknown) as { press: string[] }).press = ['shoe'];
    expect(pathOf(unknown)).toContain('press');
    const twice = clone();
    find(twice).press = ['born', 'born'];
    expect(pathOf(twice)).toContain('press');
    const official = clone();
    const p = find(official);
    p.press = ['height'];
    p.facts = { height: { src: official.sources!.find((s) => s.kind === 'federation')!.id, date: '2026-09-01' } };
    expect(pathOf(official)).toContain('press');
    const orphan = clone();
    const q = find(orphan);
    for (const k of ['wiki', 'bio', 'no', 'since', 'car', 'intl', 'nat2'] as const) delete q[k];
    expect(pathOf(orphan)).toContain('bio');
  });

  it('biçimi bozuk paketi yol bilgisiyle reddeder', () => {
    expect(pathOf(null)).toBe('format');
    expect(pathOf({ ...clone(), format: 'baska' })).toBe('format');
    expect(pathOf({ ...clone(), nations: [] })).toBe('nations');
    const oddClubs = clone();
    oddClubs.nations[0]!.leagues[0]!.clubs = 17;
    expect(pathOf(oddClubs)).toContain('leagues');
    const mismatch = clone();
    mismatch.nations[0]!.leagues[1]!.promoted = 2;
    expect(pathOf(mismatch)).toContain('leagues');
    const noNames = clone();
    noNames.nations[0]!.firstNames = [];
    expect(pathOf(noNames)).toContain('firstNames');
  });

  it('paket özeti: ülke, lig ve kulüp sayıları; düzenlenmiş paket yeni dünyaya yansır', () => {
    const stats = packStats(DEFAULT_PACK);
    expect(stats.nations).toBe(DEFAULT_PACK.nations.length);
    expect(stats.playable).toBe(6);
    expect(stats.clubs).toBe(222);
    const edited = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
    edited.id = 'ozel';
    edited.nations[0]!.leagues[0]!.name = 'Deneme Ligi';
    edited.nations[0]!.leagues[0]!.clubs = 16;
    edited.nations[0]!.clubWords = edited.nations[0]!.clubWords.map((w) => `${w}x`);
    expect(packStats(edited).clubs).toBe(220);
    const clubs = previewClubs('paket', edited);
    expect(clubs).toHaveLength(220);
    expect(clubs.filter((c) => c.compName === 'Deneme Ligi')).toHaveLength(16);
    const game = createGame({ seed: 'paket', managerName: 'A', clubId: 0, pack: edited });
    expect(game.meta.packId).toBe('ozel');
    expect(game.comps[0]!.name).toBe('Deneme Ligi');
    edited.nations[0]!.leagues[0]!.clubs = 15;
    expect(() => packStats(edited)).toThrow();
  });

  it('hazır kulüpler: adı, şehri ve renkleri paketten gelir; gerçek adla birebir aynı ad reddedilir', () => {
    const pack = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
    const league = pack.nations[0]!.leagues[0]!;
    league.teams = [
      { name: 'Deneme Kulübü', short: 'Deneme', city: 'Ankara', colors: ['#112233', '#ffffff'], players: [{ first: 'Ali', last: 'Denemeci', pos: 'F' }] },
    ];
    const valid = validatePack(pack);
    expect(valid.nations[0]!.leagues[0]!.teams).toHaveLength(1);
    const clubs = previewClubs('hazir', pack);
    expect(clubs[0]).toMatchObject({ name: 'Deneme Kulübü', city: 'Ankara', colors: ['#112233', '#ffffff'] });

    const real = JSON.parse(JSON.stringify(pack)) as DataPack;
    real.nations[0]!.leagues[0]!.teams![0]!.name = real.nations[0]!.blockedClubs[0]!;
    expect(pathOf(real)).toContain('teams');
    const realPlayer = JSON.parse(JSON.stringify(pack)) as DataPack;
    const [first, ...rest] = realPlayer.nations[1]!.blockedNames[0]!.split(' ');
    realPlayer.nations[0]!.leagues[0]!.teams![0]!.players[0] = { first: first!, last: rest.join(' '), pos: 'F' };
    expect(pathOf(realPlayer)).toContain('teams');
    const badPos = JSON.parse(JSON.stringify(pack)) as { nations: { leagues: { teams: { players: { pos: string }[] }[] }[] }[] };
    badPos.nations[0]!.leagues[0]!.teams[0]!.players[0]!.pos = 'X';
    expect(pathOf(badPos)).toContain('pos');
    const twice = JSON.parse(JSON.stringify(pack)) as DataPack;
    twice.nations[0]!.leagues[1]!.teams = [{ ...twice.nations[0]!.leagues[0]!.teams![0]!, players: [] }];
    expect(pathOf(twice)).toContain('teams');
  });

  it('yerleşik paket: İngiltere, İspanya ve İtalya birinci ligi 20, öteki ligler 18 hazır kulüptür; hiçbir ad engel listesindeki gerçek adla aynı değildir', () => {
    const blockedClubs = new Set(DEFAULT_PACK.nations.flatMap((n) => n.blockedClubs));
    const blockedNames = new Set(DEFAULT_PACK.nations.flatMap((n) => n.blockedNames));
    const names = new Set<string>();
    for (const nation of DEFAULT_PACK.nations) {
      for (const league of nation.leagues) {
        const full = ['ENG', 'ESP', 'ITA'].includes(nation.code) && league === nation.leagues[0];
        expect(league.clubs, league.name).toBe(full ? 20 : 18);
        expect(league.teams, league.name).toHaveLength(league.clubs);
        for (const team of league.teams ?? []) {
          expect(blockedClubs.has(team.name), team.name).toBe(false);
          expect(names.has(team.name), team.name).toBe(false);
          names.add(team.name);
          for (const p of team.players) expect(blockedNames.has(`${p.first} ${p.last}`), `${p.first} ${p.last}`).toBe(false);
        }
      }
    }
    expect(names.size).toBe(222);
  });
});
