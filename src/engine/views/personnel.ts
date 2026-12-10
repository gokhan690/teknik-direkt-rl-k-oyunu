/** Personel görünümü: kulübün çalışanları, görev başına kadro, etkiler ve boştaki adaylar. */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import type { GameState, Staff } from '../model/state';
import { coachFactor, physioFactor, ROLE_COUNT, scoutFactor, staffOf, staffWages } from '../staff/staff';

const ST = BALANCE.staff;

export interface StaffRow {
  id: number;
  name: string;
  /** Ülkenin sırası (`nations`). */
  nation: number;
  age: number;
  role: number;
  skill: number;
  wage: number;
}

export interface PersonnelView {
  staff: StaffRow[];
  /** Görev başına [çalışan, en çok]. */
  slots: [number, number][];
  /** Haftalık toplam personel maaşı. */
  wages: number;
  /** Etkiler, yüzde (100 = etkisiz): antrenman gelişimi, sakatlık süresi, gözlem hızı. */
  effects: { growth: number; injury: number; scouting: number };
  /** İşten çıkarma tazminatı (hafta). */
  severanceWeeks: number;
  /** Boştaki adaylar: göreve, sonra niteliğe göre. */
  market: StaffRow[];
}

function row(state: GameState, s: Staff): StaffRow {
  return { id: s.id, name: `${s.first} ${s.last}`, nation: s.nation, age: ageOn(s.birth, state.today), role: s.role, skill: s.skill, wage: s.wage };
}

const order = (a: StaffRow, b: StaffRow) => a.role - b.role || b.skill - a.skill || a.id - b.id;

export function personnelView(state: GameState): PersonnelView {
  const club = state.clubs[state.user.clubId]!;
  const slots: [number, number][] = [];
  for (let role = 0; role < ROLE_COUNT; role++) slots.push([staffOf(club, role).length, ST.slots[role]!]);
  return {
    staff: club.staff.map((s) => row(state, s)).sort(order),
    slots,
    wages: staffWages(club),
    effects: {
      growth: Math.round(coachFactor(club) * 100),
      injury: Math.round(physioFactor(club) * 100),
      scouting: Math.round(scoutFactor(club) * 100),
    },
    severanceWeeks: ST.severanceWeeks,
    market: state.staffPool.map((s) => row(state, s)).sort(order),
  };
}
