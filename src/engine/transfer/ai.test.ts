import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { wageBill } from '../finance/finance';
import { stateProblems } from '../model/integrity';
import { deriveRng } from '../core/rng';
import { GROUP_TARGET, groupOf } from '../player/groups';
import { newGame, play, playUntilSeason } from '../testkit';
import { squadOf } from '../world/lookup';
import { aiForcedSale, isFreeStar, rivalOrder, spendable, squadAverage, squadNeed, transferDay } from './ai';
import { askingPrice } from './market';
import { foreignCount, foreignLimit } from './market';

const T = BALANCE.transfer;

describe('kadro ihtiyacı', () => {
  it('sayıca eksik grup önce gelir; eksik yoksa kalite takviyesi kadro ortalamasına göre aranır', () => {
    const g = newGame('ihtiyac');
    const squad = squadOf(g, g.clubs[3]!);
    const withoutKeepers = squad.filter((p) => groupOf(p) !== 0);
    const need = squadNeed(deriveRng('t', 1), withoutKeepers);
    expect(need).toMatchObject({ group: 0, shortage: true });
    expect(need.minCa).toBeLessThan(squadAverage(withoutKeepers));
    // Her grupta hedef sayıda oyuncusu olan kadro.
    const full = GROUP_TARGET.flatMap((target, group) => g.players.filter((p) => groupOf(p) === group).slice(0, target));
    let quality = 0;
    for (let n = 0; n < 40; n++) {
      const other = squadNeed(deriveRng('t', n), full);
      expect(other.shortage).toBe(false);
      if (other.group >= 0) {
        quality++;
        expect(other.minCa).toBeGreaterThanOrEqual(squadAverage(full) - 2);
      }
    }
    expect(quality).toBeGreaterThan(0);
  });

  it('harcanabilir para transfer bütçesini ve kasayı aşmaz', () => {
    const g = newGame('harcama');
    const club = g.clubs[0]!;
    club.fin.transferBudget = 5_000_000;
    club.fin.balance = 2_000_000;
    expect(spendable(club)).toBe(2_000_000);
    club.fin.balance = -1;
    expect(spendable(club)).toBe(0);
  });
});

describe('YZ pazarı', () => {
  it('dönem boyunca transferler olur; kadrolar sınırlar içinde, bütçeler aşılmadan ve durum tutarlı kalır', () => {
    const g = newGame('yz-pazar', 10);
    for (let day = 0; day < 60; day++) {
      g.today++;
      transferDay(g);
    }
    const moves = g.transfers.history.filter((t) => t.kind === 'transfer' || t.kind === 'free');
    expect(moves.length).toBeGreaterThanOrEqual(3);
    expect(stateProblems(g)).toEqual([]);
    for (const club of g.clubs) {
      expect(club.squad.length).toBeLessThanOrEqual(T.squadMax);
      expect(club.squad.length).toBeGreaterThanOrEqual(T.squadMin - 2);
      if (club.id !== 10) expect(wageBill(g, club)).toBeLessThanOrEqual(club.fin.wageBudget * 1.02);
    }
    // Kullanıcının oyuncuları yalnızca kullanıcının onayıyla ayrılır.
    expect(g.clubs[10]!.squad).toHaveLength(BALANCE.world.squadSize);
  });

  it('dönem kapalıyken kulüpler arası transfer ve kiralama olmaz', () => {
    const g = newGame('kapali', 10);
    g.transfers.window = 0;
    for (let day = 0; day < 60; day++) {
      g.today++;
      transferDay(g);
    }
    expect(g.transfers.history.filter((t) => t.kind === 'transfer' || t.kind === 'loan')).toHaveLength(0);
  });

  it('bir sezonda gençler kiralık gider ve sezon sonunda döner; ön anlaşmalar tamamlanır', () => {
    const g = newGame('yz-sezon', 10);
    play(g, 215);
    const loans = g.transfers.history.filter((t) => t.kind === 'loan').length;
    expect(loans).toBeGreaterThan(0);
    const onLoan = g.players.filter((p) => p.loan !== null);
    expect(onLoan.length).toBeGreaterThan(0);
    for (const club of g.clubs) expect(club.loanedOut.length).toBeLessThanOrEqual(T.loansOut);
    expect(stateProblems(g)).toEqual([]);
    play(g, 135);
    const pre = g.players.filter((p) => p.pre !== null).length;
    playUntilSeason(g, g.season + 1);
    expect(g.players.filter((p) => p.loan !== null && p.loan.until < g.today)).toHaveLength(0);
    expect(g.players.filter((p) => p.pre !== null)).toHaveLength(0);
    expect(pre).toBeGreaterThanOrEqual(0);
    for (const club of g.clubs) {
      expect(club.squad.length).toBeGreaterThanOrEqual(16);
      expect(club.squad.length).toBeLessThanOrEqual(T.squadMax + 2);
    }
    expect(stateProblems(g)).toEqual([]);
  }, 120000);
});

describe('yabancı sınırı ve YZ', () => {
  it('iki sezon boyunca hiçbir YZ kulübü ülkesinin yabancı sınırını aşmaz', () => {
    const g = newGame('yabanci-yz', 5);
    for (const season of [2027, 2028]) {
      playUntilSeason(g, season);
      for (const club of g.clubs) {
        const limit = foreignLimit(g, club);
        if (limit > 0 && club.id !== g.user.clubId) expect(foreignCount(g, club)).toBeLessThanOrEqual(limit);
      }
    }
    // Ülkeler arası hareket sürer: kadrolarda yabancı oyuncu vardır.
    expect(g.clubs.reduce((n, c) => n + foreignCount(g, c), 0)).toBeGreaterThan(50);
    expect(stateProblems(g)).toEqual([]);
  }, 120000);
});

describe('zorunlu satış derinliği', () => {
  it('en değerli oyuncuların hiçbirine alıcı yoksa kriz kulübü sıradaki dilimden satılabilir oyuncuyu satar', () => {
    const g = newGame('zorunlu-derin');
    expect(g.transfers.window).not.toBe(0);
    for (const p of g.players) p.joined -= 60; // yeni katılan satılmaz kuralı bu testin konusu değil
    g.meta.startDay -= 60; // bekleme en erken kariyer başından sayılır (`marketTenure`)
    let sold = 0;
    for (const club of g.clubs.filter((c) => c.id !== g.user.clubId).slice(0, 12)) {
      const squad = squadOf(g, club).filter((p) => p.loan === null && g.today - p.joined >= 30).sort((a, b) => b.value - a.value || a.id - b.id);
      if (squad.length < T.forcedLook + 4) continue;
      club.fin.mustSell = 1e12;
      club.fin.stress = 2;
      // Alıcıların ödeme gücü, ilk dilimin en ucuz oyuncusunun kriz fiyatının altında; sonraki dilimdeki oyuncuya yeter.
      const price = (i: number) => Math.round(askingPrice(g, squad[i]!) * BALANCE.finance.crisisDiscount);
      const power = price(T.forcedLook + 1);
      if (power >= price(T.forcedLook - 1)) continue;
      for (const other of g.clubs) {
        if (other.id === club.id) continue;
        other.fin.transferBudget = power;
        other.fin.balance = Math.max(other.fin.balance, power);
      }
      const top = new Set(squad.slice(0, T.forcedLook).map((p) => p.id));
      const before = g.transfers.history.length;
      if (!aiForcedSale(g, deriveRng(g.meta.seed, 'test-zorunlu', club.id), club)) continue;
      const deal = g.transfers.history.slice(before).find((t) => t.from === club.id && t.kind === 'transfer')!;
      expect(top.has(deal.player)).toBe(false);
      expect(deal.fee).toBeLessThanOrEqual(power);
      sold++;
    }
    expect(sold).toBeGreaterThan(0);
  }, 120_000);
});

describe('serbest yıldız talipleri (V4.1 / DEGER)', () => {
  it('serbest yıldızda tarama sırası itibara göre azalan; sıradan oyuncuda kulüp sırası', () => {
    const g = newGame('deger-serbest');
    const star = squadOf(g, g.clubs[0]!)[0]!;
    star.ca = T.choice.freeStarCa;
    expect(isFreeStar(star)).toBe(false); // kulübü var
    star.clubId = null;
    expect(isFreeStar(star)).toBe(true);
    const order = rivalOrder(g, star);
    for (let i = 1; i < order.length; i++) expect(order[i - 1]!.rep).toBeGreaterThanOrEqual(order[i]!.rep);
    expect(order[0]!.rep).toBe(Math.max(...g.clubs.map((c) => c.rep)));
    star.ca = T.choice.freeStarCa - 1;
    expect(isFreeStar(star)).toBe(false);
    expect(rivalOrder(g, star)).toBe(g.clubs);
  });
});
