import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { hashValue } from '../core/hash';
import type { Fixture, GameState } from '../model/state';
import { advance } from '../sim/advance';
import { setUserTactic } from '../sim/userMatch';
import { ROLE } from '../staff/staff';
import { cloneTactic } from '../tactics/tactic';
import { newGame, play } from '../testkit';
import { answerValue, MEMO } from '../career/coachStyle';
import { managerOf } from '../career/managers';
import { isContinental } from '../comp/cup';
import { REACT } from '../match/reading';
import { ADVICE, FINDING, GOAL_FLAG, rivalAnalysisView, UNAVAILABLE } from './rivalAnalysis';

const USER = 3;

/** Yeni oyun; sıradaki maç ilk lig maçıdır (hazırlık maçları kurgunun dışında). */
function leagueGame(seed: string): ReturnType<typeof newGame> {
  const g = newGame(seed, USER);
  g.friendlies = [];
  return g;
}
const K = BALANCE.rivalAnalysis;

function nextFixture(g: GameState): Fixture {
  return g.fixtures.find((x) => !x.played && (x.home === USER || x.away === USER))!;
}

function nextOpponent(g: GameState) {
  const f = nextFixture(g);
  return g.clubs[f.home === USER ? f.away : f.home]!;
}

/** Maçı elle "oynanmış" yapar: goller [dakika, oyuncu, taraf] üçlüleri, skor bunlardan. */
function setResult(f: Fixture, goals: [number, number, number][]): void {
  f.played = true;
  f.goals = goals.flat();
  f.hg = goals.filter((x) => (x[2] & 1) === 0).length;
  f.ag = goals.length - f.hg;
}

function setAssistant(g: GameState, skill: number): void {
  const club = g.clubs[USER]!;
  const a = club.staff.find((s) => s.role === ROLE.assistant);
  if (a) { a.skill = skill; a.attrs = [skill, skill, skill]; }
  else throw new Error('yardımcı yok');
}

/**
 * Yapay geçmiş: rakip `count` maçta 3'er gol atar (çoğu 80. dakikada, çoğunu sol kanattaki aynı oyuncu), gol yemez;
 * ligin geri kalanında 20 maç 1-1 biter (30. dakika; her kulübün golleri farklı oyunculardan). Kullanıcının maçlarına dokunulmaz.
 */
function scenario(seed: string, count: number) {
  const g = leagueGame(seed);
  const opp = nextOpponent(g);
  const next = nextFixture(g);
  const star = opp.squad[0]!;
  const p = g.players.find((x) => x.id === star)!;
  p.pos = p.pos.map(() => 0);
  p.pos[7] = 20; // ML: rakibin solu, bizim sağımız
  const mine = g.fixtures.filter((f) => f.comp === opp.comp && f !== next && f.home !== USER && f.away !== USER && (f.home === opp.id || f.away === opp.id));
  for (const f of mine.slice(0, count)) {
    const side = f.home === opp.id ? 0 : 1;
    const other = opp.squad[1]!;
    setResult(f, [[80, star, side], [82, star, side], [20, other, side]]);
  }
  let filler = 0;
  const scored = new Map<number, number>();
  const scorer = (club: number): number => {
    const n = scored.get(club) ?? 0;
    scored.set(club, n + 1);
    return g.clubs[club]!.squad[n % 5]!;
  };
  for (const f of g.fixtures) {
    if (filler >= 20) break;
    if (f.played || f.comp !== opp.comp || f.home === USER || f.away === USER || f.home === opp.id || f.away === opp.id) continue;
    setResult(f, [[30, scorer(f.home), 0], [30, scorer(f.away), 1]]);
    filler++;
  }
  return { g, opp, star };
}

describe('D11 — rakip analizi', () => {
  it('rakibin oynanmış maçı yoksa bulgu uydurulmaz', () => {
    const g = leagueGame('d11-rakip-bos');
    const view = rivalAnalysisView(g)!;
    expect(view.opponent.id).toBe(nextOpponent(g).id);
    expect(view.matches).toBe(0);
    expect(view.findings).toEqual([]);
    expect(view.suggest).toBe(-1);
  });

  it('en büyük sapmalı en çok üç bulgu, gözlem sayısı, önlem ve risk', () => {
    const { g, star } = scenario('d11-rakip', 3);
    const view = rivalAnalysisView(g)!;
    expect(view.matches).toBe(3);
    expect(view.findings.length).toBeLessThanOrEqual(K.maxFindings);
    const kinds = view.findings.map((f) => f.kind);
    expect(kinds).toEqual(expect.arrayContaining([FINDING.scoresMany, FINDING.lateGoals, FINDING.topScorer]));
    // Sıralama puanına (sapma × kanıt × önem) göre sıralı, her önlem ayrı bir ayarı değiştirir; kalanlar `more` içinde.
    const ranked = [...view.findings, ...view.more];
    for (let i = 1; i < view.findings.length; i++) expect(view.findings[i]!.score).toBeLessThanOrEqual(view.findings[i - 1]!.score);
    for (let i = 1; i < view.more.length; i++) expect(view.more[i]!.score).toBeLessThanOrEqual(view.more[i - 1]!.score);
    expect(ranked.every((f) => f.dev >= K.minDev)).toBe(true);
    expect(new Set(view.findings.map((f) => f.measure.field)).size).toBe(view.findings.length);
    const scores = view.findings.find((f) => f.kind === FINDING.scoresMany)!;
    expect(scores).toMatchObject({ value: 300, matches: 3, events: 9, thin: false, unit: 'rate' });
    expect(scores.measure).toMatchObject({ field: 'mentality', value: 2 });
    const late = view.findings.find((f) => f.kind === FINDING.lateGoals)!;
    expect(late).toMatchObject({ value: 67, events: 6, matches: 3 });
    expect(late.measure.field).toBe('timeWasting');
    expect(late.risk).toEqual({ key: 'wasteForward', params: { pct: Math.round(BALANCE.match.wasteForward * 100) }, measured: true, coef: 'match.wasteForward' });
    const top = view.findings.find((f) => f.kind === FINDING.topScorer)!;
    expect(top).toMatchObject({ player: star, events: 6, value: 67, lane: 0 });
    // Rakibin sol kanat oyuncusu bizim sağımızdan gelir: sağ kanat kapatılır; bedeli öbür kanadın açılması.
    expect(top.measure).toMatchObject({ field: 'guard', value: 2 });
    expect(top.risk).toEqual({ key: 'openFlank', params: { pct: Math.round(BALANCE.match.guardFlank[1] * 100) }, measured: true, coef: 'match.guardFlank' });
  });

  it('az maça dayanan bulgu zayıf işaretlenir; iyi yardımcı ona dayanarak öneri vermez, vasat yardımcı verir', () => {
    const { g } = scenario('d11-rakip-ince', 2);
    const view = rivalAnalysisView(g)!;
    expect(view.findings.length).toBeGreaterThan(0);
    expect(view.findings.every((f) => f.thin && f.matches < K.thin)).toBe(true);
    setAssistant(g, BALANCE.staff.adviceSharp + 2);
    expect(rivalAnalysisView(g)).toMatchObject({ advice: ADVICE.thin, suggest: -1 });
    setAssistant(g, BALANCE.staff.adviceMin);
    const weak = rivalAnalysisView(g)!;
    expect(weak.advice).toBe(ADVICE.suggest);
    expect(weak.findings[weak.suggest]!.measure.applied).toBe(false);
    setAssistant(g, BALANCE.staff.adviceMin - 1);
    expect(rivalAnalysisView(g)).toMatchObject({ advice: ADVICE.none, suggest: -1 });
  });

  it('rakibin gizli taktiği ve sıradaki maç planı analizi değiştirmez', () => {
    const { g, opp } = scenario('d11-rakip-gizli', 3);
    opp.shown = [0, 3, 1, 0, 3, 1, 1, 3, 1];
    const before = JSON.stringify(rivalAnalysisView(g));
    Object.assign(opp.tactic, { mentality: 5, passing: 3, pressing: 1, defLine: 3, formation: 5, flank: 1, guard: 2, tempo: 1, plan: 2 });
    opp.tactic.slots.reverse();
    g.clubs[USER]!.tactic.slots.reverse();
    expect(JSON.stringify(rivalAnalysisView(g))).toBe(before);
  });

  it('analiz taktiğe dokunmaz: sorgulayıp bir gün ilerlemek sorgulamadan ilerlemekle aynı durumu verir', () => {
    const a = scenario('d11-rakip-yan', 3).g;
    const b = scenario('d11-rakip-yan', 3).g;
    setAssistant(a, 18);
    setAssistant(b, 18);
    const tactic = JSON.stringify(a.clubs[USER]!.tactic);
    for (let i = 0; i < 3; i++) rivalAnalysisView(a);
    expect(JSON.stringify(a.clubs[USER]!.tactic)).toBe(tactic);
    expect(hashValue(a)).toBe(hashValue(b));
    advance(a, { maxDays: 1 });
    advance(b, { maxDays: 1 });
    expect(JSON.stringify(a.clubs[USER]!.tactic)).toBe(JSON.stringify(b.clubs[USER]!.tactic));
    expect(hashValue(a)).toBe(hashValue(b));
  });

  it('öneriyi uygulamak olağan taktik komutundan geçer ve yalnızca adı geçen ayarı değiştirir', () => {
    const { g } = scenario('d11-rakip-uygula', 3);
    setAssistant(g, 18);
    const view = rivalAnalysisView(g)!;
    expect(view.advice).toBe(ADVICE.suggest);
    const finding = view.findings[view.suggest]!;
    const before = cloneTactic(g.clubs[USER]!.tactic);
    expect(finding.measure.field).not.toBeNull();
    setUserTactic(g, { ...cloneTactic(before), [finding.measure.field!]: finding.measure.value });
    const after = g.clubs[USER]!.tactic;
    const changed = (Object.keys(before) as (keyof typeof before)[]).filter((k) => JSON.stringify(before[k]) !== JSON.stringify(after[k]));
    expect(changed).toEqual([finding.measure.field]);
    expect(g.user.undo.length).toBeGreaterThan(0);
    const again = rivalAnalysisView(g)!;
    expect(again.findings.find((f) => f.kind === finding.kind)!.measure.applied).toBe(true);
    // Uygulanan önlem bir daha önerilmez (sıra önem düşünce değişebilir: bulgu türüne bakılır).
    expect(again.suggest < 0 ? -1 : again.findings[again.suggest]!.kind).not.toBe(finding.kind);
  });

  it('gerçek maçlardan sonra (oynanan lig haftaları) bulgular gözlem sayısıyla gelir', () => {
    const g = leagueGame('d11-rakip-gercek');
    const leagueRounds = () => g.fixtures.filter((f) => f.played && f.comp >= 0 && (f.home === USER || f.away === USER)).length;
    for (let guard = 0; guard < 60 && leagueRounds() < 2; guard++) play(g, 7);
    expect(leagueRounds()).toBeGreaterThanOrEqual(2);
    const view = rivalAnalysisView(g);
    expect(view).not.toBeNull();
    expect(view!.matches).toBeGreaterThan(0);
    expect(view!.matches).toBeLessThanOrEqual(K.window);
    // Tam motorla oynanan maçların golleri türü yazılı kaydedilir (V4.1): duran top / kafa bulgusunun dayanağı.
    const scored = g.fixtures.filter((f) => f.played && f.goals.length > 0 && f.goals.length === (f.hg + f.ag) * 3);
    expect(scored.length).toBeGreaterThan(0);
    for (const f of scored) for (let i = 2; i < f.goals.length; i += 3) expect(f.goals[i]! & GOAL_FLAG.typed).toBe(GOAL_FLAG.typed);
    expect(view!.typed).toBeLessThanOrEqual(view!.detailed);
    for (const f of [...view!.findings, ...view!.more]) {
      expect(f.matches).toBeGreaterThan(0);
      expect(f.dev).toBeGreaterThanOrEqual(K.minDev);
      expect(f.thin).toBe(f.matches < K.thin);
    }
  });

  it('V4.1: duran top ve hava topu bulgusu yalnızca türü yazılı gollerden; en iyi kafacı adıyla, tavsiye önlemin bedeli "ölçülmedi"', () => {
    const g = leagueGame('d11-rakip-duran');
    const opp = nextOpponent(g);
    const next = nextFixture(g);
    const [header, pen] = [opp.squad[2]!, opp.squad[3]!];
    const T = GOAL_FLAG.typed;
    const mine = g.fixtures.filter((f) => f.comp === opp.comp && f !== next && f.home !== USER && f.away !== USER && (f.home === opp.id || f.away === opp.id));
    for (const f of mine.slice(0, 4)) {
      const side = f.home === opp.id ? 0 : 1;
      setResult(f, [[10, header, side + T + GOAL_FLAG.header], [50, header, side + T + GOAL_FLAG.header], [60, pen, side + T + GOAL_FLAG.pen]]);
    }
    // Lig: türü yazılı, ayaktan atılmış goller (tipik kafa / duran top payı 0).
    let filler = 0;
    for (const f of g.fixtures) {
      if (filler >= 20) break;
      if (f.played || f.comp !== opp.comp || f.home === USER || f.away === USER || f.home === opp.id || f.away === opp.id) continue;
      setResult(f, [[30, g.clubs[f.home]!.squad[filler % 5]!, T], [40, g.clubs[f.away]!.squad[filler % 5]!, 1 + T]]);
      filler++;
    }
    const view = rivalAnalysisView(g)!;
    expect(view.typed).toBe(4);
    const all = [...view.findings, ...view.more];
    const aerial = all.find((f) => f.kind === FINDING.aerialFor)!;
    expect(aerial).toMatchObject({ value: 67, events: 8, matches: 4, source: 'typed', player: header, thin: false });
    expect(aerial.playerName).not.toBe('');
    expect(aerial.measure).toMatchObject({ field: null, applied: false });
    expect(aerial.risk).toMatchObject({ measured: false, params: {} });
    const sp = all.find((f) => f.kind === FINDING.setPieceFor)!;
    expect(sp).toMatchObject({ value: 33, events: 4, source: 'typed' });
    // Türü yazılmamış (eski) goller sayılmaz: bayrak silinince bulgu kalmaz.
    for (const f of mine.slice(0, 4)) for (let i = 2; i < f.goals.length; i += 3) f.goals[i] = f.goals[i]! & 1;
    const old = rivalAnalysisView(g)!;
    expect(old.typed).toBe(0);
    expect([...old.findings, ...old.more].some((f) => f.kind === FINDING.aerialFor || f.kind === FINDING.setPieceFor)).toBe(false);
    expect(old.unavailable).toEqual([...UNAVAILABLE]);
  });

  it('V4.1: rakiplerinin hocalarının saha notlarından kanat, arkaya ara pası ve pres bulguları; sayısal bedel katsayıdan', () => {
    const { g, opp } = scenario('d11-rakip-not', 4);
    const next = nextFixture(g);
    const mine = g.fixtures.filter((f) => f.played && f !== next && (f.home === opp.id || f.away === opp.id));
    let noted = 0;
    for (const f of mine) {
      const other = g.clubs[f.home === opp.id ? f.away : f.home]!;
      const manager = managerOf(g, other);
      if (!manager) continue;
      const memo = { club: opp.id, coach: -1, day: f.day };
      // Not tutanın solu (0) rakibin sağıdır: rakip sağdan geliyor; her maçta arkaya ara pasına tepki.
      manager.memo = [...(manager.memo ?? []), { ...memo, kind: MEMO.guard, value: 0, conf: 50 }, { ...memo, kind: MEMO.answer, value: answerValue(REACT.behind, 1, 0), conf: 60 }];
      noted++;
    }
    expect(noted).toBeGreaterThanOrEqual(3);
    // Ligin geri kalanında da not tutulan maçlar var (yalnızca sonuç notu): lig tipik değeri bunlardan.
    for (const f of g.fixtures) {
      if (!f.played || f.comp !== opp.comp || f.home === opp.id || f.away === opp.id || f.home === USER || f.away === USER) continue;
      const manager = managerOf(g, g.clubs[f.away]!);
      if (manager) manager.memo = [...(manager.memo ?? []), { club: f.home, coach: -1, day: f.day, kind: MEMO.result, value: 2, conf: 50 }];
    }
    // Kullanıcı önde oynuyor: arkaya ara pası bulgusu kullanıcının taktiğine göre önemli.
    g.clubs[USER]!.tactic.defLine = 3;
    const view = rivalAnalysisView(g)!;
    expect(view.notes).toBe(noted);
    const all = [...view.findings, ...view.more];
    const behind = all.find((f) => f.kind === FINDING.behind)!;
    expect(behind).toMatchObject({ value: 100, events: noted, matches: noted, source: 'notes', relevance: 150 });
    expect(behind.measure).toMatchObject({ field: 'defLine', value: 1, steps: 2, applied: false });
    expect(behind.risk).toEqual({ key: 'deepLine', params: { permille: Math.round(BALANCE.match.tact.lineGap * 1000) }, measured: true, coef: 'match.tact.lineGap' });
    const flank = all.find((f) => f.kind === FINDING.flankAttack)!;
    expect(flank).toMatchObject({ lane: 2, events: noted, source: 'notes' });
    // Rakibin sağı bizim solumuz: sol kanat kapatılır.
    expect(flank.measure).toMatchObject({ field: 'guard', value: 1 });
    // Önlem uygulanmışsa önemi düşer.
    g.clubs[USER]!.tactic.defLine = 1;
    const after = rivalAnalysisView(g)!;
    const b2 = [...after.findings, ...after.more].find((f) => f.kind === FINDING.behind)!;
    expect(b2.measure.applied).toBe(true);
    expect(b2.relevance).toBe(50);
    expect(b2.score).toBeLessThan(behind.score);
  });

  it('V4.1: rakip hocanın kendi hafızası ve maç planı analizi değiştirmez (yalnızca rakiplerinin notları okunur)', () => {
    const { g, opp } = scenario('d11-rakip-hafiza', 3);
    const before = JSON.stringify(rivalAnalysisView(g));
    const own = managerOf(g, opp);
    expect(own).toBeDefined();
    own!.memo = [...(own!.memo ?? []), { club: USER, coach: -2, day: g.today, kind: MEMO.guard, value: 0, conf: 90 }];
    Object.assign(own!, { pressing: 3, passing: 1, line: 3 });
    expect(JSON.stringify(rivalAnalysisView(g))).toBe(before);
  });

  it('V4.1: skor durumuna göre son dakikalar — öndeyken gol yeme', () => {
    const g = leagueGame('d11-rakip-skor');
    const opp = nextOpponent(g);
    const next = nextFixture(g);
    const mine = g.fixtures.filter((f) => f.comp === opp.comp && f !== next && f.home !== USER && f.away !== USER && (f.home === opp.id || f.away === opp.id));
    for (const f of mine.slice(0, 4)) {
      const side = f.home === opp.id ? 0 : 1;
      const other = f.home === opp.id ? f.away : f.home;
      setResult(f, [[20, opp.squad[0]!, side], [85, g.clubs[other]!.squad[0]!, 1 - side]]);
    }
    let filler = 0;
    for (const f of g.fixtures) {
      if (filler >= 20) break;
      if (f.played || f.comp !== opp.comp || f.home === USER || f.away === USER || f.home === opp.id || f.away === opp.id) continue;
      setResult(f, [[30, g.clubs[f.home]!.squad[0]!, 0], [30, g.clubs[f.home]!.squad[1]!, 0], [20, g.clubs[f.away]!.squad[0]!, 1]]);
      filler++;
    }
    const view = rivalAnalysisView(g)!;
    const slips = [...view.findings, ...view.more].find((f) => f.kind === FINDING.leadSlips)!;
    expect(slips).toMatchObject({ value: 100, matches: 4, events: 4, source: 'state' });
    expect(slips.typical).toBeLessThan(100);
  });

  it('kornerden goller: yalnız kornerden olup olmadığı yazılı maçlardan; önlem korner savunması ve kornere giden sayı', () => {
    const g = leagueGame('d11-rakip-korner');
    const opp = nextOpponent(g);
    const next = nextFixture(g);
    const T = GOAL_FLAG.typed + GOAL_FLAG.cornerKnown;
    const mine = g.fixtures.filter((f) => f.comp === opp.comp && f !== next && f.home !== USER && f.away !== USER && (f.home === opp.id || f.away === opp.id));
    for (const f of mine.slice(0, 4)) {
      const side = f.home === opp.id ? 0 : 1;
      const other = g.clubs[f.home === opp.id ? f.away : f.home]!;
      setResult(f, [[10, opp.squad[1]!, side + T + GOAL_FLAG.corner], [50, opp.squad[2]!, side + T], [70, other.squad[1]!, 1 - side + T + GOAL_FLAG.corner]]);
    }
    let filler = 0;
    for (const f of g.fixtures) {
      if (filler >= 20) break;
      if (f.played || f.comp !== opp.comp || f.home === USER || f.away === USER || f.home === opp.id || f.away === opp.id) continue;
      setResult(f, [[30, g.clubs[f.home]!.squad[filler % 5]!, T + (filler % 10 === 0 ? GOAL_FLAG.corner : 0)], [40, g.clubs[f.away]!.squad[filler % 5]!, 1 + T]]);
      filler++;
    }
    const all = () => {
      const view = rivalAnalysisView(g)!;
      return [...view.findings, ...view.more];
    };
    expect(all().find((f) => f.kind === FINDING.cornerFor)!).toMatchObject({ value: 50, matches: 4, events: 4, source: 'corners' });
    expect(all().find((f) => f.kind === FINDING.cornerFor)!.measure).toMatchObject({ field: 'pieces.def', value: 1, applied: false });
    const against = all().find((f) => f.kind === FINDING.cornerAgainst)!;
    expect(against).toMatchObject({ value: 100, events: 4, source: 'corners' });
    expect(against.measure).toMatchObject({ field: 'pieces.men', value: 2 });
    expect(against.risk).toMatchObject({ measured: true, params: { pct: Math.round(BALANCE.match.pieces.breakOut * 100) } });
    // Önlem taktikte zaten varsa öyle görünür.
    g.clubs[USER]!.tactic.pieces.def = 1;
    expect(all().find((f) => f.kind === FINDING.cornerFor)!.measure.applied).toBe(true);
    // Bilgi yazılmamış (eski) gol "kornerden değil" sayılmaz.
    for (const f of g.fixtures) for (let i = 2; i < f.goals.length; i += 3) f.goals[i] = f.goals[i]! & ~GOAL_FLAG.cornerKnown;
    expect(all().some((f) => f.kind === FINDING.cornerFor || f.kind === FINDING.cornerAgainst)).toBe(false);
  });

  it('takvim yükü: dinlenme günü, son iki haftadaki maç sayısı ve yakındaki Avrupa maçı; yoğun takvim bulgu olur', () => {
    const { g, opp } = scenario('d11-rakip-yuk', 3);
    const next = nextFixture(g);
    const day = next.day;
    const theirs = g.fixtures.filter((f) => f !== next && (f.home === opp.id || f.away === opp.id));
    for (const f of theirs) if (Math.abs(f.day - day) <= 30) f.day = day + 60;
    const quiet = rivalAnalysisView(g)!;
    expect(quiet.load).toMatchObject({ days: K.loadDays, recent: 0, euro: 0 });
    expect([...quiet.findings, ...quiet.more].some((f) => f.kind === FINDING.busy)).toBe(false);
    const others = theirs.filter((f) => !f.played).slice(0, 4);
    others.forEach((f, i) => (f.day = day - 3 * (i + 1)));
    g.cups.push({ ...g.cups[0]!, nation: -1 });
    expect(isContinental(g.cups.at(-1)!)).toBe(true);
    others[0]!.cup = g.cups.length - 1;
    const busy = rivalAnalysisView(g)!;
    expect(busy.load).toMatchObject({ rest: 3, recent: 4, euro: -3 });
    const finding = [...busy.findings, ...busy.more].find((f) => f.kind === FINDING.busy)!;
    expect(finding).toMatchObject({ value: 400, source: 'calendar', measure: { field: 'tempo', value: 3 } });
    others[0]!.day = day + 2;
    expect(rivalAnalysisView(g)!.load.euro).toBe(2);
  });
});
