/**
 * Güç ölçekleri arasındaki tek dönüşüm. Oyunda üç sayı aynı şeyi anlatır ve hepsi buradan geçer:
 *
 *  - Paket puanı (1–99): veri paketindeki `ovr` / `pot`. Bütün liglerde aynı ölçek.
 *  - İç yetenek (10–200): oyuncunun mevki ağırlıklı özellik ortalaması (`positionRating`, `computeCa`).
 *    Özellikler içeride 10–200 tutulur, ekranda 1–20 gösterilir (`toAttr` = iç değer / 10).
 *  - Görünen genel (1–99): iç yeteneğin paket ölçeğine geri çevrilmiş hâli.
 *
 * Dönüşüm doğrusaldır ve ligden, kulüpten bağımsızdır:
 *
 *      iç = ovrBase + ovrSlope × paket          (−62 + 2,5 × paket)
 *      görünen = (iç − ovrBase) / ovrSlope       (paket 88 → iç 158 → görünen 88)
 *
 * 1–20 ekranıyla bağı: oyuncunun mevkisindeki ağırlıklı özellik ortalaması v (1–20) ise
 * görünen genel ≈ 4 × v + 24,8 olur (v = 10 → 65, v = 15 → 85, v = 18 → 97).
 */

import { BALANCE } from '../balance';

/** Paket puanı (1–99) → iç yetenek (yuvarlanmamış). */
export function ovrToCa(ovr: number): number {
  const W = BALANCE.world;
  return W.ovrBase + ovr * W.ovrSlope;
}

/** İç yetenek ya da mevki puanı (10–200) → paket ölçeğinde genel (yuvarlanmamış). */
export function caToOvr(ca: number): number {
  const W = BALANCE.world;
  return (ca - W.ovrBase) / W.ovrSlope;
}

/** İç yetenek ya da mevki puanı → ekranda görünen genel (1–99). */
export function shownOverall(rating: number): number {
  return Math.max(1, Math.min(99, Math.round(caToOvr(rating))));
}

/** 1–20 ölçeğindeki ağırlıklı özellik ortalamasının karşılık geldiği genel (ekrandaki açıklama için). */
export function overallOfAttr(v: number): number {
  return shownOverall(v * 10);
}
