/**
 * Hazırlık maçlarının takvimi: sezon başında bütün kulüpler (yalnız kullanıcınınki değil) aynı turlarda birer maç yapar.
 * Turların günleri kupa takvimiyle aynı çapaya (1 Ağustos ve sonrasının ilk pazartesisi) bağlıdır. Kulüp, ilk resmî maçına
 * `BALANCE.friendly.before` günden az kala ya da ilk resmî maçından sonra hazırlık maçı oynamaz: süper kupa ve kıta ön elemesi
 * oynayan kulüp daha az tur oynar.
 *
 * Eşleşme `friendly` RNG akışından gelir: itibarı yakın, olabildiğince başka ligden ve daha önce karşılaşılmamış rakip.
 */

import { BALANCE } from '../balance';
import { fromYmd, nextWeekday, type Day } from '../core/gameDate';
import { deriveRng, type Rng } from '../core/rng';
import { FRIENDLY_ID } from '../model/friendly';
import type { Fixture, GameState } from '../model/state';

const B = BALANCE.friendly;

/** Hazırlık turlarının günleri. */
export function friendlyDays(season: number): Day[] {
  const anchor = nextWeekday(fromYmd(season, 8, 1), 0);
  return B.days.map((offset) => anchor + offset);
}

/** Kulüp başına ilk resmî maçın günü; kurası sonra çekilecek ön eleme maçı da sayılır. Resmî maçı olmayan kulüpte sonsuz. */
export function firstOfficialDays(state: GameState): number[] {
  const first = state.clubs.map(() => Number.MAX_SAFE_INTEGER);
  const note = (club: number, day: number): void => {
    if (club >= 0 && day < first[club]!) first[club] = day;
  };
  for (const f of state.fixtures) {
    note(f.home, f.day);
    note(f.away, f.day);
  }
  for (const cup of state.cups) {
    for (const id of cup.wait ?? []) if (cup.qual) note(id, cup.qual.day);
    // Ön turda bay geçen kulübün ilk maçı henüz bilinmez: turun günü esas alınır.
    for (const round of cup.pre ?? []) for (const id of round.enter) note(id, round.day);
  }
  return first;
}

const pairKey = (state: GameState, a: number, b: number): number => Math.min(a, b) * state.clubs.length + Math.max(a, b);

/** Bir turun eşleşmeleri ve bunların kaçının bu yaz ikinci kez karşılaştığı. */
function drawRound(
  state: GameState, rng: Rng, open: (id: number) => boolean, planned: readonly number[], games: readonly number[], met: ReadonlySet<number>,
): { pairs: [number, number][]; repeats: number } {
  const pool = state.clubs
    .filter((c) => open(c.id))
    .map((c) => ({ id: c.id, comp: c.comp, rep: c.rep, key: c.rep + rng.range(-B.repSpread, B.repSpread) }))
    .sort((a, b) => b.key - a.key || a.id - b.id);
  if (pool.length % 2 === 1) {
    // Tek kalan kulüp o turu boş geçer: turu en çok ve bugüne dek en çok oynamış olan, eşitlikte itibarı en düşük olan.
    const rest = [...pool].sort((a, b) => planned[b.id]! - planned[a.id]! || games[b.id]! - games[a.id]! || a.rep - b.rep || a.id - b.id)[0]!;
    pool.splice(pool.indexOf(rest), 1);
  }
  const pairs: [number, number][] = [];
  let repeats = 0;
  while (pool.length > 0) {
    const a = pool.shift()!;
    let at = 0;
    let low = Number.MAX_SAFE_INTEGER;
    for (let i = 0; i < Math.min(B.window, pool.length); i++) {
      const b = pool[i]!;
      const cost = i + (met.has(pairKey(state, a.id, b.id)) ? 2 * B.window : 0) + (a.comp === b.comp ? B.sameLeague : 0);
      if (cost < low) {
        low = cost;
        at = i;
      }
    }
    const b = pool.splice(at, 1)[0]!;
    if (met.has(pairKey(state, a.id, b.id))) repeats++;
    pairs.push([a.id, b.id]);
  }
  return { pairs, repeats };
}

/** Sezonun hazırlık maçlarını kurar (resmî fikstür ve kupa kuraları kurulduktan sonra çağrılır). */
export function scheduleFriendlies(state: GameState): void {
  const rng = deriveRng(state.meta.seed, 'friendly', state.season);
  const first = firstOfficialDays(state);
  const days = friendlyDays(state.season);
  const open = (id: number, day: Day): boolean => day > state.today && day + B.before <= first[id]!;
  const planned = state.clubs.map((c) => days.filter((day) => open(c.id, day)).length);
  const games = state.clubs.map(() => 0);
  const homes = state.clubs.map(() => 0);
  const met = new Set<number>();
  const out: Fixture[] = [];
  days.forEach((day, index) => {
    // Sona kalan iki kulüp daha önce karşılaşmış olabilir: tekrarsız eşleşme çıkana kadar sıralama yeniden çekilir.
    let round = drawRound(state, rng, (id) => open(id, day), planned, games, met);
    for (let i = 1; i < B.tries && round.repeats > 0; i++) {
      const again = drawRound(state, rng, (id) => open(id, day), planned, games, met);
      if (again.repeats < round.repeats) round = again;
    }
    for (const [a, b] of round.pairs) {
      met.add(pairKey(state, a, b));
      const lead = homes[a]! - homes[b]!;
      const aHome = lead !== 0 ? lead < 0 : rng.chance(0.5);
      const [home, away] = aHome ? [a, b] : [b, a];
      homes[home]!++;
      games[home]!++;
      games[away]!++;
      out.push({ id: FRIENDLY_ID + out.length, comp: -1, cup: -1, round: index + 1, day, home, away, played: false, hg: 0, ag: 0, att: 0, goals: [] });
    }
  });
  state.friendlies = out;
}
