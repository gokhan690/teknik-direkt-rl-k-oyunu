/**
 * Dizilişler. Her diziliş 11 mevki ve her mevkinin sahadaki yatay konumunu (0 sol … 1 sağ) verir.
 * Dizideki sıra kayıt formatının parçasıdır: yeni diziliş yalnızca sona eklenir.
 */

import { BALANCE } from '../balance';
import type { Rng } from '../core/rng';
import { P } from '../model/attrs';

export interface FormationSlot {
  pos: number;
  /** Yatay konum: 0 sol çizgi … 1 sağ çizgi. */
  x: number;
}

export interface Formation {
  key: string;
  slots: readonly FormationSlot[];
}

const s = (pos: number, x: number): FormationSlot => ({ pos, x });
const GK = s(P.GK, 0.5);
const BACK4 = [s(P.DL, 0.1), s(P.DC, 0.36), s(P.DC, 0.64), s(P.DR, 0.9)];
const BACK3 = [s(P.DC, 0.26), s(P.DC, 0.5), s(P.DC, 0.74)];

export const FORMATIONS: readonly Formation[] = [
  { key: '4-4-2', slots: [GK, ...BACK4, s(P.ML, 0.1), s(P.MC, 0.37), s(P.MC, 0.63), s(P.MR, 0.9), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-2-3-1', slots: [GK, ...BACK4, s(P.DM, 0.37), s(P.DM, 0.63), s(P.AML, 0.12), s(P.AMC, 0.5), s(P.AMR, 0.88), s(P.ST, 0.5)] },
  { key: '4-3-3', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.MC, 0.32), s(P.MC, 0.68), s(P.AML, 0.12), s(P.AMR, 0.88), s(P.ST, 0.5)] },
  { key: '4-1-4-1', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.ML, 0.1), s(P.MC, 0.37), s(P.MC, 0.63), s(P.MR, 0.9), s(P.ST, 0.5)] },
  { key: '3-5-2', slots: [GK, ...BACK3, s(P.WBL, 0.08), s(P.WBR, 0.92), s(P.DM, 0.5), s(P.MC, 0.34), s(P.MC, 0.66), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '5-3-2', slots: [GK, s(P.DL, 0.08), ...BACK3, s(P.DR, 0.92), s(P.MC, 0.27), s(P.MC, 0.5), s(P.MC, 0.73), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-4-1-1', slots: [GK, ...BACK4, s(P.ML, 0.1), s(P.MC, 0.37), s(P.MC, 0.63), s(P.MR, 0.9), s(P.AMC, 0.5), s(P.ST, 0.5)] },
  { key: '3-4-3', slots: [GK, ...BACK3, s(P.ML, 0.08), s(P.MC, 0.37), s(P.MC, 0.63), s(P.MR, 0.92), s(P.AML, 0.18), s(P.AMR, 0.82), s(P.ST, 0.5)] },
  { key: '4-3-1-2', slots: [GK, ...BACK4, s(P.MC, 0.27), s(P.MC, 0.5), s(P.MC, 0.73), s(P.AMC, 0.5), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-1-2-1-2', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.MC, 0.3), s(P.MC, 0.7), s(P.AMC, 0.5), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-2-2-2', slots: [GK, ...BACK4, s(P.DM, 0.37), s(P.DM, 0.63), s(P.AML, 0.22), s(P.AMR, 0.78), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-3-2-1', slots: [GK, ...BACK4, s(P.MC, 0.27), s(P.MC, 0.5), s(P.MC, 0.73), s(P.AMC, 0.36), s(P.AMC, 0.64), s(P.ST, 0.5)] },
  { key: '4-5-1', slots: [GK, ...BACK4, s(P.ML, 0.08), s(P.MC, 0.3), s(P.MC, 0.5), s(P.MC, 0.7), s(P.MR, 0.92), s(P.ST, 0.5)] },
  { key: '4-1-2-3', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.MC, 0.34), s(P.MC, 0.66), s(P.AML, 0.14), s(P.ST, 0.5), s(P.AMR, 0.86)] },
  { key: '4-2-4', slots: [GK, ...BACK4, s(P.MC, 0.37), s(P.MC, 0.63), s(P.AML, 0.1), s(P.AMR, 0.9), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '4-1-3-2', slots: [GK, ...BACK4, s(P.DM, 0.5), s(P.ML, 0.14), s(P.MC, 0.5), s(P.MR, 0.86), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '3-4-2-1', slots: [GK, ...BACK3, s(P.WBL, 0.08), s(P.MC, 0.37), s(P.MC, 0.63), s(P.WBR, 0.92), s(P.AMC, 0.36), s(P.AMC, 0.64), s(P.ST, 0.5)] },
  { key: '3-4-1-2', slots: [GK, ...BACK3, s(P.WBL, 0.08), s(P.MC, 0.37), s(P.MC, 0.63), s(P.WBR, 0.92), s(P.AMC, 0.5), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '3-1-4-2', slots: [GK, ...BACK3, s(P.DM, 0.5), s(P.ML, 0.08), s(P.MC, 0.36), s(P.MC, 0.64), s(P.MR, 0.92), s(P.ST, 0.38), s(P.ST, 0.62)] },
  { key: '5-4-1', slots: [GK, s(P.WBL, 0.08), ...BACK3, s(P.WBR, 0.92), s(P.ML, 0.14), s(P.MC, 0.38), s(P.MC, 0.62), s(P.MR, 0.86), s(P.ST, 0.5)] },
  { key: '5-2-3', slots: [GK, s(P.WBL, 0.08), ...BACK3, s(P.WBR, 0.92), s(P.MC, 0.37), s(P.MC, 0.63), s(P.AML, 0.18), s(P.AMR, 0.82), s(P.ST, 0.5)] },
  { key: '5-2-1-2', slots: [GK, s(P.WBL, 0.08), ...BACK3, s(P.WBR, 0.92), s(P.MC, 0.37), s(P.MC, 0.63), s(P.AMC, 0.5), s(P.ST, 0.38), s(P.ST, 0.62)] },
];

export const FORMATION_COUNT = FORMATIONS.length;

/** YZ menajerinin tercih ettiği diziliş: yaygın dizilişler daha sık seçilir (`BALANCE.tactics.formationWeight`). */
export function pickFormation(rng: Rng): number {
  return rng.weightedIndex(BALANCE.tactics.formationWeight);
}
