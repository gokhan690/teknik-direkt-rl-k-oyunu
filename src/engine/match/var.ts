/**
 * Video hakem (VAR; şema v23): yalnız birinci lig ve kıta kupası maçlarında vardır (`comp/cup.ts varOn`). Kendi adlandırılmış RNG akışını kullanır, iki takıma
 * aynı olasılıkla işler ve maçın dengesini değiştirmez:
 *  - iptal edilen gol, zaten ofsayta düşen bir koşudur (gol olarak hiç yazılmaz);
 *  - hakemin verip VAR'ın geri aldığı penaltılar ile hakemin görmeyip VAR'ın verdiği penaltılar aynı sıklıktadır, toplam penaltı sayısı
 *    değişmez. Geri alınan penaltıda faul ceza sahasının dışındadır: oyun hakemin penaltı vermediği faullerdeki gibi serbest vuruşla sürer.
 */

import { BALANCE } from '../balance';
import { Rng, deriveRng } from '../core/rng';
import type { MatchState } from './types';

/** VAR kararı (`EV.var` olayının `x` alanı): 0 ofsayt nedeniyle gol iptal, 1 penaltı iptal, 2 penaltı verildi. */
export const VAR = { goalOff: 0, penaltyOff: 1, penaltyOn: 2 } as const;

const V = BALANCE.match.varCheck;
const PEN = BALANCE.match.penaltyInBox;
/** Hakemin vermediği ceza sahası faulünü VAR'ın penaltıya çevirme olasılığı: geri alınanla verilen sayıca eşit olsun diye hesaplanır. */
export const VAR_GIVEN = (PEN * V.penaltyOff) / (1 - PEN);

/** VAR akışının başlangıç durumu (maç durumunda saklanır). */
export function varSeed(seed: string, season: number, fixture: number): number[] {
  return [...deriveRng(seed, 'var', season, fixture).getState()];
}

/** Maçta video hakem var mı. */
export function varOn(ms: MatchState): boolean {
  return ms.varRng !== undefined && ms.varRng.length > 0;
}

/** VAR akışından zar; VAR'sız maçta çağrılmaz. */
function draw(ms: MatchState): number {
  const st = ms.varRng!;
  const r = Rng.fromState([st[0]!, st[1]!, st[2]!, st[3]!]);
  const v = r.float();
  ms.varRng = [...r.getState()];
  return v;
}

/** Bu ofsayt, ağlara giden topun VAR'dan dönmesiyle mi anlaşıldı. */
export function varOffside(ms: MatchState): boolean {
  return varOn(ms) && draw(ms) < V.offsideGoal;
}

/** Ceza sahası faulünde hakemin kararına VAR'ın sözü: değişiklik yoksa -1, varsa `VAR` kararı. */
export function varPenalty(ms: MatchState, given: boolean): number {
  if (!varOn(ms)) return -1;
  const r = draw(ms);
  if (given) return r < V.penaltyOff ? VAR.penaltyOff : -1;
  return r < VAR_GIVEN ? VAR.penaltyOn : -1;
}
