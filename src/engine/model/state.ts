/**
 * Oyun durumunun tipleri. Durum düz veridir (sınıf yok) ve olduğu gibi serileştirilir.
 * Faz 0'da yalnızca iskelet vardır: takvim, olay kuyruğu, gelen kutusu. Dünya (kulüpler,
 * oyuncular, müsabakalar) Faz 1'de eklenir.
 */

import type { Day } from '../core/gameDate';

export const ENGINE_VERSION = '0.1.0';

export const DEFAULT_PACK_ID = 'default';

export interface GameMeta {
  /** Dünyanın ve bütün rastgeleliğin türediği tohum. */
  seed: string;
  packId: string;
  managerName: string;
  startDay: Day;
}

export type ScheduledEventType = 'weeklyDigest';

/** Olay kuyruğu kaydı. Sıra: gün → öncelik → seq (eşitlik kalmaz, sıra kararlıdır). */
export interface ScheduledEvent {
  day: Day;
  priority: number;
  seq: number;
  type: ScheduledEventType;
}

export type InboxParams = Record<string, string | number>;

/** Gelen kutusu kaydı: metin değil, çeviri anahtarı + parametre taşır. */
export interface InboxItem {
  id: number;
  day: Day;
  key: string;
  params: InboxParams;
  read: boolean;
}

export interface GameState {
  meta: GameMeta;
  today: Day;
  nextSeq: number;
  nextInboxId: number;
  /** Min-yığın düzeninde saklanır (core/heap). */
  queue: ScheduledEvent[];
  inbox: InboxItem[];
}
