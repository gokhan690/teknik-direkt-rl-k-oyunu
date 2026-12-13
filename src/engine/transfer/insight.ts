/**
 * Rakip kulüplerin oyuncu bilgisi. Hiçbir kulüp başkasının oyuncusunun gizli potansiyelini tam okuyamaz:
 * tahmin gerçek değerin çevresinde, kulübün o oyuncu hakkındaki bilgisiyle daralan bir sapma taşır. Sapmanın
 * yönü kulüp + oyuncu çiftine özgü ve kalıcıdır (aynı kulüp aynı oyuncuyu hep aynı yönde yanlış görür);
 * izledikçe küçülür. Bilgi, oyuncunun yakınlığından (lig, ülke), sahadaki görünürlüğünden ve kulübün
 * izleme listesinden (gözlemci kalitesiyle haftalık artar) gelir.
 */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { deriveRng, stableUnit } from '../core/rng';
import type { Club, GameState, Player } from '../model/state';
import { groupOf } from '../player/groups';
import { scoutFactor } from '../staff/staff';
import { findPlayer } from '../world/lookup';
import { ownerOf } from './owner';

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
  let width = I.paWidth * Math.max(I.ownWidth, 1 - know / 100);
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
      const score = (age <= 24 ? estimatePa(state, club, p) : p.ca) + (groupOf(p) === 0 ? -4 : 0);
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
        const score = p ? estimatePa(state, club, p) : -1;
        if (score < low) {
          low = score;
          drop = index;
        }
      });
      club.watch.splice(drop, 1);
    }
  }
}
