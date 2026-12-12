/**
 * Bölüm 7 — gelişim dengesi ölçümü: aynı genç oyuncunun bir yıllık (52 hafta) gelişimi, etkenler tek tek değiştirilerek
 * ölçülür: oynama süresi (maç keskinliği), antrenman yoğunluğu, antrenör kalitesi, tesis, yaş, sakatlık (keskinlik
 * kaybı). Yeni mevki çalışması ayrı yürür (`retrainPlayer`: mevki yatkınlığı, özellik gelişimini yavaşlatmaz).
 * Her etkenin yönü doğrulanır, büyüklüğü tabloya yazılır; hiçbir etken tek başına gelişimi belirlemez.
 *
 *   VERI_RAPOR_GELISIM=/tmp/gelisim.md npx vitest run tests/veri/gelisim.test.ts
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/engine/balance';
import { fromYmd } from '../../src/engine/core/gameDate';
import { deriveRng } from '../../src/engine/core/rng';
import { H } from '../../src/engine/model/attrs';
import type { Player } from '../../src/engine/model/state';
import { developPlayer } from '../../src/engine/player/develop';
import { newGame } from '../../src/engine/testkit';

const TODAY = fromYmd(2026, 7, 1);
const SAMPLES = 120;
const TR = BALANCE.training.growth;
const COACH = BALANCE.staff.coachGrowth;

interface Case {
  name: string;
  age: number;
  /** Maç keskinliği (oynama süresinin vekili) haftalara göre. */
  sharp: (week: number) => number;
  facility: number;
  rate: number;
}

const base: Case = { name: 'temel: 19 yaş, düzenli oynuyor, orta tesis/antrenman/antrenör', age: 19, sharp: () => 80, facility: 6, rate: TR[1]! };
const cases: Case[] = [
  base,
  { ...base, name: 'az oynuyor (keskinlik 20)', sharp: () => 20 },
  { ...base, name: '12 hafta sakat (keskinlik 80 → 10, sonra toparlanır)', sharp: (w) => (w < 12 ? 10 : Math.min(80, 10 + (w - 12) * 10)) },
  { ...base, name: 'hafif antrenman', rate: TR[0]! },
  { ...base, name: 'yoğun antrenman', rate: TR[2]! },
  { ...base, name: 'zayıf antrenör ekibi', rate: TR[1]! * (1 - COACH) },
  { ...base, name: 'güçlü antrenör ekibi', rate: TR[1]! * (1 + COACH) },
  { ...base, name: 'zayıf tesis (1)', facility: 1 },
  { ...base, name: 'güçlü tesis (10)', facility: 10 },
  { ...base, name: '23 yaş', age: 23 },
  { ...base, name: '27 yaş', age: 27 },
];

function grow(template: Player, c: Case, sample: number): number {
  const p = JSON.parse(JSON.stringify(template)) as Player;
  p.birth = fromYmd(2026 - c.age, 1, 15);
  p.ca = 90;
  p.pa = 150;
  p.hidden[H.professionalism] = 12;
  const start = p.attrs.reduce((a, b) => a + b, 0);
  const rng = deriveRng('gelisim', 'olcum', sample);
  for (let w = 0; w < 52; w++) {
    p.sharp = c.sharp(w);
    developPlayer(rng, p, TODAY + w * 7, c.facility, { rate: c.rate, team: 0, own: 0 });
  }
  return p.attrs.reduce((a, b) => a + b, 0) - start;
}

describe('bölüm 7 — gelişim dengesi', () => {
  const g = newGame('gelisim');
  const template = g.players.find((p) => p.data === null && p.clubId !== null && p.pos[0]! < 10)!;
  const mean = (c: Case): number => {
    let sum = 0;
    for (let i = 0; i < SAMPLES; i++) sum += grow(template, c, i);
    return sum / SAMPLES;
  };
  const results = cases.map((c) => ({ name: c.name, gain: mean(c) }));
  const at = (i: number): number => results[i]!.gain;

  it('her etkenin yönü doğrudur; hiçbir etken tek başına gelişimi sıfırlamaz ya da ikiye katlamaz', () => {
    const b = at(0);
    expect(b).toBeGreaterThan(0);
    expect(at(1)).toBeLessThan(b); // az oynama
    expect(at(2)).toBeLessThan(b); // sakatlık
    expect(at(3)).toBeLessThan(b);
    expect(at(4)).toBeGreaterThan(b);
    expect(at(5)).toBeLessThan(b);
    expect(at(6)).toBeGreaterThan(b);
    expect(at(7)).toBeLessThan(b);
    expect(at(8)).toBeGreaterThan(b);
    expect(at(9)).toBeLessThan(b);
    expect(at(10)).toBeLessThan(at(9));
    for (const r of results.slice(1, 9)) {
      expect(r.gain / b).toBeGreaterThan(0.5);
      expect(r.gain / b).toBeLessThan(1.6);
    }
    if (process.env.VERI_RAPOR_GELISIM) {
      writeFileSync(process.env.VERI_RAPOR_GELISIM, [
        `52 hafta, ${SAMPLES} örnek, CA 90 / PA 150, profesyonellik 12. Özellik toplamı artışı (×10 ölçek) ve temele oranı.`, '',
        '| Durum | Artış | Temele oran |', '|---|---:|---:|',
        ...results.map((r) => `| ${r.name} | ${r.gain.toFixed(1)} | ${(r.gain / b).toFixed(2)} |`), '',
      ].join('\n'));
    }
  });
});
