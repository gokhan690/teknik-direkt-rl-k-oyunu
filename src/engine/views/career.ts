/** Kariyer görünümü: yönetimin beklentisi ve güveni, menajer itibarı, açık işler. */

import { canTakeJob, openJobs } from '../career/jobs';
import { BALANCE } from '../balance';
import { europeReached, stageCode } from '../career/board';
import { continentalCupOf, isContinental } from '../comp/cup';
import { wageBill } from '../finance/finance';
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

/** Yönetimin güven değişimi ve gerekçesi (`kind` ve `a`/`b`/`c` için bkz. `BoardNote`). */
export interface BoardNoteView {
  date: DateView;
  kind: number;
  delta: number;
  a: number;
  b: number;
  c: number;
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
    /** Kıta kupası hedefi: kupa türü, beklenen aşama kodu ve şu ana kadar ulaşılan aşama (kupa türüyle); kupa yoksa null. */
    europe: { cup: number; goal: number; nowCup: number; now: number } | null;
    /** Sezon başında tanınan haftalık maaş bütçesi ve bugünkü maaş faturası (bütçe bilinmiyorsa null). */
    wages: { goal: number; bill: number } | null;
    /** Güven değişimleri ve gerekçeleri, en yeni başta. */
    notes: BoardNoteView[];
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

export function careerView(state: GameState, limit = 12): CareerView {
  const club = state.clubs[state.user.clubId]!;
  const table = state.comps[club.comp]!.table;
  const index = table.findIndex((r) => r.club === club.id);
  const c = club.board.confidence;
  const board = club.board;
  const start = board.euroCup >= 0 ? state.cups.find((x) => isContinental(x) && x.kind === board.euroCup) : undefined;
  const now = start ? continentalCupOf(state, club.id) ?? start : undefined;
  const notes: BoardNoteView[] = [];
  for (let i = board.notes.length - 1; i >= 0 && notes.length < limit; i--) {
    const n = board.notes[i]!;
    notes.push({ date: dateView(n.day), kind: n.kind, delta: n.delta, a: n.a, b: n.b, c: n.c });
  }
  return {
    club: clubRef(club),
    rep: repStars(state.user.rep),
    since: dateView(state.user.since),
    fired: state.user.fired,
    board: {
      target: club.board.target, pos: index + 1, played: index >= 0 ? table[index]!.p : 0, confidence: c,
      mood: c < B.fireAtSeason ? 0 : c < 50 ? 1 : c < 75 ? 2 : 3, warned: club.board.warned,
      europe: start && now && board.euroGoal >= 0
        ? { cup: start.kind, goal: stageCode(start, board.euroGoal), nowCup: now.kind, now: stageCode(now, europeReached(now, club.id)) }
        : null,
      wages: board.wageGoal > 0 ? { goal: board.wageGoal, bill: wageBill(state, club) } : null,
      notes,
    },
    jobs: openJobs(state).map((j) => jobRow(state, j)),
  };
}

