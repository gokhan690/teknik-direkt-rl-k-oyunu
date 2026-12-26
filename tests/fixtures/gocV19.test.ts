/**
 * V4 kabul: v18 ve desteklenen daha eski örnek kayıtlar v19'a taşınır; kazanılmış veri yeniden üretilmez.
 *
 * Her örnek için: kayıt açılır → oyuncuların bütün kaydı (alışkanlıklar, gizli özellikler / kişilik, sözleşme, transfer
 * geçmişi, kariyer istatistikleri…), kulüp ve menajer kayıtları, transfer geçmişi ve kullanıcının kariyeri, aynı kaydın
 * v18'e kadar taşınmış (v18 örneğinde ham) hâliyle birebir aynıdır → V4 varsayılanları vardır → oyun en az 14 gün, bir
 * maç gününü geçerek ilerler → kaydedilir → yeniden açılır → durum özeti aynıdır; kayıt boyutu 20 MB'ın altındadır.
 *
 * Karşılaştırma tabanı "v18'e kadar taşınmış kayıt"tır: v18'den eski bir örnekte alışkanlık gibi alanlar v17 → v18
 * adımında (eski kayıtta hiç yoktu) kurulur; V4'ün işi bunları korumaktır, yeniden üretmek değil.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import {
  decodeSaveFile, deserializeGame, encodeSaveFile, hashGame, serializeGame, stateProblems, type SaveEnvelope,
} from '../../src/engine';
import { dangerZone } from '../../src/engine/career/board';
import { coachStyle } from '../../src/engine/career/coach';
import { sourceAlias } from '../../src/engine/datapack/schema';
import { CT_COUNT } from '../../src/engine/match/types';
import { expandPlayerRows, migrateEnvelope, MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';
import { play } from '../../src/engine/testkit';

type Raw = Record<string, unknown>;
const dir = path.resolve(__dirname, 'saves');
const BUDGET = 20 * 1024 * 1024;

/** Desteklenen bütün eski örnekler (v19 öncesi): düz `vN.json` ve büyük dünya örnekleri (`*.json.gz`). */
const files = readdirSync(dir)
  .filter((name) => /^v\d+(-[a-z]+)?\.json(\.gz)?$/.test(name))
  .map((name) => {
    const text = name.endsWith('.gz') ? gunzipSync(readFileSync(path.join(dir, name))).toString('utf8') : readFileSync(path.join(dir, name), 'utf8');
    return { name, text, version: decodeSaveFile(text).schemaVersion };
  })
  .filter((f) => f.version >= MIN_SUPPORTED_VERSION && f.version < 19)
  .sort((a, b) => a.version - b.version || a.name.localeCompare(b.name));

/** Kaydın v18 hâli: v18'e kadar göçlerden geçmiş, oyuncu alt kayıtları nesne biçimine açılmış parçalar. */
function at18(envelope: SaveEnvelope): Raw {
  const migrated = migrateEnvelope(envelope, MIGRATIONS.slice(0, 18 - MIN_SUPPORTED_VERSION), 18);
  return expandPlayerRows(migrated.chunks) as Raw;
}

/** Değerin içindeki bütün `src` kaynak kimlikleri. */
function sources(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) for (const v of value) sources(v, out);
  else if (value !== null && typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Raw)) {
      if ((k === 'src' || k === 'id') && typeof v === 'string') out.push(v);
      else sources(v, out);
    }
  }
  return out;
}

const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

/** Oyuncu künyesindeki kaynak bağlantı alanları (`url`, `source`, `rec`, `fp`) çıkarılmış kopya. */
function withoutLinks(players: Raw[]): Raw[] {
  const strip = (r: Raw): Raw => {
    const { url: _u, source: _s, rec: _r, fp: _f, ...rest } = r;
    return rest;
  };
  return players.map((p) => {
    const data = p.data as Raw | null | undefined;
    if (!data) return p;
    return {
      ...p,
      data: {
        ...data,
        ...(Array.isArray(data.facts) ? { facts: (data.facts as Raw[]).map(strip) } : {}),
        ...(data.deal ? { deal: strip(data.deal as Raw) } : {}),
      },
    };
  });
}

describe('V4 kayıt göçü: eski kariyer taşınır, kazanılmış veri yeniden üretilmez', () => {
  it('desteklenen bütün eski sürümlerin örneği vardır (v2 … v18)', () => {
    expect([...new Set(files.map((f) => f.version))]).toEqual(Array.from({ length: 18 - MIN_SUPPORTED_VERSION + 1 }, (_, i) => MIN_SUPPORTED_VERSION + i));
  });

  it.each(files.map((f) => [f.name, f] as const))('%s: aç → aynı kalan veri → V4 varsayılanları → 14+ gün ilerlet → kaydet → yeniden aç', (_name, file) => {
    const envelope = decodeSaveFile(file.text);
    const before = at18(envelope);
    const game = deserializeGame(envelope);
    expect(stateProblems(game)).toEqual([]);

    // 1. Oyuncular (A takım + U19): kayıt alan alan aynı — alışkanlık, gizli özellik ve kişilik, sözleşme, işlem
    //    geçmişi (deals), sezon geçmişi ve istatistik, künye, değer. Hiçbiri yeniden üretilmez.
    const players18 = before.players as Raw[];
    expect(game.players.length).toBe(players18.length);
    // Künyedeki kaynak bağlantıları (url, kaynak adı, kayıt kimliği ve parmak izi) K1 göçüyle nötr kayda çevrilir;
    // bunlar dışında kayıt alan alan aynıdır (nötr kaydın kendisi `kaynakAdsiz.test.ts` içinde sınanır).
    expect(withoutLinks(plain(game.players) as unknown as Raw[])).toEqual(withoutLinks(players18));
    const clubs18 = before.clubs as Raw[];
    for (const [i, c] of clubs18.entries()) {
      const now = plain(game.clubs[i]!) as unknown as Raw;
      expect(now.u19).toEqual(c.u19);
      // Kulübe yalnız kimlik eklenir; kulübün öbür bütün alanları aynıdır.
      // V4.1 varsayılanı: rezerv listesi göçte boş gelir; eski kayıtta bu alan yoktur. Başka hiçbir alan farkı gizlenmez:
      // `reserve` ve `ident` çıkarıldıktan sonra kalan bütün alanlar eski kulüple birebir aynıdır.
      const { ident, reserve, ...rest } = now;
      // v24 varsayılanı: çalışan üç ayrı nitelik (ortalaması eski niteliği), sözleşme ve ayrılma işareti alır; öbür alanları aynıdır.
      rest.staff = (rest.staff as Raw[]).map((s) => {
        const { attrs, until, leaving, since, ...old } = s;
        expect(since, `personelin katıldığı gün ${String(s.id)}`).toBe(0);
        const list = attrs as number[];
        expect(list.reduce((a, b) => a + b, 0), `ayrı nitelikler ${String(s.id)}`).toBe(3 * (s.skill as number));
        expect(until as number, `personel sözleşmesi ${String(s.id)}`).toBeGreaterThan(game.season);
        expect(leaving).toBe(false);
        return old;
      });
      expect((c.staff as Raw[]).some((s) => 'attrs' in s || 'until' in s), `eski kayıtta personel sözleşmesi yok (${String(c.id)})`).toBe(false);
      expect(reserve, `rezerv listesi ${String(c.id)}`).toEqual([]);
      expect(c.reserve, `eski kayıtta rezerv alanı yok (${String(c.id)})`).toBeUndefined();
      // v20 varsayılanı: uzun vadeli borç 0 gelir (sahibin kararı varsa borca yatırılan tutar da 0'dır); eski kayıtta ikisi de yoktur.
      // Defterler sona eklenen iki kalemle (borç anaparası, çekilen kredi) uzar: 0.
      const { longDebt, wageShift, shiftCovered, longPlan, planSeason, breach, ban, points, ...fin } = rest.fin as Raw;
      // v24 varsayılanı: borcun olağan ödeme planı ve temiz mali sicil; eski kayıtta bu alanlar yoktur.
      expect([longPlan, planSeason, breach, ban, points], `plan ve ceza ${String(c.id)}`).toEqual([0, 0, fin.warned ? 1 : 0, 0, 0]);
      expect(['longPlan', 'planSeason', 'breach', 'ban', 'points'].filter((k) => k in (c.fin as Raw)), `eski kayıtta plan ve ceza alanı yok (${String(c.id)})`).toEqual([]);
      for (const key of ['ledger', 'prev']) {
        const list = fin[key] as number[];
        expect(list.slice(-2), `yeni defter kalemleri ${String(c.id)}`).toEqual([0, 0]);
        fin[key] = list.slice(0, -2);
      }
      expect(longDebt, `uzun vadeli borç ${String(c.id)}`).toBe(0);
      expect((c.fin as Raw).longDebt, `eski kayıtta uzun vadeli borç alanı yok (${String(c.id)})`).toBeUndefined();
      // v20 varsayılanı: transfer bütçesinden maaşa kaydırılmış tutar 0 gelir; eski kayıtta bu alan yoktur.
      expect(wageShift, `maaşa kaydırılan ${String(c.id)}`).toBe(0);
      expect((c.fin as Raw).wageShift, `eski kayıtta kaydırma alanı yok (${String(c.id)})`).toBeUndefined();
      expect(shiftCovered, `aşımı kapatan kaydırma ${String(c.id)}`).toBe(0);
      expect((c.fin as Raw).shiftCovered, `eski kayıtta aşım payı alanı yok (${String(c.id)})`).toBeUndefined();
      // v22 varsayılanı: ikinci diziliş yok, günlük antrenman programı boş; eski kayıtta bu alanlar yoktur. Taktiğin ve antrenman
      // düzeninin öbür alanları aynıdır.
      const { defShape, watch, pieces, ...tactic } = rest.tactic as Raw;
      // v23 varsayılanı: rakibe özel talimat yok, duran top düzeni karışık; eski kayıtta ikisi de yoktur.
      expect({ watch, pieces }, `v23 varsayılanları ${String(c.id)}`).toEqual({ watch: [], pieces: { att: 0, def: 0, men: 0, fk: 0 } });
      expect([(c.tactic as Raw).watch, (c.tactic as Raw).pieces], `eski kayıtta talimat alanı yok (${String(c.id)})`).toEqual([undefined, undefined]);
      const { week, assist, done, ...regime } = rest.regime as Raw;
      expect({ defShape, week, assist, done }, `v22 varsayılanları ${String(c.id)}`).toEqual({ defShape: null, week: [], assist: false, done: [] });
      expect((c.tactic as Raw).defShape, `eski kayıtta ikinci diziliş alanı yok (${String(c.id)})`).toBeUndefined();
      expect((c.regime as Raw).week, `eski kayıtta günlük program alanı yok (${String(c.id)})`).toBeUndefined();
      // v20: süren sezonun hedefi tehlike bölgesinin içindeyse hemen üstüne çekilir; öteki hedefler ve kulübün yönetim kaydı aynıdır.
      const comp = game.comps[c.comp as number]!;
      const board = { ...(c.board as Raw), target: Math.min((c.board as Raw).target as number, comp.clubs.length - dangerZone(game, comp).size) };
      const note = (c.fin as Raw).ownerNote as Raw | null;
      expect({ ...rest, tactic, regime, fin }).toEqual({ ...c, board, fin: note ? { ...(c.fin as Raw), ownerNote: { ...note, repaid: 0 } } : c.fin });
      expect(ident).toMatchObject({ transfer: expect.any(Number), youth: expect.any(Number), profile: expect.any(Number) });
    }
    // Açık sözlü denetim (yukarıdaki eşitliğin özeti; hata iletisi hangi alanın bozulduğunu söylesin diye).
    for (const p18 of players18.slice(0, 40)) {
      const p = game.players.find((x) => x.id === p18.id)!;
      expect(p.habits, `alışkanlık ${String(p18.id)}`).toEqual(p18.habits);
      expect(p.hidden, `gizli özellik / kişilik ${String(p18.id)}`).toEqual(p18.hidden);
      expect(plain(p.contract), `sözleşme ${String(p18.id)}`).toEqual(p18.contract);
      expect(plain(p.deals), `işlem geçmişi ${String(p18.id)}`).toEqual(p18.deals);
      expect(plain(p.history), `sezon geçmişi ${String(p18.id)}`).toEqual(p18.history);
      expect(plain(p.stats), `istatistik ${String(p18.id)}`).toEqual(p18.stats);
    }

    // 2. Transfer geçmişi, taksitler, maddeler, teklifler; kullanıcının kariyeri; arşiv ve haberler aynı.
    const t18 = before.transfers as Raw;
    expect(plain(game.transfers.history)).toEqual(t18.history);
    expect(plain(game.transfers.installments)).toEqual(t18.installments);
    expect(plain(game.transfers.clauses)).toEqual(t18.clauses);
    expect(plain(game.transfers.offers)).toEqual(t18.offers);
    expect(game.transfers.heat).toEqual(t18.heat);
    // v22 / v23 varsayılanı: kayıtlı düzenlerde ve geri alma yığınında ikinci diziliş ve talimat yoktur, duran top karışıktır; öbür bütün alanlar aynıdır.
    const user18 = (before.sim as Raw).user as Raw;
    const single = (t: unknown) => (t === null || t === undefined ? t : { ...(t as Raw), defShape: null, watch: [], pieces: { att: 0, def: 0, men: 0, fk: 0 } });
    const latest: Raw = { ...user18 };
    for (const key of ['undo', 'presets']) if (Array.isArray(user18[key])) latest[key] = (user18[key] as unknown[]).map(single);
    if ('oneOff' in user18) latest.oneOff = single(user18.oneOff);
    expect(plain(game.user)).toEqual(latest);
    expect(plain(game.archive)).toEqual(before.archive);
    expect(plain(game.news)).toEqual(before.news);

    // 3. Menajerler: eski alanlar aynı; anlayış yeni oyundaki kuralla (kimliğinden) eklenir, hafıza boş başlar.
    const managers18 = before.managers as Raw[];
    expect(game.managers.length).toBe(managers18.length);
    for (const [i, m18] of managers18.entries()) {
      const m = game.managers[i]!;
      expect(plain(m)).toMatchObject(m18);
      expect({ alt: m.alt, line: m.line, youth: m.youth, rotation: m.rotation, subs: m.subs }).toEqual(coachStyle(game.meta.seed, m.id, m.formation));
      expect(m.memo).toEqual([]);
      expect(m.subMins).toEqual([]);
    }

    // 4. V4 varsayılanları: planlı geçiş listesi, ödeme defteri, emsal sayısı, hafif kıta takviyesi, gerçek takvim kapalı,
    //    basın masası (gazeteci uzmanlığı, haber ve söz listeleri).
    expect(game.meta.realCalendar).toBe(false);
    expect(game.transfers.moves).toEqual([]);
    expect(game.transfers.nextMoveId).toBe(1);
    expect(game.transfers.book).toEqual([]);
    expect(game.transfers.heatN).toEqual(game.transfers.heat.map(() => 30));
    expect(game.transfers.light).toEqual([]);
    const media18 = (before.sim as Raw).media as Raw | undefined;
    if (media18) {
      const { journalists, stories, vows, nextDeskId, ...rest } = plain(game.media) as unknown as Raw;
      const { journalists: j18, ...rest18 } = media18;
      expect(rest).toEqual(rest18);
      expect(stories).toEqual([]);
      expect(vows).toEqual([]);
      expect(nextDeskId).toBe(1);
      for (const [i, j] of (journalists as Raw[]).entries()) {
        expect(j).toMatchObject((j18 as Raw[])[i]!);
        expect(j).toMatchObject({ beat: expect.any(Number), near: expect.any(Number), claims: 0, hits: 0 });
        expect(j.near).toBe(j.outlet === 0 ? j.club : -1);
      }
    }
    expect(game.players.every((p) => p.eligible === undefined)).toBe(true);
    // Şema 20: "satılık değil" işareti ve teklifin talip sayısı eski kayıtta yoktur; alan hiç yazılmaz.
    expect(game.players.some((p) => 'keep' in p)).toBe(false);
    expect(game.transfers.offers.some((o) => 'bids' in o)).toBe(false);
    // v20 varsayılanı: süren sezona hazırlık maçı eklenmez (sonraki sezonun başında kurulur); eski kayıtta bu alan yoktur.
    expect(before.friendlies).toBeUndefined();
    expect(game.friendlies).toEqual([]);

    // 5. Paket kaynak kimlikleri: eski (kişi ya da kulüp adı taşıyan) kimlik kalmaz; kalanlar aynıdır.
    if (game.pack) {
      const was = sources(before.pack);
      const now = sources(game.pack);
      expect(now.filter((id) => sourceAlias(id) !== undefined)).toEqual([]);
      expect(now).toEqual(was.map((id) => sourceAlias(id) ?? id));
    }

    // 6. İlerlet: en az 14 gün ve en az bir maç günü (kullanıcının ya da ligin oynanmış maç sayısı artar).
    const playedBefore = game.fixtures.filter((f) => f.played).length;
    const start = game.today;
    play(game, 14);
    while (game.fixtures.filter((f) => f.played).length === playedBefore && game.today < start + 60) play(game, 1);
    expect(game.today - start).toBeGreaterThanOrEqual(14);
    expect(game.fixtures.filter((f) => f.played).length).toBeGreaterThan(playedBefore);
    expect(stateProblems(game)).toEqual([]);
    // Taşınan oyuncunun kazanılmış alışkanlıkları ve kişiliği ilerleyince de kendi değerinden devam eder (yeniden kurulmaz).
    const sample = players18.find((p) => Array.isArray(p.habits) && (p.habits as number[]).length > 0 && game.players.some((x) => x.id === p.id));
    if (sample) expect(game.players.find((x) => x.id === sample.id)!.hidden.slice(8)).toEqual((sample.hidden as number[]).slice(8));

    // 7. Kaydet → yeniden aç: durum özeti aynı; boyut bütçenin altında.
    const text = encodeSaveFile(serializeGame(game));
    const again = deserializeGame(decodeSaveFile(text));
    expect(hashGame(again)).toBe(hashGame(game));
    expect(text.length).toBeLessThan(BUDGET);
    console.info(`göç ${file.name} (v${file.version}): ${(text.length / 1024).toFixed(0)} KB, gzip ${(gzipSync(text).length / 1024).toFixed(0)} KB, ${game.players.length} oyuncu`);
  }, 240_000);

  it('v18 → v19 adımı süren maçın oyuncu sayaçlarını V4 uzunluğuna sıfırla tamamlar (oynanan bölüm korunur)', () => {
    const v18 = files.find((f) => f.name === 'v18.json')!;
    const chunks = decodeSaveFile(v18.text).chunks as Raw;
    // v18 örneğinde süren maç yoktur: v18 biçiminde (21 sayaçlı) bir maç kaydı parçaya konur.
    const counters = Array.from({ length: 21 }, (_, i) => i + 1);
    const live = { teams: [], players: [{ id: 1, c: counters }, { id: 2, c: [...counters] }] };
    const step = MIGRATIONS[18 - MIN_SUPPORTED_VERSION]!;
    const out = step({ ...chunks, live }) as Raw;
    for (const p of (out.live as Raw).players as Raw[]) {
      expect(p.c).toHaveLength(CT_COUNT);
      expect((p.c as number[]).slice(0, 21)).toEqual(counters);
      expect((p.c as number[]).slice(21)).toEqual([0, 0, 0, 0]);
    }
    // Girdi değişmez (göç saf fonksiyondur).
    expect(live.players[0]!.c).toHaveLength(21);
  });

  it('v18 → v19 adımı paketteki eski kaynak kimliklerini nötr kimliklere eşler, kayıtların kaynağa bağı korunur', () => {
    const v18 = files.find((f) => f.name === 'v18.json')!;
    const chunks = decodeSaveFile(v18.text).chunks as Raw;
    const pack = plain(chunks.pack) as Raw;
    // Eski kimlik, örnek kaydın kendi paketinden alınır (kimlikler depoda yazılı değildir; özetle tanınır).
    const oldId = ((pack.sources as Raw[]).map((s) => s.id as string)).find((id) => sourceAlias(id) !== undefined)!;
    const newId = sourceAlias(oldId)!;
    // Eski kimlikli bir kaynak ve ona bağlı bir kayıt eklenir.
    (pack.sources as Raw[] | undefined)?.push({ id: oldId, kind: 'press' });
    if (!pack.sources) pack.sources = [{ id: oldId, kind: 'press' }];
    pack.extra = { src: oldId };
    const step = MIGRATIONS[18 - MIN_SUPPORTED_VERSION]!;
    const out = step({ ...chunks, pack }) as Raw;
    const ids = sources(out.pack);
    expect(ids).not.toContain(oldId);
    expect(ids.filter((id) => id === newId).length).toBeGreaterThanOrEqual(2);
    expect(((out.pack as Raw).extra as Raw).src).toBe(newId);
    // Girdi değişmez.
    expect((pack.extra as Raw).src).toBe(oldId);
  });

  it('v18 → v19 adımı bütün sözleşmelere küme düşme maddesi 0 (madde yok) ekler; satır, nesne ve U19 kaydı dahil, girdi değişmez', () => {
    const v18 = files.find((f) => f.name === 'v18.json')!;
    const chunks = decodeSaveFile(v18.text).chunks as Raw;
    const step = MIGRATIONS[18 - MIN_SUPPORTED_VERSION]!;
    const players = plain(chunks.players) as Raw[];
    const rows = players.filter((p) => Array.isArray(p.contract));
    expect(rows.length).toBeGreaterThan(0);
    expect((rows[0]!.contract as unknown[]).length).toBe(13);
    // Biri nesne biçimine çevrilir (eski kayıtlarda iki biçim de görülür).
    const asObject = { ...rows[1]!, contract: { wage: 1000, start: 1, end: 2, role: 2, clause: null, signing: 0, appFee: 0, goalBonus: 0, steps: [], wageSeason: 2026, agentBp: 0, option: 0, disclosed: false } };
    const input = { ...chunks, players: [asObject, ...players.filter((p) => p !== rows[1])] };
    const before = JSON.stringify(input);
    const out = step(input) as Raw;
    expect(JSON.stringify(input)).toBe(before);
    const migrated = out.players as Raw[];
    expect((migrated[0]!.contract as Raw).relCut).toBe(0);
    let padded = 0;
    for (const p of migrated.slice(1)) {
      if (!Array.isArray(p.contract)) continue;
      expect(p.contract).toHaveLength(14);
      expect(p.contract[13]).toBe(0);
      padded++;
    }
    expect(padded).toBe(rows.length - 1);
    const original = rows[0]!.contract as unknown[];
    expect((migrated.find((p) => p.id === rows[0]!.id)!.contract as unknown[]).slice(0, 13)).toEqual(original);
    for (const c of out.clubs as Raw[]) for (const y of c.u19 as Raw[]) if (Array.isArray(y.contract)) expect(y.contract).toHaveLength(14);
  });

  it('v18 örneğinin nesne biçimli oyuncu kayıtları açılır; v19 kaydında oyuncular satırdır ve aynı özete açılır', () => {
    // Şema 19 kodlaması oyuncu kaydını anahtarsız satır olarak yazar (durum şekli aynı); eski biçim okunmaya devam eder.
    const v18 = files.find((f) => f.name === 'v18.json')!;
    const old = decodeSaveFile(v18.text);
    expect(old.schemaVersion).toBe(18);
    expect((old.chunks.players as unknown[]).every((p) => !Array.isArray(p))).toBe(true);
    const game = deserializeGame(old);
    const again = serializeGame(game);
    expect((again.chunks.players as unknown[]).every((r) => Array.isArray(r))).toBe(true);
    const text = encodeSaveFile(again);
    expect(text.length).toBeLessThan(v18.text.length);
    expect(hashGame(deserializeGame(decodeSaveFile(text)))).toBe(hashGame(game));
  });
});
