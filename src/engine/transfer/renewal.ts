/**
 * YZ kulübünün sözleşme yenileme kararı (V4.1 / P1c). Sezon sonundaki otomatik yenileme (`comp/season.ts
 * expireContracts`), kulübün uzatma opsiyonu ve kadro planının bahar yenilemesi (`youth/aiDevelop.ts planRenewals`) tek
 * karardan geçer; karar iki tarafı da sorar:
 *
 * - Kulüp: oyuncuyu istiyor mu (çağıran söyler), ücret maaş bütçesine sığıyor mu (mali baskıda ya da plan yenilemesinde).
 * - Oyuncu: kulübünü aşıp ayrılmak isteyen (`outgrow.ts wantAway`) ya da kadro düzeyinin belirgin üstündeki hırslı oyuncu,
 *   kendisini isteyecek büyük kulübün (itibarı `outgrow.bigRep` katı, ücretini ödeyebilen) vereceği ücreti ister; kulüp
 *   bunu karşılayamazsa (tek oyuncu ücret tavanı, bütçe) yenilemez: sözleşmesi biter (serbest kalır ya da son yılında
 *   indirimli satılır). Böyle bir kulüp yoksa kalmayı kabul eder.
 * - Yaş: `vetAge` yaşından büyük oyuncu eski maaşının tabanını taşımaz; yeni ücret bugünkü düzeyinden ve yaşından çıkar
 *   (oyuncu kabul eder ya da kulübü istemezse ayrılır). Kulüp opsiyonu yalnız opsiyonun sürdürdüğü ücret yeni ücretin
 *   `optionSlack` katını aşmıyorsa kullanır; aşıyorsa yeni (düşük) ücretle yeniler.
 *
 * Kulübün uzatma opsiyonu sözleşme hakkıdır: oyuncu reddedemez (huzursuz yıldız da). Kullanıcının kulübü kapsam dışıdır.
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { wageBill } from '../finance/finance';
import { H } from '../model/attrs';
import type { Club, ContractTerms, GameState, Player, SquadRole } from '../model/state';
import { renewalRole, standardTerms, wageDemandFor } from './contract';
import { withRelClause } from './relClause';
import { fitsWageRoom } from './contractCost';
import { hasForeignRoom } from './market';
import { outgrows } from './outgrow';
import { clubIncome } from './wages';

const RN = BALANCE.renewal;
const OG = BALANCE.outgrow;

/** Yenilenmeme nedeni (kayda yazılmaz; ölçüm ve test için). */
export const RENEW = { ok: 0, club: 1, budget: 2, unsettled: 3, ambition: 4 } as const;
export type RenewReason = (typeof RENEW)[keyof typeof RENEW];

export interface RenewalDecision {
  /** Yeni şartlar (yenileniyorsa); opsiyon kullanılıyorsa ve yenilenmiyorsa null. */
  terms: ContractTerms | null;
  /** Kulüp opsiyonu kullanır (aynı sözleşme sürer). */
  option: boolean;
  reason: RenewReason;
}

export interface RenewalAsk {
  /** Kulüp oyuncuyu tutmak istiyor mu (kadro sırası, gelecek vaat). */
  wanted: boolean;
  years: number;
  role?: SquadRole;
  /** Ücret her durumda maaş bütçesine sığmalı mı (plan yenilemesi); değilse yalnız mali baskıda. */
  budgetAlways: boolean;
  /** Kulübün kadro düzeyi (en iyi 16; hırslı oyuncunun "kulübünü aştı" ölçüsü). */
  level: number;
  /** Opsiyonu kullanmayı düşünebilir mi (sezon sonu; plan yenilemesi opsiyonlu sözleşmeye dokunmaz). */
  allowOption: boolean;
}

/** Oyuncu daha büyük bir kulübe gitmek istiyor mu: huzursuz yıldız ya da kulübünü aşmış hırslı oyuncu. */
export function wantsBiggerClub(state: GameState, p: Player, level: number): RenewReason {
  if (p.wantAway) return RENEW.unsettled;
  if (p.hidden[H.ambition]! >= RN.ambition && outgrows(state, p, level)) return RENEW.ambition;
  return RENEW.ok;
}

/**
 * Oyuncuyu isteyecek büyük kulübün (itibarı `bigRep` katı, yabancı sınırında yeri ve ücret odası olan en itibarlı kulüp)
 * vereceği haftalık ücret; yoksa null. Kişilik ortalama sayılır (kulüp oyuncunun saklı kişiliğini bilmez).
 */
export function suitorWage(state: GameState, p: Player, club: Club): number | null {
  let best: Club | null = null;
  for (const other of state.clubs) {
    if (other.id === club.id || other.id === state.user.clubId || other.rep < club.rep * OG.bigRep) continue;
    if (best !== null && (other.rep < best.rep || (other.rep === best.rep && other.id > best.id))) continue;
    if (!hasForeignRoom(state, other, p)) continue;
    const room = other.fin.wageBudget * 1.05 - wageBill(state, other);
    if (!fitsWageRoom(state, p, standardTerms(state, p, other, 2, undefined, true), room, { pre: true })) continue;
    best = other;
  }
  return best === null ? null : wageDemandFor(state, p, best, true);
}

/** Kulübün tek oyuncuya verebileceği en yüksek haftalık ücret (ücret modelinin tek oyuncu tavanı). */
export function clubWageCap(state: GameState, club: Club): number {
  return (clubIncome(state, club) * BALANCE.wageModel.maxShare) / 52;
}

/** Yukarıdaki karar. Durumu değiştirmez; çağıran opsiyonu kullanır ya da şartlarla yeniler / serbest bırakır. */
export function aiRenewal(state: GameState, club: Club, p: Player, ask: RenewalAsk): RenewalDecision {
  const none = (reason: RenewReason): RenewalDecision => ({ terms: null, option: false, reason });
  if (!ask.wanted || !p.contract) return none(RENEW.club);
  const age = ageOn(p.birth, state.today);
  const veteran = RN.on && age >= RN.vetAge;
  let terms = standardTerms(state, p, club, ask.years, ask.role ?? renewalRole(state, p, club), false, !veteran);
  // Kulüp opsiyonu: sözleşme hakkı (oyuncu reddedemez); düşüşteki veterana tepe ücretini bir yıl daha ödetmez.
  if (ask.allowOption && p.contract.option > 0 && (!veteran || p.contract.wage <= terms.wage * RN.optionSlack)) {
    return { terms: null, option: true, reason: RENEW.ok };
  }
  if (RN.on) {
    const want = wantsBiggerClub(state, p, ask.level);
    if (want !== RENEW.ok) {
      const market = suitorWage(state, p, club);
      const own = wageDemandFor(state, p, club, false, !veteran);
      if (market !== null && own > 0 && own < market * RN.matchShare) {
        // Kulüp büyük kulübün ücretini karşılarsa kalır; tek oyuncu tavanı ve maaş bütçesi buna izin vermelidir.
        const k = market / own;
        const raised = { ...terms, wage: Math.round(terms.wage * k), appFee: Math.round(terms.appFee * k), goalBonus: Math.round(terms.goalBonus * k) };
        const room = club.fin.wageBudget - wageBill(state, club) + p.contract.wage;
        if (market > clubWageCap(state, club) || raised.wage > room) return none(want);
        terms = raised;
      }
    }
  }
  // Küme düşme maddesi (V4.1 / EKONOMI-2): kulüp durumuna göre ister, oyuncu karşılığını ücrete ekletir (`relClause.ts`).
  terms = withRelClause(state, club, p, terms);
  // Ücret bütçeye sığmalı: plan yenilemesinde ve mali baskıda. Yükü bütçesini zaten aşan kulüp (sürdürülebilir payın
  // üstündeki kulübün bütçesi her sezon iner, `finance.ts setBudgets`) baskısız da olsa zam veremez; eski ücretle ya da
  // daha azıyla yeniler.
  const bill = wageBill(state, club);
  const tight = ask.budgetAlways || club.fin.stress > 0 || (RN.on && bill > club.fin.wageBudget && terms.wage > p.contract.wage);
  if (tight && bill - p.contract.wage + terms.wage > club.fin.wageBudget) return none(RENEW.budget);
  return { terms, option: false, reason: RENEW.ok };
}
