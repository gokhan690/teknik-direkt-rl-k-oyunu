/**
 * Paketin kadro kapsamı, kulüp kulüp: kaynakla karşılaştırılan kadroda kaç oyuncunun kaynağa bağlandığı, kaynakta
 * olup pakette olmayanların sayısı ve hattı, açıklanan sözleşmeler ve başlangıçtan sonraki gelişler. Gerçek ad
 * içermez; yalnızca sayılardır. Teslim raporu, denetim komutu ve veri paketi ekranı bunu kullanır.
 *
 * V3: hafif kıta kulüpleri de sayılır; kadro kaynağı doğrulanmış (resmî) ya da basın (ör. ansiklopedi kadro
 * tablosu) olabilir. Basın kaynağıyla karşılaştırılan kadroda "eşleşen", ansiklopedi kaydına (`wiki`) bağlanan
 * oyuncudur; doğrulanmış kaynakta yalnızca o kaynağa açık bağlantısı (`link`) olan.
 */

import { isVerifiedSource, packSquadTeams, sourceStatus, type DataPack, type PackLine } from './schema';

export type CoverageLine = PackLine | 'X';

export interface ClubSquadCoverage {
  nation: string;
  team: string;
  /** Hafif kıta kulübü mü (ligi yüklenmeyen ülke, yalnız kıta kupaları)? */
  light: boolean;
  /** Kadro kaynağı doğrulanmış mı? Değilse ve `press` doğruysa basın kaynağıdır; ikisi de değilse kadro tahmindir. */
  sourced: boolean;
  press: boolean;
  /** Kaynağın tarihi (okunma günü) ve kariyer başlangıcının görüntüsü olup olmadığı. */
  date: string | null;
  atStart: boolean;
  /** Kaynaktaki oyuncu, kaynağa bağlanan paket oyuncusu, ölçüt tutmadığı için bağlanmayan aday, eksik, pakette olup kaynakta olmayan. */
  listed: number;
  matched: number;
  unlinked: number;
  missing: number;
  missingByLine: Record<CoverageLine, number>;
  notInSource: number;
  /** Paketteki adlı oyuncu; başlangıçtan sonra gelen (başlangıçta bu kulüpte olmayan). */
  packPlayers: number;
  later: number;
  /** Ansiklopedi kaydı bağlı oyuncu (`wiki`); gücü tahminle verilen (`est`) oyuncu. */
  withWiki: number;
  estimated: number;
  /** Doğrulanmış açıklanan sözleşme; başlangıçta geçerli olanlar, ücreti açıklananlar, bitişi bilinenler. */
  deals: number;
  dealsAtStart: number;
  wages: number;
  ends: number;
}

export interface NationSquadCoverage {
  nation: string;
  clubs: number;
  sourcedClubs: number;
  /** Kadrosu basın kaynağıyla karşılaştırılan kulüp. */
  pressClubs: number;
  /** Paketteki adlı oyuncu ve bunlardan ansiklopedi kaydı bağlı olan. */
  players: number;
  withWiki: number;
}

export interface SquadCoverage {
  clubs: ClubSquadCoverage[];
  nations: NationSquadCoverage[];
}

const emptyLines = (): Record<CoverageLine, number> => ({ G: 0, D: 0, M: 0, F: 0, X: 0 });

/** `asOf`: kariyer başlangıç günü (YYYY-AA-GG). */
export function packSquadCoverage(pack: DataPack, asOf: string): SquadCoverage {
  const clubs: ClubSquadCoverage[] = [];
  const nations: NationSquadCoverage[] = [];
  const byNation = new Map<string, NationSquadCoverage>();
  for (const team of packSquadTeams(pack.nations)) {
    const code = team.nation.code;
    let nation = byNation.get(code);
    if (!nation) {
      nation = { nation: code, clubs: 0, sourcedClubs: 0, pressClubs: 0, players: 0, withWiki: 0 };
      byNation.set(code, nation);
      nations.push(nation);
    }
    nation.clubs++;
    const q = team.squad;
    const sourced = q !== undefined && isVerifiedSource(pack, q.src);
    const press = q !== undefined && !sourced && sourceStatus(pack, q.src) === 'press';
    const row: ClubSquadCoverage = {
      nation: code, team: team.name, light: team.light, sourced, press, date: q?.date ?? null,
      atStart: q !== undefined && q.date <= asOf, listed: q?.listed ?? 0, matched: 0, unlinked: q?.unlinked ?? 0, missing: q?.missing ?? 0,
      missingByLine: { ...emptyLines(), ...(q?.missingByLine ?? {}) }, notInSource: q?.notInSource ?? 0, packPlayers: team.players.length,
      later: 0, withWiki: 0, estimated: 0, deals: 0, dealsAtStart: 0, wages: 0, ends: 0,
    };
    for (const p of team.players) {
      if (p.wiki !== undefined) row.withWiki++;
      if (p.est) row.estimated++;
      if (sourced ? p.link !== undefined && isVerifiedSource(pack, p.link.src) : press && p.wiki !== undefined) row.matched++;
      if (p.move && p.move.date > asOf) row.later++;
      const d = p.deal;
      if (!d || !isVerifiedSource(pack, d.src)) continue;
      row.deals++;
      if (d.date > asOf || (p.move !== undefined && p.move.date > asOf)) continue;
      row.dealsAtStart++;
      if (d.wage !== undefined || (d.wages?.length ?? 0) > 0) row.wages++;
      if (d.until !== undefined) row.ends++;
    }
    nation.players += row.packPlayers;
    nation.withWiki += row.withWiki;
    if (sourced) nation.sourcedClubs++;
    if (press) nation.pressClubs++;
    if (q) clubs.push(row);
  }
  return { clubs, nations };
}
