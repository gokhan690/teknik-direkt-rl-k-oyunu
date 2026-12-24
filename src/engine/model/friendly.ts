/**
 * Hazırlık maçlarının kimliği ve ortak okumalar. Hazırlık maçları `state.friendlies` listesinde durur, resmî fikstüre
 * (`state.fixtures`) hiç karışmaz: tablo, kupa, erteleme, ceza, basın, değer ve istatistik düzenekleri onları görmez ve resmî
 * maçların kimliği (maç tohumu) kaymaz. Kimlikleri `FRIENDLY_ID` + listedeki sıradır; `comp` ve `cup` -1'dir.
 */

import type { ClubId, Fixture, GameState } from './state';

export const FRIENDLY_ID = 1_000_000;

/** Hazırlık maçının ceza kapsamı: kart birikimi, men cezası ve kayıt listesi yoktur (`Player.susp` bu haneyi taşımaz). */
export const DISC_FRIENDLY = 3;

export function isFriendly(fixture: Pick<Fixture, 'comp' | 'cup'>): boolean {
  return fixture.comp < 0 && fixture.cup < 0;
}

/** Kimliğe göre maç: resmî fikstür ya da hazırlık maçı. */
export function fixtureById(state: GameState, id: number): Fixture | undefined {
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
