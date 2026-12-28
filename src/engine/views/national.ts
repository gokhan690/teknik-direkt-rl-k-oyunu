/**
 * Milli takım hocalığının görünümleri: maç ekranlarındaki milli takım künyesi ve maç etiketi, görev (güven, beklenti, kadro, adaylar),
 * bekleyen teklif, ülkelerin aradığı itibar ve biten görevler.
 */

import { BALANCE } from '../balance';
import { isFiller } from '../intl/filler';
import { callUp, compareRows, intlKind } from '../intl/intl';
import {
  NATIONAL_NOTE, nationalFit, nationalDue, nationalNeed, nationalOpen, nationalPool, nationalSquad, ownFavoured, ownLeftOut,
} from '../intl/job';
import { P } from '../model/attrs';
import { isNational, teamNation } from '../model/friendly';
import type { Fixture, GameState, NationId, Player, PlayerId } from '../model/state';
import { bestPosition, ratingAt } from '../player/rating';
import { GROUP_OF_POS } from '../player/groups';
import { nationalTurn, intlFixtureOf } from '../sim/ownTeam';
import { findPlayer } from '../world/lookup';
import { intlNationCount } from '../world/pack';
import { clubRef, dateView, injuryView, joinName, playerRow, repStars, toOverall, type ClubRef, type DateView, type InjuryView } from './common';
import { fogFor } from './fog';

const J = BALANCE.intl.job;

export interface NationRef {
  id: number;
  code: string;
  name: string;
}

export function nationRef(state: GameState, id: NationId): NationRef {
  return { id, code: state.nations[id]?.code ?? '', name: state.nations[id]?.name ?? '' };
}

/** Milli takımların forma renkleri (ülke kodu → iki renk); listede olmayan ülke tarafsız renklerle görünür. */
const COLORS: Readonly<Record<string, [string, string]>> = {
  TUR: ['#d81e2c', '#ffffff'], ENG: ['#ffffff', '#1f3a93'], GER: ['#f2f2f2', '#111111'], ESP: ['#c60b1e', '#ffc400'], ITA: ['#1c5fbf', '#ffffff'], FRA: ['#22409a', '#ffffff'],
};

/** Maçtaki takımın künyesi: kulüp ya da (kimliği sıfırın altındaysa) milli takım. */
export function teamRef(state: GameState, id: number): ClubRef {
  const nation = teamNation(id);
  if (nation < 0) return clubRef(state.clubs[id]!);
  const { code, name } = nationRef(state, nation);
  return { id, name, short: name, code, colors: [...(COLORS[code] ?? ['#5b6b85', '#e6edf3'])] };
}

/** Milli maçın etiketi: aşama (0 eleme grubu, 1 yarı final, 2 final, 3 çeyrek final) ve turnuva (0 kıta, 1 dünya). */
export interface IntlTag {
  stage: number;
  kind: number;
  /** Penaltılarla biten turnuva maçında kazanan taraf (0/1), yoksa -1. */
  pens: number;
}

export function intlTag(state: GameState, fixture: Pick<Fixture, 'id' | 'comp'>): IntlTag | null {
  if (!isNational(fixture)) return null;
  const f = intlFixtureOf(state, fixture);
  return { stage: f.stage, kind: intlKind(state), pens: f.pens };
}

/**
 * Az tanınan oyuncunun ekranda yazan gücü ile gerçek gücü arasındaki fark: tek sayı gösterilen yerlerde (taktik, yedek kulübesi) bilgi
 * sisindeki aralığın ortası yazılır. Milli takımda başka kulüplerin oyuncularının gizli gerçek gücü böylece ele verilmez.
 */
export function seenShift(state: GameState, p: Player): number {
  if (isFiller(p.id) || p.clubId === state.user.clubId) return 0;
  const ovr = toOverall(ratingAt(p.attrs, p.pos, bestPosition(p.attrs, p.pos)));
  const fog = fogFor(state, p, 'row');
  const [lo, hi] = fog.range(ovr, fog.width * 2, 1, 99);
  return Math.round((lo + hi) / 2) - ovr;
}

export interface NationalPlayerRow {
  id: number;
  name: string;
  /** Mevkileri (POS), asıl mevki başta. */
  positions: number[];
  age: number;
  ovr: number;
  ovrHi: number;
  club: ClubRef | null;
  caps: number;
  goals: number;
  cond: number;
  injury: InjuryView | null;
  mine: boolean;
  /** 0 ilk 11, 1 yedek, 2 kadroda ama maç kadrosu dışında, -1 kadroda değil. */
  lineup: number;
  /** Ülkenin yeterli oyuncusu olmadığı için eklenen geçici oyuncu (oyuncu sayfası yoktur). */
  filler: boolean;
}

function row(state: GameState, p: Player, lineup: number): NationalPlayerRow {
  const r = playerRow(state, p);
  return {
    id: p.id, name: joinName(p.first, p.last), positions: r.positions, age: r.age, ovr: r.ovr, ovrHi: r.ovrHi, club: r.club, caps: p.caps, goals: p.intGoals,
    cond: p.cond, injury: injuryView(state, p), mine: p.clubId !== null && p.clubId === state.user.clubId, lineup, filler: isFiller(p.id),
  };
}

export interface NationalNoteView {
  date: DateView;
  /** `NATIONAL_NOTE`: 0 maç sonucu, 1 çağrılmayan kendi oyuncusu, 2 hak etmeden çağrılan kendi oyuncusu, 3 döngü sırası, 4 şampiyonluk, 5 final. */
  kind: number;
  delta: number;
  a: number;
  b: number;
  /** Maç notunda rakip ve skor [atılan, yenilen]; diğerlerinde null / boş. */
  opponent: NationRef | null;
  score: number[];
}

export interface NationalJobView {
  nation: NationRef;
  since: DateView;
  /** Federasyonun güveni 0..100 ve düzeyi (0 tehlikede, 1 kaygılı, 2 memnun, 3 çok memnun). */
  confidence: number;
  mood: number;
  warned: boolean;
  /** Güvenin bu değerin altına inmesi görevi bitirir (en az `grace` maçtan sonra). */
  fireAt: number;
  grace: number;
  /** Döngü sonunda sözleşmenin uzaması için gereken güven ve döngünün bitişindeki yıl. */
  renewAt: number;
  cycleEnd: number;
  /** Eleme grubunda beklenen ve şimdiki sıra (henüz oynanmadıysa 0). */
  target: number;
  pos: number;
  p: number;
  w: number;
  d: number;
  l: number;
  titles: number;
  /** Kadroyu ve ilk 11'i yardımcı mı kuruyor. */
  auto: boolean;
  /** Maç durağındayız: kadrosu açıklanan maç oynanmayı bekliyor. */
  turn: boolean;
  /** Maç sürüyor: kadro değişmez. */
  live: boolean;
  squad: NationalPlayerRow[];
  /** Çağrılmadığı için bedeli olan kendi oyuncularım ve hak etmeden çağrılan kendi oyuncularım (adlarıyla). */
  leftOut: string[];
  favoured: string[];
  notes: NationalNoteView[];
}

export interface NationalOfferView {
  nation: NationRef;
  until: DateView;
  days: number;
  /** Bu ülkede eleme grubundaki bugünkü sıra ve oynanan maç. */
  pos: number;
  p: number;
}

/** Ülkenin aradığı menajer itibarı (yarım yıldız 1..10) ve kullanıcının itibarının yetip yetmediği. */
export interface NationalNeedView {
  nation: NationRef;
  need: number;
  open: boolean;
}

export interface NationalPastView {
  nation: NationRef;
  from: DateView;
  to: DateView;
  p: number;
  w: number;
  d: number;
  l: number;
  titles: number;
  /** 0 kendisi ayrıldı, 1 görevden alındı, 2 sözleşmesi uzatılmadı. */
  reason: number;
}

export interface NationalView {
  job: NationalJobView | null;
  offer: NationalOfferView | null;
  /** Menajer itibarı, yarım yıldız 1..10. */
  rep: number;
  needs: NationalNeedView[];
  past: NationalPastView[];
  /** Bugünkü maç bitmedi: teklife yanıt ve ayrılma maçtan sonraya kalır. */
  busy: boolean;
  /** Yönettiği milli takımın son maçının raporu var mı (`report` sorgusu, `intl: true`). */
  report: boolean;
}

function tableSpot(state: GameState, nation: NationId): { pos: number; p: number } {
  const order = [...state.intl.table].sort(compareRows);
  const at = order.findIndex((r) => r.nation === nation);
  return { pos: at + 1, p: at < 0 ? 0 : order[at]!.p };
}

/** Federasyon güveninin düzeyi: 0 tehlikede, 1 kaygılı, 2 memnun, 3 çok memnun. */
export function moodOf(confidence: number): number {
  return confidence < J.warnAt ? 0 : confidence < 50 ? 1 : confidence < 75 ? 2 : 3;
}

function jobView(state: GameState): NationalJobView | null {
  const job = state.intl.job;
  if (!job) return null;
  const spot = tableSpot(state, job.nation);
  const starters = new Set(job.tactic.slots.map((s) => s.player));
  const bench = new Set(job.tactic.bench);
  const squad = nationalSquad(state, job).map((p) => row(state, p, starters.has(p.id) ? 0 : bench.has(p.id) ? 1 : 2));
  squad.sort((a, b) => a.positions[0]! - b.positions[0]! || b.ovr - a.ovr || a.id - b.id);
  const names = (list: readonly Player[]) => list.map((p) => joinName(p.first, p.last));
  return {
    nation: nationRef(state, job.nation), since: dateView(job.since), confidence: job.confidence, mood: moodOf(job.confidence), warned: job.warned,
    fireAt: J.fireAt, grace: J.grace, renewAt: J.renewAt, cycleEnd: state.intl.cycle + BALANCE.intl.cycle, target: job.target, pos: spot.p > 0 ? spot.pos : 0,
    p: job.p, w: job.w, d: job.d, l: job.l, titles: job.titles, auto: job.auto, turn: nationalTurn(state) !== null, live: state.live !== null, squad,
    leftOut: names(ownLeftOut(state)), favoured: names(ownFavoured(state)),
    notes: [...job.notes].reverse().map((n) => ({
      date: dateView(n.day), kind: n.kind, delta: n.delta, a: n.a, b: n.b, opponent: n.kind === NATIONAL_NOTE.result ? nationRef(state, n.a) : null,
      score: n.kind === NATIONAL_NOTE.result ? [Math.floor(n.b / 100), n.b % 100] : [],
    })),
  };
}

export function nationalPastView(state: GameState): NationalPastView[] {
  return [...state.intl.past].reverse().map((x) => ({
    nation: nationRef(state, x.nation), from: dateView(x.from), to: dateView(x.to), p: x.p, w: x.w, d: x.d, l: x.l, titles: x.titles, reason: x.reason,
  }));
}

/**
 * Göreve gelmek için gereken itibar, yıldız olarak. Yuvarlama aynı yıldıza düşünce yeten ülkede kullanıcınınkinden çok, yetmeyende
 * kullanıcınınki kadar ya da az görünmez.
 */
function needStars(state: GameState, nation: number): number {
  const own = repStars(state.user.rep);
  const need = repStars(nationalNeed(state, nation) / BALANCE.board.jobRepRatio);
  return nationalOpen(state, nation) ? Math.min(need, own) : Math.min(10, Math.max(need, own + 1));
}

export function nationalView(state: GameState): NationalView {
  const { offer, job } = state.intl;
  const needs: NationalNeedView[] = [];
  if (!job) {
    for (let n = 0; n < intlNationCount(state); n++) needs.push({ nation: nationRef(state, n), need: needStars(state, n), open: nationalOpen(state, n) });
  }
  return {
    job: jobView(state),
    offer: offer ? { nation: nationRef(state, offer.nation), until: dateView(offer.until), days: Math.max(0, offer.until - state.today), ...tableSpot(state, offer.nation) } : null,
    rep: repStars(state.user.rep),
    needs,
    past: nationalPastView(state),
    busy: state.live !== null || nationalDue(state) !== undefined,
    report: state.intl.report !== null,
  };
}

/** Kadrodan çıkarılacak oyuncunun yerine çağrılabilecekler. */
export interface NationalCandidatesView {
  out: NationalPlayerRow | null;
  list: NationalPlayerRow[];
}

/** Aday listesinin uzunluğu. */
const CANDIDATES = 25;

/**
 * Kadrodaki oyuncunun yerine çağrılabilecek sağlam oyuncular: kaleciye yalnız kaleci; saha oyuncusunda önce aynı mevki öbeği, sonra o
 * mevkide oynayabilenler. Kullanıcının kendi kulübünden uyanlar uzun listede kaybolmaz, her zaman yer alır.
 */
export function nationalCandidates(state: GameState, out: PlayerId): NationalCandidatesView {
  const job = state.intl.job;
  const old = job?.squad.includes(out) ? findPlayer(state, out) : undefined;
  if (!job || !old || !nationalFit(state, old) && old.injury === null) return { out: null, list: [] };
  const keeper = old.pos[P.GK]! >= 15;
  const pos = keeper ? P.GK : bestPosition(old.attrs, old.pos);
  const inside = new Set(job.squad);
  const near: Player[] = [];
  const able: Player[] = [];
  for (const p of nationalPool(state, job.nation)) {
    if (inside.has(p.id) || (p.pos[P.GK]! >= 15) !== keeper) continue;
    if (keeper || GROUP_OF_POS[bestPosition(p.attrs, p.pos)] === GROUP_OF_POS[pos]) near.push(p);
    else if (p.pos[pos]! >= 12) able.push(p);
  }
  const all = [...near, ...able];
  const list = all.slice(0, CANDIDATES);
  for (const p of all.slice(CANDIDATES)) if (p.clubId === state.user.clubId) list.push(p);
  const rows = list.map((p) => row(state, p, -1));
  rows.sort((a, b) => b.ovr + b.ovrHi - a.ovr - a.ovrHi || a.id - b.id);
  return { out: row(state, old, 2), list: rows };
}

/** Ülkenin aday kadrosu: yönetilen ülkede açıklanan kadro, ötekilerde hızlı modelin kadrosu. */
export function nationSquad(state: GameState, nation: NationId): Player[] {
  const job = state.intl.job;
  return job && job.nation === nation ? nationalSquad(state, job) : callUp(state, nation);
}
