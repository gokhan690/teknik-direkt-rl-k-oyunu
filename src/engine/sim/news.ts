/** Haber akışı: dünyada olanların kısa kaydı (anahtar + parametre; metin arayüzde). */

import type { GameState, InboxParams, InboxRef, NewsItem } from '../model/state';

/** Tutulacak en fazla haber; eskiler atılır (kayıt boyutu bütçesi). */
export const NEWS_LIMIT = 120;

export function addNews(state: GameState, key: string, params: InboxParams = {}, ref: InboxRef | null = null): NewsItem {
  const item: NewsItem = { id: state.nextNewsId++, day: state.today, key, params, ref };
  state.news.push(item);
  if (state.news.length > NEWS_LIMIT) state.news.splice(0, state.news.length - NEWS_LIMIT);
  return item;
}
