/**
 * Kişilik (V3): on iki özellik ve etkileri. Değerler gizlidir (1..20); motorun her yerinde aynı ölçekle okunur:
 * sapma = (değer − 11) / 10, ortalama oyuncuda 0, uçlarda yaklaşık ±1. Katsayılar `BALANCE.personality` içindedir.
 *
 * Kullanıcının saydığı on iki özellik ve etki alanları:
 *   Profesyonellik      gelişim (develop), pazarlık sabrı (contract), soyunma odası ağırlığı ve uyum (dynamics), basın
 *   Sadakat             sözleşme talebi (kalırken indirim, ayrılırken prim), başka kulübü düşünme eşiği, ayrılma isteği
 *   Hırs                kariyer hedefi ve transfer seçimi, küçük kulübe gitme direnci, sonuçlara duyarlılık, gençken gelişim
 *   Baskı altında perf. özellik (attrs.pressure): son dakikalarda başa baş skorda ve penaltıda şut becerisi (maç motoru)
 *   Büyük maç karakteri büyük maçta form (maç motoru ve hızlı sonuç)
 *   İstikrar            maçtan maça form sapması (maç motoru)
 *   Sportmenlik         faul ve kart (maç motoru, hızlı sonuç), hakeme itiraz alışkanlığı
 *   Adaptasyon          yeni ülkede alışma dönemi (moral, gelişim), alışkanlık edinme hızı
 *   Medyayla ilişki     basındaki söze tepki
 *   Takım arkadaşlarıyla uyum  takım uyumu, liderlerin ve takım havasının etkisi, basındaki kırgınlığın yayılması
 *   Yedek kalmaya tolerans     forma süresi şikâyeti, transferde forma süresinin ağırlığı
 *   Para / kariyer önceliği    sözleşme talebi, pazarlık sabrı, maaş kıyası, transferde kazancın ağırlığı
 */

import { BALANCE as BALANCE_i } from '../balance';
import { A as A_i, H as H_i } from '../model/attrs';
import type { Club, GameState, Player } from '../model/state';
import { arrivedOn as arrivedOn_i } from './deals';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const A = A_i;
const H = H_i;
const arrivedOn = arrivedOn_i;

const PE = BALANCE.personality;

/** Kişilik özelliğinin sapması: (değer − 11) / 10. */
export const trait = (p: Player, h: number): number => (p.hidden[h]! - 11) / 10;

/** Büyük maçta form çarpanı (büyük maç karakteri). */
export function bigMatchForm(p: Player): number {
  return 1 + PE.bigMatch * trait(p, H.bigMatches);
}

/**
 * Yeni ülkeye gelen oyuncunun kalan alışma payı 0..1 (1 = yeni geldi, 0 = alıştı ya da kendi ülkesinde). Milli takım
 * değil kulüp ülkesi esastır; kiralık oyuncu da alışır.
 */
export function settling(state: GameState, p: Player, club: Club | null): number {
  if (!club || p.nation === club.nation) return 0;
  const days = state.today - arrivedOn(p);
  return days >= PE.settleDays ? 0 : 1 - days / PE.settleDays;
}

/** Alışma döneminde moral etkeni (en düşük adaptasyonda `settle`, en yüksekte 0'a yakın). */
export function settleMood(p: Player, share: number): number {
  if (share <= 0) return 0;
  return PE.settle * share * ((21 - p.hidden[H.adaptability]!) / 20);
}

/** Gelişim çarpanı: hırs (23 yaş ve altı) ve yeni ülkede alışma döneminde adaptasyon. */
export function growthFactor(p: Player, age: number, settle: number): number {
  const ambition = age <= 23 ? 1 + PE.devAmbition * trait(p, H.ambition) : 1;
  const adapt = settle > 0 ? 1 + PE.devAdapt * settle * trait(p, H.adaptability) : 1;
  return ambition * adapt;
}

/**
 * Sözleşme talebinin kişilik çarpanı. `stay`: oyuncu kendi kulübüyle yeniliyor; `move`: başka kulübe geçiyor
 * (kulüpsüz oyuncuda ikisi de false). Para önceliği talebi yükseltir; sadakat kalırken indirir, ayrılırken artırır.
 */
export function demandFactor(p: Player, stay: boolean, move: boolean): number {
  let f = 1 + PE.money * trait(p, H.moneyFocus);
  if (stay) f *= 1 - PE.loyalStay * trait(p, H.loyalty);
  else if (move) f *= 1 + PE.loyalMove * trait(p, H.loyalty);
  return f;
}

/** Küçük kulübe gitmenin talebe eklediği payın hırsla çarpanı (hırslı oyuncu düşmeyi daha pahalıya kabul eder). */
export function dropFactor(p: Player): number {
  return Math.max(0.3, 1 + PE.ambitionDrop * trait(p, H.ambition));
}

/** Başka kulübü düşünme eşiğine eklenen pay (çekicilik oranı): hırs ve sadakat yükseltir. */
export function interestShift(p: Player): number {
  return PE.ambitionRatio * trait(p, H.ambition) + PE.loyalRatio * trait(p, H.loyalty);
}

/** Pazarlık sabrına eklenen tur (para önceliği yüksek oyuncu daha az bekler). */
export function patienceShift(p: Player): number {
  return -Math.round(PE.moneyPatience * trait(p, H.moneyFocus));
}

/** Transfer seçiminde [kazanç, forma süresi, kulüp düzeyi] ağırlıklarının kişilik çarpanları. */
export function choiceTilt(p: Player): [number, number, number] {
  return [
    Math.max(0.2, 1 + PE.choiceMoney * trait(p, H.moneyFocus)),
    Math.max(0.2, 1 - PE.choiceMinutes * trait(p, H.benchTolerance)),
    Math.max(0.2, 1 + PE.choiceLevel * trait(p, H.ambition)),
  ];
}

/** Soyunma odasında olumsuz forma süresi etkeninin çarpanı (yedek kalmaya tolerans). */
export function benchFactor(p: Player): number {
  return Math.max(0.3, 1 - PE.bench * trait(p, H.benchTolerance));
}

/** Maaş kıyası etkeninin çarpanı (para önceliği). */
export function wageMoodFactor(p: Player): number {
  return Math.max(0.3, 1 + PE.wageMood * trait(p, H.moneyFocus));
}

/** Sonuç etkeninin çarpanı (hırs). */
export function resultsFactor(p: Player): number {
  return Math.max(0.3, 1 + PE.resultsAmbition * trait(p, H.ambition));
}

/** Liderlerin ve takım uyumunun oyuncuya yansıma çarpanı (oyuncunun kendi uyumu). */
export function harmonyFactor(p: Player): number {
  return Math.max(0.3, 1 + PE.harmonyShare * trait(p, H.harmony));
}

/** Kadronun ortalama uyumunun takım uyumuna (0..100) katkısı. */
export function squadHarmony(squad: readonly Player[]): number {
  if (squad.length === 0) return 0;
  let sum = 0;
  for (const p of squad) sum += trait(p, H.harmony);
  return (sum / squad.length) * PE.harmonyCohesion;
}

/** Ayrılma isteğinin moral eşiğine eklenen pay (sadık oyuncu daha geç kopar). */
export function awayShift(p: Player): number {
  return -PE.loyalAway * trait(p, H.loyalty);
}

/** Basında söze tepkinin medya payı (basın `traitStep` biriminde): olumsuz sözde azaltır, olumluda artırır. */
export function mediaShift(p: Player): number {
  return PE.media * trait(p, H.media) * 10;
}

/** Profilde gösterilen kişilik bandı: 0 düşük, 1 orta, 2 yüksek. */
export function band(value: number): number {
  return value < PE.bands[0]! ? 0 : value >= PE.bands[1]! ? 2 : 1;
}

/**
 * Profilde gösterilen on iki kişilik özelliği, kullanıcının sıralamasıyla: [anahtar, değer 1..20]. Baskı altında
 * performans bir özelliktir (attrs.pressure, iç ölçek 10..200).
 */
export const PERSONALITY_KEYS = [
  'professionalism', 'loyalty', 'ambition', 'pressure', 'bigMatches', 'consistency', 'sportsmanship', 'adaptability',
  'media', 'harmony', 'benchTolerance', 'moneyFocus',
] as const;

export function personalityValues(p: Player): number[] {
  const h = p.hidden;
  return [
    h[H.professionalism]!, h[H.loyalty]!, h[H.ambition]!, Math.max(1, Math.min(20, Math.round(p.attrs[A.pressure]! / 10))),
    h[H.bigMatches]!, h[H.consistency]!, h[H.sportsmanship]!, h[H.adaptability]!, h[H.media]!, h[H.harmony]!,
    h[H.benchTolerance]!, h[H.moneyFocus]!,
  ];
}
