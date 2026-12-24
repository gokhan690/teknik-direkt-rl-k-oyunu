import { describe, expect, it } from 'vitest';
import { MEMO } from '../career/coachStyle';
import { managerOf } from '../career/managers';
import { SOURCE } from '../career/observe';
import { newGame } from '../testkit';
import { briefView } from './brief';
import { rivalCoachView } from './rivalCoach';

const USER = 3;

/** Yeni oyun; sıradaki maç ilk lig maçıdır (hazırlık maçları kurgunun dışında). */
function leagueGame(seed: string): ReturnType<typeof newGame> {
  const g = newGame(seed, USER);
  g.friendlies = [];
  return g;
}

function nextOpponent(g: ReturnType<typeof newGame>) {
  const f = g.fixtures.find((x) => !x.played && (x.home === USER || x.away === USER))!;
  return g.clubs[f.home === USER ? f.away : f.home]!;
}

describe('C6 — maç önü rakip hoca analizi', () => {
  it('gözlem yoksa hocanın bilinen anlayışı; sahada gösterilen maçlar varsa onlar ağır basar', () => {
    const g = leagueGame('c6-analiz');
    const opp = nextOpponent(g);
    const m = managerOf(g, opp)!;
    const first = rivalCoachView(g)!;
    expect(first.opponent.id).toBe(opp.id);
    expect(first.source).toBe(SOURCE.profile);
    expect(first.thin).toBe(true);
    expect(first.formation).toBe(m.formation);
    expect(first.coach).toMatchObject({ traits: [m.risk, m.patience, m.adapt], families: [m.formation, m.alt], line: m.line, subs: m.subs });
    expect(first.firstSub).toBe(-1);
    // Rakip son üç maçta 4-4-2 benzeri (diziliş 1), yoğun pres ve kısa pasla oynamış olsun.
    opp.shown = [1, 3, 1, 1, 3, 1, 1, 3, 1];
    m.subMins = [58, 62, 0];
    const seen = rivalCoachView(g)!;
    expect(seen.source).toBe(SOURCE.matches);
    expect(seen.formation).toBe(1);
    expect(seen.pressing).toBe(3);
    expect(seen.passing).toBe(1);
    expect(seen.firstSub).toBe(60);
    expect(seen.subSamples).toBe(2);
    expect(seen.plan).toBeGreaterThanOrEqual(0);
  });

  it('rakibin gizli talimatı ve kullanıcının açıklanmamış ilk 11\'i analizi değiştirmez', () => {
    const g = leagueGame('c6-analiz-gizli');
    const opp = nextOpponent(g);
    opp.shown = [0, 2, 2, 0, 2, 3];
    const before = JSON.stringify(rivalCoachView(g));
    Object.assign(opp.tactic, { mentality: 5, passing: 1, pressing: 3, formation: 5, flank: 1, guard: 2 });
    const user = g.clubs[USER]!;
    user.tactic.slots.reverse();
    Object.assign(user.tactic, { pressing: 3, passing: 3 });
    expect(JSON.stringify(rivalCoachView(g))).toBe(before);
    expect(briefView(g).rival).toEqual(JSON.parse(before));
  });

  it('hocanın aynı rakiple geçen karşılaşmadan hatırladıkları ve ilk plan değişikliği gösterilir; zamanla zayıflar', () => {
    const g = leagueGame('c6-analiz-hafiza');
    const opp = nextOpponent(g);
    const m = managerOf(g, opp)!;
    m.memo = [
      { club: USER, coach: -2, day: g.today - 10, kind: MEMO.guard, value: 2, conf: 70 },
      { club: USER, coach: -2, day: g.today - 10, kind: MEMO.react, value: 1, conf: 64 },
      { club: USER + 1, coach: -1, day: g.today - 10, kind: MEMO.attack, value: 0, conf: 90 },
    ];
    const view = rivalCoachView(g)!;
    expect(view.memory.map((x) => x.kind).sort()).toEqual([MEMO.guard, MEMO.react]);
    const guard = view.memory.find((x) => x.kind === MEMO.guard)!;
    expect(guard).toMatchObject({ value: 2, ago: 10, coachChanged: false });
    expect(guard.weight).toBeLessThan(70);
    expect(view.memory.find((x) => x.kind === MEMO.react)).toMatchObject({ value: 1, conf: 64 });
    g.today += 1000;
    expect(rivalCoachView(g)!.memory).toEqual([]);
  });
});

describe('V4.1 / M1 — rakip analizinde yerleşim, dinlenme ve kadro değişimi', () => {
  it('son maçtaki yerleşim yalnızca rakip oynadıktan sonra; dinlenme günü açıklanan ilk 11\'den; hafıza kadro değişimiyle zayıflar', () => {
    const g = leagueGame('m1-analiz');
    const opp = nextOpponent(g);
    expect(rivalCoachView(g)!.lastShape).toBeNull();
    const played = g.fixtures.find((f) => (f.home === opp.id || f.away === opp.id) && f.home !== USER && f.away !== USER)!;
    played.played = true;
    expect(rivalCoachView(g)!.lastShape).toEqual([opp.tactic.formation, opp.tactic.variant]);
    played.played = false;
    for (const slot of opp.tactic.slots) {
      const p = g.players.find((x) => x.id === slot.player);
      if (p) p.played = g.today - 3;
    }
    expect(rivalCoachView(g)!.rest).toBe(3);
    const m = managerOf(g, opp)!;
    // Oyunun başındaki "katılım" günü sayılmaz: karşılaşma ve transferler başlangıçtan sonra olsun.
    g.today += 30;
    m.memo = [{ club: USER, coach: -2, day: g.today - 10, kind: MEMO.guard, value: 2, conf: 90 }];
    expect(rivalCoachView(g)!.memory[0]!.turnover).toBe(0);
    const core = g.players.filter((p) => p.clubId === USER).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 14);
    for (const p of core.slice(0, 7)) p.joined = g.today - 5;
    expect(rivalCoachView(g)!.memory[0]!.turnover).toBe(50);
  });
});
