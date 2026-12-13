import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { stateProblems } from '../model/integrity';
import { H } from '../model/attrs';
import { runQuery } from '../sim/queries';
import { deserializeGame, serializeGame } from '../save/save';
import { finishUserMatch, startUserMatch, stepUserMatch } from '../sim/userMatch';
import { newGame, play, playToFirstMatch } from '../testkit';
import { squadOf } from '../world/lookup';
import { clubMood, dynamicsWeek, mainConcern, moodFactors, moodTarget } from './dynamics';
import { TALK, TALK_PHASE, talkToPlayer, talkTopics, teamTalk, teamTalkPhase } from './talks';

const D = BALANCE.dynamics;

function midSeason(seed: string) {
  const state = newGame(seed, 0);
  play(state, 150);
  return state;
}

describe('kadro dinamikleri', () => {
  it('hedef moral sınırlar içinde kalır; az oynayan ilk 11 oyuncusu az, çok oynayan çok mutludur', () => {
    const state = midSeason('dinamik');
    const club = state.clubs[0]!;
    const mood = clubMood(state, club);
    expect(mood.played).toBeGreaterThanOrEqual(D.minPlayed);
    expect(mood.leaders.size).toBe(D.leaders);
    expect(mood.cohesion).toBeGreaterThanOrEqual(0);
    expect(mood.cohesion).toBeLessThanOrEqual(100);
    for (const p of mood.squad) {
      const target = moodTarget(moodFactors(state, mood, p));
      expect(target).toBeGreaterThanOrEqual(D.targetMin);
      expect(target).toBeLessThanOrEqual(D.targetMax);
    }
    const p = mood.squad.find((x) => x.injury === null && state.today - x.joined >= D.minDays)!;
    p.contract!.role = 1;
    p.listed = false;
    p.stats.apps = 0;
    // Kişilik (V3): yedek kalmaya tolerans ortada, etken tam olarak alt sınırdadır (tolerans payı ayrıca personality.test).
    p.hidden[H.benchTolerance] = 11;
    const benched = moodFactors(state, mood, p);
    p.stats.apps = mood.played;
    const regular = moodFactors(state, mood, p);
    expect(benched.find((f) => f.key === 'playing')!.value).toBe(D.playingMin);
    expect(regular.find((f) => f.key === 'playing')!.value).toBeGreaterThan(0);
    expect(moodTarget(benched)).toBeLessThan(moodTarget(regular));
    expect(mainConcern(benched)).toBe('playing');
    // Genç rolündeki oyuncu oynamadığı için mutsuz olmaz.
    p.contract!.role = 4;
    p.stats.apps = 0;
    expect(moodFactors(state, mood, p).some((f) => f.key === 'playing')).toBe(false);
  });

  it('moral haftadan haftaya hedefe yaklaşır; çok mutsuz oyuncu ayrılmak ister', () => {
    const state = midSeason('kayma');
    const club = state.clubs[0]!;
    const p = squadOf(state, club).find((x) => x.injury === null && x.loan === null && state.today - x.joined >= D.minDays)!;
    p.contract!.role = 0;
    p.stats.apps = 0;
    p.morale = 20;
    p.listed = true;
    state.comps[club.comp]!.table.find((r) => r.club === club.id)!.form = [0, 0, 0, 0, 0];
    const inbox = state.inbox.length;
    dynamicsWeek(state);
    expect(p.wantAway).toBe(true);
    expect(state.inbox.length).toBeGreaterThan(inbox);
    expect(state.inbox.some((m) => m.key === 'inbox.wantAway')).toBe(true);
    // Mutlu bir oyuncunun morali yukarı kayar.
    const q = squadOf(state, club).find((x) => x.id !== p.id && !x.wantAway)!;
    q.morale = 10;
    const mood = clubMood(state, club);
    const target = moodTarget(moodFactors(state, mood, q));
    dynamicsWeek(state);
    expect(q.morale).toBeGreaterThan(10);
    expect(q.morale).toBeLessThanOrEqual(Math.max(target, 11));
    expect(stateProblems(state)).toEqual([]);
  });

  it('forma sözü: tutulursa moral artar, tutulmazsa düşer ve oyuncu ayrılmak ister', () => {
    const state = midSeason('soz');
    const club = state.clubs[0]!;
    const [a, b] = squadOf(state, club).filter((x) => x.injury === null && x.loan === null && state.today - x.joined >= D.minDays);
    for (const p of [a!, b!]) {
      p.contract!.role = 1;
      p.stats.apps = 0;
      p.morale = 50;
      expect(talkTopics(state, p)).toContain(TALK.promisePlay);
      const out = talkToPlayer(state, p.id, TALK.promisePlay);
      expect(out).toEqual({ delta: D.promiseNow[0], reaction: 'trusts', promise: 0 });
      expect(p.promise).toMatchObject({ kind: 0, base: 0, due: state.today + D.promiseDays[0]! });
      // Aynı oyuncuyla hemen yeniden görüşülmez.
      expect(() => talkToPlayer(state, p.id, TALK.praise)).toThrow();
      expect(talkTopics(state, p)).toEqual([]);
    }
    a!.stats.apps = D.promiseApps;
    a!.morale = 50;
    b!.morale = 50;
    dynamicsWeek(state);
    expect(a!.promise).toBeNull();
    expect(a!.morale).toBeGreaterThan(50);
    expect(b!.promise).not.toBeNull();
    state.today = b!.promise!.due;
    b!.morale = 50;
    dynamicsWeek(state);
    expect(b!.promise).toBeNull();
    expect(b!.wantAway).toBe(true);
    expect(b!.morale).toBeLessThan(50 + D.promiseBroken + 8);
    expect(state.inbox.some((m) => m.key === 'inbox.promiseKept')).toBe(true);
    expect(state.inbox.some((m) => m.key === 'inbox.promiseBroken')).toBe(true);
  });

  it('övgü ve eleştiri forma ve kişiliğe göre işler; ikna deterministiktir', () => {
    const state = midSeason('gorusme');
    const squad = squadOf(state, state.clubs[0]!).filter((x) => x.loan === null);
    const [a, b, c, d] = squad;
    a!.form = [75, 74, 76];
    a!.morale = 50;
    expect(talkToPlayer(state, a!.id, TALK.praise)).toMatchObject({ delta: D.praise[0], reaction: 'delighted' });
    expect(a!.morale).toBe(50 + D.praise[0]!);
    b!.form = [72, 72];
    expect(talkToPlayer(state, b!.id, TALK.criticise)).toMatchObject({ delta: D.criticise[2], reaction: 'unfair' });
    c!.form = [58, 60];
    c!.hidden[H.professionalism] = 18;
    expect(talkToPlayer(state, c!.id, TALK.criticise)).toMatchObject({ delta: D.criticise[0], reaction: 'firedUp' });
    // İkna: ayrılmak isteyen sadık oyuncu kalır.
    d!.wantAway = true;
    d!.hidden[H.loyalty] = 20;
    d!.hidden[H.professionalism] = 20;
    expect(talkTopics(state, d!)).toEqual(expect.arrayContaining([TALK.promiseLeave, TALK.persuade]));
    expect(talkToPlayer(state, d!.id, TALK.persuade).reaction).toBe('convinced');
    expect(d!.wantAway).toBe(false);
    // Başka kulübün oyuncusuyla ya da geçersiz konuyla görüşülmez.
    const other = state.players.find((x) => x.clubId === 1)!;
    expect(() => talkToPlayer(state, other.id, TALK.praise)).toThrow();
    expect(() => talkToPlayer(state, squad[5]!.id, TALK.promiseLeave)).toThrow();
  });

  it('takım konuşması: her anda bir kez; devre arası yalnızca maçtaki morali değiştirir', () => {
    const state = newGame('konusma', 0);
    expect(teamTalkPhase(state)).toBe(0);
    expect(() => teamTalk(state, 1)).toThrow();
    playToFirstMatch(state);
    expect(teamTalkPhase(state)).toBe(TALK_PHASE.pre);
    const view = runQuery(state, 'dynamics');
    expect(view.talk).toMatchObject({ phase: TALK_PHASE.pre, tones: 4 });
    const pre = teamTalk(state, 1);
    expect(pre.phase).toBe(TALK_PHASE.pre);
    expect(pre.players).toBeGreaterThanOrEqual(11);
    expect(teamTalkPhase(state)).toBe(0);
    expect(() => teamTalk(state, 1)).toThrow();

    startUserMatch(state);
    stepUserMatch(state, 100000);
    expect(state.live!.period).toBe(2);
    expect(teamTalkPhase(state)).toBe(TALK_PHASE.half);
    const persistent = state.players.filter((p) => p.clubId === 0).map((p) => p.morale);
    const side = state.fixtures[state.live!.fixture]!.home === 0 ? 0 : 1;
    const liveBefore = state.live!.players.filter((p) => p.side === side).map((p) => p.morale);
    const half = teamTalk(state, 2);
    expect(half.phase).toBe(TALK_PHASE.half);
    expect(state.players.filter((p) => p.clubId === 0).map((p) => p.morale)).toEqual(persistent);
    if (half.total !== 0) expect(state.live!.players.filter((p) => p.side === side).map((p) => p.morale)).not.toEqual(liveBefore);

    // Kayıt → yükleme konuşma durumunu korur.
    const loaded = deserializeGame(serializeGame(state));
    expect(loaded.talk).toEqual(state.talk);
    expect(teamTalkPhase(loaded)).toBe(0);

    finishUserMatch(state);
    expect(teamTalkPhase(state)).toBe(TALK_PHASE.post);
    const post = teamTalk(state, 3);
    expect(post.phase).toBe(TALK_PHASE.post);
    expect(['good', 'flat', 'bad']).toContain(post.reaction);
    expect(teamTalkPhase(state)).toBe(0);
    expect(stateProblems(state)).toEqual([]);
  });

  it('konuşma tablosu: geride sert konuşma övgüden, öndeyken övgü sert konuşmadan iyidir', () => {
    expect(D.team[1]![0]![2]).toBeGreaterThan(D.team[1]![0]![3]!);
    expect(D.team[2]![2]![3]).toBeGreaterThan(D.team[2]![2]![2]!);
    expect(D.team[0]![2]![1]).toBeGreaterThan(D.team[0]![2]![2]!);
  });

  it('görünüm: hiyerarşi, gruplar ve etkenler tutarlıdır', () => {
    const state = midSeason('gorunum');
    const view = runQuery(state, 'dynamics');
    const squad = squadOf(state, state.clubs[0]!);
    expect(view.players).toHaveLength(squad.length);
    expect(view.players.filter((p) => p.tier === 0)).toHaveLength(D.leaders);
    expect(view.players.filter((p) => p.tier === 1)).toHaveLength(D.influential);
    expect(view.groups.reduce((n, g) => n + g.count, 0)).toBe(squad.length);
    expect(view.atmosphere).toBeGreaterThan(20);
    expect(view.atmosphere).toBeLessThan(95);
    for (const row of view.players) {
      expect(row.target).toBe(moodTarget(row.factors));
      if (row.concern !== null) expect(row.factors.find((f) => f.key === row.concern)!.value).toBeLessThan(0);
    }
  });
});
