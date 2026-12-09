/**
 * Motor sunucusu: oyun durumunun tek sahibi. İstekleri sırayla işler, motoru çağırır,
 * kalıcılığı yönetir ve arayüze bildirim gönderir. Taşıma katmanından (Worker mesajları)
 * bağımsızdır; testlerde doğrudan kullanılır.
 */

import {
  advance, createGame, dateView, deserializeGame, EngineError, markInboxRead, runQuery, serializeGame,
  type GameState, type QueryType, type SaveEnvelope,
} from '../engine';
import { packSaveFile, unpackSaveFile, type SaveStore, type SlotRecord, type SlotTarget } from './persistence';
import type {
  CommandName, CommandRequest, Commands, ErrorCode, ErrorInfo, HostErrorCode, Push, Request, Response, SlotInfo,
} from './protocol';

export const AUTOSAVE_SLOT_ID = 'auto';
export const MAX_IMPORT_BYTES = 64 * 1024 * 1024;
export const MAX_SLOT_NAME_LENGTH = 40;

const ALL_VIEWS: QueryType[] = ['shell', 'inbox', 'debug'];

export class HostError extends Error {
  readonly code: HostErrorCode;
  readonly params: Record<string, string | number>;

  constructor(code: HostErrorCode, params: Record<string, string | number> = {}) {
    super(code);
    this.name = 'HostError';
    this.code = code;
    this.params = params;
  }
}

export interface HostDeps {
  store: SaveStore;
  emit: (push: Push) => void;
  /** Kabuk saati (ms). Yalnızca kayıt zaman damgası ve yuva kimliği için; oyun mantığına girmez. */
  now: () => number;
}

function toSlotInfo(record: SlotRecord): SlotInfo {
  return {
    id: record.id,
    name: record.name,
    kind: record.kind,
    managerName: record.summary.managerName,
    seed: record.seed,
    date: dateView(record.summary.today),
    schemaVersion: record.schemaVersion,
    engineVersion: record.engineVersion,
    updatedAt: record.updatedAt,
    sizeBytes: record.sizeBytes,
  };
}

function toErrorInfo(error: unknown): ErrorInfo {
  if (error instanceof EngineError || error instanceof HostError) {
    return { code: error.code satisfies ErrorCode, params: error.params };
  }
  const name = error instanceof Error ? error.name : '';
  // Dexie ve IndexedDB hataları (kota, erişim engeli…)
  if (/Dexie|Quota|Database|Transaction|IDB|InvalidState|Abort/i.test(name)) return { code: 'host.storage', params: {} };
  return { code: 'host.internal', params: {} };
}

/** Dosya adında güvenli, aksansız kısa ad: "Şule Güneş" → "sule-gunes". */
function fileSafe(text: string): string {
  const cleaned = text
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return cleaned.length > 0 ? cleaned.slice(0, 24) : 'kayit';
}

export class EngineHost {
  private game: GameState | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private slotCounter = 0;
  private readonly deps: HostDeps;

  constructor(deps: HostDeps) {
    this.deps = deps;
  }

  /** İstekler geliş sırasıyla, biri bitmeden diğeri başlamadan işlenir. */
  handle(request: Request): Promise<Response> {
    const run = this.queue.then(() => this.process(request));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async process(request: Request): Promise<Response> {
    try {
      const data = request.kind === 'query' ? runQuery(this.requireGame(), request.type) : await this.execute(request);
      return { id: request.id, ok: true, data };
    } catch (error) {
      return { id: request.id, ok: false, error: toErrorInfo(error) };
    }
  }

  private requireGame(): GameState {
    if (!this.game) throw new HostError('host.noGame');
    return this.game;
  }

  private invalidate(views: QueryType[] = ALL_VIEWS): void {
    this.deps.emit({ kind: 'invalidate', views });
  }

  private async execute(request: CommandRequest): Promise<Commands[CommandName]['result']> {
    switch (request.name) {
      case 'newGame': {
        this.game = createGame(request.args);
        this.invalidate();
        return null;
      }
      case 'closeGame': {
        this.game = null;
        return null;
      }
      case 'advance': {
        const game = this.requireGame();
        const result = advance(game, {
          maxDays: request.args.maxDays,
          onDay: (done, total) => {
            if (total > 1) this.deps.emit({ kind: 'progress', done, total });
          },
        });
        this.invalidate();
        // Haftalık durma noktası aynı zamanda otomatik kayıt noktasıdır.
        if (result.stop === 'inbox') await this.autosave(game);
        return result;
      }
      case 'autosave':
        return this.autosave(this.requireGame());
      case 'markInboxRead': {
        if (markInboxRead(this.requireGame(), request.args.id) > 0) this.invalidate(['shell', 'inbox', 'debug']);
        return null;
      }
      case 'saveGame': {
        const game = this.requireGame();
        const { slotId, name } = request.args;
        let target: SlotTarget;
        if (slotId === undefined) {
          target = { id: this.newSlotId(), name: this.cleanName(name, game.meta.managerName), kind: 'manual' };
        } else {
          const existing = await this.deps.store.get(slotId);
          if (!existing) throw new HostError('host.unknownSlot', { slotId });
          target = { id: existing.id, name: name === undefined ? existing.name : this.cleanName(name, existing.name), kind: existing.kind };
        }
        const info = await this.writeSlot(target, serializeGame(game));
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return info;
      }
      case 'loadGame': {
        const envelope = await this.deps.store.read(request.args.slotId);
        if (!envelope) throw new HostError('host.unknownSlot', { slotId: request.args.slotId });
        this.game = deserializeGame(envelope);
        this.invalidate();
        return null;
      }
      case 'listSlots':
        return (await this.deps.store.list()).map(toSlotInfo);
      case 'deleteSlot': {
        await this.deps.store.remove(request.args.slotId);
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return null;
      }
      case 'exportSlot': {
        const envelope = await this.deps.store.read(request.args.slotId);
        if (!envelope) throw new HostError('host.unknownSlot', { slotId: request.args.slotId });
        const d = dateView(envelope.summary.today);
        const date = `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
        return {
          fileName: `teknik-direktor-${fileSafe(envelope.summary.managerName)}-${date}.tdsave`,
          bytes: await packSaveFile(envelope),
        };
      }
      case 'importSave': {
        const { bytes } = request.args;
        if (!(bytes instanceof Uint8Array)) throw new HostError('host.badRequest');
        if (bytes.length > MAX_IMPORT_BYTES) throw new HostError('host.importTooLarge', { maxMb: MAX_IMPORT_BYTES / 1048576 });
        const imported = await unpackSaveFile(bytes);
        // Yüklenebildiğini doğrula ve güncel şema sürümüyle sakla.
        const state = deserializeGame(imported);
        const target: SlotTarget = { id: this.newSlotId(), name: state.meta.managerName, kind: 'manual' };
        const info = await this.writeSlot(target, serializeGame(state));
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return info;
      }
    }
  }

  private async autosave(game: GameState): Promise<SlotInfo> {
    const info = await this.writeSlot({ id: AUTOSAVE_SLOT_ID, name: '', kind: 'auto' }, serializeGame(game));
    this.deps.emit({ kind: 'slotsChanged', autosaved: true });
    return info;
  }

  private async writeSlot(target: SlotTarget, envelope: SaveEnvelope): Promise<SlotInfo> {
    const { record } = await this.deps.store.write(target, envelope, this.deps.now());
    return toSlotInfo(record);
  }

  private newSlotId(): string {
    return `slot-${this.deps.now().toString(36)}-${(this.slotCounter++).toString(36)}`;
  }

  private cleanName(name: string | undefined, fallback: string): string {
    const trimmed = (name ?? '').trim().slice(0, MAX_SLOT_NAME_LENGTH);
    return trimmed.length > 0 ? trimmed : fallback;
  }
}
