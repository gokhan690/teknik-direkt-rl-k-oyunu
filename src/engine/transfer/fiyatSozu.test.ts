/**
 * İstenen bedel tek rakamdır: kullanıcının ekranda gördüğü açılış talebini tam karşılayan peşin teklif kabul edilir, karşı
 * teklif o talebi aşmaz, bütün ekranlar aynı rakamı gösterir; fiyat yalnız yeni bir talip yüzünden artar ve bu söylenir.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { Club, GameState, Offer, Player } from '../model/state';
import { advance } from '../sim/advance';
import { newGame } from '../testkit';
import { runQuery } from '../sim/queries';
import { squadOf } from '../world/lookup';
import { cashDeal } from './deal';
import { makeOffer, reviseOffer } from './offers';
import { counterTerms, judgeDeal, packageWorth, reserveOf, sellerStance } from './pricing';

const T = BALANCE.transfer;
const P = T.pricing;

/** Kullanıcı en itibarlı kulüpte, parası bol; satılabilir (satıcısı reddetmeyen) oyuncular, kulüp başına bir. */
function market(seed: string, count: number): { g: GameState; club: Club; targets: Player[] } {
  const top = [...newGame(seed).clubs].sort((a, b) => b.rep - a.rep)[0]!;
  const g = newGame(seed, top.id);
  const club = g.clubs[top.id]!;
  club.fin.transferBudget = 5_000_000_000;
  club.fin.balance = 5_000_000_000;
  for (const p of squadOf(g, club)) p.nation = club.nation;
  const targets: Player[] = [];
  for (const seller of g.clubs) {
    if (seller.id === club.id || targets.length >= count) continue;
    const p = squadOf(g, seller).find((x) => x.nation === club.nation && x.injury === null && x.value > 300_000 && sellerStance(g, x, club)!.refuse === null);
    if (!p) continue;
    // Sözleşme uzunluğu etkeni ertesi gün eşik değiştirmesin: talebin tek değişeni testin kurduğu olaydır.
    p.contract!.end = g.today + 600;
    targets.push(p);
  }
  return { g, club, targets };
}

const shown = (g: GameState, id: number) => runQuery(g, 'player', { id }).market!.asking;

describe('istenen bedel ödenince anlaşma', () => {
  it('ekrandaki talep kadar peşin teklif verilen her oyuncuda satıcı ertesi gün kabul eder', () => {
    const { g, targets } = market('soz-1', 14);
    expect(targets.length).toBeGreaterThanOrEqual(10);
    const offers = targets.map((p) => makeOffer(g, p.id, shown(g, p.id)));
    advance(g, { maxDays: 1 });
    expect(offers.map((o) => o.status)).toEqual(offers.map(() => 'agreed'));
  });

  it('karşı teklif talebi aşmaz, satıcının kabul edeceği bir pakettir; talebin altında anlaşma payı durur', () => {
    const { g, club, targets } = market('soz-2', 6);
    let below = 0;
    for (const p of targets) {
      const stance = sellerStance(g, p, club)!;
      const opening = stance.opening;
      for (const u of [0, 0.2, 0.4, 0.6, 0.8, 0.999]) {
        expect(reserveOf(stance, u)).toBeLessThanOrEqual(opening);
        for (let rounds = 0; rounds <= T.maxRounds; rounds++) {
          for (const terms of [
            cashDeal(opening * 0.6),
            { ...cashDeal(opening * 0.2), later: Math.round(opening * 0.6), months: 12 },
            { ...cashDeal(opening * 0.05), later: Math.round(opening * 1.1), months: 24 },
            { ...cashDeal(opening * 0.1), bonus: Math.round(opening * 0.4), sellOn: 20 },
          ]) {
            const counter = counterTerms(stance, terms, p.value, u, rounds);
            expect(packageWorth(stance, counter, p.value)).toBeLessThanOrEqual(opening + 1);
            expect(judgeDeal(stance, counter, p.value, u).verdict).toBe('accept');
            if (terms.later === 0 && terms.bonus === 0 && counter.fee < opening) below++;
          }
        }
      }
      // Talebin %90'ının biraz altı hiçbir çekilişte kabul edilmez; biraz üstü kimi satıcıda kabul edilir (gizli sınır).
      expect(judgeDeal(stance, cashDeal(opening * P.reserveBase * (stance.cashNeed ? P.cashReserve : 1) * 0.99), p.value, 0).verdict).toBe('counter');
      expect(judgeDeal(stance, cashDeal(opening * 0.95), p.value, 0.1).verdict).toBe('accept');
    }
    expect(below).toBeGreaterThan(0);
  });

  it('teklif açıkken bütün ekranlar aynı talebi gösterir; değer artsa da verilen söz yükselmez', () => {
    const { g, targets } = market('soz-3', 1);
    const p = targets[0]!;
    const ask = shown(g, p.id);
    const offer = makeOffer(g, p.id, Math.round(ask * 0.6));
    p.value = Math.round(p.value * 1.4);
    const all = () => [
      shown(g, p.id),
      runQuery(g, 'desk', { player: p.id, terms: offer.terms, offer: offer.id })!.ask,
      runQuery(g, 'offers').outgoing.find((o) => o.id === offer.id)!.ask,
    ];
    expect(all()).toEqual([ask, ask, ask]);
    const parts = runQuery(g, 'player', { id: p.id }).market!.price!.parts;
    expect(parts.map((x) => x.key)).toContain('quoted');
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('countered');
    expect(offer.counter!.fee + offer.counter!.later).toBeLessThanOrEqual(ask);
    const after = all();
    expect(new Set(after).size).toBe(1);
    expect(after[0]).toBeLessThanOrEqual(ask);
    // Yeni turda söz verilen talep ödenince anlaşılır.
    reviseOffer(g, offer.id, { fee: after[0]!, later: 0, months: 0 });
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('agreed');
  });
});

describe('fiyat rakip talip yüzünden artarsa söylenir', () => {
  function withRival(fee: (ask: number) => number): { g: GameState; offer: Offer; ask: number } {
    const { g, club, targets } = market('soz-4', 1);
    const p = targets[0]!;
    const ask = shown(g, p.id);
    const offer = makeOffer(g, p.id, fee(ask));
    const rival = g.clubs.find((c) => c.id !== club.id && c.id !== p.clubId)!;
    rival.fin.balance = 900_000_000;
    rival.fin.transferBudget = 900_000_000;
    g.transfers.offers.push({
      id: g.transfers.nextOfferId++, kind: 'transfer', player: p.id, from: rival.id, to: p.clubId, terms: cashDeal(p.value), counter: null, rounds: 0,
      contract: null, talks: null, rivals: [], day: g.today, status: 'pending',
    });
    advance(g, { maxDays: 1 });
    return { g, offer, ask };
  }

  it('düşük teklifte yeni talep, eski ve yeni bedelle bildirilir', () => {
    const { g, offer, ask } = withRival((x) => Math.round(x * 0.7));
    expect(offer.status).toBe('countered');
    expect(offer.ask!).toBeGreaterThan(ask);
    expect(offer.ask!).toBeLessThanOrEqual(ask * (1 + P.rivalBid) * 1.026);
    const mail = g.inbox.find((i) => i.key === 'inbox.offerPriceUp')!;
    expect(mail.params).toMatchObject({ askWas: ask, askNow: offer.ask, fee: offer.counter!.fee });
    expect(offer.counter!.fee).toBeLessThanOrEqual(offer.ask!);
    expect(shown(g, offer.player)).toBe(offer.ask);
  });

  it('verilen sözü tam karşılayan teklif araya talip girse de kabul edilir', () => {
    const { g, offer } = withRival((x) => x);
    expect(offer.status).toBe('agreed');
    expect(g.inbox.some((i) => i.key === 'inbox.offerPriceUp')).toBe(false);
  });
});
