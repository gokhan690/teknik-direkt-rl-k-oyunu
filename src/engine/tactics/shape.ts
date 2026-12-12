/**
 * Taktiğin sahadaki şekli: her mevkinin hücumdaki ve savunmadaki konumu ile top kaybında ne kadar açıkta kaldığı.
 *
 * Maç motoru (match/prepare.ts) ve taktik ekranının faz görünümleri (views/tacticView.ts) aynı fonksiyonu okur:
 * ekranda görünen yerleşim, motorun hesapladığı yerleşimdir. Koordinatlar hücum eden takımın bakışıyladır:
 * koridor 0 (sol) … 2 (sağ), dilim 0 (kendi ceza sahası) … 5 (rakip ceza sahası).
 *
 * Hareket talimatları (`mv`) 1 iken hiçbir etki yoktur; eski taktikler aynı konumları verir.
 */

import { BALANCE } from '../balance';
import { P } from '../model/attrs';
import type { Tactic } from '../model/state';
import { layoutOf } from './formations';
import { DUTY_SHIFT, ROLES } from './roles';

const ATK_Y = [0.2, 2.0, 1.3, 2.0, 2.7, 2.7, 2.3, 3.3, 3.0, 3.3, 4.1, 3.9, 4.1, 4.6];
const DEF_Y = [0.0, 0.8, 0.5, 0.8, 1.1, 1.1, 1.2, 1.8, 1.8, 1.8, 2.4, 2.4, 2.4, 3.0];
/** Savunma hattı ayarının mevkiye etkisi. */
const LINE_EFFECT = [0, 1, 1, 1, 0.8, 0.8, 0.6, 0.4, 0.4, 0.4, 0.2, 0.2, 0.2, 0.1];

export interface SlotShape {
  /** Hücumdaki konum (koridor, dilim). */
  ax: number;
  ay: number;
  /** Savunmadaki konum (kendi bakışıyla koridor, dilim). */
  dx: number;
  dy: number;
  /** Top kaybında açıkta kalma payı (0 yerinde … 1 tamamen ileride). */
  expo: number;
  /** Ek presin rakip yarı sahadaki savunma varlığına katkısı (basamak; kondisyonla çarpılmadan). */
  press: number;
  /**
   * Savunmadaki dikey erim çarpanı (1 etkisiz): geri dönen oyuncu yerinden kendi ceza sahasına dek daha geniş bir
   * alanı kapatır (küçük değer = daha geniş erim), yukarıda kalan oyuncunun erimi daralır.
   */
  reach: number;
  /**
   * Hücumdaki geriye doğru erim çarpanı (1 etkisiz): ileri koşan oyuncu ceza sahasına geç girdiği için topun
   * bir önceki dilimde olduğu anlarda da pas seçeneğidir (küçük değer = geldiği alanda daha çok görünür).
   */
  trail: number;
}

const KEEPER: SlotShape = { ax: 1, ay: 0.2, dx: 1, dy: 0, expo: 0, press: 0, reach: 1, trail: 1 };

/** Mevkinin şekli. Kaleci sabit döner (motor onu ayrıca ele alır). */
export function slotShape(t: Tactic, slot: number): SlotShape {
  const ts = t.slots[slot]!;
  const pos = ts.pos;
  if (pos === P.GK) return KEEPER;
  const V = BALANCE.match.move;
  const role = ROLES[ts.role]!;
  const run = ts.mv[0]! - 1;
  const wide = ts.mv[1]! - 1;
  const back = ts.mv[2]! - 1;
  const press = ts.mv[3]! - 1;
  const mentality = t.mentality - 3;
  const widen = 1 + 0.14 * (t.width - 2);
  const fx = layoutOf(t)[slot]!.x;

  let ax = 1 + (fx * 2 - 1) * widen;
  ax += (1 - ax) * role.inside;
  let dx = 1 + (fx * 2 - 1) * (0.86 + 0.07 * (t.width - 2));
  if (wide < 0) {
    ax += (1 - ax) * V.inside;
    dx += (1 - dx) * V.inside * 0.5;
  } else if (wide > 0) {
    const out = ax < 0.95 ? -1 : ax > 1.05 ? 1 : 0;
    ax = Math.max(-0.1, Math.min(2.1, ax + out * (V.wide + V.wide * Math.abs(ax - 1))));
    dx = Math.max(0, Math.min(2, dx + out * V.wide * 0.5));
  }
  const duty = DUTY_SHIFT[ts.duty]!;
  const ay = Math.max(0.4, Math.min(5.2, ATK_Y[pos]! + role.adv + duty + mentality * 0.18 + V.run * run));
  const dy = Math.max(
    0.2,
    Math.min(
      4,
      DEF_Y[pos]! + role.back + duty * 0.4 + mentality * 0.1 + (t.defLine - 2) * 0.3 * LINE_EFFECT[pos]! - V.back * back + V.pressLine * press,
    ),
  );
  const expo = Math.max(0, Math.min(1, V.expose[0]! * Math.max(0, run) + V.expose[1]! * Math.max(0, -back) - V.expose[1]! * Math.max(0, back)));
  const reach = back > 0 ? V.reach[0]! : back < 0 ? V.reach[1]! : 1;
  const trail = run > 0 ? V.trail : 1;
  return { ax, ay, dx, dy, expo, press, reach, trail };
}

/** Ek presin kondisyona göre kalan payı (0..1): yorgun oyuncunun presi boşa gider. */
export function pressFreshness(cond: number): number {
  const [low, high] = BALANCE.match.move.pressFresh as readonly [number, number];
  return Math.max(0, Math.min(1, (cond - low) / (high - low)));
}
