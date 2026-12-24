import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { Club, GameState, Player } from '../model/state';
import { rankInSquad } from '../player/groups';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { TRANSFER_ID } from './identity';
import { isWindowOpen } from './market';
import { aiPeakSale, aiTriggerClause } from './sales';
import { cashDeal } from './deal';

const CI = BALANCE.clubIdent;
const M = 1_000_000;

function setAge(g: GameState, p: Player, age: number): void {
  p.birth = g.today - age * 365 - 120;
}

describe('geliştir-sat kulübünün olgunluk satışı (C8.1 satış yanı)', () => {
  it('olgunluk yaşındaki değerli oyuncu daha itibarlı ve ödeyebilen kulübe satılır; para el değiştirir; masada teklifi olan satılmaz', () => {
    const g = newGame('t1-zirve');
    g.meta.startDay -= 400; // bekleme en erken kariyer başından sayılır (`marketTenure`)
    expect(isWindowOpen(g)).toBe(true);
    const seller = [...g.clubs].filter((c) => c.id !== g.user.clubId).sort((a, b) => a.rep - b.rep || a.id - b.id)[0]!;
    seller.ident = { transfer: TRANSFER_ID.develop, youth: 2, profile: 0 };
    const squad = squadOf(g, seller);
    for (const p of squad) {
      setAge(g, p, 31);
      p.joined = g.today - 400;
    }
    // Kadronun en iyisi (alıcıların kadro düzeyine yetişen tek oyuncu) olgunluk yaşında tek aday.
    const target = squad.sort((a, b) => rankInSquad(squad, a) - rankInSquad(squad, b))[0]!;
    setAge(g, target, 26);
    // Serbestler uzun süredir kulüpsüz: en küçük kulüp de yedeğini serbest piyasadan bulabilir (satıcının yedeği testin konusu değil).
    for (const p of g.players) if (p.clubId === null) p.joined = g.today - 400;
    target.value = 3 * M;
    for (const c of g.clubs) {
      if (c.rep <= seller.rep || c.id === g.user.clubId) continue;
      c.fin.transferBudget = 50 * M;
      c.fin.balance = 60 * M;
      c.fin.stress = 0;
      c.fin.wageBudget += 1_000_000;
    }
    const blocked = JSON.parse(JSON.stringify(g)) as GameState;
    blocked.transfers.offers.push({
      id: blocked.transfers.nextOfferId++, kind: 'transfer', player: target.id, from: blocked.user.clubId, to: seller.id, terms: cashDeal(M), counter: null, rounds: 0, contract: null, talks: null, rivals: [], day: blocked.today, status: 'pending',
    });
    expect(aiPeakSale(blocked, blocked.clubs[seller.id]!)).toBe(false);

    const before = seller.fin.balance;
    expect(aiPeakSale(g, seller)).toBe(true);
    expect(target.clubId).not.toBe(seller.id);
    const buyer: Club = g.clubs[target.clubId!]!;
    expect(buyer.rep).toBeGreaterThan(seller.rep);
    const record = g.transfers.history[g.transfers.history.length - 1]!;
    expect(record).toMatchObject({ player: target.id, from: seller.id, to: buyer.id, kind: 'transfer' });
    expect(record.fee).toBeGreaterThan(0);
    expect(seller.fin.balance).toBeGreaterThan(before);
  });
});

describe('YZ kulübü kullanıcının oyuncusunun serbest kalma bedelini öder (B4.3)', () => {
  it('maddesi bütçeye sığan, kadrosunu güçlendiren oyuncuyu alır; kullanıcı reddedemez, haber gelir', () => {
    const g = newGame('t1-madde');
    const user = g.clubs[g.user.clubId]!;
    const club = [...g.clubs].filter((c) => c.id !== user.id).sort((a, b) => b.rep - a.rep || a.id - b.id)[0]!;
    club.fin.transferBudget = 80 * M;
    club.fin.balance = 100 * M;
    club.fin.stress = 0;
    club.fin.wageBudget += 2_000_000;
    const mine = squadOf(g, user).sort((a, b) => b.ca - a.ca || a.id - b.id);
    const star = mine[0]!;
    star.nation = club.nation;
    star.injury = null;
    star.contract!.clause = 5 * M;
    const average = star.ca - CI.clauseGain;
    // Bütçe maddeye yetmiyorsa ödemez.
    expect(aiTriggerClause(g, club, mine, average, 4 * M)).toBe(false);
    expect(star.clubId).toBe(user.id);
    expect(aiTriggerClause(g, club, mine, average, 10 * M)).toBe(true);
    expect(star.clubId).toBe(club.id);
    const record = g.transfers.history[g.transfers.history.length - 1]!;
    expect(record).toMatchObject({ player: star.id, from: user.id, to: club.id, fee: 5 * M, kind: 'transfer' });
    expect(g.inbox.some((m) => m.key === 'inbox.clauseTriggered')).toBe(true);
  });
});
