/**
 * Arayüz durumu. Oyun durumunun kendisi Worker'dadır; burada yalnızca görünüm modelleri (DTO) önbelleği,
 * kayıt yuvası listesi ve "meşgul/hata" gibi arayüz bilgisi tutulur.
 *
 * Önbellek: her sorgu `tür + argüman` anahtarıyla saklanır. Worker "durum değişti" dediğinde `version`
 * artar; ekrandaki sorgular (`useQuery`) kendilerini yeniden ister, eski veri yenisi gelene dek görünür.
 */

import { createStore, type StoreApi } from 'zustand/vanilla';
import type { AdvanceResult, QueryArgs, QueryResult, QueryType, ShellView } from '../../engine';
import type { CommandName, Commands, ExportedSave, NameMode, NamesInfo, SlotInfo, SpeedInfo, StartVariant } from '../../worker/protocol';
import { EngineRequestError, type EngineClient } from '../bridge/engineClient';
import { setRealCupNames } from '../i18n/realNames';
import { resetKept } from './kept';

export interface UiError {
  code: string;
  params: Record<string, string | number>;
}

interface CacheEntry {
  version: number;
  data: unknown;
}

export interface CommandOptions {
  /** "Meşgul" durumu gösterilmesin (maç akışı gibi sık komutlarda). */
  quiet?: boolean;
}

export interface GameStoreState {
  /** Açık oyun yoksa null. */
  shell: ShellView | null;
  /** Oyun durumunun arayüzdeki sürümü; her değişiklikte artar. */
  version: number;
  cache: Record<string, CacheEntry>;
  slots: SlotInfo[];
  slotsLoaded: boolean;
  busy: boolean;
  progress: { done: number; total: number } | null;
  /** Son otomatik kaydın geldiği an; şeritte kısa bildirim için. */
  autosaveTick: number;
  error: UiError | null;
  /** Yerel isim paketinin durumu (cihaza özgü; ilk istekten önce null). Paketin içeriği arayüze gelmez. */
  names: NamesInfo | null;

  /** Oyun komutu gönderir; hata olursa depoya yazar ve `undefined` döner (başarılı sonuç `null` olabilir). */
  cmd<K extends CommandName>(name: K, args: Commands[K]['args'], options?: CommandOptions): Promise<Commands[K]['result'] | undefined>;
  /** Görünümü ister ve önbelleğe yazar (aynı sürüm zaten varsa istemez). */
  fetch<K extends QueryType>(type: K, args?: QueryArgs<K>): Promise<QueryResult<K> | undefined>;
  newGame(seed: string, managerName: string, clubId: number, nations?: number[], active?: number[], pack?: unknown, background?: number[], light?: boolean, realCalendar?: boolean, start?: StartVariant): Promise<boolean>;
  advance(): Promise<AdvanceResult | undefined>;
  saveGame(slotId?: string): Promise<SlotInfo | undefined>;
  loadGame(slotId: string): Promise<boolean>;
  closeGame(): Promise<void>;
  autosave(): Promise<void>;
  refreshSlots(): Promise<void>;
  deleteSlot(slotId: string): Promise<void>;
  exportSlot(slotId: string): Promise<ExportedSave | undefined>;
  importSave(bytes: Uint8Array): Promise<SlotInfo | undefined>;
  setError(error: UiError | null): void;
  /** Bu cihazda ölçülen süreler (Ayarlar ekranı); alınamazsa null. */
  speedInfo(): Promise<SpeedInfo | null>;
  /** Yerel isim paketi durumunu ister (açılışta ve her değişiklikten sonra). */
  refreshNames(): Promise<void>;
  /** Ayrıştırılmış paket dosyasını Worker'a doğrulatıp saklatır; hata olursa depoya yazar. */
  loadNamePack(pack: unknown): Promise<boolean>;
  removeNamePack(): Promise<void>;
  setNameMode(mode: NameMode): Promise<void>;
}

/** "Devam et" bir sonraki durma noktasına kadar ilerler; hiçbir şey olmazsa en fazla bir hafta. */
export const CONTINUE_MAX_DAYS = 7;

/** Önbellekte tutulan en fazla görünüm; aşılınca bayat olanlar atılır. */
const CACHE_LIMIT = 80;

export function queryKey(type: QueryType, args?: object): string {
  return `${type}:${JSON.stringify(args ?? {})}`;
}

function toUiError(error: unknown): UiError {
  if (error instanceof EngineRequestError) return { code: error.code, params: error.params };
  return { code: 'host.internal', params: {} };
}

/** Oyun durumuna dokunmayan komutlar: sonrasında kabuk yenilenmez. */
const STORAGE_COMMANDS: ReadonlySet<CommandName> = new Set([
  'previewClubs', 'previewWorld', 'previewCensus', 'localLayers', 'defaultPack', 'checkPack', 'saveGame', 'autosave', 'listSlots', 'deleteSlot', 'exportSlot', 'importSave', 'closeGame',
]);

export function createGameStore(engine: () => EngineClient): StoreApi<GameStoreState> {
  let bound = false;
  const inFlight = new Map<string, Promise<unknown>>();

  const store = createStore<GameStoreState>()((set, get) => {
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
              set({ version: get().version + 1 });
              break;
            case 'slotsChanged':
              if (push.autosaved) set({ autosaveTick: get().autosaveTick + 1 });
              void get().refreshSlots();
              break;
            case 'autosaveFailed':
              set({ error: { code: push.error.code, params: push.error.params } });
              break;
          }
        });
      }
      return client;
    };

    const refreshShell = async (): Promise<void> => {
      set({ shell: await bind().query('shell') });
    };

    /** İşi "meşgul" durumuyla sarar; hata olursa depoya yazar ve `undefined` döner. */
    const run = async <T>(task: (client: EngineClient) => Promise<T>, quiet = false): Promise<T | undefined> => {
      if (quiet) set({ error: null });
      else set({ busy: true, error: null });
      try {
        return await task(bind());
      } catch (error) {
        set({ error: toUiError(error) });
        return undefined;
      } finally {
        if (!quiet) set({ busy: false, progress: null });
      }
    };

    /** İsim durumunu yazar; kupa adı tablosu çeviri öncesi kullanıldığından görünümler yeniden istenir. Önbellek boşaltılır: öteki kipin adları bir an bile görünmez. */
    const applyNames = (info: NamesInfo): void => {
      setRealCupNames(info.cupNames);
      set({ names: info, cache: {}, version: get().version + 1 });
      // Üst şerit (kulüp adı) önbellek dışında tutulur: isim kipi değişince yeniden istenir.
      if (get().shell) void refreshShell().catch((error: unknown) => set({ error: toUiError(error) }));
      void get().refreshSlots();
    };

    const clearGame = () => {
      inFlight.clear();
      resetKept();
      set({ shell: null, cache: {}, version: get().version + 1 });
    };

    return {
      shell: null,
      version: 0,
      cache: {},
      slots: [],
      slotsLoaded: false,
      busy: false,
      progress: null,
      autosaveTick: 0,
      error: null,
      names: null,

      cmd(name, args, options) {
        return run(async (client) => {
          const result = await client.command(name, args);
          if (!STORAGE_COMMANDS.has(name)) await refreshShell();
          return result;
        }, options?.quiet === true);
      },

      async fetch(type, args) {
        const key = queryKey(type, args);
        const { version, names } = get();
        const cached = get().cache[key];
        if (cached && cached.version === version) return cached.data as QueryResult<typeof type>;
        const flightKey = `${version}|${key}`;
        let flight = inFlight.get(flightKey);
        if (!flight) {
          flight = bind()
            .query(type, args)
            .then((data) => {
              // Yanıt beklerken oyun kapandıysa ya da durum yeniden değiştiyse veri yine yazılır; sürüm
              // eski kaldığı için ekran yenisini ister.
              if (get().shell === null && type !== 'shell') return data;
              // Yanıt beklerken isim kipi değiştiyse öteki kipin adlarını taşır: yazılmaz, ekran yeni sürümle yeniden ister.
              if (get().names !== names) return data;
              let cache = get().cache;
              const keys = Object.keys(cache);
              if (keys.length >= CACHE_LIMIT) {
                const current = get().version;
                cache = Object.fromEntries(keys.filter((k) => cache[k]!.version === current).map((k) => [k, cache[k]!]));
              }
              set({ cache: { ...cache, [key]: { version, data } } });
              return data;
            })
            .catch((error: unknown) => {
              set({ error: toUiError(error) });
              return undefined;
            })
            .finally(() => inFlight.delete(flightKey));
          inFlight.set(flightKey, flight);
        }
        return (await flight) as QueryResult<typeof type> | undefined;
      },

      async newGame(seed, managerName, clubId, nations, active, pack, background, light, realCalendar, start) {
        const ok = await run(async (client) => {
          await client.command('newGame', { seed, managerName, clubId, nations, active, pack, background, light, realCalendar, ...(start === undefined ? {} : { start }) });
          resetKept();
          set({ cache: {} });
          await refreshShell();
          return true;
        });
        return ok === true;
      },

      advance() {
        return get().cmd('advance', { maxDays: CONTINUE_MAX_DAYS });
      },

      saveGame(slotId) {
        return run((client) => client.command('saveGame', slotId === undefined ? {} : { slotId }));
      },

      async loadGame(slotId) {
        const ok = await run(async (client) => {
          await client.command('loadGame', { slotId });
          resetKept();
          set({ cache: {} });
          await refreshShell();
          return true;
        });
        return ok === true;
      },

      async closeGame() {
        await run(async (client) => {
          if (get().shell) await client.command('autosave', {});
          await client.command('closeGame', {});
        });
        clearGame();
      },

      async autosave() {
        // Süren komut beklenmez: Worker istekleri sırayla işler, kayıt komutun hemen arkasından yazılır.
        if (!get().shell) return;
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

      setError(error) {
        set({ error });
      },

      async speedInfo() {
        try {
          return await bind().command('speedInfo', {});
        } catch {
          // Gösterge en iyi çabadır; alınamazsa satır boş kalır.
          return null;
        }
      },

      async refreshNames() {
        try {
          applyNames(await bind().command('namesInfo', {}));
        } catch (error) {
          set({ error: toUiError(error) });
        }
      },

      async loadNamePack(pack) {
        const info = await run((client) => client.command('namesLoad', { pack }));
        if (info === undefined) return false;
        applyNames(info);
        return true;
      },

      async removeNamePack() {
        const info = await run((client) => client.command('namesRemove', {}));
        if (info !== undefined) applyNames(info);
      },

      async setNameMode(mode) {
        const info = await run((client) => client.command('namesMode', { mode }));
        if (info !== undefined) applyNames(info);
      },
    };
  });

  return store;
}
