import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { P } from '../model/attrs';
import type { Player } from '../model/state';
import { rollDev } from './devProfile';
import { developPlayer } from './develop';
import { createPlayer } from './generate';

const WEEKS = 52;

function young(id: number, pos: number, age: number, ca: number, pa: number, dev: number): Player {
  const rng = deriveRng('gelisim-model', 'uret', id);
  const p = createPlayer(rng, { id, first: 'a', last: 'b', nation: 0, pos, age, ca, pa, today: 0 });
  p.dev = dev;
  return p;
}

/** Oyuncuyu `years` yıl haftalık geliştirir. */
function grow(p: Player, years: number, seed: string, plan = { rate: 1, team: 0, own: 0 }, training = 5): number[] {
  const rng = deriveRng('gelisim-model', seed, p.id);
  const trace: number[] = [];
  let today = 0;
  for (let y = 0; y < years; y++) {
    for (let w = 0; w < WEEKS; w++) {
      developPlayer(rng, p, today, training, plan, 0);
      today += 7;
    }
    trace.push(p.ca);
  }
  return trace;
}


describe('gelişim modeli: profil ve etkenler', () => {
  it('PA tavandır: yüksek ulaşma eğilimi ve sıçrama bile CA\'yı PA\'nın üstüne taşımaz', () => {
    for (let id = 0; id < 20; id++) {
      const p = young(id, P.MC, 17, 90, 120, rollDev(deriveRng('gelisim-model', 'dev', id)));
      grow(p, 12, 'tavan');
      expect(p.ca).toBeLessThanOrEqual(p.pa);
      expect(p.pa).toBe(120);
    }
  });

  it('aynı PA ve başlangıç, farklı profil → farklı gerçekleşen gelişim (PA hedef değil)', () => {
    const closed: number[] = [];
    for (let id = 0; id < 80; id++) {
      const p = young(id, P.MC, 16, 90, 130, rollDev(deriveRng('gelisim-model', 'dev2', id)));
      const start = p.ca;
      grow(p, 12, 'fark');
      closed.push((p.ca - start) / (130 - start));
    }
    closed.sort((a, b) => a - b);
    expect(closed[closed.length - 1]!).toBeLessThanOrEqual(1);
    // Bir kısmı potansiyelinden belirgin geride kalır (kapanan boşluk < %55), bir kısmı neredeyse tamamlar (> %80).
    expect(closed.filter((c) => c < 0.55).length).toBeGreaterThan(3);
    expect(closed.filter((c) => c > 0.8).length).toBeGreaterThan(3);
  });

  it('geç olgunlaşan 22-26 yaşta erkenden daha çok kazanır; erken olgunlaşan 28+ yaşta daha çok kaybeder', () => {
    const base = deriveRng('gelisim-model', 'dev3', 1);
    const dev = rollDev(base);
    const early = (dev & ~7) | 0; // zaman −2
    const late = (dev & ~7) | 5; // zaman +3
    let lateGain = 0;
    let earlyGain = 0;
    let lateLoss = 0;
    let earlyLoss = 0;
    for (let id = 0; id < 12; id++) {
      const a = young(id, P.MC, 16, 80, 140, early);
      const b = young(id, P.MC, 16, 80, 140, late);
      const ta = grow(a, 16, 'zaman');
      const tb = grow(b, 16, 'zaman');
      // 16..: indeks 0 = 17 yaşı sonu. 22→26 (indeks 5..9).
      earlyGain += ta[9]! - ta[5]!;
      lateGain += tb[9]! - tb[5]!;
      earlyLoss += ta[9]! - ta[15]!;
      lateLoss += tb[9]! - tb[15]!;
    }
    expect(lateGain).toBeGreaterThan(earlyGain);
    expect(earlyLoss).toBeGreaterThan(lateLoss);
  });

  it('kaleci stoperden, stoper kanattan geç olgunlaşır: 20-23 yaş kazancı', () => {
    const dev = (rollDev(deriveRng('gelisim-model', 'dev4', 1)) & ~7) | 2; // zaman 0
    const gain = (pos: number): number => {
      let sum = 0;
      for (let id = 0; id < 14; id++) {
        const p = young(id, pos, 16, 80, 140, dev);
        const t = grow(p, 8, 'mevki');
        sum += t[7]! - t[3]!;
      }
      return sum;
    };
    expect(gain(P.GK)).toBeGreaterThan(gain(P.AML));
    expect(gain(P.DC)).toBeGreaterThan(gain(P.AML));
  });

  it('etkenler: uzun sakatlık, düşük profesyonellik ve zayıf tesis gelişimi yavaşlatır; iyi hoca hızlandırır', () => {
    const dev = (rollDev(deriveRng('gelisim-model', 'dev5', 1)) & ~7) | 2;
    const run = (tweak: (p: Player) => void, plan = { rate: 1, team: 0, own: 0 }, training = 5): number => {
      let sum = 0;
      for (let id = 0; id < 12; id++) {
        const p = young(id, P.MC, 17, 90, 140, dev);
        tweak(p);
        const t = grow(p, 4, 'etken', plan, training);
        sum += t[3]!;
      }
      return sum / 12;
    };
    const none = run(() => undefined);
    const hurt = run((p) => { p.injury = { kind: 1, until: 400_000 }; });
    const lazy = run((p) => { p.hidden[3] = 2; });
    const pro = run((p) => { p.hidden[3] = 19; });
    const poor = run(() => undefined, { rate: 1, team: 0, own: 0 }, 1);
    const good = run(() => undefined, { rate: 1.15, team: 0, own: 0 });
    expect(hurt).toBeLessThan(none - 3);
    expect(lazy).toBeLessThan(none);
    expect(pro).toBeGreaterThan(none);
    expect(poor).toBeLessThan(none);
    expect(good).toBeGreaterThan(none);
  });

  it('performans: iyi maç puanları genci hızlandırır, kötüler yavaşlatır; yaşlıda etkisi yok', () => {
    const dev = (rollDev(deriveRng('gelisim-model', 'dev6', 1)) & ~7) | 2;
    const run = (form: number[], age: number): number => {
      let sum = 0;
      for (let id = 0; id < 14; id++) {
        const p = young(id, P.MC, age, 90, 140, dev);
        p.form = form.slice();
        sum += grow(p, 2, 'form')[1]! - 90;
      }
      return sum / 14;
    };
    expect(run([80, 80, 80, 80, 80], 18)).toBeGreaterThan(run([50, 50, 50, 50, 50], 18));
    expect(run([80, 80, 80, 80, 80], 27)).toBeCloseTo(run([50, 50, 50, 50, 50], 27), 5);
  });

  it('gözlenebilir eğilim gelişen oyuncuda pozitif, yaşlanan oyuncuda negatif; PA ve profil açığa çıkmaz', () => {
    const p = young(1, P.MC, 17, 90, 140, rollDev(deriveRng('gelisim-model', 'dev7', 1)));
    grow(p, 1, 'egilim');
    expect(p.trend ?? 0).toBeGreaterThan(0);
    const old = young(2, P.MC, 36, 120, 120, (rollDev(deriveRng('gelisim-model', 'dev7', 2)) & ~7) | 2);
    grow(old, 1, 'egilim');
    expect(old.trend ?? 0).toBeLessThan(0);
  });

  it('profili olmayan (eski kayıt) oyuncu ilk gelişimde sabit bir profil alır ve tekrarında aynı kalır', () => {
    const p = young(5, P.DC, 19, 100, 130, 0);
    delete p.dev;
    const rng = deriveRng('gelisim-model', 'eski', 1);
    developPlayer(rng, p, 0, 5);
    const dev = p.dev;
    expect(dev).toBeDefined();
    developPlayer(rng, p, 7, 5);
    expect(p.dev).toBe(dev);
  });

  it('denge katsayıları: olgunlaşma olasılıkları birikimli ve 1\'de biter', () => {
    const odds = BALANCE.develop.profile.timingOdds;
    for (let i = 1; i < odds.length; i++) expect(odds[i]!).toBeGreaterThan(odds[i - 1]!);
    expect(odds[odds.length - 1]).toBe(1);
  });
});
