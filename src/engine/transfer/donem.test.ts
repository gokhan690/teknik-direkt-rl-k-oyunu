/** Dönem kuralları (Paket 3): gelen teklifte soğuma, kapanış hatırlatması, ilk kış, kışın yıldız, aynı mevkiye ikinci pahalı alım. */

import { beforeAll, describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import type { Club, GameState, Offer, Player } from '../model/state';
import { stateProblems } from '../model/integrity';
import { groupOf, rankInSquad } from '../player/groups';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { newGame, resolveStop } from '../testkit';
import { askView } from '../views/price';
import { squadOf } from '../world/lookup';
import { aiBuy, aiDeadlineBid, firstWinterPause, starLocked } from './ai';
import { standardTerms } from './contract';
import { cashDeal } from './deal';
import { executeTransfer, isWindowOpen } from './market';
import { counterOffer, isCooling, makeOffer, resolveOffers, respondOffer } from './offers';
import { keepsStar, PRICE_REASONS, reasonCodes, sellerStance, winterDeal } from './pricing';
import { canBid, groupCap } from './rivals';

const T = BALANCE.transfer;
const M = 1_000_000;
const clone = (g: GameState): GameState => JSON.parse(JSON.stringify(g)) as GameState;

function incoming(g: GameState, player: Player, from: number, fee = player.value): Offer {
  const offer: Offer = {
    id: g.transfers.nextOfferId++, kind: 'transfer', player: player.id, from, to: g.user.clubId, terms: cashDeal(fee), counter: null, rounds: 0,
    contract: standardTerms(g, player, g.clubs[from]!, 3), talks: null, rivals: [], day: g.today, status: 'pending',
  };
  g.transfers.offers.push(offer);
  return offer;
}

describe('gelen teklif: ret ve sessizlik', () => {
  it('reddedilen teklif bugünden sayılır; soğuma dolana kadar sürer, alıcının çekilmesi soğutmaz', () => {
    const g = newGame('soguma', 4);
    const [a, b] = squadOf(g, g.clubs[4]!);
    const no = incoming(g, a!, 0);
    g.today += 5;
    respondOffer(g, no.id, false);
    expect(no).toMatchObject({ status: 'rejected', day: g.today });
    expect(isCooling(g, no)).toBe(true);
    g.today += T.offerCooldown - 1;
    expect(isCooling(g, no)).toBe(true);
    g.today++;
    expect(isCooling(g, no)).toBe(false);

    const gone = incoming(g, b!, 0);
    for (let n = 0; n < 12 && gone.status === 'pending'; n++) counterOffer(g, gone.id, { fee: b!.value * 30 });
    expect(gone.status).toBe('withdrawn');
    expect(isCooling(g, gone)).toBe(false);
    expect(T.offerCooldown).toBe(45);
  });

  it('soğuyan oyuncuya hiçbir kulüp teklif yapmaz; satış listesindeki oyuncu beklemez, süre dolunca yeniden gelir', () => {
    const base = newGame('soguma-liste', 4);
    base.today += 120;
    for (const c of base.clubs) c.fin.balance = c.fin.transferBudget = 500 * M;
    for (const p of squadOf(base, base.clubs[4]!)) respondOffer(base, incoming(base, p, 0).id, false);
    const bids = (change: (g: GameState) => void): number => {
      const g = clone(base);
      change(g);
      for (const c of g.clubs) if (c.id !== 4) aiDeadlineBid(g, deriveRng('soguma-liste', c.id), c);
      return g.transfers.offers.filter((o) => o.status === 'pending').length;
    };
    expect(bids(() => undefined)).toBe(0);
    expect(bids((g) => squadOf(g, g.clubs[4]!).forEach((p) => (p.listed = true)))).toBeGreaterThan(0);
    expect(bids((g) => (g.today += T.offerCooldown))).toBeGreaterThan(0);
  });

  it('yanıtlanmayan gelen teklif reddedilmiş sayılır ve ayrı ileti gelmez; kendi teklifimiz dolunca ileti gelir', () => {
    const g = newGame('sessiz', 4);
    const own = squadOf(g, g.clubs[4]!)[0]!;
    const offer = incoming(g, own, 0);
    const before = g.inbox.length;
    g.today += 11;
    resolveOffers(g);
    expect(offer).toMatchObject({ status: 'rejected', day: g.today });
    expect(g.inbox).toHaveLength(before);
    expect(runQuery(g, 'offers').incoming.find((o) => o.id === offer.id)!.status).toBe('rejected');

    const other = squadOf(g, g.clubs[0]!)[0]!;
    g.transfers.offers.push({ ...offer, id: g.transfers.nextOfferId++, player: other.id, from: 4, to: 0, status: 'countered', day: g.today - 11 });
    resolveOffers(g);
    expect(g.inbox.filter((i) => i.key === 'inbox.offerExpired')).toHaveLength(1);
  });

  it('teklif geçmişi budanırken soğuması süren ret atılmaz', () => {
    const g = newGame('budama', 4);
    const squad = squadOf(g, g.clubs[4]!);
    const no = incoming(g, squad[0]!, 0);
    respondOffer(g, no.id, false);
    for (let n = 0; n < 40; n++) g.transfers.offers.push({ ...no, id: g.transfers.nextOfferId++, player: squad[1]!.id, status: 'withdrawn' });
    resolveOffers(g);
    expect(g.transfers.offers).toContain(no);
    expect(g.transfers.offers.filter((o) => o.status === 'withdrawn')).toHaveLength(30);
    g.today += T.offerCooldown;
    resolveOffers(g);
    expect(g.transfers.offers).not.toContain(no);
  });
});

describe('bir sezon: teklif aralığı ve kapanış hatırlatması', () => {
  const seen: { player: number; day: number; listed: boolean }[] = [];
  const closed = new Map<number, number>();
  const warned: { day: number; window: number; close: number; open: boolean }[] = [];
  const closes: number[] = [];
  let g: GameState;
  let listed = -1;

  beforeAll(() => {
    g = newGame('donem-sezon', 4);
    // Satış listesindeki oyuncu beklemez: kulübün en değerlisi listede.
    const star = squadOf(g, g.clubs[4]!).sort((a, b) => b.value - a.value)[0]!;
    star.listed = true;
    listed = star.id;
    const known = new Set<number>();
    let mail = g.nextInboxId;
    for (let day = 0; day < 222; day++) {
      const wasOpen = isWindowOpen(g);
      const result = advance(g, { maxDays: 1 });
      resolveStop(g, result.stop);
      if (wasOpen && !isWindowOpen(g)) closes.push(g.today);
      for (const i of g.inbox) {
        if (i.id >= mail && i.key === 'inbox.windowClosing') {
          const close = fromYmd(Number(i.params.joinYear), Number(i.params.joinMonth), Number(i.params.joinDay));
          warned.push({ day: g.today, window: Number(i.params.window), close, open: isWindowOpen(g) });
        }
      }
      mail = g.nextInboxId;
      for (const o of g.transfers.offers) {
        if (o.to !== 4 || o.from === 4 || o.kind !== 'transfer' || known.has(o.id)) continue;
        known.add(o.id);
        const last = closed.get(o.player);
        if (last !== undefined) seen.push({ player: o.player, day: g.today - last, listed: o.player === listed });
        if (o.status === 'pending') respondOffer(g, o.id, false);
        closed.set(o.player, g.today);
      }
    }
  }, 120_000);

  it('reddedilen oyuncuya 45 günden önce yeni teklif gelmez', () => {
    expect(closed.size).toBeGreaterThan(3);
    for (const s of seen) if (!s.listed) expect(s.day, `oyuncu ${s.player}`).toBeGreaterThanOrEqual(T.offerCooldown);
    expect(stateProblems(g)).toEqual([]);
  });

  it('her dönemde kapanıştan yedi gün önce tek hatırlatma gelir', () => {
    expect(closes).toHaveLength(2);
    expect(warned.map((w) => w.window)).toEqual([1, 2]);
    warned.forEach((w, n) => {
      expect(w).toMatchObject({ close: closes[n]!, open: true });
      expect(closes[n]! - w.day).toBe(T.closingNotice);
    });
  });
});

describe('kışın yıldız', () => {
  let base: GameState;
  beforeAll(() => {
    base = newGame('kis-yildiz', 8);
  });

  function scene(window = 2): { g: GameState; seller: Club; star: Player; third: Player; buyer: Club } {
    const g = clone(base);
    g.transfers.window = window;
    const seller = g.clubs.find((c) => c.id !== 8 && squadOf(g, c).length > T.squadMin + 2)!;
    const squad = squadOf(g, seller).filter((p) => p.loan === null).sort((a, b) => b.ca - a.ca || a.id - b.id);
    for (const p of squad) {
      p.contract!.clause = null;
      p.wantAway = false;
      p.listed = false;
    }
    seller.fin.balance = 200 * M;
    seller.fin.stress = 0;
    seller.fin.mustSell = 0;
    const third = squad.find((p) => rankInSquad(squadOf(g, seller), p) >= T.winterStars)!;
    return { g, seller, star: squad[0]!, third, buyer: g.clubs.find((c) => c.id !== 8 && c.id !== seller.id)! };
  }

  it('kural kullanıcıya ve YZ alıcıya aynıdır; yazın ve üçüncü oyuncuda yoktur; gerekçe ekranda okunur', () => {
    const { g, star, third, buyer } = scene();
    for (const to of [buyer, g.clubs[8]!]) {
      const s = sellerStance(g, star, to)!;
      expect(s.refuse).toBe('noCover');
      expect(reasonCodes(s)).toContain(PRICE_REASONS.indexOf('policyKeep'));
      expect(s.notes).not.toContain('readyCover');
      expect([...s.parts.map((p) => p.key), ...s.notes].filter((k) => k === 'policyKeep')).toHaveLength(1);
    }
    expect(keepsStar(g, g.clubs[third.clubId!]!, third)).toBe(false);
    expect(askView(g, star)!.notForSale).toBe('noCover');
    const summer = scene(1);
    expect(sellerStance(summer.g, summer.star, summer.buyer)!.refuse).toBeNull();
  });

  it('para sıkıntısı, ayrılma isteği, satış listesi ve serbest kalma bedeli kapıyı açar', () => {
    const open: ((s: ReturnType<typeof scene>) => void)[] = [
      (s) => (s.seller.fin.balance = -1), (s) => (s.seller.fin.stress = 1), (s) => (s.star.wantAway = true), (s) => (s.star.listed = true),
    ];
    for (const change of open) {
      const s = scene();
      change(s);
      expect(sellerStance(s.g, s.star, s.buyer)!.refuse).toBeNull();
    }
    const s = scene();
    // Bedelsiz yıldız YZ alıcının aday listesine girmez; bedeli olan girer (kullanıcının yolu YZ'ye de açıktır).
    expect(starLocked(s.g, s.star)).toBe(true);
    s.star.contract!.clause = s.star.value * 2;
    expect(starLocked(s.g, s.star)).toBe(false);
    expect(sellerStance(s.g, s.star, s.buyer)).toMatchObject({ refuse: null, opening: s.star.value * 2 });
  });

  it('dönem kapalıyken anlaşma kışın tamamlanacaksa kural geçerlidir, yazın tamamlanacaksa değildir', () => {
    const { g } = scene(0);
    const winter = g.queue.find((e) => e.type === 'windowOpen' && e.arg === 2)!;
    g.today = winter.day - 30;
    expect(winterDeal(g)).toBe(true);
    g.today = winter.day + 60;
    expect(winterDeal(g)).toBe(false);
  });

  it('kullanıcının teklifi nedeni söylenerek reddedilir', () => {
    const { g, star, seller } = scene();
    const user = g.clubs[8]!;
    user.fin.balance = 900 * M;
    user.fin.transferBudget = 900 * M;
    for (const p of squadOf(g, user)) p.nation = user.nation;
    const offer = makeOffer(g, star.id, star.value * 3);
    g.today++;
    resolveOffers(g);
    expect(offer.status).toBe('rejected');
    expect(g.inbox.find((i) => i.key === 'inbox.offerRejectedStar')!.params).toMatchObject({ club: seller.name });
  });
});

describe('ilk kış', () => {
  it('yalnız kariyerin ilk kışında ve fırsatların belli payında durur; aynı gün aynı kulüpte sonuç aynıdır', () => {
    const g = newGame('ilk-kis', 8);
    const count = (): number => g.clubs.filter((c) => firstWinterPause(g, c)).length;
    expect(count()).toBe(0);
    g.transfers.window = 2;
    let paused = 0;
    for (let day = 0; day < 31; day++) {
      g.today = g.meta.startDay + 184 + day;
      const n = count();
      expect(count()).toBe(n);
      paused += n;
    }
    expect(paused / (31 * g.clubs.length)).toBeCloseTo(1 - T.firstWinterDeals, 1);
    g.today = g.meta.startDay + 184 + 365;
    expect(count()).toBe(0);
  });

  it('duran kulüp bonservisli oyuncu almaz', () => {
    const g = newGame('ilk-kis-alim', 8);
    g.today += 184;
    g.transfers.window = 2;
    const paused = g.clubs.filter((c) => c.id !== 8 && firstWinterPause(g, c));
    expect(paused.length).toBeGreaterThan(5);
    for (const club of paused) for (let n = 0; n < 3; n++) aiBuy(g, deriveRng('ilk-kis-alim', club.id, n), club);
    expect(g.transfers.history.filter((t) => t.kind === 'transfer' && t.day === g.today)).toHaveLength(0);
  });
});

describe('aynı mevkiye ikinci pahalı alım', () => {
  it('ikinci bedel ilkinin payını aşamaz; başka mevkide ve sonraki dönemde sınır yoktur', () => {
    const g = newGame('ayni-mevki', 8);
    const club = g.clubs.find((c) => c.id !== 8)!;
    club.fin.balance = 900 * M;
    club.fin.transferBudget = 900 * M;
    club.fin.wageBudget = 900 * M;
    const pool = g.players.filter((p) => p.clubId !== null && p.clubId !== club.id && p.clubId !== 8 && p.loan === null);
    const first = pool.find((p) => groupOf(p) === 5)!;
    expect(groupCap(g, club, 5)).toBe(Infinity);
    executeTransfer(g, first, club, cashDeal(80 * M), standardTerms(g, first, club, 3));
    expect(groupCap(g, club, 5)).toBe(80 * M * T.sameGroup.share);
    expect(groupCap(g, club, 1)).toBe(Infinity);
    const second = pool.find((p) => p !== first && groupOf(p) === 5 && canBid(g, club, p, 40 * M));
    if (second) expect(canBid(g, club, second, 41 * M)).toBe(false);
    g.today += T.sameGroup.days + 1;
    expect(groupCap(g, club, 5)).toBe(Infinity);
  });

  it('ucuz alımdan sonra kadro tamamlama tabanı kalır', () => {
    const g = newGame('ayni-mevki', 8);
    const club = g.clubs.find((c) => c.id !== 8)!;
    const p = g.players.find((q) => q.clubId !== null && q.clubId !== club.id && q.clubId !== 8 && q.loan === null && groupOf(q) === 1)!;
    executeTransfer(g, p, club, cashDeal(2 * M), standardTerms(g, p, club, 3));
    expect(groupCap(g, club, 1)).toBe(T.sameGroup.floor);
  });
});
