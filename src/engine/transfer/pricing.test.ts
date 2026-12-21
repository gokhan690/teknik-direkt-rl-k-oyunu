import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import type { Club, DealTerms, GameState, Offer, Player } from '../model/state';
import { groupOf } from '../player/groups';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { cashDeal } from './deal';
import { makeOffer } from './offers';
import {
  aiPackage, counterTerms, directRival, documentedBidders, judgeDeal, packageWorth, PRICE_REASONS, reasonCodes, reserveOf, sellerStance,
  type SellerStance,
} from './pricing';
import { replacementReadiness, windowDaysLeft } from './readiness';
import { identOf, TRANSFER_ID } from './identity';

declare const console: { log: (...args: unknown[]) => void };

const T = BALANCE.transfer;
const P = T.pricing;
const CB = 1;
const USER = 8;
const M = 1_000_000;
const VALUE = 25 * M;

function clone(g: GameState): GameState {
  return JSON.parse(JSON.stringify(g)) as GameState;
}

interface Scene {
  g: GameState;
  seller: Club;
  buyer: Club;
  cb: Player;
}

let cached: GameState | null = null;
function baseGame(): GameState {
  cached ??= newGame('fiyat-stoper', USER);
  return clone(cached);
}

/**
 * Temel durum: sağlam mali yapılı bir YZ satıcının ilk 11'deki, yedeği hazır (seviye 0) en iyi stoperi, değeri 25 M€,
 * sözleşmesinin bitimine iki buçuk yıl var, ayrılmak istemiyor; alıcı başka ligden (doğrudan rakip değil) zengin bir
 * YZ kulübü; transfer döneminin başı. Dört senaryo bu durumu tek bir yönden değiştirir.
 */
function scene(): Scene {
  const g = baseGame();
  let pick: { seller: Club; cb: Player } | null = null;
  for (const c of g.clubs) {
    if (c.id === USER || squadOf(g, c).length <= T.squadMin) continue;
    const cb = squadOf(g, c).filter((p) => groupOf(p) === CB && p.loan === null).sort((a, b) => b.ca - a.ca || a.id - b.id)[0];
    if (!cb) continue;
    const r = replacementReadiness(g, c, cb);
    if (r.starter && r.level === 0) {
      pick = { seller: c, cb };
      break;
    }
  }
  const { seller, cb } = pick!;
  const buyer = g.clubs.find((c) => c.id !== USER && c.id !== seller.id && !directRival(seller, c))!;
  for (const c of [seller, buyer]) {
    c.fin.balance = 200 * M;
    c.fin.transferBudget = 150 * M;
    c.fin.debt = 0;
    c.fin.stress = 0;
    c.fin.mustSell = 0;
  }
  cb.value = VALUE;
  cb.contract!.end = g.today + 900;
  cb.contract!.clause = null;
  cb.wantAway = false;
  cb.listed = false;
  g.transfers.offers = [];
  return { g, seller, buyer, cb };
}

const stanceOf = (s: Scene): SellerStance => sellerStance(s.g, s.cb, s.buyer)!;

/** Kulübün en iyi 11'i dışındaki oyuncularını zayıflatır ve serbest piyasadaki stoperleri eler: satıcının alternatifi yok. */
function noAlternative(s: Scene): void {
  const squad = squadOf(s.g, s.seller);
  const starters = new Set<number>();
  for (const p of squad) if (replacementReadiness(s.g, s.seller, p).starter) starters.add(p.id);
  for (const p of squad) if (!starters.has(p.id)) p.attrs = p.attrs.map((a) => Math.round(a * 0.7));
  for (const p of s.g.players) if (p.clubId === null && groupOf(p) === CB) p.attrs = p.attrs.map((a) => Math.round(a * 0.6));
}

/** Transfer döneminin kapanışını `days` gün sonraya çeker (son gün durumu). */
function closeIn(g: GameState, days: number): void {
  for (const e of g.queue) if (e.type === 'windowClose' && e.day >= g.today) e.day = g.today + days;
}

function offerFrom(g: GameState, club: Club, cb: Player, terms: DealTerms): Offer {
  const offer: Offer = {
    id: g.transfers.nextOfferId++, kind: 'transfer', player: cb.id, from: club.id, to: cb.clubId, terms, counter: null, rounds: 0,
    contract: null, talks: null, rivals: [], day: g.today, status: 'pending',
  };
  g.transfers.offers.push(offer);
  return offer;
}

const U = [0, 0.25, 0.5, 0.75, 1];

describe('fiyat modeli: dört nicelik ayrı', () => {
  it('serbest oyuncunun satıcısı yoktur; çarpanların çarpımı açılış talebini verir; gizli sınır açılışa yakın ama ayrı', () => {
    const s = scene();
    const free = s.g.players.find((p) => p.clubId === null);
    if (free) expect(sellerStance(s.g, free, s.buyer)).toBeNull();
    const st = stanceOf(s);
    const product = st.parts.reduce((m, x) => m * x.factor, st.value);
    expect(Math.abs(product - st.opening) / st.opening).toBeLessThanOrEqual(0.026);
    expect(st.parts[0]!.key).toBe('markup');
    for (const u of U) {
      const r = reserveOf(st, u);
      expect(r).toBeGreaterThanOrEqual(st.opening * P.reserveBase - 1);
      expect(r).toBeLessThanOrEqual(st.opening * (P.reserveBase + P.reserveSpread) + 1);
    }
    // Karşı teklif gizli sınırın hep üstündedir (kabul edilince gerçekten anlaşılır) ve sınırı açığa vurmaz.
    for (const u of U) {
      for (let rounds = 0; rounds < T.maxRounds; rounds++) {
        const counter = counterTerms(st, cashDeal(Math.round(st.opening * 0.7)), s.cb.value, u, rounds);
        expect(judgeDeal(st, counter, s.cb.value, u).verdict).toBe('accept');
      }
    }
  });

  it('aynı gerekçe iki kez çarpılmaz: kadrodaki yer ile yedek payının büyüğü alınır; son gün ayrı çarpan değildir', () => {
    const s = scene();
    noAlternative(s);
    const early = stanceOf(s);
    expect(early.coverLevel).toBeGreaterThan(0);
    const importance = early.parts.filter((p) => p.key === 'key' || p.key === 'starter' || p.key === 'cover' || p.key === 'deadline');
    expect(importance).toHaveLength(1);
    // Son günde aynı seviye (riskli) satıcı: anahtar 'deadline' olur ama çarpan aynıdır.
    const late = clone(s.g);
    closeIn(late, 2);
    const lateStance = sellerStance(late, late.players.find((p) => p.id === s.cb.id)!, late.clubs[s.buyer.id]!)!;
    if (lateStance.refuse === null) {
      expect(lateStance.opening).toBe(early.opening);
    } else {
      expect(lateStance.refuse).toBe('noCover');
    }
  });

  it('serbest kalma bedeli doğru koşulda önce gelir: peşin ödenirse satmayacak satıcı bile reddedemez; taksitle olmaz', () => {
    const s = scene();
    noAlternative(s);
    closeIn(s.g, 1);
    expect(stanceOf(s).refuse).toBe('noCover');
    s.cb.contract!.clause = 40 * M;
    const st = stanceOf(s);
    expect(st.refuse).toBeNull();
    expect(st.opening).toBe(40 * M);
    expect(st.parts.map((p) => p.key)).toEqual(['clause']);
    expect(judgeDeal(st, cashDeal(40 * M), s.cb.value, 1)).toMatchObject({ verdict: 'accept', clausePaid: true });
    const split = { ...cashDeal(20 * M), later: 21 * M, months: 12 };
    expect(judgeDeal(st, split, s.cb.value, 0).clausePaid).toBe(false);
  });

  it('YZ alıcı aynı kararı kullanır: kabul edilmezse bir kez artırır, satmayan satıcıdan alamaz', () => {
    const s = scene();
    const st = stanceOf(s);
    const first = cashDeal(st.opening);
    for (const u of U) {
      const deal = aiPackage(s.g, s.buyer, st, first, s.cb.value, u);
      expect(deal).not.toBeNull();
      expect(judgeDeal(st, deal!, s.cb.value, u).verdict).toBe('accept');
      // Artış okunur basamağa yuvarlanır (roundMoney ≤ %2,5).
      expect(deal!.fee).toBeLessThanOrEqual(Math.ceil(st.opening * (1 + P.aiRaise) * 1.026));
    }
    noAlternative(s);
    closeIn(s.g, 1);
    const refused = stanceOf(s);
    expect(aiPackage(s.g, s.buyer, refused, cashDeal(st.opening * 3), s.cb.value, 0)).toBeNull();
  });
});

describe('aynı 25 M€ stoper, dört durum (sonuçlar modelden)', () => {
  it('son gün + alternatifsiz satıcı reddeder; borçlu + yedeği hazır satıcı peşine önem verir; 6 ay + ayrılmak isteyen oyuncuda güç düşer; iki gerçek talip fiyatı yükseltir', () => {
    const base = scene();
    const b = stanceOf(base);
    expect(b.refuse).toBeNull();
    expect(b.coverLevel).toBe(0);
    expect(b.cashNeed).toBe(false);
    const u = 0.5;
    const baseReserve = reserveOf(b, u);

    // (a) Son gün, alternatifsiz satıcı.
    const a = scene();
    noAlternative(a);
    const aEarly = stanceOf(a);
    closeIn(a.g, 1);
    expect(windowDaysLeft(a.g)).toBe(1);
    const aLate = stanceOf(a);
    expect(aEarly.opening).toBeGreaterThanOrEqual(b.opening);
    expect(aLate.refuse !== null || aLate.opening > b.opening).toBe(true);
    expect(aLate.refuse).toBe('noCover');
    expect(judgeDeal(aLate, cashDeal(b.opening * 3), VALUE, 0).verdict).toBe('reject');

    // (b) Borçlu, yedeği hazır satıcı.
    const bb = scene();
    bb.seller.fin.balance = -20 * M;
    bb.seller.fin.debt = 60 * M;
    bb.seller.fin.stress = 1;
    const d = stanceOf(bb);
    expect(d.coverLevel).toBe(0);
    expect(d.cashNeed).toBe(true);
    expect(d.notes).toEqual(expect.arrayContaining(['cashNeed', 'readyCover']));
    expect(reserveOf(d, u)).toBeLessThan(baseReserve);
    expect(d.laterWorth[0]).toBeLessThan(b.laterWorth[0]);
    expect(d.minUpfront).toBeGreaterThan(b.minUpfront);
    // Peşin para: sağlam satıcının reddettiği peşin teklifi borçlu satıcı kabul eder.
    const cashOffer = cashDeal(Math.round(baseReserve * 0.97));
    expect(judgeDeal(b, cashOffer, VALUE, u).verdict).not.toBe('accept');
    expect(judgeDeal(d, cashOffer, VALUE, u).verdict).toBe('accept');
    // Vadeli paket: sağlam satıcının gözünde aynı değerdeki taksitli teklifi borçlu satıcı kabul etmez.
    const fee = Math.round(b.opening * 0.45);
    const later = Math.round((baseReserve * 1.01 - fee) / T.laterWorth[0]);
    const split = { ...cashDeal(fee), later, months: 12 };
    expect(judgeDeal(b, split, VALUE, u).verdict).toBe('accept');
    expect(judgeDeal(d, split, VALUE, u).verdict).not.toBe('accept');
    expect(packageWorth(d, split, VALUE)).toBeLessThan(packageWorth(b, split, VALUE));

    // (c) Sözleşmenin bitimine altı ay, oyuncu ayrılmak istiyor.
    const c = scene();
    c.cb.contract!.end = c.g.today + 182;
    c.cb.wantAway = true;
    const w = stanceOf(c);
    expect(w.parts.map((p) => p.key)).toEqual(expect.arrayContaining(['shortContract', 'wantsAway']));
    expect(w.opening).toBeLessThan(b.opening);
    expect(reserveOf(w, u)).toBeLessThan(baseReserve);
    const halfway = cashDeal(Math.round((reserveOf(w, u) + baseReserve) / 2));
    expect(judgeDeal(w, halfway, VALUE, u).verdict).toBe('accept');
    expect(judgeDeal(b, halfway, VALUE, u).verdict).not.toBe('accept');

    // (d) İki gerçek talip (ödeyebilen iki kulübün açık teklifi).
    const t = scene();
    const others = t.g.clubs.filter((x) => x.id !== USER && x.id !== t.seller.id && x.id !== t.buyer.id).slice(0, 3);
    for (const club of others.slice(0, 2)) {
      club.fin.balance = 200 * M;
      club.fin.transferBudget = 150 * M;
      club.fin.stress = 0;
      offerFrom(t.g, club, t.cb, cashDeal(VALUE));
    }
    // Ödeyemeyen kulübün teklifi gerçek talip sayılmaz.
    others[2]!.fin.transferBudget = 1 * M;
    offerFrom(t.g, others[2]!, t.cb, cashDeal(VALUE));
    expect(documentedBidders(t.g, t.cb, t.buyer.id, t.seller.id)).toBe(2);
    const r = stanceOf(t);
    expect(r.bidders).toBe(2);
    expect(r.parts.find((p) => p.key === 'rivalBid')!.factor).toBeCloseTo(1 + 2 * P.rivalBid, 6);
    expect(r.opening).toBeGreaterThan(b.opening);
    expect(reserveOf(r, u)).toBeGreaterThan(baseReserve);

    const fmt = (x: number) => `${(x / M).toFixed(2)} M€`;
    console.log(
      [
        `B4 dört senaryo (değer ${fmt(VALUE)}, u=${u}):`,
        `  temel: açılış ${fmt(b.opening)}, gizli sınır ${fmt(baseReserve)}, gerekçeler ${[...b.parts.map((p) => `${p.key}×${p.factor.toFixed(3)}`), ...b.notes].join(', ')}`,
        `  (a) alternatifsiz, dönem başı: açılış ${fmt(aEarly.opening)} (${aEarly.parts.map((p) => `${p.key}×${p.factor.toFixed(3)}`).join(', ')}); son gün: ${aLate.refuse === null ? `açılış ${fmt(aLate.opening)}` : `satmaz (${aLate.refuse})`}`,
        `  (b) borçlu + yedeği hazır: açılış ${fmt(d.opening)}, gizli sınır ${fmt(reserveOf(d, u))}, en az peşin %${Math.round(d.minUpfront * 100)}, 12 aya kadar taksitin değeri ${d.laterWorth[0].toFixed(2)} (temel ${b.laterWorth[0].toFixed(2)}); peşin ${fmt(cashOffer.fee)}: temel ${judgeDeal(b, cashOffer, VALUE, u).verdict}, borçlu ${judgeDeal(d, cashOffer, VALUE, u).verdict}; ${fmt(split.fee)} peşin + ${fmt(split.later)} taksit: temel ${judgeDeal(b, split, VALUE, u).verdict}, borçlu ${judgeDeal(d, split, VALUE, u).verdict}`,
        `  (c) 6 ay + ayrılmak istiyor: açılış ${fmt(w.opening)}, gizli sınır ${fmt(reserveOf(w, u))}`,
        `  (d) iki gerçek talip: açılış ${fmt(r.opening)}, gizli sınır ${fmt(reserveOf(r, u))}`,
      ].join('\n'),
    );
  });
});

describe('V4.1 / P1c-2: sözleşmesi biten huzursuz yıldız', () => {
  it('son iki yılda talep değerin en çok leaveCap katı, rakip talip olsa bile; geliştir-sat satıcı değeri kabul eder; uzun sözleşmede sınır yok', () => {
    const OG = BALANCE.outgrow;
    const t = scene();
    const others = t.g.clubs.filter((x) => x.id !== USER && x.id !== t.seller.id && x.id !== t.buyer.id).slice(0, 2);
    for (const club of others) {
      club.fin.balance = 200 * M;
      club.fin.transferBudget = 150 * M;
      club.fin.stress = 0;
      offerFrom(t.g, club, t.cb, cashDeal(VALUE));
    }
    t.cb.wantAway = true;
    // Uzun sözleşme (bitime iki yıldan fazla): sınır yok, rakip talipler talebi değerin üstüne taşır.
    t.cb.contract!.end = t.g.today + OG.leaveYears * 365 + 200;
    const long = stanceOf(t);
    expect(long.parts.map((p) => p.key)).not.toContain('leaving');
    // Son iki yıl: talep değerin en çok leaveCap katı (geliştir-sat kimliğinde 1).
    t.cb.contract!.end = t.g.today + OG.leaveYears * 365 - 30;
    const st = stanceOf(t);
    const cap = identOf(t.seller).transfer === TRANSFER_ID.develop ? 1 : OG.leaveCap;
    expect(st.opening).toBeLessThanOrEqual(Math.round(VALUE * cap) + 1);
    expect(st.opening).toBeLessThan(long.opening);
    if (st.parts.some((p) => p.key === 'leaving')) {
      const product = st.parts.reduce((m, x) => m * x.factor, st.value);
      expect(Math.abs(product - st.opening) / st.opening).toBeLessThanOrEqual(0.001);
    }
    // Geliştir-sat kimlikli satıcı değeri kabul eder.
    t.seller.ident = { ...identOf(t.seller), transfer: TRANSFER_ID.develop };
    expect(stanceOf(t).opening).toBeLessThanOrEqual(VALUE + 1);
    // Huzurlu oyuncuda sınır yok.
    t.cb.wantAway = false;
    expect(stanceOf(t).parts.map((p) => p.key)).not.toContain('leaving');
  });
});

describe('kullanıcı akışı ve gizli sınırın sızmaması', () => {
  it('yanıt sonrası teklifte açılış talebi ve gerekçe anahtarları görünür; gizli sınır hiçbir görünümde yok', () => {
    const s = scene();
    const club = s.g.clubs[USER]!;
    club.fin.transferBudget = 150 * M;
    club.fin.balance = 200 * M;
    for (const p of squadOf(s.g, club)) p.nation = club.nation;
    s.cb.wantAway = true;
    const offer = makeOffer(s.g, s.cb.id, Math.round(VALUE * 0.8));
    const before = sellerStance(s.g, s.cb, club, { offerId: offer.id })!;
    const u = deriveRng(s.g.meta.seed, 'offer', offer.id, 0).float();
    const reserve = reserveOf(before, u);
    advance(s.g, { maxDays: 1 });
    expect(offer.ask).toBe(before.opening);
    expect(offer.why).toEqual(reasonCodes(before));
    expect(offer.why!.map((i) => PRICE_REASONS[i])).toContain('wantsAway');
    const view = runQuery(s.g, 'offers').outgoing.find((o) => o.id === offer.id)!;
    expect(view.ask).toBe(before.opening);
    expect(view.why).toContain('wantsAway');
    // Görünüm alanları beyaz listede: kabul sınırına benzer alan yok.
    const ask = runQuery(s.g, 'player', { id: s.cb.id }).market!.price!;
    expect(Object.keys(ask).sort()).toEqual(['band', 'clause', 'notForSale', 'notes', 'parts', 'price', 'value']);
    // Sınırın tam değeri ve yuvarlanmış biçimleri görünümlerin hiçbirinde geçmez.
    const json = JSON.stringify([runQuery(s.g, 'offers'), runQuery(s.g, 'player', { id: s.cb.id })]);
    for (const n of [Math.round(reserve), Math.floor(reserve), Math.ceil(reserve), Math.round(reserve / 1000) * 1000]) {
      expect(json.includes(`:${n},`) || json.includes(`:${n}}`) || json.includes(`,${n},`)).toBe(false);
    }
  });
});
