/** Maç görünümleri: oynanan maç (canlı) ve biten maçın raporu. */

import type { GameState, Tactic } from '../model/state';
import { ratingOf } from '../match/rating';
import type { MatchEvent, MatchReport, MatchState, ReportPlayer, TeamStats } from '../match/types';
import { FORMATIONS } from '../tactics/formations';
import { cloneTactic } from '../tactics/tactic';
import { findPlayer } from '../world/lookup';
import { clubRef, dateView, type ClubRef, type DateView } from './common';
import { cupTag, type CupTag } from './cup';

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
  /** 0 başlamadı, 1 ilk yarı, 2 devre arası, 3 ikinci yarı, 4 bitti. */
  period: number;
  /** Maç saati: dakika ve uzatma dakikası. */
  minute: number;
  added: number;
  score: [number, number];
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
  const second = ms.period >= 3;
  const base = second ? 5400 : 2700;
  const clock = Math.min(ms.sec, base);
  const start = Math.max(0, Math.min(ms.events.length, Math.floor(from)));
  const band = ms.side === 0 ? ms.band : 5 - ms.band;
  const lane = ms.side === 0 ? ms.lane : 2 - ms.lane;
  return {
    fixture: ms.fixture,
    comp: state.comps[fixture.comp]?.short ?? '',
    cup: cupTag(state, fixture),
    round: fixture.round,
    clubs: [clubRef(state.clubs[fixture.home]!), clubRef(state.clubs[fixture.away]!)],
    period: ms.period,
    minute: ms.period === 0 ? 0 : Math.min(second ? 90 : 45, Math.floor(clock / 60) + (clock < base ? 1 : 0)),
    added: ms.sec > base ? Math.floor((ms.sec - base) / 60) + 1 : 0,
    score: [ms.score[0], ms.score[1]],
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
  return {
    fixture: report.fixture,
    comp: state.comps[report.comp]?.short ?? '',
    cup: reportCup(state, report),
    round: report.round,
    date: dateView(report.day),
    clubs: [clubRef(home), clubRef(away)],
    score: [report.score[0], report.score[1]],
    stats: [{ ...report.stats[0] }, { ...report.stats[1] }],
    players: report.players.map((p) => ({ ...p })),
    events: report.events.map((e) => ({ ...e })),
    motm: report.motm,
    att: report.att,
    userSide: home.id === state.user.clubId ? 0 : 1,
  };
}
