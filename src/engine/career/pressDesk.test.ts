import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, weekdayOf } from '../core/gameDate';
import { stateProblems } from '../model/integrity';
import type { GameState, Offer, Player, Press } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { hashGame, runQuery } from '../sim/queries';
import { finishUserMatch } from '../sim/userMatch';
import { newGame, playToFirstMatch, resolveStop } from '../testkit';
import { openingAsk, standardTerms } from '../transfer/contract';
import { cashDeal } from '../transfer/deal';
import { executeTransfer } from '../transfer/market';
import { makeOffer, proposeContract, resolveOffers, respondOffer } from '../transfer/offers';
import { MED_FINDING, medicalReport } from '../transfer/medical';
import { ownerOf } from '../transfer/owner';
import { findPlayer, squadOf } from '../world/lookup';
import { answerPress, expirePress, openPress, personalDelta, pressAfterMatch, pressEffect, PRESS_EVENT, resetPressForNewClub } from './press';
import {
  BEAT, beatJournalist, COLLAPSE, DESK, deskQuestions, nightlyDesk, offerStage, STAGE, syncStories, VOW, VOW_STATE, vowsAfterMatch, type React,
} from './pressDesk';

const P = BALANCE.press;
const D = P.desk;
const clone = (state: GameState): GameState => JSON.parse(JSON.stringify(state)) as GameState;
const react: React = (p, base) => personalDelta(p, base, false);

/** İlk maç sabahı: gazeteciler atanmış, maç önü toplantısı açık. */
function ready(seed: string): GameState {
  const state = newGame(seed, 0);
  playToFirstMatch(state);
  const club = state.clubs[0]!;
  club.fin.transferBudget = 500_000_000;
  club.fin.wageBudget = 500_000_000;
  club.fin.balance = 500_000_000;
  return state;
}

const base = ready('masa');

/** Toplantıyı tek soruya indirir: konu, soran gazeteci, ilgili oyuncu ve ölçü. */
function ask(state: GameState, topic: number, journalist: number, player = -1, n = 0): void {
  const press = state.press as Press;
  state.press = { ...press, phase: 0, topics: [topic], asks: [{ journalist, player, n }] };
}

const journalist = (state: GameState, beat: number) => beatJournalist(state, beat)!;
const storyNews = (state: GameState, player: number) => state.news.filter((n) => n.key === 'news.story' && n.ref?.id === player);

/** Başka kulübün oyuncusuna yapılan ve satıcının ertesi gün kabul ettiği teklif (kayıtlı senaryo: ilk uyan oyuncu). */
function agreedBid(from: GameState, skipClub = -1): { state: GameState; offer: Offer; player: Player } {
  for (const cand of from.players) {
    const owner = ownerOf(cand);
    if (owner === null || owner === 0 || owner === skipClub || cand.loan !== null || cand.value <= 0 || cand.value > 20_000_000) continue;
    const state = clone(from);
    try {
      const offer = makeOffer(state, cand.id, cand.value * 4);
      syncStories(state);
      offer.day = state.today - 1;
      resolveOffers(state);
      // Senaryo sözleşmenin imzasına kadar gider: sağlık raporunda bulgu çıkacak oyuncu uymaz.
      if (offer.status === 'agreed' && medicalReport(state, findPlayer(state, cand.id)!).finding === MED_FINDING.clean) return { state, offer, player: findPlayer(state, cand.id)! };
    } catch {
      // Bu oyuncuya teklif yapılamıyor (yabancı sınırı vb.): sıradaki denenir.
    }
  }
  throw new Error('kabul edilen teklif bulunamadı');
}

describe('basın masası: gazeteci uzmanlıkları', () => {
  it('dört uzmanlık atanır; transfer takipçisi ligdeki başka bir kulübe yakındır ve görünümde izlenir', () => {
    const state = base;
    expect(state.media.journalists.map((j) => j.beat)).toEqual([BEAT.club, BEAT.national, BEAT.transfer, BEAT.tactic]);
    const chaser = journalist(state, BEAT.transfer);
    const league = state.comps[state.clubs[0]!.comp]!.clubs;
    expect(chaser.near).not.toBe(0);
    expect(league).toContain(chaser.near);
    expect(journalist(state, BEAT.club).near).toBe(0);
    const view = runQuery(state, 'media').journalists;
    expect(view.map((j) => j.beat)).toEqual([0, 3, 1, 2]);
    expect(view.find((j) => j.beat === BEAT.transfer)!.near).toEqual({ id: chaser.near, name: state.clubs[chaser.near]!.name });
    expect(view.every((j) => j.claims === 0 && j.hits === 0)).toBe(true);
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('her uzmanlık kendi konusunu sorar: genç oyuncu kulüp muhabirinden, transfer planı takipçiden, sezon hedefi ulusal gazeteciden', () => {
    const state = clone(base);
    const club = state.clubs[0]!;
    // Sezonun ortası: yeterince maç oynanmış sayılır (gerçek fikstür kayıtlarından sayılır).
    const mine = state.fixtures.filter((f) => f.comp >= 0 && (f.home === 0 || f.away === 0));
    for (const f of mine.slice(0, D.youthFrom)) f.played = true;
    const fixture = mine[D.youthFrom]!;
    state.transfers.window = 1;
    club.board.target = 6;
    const young = squadOf(state, club).filter((p) => ageOn(p.birth, state.today) <= P.youthAge && p.loan === null && p.injury === null);
    expect(young.length).toBeGreaterThan(0);
    for (const p of young) p.stats.mins = 0;
    const best = young.reduce((a, b) => (b.ca > a.ca || (b.ca === a.ca && b.id < a.id) ? b : a));
    const questions = deskQuestions(state, fixture, new Set());
    const by = (topic: number) => questions.find((q) => q.topic === topic)!;
    expect(by(DESK.youthMinutes).ask).toEqual({ journalist: journalist(state, BEAT.club).id, player: best.id, n: D.vowMatches });
    expect(by(DESK.transferPlan).ask.journalist).toBe(journalist(state, BEAT.transfer).id);
    expect(by(DESK.seasonTarget).ask).toEqual({ journalist: journalist(state, BEAT.national).id, player: -1, n: 6 - D.targetStep });
    // Dönem kapalıyken transfer planı, sezonun ilk maçlarında hiçbiri sorulmaz.
    state.transfers.window = 0;
    expect(deskQuestions(state, fixture, new Set()).some((q) => q.topic === DESK.transferPlan)).toBe(false);
    expect(deskQuestions(base, state.fixtures[base.press!.fixture]!, new Set())).toEqual([]);
  });

  it('aynı yanıta uzmanlığa göre farklı tepki: güven, yönetime ve oyuncuya düşen pay', () => {
    const tones = [0, 1, 2];
    const trustAfter = (beat: number, topic: number, tone: number): number => {
      const state = clone(base);
      const j = journalist(state, beat);
      ask(state, topic, j.id, -1, 4);
      answerPress(state, [tone]);
      return j.trust - P.trustStart;
    };
    // Sezon hedefi sorusunun tablo payı güvene dokunmaz: fark yalnızca uzmanlığın ton tepkisidir.
    for (const beat of [BEAT.club, BEAT.transfer, BEAT.tactic, BEAT.national]) {
      expect(tones.map((tone) => trustAfter(beat, DESK.seasonTarget, tone))).toEqual(D.toneTrust[beat]);
    }
    expect(D.toneTrust[BEAT.transfer]![1]).toBeLessThan(D.toneTrust[BEAT.club]![1]!);
    // Yönetime düşen pay: ulusal gazetede iki kat.
    const boardWith = (beat: number): number => {
      const state = clone(base);
      ask(state, DESK.seasonTarget, journalist(state, beat).id, -1, 4);
      return pressEffect(state, [0]).board;
    };
    const row = P.events[DESK.seasonTarget - 6]![0]![3]!;
    expect(boardWith(BEAT.club)).toBe(row);
    expect(boardWith(BEAT.national)).toBe(row * 2);
    // Oyuncuya düşen pay: kulüp muhabirinin haberi soyunma odasında iki kat yankılanır.
    const young = squadOf(base, base.clubs[0]!).find((p) => ageOn(p.birth, base.today) <= P.youthAge)!;
    const personalWith = (beat: number): number => {
      const state = clone(base);
      ask(state, DESK.youthMinutes, journalist(state, beat).id, young.id, D.vowMatches);
      return pressEffect(state, [0]).reactions.find((r) => r.player === young.id)?.delta ?? 0;
    };
    const cell = P.events[DESK.youthMinutes - 6]![0]![0]!;
    expect(personalWith(BEAT.national)).toBe(personalDelta(young, cell, false));
    expect(personalWith(BEAT.club)).toBe(personalDelta(young, cell * 2, false));
    expect(personalWith(BEAT.club)).toBeLessThan(personalWith(BEAT.national));
  });

  it('önceki yanıtı uzmanlığına göre hatırlar: tersini duyan gazetecinin güveni düşer, süresi geçince unutur', () => {
    const young = squadOf(base, base.clubs[0]!).find((p) => ageOn(p.birth, base.today) <= P.youthAge)!;
    const run = (beat: number, daysLater: number) => {
      const state = clone(base);
      const j = journalist(state, beat);
      ask(state, DESK.youthMinutes, j.id, young.id, D.vowMatches);
      answerPress(state, [0]);
      const fixture = state.press!.fixture;
      state.today += daysLater;
      state.press = { fixture, phase: 0, topics: [], promised: 0, asks: [], fit: [] };
      ask(state, DESK.youthMinutes, j.id, young.id, D.vowMatches);
      const earlier = runQuery(state, 'press')!.questions[0]!.earlier;
      const trust = j.trust;
      const outcome = answerPress(state, [2]);
      return { delta: j.trust - trust, outcome, earlier, name: `${j.first} ${j.last}` };
    };
    const local = run(BEAT.club, 40);
    expect(local.earlier).toMatchObject({ tone: 0 });
    expect(local.outcome.flips).toEqual([local.name]);
    expect(local.delta).toBe(D.toneTrust[BEAT.club]![2]! + D.flipTrust[BEAT.club]!);
    // Ulusal gazeteci 40 gün önceki yanıtı hatırlamaz; 10 gün öncekini hatırlar ve daha ağır yazar.
    const far = run(BEAT.national, 40);
    expect(far.earlier).toBeNull();
    expect(far.outcome.flips).toBeUndefined();
    expect(far.delta).toBe(D.toneTrust[BEAT.national]![2]!);
    const near = run(BEAT.national, 10);
    expect(near.delta).toBe(D.toneTrust[BEAT.national]![2]! + D.flipTrust[BEAT.national]!);
    expect(D.flipTrust[BEAT.national]).toBeLessThan(D.flipTrust[BEAT.club]!);
  });
});

describe('basın masası: transfer haberinin aşamaları', () => {
  it('teklifin durumu aşamaya çevrilir', () => {
    const state = clone(base);
    const target = state.players.find((p) => ownerOf(p) !== null && ownerOf(p) !== 0 && p.loan === null)!;
    const offer = (over: Partial<Offer>): Offer => ({
      id: 900, kind: 'transfer', player: target.id, from: 0, to: ownerOf(target), terms: cashDeal(1), counter: null, rounds: 0, contract: null,
      talks: null, rivals: [], day: state.today, status: 'pending', ...over,
    });
    expect(offerStage(state, offer({}))).toEqual({ stage: STAGE.bid, why: -1 });
    expect(offerStage(state, offer({ status: 'countered' }))).toEqual({ stage: STAGE.bid, why: -1 });
    expect(offerStage(state, offer({ status: 'agreed' }))).toEqual({ stage: STAGE.clubs, why: -1 });
    expect(offerStage(state, offer({ status: 'agreed', to: null }))).toEqual({ stage: STAGE.contact, why: -1 });
    expect(offerStage(state, offer({ status: 'agreed', kind: 'pre' }))).toEqual({ stage: STAGE.contact, why: -1 });
    expect(offerStage(state, offer({ status: 'rejected' }))).toEqual({ stage: STAGE.collapsed, why: COLLAPSE.refused });
    expect(offerStage(state, offer({ status: 'withdrawn' }))).toEqual({ stage: STAGE.collapsed, why: COLLAPSE.withdrawn });
    // İmzalanmış ama oyuncu henüz gelmemiş: planlı geçiş bekliyorsa "oyuncuyla anlaşıldı", yoksa gerçekleşmemiştir.
    expect(offerStage(state, offer({ status: 'done' }))).toEqual({ stage: STAGE.collapsed, why: COLLAPSE.gone });
    state.transfers.moves.push({
      id: 1, player: target.id, from: ownerOf(target), to: 0, kind: 'transfer', agreed: state.today, join: state.today + 30, eligible: state.today + 30,
      deal: cashDeal(1), terms: null, reserved: 0, feeAtJoin: false, until: 0, origin: 0, est: false,
    });
    expect(offerStage(state, offer({ status: 'done' }))).toEqual({ stage: STAGE.player, why: -1 });
    // Satış: kullanıcının oyuncusuna gelen teklif.
    const own = squadOf(state, state.clubs[0]!)[0]!;
    expect(offerStage(state, offer({ player: own.id, from: 1, to: 0, status: 'done' }))).toEqual({ stage: STAGE.signed, why: -1 });
  });

  it('resmî teklif → kulüpler anlaştı → imza: tek haber kaydı güncellenir, bedel habere düşmez', () => {
    const chaser = journalist(base, BEAT.transfer);
    const { state, offer, player } = agreedBid(base, chaser.near);
    // Teklif yapıldığı gün: iddia olarak "resmî teklif" (gazeteci o kulübe yakın değil).
    const first = clone(base);
    makeOffer(first, player.id, player.value * 4);
    syncStories(first);
    expect(first.media.stories).toHaveLength(1);
    expect(first.media.stories[0]).toMatchObject({ player: player.id, dir: 0, stage: STAGE.bid, sure: false, offer: first.transfers.offers[0]!.id, closed: -1 });
    expect(storyNews(first, player.id)).toHaveLength(1);
    expect(storyNews(first, player.id)[0]!.params).toMatchObject({ st: STAGE.bid, was: -1, sure: 0, dir: 0 });
    // Yinelenebilir: aynı gün ikinci eşitleme hiçbir şeyi değiştirmez.
    const again = clone(first);
    syncStories(again);
    expect(again).toEqual(first);

    // Satıcı kabul etti: aynı haber "kulüpler anlaştı" olarak güncellenir; artık kesindir.
    syncStories(state);
    const story = state.media.stories[0]!;
    expect(story).toMatchObject({ stage: STAGE.clubs, was: STAGE.bid, sure: true, closed: -1 });
    const news = storyNews(state, player.id);
    expect(news).toHaveLength(1);
    expect(news[0]!.params).toMatchObject({ st: STAGE.clubs, was: STAGE.bid, sure: 1, club: state.clubs[offer.to!]!.name });
    // Gizli tutar haberde yoktur.
    expect(Object.keys(news[0]!.params)).not.toContain('fee');
    expect(Object.values(news[0]!.params)).not.toContain(offer.terms.fee);
    const view = runQuery(state, 'media').stories[0]!;
    expect(view).toMatchObject({ stage: STAGE.clubs, path: [STAGE.bid, STAGE.clubs], open: true, sure: true, player: { id: player.id } });

    // Sözleşme imzalanır: öykü kapanır; resmî transfer haberi çıktıysa imza ikinci kez yazılmaz.
    const club = state.clubs[0]!;
    const wanted = openingAsk(state, player, club, 3);
    let answer = proposeContract(state, offer.id, { ...wanted, wage: wanted.wage * 3 });
    for (let i = 0; i < 6 && !answer.accepted && answer.ask; i++) answer = proposeContract(state, offer.id, { ...answer.ask, wage: answer.ask.wage * 2 });
    expect(answer.accepted).toBe(true);
    expect(player.clubId).toBe(0);
    syncStories(state);
    expect(story).toMatchObject({ stage: STAGE.signed, was: STAGE.clubs, closed: state.today });
    const official = state.news.filter((n) => n.key === 'news.transfer' && n.ref?.id === player.id).length;
    expect(official + storyNews(state, player.id).length).toBe(1);
    // Gazetecinin teklif aşamasındaki tahmini sonuçlandı.
    const j = state.media.journalists[story.journalist]!;
    expect(j.claims).toBe(1);
    expect(j.hits).toBe(story.guess === 1 ? 1 : 0);
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('başka kulübün oyuncusunun gizli ayrılma isteği gazetecinin tahminine sızmaz', () => {
    const chaser = journalist(base, BEAT.transfer);
    const target = base.players.find((p) => ownerOf(p) !== null && ownerOf(p) !== 0 && ownerOf(p) !== chaser.near && p.loan === null && !p.listed && p.value > 0)!;
    const guessWith = (wantAway: boolean): number => {
      const state = clone(base);
      findPlayer(state, target.id)!.wantAway = wantAway;
      makeOffer(state, target.id, 1);
      syncStories(state);
      return state.media.stories[0]!.guess;
    };
    expect(guessWith(false)).toBeGreaterThanOrEqual(0);
    expect(guessWith(true)).toBe(guessWith(false));
  });

  it('gerçekleşmeyen transferde önceki haber güncellenir; yeni haber eklenmez', () => {
    const state = clone(base);
    const chaser = journalist(state, BEAT.transfer);
    const target = state.players.find((p) => ownerOf(p) !== null && ownerOf(p) !== 0 && ownerOf(p) !== chaser.near && p.loan === null && p.value > 2_000_000)!;
    const offer = makeOffer(state, target.id, 1);
    syncStories(state);
    expect(storyNews(state, target.id)[0]!.params).toMatchObject({ st: STAGE.bid });
    offer.day = state.today - 1;
    resolveOffers(state);
    expect(offer.status).toBe('rejected');
    syncStories(state);
    const story = state.media.stories[0]!;
    expect(story).toMatchObject({ stage: STAGE.collapsed, was: STAGE.bid, why: COLLAPSE.refused, closed: state.today, sure: true });
    const news = storyNews(state, target.id);
    expect(news).toHaveLength(1);
    expect(news[0]!.params).toMatchObject({ st: STAGE.collapsed, was: STAGE.bid, end: COLLAPSE.refused });
    expect(chaser.claims).toBe(1);
    expect(chaser.hits).toBe(story.guess === 0 ? 1 : 0);
    // Kapanan teklif yeniden haber olmaz.
    syncStories(state);
    expect(state.media.stories).toHaveLength(1);
    expect(storyNews(state, target.id)).toHaveLength(1);
  });

  it('transfer takipçisi aşamayı sorar; yalanlanıp imzalanan transfer çelişki olarak hatırlanır', () => {
    const chaser0 = journalist(base, BEAT.transfer);
    const { state, offer, player } = agreedBid(base, chaser0.near);
    const chaser = journalist(state, BEAT.transfer);
    const fixture = state.fixtures[state.press!.fixture]!;
    openPress(state, fixture, 0);
    const i = state.press!.topics.indexOf(DESK.rumour);
    expect(i).toBeGreaterThanOrEqual(0);
    expect(state.press!.asks[i]).toMatchObject({ journalist: chaser.id, player: player.id });
    const q = runQuery(state, 'press')!.questions[i]!;
    expect(q.journalist).toMatchObject({ beat: BEAT.transfer });
    expect(q.story).toMatchObject({ stage: STAGE.clubs, dir: 0 });
    expect(q.club).toBe(state.clubs[offer.to!]!.name);
    // Yalanla.
    const trust = chaser.trust;
    answerPress(state, state.press!.topics.map((t) => (t === DESK.rumour ? 0 : 1)));
    const story = state.media.stories[0]!;
    expect(story).toMatchObject({ said: 0, asked: STAGE.clubs });
    const afterDeny = chaser.trust;
    expect(afterDeny - trust).toBe(D.toneTrust[BEAT.transfer]![0]!);
    // Aynı aşamada ikinci kez sorulmaz.
    openPress(state, fixture, 0);
    expect(state.press!.topics).not.toContain(DESK.rumour);
    // İmza.
    const wanted = openingAsk(state, player, state.clubs[0]!, 3);
    let answer = proposeContract(state, offer.id, { ...wanted, wage: wanted.wage * 3 });
    for (let k = 0; k < 6 && !answer.accepted && answer.ask; k++) answer = proposeContract(state, offer.id, { ...answer.ask, wage: answer.ask.wage * 2 });
    expect(answer.accepted).toBe(true);
    syncStories(state);
    expect(chaser.trust).toBe(afterDeny + D.contradictTrust);
    expect(state.media.follow).toContainEqual(expect.objectContaining({ topic: DESK.deniedSigned, journalist: chaser.id, player: player.id, ref: story.id }));
    openPress(state, fixture, 0);
    expect(state.press!.topics[0]).toBe(DESK.deniedSigned);
    expect(state.press!.asks[0]).toMatchObject({ journalist: chaser.id, player: player.id });
    answerPress(state, state.press!.topics.map(() => 2));
    expect(state.media.follow.some((f) => f.topic === DESK.deniedSigned)).toBe(false);
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('kısa listeden çıkan söylenti iddiadır; teklif gelmezse söner ve isabet düşer', () => {
    const state = clone(base);
    const chaser = journalist(state, BEAT.transfer);
    const target = state.players.find((p) => ownerOf(p) !== null && ownerOf(p) !== 0 && ownerOf(p) !== chaser.near && p.loan === null)!;
    state.transfers.shortlist = [target.id];
    for (let day = 0; day < 140 && state.media.stories.length === 0; day++) {
      state.today++;
      syncStories(state);
    }
    const story = state.media.stories[0]!;
    expect(story).toMatchObject({ player: target.id, dir: 0, stage: STAGE.interest, sure: false, rumour: 1, offer: -1 });
    expect(weekdayOf(story.day)).toBe(0);
    expect(storyNews(state, target.id)[0]!.params).toMatchObject({ st: STAGE.interest, sure: 0 });
    // Aynı söylenti her hafta yeniden çıkmaz.
    for (let day = 0; day < 14; day++) {
      state.today++;
      syncStories(state);
    }
    expect(state.media.stories).toHaveLength(1);
    expect(storyNews(state, target.id)).toHaveLength(1);

    // Dal 1: teklif gelir → söylenti doğru çıkmıştır, aynı öykü "resmî teklif" olur.
    const bid = clone(state);
    makeOffer(bid, target.id, target.value);
    syncStories(bid);
    expect(bid.media.stories).toHaveLength(1);
    expect(bid.media.stories[0]).toMatchObject({ stage: STAGE.bid, was: STAGE.interest, rumour: 2, offer: bid.transfers.offers[0]!.id });
    expect(journalist(bid, BEAT.transfer)).toMatchObject({ claims: 1, hits: 1 });
    expect(storyNews(bid, target.id)).toHaveLength(1);

    // Dal 2: oyuncu listeden çıkar → haber "doğrulanmadı" olarak güncellenir.
    state.transfers.shortlist = [];
    state.today++;
    syncStories(state);
    expect(story).toMatchObject({ stage: STAGE.collapsed, why: COLLAPSE.cooled, rumour: 2 });
    expect(chaser).toMatchObject({ claims: 1, hits: 0 });
    expect(storyNews(state, target.id)).toHaveLength(1);
    expect(storyNews(state, target.id)[0]!.params).toMatchObject({ st: STAGE.collapsed, was: STAGE.interest, end: COLLAPSE.cooled });
    expect(runQuery(state, 'media').journalists.find((j) => j.beat === BEAT.transfer)).toMatchObject({ claims: 1, hits: 0 });
  });

  it('oyuncumuza gelen teklif: satış imzalanır ya da alıcının sağlık kontrolünde kalır', () => {
    const incoming = (state: GameState): { offer: Offer; own: Player } => {
      const club = state.clubs[0]!;
      const buyer = state.clubs[state.comps[club.comp]!.clubs.find((id) => id !== 0)!]!;
      buyer.fin.balance = 500_000_000;
      buyer.fin.transferBudget = 500_000_000;
      const own = squadOf(state, club).filter((p) => p.loan === null && p.injury === null).sort((a, b) => a.ca - b.ca)[0]!;
      const offer: Offer = {
        id: state.transfers.nextOfferId++, kind: 'transfer', player: own.id, from: buyer.id, to: 0, terms: cashDeal(own.value * 2), counter: null,
        rounds: 0, contract: standardTerms(state, own, buyer, 3), talks: null, rivals: [], day: state.today, status: 'pending',
      };
      state.transfers.offers.push(offer);
      return { offer, own };
    };
    // İmza: "satılık değil" dendikten sonra satılırsa gazeteci sorar.
    {
      const state = clone(base);
      const { offer, own } = incoming(state);
      const fixture = state.fixtures[state.press!.fixture]!;
      openPress(state, fixture, 0);
      const i = state.press!.topics.indexOf(DESK.bidForOurs);
      expect(state.press!.asks[i]).toMatchObject({ player: own.id, journalist: journalist(state, BEAT.transfer).id });
      expect(state.media.stories[0]).toMatchObject({ dir: 1, stage: STAGE.bid, club: offer.from });
      answerPress(state, state.press!.topics.map((t) => (t === DESK.bidForOurs ? 0 : 1)));
      respondOffer(state, offer.id, true);
      expect(offer.status).toBe('done');
      syncStories(state);
      const story = state.media.stories[0]!;
      expect(story.stage).toBe(STAGE.signed);
      expect(runQuery(state, 'media').stories[0]!.path).toEqual([STAGE.bid, STAGE.medical, STAGE.signed]);
      expect(state.media.follow).toContainEqual(expect.objectContaining({ topic: DESK.deniedSold, player: own.id }));
      // Aynı satış iki ayrı soruyla sorulmaz.
      openPress(state, fixture, 0);
      expect(state.press!.topics).toContain(DESK.deniedSold);
      expect(state.press!.topics).not.toContain(PRESS_EVENT.sold);
    }
    // Sağlık kontrolü: uzun sakatlığı olan oyuncuda alıcı çekilir; haber nedeniyle güncellenir.
    {
      const state = clone(base);
      const { offer, own } = incoming(state);
      syncStories(state);
      own.injury = { kind: 0, until: state.today + 200 };
      respondOffer(state, offer.id, true);
      expect(offer.status).toBe('withdrawn');
      syncStories(state);
      expect(state.media.stories[0]).toMatchObject({ stage: STAGE.collapsed, why: COLLAPSE.medical });
      expect(runQuery(state, 'media').stories[0]!.path).toEqual([STAGE.bid, STAGE.medical, STAGE.collapsed]);
      expect(storyNews(state, own.id)).toHaveLength(1);
      expect(storyNews(state, own.id)[0]!.params).toMatchObject({ st: STAGE.collapsed, end: COLLAPSE.medical, dir: 1 });
    }
  });
});

describe('basın masası: açık söz zinciri', () => {
  const young = squadOf(base, base.clubs[0]!).filter((p) => ageOn(p.birth, base.today) <= P.youthAge && p.injury === null && p.loan === null)[0]!;

  /** Kulüp muhabirine "üç maç içinde süre alacak" sözü verilmiş durum. */
  function vowed(): { state: GameState; p: Player } {
    const state = clone(base);
    const p = findPlayer(state, young.id)!;
    p.stats.mins = 0;
    ask(state, DESK.youthMinutes, journalist(state, BEAT.club).id, p.id, D.vowMatches);
    const outcome = answerPress(state, [2]);
    expect(outcome.vows).toEqual([{ kind: VOW.minutes, player: p.id, name: `${p.first} ${p.last}`, target: D.vowMatches, due: -1, date: null }]);
    return { state, p };
  }

  it('söz kaydedilir, görünümde açık söz olarak izlenir ve kayıttan sonra durur', () => {
    const { state, p } = vowed();
    const local = journalist(state, BEAT.club);
    expect(state.media.vows).toHaveLength(1);
    expect(state.media.vows[0]).toMatchObject({ kind: VOW.minutes, player: p.id, journalist: local.id, left: D.vowMatches, state: VOW_STATE.open, done: false });
    // Maç sabahı verilen söz: oyuncu bugün oynayabilir durumdaysa bugünkü maç da sayılır.
    expect(state.press!.fit).toContain(p.id);
    const view = runQuery(state, 'media').vows;
    expect(view).toHaveLength(1);
    expect(view[0]).toMatchObject({ kind: VOW.minutes, player: { id: p.id }, left: D.vowMatches, target: D.vowMatches, state: 0, pending: false, due: null });
    const copy = deserializeGame(serializeGame(state));
    expect(copy.media).toEqual(state.media);
    expect(runQuery(copy, 'media').vows).toEqual(view);
    expect(stateProblems(copy, 5)).toEqual([]);
  });

  it('oyuncu süre alırsa söz tutulmuştur: oyuncu ve gazeteci artı yazar', () => {
    const { state, p } = vowed();
    const local = journalist(state, BEAT.club);
    const trust = local.trust;
    const morale = (p.morale = 50);
    p.stats.mins = 20;
    vowsAfterMatch(state, state.fixtures[state.press!.fixture]!, new Set([p.id]), react);
    expect(state.media.vows[0]).toMatchObject({ state: VOW_STATE.kept, settled: state.today, done: true });
    expect(local.trust).toBe(trust + D.vowKept[2]);
    expect(p.morale).toBe(morale + personalDelta(p, D.vowKept[0], false));
    expect(p.morale).toBeGreaterThan(morale);
    expect(state.inbox.some((i) => i.key === 'inbox.vowKept' && i.params.vow === VOW.minutes)).toBe(true);
    expect(state.media.follow).toEqual([]);
  });

  it('üç maçta süre almazsa söz tutulmamıştır: aynı gazeteci sorar; geçiştirilirse yeniden sorar ve bedel büyür', () => {
    const { state, p } = vowed();
    const local = journalist(state, BEAT.club);
    const fixture = state.fixtures[state.press!.fixture]!;
    const fit = new Set([p.id]);
    p.morale = 60;
    for (let match = 1; match < D.vowMatches; match++) {
      vowsAfterMatch(state, fixture, fit, react);
      expect(state.media.vows[0]).toMatchObject({ state: VOW_STATE.open, left: D.vowMatches - match });
    }
    const trust = local.trust;
    vowsAfterMatch(state, fixture, fit, react);
    const vow = state.media.vows[0]!;
    expect(vow).toMatchObject({ state: VOW_STATE.broken, left: 0, done: false });
    expect(local.trust).toBe(trust + D.vowBroken[2]);
    expect(p.morale).toBe(60 + personalDelta(p, D.vowBroken[0], false));
    expect(state.inbox.some((i) => i.key === 'inbox.vowBroken')).toBe(true);
    expect(state.news.some((n) => n.key === 'news.vowBroken' && n.params.vow === VOW.minutes)).toBe(true);
    expect(runQuery(state, 'media').vows[0]).toMatchObject({ state: 2, pending: true });

    // Sıradaki toplantı: sözü alan gazeteci sorar.
    openPress(state, fixture, 0);
    expect(state.press!.topics[0]).toBe(DESK.vowBroken);
    expect(state.press!.asks[0]).toMatchObject({ journalist: local.id, player: p.id, n: vow.id });
    const q = runQuery(state, 'press')!.questions[0]!;
    expect(q.vow).toMatchObject({ kind: VOW.minutes, state: 2, dodged: 0 });
    expect(q.n).toBe(D.vowMatches);
    const tones = (tone: number) => state.press!.topics.map((t) => (t === DESK.vowBroken ? tone : 1));
    // Geçiştirmenin bedeli her seferinde katlanır; sahiplenmek zinciri kapatır.
    const own = pressEffect(state, tones(2));
    expect(own.reactions.find((r) => r.player === p.id)!.delta).toBeGreaterThan(0);
    const dodgeCost: number[] = [];
    for (let dodge = 1; dodge <= D.maxDodges; dodge++) {
      openPress(state, fixture, 0);
      expect(state.press!.topics[0]).toBe(DESK.vowBroken);
      expect(state.press!.asks[0]).toMatchObject({ journalist: local.id });
      const before = local.trust;
      const effect = answerPress(state, tones(0));
      dodgeCost.push(local.trust - before);
      expect(local.trust - before).toBe(D.toneTrust[BEAT.club]![0]! + D.chain[0]![3]! * dodge);
      expect(effect.board).toBe(dodge >= 2 ? D.chain[0]![2] : 0);
      // Tepki satırı yalnız sıfırdan farklı kişisel etkide yazılır (`pressEffect`): kişilik ölçeği düşük bir oyuncuda (başlangıç kadrosu güce göre kesilince seçilen genç değişti) ilk geçiştirmenin
      // yuvarlanmış etkisi -0'dır ve satır yoktur; beklenen değer aynı `personalDelta` kalır, yalnızca satırın yokluğu 0 sayılır.
      expect(effect.reactions.find((r) => r.player === p.id)?.delta ?? 0).toBeCloseTo(personalDelta(p, D.chain[0]![0]! * dodge, false), 9);
      expect(vow.dodged).toBe(dodge);
    }
    expect(dodgeCost[1]).toBeLessThan(dodgeCost[0]!);
    expect(dodgeCost[2]).toBeLessThan(dodgeCost[1]!);
    // Üçüncü geçiştirmeden sonra gazeteci sormayı bırakır ve yazar.
    expect(vow).toMatchObject({ state: VOW_STATE.buried, done: true, asked: D.maxDodges });
    expect(state.media.follow.some((f) => f.topic === DESK.vowBroken)).toBe(false);
    expect(state.news.some((n) => n.key === 'news.vowDodged')).toBe(true);
    openPress(state, fixture, 0);
    expect(state.press!.topics).not.toContain(DESK.vowBroken);
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('tutulmayan söz sahiplenilirse zincir kapanır; yanıtlanmadan süresi dolan soru bir geçiştirme sayılır', () => {
    const broken = (): { state: GameState; p: Player } => {
      const { state, p } = vowed();
      const fixture = state.fixtures[state.press!.fixture]!;
      for (let match = 0; match < D.vowMatches; match++) vowsAfterMatch(state, fixture, new Set([p.id]), react);
      return { state, p };
    };
    {
      const { state } = broken();
      const local = journalist(state, BEAT.club);
      openPress(state, state.fixtures[state.press!.fixture]!, 0);
      const before = local.trust;
      answerPress(state, state.press!.topics.map((t) => (t === DESK.vowBroken ? 2 : 1)));
      expect(local.trust - before).toBe(D.toneTrust[BEAT.club]![2]! + D.chain[2]![3]!);
      expect(state.media.vows[0]).toMatchObject({ state: VOW_STATE.broken, done: true, reply: 2, dodged: 0 });
      expect(state.media.follow).toEqual([]);
      expect(runQuery(state, 'media').vows[0]).toMatchObject({ pending: false, reply: 2 });
    }
    {
      const { state } = broken();
      const local = journalist(state, BEAT.club);
      const before = local.trust;
      state.press = null;
      state.today += P.followDays + 1;
      expirePress(state);
      expect(state.media.vows[0]).toMatchObject({ done: true, dodged: 1 });
      expect(local.trust).toBe(before + D.chain[0]![3]!);
      expect(state.media.follow).toEqual([]);
    }
  });

  it('oyuncu sakatsa maç sayılmaz; gazeteci bu bağlamla sorar, söz geri alınabilir ya da yenilenebilir', () => {
    const { state, p } = vowed();
    const local = journalist(state, BEAT.club);
    const fixture = state.fixtures[state.press!.fixture]!;
    p.injury = { kind: 0, until: fixture.day + 10 };
    vowsAfterMatch(state, fixture, new Set(), react);
    vowsAfterMatch(state, fixture, new Set(), react);
    const vow = state.media.vows[0]!;
    expect(vow).toMatchObject({ state: VOW_STATE.open, left: D.vowMatches, excuse: 0 });
    expect(state.media.follow.filter((f) => f.topic === DESK.vowExcused)).toHaveLength(1);
    openPress(state, fixture, 0);
    expect(state.press!.topics[0]).toBe(DESK.vowExcused);
    expect(state.press!.asks[0]).toMatchObject({ journalist: local.id, player: p.id });
    expect(runQuery(state, 'press')!.questions[0]).toMatchObject({ why: 0, vow: { excuse: 0, state: 0 } });
    const tones = (tone: number) => state.press!.topics.map((t) => (t === DESK.vowExcused ? tone : 1));
    const withdrawn = clone(state);
    answerPress(withdrawn, tones(0));
    expect(withdrawn.media.vows[0]).toMatchObject({ state: VOW_STATE.void, done: true });
    vow.left = 1;
    answerPress(state, tones(2));
    expect(vow).toMatchObject({ state: VOW_STATE.open, left: D.vowMatches });
  });

  it('transfer sözü gerçek transferle tutulur; dönem kapanırsa ya da süre dolarsa tutulmamıştır', () => {
    const make = (): GameState => {
      const state = clone(base);
      state.transfers.window = 1;
      ask(state, DESK.transferPlan, journalist(state, BEAT.transfer).id, -1, D.signDays);
      const outcome = answerPress(state, [2]);
      expect(outcome.vows).toMatchObject([{ kind: VOW.signing, player: -1, name: '', target: 1, due: state.today + D.signDays, date: { dayNumber: state.today + D.signDays } }]);
      return state;
    };
    {
      const state = make();
      nightlyDesk(state, react);
      expect(state.media.vows[0]!.state).toBe(VOW_STATE.open);
      const target = state.players.find((p) => ownerOf(p) !== null && ownerOf(p) !== 0 && p.loan === null)!;
      executeTransfer(state, target, state.clubs[0]!, cashDeal(100_000), standardTerms(state, target, state.clubs[0]!, 3));
      nightlyDesk(state, react);
      expect(state.media.vows[0]).toMatchObject({ state: VOW_STATE.kept, done: true });
      expect(state.inbox.some((i) => i.key === 'inbox.vowKept' && i.params.vow === VOW.signing)).toBe(true);
    }
    {
      const state = make();
      const chaser = journalist(state, BEAT.transfer);
      const trust = chaser.trust;
      state.transfers.window = 0;
      nightlyDesk(state, react);
      expect(state.media.vows[0]).toMatchObject({ state: VOW_STATE.broken, done: false });
      expect(chaser.trust).toBe(trust + D.vowBroken[2]);
      expect(state.media.follow).toContainEqual(expect.objectContaining({ topic: DESK.vowBroken, journalist: chaser.id, ref: state.media.vows[0]!.id }));
    }
  });

  it('lig hedefi sezonun son lig maçından sonra gerçek sıradan okunur; yönetim de karşılık verir', () => {
    const make = (target: number): GameState => {
      const state = clone(base);
      ask(state, DESK.seasonTarget, journalist(state, BEAT.national).id, -1, target);
      answerPress(state, [2]);
      return state;
    };
    const club = base.clubs[0]!;
    const size = base.comps[club.comp]!.table.length;
    {
      const state = make(size);
      const vow = state.media.vows[0]!;
      const last = Math.max(...state.fixtures.filter((f) => f.comp >= 0 && (f.home === 0 || f.away === 0)).map((f) => f.day));
      expect(vow).toMatchObject({ kind: VOW.league, target: size, due: last });
      expect(runQuery(state, 'media').vows[0]).toMatchObject({ kind: VOW.league, target: size, daysLeft: last - state.today });
      nightlyDesk(state, react);
      expect(vow.state).toBe(VOW_STATE.open);
      const confidence = (state.clubs[0]!.board.confidence = 50);
      state.today = last + 1;
      nightlyDesk(state, react);
      expect(vow).toMatchObject({ state: VOW_STATE.kept, done: true });
      expect(state.clubs[0]!.board.confidence).toBe(confidence + D.vowKept[1]);
    }
    {
      const state = make(1);
      const vow = state.media.vows[0]!;
      // Kullanıcı tablonun sonunda.
      const table = state.comps[club.comp]!.table;
      const at = table.findIndex((r) => r.club === 0);
      table.push(...table.splice(at, 1));
      const confidence = (state.clubs[0]!.board.confidence = 50);
      state.today = vow.due + 1;
      nightlyDesk(state, react);
      expect(vow).toMatchObject({ state: VOW_STATE.broken, done: false });
      expect(state.clubs[0]!.board.confidence).toBe(confidence + D.vowBroken[1]);
      expect(state.media.follow).toContainEqual(expect.objectContaining({ topic: DESK.vowBroken, ref: vow.id }));
    }
  });

  it('gerçek maçta: söz verilen genç oyuncu ilk 11 başlarsa söz maç sonunda tutulmuş olur', () => {
    const { state, p } = vowed();
    const fixture = state.fixtures[state.press!.fixture]!;
    fixture.played = true;
    p.stats.mins = 90;
    pressAfterMatch(state, fixture, new Set([p.id]), []);
    expect(state.media.vows[0]).toMatchObject({ state: VOW_STATE.kept });
  });

  it('kulüp değişince eski kulübün haberleri ve bekleyen sözleri geride kalır', () => {
    const { state } = vowed();
    resetPressForNewClub(state);
    expect(state.media.vows[0]).toMatchObject({ state: VOW_STATE.void, done: true });
    expect(state.media.stories).toEqual([]);
  });
});

describe('basın masası: kayıt', () => {
  it('v18 kaydı yüklenince gazeteciler uzmanlık alır; haberler ve sözler boş başlar, güven ve hafıza korunur', () => {
    const state = clone(base);
    state.media.journalists[0]!.trust = 71;
    const envelope = JSON.parse(JSON.stringify(serializeGame(state))) as { schemaVersion: number; chunks: { sim: { media: Record<string, unknown> } } };
    envelope.schemaVersion = 18;
    const media = envelope.chunks.sim.media;
    delete media.stories;
    delete media.vows;
    delete media.nextDeskId;
    media.journalists = (media.journalists as Record<string, unknown>[]).slice(0, 3).map((j) => ({ id: j.id, first: j.first, last: j.last, outlet: j.outlet, club: j.club, trust: j.trust }));
    const loaded = deserializeGame(envelope);
    expect(loaded.media.journalists.map((j) => [j.beat, j.near, j.claims, j.hits, j.trust])).toEqual([[BEAT.club, 0, 0, 0, 71], [BEAT.national, -1, 0, 0, P.trustStart], [BEAT.transfer, -1, 0, 0, P.trustStart]]);
    expect(loaded.media).toMatchObject({ stories: [], vows: [], nextDeskId: 1 });
    expect(loaded.media.log).toEqual(state.media.log);
    // İlk toplantıda dördüncü gazeteci atanır, transfer takipçisi yakın olduğu kulübü alır.
    openPress(loaded, loaded.fixtures[loaded.press!.fixture]!, 0);
    expect(loaded.media.journalists.map((j) => j.beat)).toEqual([BEAT.club, BEAT.national, BEAT.transfer, BEAT.tactic]);
    expect(loaded.media.journalists[2]!.near).toBe(state.media.journalists[2]!.near);
    expect(stateProblems(loaded, 5)).toEqual([]);
  });

  it('transfer haberi ve zinciri süren söz kayıttan sonra aynen durur', () => {
    const state = clone(base);
    const target = state.players.find((p) => ownerOf(p) !== null && ownerOf(p) !== 0 && p.loan === null && p.value > 2_000_000)!;
    makeOffer(state, target.id, 1);
    syncStories(state);
    ask(state, DESK.transferPlan, journalist(state, BEAT.transfer).id, -1, D.signDays);
    state.transfers.window = 1;
    answerPress(state, [2]);
    state.transfers.window = 0;
    nightlyDesk(state, react);
    expect(state.media.vows[0]!.state).toBe(VOW_STATE.broken);
    const copy = deserializeGame(serializeGame(state));
    expect(copy.media).toEqual(state.media);
    expect(copy.news).toEqual(state.news);
    expect(runQuery(copy, 'media')).toEqual(runQuery(state, 'media'));
  });
});

describe('basın masası: gerçek kariyer akışı', () => {
  /** Yarım sezon oynar: her toplantıyı iddialı yanıtlar (söz verir), kısa listede üç oyuncu tutar. */
  function career(seed: string): { state: GameState; topics: Set<number>; vowKinds: Set<number>; problems: string[] } {
    const state = newGame(seed, 0);
    playToFirstMatch(state);
    state.transfers.shortlist = state.players.filter((p) => ownerOf(p) !== null && ownerOf(p) !== 0 && p.loan === null).slice(0, 3).map((p) => p.id);
    const topics = new Set<number>();
    const vowKinds = new Set<number>();
    const problems: string[] = [];
    for (let match = 0; match < 18; match++) {
      for (let guard = 0; guard < 80 && state.pending?.kind !== 'match'; guard++) {
        const result = advance(state, { maxDays: 30 });
        if (result.stop !== 'match') resolveStop(state, result.stop);
      }
      for (const topic of state.press!.topics) topics.add(topic);
      if (state.press!.topics.length > 0) answerPress(state, state.press!.topics.map(() => 2));
      for (const v of state.media.vows) vowKinds.add(v.kind);
      finishUserMatch(state);
      problems.push(...stateProblems(state, 3));
    }
    return { state, topics, vowKinds, problems };
  }

  it('sorular kendiliğinden açılır, sözler gerçek sonuçlarla kapanır, durum tutarlı ve belirlenimci kalır', () => {
    const a = career('masa-kariyer');
    expect(a.problems).toEqual([]);
    // Yarım sezonda masa konularından en az ikisi sorulur ve en az bir açık söz verilip sonuçlanır.
    const desk = [...a.topics].filter((t) => t >= DESK.rumour);
    expect(desk.length).toBeGreaterThanOrEqual(2);
    expect(a.vowKinds.size).toBeGreaterThanOrEqual(1);
    expect(a.state.media.vows.some((v) => v.state !== VOW_STATE.open)).toBe(true);
    // Haber akışında bir oyuncunun aynı yöndeki transferi için en çok bir kayıt durur (aynı haber yinelenmez).
    const seen = a.state.news.filter((n) => n.key === 'news.story').map((n) => `${n.ref!.id}:${n.params.dir}`);
    expect(seen.length).toBeGreaterThan(0);
    expect(new Set(seen).size).toBe(seen.length);
    expect(a.state.news.every((n) => n.key !== 'news.story' || !('fee' in n.params))).toBe(true);
    const b = career('masa-kariyer');
    expect(hashGame(b.state)).toBe(hashGame(a.state));
    const copy = deserializeGame(serializeGame(a.state));
    expect(copy.media).toEqual(a.state.media);
    expect(hashGame(copy)).toBe(hashGame(a.state));
  });

  it('kullanıcının kendi onayladığı satış yeniden "ilgi" haberi olmaz; gerçek takvimdeki geçiş olur', () => {
    for (const [origin, stories] of [[0, 0], [1, 1]] as const) {
      const state = clone(base);
      const own = squadOf(state, state.clubs[0]!)[0]!;
      state.media.stories = [];
      state.transfers.moves = [{
        id: 1, player: own.id, from: 0, to: 1, kind: 'transfer', agreed: state.today - 60, join: state.today + 1, eligible: state.today + 1,
        deal: cashDeal(1), terms: null, reserved: 0, feeAtJoin: false, until: 0, origin, est: false,
      }];
      syncStories(state);
      expect(state.media.stories.filter((s) => s.player === own.id), `köken ${origin}`).toHaveLength(stories);
    }
  });

  it('geçişi kesinleşmiş oyuncu kısa listede dursa da hakkında söylenti çıkmaz', () => {
    const rumours = (planned: boolean): number => {
      let count = 0;
      for (let week = 0; week < 40; week++) {
        const state = clone(base);
        const target = state.players.find((p) => ownerOf(p) === 2 && p.loan === null)!;
        state.media.stories = [];
        state.transfers.shortlist = [target.id];
        state.transfers.moves = planned ? [{
          id: 1, player: target.id, from: 2, to: 3, kind: 'transfer', agreed: state.today - 5, join: state.today + 400, eligible: state.today + 400,
          deal: cashDeal(1), terms: null, reserved: 0, feeAtJoin: false, until: 0, origin: 0, est: false,
        }] : [];
        state.today += 7 * week + ((7 - weekdayOf(state.today)) % 7);
        syncStories(state);
        count += state.media.stories.filter((s) => s.player === target.id).length;
      }
      return count;
    };
    expect(rumours(false)).toBeGreaterThan(0);
    expect(rumours(true)).toBe(0);
  });
});
