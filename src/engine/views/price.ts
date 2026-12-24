/**
 * Oyuncu ekranındaki "kulübün istediği" bedelin açıklaması (V4 fiyat modeli, transfer/pricing.ts): piyasa tahmini ve
 * güven aralığı, satıcının kullanıcıya açılış talebi ve aradaki her çarpan adıyla. Satıcının gizli kabul sınırı
 * buraya hiç girmez: görünüm yalnız açılış talebini ve gerekçelerini taşır (bkz. price.test.ts sızıntı testi).
 * Satıcının teklif anındaki kararı `transfer/offers.ts` içindedir ve aynı modeli uygular.
 */

import type { GameState, Player } from '../model/state';
import { valueBandOf } from '../player/value';
import { sellerStance, type PriceReason } from '../transfer/pricing';

export interface AskView {
  /** Piyasa tahmini (istenen bedelin tabanı) ve güven aralığı [alt, üst]. */
  value: number;
  band: [number, number];
  /** Tahmini açılış talebine çeviren çarpanlar (her gerekçe bir kez). */
  parts: { key: PriceReason; factor: number }[];
  /** Çarpan taşımayan gerekçeler: satıcının nakit ihtiyacı, yedeğinin hazır olması. */
  notes: PriceReason[];
  /** Satıcının bugün kullanıcıya açılış talebi. */
  price: number;
  /** Satılık değil: 'thin' kadrosu vermeye yetmez, 'noCover' dönem kapanırken yerine adam bulamaz, 'academy' altyapı kulübü kendi yetiştirdiği genci vermez; yoksa null. */
  notForSale: 'thin' | 'noCover' | 'academy' | 'settling' | null;
  /** Bağlayan serbest kalma bedeli (peşin ödenirse satıcı reddedemez); yoksa 0. */
  clause: number;
}

export function askView(state: GameState, player: Player): AskView | null {
  const stance = sellerStance(state, player, state.clubs[state.user.clubId] ?? null);
  if (!stance) return null;
  return {
    value: stance.value, band: valueBandOf(state, player), parts: stance.parts.map((p) => ({ key: p.key, factor: p.factor })),
    notes: [...stance.notes], price: stance.opening, notForSale: stance.refuse, clause: stance.clause,
  };
}
