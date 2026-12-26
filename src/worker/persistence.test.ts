import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { advance, createGame, deserializeGame, EngineError, hashGame, serializeGame, type SaveEnvelope } from '../engine';
import { DexieSaveStore, packSaveFile, unpackSaveFile } from './persistence';

let dbCounter = 0;
const newStore = () => new DexieSaveStore(`test-db-${dbCounter++}`);
/** Kayıt zarfındaki parça sayısı. */
const CHUNKS = Object.keys(serializeGame(createGame({ seed: 'depo', managerName: 'Çağrı', clubId: 0 })).chunks).length;

function sampleEnvelope(days = 10): SaveEnvelope {
  const g = createGame({ seed: 'depo', managerName: 'Çağrı', clubId: 0 });
  advance(g, { maxDays: days });
  return serializeGame(g);
}

describe('DexieSaveStore', () => {
  it('yazılan kayıt birebir geri okunur', async () => {
    const store = newStore();
    const envelope = sampleEnvelope();
    const { record, chunksWritten } = await store.write({ id: 'a', name: 'İlk', kind: 'manual' }, envelope, 1000);
    expect(chunksWritten).toBe(CHUNKS);
    expect(record).toMatchObject({ id: 'a', name: 'İlk', kind: 'manual', updatedAt: 1000, seed: 'depo' });
    expect(record.sizeBytes).toBeGreaterThan(50);
    const read = await store.read('a');
    expect(read).toEqual(envelope);
    expect(hashGame(deserializeGame(read))).toBe(hashGame(deserializeGame(envelope)));
  });

  it('olmayan yuva undefined döner', async () => {
    const store = newStore();
    expect(await store.read('yok')).toBeUndefined();
    expect(await store.get('yok')).toBeUndefined();
  });

  it('yalnızca değişen parçaları yeniden yazar', async () => {
    const store = newStore();
    const g = createGame({ seed: 'depo', managerName: 'Çağrı', clubId: 0 });
    const target = { id: 'a', name: 'x', kind: 'manual' as const };
    expect((await store.write(target, serializeGame(g), 1)).chunksWritten).toBe(CHUNKS);
    // Değişiklik yok → hiçbir parça yazılmaz.
    expect((await store.write(target, serializeGame(g), 2)).chunksWritten).toBe(0);
    // Bir gün ilerle: dünya değişir ama paket, ülkeler, fikstür, arşiv gibi parçalar aynı kalır.
    advance(g, { maxDays: 1 });
    const written = (await store.write(target, serializeGame(g), 3)).chunksWritten;
    expect(written).toBeGreaterThanOrEqual(1);
    expect(written).toBeLessThan(CHUNKS - 4);
    expect(await store.read('a')).toEqual(serializeGame(g));
    expect((await store.get('a'))?.updatedAt).toBe(3);
  });

  it('zarftan kalkan parçayı depodan da siler', async () => {
    const store = newStore();
    const target = { id: 'a', name: 'x', kind: 'manual' as const };
    const envelope = sampleEnvelope();
    await store.write(target, { ...envelope, chunks: { ...envelope.chunks, gecici: [1, 2, 3] } }, 1);
    const stats = await store.write(target, envelope, 2);
    expect(stats.chunksDeleted).toBe(1);
    expect(Object.keys((await store.read('a'))!.chunks).sort()).toEqual(Object.keys(envelope.chunks).sort());
  });

  it('ikili diziler ikili olarak saklanır ve geri gelir', async () => {
    const store = newStore();
    const envelope = sampleEnvelope();
    envelope.chunks.players = { attrs: new Uint8Array([1, 2, 3, 200]) };
    await store.write({ id: 'a', name: 'x', kind: 'manual' }, envelope, 1);
    const players = (await store.read('a'))!.chunks.players as { attrs: Uint8Array };
    expect(players.attrs).toBeInstanceOf(Uint8Array);
    expect(Array.from(players.attrs)).toEqual([1, 2, 3, 200]);
  });

  it('eski sürümün yazdığı yuva (parçası metin değil nesne) da açılır ve yeni kayıt üstüne yazılır', async () => {
    const store = newStore();
    const envelope = sampleEnvelope();
    const target = { id: 'a', name: 'x', kind: 'manual' as const };
    await store.write(target, envelope, 1);
    const db = (store as unknown as { db: { chunks: { put(row: unknown): Promise<unknown>; toArray(): Promise<{ data: unknown }[]> } } }).db;
    expect((await db.chunks.toArray()).every((row) => typeof row.data === 'string')).toBe(true);
    for (const key of Object.keys(envelope.chunks)) await db.chunks.put({ slotId: 'a', key, data: envelope.chunks[key] });
    expect(await store.read('a')).toEqual(envelope);
    await store.write(target, sampleEnvelope(3), 2);
    expect(await store.read('a')).toEqual(sampleEnvelope(3));
  });

  it('yuvaları son yazılan en üstte listeler; silme parçaları da temizler', async () => {
    const store = newStore();
    await store.write({ id: 'a', name: 'A', kind: 'manual' }, sampleEnvelope(1), 100);
    await store.write({ id: 'auto', name: '', kind: 'auto' }, sampleEnvelope(2), 300);
    await store.write({ id: 'b', name: 'B', kind: 'manual' }, sampleEnvelope(3), 200);
    expect((await store.list()).map((s) => s.id)).toEqual(['auto', 'b', 'a']);
    await store.remove('auto');
    expect((await store.list()).map((s) => s.id)).toEqual(['b', 'a']);
    expect(await store.read('auto')).toBeUndefined();
    // Diğer yuvalar etkilenmez.
    expect(await store.read('b')).toEqual(sampleEnvelope(3));
  });

  it('parçası eksik yuvayı bozuk olarak bildirir', async () => {
    const store = newStore();
    await store.write({ id: 'a', name: 'A', kind: 'manual' }, sampleEnvelope(), 1);
    const db = (store as unknown as { db: { chunks: { delete(key: [string, string]): Promise<void> } } }).db;
    await db.chunks.delete(['a', 'sim']);
    await expect(store.read('a')).rejects.toMatchObject({ code: 'save.corrupt' });
  });
});

describe('dışa/içe aktarma dosyası', () => {
  it('gzip gidiş-dönüş zarfı korur ve düz metinden küçüktür', async () => {
    const g = createGame({ seed: 'dosya', managerName: 'Işıl', clubId: 0 });
    for (let i = 0; i < 60; i++) advance(g, { maxDays: 7 });
    const envelope = serializeGame(g);
    const bytes = await packSaveFile(envelope);
    expect(bytes[0]).toBe(0x1f);
    expect(bytes[1]).toBe(0x8b);
    expect(bytes.length).toBeLessThan(JSON.stringify(envelope).length / 2);
    expect(await unpackSaveFile(bytes)).toEqual(envelope);
  });

  it('sıkıştırılmamış düz JSON da kabul edilir', async () => {
    const envelope = sampleEnvelope();
    const bytes = new TextEncoder().encode(JSON.stringify(envelope));
    expect(await unpackSaveFile(bytes)).toEqual(envelope);
  });

  it('bozuk dosyaları biçim hatasıyla reddeder', async () => {
    const good = await packSaveFile(sampleEnvelope());
    const truncated = good.slice(0, good.length - 8);
    const garbage = new Uint8Array([0x1f, 0x8b, 1, 2, 3, 4, 5]);
    const notSave = new TextEncoder().encode('{"merhaba":1}');
    const binary = new Uint8Array([0xff, 0xfe, 0x00, 0x80]);
    for (const bytes of [truncated, garbage, notSave, binary, new Uint8Array(0)]) {
      const error = await unpackSaveFile(bytes).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(EngineError);
      expect((error as EngineError).code).toBe('save.badFormat');
    }
  });
});
