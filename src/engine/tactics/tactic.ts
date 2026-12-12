/** Taktik kurma ve doğrulama. */

import type { Duty, Tactic, TacticSlot } from '../model/state';
import { FORMATIONS, layoutOf } from './formations';
import { defaultDuty, defaultRole, roleAllowed } from './roles';

export const BENCH_MAX = 12;

export function slotsFor(formation: number, variant = 0): TacticSlot[] {
  return layoutOf({ formation, variant }).map((slot) => ({
    pos: slot.pos,
    role: defaultRole(slot.pos),
    duty: defaultDuty(slot.pos),
    player: null,
    ins: [1, 1, 1],
    mv: [1, 1, 1, 1],
    lock: 0,
  }));
}

/**
 * Yeni taktik: varsayılan roller, görevler ve dengeli takım talimatları. Bu, "Dengeli" planın çıktısıyla
 * aynıdır (bkz. tactics/plans.ts), o yüzden plan 0 olarak işaretlenir.
 */
export function createTactic(formation: number, variant = 0): Tactic {
  return {
    formation,
    variant,
    plan: 0,
    mirror: 0,
    slots: slotsFor(formation, variant),
    bench: [],
    mentality: 3,
    tempo: 2,
    width: 2,
    pressing: 2,
    defLine: 2,
    passing: 2,
    focus: 0,
    flank: 0,
    guard: 0,
    counter: 0,
    counterPress: 0,
    timeWasting: 1,
    offsideTrap: 0,
    risk: 2,
    outlet: 0,
    pens: null,
    freeKicks: null,
    corners: null,
    captain: null,
  };
}

export type TacticProblem =
  | 'formation' | 'slots' | 'role' | 'instruction' | 'duplicate' | 'notInSquad' | 'empty' | 'unavailable' | 'bench';

const inRange = (v: number, min: number, max: number) => Number.isInteger(v) && v >= min && v <= max;

/**
 * Taktiğin yapısal sorunlarını döndürür (boş dizi = geçerli). `squad` verilirse oyuncuların kadroda
 * olması, `available` verilirse ilk 11'in oynayabilir olması da denetlenir.
 */
export function tacticProblems(
  tactic: Tactic,
  squad?: ReadonlySet<number>,
  available?: (playerId: number) => boolean,
): TacticProblem[] {
  const problems = new Set<TacticProblem>();
  const formation = FORMATIONS[tactic.formation];
  if (!formation) return ['formation'];
  if (!inRange(tactic.variant, 0, formation.variants.length - 1)) return ['formation'];
  if (tactic.slots.length !== 11) return ['slots'];
  const layout = layoutOf(tactic);
  const seen = new Set<number>();
  tactic.slots.forEach((slot, i) => {
    if (slot.pos !== layout[i]!.pos) problems.add('slots');
    if (!roleAllowed(slot.role, slot.pos) || !inRange(slot.duty, 0, 2)) problems.add('role');
    if (!Array.isArray(slot.ins) || slot.ins.length !== 3 || slot.ins.some((v) => !inRange(v, 0, 2))) problems.add('instruction');
    if (!Array.isArray(slot.mv) || slot.mv.length !== 4 || slot.mv.some((v) => !inRange(v, 0, 2)) || !inRange(slot.lock, 0, 1)) problems.add('instruction');
    if (slot.player === null) {
      problems.add('empty');
      return;
    }
    if (seen.has(slot.player)) problems.add('duplicate');
    seen.add(slot.player);
    if (squad && !squad.has(slot.player)) problems.add('notInSquad');
    if (available && !available(slot.player)) problems.add('unavailable');
  });
  if (tactic.bench.length > BENCH_MAX) problems.add('bench');
  for (const id of tactic.bench) {
    if (seen.has(id)) problems.add('duplicate');
    seen.add(id);
    if (squad && !squad.has(id)) problems.add('notInSquad');
  }
  if (
    !inRange(tactic.mentality, 1, 5) || !inRange(tactic.tempo, 1, 3) || !inRange(tactic.width, 1, 3) ||
    !inRange(tactic.pressing, 1, 3) || !inRange(tactic.defLine, 1, 3) || !inRange(tactic.passing, 1, 3) || !inRange(tactic.focus, 0, 2) || !inRange(tactic.flank, 0, 2) || !inRange(tactic.guard, 0, 2) ||
    !inRange(tactic.counter, 0, 1) || !inRange(tactic.counterPress, 0, 1) || !inRange(tactic.timeWasting, 1, 3) ||
    !inRange(tactic.offsideTrap, 0, 1) || !inRange(tactic.plan, -1, 5) || !inRange(tactic.mirror, 0, 1) ||
    !inRange(tactic.risk, 1, 3) || !inRange(tactic.outlet, 0, 2)
  ) {
    problems.add('instruction');
  }
  return [...problems].sort();
}

export function cloneTactic(tactic: Tactic): Tactic {
  return { ...tactic, slots: tactic.slots.map((s) => ({ ...s, ins: [...s.ins], mv: [...s.mv] })), bench: [...tactic.bench] };
}

export function setDuty(slot: TacticSlot, duty: Duty): void {
  slot.duty = duty;
}

/**
 * Dizilişi (ve varyantı) değiştirir; aynı indeksteki oyuncular yerinde kalır. Mevkisi değişmeyen yerde rol, görev,
 * talimat ve kilit korunur; mevkisi değişen yer yeni mevkinin varsayılanına döner.
 */
export function changeFormation(tactic: Tactic, formation: number, variant = 0): void {
  const players = tactic.slots.map((s) => s.player);
  const old = tactic.slots;
  tactic.formation = formation;
  tactic.variant = variant;
  tactic.slots = slotsFor(formation, variant).map((slot, i) => {
    const prev = old[i];
    const keep = prev !== undefined && prev.pos === slot.pos;
    return keep
      ? { ...slot, role: prev.role, duty: prev.duty, ins: [...prev.ins], mv: [...prev.mv], lock: prev.lock, player: players[i] ?? null }
      : { ...slot, player: players[i] ?? null };
  });
}
