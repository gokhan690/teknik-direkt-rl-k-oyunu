/**
 * Milli takım kadrosunun geçici oyuncuları. Ligi bu oyuna yüklenmemiş ülkenin oyuncularının çoğu dünyada yoktur; kullanıcının milli
 * maçında iki taraf da 23 kişi çıkarır ve eksik yeri bu oyuncular tamamlar. Durumda saklanmazlar: kimliklerinden (ülke + sıra) aynı
 * tohumla her seferinde aynı oyuncu üretilir. Transfer edilemez, milli maç ve gol sayıları işlenmez.
 */

import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { P } from '../model/attrs';
import type { GameState, Player, PlayerId } from '../model/state';
import { createPlayer } from '../player/generate';
import { pickName } from '../world/names';
import { intlNationCount, packOf } from '../world/pack';

const I = BALANCE.intl;

/** Geçici oyuncu kimliklerinin tabanı: gerçek oyuncu kimlikleri buraya hiç ulaşmaz. */
export const FILLER_ID = 900_000_000;

/** Geçici oyuncuların mevkileri (sıra numarasına göre): tek başına da 23 kişilik dengeli bir kadro. */
export const FILLER_POS: readonly number[] = [
  P.GK, P.GK, P.GK, P.DC, P.DC, P.DC, P.DC, P.DL, P.DL, P.DR, P.DR, P.DM, P.MC, P.MC, P.MC, P.AMC, P.AML, P.ML, P.AMR, P.MR, P.ST, P.ST, P.ST,
];
const STRIDE = 32;
const AGE = 27;

export function fillerId(nation: number, index: number): PlayerId {
  return FILLER_ID + nation * STRIDE + index;
}

export function isFiller(id: PlayerId): boolean {
  return id >= FILLER_ID;
}

/**
 * Kadroda eksik kalan yerin sayıldığı düzey. Ligi bu oyuna yüklenmemiş ülkenin oyuncularının çoğu dünyada yoktur;
 * eksikleri o ülkenin üst liginin orta düzeyinden sayılır (yoksa milli takım hak etmediği kadar zayıf kalırdı).
 */
export function missingLevel(state: GameState, nation: number): number {
  for (const club of state.clubs) if (club.nation === nation) return I.missingCa;
  const league = packOf(state).nations[nation]?.leagues[0];
  // Ligi pakette olmayan ülke (dünya turnuvasının konuğu): eksikleri sabit bir itibar düzeyinden sayılır (tahmin).
  if (!league) return nation >= intlNationCount(state) ? BALANCE.world.caBase + I.guestRep * BALANCE.world.caPerRep : I.missingCa;
  return BALANCE.world.caBase + ((league.repTop + league.repBottom) / 2) * BALANCE.world.caPerRep;
}

/** Üretilmiş geçici oyuncular (kayda girmez; dünya nesnesine bağlı önbellek). */
const made = new WeakMap<Player[], { season: number; list: Map<PlayerId, Player> }>();

/** Kimliği verilen geçici oyuncu; kimlik geçersizse undefined. */
export function fillerPlayer(state: GameState, id: PlayerId): Player | undefined {
  const key = id - FILLER_ID;
  const nation = Math.floor(key / STRIDE);
  const pos = FILLER_POS[key % STRIDE];
  const pack = packOf(state).nations[nation];
  if (key < 0 || pos === undefined || !pack || !state.nations[nation]) return undefined;
  let cache = made.get(state.players);
  if (!cache || cache.season !== state.season) {
    cache = { season: state.season, list: new Map() };
    made.set(state.players, cache);
  }
  const known = cache.list.get(id);
  if (known) return known;
  const rng = deriveRng(state.meta.seed, 'filler', nation, key % STRIDE);
  const ca = Math.round(missingLevel(state, nation));
  const player = createPlayer(rng, { id, ...pickName(rng, pack), nation, pos, age: AGE, ca, pa: ca, today: fromYmd(state.season, 7, 1) });
  player.known = 100;
  cache.list.set(id, player);
  return player;
}
