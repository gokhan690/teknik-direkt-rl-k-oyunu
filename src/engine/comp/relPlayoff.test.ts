/**
 * Düşme play-off'u (ligler): Almanya ve Fransa'nın üst liginde son düşme sırasındaki kulüp, alt ligin son yükselme
 * sırasındaki kulüple çift maç oynar; kazanan ertesi sezon üst ligde yer alır.
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { leagueSeasonRules, validatePack, type DataPack } from '../datapack/schema';
import { stateProblems } from '../model/integrity';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { acknowledgeSeasonEnd } from '../sim/userMatch';
import { newWorldGame, resolveStop } from '../testkit';
import { CUP, hasRelPlayoff, playoffCupOf, relPlayoffPair } from './cup';

describe("düşme play-off'u", () => {
  it('paket: Almanya ve Fransa üst liginde açık, öbür liglerde kapalı; alt ligin yükselme play-off\'uyla birlikte olamaz', () => {
    const top = (code: string) => DEFAULT_PACK.nations.find((n) => n.code === code)!.leagues[0]!;
    expect(['TUR', 'ENG', 'GER', 'ESP', 'ITA', 'FRA'].map((code) => leagueSeasonRules(top(code), 2026).relPlayoff)).toEqual([0, 0, 1, 0, 0, 1]);
    const broken = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
    broken.nations.find((n) => n.code === 'ENG')!.leagues[0]!.relPlayoff = 1;
    expect(() => validatePack(broken)).toThrow();
  });

  it('bir sezon: eşleşme iki lig bitince kurulur, çift maç oynanır, küme değişimi galibe göre yapılır', () => {
    // Almanya kullanıcının ülkesi (kulüp kimlikleri paket sırasıyla: Türkiye 36 kulüp, İngiltere 38, sonra Almanya).
    const g = newWorldGame('dusme-playoff', 74, [2], [2]);
    const upper = g.comps.find((c) => c.nation === 2 && c.tier === 1)!;
    const lower = g.comps.find((c) => c.nation === 2 && c.tier === 2)!;
    expect(hasRelPlayoff(g, upper)).toBe(true);
    expect(hasRelPlayoff(g, lower)).toBe(false);
    // Tablo görünümü: iki doğrudan düşme sırası, bir düşme play-off'u sırası; alt ligde iki doğrudan çıkan, bir play-off sırası.
    expect(runQuery(g, 'table', { comp: upper.id })).toMatchObject({ relegated: 2, relPlayoff: 1, playoff: 0 });
    expect(runQuery(g, 'table', { comp: lower.id })).toMatchObject({ promoted: 2, playoff: 1, playoffVsUpper: true, relPlayoff: 0 });
    const cup = playoffCupOf(g, upper)!;
    expect(cup.kind).toBe(CUP.playoff);
    expect(cup.rounds.map((r) => r.legs)).toEqual([2]);
    expect(cup.clubs).toEqual([]);

    const season = g.season;
    let pair: [number, number] | null = null;
    let before: { upper: number[]; lower: number[] } | null = null;
    // Adım sınırı yalnızca güvence: her durak (maç, gelen kutusu, kovulma) bir adım sayılır.
    for (let step = 0; step < 200 && g.season === season; step++) {
      const result = advance(g, { maxDays: 7 });
      if (result.stop === 'seasonEnd') {
        pair = relPlayoffPair(g, upper);
        before = { upper: upper.table.map((r) => r.club), lower: lower.table.map((r) => r.club) };
        acknowledgeSeasonEnd(g);
      } else resolveStop(g, result.stop);
    }
    expect(pair).not.toBeNull();
    expect(before).not.toBeNull();
    expect(g.season).toBe(season + 1);
    // Eşleşme: üst ligin 16.'sı ile alt ligin 3.'sü; ilk maç üst lig kulübünün sahasında.
    expect(pair).toEqual([before!.upper[15], before!.lower[2]]);
    const archive = g.archive[g.archive.length - 1]!;
    const up = archive.comps.find((c) => c.comp === upper.id)!;
    const down = archive.comps.find((c) => c.comp === lower.id)!;
    const winner = archive.cups.find((c) => c.kind === CUP.playoff && c.nation === 2)!.winner;
    expect(pair).toContain(winner);
    expect(g.news.some((n) => n.key === 'news.relPlayoffStart')).toBe(true);
    expect(g.news.some((n) => n.key === 'news.relPlayoffStays' || n.key === 'news.relPlayoffUp')).toBe(true);
    if (winner === pair![0]) {
      // Üst lig kulübü kaldı: yalnızca son iki sıra düşer, alt ligden iki kulüp çıkar.
      expect(up.relegated).toEqual(before!.upper.slice(16));
      expect(down.promoted).toEqual(before!.lower.slice(0, 2));
    } else {
      expect(up.relegated).toEqual(before!.upper.slice(15));
      expect(down.promoted).toEqual(before!.lower.slice(0, 3));
    }
    // Yeni sezon: galip üst ligde, kaybeden alt ligde; iki lig de 18 kulüple sürer.
    const loser = winner === pair![0] ? pair![1] : pair![0];
    expect(g.comps[upper.id]!.clubs).toContain(winner);
    expect(g.comps[lower.id]!.clubs).toContain(loser);
    expect(g.comps[upper.id]!.clubs).toHaveLength(18);
    expect(g.comps[lower.id]!.clubs).toHaveLength(18);
    expect(stateProblems(g)).toEqual([]);
  }, 480000);
});
