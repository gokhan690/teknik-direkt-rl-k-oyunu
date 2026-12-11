/** Menajerin kalıcı karakteri. Başka modüle bağımlı değildir (kayıt taşıması da kullanır). */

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
