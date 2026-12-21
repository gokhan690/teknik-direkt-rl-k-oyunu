import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { playToEnd } from '../match/engine';
import { COACH } from '../match/types';
import { A } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { prepareLineup, setupMatch } from '../sim/matchday';
import { newGame } from '../testkit';
import { coachStyle } from './coach';
import { coachLens, matchStyle, MEMO, memoryFor, noteMeeting, noteQuickMeeting, usableMemory } from './coachStyle';
import { dismiss, fillVacancies, managerOf, preferredFamily } from './managers';
import { planMatch } from './matchPlan';

/** Ölçülen sayıları test çıktısına yazar (motor tiplerinde `console` yok). */
declare const console: { log: (...args: unknown[]) => void };

const C = BALANCE.coachStyle;

/** Kullanıcının olmadığı ilk lig maçı (iki tarafta da YZ menajer). */
function aiFixture(g: GameState) {
  return g.fixtures.find((f) => f.comp >= 0 && f.home !== g.user.clubId && f.away !== g.user.clubId)!;
}

describe('C6 — hocanın anlayışı', () => {
  it('her menajerin ikinci diziliş ailesi, hattı ve eğilimleri sınırlar içinde, kimliğinden türetilmiş ve çeşitli', () => {
    const g = newGame('c6-anlayis');
    const seen = new Set<string>();
    for (const m of g.managers) {
      expect({ alt: m.alt, line: m.line, youth: m.youth, rotation: m.rotation, subs: m.subs }).toEqual(coachStyle(g.meta.seed, m.id, m.formation));
      expect(m.alt).not.toBe(m.formation);
      expect(m.line).toBeGreaterThanOrEqual(1);
      expect(m.line).toBeLessThanOrEqual(3);
      for (const v of [m.youth, m.rotation, m.subs]) {
        expect(Number.isInteger(v)).toBe(true);
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(5);
      }
      expect(m.memo).toEqual([]);
      seen.add(`${m.line}${m.youth}${m.rotation}${m.subs}`);
    }
    expect(seen.size).toBeGreaterThan(15);
    expect(stateProblems(g)).toEqual([]);
  });

  it('anlayış kulüp değiştiren hocayla taşınır; kulübün kimliği kulüpte kalır', () => {
    const g = newGame('c6-tasinir');
    const style = new Map(g.managers.map((m) => [m.id, [m.alt, m.line, m.youth, m.rotation, m.subs]]));
    const clubs = g.clubs.filter((c) => c.id !== g.user.clubId && c.manager !== null).slice(0, 6);
    const idents = new Map(clubs.map((c) => [c.id, { ...c.ident }]));
    for (const club of clubs) dismiss(g, club);
    for (const job of g.jobs) job.day = g.today - 30;
    fillVacancies(g);
    let moved = 0;
    for (const club of clubs) {
      expect(club.ident).toEqual(idents.get(club.id));
      const m = managerOf(g, club);
      if (!m) continue;
      expect([m.alt, m.line, m.youth, m.rotation, m.subs]).toEqual(style.get(m.id));
      moved++;
      // Yeni kulübün dizilişi hocanın iki ailesinden biridir.
      expect([m.formation, m.alt]).toContain(club.tactic.formation);
      expect(preferredFamily(g, club, m)).toBe(club.tactic.formation);
    }
    expect(moved).toBeGreaterThan(0);
  });

  it('gençlere güvenen hoca seçimde genci biraz öne çeker; rotasyoncu hoca yorgun oyuncuyu daha yorgun sayar', () => {
    const g = newGame('c6-goz');
    // Başlangıç kadrosu güce göre kesildiği için (zayıf gençler rezerv listesinde) ilk kulüpte genç oyuncu olmayabilir:
    // fikstür, hem genci hem yaşlısı olan ilk YZ kulübüdür (iddia aynı).
    const squadOfClub = (id: number) => g.players.filter((p) => p.clubId === id);
    const club = g.clubs.find(
      (c) => c.id !== g.user.clubId && c.manager !== null && squadOfClub(c.id).some((p) => ageOn(p.birth, g.today) <= C.youthAge) && squadOfClub(c.id).some((p) => ageOn(p.birth, g.today) > C.youthAge),
    )!;
    const m = managerOf(g, club)!;
    const squad = squadOfClub(club.id);
    const young = squad.find((p) => ageOn(p.birth, g.today) <= C.youthAge)!;
    const old = squad.find((p) => ageOn(p.birth, g.today) > C.youthAge)!;
    expect(young).toBeDefined();
    old.cond = 80;
    const look = (youth: number, rotation: number) => {
      Object.assign(m, { youth, rotation });
      club.ident.youth = 3;
      const lens = coachLens(g, club, squad);
      return { young: lens.find((p) => p.id === young.id)!.cond, old: lens.find((p) => p.id === old.id)!.cond };
    };
    const base = look(3, 3);
    expect(base).toEqual({ young: young.cond, old: 80 });
    expect(look(5, 3).young).toBe(young.cond + 2 * C.youthCond);
    expect(look(1, 3).young).toBe(young.cond - 2 * C.youthCond);
    expect(look(3, 5).old).toBeLessThan(80);
    expect(look(3, 1).old).toBeGreaterThan(80);
    // Oyuncunun kendisi değişmez.
    expect(old.cond).toBe(80);
    // Kullanıcının kulübünde gözlük yoktur.
    expect(coachLens(g, g.clubs[g.user.clubId]!, squad)).toBe(squad);
  });

  it('gençlere çok güvenen hocayla genç oyuncular sezon boyunca daha çok ilk 11 seçilir', () => {
    const g = newGame('c6-genc-sure');
    const fixtures = g.fixtures.filter((f) => f.comp >= 0 && f.home !== g.user.clubId && f.away !== g.user.clubId).slice(0, 30);
    const count = (youth: number): number => {
      let n = 0;
      for (const f of fixtures) {
        const club = g.clubs[f.home]!;
        managerOf(g, club)!.youth = youth;
        prepareLineup(g, club, 0, f);
        for (const slot of club.tactic.slots) {
          const p = g.players.find((x) => x.id === slot.player);
          if (p && ageOn(p.birth, g.today) <= C.youthAge) n++;
        }
      }
      return n;
    };
    const low = count(1);
    const high = count(5);
    console.log(`C6 genç ilk 11 (30 kadro): güven 1 → ${low}, güven 5 → ${high}`);
    expect(high).toBeGreaterThan(low);
  });
});

describe('C6 — rakip hafızası', () => {
  /** YZ–YZ maçını oynatır; ev sahibi hocanın yediği kanadı belirgin kılar ve hafızaya yazar. */
  function meeting(seed: string) {
    const g = newGame(seed);
    const fixture = aiFixture(g);
    const home = g.clubs[fixture.home]!;
    const away = g.clubs[fixture.away]!;
    const coach = managerOf(g, home)!;
    coach.adapt = 5;
    const ms = setupMatch(g, fixture, false, [true, true]);
    playToEnd(ms);
    // Ev sahibi sol kanadından belirgin biçimde tehlike yemiş olsun (sayaç motorun kendi sayacıdır).
    ms.teams[0].danger = [9, 1, 1];
    noteMeeting(g, ms);
    return { g, fixture, home, away, coach };
  }

  it('maçtan sonra yediği kanadı tarih ve güvenle saklar; rövanşta o kanadı kapalı başlatır', () => {
    const { g, home, away, coach } = meeting('c6-hafiza');
    const memo = coach.memo.filter((m) => m.club === away.id);
    const guard = memo.find((m) => m.kind === MEMO.guard)!;
    expect(guard).toMatchObject({ value: 0, day: g.today, coach: away.manager });
    expect(guard.conf).toBeGreaterThanOrEqual(C.memoUse);
    // Maç içi tepkiler (MEMO.react) ve rakibin cevapları (M1b, MEMO.answer) ayrı sayılır; cevaplar en çok `answerMax`.
    expect(memo.filter((m) => m.kind !== MEMO.react && m.kind !== MEMO.answer).length).toBeLessThanOrEqual(2);
    expect(memo.filter((m) => m.kind === MEMO.answer).length).toBeLessThanOrEqual(C.answerMax);
    expect(coach.subMins.length).toBe(1);
    prepareLineup(g, home);
    prepareLineup(g, away);
    const plan = planMatch(g, home, away, false);
    expect(plan.notes.some((n) => n.why === 'memoGuard' && n.field === 'guard' && n.to === 1)).toBe(true);
    expect(plan.tactic.guard).toBe(1);
    expect(plan.log).toContain(COACH.planMemo);
  });

  it('bulgunun etkisi zamanla ve rakibin hocası değişince azalır; uyumsuz hoca hafızayı kullanmaz', () => {
    const { g, home, away, coach } = meeting('c6-hafiza-sonum');
    const fresh = usableMemory(g, coach, away);
    expect(fresh.some((f) => f.kind === MEMO.guard)).toBe(true);
    const start = g.today;
    g.today = start + Math.round(C.memoDays / 2);
    const half = memoryFor(g, coach, away).find((f) => f.kind === MEMO.guard)!;
    expect(half.weight).toBeLessThan(fresh.find((f) => f.kind === MEMO.guard)!.weight);
    g.today = start + C.memoDays;
    expect(usableMemory(g, coach, away)).toEqual([]);
    g.today = start;
    // Rakibin hocası değişti: bulgu zayıflar.
    dismiss(g, away);
    for (const job of g.jobs) job.day = g.today - 30;
    fillVacancies(g);
    const after = memoryFor(g, coach, away).find((f) => f.kind === MEMO.guard)!;
    expect(after.coachChanged).toBe(true);
    expect(after.weight).toBeLessThan(fresh.find((f) => f.kind === MEMO.guard)!.weight);
    // Uyumsuz hoca kendi oyununu oynar.
    coach.adapt = 1;
    prepareLineup(g, home);
    prepareLineup(g, away);
    expect(planMatch(g, home, away, false).notes.some((n) => n.why.startsWith('memo'))).toBe(false);
  });

  it('kullanıcıya karşı hazırlık yalnızca sahada görülenden: kullanıcının gizli talimatı ve açıklanmamış kadrosu planı değiştirmez', () => {
    const g = newGame('c6-kullanici', 3);
    const user = g.clubs[3]!;
    const fixture = g.fixtures.find((f) => f.comp >= 0 && (f.home === 3 || f.away === 3))!;
    const opp = g.clubs[fixture.home === 3 ? fixture.away : fixture.home]!;
    managerOf(g, opp)!.adapt = 5;
    prepareLineup(g, opp);
    prepareLineup(g, user);
    const first = planMatch(g, opp, user, fixture.home === opp.id);
    Object.assign(user.tactic, { pressing: 3, passing: 3, mentality: 5, flank: 2, guard: 1, defLine: 3 });
    const second = planMatch(g, opp, user, fixture.home === opp.id);
    expect(second.notes).toEqual(first.notes);
    expect(second.estimate).toEqual(first.estimate);
  });
});

describe('V4.1 / M1 — hafıza, yük ve maç içi anlayış', () => {
  it('maça taşınan anlayış [değişiklik, hat, pres, pas]', () => {
    const g = newGame('m1-anlayis');
    const club = g.clubs[aiFixture(g).home]!;
    const m = managerOf(g, club)!;
    expect(matchStyle(g, club)).toEqual([m.subs, m.line, m.pressing, m.passing]);
    expect(matchStyle(g, g.clubs[g.user.clubId]!)).toBeNull();
  });

  it('hızlı modelin maçı hafızaya yalnızca sonucu yazar; rakibin kadrosu değiştikçe hafıza zayıflar', () => {
    const g = newGame('m1-hizli-hafiza');
    const fixture = aiFixture(g);
    const home = g.clubs[fixture.home]!;
    const away = g.clubs[fixture.away]!;
    noteQuickMeeting(g, home, away, 3, 0);
    const memo = managerOf(g, home)!.memo.filter((x) => x.club === away.id);
    expect(memo).toHaveLength(1);
    expect(memo[0]).toMatchObject({ kind: MEMO.result, value: 3, day: g.today });
    expect(managerOf(g, away)!.memo.find((x) => x.club === home.id)).toMatchObject({ kind: MEMO.result, value: -3 });
    // Tek farklı maç iz bırakmaz (yalnızca o rakibin eski kaydı silinir).
    noteQuickMeeting(g, home, away, 1, 0);
    expect(managerOf(g, home)!.memo.filter((x) => x.club === away.id)).toHaveLength(0);
    noteQuickMeeting(g, home, away, 4, 1);
    const fresh = memoryFor(g, managerOf(g, home), away)[0]!;
    expect(fresh.turnover).toBe(0);
    // Rakibin en iyi oyuncularının yarısı o maçtan sonra gelmiş olsun: hafıza o kadar zayıflar.
    const core = g.players.filter((p) => p.clubId === away.id).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 14);
    for (const p of core.slice(0, 7)) p.joined = g.today + 1;
    g.today += 2;
    const later = memoryFor(g, managerOf(g, home), away)[0]!;
    expect(later.turnover).toBeCloseTo(0.5, 5);
    expect(later.weight).toBeLessThan(fresh.weight * 0.55);
  });

  it('maç önü analiz: kendi Avrupa yükü presi düşürür, hava topu üstünlüğü pası uzatır (karar kaydıyla)', () => {
    const g = newGame('m1-yuk');
    const fixture = aiFixture(g);
    const home = g.clubs[fixture.home]!;
    const away = g.clubs[fixture.away]!;
    const coach = managerOf(g, home)!;
    coach.adapt = 5;
    prepareLineup(g, home);
    prepareLineup(g, away);
    home.tactic.pressing = 3;
    const free = planMatch(g, home, away, true, undefined, false);
    const loaded = planMatch(g, home, away, true, undefined, true);
    expect(loaded.tactic.pressing).toBeLessThan(free.tactic.pressing);
    expect(loaded.notes.some((n) => n.why === 'load')).toBe(true);
    expect(loaded.log).toContain(COACH.planLoad);
    // Hava topu: ev sahibinin ilk 11'i havada belirgin güçlü olsun.
    for (const slot of home.tactic.slots) {
      const p = g.players.find((x) => x.id === slot.player);
      // Özellikler iç ölçekte (10..200; ekranda 1..20): ekranda 20'ye 8.
      if (p) [p.attrs[A.jumping], p.attrs[A.heading], p.attrs[A.strength]] = [200, 200, 200];
    }
    for (const slot of away.tactic.slots) {
      const p = g.players.find((x) => x.id === slot.player);
      if (p) [p.attrs[A.jumping], p.attrs[A.heading], p.attrs[A.strength]] = [80, 80, 80];
    }
    home.tactic.passing = 2;
    const air = planMatch(g, home, away, true);
    expect(air.notes.some((n) => n.why === 'aerial')).toBe(true);
    expect(air.log).toContain(COACH.planAir);
    // Gizli bilgi: rakibin talimatları kararı değiştirmez.
    Object.assign(away.tactic, { pressing: 1, passing: 1, mentality: 1, flank: 2 });
    expect(planMatch(g, home, away, true).log).toEqual(air.log);
  });
});
