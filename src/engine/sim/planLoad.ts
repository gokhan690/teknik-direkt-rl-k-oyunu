/**
 * Seçilen planın fiziksel maliyeti: iki motorun ve yardımcı antrenörün ortak hesabı. Tam motor maç içinde her
 * dakika oyuncunun kondisyonunu planın yüküyle düşürür (bkz. match/engine.ts `fatigueTick`); hızlı sonuç maçın
 * kondisyon maliyetini aynı yükle çarpar. Maç sonunda kalan kondisyon oyuncuya yazılır ve ertesi maça bununla
 * girilir: yoğun tempo ve pres o maçı kazandırabilir, ertesi maçta yorgun bir kadro bırakır.
 *
 * Yük şimdilik taktiğin tempo, pres ve karşı baskı alanlarından okunur (oyun planı özelliği bu alanları
 * besledikçe plan da buradan aynı yolla maliyetlenir).
 */

import { BALANCE } from '../balance';
import { A } from '../model/attrs';
import type { Player, Tactic } from '../model/state';

const M = BALANCE.match;
/** Dayanıklılığı ortalama (beceri ortası) olan oyuncunun yorgunluk çarpanı: hızlı sonuçta ortalama maliyet korunur. */
const MID_STAMINA = 1.45 - (BALANCE.quick.skillMid / 200) * 0.9;

/** Planın yük çarpanı: dengeli tempo, orta pres ve karşı baskısız oyun 1'dir. */
export function tacticLoad(tactic: Pick<Tactic, 'tempo' | 'pressing' | 'counterPress'>): number {
  return 1 + M.fatigueTempo * (tactic.tempo - 2) + M.fatiguePress * (tactic.pressing - 2) + M.fatigueCounterPress * tactic.counterPress;
}

/** Dayanıklılık ve doğal kondisyonun yorgunluk çarpanı (tam motorla aynı formül, bkz. `match.attr.fitness`). */
export function staminaDrain(player: Player): number {
  const stamina = player.attrs[A.stamina]! * M.attr.fitness[0]! + player.attrs[A.naturalFitness]! * M.attr.fitness[1]!;
  return 1.45 - (stamina / 200) * 0.9;
}

/**
 * Hızlı sonuçta maçın kondisyon maliyetine uygulanan çarpan: planın yükü × dayanıklılık (ortalama dayanıklılıkta 1).
 */
export function staminaFactor(player: Player): number {
  return staminaDrain(player) / MID_STAMINA;
}

/** Eski adı: taktik alanlarından yük × dayanıklılık (yardımcı antrenör notu ve testler kullanır). */
export function quickDrainFactor(player: Player, tactic: Pick<Tactic, 'tempo' | 'pressing' | 'counterPress'>): number {
  return (tacticLoad(tactic) * staminaDrain(player)) / MID_STAMINA;
}

/** Kondisyonun maç gücüne etkisi (tam motorun etkin özellik çarpanıyla aynı): yorgun giren oyuncu daha az verir. */
export function condFactor(cond: number): number {
  return M.condFloor + ((1 - M.condFloor) * cond) / 100;
}
