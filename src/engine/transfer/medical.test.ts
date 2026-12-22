import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { wageBill } from '../finance/finance';
import { L } from '../finance/ledger';
import { H } from '../model/attrs';
import { stateProblems } from '../model/integrity';
import type { Club, DealTerms, GameState, Offer, Player } from '../model/state';
import { groupOf } from '../player/groups';
import { runQuery } from '../sim/queries';
import { newGame, play } from '../testkit';
import { squadOf } from '../world/lookup';
import { aiDeadlineBid } from './ai';
import { isInterested, standardTerms } from './contract';
import { cashDeal, installmentTotals } from './deal';
import { releasePlayer } from './market';
import { MEDICAL, medicalOf, medicalPasses } from './medical';
import { respondOffer } from './offers';
import { windowDaysLeft } from './readiness';
import { squadAverage } from './rivals';

const M = BALANCE.transfer.medical;
const USER = 8;
const CB = 1;

function clone(g: GameState): GameState {
  return JSON.parse(JSON.stringify(g)) as GameState;
}

const cache = new Map<number, GameState>();
/** Yaz döneminde `days` gün oynanmış kariyer (61. gün: dönemin son günü). */
function summer(days: number): GameState {
  let g = cache.get(days);
  if (!g) {
    g = newGame('saglik', USER);
    play(g, days);
    cache.set(days, g);
  }
  return clone(g);
}

/** Kullanıcının en iyi stoperi, onu alabilecek bir YZ kulübü ve o kulübün masadaki teklifi. */
function scene(g: GameState, terms?: (value: number) => DealTerms): { cb: Player; buyer: Club; offer: Offer } {
  const cb = squadOf(g, g.clubs[USER]!)
    .filter((p) => groupOf(p) === CB && p.loan === null && p.pre === null)
    .sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
  cb.injury = null;
  cb.hidden[H.injuryProne] = 5;
  const buyer = g.clubs.find((c) => c.id !== USER && isInterested(g, cb, c))!;
  buyer.fin.transferBudget = cb.value * 4;
  buyer.fin.balance = cb.value * 4;
  buyer.fin.wageBudget = wageBill(g, buyer) + 500_000;
  const offer: Offer = {
    id: g.transfers.nextOfferId++, kind: 'transfer', player: cb.id, from: buyer.id, to: USER, terms: (terms ?? cashDeal)(cb.value),
    counter: null, rounds: 0, contract: standardTerms(g, cb, buyer, 3), talks: null, rivals: [], day: g.today, status: 'pending',
  };
  g.transfers.offers.push(offer);
  return { cb, buyer, offer };
}

describe('sağlık kontrolü: sonuç sakatlıktan ve yatkınlıktan okunur', () => {
  it('sağlam oyuncu temiz; kısa sakatlık temiz, orta sakatlık şüpheli, uzun sakatlık kalır; yatkın ve yaşlı oyuncu şüpheli', () => {
    const g = summer(10);
    const p = squadOf(g, g.clubs[USER]!)[0]!;
    p.hidden[H.injuryProne] = 5;
    p.injury = null;
    expect(medicalOf(g, p)).toBe(MEDICAL.clean);
    p.injury = { kind: 0, until: g.today + M.doubtDays };
    expect(medicalOf(g, p)).toBe(MEDICAL.clean);
    p.injury = { kind: 0, until: g.today + M.doubtDays + 1 };
    expect(medicalOf(g, p)).toBe(MEDICAL.doubt);
    p.injury = { kind: 0, until: g.today + M.failDays + 1 };
    expect(medicalOf(g, p)).toBe(MEDICAL.fail);
    expect(medicalPasses(g, p)).toBe(false);
    p.injury = null;
    p.hidden[H.injuryProne] = M.proneFrom;
    p.birth = fromYmd(2026 - M.proneAge - 1, 1, 1);
    expect(ageOn(p.birth, g.today)).toBeGreaterThanOrEqual(M.proneAge);
    expect(medicalOf(g, p)).toBe(MEDICAL.doubt);
    // Aynı yatkınlık genç oyuncuda sorun sayılmaz.
    p.birth = fromYmd(2026 - 24, 1, 1);
    expect(medicalOf(g, p)).toBe(MEDICAL.clean);
  });

  it('şüpheli sonuçta kalan süre belirler: dönem ortasında ikinci muayeneye vakit var, son gün yok; dönem kapalıyken süre baskısı yok', () => {
    const mid = summer(40);
    const last = summer(61);
    const closed = summer(70);
    expect(windowDaysLeft(mid)).toBeGreaterThanOrEqual(M.secondOpinionDays);
    expect(windowDaysLeft(last)).toBe(1);
    expect(windowDaysLeft(closed)).toBe(-1);
    for (const [g, passes] of [[mid, true], [last, false], [closed, true]] as const) {
      const p = squadOf(g, g.clubs[USER]!)[0]!;
      p.hidden[H.injuryProne] = 5;
      p.injury = { kind: 0, until: g.today + M.doubtDays + 5 };
      expect(medicalOf(g, p)).toBe(MEDICAL.doubt);
      expect(medicalPasses(g, p)).toBe(passes);
    }
  });
});

describe('kayıtlı transfer: son gün as stopere gelen teklifte sağlık kontrolü ve kalan süre', () => {
  it('sağlam stoper son gün de satılır; para o gün kasaya ve satış kalemine girer', () => {
    const g = summer(61);
    const { cb, buyer, offer } = scene(g);
    expect(runQuery(g, 'offers').incoming.find((o) => o.id === offer.id)!.medical).toEqual({ result: 0, passes: true });
    const cash = g.clubs[USER]!.fin.balance;
    const sales = g.clubs[USER]!.fin.ledger[L.sales]!;
    respondOffer(g, offer.id, true);
    expect(cb.clubId).toBe(buyer.id);
    expect(g.clubs[USER]!.fin.balance).toBe(cash + offer.terms.fee);
    expect(g.clubs[USER]!.fin.ledger[L.sales]).toBe(sales + offer.terms.fee);
    expect(stateProblems(g)).toEqual([]);
  });

  it('hafif sakat stoper: dönem ortasında ikinci muayeneyle satılır; son gün alıcı çekilir, oyuncu kalır, para el değiştirmez', () => {
    const mid = summer(40);
    const a = scene(mid);
    a.cb.injury = { kind: 0, until: mid.today + M.doubtDays + 5 };
    expect(runQuery(mid, 'offers').incoming.find((o) => o.id === a.offer.id)!.medical).toEqual({ result: 1, passes: true });
    respondOffer(mid, a.offer.id, true);
    expect(a.cb.clubId).toBe(a.buyer.id);

    const last = summer(61);
    const b = scene(last);
    b.cb.injury = { kind: 0, until: last.today + M.doubtDays + 5 };
    expect(runQuery(last, 'offers').incoming.find((o) => o.id === b.offer.id)!.medical).toEqual({ result: 1, passes: false });
    const cash = last.clubs[USER]!.fin.balance;
    const theirs = b.buyer.fin.balance;
    respondOffer(last, b.offer.id, true);
    expect(b.cb.clubId).toBe(USER);
    expect(b.offer.status).toBe('withdrawn');
    expect(last.clubs[USER]!.fin.balance).toBe(cash);
    expect(b.buyer.fin.balance).toBe(theirs);
    const mail = last.inbox.find((i) => i.key === 'inbox.medicalNoTime')!;
    expect(mail.params).toMatchObject({ player: `${b.cb.first} ${b.cb.last}`, club: b.buyer.name });
    expect(stateProblems(last)).toEqual([]);
  });

  it('uzun süreli sakat oyuncu muayeneden geçemez: dönem ortasında da alıcı çekilir', () => {
    const g = summer(40);
    const { cb, offer } = scene(g);
    cb.injury = { kind: 0, until: g.today + M.failDays + 10 };
    expect(runQuery(g, 'offers').incoming.find((o) => o.id === offer.id)!.medical).toEqual({ result: 2, passes: false });
    respondOffer(g, offer.id, true);
    expect(cb.clubId).toBe(USER);
    expect(offer.status).toBe('withdrawn');
    expect(g.inbox.some((i) => i.key === 'inbox.medicalFailed')).toBe(true);
  });

  it('son günlerde YZ kulübü muayenesi temiz çıkmayacak oyuncuya teklif yapmaz', () => {
    // Sahne (readiness.test.ts ile aynı kuruluş): stoper eksiği olan, parası yeten ve oyuncunun gitmeye razı olduğu kulüp.
    const build = (): { g: GameState; cb: Player; buyer: Club } => {
      const g = summer(60);
      const cb = squadOf(g, g.clubs[USER]!)
        .filter((p) => groupOf(p) === CB && p.loan === null && p.pre === null)
        .sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
      cb.injury = null;
      cb.hidden[H.injuryProne] = 5;
      const interested = (): Club[] => g.clubs.filter((c) => c.id !== USER && isInterested(g, cb, c) && squadOf(g, c).length > BALANCE.transfer.squadMin);
      // Sahne paketin o günkü güçlerine bağlı kalmasın: stoper, kendisini isteyebilecek kulüplerin düzeyinin altındaysa dünyadaki
      // en yakın üst stoperin özelliklerini alır (readiness.test.ts ile aynı).
      const level = Math.min(...interested().map((c) => squadAverage(squadOf(g, c)))) - 2;
      if (cb.ca < level) {
        const model = g.players.filter((p) => groupOf(p) === CB && p.ca >= level).sort((a, b) => a.ca - b.ca || a.id - b.id)[0]!;
        Object.assign(cb, { attrs: [...model.attrs], pos: [...model.pos], ca: model.ca, pa: Math.max(cb.pa, model.ca) });
      }
      // Alıcı: oyuncunun gitmeye razı olduğu, kadro ortalaması stoperin gücüne en yakın (en düşük) kulüp. YZ'nin son gün
      // kuralı mevkideki eksikte kadro ortalamasının 2 altına kadar oyuncuya bakar (`aiDeadlineBid`); V4'te bu tohumda
      // ortalaması stoperin gücünün altında kalan ilgili kulüp kalmadığı için kulüp sabit eşikle değil sıralamayla seçilir.
      const buyer = interested()
        .sort((a, b) => squadAverage(squadOf(g, a)) - squadAverage(squadOf(g, b)) || a.id - b.id)[0]!;
      expect(squadAverage(squadOf(g, buyer)) - 2).toBeLessThanOrEqual(cb.ca);
      buyer.fin.transferBudget = cb.value * 3;
      buyer.fin.balance = cb.value * 3;
      buyer.fin.wageBudget = wageBill(g, buyer) + 500_000;
      for (const p of squadOf(g, buyer)) p.nation = buyer.nation;
      const theirs = squadOf(g, buyer).filter((p) => groupOf(p) === CB).sort((a, b) => b.ca - a.ca);
      while (theirs.length > 2) releasePlayer(g, theirs.pop()!);
      // Masada bekleyen başka teklif olmasın (iki bekleyen teklif varken yenisi gelmez).
      g.transfers.offers = [];
      return { g, cb, buyer };
    };
    const healthy = build();
    expect(aiDeadlineBid(healthy.g, deriveRng('saglik', 'teklif'), healthy.buyer)).toBe(true);
    expect(healthy.g.transfers.offers[healthy.g.transfers.offers.length - 1]).toMatchObject({ player: healthy.cb.id, from: healthy.buyer.id });

    const hurt = build();
    hurt.cb.injury = { kind: 0, until: hurt.g.today + M.failDays + 5 };
    aiDeadlineBid(hurt.g, deriveRng('saglik', 'teklif'), hurt.buyer);
    expect(hurt.g.transfers.offers.some((o) => o.player === hurt.cb.id)).toBe(false);

    // Son gün (ikinci muayeneye vakit yok): şüpheli oyuncuya da teklif gelmez.
    const doubt = build();
    play(doubt.g, 1);
    expect(windowDaysLeft(doubt.g)).toBe(1);
    doubt.cb.injury = { kind: 0, until: doubt.g.today + M.doubtDays + 5 };
    doubt.g.transfers.offers = doubt.g.transfers.offers.filter((o) => o.player !== doubt.cb.id);
    aiDeadlineBid(doubt.g, deriveRng('saglik', 'teklif'), doubt.buyer);
    expect(doubt.g.transfers.offers.some((o) => o.player === doubt.cb.id)).toBe(false);
  });
});

describe('aynı oyuncu iki kez satılmaz; gelir ve yükümlülük doğru günde işlenir', () => {
  it('iki kulübün teklifi masadayken biri kabul edilince öbürü kapanır: ikinci kabul reddedilir, para bir kez gelir', () => {
    const g = summer(40);
    const { cb, buyer, offer } = scene(g);
    const second = g.clubs.find((c) => c.id !== USER && c.id !== buyer.id && isInterested(g, cb, c))!;
    second.fin.transferBudget = cb.value * 4;
    second.fin.balance = cb.value * 4;
    const other: Offer = { ...offer, id: g.transfers.nextOfferId++, from: second.id, terms: cashDeal(cb.value * 2), contract: standardTerms(g, cb, second, 3) };
    g.transfers.offers.push(other);
    const cash = g.clubs[USER]!.fin.balance;
    const theirs = second.fin.balance;
    respondOffer(g, offer.id, true);
    expect(cb.clubId).toBe(buyer.id);
    expect(other.status).not.toBe('pending');
    expect(() => respondOffer(g, other.id, true)).toThrow();
    expect(cb.clubId).toBe(buyer.id);
    expect(g.clubs[USER]!.fin.balance).toBe(cash + offer.terms.fee);
    expect(second.fin.balance).toBe(theirs);
    expect(g.transfers.history.filter((t) => t.player === cb.id && t.kind === 'transfer')).toHaveLength(1);
    expect(stateProblems(g)).toEqual([]);
  });

  it('taksitli satış: peşinat imza günü, taksitler her ay başında gelir; alacak ve alıcının borcu ekranda aynı tutardır', () => {
    const g = summer(40);
    const { cb, buyer, offer } = scene(g, (value) => ({ ...cashDeal(Math.round(value * 0.6)), later: Math.round(value * 0.6), months: 12, bonus: 100_000, sellOn: 10 }));
    const club = g.clubs[USER]!;
    const cash = club.fin.balance;
    const sales = club.fin.ledger[L.sales]!;
    respondOffer(g, offer.id, true);
    // İmza günü: yalnızca peşinat.
    expect(club.fin.balance).toBe(cash + offer.terms.fee);
    expect(club.fin.ledger[L.sales]).toBe(sales + offer.terms.fee);
    const inst = g.transfers.installments.find((i) => i.from === buyer.id && i.to === USER)!;
    expect(inst).toMatchObject({ left: 12, amount: Math.round(offer.terms.later / 12) });
    expect(installmentTotals(g, USER).due).toBe(inst.amount * 12);
    expect(installmentTotals(g, buyer.id).owed).toBeGreaterThanOrEqual(inst.amount * 12);
    expect(runQuery(g, 'finance').installmentsDue).toBe(inst.amount * 12);
    // Gerçekleşen işlem kaydı kalemleri ayrı tutar: toplam bedel, peşinat, taksit; koşullu bonus ve satış payı toplamın dışındadır.
    const total = offer.terms.fee + offer.terms.later;
    expect(cb.deals[cb.deals.length - 1]).toMatchObject({ kind: 'transfer', fee: total, later: offer.terms.later, months: 12, bonus: 100_000, sellOn: 10 });
    const shown = runQuery(g, 'player', { id: cb.id });
    expect(shown.deals[0]).toMatchObject({ fee: total, upfront: offer.terms.fee, later: offer.terms.later, months: 12, bonus: 100_000, sellOn: 10 });
    // Piyasa tahmini (ve aralığı) ile istenen bedel ayrı alanlardadır; ödenen bedel bunların hiçbirini değiştirmez.
    expect(shown.deals[0]!.value).toBeGreaterThan(0);
    expect(shown.valueLo).toBeLessThanOrEqual(shown.value);
    expect(shown.valueHi).toBeGreaterThanOrEqual(shown.value);
    expect(shown.market!.price).not.toBeNull();
    // Ay başına kadar yeni satış geliri yazılmaz; ay başında bir taksit yazılır.
    const before = club.fin.ledger[L.sales]!;
    while (g.transfers.installments.find((i) => i.from === buyer.id && i.to === USER)!.left === 12) play(g, 1);
    expect(g.today).toBe(fromYmd(2026, 9, 1));
    expect(club.fin.ledger[L.sales]! - before).toBe(inst.amount);
    expect(runQuery(g, 'finance').installmentsDue).toBe(inst.amount * 11);
  });
});
