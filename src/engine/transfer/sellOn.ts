/**
 * Sonraki satış payının beklentisi: payı alan kulüp, oyuncunun yeni kulübünden ileride kaça satılacağını tahmin eder.
 * Bu beklenti payın bugünkü değeridir ve anlaşmanın iki tarafında aynıdır: satıcı onu bedelden düşer (`pricing.ts
 * packageWorth`), alıcı onu maliyet sayar (`deal.ts dealCost`). Kullanıcı ve YZ kulüpleri aynı işlevi kullanır.
 *
 * Beklenti yalnız gözlenebilir işaretlerden doğar: yaş, algılanan gelişim açığı (`insight.ts perceivedPotential`, gizli
 * potansiyeli okumaz) ve alıcının satıcıya göre büyüklüğü.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i } from '../core/gameDate';
import type { Club, GameState, Player } from '../model/state';
import { roundMoney as roundMoney_i } from '../player/value';
import { sellOnValue as sellOnValue_i } from './deal';
import { perceivedPotential as perceivedPotential_i } from './insight';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const roundMoney = roundMoney_i;
const sellOnValue = sellOnValue_i;
const perceivedPotential = perceivedPotential_i;

const T = BALANCE.transfer;
const S = T.sellOn;

/**
 * Oyuncunun yeni kulübünden yapılacak sonraki satışın bugün beklenen bedeli, bugünkü piyasa değerine oran olarak:
 * bedelli satılma beklentisi (yaş) × satıldığı gün değerinin bugüne oranı (gelişim açığı) × alıcının büyüklüğü.
 * `buyer` bilinmiyorsa (null) büyüklük etkisi yoktur.
 */
export function resaleRate(state: GameState, player: Player, seller: Club, buyer: Club | null): number {
  const chance = S.chance[Math.min(S.chance.length - 1, Math.max(0, ageOn(player.birth, state.today) - 16))]!;
  if (chance <= 0) return 0;
  const gap = Math.max(0, perceivedPotential(state, seller, player) - player.ca);
  const growth = Math.min(S.growthMax, S.growthBase + S.growthPerCa * gap);
  const ratio = buyer ? buyer.rep / Math.max(1, seller.rep) : 1;
  const size = Math.max(S.sizeRange[0]!, Math.min(S.sizeRange[1]!, 1 - S.sizeWeight * (ratio - 1)));
  return chance * growth * size;
}

/** Bir satış payı yüzdesinin karşı tarafın gözündeki bugünkü karşılığı (görünür tahmin, yuvarlanmış). */
export interface SellOnRow {
  share: number;
  amount: number;
}

/** Ekrandaki pay seçeneklerinin (onar onar) karşılığı. Gizli kabul sınırına bakmaz: yalnız bu beklentiden türer. */
export function sellOnTable(playerValue: number, rate: number): SellOnRow[] {
  const rows: SellOnRow[] = [];
  for (let share = 10; share <= T.maxSellOn; share += 10) rows.push({ share, amount: roundMoney(sellOnValue(share, playerValue, rate)) });
  return rows;
}
