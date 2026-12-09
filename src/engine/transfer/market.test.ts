import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { wageBill } from '../finance/finance';
import { L } from '../finance/ledger';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { GameState, Player } from '../model/state';
import { advance } from '../sim/advance';
import { newGame } from '../testkit';
import { playerOf, squadOf } from '../world/lookup';
import {
  acceptCounter, askingPrice, contractEnd, executeTransfer, groupCounts, groupOf, isInterested, makeOffer,
  proposeContract, releaseCost, releaseOwnPlayer, releasePlayer, renewContract, resolveOffers, respondOffer,
  setListed, toggleShortlist, transferDay, wageDemandFor, withdrawOffer,
} from './market';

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
function richGame(seed = 'pazar'): { g: GameState; target: Player } {
  const probe = newGame(seed);
  const top = [...probe.clubs].sort((a, b) => b.rep - a.rep)[0]!;
  const g = newGame(seed, top.id);
  const club = g.clubs[top.id]!;
  club.fin.transferBudget = 50_000_000;
  club.fin.balance = 80_000_000;
  club.fin.wageBudget = wageBill(g, club) + 500_000;
  const seller = g.clubs.find((c) => c.id !== top.id && c.comp === club.comp)!;
  const target = squadOf(g, seller).sort((a, b) => a.ca - b.ca)[8]!;
  return { g, target };
}

describe('bedel ve istek', () => {
  it('kilit oyuncu pahalı, listedeki oyuncu ucuzdur; serbest oyuncunun bedeli yoktur', () => {
    const g = newGame('bedel');
    const squad = squadOf(g, g.clubs[3]!).sort((a, b) => b.ca - a.ca);
    const star = squad[0]!;
    const fringe = squad[20]!;
    expect(askingPrice(g, star) / star.value).toBeGreaterThan(askingPrice(g, fringe) / fringe.value);
    const normal = askingPrice(g, fringe);
    fringe.listed = true;
    expect(askingPrice(g, fringe)).toBeLessThan(normal);
    const free = g.players.find((p) => p.clubId === null)!;
    expect(askingPrice(g, free)).toBe(0);
  });

  it('oyuncu çok daha itibarsız kulübe gitmek istemez, giderse daha çok maaş ister', () => {
    const g = newGame('istek');
    const byRep = [...g.clubs].sort((a, b) => b.rep - a.rep);
    const big = byRep[0]!;
    const small = byRep[byRep.length - 1]!;
    const star = squadOf(g, big)[0]!;
    expect(isInterested(g, star, small)).toBe(false);
    expect(isInterested(g, squadOf(g, small)[0]!, big)).toBe(true);
    expect(wageDemandFor(g, star, small)).toBeGreaterThan(wageDemandFor(g, star, big));
    expect(isInterested(g, g.players.find((p) => p.clubId === null)!, small)).toBe(true);
  });

  it('mevki grupları: her kadroda her grup temsil edilir', () => {
    const g = newGame('grup');
    for (const club of g.clubs) {
      const counts = groupCounts(squadOf(g, club));
      expect(counts.reduce((a, b) => a + b, 0)).toBe(club.squad.length);
      for (const n of counts) expect(n).toBeGreaterThan(0);
    }
    expect(groupOf(squadOf(g, g.clubs[0]!).find((p) => p.pos[0]! >= 18)!)).toBe(0);
  });
});

describe('transferin gerçekleşmesi', () => {
  it('para el değiştirir, oyuncu yeni kulübüne geçer, eski taktikten çıkar', () => {
    const g = newGame('gerceklesme');
    const from = g.clubs[2]!;
    const to = g.clubs[9]!;
    const player = playerOf(g, from.tactic.slots[4]!.player!);
    const total = from.fin.balance + to.fin.balance;
    executeTransfer(g, player, to, 2_000_000, 12_000, 3);
    expect(player.clubId).toBe(to.id);
    expect(to.squad).toContain(player.id);
    expect(from.squad).not.toContain(player.id);
    expect(from.tactic.slots[4]!.player).toBeNull();
    expect(from.fin.balance + to.fin.balance).toBe(total);
    expect(from.fin.ledger[L.sales]).toBe(2_000_000);
    expect(to.fin.ledger[L.purchases]).toBe(2_000_000);
    expect(player.contract).toMatchObject({ wage: 12_000, end: contractEnd(g, 3) });
    expect(g.transfers.history[0]).toMatchObject({ player: player.id, from: from.id, to: to.id, fee: 2_000_000, kind: 'transfer' });
    expect(stateProblems(g)).toEqual([]);
  });

  it('serbest bırakılan oyuncu sözleşmesiz kalır', () => {
    const g = newGame('serbest');
    const club = g.clubs[2]!;
    const player = squadOf(g, club)[10]!;
    releasePlayer(g, player);
    expect(player.clubId).toBeNull();
    expect(player.contract).toBeNull();
    expect(club.squad).not.toContain(player.id);
    expect(stateProblems(g)).toEqual([]);
  });
});

describe('kullanıcı teklifleri', () => {
  it('yeterli teklif kabul edilir, sözleşmeyle transfer tamamlanır', () => {
    const { g, target } = richGame();
    const club = g.clubs[g.user.clubId]!;
    const offer = makeOffer(g, target.id, askingPrice(g, target) * 2);
    expect(offer.status).toBe('pending');
    expect(reasonOf(() => makeOffer(g, target.id, 1))).toBe('offerExists');
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('agreed');
    expect(g.inbox.some((i) => i.key === 'inbox.offerAccepted')).toBe(true);

    const demand = wageDemandFor(g, target, club);
    const low = proposeContract(g, offer.id, Math.floor(demand / 2), 3);
    expect(low).toMatchObject({ accepted: false, reason: 'wage', demand });
    const ok = proposeContract(g, offer.id, demand, 3);
    expect(ok.accepted).toBe(true);
    expect(target.clubId).toBe(club.id);
    expect(offer.status).toBe('done');
    expect(club.fin.ledger[L.purchases]).toBe(offer.fee);
    expect(stateProblems(g)).toEqual([]);
  });

  it('düşük teklife karşı teklif gelir; kabul edilince bedel güncellenir', () => {
    const { g, target } = richGame();
    const asking = askingPrice(g, target);
    const offer = makeOffer(g, target.id, Math.round(asking * 0.7));
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('countered');
    expect(offer.counter).toBeGreaterThanOrEqual(asking);
    acceptCounter(g, offer.id);
    expect(offer.status).toBe('agreed');
    expect(offer.fee).toBe(offer.counter);
  });

  it('çok düşük teklif reddedilir', () => {
    const { g, target } = richGame();
    const offer = makeOffer(g, target.id, Math.round(askingPrice(g, target) * 0.2));
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('rejected');
  });

  it('serbest oyuncuyla doğrudan sözleşme görüşülür; dönem dışında da alınabilir', () => {
    const { g } = richGame();
    g.transfers.window = 0;
    const club = g.clubs[g.user.clubId]!;
    const free = g.players.filter((p) => p.clubId === null).sort((a, b) => b.ca - a.ca)[0]!;
    const offer = makeOffer(g, free.id, 123456);
    expect(offer).toMatchObject({ status: 'agreed', fee: 0 });
    expect(proposeContract(g, offer.id, wageDemandFor(g, free, club), 2).accepted).toBe(true);
    expect(free.clubId).toBe(club.id);
    expect(g.transfers.history.some((t) => t.player === free.id && t.kind === 'free')).toBe(true);
  });

  it('geçersiz teklifler anlaşılır nedenle reddedilir', () => {
    const { g, target } = richGame();
    const club = g.clubs[g.user.clubId]!;
    expect(reasonOf(() => makeOffer(g, club.squad[0]!, 100))).toBe('ownPlayer');
    expect(reasonOf(() => makeOffer(g, 999999, 100))).toBe('noPlayer');
    expect(reasonOf(() => makeOffer(g, target.id, -5))).toBe('fee');
    expect(reasonOf(() => makeOffer(g, target.id, club.fin.transferBudget + 1))).toBe('budget');
    g.transfers.window = 0;
    expect(reasonOf(() => makeOffer(g, target.id, 100))).toBe('windowClosed');
    g.transfers.window = 1;
    const offer = makeOffer(g, target.id, 100);
    expect(reasonOf(() => proposeContract(g, offer.id, 1000, 3))).toBe('offerState');
    withdrawOffer(g, offer.id);
    expect(offer.status).toBe('withdrawn');
    expect(reasonOf(() => withdrawOffer(g, 424242))).toBe('noOffer');
  });

  it('maaş bütçesi aşılırsa sözleşme reddedilir', () => {
    const { g, target } = richGame();
    const club = g.clubs[g.user.clubId]!;
    const offer = makeOffer(g, target.id, askingPrice(g, target) * 2);
    advance(g, { maxDays: 1 });
    club.fin.wageBudget = wageBill(g, club);
    const answer = proposeContract(g, offer.id, wageDemandFor(g, target, club), 3);
    expect(answer).toMatchObject({ accepted: false, reason: 'wageBudget' });
    expect(target.clubId).not.toBe(club.id);
  });

  it('yanıtsız kalan teklif zamanla düşer', () => {
    const { g, target } = richGame();
    const offer = makeOffer(g, target.id, askingPrice(g, target) * 2);
    advance(g, { maxDays: 1 });
    g.today += 20;
    resolveOffers(g);
    expect(offer.status).toBe('withdrawn');
  });
});

describe('kullanıcının oyuncuları', () => {
  it('gelen teklif kabul edilince oyuncu satılır, reddedilince kalır', () => {
    const g = newGame('gelen', 4);
    const club = g.clubs[4]!;
    const buyer = g.clubs[0]!;
    const [a, b] = squadOf(g, club);
    for (const p of [a!, b!]) {
      g.transfers.offers.push({
        id: g.transfers.nextOfferId++, player: p.id, from: buyer.id, to: club.id, fee: 3_000_000, counter: 0, wage: 9000,
        years: 3, day: g.today, status: 'pending',
      });
    }
    const [first, second] = g.transfers.offers;
    const before = club.fin.balance;
    respondOffer(g, first!.id, true);
    expect(a!.clubId).toBe(buyer.id);
    expect(club.fin.balance).toBe(before + 3_000_000);
    expect(first!.status).toBe('done');
    respondOffer(g, second!.id, false);
    expect(b!.clubId).toBe(club.id);
    expect(second!.status).toBe('rejected');
    expect(reasonOf(() => respondOffer(g, second!.id, true))).toBe('noOffer');
    expect(stateProblems(g)).toEqual([]);
  });

  it('satış listesi, kısa liste, fesih ve sözleşme yenileme', () => {
    const g = newGame('oyuncularim', 6);
    const club = g.clubs[6]!;
    const squad = squadOf(g, club);
    const p = squad[12]!;
    setListed(g, p.id, true);
    expect(p.listed).toBe(true);
    expect(reasonOf(() => setListed(g, g.clubs[0]!.squad[0]!, true))).toBe('noPlayer');

    const other = g.clubs[0]!.squad[0]!;
    expect(toggleShortlist(g, other)).toBe(true);
    expect(g.transfers.shortlist).toEqual([other]);
    expect(toggleShortlist(g, other)).toBe(false);

    const renew = squad[3]!;
    club.fin.wageBudget = wageBill(g, club) * 2;
    const low = renewContract(g, renew.id, 1, 3);
    expect(low.accepted).toBe(false);
    const ok = renewContract(g, renew.id, low.demand, 3);
    expect(ok.accepted).toBe(true);
    expect(renew.contract!.wage).toBe(low.demand);
    expect(renew.contract!.end).toBeGreaterThanOrEqual(contractEnd(g, 3));

    const cost = releaseCost(g, p);
    expect(cost).toBeGreaterThan(0);
    const before = club.fin.balance;
    releaseOwnPlayer(g, p.id);
    expect(p.clubId).toBeNull();
    expect(club.fin.balance).toBe(before - cost);
    expect(stateProblems(g)).toEqual([]);
  });
});

describe('YZ pazarı', () => {
  it('dönem boyunca transferler olur; kadrolar sınırlar içinde ve durum tutarlı kalır', () => {
    const g = newGame('yz-pazar', 10);
    for (let day = 0; day < 60; day++) {
      g.today++;
      transferDay(g);
    }
    const moves = g.transfers.history.filter((t) => t.kind === 'transfer' || t.kind === 'free');
    expect(moves.length).toBeGreaterThanOrEqual(3);
    expect(stateProblems(g)).toEqual([]);
    for (const club of g.clubs) {
      expect(club.squad.length).toBeLessThanOrEqual(BALANCE.transfer.squadMax);
      expect(club.squad.length).toBeGreaterThanOrEqual(BALANCE.transfer.squadMin - 2);
    }
    // Kullanıcının oyuncuları yalnızca kullanıcının onayıyla ayrılır.
    expect(g.clubs[10]!.squad).toHaveLength(BALANCE.world.squadSize);
  });

  it('dönem kapalıyken kulüpler arası transfer olmaz', () => {
    const g = newGame('kapali', 10);
    g.transfers.window = 0;
    for (let day = 0; day < 60; day++) {
      g.today++;
      transferDay(g);
    }
    expect(g.transfers.history.filter((t) => t.kind === 'transfer')).toHaveLength(0);
  });
});
