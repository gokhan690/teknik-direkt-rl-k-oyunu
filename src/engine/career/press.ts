/**
 * Basın toplantısı: kullanıcının maçından önce ve sonra iki soru. Sorular gerçek olaylara bağlanır (yedek kalan
 * kaptan, seri, yeni transfer, ayrılmak isteyen ya da sakatlanan oyuncu, daha önce verilmiş söz); olay yoksa
 * genel sorular sorulur. Yanıtın tonu kadronun moralini ve yönetimin güvenini etkiler; bir oyuncu hakkındaki
 * yanıtı o oyuncu kişiliğine ve kadro rolüne göre karşılar.
 *
 * Hafıza: gazeteciler kalıcıdır. "Gelecek hafta oynayacak" yanıtı oyuncuya ve tarihe bağlı bir sözdür; tutulup
 * tutulmadığını oyuncu, takım arkadaşları ve soruyu soran gazeteci hatırlar (aynı gazeteci sonraki toplantıda sorar).
 * Toplantıya katılmak isteğe bağlıdır; yanıtlanmayan toplantının etkisi yoktur, ama gazetecinin takip sorusu
 * yanıtlanana (ya da süresi dolana) kadar sırada bekler.
 *
 * Gerçek maç ve transfer olayları: maç önü iddiası ("kazanacağız") hafızaya yazılır, maç kazanılamazsa iddiayı
 * duyan gazeteci sorar; kırmızı kart ve ağır mağlubiyet maç sonunda, satılan oyuncu sonraki maç önünde sorulur;
 * "kalacak" denen oyuncu satılırsa söz tutulmamış sayılır. Söz günü maçına sakatlık, ceza ya da milli takım
 * yüzünden çıkamayan oyuncunun sözü tutulmamış sayılmaz: yakında dönecekse dönüşündeki ilk maça ertelenir ve
 * gazeteci bu bağlamla sorar. Kadro geneline dönük açıklamayı yeni transfer, kadro dışı kalan yıldız ve genç
 * oyuncu farklı karşılar.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { fixtureOutcome as fixtureOutcome_i } from '../comp/cup';
import { stakeOutcome as stakeOutcome_i } from '../comp/tie';
import { clamp as clamp_i } from '../core/detMath';
import { ageOn as ageOn_i, toYmd as toYmd_i, weekdayOf as weekdayOf_i, type Weekday, type Ymd } from '../core/gameDate';
import { deriveRng as deriveRng_i } from '../core/rng';
import { clubMood as clubMood_i, influence as influence_i } from '../dynamics/dynamics';
import { H as H_i } from '../model/attrs';
import { EngineError as EngineError_i } from '../model/errors';
import { MAX_PRESS_MEMORY as MAX_PRESS_MEMORY_i, type Club, type Fixture, type GameState, type Journalist, type Media, type Player, type PressAsk, type PressMemory, type PressPledge } from '../model/state';
import { fixtureDisc as fixtureDisc_i } from '../player/stats';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { addNews as addNews_i } from '../sim/news';
import { canPlay as canPlay_i, findPlayer as findPlayer_i, isListYouth as isListYouth_i, squadOf as squadOf_i } from '../world/lookup';
import { packNation as packNation_i } from '../world/pack';
import { BOARD_NOTE as BOARD_NOTE_i, logBoard as logBoard_i } from './board';
import { BEAT as BEAT_i, beatJournalist as beatJournalist_i, DESK as DESK_i, DESK_FIRST as DESK_FIRST_i, DESK_TOPIC_COUNT as DESK_TOPIC_COUNT_i, deskQuestions as deskQuestions_i, deskReply as deskReply_i, nearClubFor as nearClubFor_i, nightlyDesk as nightlyDesk_i, OUTLET_BEAT as OUTLET_BEAT_i, resetDeskForNewClub as resetDeskForNewClub_i, syncStories as syncStories_i, VOW as VOW_i, VOW_STATE as VOW_STATE_i, vowsAfterMatch as vowsAfterMatch_i, vowWatch as vowWatch_i, type React } from './pressDesk';
import { PLAN_STORY as PLAN_STORY_i, planStory as planStory_i, type PlanStory } from './pressPlan';
import { mediaShift as mediaShift_i } from '../player/personality';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const fixtureOutcome = fixtureOutcome_i;
const stakeOutcome = stakeOutcome_i;
const clamp = clamp_i;
const ageOn = ageOn_i;
const toYmd = toYmd_i;
const weekdayOf = weekdayOf_i;
const deriveRng = deriveRng_i;
const clubMood = clubMood_i;
const influence = influence_i;
const H = H_i;
const EngineError = EngineError_i;
const MAX_PRESS_MEMORY = MAX_PRESS_MEMORY_i;
const fixtureDisc = fixtureDisc_i;
const addInboxItem = addInboxItem_i;
const addNews = addNews_i;
const canPlay = canPlay_i;
const findPlayer = findPlayer_i;
const isListYouth = isListYouth_i;
const squadOf = squadOf_i;
const packNation = packNation_i;
const BOARD_NOTE = BOARD_NOTE_i;
const logBoard = logBoard_i;
const BEAT = BEAT_i;
const beatJournalist = beatJournalist_i;
const DESK = DESK_i;
const DESK_FIRST = DESK_FIRST_i;
const DESK_TOPIC_COUNT = DESK_TOPIC_COUNT_i;
const deskQuestions = deskQuestions_i;
const deskReply = deskReply_i;
const nearClubFor = nearClubFor_i;
const nightlyDesk = nightlyDesk_i;
const OUTLET_BEAT = OUTLET_BEAT_i;
const resetDeskForNewClub = resetDeskForNewClub_i;
const syncStories = syncStories_i;
const VOW = VOW_i;
const VOW_STATE = VOW_STATE_i;
const vowsAfterMatch = vowsAfterMatch_i;
const vowWatch = vowWatch_i;
const PLAN_STORY = PLAN_STORY_i;
const planStory = planStory_i;
const mediaShift = mediaShift_i;

const P = BALANCE.press;

/** Genel konular: maç önü (0..2) ve maç sonu (3..5). */
export const PRESS_TOPICS = 6;
/** Olaya bağlı konular (genel konulardan sonra gelir). */
export const PRESS_EVENT = {
  captainBenched: 6, pledgeKept: 7, pledgeBroken: 8, winless: 9, winning: 10, signing: 11, wantAway: 12, injured: 13,
  /** Maç önü iddiası: yalnızca hafıza kaydıdır, soru olarak sorulmaz. */
  matchPromise: 14,
  promiseLost: 15, heavyDefeat: 16, redCard: 17, sold: 18, soldAfterStay: 19, pledgeExcused: 20,
  /** Maç sonu: öndeyken koruyan plana geçildi, ardından gol yenildi (maç kaydından; bkz. pressPlan.ts). */
  planChange: 21,
  /** Maç sonu: geride ya da berabereyken hücum planına geçildi, ardından gol atıldı. */
  planTurn: 22,
} as const;
/** Basın masası konuları (`DESK`, 23..32) dahil. */
export const PRESS_TOPIC_COUNT = DESK_TOPIC_COUNT;
/** Sözün ertelenme nedeni (`PressPledge.excuse`). */
export const EXCUSE = { none: -1, injury: 0, suspension: 1, national: 2 } as const;
/** Kadro geneline dönük açıklamayı farklı karşılayan gruplar (`PressReaction.group`). */
export const AUDIENCE = { none: -1, signing: 0, outcast: 1, youth: 2, captain: 3 } as const;
/** Yanıt tonları: 0 sert/temkinli, 1 sakin, 2 iddialı/sahiplenen. */
export const PRESS_TONES = 3;
/** Gazetecinin çalıştığı yer. */
export const OUTLET = { local: 0, national: 1, tv: 2, pundit: 3 } as const;
/** Söz durumu (`PressMemory.pledge`). */
export const PLEDGE = { none: -1, open: 0, kept: 1, broken: 2, void: 3 } as const;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

export function emptyMedia(today: number): Media {
  return {
    journalists: [], pledges: [], log: [], follow: [], bench: { player: -1, missed: 0, since: today, asked: 0 },
    stories: [], vows: [], nextDeskId: 1,
  };
}

function opponentOf(state: GameState, fixture: Fixture): number {
  return fixture.home === state.user.clubId ? fixture.away : fixture.home;
}

function nameOf(p: Player): string {
  return `${p.first} ${p.last}`;
}

export function journalistName(j: Journalist): string {
  return `${j.first} ${j.last}`;
}

/** Kaptan: taktikte seçilen oyuncu; seçilmemişse soyunma odasında sözü en çok geçen oyuncu. */
export function captainOf(state: GameState, club: Club): Player | null {
  const chosen = club.tactic.captain !== null ? findPlayer(state, club.tactic.captain) : undefined;
  if (chosen && chosen.clubId === club.id) return chosen;
  let best: Player | null = null;
  let top = -1;
  for (const p of squadOf(state, club)) {
    const score = influence(state, club, p);
    if (score > top) {
      top = score;
      best = p;
    }
  }
  return best;
}

/**
 * Kullanıcının kulübünü izleyen yerel muhabir (kulüp muhabiri), ulusal gazeteci, televizyonun transfer takipçisi ve
 * taktik yorumcu (yoksa atanır). Uzmanlık çalıştığı yerden gelir (`OUTLET_BEAT`).
 */
function ensureJournalists(state: GameState): void {
  const club = state.clubs[state.user.clubId]!;
  const media = state.media;
  const add = (outlet: number, clubId: number) => {
    const id = media.journalists.length;
    const names = packNation(state, club.nation);
    const rng = deriveRng(state.meta.seed, 'journalist', id);
    const first = names.firstNames[rng.int(0, names.firstNames.length - 1)]!;
    const last = names.lastNames[rng.int(0, names.lastNames.length - 1)]!;
    media.journalists.push({ id, first, last, outlet, club: clubId, trust: P.trustStart, beat: OUTLET_BEAT[outlet]!, near: clubId, claims: 0, hits: 0 });
  };
  if (!media.journalists.some((j) => j.outlet === OUTLET.local && j.club === club.id)) add(OUTLET.local, club.id);
  if (!media.journalists.some((j) => j.outlet === OUTLET.national)) add(OUTLET.national, -1);
  if (!media.journalists.some((j) => j.outlet === OUTLET.tv)) add(OUTLET.tv, -1);
  if (!media.journalists.some((j) => j.outlet === OUTLET.pundit)) add(OUTLET.pundit, -1);
  // Transfer takipçisinin kaynakları ligdeki başka bir kulüptedir (kullanıcı lig değiştirirse yenisi seçilir).
  const chaser = beatJournalist(state, BEAT.transfer);
  if (chaser && !(state.comps[club.comp]?.clubs ?? []).some((id) => id === chaser.near && id !== club.id)) chaser.near = nearClubFor(state, chaser.id);
}

/** Kişisel tepki ölçeği: basın masası (pressDesk.ts) oyuncuya düşen payı bununla ölçekler. */
function reactOf(state: GameState): React {
  const captain = captainOf(state, state.clubs[state.user.clubId]!)?.id ?? -1;
  return (p, base) => personalDelta(p, base, captain === p.id);
}

function journalistOf(state: GameState, outlet: number): Journalist {
  const club = state.user.clubId;
  return state.media.journalists.find((j) => j.outlet === outlet && (outlet !== OUTLET.local || j.club === club))!;
}

/** Gazetecinin menajere bakışı: 0 güveniyor, 1 mesafeli, 2 güvenmiyor. */
export function journalistMood(j: Journalist): number {
  return j.trust >= P.friendly ? 0 : j.trust < P.hostile ? 2 : 1;
}

/** Kulübün son maçlarındaki seri: üst üste galibiyet ya da üst üste galibiyetsiz maç. */
export function resultRun(state: GameState, clubId: number): { wins: number; winless: number } {
  let n = 0;
  let winning = false;
  for (let i = state.fixtures.length - 1; i >= 0; i--) {
    const f = state.fixtures[i]!;
    if (!f.played || (f.home !== clubId && f.away !== clubId)) continue;
    const won = fixtureOutcome(state, f, clubId) === 2;
    if (n === 0) winning = won;
    else if (winning !== won) break;
    n++;
  }
  return winning ? { wins: n, winless: 0 } : { wins: 0, winless: n };
}

/** Oyuncuya basın önünde verilip tutulmayan sözler (oyuncunun hatırladığı süre içinde). */
export function brokenPledgesTo(state: GameState, playerId: number): number {
  let n = 0;
  for (const m of state.media.log) {
    if (m.topic === PRESS_EVENT.captainBenched && m.player === playerId && m.pledge === PLEDGE.broken && state.today - m.day <= P.memoryDays) n++;
  }
  return n;
}

function askedRecently(state: GameState, topic: number, playerId: number, days: number): boolean {
  return state.media.log.some((m) => m.topic === topic && m.player === playerId && state.today - m.day <= days);
}

/**
 * Kişisel tepki: taban etki oyuncunun kişiliğine ve kadro rolüne göre ölçeklenir. Olumsuz sözü profesyonel ve
 * sakin oyuncu sineye çeker; hırslı, çabuk parlayan ve rolü büyük olan (hele kaptansa) sert karşılar. Olumlu sözü
 * sadık ve rolü küçük oyuncu daha çok sahiplenir.
 */
export function personalDelta(p: Player, base: number, captain: boolean): number {
  if (base === 0) return 0;
  const role = p.contract?.role ?? 4;
  const h = p.hidden;
  let scale: number;
  // Medyayla ilişkisi iyi oyuncu (V3) olumsuz sözü daha az dert eder, olumlu sözden daha çok güç alır.
  const media = mediaShift(p) * P.traitStep;
  if (base < 0) {
    scale = (1 + (h[H.ambition]! - 10) * P.traitStep + (10 - h[H.professionalism]!) * P.traitStep + (10 - h[H.temperament]!) * P.traitStep - media) *
      (P.roleNeg[role]! + (captain ? P.captainNeg : 0));
  } else {
    scale = (1 + (h[H.loyalty]! - 10) * P.traitStep + (10 - h[H.ambition]!) * P.traitStep * 0.5 + media * 0.5) * P.rolePos[role]!;
  }
  return Math.round(base * clamp(scale, P.scaleMin, P.scaleMax));
}

/** Tepkinin adı (arayüz `press.reaction.<anahtar>` ile çevirir). */
export function reactionKey(p: Player, delta: number): string {
  if (delta > 0) return delta >= 4 ? 'grateful' : 'pleased';
  if (delta === 0) return 'unmoved';
  if (p.hidden[H.professionalism]! >= 14) return 'accepts';
  return p.hidden[H.temperament]! <= 8 ? 'angry' : 'hurt';
}

interface Question {
  topic: number;
  ask: PressAsk;
}

/** Maç sonu toplantısının maçtan gelen bağlamı. */
interface MatchContext {
  /** Kullanıcının bu maçta kırmızı kart gören oyuncuları. */
  sentOff: readonly number[];
}

/** Sıradaki takip sorusu hâlâ geçerli mi (oyuncu ayrıldıysa, söz çoktan kapandıysa ya da süresi dolduysa düşer). */
function followValid(state: GameState, f: PressMemory): boolean {
  if (state.today - f.at > P.followDays) return false;
  const club = state.user.clubId;
  const p = f.player >= 0 ? findPlayer(state, f.player) : undefined;
  switch (f.topic) {
    case PRESS_EVENT.pledgeKept:
    case PRESS_EVENT.pledgeBroken:
      return p !== undefined && p.clubId === club;
    case PRESS_EVENT.pledgeExcused:
      return p !== undefined && p.clubId === club && state.media.pledges.some((x) => x.player === f.player && x.excuse >= 0);
    case PRESS_EVENT.soldAfterStay:
      return p !== undefined && p.clubId !== club;
    default:
      return true;
  }
}

/** Kadronun en güçlü `top` oyuncusunun alt sınırı (o kadar oyuncu yoksa 0). */
function topAbility(squad: readonly Player[], top: number): number {
  const sorted = squad.map((p) => p.ca).sort((a, b) => b - a);
  return sorted[top - 1] ?? 0;
}

/** Bu maçın plan öyküsü: son maç kaydı bu maçınsa ondan okunur (bkz. pressPlan.ts); yoksa null. */
export function matchPlanStory(state: GameState, fixture: Fixture): PlanStory | null {
  const report = state.lastMatch;
  if (report === null || report.fixture !== fixture.id) return null;
  const side = report.clubs[0] === state.user.clubId ? 0 : report.clubs[1] === state.user.clubId ? 1 : -1;
  return side < 0 ? null : planStory(report, side);
}

/** Bu konuyu en son soran gazeteci (hafızada yoksa null). */
function lastAsker(state: GameState, topic: number): number | null {
  const log = state.media.log;
  for (let i = log.length - 1; i >= 0; i--) {
    const m = log[i]!;
    if (m.topic === topic && state.media.journalists[m.journalist]) return m.journalist;
  }
  return null;
}

/** O günün gerçek olaylarından doğan sorular, önem sırasıyla. */
function eventQuestions(state: GameState, fixture: Fixture, phase: 0 | 1, match?: MatchContext): Question[] {
  const media = state.media;
  const club = state.clubs[state.user.clubId]!;
  const out: Question[] = [];
  // Sonucu belli olan sözü, sözü alan gazeteci sorar. Soru yanıtlanana kadar sırada kalır: toplantıya
  // çıkılmazsa aynı gazeteci sonraki toplantıda sorar.
  media.follow = media.follow.filter((f) => followValid(state, f));
  const follow = media.follow[0];
  if (follow) {
    out.push({
      topic: follow.topic,
      ask: {
        journalist: follow.journalist, player: follow.player,
        // Masa konularında `n` öykünün ya da sözün kimliğidir.
        n: follow.topic === PRESS_EVENT.pledgeExcused || follow.topic >= DESK_FIRST ? follow.ref : Math.max(1, state.today - follow.day),
      },
    });
  }
  const local = journalistOf(state, OUTLET.local).id;
  const national = journalistOf(state, OUTLET.national).id;
  const tv = journalistOf(state, OUTLET.tv).id;
  if (phase === 1) {
    // Maçın kendisi: kırmızı kart ve ağır mağlubiyet.
    let sentOff: Player | null = null;
    for (const id of match ? match.sentOff : []) {
      const p = findPlayer(state, id);
      if (p && p.clubId === club.id && (sentOff === null || p.ca > sentOff.ca)) sentOff = p;
    }
    if (sentOff) out.push({ topic: PRESS_EVENT.redCard, ask: { journalist: local, player: sentOff.id, n: match!.sentOff.length } });
    const margin = fixture.home === club.id ? fixture.ag - fixture.hg : fixture.hg - fixture.ag;
    if (fixture.played && margin >= P.heavyMargin) out.push({ topic: PRESS_EVENT.heavyDefeat, ask: { journalist: national, player: -1, n: margin } });
    // Maç içi plan değişikliği: yalnızca maçın kaydı varsa. Daha önce plan sorusu soran gazeteci yine o sorar.
    const story = matchPlanStory(state, fixture);
    if (story) {
      const topic = story.kind === PLAN_STORY.held ? PRESS_EVENT.planChange : PRESS_EVENT.planTurn;
      out.push({ topic, ask: { journalist: lastAsker(state, topic) ?? beatJournalist(state, BEAT.tactic)?.id ?? national, player: -1, n: story.minute } });
    }
    return out;
  }

  const squad = squadOf(state, club);
  const pledged = new Set(media.pledges.map((x) => x.player));

  const bench = media.bench;
  const captain = captainOf(state, club);
  // Kaptan bugün sakat, cezalı ya da milli takımdaysa "neden kesiyorsunuz" sorulmaz: soru sağlam olduğu güne kalır.
  if (
    captain && bench.player === captain.id && bench.missed >= P.benchMatches && bench.missed - bench.asked >= P.benchMatches &&
    !pledged.has(captain.id) && canPlay(state, club, captain, fixtureDisc(state, fixture))
  ) {
    out.push({ topic: PRESS_EVENT.captainBenched, ask: { journalist: local, player: captain.id, n: bench.missed } });
  }

  const pick = (topic: number, ok: (p: Player) => boolean, days: number): Player | null => {
    let best: Player | null = null;
    for (const p of squad) {
      if (!ok(p) || askedRecently(state, topic, p.id, days) || out.some((q) => q.ask.player === p.id)) continue;
      if (best === null || p.ca > best.ca) best = p;
    }
    return best;
  };
  const role = (p: Player) => p.contract?.role ?? 4;
  const unhappy = pick(PRESS_EVENT.wantAway, (p) => p.wantAway && role(p) <= 2 && p.loan === null, P.askAgainDays);
  if (unhappy) out.push({ topic: PRESS_EVENT.wantAway, ask: { journalist: local, player: unhappy.id, n: 0 } });
  const injured = pick(
    PRESS_EVENT.injured, (p) => p.injury !== null && p.injury.until - state.today >= P.injuryDays && role(p) <= 1, P.askAgainDays,
  );
  if (injured) {
    out.push({ topic: PRESS_EVENT.injured, ask: { journalist: local, player: injured.id, n: Math.ceil((injured.injury!.until - state.today) / 7) } });
  }
  // Satılan oyuncu: bu menajerin döneminde bonservisle giden, kadronun önde gelenlerinden biri.
  const floor = topAbility(squad, P.soldTop);
  let sold: Player | null = null;
  for (const p of state.players) {
    if (p.clubId === club.id || p.deals.length === 0) continue;
    const deal = p.deals[p.deals.length - 1]!;
    if (deal.kind !== 'transfer' || deal.from !== club.id || deal.day < state.user.since || state.today - deal.day > P.signingDays) continue;
    if (deal.fee < BALANCE.news.feeMin && p.ca < floor) continue;
    if (askedRecently(state, PRESS_EVENT.sold, p.id, P.memoryDays) || media.follow.some((f) => (f.topic === PRESS_EVENT.soldAfterStay || f.topic === DESK.deniedSold) && f.player === p.id)) continue;
    if (sold === null || p.ca > sold.ca || (p.ca === sold.ca && p.id < sold.id)) sold = p;
  }
  if (sold) out.push({ topic: PRESS_EVENT.sold, ask: { journalist: tv, player: sold.id, n: 0 } });
  const signing = pick(PRESS_EVENT.signing, (p) => isNewSigning(state, club, p, P.signingDays), P.memoryDays);
  if (signing) out.push({ topic: PRESS_EVENT.signing, ask: { journalist: tv, player: signing.id, n: 0 } });

  const run = resultRun(state, club.id);
  const due = (n: number, from: number) => n >= from && (n - from) % P.runEvery === 0;
  if (due(run.winless, P.runWinless)) out.push({ topic: PRESS_EVENT.winless, ask: { journalist: national, player: -1, n: run.winless } });
  else if (due(run.wins, P.runWins)) out.push({ topic: PRESS_EVENT.winning, ask: { journalist: national, player: -1, n: run.wins } });
  // Basın masası (V4): transfer haberleri ve açık sözlere açılan sorular; günün olaylarından sonra gelir.
  for (const q of deskQuestions(state, fixture, new Set(out.map((x) => x.ask.player)))) out.push(q);
  return out;
}

/** Oyuncu bu kulübe son `days` gün içinde dışarıdan mı geldi (altyapıdan çıkan ve kiralıktan dönen sayılmaz). */
function isNewSigning(state: GameState, club: Club, p: Player, days: number): boolean {
  const deal = p.deals[p.deals.length - 1];
  return deal !== undefined && deal.to === club.id && deal.kind !== 'youth' && deal.kind !== 'loanEnd' && state.today - deal.day <= days;
}

/**
 * Oyuncunun kadro geneline dönük açıklamayı hangi gözle dinlediği: yeni transfer, kadro dışı kalan yıldız
 * (sağlam olduğu hâlde ilk 11'de olmayan as oyuncu; kaptan da olsa), kaptan, genç oyuncu ya da hiçbiri.
 * `floor`: yıldız sayılmanın yetenek alt sınırı; `lineup`: kurulu ilk 11 (eksikse kimse kadro dışı sayılmaz);
 * `captain`: kaptanın kimliği.
 */
export function audienceOf(
  state: GameState, club: Club, p: Player, floor: number, lineup: ReadonlySet<number>, disc: number, captain = -1,
): number {
  if (isNewSigning(state, club, p, P.newDays)) return AUDIENCE.signing;
  const star = (p.contract?.role ?? 4) <= 1 || p.ca >= floor;
  if (star && lineup.size >= 11 && !lineup.has(p.id) && canPlay(state, club, p, disc)) return AUDIENCE.outcast;
  if (p.id === captain) return AUDIENCE.captain;
  return ageOn(p.birth, state.today) <= P.youthAge ? AUDIENCE.youth : AUDIENCE.none;
}

/** Kullanıcının maçı için toplantı açar (`phase` 0 maç önü, 1 maç sonu). */
export function openPress(state: GameState, fixture: Fixture, phase: 0 | 1, match?: MatchContext): void {
  ensureJournalists(state);
  // Transfer haberleri toplantıdan önce bugünkü gerçek duruma getirilir.
  syncStories(state);
  const rng = deriveRng(state.meta.seed, 'press', fixture.id, phase);
  const skip = rng.int(0, 2);
  const generic = [0, 1, 2].filter((t) => t !== skip).map((t) => t + phase * 3);
  const journalists = [OUTLET.local, OUTLET.national, OUTLET.tv].map((o) => journalistOf(state, o).id);
  const questions = eventQuestions(state, fixture, phase, match).slice(0, 2);
  for (const topic of generic) {
    if (questions.length >= 2) break;
    questions.push({ topic, ask: { journalist: journalists[rng.int(0, 2)]!, player: -1, n: 0 } });
  }
  const benchAsk = questions.find((q) => q.topic === PRESS_EVENT.captainBenched);
  if (benchAsk) state.media.bench.asked = benchAsk.ask.n;

  const previous = state.press !== null && state.press.fixture === fixture.id ? state.press : null;
  let fit: number[] = previous ? previous.fit : [];
  if (phase === 0) {
    // Maç sabahı: kaptan ve söz verilen oyuncular oynayabilir durumda mı (maç sonunda hesaplaşır).
    const club = state.clubs[state.user.clubId]!;
    const disc = fixtureDisc(state, fixture);
    const watched = new Set<number>([...state.media.pledges.map((x) => x.player), ...vowWatch(state)]);
    const captain = captainOf(state, club);
    if (captain) watched.add(captain.id);
    fit = [...watched].filter((id) => {
      const p = findPlayer(state, id);
      return p !== undefined && p.clubId === club.id && canPlay(state, club, p, disc);
    }).sort((a, b) => a - b);
  }
  state.press = {
    fixture: fixture.id, phase, topics: questions.map((q) => q.topic), promised: phase === 1 ? 0 : (previous ? previous.promised : 0),
    asks: questions.map((q) => q.ask), fit,
  };
}

function remember(state: GameState, entry: PressMemory): void {
  const log = state.media.log;
  if (entry.topic === PRESS_EVENT.matchPromise) {
    // Maç önü iddiaları hafızayı doldurmasın: yalnızca son birkaçı tutulur.
    let kept = 1;
    for (let i = log.length - 1; i >= 0; i--) {
      if (log[i]!.topic === PRESS_EVENT.matchPromise && ++kept > P.promiseKeep) log.splice(i, 1);
    }
  }
  log.push(entry);
  if (log.length > MAX_PRESS_MEMORY) log.splice(0, log.length - MAX_PRESS_MEMORY);
}

/** Sözü kapatır: bekleyenlerden düşer, hafızadaki kaydı sonuçlanır. */
function closePledge(state: GameState, pledge: PressPledge, result: number): void {
  const media = state.media;
  media.pledges = media.pledges.filter((x) => x !== pledge);
  for (let i = media.log.length - 1; i >= 0; i--) {
    const m = media.log[i]!;
    if (m.topic !== PRESS_EVENT.captainBenched || m.pledge !== PLEDGE.open || m.player !== pledge.player || m.journalist !== pledge.journalist) continue;
    m.pledge = result;
    m.at = state.today;
    break;
  }
}

/** Gazetecinin soracağı takip sorusunu sıraya koyar. */
function queueFollow(state: GameState, topic: number, journalist: number, player: number, day: number, pledge: number, fixture: number, ref: number): void {
  state.media.follow.push({ day, journalist, topic, player, tone: 2, pledge, fixture, ref, at: state.today });
}

/** Sözün sonucu: oyuncu, soyunma odası, gazeteci ve yönetim payını alır; gazeteci bir sonraki toplantıda sorar. */
function settlePledge(state: GameState, pledge: PressPledge, result: number): void {
  const media = state.media;
  closePledge(state, pledge, result);
  const p = findPlayer(state, pledge.player);
  const club = state.clubs[state.user.clubId]!;
  if (!p || p.clubId !== club.id) return;
  const ref = { t: 'player', id: p.id } as const;
  const journalist = media.journalists[pledge.journalist]!;
  if (result === PLEDGE.void) {
    addInboxItem(state, 'inbox.pledgeVoid', { player: nameOf(p) }, ref);
    return;
  }
  const row = result === PLEDGE.kept ? P.pledgeKept : P.pledgeBroken;
  const captain = captainOf(state, club);
  const mood = clubMood(state, club);
  const delta = personalDelta(p, row[0]!, captain?.id === p.id);
  p.morale = clamp(p.morale + delta, 0, 100);
  let mates = 0;
  for (const mate of mood.squad) {
    if (mate.id === p.id) continue;
    // Kırgınlığı liderler ve profesyonelliği ya da takım arkadaşlarıyla uyumu (V3) düşük olanlar taşır.
    const sore = mate.hidden[H.professionalism]! < P.grudgePro || mate.hidden[H.harmony]! < BALANCE.personality.grudgeHarmony;
    const base = mood.leaders.has(mate.id) ? row[1]! : sore ? row[2]! : 0;
    const d = personalDelta(mate, base, captain?.id === mate.id);
    if (d === 0) continue;
    mate.morale = clamp(mate.morale + d, 0, 100);
    mates++;
  }
  const boardDelta = row[3]! * (journalistMood(journalist) === 2 && row[3]! < 0 ? 2 : 1);
  club.board.confidence = clamp(club.board.confidence + boardDelta, 0, 100);
  logBoard(state, club, BOARD_NOTE.pledge, boardDelta, result);
  journalist.trust = clamp(journalist.trust + row[4]!, 0, 100);
  const broken = result === PLEDGE.broken;
  if (broken && p.loan === null && (delta <= P.wantAwayAt || brokenPledgesTo(state, p.id) >= 2)) p.wantAway = true;
  queueFollow(state, broken ? PRESS_EVENT.pledgeBroken : PRESS_EVENT.pledgeKept, pledge.journalist, p.id, pledge.made, result, -1, -1);
  const params = { player: nameOf(p), journalist: journalistName(journalist), reaction: reactionKey(p, delta), mates, away: broken && p.wantAway ? 1 : 0 };
  addInboxItem(state, broken ? 'inbox.pledgeBroken' : 'inbox.pledgeKept', params, ref);
  if (broken) addNews(state, 'news.pledgeBroken', { club: club.name, player: nameOf(p), journalist: journalistName(journalist) }, ref);
}

/** Kullanıcının `after` gününden sonraki oynanmamış maçları, gün sırasıyla. */
function upcomingFixtures(state: GameState, after: number): Fixture[] {
  const club = state.user.clubId;
  return state.fixtures.filter((f) => !f.played && f.day > after && (f.home === club || f.away === club));
}

/**
 * Söz günü maçına çıkamayan oyuncunun gerekçesi: sakatlık, milli takım ya da ceza. Kıta kupası listesine
 * alınmamak menajerin kendi seçimidir, gerekçe sayılmaz (`EXCUSE.none`).
 */
function excuseOf(state: GameState, club: Club, p: Player, fixture: Fixture): number {
  if (p.injury !== null && p.injury.until > fixture.day) return EXCUSE.injury;
  if (p.away > fixture.day) return EXCUSE.national;
  const listed = club.euro.length === 0 || club.euro.includes(p.id) || isListYouth(state, p);
  return fixtureDisc(state, fixture) === 2 && !listed ? EXCUSE.none : EXCUSE.suspension;
}

/** Oyuncunun yeniden oynayabileceği ilk maçın günü; görünürde yoksa -1. */
function returnDay(state: GameState, p: Player, fixture: Fixture, reason: number): number {
  const next = upcomingFixtures(state, fixture.day);
  if (reason === EXCUSE.suspension) {
    // Ceza yalnızca kendi kapsamındaki maçlarda biter: kalan maç sayısı kapsam kapsam düşülür.
    const left = [...p.susp];
    for (const f of next) {
      const disc = fixtureDisc(state, f);
      if (left[disc]! === 0) return f.day;
      left[disc] = left[disc]! - 1;
    }
    return -1;
  }
  const back = reason === EXCUSE.injury ? p.injury!.until : p.away;
  for (const f of next) if (f.day >= back) return f.day;
  return -1;
}

/**
 * Söz günü geldi, oyuncu oynayacak durumda değildi. Yakında dönecekse söz dönüşündeki ilk maça ertelenir ve
 * sözü alan gazeteci bu bağlamla sorar; uzun süre yoksa söz düşer. Kimse suçlanmaz.
 */
function excusePledge(state: GameState, pledge: PressPledge, p: Player, fixture: Fixture, reason: number): void {
  const due = returnDay(state, p, fixture, reason);
  if (due < 0 || due - fixture.day > P.pledgeExcuseDays) {
    settlePledge(state, pledge, PLEDGE.void);
    return;
  }
  const first = pledge.excuse < 0;
  pledge.due = due;
  pledge.missed = 0;
  pledge.excuse = reason;
  if (!first) return;
  queueFollow(state, PRESS_EVENT.pledgeExcused, pledge.journalist, p.id, pledge.made, PLEDGE.open, fixture.id, reason);
  const journalist = state.media.journalists[pledge.journalist]!;
  addInboxItem(state, 'inbox.pledgePostponed', { player: nameOf(p), journalist: journalistName(journalist), why: reason }, { t: 'player', id: p.id });
}

/** Maç önü iddiası hesaplaşır: iddiayı duyan gazeteci sonucu not eder; maç kazanılamadıysa bir sonraki toplantıda sorar. */
function settleMatchPromise(state: GameState, fixture: Fixture, promised: number): void {
  if (promised <= 0) return;
  const club = state.clubs[state.user.clubId]!;
  const won = pressResult(state, fixture) === 2;
  logBoard(state, club, BOARD_NOTE.promise, promised * (won ? P.promiseKept : P.promiseBroken), won ? 1 : 0);
  const media = state.media;
  const entry = media.log.find((m) => m.topic === PRESS_EVENT.matchPromise && m.pledge === PLEDGE.open && m.fixture === fixture.id);
  if (!entry) return;
  entry.pledge = won ? PLEDGE.kept : PLEDGE.broken;
  entry.at = state.today;
  const journalist = media.journalists[entry.journalist];
  if (journalist) journalist.trust = clamp(journalist.trust + P.promiseTrust[won ? 0 : 1]!, 0, 100);
  if (!won) queueFollow(state, PRESS_EVENT.promiseLost, entry.journalist, -1, entry.day, PLEDGE.broken, fixture.id, entry.ref);
}

/**
 * Maç bitti: maç önünde verilen söz hesaplaşır, kaptanın ve söz verilen oyuncuların ilk 11 durumu işlenir,
 * maç sonu toplantısı açılır. `starters`: kullanıcının maça ilk 11'de başlayan oyuncuları; `sentOff`: kırmızı
 * kart gören oyuncuları.
 */
export function pressAfterMatch(state: GameState, fixture: Fixture, starters: ReadonlySet<number> = new Set(), sentOff: readonly number[] = []): void {
  const current = state.press !== null && state.press.fixture === fixture.id ? state.press : null;
  const promised = current ? current.promised : 0;
  const club = state.clubs[state.user.clubId]!;
  if (promised > 0) {
    // Turu belirleyen maçta söz, turu geçmekle tutulur: penaltılarla ya da rövanşı kaybedip toplamda geçmek de sayılır.
    const won = stakeOutcome(state, fixture, state.user.clubId) === 2;
    const board = club.board;
    board.confidence = clamp(board.confidence + promised * (won ? P.promiseKept : P.promiseBroken), 0, 100);
  }
  settleMatchPromise(state, fixture, promised);
  const fit = new Set(current ? current.fit : []);
  const media = state.media;
  const captain = captainOf(state, club);
  if (!captain) media.bench = { player: -1, missed: 0, since: fixture.day, asked: 0 };
  else {
    if (media.bench.player !== captain.id) media.bench = { player: captain.id, missed: 0, since: fixture.day, asked: 0 };
    if (starters.has(captain.id)) media.bench = { player: captain.id, missed: 0, since: fixture.day, asked: 0 };
    else if (fit.has(captain.id)) media.bench.missed++;
  }
  for (const pledge of [...media.pledges]) {
    const p = findPlayer(state, pledge.player);
    if (!p || p.clubId !== club.id) settlePledge(state, pledge, PLEDGE.void);
    else if (starters.has(p.id)) settlePledge(state, pledge, PLEDGE.kept);
    else {
      // Oynayabilir durumdayken (ya da yalnızca kıta kupası listesine alınmadığı için) ilk 11'de yok: söz aleyhine işler.
      const reason = fit.has(p.id) ? EXCUSE.none : excuseOf(state, club, p, fixture);
      if (reason === EXCUSE.none) pledge.missed++;
      if (fixture.day < pledge.due) continue;
      if (reason === EXCUSE.none) settlePledge(state, pledge, PLEDGE.broken);
      else excusePledge(state, pledge, p, fixture, reason);
    }
  }
  vowsAfterMatch(state, fixture, fit, reactOf(state));
  openPress(state, fixture, 1, { sentOff });
}

/** "Kalacak" denen oyuncular: ayrıldıysa söz tutulmamıştır (sözü alan gazeteci sorar), yeterince kaldıysa tutulmuştur. */
function settleStayPromises(state: GameState): void {
  const media = state.media;
  const club = state.user.clubId;
  for (const m of media.log) {
    if (m.topic !== PRESS_EVENT.wantAway || m.pledge !== PLEDGE.open) continue;
    const p = findPlayer(state, m.player);
    const journalist = media.journalists[m.journalist];
    if (!p) {
      m.pledge = PLEDGE.void;
      m.at = state.today;
    } else if (p.clubId !== club && !(p.loan !== null && p.loan.from === club)) {
      m.pledge = PLEDGE.broken;
      m.at = state.today;
      m.ref = p.clubId ?? -1;
      if (journalist) journalist.trust = clamp(journalist.trust + P.stayTrust[1]!, 0, 100);
      queueFollow(state, PRESS_EVENT.soldAfterStay, m.journalist, p.id, m.day, PLEDGE.broken, -1, m.ref);
      addInboxItem(state, 'inbox.stayBroken', { player: nameOf(p), journalist: journalist ? journalistName(journalist) : '' }, { t: 'player', id: p.id });
    } else if (state.today - m.day >= P.stayDays) {
      m.pledge = PLEDGE.kept;
      m.at = state.today;
      if (journalist) journalist.trust = clamp(journalist.trust + P.stayTrust[0]!, 0, 100);
    }
  }
}

/** Gece: eski maçın toplantısı kapanır; günü geçen sözler ve süresi dolan takip soruları hesaplaşır. */
export function expirePress(state: GameState): void {
  const media = state.media;
  const club = state.clubs[state.user.clubId]!;
  for (const pledge of [...media.pledges]) {
    const p = findPlayer(state, pledge.player);
    if (!p || p.clubId !== club.id) settlePledge(state, pledge, PLEDGE.void);
    else if (pledge.due < state.today) {
      // Söz günü maç oynanmadan geçti: oyuncu oynayacak durumda değilse söz düşer.
      settlePledge(state, pledge, pledge.missed > 0 && isFit(p, state.today) ? PLEDGE.broken : PLEDGE.void);
    }
  }
  settleStayPromises(state);
  nightlyDesk(state, reactOf(state));
  if (media.follow.length > 0) media.follow = media.follow.filter((f) => state.today - f.at <= P.followDays);
  const press = state.press;
  if (press === null) return;
  const fixture = state.fixtures[press.fixture];
  if (!fixture || (press.phase === 1 && fixture.day < state.today)) state.press = null;
}

function isFit(p: Player, today: number): boolean {
  return (p.injury === null || p.injury.until <= today) && p.away <= today;
}

/**
 * Kulüp değişti: eski kulübün oyuncularına ve taraftarına verilen sözler kapanır (tutulmuş da tutulmamış da
 * sayılmaz), bekleyen takip soruları ve kaptan takibi geride kalır. Gazeteciler eski yanıtları hatırlamayı sürdürür.
 */
export function resetPressForNewClub(state: GameState): void {
  const media = state.media;
  let closed = 0;
  for (const m of media.log) {
    if (m.pledge !== PLEDGE.open) continue;
    m.pledge = PLEDGE.void;
    m.at = state.today;
    closed++;
  }
  media.pledges = [];
  media.follow = [];
  media.bench = { player: -1, missed: 0, since: state.today, asked: 0 };
  resetDeskForNewClub(state);
  if (closed > 0) addInboxItem(state, 'inbox.pledgesClosed', { count: closed });
}

/**
 * 0 mağlubiyet, 1 beraberlik, 2 galibiyet (kullanıcı açısından). Turu belirleyen eleme maçında sonuç turun
 * sonucudur: penaltılarla, uzatmada ya da rövanşı kaybedip toplamda tur atlamak galibiyet; rövanşta berabere
 * kalıp (ya da kazanıp) elenmek mağlubiyettir (bkz. comp/tie.ts `stakeOutcome`).
 */
export function pressResult(state: GameState, fixture: Fixture): number {
  return stakeOutcome(state, fixture, state.user.clubId);
}

export function isFavourite(state: GameState, fixture: Fixture): boolean {
  return state.clubs[state.user.clubId]!.rep >= state.clubs[opponentOf(state, fixture)]!.rep;
}

/** Bir oyuncunun yanıta kişisel tepkisi. */
export interface PressReaction {
  player: number;
  name: string;
  delta: number;
  /** `press.reaction.<anahtar>`. */
  key: string;
  /** Açıklamayı hangi gözle dinledi (`AUDIENCE`): -1 doğrudan ilgili, 0 yeni transfer, 1 kadro dışı kalan yıldız, 2 genç oyuncu, 3 kaptan. */
  group: number;
}

export interface PressOutcome {
  /** Bütün kadronun morali. */
  morale: number;
  board: number;
  promised: number;
  /** Kişisel tepkiler (en güçlüsü başta). */
  reactions: PressReaction[];
  /** Verilen söz: oyuncu ve en geç oynayacağı gün; yoksa null. */
  pledge: { player: number; name: string; due: number; date: Ymd & { dayNumber: number; weekday: Weekday } } | null;
  /**
   * Bu toplantıda verilen açık sözler (pressDesk.ts `VOW`: 0 oyuncuya süre, 1 transfer, 2 lig sırası): `target` maç
   * sayısı ya da lig sırası, `due` son gün (süre sözünde -1). Söz verilmediyse alan yoktur.
   */
  vows?: { kind: number; player: number; name: string; target: number; due: number; date: (Ymd & { dayNumber: number; weekday: Weekday }) | null }[];
  /** Önceki yanıtının tersini duyup not eden gazeteciler (ad). Yoksa alan yoktur. */
  flips?: string[];
}

/** "Gelecek hafta oynayacak" sözünün günü: bu maçtan sonraki maç (takvimde yoksa `pledgeDays` gün sonrası). */
function pledgeDue(state: GameState, fixture: Fixture): number {
  const club = state.user.clubId;
  for (const f of state.fixtures) {
    if (f.played || f.id === fixture.id || f.day <= fixture.day || (f.home !== club && f.away !== club)) continue;
    return Math.min(f.day, state.today + P.pledgeMaxDays);
  }
  return state.today + P.pledgeDays;
}

interface Plan {
  outcome: PressOutcome;
  /** Oyuncu başına moral değişimi (kadro geneli hariç). */
  personal: Map<number, number>;
  trust: Map<number, number>;
  memories: PressMemory[];
  pledge: PressPledge | null;
  /** Yanıtla kapanan (geri alınan) söz: oyuncu kimliği ya da -1. */
  withdrawn: number;
  /** Basın masası yanıtlarının durum değişiklikleri (yanıt verilince çalışır). */
  desk: ((state: GameState) => void)[];
}

/** Kadro geneline dönük açıklamanın tonu hangi tabloyla okunur: maç önü (temkinli … iddialı) ya da maç sonu (eleştir … sahiplen); kişiye dönük soruda null. */
function audienceTable(topic: number, phase: number): readonly (readonly number[])[] | null {
  if (topic < PRESS_TOPICS) return phase === 0 ? P.audiencePre : P.audiencePost;
  if (topic === PRESS_EVENT.winning) return P.audiencePre;
  if (topic === PRESS_EVENT.winless || topic === PRESS_EVENT.heavyDefeat || topic === PRESS_EVENT.promiseLost) return P.audiencePost;
  return null;
}

function plan(state: GameState, tones: readonly number[]): Plan {
  const press = state.press;
  if (press === null) bad('noPress');
  const fixture = state.fixtures[press.fixture]!;
  const club = state.clubs[state.user.clubId]!;
  let morale = 0;
  let board = 0;
  let promised = 0;
  let pledge: PressPledge | null = null;
  let withdrawn = -1;
  /** İddiayı ilk duyan gazeteci (maç önü). */
  let claimTo = -1;
  const personal = new Map<number, number>();
  const keys = new Map<number, string>();
  const groups = new Map<number, number>();
  const trust = new Map<number, number>();
  const memories: PressMemory[] = [];
  const audience = [0, 0, 0, 0];
  const bump = (map: Map<number, number>, id: number, by: number) => map.set(id, (map.get(id) ?? 0) + by);
  const desk: ((state: GameState) => void)[] = [];
  const vows: NonNullable<PressOutcome['vows']> = [];
  const flips: string[] = [];
  let captainId: number | undefined;
  let leaders: Set<number> | undefined;

  tones.forEach((tone, i) => {
    const topic = press.topics[i]!;
    const table = audienceTable(topic, press.phase);
    if (table) for (let g = 0; g < audience.length; g++) audience[g] = audience[g]! + table[g]![tone]!;
    if (topic < PRESS_TOPICS) {
      if (press.phase === 0) {
        morale += P.preMorale[tone]![isFavourite(state, fixture) ? 0 : 1]!;
        if (tone === 2) {
          promised++;
          if (claimTo < 0) claimTo = press.asks[i]?.journalist ?? -1;
        }
      } else {
        const result = pressResult(state, fixture);
        morale += P.postMorale[tone]![result]!;
        board += P.postBoard[tone]![result]!;
      }
      return;
    }
    const ask = press.asks[i]!;
    const row = P.events[topic - PRESS_TOPICS]![tone]!;
    const journalist = state.media.journalists[ask.journalist];
    // Masa konularında yanıtın payı soran gazetecinin uzmanlığına göre büyür (yarım birim ölçek).
    const onDesk = topic >= DESK_FIRST;
    const beat = journalist ? journalist.beat : BEAT.national;
    const room = onDesk ? P.desk.roomReach[beat]! : 2;
    const reach = onDesk ? P.desk.boardReach[beat]! : 2;
    const subject = ask.player >= 0 ? findPlayer(state, ask.player) : undefined;
    if (captainId === undefined) captainId = captainOf(state, club)?.id ?? -1;
    let made: number = PLEDGE.none;
    if (subject && subject.clubId === club.id) {
      let delta = personalDelta(subject, (row[0]! * room) / 2, captainId === subject.id);
      if (topic === PRESS_EVENT.captainBenched && tone === 2) {
        made = PLEDGE.open;
        pledge = { player: subject.id, journalist: ask.journalist, made: state.today, due: pledgeDue(state, fixture), missed: 0, excuse: EXCUSE.none };
        // Daha önce sözü tutulmamış oyuncu yeni söze inanmaz.
        if (brokenPledgesTo(state, subject.id) > 0) {
          delta = 0;
          keys.set(subject.id, 'sceptical');
        }
      }
      // "Kalacak": oyuncu satılırsa aynı gazeteci sorar.
      if (topic === PRESS_EVENT.wantAway && tone === 2) made = PLEDGE.open;
      // Ertelenen söz geri alınırsa kapanır.
      if (topic === PRESS_EVENT.pledgeExcused && tone === 0) withdrawn = subject.id;
      bump(personal, subject.id, delta);
    }
    // Soyunma odasının liderleri: oyuncu kulüpten ayrılmış olsa da (satış) söze tepki verirler.
    if (row[1] !== 0) {
      leaders ??= clubMood(state, club).leaders;
      for (const id of leaders) {
        if (subject && id === subject.id) continue;
        const mate = findPlayer(state, id);
        if (mate) bump(personal, id, personalDelta(mate, row[1]!, captainId === id));
      }
    }
    morale += row[2]!;
    const boardDelta = ((row[3]! * reach) / 2) * (journalist && row[3]! < 0 && journalistMood(journalist) === 2 ? 2 : 1);
    board += boardDelta;
    if (journalist && row[4] !== 0) bump(trust, journalist.id, row[4]!);
    if (onDesk) {
      const effect = deskReply(state, topic, ask, tone, captainId);
      for (const [id, base] of effect.personal) {
        const mate = findPlayer(state, id);
        if (mate && mate.clubId === club.id) bump(personal, id, personalDelta(mate, base, captainId === id));
      }
      board += effect.board;
      if (journalist && effect.trust !== 0) bump(trust, journalist.id, effect.trust);
      if (journalist && effect.flip) flips.push(journalistName(journalist));
      if (effect.vow) {
        const about = effect.vow.player >= 0 ? findPlayer(state, effect.vow.player) : undefined;
        const due = effect.vow.due;
        vows.push({ ...effect.vow, name: about ? nameOf(about) : '', date: due >= 0 ? { ...toYmd(due), dayNumber: due, weekday: weekdayOf(due) } : null });
      }
      desk.push(effect.apply);
    }
    if (topic === PRESS_EVENT.winning && tone === 2 && press.phase === 0) {
      promised++;
      if (claimTo < 0) claimTo = ask.journalist;
    }
    // Takip sorusunun bağlamı (rakip, karşı kulüp, gerekçe) hafıza kaydına taşınır.
    const follow = state.media.follow.find((f) => f.topic === topic && f.journalist === ask.journalist && f.player === ask.player);
    // Plan sorusunun kaydı: maçın kendisi ve geçilen plan (gazeteci sonraki plan sorusunda hatırlar).
    const story = topic === PRESS_EVENT.planChange || topic === PRESS_EVENT.planTurn ? matchPlanStory(state, fixture) : null;
    const ref = follow ? follow.ref : story ? story.plan : topic === PRESS_EVENT.sold && subject && subject.clubId !== null ? subject.clubId : -1;
    memories.push({
      day: state.today, journalist: ask.journalist, topic, player: subject ? subject.id : -1, tone, pledge: made,
      fixture: follow ? follow.fixture : story ? fixture.id : -1, ref, at: state.today,
    });
  });
  if (promised > 0 && claimTo >= 0) {
    // Maç önü iddiası: iddiayı duyan gazeteci maçın sonucuyla birlikte hatırlar.
    memories.unshift({
      day: state.today, journalist: claimTo, topic: PRESS_EVENT.matchPromise, player: -1, tone: 2, pledge: PLEDGE.open,
      fixture: fixture.id, ref: opponentOf(state, fixture), at: state.today,
    });
  }

  // Aynı açıklamayı yeni transfer, kadro dışı kalan yıldız ve genç oyuncu farklı karşılar.
  if (audience.some((x) => x !== 0)) {
    const squad = squadOf(state, club);
    const floor = topAbility(squad, P.starTop);
    const lineup = new Set<number>();
    for (const slot of club.tactic.slots) if (slot.player !== null) lineup.add(slot.player);
    const disc = fixtureDisc(state, fixture);
    if (captainId === undefined) captainId = captainOf(state, club)?.id ?? -1;
    for (const p of squad) {
      const group = audienceOf(state, club, p, floor, lineup, disc, captainId);
      if (group === AUDIENCE.none || audience[group] === 0) continue;
      const delta = personalDelta(p, clamp(audience[group]!, -P.audienceMax, P.audienceMax), captainId === p.id);
      if (delta === 0) continue;
      if (!personal.has(p.id)) groups.set(p.id, group);
      bump(personal, p.id, delta);
    }
  }

  const reactions: PressReaction[] = [];
  for (const [id, delta] of personal) {
    const p = findPlayer(state, id)!;
    if (delta === 0 && !keys.has(id)) continue;
    reactions.push({ player: id, name: nameOf(p), delta, key: keys.get(id) ?? reactionKey(p, delta), group: groups.get(id) ?? AUDIENCE.none });
  }
  // Doğrudan ilgili oyuncular başta, ardından gruplar; içlerinde en güçlü tepki önce.
  reactions.sort((a, b) => a.group - b.group || Math.abs(b.delta) - Math.abs(a.delta) || a.player - b.player);
  const made = pledge as PressPledge | null;
  const promise = made
    ? { player: made.player, name: nameOf(findPlayer(state, made.player)!), due: made.due, date: { ...toYmd(made.due), dayNumber: made.due, weekday: weekdayOf(made.due) } }
    : null;
  const outcome: PressOutcome = { morale, board, promised, reactions, pledge: promise };
  if (vows.length > 0) outcome.vows = vows;
  if (flips.length > 0) outcome.flips = flips;
  return { outcome, personal, trust, memories, pledge: made, withdrawn, desk };
}

/** Yanıtların toplam etkisi (durumu değiştirmez). */
export function pressEffect(state: GameState, tones: readonly number[]): PressOutcome {
  return plan(state, tones).outcome;
}

/** Toplantıyı yanıtlar: her soru için bir ton. Etki uygulanır, toplantı kapanır (söz maç sonuna kadar saklanır). */
export function answerPress(state: GameState, tones: readonly number[]): PressOutcome {
  const press = state.press;
  if (press === null) bad('noPress');
  if (state.live !== null) bad('matchInProgress');
  if (!Array.isArray(tones) || tones.length !== press.topics.length || tones.some((t) => !Number.isInteger(t) || t < 0 || t >= PRESS_TONES)) bad('pressAnswer');
  if (press.topics.length === 0) bad('noPress');
  const { outcome, personal, trust, memories, pledge, withdrawn, desk } = plan(state, tones);
  const club = state.clubs[state.user.clubId]!;
  for (const p of state.players) {
    if (p.clubId !== club.id) continue;
    const delta = outcome.morale + (personal.get(p.id) ?? 0);
    if (delta !== 0) p.morale = clamp(p.morale + delta, 0, 100);
  }
  club.board.confidence = clamp(club.board.confidence + outcome.board, 0, 100);
  logBoard(state, club, BOARD_NOTE.press, outcome.board);
  for (const [id, delta] of trust) {
    const j = state.media.journalists[id]!;
    j.trust = clamp(j.trust + delta, 0, 100);
  }
  // Yanıtlanan takip sorusu sıradan düşer.
  const media = state.media;
  press.topics.forEach((topic, i) => {
    const ask = press.asks[i]!;
    const at = media.follow.findIndex((f) => f.topic === topic && f.journalist === ask.journalist && f.player === ask.player);
    if (at >= 0) media.follow.splice(at, 1);
  });
  if (withdrawn >= 0) {
    const open = media.pledges.find((x) => x.player === withdrawn);
    if (open) closePledge(state, open, PLEDGE.void);
  }
  for (const m of memories) remember(state, m);
  for (const apply of desk) apply(state);
  if (press.phase === 0) {
    // Maç sabahı verilen "süre alacak" sözü: oyuncu bugün oynayabilir durumdaysa bugünkü maç da sayılır.
    const fixture = state.fixtures[press.fixture]!;
    for (const vow of media.vows) {
      if (vow.kind !== VOW.minutes || vow.state !== VOW_STATE.open || vow.made !== state.today || press.fit.includes(vow.player)) continue;
      const p = findPlayer(state, vow.player);
      if (p && canPlay(state, club, p, fixtureDisc(state, fixture))) press.fit = [...press.fit, p.id].sort((a, b) => a - b);
    }
  }
  if (pledge) {
    media.pledges.push(pledge);
    if (!press.fit.includes(pledge.player)) {
      // Söz maç sabahı verildi: oyuncu bugün oynayabilir durumdaysa bugünkü maç da sayılır.
      const p = findPlayer(state, pledge.player)!;
      const fixture = state.fixtures[press.fixture]!;
      if (press.phase === 0 && canPlay(state, club, p, fixtureDisc(state, fixture))) press.fit = [...press.fit, p.id].sort((a, b) => a - b);
    }
  }
  // Yanıtlandı: sorular boşalır; maç önü sözü maç bitene kadar durur.
  press.topics = [];
  press.asks = [];
  press.promised = outcome.promised;
  if (press.phase === 1) state.press = null;
  return outcome;
}
