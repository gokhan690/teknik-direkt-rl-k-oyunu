/** Kariyer görünümü: yönetimin beklentisi ve güveni, menajer itibarı, açık işler. */

import { canTakeJob, openJobs } from '../career/jobs';
import { BALANCE } from '../balance';
import { BOARD_NOTE, dangerZone, europeOut, europeReached, stageCode, wageGoalOf } from '../career/board';
import { continentalCupOf, isContinental } from '../comp/cup';
import { wageBill } from '../finance/finance';
import type { Club, GameState } from '../model/state';
import { clubRef, dateView, repStars, type ClubRef, type DateView } from './common';
import { compRef, type CompRef } from './comp';
import { moodOf, nationalPastView, nationRef, type NationalPastView, type NationRef } from './national';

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

/**
 * Yönetim güveninin gerekçe başlıkları: 0 lig hedefi (aylık ve sezon sonu), 1 Avrupa hedefi, 2 kupa,
 * 3 mali durum (maaş bütçesi), 4 sözler (basına verilen söz ve maç önü iddiası), 5 basın toplantıları.
 */
export const BOARD_SOURCE = { league: 0, europe: 1, cup: 2, finance: 3, promises: 4, press: 5 } as const;
const SOURCE_OF: Record<number, number> = {
  [BOARD_NOTE.leagueMonth]: BOARD_SOURCE.league, [BOARD_NOTE.leagueSeason]: BOARD_SOURCE.league, [BOARD_NOTE.europe]: BOARD_SOURCE.europe,
  [BOARD_NOTE.cup]: BOARD_SOURCE.cup, [BOARD_NOTE.budget]: BOARD_SOURCE.finance, [BOARD_NOTE.pledge]: BOARD_SOURCE.promises,
  [BOARD_NOTE.promise]: BOARD_SOURCE.promises, [BOARD_NOTE.cupUpset]: BOARD_SOURCE.cup, [BOARD_NOTE.press]: BOARD_SOURCE.press,
};

/** Bir gerekçe başlığının saklanan kayıtlardaki toplamı. */
export interface BoardSourceView {
  /** `BOARD_SOURCE`. */
  source: number;
  /** Güvene toplam etkisi ve kayıt sayısı. */
  delta: number;
  count: number;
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
    /** İki konferanslı lig: hedef ve sıra konferansın değil, ligin genel tablosunundur. */
    overall: boolean;
    pos: number;
    played: number;
    /** 0..100. */
    confidence: number;
    /** 0 tehlikede, 1 kaygılı, 2 memnun, 3 çok memnun. */
    mood: number;
    warned: boolean;
    /** Kıta kupası hedefi: kupa türü, beklenen aşama kodu, şu ana kadar ulaşılan aşama (kupa türüyle) ve elenip elenmediği; kupa yoksa null. */
    europe: { cup: number; goal: number; nowCup: number; now: number; out: boolean } | null;
    /** Sezon başında tanınan (sezon içinde kaydırılıp yeni maaşa giden payla) haftalık maaş bütçesi ve bugünkü maaş faturası (bütçe bilinmiyorsa null). */
    wages: { goal: number; bill: number } | null;
    /** Tehlike bölgesinin ilk sırası; `real`: bu sıradan aşağısı küme düşer, değilse yalnız yönetimin güveni düşer. */
    danger: { from: number; real: boolean } | null;
    /** İlk aylık değerlendirme için oynanmış olması gereken en az lig maçı. */
    firstAt: number;
    /** Güven değişimleri ve gerekçeleri, en yeni başta. */
    notes: BoardNoteView[];
    /**
     * Saklanan bütün kayıtların (en çok `MAX_BOARD_NOTES`) gerekçe başlığına göre toplamı, `BOARD_SOURCE` sırasıyla;
     * hiç kaydı olmayan başlık da yer alır (0). `since`: en eski saklanan kaydın tarihi; kayıt yoksa null.
     */
    sources: BoardSourceView[];
    since: DateView | null;
  };
  jobs: JobRow[];
  /** Milli takım hocalığı: süren görev, bekleyen teklif ve biten görevler. */
  national: {
    job: { nation: NationRef; since: DateView; confidence: number; mood: number; p: number; w: number; d: number; l: number; titles: number } | null;
    offer: { nation: NationRef; days: number } | null;
    past: NationalPastView[];
  };
}

function jobRow(state: GameState, club: Club): JobRow {
  const comp = state.comps[club.comp]!;
  return {
    club: clubRef(club), comp: compRef(state, comp.id), pos: comp.table.findIndex((r) => r.club === club.id) + 1,
    rep: repStars(club.rep), open: canTakeJob(state, club),
  };
}

function nationalCareer(state: GameState): CareerView['national'] {
  const { job, offer } = state.intl;
  return {
    job: job && {
      nation: nationRef(state, job.nation), since: dateView(job.since), confidence: job.confidence, mood: moodOf(job.confidence), p: job.p, w: job.w, d: job.d, l: job.l,
      titles: job.titles,
    },
    offer: offer && { nation: nationRef(state, offer.nation), days: Math.max(0, offer.until - state.today) },
    past: nationalPastView(state),
  };
}

export function careerView(state: GameState, limit = 12): CareerView {
  const club = state.clubs[state.user.clubId]!;
  const comp = state.comps[club.comp]!;
  const table = comp.table;
  const danger = dangerZone(state, comp);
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
  const sources: BoardSourceView[] = Object.values(BOARD_SOURCE).map((source) => ({ source, delta: 0, count: 0 }));
  for (const n of board.notes) {
    const row = sources[SOURCE_OF[n.kind] ?? -1];
    if (!row) continue;
    row.delta += n.delta;
    row.count++;
  }
  return {
    club: clubRef(club),
    rep: repStars(state.user.rep),
    since: dateView(state.user.since),
    fired: state.user.fired,
    board: {
      target: club.board.target, overall: comp.conf !== undefined, pos: index + 1, played: index >= 0 ? table[index]!.p : 0, confidence: c,
      mood: c < B.fireAtSeason ? 0 : c < 50 ? 1 : c < 75 ? 2 : 3, warned: club.board.warned,
      europe: start && now && board.euroGoal >= 0
        ? { cup: start.kind, goal: stageCode(start, board.euroGoal), nowCup: now.kind, now: stageCode(now, europeReached(now, club.id)), out: europeOut(now, club.id) }
        : null,
      wages: board.wageGoal > 0 ? { goal: wageGoalOf(state, club), bill: wageBill(state, club) } : null,
      danger: danger.size > 0 ? { from: comp.clubs.length - danger.size + 1, real: danger.real } : null,
      firstAt: B.minGames,
      notes,
      sources,
      since: board.notes.length > 0 ? dateView(board.notes[0]!.day) : null,
    },
    jobs: openJobs(state).map((j) => jobRow(state, j)),
    national: nationalCareer(state),
  };
}

