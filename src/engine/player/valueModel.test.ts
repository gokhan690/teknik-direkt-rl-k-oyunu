import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ln } from '../core/detMath';
import { fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { deserializeGame, encodeSaveFile, decodeSaveFile, serializeGame } from '../save/save';
import { hashGame } from '../sim/queries';
import { newGame, play } from '../testkit';
import { createPlayer } from './generate';
import { groupOf } from './groups';
import type { GameState } from '../model/state';
import { ILLNESS } from './injury';
import {
  feedScopedHeat, injuryHistoryFactor, intlFactor, levelFactor, markValues, marketContext, marketValue, noteInjury, packValue, unpackValue,
  recordInjury, scopedHeat, shiftInjuries, splitChange, valueChangeOf, valueParts, VALUE_PARTS,
} from './value';

const VM = BALANCE.valueModel;
const TODAY = fromYmd(2026, 7, 1);

function make(seed = 'vm') {
  return createPlayer(deriveRng(seed, 'test'), { id: 1, first: 'A', last: 'B', nation: 0, pos: 7, age: 26, ca: 140, pa: 140, today: TODAY });
}

describe('emsal kapsamı: lig → ülke → dünya (B4.2)', () => {
  it('emsal sayısı asgari örneğin altındaysa üst kapsamın çarpanı kullanılır', () => {
    expect(scopedHeat(1.5, VM.scopeMin - 1, 1.1)).toBe(1.1);
    expect(scopedHeat(undefined, 50, 0.9)).toBe(0.9);
    expect(scopedHeat(1.5, undefined, 0.9)).toBe(0.9);
  });

  it('yeterli emsalde kapsam çarpanı üst kapsama emsal ağırlığıyla çekilir, emsal arttıkça kendi çarpanına yaklaşır', () => {
    const at = (n: number) => scopedHeat(1.5, n, 1);
    expect(at(VM.scopeShrink)).toBeCloseTo(1.25, 10);
    expect(at(VM.scopeMin)).toBeGreaterThan(1);
    expect(at(100)).toBeGreaterThan(at(VM.scopeMin));
    expect(at(100)).toBeLessThan(1.5);
  });

  it('bonservisler lig ve ülke emsalini besler; az emsalli lig ülkeye, az emsalli ülke dünyaya düşer', () => {
    const state = newGame('vm-kapsam');
    const club = state.clubs.find((c) => c.comp >= 0)!;
    const other = state.clubs.find((c) => c.comp >= 0 && c.comp !== club.comp && c.nation === club.nation)!;
    const g = 4;
    // Asgari örneğin altında: kulübün emsali dünya çarpanıyla aynı.
    for (let i = 0; i < VM.scopeMin - 1; i++) feedScopedHeat(state, club.id, g, 1.8);
    let ctx = marketContext(state);
    expect(ctx.clubHeat![club.id]![g]).toBe(ctx.heat[g]);
    // Ülke örneği dolunca aynı ülkenin başka ligindeki kulüp de ülke emsalini görür; lig kendi örneğiyle daha da yükselir.
    for (let i = 0; i < 2 * VM.scopeMin; i++) feedScopedHeat(state, club.id, g, 1.8);
    ctx = marketContext(state);
    expect(ctx.clubHeat![other.id]![g]).toBeGreaterThan(ctx.heat[g]!);
    expect(ctx.clubHeat![club.id]![g]).toBeGreaterThan(ctx.clubHeat![other.id]![g]!);
    // Başka mevki grubu etkilenmez.
    expect(ctx.clubHeat![club.id]![2]).toBe(ctx.heat[2]);
  });
});

describe('sakatlık geçmişi değeri etkiler (B4.2)', () => {
  it('kaybedilen gün ve sık sakatlık değeri düşürür; tavanı vardır', () => {
    const p = make();
    expect(injuryHistoryFactor(p, 2026)).toBe(1);
    noteInjury(p, 25 * VM.injSeasons, true);
    // Olağan yük (sezon başına injFreeDays gün) değeri düşürmez.
    expect(injuryHistoryFactor(p, 2026)).toBe(1);
    noteInjury(p, 90, false);
    const oneLong = injuryHistoryFactor(p, 2026);
    expect(oneLong).toBeLessThan(1);
    const q = make();
    for (let i = 0; i < 11; i++) noteInjury(q, 15, true);
    const many = injuryHistoryFactor(q, 2026);
    // 11 × 15 = 165 gün aynı; ama sıklık (sezon başına injFree üstü) ayrıca keser.
    expect(many).toBeLessThan(oneLong);
    const r = make();
    for (let i = 0; i < 30; i++) noteInjury(r, 100, true);
    expect(injuryHistoryFactor(r, 2026)).toBeCloseTo(1 - VM.injMax, 10);
  });

  it('eski sezonlar düşer, kayıt sınırlıdır; kayıtlar dünyanın sezonuna kaydırılır', () => {
    const p = make();
    const q = make();
    const world = { season: 2020, transfers: {}, players: [p, q] } as unknown as GameState;
    const at = (season: number) => {
      world.season = season;
      shiftInjuries(world);
    };
    at(2020);
    noteInjury(p, 200, true);
    for (let s = 2021; s <= 2026; s++) {
      at(s);
      noteInjury(p, 10, true);
    }
    // Sıkıştırılmış: [bu sezonun hücresi, bir öncekinin, …]; hücre = sayı × 1000 + gün; sezon `transfers.injSeason`.
    expect(p.inj).toEqual(Array.from({ length: VM.injSeasons }, () => 1010));
    expect(world.transfers.injSeason).toBe(2026);
    expect(injuryHistoryFactor(p, 2026 + VM.injSeasons + 1, 2026)).toBe(1);
    // Boş sezonlar sıfır hücre olarak kalır; sondaki boş hücre ve pencere dışı yazılmaz.
    const r = make();
    world.players.push(r);
    at(2024);
    noteInjury(r, 40, true);
    at(2026);
    noteInjury(r, 5, true);
    expect(r.inj).toEqual([1005, 0, 1040]);
    at(2029);
    expect(r.inj).toBeUndefined();
    noteInjury(r, 7, true);
    expect(r.inj).toEqual([1007]);
    expect(q.inj).toBeUndefined();
  });

  it('hastalık yazılmaz; süren sakatlığın uzaması yalnız farkı ekler, sayaç artmaz', () => {
    const state = newGame('vm-sakat');
    const p = state.players.find((x) => x.clubId !== null && x.injury === null)!;
    recordInjury(state, p, ILLNESS, state.today + 10);
    expect(p.inj).toBeUndefined();
    recordInjury(state, p, 0, state.today + 20);
    p.injury = { kind: 0, until: state.today + 20 } as typeof p.injury;
    recordInjury(state, p, 0, state.today + 30);
    expect(p.inj).toEqual([1030]);
    expect(state.transfers.injSeason).toBe(state.season);
  });

  it('sakatlık geçmişi piyasa tahminine yansır', () => {
    const p = make();
    const before = marketValue(p, TODAY);
    for (let i = 0; i < 6; i++) noteInjury(p, 60, true);
    expect(marketValue(p, TODAY)).toBeLessThan(before);
  });
});

describe('düzey ve milli takım çarpanları', () => {
  it('düzey çarpanı gelirle artar ve sınırlıdır', () => {
    expect(levelFactor(10_000_000)).toBeLessThan(levelFactor(100_000_000));
    expect(levelFactor(100_000_000)).toBeLessThanOrEqual(levelFactor(800_000_000));
    expect(levelFactor(1)).toBe(VM.levelRange[0]);
    expect(levelFactor(1e13)).toBe(VM.levelRange[1]);
  });

  it('milli maç sayısı primi intlCaps maçta dolar', () => {
    const p = make();
    expect(intlFactor({ ...p, caps: 0 })).toBe(1);
    expect(intlFactor({ ...p, caps: VM.intlCaps * 3 })).toBeCloseTo(1 + VM.intlMax, 10);
    expect(intlFactor({ ...p, caps: VM.intlCaps / 2 })).toBeCloseTo(1 + VM.intlMax / 2, 10);
  });
});

describe('değer neden değişti', () => {
  it('etken payları değerin logaritmasına toplanır', () => {
    const p = make();
    const { value, parts } = valueParts(p, TODAY);
    expect(parts.length).toBe(VALUE_PARTS.length);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(Math.round(1000 * ln(value)));
    expect(value).toBe(marketValue(p, TODAY));
  });

  it('katkıların toplamı değişimin kendisidir; işaret yönü korunur', () => {
    const from = { value: 10_000_000, parts: [16000, 50, 0, 0, 0, 0, 0, 68] };
    const to = { value: 14_000_000, parts: [16300, 120, 0, -20, 0, 0, 0, 68] };
    const r = splitChange(from, to);
    expect(r.reduce((a, b) => a + b.amount, 0)).toBe(4_000_000);
    expect(r.find((x) => x.key === 'development')!.amount).toBeGreaterThan(0);
    expect(r.find((x) => x.key === 'contract')!.amount).toBeLessThan(0);
    expect(r.find((x) => x.key === 'injury')!.amount).toBe(0);
  });

  it('kayıt tek ve kısadır; açıklama en çok explainMax etken verir, toplam değişime eşittir', () => {
    const state = newGame('vm-neden');
    const ctx = marketContext(state);
    markValues(state, ctx);
    const p = state.players.find((x) => x.clubId !== null && x.value > 2_000_000)!;
    expect(p.vh!.length).toBeLessThanOrEqual(5);
    expect(unpackValue(p.vh![0]!)).toBe(p.value);
    // Sakatlık geçmişi ve sözleşme süresi değişince değer düşer; açıklama nedenleri sayar.
    for (let i = 0; i < 6; i++) noteInjury(p, 60, true);
    const before = p.value;
    p.value = marketValue(p, state.today, marketContext(state));
    expect(p.value).toBeLessThan(before);
    const why = valueChangeOf(state, p)!;
    expect(why.basis).toBe('season');
    expect(why.from).toBe(before);
    expect(why.to).toBe(p.value);
    expect(why.reasons.length).toBeLessThanOrEqual(VM.explainMax);
    expect(why.reasons.reduce((a, b) => a + b.amount, 0) + why.other).toBe(why.to - why.from);
    expect(why.reasons[0]!.key).toBe('injury');
    expect(why.reasons[0]!.amount).toBeLessThan(0);
  });

  it('değer kodu kayıpsızdır', () => {
    for (const v of [0, 5, 12_500_000, 230_000_000, 1_234_567, 10_000_000_000]) expect(unpackValue(packValue(v))).toBe(v);
    expect(String(packValue(12_500_000)).length).toBeLessThanOrEqual(4);
  });

  it('kayıttan bu yana değişim yoksa neden yoktur; bir etken değişince açıklama tam tutar', () => {
    const state = newGame('vm-gecen');
    play(state, 1);
    markValues(state, marketContext(state));
    const p = state.players.find((x) => x.clubId !== null && x.value > 2_000_000 && groupOf(x) > 0 && x.contract !== null)!;
    p.value = marketValue(p, state.today, marketContext(state));
    const same = valueChangeOf(state, p)!;
    expect(same.to - same.from).toBe(same.reasons.reduce((a, b) => a + b.amount, 0) + same.other);
    // Sözleşme bitime yaklaşınca sözleşme payı düşer.
    p.contract!.end = state.today + 120;
    p.value = marketValue(p, state.today, marketContext(state));
    const why = valueChangeOf(state, p)!;
    expect(why.to).toBeLessThan(why.from);
    expect(why.reasons[0]!.key).toBe('contract');
    expect(why.reasons.reduce((a, b) => a + b.amount, 0) + why.other).toBe(why.to - why.from);
  });
});

describe('kayıt: sakatlık geçmişi, değer kaydı ve kapsam emsalleri korunur', () => {
  it('kaydedip açınca alanlar ve durum özeti aynıdır; alanları olmayan kayıt da açılır', () => {
    const state = newGame('vm-kayit');
    const club = state.clubs.find((c) => c.comp >= 0)!;
    for (let i = 0; i < 8; i++) feedScopedHeat(state, club.id, 3, 1.4);
    const p = state.players.find((x) => x.clubId !== null)!;
    noteInjury(p, 30, true);
    const back = deserializeGame(decodeSaveFile(encodeSaveFile(serializeGame(state))));
    const q = back.players.find((x) => x.id === p.id)!;
    expect(q.inj).toEqual(p.inj);
    expect(q.vh).toEqual(p.vh);
    expect(back.transfers.heatComp).toEqual(state.transfers.heatComp);
    expect(back.transfers.heatNatN).toEqual(state.transfers.heatNatN);
    expect(hashGame(back)).toBe(hashGame(state));
    // V4 kaydı (alanlar yok): hoşgörülü açılır, değerler aynı kalır.
    for (const x of state.players) {
      delete x.inj;
      delete x.vh;
    }
    delete state.transfers.heatComp;
    delete state.transfers.heatCompN;
    delete state.transfers.heatNat;
    delete state.transfers.heatNatN;
    const old = deserializeGame(decodeSaveFile(encodeSaveFile(serializeGame(state))));
    expect(old.players.every((x) => x.inj === undefined && x.vh === undefined)).toBe(true);
    expect(valueChangeOf(old, old.players.find((x) => x.id === p.id)!)).toBeNull();
  });
});
