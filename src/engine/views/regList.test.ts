/**
 * Kayıt listesi görünümü (V4.1 / A1.2, D9.1): kıta ve lig listesi aynı biçimde; kota sayıları ve yetişme düzeyi
 * motorun kuralından gelir, kariyer öncesi varsayım `est` ile işaretlenir.
 */
import { describe, expect, it } from 'vitest';
import { refreshEuroList } from '../comp/cup';
import { syncRegistrations } from '../comp/lists';
import { countList, leagueRuleOf, trainedFor } from '../comp/registration';
import { contListRule } from '../comp/ruleBook';
import { createGame, previewClubs } from '../sim/newGame';
import { isListYouth, squadOf } from '../world/lookup';
import { euroRegView, leagueRegView } from './regList';

describe('kayıt listesi görünümü', () => {
  it('kıta listesi: sayılar ve yetişme düzeyi kuraldan; ligde liste kuralı yoksa lig görünümü yok', () => {
    const g = createGame({ seed: 'liste-gorunum', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] });
    const club = g.clubs[0]!;
    expect(leagueRegView(g)).toBeNull();
    refreshEuroList(g, club);
    const v = euroRegView(g)!;
    expect(v.kind).toBe(2);
    expect(v).toMatchObject({ max: 25, local: 8, clubMin: 4 });
    expect(v.count).toBe(club.euro.length);
    expect(v.players).toHaveLength(club.squad.length);
    const listed = squadOf(g, club).filter((p) => club.euro.includes(p.id) && !isListYouth(g, p));
    const count = countList(g, club.id, listed, contListRule());
    expect(v.clubTrained).toBe(count.club);
    expect(v.assocTrained).toBe(count.assoc);
    expect(v.cap).toBeLessThanOrEqual(25);
    for (const row of v.players) {
      const p = squadOf(g, club).find((x) => x.id === row.id)!;
      expect(row.trained).toBe(trainedFor(g, p, club.id).level);
      expect(row.youth).toBe(isListYouth(g, p));
      expect(row.listed).toBe(club.euro.includes(p.id));
      expect(Number.isInteger(row.ovr)).toBe(true);
    }
    // Sıra: güç azalan, eşitlikte kimlik.
    for (let i = 1; i < v.players.length; i++) {
      const [a, b] = [v.players[i - 1]!, v.players[i]!];
      expect(a.ovr > b.ovr || (a.ovr === b.ovr && a.id < b.id)).toBe(true);
    }
  });

  it('lig listesi (kuralı kaynaklı lig): görünüm kurulur, kota kulüp payı olmadan', () => {
    const eng = previewClubs('liste-gorunum-lig').find((c) => c.nationCode === 'ENG' && c.tier === 1)!;
    const g = createGame({ seed: 'liste-gorunum-lig', managerName: 'Test Menajer', clubId: eng.id, nations: [eng.nation] });
    syncRegistrations(g);
    const club = g.clubs[g.user.clubId]!;
    expect(leagueRuleOf(g, club)).not.toBeNull();
    const v = leagueRegView(g)!;
    expect(v.kind).toBe(0);
    expect(v).toMatchObject({ max: 25, local: 8, clubMin: 0 });
    expect(v.count).toBe(club.lg!.length);
    expect(v.open).toBe(g.transfers.window !== 0);
  });
});
