/** Taktik kurma ve doğrulama. */

import type { DefShape, Duty, SetPieces, Tactic, TacticSlot, WatchOrder } from '../model/state';
import { FORMATIONS as FORMATIONS_i, layoutOf as layoutOf_i, variantMove as variantMove_i } from './formations';
import { defaultDuty as defaultDuty_i, defaultRole as defaultRole_i, roleAllowed as roleAllowed_i } from './roles';
import { remapSecond as remapSecond_i } from './secondShape';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const FORMATIONS = FORMATIONS_i;
const layoutOf = layoutOf_i;
const variantMove = variantMove_i;
const defaultDuty = defaultDuty_i;
const defaultRole = defaultRole_i;
const roleAllowed = roleAllowed_i;
const remapSecond = remapSecond_i;

export const BENCH_MAX = 12;

/** Rakibe özel emir: en çok kaç oyuncu; türler (`WatchOrder.mode`). */
export const WATCH_MAX = 3;
export const WATCH = { mark: 1, press: 2 } as const;

/** Karışık duran top düzeni: hiçbir özel seçim yok. */
export function mixedPieces(): SetPieces {
  return { att: 0, def: 0, men: 0, fk: 0 };
}

export function slotsFor(formation: number, variant = 0): TacticSlot[] {
  return layoutOf({ formation, variant }).map((slot, index) => {
    const mv = [1, 1, 1, 1];
    // Dar / geniş varyantta kayan oyuncunun hareketi (bkz. `variantMove`).
    const move = variantMove(formation, variant, index);
    if (move) mv[move[0]] = move[1];
    return { pos: slot.pos, role: defaultRole(slot.pos), duty: defaultDuty(slot.pos), player: null, ins: [1, 1, 1], mv, lock: 0 };
  });
}

/**
 * Yeni taktik: varsayılan roller, görevler ve dengeli takım talimatları. Bu, "Dengeli" planın çıktısıyla
 * aynıdır (bkz. tactics/plans.ts), o yüzden plan 0 olarak işaretlenir.
 */
export function createTactic(formation: number, variant = 0): Tactic {
  return {
    formation,
    variant,
    defShape: null,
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
    watch: [],
    pieces: mixedPieces(),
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
  if (!validSecond(tactic.defShape)) return ['formation'];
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
    !inRange(tactic.risk, 1, 3) || !inRange(tactic.outlet, 0, 2) || !validWatch(tactic.watch) || !validPieces(tactic.pieces)
  ) {
    problems.add('instruction');
  }
  return [...problems].sort();
}

/** İkinci dizilişin yapısı geçerli mi: bilinen diziliş ve varyant, kaleci yerinde, yerler 0..10'un permütasyonu. */
function validSecond(second: DefShape | null): boolean {
  if (second === null) return true;
  const formation = FORMATIONS[second.formation];
  if (!formation || !inRange(second.variant, 0, formation.variants.length - 1)) return false;
  if (!Array.isArray(second.map) || second.map.length !== 11 || second.map[0] !== 0) return false;
  return new Set(second.map).size === 11 && second.map.every((v) => inRange(v, 0, 10));
}

/** Emirler: en çok `WATCH_MAX`, bir oyuncuya bir emir, bilinen tür. */
function validWatch(watch: readonly WatchOrder[]): boolean {
  if (!Array.isArray(watch) || watch.length > WATCH_MAX || new Set(watch.map((w) => w.id)).size !== watch.length) return false;
  return watch.every((w) => Number.isInteger(w.id) && inRange(w.mode, 1, 2));
}

function validPieces(pieces: SetPieces): boolean {
  return pieces !== null && typeof pieces === 'object' && inRange(pieces.att, 0, 3) && inRange(pieces.def, 0, 2) && inRange(pieces.men, 0, 2) && inRange(pieces.fk, 0, 2);
}

export function cloneTactic(tactic: Tactic): Tactic {
  const defShape = tactic.defShape ? { ...tactic.defShape, map: [...tactic.defShape.map] } : null;
  return {
    ...tactic, defShape, slots: tactic.slots.map((s) => ({ ...s, ins: [...s.ins], mv: [...s.mv] })), bench: [...tactic.bench],
    watch: tactic.watch.map((w) => ({ ...w })), pieces: { ...tactic.pieces },
  };
}

export function setDuty(slot: TacticSlot, duty: Duty): void {
  slot.duty = duty;
}

/**
 * Dizilişi (ve varyantı) değiştirir; aynı indeksteki oyuncular yerinde kalır. Mevkisi değişmeyen yerde rol, görev,
 * talimat ve kilit korunur; mevkisi değişen yer yeni mevkinin varsayılanına döner.
 *
 * İstisna (C7): elle kilitlenmiş yer mevkisi değişse de sessizce sıfırlanmaz. Görev, talimatlar, hareketler ve kilit
 * taşınır; rol yeni mevkide oynanabiliyorsa o da taşınır, oynanamıyorsa (ör. stoper rolü 10 numaraya) yalnızca rol
 * yeni mevkinin varsayılanına döner.
 *
 * İkinci diziliş (varsa) korunur; yer eşlemesi yeni dizilişe göre yeniden kurulur.
 */
export function changeFormation(tactic: Tactic, formation: number, variant = 0): void {
  const players = tactic.slots.map((s) => s.player);
  const old = tactic.slots;
  tactic.formation = formation;
  tactic.variant = variant;
  tactic.slots = slotsFor(formation, variant).map((slot, i) => {
    const prev = old[i];
    const player = players[i] ?? null;
    if (prev === undefined) return { ...slot, player };
    if (prev.pos === slot.pos) return { ...slot, role: prev.role, duty: prev.duty, ins: [...prev.ins], mv: [...prev.mv], lock: prev.lock, player };
    if (prev.lock === 1) {
      const role = roleAllowed(prev.role, slot.pos) ? prev.role : slot.role;
      return { ...slot, role, duty: prev.duty, ins: [...prev.ins], mv: [...prev.mv], lock: 1, player };
    }
    return { ...slot, player };
  });
  remapSecond(tactic);
}
