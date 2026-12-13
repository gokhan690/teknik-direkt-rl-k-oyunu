/**
 * V3 kabul testi: 53 özelliğin (ve gizli sakatlığa yatkınlığın) her biri maç motorunun bir kararına bağlıdır.
 *
 * 1. Kapsam: her özellik ya bir bileşik becerinin (`MIX`) payıdır ya da motorda doğrudan okunur (`MATCH_ATTR_USE`).
 * 2. Bağlılık: aynı maçlar (aynı zar akışı) bir takımın tek bir özelliği artırılarak yeniden oynanır; her özellik en az
 *    bir maçın akışını değiştirir.
 * 3. Yön: belirgin etkiler eşleştirilmiş maçlarda doğru yöne gider (pas isabeti, gol, kurtarış, kondisyon, faul, top kapma).
 */
import { describe, expect, it } from 'vitest';
import { A, ATTR_COUNT, ATTR_KEYS, ATTR_MAX } from '../model/attrs';
import { setupMatch } from '../sim/matchday';
import { newGame } from '../testkit';
import { playToEnd } from './engine';
import { MATCH_ATTR_USE, MIX_ROWS } from './prepare';
import { penKeeperSkill, penTakerSkill } from './shootout';
import type { MatchState } from './types';

const g = newGame('ozellik-etkisi');
const league = g.fixtures.filter((f) => f.comp === g.clubs[0]!.comp);

function play(fixture: number, attr: number | null, amount: number): MatchState {
  const ms = setupMatch(g, league[fixture]!, false, [true, true]);
  if (attr !== null) {
    for (const p of ms.players) if (p.side === 0) p.attrs[attr] = Math.max(10, Math.min(ATTR_MAX, p.attrs[attr]! + amount));
  }
  playToEnd(ms);
  return ms;
}

const signature = (ms: MatchState): string => JSON.stringify([ms.score, ms.teams.map((t) => t.stats), ms.players.map((p) => [p.cond, p.c])]);

describe('özelliklerin maç etkisi', () => {
  it('kapsam: 53 özelliğin her biri bir bileşik beceride ya da doğrudan bir kararda kullanılır', () => {
    const used = new Set<number>(MATCH_ATTR_USE);
    for (const row of MIX_ROWS) {
      let sum = 0;
      for (let i = 0; i < row.length; i += 2) {
        used.add(row[i]!);
        sum += row[i + 1]!;
      }
      expect(sum).toBeCloseTo(1, 9);
    }
    const missing = ATTR_KEYS.filter((_, i) => !used.has(i));
    expect(missing).toEqual([]);
    expect(used.size).toBe(ATTR_COUNT);
  });

  it('bağlılık: her özellik tek başına değiştirilince maç akışı değişir', () => {
    // Seyrek olaylara bağlı özellikler (penaltı kurtarma, kalecinin oyun kurması) için en çok `FIX` maç denenir.
    const FIX = 150;
    const base: string[] = [];
    const baseOf = (f: number): string => (base[f] ??= signature(play(f, null, 0)));
    // Aynı maç aynı akışı verir (karşılaştırma bu yüzden anlamlı).
    expect(signature(play(0, null, 0))).toBe(baseOf(0));
    const inert: string[] = [];
    // Penaltı kurtarma yalnızca rakibin penaltısında devreye girer (bir sezonda takım başına ~30 kez) ve sonucu ancak zar
    // eski ile yeni gol olasılığının arasına düşerse değiştirir: bu seyrek özellik için bütün lig maçları, artış ve azalış
    // birlikte denenir.
    const rare = (attr: number): boolean => attr === A.penaltySaving;
    const moves = (attr: number, f: number): boolean =>
      signature(play(f, attr, 60)) !== baseOf(f) || (rare(attr) && signature(play(f, attr, -60)) !== baseOf(f));
    for (let attr = 0; attr < ATTR_COUNT; attr++) {
      const limit = rare(attr) ? league.length : FIX;
      let f = 0;
      while (f < limit && !moves(attr, f)) f++;
      if (f === limit) inert.push(ATTR_KEYS[attr]!);
    }
    expect(inert).toEqual([]);
  }, 120000);

  it('yön: belirgin etkiler eşleştirilmiş maçlarda doğru yöne gider', () => {
    const N = 60;
    const total = (attr: number | null, amount: number, read: (ms: MatchState) => number): number => {
      let sum = 0;
      for (let f = 0; f < N; f++) sum += read(play(f, attr, amount));
      return sum;
    };
    const ratio = (ms: MatchState) => ms.teams[0]!.stats.passOk / Math.max(1, ms.teams[0]!.stats.passes);
    expect(total(A.passing, 60, ratio)).toBeGreaterThan(total(null, 0, ratio));
    expect(total(A.finishing, 60, (ms) => ms.score[0]!)).toBeGreaterThan(total(null, 0, (ms) => ms.score[0]!));
    expect(total(A.reflexes, 60, (ms) => ms.score[1]!)).toBeLessThan(total(null, 0, (ms) => ms.score[1]!));
    const cond = (ms: MatchState) => ms.players.filter((p) => p.side === 0 && p.slot >= 0).reduce((s, p) => s + p.cond, 0);
    expect(total(A.naturalFitness, 60, cond)).toBeGreaterThan(total(null, 0, cond));
    expect(total(A.stamina, 60, cond)).toBeGreaterThan(total(null, 0, cond));
    const fouls = (ms: MatchState) => ms.teams[0]!.stats.fouls;
    expect(total(A.aggression, 80, fouls)).toBeGreaterThan(total(null, 0, fouls));
    const tackles = (ms: MatchState) => ms.teams[0]!.stats.tackles;
    expect(total(A.slidingTackle, 80, tackles)).toBeGreaterThan(total(null, 0, tackles));
  }, 60000);

  it('penaltı: atış penaltı ve baskı altında performansa, kurtarış penaltı kurtarmaya bağlıdır', () => {
    const attrs = new Array<number>(ATTR_COUNT).fill(100);
    const up = (i: number) => attrs.map((v, k) => (k === i ? 160 : v));
    expect(penTakerSkill(up(A.penalties), 100)).toBeGreaterThan(penTakerSkill(attrs, 100));
    expect(penTakerSkill(up(A.pressure), 100)).toBeGreaterThan(penTakerSkill(attrs, 100));
    expect(penTakerSkill(up(A.setPieces), 100)).toBe(penTakerSkill(attrs, 100));
    expect(penKeeperSkill(up(A.penaltySaving), 100)).toBeGreaterThan(penKeeperSkill(attrs, 100));
  });
});
