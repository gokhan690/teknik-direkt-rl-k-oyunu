/**
 * Küme düşme maddesi (V4.1 / EKONOMI-2): sözleşmeye imza anında yazılan, kulüp alt lige düşerse ücretin `relCut` yüzdesi
 * kadar inmesini sağlayan şart (`Contract.relCut`, uygulanışı `finance/finance.ts relegationClause`).
 *
 * Madde bir sözleşme şartıdır, tek taraflı bir kural değildir: oyuncu maddeyi kabul etmek için karşılık ister (kulübün
 * düşme riski × maddenin büyüklüğü kadar ücret primi) ya da sınırı aşan maddeyi reddeder. Bütün işlevler yalnız durumdan,
 * oyuncudan ve kulüpten hesaplanır: kulübün kullanıcıya ait olması sonucu değiştirmez. YZ kulüpleri maddeyi kendi
 * durumlarına göre ister (`wantedRelCut`), kullanıcı sözleşme ekranında kendisi ister; ikisi de aynı pazarlıktan geçer.
 * Rastgelelik `stableUnit` (kendi adlandırılmış akışı: 'relclause') ile çekilir, başka sistemlerin sonuçlarını kaydırmaz.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { stableUnit as stableUnit_i } from '../core/rng';
import { H as H_i } from '../model/attrs';
import type { Club, ContractTerms, GameState, Player, SquadRole } from '../model/state';
import { roundMoney as roundMoney_i } from '../player/value';

const BALANCE = BALANCE_i;
const stableUnit = stableUnit_i;
const H = H_i;
const roundMoney = roundMoney_i;
const R = BALANCE.relClause;

const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** Maddenin geçerli değeri: 0..`max`, `step` katı tam sayı. */
export function validRelCut(cut: number): boolean {
  return Number.isInteger(cut) && cut >= 0 && cut <= R.max && cut % R.step === 0;
}

/** Şartlardaki madde (yoksa 0). */
export function relCutOf(terms: ContractTerms): number {
  return terms.relCut ?? 0;
}

/** Kulübün bulunduğu ligin bir alt kademesi aynı ülkede var mı (yoksa düşme olmaz). */
function hasLowerTier(state: GameState, club: Club): boolean {
  const comp = state.comps[club.comp];
  if (!comp) return false;
  for (const other of state.comps) if (other && other.nation === comp.nation && other.tier === comp.tier + 1) return true;
  return false;
}

/**
 * Kulübün bu sezon düşme riski, 0..1: ligdeki itibar sırası (alt sıradaki kulüp), yeni yükselen kulüp ve mali baskı. Alt
 * kademesi olmayan kulüpte (düşebileceği lig yok) 0.
 */
export function relegationRisk(state: GameState, club: Club): number {
  const comp = state.comps[club.comp];
  if (!comp || !hasLowerTier(state, club)) return 0;
  const n = comp.clubs.length;
  let better = 0;
  for (const id of comp.clubs) {
    const other = state.clubs[id]!;
    if (other.rep > club.rep || (other.rep === club.rep && other.id < club.id)) better++;
  }
  const frac = n > 1 ? better / (n - 1) : 0;
  let risk = clamp((frac - R.riskFrom) / (1 - R.riskFrom), 0, 1);
  const last = club.history[club.history.length - 1];
  const before = last ? state.comps[last.comp] : undefined;
  if (before && before.nation === comp.nation && comp.tier < before.tier) risk += R.promotedRisk;
  if (club.fin.stress > 0) risk += R.pressureRisk;
  return clamp(risk, 0, 1);
}

/** Oyuncunun kabul edeceği en yüksek madde (kadro rolü, hırs ve sadakat); `step` katı. */
export function clauseLimit(player: Player, role: SquadRole): number {
  const ambition = player.hidden[H.ambition]!;
  const loyalty = player.hidden[H.loyalty]!;
  const raw = R.limitBase - R.limitRole[role]! - (R.limitAmbition * (ambition - 10)) / 10 + (R.limitLoyalty * (loyalty - 10)) / 10;
  return clamp(Math.floor(raw / R.step) * R.step, 0, R.max);
}

/** Oyuncunun maddeye karşılık olarak istediği ücret primi (oran): beklenen kayıp × paraya düşkünlük. */
export function clausePremium(state: GameState, player: Player, club: Club, relCut: number): number {
  if (relCut <= 0) return 0;
  const money = clamp((player.hidden[H.moneyFocus]! - 1) / 19, 0, 1);
  const aversion = R.aversion[0]! + (R.aversion[1]! - R.aversion[0]!) * money;
  return (relCut / 100) * relegationRisk(state, club) * R.relegateProb * aversion;
}

export interface ClauseAnswer {
  /** Oyuncu maddeyi (karşılığıyla) kabul eder mi: madde sınırın altında ve geçerli. */
  ok: boolean;
  /** Oyuncunun kabul edeceği en yüksek madde. */
  limit: number;
  /** Maddenin karşılığı olarak ücrete eklenecek oran (ok ise). */
  premium: number;
}

/** Madde pazarlığı: kullanıcının teklifinde ve YZ kulüplerinin imzalarında aynı işlev. */
export function clauseAnswer(state: GameState, player: Player, club: Club, relCut: number, role: SquadRole): ClauseAnswer {
  const limit = clauseLimit(player, role);
  const ok = validRelCut(relCut) && relCut <= limit;
  return { ok, limit, premium: ok ? clausePremium(state, player, club, relCut) : 0 };
}

/**
 * Kulübün oyuncuya sözleşmeyle istediği madde (0 = istemez). İstek durumdan gelir: alt sıradaki, yeni yükselen ve mali
 * baskıdaki kulüp daha sık ve daha büyük madde ister. Kulüp oyuncunun reddedeceği maddeyi küçültür; hiç kabul edilmiyorsa 0.
 * Çekiliş (oyuncu, kulüp, gün) üçlüsünden sabittir: aynı girdi aynı sonucu verir.
 */
export function wantedRelCut(state: GameState, club: Club, player: Player, role: SquadRole): number {
  const risk = relegationRisk(state, club);
  if (risk <= 0) return 0;
  const u = stableUnit(state.meta.seed, 'relclause', player.id, club.id * 100003 + state.today);
  if (u >= R.wantBase + R.wantRisk * risk) return 0;
  const [lo, hi] = R.wantCut as readonly [number, number];
  let cut = Math.round((lo + (hi - lo) * risk) / R.step) * R.step;
  while (cut > 0 && !clauseAnswer(state, player, club, cut, role).ok) cut -= R.step;
  return cut;
}

/** Şartlara ücret primini ekler (ücret, maç başı ücret ve gol primi aynı oranda yükselir). */
function priced(terms: ContractTerms, relCut: number, premium: number): ContractTerms {
  const k = 1 + premium;
  return {
    ...terms, relCut, wage: roundMoney(terms.wage * k), appFee: roundMoney(terms.appFee * k), goalBonus: roundMoney(terms.goalBonus * k),
  };
}

/**
 * YZ kulübünün imzasına maddeyi ekler: kulüp isterse (`wantedRelCut`) ve oyuncu karşılığını (ücret primi) alırsa. Zaten
 * maddesi olan şartlara dokunulmaz. Kullanıcının kulübü için de aynı sonucu verir.
 */
export function withRelClause(state: GameState, club: Club, player: Player, terms: ContractTerms): ContractTerms {
  if (relCutOf(terms) > 0) return terms;
  const cut = wantedRelCut(state, club, player, terms.role);
  if (cut <= 0) return terms;
  return priced(terms, cut, clauseAnswer(state, player, club, cut, terms.role).premium);
}

/**
 * Yeni kariyerin üretilmiş sözleşmelerine madde (tohumdan, aynı karar işleviyle). Kaynaklı (açıklanmış) sözleşmeler hariç:
 * maddeye dair kaynak bilgisi yoktur, uydurulmaz. Başlangıç ücretleri üretimde kalibre edilmiştir; karşılık ücrete ayrıca
 * eklenmez (basitleştirildi, bkz. docs/PLAN.md).
 */
export function seedRelegationClauses(state: GameState): number {
  let count = 0;
  for (const p of state.players) {
    const c = p.contract;
    if (!c || p.clubId === null || c.disclosed || p.loan) continue;
    const cut = wantedRelCut(state, state.clubs[p.clubId]!, p, c.role);
    if (cut > 0) {
      c.relCut = cut;
      count++;
    }
  }
  return count;
}
