/** Kiralama kararı: bedel + üstlenilen maaş + opsiyon, oyuncunun kadrodaki önemiyle tartılır; ret nedeni ve oyuncu adı bildirilir. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { wageBill } from '../finance/finance';
import type { EngineError } from '../model/errors';
import type { Club, DealTerms, GameState, Player } from '../model/state';
import { rankInSquad } from '../player/groups';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { cashDeal } from './deal';
import { judgeLoan, loanGap, loanPackage, loanRefusal, wantsLoan } from './loanTerms';
import { askingPrice, fullName } from './market';
import { acceptCounter, makeOffer, resolveOffers, reviseOffer } from './offers';

const T = BALANCE.transfer;

/** Zengin kullanıcı ve satıcının kadro sırası 20 ve sonrası olan, kullanıcıda oynayabilecek bir oyuncusu (değeri 12 mn'a çekilir). */
function scene(seed: string): { g: GameState; club: Club; seller: Club; player: Player } {
  const g = newGame(seed, 0);
  const club = g.clubs[0]!;
  club.fin.transferBudget = 80_000_000;
  club.fin.balance = 90_000_000;
  club.fin.wageBudget = wageBill(g, club) + 2_000_000;
  for (const p of squadOf(g, club)) {
    p.nation = club.nation;
    p.attrs = p.attrs.map((a) => Math.round(a * 0.8));
    p.ca = Math.round(p.ca * 0.8);
  }
  for (const seller of g.clubs) {
    if (seller.id === 0) continue;
    const squad = squadOf(g, seller);
    const player = squad.find((p) => rankInSquad(squad, p) >= 20 && loanRefusal(g, p, seller, club) === null);
    if (!player) continue;
    player.value = 12_000_000;
    player.nation = club.nation;
    player.contract!.wage = 10_000;
    return { g, club, seller, player };
  }
  throw new Error('aday yok');
}

describe('kiralama bedeli karara girer', () => {
  it('bedelsiz ve düşük maaş paylı teklif kabul edilmez: neden ve istenen bedel bildirilir, bedel ödenince kiralanır', () => {
    const { g, club, seller, player } = scene('kira-1');
    const offer = makeOffer(g, player.id, { kind: 'loan', terms: { fee: 0, share: 50 } });
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('countered');
    expect(offer.counter!.fee).toBeGreaterThan(0);
    const mail = g.inbox.find((i) => i.key === 'inbox.loanCounteredFee')!;
    expect(mail.params).toMatchObject({ player: fullName(player), club: seller.name, fee: offer.counter!.fee, share: 50, grounds: 'loanFee' });
    expect(runQuery(g, 'offers').outgoing.find((o) => o.id === offer.id)).toMatchObject({ why: ['loanFee'], wage: 10_000 });
    const [mine, theirs, budget] = [club.fin.balance, seller.fin.balance, club.fin.transferBudget];
    const fee = offer.counter!.fee;
    acceptCounter(g, offer.id);
    expect(player.clubId).toBe(club.id);
    expect(club.fin.balance).toBe(mine - fee);
    expect(club.fin.transferBudget).toBe(budget - fee);
    expect(seller.fin.balance).toBe(theirs + fee);
  });

  it('bedel ve maaş payı birbirinin yerini tutar; opsiyon istenen bedelin küçük bir payını karşılar, tutarı büyüdükçe artmaz', () => {
    const { g, club, seller, player } = scene('kira-2');
    player.contract!.wage = 40_000;
    const asking = runQuery(g, 'player', { id: player.id }).market!.asking;
    const judge = (terms: Partial<DealTerms>, u = 0.5) => judgeLoan(g, player, seller, club, { ...cashDeal(0), share: 50, ...terms }, u);
    const half = judge({});
    const full = judge({ share: 100 });
    expect(half.reasons).toEqual(['loanFee']);
    expect(full.counter.fee).toBeLessThan(half.counter.fee);
    const option = judge({ option: asking });
    expect(option.counter.fee).toBeLessThan(half.counter.fee);
    expect(option.counter.fee).toBeGreaterThan(half.counter.fee * 0.8);
    for (const k of [2, 10, 100]) expect(judge({ option: asking * k }).counter.fee).toBe(option.counter.fee);
    // Karşı paket kabul edilen pakettir.
    for (const v of [half, full, option]) expect(judge(v.counter).reasons).toEqual([]);
    expect(judge({ share: 10, option: 1000 }).reasons).toEqual(expect.arrayContaining(['loanShare', 'loanOption']));
  });

  it('dev opsiyonla bedelsiz kiralama olmaz; ekranda yazan istenen bedel opsiyon olarak yazılınca düşük sayılmaz', () => {
    const { g, club, seller } = scene('kira-5');
    let seen = 0;
    let differs = 0;
    for (const p of g.players) {
      if (p.clubId === null || p.clubId === club.id || p.loan || p.value < 300_000) continue;
      const lender = g.clubs[p.clubId]!;
      if (loanRefusal(g, p, lender, club)) continue;
      seen++;
      const shown = runQuery(g, 'player', { id: p.id }).market!.asking;
      if (shown !== askingPrice(g, p)) differs++;
      const u = (p.id % 10) / 10;
      expect(judgeLoan(g, p, lender, club, { ...cashDeal(0), share: 50, option: shown }, u).reasons).not.toContain('loanOption');
      expect(judgeLoan(g, p, lender, club, { ...cashDeal(0), share: 50, option: p.value * 20 }, u).counter.fee).toBeGreaterThan(0);
    }
    expect(seen).toBeGreaterThan(20);
    expect(differs).toBeGreaterThan(0);
    // Teklif verilirken yazan rakam sözdür: ertesi gün talep yükselse de opsiyon yeter.
    const p = seller.squad.map((id) => g.players.find((x) => x.id === id)!).find((x) => !loanRefusal(g, x, seller, club))!;
    p.nation = club.nation;
    const shown = runQuery(g, 'player', { id: p.id }).market!.asking;
    const offer = makeOffer(g, p.id, { kind: 'loan', terms: { share: 100, option: shown } });
    p.value *= 2;
    offer.day--;
    resolveOffers(g);
    expect(runQuery(g, 'offers').outgoing.find((o) => o.id === offer.id)!.why).not.toContain('loanOption');
  });

  it('kiralayan kullanıcı da olsa YZ de olsa aynı kullanım payı istenir', () => {
    const { g, club, seller } = scene('kira-6');
    const buyer = g.clubs.find((c) => c.id !== 0 && c.id !== seller.id)!;
    buyer.fin.balance = 900_000_000;
    buyer.fin.transferBudget = 900_000_000;
    buyer.fin.wageBudget = 900_000_000;
    let young = 0;
    for (const p of g.players) {
      if (p.clubId === null || p.clubId === club.id || p.clubId === buyer.id || p.loan || !p.contract) continue;
      const lender = g.clubs[p.clubId]!;
      const pack = loanPackage(g, p, lender, buyer, 50)!;
      const mine = judgeLoan(g, p, lender, club, { ...cashDeal(0), share: 50 }, 0.5);
      expect(mine.counter.fee, `${p.id}`).toBe(pack.fee);
      if (!p.forLoan && wantsLoan(g, p, lender)) young++;
    }
    expect(young).toBeGreaterThan(20);
  });

  it('kadroda önemli oyuncunun kirası pahalıdır; ilk 11 oyuncusu listede değilse hiç verilmez, listedeyse bedelsiz verilmez', () => {
    const { g, club, seller, player } = scene('kira-3');
    const squad = squadOf(g, seller);
    const star = squad.find((p) => rankInSquad(squad, p) === 3)!;
    star.nation = club.nation;
    star.value = player.value;
    star.contract!.wage = player.contract!.wage;
    const gap = (p: Player) => loanGap(g, p, seller, { ...cashDeal(0), share: T.loanMinShare }, 0.5, Infinity);
    expect(gap(star)).toBeGreaterThan(gap(player));
    const before = gap(player);
    if (!wantsLoan(g, player, seller)) {
      player.forLoan = true;
      expect(gap(player)).toBeLessThan(before);
    }
    expect(loanRefusal(g, star, seller, club)).toBe('loanNeeded');
    // Listedeki as: maaşının tamamı, ne kadar yüksek olursa olsun, bedelin yerine geçmez.
    star.listed = true;
    star.contract!.wage = 400_000;
    expect(loanRefusal(g, star, seller, club)).toBeNull();
    const listed = judgeLoan(g, star, seller, club, { ...cashDeal(0), share: 100 }, 0.5);
    expect(listed.reasons).toEqual(['loanFee']);
    expect(judgeLoan(g, star, seller, club, listed.counter, 0.5).reasons).toEqual([]);
    star.listed = false;
    const offer = makeOffer(g, star.id, { kind: 'loan', terms: { fee: 2_000_000, share: 100 } });
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('rejected');
    expect(g.inbox.find((i) => i.key === 'inbox.loanRejected')!.params).toMatchObject({ player: fullName(star), club: seller.name, grounds: 'loanNeeded' });
    expect(runQuery(g, 'offers').outgoing.find((o) => o.id === offer.id)!.why).toEqual(['loanNeeded']);
  });

  it('YZ kiralayanın paketi aynı beklentiyi karşılar: parası yoksa maaşı üstlenir, o da olmazsa kiralama olmaz', () => {
    const { g, seller, player } = scene('kira-4');
    const buyer = g.clubs.find((c) => c.id !== 0 && c.id !== seller.id)!;
    buyer.fin.balance = 50_000_000;
    buyer.fin.transferBudget = 50_000_000;
    buyer.fin.wageBudget = wageBill(g, buyer) + 1_000_000;
    const rich = loanPackage(g, player, seller, buyer, 50)!;
    expect(rich.fee).toBeGreaterThan(0);
    expect(rich.share).toBe(T.loanMinShare);
    expect(judgeLoan(g, player, seller, buyer, rich, 0.5).reasons).toEqual([]);
    buyer.fin.transferBudget = 0;
    expect(loanPackage(g, player, seller, buyer, 50)).toBeNull();
    player.contract!.wage = 60_000;
    expect(loanPackage(g, player, seller, buyer, 50)).toEqual({ ...cashDeal(0), share: 100 });
  });

  it('kiralama bütçeye takılınca doğru neden yazılır: bedel transfer bütçesini, maaş maaş bütçesini aşar', () => {
    const { g, club, player } = scene('kira-7');
    const offer = makeOffer(g, player.id, { kind: 'loan', terms: { fee: 0, share: 50 } });
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('countered');
    const reasonOf = () => {
      try {
        acceptCounter(g, offer.id);
      } catch (e) {
        return (e as EngineError).params.reason;
      }
      return '';
    };
    club.fin.transferBudget = offer.counter!.fee - 1;
    expect(reasonOf()).toBe('budget');
    club.fin.transferBudget = 80_000_000;
    club.fin.wageBudget = 0;
    expect(reasonOf()).toBe('wageBudget');
    // Kabul edilecek paket gönderildikten sonra bütçe erirse haber de doğru nedeni taşır.
    club.fin.wageBudget = wageBill(g, club) + 2_000_000;
    reviseOffer(g, offer.id, { fee: 10_000_000 });
    club.fin.transferBudget = 1_000_000;
    offer.day--;
    resolveOffers(g);
    expect(offer.status).toBe('withdrawn');
    expect(g.inbox.find((i) => i.key === 'inbox.loanFellThrough')!.params.grounds).toBe('loanBudget');
  });
});
