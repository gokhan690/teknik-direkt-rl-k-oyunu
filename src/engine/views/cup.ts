/** Kupa görünümleri: kupa listesi, gruplar, eleme turları ve fikstürlerdeki kupa etiketi. */

import { EngineError } from '../model/errors';
import type { Cup, CupRound, Fixture, GameState } from '../model/state';
import { continentalCupOf, nationRanking, roundSize, shownKind, STAGE_PRE, STAGE_QUAL, stageOf, tieOf } from '../comp/cup';
import { hasPlayoffRound, isEuropean } from '../comp/regions';
import { tieResult } from '../comp/tie';
import { clubRef, clubRefById, dateView, type ClubRef, type DateView } from './common';
import { cupRulesView, type CupRulesView } from './cupRules';
import { euroRegView, type RegListRow, type RegListView } from './regList';

export interface CupRef {
  id: number;
  /** 0 ulusal kupa, 1 süper kupa, 2–4 Avrupa kupası (üst, orta, alt), 5–6 play-off, 7 Asya, 8 Güney Amerika, 9 Kuzey Amerika kupası. */
  kind: number;
  /** Ülke kimliği ve adı; kıta kupalarında -1 ve boş. */
  nation: number;
  nationName: string;
  /** Kullanıcının kulübü katılıyor mu. */
  mine: boolean;
}

/** Fikstür satırındaki kupa bilgisi. */
export interface CupTag extends CupRef {
  /**
   * Eleme turundaki eşleşme sayısı (1 final, 2 yarı final …); grup maçında 0, ulusal ön elemede -1, lig aşaması
   * sonrası play-off turunda -2, kıta ön elemesinde -3, lig aşaması maçında -4.
   */
  left: number;
  /** Penaltı atışları [ev, deplasman]; yoksa boş. Çift maçlı turda yalnızca rövanşta dolar. */
  pens: number[];
  /** 0 tek maç, 1 çift maçlı turun ilk maçı, 2 rövanş. */
  leg: number;
  /** Rövanşta ilk maçın skoru, bu maçın [ev, deplasman] sırasıyla; aksi halde boş. */
  first: number[];
  /** Oynanmış ve turu belirlemiş eleme maçının ayrıştırılmış sonucu; ilk maçta, grup maçında ve oynanmamış maçta null. */
  tie: TieView | null;
}

/**
 * Turu belirleyen maçın parçaları, hepsi bu maçın [ev, deplasman] sırasıyla: normal süre, uzatma golleri (yoksa
 * boş), toplam skor (rövanşta iki maç), penaltı serisi (yoksa boş), turu geçen taraf (0 ev, 1 deplasman) ve turun
 * nasıl belirlendiği (1 normal sürede, 2 uzatmada, 3 penaltılarla).
 */
export interface TieView {
  normal: number[];
  extra: number[];
  agg: number[];
  pens: number[];
  winner: number;
  by: number;
}

export function tieView(state: GameState, f: Fixture): TieView | null {
  const result = tieResult(state, f);
  if (!result || result.winner < 0) return null;
  return {
    normal: [...result.normal], extra: result.extra ? [...result.extra] : [], agg: [...result.agg],
    pens: result.pens ? [...result.pens] : [], winner: result.winner === f.home ? 0 : 1, by: result.by,
  };
}

export function cupRef(state: GameState, cup: Cup): CupRef {
  return {
    id: cup.id, kind: shownKind(state, cup), nation: cup.nation, nationName: cup.nation >= 0 ? state.nations[cup.nation]!.name : '',
    mine: cup.clubs.includes(state.user.clubId),
  };
}

export function cupTag(state: GameState, f: Fixture): CupTag | null {
  const cup = f.cup >= 0 ? state.cups[f.cup] : undefined;
  if (!cup) return null;
  const tie = tieOf(state, f);
  const leg = !tie || tie.second < 0 ? 0 : tie.fixture === f.id ? 1 : 2;
  const opener = tie && leg === 2 ? state.fixtures[tie.fixture] : undefined;
  return {
    ...cupRef(state, cup),
    left: stageOf(cup, f),
    pens: tie && leg !== 1 ? [...tie.pens] : [],
    leg,
    first: opener?.played ? [opener.ag, opener.hg] : [],
    tie: tieView(state, f),
  };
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
  /** Penaltı atışları [ev, deplasman] (eşleşmenin sırasıyla); yoksa boş. */
  pens: number[];
  /** Uzatmada atılan goller, eşleşmenin [ev, deplasman] sırasıyla; uzatma oynanmadıysa boş. Skorlara dahildir. */
  extra: number[];
  /** Tur atlayan kulübün kimliği; oynanmadıysa -1. */
  winner: number;
  /** Rövanş (çift maçlı turda): skor eşleşmenin [ev, deplasman] sırasıyladır; tek maçta null. */
  second: { fixture: number; played: boolean; hg: number; ag: number } | null;
  /** İki maç da oynandıysa toplam skor [ev, deplasman]; aksi halde boş. */
  agg: number[];
}

export interface CupRoundView {
  /** Turdaki eşleşme sayısı (1 final, 2 yarı final …); ön elemede -1. */
  left: number;
  date: DateView;
  /** 1 tek maç, 2 çift maç. */
  legs: number;
  /** Kura çekilmediyse boş. */
  ties: CupTieView[];
  /** İki yollu ön elemede şampiyonlar yolunun eşleşme sayısı (ilk eşleşmeler; kalanı lig yolu); tek yolluysa 0. */
  path: number;
  /** Kullanıcının kulübü kuraya bu turda girecek (kura henüz çekilmedi). */
  enter: boolean;
}

/** Kıta kupası listesindeki bir oyuncu satırı (kullanıcının kadrosu). */
/** Kıta kupası listesinin oyuncu satırı (bkz. `views/registration.ts`: yetişme düzeyi dahil). */
export type EuroListRow = RegListRow;

/** Kullanıcının kıta kupası listesi: lig aşamasından itibaren yalnızca listedekiler ve gençler oynar. */
export type EuroListView = RegListView;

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
  /** Tek tablolu lig aşaması mı (kıta kupaları); değilse dörder takımlı gruplar (ya da hiç grup yok). */
  phase: boolean;
  /** Lig aşamasında takım başına maç sayısı (lig aşaması yoksa 0). */
  phaseMatches: number;
  /** Gruptan / lig aşamasından doğrudan çıkan takım sayısı ve (lig aşamasında) play-off oynayacak takım sayısı. */
  advance: number;
  playoff: number;
  /** Play-off'tan önceki ön turlar (V4.1 / D9.2), oynanış sırasıyla; yoksa boş. */
  pre: CupRoundView[];
  /** Kıta ön elemesi (çift maçlı); yoksa null. */
  qual: CupRoundView | null;
  rounds: CupRoundView[];
  /** Kullanıcının kulübü bu kupada ve listesi kurulduysa liste; aksi halde null. */
  list: EuroListView | null;
  winner: ClubRef | null;
  userClub: number;
  /** Avrupa kupalarında ülke sıralaması (katılım kontenjanını belirler); ötekilerde boş. */
  ranking: NationRankRow[];
  /** Kupanın bu sezon uygulanan kuralları ve başlık başına kaynak durumu (bkz. `views/cupRules.ts`). */
  rules: CupRulesView;
}

function roundView(state: GameState, cup: Cup, round: CupRound, left: number): CupRoundView {
  const waits = left <= STAGE_PRE ? cup.pre?.[STAGE_PRE - left]?.enter : left === STAGE_QUAL ? cup.wait : undefined;
  const champs = left <= STAGE_PRE || left === STAGE_QUAL ? round.ties.filter((t) => cup.champs?.includes(t.home) && cup.champs.includes(t.away)).length : 0;
  return {
    path: champs < round.ties.length ? champs : 0,
    enter: round.ties.length === 0 && waits !== undefined && waits.includes(state.user.clubId),
    left,
    date: dateView(round.day),
    legs: round.legs,
    ties: round.ties.map((tie) => {
      const f = state.fixtures[tie.fixture]!;
      const ret = tie.second >= 0 ? state.fixtures[tie.second]! : null;
      const both = ret !== null && f.played && ret.played;
      return {
        fixture: tie.fixture, home: clubRef(state.clubs[tie.home]!), away: clubRef(state.clubs[tie.away]!),
        played: f.played, hg: f.hg, ag: f.ag,
        // Atışlar rövanşın sahasında atılır: eşleşmenin sırasına çevrilir.
        pens: ret && tie.pens.length === 2 ? [tie.pens[1]!, tie.pens[0]!] : [...tie.pens],
        extra: ret && tie.extra.length === 2 ? [tie.extra[1]!, tie.extra[0]!] : [...tie.extra],
        winner: tie.winner,
        second: ret ? { fixture: ret.id, played: ret.played, hg: ret.ag, ag: ret.hg } : null,
        agg: both ? [f.hg + ret.ag, f.ag + ret.hg] : [],
      };
    }),
  };
}

function euroListView(state: GameState, cup: Cup): EuroListView | null {
  const club = state.clubs[state.user.clubId]!;
  if (club.euro.length === 0 || continentalCupOf(state, club.id) !== cup) return null;
  return euroRegView(state);
}

export function cupView(state: GameState, id = 0): CupView {
  const cup = state.cups[id];
  if (!cup) throw new EngineError('game.badCommand', { reason: 'noCup' });
  const phase = cup.direct > 0;
  const first = cup.rounds[0];
  return {
    cup: cupRef(state, cup),
    cups: cupsView(state),
    groups: cup.groups.map((group) => ({
      rows: group.table.map((r) => ({ club: clubRef(state.clubs[r.club]!), p: r.p, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, pts: r.pts })),
    })),
    phase,
    phaseMatches: phase ? cup.groupRounds : 0,
    advance: phase ? cup.direct : cup.groups.length > 0 ? 2 : 0,
    playoff: hasPlayoffRound(cup) && first ? (first.fixtures.length / first.legs) * 2 : 0,
    pre: (cup.pre ?? []).map((round, j) => roundView(state, cup, round, STAGE_PRE - j)),
    qual: cup.qual ? roundView(state, cup, cup.qual, STAGE_QUAL) : null,
    rounds: cup.rounds.map((round, index) => roundView(state, cup, round, roundSize(cup, index))),
    list: cup.nation < 0 ? euroListView(state, cup) : null,
    winner: clubRefById(state, cup.winner >= 0 ? cup.winner : null),
    userClub: state.user.clubId,
    ranking: !isEuropean(cup) ? [] : nationRanking(state).map((n) => {
      const coef = state.nations[n]!.coef;
      return { nation: n, name: state.nations[n]!.name, total: coef.reduce((a, b) => a + b, 0), last: coef[coef.length - 1] ?? 0 };
    }),
    rules: cupRulesView(state, cup),
  };
}
