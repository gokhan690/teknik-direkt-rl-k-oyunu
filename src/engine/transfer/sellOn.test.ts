import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { L } from '../finance/ledger';
import { wageBill } from '../finance/finance';
import { stateProblems } from '../model/integrity';
import type { Club, DealTerms, GameState, Offer, Player } from '../model/state';
import { newGame, playUntilSeason } from '../testkit';
import { sellOnLedger } from '../views/sellOn';
import { playerView } from '../views/squad';
import { deskView } from '../views/desk';
import { offersView } from '../views/money';
import { findPlayer, squadOf } from '../world/lookup';
import { demoteToReserve, promoteReserve, releaseReserve } from '../youth/reserve';
import { standardTerms } from './contract';
import { cashDeal, CLAUSE_SELL_ON, dealCost, PAY, sellOnValue } from './deal';
import { completePreContract, executeTransfer, releasePlayer, startLoan } from './market';
import { counterOffer, makeOffer, resolveOffers, respondOffer, simpleTerms } from './offers';
import { planMove, runPlannedMoves } from './planned';
import { counterTerms, judgeDeal, sellerStance, type SellerStance } from './pricing';
import { resaleRate, sellOnTable } from './sellOn';

const T = BALANCE.transfer;
const M = 1_000_000;

function median(list: number[]): number {
  const s = [...list].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/** Satıcının kabul ettiği en düşük peşinat (gerçek karar işlevi, aynı gizli çekiliş). */
function lowestFee(stance: SellerStance, value: number, sellOn: number): number {
  let lo = 0;
  let hi = Math.ceil(stance.opening * 1.1);
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (judgeDeal(stance, { ...cashDeal(mid), sellOn }, value, 0.5).verdict === 'accept') hi = mid;
    else lo = mid;
  }
  return hi;
}

/** Yaş dilimindeki satılabilir bütün oyuncular için %20 payın düşürdüğü peşinat (oran) ve karşı teklifte düşürdüğü bedel. */
function drops(g: GameState, from: number, to: number): { fee: number[]; counter: number[] } {
  const user = g.clubs[g.user.clubId]!;
  const fee: number[] = [];
  const counter: number[] = [];
  for (const p of g.players) {
    const age = ageOn(p.birth, g.today);
    if (p.clubId === null || p.clubId === user.id || p.loan || p.value < 200_000 || age < from || age > to) continue;
    const stance = sellerStance(g, p, user);
    if (!stance || stance.refuse !== null || stance.clause > 0) continue;
    fee.push(1 - lowestFee(stance, p.value, 20) / lowestFee(stance, p.value, 0));
    const low = cashDeal(Math.round(stance.opening * 0.7));
    const plain = counterTerms(stance, low, p.value, 0.5, 0);
    const shared = counterTerms(stance, { ...low, sellOn: 20 }, p.value, 0.5, 0);
    expect(shared.sellOn).toBe(20);
    counter.push(1 - shared.fee / plain.fee);
  }
  return { fee, counter };
}

describe('sonraki satış payının değeri', () => {
  it('genç oyuncuda pay bedeli anlamlı düşürür, 30 yaş üstünde neredeyse düşürmez; karşı teklif de payı sayar', () => {
    const g = newGame('pay-degeri');
    const young = drops(g, 16, 20);
    const prime = drops(g, 24, 26);
    const late = drops(g, 27, 29);
    const old = drops(g, 30, 45);
    for (const set of [young, prime, late, old]) expect(set.fee.length).toBeGreaterThanOrEqual(20);
    expect(median(young.fee)).toBeGreaterThan(0.08);
    expect(median(old.fee)).toBeLessThan(0.02);
    expect(median(young.fee)).toBeGreaterThan(median(prime.fee));
    // 27–29 yaş hâlâ bedelle satılır (ölçüm: alındığı günkü değerin yaklaşık üçte biri): pay orada bedava sayılmaz.
    expect(median(prime.fee)).toBeGreaterThan(median(late.fee));
    expect(median(late.fee)).toBeGreaterThan(0.03);
    expect(median(old.fee)).toBeGreaterThan(0.01);
    expect(median(young.counter)).toBeGreaterThan(0.07);
    expect(median(old.counter)).toBeLessThan(0.025);
  });

  it('beklenti yaşla azalır, gelişim payıyla artar; alıcı büyüdükçe azalır; gizli potansiyeli okumaz', () => {
    const g = newGame('pay-beklenti');
    const seller = g.clubs[5]!;
    const p = squadOf(g, seller).find((x) => ageOn(x.birth, g.today) <= 23)!;
    const base = resaleRate(g, p, seller, null);
    const old: Player = { ...p, birth: p.birth - 12 * 365 };
    expect(resaleRate(g, old, seller, null)).toBeLessThan(base * 0.5);
    const like = (rep: number): Club => ({ ...seller, rep });
    expect(resaleRate(g, p, seller, like(seller.rep * 1.5))).toBeLessThan(base);
    expect(resaleRate(g, p, seller, like(seller.rep * 0.8))).toBeGreaterThan(base);
    expect(resaleRate(g, { ...p, pa: p.pa + 40 }, seller, null)).toBe(base);
  });

  it('pay büyüdükçe değeri artar ama orantısından az; iki taraf aynı değeri sayar', () => {
    const rows = sellOnTable(10 * M, 0.8);
    expect(rows.map((r) => r.share)).toEqual([10, 20, 30, 40, 50]);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i]!.amount).toBeGreaterThan(rows[i - 1]!.amount);
      expect(rows[i]!.amount / rows[i]!.share).toBeLessThan(rows[i - 1]!.amount / rows[i - 1]!.share);
    }
    expect(dealCost({ ...cashDeal(M), sellOn: 30 }, 10 * M, 0.8)).toBe(M + sellOnValue(30, 10 * M, 0.8));
  });

  it('pay ne kadar büyük olursa olsun bedelden düşen tutar oyuncunun değerinin %37sini aşmaz; satıcı en az peşin payını ister', () => {
    // En uç beklenti: en genç yaş, en yüksek gelişim, en küçük alıcı. Payı yüksek verip oyuncuyu hiç satmayan alıcının kazancı sınırlıdır.
    const S = T.sellOn;
    const top = Math.max(...S.chance) * S.growthMax * S.sizeRange[1]!;
    const worst = sellOnTable(100 * M, top).map((r) => r.amount / (100 * M));
    expect(Math.max(...worst)).toBeLessThanOrEqual(0.37);
    expect(worst.at(-1)).toBeGreaterThan(worst.at(-2)!);
    const g = newGame('pay-sinir');
    const user = g.clubs[g.user.clubId]!;
    let n = 0;
    for (const p of g.players) {
      if (p.clubId === null || p.clubId === user.id || p.loan || p.value < 200_000 || ageOn(p.birth, g.today) > 21) continue;
      const stance = sellerStance(g, p, user);
      if (!stance || stance.refuse !== null || stance.clause > 0) continue;
      expect(lowestFee(stance, p.value, 0) - lowestFee(stance, p.value, 50)).toBeLessThanOrEqual(p.value * 0.37);
      expect(judgeDeal(stance, { ...cashDeal(Math.round(stance.opening * stance.minUpfront * 0.85)), sellOn: 50, later: stance.opening, months: 12 }, p.value, 0).verdict).not.toBe('accept');
      n++;
    }
    expect(n).toBeGreaterThanOrEqual(20);
  });

  it('gelen teklifte pay isteyen kullanıcı: alıcı bedelden payın değeri kadar düşer (gençte belirgin, yaşlıda az)', () => {
    /** Alıcının kabul ettiği en yüksek peşinat: her denemede aynı teklif kimliği, aynı gizli sınır. */
    const highest = (p: number, buyer: number, base: GameState, sellOn: number): number => {
      let lo = 0;
      let hi = findPlayer(base, p)!.value * 3;
      while (hi - lo > 1000) {
        const mid = Math.floor((lo + hi) / 2);
        const g = JSON.parse(JSON.stringify(base)) as GameState;
        const player = findPlayer(g, p)!;
        const offer: Offer = {
          id: 900, kind: 'transfer', player: p, from: buyer, to: g.user.clubId, terms: cashDeal(1000), counter: null, rounds: 0,
          contract: standardTerms(g, player, g.clubs[buyer]!, 3), talks: null, rivals: [], day: g.today, status: 'pending',
        };
        g.transfers.offers = [offer];
        if (counterOffer(g, 900, { fee: mid, sellOn }) === 'accepted') lo = mid;
        else hi = mid;
      }
      return lo;
    };
    const g = newGame('pay-karsi');
    const user = g.clubs[g.user.clubId]!;
    const buyer = g.clubs.find((c) => c.id !== user.id && c.nation === user.nation)!;
    buyer.fin.balance = 500 * M;
    buyer.fin.transferBudget = 500 * M;
    const squad = squadOf(g, user).filter((p) => !p.loan).sort((a, b) => b.birth - a.birth);
    const young = squad[0]!;
    const old = squad.at(-1)!;
    young.value = 5 * M;
    old.value = 5 * M;
    const cut = (p: Player) => 1 - highest(p.id, buyer.id, g, 20) / highest(p.id, buyer.id, g, 0);
    expect(ageOn(young.birth, g.today)).toBeLessThanOrEqual(21);
    expect(ageOn(old.birth, g.today)).toBeGreaterThanOrEqual(31);
    expect(cut(young)).toBeGreaterThan(0.06);
    expect(cut(old)).toBeLessThan(0.02);
  }, 60_000);
});

/** Kullanıcı + iki kulüp; `player` ilk sahibinin oyuncusu. */
function world(seed: string): { g: GameState; user: Club; b: Club; c: Club } {
  const g = newGame(seed);
  const user = g.clubs[g.user.clubId]!;
  const [b, c] = g.clubs.filter((x) => x.id !== user.id && x.nation === user.nation);
  return { g, user, b: b!, c: c! };
}
const move = (g: GameState, p: Player, to: Club, deal: DealTerms) => executeTransfer(g, p, to, deal, simpleTerms(5000, 3));
const shares = (g: GameState) => g.transfers.clauses.filter((c) => c.kind === CLAUSE_SELL_ON);
const inbox = (g: GameState, key: string) => g.inbox.filter((i) => i.key === key);

describe('sonraki satış payı zinciri', () => {
  it('(a) kullanıcı paylı satar, oyuncu yeniden satılır: para kasaya girer, gelen kutusunda ve mali tabloda görünür', () => {
    const { g, user, b, c } = world('zincir-a');
    const p = squadOf(g, user)[6]!;
    move(g, p, b, { ...cashDeal(2 * M), sellOn: 20 });
    expect(sellOnLedger(g)).toMatchObject({ received: 0, paid: 0, open: [{ player: p.id, share: 20, mine: true, club: { id: b.id } }] });
    expect(playerView(g, p.id).sellOn).toMatchObject([{ share: 20, club: { id: user.id } }]);
    const balance = user.fin.balance;
    const sales = user.fin.ledger[L.sales]!;
    move(g, p, c, { ...cashDeal(4 * M), later: 1 * M, months: 10 });
    expect(user.fin.balance).toBe(balance + 1 * M);
    expect(user.fin.ledger[L.sales]).toBe(sales + 1 * M);
    expect(inbox(g, 'inbox.sellOnReceived')).toMatchObject([{ params: { share: 20, fee: 1 * M, club: b.name }, ref: { t: 'finance' } }]);
    expect(inbox(g, 'inbox.sellOnPaid')).toHaveLength(0);
    expect(sellOnLedger(g)).toEqual({ received: 1 * M, paid: 0, open: [] });
    expect(playerView(g, p.id).sellOn).toEqual([]);
    expect(stateProblems(g)).toEqual([]);
  });

  it('(b) kullanıcı paylı alır ve satar: pay eski kulübe gider, önceden ve satışta gösterilir', () => {
    const { g, user, b, c } = world('zincir-b');
    const p = squadOf(g, b)[6]!;
    move(g, p, user, { ...cashDeal(2 * M), sellOn: 30 });
    expect(playerView(g, p.id).sellOn).toMatchObject([{ share: 30, club: { id: b.id } }]);
    expect(sellOnLedger(g).open).toMatchObject([{ player: p.id, share: 30, mine: false, club: { id: b.id } }]);
    // Gelen teklif: karar ekranı bu bedelden ne kadarının eski kulübe gideceğini yazar.
    const offer: Offer = {
      id: g.transfers.nextOfferId++, kind: 'transfer', player: p.id, from: c.id, to: user.id, terms: { ...cashDeal(3 * M), later: 1 * M, months: 10 }, counter: null,
      rounds: 0, contract: standardTerms(g, p, c, 3), talks: null, rivals: [], day: g.today, status: 'pending',
    };
    g.transfers.offers.push(offer);
    const view = offersView(g).incoming.find((o) => o.id === offer.id)!;
    expect(view.sellOnDue).toMatchObject([{ share: 30, amount: 1.2 * M, club: { id: b.id } }]);
    expect(view.sellOnTable).toHaveLength(T.maxSellOn / 10);
    const mine = user.fin.balance;
    const theirs = b.fin.balance;
    move(g, p, c, offer.terms);
    expect(b.fin.balance).toBe(theirs + 1.2 * M);
    expect(user.fin.balance).toBe(mine + 3 * M - 1.2 * M);
    expect(inbox(g, 'inbox.sellOnPaid')).toMatchObject([{ params: { share: 30, fee: 1.2 * M, club: b.name }, ref: { t: 'finance' } }]);
    expect(inbox(g, 'inbox.sellOnReceived')).toHaveLength(0);
    expect(sellOnLedger(g)).toEqual({ received: 0, paid: 1.2 * M, open: [] });
  });

  it('payın sahibi oyuncuyu geri almak isterse teklif ekranı ödenecek pay göstermez; bedelin tamamı kullanıcıda kalır', () => {
    const { g, user, b, c } = world('zincir-geri-teklif');
    const p = squadOf(g, b)[6]!;
    move(g, p, user, { ...cashDeal(2 * M), sellOn: 30 });
    for (const x of [b, c]) {
      x.fin.balance = 500 * M;
      x.fin.transferBudget = 500 * M;
      x.fin.wageBudget = wageBill(g, x) + 5 * M;
    }
    const fee = Math.round(p.value * 0.5);
    const offerFrom = (club: Club): Offer => {
      const offer: Offer = {
        id: g.transfers.nextOfferId++, kind: 'transfer', player: p.id, from: club.id, to: user.id, terms: cashDeal(fee), counter: null,
        rounds: 0, contract: standardTerms(g, p, club, 3), talks: null, rivals: [], day: g.today, status: 'pending',
      };
      g.transfers.offers.push(offer);
      return offer;
    };
    const other = offerFrom(c);
    const owner = offerFrom(b);
    const view = (id: number) => offersView(g).incoming.find((o) => o.id === id)!;
    // Aynı oyuncu, aynı bedel: başka kulübe satışta pay ödenir, sahibine satışta düşer.
    expect(view(other.id)).toMatchObject({ sellOnDue: [{ share: 30, amount: Math.round(fee * 0.3), club: { id: b.id } }], sellOnWaived: 0 });
    expect(view(owner.id)).toMatchObject({ sellOnDue: [], sellOnWaived: 30 });
    const mine = user.fin.balance;
    respondOffer(g, owner.id, true);
    expect(p.clubId).toBe(b.id);
    expect(user.fin.balance).toBe(mine + fee);
    expect(inbox(g, 'inbox.sellOnPaid')).toHaveLength(0);
    expect(sellOnLedger(g)).toEqual({ received: 0, paid: 0, open: [] });
  });

  it('kullanıcının taraf olmadığı payda bildirim ve oyuncu satırı yoktur', () => {
    const { g, user, b, c } = world('zincir-yz');
    const d = g.clubs.find((x) => ![user.id, b.id, c.id].includes(x.id))!;
    const p = squadOf(g, b)[6]!;
    move(g, p, c, { ...cashDeal(2 * M), sellOn: 20 });
    expect(playerView(g, p.id).sellOn).toEqual([]);
    move(g, p, d, cashDeal(3 * M));
    expect(g.transfers.book!.some((r) => r.kind === PAY.sellOn && r.amount === 0.6 * M && r.payee === b.id)).toBe(true);
    expect(inbox(g, 'inbox.sellOnReceived').length + inbox(g, 'inbox.sellOnPaid').length).toBe(0);
    expect(sellOnLedger(g)).toEqual({ received: 0, paid: 0, open: [] });
  });

  it('(c) serbest kalma ve ön anlaşmayla bedelsiz geçişte madde düşer, para ödenmez', () => {
    const { g, user, b, c } = world('zincir-c');
    const [p, q] = squadOf(g, user).slice(5, 7) as [Player, Player];
    move(g, p, b, { ...cashDeal(1 * M), sellOn: 20 });
    move(g, q, b, { ...cashDeal(1 * M), sellOn: 20 });
    const balance = user.fin.balance;
    releasePlayer(g, p);
    q.pre = { club: c.id, terms: simpleTerms(5000, 3), day: g.today } as Player['pre'];
    expect(completePreContract(g, q)).toBe(true);
    expect(q.clubId).toBe(c.id);
    expect(shares(g)).toHaveLength(0);
    expect(user.fin.balance).toBe(balance);
    expect(inbox(g, 'inbox.sellOnReceived')).toHaveLength(0);
  });

  it('(c) kiralıkta madde sürer; satın alma opsiyonu kullanılınca pay sahibinden ödenir', () => {
    const { g, user, b, c } = world('zincir-kiralik');
    const p = squadOf(g, user)[6]!;
    move(g, p, b, { ...cashDeal(1 * M), sellOn: 20 });
    startLoan(g, p, c, { ...cashDeal(0), share: 100, option: 3 * M });
    expect(shares(g)).toMatchObject([{ player: p.id, payer: b.id, to: user.id }]);
    expect(playerView(g, p.id).sellOn).toMatchObject([{ share: 20 }]);
    const balance = user.fin.balance;
    move(g, p, c, cashDeal(3 * M));
    expect(user.fin.balance).toBe(balance + 0.6 * M);
    expect(shares(g)).toHaveLength(0);
  });

  it('payın sahibi oyuncusunu geri alırsa kendine pay ödenmez, madde düşer (sat-geri al para kazandırmaz)', () => {
    const { g, user, b, c } = world('zincir-geri');
    const p = squadOf(g, user)[6]!;
    move(g, p, b, { ...cashDeal(2 * M), sellOn: 50 });
    const before = [user.fin.balance, b.fin.balance];
    move(g, p, user, cashDeal(3 * M));
    expect([user.fin.balance, b.fin.balance]).toEqual([before[0]! - 3 * M, before[1]! + 3 * M]);
    expect(shares(g)).toHaveLength(0);
    // Kural yalnız kullanıcının değil: iki YZ kulübü arasında da aynı.
    const q = squadOf(g, b)[6]!;
    move(g, q, c, { ...cashDeal(2 * M), sellOn: 50 });
    const theirs = b.fin.balance;
    move(g, q, b, cashDeal(3 * M));
    expect(b.fin.balance).toBe(theirs - 3 * M);
    expect(shares(g)).toHaveLength(0);
  });

  it('(c) sözleşmesi biten ve emekli olan oyuncunun maddesi sezon devrinde düşer, para ödenmez', () => {
    const { g, user, b } = world('zincir-bitis');
    const p = squadOf(g, b)[6]!;
    const q = squadOf(g, user)[6]!;
    move(g, p, user, { ...cashDeal(1 * M), sellOn: 20 });
    move(g, q, b, { ...cashDeal(1 * M), sellOn: 20 });
    // Paylı aldığımız oyuncunun sözleşmesi bu sezon biter ve yenilenmez; paylı sattığımız 45 yaşındadır (emekli olur).
    p.contract!.end = fromYmd(g.season + 1, 6, 30);
    q.birth = g.today - 45 * 365;
    const season = g.season;
    playUntilSeason(g, season + 1);
    expect(inbox(g, 'inbox.contractExpired').length).toBeGreaterThan(0);
    expect(findPlayer(g, p.id)?.clubId ?? null).not.toBe(user.id);
    expect(shares(g).filter((x) => x.player === p.id)).toHaveLength(0);
    expect(findPlayer(g, q.id)).toBeUndefined();
    expect(shares(g).filter((x) => x.player === q.id)).toHaveLength(0);
    expect(g.transfers.book!.some((r) => r.kind === PAY.sellOn && (r.player === p.id || r.player === q.id))).toBe(false);
    expect(inbox(g, 'inbox.sellOnReceived').length + inbox(g, 'inbox.sellOnPaid').length).toBe(0);
    expect(stateProblems(g)).toEqual([]);
  }, 120_000);

  it('rezerve inip çıkan oyuncunun maddesi yeni kimliğiyle sürer; rezervden serbest kalınca düşer', () => {
    const { g, user, b, c } = world('zincir-rezerv');
    const p = squadOf(g, user)[6]!;
    move(g, p, b, { ...cashDeal(1 * M), later: 0.6 * M, months: 6, sellOn: 20 });
    const oldId = p.id;
    demoteToReserve(g, b, p);
    expect(sellOnLedger(g).open).toHaveLength(1);
    const back = promoteReserve(g, b, p);
    expect(back.id).not.toBe(oldId);
    expect(shares(g)).toMatchObject([{ player: back.id, payer: b.id, to: user.id }]);
    expect(g.transfers.installments.some((i) => i.player === oldId)).toBe(false);
    const balance = user.fin.balance;
    move(g, back, c, { ...cashDeal(2 * M), sellOn: 10 });
    expect(user.fin.balance).toBe(balance + 0.4 * M);
    demoteToReserve(g, c, back);
    releaseReserve(g, c, back, 'retire');
    expect(shares(g)).toHaveLength(0);
  });

  it('dünya dışına satılan oyuncunun eski kulübü payını alır', () => {
    const { g, user, b } = world('zincir-disari');
    const p = squadOf(g, user)[6]!;
    move(g, p, b, { ...cashDeal(1 * M), sellOn: 20 });
    const plan = planMove(g, { player: p, to: b, kind: 'transfer', join: g.today, deal: cashDeal(5 * M), terms: null, origin: 1 } as Parameters<typeof planMove>[1]);
    plan.act = 'exit';
    const balance = user.fin.balance;
    runPlannedMoves(g);
    expect(findPlayer(g, p.id)).toBeUndefined();
    expect(user.fin.balance).toBe(balance + 1 * M);
    expect(inbox(g, 'inbox.sellOnReceived')).toHaveLength(1);
    expect(shares(g)).toHaveLength(0);
  });
});

describe('pazarlık masasında pay', () => {
  it('pay eklenince pakete oranı artar, karşılığı yazılır; aynı oranı veren düşük peşinat kabul edilir', () => {
    const g = newGame('masa-pay');
    const user = g.clubs[g.user.clubId]!;
    user.fin.balance = 900 * M;
    user.fin.transferBudget = 900 * M;
    user.fin.wageBudget = wageBill(g, user) + 5 * M;
    const p = g.players.find((x) => {
      if (x.clubId === null || x.clubId === user.id || x.loan || x.value < M || ageOn(x.birth, g.today) > 20) return false;
      const s = sellerStance(g, x, user);
      return s !== null && s.refuse === null && s.clause === 0;
    })!;
    const ask = sellerStance(g, p, user)!.opening;
    const plain = deskView(g, { player: p.id, terms: cashDeal(ask) })!;
    const shared = deskView(g, { player: p.id, terms: { ...cashDeal(ask), sellOn: 30 } })!;
    expect(plain.package).toMatchObject({ vsAsk: 100, sellOnWorth: 0 });
    expect(shared.package.vsAsk).toBeGreaterThanOrEqual(108);
    expect(shared.package.sellOnWorth).toBe(shared.sellOnTable.find((r) => r.share === 30)!.amount);
    const offer = makeOffer(g, p.id, { terms: { fee: ask - shared.package.sellOnWorth, sellOn: 30 } });
    offer.day = g.today - 1;
    resolveOffers(g);
    expect(offer.status).toBe('agreed');
  });
});
