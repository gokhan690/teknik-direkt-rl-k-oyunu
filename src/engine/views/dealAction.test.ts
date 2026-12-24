import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { EngineError } from '../model/errors';
import { EXTERNAL_OWNER, type Club, type GameState, type Player } from '../model/state';
import { newGame } from '../testkit';
import { cashDeal } from '../transfer/deal';
import { foreignLimit, releasePlayer, startLoan } from '../transfer/market';
import { loanRefused, makeOffer, openRenewal, resolveOffers, setListed, simpleTerms, type OfferInput } from '../transfer/offers';
import { nextWindowDay, planMove } from '../transfer/planned';
import { squadOf } from '../world/lookup';
import { demoteUserToReserve, promoteUserReserve } from '../youth/reserve';
import { dateView } from './common';
import { playerPageView, playerView } from './squad';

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

  it('dönem kapalı: bonservis açık ve katılma günü yazılır; kiralama kapalı; satılık olmayanda düğme kapalı', () => {
    const g = scene();
    g.transfers.window = 0;
    const seen = { open: 0, windowClosed: 0, notForSale: 0 };
    const kept: Player[] = [];
    for (const p of [...g.players]) {
      if (p.clubId === null || p.clubId === g.user.clubId || p.loan || p.pre) continue;
      const view = playerView(g, p.id);
      const { action, blocks, join } = view.deal;
      const day = nextWindowDay(g);
      expect(join).toEqual({ date: dateView(day) });
      expect(tryOffer(g, p, { kind: 'loan', terms: { share: 100 } })).toBe('windowClosed');
      expect(tryOffer(g, p, { terms: { fee: 0 } })).toBe('');
      expect(action).toBe('offer');
      if (!view.market!.price?.notForSale) {
        expect(blocks).toEqual([]);
        seen.open++;
        continue;
      }
      // Satılık değil: kiralama yolu dönem açılınca açılacaksa neden dönemdir, o da yoksa oyuncu hiç alınamaz.
      const never = loanRefused(g, p, g.clubs[p.clubId]!, club(g));
      expect(blocks).toEqual([never ? 'notForSale' : 'windowClosed']);
      seen[never ? 'notForSale' : 'windowClosed']++;
      if (never) kept.push(p);
    }
    expect(seen.open).toBeGreaterThan(300);
    expect(seen.notForSale).toBeGreaterThan(0);
    // Satmadığı oyuncuyu kiralık listesine koyan kulüp: kiralama ancak dönem açılınca konuşulur.
    for (const p of kept) p.forLoan = true;
    const lent = kept.filter((p) => playerView(g, p.id).market!.price?.notForSale && !loanRefused(g, p, g.clubs[p.clubId!]!, club(g)));
    expect(lent.length).toBeGreaterThan(0);
    for (const p of lent) expect(deal(g, p).blocks).toEqual(['windowClosed']);
    // Dönem açıkken katılma günü yazılmaz; kendi ve serbest oyuncuda da söz konusu değildir.
    g.transfers.window = 1;
    expect(deal(g, rival(g)).join).toBeNull();
    g.transfers.window = 0;
    expect(deal(g, squadOf(g, club(g))[0]!).join).toBeNull();
  });

  it('kapalı dönem anlaşmaları kapatılırsa (tek anahtar) düğme nedeniyle kapanır, katılma günü yazılmaz; komut da aynı nedeni verir', () => {
    const g = scene();
    g.transfers.window = 0;
    const p = rival(g);
    expect(deal(g, p)).toMatchObject({ action: 'offer', blocks: [] });
    expect(deal(g, p).join).not.toBeNull();
    const T = BALANCE.transfer as unknown as { closedWindowDeals: boolean };
    T.closedWindowDeals = false;
    try {
      let seen = 0;
      for (const q of g.players) {
        if (q.clubId === null || q.clubId === g.user.clubId || q.loan) continue;
        const view = deal(g, q);
        expect(view.action).toBe('offer');
        expect(view.blocks).toContain('dealsClosed');
        expect(view.blocks).not.toContain('windowClosed');
        expect(view.join).toBeNull();
        if (seen++ < 40) expect(tryOffer(g, q, { terms: { fee: q.value * 3 } })).toBe('windowClosed');
      }
      expect(seen).toBeGreaterThan(300);
      // Dönem açılınca anahtarın bir etkisi yoktur.
      g.transfers.window = 1;
      expect(deal(g, p).blocks).toEqual([]);
    } finally {
      T.closedWindowDeals = true;
    }
  });

  it('yabancı sınırı, bekleme süresi ve kiralık: düğme kapalı, neden yazılır', () => {
    const g = scene();
    const p = rival(g);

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

  it('yabancı sınırı doluyken kiraya verilen yabancı yer açmaz; rezerve inen açar (ekrandaki "Yer aç" açıklaması)', () => {
    const g = scene();
    const p = rival(g);
    const abroad = g.nations.find((n) => n.id !== club(g).nation)!.id;
    const mates = squadOf(g, club(g)).filter((x) => !x.loan).slice(0, foreignLimit(g, club(g)));
    p.nation = abroad;
    for (const mate of mates) mate.nation = abroad;
    const third = g.clubs.find((c) => c.id !== p.clubId && c.id !== g.user.clubId)!;
    for (const mate of mates.slice(0, 2)) startLoan(g, mate, third, { ...cashDeal(0), share: 100 });
    expect(deal(g, p).blocks).toEqual(['foreignFull']);
    expect(tryOffer(g, p, {})).toBe('foreignLimit');
    demoteUserToReserve(g, mates[2]!.id);
    expect(deal(g, p).blocks).toEqual([]);
    expect(tryOffer(g, p, {})).toBe('');
  });

  it('serbest oyuncu: dönem kapalıyken de sözleşme önerilir', () => {
    const g = scene();
    const p = rival(g);
    releasePlayer(g, p);
    // Bir süredir kulüpsüz: her kulübe açık (yeni serbest kalan oyuncu kulübü beğenmeyebilir, `refusesClub`).
    p.joined = g.today - 210;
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
    expect(deal(g, p)).toEqual({ action: 'renew', blocks: [], pre: null, incoming: [], settled: null, join: null });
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

  it('bütün oyuncularda, dönem kapalıyken: çubuk açıksa bonservis ya da sözleşme kabul edilir, kapalıysa kiralama da reddedilir', () => {
    const g = scene('cubuk-tarama');
    g.transfers.window = 0;
    let open = 0;
    for (const p of [...g.players]) {
      const { action, blocks } = deal(g, p);
      if (action !== 'offer' && action !== 'contract') continue;
      // Satıcının kararına bağlı nedenler (satılık değil) teklifi değil sonucu kapatır; kiralama kapalı dönemde hep reddedilir.
      const hard = blocks.filter((b) => b !== 'notForSale' && b !== 'windowClosed');
      const reason = tryOffer(g, p, action === 'offer' ? { terms: { fee: 0 } } : {});
      expect(reason === '', `${p.id} ${action} ${blocks.join()} ${reason}`).toBe(hard.length === 0);
      if (action === 'offer') expect(tryOffer(g, p, { kind: 'loan', terms: { share: 100 } })).not.toBe('');
      if (blocks.length === 0) open++;
    }
    expect(open).toBeGreaterThan(300);
  });
});

describe('oyuncu ekranı: oyuncu gitmişse', () => {
  it('rezerve inen oyuncu hata değil "rezervde" yanıtı verir; hiç olmayan kimlik "yok" yanıtı verir', () => {
    const g = newGame('gitti');
    const p = squadOf(g, club(g)).find((x) => !x.loan)!;
    expect(playerPageView(g, p.id)).toEqual({ view: playerView(g, p.id), inReserve: false });
    demoteUserToReserve(g, p.id);
    expect(playerPageView(g, p.id)).toEqual({ view: null, inReserve: true });
    expect(playerPageView(g, 9_999_999)).toEqual({ view: null, inReserve: false });
    const id = promoteUserReserve(g, p.id);
    expect(playerPageView(g, id).view?.id).toBe(id);
  });
});
