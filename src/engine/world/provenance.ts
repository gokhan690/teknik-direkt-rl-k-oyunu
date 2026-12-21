/**
 * Veri künyesinin kaynak izi: oyuncunun kaynak kimliği ve her doğrulanmış alanın bağlantısı ile kaynak türü (güven
 * düzeyi). Künyenin kendisi `packData.ts` içinde kurulur; burada yalnızca izlenebilirlik alanları eklenir.
 */

import { packRecordRef, packRecordUrl, packSource, type DataPack, type PackFactField, type PackSquadPlayer } from '../datapack/schema';
import type { PlayerData } from '../model/state';

export function withProvenance(pack: DataPack, entry: PackSquadPlayer, data: PlayerData): PlayerData {
  if (entry.sid !== undefined) data.sid = entry.sid;
  for (const fact of data.facts) {
    const src = entry.facts?.[fact.field as PackFactField]?.src;
    if (src === undefined) continue;
    const url = packRecordUrl(pack, src, entry);
    if (url !== null) fact.url = url;
    const ref = packRecordRef(pack, src);
    if (ref) {
      fact.rec = ref.id;
      fact.fp = ref.fp;
    }
    const kind = packSource(pack, src)?.kind;
    if (kind !== undefined) fact.kind = kind;
  }
  if (data.deal && entry.deal) {
    const url = packRecordUrl(pack, entry.deal.src, entry);
    if (url !== null) data.deal.url = url;
    const dealRef = packRecordRef(pack, entry.deal.src);
    if (dealRef) {
      data.deal.rec = dealRef.id;
      data.deal.fp = dealRef.fp;
    }
    const kind = packSource(pack, entry.deal.src)?.kind;
    if (kind !== undefined) data.deal.kind = kind;
  }
  return data;
}
