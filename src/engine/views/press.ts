/** Basın toplantısı ve haber akışı görünümleri. */

import { isFavourite, journalistMood, journalistName, matchPlanStory, PRESS_EVENT, PRESS_TOPICS, pressResult, PRESS_TONES } from '../career/press';
import { DESK, DESK_FIRST, STAGE, VOW } from '../career/pressDesk';
import { BALANCE } from '../balance';
import { stageOf } from '../comp/cup';
import { tieStory } from '../comp/tie';
import type { GameState, InboxParams, InboxRef, Journalist, PressVow, TransferStory } from '../model/state';
import { FORMATIONS } from '../tactics/formations';
import { PLAN_KEYS } from '../tactics/plans';
import { findPlayer } from '../world/lookup';
import { dateView, joinName, type DateView } from './common';
import { fixtureView, type FixtureView } from './comp';

export interface JournalistView {
  id: number;
  name: string;
  /** 0 yerel gazete, 1 ulusal gazete, 2 televizyon. */
  outlet: number;
  trust: number;
  /** 0 güveniyor, 1 mesafeli, 2 güvenmiyor. */
  mood: number;
  /** Uzmanlık: 0 kulüp muhabiri, 1 transfer takipçisi, 2 taktik yorumcu, 3 ulusal gazeteci. */
  beat: number;
  /** Kaynaklarının olduğu kulüp; yoksa null. */
  near: { id: number; name: string } | null;
  /** Sonucu belli olan iddiaları ve doğru çıkanlar (isabet). */
  claims: number;
  hits: number;
}

/** Transfer haberi: gerçek transfer durumundan türeyen öykünün bugünkü aşaması ve geçmişi. */
export interface StoryView {
  id: number;
  player: { id: number; name: string } | null;
  club: string | null;
  /** 0 kullanıcı alıyor, 1 kullanıcı satıyor. */
  dir: number;
  loan: boolean;
  /** 0 ilgi, 1 temas, 2 resmî teklif, 3 kulüpler anlaştı, 4 oyuncuyla anlaşıldı, 5 sağlık kontrolü, 6 imza, 7 gerçekleşmedi. */
  stage: number;
  /** Geçilen aşamalar, sırayla. */
  path: number[];
  since: DateView;
  updated: DateView;
  journalist: string;
  /** Doğrulanmış haber mi (değilse gazetecinin iddiası). */
  sure: boolean;
  /** Gazetecinin tahmini: -1 yok, 0 "olmaz", 1 "olur". */
  guess: number;
  /** Basındaki tutumun: -1 sorulmadı, 0 yalanladın, 1 yorum yok, 2 doğruladın. */
  said: number;
  /** Gerçekleşmediyse nedeni: 0 reddedildi, 1 teklif çekildi / süresi doldu, 2 sağlık kontrolü, 3 oyuncu başka yere gitti, 4 söylenti söndü. */
  why: number;
  open: boolean;
}

/** Basın önünde verilen açık söz ve zincirin durumu. */
export interface VowView {
  id: number;
  /** 0 oyuncuya süre, 1 transfer, 2 lig sırası. */
  kind: number;
  player: { id: number; name: string } | null;
  journalist: string;
  made: DateView;
  /** Son gün; oyuncuya süre sözünde null (kalan maç `left` ile ölçülür). */
  due: DateView | null;
  daysLeft: number;
  left: number;
  target: number;
  /** 0 bekliyor, 1 tutuldu, 2 tutulmadı, 3 düştü, 4 tutulmadı ve soru geçiştirildi. */
  state: number;
  excuse: number;
  asked: number;
  dodged: number;
  /** Takip sorusuna son yanıt (0 geçiştirdin, 1 açıkladın, 2 sahiplendin); yoksa -1. */
  reply: number;
  /** Gazeteci takip sorusunu soracak mı (tutulmadı, zincir açık). */
  pending: boolean;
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
  /** Transfer haberine bağlı soruda öykü; öteki sorularda null. */
  story: StoryView | null;
  /** Açık söze bağlı soruda (tutulmayan / ertelenen söz) söz; öteki sorularda null. */
  vow: VowView | null;
  /** Basın masası konusunda aynı gazetecinin hatırladığı önceki yanıt (uzmanlığına göre değişen süre içinde); yoksa null. */
  earlier: { date: DateView; tone: number } | null;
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
  /** Transfer haberleri: açık olanlar başta, en yeni güncellenen önce. */
  stories: StoryView[];
  /** Açık sözler: bekleyenler ve zinciri süren tutulmayanlar başta, sonra son sonuçlananlar. */
  vows: VowView[];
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

function journalistView(state: GameState, j: Journalist): JournalistView {
  const near = j.near >= 0 ? state.clubs[j.near] : undefined;
  return {
    id: j.id, name: journalistName(j), outlet: j.outlet, trust: j.trust, mood: journalistMood(j),
    beat: j.beat, near: near ? { id: near.id, name: near.name } : null, claims: j.claims, hits: j.hits,
  };
}

function playerRef(state: GameState, id: number): { id: number; name: string } | null {
  const p = id >= 0 ? findPlayer(state, id) : undefined;
  return p ? { id: p.id, name: joinName(p.first, p.last) } : null;
}

function storyView(state: GameState, s: TransferStory): StoryView {
  const j = state.media.journalists[s.journalist];
  const path: number[] = [];
  for (let stage = STAGE.interest; stage <= STAGE.collapsed; stage++) if ((s.path & (1 << stage)) !== 0) path.push(stage);
  return {
    id: s.id, player: playerRef(state, s.player), club: s.club >= 0 ? state.clubs[s.club]?.name ?? null : null, dir: s.dir, loan: s.loan,
    stage: s.stage, path, since: dateView(s.day), updated: dateView(s.at), journalist: j ? journalistName(j) : '', sure: s.sure,
    guess: s.guess, said: s.said, why: s.why, open: s.closed < 0,
  };
}

function vowView(state: GameState, v: PressVow): VowView {
  const j = state.media.journalists[v.journalist];
  const dated = v.kind !== VOW.minutes;
  return {
    id: v.id, kind: v.kind, player: playerRef(state, v.player), journalist: j ? journalistName(j) : '', made: dateView(v.made),
    due: dated ? dateView(v.due) : null, daysLeft: dated ? Math.max(0, v.due - state.today) : 0, left: v.left, target: v.target, state: v.state,
    excuse: v.excuse, asked: v.asked, dodged: v.dodged, reply: v.reply, pending: v.state === 2 && !v.done,
  };
}

/** Masa konusunun bağlamı: sorunun öyküsü ya da sözü (`n` kimliktir) ve gazetecinin hatırladığı önceki yanıt. */
function deskContext(state: GameState, topic: number, journalist: number, player: number, n: number): Pick<PressQuestionView, 'story' | 'vow' | 'earlier'> {
  const media = state.media;
  const storied = topic === DESK.rumour || topic === DESK.bidForOurs || topic === DESK.deniedSigned || topic === DESK.deniedSold || topic === DESK.collapsed;
  const story = storied ? media.stories.find((s) => s.id === n) : undefined;
  const vow = topic === DESK.vowBroken || topic === DESK.vowExcused ? media.vows.find((v) => v.id === n) : undefined;
  let earlier: PressQuestionView['earlier'] = null;
  const j = media.journalists[journalist];
  if (j) {
    for (let i = media.log.length - 1; i >= 0; i--) {
      const m = media.log[i]!;
      if (m.journalist !== journalist || m.topic !== topic || m.player !== player) continue;
      if (state.today - m.day <= BALANCE.press.desk.recallDays[j.beat]!) earlier = { date: dateView(m.day), tone: m.tone };
      break;
    }
  }
  return { story: story ? storyView(state, story) : null, vow: vow ? vowView(state, vow) : null, earlier };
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
    // Masa konularında `ref` öykünün ya da sözün kimliğidir: kulüp öyküden okunur (öykü listeden düştüyse yoktur).
    const told = m.topic >= DESK_FIRST ? media.stories.find((s) => s.id === m.ref && s.player === m.player) : undefined;
    const club = m.topic >= DESK_FIRST
      ? told && told.club >= 0 ? state.clubs[told.club]?.name ?? null : null
      : isPlanTopic(m.topic) ? opponentName(state, m.fixture) : !excused && m.ref >= 0 && state.clubs[m.ref] ? state.clubs[m.ref]!.name : null;
    memory.push({
      date: dateView(m.day), journalist: name(m.journalist), topic: m.topic, player: playerRef(state, m.player), tone: m.tone, pledge: m.pledge,
      reply: m.topic !== PRESS_EVENT.matchPromise, club,
      why: excused ? m.ref : -1,
    });
  }
  const captain = playerRef(state, media.bench.player);
  return {
    journalists: media.journalists.filter((j) => j.club < 0 || j.club === club).map((j) => journalistView(state, j)),
    stories: [...media.stories].sort((a, b) => Number(a.closed >= 0) - Number(b.closed >= 0) || b.at - a.at || b.id - a.id).map((s) => storyView(state, s))
      // Futbolu bırakıp dünyadan silinen oyuncunun haberi adsız kalırdı.
      .filter((s) => s.player !== null),
    vows: [...media.vows].sort((a, b) => Number(a.done) - Number(b.done) || b.made - a.made || b.id - a.id).map((v) => vowView(state, v)),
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
      const desk = ask && topic >= DESK_FIRST ? deskContext(state, topic, ask.journalist, ask.player, ask.n) : { story: null, vow: null, earlier: null };
      // Masa konularında `ask.n` kimlik olabilir: arayüze ölçü olarak hedef (maç sayısı, lig sırası, gün) gider.
      const n = !ask ? 0 : desk.vow ? desk.vow.target : desk.story ? 0 : topic === DESK.deniedSigned || topic === DESK.deniedSold || topic === DESK.collapsed ? 0 : ask.n;
      return {
        topic, event: topic >= PRESS_TOPICS, journalist: journalist ? journalistView(state, journalist) : null,
        player: ask ? playerRef(state, ask.player) : null, n,
        why: ask && topic === PRESS_EVENT.pledgeExcused ? ask.n : desk.vow && topic === DESK.vowExcused ? desk.vow.excuse : -1,
        club: desk.story ? desk.story.club : other >= 0 && state.clubs[other] ? state.clubs[other]!.name : null,
        plan: ask && isPlanTopic(topic) ? planStoryView(state, press.fixture, ask.journalist) : null,
        ...desk,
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
