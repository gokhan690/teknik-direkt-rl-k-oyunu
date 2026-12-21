import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { P } from '../model/attrs';
import { FORMATIONS, variantCount } from './formations';
import { slotShape } from './shape';
import { cloneTactic, createTactic } from './tactic';

/** Tek ön liberolu (tek DM) yerleşimler: temel diziliş ve bütün varyantlar. */
function loneHolders(): { label: string; formation: number; variant: number; slot: number }[] {
  const out: { label: string; formation: number; variant: number; slot: number }[] = [];
  FORMATIONS.forEach((f, formation) => {
    for (let variant = 0; variant < variantCount(formation); variant++) {
      const t = createTactic(formation, variant);
      const dms = t.slots.map((s, i) => (s.pos === P.DM ? i : -1)).filter((i) => i >= 0);
      if (dms.length === 1) out.push({ label: `${f.key}/${f.variants[variant]!.key}`, formation, variant, slot: dms[0]! });
    }
  });
  return out;
}

describe('tek ön libero: kapatan oyuncunun konumu mevki sayımından gelir (belirli bir dizilişin adından değil)', () => {
  const H = BALANCE.match.holder;

  it('tek DM olan her yerleşimde (adı ne olursa olsun) o oyuncu iki kişilik ön libero hattına göre `depth` kadar geride durur ve topa bağlanma varlığı `hub` kadardır', () => {
    const lone = loneHolders();
    expect(lone.length).toBeGreaterThan(5);
    for (const { label, formation, variant, slot } of lone) {
      const t = createTactic(formation, variant);
      // Aynı oyuncu, aynı rol ve görev; yanına ikinci bir DM konur (çift ön libero).
      const pair = cloneTactic(t);
      const other = pair.slots.findIndex((s, i) => i !== slot && s.pos === P.MC);
      if (other < 0) continue;
      pair.slots[other]!.pos = P.DM;
      const alone = slotShape(t, slot);
      const shared = slotShape(pair, slot);
      expect(shared.ay - alone.ay, label).toBeCloseTo(H.depth, 9);
      expect(alone.hub, label).toBe(H.hub);
      expect(shared.hub, label).toBe(1);
      // Savunmadaki konum bu ayardan etkilenmez.
      expect(alone.dy, label).toBe(shared.dy);
    }
  });

  it('çift ön liberoda, ön liberosuz dizilişte ve ön libero dışındaki mevkilerde etki yoktur', () => {
    for (const f of FORMATIONS.keys()) {
      const t = createTactic(f);
      const dms = t.slots.filter((s) => s.pos === P.DM).length;
      t.slots.forEach((s, i) => {
        if (s.pos === P.GK) return;
        const shape = slotShape(t, i);
        if (s.pos === P.DM && dms === 1) expect(shape.hub).toBe(H.hub);
        else expect(shape.hub, `${FORMATIONS[f]!.key} #${i}`).toBe(1);
      });
    }
  });

  it('düz üçlü merkez (4-5-1) ile tek ön liberolu dörtlü hat (4-1-4-1): orta saha merkezinin ortalama konumu ayrışır', () => {
    const mean = (key: string): number => {
      const f = FORMATIONS.findIndex((x) => x.key === key);
      const t = createTactic(f);
      const ays = t.slots.map((s, i) => (s.pos === P.DM || s.pos === P.MC ? slotShape(t, i).ay : -1)).filter((v) => v >= 0);
      return ays.reduce((a, b) => a + b, 0) / ays.length;
    };
    // Ön libero geride durduğu için tek ön liberolu hattın ortalaması düz üçlüden en az depth / 3 geridedir.
    expect(mean('4-5-1') - mean('4-1-4-1')).toBeGreaterThan(H.depth / 3);
    expect(mean('4-3-1-2') - mean('4-1-2-1-2')).toBeGreaterThan(H.depth / 3);
  });
});
