import { beforeAll, describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { P } from '../model/attrs';
import { fixtureById, INTL_ID, isFriendly, isNational, nationTeam, teamNation } from '../model/friendly';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { finishUserMatch } from '../sim/userMatch';
import { newWorldGame, play, resolveStop } from '../testkit';
import { tacticProblems } from '../tactics/tactic';
import { intlNationCount } from '../world/pack';
import { findPlayer } from '../world/lookup';
import { FILLER_ID, fillerId, isFiller, missingLevel } from './filler';
import { intlWinner, STAGE } from './intl';
import {
  acceptNational, assistantNational, bestNationalTactic, endNational, lapseNationalOffer, NATIONAL_END, NATIONAL_NOTE, nationalDue, nationalExpected, nationalNeed, nationalOfferMonth, nationalOpen,
  nationalPool, nationalTarget, ownFavoured, ownLeftOut, pickNationalSquad, refreshNational, refuseNational, resignNational, reviewNationalMatch, startNational, swapNational,
} from './job';

const J = BALANCE.intl.job;
const keeper = (state: GameState, id: number) => findPlayer(state, id)!.pos[P.GK]! >= 15;

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

/** İlk milli maç gününe kadar oynar; görev varsa kullanıcının maçında durur. */
function toNational(state: GameState): void {
  for (let guard = 0; guard < 400 && state.pending?.kind !== 'intl'; guard++) {
    if (state.pending) resolveStop(state, state.pending.kind);
    else advance(state, { maxDays: 30 });
  }
  expect(state.pending?.kind).toBe('intl');
}

/** Türkiye'de bir kulüp, iki ülke yüklü (öteki milli takımların oyuncusu eksik: geçici oyuncular da sınanır). */
let world: GameState;
beforeAll(() => {
  world = newWorldGame('milli-gorev', 0, [0, 1], [0]);
});
const copy = () => clone(world);

describe('kadro', () => {
  it('yardımcı 23 kişilik, dengeli ve sağlam bir kadro kurar', () => {
    const state = copy();
    for (const nation of [0, 1, 2, 3]) {
      const squad = pickNationalSquad(state, nation);
      expect(squad).toHaveLength(23);
      expect(new Set(squad.map((p) => p.id)).size).toBe(23);
      expect(squad.filter((p) => p.pos[P.GK]! >= 15)).toHaveLength(3);
      expect(squad.every((p) => p.nation === nation && p.injury === null)).toBe(true);
      const tactic = bestNationalTactic(squad);
      expect(tacticProblems(tactic, new Set(squad.map((p) => p.id)))).toEqual([]);
      expect(tactic.bench).toHaveLength(11);
    }
  });

  it('sakatlanan oyuncu kadroya girmez, yerine sıradaki gelir', () => {
    const state = copy();
    const first = pickNationalSquad(state, 0);
    const star = first.find((p) => p.pos[P.GK]! < 15)!;
    star.injury = { kind: 1, until: state.today + 60 };
    const second = pickNationalSquad(state, 0);
    expect(second.some((p) => p.id === star.id)).toBe(false);
    expect(second).toHaveLength(23);
  });

  it('oyuncusu yetmeyen ülkenin boş yeri geçici oyuncuyla dolar; aynı kimlik aynı oyuncudur', () => {
    const state = copy();
    // Ligi yüklenmemiş ülke: dünyada az oyuncusu var.
    const nation = 5;
    for (const p of state.players) if (p.nation === nation) p.injury = { kind: 1, until: state.today + 300 };
    const squad = pickNationalSquad(state, nation);
    expect(squad).toHaveLength(23);
    expect(squad.every((p) => isFiller(p.id))).toBe(true);
    expect(squad.filter((p) => p.pos[P.GK]! >= 15)).toHaveLength(3);
    const level = missingLevel(state, nation);
    for (const p of squad) expect(Math.abs(p.ca - level)).toBeLessThan(12);
    const again = clone(state);
    expect(findPlayer(again, squad[5]!.id)).toEqual(squad[5]);
    expect(findPlayer(state, fillerId(nation, 31))).toBeUndefined();
    expect(findPlayer(state, FILLER_ID - 1)).toBeUndefined();
    expect(tacticProblems(bestNationalTactic(squad))).toEqual([]);
  });

  it('kullanıcı oyuncu değiştirince kadro onundur; kalecinin yerine yalnız kaleci gelir', () => {
    const state = copy();
    const job = startNational(state, 0);
    expect(job.auto).toBe(true);
    const out = job.squad.find((id) => !keeper(state, id))!;
    const pool = nationalPool(state, 0).filter((p) => !job.squad.includes(p.id));
    const into = pool.find((p) => p.pos[P.GK]! < 15)!;
    const goalkeeper = pool.find((p) => p.pos[P.GK]! >= 15)!;
    expect(() => swapNational(state, out, goalkeeper.id)).toThrow();
    expect(() => swapNational(state, out, state.players.find((p) => p.nation === 1 && p.clubId !== null)!.id)).toThrow();
    swapNational(state, out, into.id);
    expect(job.squad).toContain(into.id);
    expect(job.squad).not.toContain(out);
    expect(job.auto).toBe(false);
    expect(tacticProblems(job.tactic, new Set(job.squad))).toEqual([]);
    // Durakta kullanıcının kadrosu korunur, yalnız sakatlananın yeri dolar.
    const hurt = job.squad.find((id) => !keeper(state, id) && id !== into.id)!;
    findPlayer(state, hurt)!.injury = { kind: 1, until: state.today + 60 };
    const before = job.squad.filter((id) => id !== hurt);
    refreshNational(state);
    expect(job.squad).toHaveLength(23);
    expect(before.every((id) => job.squad.includes(id))).toBe(true);
    expect(job.squad).not.toContain(hurt);
    expect(job.squad.filter((id) => keeper(state, id))).toHaveLength(3);
    // Yerine gelen de sakatlanırsa dönecek olan yine ilk seçilen oyuncudur.
    const second = job.squad.find((id) => !before.includes(id))!;
    expect(job.cover).toEqual([{ out: hurt, into: second }]);
    findPlayer(state, second)!.injury = { kind: 1, until: state.today + 60 };
    refreshNational(state);
    expect(job.squad).not.toContain(second);
    expect(job.cover).toEqual([{ out: hurt, into: job.squad.find((id) => !before.includes(id))! }]);
    expect(stateProblems(state)).toEqual([]);
    // İyileşen oyuncu kadrosuna geri döner; kullanıcı onu çıkarmadığı için kayırma sayılmaz.
    findPlayer(state, hurt)!.injury = null;
    expect(ownLeftOut(state).map((p) => p.id)).not.toContain(hurt);
    refreshNational(state);
    expect([...job.squad].sort((a, b) => a - b)).toEqual([...before, hurt].sort((a, b) => a - b));
    expect(job.cover).toEqual([]);
    assistantNational(state);
    expect(job.auto).toBe(true);
    expect([...job.squad].sort((a, b) => a - b)).toEqual(pickNationalSquad(state, 0).map((p) => p.id).sort((a, b) => a - b));
  });
});

describe('teklif', () => {
  it('kariyerin ilk aylarında, görev ya da bekleyen teklif varken gelmez; itibarı yeten ülkeden gelir', () => {
    const state = copy();
    state.user.rep = 10000;
    expect(nationalOfferMonth(state)).toBe(false);
    state.today += J.firstDay;
    let tries = 0;
    while (!nationalOfferMonth(state) && tries < 200) {
      state.today += 1;
      tries++;
    }
    const offer = state.intl.offer!;
    expect(offer).not.toBeNull();
    expect(state.inbox.some((m) => m.key === 'inbox.intlOffer')).toBe(true);
    expect(nationalOpen(state, offer.nation)).toBe(true);
    expect(nationalOfferMonth(state)).toBe(false);
    // Süresi geçen teklif düşer ve bir süre yenisi gelmez.
    state.today = offer.until;
    lapseNationalOffer(state);
    expect(state.intl.offer).not.toBeNull();
    state.today++;
    lapseNationalOffer(state);
    expect(state.intl.offer).toBeNull();
    expect(state.intl.quiet).toBe(state.today + J.quietDays);
    expect(() => acceptNational(state)).toThrow();
  });

  it('itibarı düşük menajere hiçbir ülke teklif etmez', () => {
    const state = copy();
    state.user.rep = 500;
    state.today += J.firstDay;
    for (let k = 0; k < 300; k++) {
      state.today++;
      expect(nationalOfferMonth(state)).toBe(false);
    }
  });

  it('gereken itibar ülkenin en iyi oyuncularının kulüplerine bağlıdır', () => {
    const state = copy();
    const needs = Array.from({ length: intlNationCount(state) }, (_, n) => nationalNeed(state, n));
    expect(Math.min(...needs)).toBeGreaterThan(2000);
    expect(Math.max(...needs)).toBeLessThan(10000);
    // İngiltere'nin on biri Türkiye'ninkinden itibarlı kulüplerde oynar.
    expect(needs[1]!).toBeGreaterThan(needs[0]!);
    // Görünen yıldız kararla çelişmez: yetmeyen ülke senden çok, yeten ülke senden çok olmayan yıldız ister.
    for (let rep = 2000; rep <= 9900; rep += 50) {
      state.user.rep = rep;
      const view = runQuery(state, 'national');
      for (const n of view.needs) {
        if (n.open) expect(n.need, `itibar ${rep}`).toBeLessThanOrEqual(view.rep);
        else expect(n.need, `itibar ${rep}`).toBeGreaterThan(view.rep);
      }
    }
  });

  it('kabul görevi başlatır, ret ve ayrılma bekleme süresi koyar; ayrılan görev geçmişe yazılır', () => {
    const state = copy();
    state.intl.offer = { nation: 2, until: state.today + 10 };
    refuseNational(state);
    expect(state.intl.offer).toBeNull();
    expect(state.intl.quiet).toBe(state.today + J.quietDays);
    state.intl.offer = { nation: 2, until: state.today + 10 };
    acceptNational(state);
    expect(state.intl.job).toMatchObject({ nation: 2, confidence: J.confidence, p: 0, auto: true });
    expect(state.intl.offer).toBeNull();
    expect(stateProblems(state)).toEqual([]);
    resignNational(state);
    expect(state.intl.job).toBeNull();
    expect(state.intl.past).toEqual([{ nation: 2, from: state.today, to: state.today, p: 0, w: 0, d: 0, l: 0, titles: 0, reason: NATIONAL_END.resigned }]);
    expect(() => resignNational(state)).toThrow();
  });
});

describe('beklenti ve güven', () => {
  it('beklenen puan güce göre: iki tarafın toplamı makul, güçlü taraf daha çok puan bekler', () => {
    const state = copy();
    const f = state.intl.fixtures.find((x) => x.stage === STAGE.group && x.home === 0)!;
    const home = nationalExpected(state, f, f.home);
    const away = nationalExpected(state, f, f.away);
    expect(home + away).toBeGreaterThan(2.2);
    expect(home + away).toBeLessThan(3);
    const strong = clone(state);
    for (const p of strong.players) if (p.nation === f.home) p.ca = Math.min(200, p.ca + 30);
    expect(nationalExpected(strong, f, f.home)).toBeGreaterThan(home + 0.3);
    // Turnuva maçında biri tur atlar: beklentilerin toplamı tam üç puan.
    const cup = { ...f, stage: STAGE.semi };
    expect(nationalExpected(state, cup, f.home) + nationalExpected(state, cup, f.away)).toBeCloseTo(3, 2);
  });

  it('beklenen sıra 1 ile sondan bir önceki arasındadır', () => {
    const state = copy();
    const n = intlNationCount(state);
    const targets = Array.from({ length: n }, (_, i) => nationalTarget(state, i));
    expect(Math.min(...targets)).toBe(1);
    expect(Math.max(...targets)).toBe(n - 1);
  });

  it('galibiyet güveni artırır, yenilgi düşürür; üst üste yenilgi önce uyarı sonra görevden alma getirir', () => {
    const state = copy();
    const job = startNational(state, 0);
    const rep = state.user.rep;
    const f = { ...state.intl.fixtures.find((x) => x.stage === STAGE.group && x.home === 0)!, played: true, hg: 2, ag: 0 };
    const outlook = { expected: 1.4, leftOut: [], favoured: [] };
    reviewNationalMatch(state, f, outlook);
    expect(job.confidence).toBe(J.confidence + 8);
    expect(job.notes[0]).toMatchObject({ kind: NATIONAL_NOTE.result, delta: 8, a: f.away, b: 200 });
    const lost = { ...f, hg: 0, ag: 3 };
    let guard = 0;
    while (state.intl.job && guard++ < 30) reviewNationalMatch(state, lost, outlook);
    expect(state.inbox.filter((m) => m.key === 'inbox.intlWarning')).toHaveLength(1);
    expect(state.inbox.some((m) => m.key === 'inbox.intlFired')).toBe(true);
    expect(state.intl.past[0]).toMatchObject({ nation: 0, reason: NATIONAL_END.fired, w: 1 });
    expect(state.user.rep).toBeLessThan(rep);
    expect(state.user.fired).toBe(false);
  });

  it('kadroyu hak eden kendi oyuncusunu çağırmamak ve hak etmeyeni çağırmak güven kaybettirir', () => {
    const state = copy();
    // Kulüp: Türk milli takımının en iyi oyuncularından birinin kulübü.
    const best = pickNationalSquad(state, 0).filter((p) => p.pos[P.GK]! < 15).sort((a, b) => b.ca - a.ca)[0]!;
    state.user.clubId = best.clubId!;
    const job = startNational(state, 0);
    expect(ownLeftOut(state)).toEqual([]);
    expect(ownFavoured(state)).toEqual([]);
    const other = nationalPool(state, 0).find((p) => !job.squad.includes(p.id) && p.pos[P.GK]! < 15 && p.clubId !== state.user.clubId)!;
    swapNational(state, best.id, other.id);
    expect(ownLeftOut(state).map((p) => p.id)).toEqual([best.id]);
    const weak = nationalPool(state, 0).filter((p) => !job.squad.includes(p.id) && p.pos[P.GK]! < 15).pop()!;
    weak.clubId = state.user.clubId;
    weak.ca = 20;
    swapNational(state, other.id, weak.id);
    expect(ownFavoured(state).map((p) => p.id)).toEqual([weak.id]);
    const morale = best.morale;
    const before = job.confidence;
    const f = { ...state.intl.fixtures.find((x) => x.stage === STAGE.group && x.home === 0)!, played: true, hg: 1, ag: 0 };
    reviewNationalMatch(state, f, { expected: 3, leftOut: ownLeftOut(state), favoured: ownFavoured(state) });
    expect(job.confidence).toBe(before - J.leftOut - J.favour);
    expect(best.morale).toBe(Math.max(0, morale - J.leftOutMorale));
  });
});

describe('maç durağı ve hızlı sonuç', () => {
  it('görev varken milli maç gününde oyun durur, maç aynı motorla biter ve yalnız milli etkisi yazılır', () => {
    const state = copy();
    startNational(state, 0);
    toNational(state);
    const job = state.intl.job!;
    const f = nationalDue(state)!;
    expect(state.pending).toEqual({ kind: 'intl', fixture: INTL_ID + f.id });
    const fixture = fixtureById(state, INTL_ID + f.id)!;
    expect(isNational(fixture)).toBe(true);
    expect(isFriendly(fixture)).toBe(false);
    expect([teamNation(fixture.home), teamNation(fixture.away)]).toEqual([f.home, f.away]);
    expect(nationTeam(f.home)).toBe(fixture.home);
    expect(stateProblems(state)).toEqual([]);
    expect(() => resignNational(state)).toThrow();
    // Gün ilerlemez: maç oynanmadan devam edilemez.
    expect(advance(state, { maxDays: 5 })).toMatchObject({ daysAdvanced: 0, stop: 'intl' });

    const before = new Map(state.players.map((p) => [p.id, { caps: p.caps, goals: p.intGoals, stats: { ...p.stats }, sharp: p.sharp, susp: [...p.susp], form: [...p.form], cond: p.cond }]));
    const club = state.clubs[state.user.clubId]!;
    const balance = club.fin.balance;
    const last = state.lastMatch;
    const report = finishUserMatch(state);
    expect(state.pending).toBeNull();
    expect(state.live).toBeNull();
    expect(state.lastMatch).toBe(last);
    expect(state.intl.report).toBe(report);
    expect(club.fin.balance).toBe(balance);
    expect(f.played).toBe(true);
    expect([f.hg, f.ag]).toEqual(report.score);
    let caps = 0;
    let goals = 0;
    let tired = 0;
    for (const p of state.players) {
      const old = before.get(p.id)!;
      caps += p.caps - old.caps;
      goals += p.intGoals - old.goals;
      if (p.cond < old.cond) tired++;
      expect(p.stats).toEqual(old.stats);
      expect(p.sharp).toBe(old.sharp);
      expect(p.susp).toEqual(old.susp);
      expect(p.form).toEqual(old.form);
    }
    const real = report.players.filter((x) => x.mins > 0 && !isFiller(x.id));
    expect(caps).toBe(real.length);
    expect(goals).toBe(real.reduce((sum, x) => sum + x.goals, 0));
    expect(tired).toBeGreaterThan(18);
    expect(job.p).toBe(1);
    expect(job.w + job.d + job.l).toBe(1);
    const row = state.intl.table.find((r) => r.nation === 0)!;
    expect(row.p).toBe(1);
    expect(stateProblems(state)).toEqual([]);
    // Takvim sürer.
    play(state, 7);
    expect(stateProblems(state)).toEqual([]);
  }, 60_000);

  it('aynı tohum aynı milli maç sonucunu verir; kulüpten kovulmak görevi bitirmez', () => {
    const run = () => {
      const state = copy();
      startNational(state, 0);
      toNational(state);
      const report = finishUserMatch(state);
      return { state, line: JSON.stringify([report.score, report.players.map((p) => [p.id, p.mins, p.rating, p.goals])]) };
    };
    const a = run();
    expect(run().line).toBe(a.line);
    a.state.user.fired = true;
    a.state.user.offers = [a.state.clubs.find((c) => c.id !== a.state.user.clubId && c.nation === 0)!.id];
    resolveStop(a.state, advance(a.state, { maxDays: 1 }).stop);
    expect(a.state.user.fired).toBe(false);
    expect(a.state.intl.job?.nation).toBe(0);
  }, 60_000);

  it('turnuva maçında berabere biterse uzatma ve penaltılarla tur belli olur', () => {
    const base = copy();
    startNational(base, 0);
    toNational(base);
    const due = nationalDue(base)!;
    due.stage = STAGE.semi;
    let pens = 0;
    for (let k = 0; k < 40 && pens < 2; k++) {
      const state = clone(base);
      state.meta.seed = `milli-${k}`;
      const report = finishUserMatch(state);
      const f = state.intl.fixtures[due.id]!;
      expect([f.home, f.away]).toContain(intlWinner(f));
      if (f.hg !== f.ag) {
        expect(f.pens).toBe(-1);
        continue;
      }
      pens++;
      expect(report.reg).toHaveLength(2);
      expect(report.shootout!.score[0] > report.shootout!.score[1] ? 0 : 1).toBe(f.pens);
    }
    expect(pens).toBeGreaterThan(0);
  }, 60_000);
});

describe('döngü', () => {
  it('görev bütün döngüyü sürer: her milli maçta durulur, tablo ve şampiyon eksiksizdir', () => {
    const state = copy();
    startNational(state, 0);
    state.intl.job!.confidence = 100;
    let stops = 0;
    let guard = 0;
    while (state.season < 2028 && guard++ < 2000) {
      if (state.intl.job) state.intl.job.confidence = 100;
      const r = advance(state, { maxDays: 30 });
      if (r.stop === 'intl') {
        stops++;
        expect(state.intl.job!.squad).toHaveLength(23);
      }
      resolveStop(state, r.stop);
    }
    expect(state.season).toBe(2028);
    const n = intlNationCount(state);
    expect(stops).toBeGreaterThanOrEqual(2 * (n - 1));
    expect(state.intl.history).toHaveLength(1);
    // Güveni yeten menajerin sözleşmesi yeni döngü için uzar.
    expect(state.intl.job).toMatchObject({ nation: 0, p: stops, warned: false });
    expect(state.intl.job!.notes.some((x) => x.kind === NATIONAL_NOTE.rank)).toBe(true);
    expect(state.inbox.some((m) => m.key === 'inbox.intlRenewed')).toBe(true);
    expect(stateProblems(state)).toEqual([]);
    endNational(state, NATIONAL_END.expired);
    expect(state.intl.past).toHaveLength(1);
  }, 120_000);
});
