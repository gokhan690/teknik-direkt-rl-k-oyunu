/** Kariyerin kadro kapsamı: paketin kaynak karşılaştırması ile dünyadaki (başlangıç) kadroların birleşimi. */

import { packSquadCoverage, type CoverageLine } from '../datapack/coverage';
import type { GameState } from '../model/state';
import { clubPackName } from '../names/active';
import { packOf } from '../world/pack';
import { isoDay } from '../world/startRoster';

export interface ClubCoverageView {
  club: number;
  name: string;
  /** Kadro kaynağı doğrulanmış mı; değilse basın kaynağı mı (ikisi de değilse kadro tahmindir)? */
  sourced: boolean;
  press: boolean;
  /** Kaynak okunma günü; başlangıç görüntüsü değilse `atStart` false. */
  date: string | null;
  atStart: boolean;
  listed: number;
  matched: number;
  unlinked: number;
  missing: number;
  missingByLine: Record<CoverageLine, number>;
  notInSource: number;
  /** Kulübün şimdiki kadrosunda oyunun ürettiği (dolgu) oyuncu. */
  generated: number;
  /** Şimdiki kadroda doğrulanmış ücreti (bütçe maliyeti hesaplanmış) ve bitişi bilinen oyuncu, tahminî kayıtlı oyuncu. */
  wages: number;
  ends: number;
  estimates: number;
  /** Paket kaydı ansiklopedi maddesine bağlı oyuncu; gücü tahminle verilen paket oyuncusu. */
  withWiki: number;
  estimated: number;
}

export interface CoverageView {
  clubs: ClubCoverageView[];
  /** Kadro kaynağı hiç olmayan yüklü ülkeler (kodu, adı): doğrulanmış kaynak yok, tahmin. */
  none: { code: string; name: string }[];
  /** Kadroları yalnız basın kaynağıyla karşılaştırılan yüklü ülkeler (doğrulanmamış). */
  press: { code: string; name: string }[];
}

/**
 * Kariyerin kadro kapsamı. Kulüp satırları yalnız yönetilen kulübün liginden gelir (V3'te her kulübün kaynağı olduğundan
 * bütün dünyayı listelemek telefon ekranına sığmaz; ülke ülke durum `none`/`press` satırlarındadır).
 */

export function coverageView(state: GameState): CoverageView {
  const pack = packOf(state);
  const report = packSquadCoverage(pack, isoDay(state.meta.startDay));
  const byId = new Map(state.players.map((p) => [p.id, p]));
  const clubs: ClubCoverageView[] = [];
  const league = state.clubs[state.user.clubId]?.comp;
  for (const row of report.clubs) {
    const club = state.clubs.find((c) => clubPackName(c) === row.team && state.nations[c.nation]?.code === row.nation);
    if (!club || club.comp !== league) continue;
    let generated = 0;
    let wages = 0;
    let ends = 0;
    let estimates = 0;
    for (const id of club.squad) {
      const p = byId.get(id);
      if (!p) continue;
      if (!p.data) {
        generated++;
        estimates++;
        continue;
      }
      const deal = p.data.deal;
      if (deal?.verified && deal.cost !== null) wages++;
      if (deal?.verified && deal.until !== null) ends++;
      if (!p.data.facts.some((f) => f.field === 'club')) estimates++;
    }
    clubs.push({
      club: club.id, name: club.name, sourced: row.sourced, press: row.press, date: row.date, atStart: row.atStart, listed: row.listed,
      matched: row.matched, unlinked: row.unlinked, missing: row.missing, missingByLine: row.missingByLine, notInSource: row.notInSource,
      generated, wages, ends, estimates, withWiki: row.withWiki, estimated: row.estimated,
    });
  }
  const loaded = new Set(state.clubs.map((c) => c.nation));
  const none: CoverageView['none'] = [];
  const press: CoverageView['press'] = [];
  for (const n of report.nations) {
    const nation = state.nations.find((x) => x.code === n.nation);
    if (!nation || !loaded.has(nation.id) || n.sourcedClubs > 0) continue;
    (n.pressClubs > 0 ? press : none).push({ code: nation.code, name: nation.name });
  }
  return { clubs, none, press };
}
