import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { marketContext, marketValue, noteInjury } from '../player/value';
import { newGame } from '../testkit';
import { userAcquisition } from '../transfer/acquisition';
import { askedYears } from '../transfer/contract';
import { compareView } from './compare';
import { playerView } from './squad';

describe('oyuncu ekranı: değer neden değişti (V4.1)', () => {
  it('yeni oyunda değer kaydı vardır; değişim yoksa neden de yoktur', () => {
    const g = newGame('deger-neden-1');
    const p = g.players.find((x) => x.clubId !== null && x.clubId !== g.user.clubId)!;
    const why = playerView(g, p.id).valueWhy!;
    expect(why).not.toBeNull();
    expect(why.basis).toBe('season');
    expect(why.fromSeason).toBe(g.season);
    expect(why.from).toBe(p.value);
    expect(why.reasons).toEqual([]);
    expect(why.other).toBe(0);
  });

  it('sakatlıktan düşen değerde ilk neden sakatlıktır; katkılar değişimi tam açıklar', () => {
    const g = newGame('deger-neden-2');
    const p = g.players.find((x) => x.clubId !== null && x.value > 3_000_000)!;
    const from = p.value;
    for (let i = 0; i < 6; i++) noteInjury(p, 60, true);
    p.value = marketValue(p, g.today, marketContext(g));
    const why = playerView(g, p.id).valueWhy!;
    expect(why.from).toBe(from);
    expect(why.to).toBe(p.value);
    expect(why.reasons[0]).toMatchObject({ key: 'injury' });
    expect(why.reasons[0]!.amount).toBeLessThan(0);
    expect(why.reasons.length).toBeLessThanOrEqual(BALANCE.valueModel.explainMax);
    expect(why.reasons.reduce((a, r) => a + r.amount, 0) + why.other).toBe(why.to - why.from);
  });

  it('kaydı olmayan oyuncuda (eski kayıttan) açıklama yoktur', () => {
    const g = newGame('deger-neden-3');
    const p = g.players.find((x) => x.clubId !== null)!;
    delete p.vh;
    expect(playerView(g, p.id).valueWhy).toBeNull();
  });
});

describe('karşılaştırma ekranı yıllık maliyeti (D11.1)', () => {
  it('başka kulübün oyuncusunda bonservis, istenecek sözleşme süresine bölünür (transfer masasıyla aynı edinme maliyeti)', () => {
    const g = newGame('deger-neden-4');
    const own = g.players.find((x) => x.clubId === g.user.clubId)!;
    const ages = new Set<number>();
    for (const p of g.players) {
      if (p.clubId === null || p.clubId === g.user.clubId || p.value < 1_000_000) continue;
      const years = askedYears(p, g.today);
      if (ages.has(years)) continue;
      ages.add(years);
      const acq = userAcquisition(g, p)!;
      const cost = compareView(g, { a: own.id, b: p.id })!.b!.cost!;
      expect(cost.basis).toBe('demand');
      expect(cost.years).toBe(years);
      expect(acq.years).toBe(years);
      expect(cost.fee).toBe(Math.round(acq.ask / years));
      const age = ageOn(p.birth, g.today);
      expect(years).toBe(age >= 33 ? 1 : age >= 30 ? 2 : 3);
    }
    expect([...ages].sort()).toEqual([1, 2, 3]);
  });
});
