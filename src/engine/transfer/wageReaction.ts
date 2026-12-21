/**
 * Soyunma odasının ücret tepkisi (V4): yeni gelen oyuncunun haftalık ücreti kaptanın (kaptan atanmamışsa en yüksek
 * ücretlinin) `wage.reactRatio` katına ulaşırsa kaptan ve en yüksek ücretli birkaç oyuncu durumu tartar. Herkes aynı
 * tepkiyi vermez: para önceliği ve hırs tepkiyi büyütür; profesyonellik, takım arkadaşlarıyla uyum ve sakin mizaç
 * küçültür; kaptanlık ve ücret farkının büyüklüğü ekler; küçük bir zar (kendi akışı) aynı kişilikteki iki oyuncuyu
 * ayırır. Tepki morali bir kez düşürür; süregelen ücret kıyası haftalık moral etkenidir (`dynamics.ts`).
 */

import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { H } from '../model/attrs';
import type { Club, GameState, Player } from '../model/state';
import { trait } from '../player/personality';
import { addInboxItem } from '../sim/inbox';
import { findPlayer, squadOf } from '../world/lookup';

const W = BALANCE.wage;

/** Tepki düzeyi: 0 yok, 1 hafif, 2 sert. */
export type ReactionLevel = 0 | 1 | 2;

export interface WageReaction {
  player: number;
  level: ReactionLevel;
  score: number;
}

/** Oyuncunun ücret tepkisi skoru (zar hariç): kişiliğe, kaptanlığa ve oranın eşiği aşma payına göre. */
export function reactionScore(p: Player, captain: boolean, ratio: number): number {
  return (
    W.reactMoney * trait(p, H.moneyFocus) + W.reactAmbition * trait(p, H.ambition) - W.reactPro * trait(p, H.professionalism) -
    W.reactHarmony * trait(p, H.harmony) - W.reactTemper * trait(p, H.temperament) + (captain ? W.reactCaptain : 0) +
    W.reactExcess * Math.min(3, Math.max(0, ratio - W.reactRatio))
  );
}

export function reactionLevel(score: number): ReactionLevel {
  return score >= W.reactAt[1]! ? 2 : score >= W.reactAt[0]! ? 1 : 0;
}

/**
 * Yeni gelenin ücretine kimin nasıl tepki vereceği (durumu değiştirmez). Kaptan `club.tactic.captain`; atanmamışsa
 * en yüksek ücretli. Tepkiyi tartanlar: kaptan ve yeni gelen dışındaki en yüksek ücretli `reactTop` oyuncu (ücretinin
 * `reactRatio` katı yeni gelenin ücretini aşmayanlar).
 */
export function wageReactions(state: GameState, club: Club, newcomer: Player): WageReaction[] {
  const wage = newcomer.contract?.wage ?? 0;
  if (wage <= 0) return [];
  const others = squadOf(state, club).filter((p) => p.id !== newcomer.id && p.contract !== null && p.loan === null);
  if (others.length === 0) return [];
  const byWage = [...others].sort((a, b) => b.contract!.wage - a.contract!.wage || a.id - b.id);
  const captain = others.find((p) => p.id === club.tactic.captain) ?? byWage[0]!;
  if (wage < W.reactRatio * captain.contract!.wage) return [];
  const judges = [captain, ...byWage.filter((p) => p.id !== captain.id).slice(0, W.reactTop)];
  const out: WageReaction[] = [];
  for (const p of judges) {
    const own = p.contract!.wage;
    if (own <= 0 || wage < W.reactRatio * own) continue;
    const rng = deriveRng(state.meta.seed, 'wageReact', newcomer.id, p.id, state.today);
    const score = reactionScore(p, p.id === captain.id, wage / own) + (rng.float() * 2 - 1) * W.reactNoise;
    out.push({ player: p.id, level: reactionLevel(score), score });
  }
  return out;
}

/**
 * Tepkiyi uygular: moral düşer; kullanıcının kulübünde tepki veren varsa gelen kutusuna yazılır. Tepki verenlerin
 * sayısını döndürür.
 */
export function applyWageReaction(state: GameState, club: Club, newcomer: Player): number {
  const reactions = wageReactions(state, club, newcomer).filter((r) => r.level > 0);
  if (reactions.length === 0) return 0;
  const names: string[] = [];
  let strong = 0;
  for (const r of reactions) {
    const p = findPlayer(state, r.player);
    if (!p) continue;
    p.morale = Math.max(0, Math.min(100, p.morale + W.reactMorale[r.level - 1]!));
    names.push(`${p.first} ${p.last}`);
    if (r.level === 2) strong++;
  }
  if (club.id === state.user.clubId) {
    addInboxItem(
      state, strong > 0 ? 'inbox.wageReactionStrong' : 'inbox.wageReaction',
      { player: `${newcomer.first} ${newcomer.last}`, names: names.join(', '), count: names.length }, { t: 'player', id: newcomer.id },
    );
  }
  return names.length;
}
