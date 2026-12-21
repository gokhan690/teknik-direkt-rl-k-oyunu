/**
 * Uzun kariyer koşuları (V4 kabul testi 3–4): `npm run long`. Normal test ve denge koşusuna girmez.
 *
 * Ortam değişkenleri:
 * - `LONG_WORLD`: `tek` (yalnız Türkiye), `alti` (altı ülke), `havuz` (altı ülke + kıta havuzu), `istanbul`
 *   (kabul senaryosu: tohum "istanbul", kulüp 0, ülkeler 0–5, etkin ülke 0, arka plan yok, light=true). Virgülle
 *   birden çok dünya verilebilir. Varsayılan: `tek`.
 * - `LONG_SEEDS`: virgülle tohumlar. Varsayılan: ayar tohumları (`AYAR`). Son doğrulama `DOGRULAMA` tohumlarıyla yapılır.
 * - `LONG_SEASONS`: sezon sayısı (varsayılan 10).
 * - `LONG_OUT`: sonuç klasörü (varsayılan `long-results`, depoya girmez). Dosya adı `<etiket>-<dünya>-<tohum>-<sezon>.json`.
 * - `LONG_TAG`: sürüm etiketi (varsayılan `v4`).
 *
 * Her koşu sezon sonunda (defter kapanmadan) ölçülür. Rapor: `node scripts/long-report.mjs`.
 * Dosya yalnız kararlı motor arayüzünü kullanır: V3 taban ölçümü aynı dosyanın V3 ağacında koşulmasıyla üretilir.
 */

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { GameState } from '../../src/engine';
import { saveSizeBytes, simulateSeasons } from '../balance/harness';
import { wageBreakdown, type WageGroup, type WageMemo } from './wageBreakdown';
import { lightIntake } from '../../src/engine/transfer/identity';
import { clubLedgerOnDay, clubLedgerSeason, newClubLedgerMemo, type ClubSeason } from './clubLedger';
import { economyOnDay, economySeason, newEconomyDay, newEconomyMemo, type EconomySeason } from './transferEconomy';

export const AYAR = ['v4-ayar-1', 'v4-ayar-2', 'v4-ayar-3'];
export const DOGRULAMA = ['v4-dogrulama-1', 'v4-dogrulama-2', 'v4-dogrulama-3'];

const WORLDS: Record<string, { nations: number[]; active?: number[]; light?: boolean } | undefined> = {
  tek: undefined,
  alti: { nations: [0, 1, 2, 3, 4, 5] },
  havuz: { nations: [0, 1, 2, 3, 4, 5], light: true },
  istanbul: { nations: [0, 1, 2, 3, 4, 5], active: [0], light: true },
};

const worlds = (process.env.LONG_WORLD ?? 'tek').split(',').map((w) => w.trim()).filter(Boolean);
const seasons = Number(process.env.LONG_SEASONS ?? 10);
const out = process.env.LONG_OUT ?? 'long-results';
const tag = process.env.LONG_TAG ?? 'v4';
const seedsOf = (world: string) => (world === 'istanbul' ? ['istanbul'] : (process.env.LONG_SEEDS ?? AYAR.join(',')).split(',').map((s) => s.trim()).filter(Boolean));

const AGE_DAYS = 365.2425;
const CHECKPOINTS = new Set([1, 5, 10, 15, 20, 25, 30]);

const quantile = (sorted: number[], q: number) => (sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))]!);
const mean = (list: number[]) => (list.length === 0 ? 0 : list.reduce((s, v) => s + v, 0) / list.length);
const r3 = (v: number) => Math.round(v * 1000) / 1000;

interface Group {
  key: string;
  clubs: number;
  income: number;
  wages: number;
  ratio: number;
  cash: number;
  debt: number;
  bankrupt: number;
}

function group(key: string, rows: ClubRow[]): Group {
  const income = rows.reduce((s, r) => s + r.income, 0);
  const wages = rows.reduce((s, r) => s + r.wages, 0);
  return {
    key, clubs: rows.length, income, wages, ratio: r3(wages / Math.max(1, income)), cash: rows.reduce((s, r) => s + r.cash, 0),
    debt: rows.reduce((s, r) => s + r.debt, 0), bankrupt: rows.filter((r) => r.bankrupt).length,
  };
}

interface ClubRow {
  id: number;
  nation: string;
  tier: number;
  light: boolean;
  income: number;
  oneOff: number;
  wages: number;
  cash: number;
  debt: number;
  bankrupt: boolean;
  stress: number;
  strength: number;
}

function clubRows(game: GameState): ClubRow[] {
  const top = new Map<number, number[]>();
  for (const p of game.players) {
    if (p.clubId === null) continue;
    const list = top.get(p.clubId) ?? [];
    list.push(p.ca);
    top.set(p.clubId, list);
  }
  return game.clubs.map((club) => {
    const l = club.fin.ledger;
    // Düzenli gelir: bilet, yayın, sponsor, ödül. Tek seferlik: satış ve diğer.
    const income = l[0]! + l[1]! + l[2]! + l[3]!;
    const cas = (top.get(club.id) ?? []).sort((a, b) => b - a).slice(0, 14);
    return {
      id: club.id, nation: game.nations[club.nation]!.code, tier: game.comps[club.comp]?.tier ?? 0,
      light: game.world.light.includes(club.nation), income, oneOff: l[4]! + l[5]!, wages: l[6]!, cash: club.fin.balance,
      debt: club.fin.debt, bankrupt: club.fin.balance < -0.5 * income, stress: club.fin.stress, strength: mean(cas),
    };
  });
}

function measure(game: GameState, sales: { fee: number; value: number }[], academy: Set<number>) {
  const rows = clubRows(game);
  const league = rows.filter((r) => !r.light);
  const light = rows.filter((r) => r.light);
  const nations = [...new Set(rows.map((r) => r.nation))];
  const byIncome = [...league].sort((a, b) => b.income - a.income);
  const q = Math.ceil(byIncome.length / 4);
  const signed = game.players.filter((p) => p.clubId !== null);
  const values = signed.map((p) => p.value).sort((a, b) => a - b);
  const cas = signed.map((p) => p.ca).sort((a, b) => b - a);
  const ages = signed.map((p) => (game.today - p.birth) / AGE_DAYS);
  const wages = signed.filter((p) => p.contract).map((p) => p.contract!.wage);
  let mins = 0;
  let minsU21 = 0;
  let minsAcademy = 0;
  for (const p of signed) {
    const m = p.stats.mins;
    mins += m;
    if ((game.today - p.birth) / AGE_DAYS <= 21) minsU21 += m;
    if (academy.has(p.id)) minsAcademy += m;
  }
  const joined = new Set(game.transfers.history.filter((t) => (t.kind === 'transfer' || t.kind === 'free') && t.to !== null).map((t) => t.player));
  const newWages = signed.filter((p) => joined.has(p.id) && p.contract).map((p) => p.contract!.wage);
  const ratios = sales.filter((s) => s.value > 0).map((s) => s.fee / s.value).sort((a, b) => a - b);
  const lightIds = new Set(game.clubs.filter((c) => game.world.light.includes(c.nation)).map((c) => c.id));
  const euro = game.cups.filter((c) => c.nation < 0 && c.kind >= 2 && c.kind <= 4).map((cup) => {
    // Son sekiz: finalden iki önceki turun eşleşmeleri.
    const quarter = cup.rounds[cup.rounds.length - 3];
    const last8 = quarter ? quarter.ties.flatMap((t) => [t.home, t.away]) : [];
    return {
      kind: cup.kind, winner: cup.winner >= 0 ? game.nations[game.clubs[cup.winner]!.nation]!.code : '',
      last8Light: last8.filter((id) => lightIds.has(id)).length,
      last8: [...new Set(last8.filter((id) => id >= 0).map((id) => game.nations[game.clubs[id]!.nation]!.code))].sort(),
    };
  });
  const comps = game.comps.map((comp) => {
    const g = group(`${game.nations[comp.nation]!.code}-${comp.tier}`, rows.filter((r) => comp.clubs.includes(r.id)));
    return { key: g.key, ratio: g.ratio, cash: g.cash, bankrupt: g.bankrupt };
  });
  return {
    season: game.season,
    all: group('all', rows),
    league: group('league', league),
    light: group('light', light),
    nations: nations.map((code) => group(code, rows.filter((r) => r.nation === code && !r.light))),
    tiers: [1, 2].map((tier) => group(`tier${tier}`, league.filter((r) => r.tier === tier))),
    incomeGroups: [0, 1, 2, 3].map((i) => group(`q${i + 1}`, byIncome.slice(i * q, (i + 1) * q))),
    comps,
    oneOff: rows.reduce((s, r) => s + r.oneOff, 0),
    stress: [0, 1, 2].map((s) => rows.filter((r) => r.stress === s).length),
    worstClubs: league.filter((r) => r.income > 0 && r.wages / r.income > 0.9).length,
    negativeCash: rows.filter((r) => r.cash < 0).length,
    valueMedian: quantile(values, 0.5),
    valueTop1: quantile(values, 0.99),
    sales: { n: ratios.length, median: r3(quantile(ratios, 0.5)), p25: r3(quantile(ratios, 0.25)), p75: r3(quantile(ratios, 0.75)) },
    caMean: r3(mean(cas)),
    caTop100: r3(mean(cas.slice(0, 100))),
    ageMean: r3(mean(ages)),
    ageU21: r3(ages.filter((a) => a <= 21).length / Math.max(1, ages.length)),
    age30: r3(ages.filter((a) => a >= 30).length / Math.max(1, ages.length)),
    wageMean: Math.round(mean(wages)),
    newWageMean: Math.round(mean(newWages)),
    newSignings: newWages.length,
    minsU21: r3(minsU21 / Math.max(1, mins)),
    minsAcademy: r3(minsAcademy / Math.max(1, mins)),
    strengthTop: r3(mean(league.filter((r) => r.tier === 1).map((r) => r.strength))),
    strengthLight: r3(mean(light.map((r) => r.strength))),
    // C8: hafif Avrupa kulüplerinin sezonluk takviyeleri (dışarıdan üretilen + dünyadan gelen) ve kadroya göre fark.
    lightIntake: lightIntake(game).at(-1) ?? null,
    euro,
    players: game.players.length,
    freeAgents: game.players.filter((p) => p.clubId === null).length,
    saveBytes: CHECKPOINTS.has(game.season - 2026 + 1) ? saveSizeBytes(game) : 0,
  };
}

describe.each(worlds)('uzun koşu: %s', (world) => {
  it.each(seedsOf(world))(`%s, ${seasons} sezon`, (seed) => {
    expect(world in WORLDS).toBe(true);
    // `wage`: maaş/gelir ayrıştırması (ülke, kademe, gelir çeyreği; ücret kökeni, yaş, tek seferlik gelir), bkz. wageBreakdown.ts.
    const lines: (ReturnType<typeof measure> & { wage: WageGroup[]; economy: EconomySeason })[] = [];
    // V4.1 / T1: transfer ekonomisi (alımın gelire, kasaya ve net satışa oranı; kimlik türlerinin alım-satım davranışı).
    const economyMemo = newEconomyMemo();
    // V4.1 / EKONOMI: kulüp bazlı sezon defteri (ayrı dosya `<ad>-kulup.json`); simülasyonu değiştirmez.
    const clubMemo = newClubLedgerMemo();
    const clubSeasons: ClubSeason[] = [];
    let economyDay = newEconomyDay();
    let wageMemo: WageMemo | null = null;
    const sales: { fee: number; value: number }[] = [];
    const academy = new Set<number>();
    let seen = 0;
    let seenSeason = -1;
    const run = simulateSeasons(seed, seasons, 0, false, WORLDS[world], {
      onDay: (game) => {
        economyOnDay(game, economyMemo, economyDay);
        clubLedgerOnDay(game, clubMemo);
        const history = game.transfers.history;
        if (game.season !== seenSeason || history.length < seen) {
          seenSeason = game.season;
          seen = 0;
        }
        for (; seen < history.length; seen++) {
          const t = history[seen]!;
          if (t.kind === 'youth') academy.add(t.player);
          if (t.kind !== 'transfer' || t.fee <= 0) continue;
          const p = game.players.find((x) => x.id === t.player);
          if (p) sales.push({ fee: t.fee, value: p.value });
        }
      },
      onSeasonEnd: (game) => {
        const wage = wageBreakdown(game, wageMemo);
        wageMemo = wage.memo;
        const economy = economySeason(game, economyMemo, economyDay);
        clubSeasons.push(...clubLedgerSeason(game, clubMemo));
        economyDay = newEconomyDay();
        lines.push({ ...measure(game, sales, academy), wage: wage.groups, economy });
        sales.length = 0;
      },
    });
    const result = {
      tag, world, seed, seasons, elapsedMs: Math.round(run.elapsedMs), weeks: run.weeks, slowestWeekMs: Math.round(run.slowestWeekMs),
      start: run.start, fired: run.seasons.map((s) => s.userFired), problems: run.seasons.flatMap((s) => s.problems.map((p) => `${s.season}: ${p}`)),
      finalSaveBytes: saveSizeBytes(run.game), lines,
    };
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, `${tag}-${world}-${seed}-${seasons}.json`), JSON.stringify(result));
    writeFileSync(join(out, `${tag}-${world}-${seed}-${seasons}-kulup.json`), JSON.stringify(clubSeasons));
    const last = lines[lines.length - 1]!;
    console.log(`${tag} ${world} ${seed} ${seasons} sezon: maaş/gelir ${last.league.ratio}, iflas ${last.all.bankrupt}, CA ${last.caMean}, kayıt ${(result.finalSaveBytes / 1e6).toFixed(1)} MB, ${Math.round(run.elapsedMs / 1000)} sn`);
    expect(lines.length).toBe(seasons);
    expect(result.problems).toEqual([]);
  });
});
