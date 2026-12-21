/**
 * §14 kabul testleri — basın, soyunma odası, yönetim:
 *  - maç içi plan değişikliği basına yansır: soru maçın gerçek kaydına (olay akışı ve plan kaydı) bağlıdır,
 *    kayıt yoksa soru da yoktur; yanıt hafızaya maçıyla ve planıyla girer, aynı gazeteci sonraki plan sorusunda
 *    önceki yanıtı hatırlar;
 *  - kaptan, genç oyuncu ve yeni transfer aynı açıklamaya farklı tepki verir;
 *  - yönetim güveninin değişimi gerekçe başlıklarına (lig, Avrupa, kupa, mali durum, sözler, basın) göre dökülür.
 * Senaryolar oyunun kendi akışıyla kurulur (yeni oyun → ilk maç → izlenen maçta plan değişikliği → maç sonu toplantısı).
 */

import { describe, expect, it } from 'vitest';
import { ageOn } from '../core/gameDate';
import { BALANCE } from '../balance';
import { COACH, EV, type MatchEvent, type MatchReport } from '../match/types';
import { H } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { GameState, Player } from '../model/state';
import { finishUserMatch, startUserMatch, stepUserMatch, userMatchPlan, userSide } from '../sim/userMatch';
import { PLAN } from '../tactics/plans';
import { findSeed, newGame, playToFirstMatch } from '../testkit';
import { BOARD_SOURCE, careerView } from '../views/career';
import { mediaView, pressView } from '../views/press';
import { BOARD_NOTE, logBoard } from './board';
import { answerPress, AUDIENCE, captainOf, openPress, PRESS_EVENT, pressEffect } from './press';
import { PLAN_STORY, planStory } from './pressPlan';

const P = BALANCE.press;

// ---------------------------------------------------------------------------------------------
// Kayıttan öykü (birim)

const ev = (m: number, t: number, s: number, x = 0): MatchEvent => ({ m, a: 0, t, s, p: -1, q: -1, z: 0, x });

function report(events: MatchEvent[], plans: number[] = []): MatchReport {
  const score: [number, number] = [0, 0];
  for (const e of events) if (e.t === EV.goal) score[e.s as 0 | 1]++;
  return { events, plans, score } as unknown as MatchReport;
}

describe('§14 — plan öyküsü yalnızca maç kaydından okunur', () => {
  it("65'te 1-0 öndeyken Rölanti, 85'te yenen gol: dakika, skor, gol ve eşit dilimde rakibin girişleri", () => {
    const events = [
      ev(20, EV.goal, 0),
      ev(50, EV.entry, 1), ev(58, EV.shotOff, 1), ev(64, EV.entry, 1),
      ev(65, EV.tactic, 0, PLAN.hold + 1),
      ev(70, EV.entry, 1), ev(72, EV.shotSaved, 1), ev(80, EV.entry, 1), ev(84, EV.entry, 1), ev(85, EV.goal, 1),
      ev(88, EV.entry, 1),
    ];
    const story = planStory(report(events, [0, 0, 0, 2, 0, 0, 1, 0, 2, 0, 65, 0, PLAN.hold, 2, 0]), 0)!;
    expect(story).toMatchObject({
      kind: PLAN_STORY.held, minute: 65, plan: PLAN.hold, formation: 2, score: [1, 0], goal: { m: 85, a: 0 }, final: [1, 1], window: 20,
    });
    // Önceki 20 dk (45..65): 2 giriş, 1 şut; değişiklikten gole kadar: 3 giriş, 2 şut (gol dâhil). 88'deki giriş sayılmaz.
    expect(story.before).toEqual([2, 1]);
    expect(story.after).toEqual([3, 2]);
    // Deplasman takımının gözüyle aynı kayıt bir öykü değildir (rakip öndeyken koruyan plana o geçmedi).
    expect(planStory(report(events), 1)).toBeNull();
  });

  it('öykü yoksa soru da yok: berabereyken korumak, golden sonra değişiklik, gol gelmemesi, araya giren yardımcı', () => {
    const goal20 = ev(20, EV.goal, 0);
    const hold = (m: number) => ev(m, EV.tactic, 0, PLAN.hold + 1);
    expect(planStory(report([hold(65), ev(85, EV.goal, 1)]), 0)).toBeNull();
    expect(planStory(report([goal20, ev(60, EV.goal, 1), hold(65)]), 0)).toBeNull();
    expect(planStory(report([goal20, hold(65)]), 0)).toBeNull();
    // Yalnızca ayar değişikliği (x = 0) plan değişikliği sayılmaz.
    expect(planStory(report([goal20, ev(65, EV.tactic, 0, 0), ev(85, EV.goal, 1)]), 0)).toBeNull();
    // Kullanıcı 65'te korumaya geçti, 75'te yeniden Dengeli'ye döndü: 85'teki gol Rölanti'ye yazılmaz.
    expect(planStory(report([goal20, hold(65), ev(75, EV.tactic, 0, PLAN.balanced + 1), ev(85, EV.goal, 1)]), 0)).toBeNull();
    // Maçı izlemeden bitirince yardımcı planı değiştirdiyse öykü düşer.
    expect(planStory(report([goal20, hold(65), ev(75, EV.coach, 0, COACH.planSwitch), ev(85, EV.goal, 1)]), 0)).toBeNull();
    // Koruyan plana geçtikten sonra kendi golü öyküyü bitirmez: ilk yenen gol sayılır.
    expect(planStory(report([goal20, hold(65), ev(70, EV.goal, 0), ev(85, EV.goal, 1)]), 0)).toMatchObject({ score: [1, 0], goal: { m: 85 } });
  });

  it('geride ya da berabereyken hücum planına geçip gol atmak öbür öyküdür', () => {
    const events = [ev(30, EV.goal, 0), ev(60, EV.tactic, 1, PLAN.attack + 1), ev(62, EV.entry, 1), ev(66, EV.goal, 1)];
    expect(planStory(report(events), 1)).toMatchObject({ kind: PLAN_STORY.turned, minute: 60, score: [0, 1], goal: { m: 66 }, window: 6, after: [1, 1] });
  });
});

// ---------------------------------------------------------------------------------------------
// Oyunun akışıyla: izlenen maçta değişiklik → maç sonu toplantısı

/**
 * Kullanıcı ilk maçını izler; 65. dakikada öndeyse Rölanti'ye geçer ve maçı sonuna kadar izler (yardımcıya
 * bırakmaz). Rakip sonra gol attıysa ve maç sonu toplantısında plan sorusu varsa durum döner.
 */
function heldAndConceded(seed: string): GameState | null {
  const g = newGame(seed, 5);
  playToFirstMatch(g);
  const fixture = g.fixtures[(g.pending as { fixture: number }).fixture]!;
  const side = userSide(g, fixture);
  const ms = startUserMatch(g);
  for (let guard = 0; guard < 40 && !(ms.period === 3 && ms.sec >= 65 * 60); guard++) stepUserMatch(g, Math.min(600, Math.max(1, 65 * 60 - ms.sec)));
  const score = [0, 0];
  for (const e of ms.events) if (e.t === EV.goal) score[e.s]!++;
  if (score[side]! <= score[1 - side]!) return null;
  userMatchPlan(g, PLAN.hold);
  for (let guard = 0; guard < 60 && ms.period !== 4; guard++) stepUserMatch(g, 600);
  finishUserMatch(g);
  return g.press?.topics.includes(PRESS_EVENT.planChange) ? g : null;
}

describe('§14 — plan değişikliği basına maçın gerçek kaydıyla yansır', () => {
  it("öndeyken Rölanti'ye geçip gol yiyen menajere plan sorulur; soru, not ve hafıza maç kaydıyla birebir", () => {
    let state: GameState | null = null;
    findSeed('basin-plan-23-19', (seed) => (state = heldAndConceded(seed)) !== null, 40);
    const g = state! as GameState;
    const report = g.lastMatch!;
    const side = report.clubs[0] === g.user.clubId ? 0 : 1;
    const fixture = g.fixtures[report.fixture]!;

    // Kayıttaki gerçekler: kullanıcının değişikliği (olay ve plan kaydı) ve ondan sonraki ilk rakip golü.
    const at = report.events.findIndex((e) => e.t === EV.tactic && e.s === side && e.x === PLAN.hold + 1);
    const change = report.events[at]!;
    const conceded = report.events.slice(at + 1).find((e) => e.t === EV.goal && e.s !== side)!;
    const goalsBefore = report.events.slice(0, at).filter((e) => e.t === EV.goal);
    const logged: number[][] = [];
    for (let i = 0; i + 4 < report.plans.length; i += 5) logged.push(report.plans.slice(i, i + 5));
    expect(logged).toContainEqual([change.m, side, PLAN.hold, expect.any(Number), expect.any(Number)]);
    expect(change.m).toBeGreaterThanOrEqual(65);

    // Soru: kim soruyor, hangi dakika; görünüm: plan, skor, gol dakikası, dilimler — hepsi kayıttan.
    const i = g.press!.topics.indexOf(PRESS_EVENT.planChange);
    expect(g.press!.asks[i]).toMatchObject({ player: -1, n: change.m });
    const q = pressView(g)!.questions[i]!;
    expect(q.event).toBe(true);
    expect(q.plan).toMatchObject({
      kind: PLAN_STORY.held, minute: change.m, added: change.a, plan: 'hold',
      score: [goalsBefore.filter((e) => e.s === side).length, goalsBefore.filter((e) => e.s !== side).length],
      goal: { m: conceded.m, a: conceded.a }, final: [report.score[side], report.score[1 - side]], earlier: null,
    });
    expect(q.plan!.score[0]).toBeGreaterThan(q.plan!.score[1]);
    // Değişiklikten gole kadarki dilimde rakibin en az bir şutu (golün kendisi) vardır.
    expect(q.plan!.after[1]).toBeGreaterThanOrEqual(1);

    // Yanıt: hafızaya maçıyla ve geçilen planla girer; basın hafızasında rakibin adıyla görünür.
    const asker = g.press!.asks[i]!.journalist;
    answerPress(g, g.press!.topics.map((t) => (t === PRESS_EVENT.planChange ? 2 : 1)));
    const memory = g.media.log.find((m) => m.topic === PRESS_EVENT.planChange)!;
    expect(memory).toMatchObject({ journalist: asker, fixture: fixture.id, ref: PLAN.hold, tone: 2, player: -1 });
    const opponent = g.clubs[fixture.home === g.user.clubId ? fixture.away : fixture.home]!.name;
    expect(mediaView(g).memory.find((m) => m.topic === PRESS_EVENT.planChange)).toMatchObject({ club: opponent, tone: 2, reply: true });
    expect(stateProblems(g, 5)).toEqual([]);

    // Aynı gazeteci: plan sorusu yeniden açılırsa onu soran yine o gazetecidir. Aynı maçın kaydı "daha önce"
    // sayılmaz; önceki bir maçta sorulmuş olsaydı (kaydın maçı başka) önceki yanıt hatırlatılır.
    openPress(g, fixture, 1);
    const j = g.press!.topics.indexOf(PRESS_EVENT.planChange);
    expect(g.press!.asks[j]!.journalist).toBe(asker);
    expect(pressView(g)!.questions[j]!.plan!.earlier).toBeNull();
    const earlierFixture = g.fixtures.find((f) => f.id !== fixture.id && (f.home === g.user.clubId || f.away === g.user.clubId))!;
    memory.fixture = earlierFixture.id;
    expect(pressView(g)!.questions[j]!.plan!.earlier).toMatchObject({ topic: PRESS_EVENT.planChange, tone: 2 });
  }, 120_000);

  it('plan değiştirilmeyen maçta plan sorusu yoktur', () => {
    const g = newGame('basin-plan-23', 5);
    playToFirstMatch(g);
    startUserMatch(g);
    const ms = g.live!;
    for (let guard = 0; guard < 60 && ms.period !== 4; guard++) stepUserMatch(g, 600);
    finishUserMatch(g);
    expect(planStory(g.lastMatch!, g.lastMatch!.clubs[0] === g.user.clubId ? 0 : 1)).toBeNull();
    expect(g.press?.topics ?? []).not.toContain(PRESS_EVENT.planChange);
    expect(g.press?.topics ?? []).not.toContain(PRESS_EVENT.planTurn);
  }, 60_000);
});

// ---------------------------------------------------------------------------------------------
// Soyunma odası: aynı açıklama, farklı gözler

describe('§14 — kaptan, genç oyuncu ve yeni transfer aynı açıklamaya farklı tepki verir', () => {
  it('maç önü iddialı / temkinli ve maç sonu eleştirel yanıtta üç grup ayrışır; kişilik payı ölçekler', () => {
    const state = newGame('basin-kaptan', 0);
    playToFirstMatch(state);
    const club = state.clubs[0]!;
    const lineup = new Set(club.tactic.slots.map((s) => s.player));
    const squad = state.players.filter((p) => p.clubId === 0 && p.loan === null).sort((a, b) => b.ca - a.ca || a.id - b.id);
    // Senaryo elle kurulur: kaptan ilk 11'de oynayan en yetenekli yetişkin oyuncudur. (`captainOf` etkisi en yüksek
    // oyuncuyu seçer; bazı dünyalarda bu yedek bir kaleci olur ve ilk 11 önkoşulu tohuma bağlı kalırdı.)
    const captain = squad.find((p) => lineup.has(p.id) && ageOn(p.birth, state.today) > P.youthAge)!;
    club.tactic.captain = captain.id;
    expect(captainOf(state, club)!.id).toBe(captain.id);
    const signing = squad.find((p) => p.id !== captain.id && lineup.has(p.id) && ageOn(p.birth, state.today) > P.youthAge)!;
    signing.deals.push({ day: state.today - 10, from: 1, to: 0, fee: 1_500_000, kind: 'transfer', value: signing.value, later: 0, months: 0, bonus: 0, sellOn: 0 });
    const young = squad.slice(P.starTop).find((p) => p.id !== captain.id && ageOn(p.birth, state.today) <= P.youthAge && p.deals.every((d) => d.to !== 0 || d.kind === 'youth'))!;
    const neutral = (p: Player) => {
      p.hidden = p.hidden.map(() => 10);
      p.contract!.role = 2;
    };
    for (const p of [captain, signing, young]) neutral(p);

    const delta = (effect: ReturnType<typeof pressEffect>, p: Player) => effect.reactions.find((r) => r.player === p.id)?.delta ?? 0;
    const group = (effect: ReturnType<typeof pressEffect>, p: Player) => effect.reactions.find((r) => r.player === p.id)?.group ?? AUDIENCE.none;
    const signs = (effect: ReturnType<typeof pressEffect>) => [captain, young, signing].map((p) => Math.sign(delta(effect, p)));

    const bold = pressEffect(state, [2, 2]);
    expect([group(bold, captain), group(bold, young), group(bold, signing)]).toEqual([AUDIENCE.captain, AUDIENCE.youth, AUDIENCE.signing]);
    // İddialı: kaptan sahiplenir, genç baskı hisseder, yeni transfer heveslenir.
    expect(signs(bold)).toEqual([1, -1, 1]);
    // Temkinli: kaptan aldırmaz, genç rahatlar, yeni transfer güvensizlik sayar.
    expect(signs(pressEffect(state, [0, 0]))).toEqual([0, 1, -1]);

    // Maç sonu, eleştirel: kaptan ve genç ağır alır; sahiplenme: genç ve yeni transfer rahatlar, kaptan olağan sayar.
    finishUserMatch(state);
    openPress(state, state.fixtures[state.lastMatch!.fixture]!, 1);
    const n = state.press!.topics.length;
    const harsh = pressEffect(state, Array.from({ length: n }, () => 0));
    const kind = pressEffect(state, Array.from({ length: n }, () => 2));
    // Bu tohumda maç sonu toplantısı yalnızca genel sorulardan oluşur (olay sorusu kişisel pay eklemez).
    expect(state.press!.topics.every((t) => t < 6)).toBe(true);
    expect(signs(harsh)).toEqual([-1, -1, -1]);
    expect(signs(kind)).toEqual([0, 1, 1]);
    // Kişilik: aynı eleştiriyi hırslı, çabuk parlayan kaptan, sakin ve profesyonel kaptandan daha ağır alır.
    const trait = (p: Player, ambition: number, pro: number, temper: number) => {
      p.hidden = p.hidden.map(() => 10);
      p.hidden[H.ambition] = ambition;
      p.hidden[H.professionalism] = pro;
      p.hidden[H.temperament] = temper;
    };
    const zeros = Array.from({ length: n }, () => 0);
    trait(captain, 5, 18, 18);
    const calm = delta(pressEffect(state, zeros), captain);
    trait(captain, 18, 5, 4);
    const hot = delta(pressEffect(state, zeros), captain);
    expect(hot).toBeLessThan(calm);
    expect(calm).toBeLessThan(0);
  }, 60_000);
});

// ---------------------------------------------------------------------------------------------
// Yönetim: güven değişiminin gerekçe başlıkları

describe('§14 — yönetim güveni gerekçe başlıklarıyla dökülür', () => {
  it('lig, Avrupa, kupa, mali durum, sözler ve basın ayrı ayrı toplanır; toplam kayıtların toplamıdır', () => {
    const state = newGame('basin-yonetim', 0);
    playToFirstMatch(state);
    const club = state.clubs[0]!;
    club.board.notes = [];
    logBoard(state, club, BOARD_NOTE.leagueMonth, -3, 8, 12);
    logBoard(state, club, BOARD_NOTE.leagueSeason, 5, 8, 6);
    logBoard(state, club, BOARD_NOTE.europe, -4, 1, 3, 2);
    logBoard(state, club, BOARD_NOTE.cup, 6);
    logBoard(state, club, BOARD_NOTE.budget, -2, 1, 112);
    logBoard(state, club, BOARD_NOTE.pledge, -1, 2);
    logBoard(state, club, BOARD_NOTE.promise, 2, 1);
    logBoard(state, club, BOARD_NOTE.press, 1);
    const view = careerView(state);
    const by = Object.fromEntries(view.board.sources.map((s) => [s.source, [s.delta, s.count]]));
    expect(by).toEqual({
      [BOARD_SOURCE.league]: [2, 2], [BOARD_SOURCE.europe]: [-4, 1], [BOARD_SOURCE.cup]: [6, 1],
      [BOARD_SOURCE.finance]: [-2, 1], [BOARD_SOURCE.promises]: [1, 2], [BOARD_SOURCE.press]: [1, 1],
    });
    expect(view.board.sources.reduce((s, x) => s + x.delta, 0)).toBe(club.board.notes.reduce((s, x) => s + x.delta, 0));
    expect(view.board.since).not.toBeNull();
    // Gerçek akış: basın toplantısının etkisi "basın" başlığına düşer.
    club.board.notes = [];
    const effect = answerPress(state, [2, 2]);
    const press = careerView(state).board.sources.find((s) => s.source === BOARD_SOURCE.press)!;
    expect(press.delta).toBe(effect.board);
  }, 60_000);
});
