/**
 * Sorgular: arayüzün ihtiyaç duyduğu küçük görünüm modellerini (DTO) üretir.
 * Arayüz bütün oyun durumunu görmez; yalnızca bu DTO'ları ister.
 */

import { toYmd, weekdayOf, type Day, type Weekday, type Ymd } from '../core/gameDate';
import { hashValue } from '../core/hash';
import { ENGINE_VERSION, type GameState, type InboxParams } from '../model/state';
import { SCHEMA_VERSION } from '../save/save';
import { unreadCount } from './inbox';

export interface DateView extends Ymd {
  dayNumber: Day;
  weekday: Weekday;
}

export interface ShellView {
  managerName: string;
  seed: string;
  date: DateView;
  daysPlayed: number;
  unread: number;
}

/** Geliştirici/tanılama bilgisi. Özet hesabı bütün durumu dolaştığı için ayrı sorgudur. */
export interface DebugView {
  /** Durumun özeti; aynı tohum + aynı komutlar her yerde aynı değeri verir. */
  stateHash: string;
  engineVersion: string;
  schemaVersion: number;
  queuedEvents: number;
}

export interface InboxItemView {
  id: number;
  date: DateView;
  key: string;
  params: InboxParams;
  read: boolean;
}

export interface QueryResults {
  shell: ShellView;
  inbox: InboxItemView[];
  debug: DebugView;
}

export type QueryType = keyof QueryResults;

export function dateView(day: Day): DateView {
  return { ...toYmd(day), dayNumber: day, weekday: weekdayOf(day) };
}

export function hashGame(state: GameState): string {
  return hashValue(state);
}

export function runQuery<K extends QueryType>(state: GameState, type: K): QueryResults[K];
export function runQuery(state: GameState, type: QueryType): QueryResults[QueryType] {
  switch (type) {
    case 'shell':
      return {
        managerName: state.meta.managerName,
        seed: state.meta.seed,
        date: dateView(state.today),
        daysPlayed: state.today - state.meta.startDay,
        unread: unreadCount(state),
      };
    case 'debug':
      return {
        stateHash: hashGame(state),
        engineVersion: ENGINE_VERSION,
        schemaVersion: SCHEMA_VERSION,
        queuedEvents: state.queue.length,
      };
    case 'inbox': {
      const items: InboxItemView[] = [];
      for (let i = state.inbox.length - 1; i >= 0; i--) {
        const item = state.inbox[i]!;
        items.push({ id: item.id, date: dateView(item.day), key: item.key, params: { ...item.params }, read: item.read });
      }
      return items;
    }
  }
}
