/**
 * Yeni gelen oyuncu, serbest oyuncunun kulüp beğenmesi ve "satılık değil" işareti: üçü de kullanıcı ile YZ kulüplerine aynı
 * kuralı uygular.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { stateProblems } from '../model/integrity';
import type { Club, GameState, Player } from '../model/state';
import { runQuery } from '../sim/queries';
import { newGame } from '../testkit';
import { dateView } from '../views/common';
import { squadOf } from '../world/lookup';
import { aiDeadlineBid, aiOfferToUser, freeRadar } from './ai';
import { clubAppeal, isInterested } from './contract';
import { executeTransfer, isSettling, releasePlayer } from './market';
import { makeOffer, resolveOffers, setKeep, setListed, simpleTerms } from './offers';
import { cashDeal } from './deal';
import { judgeLoan } from './loanTerms';
import { sellerStance } from './pricing';

const T = BALANCE.transfer;
const WORLD = BALANCE.world;

/** Kullanıcının kadrosunda tek satılabilir oyuncu bırakır; bütün YZ alıcıların parası boldur. */
function single(seed: string): { g: GameState; club: Club; star: Player; buyers: Club[] } {
  const g = newGame(seed, 0);
  g.today += 5;
  const club = g.clubs[0]!;
  const star = [...squadOf(g, club)].sort((a, b) => b.value - a.value || a.id - b.id)[0]!;
  for (const p of squadOf(g, club)) if (p !== star) p.injury = { kind: 0, until: g.today + 300, from: g.today } as unknown as Player['injury'];
  const buyers = g.clubs.filter((c) => c.id !== 0);
  for (const c of buyers) {
    c.fin.balance = 900_000_000;
    c.fin.transferBudget = 900_000_000;
    c.fin.wageBudget = 900_000_000;
  }
  return { g, club, star, buyers };
}

/** Oyuncu için verilen bonservis tekliflerinin değere oranları: günler ve alıcılar taranır, her teklif sonrası masa boşaltılır. */
function bids(g: GameState, buyers: Club[], star: Player, days: number): number[] {
  const out: number[] = [];
  const from = g.today;
  for (let d = 0; d < days; d++) {
    g.today = from + d;
    for (const buyer of buyers) {
      aiOfferToUser(g, deriveRng('teklif', buyer.id, d), buyer);
      aiDeadlineBid(g, deriveRng('songun', buyer.id, d), buyer);
      for (const o of g.transfers.offers) if (o.to === 0 && o.player === star.id && o.kind === 'transfer') out.push((o.terms.fee + o.terms.later) / star.value);
      g.transfers.offers = [];
    }
  }
  g.today = from;
  return out;
}

describe('yeni gelen oyuncu', () => {
  it('kulübe yeni katılan oyuncuya bekleme süresince teklif gelmez, sonra gelir; başlangıç kadrosu beklemez', () => {
    const { g, star, buyers } = single('yeni-1');
    expect(isSettling(g, star)).toBe(false);
    expect(bids(g, buyers, star, 6).length).toBeGreaterThan(0);
    star.joined = g.today - 10;
    star.joined = Math.max(star.joined, g.meta.startDay + 1);
    expect(isSettling(g, star)).toBe(true);
    expect(bids(g, buyers, star, 6)).toEqual([]);
    expect(runQuery(g, 'player', { id: star.id }).deal.settled).not.toBeNull();
    star.joined = g.today - T.settleDays;
    expect(isSettling(g, star)).toBe(false);
    expect(runQuery(g, 'player', { id: star.id }).deal.settled).toBeNull();
  });

  it('kariyerin ilk günü imzalanan oyuncu da yeni gelmiş sayılır', () => {
    const g = newGame('yeni-2', 0);
    const free = g.players.find((p) => p.clubId === null)!;
    executeTransfer(g, free, g.clubs[0]!, cashDeal(0), simpleTerms(5_000, 2));
    expect(free.joined).toBe(g.meta.startDay);
    expect(isSettling(g, free)).toBe(true);
  });
});

describe('YZ kulübünün yeni gelen oyuncusu', () => {
  it('kullanıcıya da bekleme süresince satılmaz ve tarihi yazar; serbest kalma bedeli ve satış listesi bunu aşmaz; süre dolunca satılır', () => {
    const g = newGame('yeni-3', 0);
    g.today += 5;
    const club = g.clubs[0]!;
    club.fin.transferBudget = 900_000_000;
    const p = g.players.find((x) => x.clubId !== null && x.clubId !== 0 && !x.loan && sellerStance(g, x, club)!.refuse === null)!;
    p.nation = club.nation;
    const seller = g.clubs[p.clubId!]!;
    seller.fin.balance = 50_000_000;
    seller.fin.stress = 0;
    p.contract!.clause = 1_000_000;
    p.listed = true;
    p.joined = g.today - 40;
    // Başlangıç kadrosu değil: kariyer başladıktan sonra gelmiş sayılır.
    g.meta.startDay = g.today - 60;
    const view = runQuery(g, 'player', { id: p.id });
    expect(view.market!.price!.notForSale).toBe('settling');
    expect(view.deal.settled).toEqual(dateView(p.joined + T.settleDays));
    const offer = makeOffer(g, p.id, 5_000_000);
    offer.day = g.today - 1;
    resolveOffers(g);
    expect(offer.status).toBe('rejected');
    expect(runQuery(g, 'offers').outgoing.find((o) => o.id === offer.id)!.why).toContain('settling');
    // Kiralama opsiyonu da bu bekleyişi aşmaz: karşı pakette opsiyon yoktur.
    const loan = judgeLoan(g, p, seller, club, { ...cashDeal(0), share: 100, option: 90_000_000 }, 0.5);
    expect(loan.reasons).toContain('settling');
    expect(loan.counter.option).toBe(0);
    // Zorunlu satıştaki kulüp, YZ alıcıya olduğu gibi, bir ay önce gelen oyuncusunu satar.
    seller.fin.stress = 1;
    seller.fin.balance = -1_000_000;
    expect(sellerStance(g, p, club)!.refuse).toBeNull();
    p.joined = g.today - 20;
    expect(sellerStance(g, p, club)!.refuse).toBe('settling');
    seller.fin.stress = 0;
    seller.fin.balance = 50_000_000;
    p.joined = g.today - T.settleDays;
    expect(sellerStance(g, p, club)!.refuse).toBeNull();
    expect(runQuery(g, 'player', { id: p.id }).deal.settled).toBeNull();
  });
});

describe('serbest oyuncu', () => {
  it('kendi düzeyinin çok altındaki kulübe hemen gitmez; kulüpsüz kaldıkça beklentisi iner; kural kulübe göre ayrım yapmaz', () => {
    const g = newGame('serbest-1', 0);
    const ranked = [...g.clubs].sort((a, b) => a.rep - b.rep || a.id - b.id);
    const [small, big] = [ranked[0]!, ranked.at(-1)!];
    const p = g.players.find((x) => x.clubId === null)!;
    p.birth = g.today - 24 * 365;
    p.joined = g.today;
    p.ca = Math.round(WORLD.caBase + clubAppeal(g, big) * WORLD.caPerRep);
    expect(isInterested(g, p, big)).toBe(true);
    expect(isInterested(g, p, small)).toBe(false);
    p.joined = g.today - Math.ceil(30 / T.freeLevel.fade);
    expect(isInterested(g, p, small)).toBe(true);
    // Kulübünün düzeyindeki serbest oyuncu küçük kulübe de gelir.
    p.joined = g.today;
    p.ca = Math.round(WORLD.caBase + clubAppeal(g, small) * WORLD.caPerRep);
    expect(isInterested(g, p, small)).toBe(true);
    // Küçük kulübü kullanıcı yönetse de yanıt aynıdır.
    p.ca = Math.round(WORLD.caBase + clubAppeal(g, big) * WORLD.caPerRep);
    g.user.clubId = small.id;
    expect(isInterested(g, p, small)).toBe(false);
    // Gelecek vaat eden genç, aynı yetenekteki olgun oyuncudan yükseğe bakar.
    p.ca = Math.round(WORLD.caBase + (clubAppeal(g, small) / T.minRepRatio) * WORLD.caPerRep);
    const edge = [24, 18].map((age) => {
      p.birth = g.today - age * 365.25 - 30;
      return g.clubs.filter((c) => isInterested(g, p, c)).length;
    });
    expect(edge[1]).toBeLessThan(edge[0]!);
  });

  it('kulübe sıcak bakmayan serbest oyuncu kullanıcıyla da masaya oturmaz: yüksek maaş kapıyı açmaz, zaman açar', () => {
    const g = newGame('serbest-3', 0);
    const club = g.clubs[0]!;
    club.fin.wageBudget = 900_000_000;
    const p = g.players.find((x) => x.clubId === null)!;
    p.birth = g.today - 24 * 365;
    p.nation = club.nation;
    p.joined = g.today;
    p.ca = Math.round(WORLD.caBase + clubAppeal(g, club) * 2 * WORLD.caPerRep);
    expect(isInterested(g, p, club)).toBe(false);
    expect(() => makeOffer(g, p.id)).toThrow(expect.objectContaining({ params: { reason: 'notInterested' } }));
    expect(runQuery(g, 'player', { id: p.id }).deal).toMatchObject({ action: 'contract', blocks: ['refusesClub'] });
    p.joined = g.today - Math.ceil(30 / T.freeLevel.fade);
    expect(runQuery(g, 'player', { id: p.id }).deal.blocks).toEqual([]);
    expect(makeOffer(g, p.id).status).toBe('agreed');
  });

  it('serbest radarı en değerli serbestleri değer sırasıyla verir', () => {
    const g = newGame('serbest-2', 0);
    const list = freeRadar(g);
    const all = g.players.filter((p) => p.clubId === null && p.loan === null).map((p) => p.value).sort((a, b) => b - a);
    expect(list.length).toBe(Math.min(T.freeRadar, all.length));
    expect(list.map((p) => p.value)).toEqual(all.slice(0, list.length));
  });
});

describe('"satılık değil" işareti', () => {
  it('işaretli oyuncuya yalnız değerinin belirgin üstünde teklif gelir; teklif yasaklanmaz ama seyrekleşir', () => {
    const { g, star, buyers } = single('kilit-1');
    const open = bids(g, buyers, star, 25);
    setKeep(g, star.id, true);
    const kept = bids(g, buyers, star, 25);
    expect(open.some((r) => r < T.keepBid)).toBe(true);
    expect(kept.length).toBeGreaterThan(0);
    expect(kept.length).toBeLessThan(open.length);
    // Yuvarlama payı: teklif `roundMoney` ile yuvarlanır, eşik yuvarlanmış bedelde denetlenir.
    expect(Math.min(...kept)).toBeGreaterThanOrEqual(T.keepBid);
    // Alıcının üst sınırı YZ kulüpleri arasındakiyle aynıdır; işaret bedeli onun üstüne çıkarmaz.
    expect(Math.max(...kept)).toBeLessThanOrEqual((T.aiMaxBase + T.aiMaxSpread) * 1.03);
  });

  it('satış listesiyle birlikte olmaz; kaldırılınca iz bırakmaz', () => {
    const g = newGame('kilit-2', 0);
    const p = squadOf(g, g.clubs[0]!)[0]!;
    setListed(g, p.id, true);
    setKeep(g, p.id, true);
    expect(p).toMatchObject({ keep: true, listed: false });
    expect(stateProblems(g)).toEqual([]);
    setListed(g, p.id, true);
    expect(p.listed).toBe(true);
    expect('keep' in p).toBe(false);
    setKeep(g, p.id, true);
    setKeep(g, p.id, false);
    expect('keep' in p).toBe(false);
    p.keep = true;
    p.listed = true;
    expect(stateProblems(g).length).toBeGreaterThan(0);
  });

  it('yalnız kendi oyuncumuza konur; oyuncu ayrılınca silinir', () => {
    const g = newGame('kilit-3', 0);
    const other = squadOf(g, g.clubs[1]!)[0]!;
    expect(() => setKeep(g, other.id, true)).toThrow();
    const [a, b] = squadOf(g, g.clubs[0]!);
    setKeep(g, a!.id, true);
    setKeep(g, b!.id, true);
    expect(runQuery(g, 'squad').players.filter((x) => x.keep).map((x) => x.id).sort((x, y) => x - y)).toEqual([a!.id, b!.id].sort((x, y) => x - y));
    executeTransfer(g, a!, g.clubs[1]!, cashDeal(1_000), simpleTerms(5_000, 2));
    releasePlayer(g, b!);
    expect('keep' in a!).toBe(false);
    expect('keep' in b!).toBe(false);
    expect(stateProblems(g)).toEqual([]);
  });
});
