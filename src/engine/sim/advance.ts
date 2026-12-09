/**
 * Oyun döngüsü: zamanı gün gün ilerletir.
 *
 * Her gün sabit sırayla işlenir. Faz 0'da boru hattında yalnızca kuyruk olayları vardır;
 * antrenman, maç, transfer, finans adımları sonraki fazlarda bu sıraya eklenir (docs/PLAN.md §3).
 */

import { deriveRng } from '../core/rng';
import type { GameState, ScheduledEvent } from '../model/state';
import { addInboxItem } from './inbox';
import { popDueEvent, PRIORITY, scheduleEvent } from './queue';

/** Gün ilerlemesinin neden durduğu. */
export type StopReason = 'maxDays' | 'inbox';

export interface AdvanceOptions {
  /** En fazla kaç gün ilerlenecek (varsayılan 1). Durma noktasına gelinirse daha erken biter. */
  maxDays?: number;
  /** Her gün işlendikten sonra çağrılır (ilerleme göstergesi için). Durumu değiştirmemelidir. */
  onDay?: (done: number, total: number) => void;
}

export interface AdvanceResult {
  daysAdvanced: number;
  stop: StopReason;
  newInboxItems: number;
}

export const MAX_ADVANCE_DAYS = 366;
export const DIGEST_TIP_COUNT = 4;

/** Olayı işler; kullanıcının dikkatini gerektiriyorsa durma nedenini döndürür. */
function handleEvent(state: GameState, event: ScheduledEvent): StopReason | null {
  switch (event.type) {
    case 'weeklyDigest': {
      const rng = deriveRng(state.meta.seed, 'weeklyDigest', event.day);
      const week = Math.floor((event.day - state.meta.startDay) / 7) + 1;
      addInboxItem(state, 'inbox.weeklyDigest', { week, tip: rng.int(0, DIGEST_TIP_COUNT - 1) });
      scheduleEvent(state, event.day + 7, 'weeklyDigest', PRIORITY.inbox);
      return 'inbox';
    }
  }
}

/** Bir sonraki güne geçer ve o günün boru hattını çalıştırır. */
function runDay(state: GameState): StopReason | null {
  state.today += 1;
  let stop: StopReason | null = null;
  for (let event = popDueEvent(state, state.today); event; event = popDueEvent(state, state.today)) {
    stop = handleEvent(state, event) ?? stop;
  }
  return stop;
}

export function advance(state: GameState, options: AdvanceOptions = {}): AdvanceResult {
  const maxDays = Math.min(Math.max(1, Math.floor(options.maxDays ?? 1)), MAX_ADVANCE_DAYS);
  const inboxBefore = state.nextInboxId;
  let days = 0;
  let stop: StopReason = 'maxDays';
  while (days < maxDays) {
    const reason = runDay(state);
    days++;
    options.onDay?.(days, maxDays);
    if (reason !== null) {
      stop = reason;
      break;
    }
  }
  return { daysAdvanced: days, stop, newInboxItems: state.nextInboxId - inboxBefore };
}
