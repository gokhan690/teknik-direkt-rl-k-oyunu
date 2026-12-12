import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { continentalCupOf, euroListOpen } from '../comp/cup';
import type { GameState } from '../model/state';
import { runQuery } from '../sim/queries';
import { newWorldGame, play } from '../testkit';
import { squadOf } from '../world/lookup';
import { euroRegistration } from './squad';

const C = BALANCE.cup;

/** Kıta kupasının lig aşamasında, listesi kurulmuş bir kullanıcı kulübü (normal akış: yeni oyun → sonbahar). */
function europeanUser(): GameState {
  const g = newWorldGame('kayit', 0, [0, 1, 2, 3, 4, 5]);
  for (let guard = 0; guard < 150 && g.clubs[g.user.clubId]!.euro.length === 0; guard++) play(g, 1);
  return g;
}

describe('transferde kıta kupası kaydı', () => {
  it('liste açıkken ve yer varken engel yok; liste doluysa uyarı, liste kapalıyken oyuncu gelecek döneme kadar kupada oynayamaz', () => {
    const g = europeanUser();
    const club = g.clubs[g.user.clubId]!;
    expect(club.euro.length).toBeGreaterThan(0);
    expect(continentalCupOf(g, club.id)).toBeDefined();
    const adult = g.players.find((p) => p.clubId !== null && p.clubId !== club.id && ageOn(p.birth, g.today) > C.listYouthAge + 2)!;
    const youth = g.players.find((p) => p.clubId !== null && p.clubId !== club.id && ageOn(p.birth, g.today) < C.listYouthAge - 1)!;
    const full = club.euro.filter((id) => club.squad.includes(id)).length >= C.listSize;

    if (euroListOpen(g, club)) {
      expect(euroRegistration(g, club, adult)).toBe(full ? 1 : 0);
      // Liste dolu sayılsın: kadronun yetişkinleri listeyi doldurur.
      const adults = squadOf(g, club).filter((p) => ageOn(p.birth, g.today) > C.listYouthAge).map((p) => p.id);
      if (adults.length >= C.listSize) {
        club.euro = adults.slice(0, C.listSize).sort((a, b) => a - b);
        expect(euroRegistration(g, club, adult)).toBe(1);
        expect(runQuery(g, 'player', { id: adult.id }).market!.euro).toBe(1);
      }
    }
    // Dönem kapanıp lig aşaması başlayınca liste kapanır.
    for (let guard = 0; guard < 120 && euroListOpen(g, club); guard++) play(g, 1);
    const now = g.clubs[g.user.clubId]!;
    if (now.id === club.id && now.euro.length > 0 && !euroListOpen(g, now)) {
      expect(g.transfers.window).toBe(0);
      expect(euroRegistration(g, now, adult)).toBe(2);
      expect(runQuery(g, 'player', { id: adult.id }).market!.euro).toBe(2);
      // Genç oyuncu liste dışından oynayabilir: engel yok.
      expect(euroRegistration(g, now, youth)).toBe(0);
    } else {
      throw new Error('sahne kurulamadı: liste kapanmadı');
    }
    // Kupada olmayan kulüp için engel yok.
    const outsider = g.clubs.find((c) => c.euro.length === 0)!;
    expect(euroRegistration(g, outsider, adult)).toBe(0);
  }, 120_000);
});
