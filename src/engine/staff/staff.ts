/**
 * Personel: yardımcı antrenör, antrenörler, gözlemciler, sağlık ekibi ve sportif direktör. Herkesin göreve özgü üç niteliği
 * vardır (`SKILL`); genel nitelik bunların ortalamasıdır, maaşı o belirler. Çalışanlar kulüpte, boştakiler havuzda durur.
 * Sözleşme, yenileme ve kulüpler arası geçiş: `staff/staffDeals.ts`.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i } from '../core/detMath';
import { fromYmd as fromYmd_i } from '../core/gameDate';
import { deriveRng as deriveRng_i, type Rng } from '../core/rng';
import type { Club, GameState, Staff } from '../model/state';
import { pickName as pickName_i } from '../world/names';
import { packNation as packNation_i } from '../world/pack';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const fromYmd = fromYmd_i;
const deriveRng = deriveRng_i;
const pickName = pickName_i;
const packNation = packNation_i;

const ST = BALANCE.staff;

/** Görevler. Sıra kayıt formatının parçasıdır. */
export const ROLE = { assistant: 0, coach: 1, scout: 2, physio: 3, director: 4 } as const;
export const ROLE_COUNT = 5;

/**
 * Göreve özgü nitelikler: `Staff.attrs` içindeki sıraları (kayıt formatının parçasıdır) ve işledikleri yer.
 * - Yardımcı: taktik (oyuncunun yeni mevkiyi öğrenmesi), insan yönetimi (konuşma önerisi), rakip okuma (rakip analizi önerisi).
 * - Antrenör: hücum, savunma, gençler (o oyuncuların antrenmandaki gelişimi).
 * - Gözlemci: güç okuma (tanıma hızı), potansiyel okuma (tahminin isabeti), çevre (süzgeçli ve yurt dışı arama).
 * - Sağlıkçı: tedavi (sakatlık süresi), önleme (antrenman sakatlığı), kondisyon (gece toparlanması).
 * - Sportif direktör: satış, kadro planı, ilişkiler (önerilerinin isabeti; bkz. `views/director.ts`).
 */
export const SKILL = {
  assistant: { tactics: 0, people: 1, rivals: 2 },
  coach: { attack: 0, defence: 1, youth: 2 },
  scout: { ability: 0, potential: 1, reach: 2 },
  physio: { treat: 0, prevent: 1, fitness: 2 },
  director: { sales: 0, planning: 1, contacts: 2 },
} as const;

export function staffWage(role: number, skill: number): number {
  const base = (ST.wageBase * skill * skill * ST.roleWage[role]!) / 100;
  return Math.max(ST.wageStep, Math.round(base / ST.wageStep) * ST.wageStep);
}

function createStaff(state: GameState, rng: Rng, nation: number, role: number, skill: number): Staff {
  const name = pickName(rng, packNation(state, nation));
  const s = clamp(Math.round(skill), 1, 20);
  const id = state.nextStaffId++;
  return {
    id, first: name.first, last: name.last, nation,
    birth: fromYmd(state.season - rng.int(30, 60), rng.int(1, 12), rng.int(1, 28)),
    role, skill: s, attrs: staffAttrs(state.meta.seed, id, s), wage: staffWage(role, s), until: 0, leaving: false, since: 0,
  };
}

/**
 * Genel niteliği üçe ayırır: ortalama tam olarak `skill` kalır, hiçbiri 1..20 dışına çıkmaz. Kişinin kimliğinden türer (kendi
 * RNG akışı): eski kayıttaki çalışanlar da göçte aynı işlevle ayrılır.
 */
export function staffAttrs(seed: string, id: number, skill: number): [number, number, number] {
  const m = Math.min(ST.attrSpread, skill - 1, 20 - skill);
  if (m <= 0) return [skill, skill, skill];
  const rng = deriveRng(seed, 'staffAttrs', id);
  const a = rng.int(-m, m);
  const b = rng.int(Math.max(-m, -m - a), Math.min(m, m - a));
  return [skill + a, skill + b, skill - a - b];
}

/** Dünya kurulurken ve YZ kulüplerinde sözleşme süresi (bitiş yılı): 1..`yearsMax` sezon, kimlikten türer. */
export function staffTerm(seed: string, id: number, season: number): number {
  return season + deriveRng(seed, 'staffTerm', id, season).int(1, ST.yearsMax);
}

export function staffOf(club: Club, role: number): Staff[] {
  return club.staff.filter((s) => s.role === role);
}

/** Görevdekilerin bir niteliğinin toplamı. */
function sumAttr(club: Club, role: number, k: number): number {
  let sum = 0;
  for (const s of club.staff) if (s.role === role) sum += s.attrs[k]!;
  return sum;
}

/** Görevdekilerin bir niteliğinin ortalaması; görevde kimse yoksa 0. */
function meanAttr(club: Club, role: number, k: number): number {
  let sum = 0;
  let n = 0;
  for (const s of club.staff) {
    if (s.role !== role) continue;
    sum += s.attrs[k]!;
    n++;
  }
  return n > 0 ? sum / n : 0;
}

/** Orta düzeye (toplam `mid`) göre −1..1 sapma. */
const lean = (sum: number, mid: number): number => clamp(sum / mid - 1, -1, 1);

/**
 * Antrenman gelişimi çarpanı, antrenörlerin `k` niteliğinden (`SKILL.coach`): iki orta antrenör = 1; eksik/zayıf kadro
 * düşürür, güçlü kadro yükseltir.
 */
export function coachRate(club: Club, k: number): number {
  return 1 + ST.coachGrowth * lean(sumAttr(club, ROLE.coach, k), 20);
}

/** Antrenörlerin üç alandaki çarpanının ortalaması (özet gösterim). */
export function coachFactor(club: Club): number {
  return (coachRate(club, 0) + coachRate(club, 1) + coachRate(club, 2)) / 3;
}

/** Sakatlık süresi çarpanı: orta bir sağlıkçı = 1; iyi ekip kısaltır. */
export function physioFactor(club: Club): number {
  return 1 - ST.physioDays * lean(sumAttr(club, ROLE.physio, SKILL.physio.treat), 10);
}

/** Antrenmanda sakatlanma olasılığının çarpanı. */
export function preventFactor(club: Club): number {
  return 1 - ST.physioPrevent * lean(sumAttr(club, ROLE.physio, SKILL.physio.prevent), 10);
}

/** Gece toparlanmasının çarpanı. */
export function fitnessFactor(club: Club): number {
  return 1 + ST.physioFitness * lean(sumAttr(club, ROLE.physio, SKILL.physio.fitness), 10);
}

/** Tanıma hızı çarpanı (gözlemcilerin ortalama güç okuması). */
export function scoutFactor(club: Club): number {
  return 0.5 + meanAttr(club, ROLE.scout, SKILL.scout.ability) / 20;
}

/** Potansiyel tahminindeki sapmanın çarpanı: iyi göz daraltır, gözlemcisiz kulüpte genişler. */
export function scoutEye(club: Club): number {
  return 1 - ST.scoutEye * lean(meanAttr(club, ROLE.scout, SKILL.scout.potential), 10);
}

/** Süzgeçli ve yurt dışı aramanın verimi (gözlemcilerin ortalama çevresi). */
export function scoutReach(club: Club): number {
  return 0.5 + meanAttr(club, ROLE.scout, SKILL.scout.reach) / 20;
}

/** Yardımcı antrenörün `k` niteliği (`SKILL.assistant`); yardımcı yoksa 0. */
export function assistantSkill(club: Club, k: number): number {
  let best = 0;
  for (const s of club.staff) if (s.role === ROLE.assistant && s.attrs[k]! > best) best = s.attrs[k]!;
  return best;
}

/** Yeni mevki öğrenme hızının çarpanı (yardımcının taktik bilgisi). */
export function retrainFactor(club: Club): number {
  return 1 + ST.assistantRetrain * lean(assistantSkill(club, SKILL.assistant.tactics), 10);
}

export function staffWages(club: Club): number {
  let sum = 0;
  for (const s of club.staff) sum += s.wage;
  return sum;
}

/** Kulübün itibarına yakışan personel niteliği. */
export function staffLevel(rep: number): number {
  return ST.skillBase + (ST.skillRep * rep) / 10000;
}

function skillFor(rng: Rng, rep: number): number {
  return rng.normal(staffLevel(rep), ST.skillSd);
}

/** Görevin havuzunu tamamlar (kullanıcıya dargın olan aday sayılmaz). */
export function topUpRole(state: GameState, rng: Rng, role: number): void {
  const nations = state.nations.length;
  let have = 0;
  for (const s of state.staffPool) if (s.role === role && !s.leaving) have++;
  for (; have < ST.pool; have++) {
    state.staffPool.push(createStaff(state, rng, rng.int(0, nations - 1), role, rng.normal(ST.poolSkill, ST.poolSd)));
  }
}

/** Boşta kimsenin kalmadığı görevlere aday gelir (eski kayıtta sportif direktör havuzu böyle dolar). Kendi RNG akışı vardır. */
export function refreshPool(state: GameState): void {
  for (let role = 0; role < ROLE_COUNT; role++) {
    if (!state.staffPool.some((s) => s.role === role && !s.leaving)) topUpRole(state, deriveRng(state.meta.seed, 'staffPool', state.today, role), role);
  }
}

/** YZ kulübünün bu görevde tuttuğu kişi sayısı (sportif direktör yalnız kullanıcının işidir). */
export function aiSlots(club: Club, role: number): number {
  return ST.initial[role]! + (role === ROLE.scout && club.rep >= ST.extraScoutRep ? 1 : 0);
}

/** Dünya kurulurken (ya da eski kayıtta ilk hafta): her kulübe başlangıç kadrosu, havuza boştakiler. */
export function ensureStaff(state: GameState, rng: Rng): void {
  for (const club of state.clubs) {
    if (club.staff.length > 0) continue;
    for (let role = 0; role < ROLE_COUNT; role++) {
      const count = aiSlots(club, role);
      for (let i = 0; i < count; i++) {
        const s = createStaff(state, rng, club.nation, role, skillFor(rng, club.rep));
        s.until = staffTerm(state.meta.seed, s.id, state.season);
        club.staff.push(s);
      }
    }
  }
  for (let role = 0; role < ROLE_COUNT; role++) topUpRole(state, rng, role);
}

/**
 * YZ kulübünün boş görevlerini havuzun en iyileriyle doldurur; havuz boşsa yeni biri gelir. Kullanıcıya dargın olan, dargınlığı bitene
 * kadar boşta kalır: araya başka kulüp girip süreyi kısaltamaz.
 */
export function fillStaff(state: GameState, club: Club, rng: Rng): void {
  for (let role = 0; role < ROLE_COUNT; role++) {
    const want = aiSlots(club, role);
    let have = staffOf(club, role).length;
    while (have < want) {
      let best = -1;
      for (let i = 0; i < state.staffPool.length; i++) {
        const s = state.staffPool[i]!;
        if (s.role === role && !s.leaving && (best < 0 || s.skill > state.staffPool[best]!.skill)) best = i;
      }
      const s = best >= 0 ? state.staffPool.splice(best, 1)[0]! : createStaff(state, rng, club.nation, role, skillFor(rng, club.rep));
      joinClub(state, club, s, staffTerm(state.meta.seed, s.id, state.season), staffWage(role, s.skill));
      have++;
    }
  }
}

/** Kişi kulübe girer: sözleşmesi ve maaşı yazılır. */
export function joinClub(state: GameState, club: Club, s: Staff, until: number, wage: number): void {
  s.until = until;
  s.since = state.today;
  s.wage = wage;
  s.leaving = false;
  club.staff.push(s);
}

/** Kişi boşa çıkar: havuzda olağan maaşını ister. */
export function toPool(state: GameState, s: Staff): void {
  s.until = 0;
  s.since = 0;
  s.leaving = false;
  s.wage = staffWage(s.role, s.skill);
  state.staffPool.push(s);
}
