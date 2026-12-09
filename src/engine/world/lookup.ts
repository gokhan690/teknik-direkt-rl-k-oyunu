/**
 * Oyuncu arama dizini. Oyuncular emekli olunca diziden çıktığı için kimlik ≠ indeks; kimlikten
 * oyuncuya erişim buradan yapılır. Dizin durumun parçası değildir (kaydedilmez), diziden türetilir.
 */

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

/** Oyuncu bugün oynayabilir mi (sakat veya cezalı değil). */
export function isAvailable(player: Player, today: number): boolean {
  return player.susp === 0 && (player.injury === null || player.injury.until <= today);
}
