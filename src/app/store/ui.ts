import { useEffect, useRef } from 'react';
import { useStore } from 'zustand';
import { createStore } from 'zustand/vanilla';

/** Sabit "Devam et" düğmesinin yerine geçen, ekrana özgü ana eylem (maçı başlat, yeni sezon…). */
export interface PrimaryAction {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  testId?: string;
  /** Düğmenin simgesi: verilmezse oynat. */
  icon?: 'pause';
}

interface UiState {
  primary: PrimaryAction | null;
  /** Başka ekrana geçilse de bir süre görünen işlem sonucu (çevrilmiş metin). */
  notice: { text: string } | null;
}

export const uiStore = createStore<UiState>()(() => ({ primary: null, notice: null }));

export function showNotice(text: string): void {
  uiStore.setState({ notice: { text } });
}

export function useUi<T>(selector: (state: UiState) => T): T {
  return useStore(uiStore, selector);
}

/**
 * Ekran açıkken alt şeritteki ana düğmeyi devralır; ekran kapanınca "Devam et" geri gelir.
 * Düğme hep aynı yerde kalır, yalnızca yaptığı iş değişir.
 */
export function usePrimaryAction(action: PrimaryAction | null): void {
  const latest = useRef(action);
  useEffect(() => {
    latest.current = action;
  });
  const label = action?.label ?? null;
  const disabled = action?.disabled === true;
  const testId = action?.testId;
  const icon = action?.icon;
  useEffect(() => {
    if (label === null) return;
    uiStore.setState({ primary: { label, disabled, testId, icon, onClick: () => latest.current?.onClick() } });
    return () => uiStore.setState({ primary: null });
  }, [label, disabled, testId, icon]);
}
