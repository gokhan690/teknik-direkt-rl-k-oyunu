/**
 * Ücret ve değer denetimi, uzun koşu (V4.1 / W1): `LONG_AUDIT=1 npm run long -- tests/long/valueAudit.test.ts`.
 * Dünya `LONG_WORLD` (tek, alti, havuz; varsayılan havuz), tohum `LONG_SEEDS` (varsayılan ilk ayar tohumu), sezon
 * `LONG_SEASONS` (varsayılan 10). Oyun başında ve 5. ve 10. sezon sonunda (defter kapanmadan): lig ücret yapısı
 * (sözleşmelerin yıllık karşılığı / beklenen gelir ve defterdeki ücret gideri / düzenli gelir), en değerli 100 oyuncunun
 * kural sayıları, ilk 100 ve ilk 1000 oyuncunun değer/ücret/açılış talebi medyanları ve 10. sezonda kayıt boyutu.
 * Sonuç `LONG_OUT` klasörüne `deger-<dünya>-<tohum>-<sezon>.json` olarak yazılır; `DEGER_RAPOR` verilirse markdown.
 * `LONG_AUDIT` yoksa atlanır (normal uzun koşuya ek yük getirmez).
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createGame, type GameState } from '../../src/engine';
import { saveSizeBytes, simulateSeasons } from '../balance/harness';
import { clubIncome } from '../../src/engine/transfer/wages';
import { ageOn } from '../../src/engine/core/gameDate';
import { groupOf } from '../../src/engine/player/groups';
import { shownOverall } from '../../src/engine/player/scale';
import { marketContext, valueParts } from '../../src/engine/player/value';
import { auditTable, countsLine, leagueTable, mediansTable, valueAudit, wageLeagues, type LeagueWage, type ValueAudit } from '../veri/ucretDeger';

const WORLDS: Record<string, { nations: number[]; light?: boolean } | undefined> = {
  tek: undefined,
  alti: { nations: [0, 1, 2, 3, 4, 5] },
  havuz: { nations: [0, 1, 2, 3, 4, 5], light: true },
};

const world = process.env.LONG_WORLD ?? 'havuz';
const seed = (process.env.LONG_SEEDS ?? 'v4-ayar-1').split(',')[0]!.trim();
const seasons = Number(process.env.LONG_SEASONS ?? 10);
const out = process.env.LONG_OUT ?? 'long-results';
const CHECK = new Set([5, 10, 15, 20, 25, 30]);

/** Defterdeki ücret gideri / düzenli gelir (bilet + yayın + sponsor + ödül), lig başına. */
function ledgerRatios(game: GameState): { key: string; ratio: number }[] {
  return game.comps.map((comp) => {
    let income = 0;
    let wages = 0;
    for (const id of comp.clubs) {
      const l = game.clubs[id]!.fin.ledger;
      income += l[0]! + l[1]! + l[2]! + l[3]!;
      wages += l[6]!;
    }
    return { key: `${game.nations[comp.nation]!.code}-${comp.tier}`, ratio: Math.round((wages / Math.max(1, income)) * 1000) / 1000 };
  });
}

interface Point {
  label: string;
  season: number;
  leagues: LeagueWage[];
  ledger: { key: string; ratio: number }[] | null;
  audit: ValueAudit;
  saveBytes: number;
  /** V8: yaş bandı × mevki grubu değer dağılımı (kulüplü oyuncular; medyan, %10, %90, sayı; M€ değil ham değer). */
  dagilim?: AgeGroupCell[];
  /** V4.1 (W1) alanlarının kayda katkısı: alanlar çıkarılınca kayıt boyutunun azalışı (bayt). */
  w1Bytes: FieldBytes | null;
}

/**
 * Alanlar geçici çıkarılınca kayıt boyutunun azalışı (bayt): sakatlık geçmişi, değer kaydı, dünya düzeyindeki alanlar
 * (kapsam emsalleri, değer kaydının günü ve o günün emsalleri, sakatlık kaydının sezonu), toplam.
 */
interface FieldBytes {
  inj: number;
  vh: number;
  heat: number;
  total: number;
}

const HEAT = ['heatComp', 'heatCompN', 'heatNat', 'heatNatN', 'vhHeat', 'vhDay', 'injSeason'] as const;

function withoutFields(game: GameState, fields: { inj?: boolean; vh?: boolean; heat?: boolean }): number {
  const keep = game.players.map((p) => [p.inj, p.vh] as const);
  const t = game.transfers;
  const heat = HEAT.map((k) => t[k]);
  for (const p of game.players) {
    if (fields.inj) delete p.inj;
    if (fields.vh) delete p.vh;
  }
  if (fields.heat) for (const k of HEAT) delete t[k];
  const size = saveSizeBytes(game);
  game.players.forEach((p, i) => {
    const [inj, vh] = keep[i]!;
    if (inj) p.inj = inj;
    if (vh) p.vh = vh;
  });
  const slot = t as unknown as Record<string, unknown>;
  HEAT.forEach((k, i) => {
    if (heat[i] !== undefined) slot[k] = heat[i];
  });
  return size;
}

function w1FieldBytes(game: GameState): FieldBytes {
  const full = saveSizeBytes(game);
  return {
    inj: full - withoutFields(game, { inj: true }),
    vh: full - withoutFields(game, { vh: true }),
    heat: full - withoutFields(game, { heat: true }),
    total: full - withoutFields(game, { inj: true, vh: true, heat: true }),
  };
}

/** V8: yaş bandı × mevki grubu hücresi (CA 100–150 bandı: gruplar arası kıyas aynı güç düzeyinde yapılır). */
interface AgeGroupCell {
  group: number;
  from: number;
  to: number;
  n: number;
  median: number;
  p10: number;
  p90: number;
}

const AGE_BANDS: [number, number][] = [[16, 20], [20, 22], [22, 25], [25, 28], [28, 31], [31, 34], [34, 40]];

function ageGroupTable(game: GameState): AgeGroupCell[] {
  const cells: AgeGroupCell[] = [];
  for (let group = 0; group < 6; group++) {
    for (const [from, to] of AGE_BANDS) {
      const v: number[] = [];
      for (const p of game.players) {
        if (p.clubId === null || p.value <= 0 || p.ca < 100 || p.ca > 150 || groupOf(p) !== group) continue;
        const age = ageOn(p.birth, game.today);
        if (age >= from && age < to) v.push(p.value);
      }
      v.sort((a, b) => a - b);
      const at = (q: number) => v[Math.min(v.length - 1, Math.floor(q * v.length))]!;
      cells.push({ group, from, to, n: v.length, median: v.length ? at(0.5) : 0, p10: v.length ? at(0.1) : 0, p90: v.length ? at(0.9) : 0 });
    }
  }
  return cells;
}

/** Bonservisli transfer: alıcı/satıcı geliri, işlem anındaki değer, sezon sonundaki değer payları (1000·ln). */
interface FeeRow {
  season: number;
  fee: number;
  value: number;
  age: number;
  ovr: number;
  from: string;
  to: string;
  buyerIncome: number;
  maxIncome: number;
  parts: number[];
}

function leagueKey(game: GameState, clubId: number | null): string {
  if (clubId === null || clubId < 0) return '-';
  const c = game.clubs[clubId]!;
  const comp = game.comps[c.comp];
  return comp ? `${game.nations[c.nation]!.code}-${comp.tier}` : `${game.nations[c.nation]!.code}-x`;
}

/** Sezonun bonservisli transferleri (transfer geçmişi sezon devrinde boşalır; sezon sonunda okunur). */
function seasonFees(game: GameState): FeeRow[] {
  const ctx = marketContext(game);
  let maxIncome = 0;
  for (const c of game.clubs) maxIncome = Math.max(maxIncome, clubIncome(game, c));
  const out: FeeRow[] = [];
  for (const t of game.transfers.history) {
    if (t.fee <= 0 || t.to === null || t.to < 0) continue;
    const p = game.players.find((x) => x.id === t.player);
    const deal = p?.deals.find((d) => d.day === t.day && d.to === t.to);
    out.push({
      season: game.season, fee: t.fee, value: deal?.value ?? 0, age: p ? ageOn(p.birth, t.day) : 0, ovr: p ? shownOverall(p.ca) : 0,
      from: leagueKey(game, t.from), to: leagueKey(game, t.to), buyerIncome: clubIncome(game, game.clubs[t.to]!), maxIncome,
      parts: p ? valueParts(p, game.today, ctx).parts : [],
    });
  }
  return out.sort((a, b) => b.fee - a.fee).slice(0, 10);
}

describe.skipIf(!process.env.LONG_AUDIT)('ücret ve değer denetimi (uzun koşu)', () => {
  it(`${world} ${seed} ${seasons} sezon`, () => {
    expect(world in WORLDS).toBe(true);
    const points: Point[] = [];
    const start = createGame({ seed, managerName: 'Denge Testi', clubId: 0, ...WORLDS[world] });
    points.push({ label: 'başlangıç', season: start.season, leagues: wageLeagues(start), ledger: null, audit: valueAudit(start), saveBytes: 0, w1Bytes: null, dagilim: ageGroupTable(start) });
    let n = 0;
    const fees: FeeRow[] = [];
    simulateSeasons(seed, seasons, 0, false, WORLDS[world], {
      onSeasonEnd: (game) => {
        n++;
        fees.push(...seasonFees(game));
        if (!CHECK.has(n)) return;
        points.push({
          label: `${n}. sezon sonu`, season: game.season, leagues: wageLeagues(game), ledger: ledgerRatios(game), audit: valueAudit(game),
          saveBytes: n === 10 ? saveSizeBytes(game) : 0, dagilim: ageGroupTable(game),
          w1Bytes: n === 10 ? w1FieldBytes(game) : null,
        });
      },
    });
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, `deger-${world}-${seed}-${seasons}.json`), JSON.stringify({ world, seed, seasons, points, fees }));
    if (process.env.DEGER_RAPOR) {
      const parts = [`# Ücret ve değer denetimi — ${world}, ${seed}, ${seasons} sezon`, ''];
      parts.push(mediansTable(points.map((p) => ({ label: p.label, audit: p.audit }))), '');
      for (const p of points) {
        parts.push(`## ${p.label} (${p.season})`, '', `Kural sayıları (ilk 100): ${countsLine(p.audit)}`, '');
        if (p.ledger) parts.push(`Defter ücret/gelir: ${p.ledger.map((l) => `${l.key} %${(l.ratio * 100).toFixed(1)}`).join(' · ')}`, '');
        const w = p.w1Bytes;
        if (p.saveBytes > 0 && w) {
          const mib = (b: number) => (b / 1048576).toFixed(3);
          parts.push(`Kayıt boyutu: ${(p.saveBytes / 1048576).toFixed(2)} MiB (V4.1 alanları ${mib(w.total)} MiB: değer kaydı ${mib(w.vh)}, sakatlık ${mib(w.inj)}, kapsam emsalleri ve kayıt günü ${mib(w.heat)})`, '');
        }
        parts.push(leagueTable(p.leagues), '', auditTable(p.audit), '');
        if (p.dagilim) {
          const mm = (v: number) => (v / 1e6).toFixed(2);
          parts.push('Değer dağılımı (CA 100–150; medyan [%10–%90] M€, n):', '', `| Mevki \\ yaş | ${AGE_BANDS.map(([a, b]) => `${a}–${b - 1}`).join(' | ')} |`, `|---|${AGE_BANDS.map(() => '---').join('|')}|`);
          for (let g = 0; g < 6; g++) {
            const row = p.dagilim.filter((c) => c.group === g).map((c) => (c.n >= 8 ? `${mm(c.median)} [${mm(c.p10)}–${mm(c.p90)}] n${c.n}` : '–'));
            parts.push(`| ${['GK', 'CB', 'FB', 'CM', 'W', 'ST'][g]} | ${row.join(' | ')} |`);
          }
          parts.push('');
        }
      }
      const top = [...fees].sort((a, b) => b.fee - a.fee).slice(0, 10);
      const m = (v: number) => `${(v / 1e6).toFixed(1)} M`;
      parts.push('## En yüksek 10 bonservis (10 sezon)', '', '| Sezon | Bonservis | İşlemdeki değer | Yaş | Genel | Satıcı → alıcı | Alıcı geliri | En zengin gelir |', '|---|---|---|---|---|---|---|---|');
      for (const f of top) parts.push(`| ${f.season} | ${m(f.fee)} | ${m(f.value)} | ${f.age} | ${f.ovr} | ${f.from} → ${f.to} | ${m(f.buyerIncome)} | ${m(f.maxIncome)} |`);
      parts.push('');
      writeFileSync(process.env.DEGER_RAPOR, parts.join('\n'));
    }
    expect(points.length).toBeGreaterThan(1);
  });
});
