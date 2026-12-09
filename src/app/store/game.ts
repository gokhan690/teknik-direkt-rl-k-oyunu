/**
 * Arayüz durumu. Oyun durumunun kendisi Worker'dadır; burada yalnızca görünüm modelleri (DTO),
 * kayıt yuvası listesi ve "meşgul/hata" gibi arayüz bilgisi tutulur.
 */

import { createStore, type StoreApi } from 'zustand/vanilla';
import type { AdvanceResult, DebugView, InboxItemView, QueryType, ShellView } from '../../engine';
import type { ExportedSave, SlotInfo } from '../../worker/protocol';
import { EngineRequestError, type EngineClient } from '../bridge/engineClient';

export interface UiError {
  code: string;
  params: Record<string, string | number>;
}

export interface GameStoreState {
  /** Açık oyun yoksa null. */
  shell: ShellView | null;
  inbox: InboxItemView[];
  debug: DebugView | null;
  slots: SlotInfo[];
  slotsLoaded: boolean;
  busy: boolean;
  progress: { done: number; total: number } | null;
  /** Son otomatik kaydın geldiği an; şeritte kısa bildirim için. */
  autosaveTick: number;
  error: UiError | null;

  newGame(seed: string, managerName: string): Promise<boolean>;
  advance(): Promise<AdvanceResult | null>;
  markInboxRead(id: number | 'all'): Promise<void>;
  saveGame(slotId?: string): Promise<SlotInfo | null>;
  loadGame(slotId: string): Promise<boolean>;
  closeGame(): Promise<void>;
  autosave(): Promise<void>;
  refreshSlots(): Promise<void>;
  deleteSlot(slotId: string): Promise<void>;
  exportSlot(slotId: string): Promise<ExportedSave | null>;
  importSave(bytes: Uint8Array): Promise<SlotInfo | null>;
  wantDebug(): Promise<void>;
  setError(error: UiError | null): void;
}

/** "Devam et" bir sonraki durma noktasına kadar ilerler; hiçbir şey olmazsa en fazla bir hafta. */
export const CONTINUE_MAX_DAYS = 7;

function toUiError(error: unknown): UiError {
  if (error instanceof EngineRequestError) return { code: error.code, params: error.params };
  return { code: 'host.internal', params: {} };
}

export function createGameStore(engine: () => EngineClient): StoreApi<GameStoreState> {
  let bound = false;
  let debugWanted = false;

  const store = createStore<GameStoreState>()((set, get) => {
    /** Açık oyunun görünümlerini yeniden ister. */
    const refresh = async (views: readonly QueryType[]): Promise<void> => {
      const client = engine();
      const [shell, inbox, debug] = await Promise.all([
        views.includes('shell') ? client.query('shell') : Promise.resolve(get().shell),
        views.includes('inbox') ? client.query('inbox') : Promise.resolve(get().inbox),
        views.includes('debug') && debugWanted ? client.query('debug') : Promise.resolve(get().debug),
      ]);
      set({ shell, inbox, debug });
    };

    /** Worker bildirimlerine bir kez bağlanır. */
    const bind = (): EngineClient => {
      const client = engine();
      if (!bound) {
        bound = true;
        client.subscribe((push) => {
          switch (push.kind) {
            case 'progress':
              set({ progress: { done: push.done, total: push.total } });
              break;
            case 'invalidate':
              // Görünümler, komutu çağıran eylemin sonunda topluca yenilenir.
              break;
            case 'slotsChanged':
              if (push.autosaved) set({ autosaveTick: get().autosaveTick + 1 });
              void get().refreshSlots();
              break;
          }
        });
      }
      return client;
    };

    /** Komutu "meşgul" durumuyla sarar; hata olursa depoya yazar ve null döner. */
    const run = async <T>(task: (client: EngineClient) => Promise<T>): Promise<T | null> => {
      set({ busy: true, error: null });
      try {
        return await task(bind());
      } catch (error) {
        set({ error: toUiError(error) });
        return null;
      } finally {
        set({ busy: false, progress: null });
      }
    };

    return {
      shell: null,
      inbox: [],
      debug: null,
      slots: [],
      slotsLoaded: false,
      busy: false,
      progress: null,
      autosaveTick: 0,
      error: null,

      async newGame(seed, managerName) {
        const ok = await run(async (client) => {
          await client.command('newGame', { seed, managerName });
          await refresh(['shell', 'inbox', 'debug']);
          return true;
        });
        return ok === true;
      },

      advance() {
        return run(async (client) => {
          const result = await client.command('advance', { maxDays: CONTINUE_MAX_DAYS });
          await refresh(['shell', 'inbox', 'debug']);
          return result;
        });
      },

      async markInboxRead(id) {
        await run(async (client) => {
          await client.command('markInboxRead', { id });
          await refresh(['shell', 'inbox', 'debug']);
        });
      },

      saveGame(slotId) {
        return run((client) => client.command('saveGame', slotId === undefined ? {} : { slotId }));
      },

      async loadGame(slotId) {
        const ok = await run(async (client) => {
          await client.command('loadGame', { slotId });
          await refresh(['shell', 'inbox', 'debug']);
          return true;
        });
        return ok === true;
      },

      async closeGame() {
        await run(async (client) => {
          if (get().shell) await client.command('autosave', {});
          await client.command('closeGame', {});
        });
        debugWanted = false;
        set({ shell: null, inbox: [], debug: null });
      },

      async autosave() {
        if (!get().shell || get().busy) return;
        try {
          await bind().command('autosave', {});
        } catch {
          // Arka plana geçerken alınan kayıt en iyi çabadır; hata kullanıcıyı durdurmaz.
        }
      },

      async refreshSlots() {
        try {
          const slots = await bind().command('listSlots', {});
          set({ slots, slotsLoaded: true });
        } catch (error) {
          set({ error: toUiError(error), slotsLoaded: true });
        }
      },

      async deleteSlot(slotId) {
        await run((client) => client.command('deleteSlot', { slotId }));
      },

      exportSlot(slotId) {
        return run((client) => client.command('exportSlot', { slotId }));
      },

      importSave(bytes) {
        return run((client) => client.command('importSave', { bytes }, [bytes.buffer as ArrayBuffer]));
      },

      async wantDebug() {
        debugWanted = true;
        if (!get().shell) return;
        try {
          set({ debug: await bind().query('debug') });
        } catch (error) {
          set({ error: toUiError(error) });
        }
      },

      setError(error) {
        set({ error });
      },
    };
  });

  return store;
}
