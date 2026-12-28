import { describe, expect, it } from 'vitest';
import { L } from '../finance/ledger';
import type { Club, GameState, Player, TransferPayment } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { newGame, play, resolveStop } from '../testkit';
import { squadOf } from '../world/lookup';
import { standardTerms } from './contract';
import { budgetCost, cashDeal, CLAUSE_APPS, CLAUSE_SELL_ON, noteAppearance, PAY, paySellOn, payInstallments, settleDeal } from './deal';
import { executeTransfer, releasePlayer, startLoan } from './market';
import { makeOffer, releaseCost, releaseOwnPlayer, withdrawOffer } from './offers';
import { planMove, runPlannedMoves } from './planned';

const USER = 8;
const M = 1_000_000;

function clubs(state: GameState): { seller: Club; buyer: Club; player: Player } {
  const seller = state.clubs.find((c) => c.id !== USER && squadOf(state, c).length > 22)!;
  const buyer = state.clubs.find((c) => c.id !== USER && c.id !== seller.id)!;
  const player = squadOf(state, seller).filter((p) => p.loan === null).sort((a, b) => b.ca - a.ca || a.id - b.id)[5]!;
  return { seller, buyer, player };
}

const sum = (rows: readonly TransferPayment[], f: (r: TransferPayment) => boolean): number => rows.reduce((s, r) => (f(r) ? s + r.amount : s), 0);

describe('ödeme defteri: kalemler ayrı, iki kulübün defteri uzlaşır', () => {
  it('peşinat, taksit, başarı bonusu, sonraki satış payı, kiralama bedeli ve opsiyon ayrı satırlardır; taksit toplamı tam tutar', () => {
    const g = newGame('defter-kalem', USER);
    const { seller, buyer, player } = clubs(g);
    const deal = { ...cashDeal(3 * M), later: 1_000_003, months: 7, sellOn: 20, bonus: 400_000 };
    settleDeal(g, player, buyer.id, seller.id, deal);
    expect(g.transfers.book!.at(-1)).toMatchObject({ day: g.today, payer: buyer.id, payee: seller.id, player: player.id, kind: PAY.down, amount: 3 * M });
    const rows = g.transfers.installments.filter((i) => i.player === player.id);
    expect(rows.reduce((s, i) => s + i.amount * i.left, 0)).toBe(1_000_003);
    for (let month = 0; month < 7; month++) payInstallments(g);
    expect(g.transfers.installments.filter((i) => i.player === player.id)).toHaveLength(0);
    expect(sum(g.transfers.book!, (r) => r.kind === PAY.installment && r.player === player.id)).toBe(1_000_003);
    // Koşullu maddeler gerçekleşince kendi türleriyle yazılır.
    expect(g.transfers.clauses.some((c) => c.kind === CLAUSE_SELL_ON && c.player === player.id)).toBe(true);
    player.clubId = buyer.id;
    const bonus = g.transfers.clauses.find((c) => c.kind === CLAUSE_APPS && c.player === player.id)!;
    bonus.left = 1;
    noteAppearance(g, player);
    expect(g.transfers.book!.at(-1)).toMatchObject({ payer: buyer.id, payee: seller.id, kind: PAY.bonus, amount: 400_000 });
    expect(paySellOn(g, player.id, buyer.id, 10 * M)).toBe(2 * M);
    expect(g.transfers.book!.at(-1)).toMatchObject({ payer: buyer.id, payee: seller.id, kind: PAY.sellOn, amount: 2 * M });
  });

  it('kiralama bedeli ve satın alma opsiyonu ayrı türdür', () => {
    const g = newGame('defter-kiralik', USER);
    const { seller, buyer, player } = clubs(g);
    startLoan(g, player, buyer, { ...cashDeal(250_000), share: 60, option: 4 * M });
    expect(g.transfers.book!.at(-1)).toMatchObject({ payer: buyer.id, payee: seller.id, kind: PAY.loanFee, amount: 250_000 });
    executeTransfer(g, player, buyer, cashDeal(4 * M), standardTerms(g, player, buyer, 3));
    expect(g.transfers.book!.some((r) => r.kind === PAY.option && r.amount === 4 * M && r.payer === buyer.id && r.payee === seller.id)).toBe(true);
    expect(player.clubId).toBe(buyer.id);
  });

  it('iki sezonluk koşuda her gün her kulübün alım / satış kalemi defterle birebir uzlaşır', () => {
    // İki dünya: taksitli ödemesi hiç olmayan dünya seyrek de olsa çıkar (24 dünyada bir); uzlaşma ikisinde de, satır sayısı her birinde aranır.
    const kinds = new Set<number>();
    for (const seed of ['defter-uzlas', 'defter-uzlas-2']) {
      const g = newGame(seed, USER);
      const seen = new WeakSet<TransferPayment>();
      let rows = 0;
      const end = g.season + 2;
      while (g.season < end) {
        const before = g.clubs.map((c) => ({ sales: c.fin.ledger[L.sales]!, purchases: c.fin.ledger[L.purchases]!, from: c.fin.ledgerFrom }));
        const day0 = g.today;
        const result = advance(g, { maxDays: 1 });
        resolveStop(g, result.stop);
        const fresh = (g.transfers.book ?? []).filter((r) => !seen.has(r));
        for (const r of fresh) {
          seen.add(r);
          kinds.add(r.kind);
          // Aynı gün: ödemenin iki ucu tek satırdır ve işlendiği günün tarihini taşır.
          expect(r.day).toBeGreaterThanOrEqual(day0);
          expect(r.day).toBeLessThanOrEqual(g.today);
          expect(r.amount).toBeGreaterThan(0);
          expect(r.payer).not.toBe(r.payee);
        }
        rows += fresh.length;
        g.clubs.forEach((c, i) => {
          const b = before[i]!;
          const rolled = c.fin.ledgerFrom !== b.from;
          const delta = (k: number, was: number) => (rolled ? c.fin.prev[k]! - was + c.fin.ledger[k]! : c.fin.ledger[k]! - was);
          expect(delta(L.sales, b.sales), `kulüp ${c.id} satış, gün ${g.today}`).toBe(sum(fresh, (r) => r.payee === c.id));
          expect(delta(L.purchases, b.purchases), `kulüp ${c.id} alım, gün ${g.today}`).toBe(sum(fresh, (r) => r.payer === c.id && r.kind !== PAY.sellOn));
        });
      }
      expect(rows).toBeGreaterThan(50);
      // Defter yalnız bu sezonu tutar.
      const from = g.transfers.book!.length > 0 ? g.transfers.book![0]!.day : g.today;
      expect(from).toBeGreaterThanOrEqual(g.clubs[0]!.fin.ledgerFrom - 1);
    }
    expect(kinds.has(PAY.down)).toBe(true);
    expect(kinds.has(PAY.installment)).toBe(true);
  }, 600_000);
});

describe('sınırsız bütçe açıkları', () => {
  it('teklifi geri çekmek bütçe üretmez: teklif bütçe ayırmaz, geri çekmek iade etmez', () => {
    const g = newGame('acik-geri', USER);
    const club = g.clubs[USER]!;
    const { player } = clubs(g);
    const budget = club.fin.transferBudget;
    const cash = club.fin.balance;
    for (let i = 0; i < 5; i++) {
      const offer = makeOffer(g, player.id, Math.round(budget * 0.5));
      withdrawOffer(g, offer.id);
    }
    expect(club.fin.transferBudget).toBe(budget);
    expect(club.fin.balance).toBe(cash);
  });

  it('planlı alımın bütçesi bir kez ayrılır, anlaşma gerçekleşemeyince bir kez iade edilir; kayıt yükleme ikinci iade üretmez', () => {
    const g = newGame('acik-plan', USER);
    const club = g.clubs[USER]!;
    const { player } = clubs(g);
    club.fin.transferBudget = 40 * M;
    const deal = { ...cashDeal(10 * M), later: 6 * M, months: 12 };
    const move = planMove(g, { player, to: club, kind: 'transfer', join: g.today + 30, deal, terms: null, origin: 0, reserve: true });
    expect(club.fin.transferBudget).toBe(40 * M - budgetCost(deal));
    const loaded = deserializeGame(serializeGame(g));
    expect(loaded.clubs[USER]!.fin.transferBudget).toBe(40 * M - budgetCost(deal));
    // Oyuncu artık satıcının değil: katılma günü anlaşma düşer. Aynı günü yeniden işletmek ikinci iade üretmez.
    const failTwice = (s: typeof g): void => {
      releasePlayer(s, s.players.find((p) => p.id === player.id)!);
      s.today = move.join;
      runPlannedMoves(s);
      runPlannedMoves(s);
    };
    failTwice(loaded);
    expect(loaded.clubs[USER]!.fin.transferBudget).toBe(40 * M);
    // Yüklenen kayıtta iade edilmesi asıl durumu değiştirmez; orada da tek iade.
    failTwice(g);
    expect(club.fin.transferBudget).toBe(40 * M);
    expect(g.transfers.moves).toHaveLength(0);
  });

  it('kendi oyuncusunu serbest bırakmak bütçe üretmez: transfer bütçesi aynı, kasadan fesih bedeli çıkar', () => {
    const g = newGame('acik-birak', USER);
    const club = g.clubs[USER]!;
    const own = squadOf(g, club).sort((a, b) => a.ca - b.ca || a.id - b.id)[0]!;
    const before = club.fin.transferBudget;
    const cash = club.fin.balance;
    const cost = releaseCost(g, own);
    releaseOwnPlayer(g, own.id);
    expect(club.fin.transferBudget).toBe(before);
    expect(club.fin.balance).toBe(cash - cost);
  });

  it('satıcı oyuncuyu serbest bırakınca planlı alım düşer; ayrılan bütçe tam bir kez döner', () => {
    const g = newGame('acik-fesih', USER);
    const club = g.clubs[USER]!;
    const { player } = clubs(g);
    club.fin.transferBudget = 40 * M;
    planMove(g, { player, to: club, kind: 'transfer', join: g.today + 3, deal: cashDeal(8 * M), terms: null, origin: 0, reserve: true });
    expect(club.fin.transferBudget).toBe(32 * M);
    releasePlayer(g, player);
    play(g, 4);
    expect(g.transfers.moves).toHaveLength(0);
    expect(player.clubId).not.toBe(USER);
    expect(club.fin.transferBudget).toBe(40 * M);
    play(g, 2);
    expect(club.fin.transferBudget).toBe(40 * M);
  });

  it('sezon devrinde yeniden kurulan bütçeye eski sezonun ayrılmış tutarı geri yazılmaz', () => {
    const g = newGame('acik-devir', USER);
    const club = g.clubs[USER]!;
    const { player } = clubs(g);
    club.fin.transferBudget = 40 * M;
    const move = planMove(g, { player, to: club, kind: 'transfer', join: g.today + 30, deal: cashDeal(8 * M), terms: null, origin: 0, reserve: true });
    // Sezon devri: bütçe kasadan yeniden kurulur (harcanmamış para zaten içindedir).
    club.fin.ledgerFrom = g.today + 1;
    club.fin.transferBudget = 50 * M;
    releasePlayer(g, player);
    g.today = move.join;
    runPlannedMoves(g);
    expect(g.transfers.moves).toHaveLength(0);
    expect(club.fin.transferBudget).toBe(50 * M);
  });
});
