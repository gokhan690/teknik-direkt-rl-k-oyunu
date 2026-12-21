/**
 * Oyun öncesi sezonların süre kaydı (V8): kaynak paketteki sezon satırlarından oyuncuya yazılan `Player.rec` (düz üçlüler
 * [sezon, dakika, maç], en yeni önce). Piyasa değeri bu kaydı "son üç sezonun doğrulanmış oynama süresi" olarak okur.
 *
 * Kural: pakette satırı olmayan sezon kayda GİRMEZ (bilinmiyor; sıfır dakika değildir). Satırda dakika yoksa `dakika` −1 olur ve
 * dakika maç sayısından tahmin EDİLMEZ; değerleme yalnız "maç sayısı biliniyor" diye daha düşük güvenle kullanır.
 */

import { packSeasons, type PackSeasonStats } from '../datapack/seasonStats';
import type { PackSquadPlayer } from '../datapack/schema';

/** Yalnız lig satırları ("lig", "lig2", …): kupa ve milli takım süresi lig payını şişirmez. */
const LEAGUE_COMP = /^lig\d*$/;

/** Kayıtta tutulan en çok sezon (`valueModel.confidence.seasons` ile aynı; kayıt boyutu için sabit sınır). */
export const REC_SEASONS = 3;

/**
 * Paket kaydından başlangıç yılından önceki en çok `REC_SEASONS` sezonun süre kaydı. Yoksa undefined (alan yazılmaz).
 * `startYear`: kariyerin başladığı takvim yılı (sezon `startYear − 1` en son tamamlanan sezondur).
 */
export function priorRecordOf(entry: PackSquadPlayer, startYear: number): number[] | undefined {
  const rows = packSeasons(entry);
  if (rows.length === 0) return undefined;
  const out: number[] = [];
  for (let s = startYear - 1; s >= startYear - REC_SEASONS; s--) {
    let mins: number | null = 0;
    let apps: number | null = 0;
    let any = false;
    for (const r of rows as readonly PackSeasonStats[]) {
      if (r.season !== s || !LEAGUE_COMP.test(r.comp)) continue;
      any = true;
      mins = mins === null || r.min === undefined ? null : mins + r.min;
      apps = apps === null || r.m.apps === undefined ? null : apps + r.m.apps;
    }
    if (!any) continue;
    // Maç sayısı 0 olarak doğrulanmışsa dakika da 0'dır (oynamadı); aksi hâlde dakika yoksa bilinmiyor.
    if (mins === null && apps === 0) mins = 0;
    if (mins === null && apps === null) continue;
    out.push(s, mins === null ? -1 : mins, apps === null ? -1 : apps);
  }
  return out.length > 0 ? out : undefined;
}
