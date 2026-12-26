/** Personel görünümü: kulübün çalışanları ve sözleşmeleri, görev başına kadro, niteliklerin etkisi, gelen teklifler ve adaylar. */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import type { GameState, Staff } from '../model/state';
import {
  coachFactor, coachRate, fitnessFactor, physioFactor, preventFactor, retrainFactor, ROLE, ROLE_COUNT, scoutEye, scoutFactor, scoutReach, staffOf, staffWages,
} from '../staff/staff';
import { buyoutOf, poachWage, settled, severanceOf, termYear, wageFor, wouldJoin } from '../staff/staffDeals';
import { clubRef, clubRefById, type ClubRef } from './common';

const ST = BALANCE.staff;

export interface StaffRow {
  id: number;
  name: string;
  /** Ülkenin sırası (`nations`). */
  nation: number;
  age: number;
  role: number;
  /** Genel nitelik ve göreve özgü üç nitelik (1..20; sıra: `staff/staff.ts SKILL`). */
  skill: number;
  attrs: [number, number, number];
  wage: number;
  /** Sözleşmenin bittiği yıl (30 Haziran); boştaki kişide 0. */
  until: number;
}

/** Çalışana başka kulüpten gelen teklif. */
export interface StaffBidRow {
  club: ClubRef | null;
  /** Kulübe ödenecek tazminat, çalışana önerilen haftalık maaş, yanıt için kalan gün. */
  fee: number;
  wage: number;
  days: number;
}

/** Kulübün çalışanı. */
export interface OwnStaffRow extends StaffRow {
  /** Sözleşmesi bu sezonun sonunda biter. */
  ending: boolean;
  /** Teklifi geri çevrildi: yenilemez, sözleşmesi bitince ayrılır. */
  leaving: boolean;
  /** İşine son verme tazminatı. */
  severance: number;
  /** 1..3 sezonluk yenilemede istediği haftalık maaş; sözleşmeyi uzatmayan süre 0. */
  renew: number[];
  bid: StaffBidRow | null;
}

/** İşe alınabilecek aday: boşta (kulüp null) ya da başka kulüpte (tazminatla). */
export interface MarketRow extends StaffRow {
  club: ClubRef | null;
  fee: number;
  /** 1..3 sezonluk sözleşmede istediği haftalık maaş. */
  wages: number[];
}

export interface PersonnelView {
  staff: OwnStaffRow[];
  /** Görev başına [çalışan, en çok]. */
  slots: [number, number][];
  /** Bugün imzalanan 1..3 sezonluk sözleşmenin bitiş yılı. */
  terms: number[];
  /** Haftalık toplam personel maaşı ve kasa (tazminat kasadan ödenir). */
  wages: number;
  cash: number;
  /** Etkiler, yüzde (100 = etkisiz): antrenman gelişimi, sakatlık süresi, gözlem hızı. */
  effects: { growth: number; injury: number; scouting: number };
  /** Görev ve nitelik başına etki, yüzde; yüzdeyle ölçülmeyen nitelikte null (`staff.effectOf.<görev>.<nitelik>`). */
  detail: (number | null)[][];
  /** Adaylar: boştakiler, sonra başka kulüplerden gelmeyi kabul edecekler; göreve, sonra niteliğe göre. */
  market: MarketRow[];
}

function row(state: GameState, s: Staff): StaffRow {
  return {
    id: s.id, name: `${s.first} ${s.last}`, nation: s.nation, age: ageOn(s.birth, state.today), role: s.role, skill: s.skill, attrs: [...s.attrs], wage: s.wage, until: s.until,
  };
}

const order = (a: StaffRow, b: StaffRow) => a.role - b.role || b.skill - a.skill || a.id - b.id;
const YEARS = Array.from({ length: ST.yearsMax }, (_, i) => i + 1);
const pct = (factor: number): number => Math.round(factor * 100);

export function personnelView(state: GameState): PersonnelView {
  const club = state.clubs[state.user.clubId]!;
  const slots: [number, number][] = [];
  for (let role = 0; role < ROLE_COUNT; role++) slots.push([staffOf(club, role).length, ST.slots[role]!]);

  const detail: (number | null)[][] = Array.from({ length: ROLE_COUNT }, () => [null, null, null]);
  detail[ROLE.assistant] = [pct(retrainFactor(club)), null, null];
  detail[ROLE.coach] = [pct(coachRate(club, 0)), pct(coachRate(club, 1)), pct(coachRate(club, 2))];
  detail[ROLE.scout] = [pct(scoutFactor(club)), pct(scoutEye(club)), pct(scoutReach(club))];
  detail[ROLE.physio] = [pct(physioFactor(club)), pct(preventFactor(club)), pct(fitnessFactor(club))];

  const terms = YEARS.map((y) => termYear(state, y));
  const free: MarketRow[] = state.staffPool.filter((s) => !s.leaving).map((s) => ({ ...row(state, s), club: null, fee: 0, wages: YEARS.map((y) => wageFor(s, y)) }));
  const others: MarketRow[] = [];
  for (const from of state.clubs) {
    if (from.id === club.id || !wouldJoin(from, club)) continue;
    for (const s of from.staff) if (settled(state, s)) others.push({ ...row(state, s), club: clubRef(from), fee: buyoutOf(state, s), wages: YEARS.map(() => poachWage(s)) });
  }
  others.sort(order);
  const shown: number[] = Array.from({ length: ROLE_COUNT }, () => 0);
  const best = others.filter((s) => shown[s.role]!++ < ST.poachShown);

  return {
    staff: club.staff.map((s) => {
      const bid = state.staffBids.find((b) => b.staff === s.id);
      return {
        ...row(state, s),
        ending: s.until <= state.season + 1,
        leaving: s.leaving,
        severance: severanceOf(state, s),
        renew: YEARS.map((y) => (s.leaving || bid || terms[y - 1]! <= s.until ? 0 : wageFor(s, y, s.wage))),
        bid: bid ? { club: clubRefById(state, bid.club), fee: bid.fee, wage: bid.wage, days: Math.max(0, bid.until - state.today) } : null,
      };
    }).sort(order),
    slots,
    terms,
    wages: staffWages(club),
    cash: club.fin.balance,
    effects: { growth: pct(coachFactor(club)), injury: pct(physioFactor(club)), scouting: pct(scoutFactor(club)) },
    detail,
    market: [...free.sort(order), ...best].sort((a, b) => a.role - b.role || Number(a.club !== null) - Number(b.club !== null) || order(a, b)),
  };
}
