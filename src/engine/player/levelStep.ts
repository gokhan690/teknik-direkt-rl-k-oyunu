/**
 * Düzey adımı (`BALANCE.levelStep`; yalnız güncel kadro katmanında güç bölümü olan yeni kariyer). Paketteki güçler iki yerde birbirini
 * tutmuyordu: ikinci liglerin bütün oyuncuları gerçekte olduğundan zayıf, küçük ülkelerinki fazla güçlüydü; kadro oyuncularının gücü de
 * yalnız kulübünden tahmin edildiği için aynı takımın yedeğiyle asıl oyuncusu aynı puandaydı. Adım önce ligin bütün oyuncularını aynı payla
 * kaydırır (`leagueShiftCa`), sonra oyuncunun gücünü yaşı, bugünkü gücü, gerçek piyasa değeri ve ligiyle yeniden hesaplar (`levelTarget`).
 * Son olarak potansiyeli yaşına ve değerine göre olağan bir aralığa çeker (`startPotential`).
 */

import { BALANCE } from '../balance';
import { clamp, ln } from '../core/detMath';
import { ATTR_MAX } from '../model/attrs';
import type { Club, GameState } from '../model/state';
import { packNation } from '../world/pack';
import { caToOvr, ovrToCa } from './scale';

const L = BALANCE.levelStep;

/** Ligin düzey payı (CA, tam sayı): ligdeki bütün oyuncular bu kadar kayar. `league`: ülke kodu + kademe ("TUR2"), hafif ülkede kod + "h". */
export function leagueShiftCa(league: string): number {
  return Math.round(((L.shift as Record<string, number | undefined>)[league] ?? L.other) * BALANCE.world.ovrSlope);
}

/**
 * Oyuncunun düzey adımındaki gücü (CA). `ca`: adımdan önceki güç; `worth`: gerçek piyasa değeri (€), bilinmiyorsa undefined. Formülün payı
 * en çok ±`max` puandır, `fade` aralığında söner (üstünde yalnız ligin payı kalır) ve `min` puandan küçükse hiç uygulanmaz.
 */
export function levelTarget(ca: number, age: number, worth: number | undefined, league: string): number {
  const shifted = ca + leagueShiftCa(league);
  const base = caToOvr(shifted);
  let group = 0;
  while (group < L.ages.length && age > L.ages[group]!) group++;
  const told = L.base + ((L.league as Record<string, number | undefined>)[league] ?? 0) + L.age[group]! + L.power * (caToOvr(ca) - L.pivot)
    + (worth === undefined ? 0 : L.known + L.value[group]! * ln(Math.max(1, worth) / 1_000_000));
  const gap = clamp(told - base, -L.max, L.max) * clamp((L.fade[1] - base) / (L.fade[1] - L.fade[0]), 0, 1);
  return Math.abs(gap) < L.min ? shifted : Math.round(ovrToCa(base + gap));
}

/**
 * Oyuncunun kariyer başındaki potansiyeli (CA; `BALANCE.levelStep.potential`). `ca`, `pa`: bugünkü güç ve potansiyel; `value`: piyasa değeri (€),
 * `known`: bu değer gerçekten biliniyor mu. Genç oyuncunun potansiyeli yaşından ve değerinden çıkan olağan potansiyelin çevresinde tutulur
 * (değeri bilinmeyende yalnız üst sınır işler); olgun oyuncununki gücünün üstünde yaşına göre daralan bir payı aşmaz. Sınırın içindeki
 * potansiyele dokunulmaz, `min` puandan küçük düzeltme yapılmaz ve potansiyel hiçbir zaman gücün altına inmez.
 */
export function startPotential(ca: number, pa: number, age: number, value: number, known: boolean): number {
  const P = L.potential;
  const now = caToOvr(pa);
  let next: number;
  if (age <= P.youngMax) {
    const years = Math.max(age, P.from);
    const x = ln(Math.max(P.least, value / 1_000_000));
    const usual = P.base + P.age[years - P.from]! + P.value * x + P.curve * x * x + P.slope * x * (years - P.pivot);
    next = known ? clamp(now, usual - P.below, usual + P.above) : Math.min(now, usual + P.unknown);
  } else {
    let group = 0;
    while (group < P.ages.length && age > P.ages[group]!) group++;
    next = Math.min(now, caToOvr(ca) + P.room[group]!);
  }
  next = Math.max(next, caToOvr(ca));
  return Math.abs(next - now) < P.min ? pa : clamp(Math.round(ovrToCa(next)), ca, ATTR_MAX);
}

/** Süren kariyerde kulübün liginin düzey payı (CA): yalnız düzey adımıyla kurulmuş dünyada (`transfers.leagues` 2) ve ligi oynanmayan ülkede. */
export function lightShiftCa(state: GameState, club: Club): number {
  if (state.transfers.leagues !== 2) return 0;
  const nation = packNation(state, club.nation);
  return nation.light === undefined ? 0 : leagueShiftCa(`${nation.code}h`);
}
