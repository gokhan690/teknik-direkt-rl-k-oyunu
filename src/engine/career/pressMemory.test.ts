import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { H } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { GameState, Player, SquadRole } from '../model/state';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { autoPickUserLineup, finishUserMatch } from '../sim/userMatch';
import { deserializeGame, serializeGame } from '../save/save';
import { fixtureDisc } from '../player/stats';
import { findSeed, newGame, playToFirstMatch, resolveStop } from '../testkit';
import { canPlay, findPlayer } from '../world/lookup';
import {
  answerPress, captainOf, openPress, OUTLET, personalDelta, PLEDGE, PRESS_EVENT, pressEffect, reactionKey, resetPressForNewClub, resultRun,
} from './press';

const P = BALANCE.press;
const clone = (state: GameState): GameState => JSON.parse(JSON.stringify(state)) as GameState;

/** Sıradaki kullanıcı maçının sabahına kadar ilerler. */
function toMatch(state: GameState): void {
  for (let guard = 0; guard < 80 && state.pending?.kind !== 'match'; guard++) {
    const result = advance(state, { maxDays: 30 });
    if (result.stop !== 'match') resolveStop(state, result.stop);
  }
  expect(state.pending?.kind).toBe('match');
}

/** Geçerli bir 11 kurar; `id` oyuncusunu ilk 11'e alır ya da kadro dışı bırakır. */
function pick(state: GameState, id: number, starts: boolean): void {
  autoPickUserLineup(state);
  const tactic = state.clubs[state.user.clubId]!.tactic;
  const slot = tactic.slots.find((s) => s.player === id);
  if (starts && !slot) {
    const target = tactic.slots[tactic.slots.length - 1]!;
    const out = target.player!;
    target.player = id;
    tactic.bench = tactic.bench.map((b) => (b === id ? out : b));
  } else if (!starts) {
    if (slot) {
      const sub = tactic.bench.find((b) => b !== id)!;
      slot.player = sub;
      tactic.bench = tactic.bench.filter((b) => b !== sub);
    }
    tactic.bench = tactic.bench.filter((b) => b !== id);
  }
}

/** Maçı oynar; `id` ilk 11'de başlamışsa true. */
function playMatch(state: GameState, id: number, starts: boolean): void {
  pick(state, id, starts);
  finishUserMatch(state);
}

function fitToday(state: GameState, id: number): boolean {
  const club = state.clubs[state.user.clubId]!;
  const fixture = state.fixtures[(state.pending as { fixture: number }).fixture]!;
  return canPlay(state, club, findPlayer(state, id)!, fixtureDisc(state, fixture));
}

function topicIndex(state: GameState, topic: number): number {
  return state.press ? state.press.topics.indexOf(topic) : -1;
}

function tonesFor(state: GameState, topic: number, tone: number): number[] {
  return state.press!.topics.map((t) => (t === topic ? tone : 1));
}

/** Kaptanı belirler ve basın onu sorana kadar (oynayabilir durumdayken üç maç) kadro dışı bırakır. */
function benchCaptainUntilAsked(seed: string): { state: GameState; captain: Player } | null {
  const state = newGame(seed, 0);
  playToFirstMatch(state);
  const club = state.clubs[0]!;
  const captain = captainOf(state, club)!;
  club.tactic.captain = captain.id;
  for (let match = 0; match < 12; match++) {
    if (topicIndex(state, PRESS_EVENT.captainBenched) >= 0) return { state, captain };
    playMatch(state, captain.id, false);
    toMatch(state);
  }
  return null;
}

describe('basın hafızası: kaptan senaryosu', () => {
  // Kayıtlı senaryo: kaptan sağlamken üç maç üst üste ilk 11'e alınmaz, dördüncü maçın sabahı yerel muhabir sorar.
  const seed = findSeed('kaptan', (s) => {
    const run = benchCaptainUntilAsked(s);
    return run !== null && run.state.media.bench.missed === P.benchMatches && fitToday(run.state, run.captain.id);
  });
  const base = benchCaptainUntilAsked(seed)!;

  it('yerel muhabir üç maçtır yedek kalan kaptanı sorar', () => {
    const { state, captain } = base;
    const i = topicIndex(state, PRESS_EVENT.captainBenched);
    const ask = state.press!.asks[i]!;
    expect(ask).toMatchObject({ player: captain.id, n: P.benchMatches });
    const journalist = state.media.journalists[ask.journalist]!;
    expect(journalist).toMatchObject({ outlet: OUTLET.local, club: 0, trust: P.trustStart });
    const view = runQuery(state, 'press')!;
    expect(view.questions[i]).toMatchObject({ topic: PRESS_EVENT.captainBenched, event: true, n: P.benchMatches, player: { id: captain.id } });
    expect(view.questions[i]!.journalist!.name).toBe(`${journalist.first} ${journalist.last}`);
    expect(runQuery(state, 'media').captain).toMatchObject({ id: captain.id, missed: P.benchMatches });
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('"gelecek hafta oynayacak" yanıtı kaptana ve tarihe bağlı bir söz olur', () => {
    const state = clone(base.state);
    const captain = findPlayer(state, base.captain.id)!;
    const today = state.fixtures[state.press!.fixture]!;
    const next = state.fixtures.find((f) => !f.played && f.id !== today.id && f.day > today.day && (f.home === 0 || f.away === 0))!;
    const morale = captain.morale;
    const outcome = answerPress(state, tonesFor(state, PRESS_EVENT.captainBenched, 2));
    expect(outcome.pledge).toMatchObject({ player: captain.id, due: Math.min(next.day, state.today + P.pledgeMaxDays) });
    expect(outcome.pledge!.date.dayNumber).toBe(outcome.pledge!.due);
    expect(outcome.reactions[0]).toMatchObject({ player: captain.id });
    expect(outcome.reactions[0]!.delta).toBeGreaterThan(0);
    expect(captain.morale).toBe(Math.min(100, morale + outcome.morale + outcome.reactions[0]!.delta));
    expect(state.media.pledges).toEqual([{ player: captain.id, journalist: state.media.journalists.find((j) => j.outlet === OUTLET.local)!.id, made: state.today, due: outcome.pledge!.due, missed: 0, excuse: -1 }]);
    // Aynı toplantıda başka konular da kaydedilebilir; kaptan sorusunun kaydı bugünün kayıtları arasındadır.
    expect(state.media.log.find((m) => m.day === state.today && m.topic === PRESS_EVENT.captainBenched)).toMatchObject({ topic: PRESS_EVENT.captainBenched, player: captain.id, tone: 2, pledge: PLEDGE.open });
    const media = runQuery(state, 'media');
    expect(media.pledges).toHaveLength(1);
    expect(media.pledges[0]).toMatchObject({ player: { id: captain.id } });
    expect(media.memory.find((m) => m.topic === PRESS_EVENT.captainBenched)).toMatchObject({ topic: PRESS_EVENT.captainBenched, tone: 2, pledge: PLEDGE.open });
    // Söz kayıttan sonra da durur.
    const copy = deserializeGame(serializeGame(state));
    expect(copy.media).toEqual(state.media);
    expect(copy.press).toEqual(state.press);
    expect(stateProblems(copy, 5)).toEqual([]);
  });

  it('söz tutulursa kaptan, soyunma odası ve aynı gazeteci bunu hatırlar', () => {
    const state = clone(base.state);
    const captain = findPlayer(state, base.captain.id)!;
    answerPress(state, tonesFor(state, PRESS_EVENT.captainBenched, 2));
    const journalist = state.media.journalists[state.media.pledges[0]!.journalist]!;
    const trust = journalist.trust;
    playMatch(state, captain.id, true);
    expect(state.media.pledges).toEqual([]);
    expect(journalist.trust).toBe(trust + P.pledgeKept[4]!);
    expect(state.media.log.some((m) => m.player === captain.id && m.pledge === PLEDGE.kept)).toBe(true);
    const item = state.inbox.find((x) => x.key === 'inbox.pledgeKept')!;
    expect(item.params).toMatchObject({ player: `${captain.first} ${captain.last}`, journalist: `${journalist.first} ${journalist.last}` });
    expect(['grateful', 'pleased']).toContain(item.params.reaction);
    // Maç sonu toplantısında sözü alan gazeteci konuyu kendisi açar.
    const i = topicIndex(state, PRESS_EVENT.pledgeKept);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(state.press!.asks[i]).toMatchObject({ journalist: journalist.id, player: captain.id });
    expect(state.media.bench.missed).toBe(0);
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('söz tutulmazsa kaptan kırılır, gazeteci güvenini yitirir ve bir dahaki söze inanılmaz', () => {
    const state = clone(base.state);
    const captain = findPlayer(state, base.captain.id)!;
    captain.hidden[H.professionalism] = 8;
    captain.hidden[H.temperament] = 12;
    answerPress(state, tonesFor(state, PRESS_EVENT.captainBenched, 2));
    const pledge = { ...state.media.pledges[0]! };
    const journalist = state.media.journalists[pledge.journalist]!;
    const trust = journalist.trust;
    const board = state.clubs[0]!.board;

    // Sözün günü gelene kadar kaptan sağlam olduğu hâlde oynatılmaz.
    let moraleBefore = captain.morale;
    let boardBefore = board.confidence;
    for (let guard = 0; guard < 4 && state.media.pledges.length > 0; guard++) {
      if (state.pending?.kind !== 'match') toMatch(state);
      pick(state, captain.id, false);
      moraleBefore = captain.morale;
      boardBefore = board.confidence;
      finishUserMatch(state);
    }
    expect(state.media.pledges).toEqual([]);
    const settled = state.fixtures[state.press!.fixture]!;
    expect(settled.day).toBeGreaterThanOrEqual(pledge.due);
    expect(state.media.log.some((m) => m.player === captain.id && m.pledge === PLEDGE.broken)).toBe(true);
    // Kaptanın morali maçın olağan etkisinden ayrı olarak sözün bedelini de taşır.
    const item = state.inbox.find((x) => x.key === 'inbox.pledgeBroken')!;
    expect(item.params).toMatchObject({ player: `${captain.first} ${captain.last}`, journalist: `${journalist.first} ${journalist.last}`, reaction: 'hurt' });
    expect(Number(item.params.mates)).toBeGreaterThan(0);
    expect(captain.morale).toBeLessThan(moraleBefore);
    expect(board.confidence).toBeLessThanOrEqual(boardBefore);
    expect(journalist.trust).toBe(trust + P.pledgeBroken[4]!);
    expect(state.news.some((n) => n.key === 'news.pledgeBroken' && n.params.player === `${captain.first} ${captain.last}`)).toBe(true);

    // Aynı gazeteci maç sonu toplantısında sözü sorar.
    const i = topicIndex(state, PRESS_EVENT.pledgeBroken);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(state.press!.asks[i]).toMatchObject({ journalist: journalist.id, player: captain.id });
    const hard = pressEffect(state, tonesFor(state, PRESS_EVENT.pledgeBroken, 0));
    const sorry = pressEffect(state, tonesFor(state, PRESS_EVENT.pledgeBroken, 2));
    const mine = (o: typeof hard) => o.reactions.find((r) => r.player === captain.id)?.delta ?? 0;
    expect(mine(hard)).toBeLessThan(0);
    expect(mine(sorry)).toBeGreaterThan(0);
    answerPress(state, tonesFor(state, PRESS_EVENT.pledgeBroken, 0));
    expect(journalist.trust).toBe(trust + P.pledgeBroken[4]! + P.events[2]![0]![4]!);

    // Kaptan yedek kalmayı sürdürür; soru yeniden gelince verilen yeni söz karşılık bulmaz.
    for (let guard = 0; guard < 10 && topicIndex(state, PRESS_EVENT.captainBenched) < 0; guard++) {
      if (state.pending?.kind !== 'match') toMatch(state);
      if (topicIndex(state, PRESS_EVENT.captainBenched) >= 0) break;
      pick(state, captain.id, false);
      state.clubs[0]!.tactic.captain = captain.id; // otomatik kadro, dışarıda bıraktığının kaptanlığını boşaltır
      finishUserMatch(state);
    }
    expect(topicIndex(state, PRESS_EVENT.captainBenched)).toBeGreaterThanOrEqual(0);
    const again = pressEffect(state, tonesFor(state, PRESS_EVENT.captainBenched, 2));
    expect(again.reactions.find((r) => r.player === captain.id)).toMatchObject({ key: 'sceptical', delta: 0 });
    expect(stateProblems(state, 5)).toEqual([]);
  }, 60_000);

  it('oyuncu söz süresince oynayamayacak durumdaysa söz düşer, kimse suçlanmaz', () => {
    const state = clone(base.state);
    const captain = findPlayer(state, base.captain.id)!;
    answerPress(state, tonesFor(state, PRESS_EVENT.captainBenched, 2));
    const journalist = state.media.journalists[state.media.pledges[0]!.journalist]!;
    const trust = journalist.trust;
    // Maç sabahı sakatlanır: bugünkü ve sıradaki maçta oynayamaz.
    captain.injury = { kind: 0, until: state.today + 60 };
    state.press!.fit = state.press!.fit.filter((id) => id !== captain.id);
    for (let guard = 0; guard < 4 && state.media.pledges.length > 0; guard++) {
      if (state.pending?.kind !== 'match') toMatch(state);
      playMatch(state, captain.id, false);
    }
    expect(state.media.pledges).toEqual([]);
    expect(state.media.log.some((m) => m.player === captain.id && m.pledge === PLEDGE.void)).toBe(true);
    expect(state.inbox.some((x) => x.key === 'inbox.pledgeVoid')).toBe(true);
    expect(state.inbox.some((x) => x.key === 'inbox.pledgeBroken')).toBe(false);
    expect(journalist.trust).toBe(trust);
  });

  it('kulüp değişince eski sözler geride kalır, gazeteciler hatırlamayı sürdürür', () => {
    const state = clone(base.state);
    answerPress(state, tonesFor(state, PRESS_EVENT.captainBenched, 2));
    const journalists = state.media.journalists.length;
    const log = state.media.log.length;
    resetPressForNewClub(state);
    expect(state.media.pledges).toEqual([]);
    expect(state.media.bench.player).toBe(-1);
    expect(state.media.journalists).toHaveLength(journalists);
    expect(state.media.log).toHaveLength(log);
  });
});

describe('basın hafızası: sorular gerçek olaylardan doğar', () => {
  const ready = (seed: string) => {
    const state = newGame(seed, 0);
    playToFirstMatch(state);
    return state;
  };
  const reopen = (state: GameState) => openPress(state, state.fixtures[state.press!.fixture]!, 0);
  const squad = (state: GameState) => state.players.filter((p) => p.clubId === 0 && p.loan === null).sort((a, b) => b.ca - a.ca);

  it('olay yokken sorular geneldir ve dört gazeteci atanmıştır', () => {
    const state = ready('olay-yok');
    expect(state.press!.topics.every((t) => t < 3)).toBe(true);
    // V4: taktik yorumcu dördüncü gazetecidir (uzmanlıklar pressDesk.test.ts içinde sınanır).
    expect(state.media.journalists.map((j) => j.outlet)).toEqual([OUTLET.local, OUTLET.national, OUTLET.tv, OUTLET.pundit]);
    expect(new Set(state.media.journalists.map((j) => `${j.first} ${j.last}`)).size).toBe(4);
    for (const ask of state.press!.asks) expect(ask.journalist).toBeGreaterThanOrEqual(0);
  });

  it('ayrılmak isteyen as oyuncu, uzun sakatlık ve yeni transfer sorulur', () => {
    const state = ready('olay-var');
    const [star, second, third] = squad(state) as [Player, Player, Player];
    star.wantAway = true;
    star.contract!.role = 0;
    reopen(state);
    let i = topicIndex(state, PRESS_EVENT.wantAway);
    expect(state.press!.asks[i]).toMatchObject({ player: star.id });
    expect(state.media.journalists[state.press!.asks[i]!.journalist]!.outlet).toBe(OUTLET.local);

    second.contract!.role = 0;
    second.injury = { kind: 0, until: state.today + 35 };
    reopen(state);
    i = topicIndex(state, PRESS_EVENT.injured);
    expect(state.press!.asks[i]).toMatchObject({ player: second.id, n: 5 });

    // En çok iki olay sorusu sığar: ayrılık ve sakatlık yanıtlanınca sıra yeni transfere gelir.
    third.deals.push({ day: state.today - 2, from: 1, to: 0, fee: 1_000_000, kind: 'transfer', value: third.value, later: 0, months: 0, bonus: 0, sellOn: 0 });
    answerPress(state, [1, 1]);
    reopen(state);
    i = topicIndex(state, PRESS_EVENT.signing);
    expect(state.press!.asks[i]).toMatchObject({ player: third.id });
    expect(state.media.journalists[state.press!.asks[i]!.journalist]!.outlet).toBe(OUTLET.tv);
    // Aynı oyuncu aynı konuda hemen yeniden sorulmaz.
    expect(topicIndex(state, PRESS_EVENT.wantAway)).toBe(-1);
    expect(topicIndex(state, PRESS_EVENT.injured)).toBe(-1);
  });

  it('galibiyetsiz seri gerçek maç sonuçlarından sayılır ve ulusal gazeteci sorar', () => {
    // Kayıtlı senaryo: zayıf bir kulüple sezonun bir yerinde üç maçlık galibiyetsiz seri.
    const state = newGame('seri', 17);
    playToFirstMatch(state);
    let asked = false;
    for (let match = 0; match < 30 && !asked; match++) {
      finishUserMatch(state);
      toMatch(state);
      const run = resultRun(state, 17);
      const i = topicIndex(state, PRESS_EVENT.winless);
      if (run.winless === P.runWinless) {
        expect(i).toBeGreaterThanOrEqual(0);
        expect(state.press!.asks[i]).toMatchObject({ player: -1, n: P.runWinless });
        expect(state.media.journalists[state.press!.asks[i]!.journalist]!.outlet).toBe(OUTLET.national);
        asked = true;
      } else if (run.winless < P.runWinless) expect(i).toBe(-1);
    }
    expect(asked).toBe(true);
  }, 60_000);
});

describe('basın hafızası: tepkiler kişiliğe ve role göre değişir', () => {
  const state = newGame('kisilik', 0);
  const template = state.players.find((p) => p.clubId === 0)!;
  const make = (hidden: Partial<Record<keyof typeof H, number>>, role: SquadRole): Player => {
    const p = JSON.parse(JSON.stringify(template)) as Player;
    p.hidden = p.hidden.map(() => 10);
    for (const [key, value] of Object.entries(hidden)) p.hidden[H[key as keyof typeof H]] = value!;
    p.contract!.role = role;
    return p;
  };

  it('aynı söz hırslı as oyuncuyu sarsar, profesyonel rotasyon oyuncusu sineye çeker', () => {
    const star = make({ ambition: 18, professionalism: 6, temperament: 4 }, 0);
    const pro = make({ ambition: 8, professionalism: 18, temperament: 16 }, 3);
    const base = P.pledgeBroken[0]!;
    expect(personalDelta(star, base, false)).toBeLessThan(personalDelta(pro, base, false));
    expect(personalDelta(star, base, true)).toBeLessThanOrEqual(personalDelta(star, base, false));
    expect(personalDelta(star, base, true)).toBeGreaterThanOrEqual(Math.round(base * P.scaleMax));
    expect(personalDelta(pro, base, false)).toBeLessThanOrEqual(Math.round(base * P.scaleMin));
    expect(reactionKey(star, -5)).toBe('angry');
    expect(reactionKey(pro, -2)).toBe('accepts');
    expect(reactionKey(make({ professionalism: 10, temperament: 12 }, 2), -3)).toBe('hurt');
  });

  it('sahiplenilmeyi sadık genç oyuncu, hırslı as oyuncudan daha çok önemser', () => {
    const young = make({ loyalty: 18, ambition: 6 }, 4);
    const star = make({ loyalty: 5, ambition: 18 }, 0);
    const base = P.pledgeKept[0]!;
    expect(personalDelta(young, base, false)).toBeGreaterThan(personalDelta(star, base, false));
    expect(reactionKey(young, personalDelta(young, base, false))).toBe('grateful');
    expect(personalDelta(young, 0, true)).toBe(0);
    expect(reactionKey(star, 0)).toBe('unmoved');
  });
});
