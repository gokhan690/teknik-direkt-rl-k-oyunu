import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { xiStrength } from '../career/matchPlan';
import { deriveRng } from '../core/rng';
import { wageBill } from '../finance/finance';
import { stateProblems } from '../model/integrity';
import type { Club, GameState, Player } from '../model/state';
import { GROUP_TARGET, groupCounts, groupOf } from '../player/groups';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { autoPickUserLineup } from '../sim/userMatch';
import { newGame, play } from '../testkit';
import { squadOf } from '../world/lookup';
import { aiDeadlineBid } from './ai';
import { isInterested } from './contract';
import { askingPrice, releasePlayer } from './market';
import { squadAverage } from './rivals';
import { makeOffer, respondOffer } from './offers';
import { replacementReadiness, windowDaysLeft } from './readiness';
import { sellerStance } from './pricing';

const T = BALANCE.transfer;
const CB = 1;
const USER = 8;

function clone(g: GameState): GameState {
  return JSON.parse(JSON.stringify(g)) as GameState;
}

/** Kulübün en iyi 11'i dışındaki oyuncularını zayıflatır: as oyuncuların yedeği hazır değildir. */
function weakenBench(g: GameState, club: Club, factor = 0.7): void {
  const squad = squadOf(g, club);
  const starters = new Set<number>();
  for (const p of squad) if (replacementReadiness(g, club, p).starter) starters.add(p.id);
  for (const p of squad) if (!starters.has(p.id)) p.attrs = p.attrs.map((a) => Math.round(a * factor));
}

/** Serbest piyasadaki stoperleri zayıflatır: dönem dışında alınabilecek uygun stoper kalmaz. */
function emptyFreeMarket(g: GameState): void {
  for (const p of g.players) if (p.clubId === null && groupOf(p) === CB) p.attrs = p.attrs.map((a) => Math.round(a * 0.6));
}

/** Kulübün en iyi 11'indeki en iyi stoper. */
function topCentreBack(g: GameState, club: Club): Player {
  return squadOf(g, club)
    .filter((p) => groupOf(p) === CB && replacementReadiness(g, club, p).starter)
    .sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
}

let cached: GameState | null = null;
/** Yaz döneminin kapanmasına iki gün kala (son gün teklifleri dönemi). */
function deadlineGame(): GameState {
  if (!cached) {
    cached = newGame('songun', USER);
    play(cached, 60);
  }
  return clone(cached);
}

describe('yedek hazırlığı', () => {
  it('dönemin kapanmasına kalan gün takvimden okunur', () => {
    const g = newGame('songun', USER);
    expect(windowDaysLeft(g)).toBe(62);
    const late = deadlineGame();
    expect(windowDaysLeft(late)).toBe(2);
    play(late, 3);
    expect(late.transfers.window).toBe(0);
    expect(windowDaysLeft(late)).toBe(-1);
  });

  it('as oyuncunun yedeği zayıfsa "açıkta", 11 dışındaki oyuncu "hazır" sayılır', () => {
    const g = deadlineGame();
    const club = g.clubs[USER]!;
    const cb = topCentreBack(g, club);
    const before = replacementReadiness(g, club, cb);
    expect(before).toMatchObject({ starter: true, daysLeft: 2 });
    expect(before.cover).not.toBeNull();
    expect(before.loss).toBe(Math.max(0, Math.round(before.rating - before.coverRating)));
    weakenBench(g, club);
    // Serbest piyasada uygun bir stoper varken kulüp yalnızca "riskli" sayılır: dönem kapansa da onu alabilir.
    // Sahne dünyanın o günkü serbest piyasasına bağlı kalmasın: en iyi serbest stoper as stoper düzeyine getirilir.
    const freeCb = g.players.filter((p) => p.clubId === null && groupOf(p) === CB).sort((a, b) => b.ca - a.ca || a.id - b.id)[0]!;
    Object.assign(freeCb, { attrs: [...cb.attrs], pos: [...cb.pos], ca: cb.ca, nation: club.nation });
    const risky = replacementReadiness(g, club, cb);
    expect(risky.loss).toBeGreaterThan(T.exposedLoss);
    expect(risky.loss).toBeGreaterThan(before.loss);
    expect(risky.free).toBeGreaterThan(0);
    expect(risky).toMatchObject({ starter: true, level: 1, listed: 0 });
    emptyFreeMarket(g);
    const after = replacementReadiness(g, club, cb);
    expect(after).toMatchObject({ starter: true, level: 2, listed: 0, free: 0, loss: risky.loss });
    const reserve = squadOf(g, club).find((p) => !replacementReadiness(g, club, p).starter && !replacementReadiness(g, club, p).thin)!;
    expect(replacementReadiness(g, club, reserve)).toMatchObject({ starter: false, loss: 0, level: 0, cover: null });
  });
});

describe('kayıtlı transfer: son gün as stopere gelen teklif', () => {
  const interestedIn = (g: GameState, p: Player): Club[] => g.clubs.filter((c) => c.id !== USER && isInterested(g, p, c) && squadOf(g, c).length > T.squadMin);

  /** Stoper eksiği olan, kullanıcının stoperini isteyebilecek ve parası yeten bir YZ kulübü hazırlar. */
  function scene(): { g: GameState; cb: Player; buyer: Club } {
    const g = deadlineGame();
    const club = g.clubs[USER]!;
    weakenBench(g, club);
    // Sahne cezaya bağlı kalmasın: as stoper 60. günde cezalıysa ilk 11'e hiç girmez, satışı 11'i değiştirmez.
    for (const p of squadOf(g, club)) {
      p.susp = p.susp.map(() => 0);
      p.suspRed = p.suspRed.map(() => 0); // kırmızı kart payı cezanın parçasıdır: ceza silinince o da silinir
      p.injury = null; // sakatlığa da bağlı kalmasın: sakat as stoper de ilk 11'e girmez (hazırlık maçında sakatlanabilir)
    }
    // Sahne o günkü teklif kutusuna da bağlı kalmasın: kullanıcı bekleyen gelen teklifleri reddetmiş. (YZ, bekleyen iki
    // teklif varken son gün teklifi yapmaz; birleşik dünyada 60. günde iki teklif bekliyordu.)
    for (const o of g.transfers.offers) if (o.to === USER && o.from !== USER && o.status === 'pending') respondOffer(g, o.id, false);
    // Yakında reddedilen oyuncuya 45 gün yeni teklif gelmez (`transfer.offerCooldown`): sahne o günkü retlere de bağlı kalmasın.
    g.transfers.offers = g.transfers.offers.filter((o) => o.to !== USER || o.from === USER);
    autoPickUserLineup(g);
    const cb = topCentreBack(g, club);
    // Sahne paketin o günkü güçlerine bağlı kalmasın: oyuncu, kendisini isteyebilecek kulüplerin düzeyindedir (aşağıdaki koşul). Düzeyi
    // yetmiyorsa dünyadaki en yakın üst stoperin özelliklerini alır.
    const level = Math.min(...interestedIn(g, cb).map((c) => squadAverage(squadOf(g, c)))) - 2;
    if (cb.ca < level) {
      const model = g.players.filter((p) => groupOf(p) === CB && p.ca >= level).sort((a, b) => a.ca - b.ca || a.id - b.id)[0]!;
      Object.assign(cb, { attrs: [...model.attrs], pos: [...model.pos], ca: model.ca, pa: Math.max(cb.pa, model.ca) });
      autoPickUserLineup(g);
    }
    // Alıcı seçimi deterministik ve açık kurallıdır: oyuncu oraya gitmeye razı, kadro yeterince büyük ve kadro ortalaması
    // oyuncunun düzeyinden en fazla `aiDeadlineBid`in kendi payı (2) kadar yüksek. Aday sıralı (ortalama, kimlik) seçilir:
    // V4.1 dünyasında kullanıcı kulübü ligin en güçlüsü ve oyuncuya ilgi duyan kulüplerin hepsinin ortalaması
    // (97–138) stoperin düzeyine (97) denk ya da üstünde; eski "ortalaması stoperi aşmayan" koşulu hiç kulüp bulamıyordu.
    // Kulüp yoksa sahne anlamlı bir hata verir (sessizce başka kulübe kaymaz).
    const candidates = interestedIn(g, cb)
      .sort((a, b) => squadAverage(squadOf(g, a)) - squadAverage(squadOf(g, b)) || a.id - b.id);
    const buyer = candidates[0]!;
    expect(buyer, 'oyuncuya ilgi duyan ve kadrosu yeterli kulüp').toBeDefined();
    expect(squadAverage(squadOf(g, buyer)) - 2, 'alıcı oyuncunun düzeyine yakın').toBeLessThanOrEqual(cb.ca);
    buyer.fin.transferBudget = cb.value * 3;
    buyer.fin.balance = cb.value * 3;
    buyer.fin.wageBudget = wageBill(g, buyer) + 500_000;
    for (const p of squadOf(g, buyer)) p.nation = buyer.nation;
    // Alıcının iki stoperi ayrılmış: son gün stoper arıyor.
    const theirs = squadOf(g, buyer).filter((p) => groupOf(p) === CB).sort((a, b) => b.ca - a.ca);
    while (theirs.length > GROUP_TARGET[CB]! - 2) releasePlayer(g, theirs.pop()!);
    emptyFreeMarket(g);
    expect(groupCounts(squadOf(g, buyer))[CB]).toBeLessThan(GROUP_TARGET[CB]!);
    return { g, cb, buyer };
  }

  it('stoper arayan kulüp değerinin üstünde teklif yapar; teklif ekranı yerine kimin oynayacağını söyler', () => {
    const { g, cb, buyer } = scene();
    // Transfer yasağındaki kulüp ödeyemeyeceği teklifi hiç yapmaz.
    buyer.fin.ban = 1;
    expect(aiDeadlineBid(g, deriveRng('songun', 'teklif'), buyer)).toBe(false);
    buyer.fin.ban = 0;
    expect(aiDeadlineBid(g, deriveRng('songun', 'teklif'), buyer)).toBe(true);
    const offer = g.transfers.offers[g.transfers.offers.length - 1]!;
    expect(offer).toMatchObject({ kind: 'transfer', player: cb.id, from: buyer.id, to: USER, status: 'pending' });
    expect(offer.terms.fee).toBeGreaterThanOrEqual(Math.floor(cb.value * T.deadlineBid[0] * 0.98));
    expect(offer.terms.fee).toBeLessThanOrEqual(Math.ceil(cb.value * T.deadlineBid[1] * 1.02));
    const mail = g.inbox.find((i) => i.key === 'inbox.deadlineOffer' && i.ref?.t === 'offer' && i.ref.id === offer.id)!;
    expect(mail.params).toMatchObject({ club: buyer.name, fee: offer.terms.fee, days: 2 });

    const view = runQuery(g, 'offers').incoming.find((o) => o.id === offer.id)!;
    expect(view.cover).toMatchObject({ starter: true, level: 2, daysLeft: 2, free: 0, listed: 0 });
    expect(view.cover!.cover).not.toBeNull();
    expect(view.cover!.cover!.ovr).toBeLessThan(view.cover!.ovr);
    expect(view.cover!.loss).toBeGreaterThan(T.exposedLoss / 2);
    // Aynı oyuncuya ikinci teklif yapılmaz (kulüp kadrodaki başka bir stopere teklif yapabilir; bu dünyaya bağlıdır).
    aiDeadlineBid(g, deriveRng('songun', 'teklif', 2), buyer);
    expect(g.transfers.offers.filter((o) => o.player === cb.id && o.from === buyer.id)).toHaveLength(1);
    expect(stateProblems(g)).toEqual([]);
  });

  it('karar kullanıcının: kabul ederse para gelir ama 11 zayıflar; reddederse kadro aynı kalır', () => {
    const { g, cb, buyer } = scene();
    aiDeadlineBid(g, deriveRng('songun', 'teklif'), buyer);
    const offer = g.transfers.offers[g.transfers.offers.length - 1]!;
    const cover = runQuery(g, 'offers').incoming.find((o) => o.id === offer.id)!.cover!;
    const strength = xiStrength(g, g.clubs[USER]!.tactic);

    const sold = clone(g);
    const cash = sold.clubs[USER]!.fin.balance;
    respondOffer(sold, offer.id, true);
    expect(sold.players.find((p) => p.id === cb.id)!.clubId).toBe(buyer.id);
    expect(sold.clubs[USER]!.fin.balance).toBe(cash + offer.terms.fee);
    autoPickUserLineup(sold);
    const xi = sold.clubs[USER]!.tactic.slots.map((s) => s.player);
    expect(xi).not.toContain(cb.id);
    expect(xi).toContain(cover.cover!.id);
    expect(xiStrength(sold, sold.clubs[USER]!.tactic)).toBeLessThan(strength);
    expect(stateProblems(sold)).toEqual([]);

    const kept = clone(g);
    respondOffer(kept, offer.id, false);
    expect(kept.players.find((p) => p.id === cb.id)!.clubId).toBe(USER);
    expect(xiStrength(kept, kept.clubs[USER]!.tactic)).toBe(strength);
  });
});

describe('kayıtlı transfer: satıcı kendi yedeğine bakar', () => {
  /** Kullanıcı zengin; hedef, yedeği zayıflatılmış bir kulübün as stoperi. */
  function scene(base: GameState): { g: GameState; target: Player; seller: Club } {
    const g = clone(base);
    const club = g.clubs[USER]!;
    club.fin.transferBudget = 200_000_000;
    club.fin.balance = 300_000_000;
    club.fin.wageBudget = wageBill(g, club) + 2_000_000;
    for (const p of squadOf(g, club)) p.nation = club.nation;
    const seller = g.clubs.find((c) => c.id !== USER && c.comp === club.comp && squadOf(g, c).length > T.squadMin)!;
    weakenBench(g, seller);
    emptyFreeMarket(g);
    const target = topCentreBack(g, seller);
    return { g, target, seller };
  }

  it('dönemin son günlerinde yedeği hazır olmayan satıcı, cömert teklifi bile reddeder', () => {
    const { g, target, seller } = scene(deadlineGame());
    expect(replacementReadiness(g, seller, target)).toMatchObject({ starter: true, level: 2, daysLeft: 2 });
    const offer = makeOffer(g, target.id, askingPrice(g, target) * 3);
    advance(g, { maxDays: 1 });
    expect(offer.status).toBe('rejected');
    const mail = g.inbox.find((i) => i.key === 'inbox.offerRejectedNoCover')!;
    expect(mail.params).toMatchObject({ club: seller.name, days: 1 });
    expect(target.clubId).toBe(seller.id);
  });

  it('dönem başında aynı satıcı satar ama bedeli yükseltir; yedeği hazır satıcı normal bedelle satar', () => {
    // V4 fiyat modeli: kadrodaki yer (kilit oyuncu) ile yedek hazırlığı aynı gerekçedir, çarpılmaz; büyüğü alınır.
    // Yedeği hazır satıcının kilit oyuncu payı ise yarıya iner. Açıkta kalacak satıcının talebi yine belirgin yüksektir.
    const start = newGame('songun', USER);
    const exposed = scene(start);
    expect(replacementReadiness(exposed.g, exposed.seller, exposed.target)).toMatchObject({ level: 2, daysLeft: 62 });
    const exposedAsk = sellerStance(exposed.g, exposed.target, exposed.g.clubs[USER]!)!.opening;

    // Aynı kulüp, aynı oyuncu; bu kez yedekler zayıflatılmamış.
    const ready = clone(start);
    const club = ready.clubs[USER]!;
    club.fin.transferBudget = 200_000_000;
    club.fin.balance = 300_000_000;
    for (const p of squadOf(ready, club)) p.nation = club.nation;
    const target = ready.players.find((p) => p.id === exposed.target.id)!;
    const level = replacementReadiness(ready, ready.clubs[exposed.seller.id]!, target).level;
    expect(level).toBeLessThan(2);
    const readyAsk = sellerStance(ready, target, club)!.opening;
    expect(exposedAsk).toBeGreaterThan(readyAsk);

    // Yedeği hazır satıcının talebinin biraz üstü: ona yeter, açıkta kalacak satıcıya yetmez.
    const bid = Math.round(readyAsk * 1.06);
    // Satıcı o gün serbest bir yıldız imzalayıp oyuncunun kadrodaki yerini değiştirmesin (YZ kulüpleri değerli serbestleri ilk günden alır).
    exposed.seller.fin.wageBudget = 0;
    const offer = makeOffer(exposed.g, exposed.target.id, bid);
    advance(exposed.g, { maxDays: 1 });
    expect(offer.status).toBe('countered');
    expect(offer.counter!.fee).toBeGreaterThanOrEqual(Math.floor(exposedAsk * 0.95));
    expect(exposed.g.inbox.some((i) => i.key === 'inbox.offerCounteredNoCover')).toBe(true);

    const plain = makeOffer(ready, target.id, bid);
    advance(ready, { maxDays: 1 });
    expect(plain.status).toBe('agreed');
  });
});
