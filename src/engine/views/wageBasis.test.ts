import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { applyImport } from '../datapack/importData';
import { syntheticImport, syntheticPack } from '../datapack/importSample';
import { entryLabels } from '../datapack/provenance';
import { isVerifiedSource, packKeys, packSquadTeams } from '../datapack/schema';
import type { GameState, Player } from '../model/state';
import { createGame } from '../sim/newGame';
import { runQuery } from '../sim/queries';
import { newGame } from '../testkit';
import { dealWageBasis, packWageBasis, wageBasisOf, type WageBasisKind } from '../world/dealCost';
import { playerLabelsView } from './data';

/**
 * V4.1 W2 — "açıklanmış ücret" etiketinin dürüstlüğü. Kaynağın kendi tutarı ile oyundaki çalışma tutarı arasındaki
 * varsayımlar (kur, net → brüt, belirtilmemiş) dayanak sınıflarıyla taşınır; "açıklanmış/gerçek" rozeti yalnız avro ve
 * açıkça brüt yazılı tutarda verilir. Vakalar ad ile değil paket bayraklarıyla seçilir.
 */

const g: GameState = newGame('ucret-dayanak', 0);
const inForce = (p: Player): boolean => p.contract !== null && p.contract.disclosed && p.data?.deal != null && p.data.deal.cost !== null;
const disclosedPlayers = g.players.filter(inForce);
const labelOf = (p: Player, g2: GameState = g) => playerLabelsView(p, g2).fields.find((f) => f.field === 'wage')!.label;
const KINDS: WageBasisKind[] = ['exactGross', 'converted', 'netAssumed', 'unspecified'];

describe('ücret dayanağı: saf sınıflandırma', () => {
  it('bayraklar: kesin brüt yalnız avro + açık brüt; diğerleri tahmin', () => {
    expect(wageBasisOf('EUR', false, 1)).toMatchObject({ exactGross: true, converted: false, netAssumed: false, unspecified: false, estimate: false, kind: 'exactGross' });
    expect(wageBasisOf('TRY', false, 40)).toMatchObject({ exactGross: false, converted: true, estimate: true, kind: 'converted', noRate: false });
    expect(wageBasisOf('EUR', true, 1)).toMatchObject({ exactGross: false, netAssumed: true, estimate: true, kind: 'netAssumed' });
    expect(wageBasisOf('EUR', null, 1)).toMatchObject({ exactGross: false, unspecified: true, estimate: true, kind: 'unspecified' });
    expect(wageBasisOf('TRY', true, 40)).toMatchObject({ converted: true, netAssumed: true, kind: 'netAssumed' });
    expect(wageBasisOf('TRY', false, null)).toMatchObject({ converted: true, noRate: true, estimate: true });
  });
});

describe('ücret dayanağı: varsayılan paket sayımı', () => {
  // Bağımsız yeniden sayım: paketteki doğrulanmış açıklamaları sınıf mantığını yeniden yazmadan (ham alanlardan) sayar.
  const recount = { all: 0, exactGross: 0, converted: 0, netAssumed: 0, unspecified: 0, noRate: 0, estimate: 0, labelDisclosed: 0, labelDerived: 0 };
  const kinds: Record<WageBasisKind, number> = { exactGross: 0, converted: 0, netAssumed: 0, unspecified: 0 };
  for (const team of packSquadTeams(DEFAULT_PACK.nations)) {
    for (const p of team.players) {
      const d = p.deal;
      if (d === undefined || !(d.wage !== undefined || (d.wages?.length ?? 0) > 0) || !isVerifiedSource(DEFAULT_PACK, d.src)) continue;
      recount.all++;
      const foreign = d.cur !== 'EUR';
      const net = d.net === true;
      const unspec = d.net === undefined;
      if (!foreign && d.net === false) recount.exactGross++;
      if (foreign) recount.converted++;
      if (net) recount.netAssumed++;
      if (unspec) recount.unspecified++;
      if (foreign && (DEFAULT_PACK.rates?.[d.cur] ?? 0) <= 0) recount.noRate++;
      if (foreign || net || unspec) recount.estimate++;
      kinds[net ? 'netAssumed' : unspec ? 'unspecified' : foreign ? 'converted' : 'exactGross']++;
    }
  }

  it('paketteki sınıf sayıları yeniden sayımla aynı; her tutar tam bir ana sınıfa düşer', () => {
    const got = { all: 0, exactGross: 0, converted: 0, netAssumed: 0, unspecified: 0, noRate: 0, estimate: 0 };
    const gotKinds: Record<WageBasisKind, number> = { exactGross: 0, converted: 0, netAssumed: 0, unspecified: 0 };
    for (const team of packSquadTeams(DEFAULT_PACK.nations)) {
      for (const p of team.players) {
        const d = p.deal;
        if (d === undefined || !(d.wage !== undefined || (d.wages?.length ?? 0) > 0) || !isVerifiedSource(DEFAULT_PACK, d.src)) continue;
        const b = packWageBasis(DEFAULT_PACK, d);
        got.all++;
        for (const k of ['exactGross', 'converted', 'netAssumed', 'unspecified', 'noRate', 'estimate'] as const) if (b[k]) got[k]++;
        gotKinds[b.kind]++;
        // Etiket kuralı: yalnız kesin brüt "açıklanmış"; paket düzeyi etiket de aynı kuralı izler.
        const label = entryLabels(DEFAULT_PACK, p).fields.wage;
        expect(label, 'ücret etiketi').toBe(b.exactGross ? 'disclosed' : 'derived');
        if (label === 'disclosed') recount.labelDisclosed++;
        else recount.labelDerived++;
      }
    }
    expect(got).toEqual({ all: recount.all, exactGross: recount.exactGross, converted: recount.converted, netAssumed: recount.netAssumed, unspecified: recount.unspecified, noRate: recount.noRate, estimate: recount.estimate });
    expect(gotKinds).toEqual(kinds);
    expect(KINDS.reduce((s, k) => s + gotKinds[k], 0)).toBe(recount.all);
    expect(recount.labelDisclosed).toBe(recount.exactGross);
    expect(recount.labelDerived).toBe(recount.all - recount.exactGross);
    // Ölçülen paket (V4.1 denetimi): 49 açıklanmış tutar, yalnız 1'i kesin brüt.
    expect(recount.all).toBeGreaterThan(0);
    expect(recount.exactGross).toBeLessThan(recount.all);
  });

  it('oyunda yürürlükteki açıklanmış ücretlerin hiçbiri düz "açıklanmış" etiketi taşımaz; sınıflar yeniden sayımla uyumlu', () => {
    expect(disclosedPlayers.length).toBeGreaterThan(0);
    const perKind: Record<WageBasisKind, number> = { exactGross: 0, converted: 0, netAssumed: 0, unspecified: 0 };
    for (const p of disclosedPlayers) {
      const deal = p.data!.deal!;
      const b = dealWageBasis(deal);
      perKind[b.kind]++;
      const exact = deal.cur === 'EUR' && deal.net === false;
      expect(b.exactGross).toBe(exact);
      expect(labelOf(p)).toBe(exact ? 'disclosed' : 'derived');
    }
    expect(KINDS.reduce((s, k) => s + perKind[k], 0)).toBe(disclosedPlayers.length);
  });
});

describe('ücret dayanağı: görünümler (sınıf sınıf, paket bayraklarıyla seçilen vakalar)', () => {
  const pick = (pred: (d: NonNullable<Player['data']>['deal'] & object) => boolean): Player | undefined => disclosedPlayers.find((p) => pred(p.data!.deal!));
  const cases: { name: string; p: Player | undefined; kind: WageBasisKind }[] = [
    { name: 'net', p: pick((d) => d.net === true), kind: 'netAssumed' },
    { name: 'belirtilmemiş', p: pick((d) => d.net === null), kind: 'unspecified' },
  ];

  for (const c of cases) {
    it(`${c.name}: kaynak tutarı aynen, çalışma tutarı tahmin; varsayımlar açık`, () => {
      expect(c.p).toBeDefined();
      const p = c.p!;
      const deal = p.data!.deal!;
      const info = runQuery(g, 'wageInfo', { id: p.id })!;
      const d = info.disclosed!;
      // Kaynağın kendi tutarı: dönüştürülmeden, açıklandığı para birimi ve net/brüt ifadesiyle.
      expect(d.cur).toBe(deal.cur);
      expect(d.net).toBe(deal.net);
      expect(d.per).toBe(deal.per);
      expect(d.amount).toBe(deal.wage);
      expect(d.basis.kind).toBe(c.kind);
      expect(d.basis.estimate).toBe(true);
      expect(d.basis.exactGross).toBe(false);
      if (deal.cur !== 'EUR') {
        expect(d.basis.converted).toBe(true);
        expect(d.rate).toBe(deal.rate);
        expect(d.rateDate).toBe(deal.rateDate);
      }
      if (c.kind === 'netAssumed') expect(d.netTaxPct).toBe(20);
      // Çalışma tutarı: "açıklanmış" değil "dönüştürülmüş" dayanak.
      expect(info.current!.basis).toBe('derived');
      expect(info.current!.bonusBasis).not.toBe('disclosed');
      // Etiket ve sözleşme görünümü de aynı dili konuşur.
      expect(labelOf(p)).toBe('derived');
      const view = runQuery(g, 'player', { id: p.id })!;
      expect(view.contract!.wageBasis!.kind).toBe(c.kind);
      expect(view.contract!.wageBasis!.estimate).toBe(true);
      expect(view.data!.dealWage!.basis.kind).toBe(c.kind);
    });
  }

  it('yabancı para birimi bayrağı: yürürlükteki yabancı para tutarlar kur ve kur tarihiyle gelir', () => {
    const foreign = disclosedPlayers.filter((p) => p.data!.deal!.cur !== 'EUR');
    expect(foreign.length).toBeGreaterThan(0);
    for (const p of foreign) {
      const d = runQuery(g, 'wageInfo', { id: p.id })!.disclosed!;
      expect(d.basis.converted).toBe(true);
      expect(d.rate).not.toBeNull();
      expect(d.rateDate).not.toBeNull();
      expect(d.basis.estimate).toBe(true);
    }
  });

  it('hiçbir görünüm, çevirme ya da varsayım uygulanan ücrete düz "açıklanmış" rozeti vermez', () => {
    for (const p of disclosedPlayers) {
      const b = dealWageBasis(p.data!.deal!);
      const info = runQuery(g, 'wageInfo', { id: p.id })!;
      const view = runQuery(g, 'player', { id: p.id })!;
      const marked = info.current!.basis === 'disclosed' || info.current!.bonusBasis === 'disclosed' || labelOf(p) === 'disclosed';
      const converted = b.converted || b.netAssumed || b.unspecified;
      if (converted) {
        expect(marked, `oyuncu ${p.id}`).toBe(false);
        expect(view.contract!.wageBasis!.exactGross).toBe(false);
      }
      // Tersi: rozet varsa kesin brüt olmalı.
      if (marked) expect(b.exactGross).toBe(true);
    }
  });

  it('kesin brüt avro tutar (sentetik paket, bayrakla): "açıklanmış" rozeti alır ve varsayım listesi boş kalır', () => {
    const pack = applyImport(syntheticPack(), syntheticImport(), { dryRun: false }).pack;
    const target = packSquadTeams(pack.nations).flatMap((t) => t.players).find((p) => p.deal !== undefined && p.deal.cur === 'EUR' && p.deal.wage !== undefined && isVerifiedSource(pack, p.deal.src))!;
    expect(target).toBeDefined();
    target.deal!.net = false;
    const key = packKeys(pack).get(target)!;
    const game = createGame({ seed: 'ucret-kesin', managerName: 'Test Menajer', clubId: 0, pack });
    const p = game.players.find((x) => x.data?.key === key)!;
    expect(p.data!.deal!.net).toBe(false);
    expect(dealWageBasis(p.data!.deal!)).toMatchObject({ exactGross: true, estimate: false });
    expect(labelOf(p, game)).toBe('disclosed');
    const info = runQuery(game, 'wageInfo', { id: p.id })!;
    expect(info.disclosed!.basis.estimate).toBe(false);
    if (p.contract?.disclosed && p.data!.deal!.cost !== null) expect(info.current!.basis).toBe('disclosed');
    expect(entryLabels(pack, target).fields.wage).toBe('disclosed');
  });
});
