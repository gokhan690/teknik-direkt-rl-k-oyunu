/**
 * Ekranların hatırladıkları: süzgeç, sıralama, sütun seti ve kaydırma konumu. Listeden oyuncuya girip dönünce ekran
 * yeniden kurulur; bileşen durumu silinir, burası durur. Yalnız arayüz durumudur, kayda yazılmaz ve kariyer oturumu
 * boyunca yaşar: yeni kariyer, kayıt yükleme ve ana menüye dönüş `resetKept` ile boşaltır (`store/game.ts`).
 */

import { useCallback } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

export const keptStore = createStore<{ values: Readonly<Record<string, unknown>> }>()(() => ({ values: {} }));

/** Ekran (adres) başına kaydırma konumu. Her kaydırmada yazılır; ekranı yeniden çizdirmemek için depoda değil, düz tabloda durur. */
const scrolls = new Map<string, number>();

export function keep(key: string, value: unknown): void {
  keptStore.setState((s) => ({ values: { ...s.values, [key]: value } }));
}

export function keepScroll(place: string, top: number): void {
  scrolls.set(place, top);
}

export function keptScroll(place: string): number {
  return scrolls.get(place) ?? 0;
}

export function resetKept(): void {
  scrolls.clear();
  keptStore.setState({ values: {} });
}

/** `useState` gibi, ama değer ekran kapanınca da durur. `key` her ekran alanı için tektir; `initial` değişmeyen bir değerdir. */
export function useKept<T>(key: string, initial: T): [T, (value: T) => void] {
  const value = useStore(keptStore, (s) => (key in s.values ? (s.values[key] as T) : initial));
  const set = useCallback((next: T) => keep(key, next), [key]);
  return [value, set];
}
