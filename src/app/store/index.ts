import { useEffect } from 'react';
import { useStore } from 'zustand';
import type { QueryArgs, QueryResult, QueryType } from '../../engine';
import { getEngine } from '../bridge/getEngine';
import { createGameStore, queryKey, type GameStoreState } from './game';

export const gameStore = createGameStore(getEngine);

export function useGame<T>(selector: (state: GameStoreState) => T): T {
  return useStore(gameStore, selector);
}

/**
 * Ekranın ihtiyaç duyduğu görünüm modelini getirir. Oyun durumu değiştikçe kendini yeniler; yenisi gelene
 * kadar eski veri görünür (ilk yüklemede `undefined`). `enabled` false ise istek atılmaz.
 */
export function useQuery<K extends QueryType>(type: K, args?: QueryArgs<K>, enabled = true): QueryResult<K> | undefined {
  const key = queryKey(type, args);
  const data = useGame((s) => s.cache[key]?.data) as QueryResult<K> | undefined;
  const version = useGame((s) => s.version);
  const open = useGame((s) => s.shell !== null);
  useEffect(() => {
    if (enabled && open) void gameStore.getState().fetch(type, JSON.parse(key.slice(type.length + 1)) as QueryArgs<K>);
  }, [type, key, version, enabled, open]);
  return enabled ? data : undefined;
}

/** Ekrandaki veri bir önceki hâlden mi kaldı: oyun ilerledi, görünümün yenisi henüz gelmedi (`aria-busy` için). */
export function useStale<K extends QueryType>(type: K, args?: QueryArgs<K>): boolean {
  const key = queryKey(type, args);
  return useGame((s) => s.cache[key] !== undefined && s.cache[key].version !== s.version);
}
