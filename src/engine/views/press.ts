/** Basın toplantısı ve haber akışı görünümleri. */

import { isFavourite, journalistMood, journalistName, PRESS_TOPICS, pressResult, PRESS_TONES } from '../career/press';
import type { GameState, InboxParams, InboxRef, Journalist } from '../model/state';
import { findPlayer } from '../world/lookup';
import { dateView, type DateView } from './common';
import { fixtureView, type FixtureView } from './comp';

export interface JournalistView {
  id: number;
  name: string;
  /** 0 yerel gazete, 1 ulusal gazete, 2 televizyon. */
  outlet: number;
  trust: number;
  /** 0 güveniyor, 1 mesafeli, 2 güvenmiyor. */
  mood: number;
}

export interface PressQuestionView {
  topic: number;
  /** Olaya bağlı soru mu (kendi yanıt seçenekleri vardır). */
  event: boolean;
  journalist: JournalistView | null;
  player: { id: number; name: string } | null;
  /** Olayın ölçüsü: maç, hafta ya da gün sayısı. */
  n: number;
}

/** Basın önünde verilmiş, sonucu bekleyen söz. */
export interface PledgeView {
  player: { id: number; name: string };
  journalist: string;
  made: DateView;
  due: DateView;
  daysLeft: number;
}

/** Hafıza satırı: kim, ne zaman, hangi konuda, hangi tonda yanıt aldı. */
export interface PressMemoryView {
  date: DateView;
  journalist: string;
  topic: number;
  player: { id: number; name: string } | null;
  tone: number;
  /** -1 söz yok, 0 bekliyor, 1 tutuldu, 2 tutulmadı, 3 düştü. */
  pledge: number;
}

export interface MediaView {
  journalists: JournalistView[];
  pledges: PledgeView[];
  /** En yeni başta. */
  memory: PressMemoryView[];
  /** Kaptanın (oynayabilir durumdayken) üst üste ilk 11'e alınmadığı maç sayısı. */
  captain: { id: number; name: string; missed: number } | null;
}

export interface PressView {
  /** 0 maç önü, 1 maç sonu. */
  phase: number;
  fixture: FixtureView;
  /** Soru konuları; boşsa toplantı yanıtlanmıştır. */
  topics: number[];
  /** Soruların bağlamı (`topics` ile aynı sırada). */
  questions: PressQuestionView[];
  tones: number;
  /** Maç önü: kullanıcı favori mi. Maç sonu: 0 mağlubiyet, 1 beraberlik, 2 galibiyet. */
  favourite: boolean;
  result: number;
}

function journalistView(j: Journalist): JournalistView {
  return { id: j.id, name: journalistName(j), outlet: j.outlet, trust: j.trust, mood: journalistMood(j) };
}

function playerRef(state: GameState, id: number): { id: number; name: string } | null {
  const p = id >= 0 ? findPlayer(state, id) : undefined;
  return p ? { id: p.id, name: `${p.first} ${p.last}` } : null;
}

/** Basın hafızası: gazeteciler, bekleyen sözler ve son yanıtlar. */
export function mediaView(state: GameState, limit = 12): MediaView {
  const media = state.media;
  const club = state.user.clubId;
  const name = (id: number) => (media.journalists[id] ? journalistName(media.journalists[id]) : '');
  const memory: PressMemoryView[] = [];
  for (let i = media.log.length - 1; i >= 0 && memory.length < limit; i--) {
    const m = media.log[i]!;
    memory.push({ date: dateView(m.day), journalist: name(m.journalist), topic: m.topic, player: playerRef(state, m.player), tone: m.tone, pledge: m.pledge });
  }
  const captain = playerRef(state, media.bench.player);
  return {
    journalists: media.journalists.filter((j) => j.club < 0 || j.club === club).map(journalistView),
    pledges: media.pledges.flatMap((x) => {
      const player = playerRef(state, x.player);
      return player ? [{ player, journalist: name(x.journalist), made: dateView(x.made), due: dateView(x.due), daysLeft: Math.max(0, x.due - state.today) }] : [];
    }),
    memory,
    captain: captain ? { ...captain, missed: media.bench.missed } : null,
  };
}

export function pressView(state: GameState): PressView | null {
  const press = state.press;
  if (press === null) return null;
  const fixture = state.fixtures[press.fixture];
  if (!fixture) return null;
  return {
    phase: press.phase, fixture: fixtureView(state, fixture), topics: [...press.topics],
    questions: press.topics.map((topic, i) => {
      const ask = press.asks[i];
      const journalist = ask ? state.media.journalists[ask.journalist] : undefined;
      return {
        topic, event: topic >= PRESS_TOPICS, journalist: journalist ? journalistView(journalist) : null,
        player: ask ? playerRef(state, ask.player) : null, n: ask ? ask.n : 0,
      };
    }),
    tones: PRESS_TONES,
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
