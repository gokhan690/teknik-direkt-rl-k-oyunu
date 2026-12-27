/**
 * Oyuncu arama dizini. Oyuncular emekli olunca diziden çıktığı için kimlik ≠ indeks; kimlikten
 * oyuncuya erişim buradan yapılır. Dizin durumun parçası değildir (kaydedilmez), diziden türetilir.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { dataEpoch } from '../core/dataEpoch';
import { DISC_FRIENDLY } from '../model/friendly';
import type { Club, GameState, Player, PlayerId } from '../model/state';
import { isListYouth as isListYouth_i, regAllowed as regAllowed_i } from '../comp/registration';
import { fillerPlayer, FILLER_ID } from '../intl/filler';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const regAllowed = regAllowed_i;

const indexes = new WeakMap<Player[], Map<PlayerId, Player>>();

function indexOf(state: GameState): Map<PlayerId, Player> {
  let index = indexes.get(state.players);
  if (!index || index.size !== state.players.length) {
    index = new Map();
    for (const p of state.players) index.set(p.id, p);
    indexes.set(state.players, index);
  }
  return index;
}

/** Oyuncu; milli takım kadrosundaki geçici oyuncu (`intl/filler.ts`) da kimliğiyle bulunur. */
export function findPlayer(state: GameState, id: PlayerId): Player | undefined {
  return indexOf(state).get(id) ?? (id >= FILLER_ID ? fillerPlayer(state, id) : undefined);
}

export function playerOf(state: GameState, id: PlayerId): Player {
  const player = indexOf(state).get(id);
  if (!player) throw new Error(`oyuncu yok: ${id}`);
  return player;
}

/** Yeni oyuncuyu ekler (kimlikler artan olduğundan sona). */
export function addPlayer(state: GameState, player: Player): void {
  state.players.push(player);
  indexes.get(state.players)?.set(player.id, player);
}

/** Verilen oyuncuları dünyadan çıkarır (emeklilik). Kulüp kadrolarından önceden çıkarılmış olmalıdır. */
export function removePlayers(state: GameState, ids: ReadonlySet<PlayerId>): void {
  if (ids.size === 0) return;
  dataEpoch.n++;
  let write = 0;
  for (let read = 0; read < state.players.length; read++) {
    const p = state.players[read]!;
    if (!ids.has(p.id)) state.players[write++] = p;
  }
  state.players.length = write;
  indexes.delete(state.players);
}

export function squadOf(state: GameState, club: Club): Player[] {
  const index = indexOf(state);
  const out: Player[] = [];
  for (const id of club.squad) {
    const p = index.get(id);
    if (p) out.push(p);
  }
  return out;
}

/** Oyuncu bugün oynayabilir mi (sakat, cezalı ya da milli takım izninde değil; oynama hakkı başlamış). */
export function isAvailable(player: Player, today: number, disc = 0): boolean {
  // Hazırlık maçında (`DISC_FRIENDLY`) ceza ve federasyon tescili aranmaz.
  return (player.susp[disc] ?? 0) === 0 && (player.injury === null || player.injury.until <= today) && player.away <= today
    && (disc === DISC_FRIENDLY || player.eligible === undefined || player.eligible <= today);
}

/**
 * Oyuncu bu kapsamdaki maçta oynayabilir mi: müsait olmalı ve yarışmanın kayıt kuralı izin vermeli (kıta kupasında
 * kıta listesi, ligde liginin kayıt listesi; bkz. `comp/registration.ts`). Maç günü seçimi, YZ ilk 11'i ve kullanıcı
 * ekranları hep bu fonksiyonu okur.
 */
export function canPlay(state: GameState, club: Club, player: Player, disc = 0): boolean {
  if (!isAvailable(player, state.today, disc)) return false;
  return regAllowed(state, club, player, disc);
}

/** Listeye yazılmadan oynayabilen genç (`comp/registration.ts` `isListYouth`). */
export const isListYouth = isListYouth_i;

/** Bu kapsamdaki maçta yedek kulübesinin büyüklüğü (kıta kupasının kendi kuralı vardır). */
export function benchFor(state: GameState, club: Club, disc = 0): number {
  return disc === 2 ? BALANCE.cup.contBench : state.comps[club.comp]!.rules.bench;
}
