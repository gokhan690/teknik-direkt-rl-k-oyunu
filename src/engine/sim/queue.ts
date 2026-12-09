import { heapPeek, heapPop, heapPush } from '../core/heap';
import type { Day } from '../core/gameDate';
import type { GameState, ScheduledEvent, ScheduledEventType } from '../model/state';

/** Aynı gün içinde küçük öncelik önce çalışır. */
export const PRIORITY = {
  calendar: 10,
  inbox: 90,
} as const;

export function compareEvents(a: ScheduledEvent, b: ScheduledEvent): number {
  return a.day - b.day || a.priority - b.priority || a.seq - b.seq;
}

export function scheduleEvent(state: GameState, day: Day, type: ScheduledEventType, priority: number): void {
  heapPush(state.queue, { day, priority, seq: state.nextSeq++, type }, compareEvents);
}

/** Verilen güne (dahil) kadar zamanı gelmiş sıradaki olayı kuyruktan çıkarır. */
export function popDueEvent(state: GameState, day: Day): ScheduledEvent | undefined {
  const top = heapPeek(state.queue);
  if (top === undefined || top.day > day) return undefined;
  return heapPop(state.queue, compareEvents);
}
