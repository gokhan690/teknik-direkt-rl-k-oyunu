import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { A, P } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { play, newGame } from '../testkit';
import { deservedRole, standardTerms } from '../transfer/contract';
import { cashDeal } from '../transfer/deal';
import { askingBreakdown, askingPrice, coolHeat, executeTransfer } from '../transfer/market';
import { toOverall } from '../views/common';
import { playerView } from '../views/squad';
import { squadOf } from '../world/lookup';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { createPlayer } from './generate';
import { groupOf } from './groups';
import { bestPosition, ratingAt } from './rating';
import {
  contractFactor, marketContext, marketValue, neutralHeat, valueBand, valueOf, wageDemand, withHeldFixtures, type MarketContext,
} from './value';

const TODAY = fromYmd(2026, 7, 1);
const E = BALANCE.economy;

function make(pos: number, age: number, ca: number, pa = ca, seed = 'v') {
  return createPlayer(deriveRng(`${seed}-${pos}-${age}-${ca}`, 'test'), { id: 1, first: 'A', last: 'B', nation: 0, pos, age, ca, pa, today: TODAY });
}

/** Tek kulüplü sahte bağlam: kulüp 0, `played` maç oynamış, sezon 34 maç. */
function ctxOf(played: number, heat = neutralHeat()): MarketContext {
  return { played: [played], total: [34], heat };
}

function withSeason(p: Player, mins: number, rated: number, avg: number): Player {
  return { ...p, clubId: 0, stats: { ...p.stats, apps: Math.round(mins / 90), mins, rated, ratingSum: rated * avg } };
}

describe('piyasa tahmini: herkesin gördüğü bilgiden doğar', () => {
  it('gizli potansiyel fiyattan okunamaz: aynı görünen iki oyuncunun tahmini, aralığı, maaş ve rol talebi aynıdır', () => {
    for (const age of [17, 19, 21, 23]) {
      const flat = make(P.AMC, age, 105, 105, 'gizli');
      const gem: Player = { ...flat, pa: 175 };
      expect(marketValue(gem, TODAY)).toBe(marketValue(flat, TODAY));
      expect(marketValue(withSeason(gem, 900, 10, 70), TODAY, ctxOf(20))).toBe(marketValue(withSeason(flat, 900, 10, 70), TODAY, ctxOf(20)));
      expect(valueBand(gem, TODAY)).toEqual(valueBand(flat, TODAY));
      expect(wageDemand(gem, TODAY)).toBe(wageDemand(flat, TODAY));
      const squad = Array.from({ length: 20 }, (_, i) => ({ ...make(P.MC, 26, 120 - i, 120 - i, `k${i}`), id: 100 + i }));
      expect(deservedRole(squad, gem, TODAY)).toBe(deservedRole(squad, flat, TODAY));
    }
  });

  it('istenen bedel gizli potansiyeli sızdırmaz: yalnızca potansiyeli değişen oyuncunun bedeli, değeri ve maaş beklentisi aynı kalır', () => {
    const g = newGame('deger-prim', 0);
    let checked = 0;
    for (const p of g.players) {
      if (p.clubId === null || p.clubId === g.user.clubId || ageOn(p.birth, g.today) > 23) continue;
      const before = askingBreakdown(g, p);
      const value = marketValue(p, g.today, marketContext(g));
      const wage = wageDemand(p, g.today);
      const pa = p.pa;
      for (const other of [p.ca, Math.min(200, p.ca + 40)]) {
        p.pa = other;
        expect(askingBreakdown(g, p)).toEqual(before);
        expect(marketValue(p, g.today, marketContext(g))).toBe(value);
        expect(wageDemand(p, g.today)).toBe(wage);
      }
      p.pa = pa;
      if (++checked >= 60) break;
    }
    expect(checked).toBe(60);
    // Bedel / tahmin oranı, herkesin gördüğü güç ve yaşla açıklanmayan potansiyelle ilişkili değildir: gözlemci fiyattan
    // potansiyeli çözemez. (Ham "pa − ca" korelasyonu ca üzerinden görünür güce bağlıdır; kaynaklı kadrolarla genç
    // üretilmiş oyuncu oranı değişince ham değer ~0.10'dan ~0.15'e çıkar, kısmi korelasyon ise ~0.08'den ~0.02'ye iner.)
    // Sözleşmenin kalan süresi de herkesin gördüğü bilgidir ve bedele girer: federasyon sözleşme kayıtlarıyla (veri
    // 2026.12.3) gerçek kadrolarda yüksek potansiyelli gençlerin sözleşmesi uzundur (yalnız güç ve yaşa göre kısmi
    // korelasyon 0,117; kalan süre de eklenince 0,056).
    const pas: number[] = [];
    const cas: number[] = [];
    const ages: number[] = [];
    const left: number[] = [];
    const ys: number[] = [];
    for (const p of g.players) {
      if (p.clubId === null || p.clubId === g.user.clubId || ageOn(p.birth, g.today) > 23 || p.value <= 0) continue;
      pas.push(p.pa);
      cas.push(p.ca);
      ages.push(ageOn(p.birth, g.today));
      left.push((p.contract?.end ?? g.today) - g.today);
      ys.push(askingPrice(g, p) / p.value);
    }
    const seen = [cas, ages, left];
    expect(Math.abs(correlation(residual(pas, seen), residual(ys, seen)))).toBeLessThan(0.1);
  });

  it('yaş, mevki, süre ve performans değeri değiştirir', () => {
    const base = make(P.MC, 26, 120);
    // Süre: aynı oyuncu, 20 maçın çoğunu oynayan ile kulübede kalan.
    const regular = marketValue(withSeason(base, 1700, 0, 0), TODAY, ctxOf(20));
    const benched = marketValue(withSeason(base, 150, 0, 0), TODAY, ctxOf(20));
    expect(regular).toBeGreaterThan(benched * 1.08);
    // Performans: aynı süre, 7,6 ortalama ile 6,0 ortalama.
    const shining = marketValue(withSeason(base, 1700, 19, 76), TODAY, ctxOf(20));
    const poor = marketValue(withSeason(base, 1700, 19, 60), TODAY, ctxOf(20));
    expect(shining).toBeGreaterThan(regular);
    expect(poor).toBeLessThan(regular);
    // Az maçlık parlama tam sayılmaz.
    const brief = marketValue(withSeason(base, 1700, 3, 76), TODAY, ctxOf(20));
    expect(brief).toBeLessThan(shining);
    // Sezon başında veri yokken süre ve performans nötrdür.
    expect(marketValue({ ...base, clubId: 0 }, TODAY, ctxOf(0))).toBe(marketValue(base, TODAY));
    // Mevki: aynı yetenekte forvet > stoper > kaleci.
    const at = (pos: number) => marketValue({ ...make(pos, 26, 120), contract: null }, TODAY);
    expect(at(P.ST)).toBeGreaterThan(at(P.DC));
    expect(at(P.DC)).toBeGreaterThan(at(P.GK));
    // Yaş: 30'undan sonra düşer.
    expect(marketValue(make(P.MC, 31, 120), TODAY)).toBeLessThan(marketValue(base, TODAY));
  });

  it('genç oyuncuda süre ve performans gelişme beklentisini büyütür', () => {
    const kid = make(P.AML, 18, 95, 95, 'genc');
    const playing = marketValue(withSeason(kid, 1500, 17, 71), TODAY, ctxOf(20));
    const waiting = marketValue(withSeason(kid, 0, 0, 0), TODAY, ctxOf(20));
    expect(playing).toBeGreaterThan(waiting * 1.15);
  });

  it('sözleşmenin kalan süresi değeri kademesiz etkiler', () => {
    expect(contractFactor(E.contractFull)).toBe(1);
    expect(contractFactor(2000)).toBe(1);
    expect(contractFactor(0)).toBeCloseTo(E.contractFloor, 6);
    let last = 1;
    const seen = new Set<number>();
    for (let days = E.contractFull; days >= 0; days -= 30) {
      const f = contractFactor(days);
      expect(f).toBeLessThanOrEqual(last);
      // Hiçbir ay tek başına %6'dan fazla düşürmez (eski modelde 365. günde %20, 183. günde %31 birden düşerdi).
      expect(last - f).toBeLessThan(0.06);
      last = f;
      seen.add(Math.round(f * 100));
    }
    expect(seen.size).toBeGreaterThan(15);
    const p = make(P.MC, 26, 120);
    const withEnd = (days: number): Player => ({ ...p, contract: { wage: 1000, start: TODAY - 100, end: TODAY + days, role: 1, clause: null, signing: 0, appFee: 0, goalBonus: 0, steps: [], wageSeason: 2026, agentBp: 0, option: 0, disclosed: false, relCut: 0 } });
    expect(marketValue(withEnd(900), TODAY)).toBeGreaterThan(marketValue(withEnd(400), TODAY));
    expect(marketValue(withEnd(400), TODAY)).toBeGreaterThan(marketValue(withEnd(120), TODAY));
  });

  it('tahmin aralığı genç ve az süre almış oyuncuda daha geniştir', () => {
    const width = (p: Player, ctx: MarketContext) => {
      const valued = { ...p, value: marketValue(p, TODAY, ctx) };
      const [lo, hi] = valueBand(valued, TODAY, ctx);
      expect(lo).toBeLessThanOrEqual(valued.value);
      expect(hi).toBeGreaterThanOrEqual(valued.value);
      return (hi - lo) / valued.value;
    };
    const veteran = width(withSeason(make(P.MC, 27, 120), 1700, 19, 68), ctxOf(20));
    const kidPlaying = width(withSeason(make(P.MC, 19, 100), 1700, 19, 68), ctxOf(20));
    const kidUnseen = width(withSeason(make(P.MC, 19, 100), 0, 0, 0), ctxOf(20));
    expect(kidPlaying).toBeGreaterThan(veteran * 1.5);
    expect(kidUnseen).toBeGreaterThan(kidPlaying * 1.2);
  });
});

/** Sahte transferler için: kulüp `from`un oyuncusunu `to`ya `ratio` × tahmin bedelle satar. */
function sell(g: GameState, p: Player, toId: number, ratio: number): number {
  const fee = Math.round(p.value * ratio);
  const to = g.clubs[toId]!;
  to.fin.balance += fee * 2;
  to.fin.transferBudget += fee * 2;
  executeTransfer(g, p, to, cashDeal(fee), standardTerms(g, p, to, 3));
  return fee;
}

describe('emsal bedeller ve gerçekleşen işlem', () => {
  it('pahalıya giden forvetler forvet değerlerini yükseltir, öbür mevkileri değil; çarpan zamanla söner', () => {
    const g = newGame('deger-emsal', 0);
    const forwards = g.players.filter((p) => p.clubId !== null && p.clubId > 3 && !p.loan && groupOf(p) === 5).slice(0, 12);
    const watchedSt = g.players.find((p) => p.clubId === 1 && groupOf(p) === 5)!;
    const watchedDc = g.players.find((p) => p.clubId === 1 && groupOf(p) === 1)!;
    const before = [marketValue(watchedSt, g.today, marketContext(g)), marketValue(watchedDc, g.today, marketContext(g))];
    for (const p of forwards) sell(g, p, 2, E.feeNorm * 1.9);
    expect(g.transfers.heat[5]).toBeGreaterThan(1.15);
    expect(g.transfers.heat[5]).toBeLessThanOrEqual(E.heatRange[1]!);
    expect(g.transfers.heat[1]).toBe(1);
    expect(marketValue(watchedSt, g.today, marketContext(g))).toBeGreaterThan(before[0]! * 1.1);
    expect(marketValue(watchedDc, g.today, marketContext(g))).toBe(before[1]);
    // Olağan orandaki satış çarpanı oynatmaz.
    const g2 = newGame('deger-emsal', 0);
    for (const p of g2.players.filter((x) => x.clubId !== null && x.clubId > 3 && !x.loan && groupOf(x) === 5).slice(0, 12)) sell(g2, p, 2, E.feeNorm);
    expect(g2.transfers.heat[5]).toBeCloseTo(1, 2);
    const hot = g.transfers.heat[5]!;
    for (let week = 0; week < 30; week++) coolHeat(g);
    expect(g.transfers.heat[5]).toBeLessThan(1 + (hot - 1) * 0.6);
    expect(g.transfers.heat[5]).toBeGreaterThanOrEqual(1);
  });

  it('piyasa tahmini, istenen bedel ve gerçekleşen işlem ayrı ayrı görünür', () => {
    const g = newGame('deger-ayri', 0);
    const p = g.players.find((x) => x.clubId === 5 && ageOn(x.birth, g.today) >= 24 && !x.loan && squadOf(g, g.clubs[5]!).filter((y) => y.ca > x.ca).length < 4)!;
    const view = playerView(g, p.id);
    expect(view.value).toBe(p.value);
    expect(view.valueLo).toBeLessThan(view.value);
    expect(view.valueHi).toBeGreaterThan(view.value);
    // "Kulübün istediği" satıcının kullanıcıya açılış talebidir (V4 fiyat modeli) ve dökümle aynıdır.
    expect(view.market!.asking).toBe(view.market!.price!.price);
    expect(view.market!.asking).toBeGreaterThan(view.valueHi);
    expect(view.deals).toEqual([]);
    const estimate = p.value;
    const fee = sell(g, p, 7, 1.6);
    const after = playerView(g, p.id);
    expect(after.deals).toHaveLength(1);
    expect(after.deals[0]!.fee).toBe(fee);
    expect(after.deals[0]!.value).toBe(estimate);
    expect(after.deals[0]!.kind).toBe('transfer');
    expect(after.deals[0]!.from!.id).toBe(5);
    expect(after.deals[0]!.to!.id).toBe(7);
    // Ödenen bedel sonraki tahmine yazılmaz: tahmin yine oyuncunun verisinden gelir.
    expect(after.value).not.toBe(fee);
    // Benzer bir oyuncunun sayfasında bu satış emsal olarak görünür.
    const ovr = toOverall(ratingAt(p.attrs, p.pos, bestPosition(p.attrs, p.pos)));
    const peer = g.players.find((x) => {
      if (x.id === p.id || groupOf(x) !== groupOf(p) || Math.abs(ageOn(x.birth, g.today) - ageOn(p.birth, g.today)) > 3) return false;
      return Math.abs(toOverall(ratingAt(x.attrs, x.pos, bestPosition(x.attrs, x.pos))) - ovr) <= 5;
    })!;
    expect(playerView(g, peer.id).comparables.some((c) => c.fee === fee)).toBe(true);
  });

  it('tek oyuncunun değeri ve günün transferleri boyunca tutulan fikstür kısmı baştan kurulan bağlamla aynıdır', () => {
    const g = newGame('deger-baglam', 0);
    play(g, 75);
    const ctxKey = (ctx: MarketContext) => JSON.stringify({ ...ctx, stints: [...(ctx.stints ?? new Map()).entries()] });
    const moved = new Set(g.transfers.history.map((t) => t.player));
    expect(moved.size).toBeGreaterThan(5);
    expect(marketContext(g).played.some((n) => n > 0)).toBe(true);
    const full = marketContext(g);
    for (const p of g.players) expect(valueOf(g, p)).toBe(marketValue(p, g.today, full));
    // Tutulan fikstür kısmıyla: araya giren transferler (dönemler, emsal çarpanı) her çağrıda güncel okunur.
    const sold = g.players.filter((x) => x.clubId === 5 && !x.loan).slice(0, 2);
    let inside = '';
    let insideValues: number[] = [];
    withHeldFixtures(g, () => {
      marketContext(g);
      for (const p of sold) sell(g, p, 7, 2.2);
      inside = ctxKey(marketContext(g));
      insideValues = g.players.map((p) => valueOf(g, p));
    });
    expect(inside).toBe(ctxKey(marketContext(g)));
    expect(insideValues).toEqual(g.players.map((p) => valueOf(g, p)));
  });

  it('işlem kaydı kariyer boyunca saklanır: sezon devrinde silinmez', () => {
    const g = newGame('deger-kayit', 0);
    const p = g.players.find((x) => x.clubId === 5 && ageOn(x.birth, g.today) <= 26 && !x.loan)!;
    const fee = sell(g, p, 7, 1.4);
    play(g, 400);
    expect(g.transfers.history.some((t) => t.player === p.id && t.fee === fee)).toBe(false);
    expect(p.deals.some((d) => d.fee === fee && d.kind === 'transfer')).toBe(true);
  });
});

describe('1–99 profil', () => {
  it('güç ölçeği bütün liglerde ortaktır: aynı özellikler her kulüpte aynı gücü verir, üst lig ortalaması daha yüksektir', () => {
    const g = newGame('deger-olcek', 0);
    const avg = (comp: number) => {
      const list = g.players.filter((p) => p.clubId !== null && g.clubs[p.clubId]!.comp === comp).map((p) => playerView(g, p.id));
      for (const v of list) {
        expect(v.ovr).toBeGreaterThanOrEqual(1);
        expect(v.ovrHi).toBeLessThanOrEqual(99);
      }
      return list.reduce((s, v) => s + (v.ovr + v.ovrHi) / 2, 0) / list.length;
    };
    expect(avg(0)).toBeGreaterThan(avg(1) + 3);
    // Aynı oyuncu alt lig kulübüne geçince gücü değişmez (ölçek lige göre yeniden hesaplanmaz).
    const own = g.players.find((p) => p.clubId === g.user.clubId)!;
    const before = playerView(g, own.id).ovr;
    const lower = g.clubs.find((c) => c.comp === 1)!;
    const moved: Player = { ...own, clubId: lower.id };
    expect(toOverall(ratingAt(moved.attrs, moved.pos, bestPosition(moved.attrs, moved.pos)))).toBe(before);
  });

  it('genç ve az süre almış oyuncunun tahmin aralığı daha geniştir; kendi genç oyuncunun potansiyeli de aralıktır', () => {
    const g = newGame('deger-ham', 0);
    const others = g.players.filter((p) => p.clubId !== null && p.clubId !== g.user.clubId);
    const span = (p: Player) => {
      const v = playerView(g, p.id);
      return v.ovrHi - v.ovr;
    };
    const mean = (list: number[]) => list.reduce((s, x) => s + x, 0) / list.length;
    const raw = others.filter((p) => ageOn(p.birth, g.today) <= E.rawAge);
    const seasoned = others.filter((p) => ageOn(p.birth, g.today) >= 25 && raw.some((r) => r.known === p.known));
    const rawSame = raw.filter((r) => seasoned.some((p) => p.known === r.known));
    expect(rawSame.length).toBeGreaterThan(10);
    expect(mean(rawSame.map(span))).toBeGreaterThan(mean(seasoned.map(span)) + 2);
    // Kendi oyuncun: gücü kesin, ama henüz oynamamış gencin potansiyeli aralık.
    const mine = g.players.filter((p) => p.clubId === g.user.clubId);
    const kid = mine.find((p) => ageOn(p.birth, g.today) <= E.rawAge)!;
    const kidView = playerView(g, kid.id);
    expect(kidView.ovrHi).toBe(kidView.ovr);
    expect(kidView.potHi).toBeGreaterThan(kidView.pot);
    const senior = mine.find((p) => ageOn(p.birth, g.today) >= 26)!;
    const seniorView = playerView(g, senior.id);
    expect(seniorView.potHi).toBe(seniorView.pot);
    // Maç oynadıkça aralık kapanır.
    kid.stats.apps = E.rawApps;
    expect(playerView(g, kid.id).potHi).toBe(playerView(g, kid.id).pot);
  });

  it('tanınan oyuncunun ayırt edici özellikleri korunur: güçlü yönü mevkidaşlarının üstünde, zayıf yönü altındadır', () => {
    const g = newGame('deger-ozellik', 0);
    const ATTR_OF: Record<string, number> = {
      pace: A.pace, finishing: A.finishing, passing: A.passing, tackling: A.tackling, heading: A.heading, strength: A.strength,
      dribbling: A.dribbling, crossing: A.crossing, longshots: A.longShots, technique: A.firstTouch, vision: A.vision,
      workrate: A.workRate, positioning: A.positioning, aggression: A.aggression,
    };
    let plus = 0;
    let plusOk = 0;
    let minus = 0;
    let minusOk = 0;
    for (const league of DEFAULT_PACK.nations[0]!.leagues) {
      for (const team of league.teams ?? []) {
        for (const entry of team.players) {
          const p = g.players.find((x) => x.first === entry.first && x.last === entry.last);
          if (!p) continue;
          const pos = bestPosition(p.attrs, p.pos);
          const peers = g.players.filter((x) => x.id !== p.id && bestPosition(x.attrs, x.pos) === pos && Math.abs(x.ca - p.ca) <= 8);
          if (peers.length < 5) continue;
          const median = (attr: number) => {
            const v = peers.map((x) => x.attrs[attr]!).sort((a, b) => a - b);
            return v[Math.floor(v.length / 2)]!;
          };
          for (const word of entry.plus ?? []) {
            const attr = ATTR_OF[word] ?? -1;
            if (attr < 0) continue;
            plus++;
            if (p.attrs[attr]! > median(attr)) plusOk++;
          }
          for (const word of entry.minus ?? []) {
            const attr = ATTR_OF[word] ?? -1;
            if (attr < 0) continue;
            minus++;
            if (p.attrs[attr]! < median(attr)) minusOk++;
          }
        }
      }
    }
    expect(plus).toBeGreaterThan(100);
    expect(minus).toBeGreaterThan(30);
    // Düzeltmeden önce bu oran %88 idi (rastgele sapma güçlü yönü silebiliyordu).
    expect(plusOk / plus).toBeGreaterThan(0.95);
    expect(minusOk / minus).toBeGreaterThan(0.97);
  });
});

/** Pearson korelasyonu. */
function correlation(xs: number[], ys: number[]): number {
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  const mx = mean(xs);
  const my = mean(ys);
  let sxy = 0;
  let sxx = 0;
  let syy = 0;
  for (let i = 0; i < xs.length; i++) {
    sxy += (xs[i]! - mx) * (ys[i]! - my);
    sxx += (xs[i]! - mx) * (xs[i]! - mx);
    syy += (ys[i]! - my) * (ys[i]! - my);
  }
  return sxy / Math.sqrt(sxx * syy);
}

/** `y`nin sabit + `cols` üzerine en küçük kareler doğrusundan artığı (Gauss–Jordan, küçük boyut). */
function residual(y: number[], cols: number[][]): number[] {
  const rows = y.map((_, i) => [1, ...cols.map((c) => c[i]!)]);
  const k = cols.length + 1;
  const a = Array.from({ length: k }, () => new Array<number>(k).fill(0));
  const b = new Array<number>(k).fill(0);
  for (let i = 0; i < y.length; i++) {
    for (let r = 0; r < k; r++) {
      b[r]! += rows[i]![r]! * y[i]!;
      for (let c = 0; c < k; c++) a[r]![c]! += rows[i]![r]! * rows[i]![c]!;
    }
  }
  for (let r = 0; r < k; r++) {
    const pivot = a[r]![r]!;
    for (let c = 0; c < k; c++) a[r]![c]! /= pivot;
    b[r]! /= pivot;
    for (let q = 0; q < k; q++) {
      if (q === r) continue;
      const f = a[q]![r]!;
      for (let c = 0; c < k; c++) a[q]![c]! -= f * a[r]![c]!;
      b[q]! -= f * b[r]!;
    }
  }
  return y.map((v, i) => v - rows[i]!.reduce((s, x, j) => s + x * b[j]!, 0));
}
