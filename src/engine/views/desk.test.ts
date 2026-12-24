import { describe, expect, it } from 'vitest';
import { fromYmd, toYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import type { DealTerms, GameState, Player } from '../model/state';
import { runQuery } from '../sim/queries';
import { newGame } from '../testkit';
import { termsCost } from '../transfer/contractCost';
import { openingAskEstimate } from '../transfer/contract';
import { budgetCost, cashDeal, payInstallments, settleDeal } from '../transfer/deal';
import { makeOffer } from '../transfer/offers';
import { isExternalLoan } from '../transfer/owner';
import { planMove } from '../transfer/planned';
import { PRICE_REASONS, reasonCodes, reserveOf, sellerStance } from '../transfer/pricing';
import { deskCalendar, DESK_REASONS } from './desk';

const M = 1_000_000;

let cached: GameState | null = null;
function game(): GameState {
  cached ??= newGame('transfer-masasi', 0);
  const g = JSON.parse(JSON.stringify(cached)) as GameState;
  const club = g.clubs[g.user.clubId]!;
  club.fin.transferBudget = 80 * M;
  club.fin.balance = 120 * M;
  g.transfers.offers = [];
  g.transfers.moves = [];
  return g;
}

/** Satıcısı dünyada olan, kiralık olmayan, satılık başka kulüp oyuncusu. */
function target(g: GameState, skip = 0): Player {
  let seen = 0;
  for (const p of g.players) {
    if (p.clubId === null || p.clubId === g.user.clubId || p.loan !== null || isExternalLoan(p) || p.contract === null) continue;
    if (sellerStance(g, p, g.clubs[g.user.clubId]!)?.refuse !== null) continue;
    if (seen++ === skip) return p;
  }
  throw new Error('uygun oyuncu yok');
}

const pkg = (patch: Partial<DealTerms>): DealTerms => ({ ...cashDeal(0), ...patch });

describe('transfer masası: değer, talep ve gerekçeler', () => {
  it('açılış talebi ve gerekçeler satıcının tutumundan; en çok üç gerekçe, giden teklif kartıyla aynı sıra', () => {
    const g = game();
    let checked = 0;
    for (let i = 0; i < 40; i++) {
      const p = target(g, i);
      const view = runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: 5 * M }) })!;
      const stance = sellerStance(g, p, g.clubs[g.user.clubId]!)!;
      expect(view.ask).toBe(stance.opening);
      expect(view.value).toBe(p.value);
      expect(view.band[0]).toBeLessThanOrEqual(p.value);
      expect(view.band[1]).toBeGreaterThanOrEqual(p.value);
      expect(view.reasons.length).toBeLessThanOrEqual(DESK_REASONS);
      expect(view.reasons).toEqual(reasonCodes(stance).map((k) => PRICE_REASONS[k]).slice(0, DESK_REASONS));
      checked++;
    }
    expect(checked).toBe(40);
  });

  it('serbest oyuncu, kendi oyuncumuz ve geçersiz paket için masa yoktur', () => {
    const g = game();
    const free = g.players.find((p) => p.clubId === null);
    if (free) expect(runQuery(g, 'desk', { player: free.id, terms: pkg({ fee: M }) })).toBeNull();
    const own = g.players.find((p) => p.clubId === g.user.clubId)!;
    expect(runQuery(g, 'desk', { player: own.id, terms: pkg({ fee: M }) })).toBeNull();
    const p = target(g);
    expect(runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: M, later: 2 * M, months: 0 }) })).toBeNull();
    expect(runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: -1 }) })).toBeNull();
    expect(runQuery(g, 'desk', {} as never)).toBeNull();
  });
});

describe('transfer masası: ödeme takvimi', () => {
  it('takvim satırlarının toplamı paketin toplamıdır; taksitler imzadan sonraki ay başlarında', () => {
    const g = game();
    const p = target(g);
    // Bölünmeyen taksit: 12 aya 10.000.007 → artık ilk aylara dağılır.
    const terms = pkg({ fee: 7 * M, later: 10 * M + 7, months: 12, bonus: 2 * M, sellOn: 10 });
    const view = runQuery(g, 'desk', { player: p.id, terms })!;
    const sure = view.calendar.filter((r) => !r.conditional);
    expect(sure.reduce((s, r) => s + r.amount, 0)).toBe(view.package.total);
    expect(view.package.total).toBe(terms.fee + terms.later);
    expect(view.calendar.reduce((s, r) => s + r.amount, 0)).toBe(terms.fee + terms.later + terms.bonus);
    expect(view.calendar[0]).toMatchObject({ kind: 'down', amount: 7 * M, conditional: false });
    expect(view.package.dueNow).toBe(7 * M);
    const inst = view.calendar.filter((r) => r.kind === 'installment');
    expect(inst.length).toBeGreaterThan(0);
    expect(inst.length).toBeLessThanOrEqual(12);
    let last = view.package.dueDate.dayNumber;
    for (const r of inst) {
      expect(r.date!.day).toBe(1);
      expect(r.date!.dayNumber).toBeGreaterThan(last);
      last = r.date!.dayNumber;
    }
    const bonus = view.calendar.at(-1)!;
    expect(bonus).toMatchObject({ kind: 'bonus', conditional: true, date: null, amount: 2 * M });
    expect(bonus.apps).toBeGreaterThan(0);
    expect(view.package.sellOn).toBe(10);
  });

  it('takvim, anlaşma gerçekleşince motorun ay ay ödediği taksitlerle birebir aynı', () => {
    for (const [later, months] of [[5 * M + 5, 6], [10 * M + 7, 12], [12 * M, 24], [7, 12]] as const) {
      const g = game();
      const p = target(g);
      const terms = pkg({ fee: 3 * M, later, months });
      const plan = deskCalendar(terms, g.today).filter((r) => r.kind === 'installment').map((r) => r.amount);
      settleDeal(g, p, g.user.clubId, p.clubId!, terms);
      const paid: number[] = [];
      for (let m = 0; m < 30; m++) {
        const mine = () => g.transfers.installments.filter((x) => x.player === p.id && x.from === g.user.clubId);
        if (mine().length === 0) break;
        const sum = mine().reduce((s, x) => s + x.amount, 0);
        payInstallments(g);
        paid.push(sum);
      }
      expect(plan).toEqual(paid);
      expect(plan.reduce((s, x) => s + x, 0)).toBe(later);
    }
  });

  it('dönem kapalıyken imza günü bir sonraki dönemin ilk günüdür (planlı geçiş)', () => {
    const g = game();
    g.transfers.window = 0;
    g.today = fromYmd(g.season, 10, 15);
    const p = target(g);
    const view = runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: M, later: 2 * M, months: 6 }) })!;
    expect(view.package.planned).toBe(true);
    const d = toYmd(view.package.dueDate.dayNumber);
    expect(d.day).toBe(1);
    expect(d.month).toBe(1);
    expect(d.year).toBe(g.season + 1);
    expect(view.calendar[0]!.date!.dayNumber).toBe(view.package.dueDate.dayNumber);
  });
});

describe('transfer masası: bütçe ve maliyet', () => {
  it('kalan bütçe paketin bütçe yüküyle değişir; planlı alım ve diğer açık teklifler ayrı gösterilir', () => {
    const g = game();
    const club = g.clubs[g.user.clubId]!;
    const p = target(g, 0);
    const a = runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: 10 * M }) })!;
    expect(a.budget.now).toBe(club.fin.transferBudget);
    expect(a.budget.use).toBe(budgetCost(pkg({ fee: 10 * M })));
    expect(a.budget.left).toBe(club.fin.transferBudget - a.budget.use);
    const b = runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: 12 * M, later: 4 * M, months: 12 }) })!;
    expect(b.budget.use).toBe(budgetCost(pkg({ fee: 12 * M, later: 4 * M, months: 12 })));
    expect(a.budget.left - b.budget.left).toBe(b.budget.use - a.budget.use);
    expect(b.budget.fits).toBe(b.budget.use <= club.fin.transferBudget);

    // Planlı alım bütçeden bir kez ayrılır: masa onu ayrı satırda gösterir, bugünkü bütçede zaten düşülmüştür.
    const q = target(g, 1);
    const budgetBefore = club.fin.transferBudget;
    planMove(g, { player: q, to: club, kind: 'transfer', join: g.today + 30, deal: cashDeal(6 * M), terms: null, origin: 0, reserve: true });
    const c = runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: 10 * M }) })!;
    expect(c.budget.reserved).toBe(6 * M);
    expect(c.budget.now).toBe(budgetBefore - 6 * M);

    // Başka bir oyuncuya açık teklif ayrılmaz ama "hepsi gerçekleşirse" satırına girer.
    const r = target(g, 2);
    makeOffer(g, r.id, { terms: { fee: 4 * M } });
    const d = runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: 10 * M }) })!;
    expect(d.budget.otherOffers).toBe(4 * M);
    expect(d.budget.leftAll).toBe(d.budget.left - 4 * M);
  });

  it('maaş boşluğu ve yıllık maliyet teklif ekranıyla aynı hesaptan', () => {
    const g = game();
    const p = target(g);
    const club = g.clubs[g.user.clubId]!;
    const terms = pkg({ fee: 8 * M, later: 3 * M, months: 24 });
    const view = runQuery(g, 'desk', { player: p.id, terms })!;
    // Görüşme başlamadan masa açılış talebinin görünür tahminini gösterir (saklı kişilik ortalama, R1b-K1); maaş kuralı
    // ücretin değil haftalık yükün (prim ve menajer payı dahil) boşluğa sığmasına bakar (V4.1, B5.3).
    const ask = openingAskEstimate(g, p, club);
    expect(view.wage.weekly).toBe(ask.wage);
    expect(view.wage.fromOffer).toBe(false);
    const box = runQuery(g, 'contractCost', { player: p.id, terms: ask })!;
    expect(view.wage.room).toBe(box.wageRoom);
    expect(view.wage.load).toBe(box.weeklyLoad);
    expect(view.wage.left).toBe(box.wageRoom - box.weeklyLoad);
    expect(view.wage.fits).toBe(box.fits);
    const cost = termsCost(g, p, ask, { deal: terms });
    expect(view.cost).toEqual({ thisSeason: cost.thisSeason, annual: cost.annual, total: cost.total, contingent: cost.contingent });
  });
});

describe('transfer masası: gizli kabul sınırı sızmaz', () => {
  it('görünür durum aynı, gizli sınır çekilişi farklı: masa JSON olarak birebir aynı', () => {
    const a = game();
    const b = JSON.parse(JSON.stringify(a)) as GameState;
    // Gelecek teklifin kimliği (dolayısıyla adlandırılmış akıştan çekilen u) farklı; başka hiçbir görünür şey değişmez.
    b.transfers.nextOfferId = a.transfers.nextOfferId + 17;
    const p = target(a);
    const terms = pkg({ fee: 9 * M, later: 6 * M, months: 12, bonus: M, sellOn: 20 });
    const stance = sellerStance(a, p, a.clubs[a.user.clubId]!)!;
    const ra = reserveOf(stance, deriveRng(a.meta.seed, 'offer', a.transfers.nextOfferId, 0).float());
    const rb = reserveOf(stance, deriveRng(b.meta.seed, 'offer', b.transfers.nextOfferId, 0).float());
    expect(Math.round(ra)).not.toBe(Math.round(rb));
    const ja = JSON.stringify(runQuery(a, 'desk', { player: p.id, terms }));
    const jb = JSON.stringify(runQuery(b, 'desk', { player: p.id, terms }));
    expect(ja).toBe(jb);
    for (const r of [ra, rb]) {
      for (const n of [Math.round(r), Math.floor(r), Math.ceil(r), Math.round(r / 1000) * 1000]) {
        expect(ja.includes(`:${n},`) || ja.includes(`:${n}}`) || ja.includes(`,${n},`)).toBe(false);
      }
    }
  });

  it('var olan teklifte de: farklı teklif kimliği (farklı gizli sınır) aynı masayı verir; alanlar beyaz listede', () => {
    const a = game();
    const p = target(a);
    const b = JSON.parse(JSON.stringify(a)) as GameState;
    b.transfers.nextOfferId = a.transfers.nextOfferId + 5;
    const oa = makeOffer(a, p.id, { terms: { fee: 6 * M } });
    const ob = makeOffer(b, p.id, { terms: { fee: 6 * M } });
    expect(oa.id).not.toBe(ob.id);
    const terms = pkg({ fee: 7 * M });
    const va = runQuery(a, 'desk', { player: p.id, terms, offer: oa.id })!;
    const vb = runQuery(b, 'desk', { player: p.id, terms, offer: ob.id })!;
    expect(JSON.stringify(va)).toBe(JSON.stringify(vb));
    expect(Object.keys(va).sort()).toEqual(['ask', 'band', 'blocked', 'budget', 'calendar', 'clause', 'cost', 'notForSale', 'package', 'player', 'reasons', 'sellOnTable', 'value', 'wage']);
  });
});

describe('transfer masası: gönderme engeli (V4.1, B5.3)', () => {
  it('masa teklif kuralıyla aynı denetimi yapar: bütçeyi aşan paket ve açık teklif gönderilemez, düzenlenen teklif gönderilebilir', () => {
    const g = game();
    const p = target(g);
    const club = g.clubs[g.user.clubId]!;
    expect(runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: M }) })!.blocked).toBeNull();
    const over = runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: club.fin.transferBudget + M }) })!;
    expect(over.blocked).toBe('budget');
    expect(over.budget.fits).toBe(false);
    const offer = makeOffer(g, p.id, { terms: { fee: M } });
    expect(runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: 2 * M }) })!.blocked).toBe('offerExists');
    expect(runQuery(g, 'desk', { player: p.id, terms: pkg({ fee: 2 * M }), offer: offer.id })!.blocked).toBeNull();
  });
});
