/** Maç görünümleri: oynanan maç (canlı) ve biten maçın raporu. */

import type { GameState, Tactic } from '../model/state';
import { tieOf } from '../comp/cup';
import { periodBase } from '../match/clock';
import { ratingOf } from '../match/rating';
import type { MatchEvent, MatchReport, MatchState, ReportPlayer, Shootout, TeamStats } from '../match/types';
import { FORMATIONS } from '../tactics/formations';
import { cloneTactic } from '../tactics/tactic';
import { findPlayer } from '../world/lookup';
import { clubRef, dateView, type ClubRef, type DateView } from './common';
import { cupTag, type CupTag } from './cup';
import { diagnose, type DiagnosisView } from './diagnosis';
import { P } from '../model/attrs';
import { coachOf, managerOf } from '../career/managers';

export interface MatchPlayerView {
  id: number;
  name: string;
  side: number;
  /** 0..10 sahadaki mevki sırası, -1 yedek, -2 oyundan çıktı. */
  slot: number;
  /** Sahadaki mevkisi (POS indeksi; sahada değilse en yatkın olduğu). */
  pos: number;
  /** Dizilişteki yatay konum (0 sol … 1 sağ); sahada değilse 0,5. */
  x: number;
  cond: number;
  /** Anlık maç puanı ×10 (oynamadıysa 0). */
  rating: number;
  yellow: number;
  red: boolean;
  goals: number;
  injured: boolean;
}

export interface MatchView {
  fixture: number;
  comp: string;
  cup: CupTag | null;
  round: number;
  clubs: [ClubRef, ClubRef];
  /**
   * 0 başlamadı, 1 ilk yarı, 2 devre arası, 3 ikinci yarı, 4 bitti, 5 uzatma öncesi ara, 6 uzatmanın ilk devresi,
   * 7 uzatma arası, 8 uzatmanın ikinci devresi.
   */
  period: number;
  /** Maç saati: dakika ve uzatma dakikası. */
  minute: number;
  added: number;
  score: [number, number];
  /** Uzatmaya gidildiyse normal sürenin (90 dk) skoru; aksi halde boş. */
  reg: number[];
  /** Turu belirleyen eleme maçı mı (toplam skor eşit biterse uzatma ve penaltılara gidilir). İlk maçın skoru `cup.first`. */
  decider: boolean;
  /** Maç bitti ve tur penaltılarla belirlenecek (uzatma oynanmayan kupada 90 dakika, diğerlerinde uzatma sonunda eşitlik). */
  toPens: boolean;
  stats: [TeamStats, TeamStats];
  /** `from` indeksinden itibaren olaylar ve toplam olay sayısı. */
  events: MatchEvent[];
  eventCount: number;
  players: MatchPlayerView[];
  userSide: number;
  subsLeft: number;
  /** Kullanıcının maç içindeki taktiği. */
  tactic: Tactic;
  /** Topun yeri: taraf ve mutlak bölge (0..17), ev sahibinin kalesinden bakışla. */
  ball: { side: number; zone: number };
  /** Taktik teşhis: kanat kanat tehlikeli girişler (maçın olay kayıtlarından). */
  diagnosis: DiagnosisView;
  /** Rakip menajer: adı ve karakteri [risk, sabır, uyum] (1..5); menajeri yoksa null. */
  rival: { name: string; coach: number[] } | null;
}

/** Kullanıcının bakışıyla kanat savunmacıları [sol, -1, sağ]: mevkiye göre ilk bulunan. */
function wideDefenders(list: readonly { id: number; pos: number }[]): number[] {
  const find = (a: number, b: number): number => list.find((p) => p.pos === a || p.pos === b)?.id ?? -1;
  return [find(P.DL, P.WBL), -1, find(P.DR, P.WBR)];
}

export function rivalView(state: GameState, clubId: number): { name: string; coach: number[] } | null {
  const club = state.clubs[clubId];
  const manager = club ? managerOf(state, club) : undefined;
  const coach = club ? coachOf(state, club) : null;
  return manager && coach ? { name: `${manager.first} ${manager.last}`, coach } : null;
}

function bestFam(fam: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < fam.length; i++) if (fam[i]! > fam[best]!) best = i;
  return best;
}

function names(state: GameState, ms: MatchState): string[] {
  return ms.players.map((mp) => {
    const p = findPlayer(state, mp.id);
    return p ? `${p.first} ${p.last}` : '';
  });
}

export function matchView(state: GameState, from = 0): MatchView | null {
  const ms = state.live;
  if (ms === null || state.pending?.kind !== 'match') return null;
  const fixture = state.fixtures[ms.fixture]!;
  const userSide = fixture.home === state.user.clubId ? 0 : 1;
  const playerNames = names(state, ms);
  const base = periodBase(ms.period, ms.reg.length > 0);
  const clock = Math.min(ms.sec, base);
  const start = Math.max(0, Math.min(ms.events.length, Math.floor(from)));
  const band = ms.side === 0 ? ms.band : 5 - ms.band;
  const lane = ms.side === 0 ? ms.lane : 2 - ms.lane;
  const minute = ms.period === 0 ? 0 : Math.min(base / 60, Math.floor(clock / 60) + (clock < base ? 1 : 0));
  const mine = ms.teams[userSide]!;
  const onPitch: { id: number; pos: number }[] = [];
  mine.xi.forEach((index, slot) => {
    if (index >= 0) onPitch.push({ id: ms.players[index]!.id, pos: mine.tactic.slots[slot]!.pos });
  });
  // Penaltılara gidiş: turu belirleyen eleme maçı (tek maç ya da rövanş) bitti ve toplam skor eşit.
  const tie = tieOf(state, fixture);
  const firstLeg = tie && tie.second === fixture.id ? state.fixtures[tie.fixture] : undefined;
  const deciding = tie !== undefined && (tie.second < 0 || tie.second === fixture.id);
  const level = ms.score[0] + (firstLeg ? firstLeg.ag : 0) === ms.score[1] + (firstLeg ? firstLeg.hg : 0);
  return {
    fixture: ms.fixture,
    comp: state.comps[fixture.comp]?.short ?? '',
    cup: cupTag(state, fixture),
    round: fixture.round,
    clubs: [clubRef(state.clubs[fixture.home]!), clubRef(state.clubs[fixture.away]!)],
    period: ms.period,
    minute,
    added: ms.sec > base ? Math.floor((ms.sec - base) / 60) + 1 : 0,
    score: [ms.score[0], ms.score[1]],
    reg: [...ms.reg],
    decider: ms.tieAgg.length === 2,
    toPens: ms.period === 4 && deciding && level,
    stats: [{ ...ms.teams[0].stats }, { ...ms.teams[1].stats }],
    events: ms.events.slice(start).map((e) => ({ ...e })),
    eventCount: ms.events.length,
    players: ms.players.map((mp, index) => ({
      id: mp.id,
      name: playerNames[index]!,
      side: mp.side,
      slot: mp.slot,
      pos: mp.slot >= 0 ? ms.teams[mp.side]!.tactic.slots[mp.slot]!.pos : bestFam(mp.fam),
      x: mp.slot >= 0 ? (FORMATIONS[ms.teams[mp.side]!.tactic.formation]?.slots[mp.slot]?.x ?? 0.5) : 0.5,
      cond: Math.round(mp.cond),
      rating: ratingOf(ms, index),
      yellow: mp.yellow,
      red: mp.red,
      goals: mp.c[9]!,
      injured: mp.injury > 0,
    })),
    userSide,
    subsLeft: ms.teams[userSide]!.subsLeft,
    tactic: cloneTactic(ms.teams[userSide]!.tactic),
    ball: { side: ms.side, zone: band * 3 + lane },
    diagnosis: diagnose(ms.events, userSide, minute, wideDefenders(onPitch)),
    rival: rivalView(state, userSide === 0 ? fixture.away : fixture.home),
  };
}

export interface ReportView {
  fixture: number;
  comp: string;
  cup: CupTag | null;
  round: number;
  date: DateView;
  clubs: [ClubRef, ClubRef];
  score: [number, number];
  stats: [TeamStats, TeamStats];
  players: ReportPlayer[];
  events: MatchEvent[];
  motm: number;
  att: number;
  userSide: number;
  /** Uzatma oynandıysa normal sürenin (90 dk) skoru; aksi halde boş. `score` uzatmayı içerir, penaltıları içermez. */
  reg: number[];
  /** Penaltı atışları (yoksa null): sonuç ve sırayla vuruşlar. Normal skor `score` içinde ayrı durur. */
  shootout: Shootout | null;
  /** Taktik teşhis: kanat kanat tehlikeli girişler (maçın olay kayıtlarından). */
  diagnosis: DiagnosisView;
}

/** Raporun kupa etiketi: rapor bu sezonun fikstürüne aitse oradan okunur. */
function reportCup(state: GameState, report: MatchReport): CupTag | null {
  const f = state.fixtures[report.fixture];
  if (!f || f.cup < 0 || f.day !== report.day || f.home !== report.clubs[0]) return null;
  return cupTag(state, f);
}

export function reportView(state: GameState, report: MatchReport | null = state.lastMatch): ReportView | null {
  if (report === null) return null;
  const home = state.clubs[report.clubs[0]];
  const away = state.clubs[report.clubs[1]];
  if (!home || !away) return null;
  const userSide = home.id === state.user.clubId ? 0 : 1;
  // Kanat savunmacısı: o mevkide en çok süre alan.
  const backs = report.players.filter((p) => p.side === userSide && p.mins > 0).sort((a, b) => b.mins - a.mins);
  return {
    fixture: report.fixture,
    comp: state.comps[report.comp]?.short ?? '',
    cup: reportCup(state, report),
    round: report.round,
    date: dateView(report.day),
    clubs: [clubRef(home), clubRef(away)],
    score: [report.score[0], report.score[1]],
    reg: [...report.reg],
    stats: [{ ...report.stats[0] }, { ...report.stats[1] }],
    players: report.players.map((p) => ({ ...p })),
    events: report.events.map((e) => ({ ...e })),
    motm: report.motm,
    att: report.att,
    userSide,
    diagnosis: diagnose(report.events, userSide, report.reg.length === 2 ? 120 : 90, wideDefenders(backs)),
    shootout: report.shootout ? { score: [report.shootout.score[0], report.shootout.score[1]], kicks: report.shootout.kicks.map((k) => ({ ...k })) } : null,
  };
}
