import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';
import type { DataPack } from '../../engine';

/**
 * Cihaza özgü tercihler (dil, yazı boyutu, renk paleti, ilk açılış rehberi, maç hızı ve anlatım süzgeci) ve düzenlenmiş veri paketi.
 * Oyun durumundan bağımsızdır; `localStorage` içinde durur, kayıt dosyasına girmez.
 */

export type Language = 'tr' | 'en';
export type Palette = 'default' | 'cb';
export const LANGUAGES: readonly Language[] = ['tr', 'en'];
/** Yazı boyutu kademeleri (arayüz ölçeği, %). */
export const ZOOMS = [100, 110, 120] as const;

/** Canlı maçın hız kademeleri. */
export const MATCH_SPEEDS = [1, 2, 4] as const;
/** Canlı anlatım: önemli anlar ya da bütün olaylar. */
export type MatchFeed = 'key' | 'all';

export interface Prefs {
  language: Language;
  /** `ZOOMS` indeksi. */
  zoom: number;
  palette: Palette;
  guideSeen: boolean;
  /** Yeni oyunda düzenlenmiş paket kullanılsın mı. */
  usePack: boolean;
  /** Canlı maçın son seçilen hızı (`MATCH_SPEEDS` değeri). */
  matchSpeed: number;
  matchFeed: MatchFeed;
  /** Canlı maçta tribün ve düdük sesi. */
  matchSound: boolean;
}

interface PrefsState extends Prefs {
  pack: DataPack | null;
  set(patch: Partial<Prefs>): void;
  setPack(pack: DataPack | null): void;
}

const PREFS_KEY = 'td.prefs.v1';
const PACK_KEY = 'td.pack.v1';
const DEFAULTS: Prefs = { language: 'tr', zoom: 0, palette: 'default', guideSeen: false, usePack: false, matchSpeed: 1, matchFeed: 'key', matchSound: true };

function read<T>(key: string): T | null {
  try {
    const raw = globalThis.localStorage?.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown): void {
  try {
    if (value === null) globalThis.localStorage?.removeItem(key);
    else globalThis.localStorage?.setItem(key, JSON.stringify(value));
  } catch {
    // Depolama kapalı ya da dolu: tercih yalnızca bu oturumda geçerli kalır.
  }
}

/** Depodan okunan ham değeri geçerli tercihlere indirger (bilinmeyen alanlar atılır). */
export function sanitizePrefs(raw: unknown): Prefs {
  const r = (raw ?? {}) as Partial<Record<keyof Prefs, unknown>>;
  return {
    language: r.language === 'en' ? 'en' : 'tr',
    zoom: typeof r.zoom === 'number' && Number.isInteger(r.zoom) && r.zoom >= 0 && r.zoom < ZOOMS.length ? r.zoom : 0,
    palette: r.palette === 'cb' ? 'cb' : 'default',
    guideSeen: r.guideSeen === true,
    usePack: r.usePack === true,
    matchSpeed: (MATCH_SPEEDS as readonly unknown[]).includes(r.matchSpeed) ? (r.matchSpeed as number) : 1,
    matchFeed: r.matchFeed === 'all' ? 'all' : 'key',
    matchSound: r.matchSound !== false,
  };
}

const prefsOf = (s: PrefsState): Prefs => ({
  language: s.language, zoom: s.zoom, palette: s.palette, guideSeen: s.guideSeen, usePack: s.usePack, matchSpeed: s.matchSpeed, matchFeed: s.matchFeed, matchSound: s.matchSound,
});

export const prefsStore = createStore<PrefsState>()((set, get) => ({
  ...(read<unknown>(PREFS_KEY) === null ? DEFAULTS : sanitizePrefs(read<unknown>(PREFS_KEY))),
  pack: read<DataPack>(PACK_KEY),
  set(patch) {
    set(patch);
    write(PREFS_KEY, prefsOf(get()));
  },
  setPack(pack) {
    set({ pack, ...(pack === null ? { usePack: false } : {}) });
    write(PACK_KEY, pack);
    write(PREFS_KEY, prefsOf(get()));
  },
}));

export function usePrefs<T>(selector: (state: PrefsState) => T): T {
  return useStore(prefsStore, selector);
}

/** Görsel tercihleri belgeye uygular (dil ayrıca i18n'e bildirilir). */
export function applyPrefs(prefs: Prefs, root: HTMLElement = document.documentElement): void {
  root.lang = prefs.language;
  root.style.setProperty('--ui-zoom', String((ZOOMS[prefs.zoom] ?? 100) / 100));
  if (prefs.palette === 'cb') root.dataset.palette = 'cb';
  else delete root.dataset.palette;
}
