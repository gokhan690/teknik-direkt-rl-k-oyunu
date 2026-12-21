/** Menajerin kalıcı karakteri. Başka modüle bağımlı değildir (kayıt taşıması da kullanır). */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { deriveRng } from '../core/rng';

/**
 * Menajerin kalıcı karakteri [risk, sabır, uyum] (1..5). Kimlikten türetilir: menajer hangi kulübe giderse
 * gitsin aynı kalır; eski kayıtlardaki menajerler de aynı kuralla karakter kazanır.
 */
export function coachTraits(seed: string, id: number): [number, number, number] {
  const rng = deriveRng(seed, 'coach', id);
  const one = (): number => clamp(Math.round(rng.normal(3, 1.15)), 1, 5);
  return [one(), one(), one()];
}

/** Hocanın kulüpten kulübe taşıdığı anlayış (C6): bkz. `Manager.alt`, `line`, `youth`, `rotation`, `subs`. */
export interface CoachStyle {
  alt: number;
  line: number;
  youth: number;
  rotation: number;
  subs: number;
}

/**
 * Hocanın anlayışı kimliğinden ve kendi adlandırılmış akışından türetilir (`coach-style`): yeni menajer de eski
 * kayıttaki menajer de aynı kuralla, aynı değerleri alır; başka sistemin rastgele dizisini kaydırmaz. İkinci diziliş
 * ailesi yaygın dizilişlerden ve birinciden farklı seçilir.
 */
export function coachStyle(seed: string, id: number, formation: number): CoachStyle {
  const C = BALANCE.coachStyle;
  const rng = deriveRng(seed, 'coach-style', id);
  const weights = BALANCE.tactics.formationWeight;
  let alt = rng.weightedIndex(weights);
  if (alt === formation) alt = (alt + 1 + rng.int(0, weights.length - 2)) % weights.length;
  const line = 1 + rng.weightedIndex(C.lineWeight);
  const one = (): number => clamp(Math.round(rng.normal(3, C.traitSd)), 1, 5);
  const youth = one();
  const rotation = one();
  const subs = one();
  return { alt, line, youth, rotation, subs };
}
