/**
 * Kayıt formatı: sürümlü zarf + parçalar (chunk).
 *
 * Motor yalnızca durum ↔ zarf dönüşümünü yapar; diske yazma (IndexedDB, gzip) Worker
 * kabuğunun işidir. Durum şekli değiştiğinde SCHEMA_VERSION artırılır ve MIGRATIONS
 * dizisine `vN → vN+1` adımı eklenir.
 */

import { canonicalParse, canonicalStringify, hashHex } from '../core/hash';
import type { Day } from '../core/gameDate';
import { EngineError } from '../model/errors';
import { ENGINE_VERSION, type GameState } from '../model/state';

export const SAVE_FORMAT = 'tdsave';
export const SCHEMA_VERSION = 1;

export type SaveChunks = Record<string, unknown>;

export interface SaveSummary {
  managerName: string;
  today: Day;
}

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  schemaVersion: number;
  engineVersion: string;
  seed: string;
  packId: string;
  summary: SaveSummary;
  chunks: SaveChunks;
}

/** `MIGRATIONS[i]`, şema sürümü `i + 1` olan parçaları `i + 2` sürümüne taşır. Saf fonksiyon olmalıdır. */
export type Migration = (chunks: SaveChunks) => SaveChunks;

export const MIGRATIONS: readonly Migration[] = [];

function deepCopy<T>(value: T): T {
  return canonicalParse(canonicalStringify(value)) as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Durumun kayıt zarfı. Dönen değer durumdan bağımsız bir kopyadır. */
export function serializeGame(state: GameState): SaveEnvelope {
  return deepCopy<SaveEnvelope>({
    format: SAVE_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    engineVersion: ENGINE_VERSION,
    seed: state.meta.seed,
    packId: state.meta.packId,
    summary: { managerName: state.meta.managerName, today: state.today },
    chunks: {
      meta: state.meta,
      sim: { today: state.today, nextSeq: state.nextSeq, nextInboxId: state.nextInboxId, queue: state.queue },
      inbox: state.inbox,
    },
  });
}

/** Bilinmeyen bir değerin zarf biçiminde olduğunu doğrular (içeriği taşımaz, kopyalamaz). */
export function assertEnvelope(value: unknown): asserts value is SaveEnvelope {
  if (!isRecord(value) || value.format !== SAVE_FORMAT) throw new EngineError('save.badFormat');
  const v = value.schemaVersion;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new EngineError('save.badFormat');
  if (!isRecord(value.chunks) || !isRecord(value.summary)) throw new EngineError('save.corrupt');
  if (typeof value.seed !== 'string' || typeof value.packId !== 'string') throw new EngineError('save.corrupt');
  if (typeof value.summary.managerName !== 'string' || typeof value.summary.today !== 'number') {
    throw new EngineError('save.corrupt');
  }
}

/** Zarfı hedef şema sürümüne taşır. Girdi değiştirilmez. */
export function migrateEnvelope(
  envelope: SaveEnvelope,
  migrations: readonly Migration[] = MIGRATIONS,
  target: number = SCHEMA_VERSION,
): SaveEnvelope {
  if (envelope.schemaVersion > target) {
    throw new EngineError('save.tooNew', { version: envelope.schemaVersion, supported: target });
  }
  let chunks = deepCopy(envelope.chunks);
  for (let version = envelope.schemaVersion; version < target; version++) {
    const step = migrations[version - 1];
    if (!step) throw new EngineError('save.migrationMissing', { version });
    chunks = step(chunks);
  }
  return { ...envelope, summary: { ...envelope.summary }, schemaVersion: target, chunks };
}

function num(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) throw new EngineError('save.corrupt', {}, path);
  return value;
}

function str(value: unknown, path: string): string {
  if (typeof value !== 'string') throw new EngineError('save.corrupt', {}, path);
  return value;
}

function rec(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) throw new EngineError('save.corrupt', {}, path);
  return value;
}

function arr(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new EngineError('save.corrupt', {}, path);
  return value;
}

/** Zarftan oyun durumunu kurar: biçimi doğrular, gerekirse eski sürümden taşır. */
export function deserializeGame(input: unknown): GameState {
  assertEnvelope(input);
  const { chunks } = migrateEnvelope(input);

  const meta = rec(chunks.meta, 'meta');
  const sim = rec(chunks.sim, 'sim');

  return {
    meta: {
      seed: str(meta.seed, 'meta.seed'),
      packId: str(meta.packId, 'meta.packId'),
      managerName: str(meta.managerName, 'meta.managerName'),
      startDay: num(meta.startDay, 'meta.startDay'),
    },
    today: num(sim.today, 'sim.today'),
    nextSeq: num(sim.nextSeq, 'sim.nextSeq'),
    nextInboxId: num(sim.nextInboxId, 'sim.nextInboxId'),
    queue: arr(sim.queue, 'sim.queue').map((raw, i) => {
      const e = rec(raw, `sim.queue[${i}]`);
      if (e.type !== 'weeklyDigest') throw new EngineError('save.corrupt', {}, `sim.queue[${i}].type`);
      return { day: num(e.day, 'day'), priority: num(e.priority, 'priority'), seq: num(e.seq, 'seq'), type: e.type };
    }),
    inbox: arr(chunks.inbox, 'inbox').map((raw, i) => {
      const item = rec(raw, `inbox[${i}]`);
      const params: Record<string, string | number> = {};
      const rawParams = rec(item.params, `inbox[${i}].params`);
      for (const key of Object.keys(rawParams).sort()) {
        const v = rawParams[key];
        if (typeof v !== 'string' && typeof v !== 'number') throw new EngineError('save.corrupt', {}, `inbox[${i}].params`);
        params[key] = v;
      }
      return {
        id: num(item.id, 'id'),
        day: num(item.day, 'day'),
        key: str(item.key, 'key'),
        params,
        read: item.read === true,
      };
    }),
  };
}

/** Zarfın dosya metni (kanonik JSON; ikili diziler base64). */
export function encodeSaveFile(envelope: SaveEnvelope): string {
  return canonicalStringify(envelope);
}

/** Dosya metninden zarf. Biçim doğrulanır; sürüm taşıma `deserializeGame` içinde yapılır. */
export function decodeSaveFile(text: string): SaveEnvelope {
  let parsed: unknown;
  try {
    parsed = canonicalParse(text);
  } catch {
    throw new EngineError('save.badFormat');
  }
  assertEnvelope(parsed);
  return parsed;
}

/** Bir parçanın özeti ve yaklaşık boyutu; kabuk, değişmeyen parçaları yeniden yazmamak için kullanır. */
export function digestChunk(chunk: unknown): { hash: string; size: number } {
  const text = canonicalStringify(chunk);
  return { hash: hashHex(text), size: text.length };
}
