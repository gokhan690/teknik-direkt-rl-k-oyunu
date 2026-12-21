/**
 * W1b: görüşme öncesi ücret tahmini tek hesaptır (`signingEstimate`). Masa, süzgeç (`userAcquisition`) ve oyuncu ekranı
 * aynı üst ucu gösterir; oyuncunun gerçek (saklı kişilikli) ilk talebi bu üst ucu geçmez.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { makeOffer } from '../index';
import { playerView } from '../views/squad';
import { newGame } from '../testkit';
import { userAcquisition } from './acquisition';
import { proposeContract } from './offers';
import { reservationFor, signingEstimate, weeklyEquivalent } from './contract';
import { ownerOf } from './owner';

const C = BALANCE.contract;

describe('görüşme öncesi ücret tahmini', () => {
  it('ücret düzeyleri boyunca: hak ettiği rolde gerçek ilk talep tahminin üst ucunu geçmez; taban üst ucun altındadır', () => {
    const g = newGame('imza-tahmini');
    const club = g.clubs[g.user.clubId]!;
    const others = g.players.filter((p) => ownerOf(p) !== club.id && p.contract !== null).sort((a, b) => a.contract!.wage - b.contract!.wage || a.id - b.id);
    // Ücret sırasına yayılmış örnek: en düşükten en yükseğe.
    const sample = Array.from({ length: 60 }, (_, i) => others[Math.floor((i * (others.length - 1)) / 59)]!);
    for (const p of sample) {
      const est = signingEstimate(g, p, club);
      const firstAsk = reservationFor(g, p, club, est.terms) * (C.askBase + C.askSpread);
      expect(firstAsk).toBeLessThanOrEqual(weeklyEquivalent(p, est.terms) * 1.0005);
      expect(est.low).toBeLessThanOrEqual(est.high);
      // Süzgeç ve oyuncu ekranı aynı hesabı gösterir.
      const acq = userAcquisition(g, p)!;
      expect(acq.wageHigh).toBe(est.high);
      expect(acq.wage).toBe(est.terms.wage);
      expect(playerView(g, p.id).market!.wageDemand).toBe(est.high);
    }
  });

  it('serbest oyuncu gösterilen üst uçla ilk turda imzalar', () => {
    const g = newGame('imza-serbest');
    const club = g.clubs[g.user.clubId]!;
    club.fin.wageBudget *= 4;
    const free = g.players.filter((p) => p.clubId === null).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 8);
    expect(free.length).toBeGreaterThan(0);
    for (const p of free) {
      const est = signingEstimate(g, p, club);
      const offer = makeOffer(g, p.id, 0);
      const answer = proposeContract(g, offer.id, est.terms);
      expect(answer.reason === 'wage' || answer.reason === 'walkedAway').toBe(false);
    }
  });

  it('rol değişince tahmin de değişir (formdaki rol başına üst uç)', () => {
    const g = newGame('imza-rol');
    const club = g.clubs[g.user.clubId]!;
    const p = g.players.find((x) => ownerOf(x) !== club.id && x.contract !== null && x.ca > 120)!;
    const byRole = playerView(g, p.id).market!.byRole;
    expect(byRole).toHaveLength(5);
    expect(new Set(byRole).size).toBeGreaterThan(1);
    expect(byRole[signingEstimate(g, p, club).role]).toBe(signingEstimate(g, p, club).high);
  });
});
