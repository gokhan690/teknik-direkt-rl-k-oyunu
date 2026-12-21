/**
 * DONDURULMUŞ V7 piyasa değeri (yalnız "önce/sonra" karşılaştırması için): kariyer başı, nötr süre izli (kayıt yok) oyuncu için V7 formülü.
 * Oyunda KULLANILMAZ; döküm aracı (`tests/apifootball/paketDokUret.ts`) `gridV7` sütununu bununla üretir, kullanıcı gerçek pilotunda
 * V7 ve V8 değerini yan yana görür. Davranışı değiştirme: V7 sayılarının referansıdır.
 *
 * V7 formülü (nötr iz): değer = saturate(gelişim × sözleşme × sakatlık × düzey × milli × pazar), gelişim =
 * valueBase × exp(valueGrowth × (CA + gelişme beklentisi − çapa kayması − 100)) × yaşÇarpanı (tek eğri, kaleci 2 yıl geç) × mevki sabiti.
 * Süre, form ve dakika nötrdür (V7'de iz yoksa 1). Gizli potansiyel okunmaz.
 */

import { BALANCE } from '../balance';
import { exp } from '../core/detMath';
import { ageOn, type Day } from '../core/gameDate';
import type { Player } from '../model/state';
import { groupOf } from './groups';
import {
  contractFactor, injuryFactor, intlFactor, marketDepth, promiseAt, promiseRoom, roundMoney, type MarketContext,
} from './value';

const B = BALANCE.player;
const E = BALANCE.economy;

function ageFactorV7(age: number, keeper: boolean): number {
  const index = age - 27 - (keeper ? B.keeperAgeShift : 0);
  if (index <= 0) return 1;
  return B.ageValue[Math.min(index, B.ageValue.length - 1)]!;
}

export function marketValueV7Neutral(player: Player, today: Day, ctx: MarketContext): number {
  const age = ageOn(player.birth, today);
  const group = groupOf(player);
  const club = player.clubId;
  const table = ctx.caShift;
  const shift = table ? (table[Math.min(255, Math.max(0, Math.round(player.ca)))] ?? 0) / 100 : 0;
  const publicAbility = player.ca + promiseAt(age) * promiseRoom(player.ca);
  const development = B.valueBase * exp(B.valueGrowth * (publicAbility - shift - 100)) * ageFactorV7(age, group === 0) * E.groupValue[group]!;
  const contract = player.contract ? contractFactor(player.contract.end - today) : 1;
  const level = club !== null ? ctx.level?.[club] ?? 1 : 1;
  const heat = (club !== null ? ctx.clubHeat?.[club]?.[group] : undefined) ?? ctx.heat[group] ?? 1;
  const raw = development * contract * injuryFactor(player, today, ctx.injSeason) * level * intlFactor(player) * heat;
  const depth = marketDepth();
  return Math.max(B.minValue, roundMoney(depth * (1 - exp(-raw / depth))));
}
