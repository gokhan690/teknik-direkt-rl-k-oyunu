import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { suggestTone } from '../dynamics/talks';
import { L } from '../finance/ledger';
import { stateProblems } from '../model/integrity';
import type { Club } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { runQuery } from '../sim/queries';
import { newGame, play, playToFirstMatch, playUntilSeason } from '../testkit';
import { assistantSkill, coachFactor, fireStaff, hireStaff, physioFactor, ROLE, scoutFactor, staffOf, staffWage, staffWages } from './staff';

const ST = BALANCE.staff;

function setSkill(club: Club, role: number, skill: number): void {
  for (const s of club.staff) if (s.role === role) s.skill = skill;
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
    for (let role = 0; role < 4; role++) expect(state.staffPool.filter((s) => s.role === role).length).toBeGreaterThanOrEqual(ST.pool);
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
    expect(assistantSkill(club)).toBe(0);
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
    fireStaff(state, coach.id);
    expect(club.fin.balance).toBe(before - coach.wage * ST.severanceWeeks);
    expect(state.staffPool.some((s) => s.id === coach.id)).toBe(true);
    expect(() => fireStaff(state, coach.id)).toThrow();
    const view = runQuery(state, 'personnel');
    expect(view.staff).toHaveLength(club.staff.length);
    expect(view.wages).toBe(staffWages(club));
    expect(view.slots[1]).toEqual([ST.initial[1], ST.slots[1]]);
    expect(view.market.length).toBe(state.staffPool.length);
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
