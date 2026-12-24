/**
 * Kadro planı (V4.1 / T2, C8.2). Her YZ kulübü, hocasının dizilişlerine ve oynadığı yarışmalara göre mevki grubu başına
 * istediği derinliği ve düzeyi tutar; oyuncuları ilk 11, rotasyon, yedek, gelecek vaat eden ve fazlalık olarak sıralar;
 * sözleşme ufkunu (bu sezon ayrılacak ilk 11 oyuncusu) ve yaş eğrisini (halefi olmayan yaşlanan as) okur. Plan
 * durumdan her seferinde yeniden türetilir (kayda yazılmaz; aynı durum aynı planı verir) ve şunları yönetir:
 *
 *  - Alım: ihtiyaçlar plandan ve gerekçesiyle çıkar (`WHY`: mevkide asgari yok, sayıca eksik, ilk 11 oyuncusu ayrılıyor,
 *    yaşlanan as, sol ayaklı yedek yok, kıta kupası derinliği, kalite, yeni hocanın dizilişi). Gerekçe işlemle birlikte
 *    saklanır (`noteWhy`) ve haber akışında, kulüp ekranında okunur.
 *  - Satış ve serbest bırakma: fazlalık mevkiye, düzeye, ücret yüküne, yaşa ve kimliğe göre sıralanır.
 *  - Yenileme: planda tutulan oyuncunun bu sezon biten sözleşmesi bahar aylarında yenilenir.
 *  - Hoca değişimi: yeni hocanın dizilişi ve oyunu hedefleri ve uyumu değiştirir; uymayan oyuncular `settleDays` içinde
 *    kademeli olarak fazlalığa döner (ilk gün tasfiye yok). Hoca değişimi `Manager.since` ile kariyer başlangıcından
 *    sonraki atamadan okunur.
 *
 * Plan gizli bilgi okumaz: potansiyel yerine kulübün algıladığı potansiyel (`insight.ts aiPotential`), kişilik yerine görünen veriler.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i, fromYmd as fromYmd_i } from '../core/gameDate';
import type { Rng } from '../core/rng';
import { P as P_i } from '../model/attrs';
import type { Club, GameState, Manager, Player } from '../model/state';
import { GROUP_COUNT as GROUP_COUNT_i, GROUP_MIN as GROUP_MIN_i, GROUP_TARGET as GROUP_TARGET_i, groupOf as groupOf_i } from '../player/groups';
import { FORMATIONS as FORMATIONS_i } from '../tactics/formations';
import { findPlayer as findPlayer_i, squadOf as squadOf_i } from '../world/lookup';
import { formationSlots as formationSlots_i, styleFit as styleFit_i } from './fit';
import { identOf as identOf_i, TRANSFER_ID as TRANSFER_ID_i } from './identity';
import { aiPotential as aiPotential_i, aiUpside as aiUpside_i } from './insight';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const P = P_i;
const GROUP_COUNT = GROUP_COUNT_i;
const GROUP_MIN = GROUP_MIN_i;
const GROUP_TARGET = GROUP_TARGET_i;
const groupOf = groupOf_i;
const FORMATIONS = FORMATIONS_i;
const findPlayer = findPlayer_i;
const squadOf = squadOf_i;
const formationSlots = formationSlots_i;
const styleFit = styleFit_i;
const identOf = identOf_i;
const TRANSFER_ID = TRANSFER_ID_i;
const aiPotential = aiPotential_i;
const aiUpside = aiUpside_i;

const SP = BALANCE.squadPlan;
const T = BALANCE.transfer;

/** Oyuncunun plandaki yeri. `review`: yeni hocanın düzeninde fazlalık, geçiş süresi dolmadığı için henüz satılmaz. */
export const ROLE = { first: 0, rotation: 1, backup: 2, prospect: 3, surplus: 4, review: 5 } as const;

/**
 * YZ transfer kararının gerekçesi (işlem kaydında ve haberde anahtar + sayı olarak durur; metin arayüzde `transferWhy.<kod>`).
 * 1..10 alım, 20..29 satış ve ayrılık, 30..31 genç oyuncu.
 */
export const WHY = {
  noCover: 1, shortage: 2, leaving: 3, ageing: 4, leftFoot: 5, continental: 6, upgrade: 7, coach: 8, scouted: 9, outside: 10,
  surplus: 20, wage: 21, age: 22, peak: 23, crisis: 24, coachFit: 25, bid: 26,
  loan: 30, recall: 31,
} as const;

export interface PlanNeed {
  group: number;
  why: number;
  minCa: number;
  /** Öncelik (büyük önce). */
  prio: number;
  /** Mevkide sayıca eksik var mı (aday puanında kısa vadeli çözüm). */
  shortage: boolean;
  /** Sol ayaklı (ya da sol tarafa doğal) aday şartı. */
  left: boolean;
  /** Adayın en büyük yaşı (yaşlanan asın halefi); sınır yoksa 99. */
  maxAge: number;
}

export interface PlanSurplus {
  player: Player;
  why: number;
}

export interface SquadPlan {
  /** Hocanın dizilişlerinin mevki grubu başına oynattığı oyuncu (iki ailenin büyüğü). */
  slots: number[];
  /** Grup başına istenen derinlik. */
  targets: number[];
  /** Kadro düzeyi (ilk 16'nın CA ortalaması). */
  level: number;
  /** Oyuncu kimliği → `ROLE`. */
  roles: Map<number, number>;
  /** Şimdi elden çıkarılabilecek fazlalıklar, en gözden çıkarılabilir önce. */
  surplus: PlanSurplus[];
  /** Geçiş süresi yüzünden henüz fazlalık sayılmayan, yeni düzene uymayan oyuncu sayısı. */
  review: number;
  /** Öncelik sırasıyla ihtiyaçlar. */
  needs: PlanNeed[];
}

/** Kulübün menajeri (yoksa undefined). */
export function coachOfClub(state: GameState, club: Club): Manager | undefined {
  return club.manager === null ? undefined : state.managers.find((m) => m.id === club.manager);
}

/** Hoca kariyer başlangıcından sonra atandıysa atamadan bu yana geçen gün; yoksa −1. */
export function daysSinceCoachChange(state: GameState, club: Club): number {
  const m = coachOfClub(state, club);
  if (!m || m.since <= state.meta.startDay) return -1;
  return state.today - m.since;
}

/** Hocanın iki diziliş ailesinin (yoksa kulübün dizilişinin) grup başına en büyük oyuncu sayısı. */
export function planSlots(state: GameState, club: Club): number[] {
  const m = coachOfClub(state, club);
  if (!m) return formationSlots(club.tactic.formation);
  const a = formationSlots(m.formation);
  const b = formationSlots(m.alt ?? m.formation);
  return a.map((v, g) => Math.max(v, b[g]!));
}

/** `GROUP_TARGET` hedeflerinin dayandığı olağan 11 (fit.ts ile aynı). */
const BASE_SLOTS: readonly number[] = [1, 2, 2, 3, 2, 1];

/** Formasyon ailesinin sol kanat/bek yeri var mı (grup 2 bek, grup 4 kanat). */
function hasLeftSlot(state: GameState, club: Club, group: number): boolean {
  const m = coachOfClub(state, club);
  const forms = m ? [m.formation, m.alt ?? m.formation] : [club.tactic.formation];
  const left: readonly number[] = group === 2 ? [P.DL, P.WBL] : [P.ML, P.AML];
  for (const f of forms) {
    const layout = FORMATIONS[f] ?? FORMATIONS[0]!;
    if (layout.slots.some((s) => left.includes(s.pos))) return true;
  }
  return false;
}

/** Sol tarafta oynayabilir mi: sol ya da iki ayaklı, ya da sol mevkiye doğal. */
export function leftCover(p: Player, group: number): boolean {
  if (p.foot !== 0) return true;
  return group === 2 ? Math.max(p.pos[P.DL]!, p.pos[P.WBL]!) >= 15 : Math.max(p.pos[P.ML]!, p.pos[P.AML]!) >= 15;
}

function seasonEnd(state: GameState): number {
  return fromYmd(state.season + 1, 6, 30);
}

/** Sezon sonunda kulüpten ayrılacak mı: başka kulüple ön anlaşması var ya da sözleşmesi biten yaşlı oyuncu. */
function leaving(club: Club, p: Player, age: number, end: number): boolean {
  if (p.pre !== null && p.pre.club !== club.id) return true;
  if (p.loan !== null) return false;
  return p.contract !== null && p.contract.end <= end && age >= SP.leavingAge;
}

/**
 * Oyuncunun kulüpte kalma puanı (büyük = tutulur): düzeye göre yetenek, gençte tahmini potansiyel, kimliğe göre yaş
 * cezası, ücret yükü ve hocanın oyununa uyum.
 */
function keepScore(state: GameState, club: Club, p: Player, age: number, level: number, avgWage: number): number {
  const kind = identOf(club).transfer;
  let score = p.ca - level;
  if (age <= 23) score += Math.max(0, aiPotential(state, club, p) - p.ca) * SP.keepUpside;
  const from = SP.keepAge[kind]!;
  if (age > from) score -= (age - from) * SP.keepAgeW;
  const wage = p.contract?.wage ?? 0;
  if (avgWage > 0 && wage > avgWage) score -= (wage / avgWage - 1) * SP.keepWage * (kind === TRANSFER_ID.frugal ? 2 : 1);
  score += styleFit(club, p) * SP.keepFit;
  return score;
}

/** Fazlalık gerekçesi: yeni hoca, yaş, ücret ya da sayıca fazlalık. */
function surplusWhy(club: Club, p: Player, age: number, avgWage: number, coachDrop: boolean): number {
  if (coachDrop) return WHY.coachFit;
  const kind = identOf(club).transfer;
  if (age > SP.keepAge[kind]! + 2) return WHY.age;
  if (avgWage > 0 && (p.contract?.wage ?? 0) > avgWage * 1.5) return WHY.wage;
  return WHY.surplus;
}

/** Kulübün kadro planı (yukarıdaki açıklama). `squad` verilmezse kulübün kadrosu okunur. */
export function squadPlan(state: GameState, club: Club, squad: readonly Player[] = squadOf(state, club)): SquadPlan {
  const slots = planSlots(state, club);
  const euro = club.board.euroCup >= 0 ? SP.continental : 0;
  const targets: number[] = [];
  for (let g = 0; g < GROUP_COUNT; g++) {
    const base = Math.max(GROUP_MIN[g]!, GROUP_TARGET[g]! + slots[g]! - BASE_SLOTS[g]!);
    targets.push(base + (g === 1 || g === 3 ? euro : 0));
  }
  const sorted = [...squad].sort((a, b) => b.ca - a.ca || a.id - b.id);
  const top = sorted.slice(0, 16);
  const level = top.length === 0 ? 0 : top.reduce((s, p) => s + p.ca, 0) / top.length;
  let wageSum = 0;
  let wageN = 0;
  for (const p of squad) {
    if (p.contract && p.loan === null) {
      wageSum += p.contract.wage;
      wageN++;
    }
  }
  const avgWage = wageN > 0 ? wageSum / wageN : 0;
  const endDay = seasonEnd(state);
  const since = daysSinceCoachChange(state, club);
  const settling = since >= 0 && since < SP.settleDays;

  const roles = new Map<number, number>();
  const groups: Player[][] = Array.from({ length: GROUP_COUNT }, () => []);
  const ageOf = new Map<number, number>();
  for (const p of sorted) {
    groups[groupOf(p)]!.push(p);
    ageOf.set(p.id, ageOn(p.birth, state.today));
  }
  const candidates: { p: Player; score: number; why: number; coach: boolean }[] = [];
  const needs: PlanNeed[] = [];
  for (let g = 0; g < GROUP_COUNT; g++) {
    const list = groups[g]!; // CA sırasıyla
    const firstN = Math.max(1, slots[g]!);
    const rotN = Math.ceil(firstN / 2);
    const rest: { p: Player; score: number }[] = [];
    list.forEach((p, i) => {
      if (i < firstN) roles.set(p.id, ROLE.first);
      else if (i < firstN + rotN) roles.set(p.id, ROLE.rotation);
      else rest.push({ p, score: keepScore(state, club, p, ageOf.get(p.id)!, level, avgWage) });
    });
    rest.sort((a, b) => b.score - a.score || a.p.id - b.p.id);
    let kept = Math.min(list.length, firstN + rotN);
    for (const { p, score } of rest) {
      const age = ageOf.get(p.id)!;
      if (age <= SP.prospectAge && aiUpside(state, club, p) >= SP.prospectUpside) {
        roles.set(p.id, ROLE.prospect);
        continue;
      }
      if (kept < targets[g]! || p.loan !== null) {
        roles.set(p.id, ROLE.backup);
        kept++;
        continue;
      }
      // Hedefin üstünde: fazlalık adayı. Olağan hedefin içinde kalıp yalnızca yeni hocanın dizilişi yüzünden fazla
      // olan oyuncu "yeni hoca" gerekçesi taşır.
      const coach = since >= 0 && kept < Math.max(GROUP_MIN[g]!, GROUP_TARGET[g]!) && targets[g]! < GROUP_TARGET[g]!;
      roles.set(p.id, ROLE.surplus);
      candidates.push({ p, score, why: surplusWhy(club, p, age, avgWage, coach), coach });
      kept++;
    }

    // --- ihtiyaçlar
    const staying = list.filter((p) => !leaving(club, p, ageOf.get(p.id)!, endDay));
    const have = staying.length;
    if (have < GROUP_MIN[g]!) {
      needs.push({ group: g, why: WHY.noCover, minCa: level - 14, prio: 100 + (GROUP_MIN[g]! - have) * 10, shortage: true, left: false, maxAge: 99 });
    } else if (have < targets[g]!) {
      const plain = Math.max(GROUP_MIN[g]!, GROUP_TARGET[g]! + slots[g]! - BASE_SLOTS[g]!);
      const why = have >= plain ? WHY.continental : since >= 0 && plain > GROUP_TARGET[g]! && have >= GROUP_TARGET[g]! ? WHY.coach : WHY.shortage;
      needs.push({ group: g, why, minCa: level - 12, prio: 60 + (targets[g]! - have) * 5, shortage: true, left: false, maxAge: 99 });
    }
    const firsts = list.slice(0, firstN);
    const gone = firsts.find((p) => leaving(club, p, ageOf.get(p.id)!, endDay));
    if (gone) {
      needs.push({ group: g, why: WHY.leaving, minCa: Math.max(level - 6, gone.ca - 6), prio: 70, shortage: false, left: false, maxAge: 99 });
    }
    const best = list[0];
    if (best && ageOf.get(best.id)! >= SP.ageingAge && !gone) {
      const heir = list.some((p) => p !== best && ageOf.get(p.id)! <= SP.successorAge && p.ca >= best.ca - SP.ageingGap);
      if (!heir) needs.push({ group: g, why: WHY.ageing, minCa: Math.max(level - 6, best.ca - SP.ageingGap), prio: 40, shortage: false, left: false, maxAge: SP.successorAge });
    }
    if ((g === 2 || g === 4) && list.length > 0 && hasLeftSlot(state, club, g) && !list.some((p) => leftCover(p, g))) {
      needs.push({ group: g, why: WHY.leftFoot, minCa: level - 12, prio: 35, shortage: false, left: true, maxAge: 99 });
    }
    const weakest = firsts[firsts.length - 1];
    if (weakest && firsts.length >= slots[g]! && weakest.ca < level - SP.upgradeGap) {
      needs.push({ group: g, why: WHY.upgrade, minCa: Math.max(level - 2, weakest.ca + 4), prio: 20 + (level - weakest.ca), shortage: false, left: false, maxAge: 99 });
    }
  }
  needs.sort((a, b) => b.prio - a.prio || a.group - b.group);

  // Fazlalık: en düşük kalma puanı önce. Yeni hoca geçiş süresindeyse yalnızca geçen sürenin payı kadarı elden çıkar.
  candidates.sort((a, b) => a.score - b.score || a.p.id - b.p.id);
  const coachN = candidates.filter((c) => c.coach).length;
  const coachAllowed = settling ? Math.floor((coachN * since) / SP.settleDays) : coachN;
  const surplus: PlanSurplus[] = [];
  let review = 0;
  let coachSeen = 0;
  for (const c of candidates) {
    if (c.coach && settling) {
      if (coachSeen >= coachAllowed) {
        roles.set(c.p.id, ROLE.review);
        review++;
        continue;
      }
      coachSeen++;
    }
    surplus.push({ player: c.p, why: c.why });
  }
  return { slots, targets, level, roles, surplus, review, needs };
}

/** Planın süre hedefi (kulübün maçlarına oran): rol ve kimliğin altyapı güveni. */
export function minutesTarget(club: Club, role: number): number {
  if (role === ROLE.first) return SP.minutes[0]!;
  if (role === ROLE.rotation) return SP.minutes[1]!;
  if (role === ROLE.backup) return SP.minutes[2]!;
  if (role === ROLE.prospect) return SP.prospectMinutes[Math.max(1, Math.min(5, identOf(club).youth)) - 1]!;
  return 0;
}

/** `ai.ts` alımının ihtiyacı: grup, en az yetenek, gerekçe ve aday şartları. */
export type BuyNeed = PlanNeed;

/**
 * Alım ihtiyacı: planda ihtiyaç varsa en öncelikli olanı. Yoksa fırsat alımı (eski davranışın kalite takviyesi):
 * `chanceNone` olasılıkla alım yok, değilse `chanceWeakest` olasılıkla ilk 11'i düzeye göre en zayıf mevki, kalanında
 * rastgele mevki. Grup yoksa −1.
 */
export function planNeed(rng: Rng, plan: SquadPlan, squad: readonly Player[]): BuyNeed {
  const top = plan.needs[0];
  if (top) return top;
  const none: BuyNeed = { group: -1, why: 0, minCa: 0, prio: 0, shortage: false, left: false, maxAge: 99 };
  if (rng.float() < SP.chanceNone) return none;
  let group = rng.int(0, GROUP_COUNT - 1);
  if (rng.float() < SP.chanceWeakest) {
    let worst = Infinity;
    for (let g = 0; g < GROUP_COUNT; g++) {
      let weak = Infinity;
      let n = 0;
      for (const p of squad) {
        if (groupOf(p) !== g || plan.roles.get(p.id) !== ROLE.first) continue;
        weak = Math.min(weak, p.ca);
        n++;
      }
      if (n > 0 && weak - plan.level < worst) {
        worst = weak - plan.level;
        group = g;
      }
    }
  }
  let bestInGroup = 0;
  for (const p of squad) if (groupOf(p) === group) bestInGroup = Math.max(bestInGroup, p.ca);
  return { group, why: WHY.upgrade, minCa: Math.max(plan.level - 2, bestInGroup - 4), prio: 0, shortage: false, left: false, maxAge: 99 };
}

/**
 * Pencere sonunda kadronun olanaksız olup olmadığı: kaleci yok, kadro asgarinin altında ya da bir mevki grubunda hiç
 * oyuncu yok. Sorun kodları: 0 kaleci yok, 1 kadro küçük, 2 boş mevki grubu.
 */
export function squadProblems(state: GameState, club: Club): number[] {
  const squad = squadOf(state, club);
  const out: number[] = [];
  const counts = [0, 0, 0, 0, 0, 0];
  for (const p of squad) counts[groupOf(p)]!++;
  if (counts[0] === 0) out.push(0);
  if (squad.length < T.squadMin) out.push(1);
  if (counts.some((c) => c === 0)) out.push(2);
  return out;
}

// ---------------------------------------------------------------------------------------------
// Gerekçe kaydı

/**
 * `transfers.why` satırı iki sayıdır: [oyuncu, kod]; kod = alım gerekçesi + 64 × satış gerekçesi + 4096 × parametre
 * + 65536 × (alan kulüp + 1). Satır yalnızca kulüp ekranının "son gelenler" listesi için tutulur: oyuncu hâlâ alan
 * kulüpteyse ve gelişi `WHY_DAYS` günden yeniyse. Ayıklama her `WHY_SWEEP` satırda bir yapılır; alanı olmayan (serbest
 * bırakma) gerekçe saklanmaz (haberde kalır).
 */
export const WHY_STRIDE = 2;
/** Saklanan en çok satır (en eskiler atılır). */
export const WHY_MAX = 1000;
const WHY_DAYS = 365;
const WHY_SWEEP = 128;

export function packWhy(to: number, buy: number, param: number, sell: number): number {
  return buy + 64 * sell + 4096 * param + 65536 * (to + 1);
}

function sweepWhy(state: GameState, rows: number[]): number[] {
  const out: number[] = [];
  for (let i = 0; i < rows.length; i += WHY_STRIDE) {
    const to = Math.floor(rows[i + 1]! / 65536) - 1;
    const p = findPlayer(state, rows[i]!);
    // Dönem kapalıyken anlaşılan oyuncunun gerekçesi katılma gününe kadar saklanır.
    if (p && p.clubId !== to && state.transfers.moves.some((m) => m.player === p.id && m.to === to)) {
      out.push(rows[i]!, rows[i + 1]!);
      continue;
    }
    if (!p || p.clubId !== to) continue;
    let day = -1;
    for (let k = p.deals.length - 1; k >= 0 && day < 0; k--) if (p.deals[k]!.to === to && p.deals[k]!.kind !== 'loanEnd') day = p.deals[k]!.day;
    if (day >= 0 && state.today - day > WHY_DAYS) continue;
    out.push(rows[i]!, rows[i + 1]!);
  }
  return out;
}

/** YZ işleminin gerekçesini saklar (`buy` / `sell` 0 = yok; `to` null ise saklanmaz). `from` kayıtta tutulmaz. */
export function noteWhy(state: GameState, player: number, _from: number | null, to: number | null, buy: number, param: number, sell: number): void {
  if (to === null) return;
  let rows = (state.transfers.why ??= []);
  rows.push(player, packWhy(to, buy, param, sell));
  if ((rows.length / WHY_STRIDE) % WHY_SWEEP === 0) rows = state.transfers.why = sweepWhy(state, rows);
  if (rows.length > WHY_MAX * WHY_STRIDE) rows.splice(0, rows.length - WHY_MAX * WHY_STRIDE);
}

export interface WhyRow {
  player: number;
  to: number;
  buy: number;
  param: number;
  sell: number;
}

/** `transfers.why` satırını çözer. */
export function unpackWhy(player: number, code: number): WhyRow {
  return { player, to: Math.floor(code / 65536) - 1, buy: code % 64, sell: Math.floor(code / 64) % 64, param: Math.floor(code / 4096) % 16 };
}

/** Oyuncunun bu kulübe gelişinin en yeni gerekçe satırı; yoksa null. */
export function whyFor(state: GameState, player: number, club: number): WhyRow | null {
  const rows = state.transfers.why ?? [];
  for (let i = rows.length - WHY_STRIDE; i >= 0; i -= WHY_STRIDE) {
    if (rows[i] !== player) continue;
    const row = unpackWhy(player, rows[i + 1]!);
    if (row.to === club) return row;
  }
  return null;
}

/** Satan YZ kulübünün gerekçesi: planda fazlalıksa onun gerekçesi, satış listesindeyse fazlalık, değilse gelen teklif. */
export function sellReason(state: GameState, seller: Club | undefined, p: Player): number {
  if (!seller || seller.id === state.user.clubId) return 0;
  const plan = squadPlan(state, seller);
  const s = plan.surplus.find((x) => x.player.id === p.id);
  if (s) return s.why;
  return p.listed ? WHY.surplus : WHY.bid;
}

/**
 * Az önce yazılan resmî transfer haberine gerekçeyi ekler (`news.transfer` → `news.transferWhy`, parametre `rb` alım,
 * `rs` satış gerekçesi, `rg` mevki grubu). Haber yoksa (küçük bedel) bir şey yapmaz.
 */
export function annotateNews(state: GameState, player: number, buy: number, param: number, sell: number): void {
  for (let i = state.news.length - 1; i >= 0; i--) {
    const n = state.news[i]!;
    if (n.day !== state.today) return;
    if (n.key !== 'news.transfer' || n.ref === null || n.ref.id !== player) continue;
    n.key = 'news.transferWhy';
    n.params = { ...n.params, rb: buy, rg: param, rs: sell };
    return;
  }
}
