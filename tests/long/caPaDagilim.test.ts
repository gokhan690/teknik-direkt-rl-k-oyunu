/**
 * CA/PA dağılım denetimi (V8 / GELISIM8): varsayılan paketle kurulan tam dünyada (altı ülke + kıta havuzu; kadro, rezerv ve U19 dahil)
 * yaş grubu × mevki grubu başına CA, PA, gelişim alanı (PA − CA), CA = PA ve PA − CA < 3 oranları. Sentetik kalibrasyon senaryosu:
 * yerel katman uygulanınca CA'yı yükselten/düşüren (gerçek pilota benzer: çoğu düşüş, azı yükseliş) bir katman, mevcut kuralla
 * eski V7 kuralıyla (CA ≤ PA sınırı, PA sabit) ve motorun V8 B kuralıyla (`potentialPlan`: ≥24 yaşta PA sabit; ≤23 yaşta yalnız güçlü
 * kanıtla sınırlı PA artışı, zayıf kanıtta gelişim alanının bir kısmı korunur) karşılaştırılır. Kullanıcının reddettiği "PA, CA artışı kadar
 * kayar" (A) kuralı artık hesaplanmaz. Gerçek veri ya da ad yoktur.
 *
 *   LONG_OUT=<klasör> npx vitest run --config vitest.long.config.ts tests/long/caPaDagilim.test.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGame } from '../../src/engine';
import type { Player } from '../../src/engine/model/state';
import { ageOn } from '../../src/engine/core/gameDate';
import { calibratePlayer, playerKey, type LocalCalibration } from '../../src/engine/datapack/localCalibration';
import { bestPosition } from '../../src/engine/player/rating';
import { P, POS_WEIGHTS } from '../../src/engine/model/attrs';

const out = process.env.LONG_OUT ?? 'long-results';
const AGES: [string, number, number][] = [['≤18', 0, 18], ['19-20', 19, 20], ['21-23', 21, 23], ['24-26', 24, 26], ['27-29', 27, 29], ['30+', 30, 99]];
const GROUPS = ['GK', 'DC', 'Bek', 'OS', 'Kanat/AMC', 'FW'];
const groupOf = (pos: number): number => (pos === P.GK ? 0 : pos === P.DC ? 1 : [P.DL, P.DR, P.WBL, P.WBR].includes(pos as never) ? 2 : [P.DM, P.MC, P.ML, P.MR].includes(pos as never) ? 3 : pos === P.ST ? 5 : 4);

interface Row { age: number; group: number; ca: number; pa: number }
const med = (v: number[]) => { const s = [...v].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)]! : NaN; };
const mean = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN);
const f1 = (x: number) => (Number.isNaN(x) ? '-' : x.toFixed(1));
const pc = (x: number) => (Number.isNaN(x) ? '-' : `${(100 * x).toFixed(0)}%`);

function cell(rows: Row[]): string {
  if (rows.length === 0) return '-';
  const gap = rows.map((r) => r.pa - r.ca);
  return `n${rows.length} CA${f1(mean(rows.map((r) => r.ca)))} PA${f1(mean(rows.map((r) => r.pa)))} aç${f1(mean(gap))}/${f1(med(gap))} =${pc(gap.filter((g) => g < 1).length / rows.length)} <3:${pc(gap.filter((g) => g < 3).length / rows.length)}`;
}

function table(title: string, rows: Row[]): string {
  const lines = [`### ${title}`, '', '| yaş | tümü | ' + GROUPS.join(' | ') + ' |', '|---|---|' + GROUPS.map(() => '---').join('|') + '|'];
  for (const [label, lo, hi] of AGES) {
    const inAge = rows.filter((r) => r.age >= lo && r.age <= hi);
    lines.push(`| ${label} | ${cell(inAge)} | ` + GROUPS.map((_, g) => cell(inAge.filter((r) => r.group === g))).join(' | ') + ' |');
  }
  lines.push('', '(n adet; CA/PA ortalama; aç = PA−CA ortalama/medyan; "=" PA−CA<1 oranı; "<3" PA−CA<3 oranı)', '');
  return lines.join('\n');
}

describe('CA/PA dağılımı', () => {
  it('tam dünya: yaş × mevki tablosu ve sentetik kalibrasyon önce/sonra', () => {
    const game = createGame({ seed: 'dagilim-1', managerName: 'T', clubId: 0, nations: [0, 1, 2, 3, 4, 5], light: true });
    const all: Player[] = [...game.players];
    for (const c of game.clubs) all.push(...c.u19, ...c.reserve);
    const rowOf = (p: Player, ca = p.ca, pa = p.pa): Row => ({ age: ageOn(p.birth, game.today), group: groupOf(bestPosition(p.attrs, p.pos)), ca, pa });
    const before = all.map((p) => rowOf(p));

    // Sentetik katman: adlı oyuncuların ~%20'si yükselir (+2..+10), ~%65'i düşer (−1..−8), kalanı değişmez (gerçek pilota benzer yön dağılımı).
    const players = new Map<string, number[]>();
    const keyOf = new Map<Player, string>();
    for (const p of all) {
      if (!p.data) continue;
      const key = playerKey(p.data.key);
      let h = 2166136261;
      for (let i = 0; i < p.data.key.length; i++) h = Math.imul(h ^ p.data.key.charCodeAt(i), 16777619) >>> 0;
      const u = (h % 1000) / 1000;
      const d = u < 0.2 ? 2 + Math.floor(u * 40) : u < 0.85 ? -(1 + Math.floor((u - 0.2) * 10.7)) : 0;
      if (d === 0) continue;
      const pos = bestPosition(p.attrs, p.pos);
      const w = POS_WEIGHTS[pos]!;
      const flat: number[] = [];
      for (let i = 0; i < w.length; i++) if (w[i]! > 0) flat.push(i, Math.max(10, Math.min(200, p.attrs[i]! + d)));
      players.set(key, flat);
      keyOf.set(p, key);
    }
    const cal = { kip: 'temmuz-2026', digest: 'sentetik', players, squad: null, adjust: null, moves: null, counts: { players: players.size, attrs: 0, squad: 0, skipped: 0, adjustPaIgnored: 0, moves: 0, movesSkipped: 0, movesIgnoredCurrent: 0 } } as unknown as LocalCalibration;

    const current: Row[] = [];
    const proposed: Row[] = [];
    for (const p of all) {
      const key = keyOf.get(p);
      if (!key) { current.push(rowOf(p)); proposed.push(rowOf(p)); continue; }
      const a = { ...p, attrs: p.attrs.slice() } as Player;
      calibratePlayer(a, p.data!.key, cal);
      current.push(rowOf(p, a.ca, a.pa));
      // V8 B kuralı: motorun kendi yolu (`calibratePlayer` + bugünün tarihi → `potentialPlan`). Tarihsiz çağrı (yukarıdaki) eski V7 kuralıdır.
      const b = { ...p, attrs: p.attrs.slice() } as Player;
      calibratePlayer(b, p.data!.key, cal, game.today);
      proposed.push(rowOf(p, b.ca, b.pa));
      expect(b.ca, 'CA ≤ PA').toBeLessThanOrEqual(b.pa);
      expect(b.pa, 'PA düşmez').toBeGreaterThanOrEqual(p.pa);
    }
    // Yalnız katmanı CA'yı YÜKSELTEN oyuncular: PA'ya yapışma (PA − CA < 1) oranı yaş grubuna göre, üç durumda.
    const up = all.map((_p, i) => (current[i]!.ca !== before[i]!.ca || proposed[i]!.ca > before[i]!.ca ? i : -1)).filter((i) => i >= 0 && proposed[i]!.ca > before[i]!.ca);
    const upLines = ['### Katmanın CA\'yı yükselttiği oyuncular: PA\'ya yapışma (PA−CA<1) ve ortalama gelişim alanı', '', '| yaş | n | önce yapışma / alan | eski kural (V7) | B kuralı (V8) |', '|---|---|---|---|---|'];
    for (const [label, lo, hi] of AGES) {
      const idx = up.filter((i) => before[i]!.age >= lo && before[i]!.age <= hi);
      const f = (rows: Row[]) => { const r = idx.map((i) => rows[i]!); return `${pc(r.filter((x) => x.pa - x.ca < 1).length / Math.max(1, r.length))} / ${f1(mean(r.map((x) => x.pa - x.ca)))}`; };
      upLines.push(`| ${label} | ${idx.length} | ${f(before)} | ${f(current)} | ${f(proposed)} |`);
    }
    const md = [
      `# CA/PA dağılımı (tam dünya, sentetik katman; ${all.length} oyuncu, ${players.size} katmanlı)`, '',
      table('Önce: kalibrasyonsuz paket dünyası', before),
      table('Sonra (eski V7 kuralı: CA ≤ PA sınırı, PA sabit)', current),
      table('Sonra (V8 B kuralı: motorun uyguladığı)', proposed),
      upLines.join('\n'),
    ].join('\n');
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'ca-pa-dagilim.md'), md);
    console.log(md);
    expect(all.length).toBeGreaterThan(5000);
  }, 600000);
});
