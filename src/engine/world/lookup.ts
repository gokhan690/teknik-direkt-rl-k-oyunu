/**
 * Oyuncu arama dizini. Oyuncular emekli olunca diziden çıktığı için kimlik ≠ indeks; kimlikten
 * oyuncuya erişim buradan yapılır. Dizin durumun parçası değildir (kaydedilmez), diziden türetilir.
 */

import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import type { Club, GameState, Player, PlayerId } from '../model/state';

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

export function findPlayer(state: GameState, id: PlayerId): Player | undefined {
  return indexOf(state).get(id);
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

/** Oyuncu bugün oynayabilir mi (sakat, cezalı ya da milli takım izninde değil). */
export function isAvailable(player: Player, today: number, disc = 0): boolean {
  return player.susp[disc] === 0 && (player.injury === null || player.injury.until <= today) && player.away <= today;
}

/**
 * Oyuncu bu kapsamdaki maçta oynayabilir mi: müsait olmalı; kıta kupasında (kapsam 2) kulübün listesi
 * kurulduysa listede ya da liste dışı hakkı olan genç oyuncu olmalı.
 */
export function canPlay(state: GameState, club: Club, player: Player, disc = 0): boolean {
  if (!isAvailable(player, state.today, disc)) return false;
  if (disc !== 2 || club.euro.length === 0) return true;
  return club.euro.includes(player.id) || isListYouth(state, player);
}

// --- ligler başlangıç ---
/**
 * Kıta kupasında listeye yazılmadan oynayabilen genç (UEFA B listesi): sezonun başladığı yıldan
 * `BALANCE.cup.listYouthAge` yıl önceki 1 Ocak'ta ya da sonra doğmuş oyuncu (2026/27: 1 Ocak 2005 ve sonrası).
 * Sınır sezon boyunca değişmez; gerçek kuraldaki "kulüpte iki yıl" koşulu oyunda aranmaz.
 */
export function isListYouth(state: GameState, player: Pick<Player, 'birth'>): boolean {
  return player.birth >= fromYmd(state.season - BALANCE.cup.listYouthAge, 1, 1);
}
// --- ligler son ---

/** Bu kapsamdaki maçta yedek kulübesinin büyüklüğü (kıta kupasının kendi kuralı vardır). */
export function benchFor(state: GameState, club: Club, disc = 0): number {
  return disc === 2 ? BALANCE.cup.contBench : state.comps[club.comp]!.rules.bench;
}
