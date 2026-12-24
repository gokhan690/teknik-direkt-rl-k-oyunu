import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { wageBill } from '../finance/finance';
import { L } from '../finance/ledger';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { ContractTerms, GameState, Offer, Player } from '../model/state';
import { advance } from '../sim/advance';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { contractEnd, reservationFor, standardTerms } from './contract';
import { cashDeal } from './deal';
import { askingPrice, foreignCount, foreignLimit, hasForeignRoom, startLoan } from './market';
import {
  acceptCounter, counterOffer, makeOffer, openRenewal, proposeContract, releaseCost, releaseOwnPlayer, renewContract,
  resolveOffers, respondOffer, reviseOffer, setForLoan, setListed, simpleTerms, toggleShortlist, withdrawOffer,
} from './offers';
import { sellerStance } from './pricing';

const T = BALANCE.transfer;

const reasonOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof EngineError) return String(e.params.reason);
    throw e;
  }
  return '';
};

/** Kullanıcı en itibarlı kulüpte: bütçesi var, oyuncular gelmek ister. */
/** Kullanıcının kadrosunda yabancı kontenjanı açar (gerçek kadrolar sınırda başlayabilir). */
function makeForeignRoom(g: GameState): void {
  const club = g.clubs[g.user.clubId]!;
  for (const p of squadOf(g, club)) p.nation = club.nation;
}

function richGame(seed = 'pazar'): { g: GameState; target: Player } {
  const probe = newGame(seed);
  const top = [...probe.clubs].sort((a, b) => b.rep - a.rep)[0]!;
  const g = newGame(seed, top.id);
  const club = g.clubs[top.id]!;
  club.fin.transferBudget = 50_000_000;
  club.fin.balance = 80_000_000;
  club.fin.wageBudget = wageBill(g, club) + 500_000;
  makeForeignRoom(g);
  const seller = g.clubs.find((c) => c.id !== top.id && c.comp === club.comp)!;
  const target = squadOf(g, seller).sort((a, b) => a.ca - b.ca)[8]!;
  return { g, target };
}

/** Oyuncunun kesin kabul edeceği cömert şartlar. */
function generous(g: GameState, player: Player, years = 3): ContractTerms {
  const club = g.clubs[g.user.clubId]!;
  const base = standardTerms(g, player, club, years);
  return { ...base, wage: reservationFor(g, player, club, base) * 2 };
}

describe('bonservis teklifi', () => {
  it('yeterli teklif kabul edilir, sözleşme görüşmesiyle transfer tamamlanır', () => {
    const { g, target } = richGame();
    const club = g.clubs[g.user.clubId]!;
    const offer = makeOffer(g, target.id, askingPrice(g, target) * 2);
    expect(offer).toMatchObject({ status: 'pending', kind: 'transfer' });
    expect(reasonOf(() => makeOffer(g, target.id, 1))).toBe('offerExists');
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('agreed');
    expect(g.inbox.some((i) => i.key === 'inbox.offerAccepted')).toBe(true);
    const terms = generous(g, target);
    const low = proposeContract(g, offer.id, { ...terms, wage: Math.round(terms.wage / 4) });
    expect(low).toMatchObject({ accepted: false, reason: 'wage' });
    expect(low.ask).not.toBeNull();
    const ok = proposeContract(g, offer.id, low.ask!);
    expect(ok.accepted).toBe(true);
    expect(target.clubId).toBe(club.id);
    expect(target.contract).toMatchObject({ wage: low.ask!.wage, role: low.ask!.role });
    expect(offer).toMatchObject({ status: 'done', contract: low.ask });
    expect(club.fin.ledger[L.purchases]).toBe(offer.terms.fee);
    expect(stateProblems(g)).toEqual([]);
  });

  it('düşük teklife karşı teklif gelir; kabul edilince şartlar güncellenir', () => {
    const { g, target } = richGame();
    const asking = askingPrice(g, target);
    const offer = makeOffer(g, target.id, Math.round(asking * 0.7));
    advance(g, { maxDays: 1 });
    expect(offer).toMatchObject({ status: 'countered', rounds: 1 });
    expect(offer.counter!.fee).toBeGreaterThanOrEqual(asking);
    const counter = offer.counter!;
    acceptCounter(g, offer.id);
    expect(offer).toMatchObject({ status: 'agreed', terms: counter, counter: null });
  });

  it('taksit, satış payı ve bonus peşinatı düşürür; karşı teklif turları sınırlıdır', () => {
    const { g, target } = richGame();
    const asking = askingPrice(g, target);
    // Aynı toplam, yarısı peşin: satıcı vadeyi daha değersiz saydığı için peşinatı yükseltir ama toplam isteği düşer.
    const offer = makeOffer(g, target.id, { terms: { fee: Math.round(asking * 0.4), later: Math.round(asking * 0.3), months: 12, sellOn: 20 } });
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('countered');
    expect(offer.counter).toMatchObject({ later: offer.terms.later, months: 12, sellOn: 20 });
    expect(offer.counter!.fee).toBeLessThan(asking);
    for (let round = 0; round < 6 && offer.status === 'countered'; round++) {
      reviseOffer(g, offer.id, { fee: offer.terms.fee + 1 });
      expect(offer).toMatchObject({ status: 'pending', counter: null });
      advance(g, { maxDays: 1 });
    }
    expect(offer.status).toBe('rejected');
    expect(offer.rounds).toBe(T.maxRounds);
  });

  it('çok düşük teklif reddedilir; yanıtsız kalan anlaşma zamanla düşer', () => {
    const { g, target } = richGame();
    const offer = makeOffer(g, target.id, Math.round(askingPrice(g, target) * 0.2));
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('rejected');
    const again = makeOffer(g, target.id, askingPrice(g, target) * 2);
    advance(g, { maxDays: 1 });
    expect(again.status).toBe('agreed');
    g.today += 20;
    resolveOffers(g);
    expect(again.status).toBe('withdrawn');
  });

  it('serbest oyuncuyla doğrudan sözleşme görüşülür; dönem dışında da alınabilir', () => {
    const { g } = richGame();
    g.transfers.window = 0;
    const club = g.clubs[g.user.clubId]!;
    const free = g.players.filter((p) => p.clubId === null).sort((a, b) => b.ca - a.ca)[0]!;
    const offer = makeOffer(g, free.id, 123456);
    expect(offer).toMatchObject({ status: 'agreed', terms: cashDeal(0) });
    const before = club.fin.balance;
    expect(proposeContract(g, offer.id, { ...generous(g, free, 2), signing: 40_000 }).accepted).toBe(true);
    expect(free.clubId).toBe(club.id);
    expect(club.fin.balance).toBe(before - 40_000);
    expect(g.transfers.history.some((t) => t.player === free.id && t.kind === 'free')).toBe(true);
  });

  it('geçersiz teklifler anlaşılır nedenle reddedilir', () => {
    const { g, target } = richGame();
    const club = g.clubs[g.user.clubId]!;
    expect(reasonOf(() => makeOffer(g, club.squad[0]!, 100))).toBe('ownPlayer');
    expect(reasonOf(() => makeOffer(g, 999999, 100))).toBe('noPlayer');
    expect(reasonOf(() => makeOffer(g, target.id, -5))).toBe('fee');
    expect(reasonOf(() => makeOffer(g, target.id, club.fin.transferBudget + 1))).toBe('budget');
    expect(reasonOf(() => makeOffer(g, target.id, { terms: { fee: 10, later: 100 } }))).toBe('terms');
    expect(reasonOf(() => makeOffer(g, target.id, { kind: 'pre' }))).toBe('preTooEarly');
    // V4 A1: dönem kapalıyken kiralama konuşulamaz; bonservis teklifi ise yapılabilir (anlaşılırsa oyuncu bir sonraki
    // dönemin ilk günü katılır: planlı geçiş, ayrıntısı planned.test.ts).
    g.transfers.window = 0;
    expect(reasonOf(() => makeOffer(g, target.id, { kind: 'loan', terms: { fee: 100 } }))).toBe('windowClosed');
    const closed = makeOffer(g, target.id, 100);
    expect(closed).toMatchObject({ status: 'pending', kind: 'transfer' });
    withdrawOffer(g, closed.id);
    g.transfers.window = 1;
    const offer = makeOffer(g, target.id, 100);
    expect(reasonOf(() => proposeContract(g, offer.id, simpleTerms(1000, 3)))).toBe('offerState');
    expect(reasonOf(() => acceptCounter(g, offer.id))).toBe('offerState');
    withdrawOffer(g, offer.id);
    expect(offer.status).toBe('withdrawn');
    expect(reasonOf(() => withdrawOffer(g, 424242))).toBe('noOffer');
  });

  it('maaş bütçesi aşılırsa sözleşme reddedilir (sabır harcanmaz)', () => {
    const { g, target } = richGame();
    const club = g.clubs[g.user.clubId]!;
    const offer = makeOffer(g, target.id, askingPrice(g, target) * 2);
    advance(g, { maxDays: 1 });
    club.fin.wageBudget = wageBill(g, club);
    const answer = proposeContract(g, offer.id, generous(g, target));
    expect(answer).toMatchObject({ accepted: false, reason: 'wageBudget' });
    expect(offer.talks).toBeNull();
    expect(target.clubId).not.toBe(club.id);
  });

  it('masadan kalkan oyuncuyla bir süre yeniden görüşülemez', () => {
    const { g } = richGame();
    const free = g.players.filter((p) => p.clubId === null).sort((a, b) => b.ca - a.ca)[0]!;
    const offer = makeOffer(g, free.id);
    for (let n = 0; n < 10 && offer.status === 'agreed'; n++) proposeContract(g, offer.id, simpleTerms(BALANCE.player.minWage, 1, 3));
    expect(offer.status).toBe('rejected');
    expect(reasonOf(() => makeOffer(g, free.id))).toBe('cooldown');
    g.today += BALANCE.contract.cooldownDays;
    expect(makeOffer(g, free.id).status).toBe('agreed');
  });
});

describe('kiralama ve ön anlaşma', () => {
  it('kiralık listesindeki oyuncu kiralanır; satın alma opsiyonu sözleşme görüşmesiyle kullanılır', () => {
    const { g, target } = richGame('kirala');
    const club = g.clubs[g.user.clubId]!;
    const seller = g.clubs[target.clubId!]!;
    target.forLoan = true;
    // Ekranda yazan istenen bedel (`askingPrice` yalnız talebin tabanıdır).
    const option = sellerStance(g, target, club)!.opening;
    const offer = makeOffer(g, target.id, { kind: 'loan', terms: { share: 100, option } });
    expect(offer).toMatchObject({ kind: 'loan', status: 'pending' });
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('done');
    expect(target.clubId).toBe(club.id);
    expect(target.loan).toMatchObject({ from: seller.id, share: 100, option });
    expect(seller.loanedOut).toContain(target.id);
    expect(reasonOf(() => setListed(g, target.id, true))).toBe('onLoan');
    expect(reasonOf(() => releaseOwnPlayer(g, target.id))).toBe('onLoan');
    expect(stateProblems(g)).toEqual([]);

    g.transfers.window = 0;
    const buy = makeOffer(g, target.id);
    expect(buy).toMatchObject({ kind: 'transfer', status: 'agreed', to: seller.id, terms: cashDeal(option) });
    const before = seller.fin.balance;
    expect(proposeContract(g, buy.id, generous(g, target)).accepted).toBe(true);
    expect(target.loan).toBeNull();
    expect(target.clubId).toBe(club.id);
    expect(seller.loanedOut).not.toContain(target.id);
    expect(seller.fin.balance).toBe(before + option);
    expect(stateProblems(g)).toEqual([]);
  });

  it('kilit oyuncu kiralık verilmez; düşük maaş payına karşı teklif gelir', () => {
    const { g, target } = richGame('kirala-ret');
    const seller = g.clubs[target.clubId!]!;
    const star = squadOf(g, seller).sort((a, b) => b.ca - a.ca)[0]!;
    const no = makeOffer(g, star.id, { kind: 'loan', terms: { share: 100 } });
    target.forLoan = true;
    const low = makeOffer(g, target.id, { kind: 'loan', terms: { share: 10 } });
    advance(g, { maxDays: 1 });
    expect(no.status).toBe('rejected');
    expect(low.status).toBe('countered');
    expect(low.counter!.share).toBe(T.loanMinShare);
    acceptCounter(g, low.id);
    expect(low.status).toBe('done');
    expect(target.loan).toMatchObject({ share: T.loanMinShare, option: 0 });
  });

  it('sözleşmesi bitmek üzere olan oyuncuyla dönem dışında ön anlaşma yapılır', () => {
    const { g, target } = richGame('on');
    const club = g.clubs[g.user.clubId]!;
    g.transfers.window = 0;
    target.contract!.end = g.today + T.preContractDays - 5;
    const offer = makeOffer(g, target.id, { kind: 'pre' });
    expect(offer).toMatchObject({ kind: 'pre', status: 'agreed' });
    const bill = wageBill(g, club);
    expect(proposeContract(g, offer.id, generous(g, target)).accepted).toBe(true);
    expect(target.pre).toMatchObject({ club: club.id });
    expect(target.clubId).not.toBe(club.id);
    expect(wageBill(g, club)).toBe(bill);
    expect(reasonOf(() => makeOffer(g, target.id, { kind: 'pre' }))).toBe('preSigned');
  });
});

describe('kullanıcının oyuncuları', () => {
  function incoming(g: GameState, player: Player, buyer: number, fee: number, kind: Offer['kind'] = 'transfer'): Offer {
    const offer: Offer = {
      id: g.transfers.nextOfferId++, kind, player: player.id, from: buyer, to: g.user.clubId,
      terms: kind === 'loan' ? { ...cashDeal(0), share: 70 } : cashDeal(fee), counter: null, rounds: 0,
      contract: kind === 'loan' ? null : simpleTerms(9000, 3), talks: null, rivals: [], day: g.today, status: 'pending',
    };
    g.transfers.offers.push(offer);
    return offer;
  }

  it('gelen teklif kabul edilince oyuncu satılır, reddedilince kalır', () => {
    const g = newGame('gelen', 4);
    const club = g.clubs[4]!;
    const buyer = g.clubs[0]!;
    const [a, b, c] = squadOf(g, club);
    const first = incoming(g, a!, buyer.id, 3_000_000);
    const second = incoming(g, b!, buyer.id, 3_000_000);
    const loan = incoming(g, c!, buyer.id, 0, 'loan');
    const before = club.fin.balance;
    // Kulübün başlangıçta (paketteki gerçek kiralıklarla) dışarıda olan oyuncuları listede kalır.
    const out = [...club.loanedOut];
    respondOffer(g, first.id, true);
    expect(a!.clubId).toBe(buyer.id);
    expect(a!.contract!.wage).toBe(9000);
    expect(club.fin.balance).toBe(before + 3_000_000);
    expect(first.status).toBe('done');
    respondOffer(g, second.id, false);
    expect(b!.clubId).toBe(club.id);
    expect(second.status).toBe('rejected');
    expect(reasonOf(() => respondOffer(g, second.id, true))).toBe('noOffer');
    respondOffer(g, loan.id, true);
    expect(c!.loan).toMatchObject({ from: club.id, share: 70 });
    expect(club.loanedOut).toEqual([...out, c!.id]);
    expect(stateProblems(g)).toEqual([]);
  });

  it('gelen teklife karşı şart: makul istek kabul edilir, aşırısında alıcı önce yükseltir sonra çekilir', () => {
    const g = newGame('karsi', 4);
    const club = g.clubs[4]!;
    const buyer = [...g.clubs].sort((a, b) => b.rep - a.rep)[0]!;
    buyer.fin.balance = 500_000_000;
    buyer.fin.transferBudget = 500_000_000;
    const [a, b] = squadOf(g, club);
    const fair = incoming(g, a!, buyer.id, Math.round(a!.value * 0.8));
    expect(counterOffer(g, fair.id, { fee: Math.round(a!.value * 0.95) })).toBe('accepted');
    expect(a!.clubId).toBe(buyer.id);

    const greedy = incoming(g, b!, buyer.id, Math.round(b!.value * 0.8));
    const start = greedy.terms.fee;
    const results: string[] = [];
    for (let n = 0; n < 8 && greedy.status === 'pending'; n++) results.push(counterOffer(g, greedy.id, { fee: b!.value * 20 }));
    expect(results[0]).toBe('improved');
    expect(results.at(-1)).toBe('withdrawn');
    expect(greedy.terms.fee).toBeGreaterThan(start);
    expect(greedy.terms.fee).toBeLessThanOrEqual(b!.value * (T.aiMaxBase + T.aiMaxSpread));
    expect(b!.clubId).toBe(club.id);
  });

  it('satış ve kiralık listesi, kısa liste, fesih', () => {
    const g = newGame('oyuncularim', 6);
    const club = g.clubs[6]!;
    const squad = squadOf(g, club);
    const p = squad[12]!;
    setListed(g, p.id, true);
    setForLoan(g, p.id, true);
    expect(p).toMatchObject({ listed: true, forLoan: true });
    expect(reasonOf(() => setListed(g, g.clubs[0]!.squad[0]!, true))).toBe('noPlayer');

    const other = g.clubs[0]!.squad[0]!;
    expect(toggleShortlist(g, other)).toBe(true);
    expect(g.transfers.shortlist).toEqual([other]);
    expect(toggleShortlist(g, other)).toBe(false);

    const cost = releaseCost(g, p);
    expect(cost).toBeGreaterThan(0);
    const before = club.fin.balance;
    releaseOwnPlayer(g, p.id);
    expect(p.clubId).toBeNull();
    expect(club.fin.balance).toBe(before - cost);
    expect(stateProblems(g)).toEqual([]);
  });

  it('sözleşme yenileme transferdeki görüşme akışını kullanır', () => {
    const g = newGame('yenile', 6);
    const club = g.clubs[6]!;
    const renew = squadOf(g, club)[3]!;
    club.fin.wageBudget = wageBill(g, club) * 2;
    const low = renewContract(g, renew.id, simpleTerms(1, 3, renew.contract!.role));
    expect(low).toMatchObject({ accepted: false, reason: 'wage' });
    const talk = openRenewal(g, renew.id);
    expect(talk).toMatchObject({ kind: 'renew', status: 'agreed' });
    expect(talk.talks!.rounds).toBe(1);
    const ok = renewContract(g, renew.id, low.ask!);
    expect(ok.accepted).toBe(true);
    expect(renew.contract!.wage).toBe(low.ask!.wage);
    expect(renew.contract!.end).toBeGreaterThanOrEqual(contractEnd(g, 3));
    expect(talk.status).toBe('done');
    // Kiraladığımız oyuncunun sözleşmesi bizde değildir.
    const lent = squadOf(g, g.clubs[0]!)[20]!;
    startLoan(g, lent, club, { ...cashDeal(0), share: 100 });
    expect(reasonOf(() => openRenewal(g, lent.id))).toBe('onLoan');
  });
});

describe('yabancı oyuncu sınırı', () => {
  /** Kullanıcının kadrosundaki yerlileri yabancı sayarak sınırı doldurur. */
  function fillForeign(g: GameState): void {
    const club = g.clubs[g.user.clubId]!;
    const limit = foreignLimit(g, club);
    for (const p of squadOf(g, club)) {
      if (foreignCount(g, club) >= limit) break;
      if (p.nation === club.nation) p.nation = (club.nation + 1) % g.nations.length;
    }
  }

  it('sınır ülkenin paketinden gelir; kadrodaki yabancılar sayılır', () => {
    const g = newGame('yabanci-sinir');
    const club = g.clubs[g.user.clubId]!;
    expect(foreignLimit(g, club)).toBe(16);
    expect(foreignCount(g, club)).toBe(squadOf(g, club).filter((p) => p.nation !== club.nation).length);
    expect(foreignCount(g, club)).toBeLessThanOrEqual(16);
  });

  it('sınır doluyken yabancıya teklif reddedilir; yerli oyuncu ve kadrodaki oyuncu etkilenmez', () => {
    const g = newGame('yabanci-dolu');
    const club = g.clubs[g.user.clubId]!;
    fillForeign(g);
    expect(foreignCount(g, club)).toBe(16);
    const free = g.players.filter((p) => p.clubId === null);
    const foreigner = free[0]!;
    foreigner.nation = (club.nation + 2) % g.nations.length;
    const local = free[1]!;
    local.nation = club.nation;
    expect(hasForeignRoom(g, club, foreigner)).toBe(false);
    expect(hasForeignRoom(g, club, local)).toBe(true);
    expect(hasForeignRoom(g, club, squadOf(g, club)[0]!)).toBe(true);
    expect(reasonOf(() => makeOffer(g, foreigner.id, 0))).toBe('foreignLimit');
    expect(makeOffer(g, local.id, 0).status).toBe('agreed');
    expect(stateProblems(g)).toEqual([]);
  });

  it('görüşme sürerken sınır dolarsa sözleşme aşamasında reddedilir', () => {
    const g = newGame('yabanci-gec');
    const club = g.clubs[g.user.clubId]!;
    makeForeignRoom(g);
    const foreigner = g.players.find((p) => p.clubId === null)!;
    foreigner.nation = (club.nation + 2) % g.nations.length;
    const offer = makeOffer(g, foreigner.id, 0);
    fillForeign(g);
    expect(reasonOf(() => proposeContract(g, offer.id, standardTerms(g, foreigner, club, 2)))).toBe('foreignLimit');
  });
});
