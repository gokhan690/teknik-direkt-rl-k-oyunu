import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { EngineError } from '../model/errors';
import { EXTERNAL_OWNER, type Club, type GameState, type Player } from '../model/state';
import { newGame } from '../testkit';
import { cashDeal } from '../transfer/deal';
import { foreignLimit, releasePlayer, startLoan } from '../transfer/market';
import { loanRefused, makeOffer, openRenewal, resolveOffers, setListed, simpleTerms, type OfferInput } from '../transfer/offers';
import { planMove } from '../transfer/planned';
import { squadOf } from '../world/lookup';
import { playerView } from './squad';

/** Oyuncu ekranının işlem çubuğu (`PlayerView.deal`): işlem ve engel nedenleri komutların kurallarıyla aynı sonucu verir. */

const reasonOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof EngineError) return String(e.params.reason);
    throw e;
  }
  return '';
};

/** Yaz dönemi açık, kullanıcının yabancı kontenjanı boş, bütçesi bol. */
function scene(seed = 'cubuk'): GameState {
  const g = newGame(seed);
  const club = g.clubs[g.user.clubId]!;
  for (const p of squadOf(g, club)) p.nation = club.nation;
  club.fin.transferBudget = 500_000_000;
  g.transfers.window = 1;
  return g;
}
const club = (g: GameState) => g.clubs[g.user.clubId]!;
const deal = (g: GameState, p: Player) => playerView(g, p.id).deal;
/** Başka kulübün satılık, kiralıkta ve planlı geçişte olmayan oyuncusu. */
const rival = (g: GameState): Player =>
  g.players.find((p) => p.clubId !== null && p.clubId !== g.user.clubId && !p.loan && !p.pre && playerView(g, p.id).market!.price?.notForSale === null && deal(g, p).blocks.length === 0)!;
/** Teklifi dener ve izini siler: motorun verdiği ret nedeni ('' = kabul). */
function tryOffer(g: GameState, p: Player, input: OfferInput): string {
  const reason = reasonOf(() => makeOffer(g, p.id, input));
  if (reason === '') g.transfers.offers.pop();
  return reason;
}

describe('oyuncu ekranının işlem çubuğu', () => {
  it('başka kulübün oyuncusu: teklif; açık teklif varken teklifi gör', () => {
    const g = scene();
    const p = rival(g);
    expect(deal(g, p)).toMatchObject({ action: 'offer', blocks: [], incoming: [] });
    makeOffer(g, p.id, { terms: { fee: 1000 } });
    expect(deal(g, p)).toMatchObject({ action: 'view', blocks: [] });
  });

  it('dönem kapalı, yabancı sınırı, bekleme süresi ve kiralık: düğme kapalı, neden yazılır', () => {
    const g = scene();
    const p = rival(g);
    g.transfers.window = 0;
    // Dönem kapalıyken fiyat modeli sıradaki dönemi (kış) sayar; yıldız o dönemde satılık olmayabilir: ilk neden yine dönemdir.
    expect(deal(g, p).blocks[0]).toBe('windowClosed');
    expect(tryOffer(g, p, { kind: 'loan', terms: { share: 100 } })).toBe('windowClosed');
    g.transfers.window = 1;

    // Masadan kalkan oyuncu: süre dolunca yeniden açılır.
    const offer = makeOffer(g, p.id, { terms: { fee: 1000 } });
    Object.assign(offer, { status: 'rejected', talks: { patience: 0, ask: simpleTerms(1, 1), rounds: 1 } });
    expect(deal(g, p).blocks).toEqual(['cooldown']);
    expect(tryOffer(g, p, {})).toBe('cooldown');
    offer.day = g.today - BALANCE.contract.cooldownDays;
    expect(deal(g, p).blocks).toEqual([]);

    // Kontenjan yabancılarla dolar.
    const limit = foreignLimit(g, club(g));
    if (limit === 0) throw new Error('sahne kurulamadı: ligde yabancı sınırı yok');
    const abroad = g.nations.find((n) => n.id !== club(g).nation)!.id;
    p.nation = abroad;
    for (const mate of squadOf(g, club(g)).slice(0, limit)) mate.nation = abroad;
    expect(deal(g, p).blocks).toEqual(['foreignFull']);
    expect(tryOffer(g, p, {})).toBe('foreignLimit');
    p.nation = club(g).nation;

    const third = g.clubs.find((c) => c.id !== p.clubId && c.id !== g.user.clubId)!;
    startLoan(g, p, third, { ...cashDeal(0), share: 100 });
    expect(deal(g, p).blocks).toEqual(['onLoan']);
    expect(tryOffer(g, p, {})).toBe('onLoan');
  });

  it('serbest oyuncu: dönem kapalıyken de sözleşme önerilir', () => {
    const g = scene();
    const p = rival(g);
    releasePlayer(g, p);
    g.transfers.window = 0;
    expect(deal(g, p)).toMatchObject({ action: 'contract', blocks: [], pre: null });
    expect(tryOffer(g, p, {})).toBe('');
  });

  it('planlı geçiş: başkasına gidiyorsa kapalı, bize geliyorsa anlaşma görülür', () => {
    const g = scene();
    const p = rival(g);
    const third = g.clubs.find((c) => c.id !== p.clubId && c.id !== g.user.clubId)!;
    const plan = (to: Club) => planMove(g, { player: p, to, kind: 'transfer', join: g.today + 60, deal: cashDeal(0), terms: null, origin: 0 });
    plan(third);
    expect(deal(g, p).blocks).toEqual(['planned']);
    expect(tryOffer(g, p, {})).toBe('planned');
    plan(club(g));
    expect(deal(g, p)).toMatchObject({ action: 'view', blocks: [] });
  });

  it('kendi oyuncusu: yenileme ve gelen teklifler; ön anlaşma imzaladıysa yenileme kapalı', () => {
    const g = scene();
    const p = squadOf(g, club(g)).find((x) => !x.loan)!;
    expect(deal(g, p)).toEqual({ action: 'renew', blocks: [], pre: null, incoming: [] });
    g.transfers.offers.push({
      id: 900, kind: 'transfer', player: p.id, from: g.clubs.find((c) => c.id !== g.user.clubId)!.id, to: g.user.clubId, terms: cashDeal(1000), counter: null, rounds: 0, contract: null,
      talks: null, rivals: [], day: g.today, status: 'pending',
    });
    expect(deal(g, p).incoming).toEqual([900]);
    p.pre = { club: g.clubs.find((c) => c.id !== g.user.clubId)!.id, terms: simpleTerms(1000, 2) } as Player['pre'];
    expect(deal(g, p).blocks).toEqual(['preSigned']);
    expect(reasonOf(() => openRenewal(g, p.id))).toBe('preSigned');
  });

  it('kiradaki kendi oyuncusu: hiçbir işlem yapılamaz', () => {
    const g = scene();
    const p = squadOf(g, club(g)).find((x) => !x.loan)!;
    startLoan(g, p, g.clubs.find((c) => c.id !== g.user.clubId)!, { ...cashDeal(0), share: 100 });
    expect(deal(g, p)).toMatchObject({ action: 'renew', blocks: ['loanedOut'] });
    expect(reasonOf(() => setListed(g, p.id, true))).not.toBe('');
    expect(reasonOf(() => openRenewal(g, p.id))).not.toBe('');
  });

  it('kiraladığımız oyuncu: opsiyon yoksa, bütçe yetmezse ve kullanılabiliyorsa', () => {
    const g = scene();
    const p = rival(g);
    startLoan(g, p, club(g), { ...cashDeal(0), share: 100 });
    expect(deal(g, p)).toMatchObject({ action: 'option', blocks: ['noOption'] });
    expect(tryOffer(g, p, {})).toBe('ownPlayer');
    p.loan!.option = 5_000_000;
    expect(deal(g, p)).toMatchObject({ action: 'option', blocks: [] });
    expect(tryOffer(g, p, {})).toBe('');
    club(g).fin.transferBudget = 1;
    expect(deal(g, p).blocks).toEqual(['budget']);
    expect(tryOffer(g, p, {})).toBe('budget');
    // Sahibi dünyada olmayan kiralıkta da kural aynıdır.
    p.loan!.from = EXTERNAL_OWNER;
    p.loan!.option = 0;
    expect(deal(g, p)).toMatchObject({ action: 'option', blocks: ['noOption'] });
  });

  it('satılık değil: yalnız kiralama yolu da kapalıysa düğme kapanır ve kiralama teklifi gerçekten reddedilir', () => {
    const g = scene('cubuk-satis');
    let shut = 0;
    let loanOnly = 0;
    for (const p of [...g.players]) {
      if (p.clubId === null || p.clubId === g.user.clubId || p.loan) continue;
      const view = playerView(g, p.id);
      if (!view.market!.price?.notForSale) {
        expect(view.deal.blocks).not.toContain('notForSale');
        continue;
      }
      const refused = loanRefused(g, p, g.clubs[p.clubId]!, club(g));
      expect(view.deal.blocks.includes('notForSale')).toBe(refused);
      if (!refused) {
        loanOnly++;
        continue;
      }
      if (shut++ >= 5) continue;
      const offer = makeOffer(g, p.id, { kind: 'loan', terms: { share: 100 } });
      offer.day = g.today - 1;
      resolveOffers(g);
      expect(offer.status).toBe('rejected');
    }
    expect(shut).toBeGreaterThan(0);
    expect(shut + loanOnly).toBeGreaterThan(1);
  });

  it('bütün oyuncularda: çubuk açıksa motor işlemi kabul eder, kapalıysa reddeder', () => {
    const g = scene('cubuk-tarama');
    const seen: Record<string, number> = {};
    for (const p of [...g.players]) {
      const { action, blocks } = deal(g, p);
      if (action === 'renew' || action === 'view') continue;
      const hard = blocks.filter((b) => b !== 'notForSale');
      const reason = tryOffer(g, p, action === 'offer' ? { terms: { fee: 0 } } : {});
      seen[action] = (seen[action] ?? 0) + 1;
      expect(reason === '', `${p.id} ${action} ${blocks.join()} ${reason}`).toBe(hard.length === 0);
    }
    expect(seen.offer).toBeGreaterThan(300);
    expect(seen.contract).toBeGreaterThan(0);
  });
});
