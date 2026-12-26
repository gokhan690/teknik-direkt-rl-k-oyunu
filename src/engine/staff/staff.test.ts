import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { suggestTone } from '../dynamics/talks';
import { L } from '../finance/ledger';
import { stateProblems } from '../model/integrity';
import type { Club } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { runQuery } from '../sim/queries';
import { newGame, play, playToFirstMatch, playUntilSeason } from '../testkit';
import {
  assistantSkill, coachFactor, coachRate, fitnessFactor, physioFactor, preventFactor, retrainFactor, ROLE, ROLE_COUNT, scoutEye, scoutFactor, scoutReach, SKILL, staffAttrs, staffOf,
  staffWage, staffWages,
} from './staff';
import { fireStaff, hireStaff } from './staffDeals';

const ST = BALANCE.staff;

function setSkill(club: Club, role: number, skill: number): void {
  for (const s of club.staff) if (s.role === role) { s.skill = skill; s.attrs = [skill, skill, skill]; }
}

describe('personel', () => {
  it('yeni oyunda her kulübün başlangıç kadrosu ve dolu bir havuz vardır', () => {
    const state = newGame('personel', 0);
    for (const club of state.clubs) {
      expect(staffOf(club, ROLE.assistant)).toHaveLength(1);
      expect(staffOf(club, ROLE.coach)).toHaveLength(ST.initial[1]!);
      expect(staffOf(club, ROLE.scout).length).toBeGreaterThanOrEqual(ST.initial[2]!);
      expect(staffOf(club, ROLE.physio)).toHaveLength(ST.initial[3]!);
      for (const s of club.staff) expect(s.wage).toBe(staffWage(s.role, s.skill));
    }
    for (let role = 0; role < ROLE_COUNT; role++) expect(state.staffPool.filter((s) => s.role === role).length).toBeGreaterThanOrEqual(ST.pool);
    // İtibarlı kulüplerin personeli ortalamada daha niteliklidir.
    const byRep = [...state.clubs].sort((a, b) => b.rep - a.rep);
    const avg = (clubs: Club[]) => clubs.flatMap((c) => c.staff).reduce((n, s) => n + s.skill, 0) / clubs.flatMap((c) => c.staff).length;
    expect(avg(byRep.slice(0, 9))).toBeGreaterThan(avg(byRep.slice(-9)));
    expect(stateProblems(state)).toEqual([]);
  });

  it('etkiler nitelikle tekdüze değişir ve sınırlı kalır', () => {
    const state = newGame('etki', 0);
    const club = state.clubs[0]!;
    const at = (role: number, skill: number, f: (c: Club) => number) => {
      setSkill(club, role, skill);
      return f(club);
    };
    expect(at(ROLE.coach, 4, coachFactor)).toBeLessThan(at(ROLE.coach, 10, coachFactor));
    expect(at(ROLE.coach, 10, coachFactor)).toBeCloseTo(1, 10);
    expect(at(ROLE.coach, 20, coachFactor)).toBeCloseTo(1 + ST.coachGrowth, 10);
    expect(at(ROLE.physio, 20, physioFactor)).toBeLessThan(at(ROLE.physio, 10, physioFactor));
    expect(at(ROLE.physio, 10, physioFactor)).toBeCloseTo(1, 10);
    expect(at(ROLE.scout, 16, scoutFactor)).toBeGreaterThan(at(ROLE.scout, 6, scoutFactor));
    club.staff = [];
    expect(coachFactor(club)).toBeCloseTo(1 - ST.coachGrowth, 10);
    expect(physioFactor(club)).toBeCloseTo(1 + ST.physioDays, 10);
    expect(scoutFactor(club)).toBe(0.5);
    for (const k of Object.values(SKILL.assistant)) expect(assistantSkill(club, k)).toBe(0);
  });

  it('üç ayrı nitelik: ortalaması genel niteliktir, 1..20 içindedir ve kimlikten türer', () => {
    let spread = 0;
    for (let id = 1; id <= 400; id++) {
      const skill = 1 + (id % 20);
      const a = staffAttrs('nitelik', id, skill);
      expect(a).toEqual(staffAttrs('nitelik', id, skill));
      expect(a[0] + a[1] + a[2]).toBe(3 * skill);
      for (const v of a) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(20); }
      spread += Math.max(...a) - Math.min(...a);
    }
    expect(spread / 400).toBeGreaterThan(2);
  });

  it('her nitelik kendi işine yarar, ötekini değiştirmez; orta düzey etkisizdir', () => {
    const state = newGame('ayri-etki', 0);
    const club = state.clubs[0]!;
    for (const role of [ROLE.assistant, ROLE.coach, ROLE.scout, ROLE.physio]) setSkill(club, role, 10);
    const all = () => [
      coachRate(club, 0), coachRate(club, 1), coachRate(club, 2), physioFactor(club), preventFactor(club), fitnessFactor(club),
      scoutFactor(club), scoutEye(club), scoutReach(club), retrainFactor(club),
    ];
    const base = all();
    for (const v of base) expect(v).toBeCloseTo(1, 10);
    // [görev, nitelik, etkilenen satır, yön]
    const cases: [number, number, number, number][] = [
      [ROLE.coach, 0, 0, 1], [ROLE.coach, 1, 1, 1], [ROLE.coach, 2, 2, 1],
      [ROLE.physio, 0, 3, -1], [ROLE.physio, 1, 4, -1], [ROLE.physio, 2, 5, 1],
      [ROLE.scout, 0, 6, 1], [ROLE.scout, 1, 7, -1], [ROLE.scout, 2, 8, 1], [ROLE.assistant, 0, 9, 1],
    ];
    for (const [role, k, at, dir] of cases) {
      const people = club.staff.filter((s) => s.role === role);
      for (const s of people) s.attrs[k] = 18;
      all().forEach((v, i) => {
        if (i === at) expect((v - base[i]!) * dir, `${role}/${k}`).toBeGreaterThan(0.01);
        else expect(v, `${role}/${k} → ${i}`).toBeCloseTo(base[i]!, 10);
      });
      for (const s of people) s.attrs[k] = 10;
    }
  });

  it('işe alma ve çıkarma: kadro sınırı, tazminat ve havuz', () => {
    const state = newGame('ise-alma', 0);
    const club = state.clubs[0]!;
    const coach = state.staffPool.find((s) => s.role === ROLE.coach)!;
    hireStaff(state, coach.id);
    expect(club.staff.some((s) => s.id === coach.id)).toBe(true);
    expect(state.staffPool.some((s) => s.id === coach.id)).toBe(false);
    // Yardımcı kadrosu dolu: ikinci yardımcı alınamaz.
    const assistant = state.staffPool.find((s) => s.role === ROLE.assistant)!;
    expect(() => hireStaff(state, assistant.id)).toThrow();
    expect(() => hireStaff(state, 999999)).toThrow();
    const before = club.fin.balance;
    // Bir sezonluk sözleşme: anlaşılan maaşın `severanceWeeks` haftası ödenir (havuza dönen kişi olağan maaşını ister).
    const wage = coach.wage;
    fireStaff(state, coach.id);
    expect(club.fin.balance).toBe(before - wage * ST.severanceWeeks);
    expect(state.staffPool.some((s) => s.id === coach.id)).toBe(true);
    expect(() => fireStaff(state, coach.id)).toThrow();
    const view = runQuery(state, 'personnel');
    expect(view.staff).toHaveLength(club.staff.length);
    expect(view.wages).toBe(staffWages(club));
    expect(view.slots[1]).toEqual([ST.initial[1], ST.slots[1]]);
    // Adaylar: boştakiler (işine yeni son verilen kişi dışında hepsi), ayrıca görev başına en çok `poachShown` başka kulüp çalışanı.
    expect(view.market.filter((s) => s.club === null).map((s) => s.id).sort((a, b) => a - b))
      .toEqual(state.staffPool.filter((s) => s.id !== coach.id).map((s) => s.id).sort((a, b) => a - b));
    for (let role = 0; role < ROLE_COUNT; role++) expect(view.market.filter((s) => s.club !== null && s.role === role).length).toBeLessThanOrEqual(ST.poachShown);
    expect(view.market.some((s) => s.club !== null && s.fee > 0)).toBe(true);
    expect(stateProblems(state)).toEqual([]);
  });

  it('personel maaşı aylık gidere yansır; kayıt → yükleme personeli korur', () => {
    const a = newGame('maas', 0);
    const b = newGame('maas', 0);
    b.clubs[0]!.staff = [];
    play(a, 40);
    play(b, 40);
    expect(a.clubs[0]!.fin.ledger[L.wages]).toBeGreaterThan(b.clubs[0]!.fin.ledger[L.wages]!);
    const loaded = deserializeGame(serializeGame(a));
    expect(loaded.clubs[0]!.staff).toEqual(a.clubs[0]!.staff);
    expect(loaded.staffPool).toEqual(a.staffPool);
    expect(loaded.nextStaffId).toBe(a.nextStaffId);
  });

  it('sezon başında emekliler ayrılır, YZ kulüpleri boşlukları doldurur', () => {
    const state = newGame('sezon', 0);
    const other = state.clubs[1]!;
    other.staff = other.staff.filter((s) => s.role !== ROLE.physio);
    const old = state.clubs[2]!.staff[0]!;
    old.birth -= 365 * 40;
    playUntilSeason(state, state.season + 1);
    expect(staffOf(other, ROLE.physio)).toHaveLength(ST.initial[3]!);
    expect(state.clubs[2]!.staff.some((s) => s.id === old.id)).toBe(false);
    expect(staffOf(state.clubs[2]!, old.role).length).toBeGreaterThanOrEqual(ST.initial[old.role]!);
    expect(stateProblems(state)).toEqual([]);
  }, 120000);

  it('yardımcı antrenör: nitelikliyse en iyi tonu, vasatsa güvenli tonu önerir; zayıfsa susar', () => {
    const state = newGame('yardimci', 0);
    playToFirstMatch(state);
    const club = state.clubs[0]!;
    const view = runQuery(state, 'dynamics');
    const row = BALANCE.dynamics.team[0]![view.talk.context]!;
    setSkill(club, ROLE.assistant, 18);
    const sharp = suggestTone(state);
    expect(row[sharp]).toBe(Math.max(...row));
    setSkill(club, ROLE.assistant, 9);
    expect([0, 1]).toContain(suggestTone(state));
    expect(row[suggestTone(state)]).toBeGreaterThanOrEqual(0);
    setSkill(club, ROLE.assistant, 3);
    expect(suggestTone(state)).toBe(-1);
  });
});
