/**
 * Kalıcılık: kayıt yuvaları IndexedDB'de (Dexie) parçalı olarak saklanır.
 * Tarayıcı API'leri (IndexedDB, CompressionStream) yalnızca bu katmanda kullanılır.
 */

import Dexie, { type Table } from 'dexie';
import {
  assertEnvelope, decodeSaveFile, digestChunk, encodeSaveFile, EngineError, envelopeTexts, parseChunk, SAVE_FORMAT,
  type SaveEnvelope, type SaveSummary, type SaveTexts,
} from '../engine';
import type { SlotKind } from './protocol';

/** Yuvanın başlık kaydı: zarfın parçalar dışındaki her şeyi + yazma bilgisi. */
export interface SlotRecord {
  id: string;
  name: string;
  kind: SlotKind;
  schemaVersion: number;
  engineVersion: string;
  seed: string;
  packId: string;
  summary: SaveSummary;
  updatedAt: number;
  sizeBytes: number;
  /** Parça anahtarı → içerik özeti. Değişmeyen parçalar yeniden yazılmaz. */
  chunkHashes: Record<string, string>;
}

interface ChunkRecord {
  slotId: string;
  key: string;
  /** Parçanın JSON metni. Eski sürümlerin yazdığı satırlarda parçanın kendisidir (nesne ya da dizi); ikisi de okunur. */
  data: unknown;
}

export interface SlotTarget {
  id: string;
  name: string;
  kind: SlotKind;
}

export interface WriteStats {
  record: SlotRecord;
  chunksWritten: number;
  chunksDeleted: number;
}

export interface SaveStore {
  list(): Promise<SlotRecord[]>;
  get(slotId: string): Promise<SlotRecord | undefined>;
  /** Metinler çağrı anında hazırdır: yazma sürerken oyun durumu değişebilir. */
  write(target: SlotTarget, save: SaveTexts | SaveEnvelope, now: number): Promise<WriteStats>;
  read(slotId: string): Promise<SaveEnvelope | undefined>;
  remove(slotId: string): Promise<void>;
}

class SaveDatabase extends Dexie {
  slots!: Table<SlotRecord, string>;
  chunks!: Table<ChunkRecord, [string, string]>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ slots: 'id, updatedAt', chunks: '[slotId+key], slotId' });
  }
}

export class DexieSaveStore implements SaveStore {
  private readonly db: SaveDatabase;

  constructor(databaseName = 'teknik-direktor') {
    this.db = new SaveDatabase(databaseName);
  }

  /** Yuvalar: en son yazılan en üstte. */
  async list(): Promise<SlotRecord[]> {
    return this.db.slots.orderBy('updatedAt').reverse().toArray();
  }

  get(slotId: string): Promise<SlotRecord | undefined> {
    return this.db.slots.get(slotId);
  }

  async write(target: SlotTarget, save: SaveTexts | SaveEnvelope, now: number): Promise<WriteStats> {
    const { texts, ...head } = 'texts' in save ? save : envelopeTexts(save);
    const keys = Object.keys(texts).sort();
    const chunkHashes: Record<string, string> = {};
    let sizeBytes = 0;
    for (const key of keys) {
      const digest = digestChunk(texts[key]!);
      chunkHashes[key] = digest.hash;
      sizeBytes += digest.size;
    }

    return this.db.transaction('rw', this.db.slots, this.db.chunks, async () => {
      const previous = (await this.db.slots.get(target.id))?.chunkHashes ?? {};
      const changed = keys.filter((key) => previous[key] !== chunkHashes[key]);
      const removed = Object.keys(previous).filter((key) => !(key in chunkHashes));

      if (changed.length > 0) {
        await this.db.chunks.bulkPut(changed.map((key) => ({ slotId: target.id, key, data: texts[key]! })));
      }
      if (removed.length > 0) {
        await this.db.chunks.bulkDelete(removed.map((key): [string, string] => [target.id, key]));
      }

      const record: SlotRecord = {
        id: target.id,
        name: target.name,
        kind: target.kind,
        schemaVersion: head.schemaVersion,
        engineVersion: head.engineVersion,
        seed: head.seed,
        packId: head.packId,
        summary: { ...head.summary },
        updatedAt: now,
        sizeBytes,
        chunkHashes,
      };
      await this.db.slots.put(record);
      return { record, chunksWritten: changed.length, chunksDeleted: removed.length };
    });
  }

  async read(slotId: string): Promise<SaveEnvelope | undefined> {
    return this.db.transaction('r', this.db.slots, this.db.chunks, async () => {
      const record = await this.db.slots.get(slotId);
      if (!record) return undefined;
      const rows = await this.db.chunks.where('slotId').equals(slotId).toArray();
      const chunks: Record<string, unknown> = {};
      for (const row of rows) chunks[row.key] = typeof row.data === 'string' ? parseChunk(row.data) : row.data;
      for (const key of Object.keys(record.chunkHashes)) {
        if (!(key in chunks)) throw new EngineError('save.corrupt', {}, `eksik parça: ${key}`);
      }
      return {
        format: SAVE_FORMAT,
        schemaVersion: record.schemaVersion,
        engineVersion: record.engineVersion,
        seed: record.seed,
        packId: record.packId,
        summary: { ...record.summary },
        chunks,
      };
    });
  }

  async remove(slotId: string): Promise<void> {
    await this.db.transaction('rw', this.db.slots, this.db.chunks, async () => {
      await this.db.chunks.where('slotId').equals(slotId).delete();
      await this.db.slots.delete(slotId);
    });
  }

  close(): void {
    this.db.close();
  }
}

// ---- Dışa/içe aktarma dosyası: gzip uygulanmış kanonik JSON zarf

async function pipeThrough(bytes: Uint8Array, transform: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(transform as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

export async function packSaveFile(envelope: SaveEnvelope): Promise<Uint8Array> {
  const text = encodeSaveFile(envelope);
  return pipeThrough(new TextEncoder().encode(text), new CompressionStream('gzip'));
}

export async function unpackSaveFile(bytes: Uint8Array): Promise<SaveEnvelope> {
  let raw = bytes;
  // gzip sihirli baytları; sıkıştırılmamış düz JSON da kabul edilir.
  if (bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b) {
    try {
      raw = await pipeThrough(bytes, new DecompressionStream('gzip'));
    } catch {
      throw new EngineError('save.badFormat');
    }
  }
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(raw);
  } catch {
    throw new EngineError('save.badFormat');
  }
  const envelope = decodeSaveFile(text);
  assertEnvelope(envelope);
  return envelope;
}
