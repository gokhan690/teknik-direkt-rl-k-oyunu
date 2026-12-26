/**
 * Rakip kulüplerin oyuncu bilgisi. Hiçbir kulüp başkasının oyuncusunun gizli potansiyelini tam okuyamaz:
 * tahmin gerçek değerin çevresinde, kulübün o oyuncu hakkındaki bilgisiyle daralan bir sapma taşır. Sapmanın
 * yönü kulüp + oyuncu çiftine özgü ve kalıcıdır (aynı kulüp aynı oyuncuyu hep aynı yönde yanlış görür);
 * izledikçe küçülür. Bilgi, oyuncunun yakınlığından (lig, ülke), sahadaki görünürlüğünden ve kulübün
 * izleme listesinden (gözlemci kalitesiyle haftalık artar) gelir.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i } from '../core/gameDate';
import { deriveRng as deriveRng_i, stableUnit as stableUnit_i } from '../core/rng';
import type { Club, GameState, Player } from '../model/state';
import { groupOf as groupOf_i } from '../player/groups';
import { scoutEye as scoutEye_i, scoutFactor as scoutFactor_i } from '../staff/staff';
import { findPlayer as findPlayer_i } from '../world/lookup';
import { ownerOf as ownerOf_i } from './owner';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const deriveRng = deriveRng_i;
const stableUnit = stableUnit_i;
const groupOf = groupOf_i;
const scoutEye = scoutEye_i;
const scoutFactor = scoutFactor_i;
const findPlayer = findPlayer_i;
const ownerOf = ownerOf_i;

const I = BALANCE.transfer.insight;

function owner(p: Player): number | null {
  return ownerOf(p);
}

/** Oyuncunun kariyer boyunca sahaya çıktığı maç sayısı (bu sezon + geçmiş sezon satırları). */
export function careerApps(p: Player): number {
  let apps = p.stats.apps + p.stats.subs;
  for (const line of p.history) apps += line.apps;
  return apps;
}

/** İzleme listesindeki bilgi (yoksa 0). */
export function watchKnow(club: Club, playerId: number): number {
  for (const w of club.watch) if (w.player === playerId) return w.know;
  return 0;
}

/**
 * Kulübün bu oyuncu hakkındaki bilgisi 0..100 (kendi oyuncusu 100). Kullanıcının kulübünde gözlemci bilgisi
 * (`player.known`) de sayılır: kullanıcı oyuncuyu ne kadar tanıyorsa kulübü de o kadar tanır.
 */
export function clubKnowledge(state: GameState, club: Club, p: Player): number {
  const own = owner(p);
  if (own === club.id || p.clubId === club.id) return 100;
  const scouted = club.id === state.user.clubId ? p.known : 0;
  let know: number;
  if (own === null) know = I.know[1]!;
  else {
    const other = state.clubs[own]!;
    know = other.comp === club.comp ? I.know[0]! : other.nation === club.nation ? I.know[1]! : I.know[2]!;
  }
  know += Math.min(I.appsCap, careerApps(p) * I.appsGain);
  know += watchKnow(club, p.id);
  return Math.max(scouted, Math.min(100, Math.round(know)));
}

/**
 * Potansiyel tahminindeki en büyük sapma (CA puanı): bilgiyle daralır, genç ve az oynamış oyuncuda genişler.
 * Gizli potansiyel hiçbir zaman tam okunmaz: kendi oyuncusunda bile sapma `paWidth × ownWidth` tabanına iner.
 */
export function paSpread(state: GameState, club: Club, p: Player): number {
  const know = clubKnowledge(state, club, p);
  const age = ageOn(p.birth, state.today);
  let width = I.paWidth * Math.max(I.ownWidth, 1 - know / 100) * scoutEye(club);
  if (age <= I.youngAge) {
    width *= I.young;
    if (careerApps(p) < I.lowApps) width *= I.lowMinutes;
  } else if (age >= I.primeAge) width *= I.prime;
  return width;
}

/**
 * Kulübün gözünde oyuncunun potansiyeli. Gerçek değerden `paSpread` kadar sapabilir; asla bugünkü yeteneğin
 * altına inmez (o zaten sahada görülür). Kendi kadrosundaki kararlar (sözleşme yenileme, kadro ayıklama,
 * kiralık, altyapıdan alma) ve arayüzdeki potansiyel yıldızları da bu tahmini kullanır, gerçek değeri değil.
 */
export function estimatePa(state: GameState, club: Club, p: Player): number {
  const spread = paSpread(state, club, p);
  if (spread <= 0) return p.pa;
  const lean = stableUnit(state.meta.seed, 'paView', club.id, p.id) * 2 - 1;
  return Math.max(p.ca, Math.min(200, Math.round(p.pa + lean * spread)));
}

/**
 * Algılanan potansiyel (V8): gizli potansiyeli (`Player.pa`) HİÇ OKUMAZ; yalnız gözlenebilir işaretlerden (yaş, CA, gözlenen gelişim
 * hızı) türer. Başlangıç: yaşın nüfus önseli (`insight.paPrior`, beklenen potansiyel − yetenek farkı; nüfus düzeyinde kalibre, ortalama
 * hata her yaşta ≈ 0). Oyuncunun gözlenen CA gelişim hızı (`caLog`) yaşıtlarının hızından saptıkça ve yeteneği yaşıtlarının ortalamasından (`paCa`) saptıkça önsel kayar (`paGain`, `paBands`);
 * kulübün tanıma düzeyi (`clubKnowledge`) bu kaymayı ölçekler, az tanınan oyuncu önsele yakın kalır. CA geçmişi yoksa (kariyerin ilk
 * sezonu) yalnız önsel. Piyasa değeri (`player/value.ts perceivedGrowthOf`) ayrı, kendi kanıtıyla çalışır. YZ kararları bu işleve
 * `aiPotential` üzerinden bağlıdır.
 */
/** Yaşın bant indeksi (`insight.paBands`; son bant: üst yaşlar). */
function bandIndex(age: number): number {
  for (let i = 0; i < I.paBands.length; i++) if (age <= I.paBands[i]![0]!) return i;
  return I.paBands.length - 1;
}

/** `perceivedPotential` tahmininin belirsizliği (CA puanı sapması): yaş bandı × CA geçmişi var/yok, az tanınan oyuncuda büyür. */
function perceivedSd(state: GameState, club: Club, p: Player): number {
  const know = clubKnowledge(state, club, p) / 100;
  const hasLog = p.caLog !== undefined && p.caLog.length >= 2;
  return I.paSd[bandIndex(ageOn(p.birth, state.today))]![hasLog ? 1 : 0]! * (1 + I.paSdKnow * (1 - know));
}

export function perceivedPotential(state: GameState, club: Club, p: Player): number {
  const know = clubKnowledge(state, club, p) / 100;
  const age = ageOn(p.birth, state.today);
  const prior = I.paPrior[Math.min(I.paPrior.length - 1, Math.max(0, age - 16))]!;
  const log = p.caLog;
  const clip = I.paClip;
  const band = I.paBands[bandIndex(age)]!;
  // Yaşıtlarına göre yetenek: yaşına göre yüksek CA'lı oyuncunun gizli açığı daha dar.
  const ref = I.paCa[Math.min(I.paCa.length - 1, Math.max(0, age - 16))]!;
  const rel = Math.max(-3, Math.min(3, (p.ca - ref) / 10));
  let gap = prior + know * band[5]! * rel;
  let base = p.ca;
  if (log !== undefined && log.length >= 2) {
    // Gözlenen gelişim hızı yaşıtlarına göre: son sezonun ve bir önceki sezonun CA artışı, yaşın beklenen artışından sapma.
    const gains = I.paGain;
    const at = (a: number) => gains[Math.min(gains.length - 1, Math.max(0, a - 16))]!;
    const d1 = Math.max(-clip, Math.min(clip, log[0]! - log[1]! - at(age)));
    const d2 = log.length >= 3 ? Math.max(-clip, Math.min(clip, log[1]! - log[2]! - at(age - 1))) : 0;
    gap += know * (band[1]! + band[2]! * d1 + band[3]! * d2 + band[4]! * Math.min(0, d1));
    // Fark sezon başı yeteneğe göre öğrenildi: sezon içi gelişim aynı farkı iki kez saymasın.
    base = log[0]!;
  }
  return Math.max(p.ca, Math.min(200, Math.round(base + Math.max(0, gap))));
}

/**
 * YZ kulübünün karar potansiyeli: rakip kulüp gerçek PA'yı gürültüyle bile OKUMAZ, gözlenebilir işaretlerden gelen algılanan
 * potansiyeli kullanır (`perceivedPotential`; gözlenen gelişim hızı `caLog` kanıtı olarak içindedir, `Player.trend` aynı CA
 * kazancının daha ince kaydı olduğundan ikinci kez eklenmez). Kullanıcının kulübü (otomatik kararlar, ekrandaki gözlemci
 * raporları) eskisi gibi `estimatePa` kullanır: oyuncunun ekranda gördüğü tahminle aynı kalır.
 */
export function aiPotential(state: GameState, club: Club, p: Player): number {
  return club.id === state.user.clubId ? estimatePa(state, club, p) : perceivedPotential(state, club, p);
}

/**
 * Haftalık izleme: YZ kulüplerinin gözlemcileri listedeki oyuncuları izlemeyi sürdürür (bilgi artar), artık
 * anlamı kalmayan kayıtları düşürür ve ara sıra listeye, tahminine göre en umut verici yeni bir aday ekler.
 */
export function watchWeek(state: GameState): void {
  const rng = deriveRng(state.meta.seed, 'watch', state.today);
  const pool = state.players;
  for (const club of state.clubs) {
    if (club.id === state.user.clubId) continue;
    const gain = I.watchGain * scoutFactor(club);
    const kept = [];
    for (const w of club.watch) {
      const p = findPlayer(state, w.player);
      if (!p || owner(p) === club.id || p.clubId === club.id) continue;
      kept.push({ player: w.player, know: Math.min(100, Math.round(w.know + gain)) });
    }
    club.watch = kept;
    if (pool.length === 0 || rng.float() >= I.watchChance) continue;
    let best: Player | null = null;
    let bestScore = -1;
    for (let n = 0; n < I.watchLook; n++) {
      const p = pool[rng.int(0, pool.length - 1)]!;
      if (p.clubId === club.id || owner(p) === club.id || watchKnow(club, p.id) > 0) continue;
      const age = ageOn(p.birth, state.today);
      const score = (age <= 24 ? perceivedPotential(state, club, p) : p.ca) + (groupOf(p) === 0 ? -4 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = p;
      }
    }
    if (!best) continue;
    club.watch.push({ player: best.id, know: 0 });
    if (club.watch.length > I.watchMax) {
      // Liste dolunca en az umut vadeden kayıt çıkar.
      let drop = 0;
      let low = 1e9;
      club.watch.forEach((w, index) => {
        const p = findPlayer(state, w.player);
        const score = p ? perceivedPotential(state, club, p) : -1;
        if (score < low) {
          low = score;
          drop = index;
        }
      });
      club.watch.splice(drop, 1);
    }
  }
}

/**
 * YZ kulübünün "umut vadeden mi" ölçüsü: eşiğe (`prospectUpside` vb.) karşı konan açık. Rakip kulüpte algılanan açıktan belirsizlik payı
 * (`paZ × sd`) düşülür: önsel tek başına (gözlenebilir olumlu işaret olmadan) yaşı büyük oyuncuyu aday yapmaz, gelişim hızı ya da
 * yaşıtlarına göre yetenek açığı artırınca aday olur. Kullanıcı kulübü (ekrandaki gözlemci tahmini) eskisi gibi `estimatePa`.
 * Gerçek PA okunmaz.
 */
export function aiUpside(state: GameState, club: Club, p: Player): number {
  if (club.id === state.user.clubId) return estimatePa(state, club, p) - p.ca;
  return perceivedPotential(state, club, p) - p.ca - I.paZ * perceivedSd(state, club, p);
}
