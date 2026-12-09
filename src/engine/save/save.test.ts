import { describe, expect, it } from 'vitest';
import { EngineError } from '../model/errors';
import { ENGINE_VERSION } from '../model/state';
import { advance } from '../sim/advance';
import { markInboxRead } from '../sim/inbox';
import { createGame } from '../sim/newGame';
import { hashGame } from '../sim/queries';
import {
  decodeSaveFile, deserializeGame, encodeSaveFile, migrateEnvelope, MIGRATIONS, SCHEMA_VERSION, serializeGame,
  type Migration, type SaveEnvelope,
} from './save';

function sampleGame() {
  const g = createGame({ seed: 'kayıt', managerName: 'Şükrü Öğüt' });
  advance(g, { maxDays: 30 });
  advance(g, { maxDays: 3 });
  markInboxRead(g, 1);
  return g;
}

describe('serializeGame / deserializeGame', () => {
  it('gidiş-dönüş durumu birebir korur', () => {
    const g = sampleGame();
    const restored = deserializeGame(serializeGame(g));
    expect(restored).toEqual(g);
    expect(hashGame(restored)).toBe(hashGame(g));
  });

  it('zarf başlığı özet bilgileri taşır', () => {
    const g = sampleGame();
    expect(serializeGame(g)).toMatchObject({
      format: 'tdsave',
      schemaVersion: SCHEMA_VERSION,
      engineVersion: ENGINE_VERSION,
      seed: 'kayıt',
      packId: 'default',
      summary: { managerName: 'Şükrü Öğüt', today: g.today },
    });
  });

  it('zarf ve yüklenen durum, kaynak durumla nesne paylaşmaz', () => {
    const g = sampleGame();
    const envelope = serializeGame(g);
    const restored = deserializeGame(envelope);
    advance(g, { maxDays: 20 });
    restored.inbox[0]!.read = false;
    expect(deserializeGame(envelope).inbox[0]!.read).toBe(true);
    expect(deserializeGame(envelope).today).toBe(restored.today);
  });

  it('kaydet → yükle → ilerle, kesintisiz ilerlemeyle aynı özeti verir', () => {
    const straight = sampleGame();
    for (let i = 0; i < 50; i++) advance(straight);

    let resumed = sampleGame();
    for (let i = 0; i < 50; i++) {
      resumed = deserializeGame(decodeSaveFile(encodeSaveFile(serializeGame(resumed))));
      advance(resumed);
    }
    expect(hashGame(resumed)).toBe(hashGame(straight));
  });

  it('dosya metni kanoniktir: aynı durum aynı metni üretir', () => {
    const a = encodeSaveFile(serializeGame(sampleGame()));
    const b = encodeSaveFile(serializeGame(sampleGame()));
    expect(a).toBe(b);
    expect(decodeSaveFile(a)).toEqual(serializeGame(sampleGame()));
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
  const envelope = () => serializeGame(sampleGame());

  it('tanınmayan biçimi reddeder', () => {
    expect(codeOf(() => deserializeGame(null))).toBe('save.badFormat');
    expect(codeOf(() => deserializeGame({ format: 'baska' }))).toBe('save.badFormat');
    expect(codeOf(() => deserializeGame({ ...envelope(), schemaVersion: 0 }))).toBe('save.badFormat');
    expect(codeOf(() => deserializeGame({ ...envelope(), schemaVersion: 1.5 }))).toBe('save.badFormat');
    expect(codeOf(() => decodeSaveFile('json değil'))).toBe('save.badFormat');
    expect(codeOf(() => decodeSaveFile('{"format":"tdsave"}'))).toBe('save.badFormat');
  });

  it('daha yeni sürümlü kaydı anlaşılır hatayla reddeder', () => {
    try {
      deserializeGame({ ...envelope(), schemaVersion: SCHEMA_VERSION + 1 });
      expect.unreachable();
    } catch (e) {
      expect(e).toMatchObject({ code: 'save.tooNew', params: { version: SCHEMA_VERSION + 1, supported: SCHEMA_VERSION } });
    }
  });

  it('eksik veya yanlış türde alanları reddeder', () => {
    const broken = (mutate: (e: SaveEnvelope) => void) => {
      const e = envelope();
      mutate(e);
      return codeOf(() => deserializeGame(e));
    };
    expect(broken((e) => delete e.chunks.meta)).toBe('save.corrupt');
    expect(broken((e) => delete e.chunks.inbox)).toBe('save.corrupt');
    expect(broken((e) => ((e.chunks.sim as { today: unknown }).today = '5'))).toBe('save.corrupt');
    expect(broken((e) => ((e.chunks.sim as { queue: unknown }).queue = {}))).toBe('save.corrupt');
    expect(broken((e) => ((e.chunks.sim as { queue: { type: string }[] }).queue[0]!.type = 'bilinmeyen'))).toBe('save.corrupt');
    expect(broken((e) => ((e.chunks.inbox as { params: unknown }[])[0]!.params = { a: [] }))).toBe('save.corrupt');
    expect(broken((e) => ((e as { seed: unknown }).seed = 5))).toBe('save.corrupt');
  });
});

describe('migration zinciri', () => {
  // Zincir mekanizması, gerçek geçmişten bağımsız olarak örnek adımlarla sınanır.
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
    const out = migrateEnvelope(v1, steps, 3);
    expect(out.schemaVersion).toBe(3);
    expect(out.chunks).toEqual({ meta: { name: 'm', nation: 'TR' }, extra: [1, 2, 3] });
  });

  it('ara sürümden başlayınca yalnızca kalan adımları uygular', () => {
    const v2 = { ...v1, schemaVersion: 2 };
    expect(migrateEnvelope(v2, steps, 3).chunks).toEqual({ meta: { name: 'm' }, extra: [1, 2, 3] });
  });

  it('girdiyi değiştirmez; güncel sürümde içerik aynı kalır', () => {
    const snapshot = JSON.stringify(v1);
    migrateEnvelope(v1, steps, 3);
    expect(JSON.stringify(v1)).toBe(snapshot);
    const same = migrateEnvelope(v1, steps, 1);
    expect(same).toEqual(v1);
    expect(same.chunks).not.toBe(v1.chunks);
  });

  it('eksik adımı ve yeni sürümü hatayla bildirir', () => {
    expect(() => migrateEnvelope(v1, [steps[0]!], 3)).toThrow(/save\.migrationMissing/);
    expect(() => migrateEnvelope({ ...v1, schemaVersion: 4 }, steps, 3)).toThrow(/save\.tooNew/);
  });

  it('gerçek zincir her eski sürüm için bir adım içerir', () => {
    expect(MIGRATIONS).toHaveLength(SCHEMA_VERSION - 1);
  });
});
