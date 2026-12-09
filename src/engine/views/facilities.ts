/** Tesisler ekranının görünümü: seviyeler, süren yatırımlar, yükseltme bedelleri. */

import { BALANCE } from '../balance';
import { canUpgrade, PROJECT, PROJECT_KINDS, stadiumGain, upgradeCost, upgradeDays, upkeep } from '../finance/facilities';
import { expectedIncome } from '../finance/finance';
import type { GameState } from '../model/state';
import { dateView, type DateView } from './common';

export interface FacilityRow {
  /** 0 antrenman, 1 altyapı, 2 stadyum. */
  kind: number;
  /** Seviye 1..10; stadyumda kapasite. */
  level: number;
  maxLevel: number;
  /** Yükseltmenin getireceği: +1 seviye ya da eklenecek koltuk (0 = üst sınırda). */
  gain: number;
  cost: number;
  days: number;
  /** Süren yatırımın biteceği gün. */
  running: DateView | null;
  canStart: boolean;
}

export interface FacilitiesView {
  balance: number;
  /** Aylık bakım gideri. */
  upkeep: number;
  /** Son iç saha maçlarının ortalama seyircisi (maç yoksa 0). */
  avgAttendance: number;
  rows: FacilityRow[];
}

export function facilitiesView(state: GameState): FacilitiesView {
  const club = state.clubs[state.user.clubId]!;
  const e = expectedIncome(state, club);
  let crowd = 0;
  let games = 0;
  for (const f of state.fixtures) {
    if (f.played && f.home === club.id) {
      crowd += f.att;
      games++;
    }
  }
  const rows = PROJECT_KINDS.map((kind): FacilityRow => {
    const stadium = kind === PROJECT.stadium;
    const project = club.projects.find((p) => p.kind === kind);
    const open = canUpgrade(club, kind);
    const cost = open ? upgradeCost(club, kind, e) : 0;
    return {
      kind,
      level: stadium ? club.stadium : kind === PROJECT.training ? club.training : club.youth,
      maxLevel: stadium ? BALANCE.facility.stadiumMax : BALANCE.facility.maxLevel,
      gain: stadium ? stadiumGain(club) : open || project ? 1 : 0,
      cost,
      days: upgradeDays(club, kind),
      running: project ? dateView(project.done) : null,
      canStart: open && cost <= club.fin.balance,
    };
  });
  return { balance: club.fin.balance, upkeep: Math.round(upkeep(club, e) / 12), avgAttendance: games === 0 ? 0 : Math.round(crowd / games), rows };
}
