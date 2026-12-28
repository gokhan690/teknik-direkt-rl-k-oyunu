import { describe, expect, it } from 'vitest';
import { fromYmd } from '../core/gameDate';
import type { Offer } from '../model/state';
import { runQuery } from '../sim/queries';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { openDecisions } from './home';

describe('biten sözleşmeler', () => {
  it('yalnız bu sezon bitenler listelenir; güçlüden zayıfa sıralı, kalan kadro sayısı doğru, hiçbir şey değişmez', () => {
    const g = newGame('biten-sozlesme', 0);
    const club = g.clubs[g.user.clubId]!;
    const squad = squadOf(g, club).filter((p) => p.contract !== null && p.loan === null);
    const end = fromYmd(g.season + 1, 6, 30);
    for (const p of squad) p.contract!.end = fromYmd(g.season + 3, 6, 30);
    const chosen = [squad[0]!, squad[3]!, squad[9]!];
    for (const p of chosen) p.contract!.end = end;
    chosen[2]!.contract!.option = 1;
    const before = JSON.stringify(chosen.map((p) => p.contract));
    const view = runQuery(g, 'expiring');
    expect(view.rows.map((r) => r.player.id).sort((a, b) => a - b)).toEqual(chosen.map((p) => p.id).sort((a, b) => a - b));
    expect(view.rows.map((r) => r.rank)).toEqual([...view.rows.map((r) => r.rank)].sort((a, b) => a - b));
    // Sıra ekranda yazan güçle aynı yönde ilerler: daha güçlü görünen oyuncu daha geride yazılmaz.
    const shown = view.rows.map((r) => r.player.ovr);
    expect(shown).toEqual([...shown].sort((a, b) => b - a));
    // Kiralıklar sezon sonunda yer değiştirir: süresi bitenler kulübüne döner.
    const inbound = squadOf(g, club).filter((p) => p.loan !== null && p.loan.until <= end).length;
    const outbound = g.players.filter((p) => p.loan?.from === club.id && p.loan.until <= end && p.contract !== null && p.contract.end > end).length;
    expect(view.squad).toBe(squadOf(g, club).length);
    expect(view.after).toBe(view.squad - 3 - inbound + outbound);
    for (const row of view.rows) {
      expect(row.demand).toBeGreaterThan(0);
      expect(row.daysLeft).toBe(end - g.today);
      expect(row.leaving).toBe(false);
    }
    expect(view.rows.find((r) => r.player.id === chosen[2]!.id)!.option).toBe(1);
    expect(runQuery(g, 'home').expiring).toBe(3);
    expect(JSON.stringify(chosen.map((p) => p.contract))).toBe(before);
  });
});

describe('biten sözleşmeler: kiralıklar', () => {
  it('kirası biten kiralık gelen sayıdan düşer, sözleşmesi süren kiralık giden eklenir, sözleşmesi de biten eklenmez', () => {
    const g = newGame('biten-kiralik', 0);
    const club = g.clubs[g.user.clubId]!;
    const end = fromYmd(g.season + 1, 6, 30);
    const long = fromYmd(g.season + 3, 6, 30);
    for (const p of g.players) if (p.contract && (p.clubId === club.id || p.loan?.from === club.id)) p.contract.end = long;
    const base = runQuery(g, 'expiring');
    expect(base.rows).toEqual([]);
    const loanTo = (index: number, until: number, contractEnd: number) => {
      // Başka kulübün oyuncusu bizim kiralık gidenimiz yapılır (yalnız görünüm sayımı sınanır).
      const p = squadOf(g, g.clubs[club.id === 1 ? 2 : 1]!).filter((x) => x.loan === null && x.contract !== null)[index]!;
      p.loan = { from: club.id, owner: null, until, share: 50, option: 0 };
      p.contract!.end = contractEnd;
    };
    loanTo(0, end, long);
    expect(runQuery(g, 'expiring').after).toBe(base.after + 1);
    loanTo(1, end, end);
    expect(runQuery(g, 'expiring').after).toBe(base.after + 1);
    expect(runQuery(g, 'expiring').rows).toHaveLength(1);
    loanTo(2, long, long);
    expect(runQuery(g, 'expiring').after).toBe(base.after + 1);
    const mine = squadOf(g, club).filter((p) => p.loan === null)[0]!;
    mine.loan = { from: club.id === 1 ? 2 : 1, owner: null, until: end, share: 50, option: 0 };
    expect(runQuery(g, 'expiring').after).toBe(base.after);
    // Dönen ve ayrılan kiralık ayrı ayrı sayılır: ekranda sayının nereden geldiği yazılır.
    const now = runQuery(g, 'expiring');
    expect([now.back - base.back, now.gone - base.gone]).toEqual([1, 1]);
  });

  it('sayı her zaman açıklanabilir: kadro − sözleşmesi bitenler − giden kiralıklar + dönen kiralıklar = kalan', () => {
    for (let clubId = 0; clubId < 24; clubId++) {
      const g = newGame('biten-hesap', clubId);
      const v = runQuery(g, 'expiring');
      const leaving = v.rows.filter((r) => g.players.find((p) => p.id === r.player.id)!.clubId === clubId).length;
      expect(v.squad - leaving - v.gone + v.back, `kulüp ${clubId}`).toBe(v.after);
    }
  });
});

describe('bekleyen kararlar', () => {
  it('okunmamış ileti sayısından değil, açık tekliflerden sayılır; ileti yalnız teklif açıkken karar işaretlidir', () => {
    const g = newGame('bekleyen-karar', 0);
    const user = g.user.clubId;
    const player = squadOf(g, g.clubs[user]!)[0]!;
    const offer = (id: number, extra: Partial<Offer>): Offer => ({
      id, kind: 'transfer', player: player.id, from: user === 1 ? 2 : 1, to: user, terms: { fee: 1, installments: 0, sellOn: 0, appsBonus: 0, bonus: 0, share: 0, option: 0 } as unknown as Offer['terms'],
      counter: null, rounds: 0, contract: null, talks: null, rivals: [], day: g.today, status: 'pending', ...extra,
    });
    expect(openDecisions(g).size).toBe(0);
    g.transfers.offers.push(offer(9001, {}), offer(9002, { from: user, to: 1, status: 'countered' }), offer(9003, { from: user, to: 1, status: 'pending' }), offer(9004, { status: 'rejected' }));
    for (const id of [9001, 9001, 9004]) g.inbox.push({ id: 5000 + g.inbox.length, day: g.today, key: 'inbox.offerReceived', params: {}, read: false, ref: { t: 'offer', id } });
    expect([...openDecisions(g)].sort()).toEqual([9001, 9002]);
    expect(runQuery(g, 'shell').decisions).toBe(2);
    const flagged = () => runQuery(g, 'inbox').filter((i) => i.decision).length;
    expect(flagged()).toBe(1);
    // Kendi oyuncumuzla sözleşme yenileme görüşmesi teklifler ekranında yoktur: bekleyen teklif de sayılmaz.
    g.transfers.offers.push(offer(9005, { kind: 'renew', from: user, status: 'countered' }));
    expect([...openDecisions(g)].sort()).toEqual([9001, 9002]);
    g.transfers.offers.find((o) => o.id === 9001)!.status = 'withdrawn';
    expect(runQuery(g, 'shell').decisions).toBe(1);
    expect(flagged()).toBe(0);
  });
});
