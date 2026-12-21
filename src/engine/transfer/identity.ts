/**
 * Kulüp kimliği (V4 / C8): kulübün kalıcı transfer yaklaşımı ve altyapı kimliği. Hoca değişse de kulüpte kalır
 * (hocanın anlayışı ise hocayla taşınır, bkz. career/coachStyle.ts).
 *
 * - Transfer yaklaşımı (`ClubIdent.transfer`): genç alıp geliştirip satan, hazır yıldız alan (şampiyonluk isteyen),
 *   yerli çekirdeği koruyan ya da düşük bütçeyle ligde kalmaya çalışan. Aynı aday farklı kulüplerin gözünde farklı
 *   puan alır (`identityScore`). `policy.ts` içindeki geçici hedef (puan durumundan) kalıcı yaklaşımla birleşir: küme
 *   düşme tehlikesinde kimliğin etkisi azalır, bugünü kurtarmak öne geçer.
 * - Altyapı kimliği: altyapıya güven (1..5; sezon başında kaç gencin A takıma çıktığı ve seçimde gence verilen pay) ve
 *   altyapının ürettiği profil (gelen gençlerin mevki dağılımı).
 *
 * Kimlik kulübün ligindeki itibar sırasından, altyapı tesisinden ve kulübün kendi adlandırılmış akışından
 * (`kulup-kimlik`) türetilir: yeni oyunda da eski kayıtta da aynı kulüp aynı kimliği alır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i } from '../core/detMath';
import { ageOn as ageOn_i } from '../core/gameDate';
import { deriveRng as deriveRng_i } from '../core/rng';
import { P as P_i } from '../model/attrs';
import type { Club, ClubIdent, GameState, Player } from '../model/state';
import { POLICY as POLICY_i, type Policy } from './policy';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const ageOn = ageOn_i;
const deriveRng = deriveRng_i;
const P = P_i;
const POLICY = POLICY_i;

const CI = BALANCE.clubIdent;

export const TRANSFER_ID = { develop: 0, star: 1, domestic: 2, frugal: 3 } as const;
export const YOUTH_PROFILE = { balanced: 0, defence: 1, playmaker: 2, attack: 3 } as const;
export const TRANSFER_ID_COUNT = 4;

/** Kimlik bilinmiyorsa (eski veri) kullanılan nötr değer: yerli çekirdek, ortalama güven, dengeli altyapı. */
export const NEUTRAL_IDENT: ClubIdent = { transfer: TRANSFER_ID.domestic, youth: 3, profile: YOUTH_PROFILE.balanced };

/**
 * Kulübün kimliği. `rankShare`: ligindeki itibar sırası 0 (en itibarlı) … 1 (en itibarsız); `youthFacility` altyapı
 * tesisi 1..10. Ağırlıklar `BALANCE.clubIdent.weights`.
 */
export function identFor(seed: string, clubId: number, rankShare: number, youthFacility: number): ClubIdent {
  const rng = deriveRng(seed, 'kulup-kimlik', clubId);
  const tier = rankShare < 1 / 3 ? 0 : rankShare < 2 / 3 ? 1 : 2;
  const weights: number[] = [...CI.weights[tier]!];
  const academy = youthFacility >= CI.youthFacility;
  if (academy) weights[TRANSFER_ID.develop] = weights[TRANSFER_ID.develop]! + CI.youthBonus;
  const transfer = rng.weightedIndex(weights);
  const lean = (academy ? 1 : 0) + (transfer === TRANSFER_ID.develop ? CI.youthLean : transfer === TRANSFER_ID.star ? -CI.youthLean : 0);
  const youth = clamp(Math.round(rng.normal(3 + lean, CI.youthSd)), 1, 5);
  const profile = rng.int(0, 3);
  return { transfer, youth, profile };
}

/** Kulüplerin liglerindeki itibar sırası payı (0 en itibarlı … 1 en itibarsız); eşitlikte kimlik. */
export function rankShares(clubs: readonly { id: number; comp: number; rep: number }[]): Map<number, number> {
  const byComp = new Map<number, { id: number; rep: number }[]>();
  for (const c of clubs) {
    const list = byComp.get(c.comp) ?? [];
    list.push({ id: c.id, rep: c.rep });
    byComp.set(c.comp, list);
  }
  const out = new Map<number, number>();
  for (const list of byComp.values()) {
    list.sort((a, b) => b.rep - a.rep || a.id - b.id);
    list.forEach((c, i) => out.set(c.id, list.length > 1 ? i / (list.length - 1) : 0));
  }
  return out;
}

/** Yeni oyunda her kulübün kimliğini kurar. */
export function assignIdentities(state: GameState): void {
  const shares = rankShares(state.clubs);
  for (const club of state.clubs) club.ident = identFor(state.meta.seed, club.id, shares.get(club.id) ?? 0.5, club.youth);
}

/** Kulübün kimliği (eski veride yoksa nötr). */
export function identOf(club: Club): ClubIdent {
  return club.ident ?? NEUTRAL_IDENT;
}

/**
 * Adayın kulüp kimliğine göre puan payı (CA puanı cinsinden; `ai.ts candidateScore` ekler). Geliştirip satan kulüp
 * genç ve tahmini potansiyeli yüksek adaya prim verir, yaşlıyı cezalandırır; yıldız alan bugünkü yeteneğe ek ağırlık
 * verir ve 28 yaş üstünü daha az cezalandırır; yerli çekirdek kendi ülkesinden adaya prim verir; düşük bütçeli kulüp
 * bedeli ve maaşı daha ağır tartar. Küme tehlikesinde (`POLICY.survive`) pay `survive` katına iner.
 */
export function identityScore(
  club: Club, policy: Policy, p: Player, age: number, estPa: number, price: number, budget: number, wage: number, wageRoom: number,
): number {
  const ident = identOf(club);
  let part: number;
  if (ident.transfer === TRANSFER_ID.develop) {
    part = (age <= 23 ? Math.max(0, estPa - p.ca) * CI.developPotential : 0) - Math.max(0, age - CI.developFrom + 1) * CI.developAge;
  } else if (ident.transfer === TRANSFER_ID.star) {
    part = p.ca * CI.starNow + (age >= 29 ? Math.min(age - 28, 5) * CI.starAge : 0);
  } else if (ident.transfer === TRANSFER_ID.domestic) {
    part = p.nation === club.nation ? CI.domestic : 0;
  } else {
    part = -(budget > 0 ? (price / budget) * CI.frugalPrice : 0) - (wageRoom > 0 ? (wage / wageRoom) * CI.frugalWage : 0);
  }
  return policy === POLICY.survive ? part * CI.survive : part;
}

/** Altyapı kulübü: altyapıya güveni `academyTrust` ve üstü (V4.1 / T1; kimliğin dördüncü davranış türü). */
export function isAcademyClub(club: Club): boolean {
  return identOf(club).youth >= CI.academyTrust;
}

/** Oyuncu bu kulübün altyapısından mı çıktı (işlem kaydında bu kulübe 'youth' girişi var). */
export function homegrownAt(player: Player, clubId: number): boolean {
  for (const d of player.deals) if (d.kind === 'youth' && d.to === clubId) return true;
  return false;
}

/** Satıcı kimliğinin açılış talebine etkisi (V4.1 / T1, C8 satış tarafı). */
export interface SellerPolicy {
  /** Gerekçe anahtarı (pricing.ts `PRICE_REASONS`); etkisi yoksa null. */
  key: 'policySell' | 'policyKeep' | 'homegrown' | null;
  factor: number;
  /** Altyapı kulübü bu gencini satmaz (serbest kalma bedeli ödenirse satar). */
  refuse: boolean;
}

const NO_POLICY: SellerPolicy = { key: null, factor: 1, refuse: false };

/**
 * Satıcının kalıcı kimliği ne isterse: geliştir-sat kulübü olgunluk yaşındaki oyuncusunu satmaya isteklidir (talep
 * `peakSell` katına iner); yıldız kulübü ilk 11'ini tutar (`starKeep`); altyapı kulübü kendi yetiştirdiği genci pahalı
 * satar (`homegrownKeep`), kadronun ilk `homegrownRank` oyuncusu arasındaki `academyRefuseAge` yaş altı gencini hiç satmaz.
 * Kullanıcının kulübü için etki yoktur (karar kullanıcınındır). `rank`: oyuncunun kadrodaki sırası (0 en iyi).
 */
export function sellerPolicy(state: GameState, seller: Club, player: Player, rank: number): SellerPolicy {
  if (seller.id === state.user.clubId) return NO_POLICY;
  const age = ageOn(player.birth, state.today);
  if (isAcademyClub(seller) && age < CI.homegrownAge && homegrownAt(player, seller.id)) {
    return { key: 'homegrown', factor: CI.homegrownKeep, refuse: age <= CI.academyRefuseAge && rank < CI.homegrownRank };
  }
  const kind = identOf(seller).transfer;
  if (kind === TRANSFER_ID.develop && age >= CI.peakAge[0]! && age <= CI.peakAge[1]!) return { key: 'policySell', factor: CI.peakSell, refuse: false };
  if (kind === TRANSFER_ID.star && rank < 11) return { key: 'policyKeep', factor: CI.starKeep, refuse: false };
  return NO_POLICY;
}

/** Satışın bütçeye dönen payı (V4.1 / T1): YZ kulübünde kimliğe göre, kullanıcıda olağan pay. */
export function saleReinvestShare(state: GameState, seller: Club): number {
  return seller.id === state.user.clubId ? CI.saleReinvestUser : CI.saleReinvest[identOf(seller).transfer]!;
}

/** Sezon başında A takıma çıkarılacak genç sayısı: altyapıya güven basamağı başına `promote` kayar (en az 0). */
export function promoteCount(club: Club, base: number): number {
  return Math.max(0, base + (identOf(club).youth - 3) * CI.promote);
}

/** Altyapının ürettiği profile göre gelen gençlerin mevki listesi (her listede 15 mevki, kaleci başta). */
const PROFILE_POSITIONS: readonly (readonly number[])[] = [
  [P.GK, P.DL, P.DC, P.DC, P.DR, P.DM, P.MC, P.MC, P.ML, P.MR, P.AML, P.AMC, P.AMR, P.ST, P.ST],
  [P.GK, P.DL, P.DC, P.DC, P.DR, P.DM, P.DM, P.MC, P.DC, P.MR, P.DL, P.MC, P.DR, P.ST, P.DM],
  [P.GK, P.DL, P.DC, P.MC, P.DR, P.DM, P.MC, P.MC, P.AMC, P.MR, P.AML, P.AMC, P.AMR, P.ST, P.MC],
  [P.GK, P.DL, P.DC, P.AML, P.DR, P.DM, P.MC, P.ST, P.ML, P.MR, P.AML, P.AMC, P.AMR, P.ST, P.ST],
];

export function youthPositions(club: Club): readonly number[] {
  return PROFILE_POSITIONS[identOf(club).profile] ?? PROFILE_POSITIONS[0]!;
}

// ---------------------------------------------------------------------------------------------
// Hafif kıta kulüplerinin takviyesi (izleme)

/** `TransferState.light` satırının uzunluğu ve alan sırası. */
export const LIGHT_STRIDE = 8;
export const LIGHT = { season: 0, n: 1, ca: 2, age: 3, wage: 4, value: 5, gap: 6, inWorld: 7 } as const;

/** Bu sezonun satırı (yoksa açılır). */
function lightRow(state: GameState): number {
  const rows = state.transfers.light ?? (state.transfers.light = []);
  const last = rows.length - LIGHT_STRIDE;
  if (last >= 0 && rows[last + LIGHT.season] === state.season) return last;
  rows.push(state.season, 0, 0, 0, 0, 0, 0, 0);
  return rows.length - LIGHT_STRIDE;
}

/** `TransferState.lightFee` satırının uzunluğu ve alan sırası (V4.1 / T1). */
export const LIGHT_FEE_STRIDE = 4;
export const LIGHT_FEE = { season: 0, outside: 1, inWorldN: 2, inWorld: 3 } as const;

function lightFeeRow(state: GameState): number {
  const rows = state.transfers.lightFee ?? (state.transfers.lightFee = []);
  const last = rows.length - LIGHT_FEE_STRIDE;
  if (last >= 0 && rows[last + LIGHT_FEE.season] === state.season) return last;
  rows.push(state.season, 0, 0, 0);
  return rows.length - LIGHT_FEE_STRIDE;
}

/**
 * Hafif kulübün dünya dışı pazardan (oynanmayan yurt içi ligi) bonservisle aldığı yetişkin takviyesini kaydeder: sayı,
 * yetenek, yaş, maaş, değer, kadro düzeyine göre fark ve dünya dışına ödenen bonservis.
 */
export function noteLightSigning(state: GameState, player: Player, age: number, level: number, fee = 0): void {
  const at = lightRow(state);
  addLight(state, at + LIGHT.n, 1);
  addLight(state, at + LIGHT.ca, player.ca);
  addLight(state, at + LIGHT.age, age);
  addLight(state, at + LIGHT.wage, player.contract?.wage ?? 0);
  addLight(state, at + LIGHT.value, player.value);
  addLight(state, at + LIGHT.gap, Math.round(player.ca - level));
  if (fee <= 0) return;
  const row = lightFeeRow(state) + LIGHT_FEE.outside;
  state.transfers.lightFee![row] = state.transfers.lightFee![row]! + Math.round(fee);
}

function addLight(state: GameState, index: number, value: number): void {
  state.transfers.light[index] = state.transfers.light[index]! + value;
}

/** Hafif kulübe dünya içinden (oynanan liglerden ya da serbestten) gelen oyuncu (aynı satıra); bonservisliyse bedeli de. */
export function noteLightArrival(state: GameState, fee = 0): void {
  addLight(state, lightRow(state) + LIGHT.inWorld, 1);
  if (fee <= 0) return;
  const at = lightFeeRow(state);
  const rows = state.transfers.lightFee!;
  rows[at + LIGHT_FEE.inWorldN] = rows[at + LIGHT_FEE.inWorldN]! + 1;
  rows[at + LIGHT_FEE.inWorld] = rows[at + LIGHT_FEE.inWorld]! + Math.round(fee);
}

/** Uzun koşu ölçümü: sezon başına hafif kulüp takviyesinin ortalamaları. */
export interface LightIntakeLine {
  season: number;
  /** Dünya dışı pazardan gelen yetişkin takviye sayısı ve dünya içinden gelen. */
  outside: number;
  inWorld: number;
  /** Ortalama CA, yaş, haftalık maaş, değer ve kulüp düzeyine göre CA farkı (artı: kadroyu güçlendiren). */
  ca: number;
  age: number;
  wage: number;
  value: number;
  gap: number;
  /** V4.1: dünya dışına ödenen bonservis toplamı; dünya içinden bonservisle gelen sayı ve bonservis toplamı. */
  outsideFee: number;
  inWorldFeeN: number;
  inWorldFee: number;
}

export function lightIntake(state: GameState): LightIntakeLine[] {
  const rows = state.transfers.light ?? [];
  const fees = state.transfers.lightFee ?? [];
  const out: LightIntakeLine[] = [];
  for (let i = 0; i + LIGHT_STRIDE <= rows.length; i += LIGHT_STRIDE) {
    const n = rows[i + LIGHT.n]!;
    const season = rows[i + LIGHT.season]!;
    const avg = (k: number): number => (n > 0 ? Math.round((rows[i + k]! / n) * 10) / 10 : 0);
    let fee = -1;
    for (let j = 0; j + LIGHT_FEE_STRIDE <= fees.length; j += LIGHT_FEE_STRIDE) if (fees[j + LIGHT_FEE.season] === season) fee = j;
    out.push({
      season, outside: n, inWorld: rows[i + LIGHT.inWorld]!, ca: avg(LIGHT.ca), age: avg(LIGHT.age),
      wage: n > 0 ? Math.round(rows[i + LIGHT.wage]! / n) : 0, value: n > 0 ? Math.round(rows[i + LIGHT.value]! / n) : 0, gap: avg(LIGHT.gap),
      outsideFee: fee >= 0 ? fees[fee + LIGHT_FEE.outside]! : 0, inWorldFeeN: fee >= 0 ? fees[fee + LIGHT_FEE.inWorldN]! : 0,
      inWorldFee: fee >= 0 ? fees[fee + LIGHT_FEE.inWorld]! : 0,
    });
  }
  return out;
}
