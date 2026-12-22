import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { newGame } from '../testkit';
import type { GameState, Player } from '../model/state';
import { squadOf } from '../world/lookup';
import { wageDemandFor, wageInSeason } from './contract';
import { createGame } from '../sim/newGame';
import { playUntilSeason } from '../testkit';
import { wageDemand } from '../player/value';
import {
  anchorToStructure, baseDemand, clubIncome, estimateCurrentWage, freeAgentFactor, qualityWage, reputationFactor, softBeat, squadRankAt, squadRankSoft,
  squadWages, wageAtClub, wageRankOf, wageSlot,
  anchorWage,
  startFloor,
} from './wages';

const W = BALANCE.wage as unknown as { slotWeight: number };
const g: GameState = newGame('ucret-yapisi', 0);
const byRep = [...g.clubs].sort((a, b) => b.rep - a.rep);
const rich = byRep[0]!;
const poor = byRep[byRep.length - 1]!;

function withWeight<T>(w: number, fn: () => T): T {
  const saved = W.slotWeight;
  W.slotWeight = w;
  try {
    return fn();
  } finally {
    W.slotWeight = saved;
  }
}

describe('kulübün ücret yapısı', () => {
  it('sıra yükseldikçe pay azalır; yapının toplamı beklenen gelirin `slotPool` payıdır', () => {
    let sum = 0;
    let prev = Infinity;
    for (let r = 0; r < BALANCE.wage.slotCount; r++) {
      const slot = wageSlot(g, rich, r);
      expect(slot).toBeLessThanOrEqual(prev);
      prev = slot;
      sum += slot;
    }
    const pool = (clubIncome(g, rich) * BALANCE.wage.slotPool) / 52;
    expect(Math.abs(sum - pool) / pool).toBeLessThan(0.02);
    expect(wageSlot(g, rich, 0)).toBeGreaterThan(wageSlot(g, poor, 0));
  });

  it('kıta kupası geliri ücret yapısını ve talebi değiştirmez (her yıl garanti sayılmaz)', () => {
    const p = squadOf(g, poor)[0]!;
    const before = wageDemandFor(g, p, rich);
    const slot = wageSlot(g, rich, 0);
    rich.fin.euro += 80_000_000;
    rich.fin.prevEuro += 80_000_000;
    expect(wageDemandFor(g, p, rich)).toBe(before);
    expect(wageSlot(g, rich, 0)).toBe(slot);
    rich.fin.euro -= 80_000_000;
    rich.fin.prevEuro -= 80_000_000;
  });

  it('talep yapıya kısmen çekilir ve sınır içinde kalır; ağırlık 0 iken V3 tabanı', () => {
    for (const p of squadOf(g, rich).slice(0, 10)) {
      const base = baseDemand(g, p, rich);
      const anchored = anchorToStructure(g, rich, p, base);
      expect(anchored).toBeGreaterThanOrEqual(base * BALANCE.wage.slotClamp[0]! - 1e-6);
      expect(anchored).toBeLessThanOrEqual(base * BALANCE.wage.slotClamp[1]! + 1e-6);
      expect(withWeight(0, () => anchorToStructure(g, rich, p, base))).toBe(base);
    }
  });

  it('kuruluş alt sınırı yalnız kadronun yıldızlarına yüksektir ve sırayla iner; oyun içi sınır aynıdır', () => {
    const low = BALANCE.wage.slotClamp[0]!;
    expect(startFloor(0)).toBe(BALANCE.wage.startFloor);
    expect(startFloor(3)).toBe(BALANCE.wage.startFloor);
    expect(startFloor(7)).toBeCloseTo((BALANCE.wage.startFloor + low) / 2, 9);
    for (const rank of [11, 18, 30]) expect(startFloor(rank)).toBe(low);
    expect(anchorWage(100_000, 10_000, startFloor(0))).toBeCloseTo(BALANCE.wage.startFloor * 100_000, 6);
    expect(anchorWage(100_000, 10_000)).toBeCloseTo(low * 100_000, 6);
    expect(anchorWage(100_000, 900_000, startFloor(0))).toBe(100_000 * BALANCE.wage.slotClamp[1]!);
  });

  it('seçkin düzey düşünce talep oyuncu düzeyinden daha az düşer (gelir aynı kaldıkça)', () => {
    const star = [...squadOf(g, rich)].sort((a, b) => b.ca - a.ca)[0]!;
    const before = { base: baseDemand(g, star, rich), anchored: anchorToStructure(g, rich, star, baseDemand(g, star, rich)) };
    star.ca -= 4;
    const after = { base: baseDemand(g, star, rich), anchored: anchorToStructure(g, rich, star, baseDemand(g, star, rich)) };
    star.ca += 4;
    expect(after.base / before.base).toBeLessThan(0.9);
    expect(after.anchored / before.anchored).toBeGreaterThan(after.base / before.base);
  });

  it('kadro sırası ve ücret sırası', () => {
    const squad = squadOf(g, rich);
    const best = [...squad].sort((a, b) => b.ca - a.ca)[0]!;
    expect(squadRankAt(g, rich, best)).toBe(0);
    const wages = squadWages(g, rich);
    expect(wages[0]).toBeGreaterThanOrEqual(wages[wages.length - 1]!);
    expect(wageRankOf(wages, wages[0]! + 1)).toBe(0);
    expect(wageRankOf(wages, 0)).toBe(wages.filter((w) => w > 0).length);
  });
});

describe('serbestlik, önceki sözleşme ve tahmini mevcut ücret', () => {
  it('uzun süre kulüpsüz kalan oyuncu daha az ister; kısa sürede fark yok', () => {
    const free = g.players.find((p) => p.clubId === null && p.contract === null)!;
    const saved = free.joined;
    free.joined = g.today;
    expect(freeAgentFactor(g, free)).toBe(1);
    const fresh = wageDemandFor(g, free, rich);
    free.joined = g.today - 400;
    expect(freeAgentFactor(g, free)).toBeCloseTo(1 - BALANCE.wage.freeMax, 6);
    expect(wageDemandFor(g, free, rich)).toBeLessThan(fresh);
    free.joined = saved;
    const signed = squadOf(g, rich)[0]!;
    expect(freeAgentFactor(g, signed)).toBe(1);
  });

  it('önceki sözleşme talebin tabanıdır', () => {
    const p: Player = squadOf(g, poor).find((x) => x.contract && x.loan === null)!;
    const saved = p.contract!.wage;
    p.contract!.wage = 5_000_000;
    expect(wageDemandFor(g, p, poor)).toBeGreaterThanOrEqual(Math.round(5_000_000 * BALANCE.contract.renewFloor * 0.9));
    p.contract!.wage = saved;
  });

  it('tahmini mevcut ücret: kulüplü oyuncuda sayı, kulüpsüzde null; kişilikten bağımsız', () => {
    const p = squadOf(g, rich)[0]!;
    const est = estimateCurrentWage(g, p)!;
    expect(est).toBeGreaterThan(0);
    const saved = [...p.hidden];
    p.hidden.fill(20);
    expect(estimateCurrentWage(g, p)).toBe(est);
    p.hidden.splice(0, p.hidden.length, ...saved);
    expect(estimateCurrentWage(g, g.players.find((x) => x.clubId === null)!)).toBeNull();
  });
});

describe('V4.1 / EKONOMI: tahmini ücret CA ile sıçramaz (kesirli kadro sırası)', () => {
  const B = BALANCE.wage as unknown as { rankBlend: number; rankLead: number };

  /** Kadrodaki her oyuncunun CA'sı birer birer değiştirilerek ücret tahmininin en büyük göreli sıçraması. */
  function maxJump(clubs: typeof g.clubs): number {
    let worst = 0;
    for (const club of clubs) {
      for (const p of squadOf(g, club)) {
        if (!p.contract) continue;
        let prev = -1;
        for (let d = -6; d <= 6; d++) {
          const w = estimateCurrentWage(g, { ...p, ca: Math.max(1, p.ca + d) })!;
          if (prev > 0) worst = Math.max(worst, Math.abs(w / prev - 1));
          prev = w;
        }
      }
    }
    return worst;
  }

  function withBlend<T>(blend: number, fn: () => T): T {
    const saved = B.rankBlend;
    B.rankBlend = blend;
    try {
      return fn();
    } finally {
      B.rankBlend = saved;
    }
  }

  it('pay, CA farkı arttıkça sıçramadan artar; rankBlend 0 iken eski kesin üstündekiler kuralı', () => {
    let prev = -1;
    for (let d = -12; d <= 12; d += 0.5) {
      const v = softBeat(d);
      expect(v).toBeGreaterThanOrEqual(prev);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
      prev = v;
    }
    expect(softBeat(-B.rankLead)).toBe(0);
    expect(softBeat(2 * B.rankBlend)).toBe(1);
    expect(withBlend(0, () => [softBeat(-1), softBeat(0), softBeat(1)])).toEqual([0, 0, 1]);
    // CA'sı bir artınca sıra en çok bir kadro arkadaşı kadar iner (kesirli): eski kuralda eşit CA'lı kümede birden çok sıra atlardı.
    const squad = squadOf(g, rich);
    const p = squad[5]!;
    const r0 = squadRankSoft(g, rich, p);
    const r1 = squadRankSoft(g, rich, { ...p, ca: p.ca + 1 });
    expect(r1).toBeLessThanOrEqual(r0);
    expect(r0 - r1).toBeLessThan(2);
  });

  it('CA başına en büyük göreli ücret sıçraması eskisinden çok küçüktür ve %25\'i aşmaz', () => {
    const clubs = byRep.slice(0, 8);
    const old = withBlend(0, () => maxJump(clubs));
    const now = maxJump(clubs);
    expect(now).toBeLessThan(old);
    expect(now).toBeLessThan(0.25);
  });

  it('ücret CA ile tekdüze artar (küçük yuvarlama dışında düşmez)', () => {
    for (const p of squadOf(g, rich).slice(0, 12)) {
      let prev = 0;
      for (let d = -6; d <= 6; d++) {
        const w = estimateCurrentWage(g, { ...p, ca: Math.max(1, p.ca + d) })!;
        expect(w).toBeGreaterThanOrEqual(prev * 0.97);
        prev = w;
      }
    }
  });
});

describe('V8 / MAAS8: ücret tahmini modeli', () => {
  const clubsTop = byRep.slice(0, 10);

  it('yuvarlanmamış oyuncu düzeyi `wageDemand` ile yuvarlama payı içinde aynıdır (formül kaymasını yakalar)', () => {
    for (const p of g.players.slice(0, 600)) {
      const exact = qualityWage(p, g.today);
      const rounded = wageDemand(p, g.today);
      // roundMoney en çok yarım basamak: üç anlamlı hane (100'den küçük bölüm) → göreli en çok %5.
      expect(Math.abs(rounded / exact - 1)).toBeLessThan(0.051);
    }
  });

  it('CA başına göreli ücret sıçraması: %99\'u %10\'u, hepsi %13\'ü aşmaz (basamak etkisi yok)', () => {
    const steps: number[] = [];
    for (const club of clubsTop) {
      for (const p of squadOf(g, club)) {
        let prev = 0;
        for (let d = -8; d <= 8; d++) {
          const w = estimateCurrentWage(g, { ...p, ca: Math.max(1, p.ca + d) })!;
          if (prev > 0) steps.push(Math.abs(w / prev - 1));
          prev = w;
        }
      }
    }
    steps.sort((a, b) => a - b);
    expect(steps.length).toBeGreaterThan(2000);
    expect(steps[Math.floor(steps.length * 0.99)]!).toBeLessThan(0.1);
    expect(steps[steps.length - 1]!).toBeLessThan(0.13);
  });

  it('küçük CA değişimi küçük ücret değişimidir: ±2 CA, ücreti en çok %22 oynatır (kaynakta: eski basamaklı tarifede %50+)', () => {
    for (const club of clubsTop) {
      for (const p of squadOf(g, club)) {
        const mid = estimateCurrentWage(g, p)!;
        for (const d of [-2, 2]) {
          const w = estimateCurrentWage(g, { ...p, ca: p.ca + d })!;
          expect(Math.abs(w / mid - 1)).toBeLessThan(0.22);
        }
      }
    }
  });

  it('kulübün ekonomik gücü: aynı oyuncu zengin kulüpte daha çok ister; tek oyuncu gelirin `maxShare` payını aşmaz', () => {
    const star = [...g.players].sort((a, b) => b.ca - a.ca)[0]!;
    expect(baseDemand(g, star, rich)).toBeGreaterThan(baseDemand(g, star, poor) * 2);
    const cap = (clubIncome(g, poor) * BALANCE.wageModel.maxShare) / 52;
    expect(anchorToStructure(g, poor, star, baseDemand(g, star, poor))).toBeLessThanOrEqual(cap + 1e-6);
    for (const club of g.clubs) {
      for (const p of squadOf(g, club)) {
        if (p.loan) continue;
        expect(estimateCurrentWage(g, p)!).toBeLessThanOrEqual(Math.round((clubIncome(g, club) * BALANCE.wageModel.maxShare) / 52) * 1.03);
      }
    }
  });

  it('rol: aynı oyuncu kadronun başında ücret yapısının üst payını, kadronun sonunda alt payını ister (yetenek aynı)', () => {
    const squad = [...squadOf(g, rich)].sort((a, b) => b.ca - a.ca);
    const mid = squad[10]!;
    const star = { ...mid, id: -1, ca: squad[0]!.ca + 5 } as Player;
    const bench = { ...mid, id: -2, ca: squad[squad.length - 1]!.ca - 5 } as Player;
    // Aynı baz talep için yapıdaki sıra farkı: yıldız sırası yapının tepesinde.
    expect(squadRankSoft(g, rich, star)).toBeLessThan(squadRankSoft(g, rich, mid));
    expect(squadRankSoft(g, rich, mid)).toBeLessThan(squadRankSoft(g, rich, bench));
    expect(wageSlot(g, rich, squadRankSoft(g, rich, star))).toBeGreaterThan(wageSlot(g, rich, squadRankSoft(g, rich, bench)));
    expect(estimateCurrentWage(g, star)!).toBeGreaterThan(estimateCurrentWage(g, mid)!);
    expect(estimateCurrentWage(g, mid)!).toBeGreaterThan(estimateCurrentWage(g, bench)!);
  });

  it('oyuncu itibarı: milli maç sayısı ücreti `capsShare` × milli takım primi kadar artırır, `intlCaps` üstünde doygunlaşır', () => {
    const p = squadOf(g, rich)[3]!;
    const none = { ...p, caps: 0 } as Player;
    const capped = { ...p, caps: BALANCE.valueModel.intlCaps } as Player;
    const many = { ...p, caps: BALANCE.valueModel.intlCaps * 3 } as Player;
    expect(reputationFactor(none)).toBe(1);
    expect(reputationFactor(capped)).toBeCloseTo(1 + BALANCE.wage.capsShare * BALANCE.valueModel.intlMax, 9);
    expect(reputationFactor(many)).toBe(reputationFactor(capped));
    expect(baseDemand(g, capped, rich) / baseDemand(g, none, rich)).toBeCloseTo(reputationFactor(capped), 9);
  });

  it('lig seviyesi ayrıca çarpılmaz: ücret yalnız CA, yaş, form, itibar ve kulüp geliri üzerinden değişir', () => {
    // İki kulüp: gelir aynı ise (aynı itibar, aynı ülke) ücret aynı; ülke zenginliği tek kanaldan (gelir) girer.
    const p = squadOf(g, rich)[5]!;
    const a = baseDemand(g, p, rich);
    const same = { ...rich, id: 999 } as typeof rich;
    expect(baseDemand(g, p, same)).toBe(a);
  });

  it('kaynaklı (açıklanan) ücretler model ayarından bağımsızdır ve bir sezon sonra da aynıdır', () => {
    const B = BALANCE.wage as unknown as { rankBlend: number; rankLead: number; capsShare: number; slotWeight: number };
    const saved = { ...B };
    const pull = (state: GameState) => {
      const out = new Map<number, { wage: number; steps: string; start: number }>();
      for (const p of state.players) {
        // Kaynaklı ücret: açıklanan sözleşme yürürlükte ve tutarı çevrilmiş (aksi hâlde ücret oyunun tahminidir).
        const d = p.data?.deal;
        if (p.contract?.disclosed && d && d.verified === true && (d.wage !== null || (d.wages?.length ?? 0) > 0)) out.set(p.id, { wage: p.contract.wage, steps: JSON.stringify(p.contract.steps), start: p.contract.start });
      }
      return out;
    };
    const make = () => createGame({ seed: 'kaynakli-maas', managerName: 'T', clubId: 0, nations: [0, 1, 2, 3, 4, 5] });
    try {
      const base = make();
      const sourced = pull(base);
      expect(sourced.size).toBeGreaterThan(10);
      B.rankBlend = 0; B.rankLead = 0; B.capsShare = 0; B.slotWeight = 0;
      const other = pull(make());
      for (const [id, v] of sourced) expect(other.get(id)).toEqual(v);
      B.rankBlend = saved.rankBlend; B.rankLead = saved.rankLead; B.capsShare = saved.capsShare; B.slotWeight = saved.slotWeight;
      playUntilSeason(base, base.season + 1);
      for (const p of base.players) {
        const was = sourced.get(p.id);
        if (!was || !p.contract || p.contract.start !== was.start) continue;
        // Kaynaklı tarife sezon sezon kendi basamağına geçer (`steps`); basamaklar ve sabit ücret hiç değişmez.
        expect(JSON.stringify(p.contract.steps)).toBe(was.steps);
        if (p.contract.steps.length === 0) expect(p.contract.wage).toBe(was.wage);
        else expect(p.contract.wage).toBe(wageInSeason(p.contract, base.season));
      }
    } finally {
      Object.assign(B, saved);
    }
  }, 600_000);
});

describe('wageAtClub: kulüp bağlamlı beklenen ücret', () => {
  it('aynı genç zengin kulüpte yoksul kulüpten daha çok kazanır ve ham `wageDemand`dan farklı yapıya çekilir; tek yuvarlama sonda', () => {
    const youth = g.players.find((p) => p.clubId === rich.id && p.birth > g.today - 20 * 365)
      ?? g.players.find((p) => p.clubId === rich.id)!;
    const atRich = wageAtClub(g, rich, youth);
    const atPoor = wageAtClub(g, poor, youth);
    expect(atRich).toBeGreaterThan(atPoor);
    expect(atRich % 500 === 0 || atRich % 5000 === 0 || atRich % 100 === 0).toBe(true);
    // Kulübün gelirine göre tek oyuncu tavanı aşılmaz.
    expect(atPoor).toBeLessThanOrEqual(Math.ceil((clubIncome(g, poor) * BALANCE.wageModel.maxShare) / 52 * 1.03) + 5000);
    // Kadroda olmayan genç için de çalışır (kadro sırası kendisi sayılmadan).
    const copy = { ...youth, id: -77, clubId: null };
    expect(wageAtClub(g, rich, copy)).toBeGreaterThan(0);
    expect(wageDemand(youth, g.today)).toBeGreaterThan(0);
  });
});
