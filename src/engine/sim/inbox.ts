import type { GameState, InboxItem, InboxParams, InboxRef } from '../model/state';

/** Gelen kutusunda tutulacak en fazla kayıt; eskiler atılır (kayıt boyutu bütçesi). */
export const INBOX_LIMIT = 200;

export function addInboxItem(
  state: GameState, key: string, params: InboxParams = {}, ref: InboxRef | null = null,
): InboxItem {
  const item: InboxItem = { id: state.nextInboxId++, day: state.today, key, params, read: false, ref };
  state.inbox.push(item);
  if (state.inbox.length > INBOX_LIMIT) state.inbox.splice(0, state.inbox.length - INBOX_LIMIT);
  return item;
}

/** `before`: yalnız bu kimlikten önceki kayıtlar (önden hazırlanan dünyada oyuncunun henüz görmediği iletiler okunmuş sayılmaz). */
export function markInboxRead(state: GameState, id: number | 'all', before: number = state.nextInboxId): number {
  let changed = 0;
  for (const item of state.inbox) {
    if (!item.read && item.id < before && (id === 'all' || item.id === id)) {
      item.read = true;
      changed++;
    }
  }
  return changed;
}

export function unreadCount(state: GameState): number {
  let n = 0;
  for (const item of state.inbox) if (!item.read) n++;
  return n;
}
