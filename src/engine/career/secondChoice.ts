/**
 * Rakip hocanın ikinci dizilişi (şema v22): top rakipteyken alacağı ayrı yerleşim. Kullanıcının seçtiğiyle aynı alana
 * (`Tactic.defShape`) yazılır, aynı bedeli öder (`BALANCE.match.second`). Karar yalnızca o maçın kopyasındadır.
 *
 * Hoca tek dizilişle kalmayı temel alır; ikinci dizilişe ancak bir ihtiyaç varsa ve oyuncuların yeri birbirine yakınsa
 * geçer. İhtiyaçlar herkesin gördüğü şeylerdir: rakibin açıklanan ilk 11'inin dizilişi (merkezde sayı, iki forvet, kanat
 * oyunu) ve gücü. Rakibin ikinci dizilişini bilmez. Uyumu düşük hoca kendi bildiğini oynar.
 *
 * Saf ve belirlenimcidir; rastgele sayı kullanmaz.
 */

import { BALANCE as BALANCE_i } from '../balance';
import type { GameState, Tactic } from '../model/state';
import { FORMATIONS as FORMATIONS_i, layoutOf as layoutOf_i } from '../tactics/formations';
import { autoMap as autoMap_i, meanRun as meanRun_i } from '../tactics/secondShape';
import { profile as profile_i, type ShapeProfile } from '../tactics/shapeProfile';
import { findPlayer as findPlayer_i } from '../world/lookup';

const BALANCE = BALANCE_i;
const FORMATIONS = FORMATIONS_i;
const layoutOf = layoutOf_i;
const autoMap = autoMap_i;
const meanRun = meanRun_i;
const profile = profile_i;
const findPlayer = findPlayer_i;

const S = BALANCE.coachAi.second;
const MIN_FAM = BALANCE.coachAi.minFam;

interface Partner {
  shape: ShapeProfile;
  map: number[];
  run: number;
}

const partnerCache = new Map<number, Partner[]>();

/** Bir yerleşimin savunmada alabileceği yakın dizilişler: en çok `maxRun` ek koşu, belirgin daha geride (`deeper`), savunmacı azalmaz. */
export function partnersOf(formation: number, variant: number): readonly Partner[] {
  const key = formation * 16 + variant;
  let list = partnerCache.get(key);
  if (!list) {
    const base = profile(formation, variant);
    list = [];
    for (let f = 0; f < FORMATIONS.length; f++) {
      if (f === formation) continue;
      const shape = profile(f, 0);
      if (shape.defIndex < base.defIndex + S.deeper || shape.defenders < base.defenders || shape.attackers >= base.attackers) continue;
      const map = autoMap({ formation, variant }, { formation: f, variant: 0 });
      const run = meanRun({ formation, variant }, { formation: f, variant: 0, map });
      if (run <= S.maxRun) list.push({ shape, map, run });
    }
    partnerCache.set(key, list);
  }
  return list;
}

/** Savunma yerleşiminin rakibin gösterdiği oyuna uygunluğu (merkezde sayı, iki forvete üç stoper, kanat kapatma). */
function answer(p: ShapeProfile, opp: ShapeProfile): number {
  let v = Math.max(-2, Math.min(0, p.central - opp.central));
  if (opp.strikers >= 2) v += p.centreBacks >= 3 ? 1 : 0;
  if (opp.wide >= 3) v += p.defenders >= 5 || p.wide >= 3 ? 1 : 0;
  return v;
}

/**
 * Hocanın bu maç için ikinci dizilişi; null: tek dizilişle oynar. `edge`: kendi gücünün rakibe oranı − 1 (artı: güçlü),
 * `rival`: rakibin açıklanan dizilişi, `adapt`: hocanın uyumu (1..5), `lean`: temkin (3 − risk; artı temkinli).
 */
export function chooseSecond(
  state: GameState, tactic: Tactic, rival: { formation: number; variant: number }, edge: number, adapt: number, lean: number,
): { formation: number; variant: number; map: number[] } | null {
  if (adapt < S.adaptFrom) return null;
  const opp = profile(rival.formation, rival.variant);
  const base = profile(tactic.formation, tactic.variant);
  const now = answer(base, opp);
  let best: Partner | null = null;
  let bestScore: number = S.need;
  for (const c of partnersOf(tactic.formation, tactic.variant)) {
    const deeper = (c.shape.defIndex - base.defIndex) / 3;
    let score = (adapt / 5) * (answer(c.shape, opp) - now) + S.deep * deeper * (lean * 0.5 - edge / S.edgeUnit) - S.run * c.run;
    if (score <= bestScore) continue;
    // Yeni yerine yatkın olmayan her oyuncu bedeldir (sahadaki 11, o yerdeki mevkiyle).
    const layout = layoutOf(c.shape);
    for (let i = 1; i < 11; i++) {
      const id = tactic.slots[i]!.player;
      const p = id === null ? undefined : findPlayer(state, id);
      const pos = layout[c.map[i]!]!.pos;
      if (p && pos !== tactic.slots[i]!.pos && (p.pos[pos] ?? 0) < MIN_FAM) score -= S.misfit;
    }
    if (score > bestScore + 1e-9) {
      bestScore = score;
      best = c;
    }
  }
  return best ? { formation: best.shape.formation, variant: best.shape.variant, map: [...best.map] } : null;
}
