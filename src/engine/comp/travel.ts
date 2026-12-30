/**
 * Deplasman yolculuğu: kıta kupası deplasmanı maç kadrosuna küçük bir kondisyon yükü bindirir; yük uzaklık sınıfıyla
 * büyür (aynı ülke < yakın yurt dışı < uzak yurt dışı). Rastgelelik yoktur: aynı fikstür hep aynı yükü verir.
 *
 * Ülkelerin konumu (başkentin kabaca enlemi ve boylamı, tam derece) coğrafi bilgidir, kural değildir; veri paketi
 * konum taşımadığı için burada durur. Tabloda olmayan ülke "yakın" sayılır.
 */

import { BALANCE } from '../balance';
import { isFriendly } from '../model/friendly';
import type { ClubId, Fixture, GameState, Player } from '../model/state';
import { isContinental, isNeutral } from './cup';

/** Uzaklık sınıfı: 0 yolculuk yok (iç saha), 1 aynı ülke, 2 yakın yurt dışı, 3 uzak yurt dışı. */
export const TRAVEL = { none: 0, domestic: 1, near: 2, far: 3 } as const;

const GEO: Readonly<Record<string, readonly [number, number]>> = {
  TUR: [40, 33], ENG: [52, 0], GER: [53, 13], ESP: [40, -4], ITA: [42, 12], FRA: [49, 2], NED: [52, 5], POR: [39, -9],
  BEL: [51, 4], DEN: [56, 13], CRO: [46, 16], SUI: [47, 7], SWE: [59, 18], NOR: [60, 11], SCO: [56, -3], AUT: [48, 16],
  POL: [52, 21], SRB: [45, 20], BIH: [44, 18], GRE: [38, 24], HUN: [47, 19], CZE: [50, 14], SVK: [48, 17], UKR: [50, 31],
  ROU: [44, 26], SVN: [46, 15], FIN: [60, 25], ISR: [32, 35], AZE: [40, 50], BUL: [43, 23], CYP: [35, 33], ARM: [40, 45],
  LVA: [57, 24], KSA: [25, 47], UAE: [24, 54], QAT: [25, 51], IRN: [36, 51], UZB: [41, 69], BRA: [-16, -48], ARG: [-35, -58], URU: [-35, -56],
  COL: [5, -74], CHI: [-33, -71], USA: [39, -77], MEX: [19, -99], CRC: [10, -84],
};

/** İki ülke "yakın" mı (aynı ülke dahil): başkentler arası uzaklık `nearDeg` dereceyi aşmıyorsa. Bilinmeyen ülke yakındır. */
export function nationsNear(a: string, b: string): boolean {
  if (a === b) return true;
  const x = GEO[a];
  const y = GEO[b];
  if (!x || !y) return true;
  const dLat = x[0] - y[0];
  const dLon = x[1] - y[1];
  const near = BALANCE.travel.nearDeg;
  // Boylam derecesi bu enlemlerde enlem derecesinin yaklaşık 2/3'üdür: (3·Δenlem)² + (2·Δboylam)² ≤ (3·yakın)².
  return 9 * dLat * dLat + 4 * dLon * dLon <= 9 * near * near;
}

/** Kulübün bu maç için yolculuk sınıfı (`TRAVEL`). */
export function travelClass(state: GameState, fixture: Fixture, clubId: ClubId): number {
  // Hazırlık maçında yolculuk yükü yoktur.
  if (isFriendly(fixture)) return TRAVEL.none;
  const cup = fixture.cup >= 0 ? state.cups[fixture.cup] : undefined;
  // Tarafsız sahadaki kıta kupası finaline iki takım da yolculuk eder (saha bilinmediği için yakın sınıf).
  if (cup && isContinental(cup) && isNeutral(state, fixture)) return TRAVEL.near;
  if (fixture.home === clubId) return TRAVEL.none;
  const host = state.clubs[fixture.home];
  const guest = state.clubs[clubId];
  if (!host || !guest || host.nation === guest.nation) return TRAVEL.domestic;
  return nationsNear(state.nations[host.nation]!.code, state.nations[guest.nation]!.code) ? TRAVEL.near : TRAVEL.far;
}

/** Yolculuğun maç kadrosundaki her oyuncuya bindirdiği kondisyon yükü (puan). */
export function travelLoad(state: GameState, fixture: Fixture, clubId: ClubId): number {
  return BALANCE.travel.cond[travelClass(state, fixture, clubId)] ?? 0;
}

/** Maçtan sonra: kulübün maç kadrosuna (ilk 11 + kulübe) yolculuk yükünü işler. Yük yoksa dokunmaz. */
export function applyTravel(state: GameState, fixture: Fixture, clubId: ClubId, squad: readonly Player[]): void {
  const load = travelLoad(state, fixture, clubId);
  if (load <= 0) return;
  for (const p of squad) p.cond = Math.max(1, p.cond - load);
}
