import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import {
  packCoverage, packDataInfo, packKeys, packRules, validatePack, type DataPack, type PackSquadPlayer, type PackTeam,
} from '../datapack/schema';
import { EngineError } from '../model/errors';
import type { GameState, Player } from '../model/state';
import { stateProblems } from '../model/integrity';
import { deserializeGame, serializeGame } from '../save/save';
import { createGame } from '../sim/newGame';
import { runQuery } from '../sim/queries';
import { play } from '../testkit';
import { toYmd } from '../core/gameDate';
import { builtinPack, packOf } from './pack';

type Raw = DataPack & { nations: DataPack['nations'] };
const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as Raw;

function pathOf(raw: unknown): string {
  try {
    validatePack(raw);
  } catch (e) {
    if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
    throw e;
  }
  return '';
}

const team = (pack: DataPack, index = 0): PackTeam => pack.nations[0]!.leagues[0]!.teams![index]!;
const start = (pack: unknown, seed = 'veri') => createGame({ seed, managerName: 'Test Menajer', clubId: 0, pack });
const byKey = (state: GameState, key: string): Player | undefined => state.players.find((p) => p.data?.key === key);

/** Yerleşik paketin kopyası: resmî kaynak tanımlı, ilk takımın ilk iki oyuncusu belgeli. */
function sourced(): { pack: Raw; a: PackSquadPlayer; b: PackSquadPlayer } {
  const pack = clone();
  pack.id = 'test-belgeli';
  pack.dataVersion = '2027.01';
  pack.dataDate = '2027-01-15';
  pack.sources = [
    { id: 'kap', name: 'KAP bildirimi', kind: 'kap' },
    { id: 'tff', name: 'Federasyon lisans kaydı', kind: 'federation' },
    { id: 'gazete', name: 'Basın haberi', kind: 'press' },
  ];
  pack.rates = { TRY: 50 };
  const [a, b] = team(pack).players as [PackSquadPlayer, PackSquadPlayer];
  a.id = 'tr:belgeli-bir';
  a.facts = { name: { src: 'tff', date: '2026-09-01' }, born: { src: 'tff', date: '2026-09-01' }, club: { src: 'kap', date: '2026-08-20' }, height: { src: 'gazete', date: '2026-08-21' } };
  a.deal = { wage: 52_000_000, signing: 10_000_000, bonus: 5_000_000, cur: 'TRY', net: false, until: 2029, option: 1, src: 'kap', date: '2026-08-20' };
  b.deal = { wage: 30_000_000, cur: 'TRY', net: false, until: 2030, src: 'gazete', date: '2026-08-22' };
  return { pack, a, b };
}

describe('veri paketi: sürüm, kaynak ve kimlik', () => {
  it('yerleşik paket sürümlü ve tarihlidir; hiçbir alanı doğrulanmış değildir', () => {
    expect(packDataInfo(DEFAULT_PACK)).toEqual({ version: '2026.12', date: '2026-12-10' });
    const cover = packCoverage(DEFAULT_PACK);
    expect(cover.players).toBeGreaterThan(5000);
    expect(cover.verified.every((n) => n === 0)).toBe(true);
    expect(cover.deals + cover.dealsUnverified).toBe(0);
    expect(cover.verifiedPct).toBe(0);
  });

  it('kalıcı kimlik: tekildir, kulübe bağlı değildir, paket sürümleri arasında aynı kalır', () => {
    const keys = packKeys(DEFAULT_PACK);
    expect(new Set(keys.values()).size).toBe(keys.size);
    const moved = clone();
    const from = team(moved, 0);
    const to = team(moved, 1);
    const original = team(DEFAULT_PACK, 0).players[3]!;
    const key = keys.get(original)!;
    const [mover] = from.players.splice(3, 1);
    to.players.push(mover!);
    moved.dataVersion = '2027.07';
    expect(packKeys(moved).get(mover!)).toBe(key);
    // Bir oyuncunun taşınması kalan hiçbir oyuncunun kimliğini değiştirmez.
    const before = new Set(keys.values());
    const after = new Set(packKeys(moved).values());
    expect(after).toEqual(before);
  });

  it('şema: kaynaksız alan, bilinmeyen para birimi ve yinelenen kimlik reddedilir', () => {
    const { pack } = sourced();
    expect(pathOf(pack)).toBe('');
    const noSource = sourced().pack;
    team(noSource).players[0]!.facts!.name = { src: 'yok', date: '2026-09-01' };
    expect(pathOf(noSource)).not.toBe('');
    const badDate = sourced().pack;
    team(badDate).players[0]!.facts!.name = { src: 'tff', date: '1 Eylül' };
    expect(pathOf(badDate)).not.toBe('');
    const badCur = sourced().pack;
    (team(badCur).players[0]!.deal as { cur: string }).cur = 'XYZ';
    expect(pathOf(badCur)).not.toBe('');
    const dup = sourced().pack;
    team(dup).players[1]!.id = 'tr:belgeli-bir';
    expect(pathOf(dup)).not.toBe('');
  });

  it('kapsam: doğrulanmış ve yalnızca kaynak gösterilmiş kayıtlar ayrı sayılır', () => {
    const cover = packCoverage(sourced().pack);
    const at = (field: string) => ['name', 'born', 'nat', 'pos', 'height', 'foot', 'club'].indexOf(field);
    expect(cover.verified[at('name')]).toBe(1);
    expect(cover.verified[at('club')]).toBe(1);
    expect(cover.verified[at('height')]).toBe(0);
    expect(cover.sourced[at('height')]).toBe(1);
    expect(cover.deals).toBe(1);
    expect(cover.dealsUnverified).toBe(1);
    expect(cover.withId).toBe(1);
    expect(cover.verified.reduce((a, b) => a + b, 0)).toBe(3);
  });
});

describe('veri paketi: kariyere uygulanışı', () => {
  it('paket oyuncusu künyesini taşır; üretilen oyuncunun künyesi yoktur', () => {
    const g = start(undefined);
    const keys = packKeys(DEFAULT_PACK);
    const first = team(DEFAULT_PACK).players[0]!;
    const p = byKey(g, keys.get(first)!)!;
    expect(p.last).toBe(first.last);
    expect(p.data).toEqual({ key: keys.get(first), facts: [], deal: null });
    expect(g.players.some((x) => x.data === null)).toBe(true);
    expect(stateProblems(g)).toEqual([]);
    const info = runQuery(g, 'dataInfo', {});
    expect(info.version).toBe('2026.12');
    expect(info.packPlayers + info.generated).toBe(g.players.length);
    expect(info.verifiedPct).toBe(0);
  });

  it('doğrulanmış açıklama sözleşmeye işlenir; doğrulanmayan yalnızca tahmin olarak görünür', () => {
    const { pack } = sourced();
    const g = start(pack);
    const a = byKey(g, 'tr:belgeli-bir')!;
    // Yıllık 52 Mn TL brüt, kur 50 → yıllık 1,04 Mn avro → haftalık 20 bin avro.
    expect(a.contract!.wage).toBe(20_000);
    expect(toYmd(a.contract!.end).year).toBe(2029);
    expect(a.data!.facts.map((f) => f.field)).toEqual(['name', 'born', 'club']);
    expect(a.data!.deal).toMatchObject({ wage: 52_000_000, cur: 'TRY', net: false, verified: true, source: 'KAP bildirimi' });
    const view = runQuery(g, 'player', { id: a.id });
    expect(view.data!.verified.map((f) => f.field)).toEqual(['name', 'born', 'club']);
    expect(view.data!.estimated).toEqual(['nat', 'pos', 'height', 'foot']);

    const plain = start(Object.assign(clone(), { id: 'test-duz' }));
    const bKey = packKeys(pack).get(team(pack).players[1]!)!;
    const b = byKey(g, bKey)!;
    const twin = byKey(plain, packKeys(DEFAULT_PACK).get(team(DEFAULT_PACK).players[1]!)!)!;
    expect(b.data!.deal).toMatchObject({ wage: 30_000_000, verified: false, source: 'Basın haberi' });
    // Basın haberi doğrulanmış sayılmaz: bitiş yılı sözleşmeye işlenmez, belgesiz paketteki ikizinin sözleşmesi neyse odur.
    expect(toYmd(b.contract!.end).year).toBe(toYmd(twin.contract!.end).year);
    const info = runQuery(g, 'dataInfo', {});
    expect(info.deals).toBe(1);
    expect(info.dealsUnverified).toBe(1);
    expect(info.version).toBe('2027.01');
    expect(info.custom).toBe(true);
  });

  it('net açıklanan ya da kuru bilinmeyen ücret çevrilmez', () => {
    const { pack, a } = sourced();
    a.deal = { ...a.deal!, net: true };
    const net = byKey(start(pack), 'tr:belgeli-bir')!;
    expect(net.contract!.wage).not.toBe(20_000);
    expect(net.data!.deal!.net).toBe(true);
    const second = sourced();
    second.a.deal = { ...second.a.deal!, cur: 'USD' };
    const usd = byKey(start(second.pack), 'tr:belgeli-bir')!;
    expect(usd.contract!.wage).not.toBe(20_000);
    expect(toYmd(usd.contract!.end).year).toBe(2029);
  });
});

describe('veri güncellemesi yalnızca yeni kariyere uygulanır', () => {
  it('süren kariyer başladığı sürümde kalır: kadro, transfer geçmişi ve künye kayıttan gelir', () => {
    const g = start(undefined, 'guncelleme');
    play(g, 75);
    expect(g.transfers.history.length).toBeGreaterThan(0);
    const loaded = deserializeGame(JSON.parse(JSON.stringify(serializeGame(g))));
    expect(loaded.meta.data).toEqual(g.meta.data);
    expect(loaded.transfers.history).toEqual(g.transfers.history);
    expect(loaded.players.map((p) => [p.id, p.clubId, p.data?.key ?? null])).toEqual(g.players.map((p) => [p.id, p.clubId, p.data?.key ?? null]));

    // Paket güncellenir: düşen takım sayısı 4 olur, yabancı sınırı ve ekonomi ölçeği değişir, bir oyuncu kulüp değiştirir.
    const live = clone();
    live.dataVersion = '2027.07';
    live.dataDate = '2027-07-01';
    live.nations[0]!.leagues[0]!.relegated = 4;
    live.nations[0]!.leagues[1]!.promoted = 4;
    live.nations[0]!.foreignLimit = 8;
    live.nations[0]!.wealth = live.nations[0]!.wealth * 2;
    const mover = team(live, 0).players[0]!;
    team(live, 0).players[0] = team(live, 1).players[0]!;
    team(live, 1).players[0] = mover;

    // Süren kariyer: kurallar kayıttaki gibi okunur.
    const frozen = builtinPack(loaded.meta, live);
    const old = DEFAULT_PACK.nations[0]!;
    expect(frozen.nations[0]!.leagues[0]!.relegated).toBe(old.leagues[0]!.relegated);
    expect(frozen.nations[0]!.foreignLimit).toBe(old.foreignLimit);
    expect(frozen.nations[0]!.wealth).toBe(old.wealth);
    expect(frozen.nations.map((n) => n.code)).toEqual(DEFAULT_PACK.nations.map((n) => n.code));
    // Paket değişmemişken kariyer güncel paketi olduğu gibi okur.
    expect(packOf(loaded)).toBe(DEFAULT_PACK);
    expect(loaded.meta.data.rules).toEqual(packRules(DEFAULT_PACK));

    // Yeni kariyer: güncel veriyle başlar, oyuncu yeni kulübündedir ve kimliği aynıdır.
    const fresh = start(Object.assign(live, { id: 'test-guncel' }), 'guncelleme');
    const key = packKeys(DEFAULT_PACK).get(team(DEFAULT_PACK, 0).players[0]!)!;
    expect(fresh.meta.data.version).toBe('2027.07');
    expect(byKey(fresh, key)!.clubId).not.toBe(byKey(start(undefined, 'guncelleme'), key)!.clubId);
    expect(packOf(fresh).nations[0]!.foreignLimit).toBe(8);
  });
});
