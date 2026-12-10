/** Kariyer görünümü: yönetimin beklentisi ve güveni, menajer itibarı, açık işler. */

import { canTakeJob, openJobs } from '../career/jobs';
import { BALANCE } from '../balance';
import type { Club, GameState } from '../model/state';
import { clubRef, dateView, repStars, type ClubRef, type DateView } from './common';
import { compRef, type CompRef } from './comp';

const B = BALANCE.board;

export interface JobRow {
  club: ClubRef;
  comp: CompRef;
  pos: number;
  /** Kulüp itibarı, yarım yıldız 1..10. */
  rep: number;
  /** Kullanıcı bu işi alabilir mi (itibarı yetiyor mu). */
  open: boolean;
}

export interface CareerView {
  club: ClubRef;
  /** Menajer itibarı, yarım yıldız 1..10. */
  rep: number;
  since: DateView;
  fired: boolean;
  board: {
    /** Beklenen lig sırası (0: henüz belirlenmedi). */
    target: number;
    pos: number;
    played: number;
    /** 0..100. */
    confidence: number;
    /** 0 tehlikede, 1 kaygılı, 2 memnun, 3 çok memnun. */
    mood: number;
    warned: boolean;
  };
  jobs: JobRow[];
}

function jobRow(state: GameState, club: Club): JobRow {
  const comp = state.comps[club.comp]!;
  return {
    club: clubRef(club), comp: compRef(state, comp.id), pos: comp.table.findIndex((r) => r.club === club.id) + 1,
    rep: repStars(club.rep), open: canTakeJob(state, club),
  };
}

export function careerView(state: GameState): CareerView {
  const club = state.clubs[state.user.clubId]!;
  const table = state.comps[club.comp]!.table;
  const index = table.findIndex((r) => r.club === club.id);
  const c = club.board.confidence;
  return {
    club: clubRef(club),
    rep: repStars(state.user.rep),
    since: dateView(state.user.since),
    fired: state.user.fired,
    board: {
      target: club.board.target, pos: index + 1, played: index >= 0 ? table[index]!.p : 0, confidence: c,
      mood: c < B.fireAtSeason ? 0 : c < 50 ? 1 : c < 75 ? 2 : 3, warned: club.board.warned,
    },
    jobs: openJobs(state).map((j) => jobRow(state, j)),
  };
}

