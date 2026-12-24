import { describe, expect, it } from 'vitest';
import { ageOn } from '../core/gameDate';
import { newGame, playUntilSeason } from '../testkit';
import { BALANCE } from '../balance';
import { aiPotential, aiUpside, estimatePa, perceivedPotential } from './insight';

describe('YZ kararlarında potansiyel: gizli PA okunmaz', () => {
  it('rakip kulüp için gerçek PA ne olursa olsun karar potansiyeli aynıdır; kullanıcı kulübü eski tahmini kullanır', () => {
    const g = newGame('ai-potansiyel');
    const user = g.clubs[g.user.clubId]!;
    const rival = g.clubs.find((c) => c.id !== user.id)!;
    const young = g.players.filter((p) => p.clubId === rival.id).slice(0, 8);
    expect(young.length).toBeGreaterThan(3);
    let userMoved = 0;
    for (const p of young) {
      const before = aiPotential(g, rival, p);
      expect(before).toBe(perceivedPotential(g, rival, p));
      const userBefore = aiPotential(g, user, p);
      const real = p.pa;
      p.pa = Math.min(200, p.ca + 60);
      expect(aiPotential(g, rival, p), 'rakip: PA değişince değişmez').toBe(before);
      p.pa = p.ca;
      expect(aiPotential(g, rival, p)).toBe(before);
      // Kullanıcının kendi tahmini (ekrandaki gözlemci raporu) gerçek PA'ya bağlı kalır.
      expect(aiPotential(g, user, p)).toBe(estimatePa(g, user, p));
      if (aiPotential(g, user, p) !== userBefore) userMoved++;
      p.pa = real;
    }
    expect(userMoved).toBeGreaterThan(0);
  });

  it('algılanan potansiyel bugünkü yeteneğin altına inmez ve 200 ile sınırlıdır', () => {
    const g = newGame('ai-potansiyel-2');
    const rival = g.clubs[(g.user.clubId + 1) % g.clubs.length]!;
    for (const p of g.players.slice(0, 200)) {
      const v = perceivedPotential(g, rival, p);
      expect(v).toBeGreaterThanOrEqual(p.ca);
      expect(v).toBeLessThanOrEqual(200);
    }
  });

  it('algılanan potansiyel nüfus düzeyinde yanlısız: her yaş kovasında ortalama hata (algılanan − gerçek) ±2,5 CA içinde (başlangıç ve üç sezon sonra)', () => {
    // Ölçü yalnız testte gerçek PA'ya bakar; motor yolu PA'yı okumaz. Önsel (`insight.paPrior`) yaşa göre nüfus ortalamasıdır:
    // bireysel sapma kalır (gerçekçi), ama sistematik düşük / yüksek tahmin olmaz (önceki ölçüm: gençte −10, 22–27 yaşta −3…−6).
    // Ortalama dört dünyanın oyuncuları birlikte sayılarak alınır: tek dünyada 16–18 yaş ~110 oyuncudur ve ortalaması dünyadan dünyaya
    // −0,1 ile +2,8 arasında oynar (12 tohum), yani tek tohum yanlılığı değil o dünyanın çekilişini ölçer. Sınır aynı: 2,5.
    const worlds = ['denge-2026', 'yan-1', 'yan-2', 'yan-3'].map((seed) => newGame(seed));
    const buckets = [[16, 18], [19, 21], [22, 24], [25, 27], [28, 45]] as const;
    for (const ahead of [0, 3]) {
      const sums = buckets.map(() => ({ n: 0, sum: 0 }));
      for (const g of worlds) {
        if (ahead > 0) playUntilSeason(g, g.season + ahead);
        for (const p of g.players) {
          if (p.clubId === null || p.clubId === g.user.clubId) continue;
          const club = g.clubs[p.clubId]!;
          const age = ageOn(p.birth, g.today);
          const k = buckets.findIndex(([lo, hi]) => age >= lo && age <= hi);
          if (k < 0) continue;
          sums[k]!.n++;
          sums[k]!.sum += perceivedPotential(g, club, p) - p.pa;
        }
      }
      buckets.forEach(([lo, hi], k) => {
        const { n, sum } = sums[k]!;
        if (n < 30 * worlds.length) return; // dünya başında 16–18 yaşta dünya başına ~15 oyuncu var: ortalama anlamsız
        expect(Math.abs(sum / n), `yaş ${lo}–${hi}, +${ahead} sezon (n=${n})`).toBeLessThanOrEqual(2.5);
      });
    }
  }, 300_000);

  it('algılanan potansiyel bireyleri ayırır: gerçek açıkla yaş etkisi çıkarılınca anlamlı pozitif sıra ilişkisi, ama gizli tahminden (estimatePa) zayıf', () => {
    // Ölçü yalnız testte gerçek PA'ya bakar. Önsel yaşa bağlıdır; bireyi ayıran gözlenebilir kanıt gelişim hızıdır (caLog) ve
    // yaşıtlarına göre yetenektir. İlişki, yaş ortalaması çıkarılarak ölçülür (yoksa yaş tek başına yüksek çıkardı).
    const g = newGame('denge-2026');
    playUntilSeason(g, g.season + 3);
    const rows: { age: number; truth: number; seen: number; est: number }[] = [];
    for (const p of g.players) {
      if (p.clubId === null || p.clubId === g.user.clubId) continue;
      const age = ageOn(p.birth, g.today);
      if (age > 24) continue;
      const club = g.clubs[p.clubId]!;
      rows.push({ age, truth: p.pa - p.ca, seen: perceivedPotential(g, club, p) - p.ca, est: estimatePa(g, club, p) - p.ca });
    }
    expect(rows.length).toBeGreaterThan(300);
    const centered = (pick: (r: (typeof rows)[number]) => number): number[] => {
      const sum = new Map<number, { s: number; n: number }>();
      for (const r of rows) {
        const e = sum.get(r.age) ?? { s: 0, n: 0 };
        e.s += pick(r);
        e.n++;
        sum.set(r.age, e);
      }
      return rows.map((r) => pick(r) - sum.get(r.age)!.s / sum.get(r.age)!.n);
    };
    const ranks = (xs: number[]): number[] => {
      const order = xs.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0]);
      const out = new Array<number>(xs.length).fill(0);
      for (let i = 0; i < order.length;) {
        let j = i;
        while (j + 1 < order.length && order[j + 1]![0] === order[i]![0]) j++;
        for (let k = i; k <= j; k++) out[order[k]![1]] = (i + j) / 2;
        i = j + 1;
      }
      return out;
    };
    const spearman = (a: number[], b: number[]): number => {
      const ra = ranks(a);
      const rb = ranks(b);
      const n = a.length;
      const ma = ra.reduce((x, y) => x + y, 0) / n;
      const mb = rb.reduce((x, y) => x + y, 0) / n;
      let sab = 0;
      let saa = 0;
      let sbb = 0;
      for (let i = 0; i < n; i++) {
        sab += (ra[i]! - ma) * (rb[i]! - mb);
        saa += (ra[i]! - ma) * (ra[i]! - ma);
        sbb += (rb[i]! - mb) * (rb[i]! - mb);
      }
      return sab / Math.sqrt(saa * sbb);
    };
    const truth = centered((r) => r.truth);
    const seen = spearman(centered((r) => r.seen), truth);
    const est = spearman(centered((r) => r.est), truth);
    expect(seen, 'algılanan upside − gerçek upside (yaş çıkarılmış)').toBeGreaterThan(0.3);
    expect(seen, 'gizli PA sızıntısı yok: gürültülü gerçek tahminden zayıf').toBeLessThan(est);
  });

  it('umut vadeden kararı: önsel tek başına aday yapmaz; geç gelişen (düşük CA, hızlı gelişim) aday kalır, gelişimi duran genç düşer; gerçek PA sonucu değiştirmez', () => {
    const g = newGame('ac-aday');
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    const p = g.players.find((q) => q.clubId === club.id)!;
    const need = BALANCE.squadPlan.prospectUpside;
    // 21 yaşında (yaşıtların ortalama CA'sı ≈ 94): yaş tam 21 olana dek doğum günü ayarlanır.
    p.birth = g.today - 21 * 365 - 120;
    while (ageOn(p.birth, g.today) > 21) p.birth += 30;
    while (ageOn(p.birth, g.today) < 21) p.birth -= 30;
    expect(ageOn(p.birth, g.today)).toBe(21);
    const verdict = (ca: number, log: number[]): number => {
      p.ca = ca;
      p.caLog = log;
      return aiUpside(g, club, p);
    };
    // Geç gelişen: düşük CA ama son iki sezonda yaşıtlarından hızlı artış → aday.
    const late = verdict(70, [70, 61, 53]);
    expect(late, 'geç gelişen').toBeGreaterThanOrEqual(need);
    // Aynı CA, gelişimi duran genç (erken zirve) → aday değil.
    expect(verdict(70, [70, 70, 70]), 'gelişimi duran').toBeLessThan(need);
    // Yaşıtları düzeyinde, CA geçmişi olmayan 21 yaşında: yaş önseli tek başına aday yapmaz.
    expect(verdict(94, [94]), 'önsel tek başına').toBeLessThan(need);
    expect(verdict(94, [94, 94, 93]), 'erken zirve').toBeLessThan(need);
    // Gerçek PA sonucu değiştirmez.
    const base = verdict(70, [70, 61, 53]);
    p.pa = Math.min(200, p.ca + 60);
    expect(aiUpside(g, club, p)).toBe(base);
    p.pa = p.ca;
    expect(aiUpside(g, club, p)).toBe(base);
  });
});
