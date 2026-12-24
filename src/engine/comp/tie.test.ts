/**
 * Eleme sonucunun ayrıştırılması, oyunun normal akışında (yeni oyun + gün ilerletme + canlı maç): normal süre,
 * uzatma, toplam skor, penaltı serisi ve turu geçen takım birbirine karışmaz; basın, yönetim ve ekran görünümleri
 * sonucu doğru yorumlar. Senaryolar canlı maçta skoru dayatarak kurulur (devre sonu kararı motorun kendi akışında
 * verilir); geri kalan her şey — uzatma, penaltılar, tur, basın, gelen kutusu — motorun normal yoludur.
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { pressResult } from '../career/press';
import type { MatchState } from '../match/types';
import { A } from '../model/attrs';
import { fixtureById } from '../model/friendly';
import type { Fixture, GameState } from '../model/state';
import { advance } from '../sim/advance';
import { finishUserMatch, startUserMatch, stepUserMatch } from '../sim/userMatch';
import { newGame, newWorldGame } from '../testkit';
import { cupTag } from '../views/cup';
import { matchView, reportView } from '../views/matchView';
import { pressView } from '../views/press';
import { CUP, stageOf, tieOf } from './cup';
import { matchOutcome, stakeOutcome, TIE_BY, TIE_STORY, tieResult, tieStory } from './tie';

const copy = (g: GameState): GameState => JSON.parse(JSON.stringify(g)) as GameState;

/** Sıradaki kullanıcı maçı `want` koşulunu sağlayana kadar ilerler (aradaki maçlar hızlı sonuçla geçilir). */
function toMatch(g: GameState, want: (f: Fixture) => boolean): Fixture {
  for (let guard = 0; guard < 600; guard++) {
    if (g.pending === null) {
      advance(g, { maxDays: 30 });
      continue;
    }
    if (g.pending.kind !== 'match') throw new Error(`beklenmeyen durak: ${g.pending.kind}`);
    const f = fixtureById(g, g.pending.fixture)!;
    if (want(f)) return f;
    finishUserMatch(g);
  }
  throw new Error('aranan maç gelmedi');
}

const side = (g: GameState, f: Fixture) => (f.home === g.user.clubId ? 0 : 1);

/**
 * Maçı canlı oynatır; her adımdan önce `fix` skoru dayatır. `stop` doğru dönünce durur (verilmezse maç sonu).
 * Adım 5 saniyedir: devre sonu kararı adımın içinde verildiğinden dayatılan skor o karara yansır.
 */
function live(g: GameState, fix: (ms: MatchState, mine: number) => void, stop: (ms: MatchState) => boolean = () => false): MatchState {
  const ms = startUserMatch(g);
  const mine = side(g, g.fixtures[ms.fixture]!);
  for (let guard = 0; guard < 4000 && ms.period !== 4 && !stop(ms); guard++) {
    fix(ms, mine);
    stepUserMatch(g, 5);
  }
  return ms;
}

/** Kullanıcının skoru `mine`, rakibinki `theirs`. */
const score = (mine: number, theirs: number) => (ms: MatchState, s: number) => {
  ms.score[s] = mine;
  ms.score[1 - s] = theirs;
};

/** Penaltı becerilerini bir tarafa yatırır: `strong` tarafı iyi atar ve iyi kurtarır, diğeri kötü. */
function tilt(ms: MatchState, strong: number): void {
  for (const mp of ms.players) {
    const v = mp.side === strong ? 200 : 10;
    // Penaltı serisinin okuduğu bütün özellikler (şema 18: penaltı, penaltı kurtarma, baskı altında performans, sezgi dahil).
    for (const a of [A.setPieces, A.finishing, A.composure, A.reflexes, A.oneOnOnes, A.agility, A.penalties, A.penaltySaving, A.pressure, A.anticipation]) {
      mp.attrs[a] = v;
    }
  }
}

describe('tek maçlı eleme: normal süre, uzatma ve penaltılar ayrı tutulur (normal akış)', () => {
  // Tek ülkeli oyunda kullanıcı önce süper kupayı, sonra ulusal kupa turlarını (hepsi tek maç) oynar. Tohum, ara
  // maçları hızlı sonuçla geçilen menajerin finalden önce kovulmadığı bir sezon verir (V3 verisiyle `b8-akis`te kovuluyordu).
  const g = newGame('b8-akis-1', 0);
  const me = g.user.clubId;

  it('süper kupa: 90 dakika berabere biterse uzatma oynanmaz, doğrudan penaltılara gidilir', () => {
    const f = toMatch(g, (x) => x.cup >= 0 && g.cups[x.cup]!.kind === CUP.super);
    expect(BALANCE.cup.extraTime[CUP.super]).toBe(false);
    const ms = live(g, score(1, 1));
    expect(ms.period).toBe(4);
    expect(ms.reg).toEqual([]);
    const view = matchView(g)!;
    expect(view.decider).toBe(false);
    expect(view.toPens).toBe(true);
    const report = finishUserMatch(g);
    expect(report.reg).toEqual([]);
    expect(report.shootout).not.toBeNull();
    const r = tieResult(g, f)!;
    expect(r).toMatchObject({ leg: 0, normal: [1, 1], extra: null, final: [1, 1], agg: [1, 1], by: TIE_BY.pens });
    expect(r.pens).toEqual(report.shootout!.score);
    expect(r.pens![0]).not.toBe(r.pens![1]);
    // Maçın kendi sonucu beraberliktir; kupayı penaltıları kazanan alır ve basın bunu galibiyet/mağlubiyet sayar.
    expect([f.hg, f.ag]).toEqual([1, 1]);
    expect(matchOutcome(f, me)).toBe(1);
    const winner = r.pens![0]! > r.pens![1]! ? f.home : f.away;
    expect(r.winner).toBe(winner);
    expect(g.cups[f.cup]!.winner).toBe(winner);
    expect(stakeOutcome(g, f, me)).toBe(winner === me ? 2 : 0);
    expect(tieStory(g, f, me)).toBe(winner === me ? TIE_STORY.wonPens : TIE_STORY.lostPens);
    expect(cupTag(g, f)!.tie).toMatchObject({ normal: [1, 1], extra: [], pens: r.pens, by: TIE_BY.pens, winner: winner === f.home ? 0 : 1 });
  });

  it('ulusal kupa turu: 90 dakika 1–1, uzatmada 2–1 — normal süre skoru, uzatma golleri ve son skor ayrı', () => {
    const f = toMatch(g, (x) => x.cup >= 0 && g.cups[x.cup]!.kind === CUP.national);
    const s = side(g, f);
    expect(tieOf(g, f)!.second).toBe(-1);
    // 90 dakika: 1–1 → uzatma öncesi ara.
    const ms = live(g, score(1, 1), (m) => m.period === 5);
    expect(ms.period).toBe(5);
    expect(ms.reg).toEqual([1, 1]);
    let view = matchView(g)!;
    expect(view.period).toBe(5);
    expect(view.reg).toEqual([1, 1]);
    expect(view.decider).toBe(true);
    expect(view.toPens).toBe(false);
    const subsBefore = view.subsLeft;
    // Uzatma: kullanıcı öne geçer. Uzatmanın devre arasında da durulur.
    live(g, score(2, 1), (m) => m.period === 7);
    view = matchView(g)!;
    expect(view.period).toBe(7);
    expect(view.subsLeft).toBe(subsBefore + BALANCE.cup.extraSubs);
    expect(view.minute).toBe(105);
    live(g, score(2, 1));
    expect(matchView(g)!.toPens).toBe(false);
    const report = finishUserMatch(g);
    expect(report.reg).toEqual([1, 1]);
    expect(report.shootout).toBeNull();
    const final = s === 0 ? [2, 1] : [1, 2];
    const extra = s === 0 ? [1, 0] : [0, 1];
    expect(report.score).toEqual(final);
    const r = tieResult(g, f)!;
    expect(r).toMatchObject({ leg: 0, normal: [1, 1], extra, final, agg: final, pens: null, winner: me, by: TIE_BY.extra });
    expect(tieStory(g, f, me)).toBe(TIE_STORY.wonExtra);
    expect(pressResult(g, f)).toBe(2);
    expect(pressView(g)).toMatchObject({ phase: 1, result: 2, story: TIE_STORY.wonExtra, final: false });
    expect(cupTag(g, f)!.tie).toMatchObject({ normal: [1, 1], extra, pens: [], by: TIE_BY.extra, winner: s });
    // Uzatma oynayanların süresi 90 dakikayı aşar; kimse 120 dakikadan (uzatma payıyla ~130) fazla oynamış görünmez.
    const mins = report.players.filter((p) => p.side === s).map((p) => p.mins);
    expect(Math.max(...mins)).toBeGreaterThan(105);
    expect(Math.max(...mins)).toBeLessThan(135);
  });

  it('final uzatmada da berabere: penaltılarla kazanınca basın, yönetim ve gelen kutusu kupayı kazanılmış sayar; kaybedince kaybedilmiş', () => {
    // Finale kadar: her kupa turu canlı oynanır ve kullanıcı kazandırılır.
    let f = toMatch(g, (x) => x.cup >= 0 && g.cups[x.cup]!.kind === CUP.national);
    for (let guard = 0; guard < 8 && stageOf(g.cups[f.cup]!, f) !== 1; guard++) {
      live(g, score(2, 0));
      finishUserMatch(g);
      expect(tieResult(g, f)).toMatchObject({ extra: null, pens: null, winner: me, by: TIE_BY.normal });
      f = toMatch(g, (x) => x.cup >= 0 && g.cups[x.cup]!.kind === CUP.national);
    }
    const cup = g.cups[f.cup]!;
    expect(stageOf(cup, f)).toBe(1);
    const s = side(g, f);
    // Final: 90 dakika 0–0, uzatma 1–1 → penaltılar. Maç bitmiş, sonuç henüz işlenmemiş durumda dallanır.
    live(g, score(0, 0), (m) => m.period === 5);
    const ms = live(g, score(1, 1));
    expect(ms.period).toBe(4);
    expect(ms.reg).toEqual([0, 0]);
    expect(matchView(g)!.toPens).toBe(true);
    g.press!.promised = 1;

    const finish = (strong: number, promised: number) => {
      const x = copy(g);
      x.press!.promised = promised;
      tilt(x.live!, strong);
      const report = finishUserMatch(x);
      return { x, report, fx: x.fixtures[f.id]! };
    };

    // Kazanılan seri.
    const won = finish(s, 1);
    const r = tieResult(won.x, won.fx)!;
    expect(r).toMatchObject({ leg: 0, normal: [0, 0], extra: [1, 1], final: [1, 1], agg: [1, 1], winner: me, by: TIE_BY.pens });
    expect(won.report.reg).toEqual([0, 0]);
    expect(won.report.score).toEqual([1, 1]);
    expect(r.pens![s]).toBeGreaterThan(r.pens![1 - s]!);
    expect([won.fx.hg, won.fx.ag]).toEqual([1, 1]);
    expect(matchOutcome(won.fx, me)).toBe(1);
    expect(won.x.cups[f.cup]!.winner).toBe(me);
    expect(pressResult(won.x, won.fx)).toBe(2);
    expect(pressView(won.x)).toMatchObject({ phase: 1, result: 2, story: TIE_STORY.wonPens, final: true });
    // Maç raporu: skor 1–1 kalır, normal süre ve seri ayrı; tur notu kupayı kazananı gösterir.
    const shown = reportView(won.x)!;
    expect(shown.score).toEqual([1, 1]);
    expect(shown.reg).toEqual([0, 0]);
    expect(shown.shootout!.score).toEqual(r.pens);
    expect(shown.cup!.tie).toMatchObject({ normal: [0, 0], extra: [1, 1], pens: r.pens, winner: s, by: TIE_BY.pens });
    const ofCup = (x: GameState) => x.inbox.filter((i) => i.ref?.t === 'cup' && i.ref.id === cup.id);
    expect(ofCup(won.x).map((i) => i.key)).toContain('inbox.cupWonPens');
    expect(ofCup(won.x).map((i) => i.key)).not.toContain('inbox.cupFinalLostPens');
    expect(ofCup(won.x).find((i) => i.key === 'inbox.cupWonPens')!.params).toMatchObject({ won: r.pens![s], lost: r.pens![1 - s] });
    expect(won.x.news.some((n) => n.key === 'news.cupWinnerPens' && n.ref?.t === 'cup' && n.ref.id === cup.id)).toBe(true);
    // Yönetim: maç önünde verilen "kazanacağız" sözü penaltılarla alınan kupada tutulmuş sayılır.
    const plain = finish(s, 0);
    const delta = won.x.clubs[me]!.board.confidence - plain.x.clubs[me]!.board.confidence;
    if (plain.x.clubs[me]!.board.confidence + BALANCE.press.promiseKept <= 100) expect(delta).toBe(BALANCE.press.promiseKept);
    else expect(delta).toBeGreaterThanOrEqual(0);

    // Kaybedilen seri: aynı maç, aynı skor; yalnızca atışların sonucu farklı.
    const lost = finish(1 - s, 1);
    const q = tieResult(lost.x, lost.fx)!;
    expect(q).toMatchObject({ normal: [0, 0], extra: [1, 1], final: [1, 1], by: TIE_BY.pens });
    expect(q.winner).not.toBe(me);
    expect(matchOutcome(lost.fx, me)).toBe(1);
    expect(lost.x.cups[f.cup]!.winner).toBe(q.winner);
    expect(pressResult(lost.x, lost.fx)).toBe(0);
    expect(pressView(lost.x)).toMatchObject({ result: 0, story: TIE_STORY.lostPens, final: true });
    expect(ofCup(lost.x).map((i) => i.key)).toContain('inbox.cupFinalLostPens');
    expect(ofCup(lost.x).map((i) => i.key)).not.toContain('inbox.cupWonPens');
    const lostPlain = finish(1 - s, 0);
    const drop = lost.x.clubs[me]!.board.confidence - lostPlain.x.clubs[me]!.board.confidence;
    if (lostPlain.x.clubs[me]!.board.confidence + BALANCE.press.promiseBroken >= 0) expect(drop).toBe(BALANCE.press.promiseBroken);
    else expect(drop).toBeLessThanOrEqual(0);
  });
});

describe('çift maçlı eleme: maçın skoru ile turun sonucu ayrışır (normal akış)', () => {
  // Altı ülkeli dünyada kulüp 3 (2025/26 sırasıyla) kıta kupası ön elemesini çift maçlı oynar.
  const base = newWorldGame('b8-iki-ayak', 3, [0, 1, 2, 3, 4, 5], [0]);
  const me = base.user.clubId;
  const twoLegged = (g: GameState) => (x: Fixture) => (tieOf(g, x)?.second ?? -1) >= 0;
  const first = toMatch(base, twoLegged(base));

  /** İlk maç ve rövanş verilen skorlarla (kullanıcı–rakip) oynanır; rövanşta gerekirse uzatma skoru da dayatılır. */
  function tieRun(leg1: [number, number], leg2: [number, number], extra?: [number, number]) {
    const g = copy(base);
    const f1 = g.fixtures[first.id]!;
    expect(tieOf(g, f1)!.fixture).toBe(f1.id);
    live(g, score(leg1[0], leg1[1]));
    finishUserMatch(g);
    const f2 = toMatch(g, twoLegged(g));
    expect(tieOf(g, f2)!.second).toBe(f2.id);
    const before = matchView(startUserMatchView(g))!;
    g.press!.promised = 1;
    live(g, score(leg2[0], leg2[1]), (m) => m.period === 5);
    const at90 = matchView(g)!;
    if (extra) live(g, score(extra[0], extra[1]));
    const end = matchView(g)!;
    const plain = copy(g);
    plain.press!.promised = 0;
    finishUserMatch(plain);
    const report = finishUserMatch(g);
    return { g, f1, f2, before, at90, end, report, plain };
  }
  function startUserMatchView(g: GameState): GameState {
    startUserMatch(g);
    return g;
  }

  it('ilk maç turu belirlemez: sonucu maçın kendi skorudur', () => {
    const g = copy(base);
    const f1 = g.fixtures[first.id]!;
    expect(matchView(startUserMatchView(g))!.decider).toBe(false);
    live(g, score(0, 1));
    expect(g.live!.period).toBe(4);
    expect(matchView(g)!.toPens).toBe(false);
    finishUserMatch(g);
    expect(tieResult(g, f1)).toMatchObject({ leg: 1, winner: -1, by: TIE_BY.open, pens: null, extra: null });
    expect(stakeOutcome(g, f1, me)).toBe(0);
    expect(tieStory(g, f1, me)).toBe(TIE_STORY.none);
    expect(cupTag(g, f1)).toMatchObject({ leg: 1, tie: null });
  });

  it('rövanşı 0–1 kaybedip toplamda 2–1 ile tur atlamak: maç mağlubiyet, tur galibiyet', () => {
    const { g, f1, f2, before, report, plain } = tieRun([2, 0], [0, 1]);
    const s = side(g, f2);
    expect(side(g, f1)).toBe(1 - s);
    // Canlı ekranda ilk maçın skoru bu maçın ev–deplasman sırasıyla görünür.
    const firstInOrder = s === 0 ? [2, 0] : [0, 2];
    expect(before.decider).toBe(true);
    expect(before.cup).toMatchObject({ leg: 2, first: firstInOrder });
    expect(report.reg).toEqual([]);
    expect(report.shootout).toBeNull();
    const final = s === 0 ? [0, 1] : [1, 0];
    const agg = s === 0 ? [2, 1] : [1, 2];
    expect(tieResult(g, f2)).toMatchObject({ leg: 2, normal: final, extra: null, final, first: firstInOrder, agg, pens: null, winner: me, by: TIE_BY.normal });
    expect(matchOutcome(f2, me)).toBe(0);
    expect(stakeOutcome(g, f2, me)).toBe(2);
    expect(tieStory(g, f2, me)).toBe(TIE_STORY.throughDespiteLoss);
    expect(pressView(g)).toMatchObject({ phase: 1, result: 2, story: TIE_STORY.throughDespiteLoss });
    expect(cupTag(g, f2)!.tie).toMatchObject({ normal: final, extra: [], agg, pens: [], winner: s, by: TIE_BY.normal });
    // Maç raporu: skor mağlubiyet (0–1), tur notu kullanıcının tarafını turu geçen olarak gösterir.
    const shown = reportView(g)!;
    expect(shown.score).toEqual(final);
    expect(shown.cup!.tie).toMatchObject({ normal: final, agg, winner: s, by: TIE_BY.normal });
    // Verilen söz turu geçmekle tutulur.
    const quiet = plain.clubs[me]!.board.confidence;
    if (quiet + BALANCE.press.promiseKept <= 100) expect(g.clubs[me]!.board.confidence - quiet).toBe(BALANCE.press.promiseKept);
    // Tur sürer: kulüp kupada kalır.
    const cup = g.cups[f2.cup]!;
    expect(tieOf(g, f2)!.winner).toBe(me);
    expect(cup.winner).not.toBe(tieOf(g, f2)!.home === me ? tieOf(g, f2)!.away : tieOf(g, f2)!.home);
  });

  it('rövanşta 1–1 berabere kalıp toplamda 1–2 ile elenmek: maç beraberlik, tur mağlubiyet', () => {
    const { g, f2, report, plain } = tieRun([0, 1], [1, 1]);
    const s = side(g, f2);
    expect(report.reg).toEqual([]);
    const agg = s === 0 ? [1, 2] : [2, 1];
    const r = tieResult(g, f2)!;
    expect(r).toMatchObject({ leg: 2, normal: [1, 1], extra: null, final: [1, 1], agg, pens: null, by: TIE_BY.normal });
    expect(r.winner).not.toBe(me);
    expect(matchOutcome(f2, me)).toBe(1);
    expect(stakeOutcome(g, f2, me)).toBe(0);
    expect(tieStory(g, f2, me)).toBe(TIE_STORY.outDespiteDraw);
    expect(pressView(g)).toMatchObject({ phase: 1, result: 0, story: TIE_STORY.outDespiteDraw });
    // Maç raporu: skor beraberlik (1–1), tur notu rakibi turu geçen olarak gösterir.
    const shown = reportView(g)!;
    expect(shown.score).toEqual([1, 1]);
    expect(shown.cup!.tie).toMatchObject({ normal: [1, 1], agg, pens: [], winner: 1 - s, by: TIE_BY.normal });
    const quiet = plain.clubs[me]!.board.confidence;
    if (quiet + BALANCE.press.promiseBroken >= 0) expect(g.clubs[me]!.board.confidence - quiet).toBe(BALANCE.press.promiseBroken);
  });

  it('rövanşı 2–1 kazanıp toplamda 2–3 ile elenmek: maç galibiyet, tur mağlubiyet', () => {
    const { g, f2 } = tieRun([0, 2], [2, 1]);
    expect(matchOutcome(f2, me)).toBe(2);
    expect(stakeOutcome(g, f2, me)).toBe(0);
    expect(tieStory(g, f2, me)).toBe(TIE_STORY.outDespiteWin);
    expect(pressView(g)).toMatchObject({ result: 0, story: TIE_STORY.outDespiteWin });
  });

  it('toplam skor eşit: rövanşta uzatma oynanır, orada da bozulmazsa penaltılar; beş ayrı bilgi karışmaz', () => {
    const { g, f2, at90, end, report } = tieRun([1, 0], [0, 1], [0, 1]);
    const s = side(g, f2);
    const normal = s === 0 ? [0, 1] : [1, 0];
    expect(at90.period).toBe(5);
    expect(at90.reg).toEqual(normal);
    expect(end.period).toBe(4);
    expect(end.toPens).toBe(true);
    expect(report.reg).toEqual(normal);
    expect(report.shootout).not.toBeNull();
    const r = tieResult(g, f2)!;
    expect(r).toMatchObject({ leg: 2, normal, extra: [0, 0], final: normal, first: s === 0 ? [1, 0] : [0, 1], agg: [1, 1], by: TIE_BY.pens });
    expect(r.pens).toEqual(report.shootout!.score);
    const through = r.pens![s]! > r.pens![1 - s]!;
    expect(r.winner === me).toBe(through);
    // Maçın kendisi kaybedildi; turu penaltılar belirledi.
    expect(matchOutcome(f2, me)).toBe(0);
    expect(stakeOutcome(g, f2, me)).toBe(through ? 2 : 0);
    expect(tieStory(g, f2, me)).toBe(through ? TIE_STORY.wonPens : TIE_STORY.lostPens);
  });

  it('rövanşta uzatmada gelen gol turu belirler: uzatma golü normal süre skoruna karışmaz', () => {
    const { g, f2, report } = tieRun([1, 0], [0, 1], [1, 1]);
    const s = side(g, f2);
    const normal = s === 0 ? [0, 1] : [1, 0];
    const extra = s === 0 ? [1, 0] : [0, 1];
    expect(report.reg).toEqual(normal);
    expect(report.score).toEqual([1, 1]);
    expect(report.shootout).toBeNull();
    expect(tieResult(g, f2)).toMatchObject({ normal, extra, final: [1, 1], agg: s === 0 ? [2, 1] : [1, 2], pens: null, winner: me, by: TIE_BY.extra });
    expect(matchOutcome(f2, me)).toBe(1);
    expect(stakeOutcome(g, f2, me)).toBe(2);
    expect(tieStory(g, f2, me)).toBe(TIE_STORY.wonExtra);
  });
});
