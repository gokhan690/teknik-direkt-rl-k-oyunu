/**
 * Basın toplantısı: kullanıcının maçından önce ve sonra iki soru. Sorular gerçek olaylara bağlanır (yedek kalan
 * kaptan, seri, yeni transfer, ayrılmak isteyen ya da sakatlanan oyuncu, daha önce verilmiş söz); olay yoksa
 * genel sorular sorulur. Yanıtın tonu kadronun moralini ve yönetimin güvenini etkiler; bir oyuncu hakkındaki
 * yanıtı o oyuncu kişiliğine ve kadro rolüne göre karşılar.
 *
 * Hafıza: gazeteciler kalıcıdır. "Gelecek hafta oynayacak" yanıtı oyuncuya ve tarihe bağlı bir sözdür; tutulup
 * tutulmadığını oyuncu, takım arkadaşları ve soruyu soran gazeteci hatırlar (aynı gazeteci sonraki toplantıda sorar).
 * Toplantıya katılmak isteğe bağlıdır; yanıtlanmayan toplantının etkisi yoktur.
 */

import { BALANCE } from '../balance';
import { fixtureOutcome } from '../comp/cup';
import { clamp } from '../core/detMath';
import { toYmd, weekdayOf, type Weekday, type Ymd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { clubMood, influence } from '../dynamics/dynamics';
import { H } from '../model/attrs';
import { EngineError } from '../model/errors';
import {
  MAX_PRESS_MEMORY, type Club, type Fixture, type GameState, type Journalist, type Media, type Player, type PressAsk,
  type PressMemory, type PressPledge,
} from '../model/state';
import { fixtureDisc } from '../player/stats';
import { addInboxItem } from '../sim/inbox';
import { addNews } from '../sim/news';
import { canPlay, findPlayer, squadOf } from '../world/lookup';
import { packNation } from '../world/pack';

const P = BALANCE.press;

/** Genel konular: maç önü (0..2) ve maç sonu (3..5). */
export const PRESS_TOPICS = 6;
/** Olaya bağlı konular (genel konulardan sonra gelir). */
export const PRESS_EVENT = {
  captainBenched: 6, pledgeKept: 7, pledgeBroken: 8, winless: 9, winning: 10, signing: 11, wantAway: 12, injured: 13,
} as const;
export const PRESS_TOPIC_COUNT = 14;
/** Yanıt tonları: 0 sert/temkinli, 1 sakin, 2 iddialı/sahiplenen. */
export const PRESS_TONES = 3;
/** Gazetecinin çalıştığı yer. */
export const OUTLET = { local: 0, national: 1, tv: 2 } as const;
/** Söz durumu (`PressMemory.pledge`). */
export const PLEDGE = { none: -1, open: 0, kept: 1, broken: 2, void: 3 } as const;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

export function emptyMedia(today: number): Media {
  return { journalists: [], pledges: [], log: [], follow: [], bench: { player: -1, missed: 0, since: today, asked: 0 } };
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

/** Kullanıcının kulübünü izleyen yerel muhabir ile ulusal gazete ve televizyon muhabiri (yoksa atanır). */
function ensureJournalists(state: GameState): void {
  const club = state.clubs[state.user.clubId]!;
  const media = state.media;
  const add = (outlet: number, clubId: number) => {
    const id = media.journalists.length;
    const names = packNation(state, club.nation);
    const rng = deriveRng(state.meta.seed, 'journalist', id);
    const first = names.firstNames[rng.int(0, names.firstNames.length - 1)]!;
    const last = names.lastNames[rng.int(0, names.lastNames.length - 1)]!;
    media.journalists.push({ id, first, last, outlet, club: clubId, trust: P.trustStart });
  };
  if (!media.journalists.some((j) => j.outlet === OUTLET.local && j.club === club.id)) add(OUTLET.local, club.id);
  if (!media.journalists.some((j) => j.outlet === OUTLET.national)) add(OUTLET.national, -1);
  if (!media.journalists.some((j) => j.outlet === OUTLET.tv)) add(OUTLET.tv, -1);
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
    if (m.player === playerId && m.pledge === PLEDGE.broken && state.today - m.day <= P.memoryDays) n++;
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
  if (base < 0) {
    scale = (1 + (h[H.ambition]! - 10) * P.traitStep + (10 - h[H.professionalism]!) * P.traitStep + (10 - h[H.temperament]!) * P.traitStep) *
      (P.roleNeg[role]! + (captain ? P.captainNeg : 0));
  } else {
    scale = (1 + (h[H.loyalty]! - 10) * P.traitStep + (10 - h[H.ambition]!) * P.traitStep * 0.5) * P.rolePos[role]!;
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

/** O günün gerçek olaylarından doğan sorular, önem sırasıyla. */
function eventQuestions(state: GameState, fixture: Fixture, phase: 0 | 1): Question[] {
  const media = state.media;
  const club = state.clubs[state.user.clubId]!;
  const out: Question[] = [];
  // Sonucu belli olan sözü, sözü alan gazeteci sorar.
  const follow = media.follow.shift();
  if (follow) {
    const p = findPlayer(state, follow.player);
    if (p && p.clubId === club.id) {
      out.push({
        topic: follow.pledge === PLEDGE.kept ? PRESS_EVENT.pledgeKept : PRESS_EVENT.pledgeBroken,
        ask: { journalist: follow.journalist, player: p.id, n: Math.max(1, state.today - follow.day) },
      });
    }
  }
  if (phase === 1) return out;

  const local = journalistOf(state, OUTLET.local).id;
  const national = journalistOf(state, OUTLET.national).id;
  const tv = journalistOf(state, OUTLET.tv).id;
  const squad = squadOf(state, club);
  const pledged = new Set(media.pledges.map((x) => x.player));

  const bench = media.bench;
  const captain = captainOf(state, club);
  if (captain && bench.player === captain.id && bench.missed >= P.benchMatches && bench.missed - bench.asked >= P.benchMatches && !pledged.has(captain.id)) {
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
  const signing = pick(PRESS_EVENT.signing, (p) => {
    const deal = p.deals[p.deals.length - 1];
    return deal !== undefined && deal.to === club.id && deal.kind !== 'youth' && deal.kind !== 'loanEnd' && state.today - deal.day <= P.signingDays;
  }, P.memoryDays);
  if (signing) out.push({ topic: PRESS_EVENT.signing, ask: { journalist: tv, player: signing.id, n: 0 } });

  const run = resultRun(state, club.id);
  const due = (n: number, from: number) => n >= from && (n - from) % P.runEvery === 0;
  if (due(run.winless, P.runWinless)) out.push({ topic: PRESS_EVENT.winless, ask: { journalist: national, player: -1, n: run.winless } });
  else if (due(run.wins, P.runWins)) out.push({ topic: PRESS_EVENT.winning, ask: { journalist: national, player: -1, n: run.wins } });
  void fixture;
  return out;
}

/** Kullanıcının maçı için toplantı açar (`phase` 0 maç önü, 1 maç sonu). */
export function openPress(state: GameState, fixture: Fixture, phase: 0 | 1): void {
  ensureJournalists(state);
  const rng = deriveRng(state.meta.seed, 'press', fixture.id, phase);
  const skip = rng.int(0, 2);
  const generic = [0, 1, 2].filter((t) => t !== skip).map((t) => t + phase * 3);
  const journalists = [OUTLET.local, OUTLET.national, OUTLET.tv].map((o) => journalistOf(state, o).id);
  const questions = eventQuestions(state, fixture, phase).slice(0, 2);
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
    const watched = new Set<number>(state.media.pledges.map((x) => x.player));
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
  log.push(entry);
  if (log.length > MAX_PRESS_MEMORY) log.splice(0, log.length - MAX_PRESS_MEMORY);
}

/** Sözün sonucu: oyuncu, soyunma odası, gazeteci ve yönetim payını alır; gazeteci bir sonraki toplantıda sorar. */
function settlePledge(state: GameState, pledge: PressPledge, result: number): void {
  const media = state.media;
  media.pledges = media.pledges.filter((x) => x !== pledge);
  let entry: PressMemory | undefined;
  for (let i = media.log.length - 1; i >= 0 && !entry; i--) {
    const m = media.log[i]!;
    if (m.pledge === PLEDGE.open && m.player === pledge.player && m.journalist === pledge.journalist) entry = m;
  }
  if (entry) entry.pledge = result;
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
    const base = mood.leaders.has(mate.id) ? row[1]! : mate.hidden[H.professionalism]! < P.grudgePro ? row[2]! : 0;
    const d = personalDelta(mate, base, captain?.id === mate.id);
    if (d === 0) continue;
    mate.morale = clamp(mate.morale + d, 0, 100);
    mates++;
  }
  club.board.confidence = clamp(club.board.confidence + row[3]! * (journalistMood(journalist) === 2 && row[3]! < 0 ? 2 : 1), 0, 100);
  journalist.trust = clamp(journalist.trust + row[4]!, 0, 100);
  const broken = result === PLEDGE.broken;
  if (broken && p.loan === null && (delta <= P.wantAwayAt || brokenPledgesTo(state, p.id) >= 2)) p.wantAway = true;
  media.follow.push({ day: pledge.made, journalist: pledge.journalist, topic: PRESS_EVENT.captainBenched, player: p.id, tone: 2, pledge: result });
  const params = { player: nameOf(p), journalist: journalistName(journalist), reaction: reactionKey(p, delta), mates, away: broken && p.wantAway ? 1 : 0 };
  addInboxItem(state, broken ? 'inbox.pledgeBroken' : 'inbox.pledgeKept', params, ref);
  if (broken) addNews(state, 'news.pledgeBroken', { club: club.name, player: nameOf(p), journalist: journalistName(journalist) }, ref);
}

/**
 * Maç bitti: maç önünde verilen söz hesaplaşır, kaptanın ve söz verilen oyuncuların ilk 11 durumu işlenir,
 * maç sonu toplantısı açılır. `starters`: kullanıcının maça ilk 11'de başlayan oyuncuları.
 */
export function pressAfterMatch(state: GameState, fixture: Fixture, starters: ReadonlySet<number> = new Set()): void {
  const current = state.press !== null && state.press.fixture === fixture.id ? state.press : null;
  const promised = current ? current.promised : 0;
  const club = state.clubs[state.user.clubId]!;
  if (promised > 0) {
    // Penaltılarla tur atlamak da sözü tutmaktır.
    const won = fixtureOutcome(state, fixture, state.user.clubId) === 2;
    const board = club.board;
    board.confidence = clamp(board.confidence + promised * (won ? P.promiseKept : P.promiseBroken), 0, 100);
  }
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
      if (fit.has(p.id)) pledge.missed++;
      if (fixture.day >= pledge.due) settlePledge(state, pledge, pledge.missed > 0 ? PLEDGE.broken : PLEDGE.void);
    }
  }
  openPress(state, fixture, 1);
}

/** Gece: eski maçın toplantısı kapanır; günü geçen sözler hesaplaşır. */
export function expirePress(state: GameState): void {
  for (const pledge of [...state.media.pledges]) {
    if (pledge.due < state.today) settlePledge(state, pledge, pledge.missed > 0 ? PLEDGE.broken : PLEDGE.void);
  }
  const press = state.press;
  if (press === null) return;
  const fixture = state.fixtures[press.fixture];
  if (!fixture || (press.phase === 1 && fixture.day < state.today)) state.press = null;
}

/** Kulüp değişti: eski kulübün oyuncularına verilen sözler ve kaptan takibi geride kalır (gazeteciler hatırlamayı sürdürür). */
export function resetPressForNewClub(state: GameState): void {
  state.media.pledges = [];
  state.media.follow = [];
  state.media.bench = { player: -1, missed: 0, since: state.today, asked: 0 };
}

/** 0 mağlubiyet, 1 beraberlik, 2 galibiyet (kullanıcı açısından). Penaltılarla tur atlamak galibiyettir. */
export function pressResult(state: GameState, fixture: Fixture): number {
  return fixtureOutcome(state, fixture, state.user.clubId);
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
  const personal = new Map<number, number>();
  const keys = new Map<number, string>();
  const trust = new Map<number, number>();
  const memories: PressMemory[] = [];
  const bump = (map: Map<number, number>, id: number, by: number) => map.set(id, (map.get(id) ?? 0) + by);
  let captainId: number | undefined;
  let leaders: Set<number> | undefined;

  tones.forEach((tone, i) => {
    const topic = press.topics[i]!;
    if (topic < PRESS_TOPICS) {
      if (press.phase === 0) {
        morale += P.preMorale[tone]![isFavourite(state, fixture) ? 0 : 1]!;
        if (tone === 2) promised++;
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
    const subject = ask.player >= 0 ? findPlayer(state, ask.player) : undefined;
    if (captainId === undefined) captainId = captainOf(state, club)?.id ?? -1;
    let made: number = PLEDGE.none;
    if (subject && subject.clubId === club.id) {
      let delta = personalDelta(subject, row[0]!, captainId === subject.id);
      if (topic === PRESS_EVENT.captainBenched && tone === 2) {
        made = PLEDGE.open;
        pledge = { player: subject.id, journalist: ask.journalist, made: state.today, due: pledgeDue(state, fixture), missed: 0 };
        // Daha önce sözü tutulmamış oyuncu yeni söze inanmaz.
        if (brokenPledgesTo(state, subject.id) > 0) {
          delta = 0;
          keys.set(subject.id, 'sceptical');
        }
      }
      bump(personal, subject.id, delta);
      if (row[1] !== 0) {
        leaders ??= clubMood(state, club).leaders;
        for (const id of leaders) {
          if (id === subject.id) continue;
          const mate = findPlayer(state, id);
          if (mate) bump(personal, id, personalDelta(mate, row[1]!, captainId === id));
        }
      }
    }
    morale += row[2]!;
    board += row[3]! * (journalist && row[3]! < 0 && journalistMood(journalist) === 2 ? 2 : 1);
    if (journalist && row[4] !== 0) bump(trust, journalist.id, row[4]!);
    if (topic === PRESS_EVENT.winning && tone === 2 && press.phase === 0) promised++;
    memories.push({ day: state.today, journalist: ask.journalist, topic, player: subject ? subject.id : -1, tone, pledge: made });
  });

  const reactions: PressReaction[] = [];
  for (const [id, delta] of personal) {
    const p = findPlayer(state, id)!;
    if (delta === 0 && !keys.has(id)) continue;
    reactions.push({ player: id, name: nameOf(p), delta, key: keys.get(id) ?? reactionKey(p, delta) });
  }
  reactions.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || a.player - b.player);
  const made = pledge as PressPledge | null;
  const promise = made
    ? { player: made.player, name: nameOf(findPlayer(state, made.player)!), due: made.due, date: { ...toYmd(made.due), dayNumber: made.due, weekday: weekdayOf(made.due) } }
    : null;
  return { outcome: { morale, board, promised, reactions, pledge: promise }, personal, trust, memories, pledge: made };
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
  const { outcome, personal, trust, memories, pledge } = plan(state, tones);
  const club = state.clubs[state.user.clubId]!;
  for (const p of state.players) {
    if (p.clubId !== club.id) continue;
    const delta = outcome.morale + (personal.get(p.id) ?? 0);
    if (delta !== 0) p.morale = clamp(p.morale + delta, 0, 100);
  }
  club.board.confidence = clamp(club.board.confidence + outcome.board, 0, 100);
  for (const [id, delta] of trust) {
    const j = state.media.journalists[id]!;
    j.trust = clamp(j.trust + delta, 0, 100);
  }
  for (const m of memories) remember(state, m);
  if (pledge) {
    state.media.pledges.push(pledge);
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
