/**
 * Sportif direktörün önerileri: satılabilecek fazlalıklar, sözleşmesi yaklaşanlar ve kadro ihtiyacına göre transfer adayları. Yalnız
 * görünümdür: durumu değiştirmez, para harcamaz, teklif göndermez; bütün kararlar kullanıcınındır (listeye koyma, yenileme, takip ve
 * teklif zaten var olan komutlardır). Önerinin isabeti direktörün üç niteliğine bağlıdır (`SKILL.director`):
 * - satış: kaç fazlalık getirdiği ve beklediği bedelin aralığı,
 * - kadro planı: kaç yenileme önerdiği ve adayın gücünü ne kadar doğru tarttığı,
 * - ilişkiler: tanıdığı ülke sayısı (kendi ülkesi her zaman) ve ihtiyaç başına aday sayısı.
 * Adayın gizli değeri gösterilmez: satırlar öteki listelerle aynı bilgi sisini taşır (`playerRow`).
 */

import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { stableUnit } from '../core/rng';
import type { Club, GameState, Player, Staff } from '../model/state';
import { groupOf } from '../player/groups';
import { ROLE as STAFF, SKILL, staffOf } from '../staff/staff';
import { userAcquisition } from '../transfer/acquisition';
import { isInterested, renewalRole, signingEstimate } from '../transfer/contract';
import { estimatePa } from '../transfer/insight';
import { ownerOf } from '../transfer/owner';
import { leftCover, ROLE, squadPlan, type PlanNeed } from '../transfer/squadPlan';
import { dateView, playerRow, type DateView, type PlayerRow } from './common';

const DR = BALANCE.staff.director;

export interface DirectorSale {
  player: PlayerRow;
  /** Gerekçe (`transferWhy.<kod>`). */
  why: number;
  /** Beklediği bedelin aralığı. */
  low: number;
  high: number;
}

export interface DirectorRenewal {
  player: PlayerRow;
  end: DateView;
  daysLeft: number;
  wage: number;
  /** İsteyeceği haftalık karşılık ve süre (yenileme formuyla aynı tahmin). */
  demand: number;
  years: number;
  /** Direktörün görüşü: yenile (true) ya da bitince bırak. */
  keep: boolean;
}

export interface DirectorTarget {
  player: PlayerRow;
  /** Kulübünün istediği bedel (serbestte 0) ve isteyeceği maaş. */
  ask: number;
  wage: number;
  shortlisted: boolean;
}

export interface DirectorNeed {
  group: number;
  why: number;
  targets: DirectorTarget[];
}

export interface DirectorView {
  /** Direktörün adı ve üç niteliği (satış, kadro planı, ilişkiler); kulüpte direktör yoksa null. */
  director: { name: string; attrs: [number, number, number]; lands: number } | null;
  budget: number;
  sales: DirectorSale[];
  renewals: DirectorRenewal[];
  needs: DirectorNeed[];
}

/** Direktörün tanıdığı ülkeler (kulübün ülkesi her zaman). */
function knownLands(state: GameState, club: Club, d: Staff): Set<number> {
  const lands = new Set<number>([club.nation]);
  const nations = new Set<number>(state.clubs.map((c) => c.nation));
  for (const n of nations) if (stableUnit(state.meta.seed, 'directorLand', d.id, n) * 20 < d.attrs[SKILL.director.contacts]!) lands.add(n);
  return lands;
}

/** Direktörün gözünde bugünkü güç: planı zayıf direktör az tanıdığı adayı yanlış tartar; en iyisi de tam bilmez. Tahmin ay içinde değişmez. */
export function seenLevel(state: GameState, club: Club, d: Staff, p: Player): number {
  const month = Math.floor(state.today / 30);
  const lean = stableUnit(state.meta.seed, 'directorEye', p.id, d.id * 1000 + month) * 2 - 1;
  const unknown = p.clubId === club.id ? 0 : 1 - Math.min(100, p.known) / 100;
  return p.ca + lean * DR.blur * (1 - d.attrs[SKILL.director.planning]! / 25) * (0.4 + 0.6 * unknown);
}

function salesOf(state: GameState, d: Staff, surplus: readonly { player: Player; why: number }[]): DirectorSale[] {
  const skill = d.attrs[SKILL.director.sales]!;
  const margin = DR.priceMargin * (1 - skill / 25);
  const out: DirectorSale[] = [];
  for (const { player: p, why } of surplus) {
    if (out.length >= 1 + Math.floor(skill / 3)) break;
    // Kullanıcının "satılık değil" dediği, ayrılması kesinleşmiş ya da kiralık oyuncu önerilmez.
    if (p.keep === true || p.pre !== null || p.loan !== null) continue;
    out.push({ player: playerRow(state, p), why, low: Math.round(p.value * (1 - margin)), high: Math.round(p.value * (1 + margin)) });
  }
  return out;
}

function renewalsOf(state: GameState, club: Club, d: Staff, roles: ReadonlyMap<number, number>): DirectorRenewal[] {
  const horizon = fromYmd(state.season + 2, 6, 30);
  const nearEnd = fromYmd(state.season + 1, 6, 30);
  const list = state.players
    .filter((p) => p.clubId === club.id && ownerOf(p) === club.id && p.loan === null && p.pre === null && p.contract !== null && p.contract.end <= horizon)
    .map((p) => {
      const role = roles.get(p.id) ?? ROLE.backup;
      const age = ageOn(p.birth, state.today);
      const keep = role === ROLE.first || role === ROLE.prospect || (role === ROLE.rotation && age < DR.oldAge);
      return { p, keep, soon: p.contract!.end <= nearEnd };
    })
    // Uzun süresi olan yedek için söylenecek bir şey yoktur.
    .filter((x) => x.keep || x.soon);
  list.sort((a, b) => Number(b.keep && b.soon) - Number(a.keep && a.soon) || Number(b.keep) - Number(a.keep) || b.p.ca - a.p.ca || a.p.id - b.p.id);
  return list.slice(0, 2 + Math.floor(d.attrs[SKILL.director.planning]! / 3)).map(({ p, keep }) => {
    const est = signingEstimate(state, p, club, renewalRole(state, p, club));
    return {
      player: playerRow(state, p), end: dateView(p.contract!.end), daysLeft: p.contract!.end - state.today, wage: p.contract!.wage, demand: est.high, years: est.years, keep,
    };
  });
}

function targetsOf(state: GameState, club: Club, d: Staff, need: PlanNeed, lands: ReadonlySet<number>, taken: Set<number>): DirectorTarget[] {
  const budget = club.fin.transferBudget;
  const found: { p: Player; score: number }[] = [];
  for (const p of state.players) {
    if (p.clubId === club.id || p.ca < need.minCa - DR.blur || taken.has(p.id) || p.loan !== null || p.pre !== null) continue;
    if (p.clubId !== null && (p.value > budget * DR.reachOver || !lands.has(state.clubs[p.clubId]!.nation))) continue;
    if (groupOf(p) !== need.group || (need.left && !leftCover(p, need.group))) continue;
    const age = ageOn(p.birth, state.today);
    if (age > Math.min(need.maxAge, DR.targetAge)) continue;
    const now = seenLevel(state, club, d, p);
    if (now < need.minCa) continue;
    const upside = age <= 23 ? Math.max(0, estimatePa(state, club, p) - p.ca) * DR.upside : 0;
    found.push({ p, score: now + upside - (budget > 0 ? (p.value / budget) * DR.priceLoad : 0) });
  }
  found.sort((a, b) => b.score - a.score || a.p.id - b.p.id);
  const want = d.attrs[SKILL.director.contacts]! >= DR.moreTargets ? 3 : 2;
  const out: DirectorTarget[] = [];
  // Satıcının tutumu ve maaş hesabı pahalıdır: yalnız en iyi adaylar için, yeterince bulununca durur.
  for (const { p } of found.slice(0, DR.checks)) {
    if (out.length >= want) break;
    if (!isInterested(state, p, club, true)) continue;
    const deal = userAcquisition(state, p);
    if (!deal || deal.refuse !== null || !deal.fitsBudget || !deal.fitsWage) continue;
    taken.add(p.id);
    out.push({ player: playerRow(state, p), ask: deal.ask, wage: deal.wageHigh, shortlisted: state.transfers.shortlist.includes(p.id) });
  }
  return out;
}

export function directorView(state: GameState): DirectorView {
  const club = state.clubs[state.user.clubId]!;
  const d = staffOf(club, STAFF.director)[0];
  const budget = club.fin.transferBudget;
  if (!d) return { director: null, budget, sales: [], renewals: [], needs: [] };
  const plan = squadPlan(state, club);
  const lands = knownLands(state, club, d);
  const taken = new Set<number>();
  const needs: DirectorNeed[] = [];
  for (const need of plan.needs) {
    if (needs.length >= DR.needs) break;
    if (needs.some((n) => n.group === need.group)) continue;
    needs.push({ group: need.group, why: need.why, targets: targetsOf(state, club, d, need, lands, taken) });
  }
  return {
    director: { name: `${d.first} ${d.last}`, attrs: [...d.attrs], lands: lands.size },
    budget,
    sales: salesOf(state, d, plan.surplus),
    renewals: renewalsOf(state, club, d, plan.roles),
    needs,
  };
}
