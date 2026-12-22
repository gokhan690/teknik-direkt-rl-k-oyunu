/**
 * Ücret tahmini (V4): kulübün ödeme gücüne ve oyuncunun kariyerine bağlı ücret.
 *
 * Yeni sözleşme talebi iki kaynaktan doğar:
 * - oyuncu düzeyi: yaş ve yeteneğe göre beklenti (`player/value.ts wageDemand`) × kulübün ödeme gücü (lig ve kulüp
 *   gelir düzeyi, `finance/income.ts payFactor`);
 * - kulübün ücret yapısı: beklenen yıllık gelirin `wage.slotPool` payı kadro sırasına dağıtılır; oyuncunun bu kadroda
 *   alacağı sıra (yetenek sırası) yapıdaki payını belirler.
 * Talep birincisinden ikincisine `wage.slotWeight` kadar çekilir. Beklenen gelir itibardan ve ülke zenginliğinden doğar;
 * kıta kupası geliri (Şampiyonlar Ligi benzeri) içinde yoktur: bir sezonun kupa geliri ücret yapısını kalıcı yükseltmez.
 * Önceki sözleşme, kişilik, ilgi ve rol kuralları `transfer/contract.ts` içinde bunun üstüne uygulanır.
 *
 * Bu dosya `contract.ts`'e bağımlı değildir (o bunu kullanır).
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { clamp, exp } from '../core/detMath';
import { annualIncome, payFactor } from '../finance/income';
import type { Club, GameState, Player } from '../model/state';
import { rankInSquad } from '../player/groups';
import { intlFactor, promiseAt, promiseRoom, roundMoney, wageAge, wageRecord } from '../player/value';
import { squadOf } from '../world/lookup';
import { packNation } from '../world/pack';

const W = BALANCE.wage;

/** Kulübün beklenen yıllık geliri (itibar × ülke zenginliği; kıta kupası geliri yok). */
export function clubIncome(state: GameState, club: Club): number {
  return annualIncome(club.rep, packNation(state, club.nation).wealth);
}

/** Ücret yapısında `rank` sırasının ağırlığı (0 = en yüksek). Kesirli sıra komşu tam sıraların arasında doğrusal ara değerlenir. */
function slotWeight(rank: number): number {
  const r = Math.min(Math.max(0, rank), W.slotCount - 1);
  const lo = Math.floor(r);
  const at = (k: number) => 1 / (1 + W.slotDecay * k);
  return lo >= r ? at(lo) : at(lo) + (at(lo + 1) - at(lo)) * (r - lo);
}

/**
 * Bir takım arkadaşının oyuncunun önünde sayılan payı (0..1). `diff`: arkadaşın CA'sı − oyuncunun CA'sı. Pay `diff`
 * ile doğrusal artar: `diff` ≤ −`rankLead` iken 0, `2 × rankBlend − rankLead` ve üstünde 1 (`rankLead` = `rankBlend`
 * simetrik: fark 0 iken 0,5). `rankBlend` 0 ise eski kural: yalnız kesin üstündekiler.
 */
export function softBeat(diff: number): number {
  const b = W.rankBlend;
  if (b <= 0) return diff > 0 ? 1 : 0;
  const x = (diff + W.rankLead) / (2 * b);
  return x <= 0 ? 0 : x >= 1 ? 1 : x;
}

let weightSum = 0;
function slotWeightSum(): number {
  if (weightSum === 0) for (let r = 0; r < W.slotCount; r++) weightSum += slotWeight(r);
  return weightSum;
}

/** Yapı payı, yuvarlanmamış (tek yuvarlama son ücrette yapılır; ara yuvarlamalar komşu CA'lar arasında gürültü doğurur). */
function slotExact(state: GameState, club: Club, rank: number): number {
  const pool = (clubIncome(state, club) * W.slotPool) / 52;
  return (pool * slotWeight(rank)) / slotWeightSum();
}

/** Kulübün ücret yapısında `rank` sırasındaki oyuncunun sürdürülebilir haftalık ücreti (maaş + beklenen primler). */
export function wageSlot(state: GameState, club: Club, rank: number): number {
  return roundMoney(slotExact(state, club, rank));
}

/** Oyuncunun bu kulübün kadrosunda alacağı yetenek sırası (0 = en iyi; kendisi sayılmaz). */
export function squadRankAt(state: GameState, club: Club, player: Player): number {
  return rankInSquad(squadOf(state, club), player);
}

/** Kesirli kadro sırası (`softBeat`): ücret yapısındaki pay CA ile sıçramadan değişir. */
export function squadRankSoft(state: GameState, club: Club, player: Player): number {
  let rank = 0;
  for (const p of squadOf(state, club)) if (p.id !== player.id) rank += softBeat(p.ca - player.ca);
  return rank;
}

/**
 * Oyuncu düzeyindeki ücret beklentisi, yuvarlanmamış: `player/value.ts wageDemand` ile aynı formül (taban × e^(büyüme ×
 * (yetenek − 100)) × yaş eğrisi; gençte gelişme beklentisi yeteneğe eklenir). `wageDemand` son adımda 500'lük basamağa
 * yuvarlanır; komşu CA'larda yuvarlama farkı %2,5'e varır. Ücret tahmini yalnız burada yuvarlanmamış değerle çalışır, tek
 * yuvarlama sonda yapılır (test: `wageDemand` ile yuvarlama payı içinde eşit).
 */
export function qualityWage(player: Player, today: number): number {
  const age = ageOn(player.birth, today);
  const E = BALANCE.economy;
  const ability = player.ca + (age <= E.youngAge ? promiseAt(age) * promiseRoom(player.ca) * E.wagePromise : 0);
  return Math.max(BALANCE.player.minWage, BALANCE.player.wageBase * exp(BALANCE.player.wageGrowth * (ability - 100)) * wageAge(age));
}

/**
 * Yaş çarpanı: ücret yapısındaki pay da genç ve yaşlı oyuncuda oyuncu düzeyindeki gibi iner. Yaş eğrisi (ve gençte gelişme
 * beklentisinin yeteneğe katkısı) oyuncunun 27 yaşındaki karşılığına oranıdır; yuvarlanmamış hesaplanır, böylece CA'ya göre
 * sürekli kalır (eski: iki yuvarlanmış tutarın oranı, komşu CA'larda ±%2,5 gürültü).
 */
function ageScale(player: Player, state: GameState): number {
  const age = ageOn(player.birth, state.today);
  const fade = wageAge(age);
  if (fade >= 1) return 1;
  const E = BALANCE.economy;
  const lift = age <= E.youngAge ? exp(BALANCE.player.wageGrowth * promiseAt(age) * promiseRoom(player.ca) * E.wagePromise) : 1;
  return Math.min(1, fade * lift);
}

/** Oyuncunun milli takım geçmişinden doğan, herkesin gördüğü itibar çarpanı (`wage.capsShare` × değerdeki milli takım primi). */
export function reputationFactor(player: Player): number {
  return 1 + W.capsShare * (intlFactor(player) - 1);
}

/**
 * Oyuncu düzeyindeki talebi kulübün ücret yapısına çeker. `base`: oyuncu düzeyi × ödeme gücü (haftalık). Sonuç
 * `base × slotClamp` aralığında kalır; `slotWeight` 0 ise `base` döner (V3).
 */
export function anchorToStructure(state: GameState, club: Club, player: Player, base: number): number {
  if (W.slotWeight <= 0 || base <= 0) return base;
  const anchored = anchorWage(base, slotExact(state, club, squadRankSoft(state, club, player)) * ageScale(player, state));
  // V4.1 (W1): tek oyuncunun talebi kulübün beklenen gelirinin `wageModel.maxShare` payını aşmaz (küçük kulüpteki yıldız).
  return Math.min(anchored, (clubIncome(state, club) * BALANCE.wageModel.maxShare) / 52);
}

/**
 * Dünya kurulurken (yalnız başlangıç sözleşmesi) kadrodaki `rank` sırasının alt sınırı: ilk `startFloorRanks[0]` sıra oyuncu düzeyinin
 * en az `startFloor` katını alır, sınır `startFloorRanks[1]`. sıraya kadar doğrusal olarak `slotClamp[0]`a iner. Oyun içi talepler değişmez.
 */
export function startFloor(rank: number): number {
  const [full, end] = W.startFloorRanks as [number, number];
  const low = W.slotClamp[0]!;
  return low + (W.startFloor - low) * clamp((end - rank) / (end - full), 0, 1);
}

/** Tutarı (`base`) yapıdaki yerine (`slot`) `slotWeight` kadar çeker; sonuç `base × [floor, slotClamp[1]]` aralığında kalır (`floor` verilmezse `slotClamp[0]`). */
export function anchorWage(base: number, slot: number, floor: number = W.slotClamp[0]!): number {
  if (W.slotWeight <= 0 || base <= 0) return base;
  const anchored = base + W.slotWeight * (slot - base);
  return Math.min(base * W.slotClamp[1]!, Math.max(base * floor, anchored));
}

/** Yıllık gelirden (kıta kupası yok) `rank` sırasının haftalık yapı payı (kulüp kaydı gerekmez; dünya kurulurken). */
export function slotOfIncome(income: number, rank: number): number {
  return ((income * W.slotPool) / 52) * (slotWeight(rank) / slotWeightSum());
}

/** Kulüpsüz kalan oyuncunun talep çarpanı: `freeGraceDays` sonrasında her 30 günde `freeMonthly` iner, en çok `freeMax`. */
export function freeAgentFactor(state: GameState, player: Player): number {
  if (player.clubId !== null || player.contract !== null) return 1;
  const idle = state.today - player.joined - W.freeGraceDays;
  if (idle <= 0) return 1;
  return 1 - Math.min(W.freeMax, (W.freeMonthly * idle) / 30);
}

/**
 * Oyuncu düzeyi × ödeme gücü (V3'teki taban talep), yuvarlanmamış: yetenek + yaş (`qualityWage`) × geçen sezonun performansı
 * (`wageRecord`) × oyuncunun milli takım itibarı (`reputationFactor`) × kulübün ödeme gücü (`payFactor`: itibar × ülke
 * zenginliği). Lig seviyesi ayrıca çarpılmaz: lig farkı oyuncunun CA'sında (lige göre kalibre) ve kulübün gelirinde
 * (ülke zenginliği) zaten vardır; iki kez sayılmaz.
 */
export function baseDemand(state: GameState, player: Player, club: Club): number {
  return qualityWage(player, state.today) * payFactor(clubIncome(state, club)) * wageRecord(player, state.today) * reputationFactor(player);
}

/**
 * Tahmini mevcut ücret: oyuncunun bugünkü kulübünde, pazarlık payı ve kişilik olmadan, modelin beklediği haftalık
 * karşılık (maaş + beklenen primler). Kulüpsüz oyuncuda null.
 */
export function estimateCurrentWage(state: GameState, player: Player): number | null {
  const owner = player.loan ? player.loan.from : player.clubId;
  const club = owner !== null && owner >= 0 ? state.clubs[owner] : undefined;
  if (!club) return null;
  return roundMoney(anchorToStructure(state, club, player, baseDemand(state, player, club)));
}

/**
 * Oyuncunun bu kulüpte (henüz kadroda olmasa da) beklenen haftalık ücreti: oyuncu düzeyi × kulübün ödeme gücü, kulübün ücret
 * yapısındaki yerine çekilmiş ve tek oyuncu payı tavanıyla sınırlı (`anchorToStructure`), tek yuvarlama sonda. Altyapıdan çıkan genç
 * ve acil genç sözleşmeleri bunu kullanır: ham `wageDemand` zengin kulüpte genci düşük, yoksul kulüpte yüksek yazıyordu.
 * Kaynaklı (paketten gelen) sözleşmeye dokunmaz; yalnızca kaynaksız yeni sözleşmelerde kullanılır.
 */
export function wageAtClub(state: GameState, club: Club, player: Player): number {
  return roundMoney(anchorToStructure(state, club, player, baseDemand(state, player, club)));
}

/** Kadrodaki oyuncuların haftalık ücretleri, yüksekten düşüğe (`except` sayılmaz). */
export function squadWages(state: GameState, club: Club, except = -1): number[] {
  const out: number[] = [];
  for (const p of squadOf(state, club)) if (p.id !== except && p.contract) out.push(p.contract.wage);
  return out.sort((a, b) => b - a);
}

/** `wage` haftalık ücretinin kulübün ücret sırasındaki yeri (0 = en yüksek). */
export function wageRankOf(wages: readonly number[], wage: number): number {
  let rank = 0;
  for (const w of wages) if (w > wage) rank++;
  return rank;
}
