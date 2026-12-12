/** Basın toplantısı ve haber akışı görünümleri. */

import { isFavourite, journalistMood, journalistName, matchPlanStory, PRESS_EVENT, PRESS_TOPICS, pressResult, PRESS_TONES } from '../career/press';
import { stageOf } from '../comp/cup';
import { tieStory } from '../comp/tie';
import type { GameState, InboxParams, InboxRef, Journalist } from '../model/state';
import { FORMATIONS } from '../tactics/formations';
import { PLAN_KEYS } from '../tactics/plans';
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
  /** Olayın ölçüsü: maç, hafta ya da gün sayısı; ağır mağlubiyette fark, kırmızı kartta kart sayısı. */
  n: number;
  /** Ertelenen söz sorusunda oyuncunun oynayamama nedeni (0 sakatlık, 1 ceza, 2 milli takım); öteki sorularda -1. */
  why: number;
  /** Satılan oyuncu sorularında oyuncunun yeni kulübü; yoksa null. */
  club: string | null;
  /** Plan sorusunda (`PRESS_EVENT.planChange` / `planTurn`) maç kaydından okunan öykü; öteki sorularda null. */
  plan: PlanStoryView | null;
}

/**
 * Maç içi plan değişikliğinin kayıttaki öyküsü (bkz. career/pressPlan.ts). Sıralamadır, neden değildir:
 * değişiklik, o andaki skor, ardından gelen gol ve eşit süreli iki dilimde izlenen tarafın giriş / şut sayısı.
 */
export interface PlanStoryView {
  /** 0 öndeyken koruyan plana geçildi, sonra gol yenildi; 1 geride/berabereyken hücum planına geçildi, sonra gol atıldı. */
  kind: number;
  minute: number;
  added: number;
  /** Plan anahtarı (`tactic.plan.name.<anahtar>`) ve diziliş adı (kayıtta yoksa null). */
  plan: string;
  formation: string | null;
  /** [kullanıcı, rakip]. */
  score: [number, number];
  goal: { m: number; a: number };
  final: [number, number];
  /** Karşılaştırma diliminin süresi (dakika). */
  window: number;
  /** İzlenen tarafın (0: rakip, 1: kullanıcı) [giriş, şut] sayısı: değişiklikten önceki dilimde ve değişiklikten gole kadar. */
  before: [number, number];
  after: [number, number];
  /** Aynı gazetecinin daha önce sorduğu plan sorusu: tarih, rakip ve verilen yanıt (ton); yoksa null. */
  earlier: { date: DateView; topic: number; tone: number; club: string | null } | null;
}

const isPlanTopic = (topic: number): boolean => topic === PRESS_EVENT.planChange || topic === PRESS_EVENT.planTurn;

/** Maçın rakibinin adı (kullanıcının gözüyle); fikstür yoksa null. */
function opponentName(state: GameState, fixtureId: number): string | null {
  const f = fixtureId >= 0 ? state.fixtures[fixtureId] : undefined;
  if (!f) return null;
  const other = f.home === state.user.clubId ? f.away : f.home;
  return state.clubs[other]?.name ?? null;
}

function planStoryView(state: GameState, fixtureId: number, journalist: number): PlanStoryView | null {
  const fixture = state.fixtures[fixtureId];
  const story = fixture ? matchPlanStory(state, fixture) : null;
  if (!story) return null;
  let earlier: PlanStoryView['earlier'] = null;
  const log = state.media.log;
  for (let i = log.length - 1; i >= 0 && earlier === null; i--) {
    const m = log[i]!;
    if (isPlanTopic(m.topic) && m.journalist === journalist && m.fixture !== fixtureId) {
      earlier = { date: dateView(m.day), topic: m.topic, tone: m.tone, club: opponentName(state, m.fixture) };
    }
  }
  return {
    kind: story.kind, minute: story.minute, added: story.added, plan: PLAN_KEYS[story.plan] ?? 'custom',
    formation: story.formation >= 0 ? FORMATIONS[story.formation]?.key ?? null : null,
    score: story.score, goal: story.goal, final: story.final, window: story.window, before: story.before, after: story.after, earlier,
  };
}

/** Basın önünde verilmiş, sonucu bekleyen söz. */
export interface PledgeView {
  player: { id: number; name: string };
  journalist: string;
  made: DateView;
  due: DateView;
  daysLeft: number;
  /** Söz ertelendiyse nedeni (0 sakatlık, 1 ceza, 2 milli takım); ertelenmediyse -1. */
  excuse: number;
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
  /** Kayıt bir soruya verilen yanıt mı (maç önü iddiası kendi başına bir kayıttır: yanıt metni yoktur). */
  reply: boolean;
  /** İlgili öteki kulüp: maç önü iddiasında ve plan sorusunda rakip, satışta oyuncunun gittiği kulüp; yoksa null. */
  club: string | null;
  /** Ertelenen söz kaydında oynayamama nedeni; yoksa -1. */
  why: number;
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
  /**
   * Maç sonu: sonucun nasıl geldiği (comp/tie.ts `TIE_STORY`; 0 sıradan sonuç) — penaltılarla / uzatmada kazanma
   * ya da kaybetme, maçı kaybedip tur atlama, berabere kalıp ya da kazanıp elenme. `final`: kupa finali mi.
   */
  story: number;
  final: boolean;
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
    const excused = m.topic === PRESS_EVENT.pledgeExcused;
    // Plan sorusunun kaydında `ref` geçilen plandır: kulüp, maçın rakibidir.
    const club = isPlanTopic(m.topic) ? opponentName(state, m.fixture) : !excused && m.ref >= 0 && state.clubs[m.ref] ? state.clubs[m.ref]!.name : null;
    memory.push({
      date: dateView(m.day), journalist: name(m.journalist), topic: m.topic, player: playerRef(state, m.player), tone: m.tone, pledge: m.pledge,
      reply: m.topic !== PRESS_EVENT.matchPromise, club,
      why: excused ? m.ref : -1,
    });
  }
  const captain = playerRef(state, media.bench.player);
  return {
    journalists: media.journalists.filter((j) => j.club < 0 || j.club === club).map(journalistView),
    pledges: media.pledges.flatMap((x) => {
      const player = playerRef(state, x.player);
      return player
        ? [{ player, journalist: name(x.journalist), made: dateView(x.made), due: dateView(x.due), daysLeft: Math.max(0, x.due - state.today), excuse: x.excuse }]
        : [];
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
      const subject = ask && ask.player >= 0 ? findPlayer(state, ask.player) : undefined;
      const moved = topic === PRESS_EVENT.sold || topic === PRESS_EVENT.soldAfterStay;
      // Kazanılamayan maçın rakibi takip kaydında durur.
      const lost = ask && topic === PRESS_EVENT.promiseLost
        ? state.media.follow.find((f) => f.topic === topic && f.journalist === ask.journalist)
        : undefined;
      const other = moved ? subject?.clubId ?? -1 : lost ? lost.ref : -1;
      return {
        topic, event: topic >= PRESS_TOPICS, journalist: journalist ? journalistView(journalist) : null,
        player: ask ? playerRef(state, ask.player) : null, n: ask ? ask.n : 0,
        why: ask && topic === PRESS_EVENT.pledgeExcused ? ask.n : -1,
        club: other >= 0 && state.clubs[other] ? state.clubs[other]!.name : null,
        plan: ask && isPlanTopic(topic) ? planStoryView(state, press.fixture, ask.journalist) : null,
      };
    }),
    tones: PRESS_TONES,
    favourite: isFavourite(state, fixture), result: press.phase === 1 ? pressResult(state, fixture) : 1,
    story: press.phase === 1 ? tieStory(state, fixture, state.user.clubId) : 0,
    final: fixture.cup >= 0 && state.cups[fixture.cup] !== undefined && stageOf(state.cups[fixture.cup]!, fixture) === 1,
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
