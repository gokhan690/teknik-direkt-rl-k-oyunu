/** Kupa görünümleri: kupa listesi, gruplar, eleme turları ve fikstürlerdeki kupa etiketi. */

import { EngineError } from '../model/errors';
import type { Cup, Fixture, GameState } from '../model/state';
import { nationRanking, roundSize } from '../comp/cup';
import { clubRef, clubRefById, dateView, type ClubRef, type DateView } from './common';

export interface CupRef {
  id: number;
  /** 0 ulusal kupa, 1 süper kupa, 2 kıta kupası (üst), 3 kıta kupası (alt). */
  kind: number;
  /** Ülke kimliği ve adı; kıta kupalarında -1 ve boş. */
  nation: number;
  nationName: string;
  /** Kullanıcının kulübü katılıyor mu. */
  mine: boolean;
}

/** Fikstür satırındaki kupa bilgisi. */
export interface CupTag extends CupRef {
  /** Eleme turundaki eşleşme sayısı (1 final, 2 yarı final …); ön elemede -1, grup maçında 0. */
  left: number;
  /** Penaltı atışları [ev, deplasman]; yoksa boş. */
  pens: number[];
}

export function cupRef(state: GameState, cup: Cup): CupRef {
  return {
    id: cup.id, kind: cup.kind, nation: cup.nation, nationName: cup.nation >= 0 ? state.nations[cup.nation]!.name : '',
    mine: cup.clubs.includes(state.user.clubId),
  };
}

export function cupTag(state: GameState, f: Fixture): CupTag | null {
  const cup = f.cup >= 0 ? state.cups[f.cup] : undefined;
  if (!cup) return null;
  const index = f.round - cup.groupRounds - 1;
  const tie = index >= 0 ? cup.rounds[index]?.ties.find((t) => t.fixture === f.id) : undefined;
  return { ...cupRef(state, cup), left: index >= 0 ? roundSize(cup, index) : 0, pens: tie ? [...tie.pens] : [] };
}

export function cupsView(state: GameState): CupRef[] {
  return state.cups.map((cup) => cupRef(state, cup));
}

export interface CupRowView {
  club: ClubRef;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}

export interface CupTieView {
  fixture: number;
  home: ClubRef;
  away: ClubRef;
  played: boolean;
  hg: number;
  ag: number;
  pens: number[];
  /** Tur atlayan kulübün kimliği; oynanmadıysa -1. */
  winner: number;
}

export interface CupRoundView {
  /** Turdaki eşleşme sayısı (1 final, 2 yarı final …); ön elemede -1. */
  left: number;
  date: DateView;
  /** Kura çekilmediyse boş. */
  ties: CupTieView[];
}

/** Ülke sıralaması satırı: son beş sezonun katsayı toplamı (yüzde bir puan) ve son sezonun katsayısı. */
export interface NationRankRow {
  nation: number;
  name: string;
  total: number;
  last: number;
}

export interface CupView {
  cup: CupRef;
  cups: CupRef[];
  groups: { rows: CupRowView[] }[];
  /** Gruptan çıkan takım sayısı. */
  advance: number;
  rounds: CupRoundView[];
  winner: ClubRef | null;
  userClub: number;
  /** Kıta kupalarında ülke sıralaması (katılım kontenjanını belirler); ulusal kupalarda boş. */
  ranking: NationRankRow[];
}

export function cupView(state: GameState, id = 0): CupView {
  const cup = state.cups[id];
  if (!cup) throw new EngineError('game.badCommand', { reason: 'noCup' });
  return {
    cup: cupRef(state, cup),
    cups: cupsView(state),
    groups: cup.groups.map((group) => ({
      rows: group.table.map((r) => ({ club: clubRef(state.clubs[r.club]!), p: r.p, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, pts: r.pts })),
    })),
    advance: cup.groups.length > 0 ? 2 : 0,
    rounds: cup.rounds.map((round, index) => ({
      left: roundSize(cup, index),
      date: dateView(round.day),
      ties: round.ties.map((tie) => {
        const f = state.fixtures[tie.fixture]!;
        return {
          fixture: tie.fixture, home: clubRef(state.clubs[tie.home]!), away: clubRef(state.clubs[tie.away]!),
          played: f.played, hg: f.hg, ag: f.ag, pens: [...tie.pens], winner: tie.winner,
        };
      }),
    })),
    winner: clubRefById(state, cup.winner >= 0 ? cup.winner : null),
    userClub: state.user.clubId,
    ranking: cup.nation >= 0 ? [] : nationRanking(state).map((n) => {
      const coef = state.nations[n]!.coef;
      return { nation: n, name: state.nations[n]!.name, total: coef.reduce((a, b) => a + b, 0), last: coef[coef.length - 1] ?? 0 };
    }),
  };
}
