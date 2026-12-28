/**
 * C13 – basın hafızası gerçek maç ve transfer olaylarına bağlıdır. Senaryolar oyunun kendi akışıyla kurulur
 * (createGame + advance + finishUserMatch; transferler `executeTransfer`, kulüp değişimi `takeJob`).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { H } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { GameState, Player } from '../model/state';
import { fixtureDisc } from '../player/stats';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { autoPickUserLineup, finishUserMatch } from '../sim/userMatch';
import { deserializeGame, serializeGame } from '../save/save';
import { findSeed, newGame, play, playToFirstMatch, resolveStop } from '../testkit';
import { standardTerms } from '../transfer/contract';
import { cashDeal } from '../transfer/deal';
import { executeTransfer } from '../transfer/market';
import { canPlay, findPlayer } from '../world/lookup';
import { BOARD_NOTE } from './board';
import { takeJob } from './jobs';
import {
  answerPress, AUDIENCE, captainOf, EXCUSE, openPress, OUTLET, PLEDGE, PRESS_EVENT, PRESS_TOPICS, pressEffect, pressResult,
} from './press';

const P = BALANCE.press;
const clone = (state: GameState): GameState => JSON.parse(JSON.stringify(state)) as GameState;
const fullName = (p: Player) => `${p.first} ${p.last}`;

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

function playMatch(state: GameState, id: number, starts: boolean): void {
  pick(state, id, starts);
  finishUserMatch(state);
}

const pendingFixture = (state: GameState) => state.fixtures[(state.pending as { fixture: number }).fixture]!;
const topicIndex = (state: GameState, topic: number) => (state.press ? state.press.topics.indexOf(topic) : -1);
const tonesFor = (state: GameState, topic: number, tone: number) => state.press!.topics.map((t) => (t === topic ? tone : 1));
const inbox = (state: GameState, key: string) => state.inbox.filter((x) => x.key === key);

/** Kaptanı, basın onu sorana kadar (oynayabilir durumdayken üç maç) kadro dışı bırakır. */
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

describe('C13 kaptan sözü: bağlam ve aynı muhabir', () => {
  // Kayıtlı senaryo: kaptan soruluyor; söz günü sıradaki maç ve o maç en çok bir hafta sonra.
  const seed = findSeed('kaptan-baglam', (s) => {
    const run = benchCaptainUntilAsked(s);
    if (run === null) return false;
    const { state, captain } = run;
    const today = pendingFixture(state);
    const next = state.fixtures.filter((f) => !f.played && f.day > today.day && (f.home === 0 || f.away === 0)).sort((a, b) => a.day - b.day);
    return (
      canPlay(state, state.clubs[0]!, captain, fixtureDisc(state, today)) && next.length >= 3 &&
      next[0]!.day - today.day <= P.pledgeMaxDays && next[1]!.day - next[0]!.day <= 10
    );
  });
  const base = benchCaptainUntilAsked(seed)!;

  /** Söz verilir; bugünkü maçta kaptan sağlam olduğu hâlde oynatılmaz (söz günü sıradaki maçtır). */
  const pledged = () => {
    const state = clone(base.state);
    const captain = findPlayer(state, base.captain.id)!;
    answerPress(state, tonesFor(state, PRESS_EVENT.captainBenched, 2));
    const journalist = state.media.journalists[state.media.pledges[0]!.journalist]!;
    playMatch(state, captain.id, false);
    expect(state.media.pledges).toHaveLength(1);
    expect(state.media.pledges[0]).toMatchObject({ missed: 1, excuse: EXCUSE.none });
    return { state, captain, journalist, trust: journalist.trust };
  };

  it('yanıtlanmayan söz sorusu kaybolmaz: aynı muhabir sonraki toplantıda sorar', () => {
    const { state, captain, journalist, trust } = pledged();
    toMatch(state);
    playMatch(state, captain.id, false);
    expect(inbox(state, 'inbox.pledgeBroken')).toHaveLength(1);
    expect(journalist.trust).toBe(trust + P.pledgeBroken[4]!);
    let i = topicIndex(state, PRESS_EVENT.pledgeBroken);
    expect(state.press!.asks[i]).toMatchObject({ journalist: journalist.id, player: captain.id });
    // Maç sonu toplantısına çıkılmaz: soru sıradaki maç önü toplantısına kalır (eskiden kayboluyordu).
    toMatch(state);
    expect(state.press!.phase).toBe(0);
    i = topicIndex(state, PRESS_EVENT.pledgeBroken);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(state.press!.asks[i]).toMatchObject({ journalist: journalist.id, player: captain.id });
    expect(runQuery(state, 'press')!.questions[i]!.journalist!.name).toBe(`${journalist.first} ${journalist.last}`);
    // Yanıtlanınca kapanır, bir daha sorulmaz.
    answerPress(state, tonesFor(state, PRESS_EVENT.pledgeBroken, 2));
    expect(state.media.follow).toEqual([]);
    finishUserMatch(state);
    expect(topicIndex(state, PRESS_EVENT.pledgeBroken)).toBe(-1);
    expect(stateProblems(state, 5)).toEqual([]);
  }, 60_000);

  it('kaptan söz günü maçından önce sakatlanırsa söz ertelenir, aynı muhabir bağlamıyla sorar', () => {
    const { state, captain, journalist, trust } = pledged();
    // Söz günü maçından önce sakatlanır: on gün yok, sonraki maça yetişir.
    captain.injury = { kind: 0, until: state.today + 10 };
    toMatch(state);
    const due = pendingFixture(state);
    const back = state.fixtures.filter((f) => !f.played && f.day >= captain.injury!.until && (f.home === 0 || f.away === 0)).sort((a, b) => a.day - b.day)[0]!;
    const morale = captain.morale;
    playMatch(state, captain.id, false);
    // Söz tutulmamış sayılmaz: dönüşündeki ilk maça ertelenir.
    expect(inbox(state, 'inbox.pledgeBroken')).toEqual([]);
    expect(state.media.pledges).toEqual([{ player: captain.id, journalist: journalist.id, made: state.media.pledges[0]!.made, due: back.day, missed: 0, excuse: EXCUSE.injury }]);
    expect(back.day).toBeGreaterThan(due.day);
    expect(journalist.trust).toBe(trust);
    expect(captain.wantAway).toBe(false);
    expect(captain.morale).toBeGreaterThanOrEqual(morale - 3);
    expect(inbox(state, 'inbox.pledgePostponed')[0]!.params).toEqual({ player: fullName(captain), journalist: `${journalist.first} ${journalist.last}`, why: EXCUSE.injury });
    // Aynı muhabir, sakatlığı bilerek sorar.
    const i = topicIndex(state, PRESS_EVENT.pledgeExcused);
    expect(state.press!.asks[i]).toMatchObject({ journalist: journalist.id, player: captain.id, n: EXCUSE.injury });
    expect(runQuery(state, 'press')!.questions[i]).toMatchObject({ topic: PRESS_EVENT.pledgeExcused, why: EXCUSE.injury, player: { id: captain.id } });
    expect(runQuery(state, 'media').pledges[0]).toMatchObject({ excuse: EXCUSE.injury, due: { dayNumber: back.day } });
    // Söz yinelenir; kayıt gerekçesiyle hafızaya girer ve kayıttan sonra da durur.
    answerPress(state, tonesFor(state, PRESS_EVENT.pledgeExcused, 2));
    expect(state.media.pledges).toHaveLength(1);
    // Aynı toplantıda başka sorular da olabilir (dünyaya bağlı): sözün kaydı konusundan bulunur.
    expect(runQuery(state, 'media').memory.find((m) => m.topic === PRESS_EVENT.pledgeExcused)).toMatchObject({ why: EXCUSE.injury, tone: 2 });
    expect(deserializeGame(serializeGame(state)).media).toEqual(state.media);
    // Kaptan döner ve ilk 11'de çıkar: söz tutulmuştur.
    toMatch(state);
    expect(pendingFixture(state).id).toBe(back.id);
    playMatch(state, captain.id, true);
    expect(state.media.pledges).toEqual([]);
    expect(inbox(state, 'inbox.pledgeKept')).toHaveLength(1);
    expect(journalist.trust).toBe(trust + P.events[PRESS_EVENT.pledgeExcused - 6]![2]![4]! + P.pledgeKept[4]!);
    expect(stateProblems(state, 5)).toEqual([]);
  }, 60_000);

  it('kaptan söz günü cezalıysa söz cezanın bittiği maça ertelenir; söz geri alınabilir, dönüşte oynatılmazsa tutulmamış olur', () => {
    const { state, captain, journalist, trust } = pledged();
    toMatch(state);
    const due = pendingFixture(state);
    // Maç sabahı cezalı: bu maçta oynayamaz (ceza bu maçla biter).
    const disc = fixtureDisc(state, due);
    captain.susp[disc] = 1;
    openPress(state, due, 0);
    expect(state.press!.fit).not.toContain(captain.id);
    // Kaptan oynayamazken "neden kesiyorsunuz" diye sorulmaz.
    expect(topicIndex(state, PRESS_EVENT.captainBenched)).toBe(-1);
    playMatch(state, captain.id, false);
    expect(captain.susp[disc]).toBe(0);
    expect(inbox(state, 'inbox.pledgeBroken')).toEqual([]);
    const next = state.fixtures.filter((f) => !f.played && f.day > due.day && (f.home === 0 || f.away === 0)).sort((a, b) => a.day - b.day)[0]!;
    expect(state.media.pledges[0]).toMatchObject({ due: next.day, excuse: EXCUSE.suspension, missed: 0 });
    expect(inbox(state, 'inbox.pledgePostponed')[0]!.params).toMatchObject({ why: EXCUSE.suspension });
    const i = topicIndex(state, PRESS_EVENT.pledgeExcused);
    expect(state.press!.asks[i]).toMatchObject({ journalist: journalist.id, player: captain.id, n: EXCUSE.suspension });

    // (a) Söz geri alınır: kapanır, tutulmamış sayılmaz; kaptan kırılır, muhabir not eder.
    const withdrawn = clone(state);
    const effect = answerPress(withdrawn, tonesFor(withdrawn, PRESS_EVENT.pledgeExcused, 0));
    expect(effect.reactions.find((r) => r.player === captain.id)!.delta).toBeLessThan(0);
    expect(withdrawn.media.pledges).toEqual([]);
    expect(withdrawn.media.log.some((m) => m.topic === PRESS_EVENT.captainBenched && m.player === captain.id && m.pledge === PLEDGE.void)).toBe(true);
    expect(withdrawn.media.journalists[journalist.id]!.trust).toBe(trust + P.events[PRESS_EVENT.pledgeExcused - 6]![0]![4]!);
    toMatch(withdrawn);
    playMatch(withdrawn, captain.id, false);
    expect(inbox(withdrawn, 'inbox.pledgeBroken')).toEqual([]);

    // (b) Soru yanıtlanmaz, kaptan dönüşündeki maçta sağlamken yine oynatılmaz: söz tutulmamıştır.
    toMatch(state);
    expect(topicIndex(state, PRESS_EVENT.pledgeExcused)).toBeGreaterThanOrEqual(0);
    playMatch(state, captain.id, false);
    expect(inbox(state, 'inbox.pledgeBroken')).toHaveLength(1);
    expect(journalist.trust).toBe(trust + P.pledgeBroken[4]!);
    // Ertelenen söz sorusu artık geçersiz; yerine tutulmayan söz sorulur.
    expect(topicIndex(state, PRESS_EVENT.pledgeExcused)).toBe(-1);
    expect(topicIndex(state, PRESS_EVENT.pledgeBroken)).toBeGreaterThanOrEqual(0);
    expect(stateProblems(state, 5)).toEqual([]);
  }, 60_000);

  it('uzun sakatlıkta söz düşer; kimse suçlanmaz', () => {
    const { state, captain, journalist, trust } = pledged();
    captain.injury = { kind: 0, until: state.today + 60 };
    toMatch(state);
    playMatch(state, captain.id, false);
    expect(state.media.pledges).toEqual([]);
    expect(inbox(state, 'inbox.pledgeVoid')).toHaveLength(1);
    expect(inbox(state, 'inbox.pledgeBroken')).toEqual([]);
    expect(inbox(state, 'inbox.pledgePostponed')).toEqual([]);
    expect(journalist.trust).toBe(trust);
  });

  it('kulüp değişince açık sözler kapanır: eski kulübün sözü yeni kulüpte hesaba yazılmaz', () => {
    const { state, captain } = pledged();
    // Açık bir "kalacak" sözü de olsun.
    const star = state.players.filter((p) => p.clubId === 0 && p.id !== captain.id && p.loan === null).sort((a, b) => b.ca - a.ca)[0]!;
    star.wantAway = true;
    star.contract!.role = 0;
    // Morali düşük: haftalık moral güncellemesinde istek kendiliğinden geçmesin (en iyi oyuncu dünyaya göre değişir).
    star.morale = 1;
    // Kaptan söz günü maçından önce sakatlanır: söz ertelenmiş hâlde açık kalır, soru sırada bekler.
    captain.injury = { kind: 0, until: state.today + 10 };
    toMatch(state);
    openPress(state, pendingFixture(state), 0);
    answerPress(state, tonesFor(state, PRESS_EVENT.wantAway, 2));
    playMatch(state, captain.id, false);
    state.press = null;
    expect(state.media.pledges).toHaveLength(1);
    expect(state.media.follow.map((f) => f.topic)).toEqual([PRESS_EVENT.pledgeExcused]);
    const open = state.media.log.filter((m) => m.pledge === PLEDGE.open).length;
    expect(open).toBeGreaterThanOrEqual(2);
    const log = state.media.log.length;

    // Boşalan bir koltuğa geçilir (oyunun kendi kulüp değiştirme akışı).
    const target = state.clubs.find((c) => c.id !== 0 && c.comp === state.clubs[0]!.comp && c.rep <= state.user.rep) ?? state.clubs[1]!;
    const boss = state.managers.find((m) => m.id === target.manager);
    if (boss) boss.clubId = null;
    target.manager = null;
    state.jobs.push({ club: target.id, day: state.today });
    state.user.rep = Math.max(state.user.rep, target.rep);
    takeJob(state, target.id);

    expect(state.user.clubId).toBe(target.id);
    expect(state.media.pledges).toEqual([]);
    expect(state.media.follow).toEqual([]);
    expect(state.media.log).toHaveLength(log);
    expect(state.media.log.filter((m) => m.pledge === PLEDGE.open)).toEqual([]);
    expect(state.media.log.filter((m) => m.pledge === PLEDGE.void && m.at === state.today).length).toBe(open);
    expect(inbox(state, 'inbox.pledgesClosed')[0]!.params).toEqual({ count: open });
    expect(state.clubs[0]!.board.notes).toEqual([]);
    expect(target.board.notes).toEqual([]);
    // Yeni kulüpte iki ay: eski sözler ne tutulmuş ne tutulmamış sayılır, eski oyuncular sorulmaz.
    const before = { broken: inbox(state, 'inbox.pledgeBroken').length, stay: inbox(state, 'inbox.stayBroken').length };
    star.wantAway = false;
    executeTransfer(state, star, state.clubs.find((c) => c.id !== 0 && c.id !== target.id)!, cashDeal(3_000_000), standardTerms(state, star, state.clubs[2]!, 3));
    play(state, 60);
    expect(inbox(state, 'inbox.pledgeBroken')).toHaveLength(before.broken);
    expect(inbox(state, 'inbox.stayBroken')).toHaveLength(before.stay);
    expect(state.media.log.filter((m) => m.pledge === PLEDGE.open && m.day <= state.user.since)).toEqual([]);
    expect(stateProblems(state, 5)).toEqual([]);
  }, 90_000);
});

describe('C13 maç ve transfer olayları basın hafızasına bağlanır', () => {
  const ready = (seed: string) => {
    const state = newGame(seed, 0);
    playToFirstMatch(state);
    return state;
  };
  const squad = (state: GameState) => state.players.filter((p) => p.clubId === 0 && p.loan === null).sort((a, b) => b.ca - a.ca || a.id - b.id);

  it('maç önü iddiası hafızaya girer; maç kazanılamazsa aynı muhabir sorar ve yönetim gerekçesini yazar', () => {
    const outcome = (seed: string) => {
      const state = ready(seed);
      answerPress(state, [2, 2]);
      const fixture = pendingFixture(state);
      finishUserMatch(state);
      return { state, fixture, won: pressResult(state, fixture) === 2 };
    };
    const lostSeed = findSeed('iddia', (s) => !outcome(s).won);
    const wonSeed = findSeed('iddia', (s) => outcome(s).won);

    // Kazanılamayan maç.
    {
      const state = ready(lostSeed);
      // İddiayı maçın kendisini (olağan soru ya da galibiyet serisi) ilk soran muhabir duyar; o soru her toplantıda ilk sırada olmaz.
      const isClaim = (t: number) => t < PRESS_TOPICS || t === PRESS_EVENT.winning;
      const claimTo = state.press!.asks[state.press!.topics.findIndex(isClaim)]!.journalist;
      // Tutmayan her iddianın bedeli ayrıdır: toplantıda maçla ilgili kaç soru varsa o kadar iddia edilmiştir.
      const claims = state.press!.topics.filter(isClaim).length;
      expect(claims).toBeGreaterThan(0);
      const journalist = state.media.journalists[claimTo]!;
      const trust = journalist.trust;
      const fixture = pendingFixture(state);
      const opponent = fixture.home === 0 ? fixture.away : fixture.home;
      answerPress(state, [2, 2]);
      expect(state.media.log[0]).toMatchObject({ topic: PRESS_EVENT.matchPromise, journalist: claimTo, fixture: fixture.id, ref: opponent, pledge: PLEDGE.open });
      const confidence = state.clubs[0]!.board.confidence;
      finishUserMatch(state);
      expect(state.clubs[0]!.board.confidence).toBe(confidence + claims * P.promiseBroken);
      expect(state.media.log.find((m) => m.topic === PRESS_EVENT.matchPromise)).toMatchObject({ pledge: PLEDGE.broken });
      expect(journalist.trust).toBe(trust + P.promiseTrust[1]!);
      expect(state.clubs[0]!.board.notes).toContainEqual({ day: state.today, kind: BOARD_NOTE.promise, delta: claims * P.promiseBroken, a: 0, b: 0, c: 0 });
      let i = topicIndex(state, PRESS_EVENT.promiseLost);
      expect(state.press!.asks[i]).toMatchObject({ journalist: claimTo, player: -1 });
      expect(runQuery(state, 'press')!.questions[i]).toMatchObject({ club: state.clubs[opponent]!.name });
      // Maç sonu toplantısına çıkılmazsa aynı muhabir sıradaki toplantıda sorar; yanıtlanınca kapanır.
      toMatch(state);
      i = topicIndex(state, PRESS_EVENT.promiseLost);
      expect(state.press!.asks[i]).toMatchObject({ journalist: claimTo });
      const effect = answerPress(state, tonesFor(state, PRESS_EVENT.promiseLost, 2));
      expect(effect.board).toBe(P.events[PRESS_EVENT.promiseLost - 6]![2]![3]!);
      expect(state.media.follow).toEqual([]);
      const memory = runQuery(state, 'media').memory;
      expect(memory.find((m) => m.topic === PRESS_EVENT.matchPromise)).toMatchObject({ reply: false, club: state.clubs[opponent]!.name, pledge: PLEDGE.broken });
      expect(memory.find((m) => m.topic === PRESS_EVENT.promiseLost)).toMatchObject({ reply: true, club: state.clubs[opponent]!.name });
      expect(stateProblems(state, 5)).toEqual([]);
    }
    // Kazanılan maç: iddia tutulmuştur, soru sorulmaz.
    {
      const state = ready(wonSeed);
      const journalist = state.media.journalists[state.press!.asks[0]!.journalist]!;
      const trust = journalist.trust;
      answerPress(state, [2, 2]);
      finishUserMatch(state);
      expect(state.media.log.find((m) => m.topic === PRESS_EVENT.matchPromise)).toMatchObject({ pledge: PLEDGE.kept });
      expect(journalist.trust).toBe(trust + P.promiseTrust[0]!);
      expect(state.media.follow).toEqual([]);
      expect(topicIndex(state, PRESS_EVENT.promiseLost)).toBe(-1);
      expect(state.clubs[0]!.board.notes).toContainEqual({ day: state.today, kind: BOARD_NOTE.promise, delta: 2 * P.promiseKept, a: 1, b: 0, c: 0 });
    }
  }, 90_000);

  it('yeni transfer, kadro dışı kalan yıldız ve genç oyuncu aynı açıklamaya farklı tepki verir', () => {
    const state = ready('dinleyen');
    const all = squad(state);
    autoPickUserLineup(state);
    const fixture = pendingFixture(state);
    const disc = fixtureDisc(state, fixture);
    const club = state.clubs[0]!;
    const lineup = () => new Set(club.tactic.slots.map((s) => s.player));
    const neutral = (p: Player) => {
      p.hidden = p.hidden.map(() => 10);
      p.contract!.role = 2;
    };
    // Kadro dışı kalan yıldız: kadronun en iyisi, sağlam, ilk 11'de değil.
    const star = all.find((p) => canPlay(state, club, p, disc) && ageOn(p.birth, state.today) > P.youthAge)!;
    pick(state, star.id, false);
    // Yeni transfer: on gün önce bonservisle gelmiş, ilk 11'de.
    const signing = all.find((p) => p.id !== star.id && lineup().has(p.id) && ageOn(p.birth, state.today) > P.youthAge)!;
    signing.deals.push({ day: state.today - 10, from: 1, to: 0, fee: 1_500_000, kind: 'transfer', value: signing.value, later: 0, months: 0, bonus: 0, sellOn: 0 });
    // Genç oyuncu: 21 yaşını geçmemiş, yıldız değil.
    const young = all.slice(P.starTop).find((p) => ageOn(p.birth, state.today) <= P.youthAge && p.deals.every((d) => d.to !== 0 || d.kind === 'youth'))!;
    for (const p of [star, signing, young]) neutral(p);
    star.contract!.role = 0;
    expect(lineup().has(star.id)).toBe(false);

    const delta = (effect: ReturnType<typeof pressEffect>, p: Player) => effect.reactions.find((r) => r.player === p.id)?.delta ?? 0;
    const group = (effect: ReturnType<typeof pressEffect>, p: Player) => effect.reactions.find((r) => r.player === p.id)?.group ?? AUDIENCE.none;
    // Maç önü, iddialı: yeni transfer heveslenir, kadro dışı yıldız kırılır, genç baskı hisseder.
    const bold = pressEffect(state, [2, 2]);
    expect([delta(bold, signing), delta(bold, star), delta(bold, young)].map(Math.sign)).toEqual([1, -1, -1]);
    expect([group(bold, signing), group(bold, star), group(bold, young)]).toEqual([AUDIENCE.signing, AUDIENCE.outcast, AUDIENCE.youth]);
    // Maç önü, temkinli: genç rahatlar, yeni transfer güvensizlik sayar, yıldız kayıtsızdır.
    const careful = pressEffect(state, [0, 0]);
    expect([delta(careful, signing), delta(careful, star), delta(careful, young)].map(Math.sign)).toEqual([-1, 0, 1]);
    // Sakin yanıt kimseyi kıpırdatmaz.
    expect(pressEffect(state, [1, 1]).reactions).toEqual([]);
    // Yıldız ilk 11'e dönerse kadro dışı sayılmaz.
    const back = clone(state);
    pick(back, star.id, true);
    expect(delta(pressEffect(back, [2, 2]), findPlayer(back, star.id)!)).toBe(0);

    // Etki oyuncuların moraline işlenir (genel pay + kişisel pay) ve arayüze grubuyla gider.
    const morale = [signing.morale, star.morale, young.morale];
    const applied = answerPress(state, [2, 2]);
    expect([signing.morale, star.morale, young.morale]).toEqual([
      morale[0]! + applied.morale + delta(applied, signing), morale[1]! + applied.morale + delta(applied, star), morale[2]! + applied.morale + delta(applied, young),
    ]);

    // Maç sonu, eleştirel: kadro dışı yıldız haklı çıktığını düşünür, genç ağır alır; sahiplenmede tersine döner.
    finishUserMatch(state);
    pick(state, star.id, false);
    openPress(state, fixture, 1);
    const harsh = pressEffect(state, state.press!.topics.map(() => 0));
    const kind = pressEffect(state, state.press!.topics.map(() => 2));
    expect([delta(harsh, star), delta(harsh, young)].map(Math.sign)).toEqual([1, -1]);
    expect([delta(kind, star), delta(kind, young), delta(kind, signing)].map(Math.sign)).toEqual([-1, 1, 1]);
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('kırmızı kart ve ağır mağlubiyet maç sonunda sorulur', () => {
    // Normal akış: kullanıcının bir oyuncusu kırmızı kart görene kadar maçlar oynanır.
    const state = ready('kirmizi');
    let asked = -1;
    for (let match = 0; match < 60 && asked < 0; match++) {
      if (state.pending?.kind !== 'match') toMatch(state);
      finishUserMatch(state);
      asked = topicIndex(state, PRESS_EVENT.redCard);
    }
    expect(asked).toBeGreaterThanOrEqual(0);
    const ask = state.press!.asks[asked]!;
    const sentOff = findPlayer(state, ask.player)!;
    expect(sentOff.clubId).toBe(0);
    expect(sentOff.susp.some((n) => n > 0)).toBe(true);
    expect(state.media.journalists[ask.journalist]!.outlet).toBe(OUTLET.local);
    const blame = pressEffect(state, tonesFor(state, PRESS_EVENT.redCard, 0));
    const defend = pressEffect(state, tonesFor(state, PRESS_EVENT.redCard, 2));
    const mine = (o: typeof blame) => o.reactions.find((r) => r.player === sentOff.id)?.delta ?? 0;
    sentOff.hidden[H.professionalism] = 8;
    expect(mine(pressEffect(state, tonesFor(state, PRESS_EVENT.redCard, 0)))).toBeLessThan(0);
    expect(mine(defend)).toBeGreaterThan(0);
    expect(blame.board).toBeGreaterThan(defend.board);

    // Ağır mağlubiyet: skor üç ve üstü farkla kaybedilince ulusal gazeteci sorar; iki farkta sormaz.
    const fixture = state.fixtures[state.press!.fixture]!;
    const set = (mine: number, theirs: number) => {
      fixture.hg = fixture.home === 0 ? mine : theirs;
      fixture.ag = fixture.home === 0 ? theirs : mine;
      openPress(state, fixture, 1);
    };
    set(0, P.heavyMargin - 1);
    expect(topicIndex(state, PRESS_EVENT.heavyDefeat)).toBe(-1);
    set(0, P.heavyMargin + 1);
    const i = topicIndex(state, PRESS_EVENT.heavyDefeat);
    expect(state.press!.asks[i]).toMatchObject({ player: -1, n: P.heavyMargin + 1 });
    expect(state.media.journalists[state.press!.asks[i]!.journalist]!.outlet).toBe(OUTLET.national);
    const harsh = answerPress(state, tonesFor(state, PRESS_EVENT.heavyDefeat, 0));
    expect(harsh.morale).toBeLessThan(0);
    expect(harsh.board).toBeGreaterThan(0);
  }, 120_000);

  it('satılan yıldız sorulur; "kalacak" denen oyuncu satılırsa aynı muhabir sözü hatırlatır', () => {
    const state = ready('satis');
    const [star, second] = squad(state) as [Player, Player];
    const buyer = state.clubs.find((c) => c.id !== 0 && c.comp === state.clubs[0]!.comp)!;
    const fixture = pendingFixture(state);
    const reopen = () => openPress(state, fixture, 0);

    // "Kalacak" sözü: ayrılmak isteyen as oyuncu için verilir.
    star.wantAway = true;
    star.contract!.role = 0;
    reopen();
    const asked = state.press!.asks[topicIndex(state, PRESS_EVENT.wantAway)]!;
    const journalist = state.media.journalists[asked.journalist]!;
    answerPress(state, tonesFor(state, PRESS_EVENT.wantAway, 2));
    expect(state.media.log[state.media.log.length - 1]).toMatchObject({ topic: PRESS_EVENT.wantAway, player: star.id, pledge: PLEDGE.open });
    const trust = journalist.trust;

    // Söz verilmemiş bir yıldız satılır: televizyon muhabiri sıradaki toplantıda sorar.
    executeTransfer(state, second, buyer, cashDeal(4_000_000), standardTerms(state, second, buyer, 3));
    reopen();
    let i = topicIndex(state, PRESS_EVENT.sold);
    expect(state.press!.asks[i]).toMatchObject({ player: second.id });
    expect(state.media.journalists[state.press!.asks[i]!.journalist]!.outlet).toBe(OUTLET.tv);
    expect(runQuery(state, 'press')!.questions[i]).toMatchObject({ club: buyer.name, player: { id: second.id } });
    const proud = pressEffect(state, tonesFor(state, PRESS_EVENT.sold, 0));
    const sorry = pressEffect(state, tonesFor(state, PRESS_EVENT.sold, 2));
    expect(proud.board).toBeGreaterThan(sorry.board);
    answerPress(state, tonesFor(state, PRESS_EVENT.sold, 1));
    expect(runQuery(state, 'media').memory[0]).toMatchObject({ topic: PRESS_EVENT.sold, club: buyer.name });
    reopen();
    expect(topicIndex(state, PRESS_EVENT.sold)).toBe(-1);

    // "Kalacak" denen oyuncu satılır: söz tutulmamıştır.
    finishUserMatch(state);
    executeTransfer(state, star, buyer, cashDeal(6_000_000), standardTerms(state, star, buyer, 3));
    toMatch(state);
    expect(state.media.log.find((m) => m.topic === PRESS_EVENT.wantAway && m.player === star.id)).toMatchObject({ pledge: PLEDGE.broken, ref: buyer.id });
    expect(journalist.trust).toBe(trust + P.stayTrust[1]!);
    expect(inbox(state, 'inbox.stayBroken')[0]!.params).toEqual({ player: fullName(star), journalist: `${journalist.first} ${journalist.last}` });
    i = topicIndex(state, PRESS_EVENT.soldAfterStay);
    expect(state.press!.asks[i]).toMatchObject({ journalist: journalist.id, player: star.id });
    expect(runQuery(state, 'press')!.questions[i]).toMatchObject({ club: buyer.name });
    // Aynı oyuncu ayrıca "neden sattınız" diye sorulmaz.
    expect(topicIndex(state, PRESS_EVENT.sold)).toBe(-1);
    const deny = pressEffect(state, tonesFor(state, PRESS_EVENT.soldAfterStay, 0));
    expect(deny.board).toBeLessThan(0);
    answerPress(state, tonesFor(state, PRESS_EVENT.soldAfterStay, 2));
    expect(journalist.trust).toBe(trust + P.stayTrust[1]! + P.events[PRESS_EVENT.soldAfterStay - 6]![2]![4]!);
    expect(state.media.follow).toEqual([]);
    expect(stateProblems(state, 5)).toEqual([]);
  }, 60_000);

  it('"kalacak" denen oyuncu yeterince kalırsa söz tutulmuş sayılır', () => {
    const state = ready('kalir');
    const star = squad(state)[0]!;
    star.wantAway = true;
    star.contract!.role = 0;
    openPress(state, pendingFixture(state), 0);
    const journalist = state.media.journalists[state.press!.asks[topicIndex(state, PRESS_EVENT.wantAway)]!.journalist]!;
    answerPress(state, tonesFor(state, PRESS_EVENT.wantAway, 2));
    const trust = journalist.trust;
    const entry = () => state.media.log.find((m) => m.topic === PRESS_EVENT.wantAway && m.player === star.id)!;
    finishUserMatch(state);
    state.press = null;
    play(state, 30);
    expect(entry().pledge).toBe(PLEDGE.open);
    // Bekleme süresinin sonuna gelinir (kayıt günü geri alınır; oyuncu hâlâ kulüpte).
    entry().day -= P.stayDays;
    play(state, 1);
    expect(star.clubId).toBe(0);
    expect(entry().pledge).toBe(PLEDGE.kept);
    expect(journalist.trust).toBe(trust + P.stayTrust[0]!);
    expect(inbox(state, 'inbox.stayBroken')).toEqual([]);
  }, 60_000);
});
