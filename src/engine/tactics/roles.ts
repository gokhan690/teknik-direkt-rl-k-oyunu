/**
 * Roller ve görevler. Rol, oyuncunun sahadaki yerini ve eylem eğilimlerini değiştirir; maç motoru
 * buradaki katsayıları okur. Dizideki sıra kayıt formatının parçasıdır: yeni rol yalnızca sona eklenir.
 */

import { A, P } from '../model/attrs';
import type { Duty } from '../model/state';

export interface Role {
  key: string;
  /** Rolün oynanabildiği mevkiler (POS indeksleri). */
  positions: readonly number[];
  /** Hücumda ileri (+) / geri (−) kayma, dilim biriminde. */
  adv: number;
  /** Savunmada ileri (+) / geri (−) kayma. */
  back: number;
  /** Hücumda merkeze doğru kayma (0..1). */
  inside: number;
  /** Eylem eğilimi çarpanları. */
  shoot: number;
  dribble: number;
  cross: number;
  through: number;
  long: number;
  /** Uzun top ve orta hedefi olma eğilimi. */
  target: number;
  /** Savunmada topa basma eğilimi. */
  press: number;
  /**
   * Ceza sahasına varış çarpanı (V4.1 M2b): oyuncunun yerinden bağımsız olarak ceza sahasına geç koşuyla gelip pas alma
   * payı (ara pası, orta ve kısa pasta ceza sahası hedefi). Gizli forvet orta sahadan geç gelir; fırsatçı ceza sahasında yaşar.
   */
  box: number;
  /** Rol için kilit özellikler (uygunluk gösterimi). */
  keyAttrs: readonly number[];
}

function role(
  key: string, positions: number[], keyAttrs: number[], o: Partial<Omit<Role, 'key' | 'positions' | 'keyAttrs'>> = {},
): Role {
  return {
    key, positions, keyAttrs: keyAttrs,
    adv: 0, back: 0, inside: 0, shoot: 1, dribble: 1, cross: 1, through: 1, long: 1, target: 1, press: 1, box: 1, ...o,
  };
}

const WIDE_BACKS = [P.DL, P.DR];
const WING_BACKS = [P.DL, P.DR, P.WBL, P.WBR];
const WIDE_MIDS = [P.ML, P.MR];
const WIDE_ATT = [P.ML, P.MR, P.AML, P.AMR];

export const ROLES: readonly Role[] = [
  /* 0 */ role('keeper', [P.GK], [A.reflexes, A.handling, A.aerial, A.positioning, A.oneOnOnes]),
  /* 1 */ role('sweeperKeeper', [P.GK], [A.oneOnOnes, A.distribution, A.reflexes, A.decisions, A.pace], { long: 0.8 }),
  /* 2 */ role('centreBack', [P.DC], [A.tackling, A.marking, A.heading, A.positioning, A.strength], { long: 1.1, through: 0.5, dribble: 0.4 }),
  /* 3 */ role('ballPlayingDefender', [P.DC], [A.passing, A.tackling, A.marking, A.composure, A.vision], { through: 1.2, long: 1.3, dribble: 0.7 }),
  /* 4 */ role('fullBack', WIDE_BACKS, [A.tackling, A.marking, A.positioning, A.pace, A.stamina], { adv: -0.1, cross: 0.8 }),
  /* 5 */ role('wingBack', WING_BACKS, [A.crossing, A.stamina, A.pace, A.workRate, A.dribbling], { adv: 0.35, back: 0.1, cross: 1.3, dribble: 1.2 }),
  /* 6 */ role('anchor', [P.DM], [A.positioning, A.tackling, A.marking, A.decisions, A.strength], { adv: -0.3, back: -0.2, shoot: 0.4, dribble: 0.5, through: 0.6, press: 0.9 }),
  /* 7 */ role('deepPlaymaker', [P.DM, P.MC], [A.passing, A.vision, A.composure, A.decisions, A.firstTouch], { adv: -0.15, through: 1.5, long: 1.3, shoot: 0.6, dribble: 0.6 }),
  /* 8 */ role('ballWinner', [P.DM, P.MC], [A.tackling, A.workRate, A.aggression, A.stamina, A.strength], { press: 1.5, through: 0.6, shoot: 0.6, back: 0.15 }),
  /* 9 */ role('centralMid', [P.MC], [A.passing, A.decisions, A.teamwork, A.workRate, A.firstTouch]),
  /* 10 */ role('boxToBox', [P.MC], [A.stamina, A.workRate, A.offTheBall, A.tackling, A.passing], { adv: 0.3, back: -0.1, shoot: 1.3, press: 1.2 }),
  /* 11 */ role('playmaker', [P.MC, P.AMC], [A.vision, A.passing, A.firstTouch, A.composure, A.dribbling], { through: 1.6, shoot: 0.8, press: 0.8 }),
  /* 12 */ role('wideMid', WIDE_MIDS, [A.crossing, A.passing, A.workRate, A.stamina, A.teamwork], { cross: 1.1, press: 1.1 }),
  /* 13 */ role('winger', WIDE_ATT, [A.crossing, A.dribbling, A.pace, A.acceleration, A.agility], { adv: 0.15, cross: 1.5, dribble: 1.4, shoot: 0.8 }),
  /* 14 */ role('insideForward', [P.AML, P.AMR], [A.dribbling, A.finishing, A.offTheBall, A.acceleration, A.composure], { adv: 0.25, inside: 0.55, cross: 0.5, dribble: 1.4, shoot: 1.5, through: 1.1 }),
  /* 15 */ role('attackingMid', [P.AMC], [A.passing, A.offTheBall, A.firstTouch, A.vision, A.longShots], { shoot: 1.2, through: 1.2 }),
  /* 16 */ role('shadowStriker', [P.AMC], [A.offTheBall, A.finishing, A.composure, A.acceleration, A.firstTouch], { adv: 0.2, box: 1.5, shoot: 1.6, through: 0.8, press: 0.8 }),
  /* 17 */ role('advancedForward', [P.ST], [A.finishing, A.offTheBall, A.pace, A.composure, A.acceleration], { adv: 0.15, shoot: 1.2, dribble: 1.1 }),
  /* 18 */ role('targetMan', [P.ST], [A.heading, A.strength, A.jumping, A.firstTouch, A.finishing], { target: 1.8, dribble: 0.6, through: 0.8 }),
  /* 19 */ role('poacher', [P.ST], [A.finishing, A.offTheBall, A.composure, A.acceleration, A.firstTouch], { adv: 0.3, box: 1.3, shoot: 1.5, dribble: 0.7, through: 0.5, press: 0.6 }),
  /* 20 */ role('deepForward', [P.ST], [A.firstTouch, A.passing, A.vision, A.offTheBall, A.finishing], { adv: -0.4, through: 1.4, shoot: 0.9, press: 1.1 }),
];

export const ROLE_COUNT = ROLES.length;

/** Mevki → oynanabilen roller (ROLES indeksleri); ilk rol varsayılandır. */
export const ROLES_BY_POS: readonly (readonly number[])[] = (() => {
  const out: number[][] = [];
  for (let p = 0; p < 14; p++) out.push([]);
  ROLES.forEach((r, index) => r.positions.forEach((p) => out[p]!.push(index)));
  return out;
})();

export const DUTY_SHIFT: readonly number[] = [-0.35, 0, 0.35];

/** Mevkinin varsayılan görevi. */
export function defaultDuty(pos: number): Duty {
  if (pos === P.GK || pos === P.DC || pos === P.DM) return 0;
  if (pos === P.ST || pos === P.AML || pos === P.AMR || pos === P.AMC) return 2;
  return 1;
}

export function defaultRole(pos: number): number {
  if (pos === P.MC) return 9;
  if (pos === P.AMC) return 15;
  return ROLES_BY_POS[pos]![0]!;
}

export function roleAllowed(roleIndex: number, pos: number): boolean {
  const r = ROLES[roleIndex];
  return r !== undefined && r.positions.includes(pos);
}
