import { fromYmd, nextWeekday } from '../core/gameDate';
import { EngineError } from '../model/errors';
import { DEFAULT_PACK_ID, type GameState } from '../model/state';
import { addInboxItem } from './inbox';
import { PRIORITY, scheduleEvent } from './queue';

export interface NewGameOptions {
  seed: string;
  managerName: string;
  packId?: string;
}

export const START_YEAR = 2026;
export const MAX_SEED_LENGTH = 32;
export const MAX_NAME_LENGTH = 24;

export function createGame(options: NewGameOptions): GameState {
  const seed = options.seed.trim();
  const managerName = options.managerName.trim();
  if (seed.length === 0 || seed.length > MAX_SEED_LENGTH) {
    throw new EngineError('game.invalidOptions', { field: 'seed' });
  }
  if (managerName.length === 0 || managerName.length > MAX_NAME_LENGTH) {
    throw new EngineError('game.invalidOptions', { field: 'managerName' });
  }

  const startDay = fromYmd(START_YEAR, 7, 1);
  const state: GameState = {
    meta: { seed, packId: options.packId ?? DEFAULT_PACK_ID, managerName, startDay },
    today: startDay,
    nextSeq: 0,
    nextInboxId: 1,
    queue: [],
    inbox: [],
  };

  addInboxItem(state, 'inbox.welcome', { manager: managerName });
  scheduleEvent(state, nextWeekday(startDay, 0, false), 'weeklyDigest', PRIORITY.inbox);
  return state;
}
