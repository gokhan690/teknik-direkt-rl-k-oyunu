import { describe, expect, it } from 'vitest';
import { coachTraits } from '../career/coach';
import { deriveRng } from '../core/rng';
import { developPlayer } from '../player/develop';
import { legacyDev } from '../player/devProfile';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { ENGINE_VERSION } from '../model/state';
import { advance } from '../sim/advance';
import { markInboxRead } from '../sim/inbox';
import { hashGame } from '../sim/queries';
import { finishUserMatch, startUserMatch, stepUserMatch } from '../sim/userMatch';
import { newGame, play, playToFirstMatch, playUntilSeason } from '../testkit';
import { cashDeal } from '../transfer/deal';
import { simpleTerms } from '../transfer/offers';
import { decodeSaveFile, deserializeGame, encodeSaveFile, envelopeTexts, expandPlayerRecords, expandPlayerRows, migrateEnvelope, MIGRATIONS, MIN_SUPPORTED_VERSION, packBytes, packSmall, parseChunk, saveTexts, SCHEMA_VERSION, serializeGame, type Migration, type SaveEnvelope, unpackBytes, unpackSmall } from './save';

function build() {
  const g = newGame('kayıt', 11);
  play(g, 50);
  markInboxRead(g, 1);
  return g;
}

const sample = build();
const sampleEnvelope = () => serializeGame(sample);

/** Güncel kayıt parçalarını v14 oyuncu biçimine geri çevirir (yarışma satırı ve kapsamlı ceza yok). */
function toV14Players(packed: SaveEnvelope['chunks']): SaveEnvelope['chunks'] {
  type Raw = Record<string, unknown>;
  const chunks = expandPlayerRows(packed);
  const player = (p: Raw): Raw => {
    const copy: Raw = { ...p, susp: (p.susp as number[])[0], yellowAcc: (p.yellowAcc as number[])[0] };
    delete copy.lines;
    delete copy.deals;
    delete copy.data;
    delete copy.away;
    delete copy.played;
    copy.history = (p.history as Raw[]).map((h) => {
      const line = { ...h };
      delete line.scope;
      return line;
    });
    return copy;
  };
  const meta = { ...(chunks.meta as Raw) };
  delete meta.data;
  const intl = { ...(chunks.intl as Raw) };
  delete intl.cycle;
  // v14'te yükselme play-off'u yoktu: play-off kupaları (tür 5; en sonda kurulur) ve yer tutucu maçları çıkarılır.
  const playoffs = new Set((chunks.cups as Raw[]).filter((c) => c.kind === 5).map((c) => c.id));
  const fixtures = (chunks.fixtures as Raw[]).filter((f) => !playoffs.has(f.cup));
  fixtures.forEach((f, i) => {
    if (f.id !== i) throw new Error('play-off maçları fikstürün sonunda olmalı');
  });
  return {
    ...chunks,
    meta,
    intl,
    fixtures,
    players: (chunks.players as Raw[]).map(player),
    clubs: (chunks.clubs as Raw[]).map((c) => {
      const copy: Raw = { ...c, u19: (c.u19 as Raw[]).map(player) };
      delete copy.euro;
      return copy;
    }),
    comps: (chunks.comps as Raw[]).map((c) => {
      const rules = { ...(c.rules as Raw) };
      delete rules.yellowLimit;
      delete rules.h2h;
      delete rules.playoff;
      return { ...c, rules };
    }),
    cups: (chunks.cups as Raw[]).filter((c) => !playoffs.has(c.id)).map((c) => {
      const copy: Raw = { ...c };
      delete copy.yellowLimit;
      delete copy.direct;
      delete copy.qual;
      copy.rounds = (c.rounds as Raw[]).map((r) => {
        const round: Raw = { ...r, ties: (r.ties as Raw[]).map((t) => {
          const tie = { ...t };
          delete tie.second;
          delete tie.memo;
          return tie;
        }) };
        delete round.legs;
        return round;
      });
      return copy;
    }),
    transfers: (() => {
      const copy = { ...(chunks.transfers as Raw) };
      delete copy.heat;
      return copy;
    })(),
    // v14'te basın hafızası yoktu; açık toplantının sorularında bağlam tutulmazdı.
    sim: (() => {
      const copy = { ...(chunks.sim as Raw) };
      delete copy.media;
      if (copy.press) {
        const press = { ...(copy.press as Raw) };
        delete press.asks;
        delete press.fit;
        copy.press = press;
      }
      return copy;
    })(),
  };
}

describe('serializeGame / deserializeGame', () => {
  it('gidiş-dönüş durumu birebir korur', () => {
    const restored = deserializeGame(sampleEnvelope());
    expect(restored).toEqual(sample);
    expect(hashGame(restored)).toBe(hashGame(sample));
  });

  it('zarf başlığı özet bilgileri taşır', () => {
    expect(sampleEnvelope()).toMatchObject({
      format: 'tdsave',
      schemaVersion: SCHEMA_VERSION,
      engineVersion: ENGINE_VERSION,
      seed: 'kayıt',
      packId: 'default',
      summary: { managerName: 'Test Menajer', today: sample.today, club: sample.clubs[11]!.name, season: 2026 },
    });
  });

  it('zarf ve yüklenen durum, kaynak durumla nesne paylaşmaz', () => {
    const g = build();
    const envelope = serializeGame(g);
    const restored = deserializeGame(envelope);
    advance(g, { maxDays: 3 });
    restored.inbox[0]!.read = false;
    restored.players[0]!.attrs[0] = 1;
    expect(deserializeGame(envelope).inbox[0]!.read).toBe(true);
    expect(deserializeGame(envelope).players[0]!.attrs[0]).not.toBe(1);
    expect(deserializeGame(envelope).today).toBe(restored.today);
  });

  it('dosya metni kanoniktir: aynı durum aynı metni üretir', () => {
    const a = encodeSaveFile(sampleEnvelope());
    const b = encodeSaveFile(serializeGame(build()));
    expect(a).toBe(b);
    expect(decodeSaveFile(a)).toEqual(sampleEnvelope());
  });

  it('oynanmakta olan maç kayıtla birlikte taşınır', () => {
    const g = newGame('kayıt-mac', 2);
    while (g.pending === null) advance(g, { maxDays: 30 });
    expect(deserializeGame(serializeGame(g)).pending).toEqual(g.pending);
  });

  it('kayıt boyutu bütçenin çok altındadır', () => {
    expect(encodeSaveFile(sampleEnvelope()).length).toBeLessThan(4 * 1024 * 1024);
  });
});

describe('yazılmaya hazır metinler (hızlı kayıt yolu)', () => {
  const same = (g: ReturnType<typeof newGame>) => {
    const before = hashGame(g);
    const save = saveTexts(g);
    const slow = serializeGame(g);
    // Durum değişmez; açılan parçalar yavaş yolun parçalarına eşittir ve aynı duruma yüklenir.
    expect(hashGame(g)).toBe(before);
    const chunks = Object.fromEntries(Object.entries(save.texts).map(([key, text]) => [key, parseChunk(text)]));
    const { texts: _texts, ...head } = save;
    expect({ ...head, chunks }).toEqual(slow);
    expect(hashGame(deserializeGame({ ...head, chunks }))).toBe(before);
  };

  it('yeni oyunda ve sezon içinde serializeGame ile aynı içeriği taşır', () => {
    const g = newGame('hizli-kayit');
    same(g);
    play(g, 120);
    same(g);
  });

  it('oynanmakta olan maçta da aynıdır', () => {
    const g = newGame('hizli-mac');
    playToFirstMatch(g);
    startUserMatch(g);
    stepUserMatch(g, 900);
    same(g);
  });

  it('içe aktarılan zarfın metinleri de aynı parçalara açılır; serileştirilemeyen durum kaydedilmez', () => {
    const g = newGame('hizli-zarf');
    const envelope = serializeGame(g);
    const { texts } = envelopeTexts(envelope);
    expect(Object.fromEntries(Object.entries(texts).map(([key, text]) => [key, parseChunk(text)]))).toEqual(envelope.chunks);
    g.players[3]!.cond = NaN;
    expect(() => saveTexts(g)).toThrow(TypeError);
  });
});

describe('oyuncu geçmişi kayıtta sıkıştırılır', () => {
  // Geçmiş satırları kayıttaki en büyük parçadır: dosyada alan adı tekrar etmeden dizi olarak durur.
  const g = newGame('kayıt-geçmiş', 3);
  playUntilSeason(g, 2027);
  // Oyuncu kaydı da satırdır (bkz. aşağıdaki blok): alt kayıtlar, kayıtları nesneye açılmış biçimde sınanır.
  const envelope: SaveEnvelope = { ...serializeGame(g), chunks: expandPlayerRecords(serializeGame(g).chunks) };
  type Raw = Record<string, unknown>;
  const players = envelope.chunks.players as Raw[];
  const withHistory = players.find((p) => (p.history as unknown[]).length > 0)!;

  it('geçmiş satırı dizi olarak yazılır ve aynı duruma geri açılır', () => {
    expect(withHistory).toBeDefined();
    expect(Array.isArray((withHistory.history as unknown[])[0])).toBe(true);
    expect(((withHistory.history as unknown[])[0] as unknown[]).length).toBe(10);
    const restored = deserializeGame(envelope);
    expect(restored).toEqual(g);
    expect(hashGame(restored)).toBe(hashGame(g));
  });

  it('nesne biçimli geçmiş (eski kayıt, göç çıktısı) de okunur', () => {
    const objects = JSON.parse(JSON.stringify(envelope)) as SaveEnvelope;
    for (const p of objects.chunks.players as Raw[]) p.history = g.players.find((x) => x.id === p.id)!.history.map((h) => ({ ...h }));
    const restored = deserializeGame(objects);
    expect(hashGame(restored)).toBe(hashGame(g));
  });

  it('eksik alanlı geçmiş dizisi bozuk kayıt sayılır', () => {
    const broken = JSON.parse(JSON.stringify(envelope)) as SaveEnvelope;
    const target = (broken.chunks.players as Raw[]).find((p) => p.id === withHistory.id)!;
    (target.history as unknown[][])[0] = [2026, 3];
    expect(() => deserializeGame(broken)).toThrow(EngineError);
  });

  it('sıkıştırma kayıt boyutunu belirgin biçimde küçültür', () => {
    const objects = JSON.parse(JSON.stringify(envelope)) as SaveEnvelope;
    for (const p of objects.chunks.players as Raw[]) p.history = g.players.find((x) => x.id === p.id)!.history.map((h) => ({ ...h }));
    expect(encodeSaveFile(envelope).length).toBeLessThan(encodeSaveFile(objects).length);
  });
});

describe('oyuncu alt kayıtları kayıtta sıkıştırılır (şema 18)', () => {
  // İstatistik, yarışma kırılımı, sözleşme (ücret tarifesiyle), süre paydası ve kulüp değişiklikleri de anahtarsız;
  // `players` parçasında ve kulüplerin U19 kadrolarında.
  const g = newGame('kayıt-alt-kayıt', 3);
  playUntilSeason(g, 2027);
  play(g, 45);
  const envelope: SaveEnvelope = { ...serializeGame(g), chunks: expandPlayerRecords(serializeGame(g).chunks) };
  type Raw = Record<string, unknown>;
  const players = envelope.chunks.players as Raw[];
  const u19 = (envelope.chunks.clubs as Raw[]).flatMap((c) => c.u19 as Raw[]);
  const objectForm = (): SaveEnvelope => ({ ...envelope, chunks: expandPlayerRows(envelope.chunks) });
  const signed = players.find((p) => Array.isArray(p.contract) && (p.deals as unknown[]).length > 0 && (p.lines as unknown[]).length > 0)!;

  it('dizi olarak yazılır ve aynı duruma geri açılır', () => {
    expect(signed).toBeDefined();
    expect((signed.stats as unknown[]).length).toBe(12);
    expect((signed.contract as unknown[]).length).toBe(14);
    expect(((signed.deals as unknown[])[0] as unknown[]).length).toBe(10);
    expect(((signed.lines as unknown[])[0] as unknown[]).length).toBe(4);
    expect(players.some((p) => Array.isArray(p.seasonAvail) && (p.seasonAvail as unknown[]).length === 5)).toBe(true);
    expect(u19.length).toBeGreaterThan(0);
    expect(u19.every((p) => Array.isArray(p.stats))).toBe(true);
    const restored = deserializeGame(envelope);
    expect(restored).toEqual(g);
    expect(hashGame(restored)).toBe(hashGame(g));
  });

  it('nesne biçimi de aynı duruma açılır; sıkıştırılmış kayıt belirgin biçimde küçüktür', () => {
    const objects = objectForm();
    expect(Array.isArray((objects.chunks.players as Raw[]).find((p) => p.id === signed.id)!.contract)).toBe(false);
    expect(hashGame(deserializeGame(objects))).toBe(hashGame(g));
    expect(encodeSaveFile(envelope).length).toBeLessThan(0.85 * encodeSaveFile(objects).length);
  });

  it('eksik alanlı sözleşme ya da istatistik dizisi bozuk kayıt sayılır', () => {
    for (const field of ['contract', 'stats'] as const) {
      const broken = JSON.parse(JSON.stringify(envelope)) as SaveEnvelope;
      const target = (broken.chunks.players as Raw[]).find((p) => p.id === signed.id)!;
      target[field] = (target[field] as unknown[]).slice(1);
      expect(() => deserializeGame(broken)).toThrow(EngineError);
    }
  });
});

describe('oyuncu kaydı kayıtta satır olarak yazılır (şema 19 kodlaması)', () => {
  // Kariyer ortası: geçmiş, sezon kırılımı, ücret tarifeli sözleşme, süre paydası ve kulüp değişiklikleri dolu; U19
  // kadroları da satırdır. İsteğe bağlı alan (`eligible`) satırın sonundaki ek nesneye yazılır.
  type Raw = Record<string, unknown>;
  const g = newGame('kayıt-satır', 4);
  playUntilSeason(g, 2028);
  play(g, 40);
  const late = g.players.find((p) => p.clubId !== null && p.eligible === undefined)!;
  late.eligible = g.today + 9;
  const envelope = serializeGame(g);
  const records = envelope.chunks.players as unknown[];
  // Satır genişliği: ek nesnesi olmayan satırın uzunluğu (oyuncu kaydının 49 alanı). Değer geçmişi (`vh`, V4.1) her
  // oyuncuda dolu olduğundan her satır ek nesne taşıyabilir: son öğesi nesne olan satırda o öğe sayılmaz.
  const isExtra = (x: unknown): boolean => typeof x === 'object' && x !== null && !Array.isArray(x);
  const width = Math.min(...(records as unknown[][]).map((r) => r.length - (isExtra(r[r.length - 1]) ? 1 : 0)));

  it('satır genişliği oyuncu kaydının alan sayısıdır', () => expect(width).toBe(49));

  it('her oyuncu satırdır; ek alan satırın son öğesinde; gidiş-dönüş durumu ve özeti birebir korur', () => {
    expect(records.every((r) => Array.isArray(r))).toBe(true);
    expect((envelope.chunks.clubs as Raw[]).flatMap((c) => c.u19 as unknown[]).every((r) => Array.isArray(r))).toBe(true);
    const withExtra = records.filter((r) => (r as unknown[]).length === width + 1) as unknown[][];
    expect(withExtra.map((r) => r[0])).toContain(late.id);
    // V4.1: değer kaydı (`vh`) ve sakatlık geçmişi (`inj`) de isteğe bağlı ek alandır.
    expect(withExtra.find((r) => r[0] === late.id)![width]).toEqual({
      eligible: late.eligible, ...(late.vh ? { vh: late.vh } : {}), ...(late.inj ? { inj: late.inj } : {}),
      // V8: gizli gelişim profili (`dev`) ve gözlenebilir gelişim eğilimi (`trend`) de isteğe bağlı ek alandır.
      ...(late.dev !== undefined ? { dev: late.dev } : {}), ...(late.trend ? { trend: late.trend } : {}),
      // V8 (değer): oyun öncesi süre kaydı (`rec`) ve sezon başı CA işaretleri (`caLog`) de isteğe bağlı ek alandır.
      ...(late.rec ? { rec: late.rec } : {}), ...(late.caLog ? { caLog: late.caLog } : {}),
    });
    // Bütün sıkıştırılmış alt kayıt türleri bu durumda gerçekten dolu.
    const objects = expandPlayerRecords(envelope.chunks).players as Raw[];
    const nonEmpty = (field: string) => objects.some((p) => Array.isArray(p[field]) && (p[field] as unknown[]).length > 0);
    for (const field of ['history', 'lines', 'deals', 'stats']) expect(nonEmpty(field), field).toBe(true);
    expect(objects.some((p) => Array.isArray(p.contract) && ((p.contract as unknown[])[8] as unknown[]).length > 0)).toBe(true);
    expect(objects.some((p) => Array.isArray(p.seasonAvail))).toBe(true);
    const restored = deserializeGame(decodeSaveFile(encodeSaveFile(envelope)));
    expect(restored).toEqual(g);
    expect(hashGame(restored)).toBe(hashGame(g));
    expect(restored.players.find((p) => p.id === late.id)!.eligible).toBe(late.eligible);
    expect(restored.players.filter((p) => p.eligible !== undefined).length).toBe(g.players.filter((p) => p.eligible !== undefined).length);
  });

  it('V8: gelişim profili ve eğilimi gidiş-dönüşte korunur; profili olmayan eski kayıt açılır ve ilk gelişimde sabit profil alır', () => {
    const withDev = g.players.filter((p) => p.dev !== undefined);
    expect(withDev.length).toBe(g.players.length);
    const restored = deserializeGame(decodeSaveFile(encodeSaveFile(envelope)));
    expect(restored.players.map((p) => p.dev)).toEqual(g.players.map((p) => p.dev));
    expect(restored.players.map((p) => p.trend)).toEqual(g.players.map((p) => p.trend));
    // Eski kayıt: ek nesnelerden `dev` ve `trend` çıkarılmış satırlar.
    const old = JSON.parse(JSON.stringify(envelope)) as SaveEnvelope;
    for (const row of old.chunks.players as unknown[][]) {
      const last = row[row.length - 1];
      if (row.length === width + 1 && typeof last === 'object' && last !== null) {
        delete (last as Record<string, unknown>).dev;
        delete (last as Record<string, unknown>).trend;
        if (Object.keys(last as object).length === 0) row.pop();
      }
    }
    const loaded = deserializeGame(old);
    expect(loaded.players.every((p) => p.dev === undefined)).toBe(true);
    const first = loaded.players.find((p) => p.ca < p.pa && p.clubId !== null)!;
    developPlayer(deriveRng('v8-eski', 'a', 1), first, loaded.today, 5);
    expect(first.dev).toBe(legacyDev(first.id));
  });

  it('nesne biçimli oyuncu kaydı (şema 19\'un önceki kayıtları) de aynı duruma açılır; satır biçimi belirgin biçimde küçüktür', () => {
    const objects: SaveEnvelope = { ...envelope, chunks: expandPlayerRecords(envelope.chunks) };
    expect((objects.chunks.players as unknown[]).every((p) => !Array.isArray(p))).toBe(true);
    expect(hashGame(deserializeGame(objects))).toBe(hashGame(g));
    expect(encodeSaveFile(envelope).length).toBeLessThan(0.8 * encodeSaveFile(objects).length);
  });

  it('uzunluğu tutmayan ya da ek nesnesi listedeki alanı taşıyan satır bozuk kayıt sayılır', () => {
    const short = JSON.parse(JSON.stringify(envelope)) as SaveEnvelope;
    (short.chunks.players as unknown[][])[0] = (short.chunks.players as unknown[][])[0]!.slice(1);
    expect(() => deserializeGame(short)).toThrow(EngineError);
    const clash = JSON.parse(JSON.stringify(envelope)) as SaveEnvelope;
    const row = (clash.chunks.players as unknown[][])[0]!;
    row.splice(width, row.length - width, { id: 5 });
    expect(() => deserializeGame(clash)).toThrow(EngineError);
  });
});

describe('sayı listeleri kısa metinle (şema 26)', () => {
  it('her uzunlukta ve sınır değerlerde birebir geri açılır; aralık dışı liste olduğu gibi kalır', () => {
    for (let n = 1; n <= 60; n++) {
      const bytes = Array.from({ length: n }, (_, i) => (i * 97 + n * 13) % 256);
      const small = bytes.map((v) => v % 64);
      expect(packBytes(bytes)).toMatch(/^[^a-z"\\\s\u0080-\uffff]+$/); // küçük harf, tırnak, ters bölü ve ASCII dışı harf yok
      expect(unpackBytes(packBytes(bytes), 't')).toEqual(bytes);
      expect(unpackSmall(packSmall(small), 't')).toEqual(small);
    }
    expect(unpackBytes(packBytes([0, 255, 0, 255]), 't')).toEqual([0, 255, 0, 255]);
    for (const odd of [[], [256], [-1], [1.5], [1, null], 'metin', null, undefined]) {
      expect(packBytes(odd)).toBe(odd);
      expect(packSmall(odd)).toBe(odd);
    }
    expect(packSmall([64])).toEqual([64]);
  });

  it('bozuk metin kayıt hatasıdır', () => {
    for (const bad of ['', 'A', 'AAAAA', 'AAaA', 'AAA ']) expect(() => unpackBytes(bad, 't'), bad).toThrow(EngineError);
    for (const bad of ['', 'Aa', ' ']) expect(() => unpackSmall(bad, 't'), bad).toThrow(EngineError);
  });
});

describe('bozuk girdiler', () => {
  const codeOf = (fn: () => unknown) => {
    try {
      fn();
    } catch (e) {
      if (e instanceof EngineError) return e.code;
      throw e;
    }
    return 'hata yok';
  };

  it('tanınmayan biçimi reddeder', () => {
    expect(codeOf(() => deserializeGame(null))).toBe('save.badFormat');
    expect(codeOf(() => deserializeGame({ format: 'baska' }))).toBe('save.badFormat');
    expect(codeOf(() => deserializeGame({ ...sampleEnvelope(), schemaVersion: 0 }))).toBe('save.badFormat');
    expect(codeOf(() => deserializeGame({ ...sampleEnvelope(), schemaVersion: 2.5 }))).toBe('save.badFormat');
    expect(codeOf(() => decodeSaveFile('json değil'))).toBe('save.badFormat');
    expect(codeOf(() => decodeSaveFile('{"format":"tdsave"}'))).toBe('save.badFormat');
  });

  it('daha yeni ve desteklenmeyen eski sürümü anlaşılır hatayla reddeder', () => {
    try {
      deserializeGame({ ...sampleEnvelope(), schemaVersion: SCHEMA_VERSION + 1 });
      expect.unreachable();
    } catch (e) {
      expect(e).toMatchObject({ code: 'save.tooNew', params: { version: SCHEMA_VERSION + 1, supported: SCHEMA_VERSION } });
    }
    try {
      deserializeGame({ ...sampleEnvelope(), schemaVersion: MIN_SUPPORTED_VERSION - 1 });
      expect.unreachable();
    } catch (e) {
      expect(e).toMatchObject({ code: 'save.tooOld', params: { version: MIN_SUPPORTED_VERSION - 1, supported: MIN_SUPPORTED_VERSION } });
    }
  });

  it('eksik, yanlış türde veya tutarsız içeriği reddeder', () => {
    const broken = (mutate: (e: SaveEnvelope) => void) => {
      const e = sampleEnvelope();
      mutate(e);
      return codeOf(() => deserializeGame(e));
    };
    expect(broken((e) => delete e.chunks.meta)).toBe('save.corrupt');
    expect(broken((e) => delete e.chunks.players)).toBe('save.corrupt');
    expect(broken((e) => delete e.chunks.transfers)).toBe('save.corrupt');
    expect(broken((e) => ((e.chunks.sim as { today: unknown }).today = '5'))).toBe('save.corrupt');
    expect(broken((e) => ((e.chunks.sim as { queue: unknown }).queue = {}))).toBe('save.corrupt');
    expect(broken((e) => ((e.chunks.inbox as { params: unknown }[])[0]!.params = { a: [] }))).toBe('save.corrupt');
    expect(broken((e) => ((e.chunks.clubs as unknown[])[3] = 7))).toBe('save.corrupt');
    expect(broken((e) => ((e as { seed: unknown }).seed = 5))).toBe('save.corrupt');
    // Çapraz başvuru: kadrodaki oyuncu yok.
    expect(broken((e) => (e.chunks.players as unknown[]).splice(0, 1))).toBe('save.corrupt');
    expect(broken((e) => ((e.chunks.sim as { user: { clubId: number } }).user.clubId = 500))).toBe('save.corrupt');
  });
});

describe('migration zinciri', () => {
  // Zincir mekanizması, gerçek geçmişten bağımsız olarak örnek adımlarla sınanır (en eski sürüm 1).
  const v1: SaveEnvelope = {
    format: 'tdsave', schemaVersion: 1, engineVersion: '0.0.1', seed: 's', packId: 'default',
    summary: { managerName: 'm', today: 1 },
    chunks: { meta: { name: 'm' } },
  };
  const steps: Migration[] = [
    (c) => ({ ...c, meta: { ...(c.meta as object), nation: 'TR' } }), // v1 → v2
    (c) => ({ ...c, extra: [1, 2, 3] }), // v2 → v3
  ];

  it('eski sürümü adım adım hedef sürüme taşır', () => {
    const out = migrateEnvelope(v1, steps, 3, 1);
    expect(out.schemaVersion).toBe(3);
    expect(out.chunks).toEqual({ meta: { name: 'm', nation: 'TR' }, extra: [1, 2, 3] });
  });

  it('ara sürümden başlayınca yalnızca kalan adımları uygular', () => {
    const v2 = { ...v1, schemaVersion: 2 };
    expect(migrateEnvelope(v2, steps, 3, 1).chunks).toEqual({ meta: { name: 'm' }, extra: [1, 2, 3] });
  });

  it('en eski desteklenen sürüm ilerleyince adımlar ona göre hizalanır', () => {
    const v2 = { ...v1, schemaVersion: 2 };
    expect(migrateEnvelope(v2, [steps[1]!], 3, 2).chunks).toEqual({ meta: { name: 'm' }, extra: [1, 2, 3] });
    expect(() => migrateEnvelope(v1, [steps[1]!], 3, 2)).toThrow(/save\.tooOld/);
  });

  it('girdiyi değiştirmez; güncel sürümde içerik aynı kalır', () => {
    const snapshot = JSON.stringify(v1);
    migrateEnvelope(v1, steps, 3, 1);
    expect(JSON.stringify(v1)).toBe(snapshot);
    const same = migrateEnvelope(v1, steps, 1, 1);
    expect(same).toEqual(v1);
    expect(same.chunks).not.toBe(v1.chunks);
  });

  it('eksik adımı ve yeni sürümü hatayla bildirir', () => {
    expect(() => migrateEnvelope(v1, [steps[0]!], 3, 1)).toThrow(/save\.migrationMissing/);
    expect(() => migrateEnvelope({ ...v1, schemaVersion: 4 }, steps, 3, 1)).toThrow(/save\.tooNew/);
  });

  it('gerçek zincir desteklenen her eski sürüm için bir adım içerir', () => {
    expect(MIGRATIONS).toHaveLength(SCHEMA_VERSION - MIN_SUPPORTED_VERSION);
  });

  it('v14 kaydı: oyuncu istatistiği lig satırına, kart ve ceza lig kapsamına taşınır', () => {
    const g = newGame('kayıt-v14-oyuncu', 2);
    play(g, 60);
    const scorer = g.players.filter((p) => p.clubId !== null).sort((a, b) => b.stats.goals - a.stats.goals)[0]!;
    const banned = g.players.find((p) => p.clubId !== null && p.id !== scorer.id)!;
    banned.susp = [2, 0, 0];
    banned.yellowAcc = [3, 0, 0];
    const envelope = serializeGame(g);
    const loaded = deserializeGame({ ...envelope, schemaVersion: 14, chunks: toV14Players(envelope.chunks) });
    expect(stateProblems(loaded)).toEqual([]);
    const s = loaded.players.find((p) => p.id === scorer.id)!;
    expect(s.stats).toEqual(scorer.stats);
    // Eski kayıtta yarışma ayrımı yok: sezonun toplamı oyuncunun kulübünün lig satırına yazılır.
    expect(s.lines).toEqual([{ club: scorer.clubId, scope: 0, comp: g.clubs[scorer.clubId!]!.comp, stats: scorer.stats }]);
    const b = loaded.players.find((p) => p.id === banned.id)!;
    expect(b.susp).toEqual([2, 0, 0]);
    expect(b.yellowAcc).toEqual([3, 0, 0]);
    for (const p of loaded.players) {
      if (p.stats.apps + p.stats.subs === 0) expect(p.lines).toEqual([]);
      for (const h of p.history) expect(h.scope).toBe(-1);
    }
    for (const club of loaded.clubs) for (const y of club.u19) expect(y.susp).toEqual([0, 0, 0]);
    // Kariyer işlem geçmişi boş başlar, piyasa endeksi nötrdür; ilk transferle birlikte dolar.
    for (const p of loaded.players) expect(p.deals).toEqual([]);
    for (const club of loaded.clubs) for (const y of club.u19) expect(y.deals).toEqual([]);
    expect(loaded.transfers.heat).toEqual([1, 1, 1, 1, 1, 1]);
    // Veri künyesi: kariyer güncel paket sürümüyle damgalanır; paketteki adlı oyuncular kimliğine kavuşur, üretilenler boş kalır.
    // Eski kayıt tahmin üretim sürümü 0 ile damgalanır: adlı oyuncularının tahminleri kariyer tohumundan üretilmişti.
    expect(loaded.meta.data).toEqual({ ...g.meta.data, gen: 0 });
    expect(loaded.players.map((p) => p.data?.key ?? null)).toEqual(g.players.map((p) => p.data?.key ?? null));
    expect(loaded.players.filter((p) => p.data !== null).length).toBeGreaterThan(300);
    for (const club of loaded.clubs) for (const y of club.u19) expect(y.data).toBeNull();
    for (const comp of loaded.comps) expect(comp.rules.yellowLimit).toBe(4);
    // Süren sezon eski lig kurallarıyla biter: genel averaj, play-off yok.
    for (const comp of loaded.comps) expect(comp.rules).toMatchObject({ h2h: false, playoff: 0 });
    expect(loaded.cups.some((c) => c.kind === 5)).toBe(false);
    expect(loaded.cups.map((c) => c.yellowLimit)).toEqual(loaded.cups.map((c) => [2, 2, 3, 3][c.kind]));
    // Kupalar tek maçlı düzeninde kalır; kıta listesi boştur (kısıt yok).
    expect(loaded.cups.every((c) => c.direct === 0 && c.qual === null && c.rounds.every((r) => r.legs === 1 && r.ties.every((t) => t.second === -1)))).toBe(true);
    expect(loaded.clubs.every((c) => c.euro.length === 0)).toBe(true);
    // Basın hafızası boş başlar; gazeteciler ilk toplantıda atanır.
    expect(loaded.media).toEqual({
      journalists: [], pledges: [], log: [], follow: [], bench: { player: -1, missed: 0, since: g.today, asked: 0 },
      // Şema 19 (basın masası): transfer haberleri ve açık sözler boş başlar.
      stories: [], vows: [], nextDeskId: 1,
    });
    // Taşınan kayıt oynanmaya devam eder ve sezon sonunda geçmiş satırı yarışmaya göre yazılır.
    play(loaded, 30);
    expect(stateProblems(loaded)).toEqual([]);
    // Dört uzmanlık (V4): kulüp muhabiri, ulusal gazeteci, transfer takipçisi, taktik yorumcu.
    expect(loaded.media.journalists).toHaveLength(4);
    // Sezon eski kuralla kapanır (ikinci ligin ilk üçü çıkar); yeni sezonun kuralları paketten okunur.
    const lower = loaded.comps.find((c) => c.tier === 2)!;
    playUntilSeason(loaded, loaded.season + 1);
    const archived = loaded.archive[loaded.archive.length - 1]!.comps.find((c) => c.comp === lower.id)!;
    expect(archived.promoted).toEqual(archived.order.slice(0, 3));
    expect(lower.rules).toMatchObject({ h2h: true, playoff: 4, promoted: 3 });
    expect(loaded.cups.filter((c) => c.kind === 5)).toHaveLength(1);
    expect(stateProblems(loaded)).toEqual([]);
  }, 60_000);

  it('v14 kaydı: süren maç ve son maç raporu yeni alanlarla açılır, maç kaldığı yerden biter', () => {
    // Maç ortasında alınmış bir kaydı v14 biçimine geri çevir: yeni alanlar yok, sayaç dizisi kısa.
    const g = newGame('kayıt-v14', 2);
    playToFirstMatch(g);
    const ms = startUserMatch(g);
    stepUserMatch(g, 1500);
    const rivalXg = [ms.teams[1].stats.xg, ms.teams[0].stats.xg];
    const keepers = [ms.teams[0].xi[0]!, ms.teams[1].xi[0]!];
    const envelope = serializeGame(g);
    const live = envelope.chunks.live as { players: Record<string, unknown>[] };
    for (const p of live.players) {
      delete p.playedPos;
      (p.c as number[]).length = 20;
    }
    const old: SaveEnvelope = { ...envelope, schemaVersion: 14, chunks: { ...toV14Players(envelope.chunks), lastMatch: { fixture: 0, comp: 0, round: 1, day: 1, clubs: [0, 1], score: [1, 1], stats: [ms.teams[0].stats, ms.teams[1].stats], players: [], events: [], motm: -1, att: 0 } } };
    const loaded = deserializeGame(old);
    expect(loaded.lastMatch!.shootout).toBeNull();
    const again = loaded.live!;
    for (const p of again.players) {
      expect(p.playedPos).toBe(-1);
      expect(p.c).toHaveLength(25); // v19: dört yeni sayaç sıfırla eklenir (arkaya koşu, koşuda top alma, ceza sahasında pas alma, kaleci çıkışı)
    }
    // O an kalede duran oyunculara, rakibin o ana kadarki beklenen golü yazılır; diğerlerinde sayaç sıfırdır.
    again.players.forEach((p, index) => {
      const side = keepers.indexOf(index);
      expect(p.c[20]).toBe(side >= 0 ? rivalXg[side]! : 0);
    });
    expect(finishUserMatch(loaded).players.length).toBeGreaterThan(0);
  });

  it('v14 kaydı: menajerler kalıcı karakterini alır, taktiklere kanat ayarı eklenir, kariyer geçmişi korunur', () => {
    const g = newGame('kayıt-v14-hoca', 2);
    play(g, 40);
    while (g.pending === null) advance(g, { maxDays: 30 });
    startUserMatch(g);
    stepUserMatch(g, 900);
    g.clubs[2]!.tactic.flank = 2;
    // v15 alanları: izleme listeleri (haftalık dolmuş olmalı) ve rakip talipli bir teklif.
    expect(g.clubs.some((c) => c.watch.length > 0)).toBe(true);
    const wanted = g.players.find((p) => p.clubId === 5)!;
    g.transfers.offers.push({
      id: g.transfers.nextOfferId++, kind: 'transfer', player: wanted.id, from: 2, to: 5, terms: cashDeal(1000), counter: null, rounds: 0,
      contract: null, talks: null, rivals: [{ club: 7, terms: simpleTerms(5000, 2) }], day: g.today, status: 'pending',
    });
    const envelope = serializeGame(g);
    type Raw = Record<string, unknown>;
    const strip = (tactic: Raw): Raw => {
      const copy = { ...tactic };
      delete copy.flank;
      delete copy.guard;
      return copy;
    };
    const chunks = toV14Players(envelope.chunks);
    const live = envelope.chunks.live as { players: Raw[]; teams: Raw[] };
    const sim = envelope.chunks.sim as { user: Raw & { presets: (Raw | null)[] } };
    const old: SaveEnvelope = {
      ...envelope,
      schemaVersion: 14,
      chunks: {
        ...chunks,
        managers: (chunks.managers as Raw[]).map((m) => {
          const copy = { ...m };
          delete copy.risk;
          delete copy.patience;
          delete copy.adapt;
          return copy;
        }),
        clubs: (chunks.clubs as Raw[]).map((c) => {
          const copy: Raw = { ...c, tactic: strip(c.tactic as Raw) };
          delete copy.watch;
          return copy;
        }),
        transfers: {
          ...(chunks.transfers as Raw),
          offers: ((chunks.transfers as Raw).offers as Raw[]).map((o) => {
            const copy = { ...o };
            delete copy.rivals;
            return copy;
          }),
        },
        sim: { ...sim, user: { ...sim.user, presets: sim.user.presets.map((t) => (t ? strip(t) : t)) } },
        live: {
          ...live,
          players: live.players.map((p) => {
            const copy: Raw = { ...p, c: (p.c as number[]).slice(0, 20) };
            delete copy.playedPos;
            return copy;
          }),
          teams: live.teams.map((t) => {
            const copy: Raw = { ...t, tactic: strip(t.tactic as Raw) };
            for (const key of ['baseFlank', 'coach', 'danger', 'seen', 'hole']) delete copy[key];
            return copy;
          }),
        },
      },
    };
    const loaded = deserializeGame(old);
    expect(stateProblems(loaded)).toEqual([]);
    // Karakter menajer kimliğinden türetilir: aynı kayıt her açılışta aynı hocayı verir.
    expect(loaded.managers.map((m) => [m.risk, m.patience, m.adapt])).toEqual(g.managers.map((m) => coachTraits(g.meta.seed, m.id)));
    expect(loaded.managers.map((m) => [m.id, m.clubId, m.rep, m.since])).toEqual(g.managers.map((m) => [m.id, m.clubId, m.rep, m.since]));
    for (const club of loaded.clubs) expect([club.tactic.flank, club.tactic.guard]).toEqual([0, 0]);
    // İzleme listeleri boş başlar, eski tekliflerde rakip yoktur; transfer geçmişi aynen durur.
    for (const club of loaded.clubs) expect(club.watch).toEqual([]);
    expect(loaded.transfers.offers.length).toBeGreaterThan(0);
    for (const offer of loaded.transfers.offers) expect(offer.rivals).toEqual([]);
    expect(loaded.transfers.history).toEqual(g.transfers.history);
    // Süren maçta iki taraf da nötr hocayla devam eder (eski maçın planı yeniden yazılmaz).
    for (const team of loaded.live!.teams) {
      expect(team.coach).toEqual([3, 3, 0]);
      expect([team.tactic.flank, team.tactic.guard]).toEqual([0, 0]);
      expect(team.danger).toEqual([0, 0, 0]);
      expect(team.hole).toBe(-1);
    }
    // Kullanıcının kariyer kaydı ve geçmişi aynen durur.
    expect(loaded.user).toEqual({ ...g.user, presets: loaded.user.presets });
    expect(finishUserMatch(loaded).players.length).toBeGreaterThan(0);
    play(loaded, 20);
    expect(stateProblems(loaded)).toEqual([]);
    // Yüklenen kariyerde izleme yeniden başlar.
    expect(loaded.clubs.some((c) => c.watch.length > 0)).toBe(true);
  });
});
