/**
 * Arayüz ↔ Worker mesaj sözleşmesi. Yalnızca tip içerir; iki taraf da buradan import eder.
 * Mesajlar structured clone ile taşınır: düz veri ve ikili diziler dışında bir şey içermez.
 */

import type { AdvanceResult, DateView, EngineErrorCode, QueryResults, QueryType } from '../engine';

export type SlotKind = 'auto' | 'manual';

/** Kayıt yuvasının listede gösterilen özeti. */
export interface SlotInfo {
  id: string;
  name: string;
  kind: SlotKind;
  managerName: string;
  seed: string;
  date: DateView;
  schemaVersion: number;
  engineVersion: string;
  /** Kabuk saatine göre son yazma zamanı (ms). Oyun durumunun parçası değildir. */
  updatedAt: number;
  sizeBytes: number;
}

export interface ExportedSave {
  fileName: string;
  bytes: Uint8Array;
}

/** Durumu değiştiren veya kalıcılığa dokunan komutlar: ad → argüman ve sonuç tipi. */
export interface Commands {
  newGame: { args: { seed: string; managerName: string }; result: null };
  closeGame: { args: Record<string, never>; result: null };
  advance: { args: { maxDays?: number }; result: AdvanceResult };
  markInboxRead: { args: { id: number | 'all' }; result: null };
  saveGame: { args: { slotId?: string; name?: string }; result: SlotInfo };
  /** Otomatik kayıt yuvasına yazar (ör. uygulama arka plana alınırken). */
  autosave: { args: Record<string, never>; result: SlotInfo };
  loadGame: { args: { slotId: string }; result: null };
  listSlots: { args: Record<string, never>; result: SlotInfo[] };
  deleteSlot: { args: { slotId: string }; result: null };
  exportSlot: { args: { slotId: string }; result: ExportedSave };
  importSave: { args: { bytes: Uint8Array }; result: SlotInfo };
}

export type CommandName = keyof Commands;

export type CommandRequest = {
  [K in CommandName]: { id: number; kind: 'cmd'; name: K; args: Commands[K]['args'] };
}[CommandName];

export interface QueryRequest {
  id: number;
  kind: 'query';
  type: QueryType;
}

export type Request = CommandRequest | QueryRequest;

export type HostErrorCode =
  | 'host.noGame'
  | 'host.unknownSlot'
  | 'host.badRequest'
  | 'host.importTooLarge'
  | 'host.storage'
  | 'host.internal';

export type ErrorCode = EngineErrorCode | HostErrorCode;

export interface ErrorInfo {
  code: ErrorCode;
  params: Record<string, string | number>;
}

export type Response =
  | { id: number; ok: true; data: unknown }
  | { id: number; ok: false; error: ErrorInfo };

/** Worker'ın kendiliğinden gönderdiği bildirimler. */
export type Push =
  | { kind: 'progress'; done: number; total: number }
  | { kind: 'invalidate'; views: QueryType[] }
  | { kind: 'slotsChanged'; autosaved: boolean };

export type WorkerMessage = { t: 'res'; res: Response } | { t: 'push'; push: Push };

export type { QueryResults, QueryType };
