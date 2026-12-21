import { describe, expect, it } from 'vitest';
import { ageOn, fromYmd, toYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, type DataPack, type PackSquadPlayer, type PackTeam } from '../datapack/schema';
import type { GameState, Player } from '../model/state';
import { createGame } from '../sim/newGame';
import { play } from '../testkit';
import { PACK_GEN } from './packPlayer';
import { worldRoster } from './worldgen';

/**
 * A1 kabul testi: aynı veri sürümü ve başlangıç tarihiyle açılan kariyerlerde kayıtlı (paketten gelen) oyuncunun
 * kimliği, doğum günü, mevkisi, ayağı, boyu, özellikleri, sözleşmesi ve ücreti kariyer tohumuna, ülkelerin
 * yüklenme sırasına ve etkin lig seçimine bağlı değildir. Önceki sürümde beş tohum arasında 409 Süper Lig
 * oyuncusunun 409'unda maaş, özellik ve doğum günü, 400'ünde sözleşme bitişi, 387'sinde doğum yılı, 292'sinde
 * piyasa değeri değişiyordu.
 */

type Row = Record<string, string | number>;

const SEEDS = ['istanbul', 'ankara', 'izmir', 'bursa', 'antalya'];
const ALL = [0, 1, 2, 3, 4, 5];

const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
const teamOf = (pack: DataPack, index = 0, league = 0): PackTeam => pack.nations[0]!.leagues[league]!.teams![index]!;
const teamsOf = (pack: DataPack): PackTeam[] => pack.nations[0]!.leagues[0]!.teams!;

/** Kariyerler arasında sabit kalması gereken alanlar. */
function row(g: GameState, p: Player): Row {
  const c = p.contract!;
  return {
    name: `${p.first} ${p.last}`, nation: p.nation, club: g.clubs[p.clubId!]!.name,
    birthYear: toYmd(p.birth).year, birth: p.birth, age: ageOn(p.birth, g.today),
    pos: p.pos.join(','), foot: p.foot, height: p.height, attrs: p.attrs.join(','), hidden: p.hidden.join(','),
    ca: p.ca, pa: p.pa, wage: c.wage, appFee: c.appFee, goalBonus: c.goalBonus, role: c.role, clause: c.clause ?? -1, end: c.end,
    value: p.value, bdEst: String(p.data!.bdEst), measured: p.data!.measured.join(','),
  };
}

function start(opts: { seed: string; nations?: number[]; active?: number[]; background?: number[]; pack?: unknown; clubId?: number }): GameState {
  return createGame({ managerName: 'Test Menajer', clubId: 0, ...opts });
}

/** Kalıcı kimlik → sabit alanlar. `topOnly`: yalnızca ilk ülkenin üst ligi (Süper Lig). */
function named(g: GameState, topOnly: boolean): Map<string, Row> {
  const out = new Map<string, Row>();
  for (const p of g.players) {
    if (!p.data || p.clubId === null) continue;
    if (topOnly && g.clubs[p.clubId]!.comp !== 0) continue;
    expect(out.has(p.data.key)).toBe(false);
    out.set(p.data.key, row(g, p));
  }
  return out;
}

/** Alan → o alanı en az bir karşılaştırmada değişen oyuncu sayısı (yalnızca iki tarafta da bulunan kimlikler). */
function changed(base: Map<string, Row>, others: Map<string, Row>[], skip: readonly string[] = []): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, a] of base) {
    for (const field of Object.keys(a)) {
      if (skip.includes(field)) continue;
      if (others.some((m) => m.has(key) && m.get(key)![field] !== a[field])) out[field] = (out[field] ?? 0) + 1;
    }
  }
  return out;
}

/**
 * Beklenen sayılar paketten türetilir (eskiden 396 / 5078 / 5079 sabitleriydi): kaynakla işlenen her yeni geliş
 * (`move`, 1 Temmuz 2026'dan sonra) ve kadro planına sığmayan adlı oyuncu (`worldRoster`, V3) başlangıç dünyasındaki
 * kayıtlı oyuncu sayısını değiştirir; sayı veriye bağlıdır, sınanan kural (kayıtlı oyuncunun kararlılığı) değil.
 */
const roster = worldRoster(DEFAULT_PACK, fromYmd(2026, 7, 1));
/** Ligi olan ülkelerin kodları: hafif kıta kulüpleri (V3) yalnız kıta havuzu açılınca dünyadadır. */
const LEAGUE_CODES = new Set(DEFAULT_PACK.nations.filter((n) => n.leagues.length > 0).map((n) => n.code));
/** Altı ülkeli dünyada kulübü olan paket oyuncusu (eski kulübü pakette olmayan sonradan gelenler ve kadroya sığmayanlar yoktur). */
const AT_CLUBS = [...roster.squads].reduce((n, [key, list]) => n + (LEAGUE_CODES.has(key.slice(0, key.indexOf('|'))) ? list.length : 0), 0);
/** Başlangıç dünyasındaki paket oyuncusu: kulübü olanlar ve serbest başlayanlar. */
const IN_WORLD = AT_CLUBS + roster.free.filter((f) => DEFAULT_PACK.nations[f.nation]!.leagues.length > 0).length;
/** Süper Lig kulüplerinde başlayan paket oyuncusu. */
const TOP_AT_START = teamsOf(DEFAULT_PACK).reduce((n, t) => n + (roster.squads.get(`${DEFAULT_PACK.nations[0]!.code}|${t.name}`)?.length ?? 0), 0);

/** Türkiye'nin iki liginin kulüplerinde başlayan paket oyuncusu (taban pakette 744). */
const TUR_AT_START = DEFAULT_PACK.nations[0]!.leagues.reduce(
  (n, l) => n + (l.teams ?? []).reduce((k, t) => k + (roster.squads.get(`${DEFAULT_PACK.nations[0]!.code}|${t.name}`)?.length ?? 0), 0), 0);

const six = start({ seed: 'istanbul', nations: ALL });
const sixRows = named(six, false);

describe('A1 — kayıtlı oyuncu kariyer tohumundan bağımsızdır', () => {
  // Kulübüne 1 Temmuz 2026'dan sonra gelen (`move`) oyuncu başlangıçta orada değildir: eski kulübünde, serbest ya da
  // (eski kulübü pakette yoksa) dünyanın dışında başlar. Sayılar paketten türetilir (`worldRoster`).
  it('beş başlangıçta Süper Lig\'in bütün kayıtlı oyuncularında sabit alanlardan değişen sayısı sıfırdır', () => {
    const maps = SEEDS.map((seed) => named(start({ seed }), true));
    expect(maps[0]!.size).toBe(TOP_AT_START);
    for (const m of maps) expect([...m.keys()].sort()).toEqual([...maps[0]!.keys()].sort());
    expect(changed(maps[0]!, maps.slice(1))).toEqual({});
  });

  it('aynı ligler farklı yüklenme sırasıyla ve farklı etkin lig seçimleriyle de aynı oyuncuları verir', () => {
    expect(sixRows.size).toBe(AT_CLUBS);
    // Yalnız Türkiye ↔ altı ülke.
    const tur = named(start({ seed: 'ankara' }), false);
    expect(tur.size).toBe(TUR_AT_START);
    expect(changed(tur, [sixRows])).toEqual({});
    // Yüklenme sırası (ülke indeksleri sıraya göre değişmez; yalnız dünya kurulum sırası değişir).
    const shuffled = named(start({ seed: 'izmir', nations: [5, 3, 0, 4, 2, 1] }), false);
    expect(shuffled.size).toBe(AT_CLUBS);
    expect(changed(sixRows, [shuffled])).toEqual({});
    // Etkin lig seçimi: altı ülke yüklü, yalnız biri tam motorla; üç ülke yüklü, ikisi etkin.
    const oneActive = named(start({ seed: 'bursa', nations: ALL, active: [0] }), false);
    const partial = named(start({ seed: 'antalya', nations: [0, 2, 4], active: [0, 2] }), false);
    expect(oneActive.size).toBe(AT_CLUBS);
    expect(partial.size).toBeGreaterThan(2000);
    expect(changed(sixRows, [oneActive, partial])).toEqual({});
  });

  it('kupa (arka plan) ülkeleriyle açılan beş kariyerde de sabit alanlardan değişen sayısı sıfırdır', () => {
    // Türkiye tam, diğer beş ülke yalnız kıta kupası rakibi (hafif model): Süper Lig oyuncuları tohumdan ve arka
    // plan seçiminden bağımsızdır; arka plan kulüplerinin kayıtlı oyuncuları altı ülkeli dünyadakilerle aynıdır.
    const maps = SEEDS.map((seed) => named(start({ seed, background: [1, 2, 3, 4, 5] }), false));
    for (const m of maps) expect([...m.keys()].sort()).toEqual([...maps[0]!.keys()].sort());
    expect(maps[0]!.size).toBeGreaterThan(TUR_AT_START);
    expect(changed(maps[0]!, maps.slice(1))).toEqual({});
    for (const key of maps[0]!.keys()) expect(sixRows.has(key)).toBe(true);
    expect(changed(maps[0]!, [sixRows])).toEqual({});
  });

  it('paketin açık itibarı tohumla oynatılmaz: kulüp itibarı her kariyerde aynıdır', () => {
    const a = start({ seed: 'istanbul' });
    const b = start({ seed: 'antalya' });
    expect(a.clubs.map((c) => [c.name, c.rep])).toEqual(b.clubs.map((c) => [c.name, c.rep]));
    const top = DEFAULT_PACK.nations[0]!.leagues[0]!.teams!;
    for (let i = 0; i < top.length; i++) if (top[i]!.rep !== undefined) expect(a.clubs[i]!.rep).toBe(top[i]!.rep);
  });

  it('kariyer rastlantısı kurgusal oyuncuları, maçları ve sonraki gelişimi çeşitlendirir', () => {
    const a = start({ seed: 'istanbul' });
    const b = start({ seed: 'ankara' });
    const fillers = (g: GameState) => g.players.filter((p) => !p.data).map((p) => `${p.first} ${p.last} ${p.birth} ${p.attrs.join(',')}`);
    expect(fillers(a).length).toBeGreaterThan(0);
    expect(fillers(a)).not.toEqual(fillers(b));
    // İki ay sonra: aynı kayıtlı oyuncular ayrı kariyerlerde ayrı gelişir; maç sonuçları da ayrışır.
    play(a, 60);
    play(b, 60);
    const later = changed(named(a, true), [named(b, true)]);
    expect(later.attrs ?? 0).toBeGreaterThan(50);
    expect(later.birth ?? 0).toBe(0);
    expect(later.height ?? 0).toBe(0);
    const scores = (g: GameState) => g.fixtures.filter((f) => f.played).map((f) => `${f.home}-${f.away}:${f.hg}-${f.ag}`).join(' ');
    expect(scores(a)).not.toBe(scores(b));
  });

  it('kariyer, tahminlerin üretim sürümünü taşır', () => {
    expect(six.meta.data.gen).toBe(PACK_GEN);
    expect(six.meta.data.version).toBe(DEFAULT_PACK.dataVersion);
  });
});

describe('A1 — doğum günü ve yaş', () => {
  const byKey = new Map<string, PackSquadPlayer>();
  for (const [entry, key] of packKeys(DEFAULT_PACK)) byKey.set(key, entry);

  it('yalnız doğum yılı bilinen oyuncuya o yıl içinde bir gün atanır ve tahmin olarak kaydedilir', () => {
    let checked = 0;
    let exact = 0;
    let yearless = 0;
    for (const p of six.players) {
      if (!p.data) continue;
      const entry = byKey.get(p.data.key)!;
      // Doğum yılı kaynakta bulunamayan (V3 eklemesi, maddesi olmayan) oyuncunun yılı da kimliğinden bir kez üretilir.
      if (entry.born === undefined) {
        expect(entry.bd).toBeUndefined();
        yearless++;
      } else expect(toYmd(p.birth).year).toBe(entry.born);
      // Doğum günü kaynakta açıkça verilen oyuncu (`bd`) tahmin değildir.
      expect(p.data.bdEst).toBe(entry.bd === undefined);
      if (entry.bd !== undefined) exact++;
      checked++;
    }
    expect(checked).toBe(IN_WORLD);
    expect(exact).toBeGreaterThan(checked / 2);
    expect(yearless).toBeLessThan(checked / 5);
  });

  it('yaş başlangıç gününden hesaplanır: doğum günü 1 Temmuz 2026\'da gelmemişse 1996 doğumlu oyuncu 29 yaşındadır', () => {
    expect(six.today).toBe(fromYmd(2026, 7, 1));
    const born1996 = six.players.filter((p) => p.data && toYmd(p.birth).year === 1996);
    expect(born1996.length).toBeGreaterThan(50);
    let younger = 0;
    let older = 0;
    for (const p of born1996) {
      const { month, day } = toYmd(p.birth);
      const passed = month < 7 || (month === 7 && day <= 1);
      const age = ageOn(p.birth, six.today);
      expect(age).toBe(passed ? 30 : 29);
      if (passed) older++;
      else younger++;
    }
    // İki durum da görülür (ay/gün yıl içine yayılır).
    expect(younger).toBeGreaterThan(10);
    expect(older).toBeGreaterThan(10);
  });

  it('pakette doğum günü verilmişse aynen kullanılır, tahmin sayılmaz; oyuncunun öbür alanları kaymaz', () => {
    const pack = clone();
    pack.id = 'test-dogum';
    // Doğum günü kaynaktan gelmemiş (tahmin edilen) bir oyuncu seçilir.
    const baseKeys = packKeys(DEFAULT_PACK);
    const entry = teamOf(pack, 0, 1).players.find((x, i) => x.bd === undefined && x.born !== undefined && !x.move
      && sixRows.has(baseKeys.get(teamOf(DEFAULT_PACK, 0, 1).players[i]!)!))!;
    entry.bd = '11-23';
    const key = packKeys(pack).get(entry)!;
    const g = start({ seed: 'ankara', pack });
    const p = g.players.find((x) => x.data?.key === key)!;
    expect(toYmd(p.birth)).toMatchObject({ year: entry.born, month: 11, day: 23 });
    expect(p.data!.bdEst).toBe(false);
    const before = sixRows.get(key)!;
    const after = row(g, p);
    for (const field of ['pos', 'foot', 'height', 'attrs', 'hidden', 'ca', 'pa', 'end']) expect(after[field]).toBe(before[field]);
    // Başka hiçbir oyuncu etkilenmez: fark yalnız bu oyuncudadır ve kişisel alanlarına dokunmaz.
    const diff = changed(named(g, false), [sixRows]);
    expect(diff).toMatchObject({ birth: 1, bdEst: 1 });
    for (const [field, count] of Object.entries(diff)) {
      expect(count).toBe(1);
      expect(['pos', 'foot', 'height', 'attrs', 'hidden', 'ca', 'pa', 'end', 'club', 'name']).not.toContain(field);
    }
  });
});

describe('A1 — kimlik kulüpten, kadro sırasından ve paket sırasından bağımsızdır', () => {
  const PERSONAL = ['name', 'nation', 'birth', 'pos', 'foot', 'height', 'attrs', 'hidden', 'ca', 'pa', 'end'];
  const personal = (m: Map<string, Row>) => {
    const out = new Map<string, Row>();
    for (const [key, r] of m) out.set(key, Object.fromEntries(PERSONAL.map((f) => [f, r[f]!])));
    return out;
  };

  it('kadro içi sıra ve ligdeki takım sırası değişince oyuncular aynı kalır', () => {
    const pack = clone();
    pack.id = 'test-sira';
    const league = pack.nations[0]!.leagues[0]!;
    for (const team of league.teams!) team.players.reverse();
    league.teams!.reverse();
    const g = start({ seed: 'bursa', pack });
    const rows = named(g, true);
    expect(rows.size).toBe(TOP_AT_START);
    const base = new Map([...sixRows].filter(([key]) => rows.has(key)));
    expect(base.size).toBe(TOP_AT_START);
    // Kulüp kimlikleri kayar ama oyuncunun kulübü (ad), ücreti ve değeri dâhil bütün sabit alanlar aynıdır.
    expect(changed(base, [rows])).toEqual({});
  });

  it('oyuncu sonraki veri sürümünde kulüp değiştirse de kimliği ve kişisel alanları aynı kalır', () => {
    const pack = clone();
    pack.id = 'test-kulup';
    const from = teamOf(pack, 2);
    const to = teamOf(pack, 9);
    const moved = from.players.splice(4, 1)[0]!;
    const key = packKeys(DEFAULT_PACK).get(teamOf(DEFAULT_PACK, 2).players[4]!)!;
    to.players.push(moved);
    expect(packKeys(pack).get(moved)).toBe(key);
    const g = start({ seed: 'izmir', pack });
    const p = g.players.find((x) => x.data?.key === key)!;
    expect(g.clubs[p.clubId!]!.name).toBe(to.name);
    const a = personal(new Map([[key, row(g, p)]])).get(key)!;
    const b = personal(sixRows).get(key)!;
    expect(a).toEqual(b);
  });

  it('aynı adlı, aynı yıl doğmuş iki oyuncu birleştirilmez; kimlik eki paket sırasına bağlı değildir', () => {
    const build = (swap: boolean) => {
      const pack = clone();
      pack.id = 'test-adas';
      const one: PackSquadPlayer = { first: 'Deneme', last: 'Adaş', pos: 'F', p: 'ST', born: 1999, ovr: 70, pot: 72, h: 188, foot: 'R' };
      const two: PackSquadPlayer = { first: 'Deneme', last: 'Adaş', pos: 'D', p: 'DC', born: 1999, ovr: 66, pot: 70, h: 191, foot: 'L' };
      // Kadro üst sınırı dolu olabilir: iki takımın son oyuncusunun yerine yazılır.
      const ta = teamOf(pack, swap ? 11 : 1).players;
      const tb = teamOf(pack, swap ? 1 : 11).players;
      ta[ta.length - 1] = one;
      tb[tb.length - 1] = two;
      const keys = packKeys(pack);
      return { pack, one: keys.get(one)!, two: keys.get(two)! };
    };
    const a = build(false);
    const b = build(true);
    expect(a.one).not.toBe(a.two);
    expect(new Set([a.one, a.two])).toEqual(new Set(['tur:deneme-adas:1999', 'tur:deneme-adas:1999~2']));
    // Sıra kişisel alanlardan gelir: iki oyuncu paketteki yerlerini değiştirse de kimlikleri aynı kalır.
    expect(b.one).toBe(a.one);
    expect(b.two).toBe(a.two);
    const ga = start({ seed: 'istanbul', pack: a.pack });
    const gb = start({ seed: 'antalya', pack: b.pack });
    for (const key of [a.one, a.two]) {
      // Kadro dışı (rezerv) listedeki gerçek oyuncu da dünyadadır.
      const pa = [...ga.players, ...ga.clubs.flatMap((c) => c.reserve)].filter((p) => p.data?.key === key);
      const pb = [...gb.players, ...gb.clubs.flatMap((c) => c.reserve)].filter((p) => p.data?.key === key);
      expect(pa.length).toBe(1);
      expect(pb.length).toBe(1);
      const ra = personal(new Map([[key, row(ga, pa[0]!)]])).get(key)!;
      const rb = personal(new Map([[key, row(gb, pb[0]!)]])).get(key)!;
      expect(ra).toEqual(rb);
    }
    const everyone = [...ga.players, ...ga.clubs.flatMap((c) => c.reserve)];
    const first = everyone.find((p) => p.data?.key === a.one)!;
    const second = everyone.find((p) => p.data?.key === a.two)!;
    expect(first.id).not.toBe(second.id);
    expect(first.height).toBe(188);
    expect(second.height).toBe(191);
  });
});
