/**
 * Kısa dinlenme ve yolculuğun sakatlık riskine doğrudan etkisi (V4.1 / D9.4a). Çarpanın değerleri birim olarak, etkisi
 * kontrollü ölçümle sınanır: aynı dünya, aynı kadrolar, aynı maçlar ve aynı maç rastgeleliği; yalnızca çarpan açık /
 * kapalı (mekanizmanın kendi etkisi) ya da oyuncuların son maçından bu yana geçen gün (2 / 7) değişir. Sonuç
 * tohumlar üzerinden toplanır; yön ve büyüklük sınanır.
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { expectedIncome } from '../finance/finance';
import type { Club, Fixture, GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { createGame } from '../sim/newGame';
import { simulateFixture } from '../sim/matchday';
import { quickFixture } from '../sim/quick';
import { fixtureIsActive } from './cup';
import { restRisk } from './restRisk';

const R = BALANCE.rest;
/** Ölçüm için çarpanı geçici olarak kapatılabilen görünüm (değerler `finally` içinde geri yazılır). */
const SHORT = R.injShort as unknown as number[];

describe('kısa dinlenmenin sakatlık çarpanı', () => {
  const g = createGame({ seed: 'dinlenme-birim', managerName: 'Test Menajer', clubId: 0 });
  const league = g.fixtures.find((f) => f.cup < 0 && f.home >= 0)!;
  const club = league.away;

  it('son maçtan 1–4 gün sonra injShort payı; daha uzun arada, hiç maç yokken ve aynı günde etkisiz', () => {
    const day = league.day + 30;
    expect(restRisk(g, club, { played: 0 }, day)).toBe(1);
    expect(restRisk(g, club, { played: day }, day)).toBe(1);
    expect(restRisk(g, club, { played: day - R.injShort.length - 1 }, day)).toBe(1);
    // Kulübün o gün maçı yoksa yolculuk payı yoktur: yalnızca kısa dinlenme.
    for (let gap = 1; gap <= R.injShort.length; gap++) {
      const free = day - gap;
      if (g.fixtures.some((f) => f.day === free && (f.home === club || f.away === club))) continue;
      expect(restRisk(g, club, { played: free }, day)).toBeCloseTo(1 + R.injShort[gap - 1]!, 10);
    }
    // Katsayılar azalan sırada: dinlenme kısaldıkça risk artar.
    for (let i = 1; i < R.injShort.length; i++) expect(R.injShort[i]!).toBeLessThanOrEqual(R.injShort[i - 1]!);
  });

  it('son maç deplasmandaysa yolculuk sınıfının payı eklenir; iç sahada eklenmez', () => {
    const away = restRisk(g, league.away, { played: league.day }, league.day + 2);
    const home = restRisk(g, league.home, { played: league.day }, league.day + 2);
    expect(home).toBeCloseTo(1 + R.injShort[1]! + R.injTravel[0]!, 10);
    // Lig deplasmanı ülke içidir (sınıf 1).
    expect(away).toBeCloseTo(1 + R.injShort[1]! + R.injTravel[1]!, 10);
  });
});

interface Sample {
  injuries: number;
  players: number;
}

/**
 * Bir tohumun ölçümü: ilk lig maç gününün kullanıcısız maçları, verilen koşulda (`gap`: oyuncuların son maçından bu
 * yana gün; `on`: çarpan açık mı) oynanır. Dünya her koşulda aynı kayıttan açılır; maç rastgeleliği fikstüre bağlıdır.
 */
function measure(base: string, gap: number, on: boolean, quick: boolean): Sample {
  const g: GameState = deserializeGame(JSON.parse(base));
  const user = g.user.clubId;
  const fixtures = g.fixtures.filter((f) => f.cup < 0 && f.home >= 0 && f.home !== user && f.away !== user);
  const day = fixtures[0]!.day;
  const today = fixtures.filter((f) => f.day === day && fixtureIsActive(g, f) !== quick).slice(0, 8);
  g.today = day;
  const clubs = new Set<number>(today.flatMap((f: Fixture) => [f.home, f.away]));
  for (const p of g.players) if (p.clubId !== null && clubs.has(p.clubId)) p.played = day - gap;
  const saved = [...SHORT];
  if (!on) SHORT.fill(0);
  const before = new Set(g.players.filter((p) => p.injury !== null).map((p) => p.id));
  try {
    for (const f of today) {
      if (quick) quickFixture(g, f, (c: Club) => expectedIncome(g, c));
      else simulateFixture(g, f, (c: Club) => expectedIncome(g, c));
    }
  } finally {
    saved.forEach((v, i) => (SHORT[i] = v));
  }
  let injuries = 0;
  let players = 0;
  for (const p of g.players) {
    if (p.clubId === null || !clubs.has(p.clubId)) continue;
    players++;
    if (p.injury !== null && !before.has(p.id)) injuries++;
  }
  return { injuries, players };
}

describe('kontrollü ölçüm: kısa dinlenme sakatlığı artırır (tohumlar üzerinden toplanmış)', () => {
  // 48 tohum (aynı dizinin devamı; seçme yok, eşikler aynı): 8 tohumda ≈40 sakatlıkla "dinlenmiş kadro" kıyası gürültüdeydi. Tam motorda
  // kısa / çarpansız / dinlenmiş: 8 tohumda 43 / 31 / 42, 48 tohumda 297 / 244 / 241 (şema v22 sürümü: 45 / 37 / 38 ve 278 / 232 / 236).
  const seeds = Array.from({ length: 48 }, (_, i) => `dinlenme-${i + 1}`);
  // Türkiye ligi tam motorla, öbür ülkeler (kupa rakibi) hızlı sonuçla oynar.
  const bases = seeds.map((seed) => JSON.stringify(serializeGame(createGame({ seed, managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] }))));

  for (const quick of [false, true]) {
    it(`${quick ? 'hızlı sonuç' : 'tam maç motoru'}: aynı kadro 2 gün dinlenmeyle, çarpan açık / kapalı ve 7 gün dinlenmeyle`, () => {
      const sum = (gap: number, on: boolean) =>
        bases.map((b) => measure(b, gap, on, quick)).reduce((a, s) => ({ injuries: a.injuries + s.injuries, players: a.players + s.players }), { injuries: 0, players: 0 });
      const shortOn = sum(2, true);
      const shortOff = sum(2, false);
      const rested = sum(7, true);
      expect(shortOn.players).toBe(shortOff.players);
      expect(shortOff.injuries).toBeGreaterThan(0);
      // Mekanizmanın kendi etkisi: aynı maç, aynı rastgelelik; yalnızca çarpan. Yön artış, büyüklük katsayı ölçeğinde.
      expect(shortOn.injuries).toBeGreaterThan(shortOff.injuries);
      const lift = shortOn.injuries / shortOff.injuries;
      expect(lift).toBeGreaterThan(1.05);
      expect(lift).toBeLessThan(1.8);
      // Dinlenmiş kadroyla (7 gün: çarpan 1) kısa dinlenmeli kadro kıyası da aynı yönde.
      expect(shortOn.injuries).toBeGreaterThan(rested.injuries);
    }, 600_000);
  }
});
