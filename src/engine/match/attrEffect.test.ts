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
import { cloneTactic } from '../tactics/tactic';
import type { MatchState } from './types';

/** Bir dünya: lig fikstürleri ve kulüplerin başlangıç taktiği. */
function world(seed: string) {
  const game = newGame(seed);
  return { g: game, league: game.fixtures.filter((f) => f.comp === game.clubs[0]!.comp), start: game.clubs.map((c) => cloneTactic(c.tactic)) };
}
const worlds = [world('ozellik-etkisi')];
const league = worlds[0]!.league;

/**
 * `i`. eşli maç: önce birinci dünyanın lig fikstürleri, sonra gerektiğinde ek dünyalarınki (`ozellik-etkisi-2`, `-3`…).
 * V4.1 / M1b'den beri maç kurulumu YZ hocasının maç önü yerleşimini ve ilk 11'ini kulübün kalıcı taktiğine yazar; aynı
 * maç her oynatılışında aynı başlangıçtan kurulsun (eşleştirme gerçekten aynı maçı karşılaştırsın, sonuç önceki
 * çağrıların sırasına bağlı olmasın) diye iki kulübün taktiği her maçtan önce dünyanın başlangıç taktiğine döndürülür.
 */
function play(i: number, attr: number | null, amount: number): MatchState {
  const n = league.length;
  while (worlds.length <= Math.floor(i / n)) worlds.push(world(`ozellik-etkisi-${worlds.length + 1}`));
  const w = worlds[Math.floor(i / n)]!;
  const fixture = w.league[i % n]!;
  for (const id of [fixture.home, fixture.away]) w.g.clubs[id]!.tactic = cloneTactic(w.start[id]!);
  const ms = setupMatch(w.g, fixture, false, [true, true]);
  if (attr !== null) {
    for (const p of ms.players) if (p.side === 0) p.attrs[attr] = Math.max(10, Math.min(ATTR_MAX, p.attrs[attr]! + amount));
  }
  playToEnd(ms);
  return ms;
}

/**
 * Eşli, simetrik tasarım: `n` maçın her biri aynı zar akışıyla iki kez oynanır, ev sahibinin özelliği bir kez `+amount`,
 * bir kez `−amount` değiştirilir; fark `read(+) − read(−)`. Ortalama farkın %95 güven aralığı döner (yarı genişlik).
 */
function paired(attr: number, amount: number, read: (ms: MatchState) => number, n: number): { mean: number; half: number; text: string } {
  const d: number[] = [];
  for (let i = 0; i < n; i++) d.push(read(play(i, attr, amount)) - read(play(i, attr, -amount)));
  const mean = d.reduce((s, x) => s + x, 0) / n;
  const sd = Math.sqrt(d.reduce((s, x) => s + (x - mean) * (x - mean), 0) / (n - 1));
  const half = (1.96 * sd) / Math.sqrt(n);
  return { mean, half, text: `${ATTR_KEYS[attr]} ±${amount}, ${n} eşli maç: ${mean.toFixed(4)} ± ${half.toFixed(4)}` };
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
    // V4.1 / P1a: her yön iddiası eşli ve simetrik tasarımla (+a / −a, aynı maç aynı zar akışı) ölçülür ve ortalama farkın
    // %95 güven aralığı sıfırı dışlamalıdır. Eski tasarım (tek koşuda 60 maçlık toplam, +a ile 0 karşılaştırması)
    // gürültüde kalabiliyordu: bitiricilikte gol toplamı bir koşuda 100'e 100, refleksle yenen gol 78'e 78 çıktı; aynı
    // eski tasarımla 60 maçlık eşli fark refleks için +0,033 ± 0,046, kayarak müdahale için +0,30 ± 0,99 idi.
    // Örneklem: bir lig sezonu (306 maç); etkisi küçük olan kayarak müdahalede üç dünyanın ligi (918 maç). Eşikler
    // gevşetilmedi: iddia hâlâ "doğru yöne gider"dir, yalnızca tek gürültülü karşılaştırma yerine güven aralığı sınanır.
    // V4.1 ölçümleri (bu ağaçta, maç başına eşli fark ± %95 yarı genişlik): pas isabeti oranı +0,0185 ± 0,0035; gol
    // (bitiricilik) +0,513 ± 0,126; yenen gol (refleks) −0,216 ± 0,066; sahadakilerin kondisyon toplamı (doğal form)
    // +21,9 ± 2,3 ve (dayanıklılık) +50,7 ± 3,8; faul (agresiflik) +7,17 ± 0,44; top kapma (kayarak müdahale) +1,12 ± 0,30.
    const season = league.length;
    const above = (r: { mean: number; half: number; text: string }) => expect(r.mean - r.half, r.text).toBeGreaterThan(0);
    const ratio = (ms: MatchState) => ms.teams[0]!.stats.passOk / Math.max(1, ms.teams[0]!.stats.passes);
    above(paired(A.passing, 60, ratio, season));
    above(paired(A.finishing, 60, (ms) => ms.score[0]!, season));
    // Refleks: iyi kalecilerin refleksi tavana yakındır (ilk fikstürün ev sahibi kalecisinde 185 / 200; +60 fiilen +15),
    // bu yüzden iki kol simetriktir (+60 ile −60). İddia: yenen gol azalır (aralığın üst ucu sıfırın altında).
    {
      const r = paired(A.reflexes, 60, (ms) => ms.score[1]!, season);
      expect(r.mean + r.half, r.text).toBeLessThan(0);
    }
    const cond = (ms: MatchState) => ms.players.filter((p) => p.side === 0 && p.slot >= 0).reduce((s, p) => s + p.cond, 0);
    above(paired(A.naturalFitness, 60, cond, season));
    above(paired(A.stamina, 60, cond, season));
    above(paired(A.aggression, 80, (ms) => ms.teams[0]!.stats.fouls, season));
    above(paired(A.slidingTackle, 80, (ms) => ms.teams[0]!.stats.tackles, 3 * season));
  }, 300000);

  it('penaltı: atış penaltı ve baskı altında performansa, kurtarış penaltı kurtarmaya bağlıdır', () => {
    const attrs = new Array<number>(ATTR_COUNT).fill(100);
    const up = (i: number) => attrs.map((v, k) => (k === i ? 160 : v));
    expect(penTakerSkill(up(A.penalties), 100)).toBeGreaterThan(penTakerSkill(attrs, 100));
    expect(penTakerSkill(up(A.pressure), 100)).toBeGreaterThan(penTakerSkill(attrs, 100));
    expect(penTakerSkill(up(A.setPieces), 100)).toBe(penTakerSkill(attrs, 100));
    expect(penKeeperSkill(up(A.penaltySaving), 100)).toBeGreaterThan(penKeeperSkill(attrs, 100));
  });
});
