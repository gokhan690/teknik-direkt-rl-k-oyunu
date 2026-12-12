/**
 * Paketin kadro kapsamı, kulüp kulüp: kaynakla karşılaştırılan kadroda kaç oyuncunun kaynağa bağlandığı, kaynakta
 * olup pakette olmayanların sayısı ve hattı, açıklanan sözleşmeler ve başlangıçtan sonraki gelişler. Gerçek ad
 * içermez; yalnızca sayılardır. Teslim raporu ve veri paketi ekranı bunu kullanır.
 */

import { isVerifiedSource, type DataPack, type PackLine } from './schema';

export type CoverageLine = PackLine | 'X';

export interface ClubSquadCoverage {
  nation: string;
  team: string;
  /** Kadro kaynağı var mı? Yoksa kulübün bütün kadrosu tahmindir. */
  sourced: boolean;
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
  for (const nation of pack.nations) {
    if (nation.leagues.length === 0) continue;
    let count = 0;
    let sourced = 0;
    for (const league of nation.leagues) {
      for (const team of league.teams ?? []) {
        count++;
        const q = team.squad;
        const row: ClubSquadCoverage = {
          nation: nation.code, team: team.name, sourced: q !== undefined && isVerifiedSource(pack, q.src), date: q?.date ?? null,
          atStart: q !== undefined && q.date <= asOf, listed: q?.listed ?? 0, matched: 0, unlinked: q?.unlinked ?? 0, missing: q?.missing ?? 0,
          missingByLine: { ...emptyLines(), ...(q?.missingByLine ?? {}) }, notInSource: q?.notInSource ?? 0, packPlayers: team.players.length,
          later: 0, deals: 0, dealsAtStart: 0, wages: 0, ends: 0,
        };
        for (const p of team.players) {
          if (p.link && isVerifiedSource(pack, p.link.src)) row.matched++;
          if (p.move && p.move.date > asOf) row.later++;
          const d = p.deal;
          if (!d || !isVerifiedSource(pack, d.src)) continue;
          row.deals++;
          if (d.date > asOf || (p.move !== undefined && p.move.date > asOf)) continue;
          row.dealsAtStart++;
          if (d.wage !== undefined || (d.wages?.length ?? 0) > 0) row.wages++;
          if (d.until !== undefined) row.ends++;
        }
        if (row.sourced) sourced++;
        if (q) clubs.push(row);
      }
    }
    nations.push({ nation: nation.code, clubs: count, sourcedClubs: sourced });
  }
  return { clubs, nations };
}
