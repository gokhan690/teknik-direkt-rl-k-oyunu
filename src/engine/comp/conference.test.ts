/** İki konferanslı ligin fikstürü (`conferenceRounds`). */

import { describe, expect, it } from 'vitest';
import { deriveRng } from '../core/rng';
import { conferenceRounds } from './schedule';

const range = (from: number, n: number) => Array.from({ length: n }, (_, i) => from + i);

describe('iki konferanslı lig fikstürü', () => {
  for (const n of [7, 13, 15]) {
    it(`${n}'er kulüp: her turda herkes sahada, konferans içi çift devre, öbür konferansla altı ayrı rakip`, () => {
      for (let s = 0; s < 20; s++) {
        const east = range(100, n);
        const west = range(200, n);
        const { pairings, rounds } = conferenceRounds([east, west], deriveRng('konferans', 'fixtures', s, n));
        expect(rounds).toBe(2 * n + 4);
        const inside = new Map<string, number>();
        const cross = new Set<string>();
        const home = new Map<number, number>();
        const side = new Map<number, boolean[]>();
        for (let r = 1; r <= rounds; r++) {
          const turn = pairings.filter((p) => p.round === r);
          expect(new Set(turn.flatMap((p) => [p.home, p.away])).size).toBe(2 * n);
        }
        for (const p of pairings) {
          home.set(p.home, (home.get(p.home) ?? 0) + 1);
          for (const [club, at] of [[p.home, true], [p.away, false]] as const) side.set(club, [...(side.get(club) ?? []), at]);
          if ((p.home < 200) === (p.away < 200)) inside.set(`${p.home}-${p.away}`, (inside.get(`${p.home}-${p.away}`) ?? 0) + 1);
          else {
            const key = `${Math.min(p.home, p.away)}-${Math.max(p.home, p.away)}`;
            expect(cross.has(key)).toBe(false);
            cross.add(key);
          }
        }
        // Konferans içinde her eşleşme iki sahada da birer kez.
        expect(inside.size).toBe(2 * n * (n - 1));
        expect([...inside.values()].every((v) => v === 1)).toBe(true);
        expect(cross.size).toBe(6 * n);
        for (const club of [...east, ...west]) expect(home.get(club)).toBe(n + 2);
        // Art arda en çok dört iç saha ya da deplasman maçı.
        let longest = 0;
        for (const list of side.values()) {
          let run = 1;
          for (let i = 1; i < list.length; i++) {
            run = list[i] === list[i - 1] ? run + 1 : 1;
            longest = Math.max(longest, run);
          }
        }
        expect(longest).toBeLessThanOrEqual(4);
      }
    });
  }

  it('konferanslar eşit ve tek sayıda olmalıdır', () => {
    expect(() => conferenceRounds([range(0, 14), range(20, 14)], deriveRng('x', 'fixtures', 0))).toThrow();
    expect(() => conferenceRounds([range(0, 15), range(20, 13)], deriveRng('x', 'fixtures', 0))).toThrow();
  });
});
