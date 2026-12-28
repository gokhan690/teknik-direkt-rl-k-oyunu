/** Milli takımlar ve kariyer kayıtları görünümleri. */

import { intlNationCount } from '../world/pack';
import { BALANCE } from '../balance';
import { intlKind, intlPhase, intlWinner, isFinalsSeason, summerKind } from '../intl/intl';
import { cupsWon, seasonClosed } from '../career/records';
import type { GameState } from '../model/state';
import { clubRef, dateView, joinName, playerRow, type ClubRef, type DateView } from './common';
import { nationRef, nationSquad, type NationRef } from './national';
import { isFiller } from '../intl/filler';

export interface IntlFixtureView {
  id: number;
  date: DateView;
  /** 0 grup, 1 yarı final, 2 final, 3 çeyrek final (dünya turnuvası). */
  stage: number;
  home: NationRef | null;
  away: NationRef | null;
  played: boolean;
  score: [number, number];
  /** Penaltılarla kazanan taraf (0/1), yoksa -1. */
  pens: number;
}

export interface IntlSquadRow {
  id: number;
  name: string;
  pos: number;
  /** Genel güç; az tanınan oyuncuda `ovr`–`ovrHi` aralığı. */
  ovr: number;
  ovrHi: number;
  club: ClubRef | null;
  caps: number;
  goals: number;
  mine: boolean;
  /** Geçici oyuncu: oyuncu sayfası yoktur. */
  filler: boolean;
}

export interface IntlView {
  season: number;
  /** Eleme döngüsü: başladığı sezon, turnuvanın oynanacağı yıl, döngünün kaçıncı sezonu (1'den), bu yaz turnuva var mı. */
  cycle: {
    from: number; finalsYear: number; phase: number; phases: number; finals: boolean;
    /** Döngünün çıktığı turnuva (0 kıta, 1 dünya) ve bu sezonun yazı (0 dinlenme yazı, 1 kıta turnuvası, 2 dünya turnuvası). */
    kind: number; summer: number;
  };
  nations: NationRef[];
  table: { nation: NationRef; p: number; w: number; d: number; l: number; gf: number; ga: number; pts: number }[];
  fixtures: IntlFixtureView[];
  /** Seçili ülke ve aday kadrosu (maç oynanmadıysa bugünkü en iyi kadro). */
  nation: number;
  squad: IntlSquadRow[];
  /** `kind`: 0 kıta turnuvası, 1 dünya turnuvası. */
  history: { season: number; kind: number; winner: NationRef; runnerUp: NationRef }[];
  /** Kullanıcının kulübünden çağrılan oyuncu sayısı (bütün ülkeler). */
  called: number;
}

export function intlView(state: GameState, nationArg?: number): IntlView {
  const intl = state.intl;
  const ref = (id: number): NationRef => nationRef(state, id);
  const opt = (id: number) => (id >= 0 && state.nations[id] ? ref(id) : null);
  const userNation = state.clubs[state.user.clubId]!.nation;
  const shown = (n: number | undefined): n is number => n !== undefined && n >= 0 && n < intlNationCount(state);
  // Eleme grubunda olmayan (Avrupa dışı) ülkede çalışan menajere, varsa yönettiği milli takım, yoksa grubun ilk ülkesi açılır.
  const nation = [nationArg, userNation, intl.job?.nation].find(shown) ?? 0;
  const user = state.user.clubId;
  const squad = nationSquad(state, nation).map((p) => {
    const row = playerRow(state, p);
    return {
      id: p.id, name: joinName(p.first, p.last), pos: row.positions[0]!, ovr: row.ovr, ovrHi: row.ovrHi, club: p.clubId === null ? null : clubRef(state.clubs[p.clubId]!),
      caps: p.caps, goals: p.intGoals, mine: p.clubId === user, filler: isFiller(p.id),
    };
  });
  squad.sort((a, b) => a.pos - b.pos || b.ovr - a.ovr || a.id - b.id);
  let called = 0;
  if (intl.fixtures.length > 0) {
    for (let n = 0; n < intlNationCount(state); n++) for (const p of nationSquad(state, n)) if (p.clubId === user) called++;
  }
  const rows = [...intl.table].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.nation - b.nation);
  return {
    season: intl.season,
    cycle: {
      from: intl.cycle, finalsYear: intl.cycle + BALANCE.intl.cycle, phase: intlPhase(state) + 1, phases: BALANCE.intl.cycle,
      finals: isFinalsSeason(state), kind: intlKind(state), summer: summerKind(state),
    },
    nations: state.nations.slice(0, intlNationCount(state)).map((n) => ref(n.id)),
    table: rows.map((r) => ({ nation: ref(r.nation), p: r.p, w: r.w, d: r.d, l: r.l, gf: r.gf, ga: r.ga, pts: r.pts })),
    fixtures: intl.fixtures.map((f) => ({
      id: f.id, date: dateView(f.day), stage: f.stage, home: opt(f.home), away: opt(f.away), played: f.played, score: [f.hg, f.ag],
      pens: f.played && f.hg === f.ag && f.stage > 0 ? (intlWinner(f) === f.home ? 0 : 1) : -1,
    })),
    nation,
    squad,
    history: [...intl.history].reverse().map((h) => ({
      season: h.season, kind: intlKind(state, h.season - (BALANCE.intl.cycle - 1)), winner: ref(h.winner), runnerUp: ref(h.runnerUp),
    })),
    called,
  };
}

export interface RecordsView {
  history: { season: number; club: ClubRef | null; clubName: string; compName: string; pos: number; pts: number; target: number; titles: number }[];
  records: { key: string; value: number; name: string; club: string; season: number }[];
  monthAwards: { season: number; month: number; player: number; name: string; club: ClubRef | null; value: number }[];
  /** Kariyer özeti. */
  seasons: number;
  titles: number;
}

const RECORD_ORDER = ['seasonGoals', 'seasonAssists', 'seasonPoints', 'fee', 'caps', 'intGoals'];

export function recordsView(state: GameState): RecordsView {
  const club = (id: number) => (state.clubs[id] ? clubRef(state.clubs[id]!) : null);
  const history = [...state.user.history].reverse();
  // Süren dönemde kazanılan kupa da sayılır; satırı sezon sonunda ya da kulüpten ayrılırken yazılır.
  let titles = seasonClosed(state) ? 0 : cupsWon(state);
  for (const h of history) titles += h.titles;
  return {
    history: history.map((h) => ({ season: h.season, club: club(h.club), clubName: h.clubName, compName: h.compName, pos: h.pos, pts: h.pts, target: h.target, titles: h.titles })),
    records: RECORD_ORDER.flatMap((key) => state.records.filter((r) => r.key === key)).map((r) => ({ ...r })),
    monthAwards: [...state.monthAwards].reverse().slice(0, 12).map((a) => ({ season: a.season, month: a.month, player: a.player, name: a.name, club: club(a.club), value: a.value })),
    seasons: new Set(history.map((h) => h.season)).size,
    titles,
  };
}
