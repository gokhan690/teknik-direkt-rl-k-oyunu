/**
 * W1b: görüşme öncesi ücret beklentisi tek hesaptır (`signingEstimate`). Masa, süzgeç (`userAcquisition`) ve oyuncu ekranı
 * aynı rakamı gösterir; rakam oyuncunun söyleyeceği taleptir (en zor kişilik varsayımı değil). Masadaki oyuncuda birebir,
 * tanınan ve kendi oyuncusunda ilk turda imzalatan üst uç, az tanınanda ortalama kişilik.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { makeOffer } from '../index';
import type { GameState, Player } from '../model/state';
import { playerView } from '../views/squad';
import { wageInfoView } from '../views/wages';
import { newGame, newWorldGame } from '../testkit';
import { userAcquisition } from './acquisition';
import { proposeContract } from './offers';
import { isInterested, reservationFor, signingEstimate, weeklyEquivalent } from './contract';
import { renewContract } from './offers';
import { ownerOf } from './owner';
import { squadOf } from '../world/lookup';

const C = BALANCE.contract;
/** Yuvarlama payı: `raiseTo` talebin altında kalan yuvarlamayı bir basamak (%3 + yuvarlama) yukarı alır; yanıttaki talep de yuvarlanır. */
const ROUND = 1.05;

/** Oyuncuyu kişiliği görünecek kadar tanınmış sayarak çalıştırır (durum sonra eski hâline döner). */
const p60 = (g: GameState) => <T>(p: Player, run: () => T): T => {
  expect(g.players).toContain(p);
  const before = p.known;
  p.known = BALANCE.personality.knownToSee;
  try {
    return run();
  } finally {
    p.known = before;
  }
};

describe('görüşme öncesi ücret tahmini', () => {
  it('ücret düzeyleri boyunca: kişiliği görünen oyuncuda üst uç en yüksek ilk taleptir, az tanınanda ona yakındır; taban üst ucun altındadır', () => {
    const g = newGame('imza-tahmini');
    const club = g.clubs[g.user.clubId]!;
    const others = g.players.filter((p) => ownerOf(p) !== club.id && p.contract !== null).sort((a, b) => a.contract!.wage - b.contract!.wage || a.id - b.id);
    // Ücret sırasına yayılmış örnek: en düşükten en yükseğe.
    const sample = Array.from({ length: 60 }, (_, i) => others[Math.floor((i * (others.length - 1)) / 59)]!);
    const known = p60(g);
    for (const p of sample) {
      const est = signingEstimate(g, p, club);
      const firstAsk = reservationFor(g, p, club, est.terms) * (C.askBase + C.askSpread);
      // Az tanınan oyuncu: saklı kişilik ortalama sayılır; gerçek talep iki yöne de en çok kişilik payı kadar ayrılır.
      expect(weeklyEquivalent(p, est.terms) / firstAsk, `oyuncu ${p.id}`).toBeGreaterThan(0.75);
      expect(weeklyEquivalent(p, est.terms) / firstAsk, `oyuncu ${p.id}`).toBeLessThan(1.25);
      // Aynı oyuncu yeterince tanınınca (kişiliği profilde görünür) rakam gerçek talebidir: altında kalmaz, üstüne çıkmaz.
      const seen = known(p, () => signingEstimate(g, p, club));
      expect(firstAsk).toBeLessThanOrEqual(weeklyEquivalent(p, seen.terms) * 1.0005);
      expect(weeklyEquivalent(p, seen.terms)).toBeLessThanOrEqual(firstAsk * ROUND);
      expect(est.low).toBeLessThanOrEqual(est.high);
      // Talebin aralık dışına çıkabileceği yalnız kişiliği görünmeyen oyuncuda söylenir (ücret özeti ve masa).
      expect(est.firm).toBe(p.known >= BALANCE.personality.knownToSee);
      expect(seen.firm).toBe(true);
      expect(wageInfoView(g, p.id)!.demand!.loose).toBe(!est.firm);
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
      // Masaya oturunca form oyuncunun söyleyeceği talebin kendisiyle dolar; görüşme öncesi rakam ona yakındır.
      const form = playerView(g, p.id).market!;
      expect(form.wageLow).toBe(form.wageDemand);
      expect(est.high / form.wageDemand).toBeGreaterThan(0.8);
      expect(est.high / form.wageDemand).toBeLessThan(1.25);
      const answer = proposeContract(g, offer.id, form.ask);
      expect(answer.reason === 'wage' || answer.reason === 'walkedAway').toBe(false);
      // Boşa para yok: gönderilen paket oyuncunun ilk talebinin yuvarlama payından fazla üstünde değildir.
      expect(weeklyEquivalent(p, form.ask)).toBeLessThanOrEqual(answer.demand * ROUND);
    }
  });

  it('masada rakip kulüp varsa form rakibi geçen paketle dolar: olduğu gibi gönderilince ilk turda rakibe gitmez', () => {
    const g = newWorldGame('imza-rakip', 15, [0, 1], [0]);
    const club = g.clubs[g.user.clubId]!;
    club.fin.wageBudget = 1e9;
    // Kulübe sıcak bakmayan serbest oyuncu masaya oturmaz (`makeOffer` 'notInterested'): sahne, masaya oturanların en iyi 25'idir.
    const free = g.players.filter((p) => p.clubId === null && isInterested(g, p, club)).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 25);
    expect(free).toHaveLength(25);
    let raised = 0;
    let lost = 0;
    let withRival = 0;
    for (const p of free) {
      const s = JSON.parse(JSON.stringify(g)) as GameState;
      s.transfers.nextOfferId += p.id % 97;
      const offer = makeOffer(s, p.id, 0);
      const market = playerView(s, p.id).market!;
      if (offer.rivals.length === 0) {
        expect(market.rival).toBeNull();
        continue;
      }
      withRival++;
      expect(market.rival!.clubs).toBeGreaterThan(0);
      // Oyuncunun kendi talebi ayrıca durur; form ondan ucuza dolmaz.
      const plain = market.ask;
      const ask = market.rival!.ask;
      const q = JSON.parse(JSON.stringify(s)) as GameState;
      const first = proposeContract(q, offer.id, plain);
      if (first.reason === 'rival') {
        raised++;
        // Boşa para yok: form, reddeden oyuncunun söyleyeceği paketin aynısıdır.
        expect(ask).toEqual(first.ask ?? plain);
      } else expect(ask).toEqual(plain);
      const answer = proposeContract(s, offer.id, ask);
      // Makul hiçbir paketin yetmediği oyuncuda form bunu söyler (`beats` false); gerisinde ilk öneri rakibe gitmez.
      if (market.rival!.beats) expect(['', 'medical']).toContain(answer.reason);
      else {
        lost++;
        expect(answer.reason).toBe('rival');
        expect(answer.ask).toBeNull();
      }
    }
    expect(lost).toBeLessThan(withRival / 2);
    expect(withRival).toBeGreaterThan(5);
    expect(raised).toBeGreaterThan(2);
  });

  it('kendi oyuncusu: formu olduğu gibi gönderince ilk turda imzalar; fazlası ilk talebinin açılış payını geçmez', () => {
    const base = newGame('imza-yenileme');
    const ids = squadOf(base, base.clubs[base.user.clubId]!).filter((p) => p.contract && p.loan === null).map((p) => p.id);
    expect(ids.length).toBeGreaterThan(20);
    let over = 0;
    for (const id of ids) {
      base.clubs[base.user.clubId]!.fin.wageBudget = 1e9;
      const g = JSON.parse(JSON.stringify(base)) as GameState;
      g.transfers.nextOfferId += ids.indexOf(id); // her görüşmenin talep çekilişi teklif kimliğinden: örnek tek çekilişe takılmasın
      const p = g.players.find((x) => x.id === id)!;
      const form = playerView(g, id).renewal!;
      const answer = renewContract(g, id, form.ask);
      expect(answer.accepted, `oyuncu ${id}`).toBe(true);
      const ratio = weeklyEquivalent(p, form.ask) / answer.demand;
      expect(ratio, `oyuncu ${id}`).toBeLessThanOrEqual(((C.askBase + C.askSpread) / C.askBase) * ROUND);
      over += ratio;
    }
    expect(over / ids.length).toBeLessThan(1.07);
  });

  it('süren yenileme görüşmesinde rakam oyuncunun o turdaki talebidir', () => {
    const g = newGame('imza-tur');
    const club = g.clubs[g.user.clubId]!;
    club.fin.wageBudget = 1e9;
    const p = squadOf(g, club).find((x) => x.contract && x.loan === null)!;
    const form = playerView(g, p.id).renewal!;
    const first = renewContract(g, p.id, { ...form.ask, wage: Math.round(form.ask.wage * 0.85) });
    expect(first.accepted).toBe(false);
    const next = playerView(g, p.id).renewal!;
    expect(next.demand).toBeLessThan(form.demand);
    expect(next.demand / first.demand).toBeGreaterThan(0.99);
    expect(next.demand / first.demand).toBeLessThan(1.05);
    expect(renewContract(g, p.id, next.ask).accepted).toBe(true);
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
