import { describe, expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { runQuery } from '../sim/queries';
import { newGame } from '../testkit';
import { weeklyEquivalent } from '../transfer/contract';
import { renewContract, simpleTerms } from '../transfer/offers';
import { squadOf } from '../world/lookup';

const g: GameState = newGame('ucret-gorunum', 0);
const club = g.clubs[g.user.clubId]!;
const own = squadOf(g, club).find((p) => p.contract && p.loan === null)!;

/** Görünümde gizli bilgi taşıyabilecek anahtarlar. */
const FORBIDDEN = ['ca', 'pa', 'hidden', 'attrs', 'potential', 'personality', 'pot', 'potHi', 'traits', 'score'];
function keysOf(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) for (const v of value) keysOf(v, out);
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      out.add(k);
      keysOf(v, out);
    }
  }
  return out;
}

describe('teklif ekranı: canlı maliyet satırları (Worker sorgusu)', () => {
  it('dört satır gelir ve imza parası / prim değişince anında güncellenir', () => {
    const terms = simpleTerms(20_000, 3, 1);
    const a = runQuery(g, 'contractCost', { player: own.id, terms })!;
    expect(a.annual).toBe(20_000 * 52);
    expect(a.thisSeason).toBeGreaterThan(0);
    expect(a.total).toBeGreaterThan(a.annual);
    expect(a.contingent).toBe(0);
    const b = runQuery(g, 'contractCost', { player: own.id, terms: { ...terms, signing: 250_000, appFee: 2_000 } })!;
    expect(b.thisSeason - a.thisSeason).toBe(250_000);
    expect(b.total - a.total).toBe(250_000);
    expect(b.annual).toBe(a.annual);
    expect(b.contingent).toBeGreaterThan(0);
    expect(b.seasons.length).toBe(3);
  });

  it('yenilemede bütçe boşluğu oyuncunun şimdiki ücretini düşer; geçersiz şartta null', () => {
    const view = runQuery(g, 'contractCost', { player: own.id, terms: simpleTerms(20_000, 3, 1) })!;
    expect(view.wageRoom).toBeGreaterThanOrEqual(own.contract!.wage);
    expect(view.fits).toBe(20_000 <= view.wageRoom);
    expect(runQuery(g, 'contractCost', { player: own.id, terms: simpleTerms(0, 3, 1) })).toBeNull();
    expect(runQuery(g, 'contractCost', { player: own.id, terms: simpleTerms(1000, 9, 1) })).toBeNull();
    expect(runQuery(g, 'contractCost', { player: 999_999, terms: simpleTerms(20_000, 3, 1) })).toBeNull();
    expect(runQuery(g, 'wageInfo', { id: 999_999 })).toBeNull();
  });

  it('kaptanın iki katı ücret soyunma odası uyarısı verir; kimin tepki vereceği gösterilmez', () => {
    const wages = squadOf(g, club).filter((p) => p.contract && p.id !== own.id).map((p) => p.contract!.wage);
    const top = Math.max(...wages);
    const view = runQuery(g, 'contractCost', { player: own.id, terms: simpleTerms(top * 3, 3, 0) })!;
    expect(view.reactRisk).toBe(true);
    expect(view.wageRank).toBe(0);
    const calm = runQuery(g, 'contractCost', { player: own.id, terms: simpleTerms(1_000, 3, 3) })!;
    expect(calm.reactRisk).toBe(false);
    for (const k of keysOf(view)) expect(FORBIDDEN).not.toContain(k);
  });
});

describe('oyuncunun dört ücret niceliği', () => {
  it('açıklanmamış oyuncu: açıklanmış ücret null (bilinmiyor), oyundaki ücret model tahmini', () => {
    const p = g.players.find((x) => x.contract && !x.data?.deal && x.clubId !== club.id)!;
    const info = runQuery(g, 'wageInfo', { id: p.id })!;
    expect(info.disclosed).toBeNull();
    expect(info.current!.basis).toBe('estimate');
    expect(info.current!.weekly).toBe(p.contract!.wage);
    expect(info.estimate).toBeGreaterThan(0);
    expect(info.demand!.weekly).toBeGreaterThan(0);
    expect(info.demand!.renewal).toBe(false);
    expect(info.currentCost!.total).toBeGreaterThan(0);
    expect(info.demandCost!.annual).toBe(info.demand!.ask.wage * 52);
    for (const k of keysOf(info)) expect(FORBIDDEN).not.toContain(k);
  });

  it('açıklanmış sözleşmede açıklanmayan kalem null kalır; sıfır yazılmaz', () => {
    const p = g.players.find((x) => x.contract?.disclosed && x.data?.deal && x.data.deal.signing === null)!;
    expect(p).toBeDefined();
    const info = runQuery(g, 'wageInfo', { id: p.id })!;
    expect(info.disclosed).not.toBeNull();
    expect(info.disclosed!.signing).toBeNull();
    expect(info.current!.signing).toBeNull();
    if (p.data!.deal!.appFee === null && p.data!.deal!.goalBonus === null) expect(info.current!.bonusBasis).toBe('estimate');
    expect(info.disclosed!.cur.length).toBeGreaterThan(0);
  });

  it('kulüpsüz oyuncu: mevcut ücret ve kalan maliyet yok, tahmin null; talep var', () => {
    const p = g.players.find((x) => x.clubId === null && x.contract === null)!;
    const info = runQuery(g, 'wageInfo', { id: p.id })!;
    expect(info.current).toBeNull();
    expect(info.currentCost).toBeNull();
    expect(info.estimate).toBeNull();
    expect(info.demand!.free).toBe(true);
    expect(info.demand!.previous).toBeNull();
  });

  it('kendi oyuncusunda yenileme talebi', () => {
    const info = runQuery(g, 'wageInfo', { id: own.id })!;
    expect(info.demand!.renewal).toBe(true);
    expect(info.demand!.previous).toBe(own.contract!.wage);
  });

  it('talep aralıktır: uçları sözleşme formuyla aynı; üst uçla ilk turda imzalar, alt uç tek başına yetmez', () => {
    const ids = g.players.filter((p) => p.clubId === club.id && p.contract && p.loan === null).map((p) => p.id).slice(0, 8);
    expect(ids.length).toBe(8);
    let lowRefused = 0;
    for (const id of ids) {
      const demand = runQuery(g, 'wageInfo', { id })!.demand!;
      const form = runQuery(g, 'player', { id }).renewal!;
      expect([demand.weekly, demand.high]).toEqual([form.wageLow, form.demand]);
      expect(demand.weekly).toBeLessThan(demand.high);
      for (const low of [false, true]) {
        const trial = newGame('ucret-gorunum', 0);
        trial.clubs[club.id]!.fin.wageBudget = 1e9;
        const p = trial.players.find((x) => x.id === id)!;
        const terms = { ...demand.ask, steps: [] };
        if (low) terms.wage = Math.max(1, Math.round(terms.wage + demand.weekly - weeklyEquivalent(p, terms)));
        const reply = renewContract(trial, id, terms);
        if (low) lowRefused += reply.accepted ? 0 : 1;
        else expect(reply.accepted, `oyuncu ${id}`).toBe(true);
      }
    }
    // Alt uç "kabul edeceği en az ücret" diye yazılamaz: o ücretle ilk teklif çoğunlukla reddedilir.
    expect(lowRefused).toBeGreaterThan(ids.length / 2);
  });
});
