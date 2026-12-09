import { describe, expect, it } from 'vitest';
import { EngineError } from '../model/errors';
import { ENGINE_VERSION } from '../model/state';
import { advance } from '../sim/advance';
import { markInboxRead } from '../sim/inbox';
import { hashGame } from '../sim/queries';
import { newGame, play } from '../testkit';
import {
  decodeSaveFile, deserializeGame, encodeSaveFile, migrateEnvelope, MIGRATIONS, MIN_SUPPORTED_VERSION,
  SCHEMA_VERSION, serializeGame, type Migration, type SaveEnvelope,
} from './save';

function build() {
  const g = newGame('kayıt', 11);
  play(g, 50);
  markInboxRead(g, 1);
  return g;
}

const sample = build();
const sampleEnvelope = () => serializeGame(sample);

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
});
