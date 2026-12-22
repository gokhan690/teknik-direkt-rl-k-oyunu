/**
 * Yönetimin değerlendirmesi: sezon başı hedefleri ve güven değişimlerinin gerekçe kaydı. Lig sırası hedefi
 * `setTargets`'te konur; burada kıta kupasında beklenen aşama ile sezon sonu kıta kupası ve bütçe değerlendirmesi
 * hesaplanır. Güveni değiştiren her karar (aylık lig, sezon sonu lig / kıta kupası / kupa / bütçe, basın)
 * kullanıcının kulübünde gerekçesiyle `board.notes`'a yazılır; arayüz bunu "neden değişti" diye gösterir.
 */

import { BALANCE } from '../balance';
import { continentalCupOf, CUP, isContinental, roundSize, STAGE_PHASE, STAGE_QUAL } from '../comp/cup';
import { clamp } from '../core/detMath';
import { wageBill, wageRatio } from '../finance/finance';
import { MAX_BOARD_NOTES, type Club, type Cup, type GameState } from '../model/state';

const B = BALANCE.board;

/** Gerekçe türleri (`BoardNote.kind`). */
export const BOARD_NOTE = { leagueMonth: 0, leagueSeason: 1, europe: 2, cup: 3, budget: 4, press: 5, pledge: 6, promise: 7 } as const;
/** Sezon sonu bütçe değerlendirmesinin sonucu. */
export const BUDGET = { kept: 0, over: 1, rule: 2 } as const;
/** Aşama kodu: kupayı kazanmak (öteki kodlar `cup.ts` tur kodlarıdır). */
export const STAGE_WINNER = 100;

/** Kullanıcının kulübünde güven değişiminin gerekçesini yazar (güveni değiştirmez). Aynı günün basın notları birleşir. */
export function logBoard(state: GameState, club: Club, kind: number, delta: number, a = 0, b = 0, c = 0): void {
  if (club.id !== state.user.clubId) return;
  const notes = club.board.notes;
  const last = notes[notes.length - 1];
  if (kind === BOARD_NOTE.press && last && last.kind === kind && last.day === state.today) {
    last.delta += delta;
    if (last.delta === 0) notes.pop();
    return;
  }
  // Aylık lig değerlendirmesi değişim 0 olsa da yazılır (hedefin bir-iki sıra altı: "değişim yok" gerekçesi görünür).
  if (delta === 0 && kind !== BOARD_NOTE.europe && kind !== BOARD_NOTE.budget && kind !== BOARD_NOTE.leagueSeason && kind !== BOARD_NOTE.leagueMonth) return;
  notes.push({ day: state.today, kind, delta, a, b, c });
  if (notes.length > MAX_BOARD_NOTES) notes.splice(0, notes.length - MAX_BOARD_NOTES);
}

function cupOfKind(state: GameState, kind: number): Cup | undefined {
  return state.cups.find((c) => isContinental(c) && c.kind === kind);
}

/** Aşama ölçeğinin en üst basamağı (şampiyonluk). */
function topLevel(cup: Cup): number {
  return 2 + cup.rounds.length;
}

/** O basamağa (ya da ötesine) kalan takım sayısı: 0 katılan herkes, 1 lig aşaması, 2+i eleme turu i, en üstü şampiyon. */
function reach(state: GameState, cup: Cup, level: number): number {
  // Play-off ve ön turların eşleşme sayısı kuradan önce de yer tutuculardan bilinir (V4.1 / D9.2: geç çekilen kura).
  const tieCount = (round: { fixtures: number[]; legs: number } | null | undefined) => (round ? round.fixtures.length / round.legs : 0);
  const qual = tieCount(cup.qual) + (cup.pre ?? []).reduce((n, r) => n + tieCount(r), 0);
  const upper = cupOfKind(state, cup.kind - 1);
  const drop = tieCount(upper?.qual);
  // Üst kupanın ön turlarından düşecek, henüz kupaya yazılmamış kulüpler (alt kupa, play-off kurasından önce).
  const top = (cup.late ?? 0) > 0 ? cupOfKind(state, CUP.contA) : undefined;
  const arrived = top ? cup.clubs.filter((id) => (top.pre ?? []).some((r) => r.enter.includes(id))).length : 0;
  const pending = Math.max(0, (cup.late ?? 0) - arrived);
  const clubs = cup.clubs.length + pending;
  if (level <= 0) return clubs + drop;
  if (level === 1) return clubs - qual + drop;
  if (level >= topLevel(cup)) return 1;
  const round = cup.rounds[level - 2]!;
  const ties = round.fixtures.length / round.legs;
  // Play-off turunu oynayanlar ve o turu oynamadan geçenler birlikte "lig aşamasını geçenler"dir.
  return level === 2 ? ties * 2 + cup.direct : ties * 2;
}

function inQualifying(cup: Cup, club: number): boolean {
  if (cup.wait?.includes(club) || cup.pre?.some((r) => r.enter.includes(club))) return true;
  return cup.qual !== null && cup.qual.ties.some((t) => t.home === club || t.away === club);
}

/**
 * Sezon başı beklentisi: kulübün kupadaki itibar sırası, bir basamağa kalan takım sayısının `euroShare` katı
 * içindeyse o basamak beklenir. En düşük beklenti kulübün kupaya girdiği basamaktır.
 */
export function europeGoal(state: GameState, cup: Cup, club: number): number {
  const ranked = [...cup.clubs].sort((a, b) => state.clubs[b]!.rep - state.clubs[a]!.rep || a - b);
  const rank = ranked.indexOf(club) + 1;
  const entry = inQualifying(cup, club) ? 0 : 1;
  for (let level = topLevel(cup); level > entry; level--) {
    if (rank <= reach(state, cup, level) * B.euroShare) return level;
  }
  return entry;
}

/** Kulübün kupada ulaştığı basamak (sezon içinde: şu ana kadar). */
export function europeReached(cup: Cup, club: number): number {
  if (cup.winner === club) return topLevel(cup);
  for (let i = cup.rounds.length - 1; i >= 0; i--) {
    if (cup.rounds[i]!.ties.some((t) => t.home === club || t.away === club)) return 2 + i;
  }
  if (cup.direct > 0 && cup.byes.includes(club)) return 3;
  return cup.groups.length > 0 && cup.groups[0]!.clubs.includes(club) ? 1 : 0;
}

/** Basamağın arayüz kodu: ön eleme, lig aşaması, tur kodu (`roundSize`) ya da şampiyonluk. */
export function stageCode(cup: Cup, level: number): number {
  if (level <= 0) return STAGE_QUAL;
  if (level === 1) return STAGE_PHASE;
  if (level >= topLevel(cup)) return STAGE_WINNER;
  return roundSize(cup, level - 2);
}

/** Sezon fikstürü kurulunca: her kulübün kıta kupası ve o kupada beklenen aşama (kupası olmayanda -1). */
export function setEuropeGoals(state: GameState): void {
  for (const club of state.clubs) {
    club.board.euroCup = -1;
    club.board.euroGoal = -1;
  }
  for (const cup of state.cups) {
    if (!isContinental(cup)) continue;
    for (const id of cup.clubs) {
      const board = state.clubs[id]!.board;
      board.euroCup = cup.kind;
      board.euroGoal = europeGoal(state, cup, id);
    }
  }
}

export interface EuropeResult {
  /** Beklenen ve (başlanan kupanın ölçeğinde) ulaşılan basamak. */
  goal: number;
  level: number;
  /** Arayüz kodları: hedef başlanan kupada, ulaşılan aşama bitirilen kupada. */
  goalStage: number;
  reachedStage: number;
  startKind: number;
  finalKind: number;
  delta: number;
}

/**
 * Kıta kupası değerlendirmesi. Ön elemede elenip alt kupaya düşen kulübün orada ulaştığı basamak bir eksik sayılır
 * (alt kupanın lig aşaması, üst kupanın ön elemesinde kalmakla aynıdır).
 */
export function europeResult(state: GameState, club: Club): EuropeResult | null {
  const board = club.board;
  if (board.euroCup < 0 || board.euroGoal < 0) return null;
  const start = cupOfKind(state, board.euroCup);
  if (!start) return null;
  const final = continentalCupOf(state, club.id) ?? start;
  const reached = europeReached(final, club.id);
  const level = final.kind === start.kind ? reached : Math.max(0, reached - 1);
  return {
    goal: board.euroGoal, level, goalStage: stageCode(start, board.euroGoal), reachedStage: stageCode(final, reached),
    startKind: start.kind, finalKind: final.kind,
    delta: clamp((level - board.euroGoal) * B.euroPerStage, -B.euroMax, B.euroMax),
  };
}

export interface BudgetResult {
  /** `BUDGET` kodu. */
  status: number;
  /** Maaş/gelir kuralı çiğnendiyse oran, yoksa maaş faturasının sezon başı bütçesine oranı (yüzde). */
  pct: number;
  delta: number;
}

/**
 * Sezon sonu bütçe değerlendirmesi: maaş/gelir kuralı çiğnendiyse en ağır ceza; maaş faturası sezon başında
 * tanınan bütçeyi aştıysa ya da kasa eksiye düştüyse ceza; bütçenin içinde kalındıysa prim.
 */
export function budgetResult(state: GameState, club: Club): BudgetResult | null {
  const goal = club.board.wageGoal;
  if (goal <= 0) return null;
  const ratio = wageRatio(club.fin.ledger);
  if (ratio > BALANCE.finance.wageRule) return { status: BUDGET.rule, pct: Math.round(ratio * 100), delta: B.budgetRule };
  const pct = Math.round((wageBill(state, club) * 100) / goal);
  if (pct > 100 || club.fin.balance < 0) return { status: BUDGET.over, pct, delta: B.budgetOver };
  return { status: BUDGET.kept, pct, delta: B.budgetKept };
}
