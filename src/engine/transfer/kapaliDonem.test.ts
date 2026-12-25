import { afterEach, describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd, toYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { L } from '../finance/ledger';
import { stateProblems } from '../model/integrity';
import type { Club, GameState, PlannedMove, Player } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { newGame, resolveStop } from '../testkit';
import { dealActionView } from '../views/dealAction';
import { offersView } from '../views/money';
import { squadOf } from '../world/lookup';
import { demoteUserToReserve } from '../youth/reserve';
import { aiOfferToUser } from './ai';
import { standardTerms } from './contract';
import { cashDeal } from './deal';
import { executeTransfer, foreignLimit, hasForeignRoom, ownerOf } from './market';
import { acceptCounter, extendByOption, makeOffer, openRenewal, releaseOwnPlayer, respondOffer, setForLoan, setKeep, setListed } from './offers';
import { dealsOpen } from './pending';
import { offerBlock } from './acquisition';
import { agreeTransfer, nextWindowDay } from './planned';
import { spendableNow } from './rivals';

/** Dönem kapalıyken yapılan bonservis anlaşmaları: iki tarafı da bağlar, kullanıcıya ve YZ kulüplerine aynı uygulanır. */

const B = BALANCE.transfer as unknown as { closedWindowDeals: boolean; closedDaily: number };
const DAILY = BALANCE.transfer.closedDaily;
afterEach(() => {
  B.closedWindowDeals = true;
  B.closedDaily = DAILY;
});

function playTo(state: GameState, day: number): void {
  while (state.today < day) resolveStop(state, advance(state, { maxDays: 1 }).stop);
}

function reasonOf(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    return String((error as { params?: { reason?: string } }).params?.reason ?? error);
  }
  return 'ok';
}

const others = (state: GameState): Club[] => state.clubs.filter((c) => c.id !== state.user.clubId);
/** Kulübün kendi ülkesinden, sıradan bir oyuncusu (kadroda `at` sırası). */
const regular = (state: GameState, club: Club, at = 8): Player => {
  const list = squadOf(state, club)
    .filter((p) => p.loan === null && !p.pre && p.contract && p.nation === club.nation && p.pos[0]! < 15 && !state.transfers.moves.some((m) => m.player === p.id))
    .sort((a, b) => b.ca - a.ca || a.id - b.id);
  return list[Math.min(at, list.length - 1)]!;
};
const inbox = (state: GameState, key: string) => state.inbox.filter((i) => i.key === key);

describe('anlaşılan oyuncu gelir', () => {
  it('sözleşmesi 30 Haziran\'da biten ya da emekli olacak yaştaki oyuncu da 1 Temmuz\'da anlaşılan bedelle geçer; para bir kez el değiştirir', () => {
    const state = newGame('kapali-devir', 3);
    playTo(state, fromYmd(2027, 6, 20));
    expect(state.transfers.window).toBe(0);
    const user = state.clubs[state.user.clubId]!;
    const [seller, buyer, small] = others(state) as [Club, Club, Club];
    user.fin.transferBudget = 20_000_000;
    user.fin.balance = 60_000_000;
    buyer.fin.transferBudget = 20_000_000;
    buyer.fin.balance = 60_000_000;
    const end = fromYmd(2027, 6, 30);
    const deals: { p: Player; from: Club; to: Club; fee: number }[] = [];
    const agree = (p: Player, from: Club, to: Club, fee: number): void => {
      p.contract!.end = end;
      expect(agreeTransfer(state, p, to, cashDeal(fee), standardTerms(state, p, to, 3))).toBe(fromYmd(2027, 7, 1));
      deals.push({ p, from, to, fee });
    };
    agree(regular(state, seller, 6), seller, user, 3_000_000);
    agree(regular(state, seller, 9), seller, buyer, 2_000_000);
    agree(regular(state, user, 9), user, buyer, 1_000_000);
    // Futbolu bırakma yaşında bir oyuncu: anlaşma günü bırakamaz.
    const old = regular(state, small, 9);
    old.birth = fromYmd(toYmd(state.today).year - 45, 1, 1);
    agree(old, small, user, 100_000);
    expect(user.fin.transferBudget).toBe(20_000_000 - 3_100_000);
    playTo(state, end);
    for (const d of deals) expect(d.p.clubId, 'katılma gününden önce eski kulübünde').toBe(d.from.id);
    const userBought = user.fin.ledger[L.purchases]!;
    const buyerBought = buyer.fin.ledger[L.purchases]!;
    // YZ kulübünün kendi başına yaptığı başka anlaşmalar da aynı gün işler.
    const due = state.transfers.moves.filter((m) => m.to === buyer.id && m.origin === 0).reduce((sum, m) => sum + m.deal.fee, 0);
    expect(due).toBeGreaterThanOrEqual(3_000_000);
    playTo(state, fromYmd(2027, 7, 1));
    for (const d of deals) {
      expect(state.players.includes(d.p)).toBe(true);
      expect(d.p.clubId).toBe(d.to.id);
      expect(d.p.contract!.end).toBeGreaterThan(fromYmd(2028, 1, 1));
      const rows = state.transfers.history.filter((t) => t.player === d.p.id);
      expect(rows.map((t) => [t.kind, t.from, t.to, t.fee])).toEqual([['transfer', d.from.id, d.to.id, d.fee]]);
    }
    // Bedel, ayrıldığı (biten) sezonun defterinden çıkar; yeni sezonun bütçesinden ikinci kez düşmez.
    expect(user.fin.prev[L.purchases]! - userBought).toBe(3_100_000);
    expect(buyer.fin.prev[L.purchases]! - buyerBought).toBe(due);
    expect(user.fin.ledger[L.purchases]).toBe(0);
    expect(state.transfers.moves).toHaveLength(0);
    expect(inbox(state, 'inbox.moveFailed')).toHaveLength(0);
    expect(inbox(state, 'inbox.contractExpired').some((i) => deals.some((d) => i.params?.player === `${d.p.first} ${d.p.last}`))).toBe(false);
    expect(stateProblems(state)).toEqual([]);
  }, 60_000);

  it('gerçekleşemeyen anlaşma açıkça iptal edilir: iki yönde de haber gelir, ayrılan bütçe geri döner, para el değiştirmez', () => {
    const state = newGame('kapali-iptal', 3);
    playTo(state, fromYmd(2026, 10, 1));
    const user = state.clubs[state.user.clubId]!;
    const [seller, buyer, third] = others(state) as [Club, Club, Club];
    user.fin.transferBudget = 9_000_000;
    buyer.fin.transferBudget = 9_000_000;
    const bought = regular(state, seller);
    const sold = regular(state, user);
    agreeTransfer(state, bought, user, cashDeal(2_000_000), standardTerms(state, bought, user, 3));
    agreeTransfer(state, sold, buyer, cashDeal(1_500_000), standardTerms(state, sold, buyer, 3));
    expect([user.fin.transferBudget, buyer.fin.transferBudget]).toEqual([7_000_000, 7_500_000]);
    playTo(state, fromYmd(2026, 12, 31));
    const before = [user.fin.transferBudget, buyer.fin.transferBudget];
    // Oyuncular başka bir yolla kulüp değiştirmiş olsun (kayıt düzenleme, eski kayıt): sahibi artık anlaşan kulüp değil.
    for (const p of [bought, sold]) {
      const from = state.clubs[p.clubId!]!;
      from.squad = from.squad.filter((id) => id !== p.id);
      third.squad = [...third.squad, p.id].sort((a, b) => a - b);
      p.clubId = third.id;
    }
    playTo(state, fromYmd(2027, 1, 1));
    expect(bought.clubId).toBe(third.id);
    expect(inbox(state, 'inbox.moveFailed').map((i) => i.params)).toMatchObject([{ club: user.name, cause: 0 }]);
    expect(inbox(state, 'inbox.saleFailed').map((i) => i.params)).toMatchObject([{ club: buyer.name, cause: 0 }]);
    expect(user.fin.transferBudget - before[0]!).toBe(2_000_000);
    expect(buyer.fin.transferBudget - before[1]!).toBeGreaterThan(0);
    expect(state.transfers.history.filter((t) => t.player === bought.id || t.player === sold.id)).toHaveLength(0);
    expect(state.transfers.moves).toHaveLength(0);
  }, 60_000);

  it('anlaşma bekleyen oyuncunun yeri ve parası ayrılır: aynı yabancı yeri ya da aynı kasa ikinci kez kullanılamaz', () => {
    const state = newGame('kapali-yer', 3);
    playTo(state, fromYmd(2026, 10, 1));
    const user = state.clubs[state.user.clubId]!;
    const [seller, buyer] = others(state) as [Club, Club];
    const limit = foreignLimit(state, user);
    expect(limit).toBeGreaterThan(0);
    const foreigners = state.players.filter((p) => p.clubId !== null && p.clubId !== user.id && p.nation !== user.nation && !p.loan).slice(0, 2);
    expect(foreigners).toHaveLength(2);
    // Kullanıcının tek boş yabancı yeri kalsın.
    const nation = foreigners[0]!.nation;
    const squad = squadOf(state, user);
    for (const p of squad) p.nation = user.nation;
    for (const p of squad) {
      p.nation = nation;
      if (hasForeignRoom(state, user, foreigners[1]!)) continue;
      p.nation = user.nation;
      break;
    }
    expect(hasForeignRoom(state, user, foreigners[1]!)).toBe(true);
    user.fin.transferBudget = 5_000_000;
    agreeTransfer(state, foreigners[0]!, user, cashDeal(100_000), standardTerms(state, foreigners[0]!, user, 3));
    expect(hasForeignRoom(state, user, foreigners[1]!)).toBe(false);
    expect(reasonOf(() => makeOffer(state, foreigners[1]!.id, 100_000))).toBe('foreignLimit');
    // YZ kulübünün kasası: anlaşılmış bedel ikinci alımda harcanabilir sayılmaz.
    buyer.fin.transferBudget = 10_000_000;
    buyer.fin.balance = 6_000_000;
    const p = regular(state, seller);
    agreeTransfer(state, p, buyer, cashDeal(4_000_000), standardTerms(state, p, buyer, 3));
    expect(buyer.fin.transferBudget).toBe(6_000_000);
    expect(spendableNow(state, buyer)).toBe(2_000_000);
  }, 60_000);

  it('serbest bırakma ve rezerve indirme, satışında anlaşılan oyuncuları gitmiş sayar: katılma günü kadro asgarinin altına inmez', () => {
    const state = newGame('kapali-kadro', 3);
    playTo(state, fromYmd(2026, 12, 20));
    const user = state.clubs[state.user.clubId]!;
    user.fin.balance = 900_000_000;
    for (const p of squadOf(state, user).filter((q) => !q.loan && !q.pre).slice(0, 5)) {
      const to = others(state).find((c) => c.squad.length < 28 && hasForeignRoom(state, c, p))!;
      agreeTransfer(state, p, to, cashDeal(1), standardTerms(state, p, to, 3));
    }
    const sold = state.transfers.moves.filter((m) => m.from === user.id && m.origin === 0).length;
    expect(sold).toBe(5);
    const refusals = new Set(user.squad.slice().map((id) => reasonOf(() => demoteUserToReserve(state, id))));
    expect(refusals).toContain('squadSmall');
    expect(user.squad.length - sold).toBe(16);
    for (const id of user.squad.slice()) reasonOf(() => releaseOwnPlayer(state, id));
    expect(user.squad.length - sold).toBe(14);
    playTo(state, fromYmd(2027, 1, 1));
    expect(user.squad.length).toBeGreaterThanOrEqual(14);
  }, 60_000);

  it('kayıt alınıp yüklenince anlaşma durur ve oyuncu gününde katılır', () => {
    const state = newGame('kapali-kayit', 3);
    playTo(state, fromYmd(2027, 6, 25));
    const user = state.clubs[state.user.clubId]!;
    user.fin.transferBudget = 9_000_000;
    const p = regular(state, others(state)[0]!);
    p.contract!.end = fromYmd(2027, 6, 30);
    agreeTransfer(state, p, user, cashDeal(1_000_000), standardTerms(state, p, user, 3));
    const loaded = deserializeGame(serializeGame(state));
    expect(loaded.transfers.moves).toEqual(state.transfers.moves);
    playTo(loaded, fromYmd(2027, 7, 1));
    expect(loaded.players.find((q) => q.id === p.id)!.clubId).toBe(user.id);
  }, 60_000);
});

describe('YZ kulüpleri aynı yolu kullanır', () => {
  it('kapalı dönemde YZ kulübü başka bir YZ kulübünün oyuncusuyla anlaşır; oyuncu dönemin ilk günü geçer', () => {
    const state = newGame('kapali-yz', 3);
    playTo(state, fromYmd(2026, 9, 2));
    // Yol sınanır, sıklık değil: kulüpler daha sık baksın.
    B.closedDaily = 0.03;
    const made: PlannedMove[] = [];
    while (state.today < fromYmd(2026, 12, 31)) {
      playTo(state, state.today + 1);
      for (const m of state.transfers.moves) if (m.origin === 0 && !made.includes(m)) made.push(m);
    }
    expect(made.length).toBeGreaterThan(0);
    const join = fromYmd(2027, 1, 1);
    for (const m of made) {
      const p = state.players.find((q) => q.id === m.player)!;
      expect(m).toMatchObject({ origin: 0, kind: 'transfer', join });
      // Kullanıcının oyuncusu onun onayı olmadan gitmez (serbest kalma bedeli dışında; bu kulüpte ödenmedi).
      expect(m.from).not.toBe(state.user.clubId);
      expect(ownerOf(p)).toBe(m.from);
      expect(m.reserved).toBeGreaterThan(0);
      // Katılma gününden önce bedelsiz kalacak oyuncuya bonservis ödenmez.
      expect(p.contract!.end).toBeGreaterThanOrEqual(join);
    }
    playTo(state, join);
    expect(state.transfers.moves.filter((m) => m.origin === 0)).toHaveLength(0);
    for (const m of made) {
      expect(state.players.find((q) => q.id === m.player)!.clubId).toBe(m.to);
      const row = state.transfers.history.find((t) => t.player === m.player && t.to === m.to)!;
      expect(row).toMatchObject({ day: join, from: m.from, fee: m.deal.fee + m.deal.later });
    }
    expect(stateProblems(state)).toEqual([]);
  }, 60_000);

  /** Kullanıcının oyuncusuna kapalı dönemde gelen bonservis teklifi. */
  function closedOffer(seed: string) {
    const state = newGame(seed, 3);
    playTo(state, fromYmd(2026, 10, 5));
    const rng = deriveRng(seed, 'test');
    for (const p of squadOf(state, state.clubs[state.user.clubId]!)) p.listed = true;
    for (const club of others(state)) {
      club.fin.transferBudget = Math.max(club.fin.transferBudget, 20_000_000);
      club.fin.balance = Math.max(club.fin.balance, 40_000_000);
      club.fin.wageBudget = Math.round(club.fin.wageBudget * 1.5);
    }
    for (let i = 0; i < 40; i++) for (const club of others(state)) {
      if (!aiOfferToUser(state, rng, club)) continue;
      const offer = state.transfers.offers.find((o) => o.to === state.user.clubId && o.from === club.id && o.status === 'pending');
      if (offer) return { state, offer, player: state.players.find((p) => p.id === offer.player)!, buyer: club };
    }
    throw new Error('teklif gelmedi');
  }

  it('kullanıcının oyuncusuna gelen teklif ayrılış gününü söyler; kabul edilince oyuncu o güne kadar kalır, sonra gider ve para gelir', () => {
    const { state, offer, player, buyer } = closedOffer('kapali-teklif');
    const user = state.clubs[state.user.clubId]!;
    const join = fromYmd(2027, 1, 1);
    expect(offer.kind).toBe('transfer');
    expect(offersView(state).incoming.find((o) => o.id === offer.id)!.leaves).toMatchObject({ day: 1, month: 1, year: 2027 });
    // Anlaşma, sağlık kontrolü geçerse imzalanır.
    player.injury = null;
    const sales = user.fin.ledger[L.sales]!;
    respondOffer(state, offer.id, true);
    expect(offer.status).toBe('done');
    expect(player.clubId).toBe(user.id);
    expect(inbox(state, 'inbox.salePlanned')[0]!.params).toMatchObject({ club: buyer.name, joinDay: 1, joinMonth: 1, joinYear: 2027 });
    // Liste işaretleri anlaşmayla kalkar; ekran nereye ve ne zaman gideceğini söyler.
    expect([player.listed, player.forLoan, player.keep]).toEqual([false, false, undefined]);
    // Satışında anlaşılan oyuncu yenilenmez, bırakılmaz, listeye konmaz, rezerve inmez.
    for (const command of [
      () => openRenewal(state, player.id), () => releaseOwnPlayer(state, player.id), () => setListed(state, player.id, true),
      () => setForLoan(state, player.id, true), () => extendByOption(state, player.id), () => demoteUserToReserve(state, player.id),
      () => setKeep(state, player.id, true),
    ]) expect(reasonOf(command)).toBe('planned');
    expect(dealActionView(state, player, 0, false, false)).toMatchObject({
      action: 'renew', blocks: ['planned'], leaves: { club: buyer.name, date: { day: 1, month: 1, year: 2027 } },
    });
    playTo(state, join - 1);
    expect(player.clubId).toBe(user.id);
    expect(user.fin.ledger[L.sales]!).toBe(sales);
    playTo(state, join);
    expect(player.clubId).toBe(buyer.id);
    expect(user.fin.ledger[L.sales]!).toBeGreaterThan(sales);
    expect(stateProblems(state)).toEqual([]);
  }, 60_000);
});

describe('başka kulüple ön anlaşmalı oyuncu', () => {
  it('dönem kapalıyken teklif verilemez: komut, masa ve oyuncu ekranı aynı nedeni söyler; dönem açıkken engel yoktur', () => {
    const state = newGame('kapali-on', 3);
    playTo(state, fromYmd(2027, 3, 10));
    const user = state.clubs[state.user.clubId]!;
    const [seller, other] = others(state) as [Club, Club];
    const p = regular(state, seller);
    user.fin.transferBudget = 500_000_000;
    p.contract!.end = fromYmd(2027, 6, 30);
    p.pre = { club: other.id, terms: standardTerms(state, p, other, 3) };
    const block = () => offerBlock(state, p, user, cashDeal(p.value * 3), null, null);
    expect(reasonOf(() => makeOffer(state, p.id, p.value * 3))).toBe('preSigned');
    expect(block()).toBe('preSigned');
    expect(dealActionView(state, p, 0, false, false).blocks).toContain('preSigned');
    state.transfers.window = 2;
    expect(block()).toBeNull();
    expect(dealActionView(state, p, 0, false, false).blocks).toEqual([]);
    expect(reasonOf(() => makeOffer(state, p.id, p.value * 3))).toBe('ok');
  }, 60_000);

  it('kullanıcının ön anlaşması düşerse haber gelir: yabancı yeri doldu, oyuncu başka kulübe geçti ya da futbolu bıraktı', () => {
    const state = newGame('kapali-on-dus', 3);
    playTo(state, fromYmd(2027, 6, 20));
    const user = state.clubs[state.user.clubId]!;
    // Menajer sezon içinde kulüp değiştirmiş olabilir: yeni kulübünün o gelmeden yaptığı ön anlaşmalar bu senaryonun dışındadır.
    for (const p of state.players) if (p.pre?.club === user.id) p.pre = null;
    const abroad = state.players.filter((p) => p.clubId !== null && p.clubId !== user.id && p.nation !== user.nation && !p.loan && !p.pre && p.contract);
    const [late, sold, old] = abroad as [Player, Player, Player];
    for (const p of [late, sold, old]) {
      p.contract!.end = fromYmd(2027, 6, 30);
      p.birth = fromYmd(2000, 1, 1);
      p.pre = { club: user.id, terms: standardTerms(state, p, user, 3) };
    }
    old.birth = fromYmd(1980, 1, 1);
    // Sezon sonunda kadroda kalan yabancılar sınırı doldursun.
    const squad = squadOf(state, user);
    for (const [i, p] of squad.entries()) {
      p.nation = i < foreignLimit(state, user) ? late.nation : user.nation;
      p.contract!.end = fromYmd(2029, 6, 30);
      p.birth = fromYmd(2000, 1, 1);
    }
    const to = others(state).find((c) => c.id !== sold.clubId && hasForeignRoom(state, c, sold))!;
    executeTransfer(state, sold, to, cashDeal(1), standardTerms(state, sold, to, 3));
    playTo(state, fromYmd(2027, 7, 1));
    expect(late.clubId).not.toBe(user.id);
    expect(inbox(state, 'inbox.preContractFailed').map((i) => i.params)).toEqual([
      { player: `${sold.first} ${sold.last}`, cause: 0 }, { player: `${old.first} ${old.last}`, cause: 3 }, { player: `${late.first} ${late.last}`, cause: 1 },
    ]);
  }, 60_000);
});

describe('kiralama kapalı dönemde konuşulmaz', () => {
  it('dönemin son günü verilen kiralama teklifi ertesi gün yanıtlanır: kabul ya da nedeniyle ret; pazarlık açılmaz', () => {
    const state = newGame('kapali-kira-son', 3);
    playTo(state, fromYmd(2026, 8, 31));
    expect(state.transfers.window).toBe(1);
    const user = state.clubs[state.user.clubId]!;
    user.fin.transferBudget = 400_000_000;
    user.fin.wageBudget *= 6;
    const made: { p: Player; status: () => string }[] = [];
    for (const p of state.players.filter((q) => q.clubId !== null && q.clubId !== user.id && !q.loan && q.nation === user.nation)) {
      if (made.length >= 60) break;
      if (reasonOf(() => {
        const o = makeOffer(state, p.id, { kind: 'loan', terms: { share: 100, fee: Math.round(p.value * 0.2) } });
        made.push({ p, status: () => o.status });
      }) !== 'ok') continue;
    }
    playTo(state, fromYmd(2026, 9, 1));
    expect(state.transfers.window).toBe(0);
    const count = (status: string) => made.filter((m) => m.status() === status).length;
    expect(count('done')).toBeGreaterThan(0);
    expect(count('rejected')).toBeGreaterThan(0);
    expect(count('countered') + count('pending')).toBe(0);
    for (const m of made) expect(m.p.clubId === user.id).toBe(m.status() === 'done');
    expect(inbox(state, 'inbox.loanLapsed')).toHaveLength(0);
    expect(stateProblems(state)).toEqual([]);
  }, 60_000);

  it('dönem kapanınca süren kiralama görüşmesi iki yönde de haberle düşer; kabul edilemez', () => {
    const state = newGame('kapali-kira', 3);
    playTo(state, fromYmd(2026, 8, 30));
    const user = state.clubs[state.user.clubId]!;
    const [a, b, c] = others(state) as [Club, Club, Club];
    const offer = (player: Player, from: number, to: number, status: 'pending' | 'countered') => {
      const terms = { ...cashDeal(0), share: 50 };
      const row = {
        id: state.transfers.nextOfferId++, kind: 'loan' as const, player: player.id, from, to, terms, counter: status === 'countered' ? { ...terms, share: 80 } : null,
        rounds: 0, contract: null, talks: null, rivals: [], day: state.today, status,
      };
      state.transfers.offers.push(row);
      return row;
    };
    const mine = [offer(regular(state, a, 14), user.id, a.id, 'countered'), offer(regular(state, b, 14), user.id, b.id, 'pending')];
    const theirs = offer(regular(state, user, 14), c.id, user.id, 'pending');
    while (state.transfers.window !== 0) {
      for (const o of [...mine, theirs]) o.day = state.today;
      playTo(state, state.today + 1);
    }
    // Bekleyen teklife kulüp kapanmadan yanıt vermiş olabilir; karşı teklif ve bize gelen teklif kesin düşer.
    expect(mine[0]!.status).toBe('withdrawn');
    expect(theirs.status).toBe('withdrawn');
    expect(inbox(state, 'inbox.loanLapsed').map((i) => i.params?.club)).toEqual(expect.arrayContaining([a.name, c.name]));
    // Eski kayıtta açık kalmış bir görüşme de kapalı dönemde kabul edilemez.
    mine[0]!.status = 'countered';
    theirs.status = 'pending';
    expect(reasonOf(() => acceptCounter(state, mine[0]!.id))).toBe('windowClosed');
    expect(reasonOf(() => respondOffer(state, theirs.id, true))).toBe('windowClosed');
    expect(state.players.find((p) => p.id === mine[0]!.player)!.clubId).toBe(a.id);
  }, 60_000);
});

describe('tek anahtar (closedWindowDeals)', () => {
  it('kapalıyken ne kullanıcı ne YZ dönem dışında kulüplü oyuncuyla anlaşır', () => {
    B.closedWindowDeals = false;
    const state = newGame('kapali-anahtar', 3);
    playTo(state, fromYmd(2026, 10, 5));
    expect(dealsOpen(state)).toBe(false);
    const target = regular(state, others(state)[0]!);
    expect(reasonOf(() => makeOffer(state, target.id, target.value * 2))).toBe('windowClosed');
    playTo(state, fromYmd(2026, 12, 20));
    expect(state.transfers.moves.filter((m) => m.origin === 0)).toHaveLength(0);
    const rng = deriveRng('kapali-anahtar', 'test');
    for (const club of others(state)) expect(aiOfferToUser(state, rng, club)).toBe(false);
    // Açıkken aynı komut geçer: anahtar iki tarafı birlikte açar.
    B.closedWindowDeals = true;
    expect(dealsOpen(state)).toBe(true);
    expect(nextWindowDay(state)).toBe(fromYmd(2027, 1, 1));
    expect(reasonOf(() => makeOffer(state, target.id, target.value * 2))).toBe('ok');
  }, 60_000);
});
