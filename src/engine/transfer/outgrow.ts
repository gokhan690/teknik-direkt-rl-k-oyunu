/**
 * Kulübünü aşan oyuncu (V4.1 / T2). Kadro düzeyinin belirgin üstündeki oyuncu, açıkça daha büyük bir kulüp ilgilendiğinde
 * (o kulüp onu izliyor) ya da yaz döneminde huzursuzlanır (`wantAway`): satıcının "ilk 11'imi tutarım" tutumu zayıflar,
 * talep değere yaklaşır (pricing.ts), kulüp onunla sözleşme yenilemez; sözleşmesinin son yılında büyük kulüple ön
 * sözleşme imzalar (serbest kalış). Kadro düzeyine indiğinde (kulüp güçlenirse) yatışır. Kullanıcının kulübünün
 * oyuncuları kapsam dışıdır (onların huzuru `dynamics.ts` ile yürür).
 *
 * Kapsam: yalnızca dünyanın en yüksek yetenekli oyuncuları (`starRadar`, `squadPlan.radarTop`).
 */

import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import type { Club, GameState, Player } from '../model/state';
import { wageBill } from '../finance/finance';
import { squadOf } from '../world/lookup';
import { standardTerms } from './contract';
import { fitsWageRoom } from './contractCost';
import { watchKnow } from './insight';
import { foreignCount, foreignLimit, hasForeignRoom } from './market';
import { isPlanned } from './planned';

const OG = BALANCE.outgrow;

/** Kulübün kadro düzeyi: en iyi 16 oyuncunun yetenek ortalaması. */
export function squadLevel(squad: readonly Player[]): number {
  const top = [...squad].sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 16);
  return top.length === 0 ? 0 : top.reduce((s, p) => s + p.ca, 0) / top.length;
}

/** Oyuncu kulübünü aşmış mı (yaş sınırı içinde, kadro düzeyinin `gap` üstünde). */
export function outgrows(state: GameState, p: Player, level: number): boolean {
  return ageOn(p.birth, state.today) <= OG.maxAge && p.ca >= level + OG.gap;
}

/** Açıkça daha büyük (itibarı `bigRep` katı) ve oyuncuyu izleyen bir kulüp var mı. */
function biggerInterest(state: GameState, club: Club, p: Player): boolean {
  for (const other of state.clubs) {
    if (other.id === club.id || other.id === state.user.clubId) continue;
    if (other.rep >= club.rep * OG.bigRep && watchKnow(other, p.id) > 0) return true;
  }
  return false;
}

/**
 * Yabancı oyuncu için alıcının sınırında, bekleyen ön sözleşmeler sayıldıktan sonra yaz başında altyapıdan gelebilecek
 * bir oyuncuya da yer kalıyor mu (ön sözleşme tamamlanırken sınır yeniden denetlenir; bu pay sınırın aşılmasını önler).
 */
let pendingPre: { state: GameState; day: number; byClub: Map<number, number> } | null = null;

function foreignSlack(state: GameState, club: Club, p: Player): boolean {
  if (!hasForeignRoom(state, club, p)) return false;
  const limit = foreignLimit(state, club);
  if (limit <= 0 || p.nation === club.nation) return true;
  if (!pendingPre || pendingPre.state !== state || pendingPre.day !== state.today) {
    const byClub = new Map<number, number>();
    for (const q of state.players) {
      if (q.pre === null) continue;
      const to = state.clubs[q.pre.club];
      if (to && q.nation !== to.nation) byClub.set(to.id, (byClub.get(to.id) ?? 0) + 1);
    }
    pendingPre = { state, day: state.today, byClub };
  }
  return foreignCount(state, club) + (pendingPre.byClub.get(club.id) ?? 0) + 1 < limit;
}

/**
 * Son sözleşme yılındaki huzursuz yıldızın ön sözleşmesi: itibarı `bigRep` katı olan, maaşı karşılayabilen en büyük
 * kulüp (itibar, eşitlikte id). Bulunamazsa sözleşme bitimine kadar bekler.
 */
function preForOutgrown(state: GameState, p: Player, club: Club): boolean {
  let best: Club | null = null;
  let bestTerms: ReturnType<typeof standardTerms> | null = null;
  const age = ageOn(p.birth, state.today);
  for (const other of state.clubs) {
    if (other.id === club.id || other.id === state.user.clubId || other.rep < club.rep * OG.bigRep) continue;
    if (best !== null && (other.rep < best.rep || (other.rep === best.rep && other.id > best.id))) continue;
    if (!foreignSlack(state, other, p)) continue;
    const terms = standardTerms(state, p, other, age >= 30 ? 2 : 3);
    const room = other.fin.wageBudget * 1.05 - wageBill(state, other);
    if (!fitsWageRoom(state, p, terms, room, { pre: true })) continue;
    best = other;
    bestTerms = terms;
  }
  if (best === null || bestTerms === null) return false;
  p.pre = { club: best.id, terms: bestTerms };
  if (pendingPre && p.nation !== best.nation) pendingPre.byClub.set(best.id, (pendingPre.byClub.get(best.id) ?? 0) + 1);
  return true;
}

/** Haftalık: huzursuzluk ve son yıl ön sözleşmesi (yukarıdaki açıklama). Ön sözleşme sayısını döndürür. */
export function outgrowWeek(state: GameState, radar: readonly Player[]): number {
  const levels = new Map<number, number>();
  const seasonEnd = fromYmd(state.season + 1, 6, 30);
  const preSeason = state.today >= fromYmd(state.season + 1, 1, 1) && state.today <= fromYmd(state.season + 1, 6, 15);
  let pre = 0;
  for (const p of radar) {
    if (p.clubId === null || p.clubId === state.user.clubId || p.loan !== null) continue;
    const club = state.clubs[p.clubId]!;
    let level = levels.get(club.id);
    if (level === undefined) {
      level = squadLevel(squadOf(state, club));
      levels.set(club.id, level);
    }
    if (!p.wantAway) {
      if (!outgrows(state, p, level)) continue;
      if (state.transfers.window !== 1 && !biggerInterest(state, club, p)) continue;
      p.wantAway = true;
    } else if (p.ca < level + OG.gap - OG.settle) {
      p.wantAway = false;
      continue;
    }
    if (preSeason && p.pre === null && p.contract !== null && p.contract.end <= seasonEnd && !isPlanned(state, p.id) && preForOutgrown(state, p, club)) pre++;
  }
  return pre;
}
