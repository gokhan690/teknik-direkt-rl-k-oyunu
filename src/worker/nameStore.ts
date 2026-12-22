/**
 * Yerel isim paketinin kalıcılığı (V4.1 / MOTOR-İSİM): kayıt yuvalarından AYRI bir IndexedDB veritabanı ve tablo.
 * Paket hiçbir zaman kayıt dosyasına girmez; mod ("kurgusal" / "gerçek") cihaza özgüdür, kayda değil.
 * Tarayıcı API'si (IndexedDB) yalnız burada kullanılır; testler bellek içi uygulamayı kullanır.
 */

import Dexie, { type Table } from 'dexie';
import type { NamePack } from '../engine';
import type { NameMode } from './protocol';

export interface SavedNames {
  /** Doğrulanmış (temizlenmiş) paket; yok ise null. */
  pack: NamePack | null;
  /** Kullanıcının seçtiği kip; hiç seçmediyse (ya da paketini kaldırdıysa) null. */
  mode: NameMode | null;
}

export interface NameStore {
  load(): Promise<SavedNames>;
  savePack(pack: NamePack): Promise<void>;
  removePack(): Promise<void>;
  saveMode(mode: NameMode): Promise<void>;
}

interface Row {
  key: string;
  value: unknown;
}

class NamesDatabase extends Dexie {
  kv!: Table<Row, string>;

  constructor(name: string) {
    super(name);
    this.version(1).stores({ kv: 'key' });
  }
}

const PACK_KEY = 'isim-paketi';
const MODE_KEY = 'isim-modu';

export class DexieNameStore implements NameStore {
  private readonly db: NamesDatabase;

  constructor(databaseName = 'teknik-direktor-yerel') {
    this.db = new NamesDatabase(databaseName);
  }

  async load(): Promise<SavedNames> {
    const [pack, mode] = await Promise.all([this.db.kv.get(PACK_KEY), this.db.kv.get(MODE_KEY)]);
    return { pack: (pack?.value as NamePack | undefined) ?? null, mode: mode?.value === 'real' || mode?.value === 'fiction' ? mode.value : null };
  }

  async savePack(pack: NamePack): Promise<void> {
    await this.db.kv.put({ key: PACK_KEY, value: pack });
  }

  async removePack(): Promise<void> {
    await this.db.transaction('rw', this.db.kv, async () => {
      await this.db.kv.delete(PACK_KEY);
      await this.db.kv.delete(MODE_KEY);
    });
  }

  async saveMode(mode: NameMode): Promise<void> {
    await this.db.kv.put({ key: MODE_KEY, value: mode });
  }

  close(): void {
    this.db.close();
  }
}

/** Bellek içi uygulama (testler). */
export class MemoryNameStore implements NameStore {
  private pack: NamePack | null = null;
  private mode: NameMode | null = null;

  async load(): Promise<SavedNames> {
    return { pack: this.pack === null ? null : structuredClone(this.pack), mode: this.mode };
  }

  async savePack(pack: NamePack): Promise<void> {
    this.pack = structuredClone(pack);
  }

  async removePack(): Promise<void> {
    this.pack = null;
    this.mode = null;
  }

  async saveMode(mode: NameMode): Promise<void> {
    this.mode = mode;
  }
}
