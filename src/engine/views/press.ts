/** Basın toplantısı ve haber akışı görünümleri. */

import { isFavourite, pressResult, PRESS_TONES } from '../career/press';
import type { GameState, InboxParams, InboxRef } from '../model/state';
import { dateView, type DateView } from './common';
import { fixtureView, type FixtureView } from './comp';

export interface PressView {
  /** 0 maç önü, 1 maç sonu. */
  phase: number;
  fixture: FixtureView;
  /** Soru konuları; boşsa toplantı yanıtlanmıştır. */
  topics: number[];
  tones: number;
  /** Maç önü: kullanıcı favori mi. Maç sonu: 0 mağlubiyet, 1 beraberlik, 2 galibiyet. */
  favourite: boolean;
  result: number;
}

export function pressView(state: GameState): PressView | null {
  const press = state.press;
  if (press === null) return null;
  const fixture = state.fixtures[press.fixture];
  if (!fixture) return null;
  return {
    phase: press.phase, fixture: fixtureView(state, fixture), topics: [...press.topics], tones: PRESS_TONES,
    favourite: isFavourite(state, fixture), result: press.phase === 1 ? pressResult(state, fixture) : 1,
  };
}

export interface NewsItemView {
  id: number;
  date: DateView;
  key: string;
  params: InboxParams;
  ref: InboxRef | null;
}

export function newsView(state: GameState, limit = 60): NewsItemView[] {
  const out: NewsItemView[] = [];
  for (let i = state.news.length - 1; i >= 0 && out.length < limit; i--) {
    const n = state.news[i]!;
    out.push({ id: n.id, date: dateView(n.day), key: n.key, params: { ...n.params }, ref: n.ref ? { ...n.ref } : null });
  }
  return out;
}
