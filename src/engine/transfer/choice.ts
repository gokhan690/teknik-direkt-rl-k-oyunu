/**
 * Çok talipli transferde oyuncunun seçimi. Oyuncu paketleri üç ölçüyle tartar: kazanç (paketin haftalık
 * karşılığı), forma süresi (vaat edilen rol ve o kadrodaki gerçek sırası) ve kulübün düzeyi (itibar).
 * Ölçülerin ağırlığı oyuncunun kariyer hedefinden gelir; hedef yaşından ve gizli kişiliğinden türetilir.
 */

import { BALANCE } from '../balance';
import { pow } from '../core/detMath';
import { ageOn } from '../core/gameDate';
import { H } from '../model/attrs';
import type { ContractTerms, GameState, Player, RivalBid } from '../model/state';
import { rankInSquad } from '../player/groups';
import { squadOf } from '../world/lookup';
import { choiceTilt } from '../player/personality';
import { clubAppeal, weeklyEquivalent } from './contract';

const C = BALANCE.transfer.choice;

export const GOAL = { money: 0, minutes: 1, level: 2 } as const;
export type CareerGoal = (typeof GOAL)[keyof typeof GOAL];

/** Seçimi belirleyen ölçü: 0 kazanç, 1 forma süresi, 2 kulüp düzeyi. */
export type ChoiceReason = 0 | 1 | 2;

/** Oyuncunun kariyer hedefi: genç oynamak ister, hırslı olan yükselmek, kariyerinin sonundaki kazanmak. */
export function careerGoal(state: GameState, p: Player): CareerGoal {
  const age = ageOn(p.birth, state.today);
  const ambition = p.hidden[H.ambition]!;
  if (age >= 31) return ambition >= 15 ? GOAL.minutes : GOAL.money;
  if (age <= 22) return ambition >= 17 ? GOAL.level : GOAL.minutes;
  if (ambition >= 14) return GOAL.level;
  // Para önceliği belirgin olan, hırsı orta düzeydeyse kazancı seçer (V3).
  return ambition <= 7 || p.hidden[H.moneyFocus]! >= 16 ? GOAL.money : GOAL.minutes;
}

/** Bu kulüpte, bu rol vaadiyle beklenen forma payı 0..1 (vaat + kadrodaki gerçek sıra). */
export function playingTime(state: GameState, p: Player, clubId: number, terms: ContractTerms): number {
  const rank = rankInSquad(squadOf(state, state.clubs[clubId]!), p);
  const real = C.rankShare[rank < 11 ? 0 : rank < 16 ? 1 : 2]!;
  return C.roleWeight * C.roleShare[terms.role]! + (1 - C.roleWeight) * real;
}

export interface Choice {
  /** Kazanan teklifin `bids` içindeki sırası. */
  winner: number;
  /** Kazananı ikinciden ayıran başlıca ölçü. */
  reason: ChoiceReason;
  goal: CareerGoal;
  /** Tekliflerin puanları (0..1). */
  scores: number[];
}

/** Oyuncu teklifler arasında seçer. Eşitlikte listede önce gelen teklif kazanır. */
export function choose(state: GameState, p: Player, bids: readonly RivalBid[]): Choice {
  const goal = careerGoal(state, p);
  // Kişilik (V3): para önceliği kazancı, yedek kalmaya tolerans (düşükse) forma süresini, hırs kulüp düzeyini ağırlaştırır.
  const tilt = choiceTilt(p);
  const weights = C.weights[goal]!.map((w, k) => w * tilt[k]!);
  const wages = bids.map((b) => weeklyEquivalent(p, b.terms));
  const reps = bids.map((b) => clubAppeal(state, state.clubs[b.club]!));
  const topWage = Math.max(1, ...wages);
  const topRep = Math.max(1, ...reps);
  const parts = bids.map((b, i) => [
    pow(wages[i]! / topWage, C.wageCurve) * weights[0]!,
    playingTime(state, p, b.club, b.terms) * weights[1]!,
    (reps[i]! / topRep) * weights[2]!,
  ]);
  const scores = parts.map((x) => x[0]! + x[1]! + x[2]!);
  let winner = 0;
  for (let i = 1; i < bids.length; i++) if (scores[i]! > scores[winner]! + 1e-9) winner = i;
  let second = -1;
  for (let i = 0; i < bids.length; i++) if (i !== winner && (second < 0 || scores[i]! > scores[second]!)) second = i;
  let reason: ChoiceReason = goal;
  if (second >= 0) {
    let lead = -1e9;
    for (let k = 0; k < 3; k++) {
      const margin = parts[winner]![k]! - parts[second]![k]!;
      if (margin > lead) {
        lead = margin;
        reason = k as ChoiceReason;
      }
    }
  }
  return { winner, reason, goal, scores };
}
