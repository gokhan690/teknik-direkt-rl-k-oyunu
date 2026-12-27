/**
 * Hazırlık maçlarının kimliği ve ortak okumalar. Hazırlık maçları `state.friendlies` listesinde durur, resmî fikstüre
 * (`state.fixtures`) hiç karışmaz: tablo, kupa, erteleme, ceza, basın, değer ve istatistik düzenekleri onları görmez ve resmî
 * maçların kimliği (maç tohumu) kaymaz. Kimlikleri `FRIENDLY_ID` + listedeki sıradır; `comp` ve `cup` -1'dir.
 */

import type { ClubId, Fixture, GameState, NationId } from './state';

export const FRIENDLY_ID = 1_000_000;

/**
 * Kullanıcının yönettiği milli takımın maçları da maç ekranlarında `Fixture` olarak dolaşır: kimlik `INTL_ID` + milli maç
 * kimliği, `comp` `INTL_COMP`, takım kimliği `nationTeam(ülke)` (sıfırın altında). Resmî fikstüre hiç yazılmaz.
 */
export const INTL_ID = 2_000_000;
export const INTL_COMP = -2;

export function nationTeam(nation: NationId): number {
  return -1 - nation;
}

/** Takım kimliği milli takımsa ülkesi, kulüpse -1. */
export function teamNation(team: number): NationId {
  return team < 0 ? -1 - team : -1;
}

export function isNational(fixture: Pick<Fixture, 'comp'>): boolean {
  return fixture.comp === INTL_COMP;
}

/** Milli maçın `Fixture` görünümü (kopya: sonucu yazmak `intl/match.ts`in işidir); takımları belli değilse undefined. */
function nationalFixture(state: GameState, id: number): Fixture | undefined {
  const f = state.intl.fixtures[id - INTL_ID];
  if (!f || f.home < 0 || f.away < 0) return undefined;
  return {
    id, comp: INTL_COMP, cup: -1, round: 0, day: f.day, home: nationTeam(f.home), away: nationTeam(f.away), played: f.played, hg: f.hg, ag: f.ag, att: 0, goals: [],
  };
}

/** Hazırlık maçının ceza kapsamı: kart birikimi, men cezası ve kayıt listesi yoktur (`Player.susp` bu haneyi taşımaz). */
export const DISC_FRIENDLY = 3;

export function isFriendly(fixture: Pick<Fixture, 'comp' | 'cup'>): boolean {
  return fixture.comp === -1 && fixture.cup < 0;
}

/** Kimliğe göre maç: resmî fikstür, hazırlık maçı ya da kullanıcının yönettiği milli maç. */
export function fixtureById(state: GameState, id: number): Fixture | undefined {
  if (id >= INTL_ID) return nationalFixture(state, id);
  return id >= FRIENDLY_ID ? state.friendlies[id - FRIENDLY_ID] : state.fixtures[id];
}

/** Kulübün bu sezonki bütün maçları, gün sırasıyla. Hazırlık maçları kulübün ilk resmî maçından öncedir (`comp/friendlies.ts`). */
export function clubMatches(state: GameState, club: ClubId): Fixture[] {
  const mine = (f: Fixture): boolean => f.home === club || f.away === club;
  return [...state.friendlies.filter(mine), ...state.fixtures.filter(mine)];
}

/** Kulübün oynanmamış ilk maçı (hazırlık maçı dahil); kalmadıysa null. İki liste de güne göre sıralıdır. */
export function nextMatchOf(state: GameState, club: ClubId): Fixture | null {
  for (const list of [state.friendlies, state.fixtures]) {
    for (const f of list) if (!f.played && (f.home === club || f.away === club)) return f;
  }
  return null;
}
