import { describe, expect, it } from 'vitest';
import { hashValue } from '../core/hash';
import { INTL_ID } from '../model/friendly';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { finishUserMatch } from '../sim/userMatch';
import { newWorldGame, play, resolveStop } from '../testkit';
import { acceptNational, refuseNational, resignNational, startNational } from './job';

/** Milli takımların izi: tablo, sonuçlar ve oyuncuların milli maç sayaçlarıyla o günkü durumu. */
const trace = (state: GameState): string => hashValue({
  table: state.intl.table,
  results: state.intl.fixtures.map((f) => [f.day, f.home, f.away, f.played, f.hg, f.ag]),
  history: state.intl.history,
  players: state.players.map((p) => [p.id, p.caps, p.intGoals, p.cond, p.away, p.injury === null ? -1 : p.injury.until, p.clubId ?? -1]),
});

describe('görevi olmayan oyunda milli maçlar', () => {
  it('sonuçlar ve oyuncular milli takım hocalığı gelmeden önceki motorla birebir aynıdır (dondurulmuş altın değer)', () => {
    const state = newWorldGame('milli-ayni', 0, [0, 1], [0]);
    play(state, 150);
    expect(state.intl.fixtures.filter((f) => f.played).length).toBeGreaterThan(5);
    // Değer, bu sistemden önceki motorla (şema 24) üretildi. Kırılırsa görev almamış oyuncunun dünyası değişmiş demektir.
    // Paket 6: maç motorunda kapanma bedeli bilerek değişti; değer, şema 24 motoruna yalnız o maç değişikliği eklenerek yeniden üretildi.
    expect(trace(state)).toBe('ac99c60d9c6944674262591e60b4da04');
  }, 60_000);

  it('teklifi geri çevirmek öteki maçları değiştirmez; görev alınınca yalnız yönetilen maç başka oynanır', () => {
    const plain = newWorldGame('milli-ayni', 0, [0, 1], [0]);
    const refused = newWorldGame('milli-ayni', 0, [0, 1], [0]);
    refused.intl.offer = { nation: 0, until: refused.today + 20 };
    refuseNational(refused);
    const managed = newWorldGame('milli-ayni', 0, [0, 1], [0]);
    managed.intl.offer = { nation: 0, until: managed.today + 20 };
    acceptNational(managed);
    for (const state of [plain, refused, managed]) play(state, 95);
    expect(trace(refused)).toBe(trace(plain));
    const day = Math.min(...plain.intl.fixtures.map((f) => f.day));
    const scores = (state: GameState, mine: boolean) => state.intl.fixtures.filter((f) => f.day === day && (f.home === 0 || f.away === 0) === mine).map((f) => [f.home, f.away, f.hg, f.ag]);
    expect(scores(plain, false).length).toBeGreaterThan(0);
    expect(scores(managed, false)).toEqual(scores(plain, false));
    expect(scores(managed, true)).toHaveLength(1);
    expect(managed.intl.job!.p).toBeGreaterThan(0);
  }, 60_000);
});

describe('aynı gün iki maç', () => {
  it('önce kulüp maçı, ardından milli maç gelir; ikisi de oynanmadan gün ilerlemez', () => {
    const state = newWorldGame('milli-ayni', 0, [0, 1], [0]);
    startNational(state, 0);
    const own = state.intl.fixtures.find((f) => !f.played && (f.home === 0 || f.away === 0))!;
    // Takvim iki maçı aynı güne koymaz; durma sırası sınanabilsin diye milli maç elle kulübün ilk resmî maç gününe çekilir.
    own.day = Math.min(...state.fixtures.filter((f) => f.home === 0 || f.away === 0).map((f) => f.day));
    for (let i = 0; i < 60; i++) {
      const { stop } = advance(state, { maxDays: 1 });
      if (stop === 'match' && state.today === own.day) break;
      resolveStop(state, stop);
    }
    expect(state.pending?.kind).toBe('match');
    const today = state.today;
    expect(advance(state)).toMatchObject({ daysAdvanced: 0, stop: 'match' });
    finishUserMatch(state);
    // Kulüp maçı bitti, milli maç daha sıraya girmedi: görev bırakılırsa maç hiç oynanmaz, turnuva ilerlemezdi.
    expect(state.pending).toBeNull();
    expect(() => resignNational(state)).toThrow();
    expect(runQuery(state, 'national').busy).toBe(true);
    expect(advance(state)).toMatchObject({ daysAdvanced: 0, stop: 'intl' });
    expect(state.pending!.kind).toBe('intl');
    expect((state.pending as { fixture: number }).fixture).toBeGreaterThanOrEqual(INTL_ID);
    finishUserMatch(state);
    expect(state.today).toBe(today);
    expect(state.pending).toBeNull();
    // Milli göreve giden bütün aday kadrodur: üçüncü kaleci de sayılır.
    for (const nation of [own.home, own.away]) expect(state.intl.squads[nation]!.length).toBeGreaterThan(nation === 0 ? 22 : 0);
    expect(stateProblems(state)).toEqual([]);
    expect(advance(state, { maxDays: 1 }).daysAdvanced).toBe(1);
  }, 60_000);
});
