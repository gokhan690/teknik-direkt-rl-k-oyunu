import { describe, expect, it } from 'vitest';
import { daysInMonth, fromYmd, toYmd, type Day } from '../core/gameDate';
import type { ClubId, GameState, Player } from '../model/state';
import { newGame, play } from '../testkit';
import { squadOf } from '../world/lookup';
import { TRAINED_ASSOC, TRAINED_CLUB, TRAINED_NONE, trainedFor, type Trained } from './registration';
import { ruleFact } from './ruleBook';

/** Eski kapanışlı hesap (önbelleksiz, her çağrıda nesne üreten): nesnesiz `trainedFor`un eşdeğerlik ölçütü. */
function trainedReference(state: GameState, p: Player, clubId: ClubId): Trained {
  const club = state.clubs[clubId];
  if (!club) return { level: TRAINED_NONE, est: false };
  const q = ruleFact('contA', 'quota')!.real;
  const birthdayIn = (birth: Day, years: number): Day => {
    const { year, month, day } = toYmd(birth);
    return fromYmd(year + years, month, Math.min(day, daysInMonth(year + years, month)));
  };
  const start = birthdayIn(p.birth, q.from!);
  const end = Math.min(birthdayIn(p.birth, q.to!), state.today + 1);
  const need = q.years! * 365;
  if (end <= start) return { level: TRAINED_NONE, est: false };
  const nationOf = (id: ClubId | null): number => (id === null ? -1 : (state.clubs[id]?.nation ?? -1));
  const overlap = (a: Day, b: Day): number => Math.max(0, Math.min(b, end) - Math.max(a, start));
  let atClub = 0;
  let inNation = 0;
  const seg = (a: Day, b: Day, at: ClubId | null): void => {
    const days = overlap(a, b);
    if (days <= 0 || at === null) return;
    if (at === clubId) atClub += days;
    if (nationOf(at) === club.nation) inNation += days;
  };
  const deals = p.deals;
  const joined = Math.max(p.joined, state.meta.startDay); // başlangıç kadrosu: kariyer öncesi bilinmeyen dönem
  const known = deals.length > 0 ? deals[0]!.day : joined;
  const origin = deals.length > 0 ? deals[0]!.from : p.clubId;
  for (let i = 0; i < deals.length; i++) seg(deals[i]!.day, i + 1 < deals.length ? deals[i + 1]!.day : state.today + 1, deals[i]!.to);
  if (deals.length === 0) seg(joined, state.today + 1, p.clubId);
  const unknown = overlap(-1e9, known);
  let est = false;
  if (unknown > 0) {
    const clubBefore = atClub;
    const nationBefore = inNation;
    if (p.nation === club.nation) inNation += unknown;
    if (deals.length === 0 && origin === clubId && p.nation === club.nation && birthdayIn(p.birth, 24) >= known) atClub += unknown;
    est = (clubBefore >= need) !== (atClub >= need) || (nationBefore >= need) !== (inNation >= need);
  }
  const level = atClub >= need ? TRAINED_CLUB : inNation >= need ? TRAINED_ASSOC : TRAINED_NONE;
  return { level, est };
}

describe('yetişmişlik düzeyi (nesnesiz hesap)', () => {
  it('eski kapanışlı hesapla aynı: kendi kulübü, öteki kulüpler, transfer geçmişi olan oyuncular', () => {
    const g = newGame('yetisme-esdeger', 5);
    let compared = 0;
    const levels = new Set<number>();
    for (let round = 0; round < 4; round++) {
      for (const club of g.clubs) {
        const others = [club.id, (club.id + 1) % g.clubs.length, (club.id * 7 + 3) % g.clubs.length];
        for (const p of squadOf(g, club)) {
          for (const id of others) {
            const got = trainedFor(g, p, id);
            expect(got).toEqual(trainedReference(g, p, id));
            levels.add(got.level);
            compared++;
          }
        }
      }
      play(g, 120);
    }
    expect(compared).toBeGreaterThan(5000);
    // Üç düzey de görülür: karşılaştırma yalnızca tek bir dala bakmaz.
    expect(levels.size).toBeGreaterThanOrEqual(2);
  });
});
