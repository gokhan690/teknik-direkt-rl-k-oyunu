/**
 * Basın masası (V4): gazeteci uzmanlıkları, transfer haberinin aşamaları ve basın önünde verilen açık sözlerin zinciri.
 *
 * Uzmanlık: kulüp muhabiri, transfer takipçisi, taktik yorumcu ve ulusal gazeteci farklı konuları sorar, aynı tona
 * farklı tepki verir (`desk.toneTrust`), yanıtı farklı ölçüde büyütür (`boardReach`, `roomReach`) ve önceki yanıtı
 * farklı süre hatırlar (`recallDays`): hatırladığı yanıtın tersi söylenirse güveni düşer (`flipTrust`).
 *
 * Transfer haberi: öykü yalnızca motorun gerçek transfer durumundan türetilir (kullanıcının teklifleri, kullanıcının
 * oyuncusuna gelen teklifler, planlı geçişler, kısa liste); uydurma anlaşma yoktur. Aşamalar: ilgi, temas, resmî
 * teklif, kulüplerin anlaşması, oyuncuyla anlaşma, sağlık kontrolü, imza; gerçekleşmezse öykü nedeniyle kapanır.
 * Her öykünün haber akışında tek kaydı vardır: aşama değişince o kayıt güncellenir (aynı haber yinelenmez).
 * Doğrulanmamış aşama gazetecinin iddiası olarak işaretlenir (`sure`); haber bedel taşımaz. Gazetecinin tahminleri
 * sonuçlanınca isabeti (`claims` / `hits`) işlenir. Yalanlanıp imzalanan transfer çelişki olarak hatırlanır.
 *
 * Açık söz: "genç oyuncu üç maç içinde süre alacak", "bu dönem transfer yapacağız", "ilk N içinde bitireceğiz".
 * Sonuç gerçek olaylardan okunur. Tutulursa artı yazar; tutulmazsa sözü alan gazeteci sorar. Soru geçiştirilirse
 * yeniden sorulur ve bedel her seferinde büyür. Oyuncu sakat, cezalı ya da milli takımdaysa o maç sayılmaz ve
 * gazeteci bu bağlamla sorar.
 *
 * Bu modül `press.ts` içinden çağrılır ve onu import etmez; kişisel tepki ölçeği çağıran taraftan (`React`) gelir.
 */

import { BALANCE } from '../balance';
import { positionOf } from '../comp/table';
import { clamp } from '../core/detMath';
import { ageOn, weekdayOf } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import {
  MAX_PRESS_STORIES, MAX_PRESS_VOWS, type Club, type Fixture, type GameState, type Journalist, type Offer, type Player, type PressAsk,
  type PressVow, type TransferStory,
} from '../model/state';
import { addInboxItem } from '../sim/inbox';
import { addNews } from '../sim/news';
import { ownerOf } from '../transfer/owner';
import { findPlayer, squadOf } from '../world/lookup';
import { BOARD_NOTE, logBoard } from './board';

const P = BALANCE.press;
const D = BALANCE.press.desk;

/** Gazetecinin uzmanlığı. */
export const BEAT = { club: 0, transfer: 1, tactic: 2, national: 3 } as const;
/** Çalıştığı yere göre uzmanlık (yerel gazete, ulusal gazete, televizyon, yorumcu). */
export const OUTLET_BEAT: readonly number[] = [BEAT.club, BEAT.national, BEAT.transfer, BEAT.tactic];
/** Transfer haberinin aşamaları (sırayla); `collapsed`: gerçekleşmedi. */
export const STAGE = { interest: 0, contact: 1, bid: 2, clubs: 3, player: 4, medical: 5, signed: 6, collapsed: 7 } as const;
/** Gerçekleşmeme nedeni: reddedildi, teklif çekildi ya da süresi doldu, sağlık kontrolü, oyuncu başka yere gitti, söylenti söndü. */
export const COLLAPSE = { refused: 0, withdrawn: 1, medical: 2, gone: 3, cooled: 4 } as const;
/** Açık sözün türü. */
export const VOW = { minutes: 0, signing: 1, league: 2 } as const;
/** Açık sözün durumu; `buried`: tutulmadı ve soru geçiştirildi (gazeteci haber yapıp kapattı). */
export const VOW_STATE = { open: 0, kept: 1, broken: 2, void: 3, buried: 4 } as const;
/** Masa konuları (`PRESS_EVENT` konularının ardından gelir). */
export const DESK = {
  rumour: 23, bidForOurs: 24, deniedSigned: 25, deniedSold: 26, collapsed: 27, youthMinutes: 28, transferPlan: 29, seasonTarget: 30,
  vowBroken: 31, vowExcused: 32,
} as const;
export const DESK_FIRST = 23;
export const DESK_TOPIC_COUNT = 33;

/** Kişisel tepki ölçeği (press.ts `personalDelta`): taban payı oyuncunun kişiliğine ve rolüne göre ölçekler. */
export type React = (p: Player, base: number) => number;

function nameOf(p: Player): string {
  return `${p.first} ${p.last}`;
}

function journalistName(j: Journalist): string {
  return `${j.first} ${j.last}`;
}

/** Bu uzmanlıktaki gazeteci (kulüp muhabirinde kullanıcının kulübünü izleyen); yoksa undefined. */
export function beatJournalist(state: GameState, beat: number): Journalist | undefined {
  const club = state.user.clubId;
  return state.media.journalists.find((j) => j.beat === beat && (beat !== BEAT.club || j.club === club));
}

/** Transfer takipçisinin kaynaklarının olduğu kulüp: kullanıcının ligindeki başka bir kulüp (tohumdan); yoksa -1. */
export function nearClubFor(state: GameState, journalistId: number): number {
  const club = state.clubs[state.user.clubId]!;
  const others = (state.comps[club.comp]?.clubs ?? []).filter((id) => id !== club.id);
  if (others.length === 0) return -1;
  return others[deriveRng(state.meta.seed, 'journalist', 'near', journalistId).int(0, others.length - 1)]!;
}

// ---------------------------------------------------------------------------------------------
// Transfer haberi

/** Teklifin gerçek durumundan haberin aşaması. `why`: gerçekleşmediyse nedeni, değilse -1. */
export function offerStage(state: GameState, o: Offer): { stage: number; why: number } {
  const user = state.user.clubId;
  const buying = o.from === user;
  const p = findPlayer(state, o.player);
  switch (o.status) {
    case 'pending':
    case 'countered':
      return { stage: STAGE.bid, why: -1 };
    case 'agreed':
      // V4.1 / T2 (D10.2): oyuncuyla anlaşılmış, sağlık raporu kullanıcının kararını bekliyor.
      if (o.med) return { stage: STAGE.medical, why: -1 };
      // Serbest oyuncu ve ön anlaşma: kulüpler arası pazarlık yoktur, oyuncuyla görüşülür.
      return { stage: o.to === null || o.kind === 'pre' ? STAGE.contact : STAGE.clubs, why: -1 };
    case 'done': {
      if (!p) return { stage: STAGE.collapsed, why: COLLAPSE.gone };
      if (!buying) return { stage: STAGE.signed, why: -1 };
      // Sözleşme imzalandı ama oyuncu henüz katılmadı: ön anlaşma (sezon sonu) ya da planlı geçiş (dönem açılışı).
      if (o.kind === 'pre' && p.pre !== null && p.pre.club === user) return { stage: STAGE.player, why: -1 };
      if (state.transfers.moves.some((m) => m.player === p.id && m.to === user)) return { stage: STAGE.player, why: -1 };
      if (p.clubId === user) return { stage: STAGE.signed, why: -1 };
      return { stage: STAGE.collapsed, why: COLLAPSE.gone };
    }
    case 'rejected':
      return { stage: STAGE.collapsed, why: COLLAPSE.refused };
    default: {
      // Alıcının sağlık kontrolünden dönen satış: motorun gelen kutusu kaydından okunur.
      const medical = state.inbox.some(
        (i) => (i.key === 'inbox.medicalFailed' || i.key === 'inbox.medicalNoTime' || i.key === 'inbox.medicalWithdrawn') && i.ref !== null && i.ref.t === 'offer' && i.ref.id === o.id,
      );
      if (medical) return { stage: STAGE.collapsed, why: COLLAPSE.medical };
      const seller = buying ? o.to : user;
      return { stage: STAGE.collapsed, why: p && ownerOf(p) === seller ? COLLAPSE.withdrawn : COLLAPSE.gone };
    }
  }
}

/** Haber doğrulanmış mı: kulüplerin anlaşmasından sonrası ve gazetecinin yakın olduğu kulübün işi kesindir; gerisi iddiadır. */
function certain(story: TransferStory, j: Journalist | undefined): boolean {
  return story.stage >= STAGE.clubs || (j !== undefined && story.club >= 0 && j.near === story.club);
}

/**
 * Gazetecinin tahmini (1 "olur", 0 "olmaz"): herkesin bildiği işaretlere bakar (oyuncu satış listesinde; kendi
 * oyuncumuzda ayrılmak istediği de bilinir); işaret yoksa kendi sezgisidir (tohumdan). Başka kulübün oyuncusunun
 * ayrılma isteği kullanıcıya kapalı bilgidir: tahmine sızmaz. Yakın olduğu kulübün işinde tahmin yürütmez (-1).
 */
function forecast(state: GameState, story: TransferStory, j: Journalist | undefined): number {
  if (!j || certain(story, j)) return -1;
  const p = findPlayer(state, story.player);
  if (p && (p.listed || (p.wantAway && p.clubId === state.user.clubId))) return 1;
  return deriveRng(state.meta.seed, 'press', 'guess', story.id).chance(0.5) ? 1 : 0;
}

/** Öykünün haber akışındaki tek kaydını yeniler: eskisi kalkar, güncel aşama en üste yazılır. */
function publish(state: GameState, story: TransferStory): void {
  const p = findPlayer(state, story.player);
  const at = state.news.findIndex((n) => n.id === story.news);
  if (at >= 0) state.news.splice(at, 1);
  story.news = -1;
  if (!p) return;
  // Resmî transfer haberi (bedelli) zaten çıktıysa imza ikinci kez yazılmaz.
  if (story.stage === STAGE.signed && state.news.some((n) => n.key === 'news.transfer' && n.ref !== null && n.ref.t === 'player' && n.ref.id === p.id && n.day >= story.day)) return;
  const j = state.media.journalists[story.journalist];
  const item = addNews(state, 'news.story', {
    player: nameOf(p), club: story.club >= 0 ? state.clubs[story.club]?.name ?? '' : '', journalist: j ? journalistName(j) : '',
    dir: story.dir, st: story.stage, was: story.was, sure: story.sure ? 1 : 0, guess: story.stage === STAGE.bid ? story.guess : -1,
    end: story.why, loan: story.loan ? 1 : 0,
  }, { t: 'player', id: p.id });
  story.news = item.id;
}

function queueFollow(state: GameState, topic: number, journalist: number, player: number, day: number, ref: number): void {
  state.media.follow.push({ day, journalist, topic, player, tone: 2, pledge: -1, fixture: -1, ref, at: state.today });
}

function openStory(state: GameState, player: number, dir: number, club: number, stage: number, offer: number, loan: boolean): TransferStory | null {
  const j = beatJournalist(state, BEAT.transfer);
  if (!j) return null;
  const media = state.media;
  const story: TransferStory = {
    id: media.nextDeskId++, player, dir, club, offer, loan, stage, was: -1, path: 1 << stage, day: state.today, at: state.today,
    journalist: j.id, sure: false, news: -1, said: -1, asked: -1, guess: -1, rumour: 0, why: -1, closed: -1,
  };
  story.sure = certain(story, j);
  if (stage === STAGE.interest && !story.sure) story.rumour = 1;
  if (stage === STAGE.bid) story.guess = forecast(state, story, j);
  media.stories.push(story);
  // Aynı oyuncunun aynı yöndeki eski öyküsünden kalan haber kalkar: akışta oyuncu başına tek güncel kayıt durur.
  state.news = state.news.filter((n) => !(n.key === 'news.story' && n.ref !== null && n.ref.id === player && n.params.dir === dir));
  publish(state, story);
  return story;
}

/** Öyküyü yeni aşamaya taşır: iddialar sonuçlanır, haber güncellenir, kapanışta çelişki varsa gazeteci sıraya yazar. */
function advance(state: GameState, story: TransferStory, stage: number, why: number): void {
  if (story.stage === stage || story.closed >= 0) return;
  const j = state.media.journalists[story.journalist];
  story.was = story.stage;
  story.stage = stage;
  story.path |= 1 << stage;
  story.at = state.today;
  // Sağlık kontrolü imzadan önce yapılır (transfer/offers.ts): satışta alıcının, V4.1'den (T2, D10.2) beri alımda da
  // kullanıcının muayenesi (kiralık hariç). Geçildiyse ya da takıldıysa öyküye yazılır.
  if (why === COLLAPSE.medical || (stage === STAGE.signed && (story.dir === 1 || !story.loan))) story.path |= 1 << STAGE.medical;
  if (j && story.rumour === 1) {
    // Söylenti: gerçek bir adım izlediyse doğru çıkmıştır.
    story.rumour = 2;
    j.claims++;
    if (stage !== STAGE.collapsed) j.hits++;
  }
  story.sure = stage === STAGE.collapsed || certain(story, j);
  if (stage === STAGE.bid && story.guess < 0) story.guess = forecast(state, story, j);
  if (stage >= STAGE.signed) {
    story.closed = state.today;
    story.why = stage === STAGE.collapsed ? why : -1;
    if (j && story.guess >= 0) {
      j.claims++;
      if ((story.guess === 1) === (stage === STAGE.signed)) j.hits++;
    }
    if (j && stage === STAGE.signed && story.said === 0) {
      // Yalanlanan transfer gerçekleşti: gazeteci çelişkiyi hatırlar ve sorar.
      j.trust = clamp(j.trust + D.contradictTrust, 0, 100);
      queueFollow(state, story.dir === 0 ? DESK.deniedSigned : DESK.deniedSold, j.id, story.player, story.day, story.id);
    } else if (j && stage === STAGE.collapsed && story.dir === 0 && story.asked >= 0) {
      // Yalanlaması doğru çıkan menajer güven kazanır; doğruladığı ya da yorumsuz bıraktığı transfer olmadıysa gazeteci sorar.
      if (story.said === 0) j.trust = clamp(j.trust + 1, 0, 100);
      else queueFollow(state, DESK.collapsed, j.id, story.player, story.day, story.id);
    }
  }
  publish(state, story);
}

/**
 * Transfer haberlerini motorun bugünkü gerçek durumuyla eşitler. Yinelenebilir: aynı gün ikinci çağrı bir şey
 * değiştirmez. Gazeteciler atanmadan (ilk toplantıdan önce) haber çıkmaz.
 */
export function syncStories(state: GameState): void {
  const media = state.media;
  const user = state.user.clubId;
  if (!beatJournalist(state, BEAT.transfer)) return;

  for (const o of state.transfers.offers) {
    if (o.kind === 'renew') continue;
    const buying = o.from === user;
    if (!buying && o.to !== user) continue;
    const dir = buying ? 0 : 1;
    const club = buying ? o.to ?? -1 : o.from;
    const { stage, why } = offerStage(state, o);
    let story = media.stories.find((s) => s.offer === o.id);
    if (!story) {
      // Öyküsü olmadan kapanmış teklif sonradan haber yapılmaz.
      if (stage >= STAGE.signed) continue;
      story = media.stories.find((s) => s.closed < 0 && s.offer < 0 && s.player === o.player && s.dir === dir);
      if (!story) {
        openStory(state, o.player, dir, club, stage, o.id, o.kind === 'loan');
        continue;
      }
      story.offer = o.id;
      story.club = club;
      story.loan = o.kind === 'loan';
    }
    advance(state, story, stage, why);
  }

  // Planlı geçişin talibi (gerçek takvim): katılma günü yaklaşınca kullanıcının oyuncusuna ilgi olarak duyulur.
  for (const m of state.transfers.moves) {
    if (m.from !== user || m.to === user || m.join - state.today > D.rumourLead) continue;
    // Kullanıcının kendi onayladığı satışın haberi anlaşma günü çıkmıştır: yeniden "ilgi" diye yazılmaz.
    if (m.origin === 0) continue;
    if (media.stories.some((s) => s.closed < 0 && s.player === m.player && s.dir === 1)) continue;
    openStory(state, m.player, 1, m.to, STAGE.interest, -1, m.kind === 'loan');
  }

  // Teklife dönüşmeyen söylentiler: dayanağı kalktıysa ya da süresi dolduysa söner.
  for (const story of media.stories) {
    if (story.closed >= 0 || story.offer >= 0) continue;
    const p = findPlayer(state, story.player);
    let alive: boolean;
    if (story.dir === 0) {
      const owner = p ? ownerOf(p) : null;
      alive = p !== undefined && owner !== null && owner !== user && state.transfers.shortlist.includes(story.player) && state.today - story.day <= D.rumourDays;
    } else alive = state.transfers.moves.some((m) => m.player === story.player && m.from === user);
    if (!alive) advance(state, story, STAGE.collapsed, COLLAPSE.cooled);
  }

  // Kısa liste: haftada bir, en çok bir oyuncu için "ilgi" söylentisi çıkabilir.
  if (weekdayOf(state.today) === 0) {
    for (const id of [...state.transfers.shortlist].sort((a, b) => a - b)) {
      if (media.stories.some((s) => s.player === id && s.dir === 0)) continue;
      const p = findPlayer(state, id);
      const owner = p ? ownerOf(p) : null;
      // Geçişi kesinleşmiş (bağlayıcı anlaşması olan) oyuncu için yeni söylenti çıkmaz.
      if (!p || owner === null || owner === user || state.transfers.moves.some((m) => m.player === id)) continue;
      if (!deriveRng(state.meta.seed, 'press', 'rumour', id, state.today).chance(D.rumourChance)) continue;
      openStory(state, id, 0, owner, STAGE.interest, -1, false);
      break;
    }
  }

  // Eski kapanmış haberler düşer.
  media.stories = media.stories.filter((s) => s.closed < 0 || state.today - s.closed <= (s.why === COLLAPSE.cooled ? D.rumourQuiet : D.storyKeepDays));
  while (media.stories.length > MAX_PRESS_STORIES) {
    const at = media.stories.findIndex((s) => s.closed >= 0);
    media.stories.splice(at >= 0 ? at : 0, 1);
  }
}

// ---------------------------------------------------------------------------------------------
// Sorular

export interface DeskQuestion {
  topic: number;
  ask: PressAsk;
}

/** Kullanıcının bu sezon oynadığı maç sayısı (`league`: yalnızca lig). */
function matchesPlayed(state: GameState, league: boolean): number {
  const club = state.user.clubId;
  let n = 0;
  for (const f of state.fixtures) if (f.played && (f.home === club || f.away === club) && (!league || f.comp >= 0)) n++;
  return n;
}

function askedWithin(state: GameState, topic: number, player: number, days: number): boolean {
  return state.media.log.some((m) => m.topic === topic && (player < 0 || m.player === player) && state.today - m.day <= days);
}

function isYoung(state: GameState, p: Player): boolean {
  return ageOn(p.birth, state.today) <= P.youthAge;
}

/** Kullanıcının kulübünün kalan son lig maçının günü; yoksa -1. */
function lastLeagueDay(state: GameState): number {
  const club = state.user.clubId;
  let day = -1;
  for (const f of state.fixtures) if (!f.played && f.comp >= 0 && (f.home === club || f.away === club) && f.day > day) day = f.day;
  return day;
}

/**
 * Maç önü toplantısına masadan düşen sorular, önem sırasıyla: transfer söylentisi ve oyuncumuza talip (transfer
 * takipçisi), süre alamayan genç oyuncu (kulüp muhabiri), transfer planı (transfer takipçisi), sezon hedefi
 * (ulusal gazeteci). `taken`: bu toplantıda başka soruya konu olan oyuncular.
 */
export function deskQuestions(state: GameState, fixture: Fixture, taken: ReadonlySet<number>): DeskQuestion[] {
  const media = state.media;
  const club = state.clubs[state.user.clubId]!;
  const out: DeskQuestion[] = [];
  const rumour = media.stories.find((s) => s.closed < 0 && s.dir === 0 && s.stage <= STAGE.clubs && (s.asked < 0 || (s.stage === STAGE.clubs && s.asked < STAGE.clubs)));
  if (rumour) out.push({ topic: DESK.rumour, ask: { journalist: rumour.journalist, player: rumour.player, n: rumour.id } });
  const bid = media.stories.find((s) => s.closed < 0 && s.dir === 1 && s.stage <= STAGE.bid && s.asked < 0 && !taken.has(s.player) && findPlayer(state, s.player)?.clubId === club.id);
  if (bid) out.push({ topic: DESK.bidForOurs, ask: { journalist: bid.journalist, player: bid.player, n: bid.id } });

  const played = matchesPlayed(state, false);
  const local = beatJournalist(state, BEAT.club);
  if (local && played >= D.youthFrom) {
    let best: Player | null = null;
    for (const p of squadOf(state, club)) {
      if (!isYoung(state, p) || p.stats.mins > 0 || p.loan !== null || p.injury !== null || p.away > state.today || taken.has(p.id)) continue;
      if (media.vows.some((v) => v.kind === VOW.minutes && v.player === p.id && !v.done) || askedWithin(state, DESK.youthMinutes, p.id, D.askEvery)) continue;
      if (best === null || p.ca > best.ca || (p.ca === best.ca && p.id < best.id)) best = p;
    }
    if (best) out.push({ topic: DESK.youthMinutes, ask: { journalist: local.id, player: best.id, n: D.vowMatches } });
  }
  const chaser = beatJournalist(state, BEAT.transfer);
  if (
    chaser && state.transfers.window !== 0 && played >= D.planFrom && !askedWithin(state, DESK.transferPlan, -1, D.askEvery) &&
    !media.vows.some((v) => v.kind === VOW.signing && v.state === VOW_STATE.open)
  ) {
    out.push({ topic: DESK.transferPlan, ask: { journalist: chaser.id, player: -1, n: D.signDays } });
  }
  const national = beatJournalist(state, BEAT.national);
  const league = matchesPlayed(state, true);
  if (
    national && fixture.comp >= 0 && club.board.target > 0 && league >= D.targetFrom && league <= D.targetTo && lastLeagueDay(state) > state.today &&
    !askedWithin(state, DESK.seasonTarget, -1, D.askEvery * 2) && !media.vows.some((v) => v.kind === VOW.league && v.state === VOW_STATE.open)
  ) {
    out.push({ topic: DESK.seasonTarget, ask: { journalist: national.id, player: -1, n: Math.max(1, club.board.target - D.targetStep) } });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Yanıt

/** Masa konusuna verilen yanıtın etkisi. Hesap durumu değiştirmez; `apply` yanıt verilince çalışır. */
export interface DeskEffect {
  /** Gazetecinin güvenine ek pay: uzmanlığın ton tepkisi, varsa çelişki bedeli ve zincir payı. */
  trust: number;
  board: number;
  /** [oyuncu, taban pay]: kişiliğe göre ölçeklenmeden önce. */
  personal: [number, number][];
  /** Gazeteci aynı konuda önceki yanıtın tersini mi duydu. */
  flip: boolean;
  /** Bu yanıtla verilen açık söz (önizleme); yoksa null. */
  vow: { kind: number; player: number; target: number; due: number } | null;
  apply: (state: GameState) => void;
}

function newVow(state: GameState, kind: number, journalist: number, player: number, due: number, target: number, base: number, left: number): PressVow {
  return {
    id: state.media.nextDeskId++, kind, journalist, player, made: state.today, due, target, base, left, state: VOW_STATE.open, excuse: -1,
    asked: 0, dodged: 0, reply: -1, settled: -1, done: false,
  };
}

function pushVow(state: GameState, vow: PressVow): void {
  const vows = state.media.vows;
  vows.push(vow);
  while (vows.length > MAX_PRESS_VOWS) {
    const at = vows.findIndex((v) => v.done);
    vows.splice(at >= 0 ? at : 0, 1);
  }
}

/**
 * Masa konusuna verilen yanıt. `captain`: kaptanın kimliği (yoksa -1); tutulmayan söz sorusunda kaptan da soyunma
 * odası adına tepki verir.
 */
export function deskReply(state: GameState, topic: number, ask: PressAsk, tone: number, captain: number): DeskEffect {
  const media = state.media;
  const j = media.journalists[ask.journalist];
  const beat = j ? j.beat : BEAT.national;
  const effect: DeskEffect = { trust: D.toneTrust[beat]![tone]!, board: 0, personal: [], flip: false, vow: null, apply: () => undefined };
  // Hafıza: aynı gazeteci aynı konuda (aynı oyuncu için) önceki yanıtı hatırlıyorsa ve bugünkü yanıt tersiyse not eder.
  for (let i = media.log.length - 1; i >= 0; i--) {
    const m = media.log[i]!;
    if (m.journalist !== ask.journalist || m.topic !== topic || m.player !== ask.player) continue;
    if (state.today - m.day <= D.recallDays[beat]! && (m.tone - tone === 2 || tone - m.tone === 2)) {
      effect.flip = true;
      effect.trust += D.flipTrust[beat]!;
    }
    break;
  }
  switch (topic) {
    case DESK.rumour:
    case DESK.bidForOurs: {
      const id = ask.n;
      effect.apply = (s) => {
        const story = s.media.stories.find((x) => x.id === id);
        if (!story) return;
        story.said = tone;
        story.asked = story.stage;
      };
      break;
    }
    case DESK.youthMinutes: {
      const p = findPlayer(state, ask.player);
      if (tone !== 2 || !p || !j) break;
      effect.vow = { kind: VOW.minutes, player: p.id, target: D.vowMatches, due: -1 };
      const base = p.stats.mins;
      effect.apply = (s) => pushVow(s, newVow(s, VOW.minutes, j.id, p.id, s.today + P.memoryDays, D.vowMatches, base, D.vowMatches));
      break;
    }
    case DESK.transferPlan: {
      if (tone !== 2 || !j) break;
      const due = state.today + D.signDays;
      effect.vow = { kind: VOW.signing, player: -1, target: 1, due };
      effect.apply = (s) => pushVow(s, newVow(s, VOW.signing, j.id, -1, due, 1, 0, 0));
      break;
    }
    case DESK.seasonTarget: {
      const due = lastLeagueDay(state);
      if (tone !== 2 || !j || due < 0) break;
      const target = ask.n;
      effect.vow = { kind: VOW.league, player: -1, target, due };
      effect.apply = (s) => pushVow(s, newVow(s, VOW.league, j.id, -1, due, target, 0, 0));
      break;
    }
    case DESK.vowBroken: {
      const vow = media.vows.find((v) => v.id === ask.n);
      if (!vow) break;
      const row = D.chain[tone]!;
      // Geçiştirme katlanır: ikinci geçiştirme birincinin iki katı bedel öder; yönetim ikinci geçiştirmeden sonra rahatsız olur.
      const times = tone === 0 ? vow.dodged + 1 : 1;
      if (vow.player >= 0 && row[0] !== 0) effect.personal.push([vow.player, row[0]! * times]);
      if (captain >= 0 && captain !== vow.player && row[1] !== 0) effect.personal.push([captain, row[1]! * times]);
      effect.board += tone === 0 ? (times >= 2 ? row[2]! : 0) : row[2]!;
      effect.trust += row[3]! * times;
      const id = vow.id;
      effect.apply = (s) => {
        const v = s.media.vows.find((x) => x.id === id);
        if (!v) return;
        v.asked++;
        v.reply = tone;
        if (tone !== 0) {
          v.done = true;
          return;
        }
        v.dodged++;
        const asker = s.media.journalists[v.journalist];
        if (v.dodged < D.maxDodges) queueFollow(s, DESK.vowBroken, v.journalist, v.player, v.made, v.id);
        else {
          // Gazeteci sormayı bırakır, yazar: konu kapanır ama iz kalır.
          v.state = VOW_STATE.buried;
          v.done = true;
          addNews(s, 'news.vowDodged', { journalist: asker ? journalistName(asker) : '', club: s.clubs[s.user.clubId]!.name, n: v.dodged }, null);
        }
      };
      break;
    }
    case DESK.vowExcused: {
      const vow = media.vows.find((v) => v.id === ask.n);
      if (!vow || tone === 1) break;
      const id = vow.id;
      effect.apply = (s) => {
        const v = s.media.vows.find((x) => x.id === id);
        if (!v || v.state !== VOW_STATE.open) return;
        if (tone === 0) {
          // Söz geri alındı: tutulmuş da tutulmamış da sayılmaz.
          v.state = VOW_STATE.void;
          v.settled = s.today;
          v.done = true;
        } else v.left = Math.max(v.left, v.target);
      };
      break;
    }
    default:
      break;
  }
  return effect;
}

// ---------------------------------------------------------------------------------------------
// Açık sözlerin sonucu

/** Bu maçta süre alıp almadığı izlenen oyuncular (bekleyen "süre alacak" sözleri). */
export function vowWatch(state: GameState): number[] {
  return state.media.vows.filter((v) => v.kind === VOW.minutes && v.state === VOW_STATE.open).map((v) => v.player);
}

function settleVow(state: GameState, vow: PressVow, result: number, react: React): void {
  vow.state = result;
  vow.settled = state.today;
  if (result === VOW_STATE.void) {
    vow.done = true;
    return;
  }
  const kept = result === VOW_STATE.kept;
  const row = kept ? D.vowKept : D.vowBroken;
  const club = state.clubs[state.user.clubId]!;
  const p = vow.player >= 0 ? findPlayer(state, vow.player) : undefined;
  if (p && p.clubId === club.id) p.morale = clamp(p.morale + react(p, row[0]!), 0, 100);
  if (vow.kind === VOW.league) {
    club.board.confidence = clamp(club.board.confidence + row[1]!, 0, 100);
    logBoard(state, club, BOARD_NOTE.pledge, row[1]!, kept ? 1 : 2);
  }
  const j = state.media.journalists[vow.journalist];
  if (j) j.trust = clamp(j.trust + row[2]!, 0, 100);
  const params = { vow: vow.kind, player: p ? nameOf(p) : '', n: vow.target, journalist: j ? journalistName(j) : '' };
  const ref = p ? { t: 'player', id: p.id } : null;
  if (kept) {
    vow.done = true;
    addInboxItem(state, 'inbox.vowKept', params, ref);
    return;
  }
  addInboxItem(state, 'inbox.vowBroken', params, ref);
  addNews(state, 'news.vowBroken', { ...params, club: club.name }, ref);
  queueFollow(state, DESK.vowBroken, vow.journalist, vow.player, vow.made, vow.id);
}

/**
 * Maç bitti: "süre alacak" sözleri işlenir. Oyuncu süre aldıysa söz tutulmuştur. Oynayabilir durumdayken (`fit`)
 * süre almadıysa hakkı bir azalır; hak biterse söz tutulmamıştır. Sakat, cezalı ya da milli takımdaysa maç sayılmaz;
 * sözü alan gazeteci bunu bir kez, bu bağlamla sorar.
 */
export function vowsAfterMatch(state: GameState, fixture: Fixture, fit: ReadonlySet<number>, react: React): void {
  const club = state.user.clubId;
  for (const vow of state.media.vows) {
    if (vow.kind !== VOW.minutes || vow.state !== VOW_STATE.open) continue;
    const p = findPlayer(state, vow.player);
    if (!p || p.clubId !== club) settleVow(state, vow, VOW_STATE.void, react);
    else if (p.stats.mins > vow.base) settleVow(state, vow, VOW_STATE.kept, react);
    else if (fit.has(p.id)) {
      // Sezon devrinde dakika sıfırlanır: ölçü yeni sezona taşınır.
      vow.base = p.stats.mins;
      if (--vow.left <= 0) settleVow(state, vow, VOW_STATE.broken, react);
    } else if (vow.excuse < 0) {
      vow.excuse = p.injury !== null && p.injury.until > fixture.day ? 0 : p.away > fixture.day ? 2 : 1;
      queueFollow(state, DESK.vowExcused, vow.journalist, p.id, vow.made, vow.id);
    }
  }
}

/** Kulübe söz gününden sonra dışarıdan gelen oyuncu var mı (bonservisli, bedelsiz ya da kiralık). */
function signedSince(state: GameState, club: Club, day: number): boolean {
  for (const p of squadOf(state, club)) {
    const deal = p.deals[p.deals.length - 1];
    if (deal && deal.to === club.id && deal.day >= day && (deal.kind === 'transfer' || deal.kind === 'free' || deal.kind === 'loan')) return true;
  }
  return false;
}

/**
 * Gece: transfer haberleri eşitlenir; transfer ve lig hedefi sözleri gerçek durumdan sonuçlanır; yanıtlanmadan
 * süresi dolan "sözünüz ne oldu" sorusu bir geçiştirme sayılır ve zincir kapanır.
 */
export function nightlyDesk(state: GameState, react: React): void {
  syncStories(state);
  const media = state.media;
  const club = state.clubs[state.user.clubId]!;
  for (const vow of media.vows) {
    if (vow.state !== VOW_STATE.open) continue;
    if (vow.kind === VOW.signing) {
      if (signedSince(state, club, vow.made)) settleVow(state, vow, VOW_STATE.kept, react);
      else if (state.today > vow.due || state.transfers.window === 0) settleVow(state, vow, VOW_STATE.broken, react);
    } else if (vow.kind === VOW.league) {
      if (state.today <= vow.due) continue;
      const pos = positionOf(state.comps[club.comp]?.table ?? [], club.id);
      settleVow(state, vow, pos <= 0 ? VOW_STATE.void : pos <= vow.target ? VOW_STATE.kept : VOW_STATE.broken, react);
    } else if (state.today > vow.due) settleVow(state, vow, VOW_STATE.void, react);
  }
  for (const f of media.follow) {
    if (f.topic !== DESK.vowBroken || state.today - f.at <= P.followDays) continue;
    const vow = media.vows.find((v) => v.id === f.ref);
    if (!vow || vow.done) continue;
    vow.dodged++;
    vow.done = true;
    const j = media.journalists[vow.journalist];
    if (j) j.trust = clamp(j.trust + D.chain[0]![3]!, 0, 100);
  }
}

/** Kulüp değişti: eski kulübün transfer haberleri ve bekleyen açık sözleri geride kalır. */
export function resetDeskForNewClub(state: GameState): void {
  const media = state.media;
  media.stories = [];
  for (const vow of media.vows) {
    if (vow.state === VOW_STATE.open) {
      vow.state = VOW_STATE.void;
      vow.settled = state.today;
    }
    vow.done = true;
  }
}
