/**
 * Skor durumu: "önde miyiz?" sorusunun tek cevabı. Çift maçlı eşleşmenin rövanşında turu toplam skor belirler;
 * maçın kendi skoru yanıltır (ilk maçı 2–0 kazanan takım rövanşta 0–1 gerideyken hâlâ turu geçmektedir, ilk maçı
 * 0–2 kaybeden takım rövanşta 1–0 öndeyken hâlâ gol aramak zorundadır). Hocanın planı, zaman geçirme, baskı anı
 * ve geriden gelme iradesi gibi skora bağlı bütün kararlar farkı buradan okur.
 */

/** Maç durumunun skorla ilgili parçası (`MatchState` bunu sağlar). */
interface Score {
  score: readonly number[];
  tieAgg: readonly number[];
}

/** Maçın kendi skorunda tarafın farkı (artı: önde). */
export function matchLead(ms: Score, side: number): number {
  return ms.score[side]! - ms.score[1 - side]!;
}

/**
 * Tarafın turdaki farkı (artı: önde): rövanşta ilk maçın skoru (`tieAgg`) eklenir; lig maçında, tek maçlı
 * elemede ve ilk maçta maçın kendi farkıdır.
 */
export function aggLead(ms: Score, side: number): number {
  const first = ms.tieAgg.length === 2 ? ms.tieAgg[side]! - ms.tieAgg[1 - side]! : 0;
  return matchLead(ms, side) + first;
}

/** Canlı toplam skor [ev, deplasman]; rövanş değilse (ilk maçtan gelen skor yoksa) maçın kendi skoru. */
export function aggScore(ms: Score): [number, number] {
  const has = ms.tieAgg.length === 2;
  return [ms.score[0]! + (has ? ms.tieAgg[0]! : 0), ms.score[1]! + (has ? ms.tieAgg[1]! : 0)];
}
