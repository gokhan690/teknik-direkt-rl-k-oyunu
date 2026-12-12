/**
 * A4 kalibrasyon kabul testi: altı ülkeli dünyada başlangıç değerleri, maaşları ve bütçeleri gerçekçi aralıklarda.
 * Aralıkların dayanağı (2025 yazı, kamuya açık kaynaklar; yuvarlak):
 *  - Dünyanın en değerli oyuncuları ≈ €180–200 M piyasa tahmini; rekor bonservis €222 M. Hedef: en değerli €150–250 M,
 *    gerçekte onuncu birincinin ≈ %65'i; hedef en az %45 (tek oyuncuya özel uçuk değer yok; eski hâl %17).
 *  - Süper Lig'in en değerlisi ≈ €60–80 M: hedef €45–130 M; büyük liglerin en değerlisinin yarısından az.
 *  - En yüksek haftalık brüt ücretler ≈ €0,4–1,1 M (net €25–30 M sözleşmeler); Süper Lig'in en yükseği ≈ €0,3–0,5 M.
 *  - Büyük kulüplerin yaz transfer harcaması ≈ €100–200 M; Süper Lig'in büyükleri ≈ €30–80 M.
 *  - Gelişme beklentisi yetenek tavanında daralır: 18 yaşındaki en değerli genç, zirvedeki yetişkinlerin 1,5 katını aşmaz.
 */

import { describe, expect, it } from 'vitest';
import { ageOn } from '../core/gameDate';
import type { GameState, Player } from '../model/state';
import { newWorldGame } from '../testkit';
import { askingBreakdown } from '../transfer/market';
import { marketDepth, promiseAt, promiseRoom } from './value';

const M = 1_000_000;

function leaguePlayers(g: GameState, nation: number): Player[] {
  const comp = g.comps.filter((c) => c.nation === nation).sort((a, b) => a.tier - b.tier)[0]!;
  return comp.clubs.flatMap((id) => g.clubs[id]!.squad.map((pid) => g.players[pid]!));
}

describe('A4 — piyasa değeri, maaş ve bütçe kalibrasyonu (altı ülke, başlangıç)', () => {
  const g = newWorldGame('kalibrasyon', 0, [0, 1, 2, 3, 4, 5]);
  const owned = g.players.filter((p) => p.clubId !== null);
  const byValue = [...owned].sort((a, b) => b.value - a.value);

  it('dünyanın en değerlisi €150–250 M; ilk on birbirine yakın', () => {
    expect(byValue[0]!.value).toBeGreaterThanOrEqual(150 * M);
    expect(byValue[0]!.value).toBeLessThanOrEqual(250 * M);
    expect(byValue[9]!.value).toBeGreaterThanOrEqual(byValue[0]!.value * 0.45);
    // Sert tavan yok: ilk on oyuncunun değerleri birbirinden ayrışır.
    expect(new Set(byValue.slice(0, 10).map((p) => p.value)).size).toBeGreaterThanOrEqual(7);
    expect(byValue[0]!.value).toBeLessThan(marketDepth());
  });

  it('genç yıldızın gelişme beklentisi yetenek tavanında daralır', () => {
    const young = byValue.filter((p) => ageOn(p.birth, g.today) <= 19);
    const prime = byValue.filter((p) => { const a = ageOn(p.birth, g.today); return a >= 24 && a <= 28; });
    expect(young[0]!.value).toBeLessThanOrEqual(prime[0]!.value * 1.5);
    expect(promiseRoom(110)).toBe(1);
    expect(promiseRoom(186)).toBe(0);
    // 17 yaşında yetenek 170 olan gencin beklentisi tam beklentinin beşte birinden az.
    expect(promiseAt(17) * promiseRoom(170)).toBeLessThan(promiseAt(17) * 0.25);
  });

  it('Süper Lig değerleri ve ücretleri büyük liglerin altında, gerçekçi aralıkta', () => {
    const tur = leaguePlayers(g, 0);
    const maxTur = Math.max(...tur.map((p) => p.value));
    expect(maxTur).toBeGreaterThanOrEqual(45 * M);
    expect(maxTur).toBeLessThanOrEqual(130 * M);
    const big = [1, 2, 3].map((n) => Math.max(...leaguePlayers(g, n).map((p) => p.value)));
    expect(maxTur).toBeLessThan(Math.max(...big) * 0.5 + 1);
    const wageTur = Math.max(...tur.map((p) => p.contract?.wage ?? 0));
    expect(wageTur).toBeGreaterThanOrEqual(150_000);
    expect(wageTur).toBeLessThanOrEqual(600_000);
  });

  it('dünyanın en yüksek haftalık ücreti €0,4–1,2 M', () => {
    const top = Math.max(...owned.map((p) => p.contract?.wage ?? 0));
    expect(top).toBeGreaterThanOrEqual(400_000);
    expect(top).toBeLessThanOrEqual(1_200_000);
  });

  it("transfer bütçeleri: en büyük kulüp €80–300 M, Süper Lig'in en büyüğü €15–100 M", () => {
    const budgets = [...g.clubs].sort((a, b) => b.fin.transferBudget - a.fin.transferBudget);
    expect(budgets[0]!.fin.transferBudget).toBeGreaterThanOrEqual(80 * M);
    expect(budgets[0]!.fin.transferBudget).toBeLessThanOrEqual(300 * M);
    const tur = budgets.filter((c) => c.nation === 0)[0]!.fin.transferBudget;
    expect(tur).toBeGreaterThanOrEqual(15 * M);
    expect(tur).toBeLessThanOrEqual(100 * M);
  });

  it('istenen bedel tahminden ayrı ve dökümlüdür: çarpanların çarpımı bedeli verir', () => {
    for (const p of byValue.slice(0, 40)) {
      const ask = askingBreakdown(g, p);
      expect(ask.value).toBe(p.value);
      const factor = ask.parts.reduce((x, part) => x * part.factor, 1);
      expect(ask.price).toBeGreaterThan(p.value * factor * 0.97);
      expect(ask.price).toBeLessThan(p.value * factor * 1.03);
      expect(ask.parts[0]!.key).toBe('markup');
    }
  });
});
