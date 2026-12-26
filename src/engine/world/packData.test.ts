import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import {
  isVerifiedSource, packCoverage, packDataInfo, packJoin, packKeys, packRules, validatePack, type DataPack, type PackSquadPlayer, type PackTeam,
} from '../datapack/schema';
import { EngineError } from '../model/errors';
import type { GameState, Player } from '../model/state';
import { stateProblems } from '../model/integrity';
import { deserializeGame, serializeGame } from '../save/save';
import { createGame, START_YEAR } from '../sim/newGame';
import { runQuery } from '../sim/queries';
import { play, stripSourced } from '../testkit';
import { toYmd } from '../core/gameDate';
import { builtinPack, packOf } from './pack';
import { executeTransfer } from '../transfer/market';
import { cashDeal } from '../transfer/deal';
import { standardTerms } from '../transfer/contract';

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
const byKey = (state: GameState, key: string): Player | undefined =>
  state.players.find((p) => p.data?.key === key) ?? state.clubs.flatMap((c) => c.reserve).find((p) => p.data?.key === key);

/** Yerleşik paketin kopyası: resmî kaynak tanımlı, ilk takımın ilk iki oyuncusu belgeli. */
function sourced(): { pack: Raw; a: PackSquadPlayer; b: PackSquadPlayer } {
  const pack = clone();
  // Yerleşik paketin kendi kaynaklı kayıtları çıkarılır: sayımlar yalnız aşağıdaki iki oyuncuyu ölçer.
  stripSourced(pack);
  pack.id = 'test-belgeli';
  pack.dataVersion = '2027.01';
  pack.dataDate = '2027-01-15';
  pack.sources = [
    { id: 'kap', name: 'KAP bildirimi', kind: 'kap', url: 'https://www.kap.org.tr/tr/Bildirim/1' },
    { id: 'tff', name: 'Federasyon lisans kaydı', kind: 'federation', url: 'https://www.tff.org/' },
    { id: 'gazete', name: 'Basın haberi', kind: 'press' },
  ];
  pack.rates = { TRY: 50 };
  const [a, b] = team(pack).players as [PackSquadPlayer, PackSquadPlayer];
  a.id = 'tr:belgeli-bir';
  a.facts = { name: { src: 'tff', date: '2026-09-01' }, born: { src: 'tff', date: '2026-09-01' }, club: { src: 'kap', date: '2026-08-20' }, height: { src: 'gazete', date: '2026-08-21' } };
  // Sözleşmeler kariyer başlangıcından (1 Temmuz 2026) önce açıklanmıştır; sonra açıklanan başlangıçta uygulanmaz.
  a.deal = { wage: 52_000_000, signing: 10_000_000, bonus: 5_000_000, cur: 'TRY', net: false, until: 2029, option: 1, src: 'kap', date: '2026-06-20' };
  b.deal = { wage: 30_000_000, cur: 'TRY', net: false, until: 2030, src: 'gazete', date: '2026-06-22' };
  return { pack, a, b };
}

describe('veri paketi: sürüm, kaynak ve kimlik', () => {
  it('yerleşik paket sürümlü ve tarihlidir; doğrulanmış alanlar yalnız kaynağa bağlanan Süper Lig oyuncularındadır', () => {
    expect(packDataInfo(DEFAULT_PACK)).toEqual({ version: '2026.12.9', date: '2026-12-25' });
    const cover = packCoverage(DEFAULT_PACK);
    expect(cover.players).toBeGreaterThan(5000);
    // 2026.12: 74 oyuncu kulüp sitesine bağlı, 61 kulübü doğrulanmış, 31 KAP sözleşmesi. 2026.12.1: federasyon kişi
    // kayıtlarından doğum tarihi, kulüp ve sözleşme süresi işlendi (ücret federasyonda yayımlanmaz; sözleşme kaydı
    // ücretsizdir). 2026.12.3: federasyon kişi kaydıyla 314 eşleşme daha (kulüp + ad + doğum), Vikiveri boy/kilo/doğum günü,
    // KAP'tan 20 sözleşme. 2026.12.4: yalnız kulüp + rol dayanaklı 1189 güç tahmini kulübün paket düzeyine bağlandı
    // (doğrulanmış alan değişmedi). 2026.12.5: kaynaklı oyuncunun kaynaksız ikizi olan 54 kayıt çıkarıldı.
    // 2026.12.6: federasyon kaydından 215 doğum tarihi eklendi (kimlikler aynı). Sayılar veri girişiyle artar, azalmaz.
    // 2026.12.7: iki kez yazılmış 11 kayıt ile hiçbir kaynağı olmayan bir kayıt çıkarıldı, kadro listelerinden 54 oyuncu eklendi.
    // 2026.12.8: federasyon, lig yönetimi ve kulüp kadro listelerinden oyunda olmayan oyuncular eklendi.
    // 2026.12.9: İngiltere, İspanya ve İtalya birinci liglerinin eksik altı kulübü oyunda olmayan oyuncularıyla eklendi.
    const at = (field: string) => ['name', 'born', 'nat', 'pos', 'height', 'weight', 'foot', 'club'].indexOf(field);
    expect(cover.verified[at('pos')]).toBe(74);
    expect(cover.verified[at('club')]).toBeGreaterThanOrEqual(520);
    expect(cover.verified[at('born')]).toBeGreaterThanOrEqual(620);
    expect(cover.verified[at('name')]).toBe(0);
    expect(cover.deals).toBeGreaterThanOrEqual(288);
    expect(cover.dealsUnverified).toBe(0);
    expect(cover.verifiedPct).toBeGreaterThan(0);
    expect(cover.verifiedPct).toBeLessThan(5);
    // 2026.12.2: ansiklopedi kaynakları (kadro listeleri, oyuncu maddeleri, transfer listeleri) basın düzeyindedir:
    // doğrulanmış sayılmaz; öbür ülkelerde doğrulanmış alan ve sözleşme yoktur.
    expect(cover.withWiki).toBeGreaterThan(8000);
    expect(cover.light).toBeGreaterThan(2000);
    for (const nation of DEFAULT_PACK.nations.slice(1)) {
      for (const t of [...nation.leagues.flatMap((l) => l.teams ?? []), ...(nation.light?.teams ?? [])]) {
        for (const p of t.players ?? []) {
          expect(p.facts ?? p.deal).toBeUndefined();
          if (p.link) expect(isVerifiedSource(DEFAULT_PACK, p.link.src)).toBe(false);
        }
      }
    }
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

  it('kiralık, oyuncunun kulübe geldiği günden önce başlamaz (yoksa oyuncu güncel kadroda eski kulübünde kalır)', () => {
    let known = 0;
    for (const [entry, key] of packKeys(DEFAULT_PACK)) {
      const day = entry.loan ? packJoin(entry, START_YEAR).date : null;
      if (day === null) continue;
      known++;
      expect(entry.loan!.date >= day, key).toBe(true);
    }
    expect(known).toBeGreaterThan(100);
  });

  it('kapsam: doğrulanmış ve yalnızca kaynak gösterilmiş kayıtlar ayrı sayılır', () => {
    const cover = packCoverage(sourced().pack);
    const at = (field: string) => ['name', 'born', 'nat', 'pos', 'height', 'weight', 'foot', 'club'].indexOf(field);
    expect(cover.verified[at('name')]).toBe(1);
    expect(cover.verified[at('club')]).toBe(1);
    expect(cover.verified[at('height')]).toBe(0);
    expect(cover.sourced[at('height')]).toBe(1);
    expect(cover.deals).toBe(1);
    expect(cover.dealsUnverified).toBe(1);
    // Yerleşik paketteki açık kimlikler (anahtar koruması) + testin verdiği bir kimlik.
    const baseIds = packCoverage(DEFAULT_PACK).withId;
    expect(cover.withId).toBe(baseIds + (team(DEFAULT_PACK).players[0]!.id === undefined ? 1 : 0));
    expect(cover.verified.reduce((a, b) => a + b, 0)).toBe(3);
  });
});

describe('veri paketi: kariyere uygulanışı', () => {
  it('paket oyuncusu künyesini taşır; üretilen oyuncunun künyesi yoktur', () => {
    const g = start(undefined);
    const keys = packKeys(DEFAULT_PACK);
    // Kaynağa bağlanmamış bir kulübün (ikinci ligin ilk takımı) ilk oyuncusu: künye var, doğrulanmış alan yok.
    const first = DEFAULT_PACK.nations[0]!.leagues[1]!.teams![0]!.players[0]!;
    const p = byKey(g, keys.get(first)!)!;
    expect(p.last).toBe(first.last);
    expect(p.data).toEqual({ key: keys.get(first), facts: [], deal: null, bdEst: true, measured: [] });
    expect(g.players.some((x) => x.data === null)).toBe(true);
    expect(stateProblems(g)).toEqual([]);
    const info = runQuery(g, 'dataInfo', {});
    expect(info.version).toBe('2026.12.9');
    expect(info.packPlayers + info.generated).toBe(g.players.length + g.clubs.reduce((n, c) => n + c.reserve.length, 0));
    expect(info.verifiedPct).toBeGreaterThan(0);
  });

  it('künye ansiklopedi teyidini (basın) ve kaynaklı biyografiyi kaynağıyla gösterir; teyitli alan tahmin listesinde olmaz', () => {
    const g = start(undefined);
    const keys = packKeys(DEFAULT_PACK);
    const entry = DEFAULT_PACK.nations[1]!.leagues[0]!.teams!.flatMap((t) => t.players)
      .find((x) => x.wiki !== undefined && x.press?.includes('height') && x.car !== undefined && x.intl !== undefined && x.no !== undefined)!;
    expect(entry).toBeDefined();
    const p = byKey(g, keys.get(entry)!) ?? null;
    // Altı ülkeli olmayan dünyada oyuncu olmayabilir: künye görünümü doğrudan paket kaydından da sınanır.
    const g6 = p ? g : createGame({ seed: 'veri', managerName: 'Test Menajer', clubId: 0, nations: [0, 1] });
    const player = byKey(g6, keys.get(entry)!)!;
    const view = runQuery(g6, 'player', { id: player.id }).data!;
    expect(view.press).not.toBeNull();
    expect(view.press!.fields).toContain('height');
    expect(view.press!.url).toBe(`https://en.wikipedia.org/w/index.php?curid=${entry.wiki}`);
    for (const f of view.press!.fields) expect(view.estimated).not.toContain(f);
    expect(view.verified.some((f) => view.press!.fields.includes(f.field))).toBe(false);
    expect(view.bio).toMatchObject({ no: entry.no, since: entry.since ?? null, intl: { caps: entry.intl!.a, goals: entry.intl!.g } });
    expect(view.bio!.career).toHaveLength(entry.car!.length);
    expect(view.bio!.career.at(-1)!.from).toBe(entry.car!.at(-1)!.y);
    // Kaynaksız oyuncuda (üretilen) künye yoktur.
    const generated = g6.players.find((x) => x.data === null)!;
    expect(runQuery(g6, 'player', { id: generated.id }).data).toBeNull();
  });

  it('kariyer tablosu: kariyerin ilk sezonunda başlayan satırın maç ve gol sayısı verilmez (o sezon oyunda oynanır), eskiler aynen durur', () => {
    const g = start(undefined);
    const keys = packKeys(DEFAULT_PACK);
    let bu = 0;
    let eski = 0;
    for (const entry of DEFAULT_PACK.nations[0]!.leagues.flatMap((l) => l.teams ?? []).flatMap((t) => t.players)) {
      if (!entry.car?.some((c) => c.y >= START_YEAR && c.a !== undefined)) continue;
      const p = g.players.find((x) => x.data?.key === keys.get(entry));
      const career = p && runQuery(g, 'player', { id: p.id }).data?.bio?.career;
      if (!career) continue;
      expect(career).toHaveLength(entry.car.length);
      entry.car.forEach((c, i) => {
        const ilk = c.y >= START_YEAR;
        expect(career[i]).toMatchObject({ from: c.y, loan: c.l === 1, apps: ilk ? null : c.a ?? null, goals: ilk ? null : c.g ?? null });
        if (ilk) bu++;
        else eski++;
      });
    }
    expect(bu).toBeGreaterThan(20);
    expect(eski).toBeGreaterThan(50);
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
    expect(view.data!.estimated).toEqual(['nat', 'pos', 'height', 'weight', 'foot']);

    // İkiz de kaynaklı kayıtları çıkarılmış paketten: yerleşik pakette bu oyuncunun kendi federasyon sözleşme kaydı
    // var (2026.12.3); karşılaştırma yalnız basın haberinin işlenmediğini ölçsün.
    const plainPack = clone();
    stripSourced(plainPack);
    const plain = start(Object.assign(plainPack, { id: 'test-duz' }));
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

  it('net açıklanan ücretin brütü tahmin edilir (açıklanan tutar korunur); kuru bilinmeyen ücret çevrilmez', () => {
    const { pack, a } = sourced();
    a.deal = { ...a.deal!, net: true };
    const net = byKey(start(pack), 'tr:belgeli-bir')!;
    // Yıllık 52 Mn TL net → brüt 65 Mn TL (stopaj %20) → kur 50 ile 1,3 Mn avro → haftalık 25 bin avro.
    expect(net.contract!.wage).toBe(25_000);
    expect(net.data!.deal).toMatchObject({ wage: 52_000_000, net: true, cost: 25_000, costMethod: 'netGrossUp' });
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

describe('veri güncellemesi süren kariyerdeki satışı geri almaz', () => {
  it('satılan kayıtlı oyuncu, paket güncellense de kaydı yüklenip sezon devrilince yeni kulübünde kalır', () => {
    const g = start(undefined, 'guncelleme-satis');
    const seller = g.clubs[0]!;
    const buyer = g.clubs[1]!;
    const sold = g.players.find((p) => p.clubId === seller.id && typeof p.data?.key === 'string')!;
    const key = sold.data!.key;
    executeTransfer(g, sold, buyer, cashDeal(5_000_000), standardTerms(g, sold, buyer, 3));
    expect(sold.clubId).toBe(buyer.id);
    const fee = g.transfers.history.find((t) => t.player === sold.id && t.kind === 'transfer')!;
    expect(fee).toMatchObject({ from: seller.id, to: buyer.id });

    const envelope = JSON.parse(JSON.stringify(serializeGame(g)));
    // Yeni uygulama sürümü: yerleşik paket güncellenir ve oyuncuyu yine eski kulübünün kadrosunda listeler.
    const saved = JSON.parse(JSON.stringify(DEFAULT_PACK)) as Raw;
    const live = DEFAULT_PACK as Raw;
    try {
      live.dataVersion = '2027.07';
      live.dataDate = '2027-07-01';
      const loaded = deserializeGame(envelope);
      const again = byKey(loaded, key)!;
      expect(again.clubId).toBe(buyer.id);
      expect(again.contract).toEqual(sold.contract);
      expect(loaded.clubs[0]!.squad).not.toContain(again.id);
      // Sezon devri paketi yeniden okur (lig kuralları); kadro ve satış kaydı yerinde kalır.
      const season = loaded.season;
      while (loaded.season === season) play(loaded, 30);
      // Oyuncu sonradan başka yere gidebilir ya da emekli olabilir; eski kulübüne paket yüzünden dönmez.
      const after = byKey(loaded, key);
      if (after) {
        expect(after.deals.some((d) => d.from === seller.id && d.to === buyer.id)).toBe(true);
        expect(after.deals.filter((d) => d.to === seller.id && d.day > fee.day)).toEqual([]);
      }
      expect(stateProblems(loaded)).toEqual([]);
    } finally {
      Object.assign(live, { dataVersion: saved.dataVersion, dataDate: saved.dataDate });
    }
    expect(packDataInfo(DEFAULT_PACK).version).toBe(saved.dataVersion);
  }, 60000);
});
