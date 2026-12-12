/**
 * Eleme eşleşmesinin sonucu, parçalarına ayrılmış: normal süre, (varsa) uzatma, toplam skor, penaltı serisi ve
 * turu geçen takım. Bunlar birbirine karışmaz: 1–1 biten, uzatmada 2–1 olan maçın normal süre skoru 1–1'dir;
 * penaltılarla kazanılan maç berabere bitmiş bir maçtır ama tur atlatır; rövanşı 0–1 kaybeden takım toplamda
 * 3–1 ile turu geçmiş olabilir. Basın, yönetim, moral ve ekranlar sonucu buradan okur.
 */

import type { ClubId, Fixture, GameState } from '../model/state';
import { tieOf } from './cup';

/** Turun nasıl belirlendiği. */
export const TIE_BY = { open: 0, normal: 1, extra: 2, pens: 3 } as const;

export interface TieResult {
  /** 0 tek maç, 1 çift maçlı turun ilk maçı, 2 rövanş. */
  leg: number;
  /** Bu maçın normal süre (90 dk) skoru [ev, deplasman]. */
  normal: [number, number];
  /** Bu maçta uzatmada atılan goller [ev, deplasman]; uzatma oynanmadıysa null. */
  extra: [number, number] | null;
  /** Bu maçın son skoru (uzatma dahil, penaltılar hariç). */
  final: [number, number];
  /** Rövanşta ilk maçın skoru, bu maçın [ev, deplasman] sırasıyla; aksi halde null. */
  first: [number, number] | null;
  /** Toplam skor (rövanşta iki maç, uzatma dahil), bu maçın [ev, deplasman] sırasıyla; tek maçta maçın skoru. */
  agg: [number, number];
  /** Penaltı serisi, bu maçın [ev, deplasman] sırasıyla; atılmadıysa null. */
  pens: [number, number] | null;
  /** Turu geçen kulüp; henüz belli değilse (ilk maç) -1. */
  winner: ClubId;
  /** TIE_BY: 0 belli değil, 1 normal sürede (skor ya da toplam skor), 2 uzatmada, 3 penaltılarla. */
  by: number;
}

/** Oynanmış eleme maçının ayrıştırılmış sonucu; lig, grup ya da oynanmamış maçta null. */
export function tieResult(state: GameState, fixture: Fixture): TieResult | null {
  if (!fixture.played) return null;
  const tie = tieOf(state, fixture);
  if (!tie) return null;
  const leg = tie.second < 0 ? 0 : tie.fixture === fixture.id ? 1 : 2;
  const final: [number, number] = [fixture.hg, fixture.ag];
  if (leg === 1) return { leg, normal: final, extra: null, final, first: null, agg: final, pens: null, winner: -1, by: TIE_BY.open };
  const extra: [number, number] | null = tie.extra.length === 2 ? [tie.extra[0]!, tie.extra[1]!] : null;
  const normal: [number, number] = extra ? [fixture.hg - extra[0], fixture.ag - extra[1]] : final;
  const opener = leg === 2 ? state.fixtures[tie.fixture] : undefined;
  const first: [number, number] | null = opener ? [opener.ag, opener.hg] : null;
  const agg: [number, number] = first ? [final[0] + first[0], final[1] + first[1]] : final;
  const pens: [number, number] | null = tie.pens.length === 2 ? [tie.pens[0]!, tie.pens[1]!] : null;
  const by = tie.winner < 0 ? TIE_BY.open : pens ? TIE_BY.pens : extra ? TIE_BY.extra : TIE_BY.normal;
  return { leg, normal, extra, final, first, agg, pens, winner: tie.winner, by };
}

/** Maçın kendi sonucu (uzatma dahil, penaltılar hariç): 2 kazandı, 1 berabere, 0 kaybetti. */
export function matchOutcome(fixture: Fixture, club: ClubId): number {
  const mine = fixture.home === club ? fixture.hg : fixture.ag;
  const theirs = fixture.home === club ? fixture.ag : fixture.hg;
  return mine > theirs ? 2 : mine === theirs ? 1 : 0;
}

/**
 * Sonucun kulüp için anlamı: turu belirleyen eleme maçında tur atlayan kazanmış (2), elenen kaybetmiş (0)
 * sayılır — maçın kendi skoru ne olursa olsun (rövanşı kaybedip tur atlayan kazanmıştır, rövanşta berabere
 * kalıp elenen kaybetmiştir, penaltılarla kazanan kazanmıştır). Diğer bütün maçlarda maçın kendi sonucudur.
 */
export function stakeOutcome(state: GameState, fixture: Fixture, club: ClubId): number {
  const result = tieResult(state, fixture);
  if (result && result.winner >= 0) return result.winner === club ? 2 : 0;
  return matchOutcome(fixture, club);
}

/**
 * Sonucun nasıl geldiği, kulübün bakışıyla (basın ve ekranlar bununla yorumlar): maçın kendi skoru ile turun
 * sonucu ayrıştığında ya da tur uzatmada / penaltılarda belirlendiğinde dolar; sıradan sonuçta `none`.
 */
export const TIE_STORY = {
  none: 0, wonPens: 1, lostPens: 2, wonExtra: 3, lostExtra: 4, throughDespiteLoss: 5, outDespiteDraw: 6, outDespiteWin: 7,
  throughAfterDraw: 8,
} as const;

export function tieStory(state: GameState, fixture: Fixture, club: ClubId): number {
  const result = tieResult(state, fixture);
  if (!result || result.winner < 0) return TIE_STORY.none;
  const through = result.winner === club;
  if (result.by === TIE_BY.pens) return through ? TIE_STORY.wonPens : TIE_STORY.lostPens;
  if (result.by === TIE_BY.extra) return through ? TIE_STORY.wonExtra : TIE_STORY.lostExtra;
  const own = matchOutcome(fixture, club);
  if (through) return own === 0 ? TIE_STORY.throughDespiteLoss : own === 1 ? TIE_STORY.throughAfterDraw : TIE_STORY.none;
  return own === 1 ? TIE_STORY.outDespiteDraw : own === 2 ? TIE_STORY.outDespiteWin : TIE_STORY.none;
}
