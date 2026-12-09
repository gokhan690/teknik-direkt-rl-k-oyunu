/** Yeni oyun: tohumdan dünyayı üretir, ilk sezonun fikstürünü ve takvim olaylarını kurar. */

import { seedKnowledge } from '../scout/scouting';
import { seedU19 } from '../youth/u19';
import { sellSeasonTickets } from '../finance/finance';
import { scheduleFixtures, scheduleRecurring, scheduleSeasonEvents } from '../comp/season';
import { fromYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { validatePack, type DataPack } from '../datapack/schema';
import { EngineError } from '../model/errors';
import { DEFAULT_PACK_ID, type GameState } from '../model/state';
import { generateWorld, type World } from '../world/worldgen';
import { addInboxItem } from './inbox';

export interface NewGameOptions {
  seed: string;
  managerName: string;
  /** Yönetilecek kulüp (`previewClubs` listesindeki kimlik). */
  clubId: number;
  /** Özel veri paketi; verilmezse yerleşik paket. */
  pack?: unknown;
}

export const START_YEAR = 2026;
export const MAX_SEED_LENGTH = 32;
export const MAX_NAME_LENGTH = 24;

export interface ClubChoice {
  id: number;
  name: string;
  city: string;
  colors: [string, string];
  comp: number;
  compName: string;
  tier: number;
  /** İtibar 1..10000. */
  rep: number;
  balance: number;
  stadium: number;
}

function resolvePack(raw: unknown): DataPack {
  return raw === undefined || raw === null ? DEFAULT_PACK : validatePack(raw);
}

function checkSeed(raw: string): string {
  const seed = raw.trim();
  if (seed.length === 0 || seed.length > MAX_SEED_LENGTH) throw new EngineError('game.invalidOptions', { field: 'seed' });
  return seed;
}

function buildWorld(pack: DataPack, seed: string): World {
  return generateWorld(pack, seed, fromYmd(START_YEAR, 7, 1), START_YEAR);
}

/** Yeni oyun ekranı için: bu tohumla üretilecek dünyanın kulüpleri. */
export function previewClubs(rawSeed: string, rawPack?: unknown): ClubChoice[] {
  const world = buildWorld(resolvePack(rawPack), checkSeed(rawSeed));
  return world.clubs.map((club) => {
    const comp = world.comps[club.comp]!;
    return {
      id: club.id, name: club.name, city: club.city, colors: [...club.colors], comp: comp.id, compName: comp.name,
      tier: comp.tier, rep: club.rep, balance: club.fin.balance, stadium: club.stadium,
    };
  });
}

export function createGame(options: NewGameOptions): GameState {
  const seed = checkSeed(options.seed);
  const managerName = options.managerName.trim();
  if (managerName.length === 0 || managerName.length > MAX_NAME_LENGTH) {
    throw new EngineError('game.invalidOptions', { field: 'managerName' });
  }
  const pack = resolvePack(options.pack);
  const world = buildWorld(pack, seed);
  if (!Number.isInteger(options.clubId) || options.clubId < 0 || options.clubId >= world.clubs.length) {
    throw new EngineError('game.invalidOptions', { field: 'clubId' });
  }

  const startDay = fromYmd(START_YEAR, 7, 1);
  const state: GameState = {
    meta: { seed, packId: pack === DEFAULT_PACK ? DEFAULT_PACK_ID : pack.id, managerName, startDay },
    pack: pack === DEFAULT_PACK ? null : pack,
    today: startDay,
    season: START_YEAR,
    nextSeq: 0,
    nextInboxId: 1,
    nextPlayerId: world.nextPlayerId,
    queue: [],
    inbox: [],
    nations: world.nations,
    clubs: world.clubs,
    players: world.players,
    comps: world.comps,
    fixtures: [],
    transfers: { window: 1, offers: [], nextOfferId: 1, history: [], shortlist: [], installments: [], clauses: [] },
    user: { clubId: options.clubId },
    pending: null,
    live: null,
    lastMatch: null,
    archive: [],
    scouting: { missions: [], reports: [], nextId: 1 },
  };
  seedU19(state);
  seedKnowledge(state);
  for (const c of state.clubs) {
    // İlk sponsor anlaşmaları kulüpten kulübe farklı sezonlarda biter; kombineler satılır.
    c.fin.sponsor.until = START_YEAR + (c.id % 3);
    c.fin.ledgerFrom = startDay;
    sellSeasonTickets(state, c);
  }
  scheduleFixtures(state);
  scheduleSeasonEvents(state);
  scheduleRecurring(state);
  const club = state.clubs[options.clubId]!;
  addInboxItem(state, 'inbox.welcome', { manager: managerName, club: club.name }, { t: 'club', id: club.id });
  return state;
}
