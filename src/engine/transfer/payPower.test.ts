import { describe, expect, it, vi } from 'vitest';
import type { DealTerms, GameState } from '../model/state';
import { newWorldGame, playUntilSeason } from '../testkit';
import type * as Deal from './deal';
import { deferRoom, spendable } from './rivals';

// Her gerçekleşen transferde, para el değiştirmeden hemen önce alıcının durumu yakalanır.
interface Seen {
  user: boolean;
  fee: number;
  later: number;
  cost: number;
  spend: number;
  room: number;
}
const seen: Seen[] = [];

vi.mock('./deal', async (importOriginal) => {
  const real = await importOriginal<typeof Deal>();
  return {
    ...real,
    settleDeal: (state: GameState, player: never, buyerId: number, sellerId: number, terms: DealTerms) => {
      const buyer = state.clubs[buyerId]!;
      seen.push({
        user: buyerId === state.user.clubId, fee: terms.fee, later: terms.later, cost: real.budgetCost(terms),
        spend: spendable(buyer), room: deferRoom(state, buyer),
      });
      real.settleDeal(state, player, buyerId, sellerId, terms);
    },
  };
});

describe('ödeme gücü', () => {
  // Altı ülkeli dünya, üç sezon: büyük kulüplerin pahalı alımları ve taksitli anlaşmalar bu ölçekte çıkar.
  for (const seed of ['odeme-1', 'odeme-2', 'odeme-3']) {
    it(`YZ alıcı ödeme gücünü aşan transfer yapmaz (${seed})`, () => {
      seen.length = 0;
      const g = newWorldGame(seed, 0, [0, 1, 2, 3, 4, 5]);
      playUntilSeason(g, g.season + 3);
      const ai = seen.filter((s) => !s.user && s.fee + s.later > 0);
      expect(ai.length).toBeGreaterThan(300);
      expect(ai.some((s) => s.later > 0)).toBe(true);
      // Bütçeden düşülen pay bugün harcanabilecek paraya, taksit gelecek bütçelerin odasına sığar; toplam ikisini aşmaz.
      expect(ai.filter((s) => s.cost > s.spend)).toEqual([]);
      expect(ai.filter((s) => s.later > s.room)).toEqual([]);
      expect(ai.filter((s) => s.fee + s.later > s.spend + s.room)).toEqual([]);
    }, 240_000);
  }
});
