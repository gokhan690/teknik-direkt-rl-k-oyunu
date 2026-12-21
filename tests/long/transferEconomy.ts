/**
 * Uzun koşuda transfer ekonomisi ölçümü (V4.1 / T1): bonservisli alımların alıcının gelirine, kasasına, maaş odasına ve son
 * üç sezonun net satışına oranı; kimlik türüne göre (geliştir-sat, yıldız, yerli, düşük bütçe; ayrıca mali kriz ve altyapı
 * kulübü) alım ve satış davranışı; hafif kıta kulüplerinin takviye kökeni. Yalnız ölçer, durumu değiştirmez.
 */

import type { GameState } from '../../src/engine';
import { ageOn } from '../../src/engine/core/gameDate';
import { expectedIncome, wageBill } from '../../src/engine/finance/finance';
import { L } from '../../src/engine/finance/ledger';

/** Kimlik sınıfları: 0 geliştir-sat, 1 yıldız, 2 yerli, 3 düşük bütçe; ayrıca 4 kriz (stres > 0), 5 altyapı (güven ≥ 4). */
export const CLASS_NAMES = ['develop', 'star', 'domestic', 'frugal', 'crisis', 'academy'] as const;

export interface EconomyMemo {
  seen: number;
  season: number;
  /** Kulüp başına tamamlanmış sezonların [satış, alım] toplamı, en yeni başta. */
  trade: Map<number, number[]>;
}

export interface Signing {
  season: number;
  buyer: number;
  ident: number;
  youth: number;
  stress: number;
  light: boolean;
  fee: number;
  age: number;
  income: number;
  cash: number;
  budget: number;
  wageRoom: number;
  net3: number;
  from: number | null;
}

interface ClassLine {
  clubs: number;
  income: number;
  bought: number;
  boughtFee: number;
  boughtU23: number;
  boughtAge: number;
  sold: number;
  soldFee: number;
  soldAge: number;
  resale: number;
  resaleN: number;
}

function emptyLine(): ClassLine {
  return { clubs: 0, income: 0, bought: 0, boughtFee: 0, boughtU23: 0, boughtAge: 0, sold: 0, soldFee: 0, soldAge: 0, resale: 0, resaleN: 0 };
}

export function newEconomyMemo(): EconomyMemo {
  return { seen: 0, season: -1, trade: new Map() };
}

function net3(game: GameState, memo: EconomyMemo, clubId: number): number {
  const club = game.clubs[clubId]!;
  const rows = memo.trade.get(clubId) ?? [];
  let net = club.fin.ledger[L.sales]! - club.fin.ledger[L.purchases]!;
  for (let i = 0; i + 1 < rows.length && i < 6; i += 2) net += rows[i]! - rows[i + 1]!;
  return net;
}

function classesOf(game: GameState, clubId: number): number[] {
  const club = game.clubs[clubId]!;
  const out = [club.ident.transfer];
  if (club.fin.stress > 0) out.push(4);
  if (club.ident.youth >= 4) out.push(5);
  return out;
}

export interface EconomyDay {
  signings: Signing[];
  lines: ClassLine[];
  lightLeague: { inFee: number; inFeeN: number; inFree: number; outFee: number; outFeeN: number; outFree: number };
  /** Hafif kulüplerin kadro giriş ve çıkışları, işlem türüne göre (dünya dışı alım `from` boş bonservisli kayıttır). */
  lightIn: Record<string, number>;
  lightOut: Record<string, number>;
}

export function newEconomyDay(): EconomyDay {
  return {
    signings: [], lines: CLASS_NAMES.map(emptyLine),
    lightLeague: { inFee: 0, inFeeN: 0, inFree: 0, outFee: 0, outFeeN: 0, outFree: 0 }, lightIn: {}, lightOut: {},
  };
}

/** Günlük: yeni transfer kayıtlarını işler (her kayıt bir kez). */
export function economyOnDay(game: GameState, memo: EconomyMemo, acc: EconomyDay): void {
  const history = game.transfers.history;
  if (game.season !== memo.season || history.length < memo.seen) {
    memo.season = game.season;
    memo.seen = 0;
  }
  const light = new Set(game.world.light);
  for (; memo.seen < history.length; memo.seen++) {
    const t = history[memo.seen]!;
    if (t.to !== null && light.has(game.clubs[t.to]!.nation)) {
      const key = `${t.kind}${t.from === null ? '-dis' : ''}${t.fee > 0 ? '-bedelli' : ''}`;
      acc.lightIn[key] = (acc.lightIn[key] ?? 0) + 1;
    }
    if (t.from !== null && light.has(game.clubs[t.from]!.nation)) {
      const key = `${t.kind}${t.fee > 0 ? '-bedelli' : ''}`;
      acc.lightOut[key] = (acc.lightOut[key] ?? 0) + 1;
    }
    if (t.kind !== 'transfer' && t.kind !== 'free') continue;
    const p = game.players.find((x) => x.id === t.player);
    if (!p) continue;
    const age = ageOn(p.birth, t.day);
    const toLight = t.to !== null && light.has(game.clubs[t.to]!.nation);
    const fromLight = t.from !== null && light.has(game.clubs[t.from]!.nation);
    if (toLight && t.from !== null && !fromLight) {
      if (t.fee > 0) {
        acc.lightLeague.inFee += t.fee;
        acc.lightLeague.inFeeN++;
      } else acc.lightLeague.inFree++;
    }
    if (fromLight && t.to !== null && !toLight) {
      if (t.fee > 0) {
        acc.lightLeague.outFee += t.fee;
        acc.lightLeague.outFeeN++;
      } else acc.lightLeague.outFree++;
    }
    if (t.kind !== 'transfer' || t.fee <= 0) continue;
    if (t.to !== null && t.to !== game.user.clubId) {
      const club = game.clubs[t.to]!;
      acc.signings.push({
        season: game.season, buyer: club.id, ident: club.ident.transfer, youth: club.ident.youth, stress: club.fin.stress, light: light.has(club.nation),
        fee: t.fee, age, income: expectedIncome(game, club), cash: club.fin.balance, budget: club.fin.transferBudget,
        wageRoom: club.fin.wageBudget - wageBill(game, club), net3: net3(game, memo, club.id), from: t.from,
      });
      for (const k of classesOf(game, club.id)) {
        const line = acc.lines[k]!;
        line.bought++;
        line.boughtFee += t.fee;
        line.boughtAge += age;
        if (age < 23) line.boughtU23++;
      }
    }
    if (t.from !== null && t.from !== game.user.clubId) {
      // Satış kârı: satıcının bu oyuncuya ödediği son bedel (oyuncunun işlem kaydından).
      let paid = -1;
      for (let i = p.deals.length - 2; i >= 0; i--) {
        const d = p.deals[i]!;
        if (d.to === t.from) {
          paid = d.kind === 'transfer' ? d.fee : d.kind === 'youth' || d.kind === 'free' ? 0 : -1;
          break;
        }
      }
      for (const k of classesOf(game, t.from)) {
        const line = acc.lines[k]!;
        line.sold++;
        line.soldFee += t.fee;
        line.soldAge += age;
        if (paid >= 0) {
          line.resale += t.fee - paid;
          line.resaleN++;
        }
      }
    }
  }
}

export interface EconomySeason {
  season: number;
  classes: (ClassLine & { name: string; feeShare: number; netShare: number; u23Share: number; meanAge: number; soldMeanAge: number; resaleMean: number })[];
  top: Signing[];
  feeSignings: number;
  maxFeeToIncome: number;
  lightLeague: EconomyDay['lightLeague'];
  lightIn: Record<string, number>;
  lightOut: Record<string, number>;
}

/** Sezon sonu: sınıf toplamları, en büyük alımlar; kulübün sezon satış/alım toplamı hafızaya geçer. */
export function economySeason(game: GameState, memo: EconomyMemo, acc: EconomyDay): EconomySeason {
  const lines = acc.lines;
  for (const club of game.clubs) {
    if (club.id === game.user.clubId) continue;
    for (const k of classesOf(game, club.id)) {
      lines[k]!.clubs++;
      lines[k]!.income += expectedIncome(game, club);
    }
    const rows = memo.trade.get(club.id) ?? [];
    rows.unshift(club.fin.ledger[L.sales]!, club.fin.ledger[L.purchases]!);
    memo.trade.set(club.id, rows.slice(0, 6));
  }
  const r3 = (v: number) => Math.round(v * 1000) / 1000;
  const classes = lines.map((l, k) => ({
    ...l, name: CLASS_NAMES[k]!, feeShare: r3(l.boughtFee / Math.max(1, l.income)), netShare: r3((l.soldFee - l.boughtFee) / Math.max(1, l.income)),
    u23Share: r3(l.boughtU23 / Math.max(1, l.bought)), meanAge: r3(l.boughtAge / Math.max(1, l.bought)), soldMeanAge: r3(l.soldAge / Math.max(1, l.sold)),
    resaleMean: Math.round(l.resale / Math.max(1, l.resaleN)),
  }));
  const top = [...acc.signings].sort((a, b) => b.fee - a.fee).slice(0, 12);
  const maxFeeToIncome = acc.signings.reduce((m, s) => Math.max(m, s.fee / Math.max(1, s.income)), 0);
  return { season: game.season, classes, top, feeSignings: acc.signings.length, maxFeeToIncome: r3(maxFeeToIncome), lightLeague: acc.lightLeague, lightIn: acc.lightIn, lightOut: acc.lightOut };
}
