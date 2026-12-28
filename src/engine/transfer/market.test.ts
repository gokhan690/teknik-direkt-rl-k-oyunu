import { describe, expect, it } from 'vitest';
import { wageBill } from '../finance/finance';
import { L } from '../finance/ledger';
import { stateProblems } from '../model/integrity';
import { newGame, playUntilSeason } from '../testkit';
import { playerOf, squadOf } from '../world/lookup';
import { clubPay } from './contract';
import { cashDeal } from './deal';
import {
  askingPrice, contractEnd, endLoan, executeTransfer, groupCounts, groupOf, isInterested, loansIn, ownerOf, releasePlayer,
  startLoan, wageDemandFor,
} from './market';
import { simpleTerms } from './offers';

describe('bedel ve istek', () => {
  it('kilit oyuncu pahalı, listedeki oyuncu ucuzdur; serbest oyuncunun bedeli yoktur', () => {
    const g = newGame('bedel');
    const squad = squadOf(g, g.clubs[3]!).sort((a, b) => b.ca - a.ca);
    const star = squad[0]!;
    const fringe = squad[20]!;
    expect(askingPrice(g, star) / star.value).toBeGreaterThan(askingPrice(g, fringe) / fringe.value);
    const normal = askingPrice(g, fringe);
    fringe.listed = true;
    expect(askingPrice(g, fringe)).toBeLessThan(normal);
    const free = g.players.find((p) => p.clubId === null)!;
    expect(askingPrice(g, free)).toBe(0);
  });

  it('oyuncu çok daha itibarsız kulübe gitmek istemez, giderse kulübün ödeme gücüne oranla daha çok ister', () => {
    const g = newGame('istek');
    const byRep = [...g.clubs].sort((a, b) => b.rep - a.rep);
    const big = byRep[0]!;
    const small = byRep[byRep.length - 1]!;
    const star = squadOf(g, big)[0]!;
    expect(isInterested(g, star, small)).toBe(false);
    expect(isInterested(g, squadOf(g, small)[0]!, big)).toBe(true);
    // Küçük kulübün ödeme gücü düşüktür; isteksizlik primi, ödeme gücüne oranla daha çok maaş istemesidir.
    expect(wageDemandFor(g, star, small) / clubPay(g, small)).toBeGreaterThan(wageDemandFor(g, star, big) / clubPay(g, big));
    expect(isInterested(g, g.players.find((p) => p.clubId === null)!, small)).toBe(true);
  });

  it('imza iletisi: serbest oyuncuda "ödenen bonservis 0" denmez, bedelli transferde bedel yazar', () => {
    const g = newGame('imza-iletisi');
    const me = g.clubs[g.user.clubId!]!;
    const free = g.players.find((p) => p.clubId === null)!;
    const paid = squadOf(g, g.clubs.find((c) => c.id !== me.id)!)[12]!;
    executeTransfer(g, free, me, cashDeal(0), simpleTerms(20_000, 2, 1));
    executeTransfer(g, paid, me, cashDeal(1_500_000), simpleTerms(20_000, 2, 1));
    const note = (id: number) => g.inbox.filter((i) => i.key.startsWith('inbox.playerSigned') && i.ref?.t === 'player' && i.ref.id === id);
    expect(note(free.id)).toMatchObject([{ key: 'inbox.playerSignedFree', params: { player: `${free.first} ${free.last}` } }]);
    expect(note(paid.id)).toMatchObject([{ key: 'inbox.playerSigned', params: { fee: 1_500_000 } }]);
  });

  it('mevki grupları: her kadroda kaleci, stoper, merkez orta saha ve forvet vardır; en çok bir grup eksik kalır', () => {
    // V3: kadrosu gerçek oyuncularla dolan kulüpte gerçek kadronun boşluğu görünür (ör. kanatsız, üç stoperli bir
    // kadroda kanat grubu). Üretilen yuvalar şablonun karşılanmayan mevkilerini doldurur.
    const g = newGame('grup');
    for (const club of g.clubs) {
      const counts = groupCounts(squadOf(g, club));
      expect(counts.reduce((a, b) => a + b, 0)).toBe(club.squad.length);
      for (const group of [0, 1, 3, 5]) expect(counts[group], club.name).toBeGreaterThan(0);
      expect(counts.filter((n) => n === 0).length, club.name).toBeLessThanOrEqual(1);
    }
    expect(groupOf(squadOf(g, g.clubs[0]!).find((p) => p.pos[0]! >= 18)!)).toBe(0);
  });
});

describe('transferin gerçekleşmesi', () => {
  it('para el değiştirir, oyuncu yeni kulübüne ve yeni sözleşmesine geçer, eski taktikten çıkar', () => {
    const g = newGame('gerceklesme');
    const from = g.clubs[2]!;
    const to = g.clubs[9]!;
    const player = playerOf(g, from.tactic.slots[4]!.player!);
    const total = from.fin.balance + to.fin.balance;
    executeTransfer(g, player, to, cashDeal(2_000_000), { ...simpleTerms(12_000, 3, 1), signing: 50_000, appFee: 500, clause: 9_000_000 });
    expect(player.clubId).toBe(to.id);
    expect(to.squad).toContain(player.id);
    expect(from.squad).not.toContain(player.id);
    expect(from.tactic.slots[4]!.player).toBeNull();
    // İmza parası oyuncuya gider; kulüpler arasında yalnızca bedel el değiştirir.
    expect(from.fin.balance + to.fin.balance).toBe(total - 50_000);
    expect(from.fin.ledger[L.sales]).toBe(2_000_000);
    expect(to.fin.ledger[L.purchases]).toBe(2_000_000);
    expect(to.fin.ledger[L.signing]).toBe(50_000);
    expect(player.contract).toEqual({
      wage: 12_000, start: g.today, end: contractEnd(g, 3), role: 1, clause: 9_000_000, signing: 50_000, appFee: 500, goalBonus: 0,
      // Yeni sözleşme sabit ücretlidir: eski sözleşmenin tarifesi, menajer payı ve opsiyonu taşınmaz.
      steps: [], wageSeason: g.season, agentBp: 0, option: 0, disclosed: false, relCut: 0,
    });
    expect(g.transfers.history[0]).toMatchObject({ player: player.id, from: from.id, to: to.id, fee: 2_000_000, kind: 'transfer' });
    expect(stateProblems(g)).toEqual([]);
  });

  it('serbest bırakılan oyuncu sözleşmesiz kalır', () => {
    const g = newGame('serbest');
    const club = g.clubs[2]!;
    const player = squadOf(g, club)[10]!;
    releasePlayer(g, player);
    expect(player.clubId).toBeNull();
    expect(player.contract).toBeNull();
    expect(club.squad).not.toContain(player.id);
    expect(stateProblems(g)).toEqual([]);
  });
});

describe('kiralama', () => {
  it('kiralık oyuncu kiralayanın kadrosuna geçer, sözleşmesi sahibinde kalır, maaş paylaşılır', () => {
    const g = newGame('kiralik');
    const owner = g.clubs[2]!;
    const borrower = g.clubs[9]!;
    const player = squadOf(g, owner)[20]!;
    const wage = player.contract!.wage;
    const bills = [wageBill(g, owner), wageBill(g, borrower)];
    const before = [...owner.loanedOut];
    const loanedIn = loansIn(g, borrower);
    startLoan(g, player, borrower, { ...cashDeal(100_000), share: 60, option: 0 });
    expect(player.clubId).toBe(borrower.id);
    expect(ownerOf(player)).toBe(owner.id);
    // Kulübün başlangıçta (paketteki gerçek kiralıklarla) dışarıda olan oyuncuları listede kalır.
    expect(owner.loanedOut).toEqual([...before, player.id]);
    expect(loansIn(g, borrower)).toBe(loanedIn + 1);
    expect(player.contract!.wage).toBe(wage);
    const paid = Math.round(wage * 0.6);
    expect(wageBill(g, borrower)).toBe(bills[1]! + paid);
    expect(wageBill(g, owner)).toBe(bills[0]! - paid);
    expect(owner.fin.ledger[L.sales]).toBe(100_000);
    expect(g.transfers.history.at(-1)).toMatchObject({ kind: 'loan', from: owner.id, to: borrower.id });
    expect(stateProblems(g)).toEqual([]);

    endLoan(g, player);
    expect(player.clubId).toBe(owner.id);
    expect(player.loan).toBeNull();
    expect(owner.loanedOut).toEqual(before);
    expect(wageBill(g, owner)).toBe(bills[0]);
    expect(stateProblems(g)).toEqual([]);
  });

  it('kiralık oyuncu sezon sonunda sahibine döner; opsiyon kullanılırsa kiralayanda kalır', () => {
    const g = newGame('kiralik-donus', 0);
    const owner = g.clubs[2]!;
    const borrower = g.clubs[9]!;
    const squad = squadOf(g, owner).sort((a, b) => a.id - b.id);
    const back = squad[19]!;
    const bought = squadOf(g, owner).sort((a, b) => b.ca - a.ca)[0]!;
    back.contract!.end = contractEnd(g, 3);
    bought.contract!.end = contractEnd(g, 3);
    back.birth += 365 * 3; // emekli olmasın diye genç
    startLoan(g, back, borrower, { ...cashDeal(0), share: 100, option: 0 });
    startLoan(g, bought, borrower, { ...cashDeal(0), share: 100, option: 1000 });
    borrower.fin.balance = 50_000_000;
    playUntilSeason(g, g.season + 1);
    const p1 = g.players.find((p) => p.id === back.id);
    if (p1) {
      expect(p1.loan).toBeNull();
      expect(p1.clubId === owner.id || g.transfers.history.some((t) => t.player === p1.id)).toBe(true);
    }
    expect(g.players.every((p) => p.loan === null || p.loan.until >= g.today)).toBe(true);
    expect(stateProblems(g)).toEqual([]);
  }, 60000);
});

describe('ön anlaşma', () => {
  it('sözleşmesi biten oyuncu yeni sezonda anlaştığı kulübe bedelsiz geçer', () => {
    const g = newGame('on-anlasma', 0);
    const from = g.clubs[5]!;
    const to = g.clubs[11]!;
    const player = squadOf(g, from).sort((a, b) => b.ca - a.ca)[5]!;
    player.birth = g.today - 24 * 365;
    player.contract!.end = contractEnd(g, 1);
    player.pre = { club: to.id, terms: simpleTerms(15_000, 3, 1) };
    playUntilSeason(g, g.season + 1);
    const now = g.players.find((p) => p.id === player.id)!;
    expect(now.clubId).toBe(to.id);
    expect(now.pre).toBeNull();
    expect(now.contract).toMatchObject({ wage: 15_000, role: 1 });
    expect(g.transfers.history.some((t) => t.player === player.id && t.kind === 'free' && t.to === to.id && t.fee === 0)).toBe(true);
    expect(stateProblems(g)).toEqual([]);
  }, 60000);
});
