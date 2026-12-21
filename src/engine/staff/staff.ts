/**
 * Personel: yardımcı antrenör, antrenörler, gözlemciler ve sağlık ekibi. Nitelikleri antrenman gelişimini,
 * sakatlık süresini, gözlem hızını ve yardımcının önerilerini etkiler. Çalışanlar kulüpte, boştakiler havuzda durur.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i } from '../core/detMath';
import { ageOn as ageOn_i, fromYmd as fromYmd_i } from '../core/gameDate';
import { deriveRng as deriveRng_i, type Rng } from '../core/rng';
import { L as L_i, spend as spend_i } from '../finance/ledger';
import { EngineError as EngineError_i } from '../model/errors';
import type { Club, GameState, Staff } from '../model/state';
import { addInboxItem as addInboxItem_i } from '../sim/inbox';
import { pickName as pickName_i } from '../world/names';
import { packNation as packNation_i } from '../world/pack';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const deriveRng = deriveRng_i;
const L = L_i;
const spend = spend_i;
const EngineError = EngineError_i;
const addInboxItem = addInboxItem_i;
const pickName = pickName_i;
const packNation = packNation_i;

const ST = BALANCE.staff;

/** Görevler. Sıra kayıt formatının parçasıdır. */
export const ROLE = { assistant: 0, coach: 1, scout: 2, physio: 3 } as const;
export const ROLE_COUNT = 4;

function bad(reason: string): never {
  throw new EngineError('game.badCommand', { reason });
}

export function staffWage(role: number, skill: number): number {
  const base = (ST.wageBase * skill * skill * ST.roleWage[role]!) / 100;
  return Math.max(ST.wageStep, Math.round(base / ST.wageStep) * ST.wageStep);
}

function createStaff(state: GameState, rng: Rng, nation: number, role: number, skill: number): Staff {
  const name = pickName(rng, packNation(state, nation));
  const s = clamp(Math.round(skill), 1, 20);
  return {
    id: state.nextStaffId++, first: name.first, last: name.last, nation,
    birth: fromYmd(state.season - rng.int(30, 60), rng.int(1, 12), rng.int(1, 28)),
    role, skill: s, wage: staffWage(role, s),
  };
}

export function staffOf(club: Club, role: number): Staff[] {
  return club.staff.filter((s) => s.role === role);
}

function sumSkill(club: Club, role: number): number {
  let sum = 0;
  for (const s of club.staff) if (s.role === role) sum += s.skill;
  return sum;
}

/** Antrenman gelişimi çarpanı: iki orta antrenör = 1; eksik/zayıf kadro düşürür, güçlü kadro yükseltir. */
export function coachFactor(club: Club): number {
  return 1 + ST.coachGrowth * clamp(sumSkill(club, ROLE.coach) / 20 - 1, -1, 1);
}

/** Sakatlık süresi çarpanı: orta bir sağlıkçı = 1; iyi ekip kısaltır. */
export function physioFactor(club: Club): number {
  return 1 - ST.physioDays * clamp(sumSkill(club, ROLE.physio) / 10 - 1, -1, 1);
}

/** Gözlem hızı çarpanı (gözlemcilerin ortalama niteliğinden). */
export function scoutFactor(club: Club): number {
  const scouts = staffOf(club, ROLE.scout);
  if (scouts.length === 0) return 0.5;
  return 0.5 + sumSkill(club, ROLE.scout) / scouts.length / 20;
}

export function assistantSkill(club: Club): number {
  let best = 0;
  for (const s of club.staff) if (s.role === ROLE.assistant && s.skill > best) best = s.skill;
  return best;
}

export function staffWages(club: Club): number {
  let sum = 0;
  for (const s of club.staff) sum += s.wage;
  return sum;
}

function skillFor(rng: Rng, rep: number): number {
  return rng.normal(ST.skillBase + (ST.skillRep * rep) / 10000, ST.skillSd);
}

function topUpPool(state: GameState, rng: Rng): void {
  const nations = state.nations.length;
  for (let role = 0; role < ROLE_COUNT; role++) {
    let have = 0;
    for (const s of state.staffPool) if (s.role === role) have++;
    for (; have < ST.pool; have++) {
      state.staffPool.push(createStaff(state, rng, rng.int(0, nations - 1), role, rng.normal(ST.poolSkill, ST.poolSd)));
    }
  }
}

/** Dünya kurulurken (ya da eski kayıtta ilk hafta): her kulübe başlangıç kadrosu, havuza boştakiler. */
export function ensureStaff(state: GameState, rng: Rng): void {
  for (const club of state.clubs) {
    if (club.staff.length > 0) continue;
    for (let role = 0; role < ROLE_COUNT; role++) {
      const count = ST.initial[role]! + (role === ROLE.scout && club.rep >= ST.extraScoutRep ? 1 : 0);
      for (let i = 0; i < count; i++) club.staff.push(createStaff(state, rng, club.nation, role, skillFor(rng, club.rep)));
    }
  }
  topUpPool(state, rng);
}

/**
 * Sezon başı: yaşı gelenler emekli olur, YZ kulüpleri boş kadrolarını itibar sırasıyla havuzun en iyileriyle
 * doldurur, havuz tamamlanır. Kullanıcının kulübüne dokunulmaz (emeklilik dışında).
 */
export function staffNewSeason(state: GameState): void {
  const rng = deriveRng(state.meta.seed, 'staff', state.season);
  const user = state.user.clubId;
  for (const club of state.clubs) {
    const stay: Staff[] = [];
    for (const s of club.staff) {
      if (ageOn(s.birth, state.today) < ST.retireAge) stay.push(s);
      else if (club.id === user) addInboxItem(state, 'inbox.staffRetired', { name: `${s.first} ${s.last}`, role: s.role }, { t: 'staff', id: 0 });
    }
    club.staff = stay;
  }
  state.staffPool = state.staffPool.filter((s) => ageOn(s.birth, state.today) < ST.retireAge);
  const order = [...state.clubs].sort((a, b) => b.rep - a.rep || a.id - b.id);
  for (const club of order) {
    if (club.id === user) continue;
    for (let role = 0; role < ROLE_COUNT; role++) {
      const want = ST.initial[role]! + (role === ROLE.scout && club.rep >= ST.extraScoutRep ? 1 : 0);
      let have = staffOf(club, role).length;
      while (have < want) {
        let best = -1;
        for (let i = 0; i < state.staffPool.length; i++) {
          const s = state.staffPool[i]!;
          if (s.role === role && (best < 0 || s.skill > state.staffPool[best]!.skill)) best = i;
        }
        if (best >= 0) club.staff.push(state.staffPool.splice(best, 1)[0]!);
        else club.staff.push(createStaff(state, rng, club.nation, role, skillFor(rng, club.rep)));
        have++;
      }
    }
  }
  topUpPool(state, rng);
}

/** Kullanıcı havuzdan birini işe alır. */
export function hireStaff(state: GameState, staffId: number): void {
  const club = state.clubs[state.user.clubId]!;
  const index = state.staffPool.findIndex((s) => s.id === staffId);
  if (index < 0) bad('noStaff');
  const s = state.staffPool[index]!;
  if (staffOf(club, s.role).length >= ST.slots[s.role]!) bad('staffFull');
  state.staffPool.splice(index, 1);
  club.staff.push(s);
}

/** Kullanıcı bir çalışanın işine son verir: tazminat ödenir, kişi havuza döner. */
export function fireStaff(state: GameState, staffId: number): void {
  const club = state.clubs[state.user.clubId]!;
  const index = club.staff.findIndex((s) => s.id === staffId);
  if (index < 0) bad('noStaff');
  const s = club.staff.splice(index, 1)[0]!;
  spend(club, L.otherOut, s.wage * ST.severanceWeeks);
  state.staffPool.push(s);
}
