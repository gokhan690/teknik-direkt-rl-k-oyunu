import { useStore } from 'zustand';
import { getEngine } from '../bridge/getEngine';
import { createGameStore, type GameStoreState } from './game';

export const gameStore = createGameStore(getEngine);

export function useGame<T>(selector: (state: GameStoreState) => T): T {
  return useStore(gameStore, selector);
}
