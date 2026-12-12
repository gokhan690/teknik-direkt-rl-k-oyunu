import { describe, expect, it } from 'vitest';
import { P } from '../model/attrs';
import { FORMATIONS, layoutOf, variantCount } from './formations';
import { roleAllowed, ROLES } from './roles';
import { cloneTactic, createTactic, tacticProblems } from './tactic';
import {
  applyFix, applyPlan, buildPlan, DIAL_KEYS, PLAN, PLAN_COUNT, PLAN_KEYS, planConflicts, planOfDials, planStatus,
  previewPlan, type PlanOutput,
} from './plans';

function signature(o: PlanOutput): string {
  return JSON.stringify([DIAL_KEYS.map((k) => o.dials[k]), o.slots.map((s) => [s.role, s.duty, s.ins, s.mv])]);
}

/** Yerleşimden bağımsız imza: mevki ve yatay konuma göre sıralanır (yalnızca oyuncu sırasından doğan fark sayılmaz). */
function shapeSignature(o: PlanOutput): string {
  const layout = layoutOf(o);
  const rows = o.slots.map((s, i) => [layout[i]!.pos, layout[i]!.x, s.role, s.duty, s.ins, s.mv]);
  rows.sort((a, b) => (a[0] as number) - (b[0] as number) || (a[1] as number) - (b[1] as number));
  return JSON.stringify([DIAL_KEYS.map((k) => o.dials[k]), rows]);
}

function fresh(formation: number, variant: number, plan: number, mirror = 0, outlet = -1) {
  const t = createTactic(formation, variant);
  t.slots.forEach((s, i) => (s.player = 100 + i));
  t.bench = [200, 201, 202];
  t.captain = 104;
  t.pens = 110;
  t.freeKicks = 108;
  t.corners = 107;
  const conflicts = applyPlan(t, plan, { mirror, outlet });
  return { t, conflicts };
}

describe('oyun planları: kurucu', () => {
  it('22 diziliş × 6 plan: hepsi kurulur, roller mevkide oynanır, ayarlar aralıkta, çakışma yok', () => {
    let built = 0;
    for (let f = 0; f < FORMATIONS.length; f++) {
      for (let p = 0; p < PLAN_COUNT; p++) {
        const { t, conflicts } = fresh(f, 0, p);
        const label = `${FORMATIONS[f]!.key} ${PLAN_KEYS[p]}`;
        expect(tacticProblems(t), label).toEqual([]);
        expect(conflicts, label).toEqual([]);
        expect(planStatus(t), label).toEqual({ plan: p, custom: false });
        expect(t.slots.filter((s) => s.pos === P.GK), label).toHaveLength(1);
        expect(new Set(t.slots.map((s) => s.player)).size, label).toBe(11);
        for (const s of t.slots) expect(roleAllowed(s.role, s.pos), label).toBe(true);
        const out = buildPlan(f, 0, p);
        expect(out.actors.presser, label).toBeGreaterThan(0);
        expect(out.actors.target, label).toBeGreaterThan(0);
        expect(out.actors.rest.length, label).toBeGreaterThanOrEqual(3);
        expect(out.actors.width.length, label).toBe(2);
        built++;
      }
    }
    expect(built).toBe(132);
  });

  it('varyantlar: her varyant ayrı bir yerleşimdir, altı plan hepsinde kurulur (ayna dahil)', () => {
    const seen = new Map<string, string>();
    let variants = 0;
    for (let f = 0; f < FORMATIONS.length; f++) {
      for (let v = 0; v < variantCount(f); v++) {
        const layout = layoutOf({ formation: f, variant: v });
        const sig = layout.map((s) => `${s.pos}@${s.x}`).sort().join(' ');
        const label = `${FORMATIONS[f]!.key}/${v}`;
        // Varyant mevcut başka bir yapıyı (başka diziliş ya da varyant) birebir kopyalamaz.
        // (Temel yerleşimlerde bilinen tek eşlik 3-4-1-2 ile 5-2-1-2'dir: eski kayıtların sırası korunur.)
        if (!(v === 0 && FORMATIONS[f]!.twin !== undefined && seen.get(sig) === `${FORMATIONS[FORMATIONS[f]!.twin!]!.key}/0`)) expect(seen.get(sig), label).toBeUndefined();
        seen.set(sig, label);
        if (v > 0) variants++;
        for (let p = 0; p < PLAN_COUNT; p++) {
          for (const mirror of [0, 1]) {
            const { t, conflicts } = fresh(f, v, p, mirror);
            expect(tacticProblems(t), `${label} ${p} ${mirror}`).toEqual([]);
            expect(conflicts, `${label} ${p} ${mirror}`).toEqual([]);
            expect(planStatus(t).custom, `${label} ${p} ${mirror}`).toBe(false);
          }
        }
      }
    }
    expect(variants).toBeGreaterThanOrEqual(22);
    // 4-3-3: 6–8–8 (temel), 8–8–10 ve 6–6–8.
    expect(FORMATIONS[2]!.variants.map((v) => v.code)).toEqual(['6-8-8', '8-8-10', '6-6-8']);
  });

  it('dengeli plan createTactic ile aynıdır; diğer beş plan dengeliden ve birbirinden ayrılır', () => {
    for (let f = 0; f < FORMATIONS.length; f++) {
      const base = createTactic(f);
      const { t } = fresh(f, 0, PLAN.balanced);
      expect(t.slots.map((s) => [s.role, s.duty, s.ins, s.mv])).toEqual(base.slots.map((s) => [s.role, s.duty, s.ins, s.mv]));
      const sigs = new Set<string>();
      for (let p = 0; p < PLAN_COUNT; p++) sigs.add(signature(buildPlan(f, 0, p)));
      expect(sigs.size, FORMATIONS[f]!.key).toBe(PLAN_COUNT);
    }
  });

  it('aynı çıktıyı üreten planlar raporu: yalnızca ikiz dizilişlerin dengeli planı aynıdır', () => {
    const groups = new Map<string, string[]>();
    for (let f = 0; f < FORMATIONS.length; f++) {
      for (let p = 0; p < PLAN_COUNT; p++) {
        const sig = `${layoutOf({ formation: f, variant: 0 }).map((s) => `${s.pos}@${s.x}`).sort().join(' ')}|${shapeSignature(buildPlan(f, 0, p))}`;
        const list = groups.get(sig) ?? [];
        list.push(`${FORMATIONS[f]!.key} ${PLAN_KEYS[p]}`);
        groups.set(sig, list);
      }
    }
    const same = [...groups.values()].filter((g) => g.length > 1).map((g) => g.join(' = ')).sort();
    // 3-4-1-2 ile 5-2-1-2 aynı mevkilerden oluşur (yalnızca oyuncu sırası farklı). Dengeli plan `createTactic`
    // çıktısı olduğundan ikisinde aynıdır; diğer beş plan dizilişin karakter satırlarıyla ayrılır.
    // 4-3-3 ile 4-1-2-3 birkaç adımlık yatay konum farkıyla ayrı yerleşimlerdir; planları 8'lerin göreviyle ayrılır.
    expect(same).toEqual(['3-4-1-2 balanced = 5-2-1-2 balanced']);
    expect(FORMATIONS[13]!.twin).toBe(2);
    expect(FORMATIONS[2]!.twin).toBe(13);
  });

  it('4-3-3 örnekleri: atak 3-2-5, defans 4-1-4-1, rölanti, kontra, önde baskı', () => {
    // Mevkiler: 1 DL, 2-3 DC, 4 DR, 5 DM, 6-7 MC, 8 AML, 9 AMR, 10 ST.
    const atk = buildPlan(2, 0, PLAN.attack);
    expect(ROLES[atk.slots[8]!.role]!.key).toBe('insideForward'); // sol kanat içe girer
    expect(atk.slots[1]!.mv).toEqual([2, 2, 1, 1]); // sol bek çizgiyi alır
    expect(atk.slots[1]!.duty).toBe(2);
    expect(atk.slots[6]!.duty).toBe(1); // yakın 8 bağlar
    expect(atk.slots[7]!.mv[0]).toBe(2); // uzak 8 ceza alanına geç koşu
    expect(atk.slots[9]!.mv[1]).toBe(2); // sağ kanat genişlik
    expect(atk.slots[4]!.duty).toBe(0); // sağ bek dengeler
    expect(atk.actors.width).toEqual([1, 9]);
    expect(atk.actors.rest).toEqual([2, 3, 4, 5]);

    const def = buildPlan(2, 0, PLAN.defend);
    expect(def.slots[8]!.mv[2]).toBe(2); // kanatlar orta saha hattına iner
    expect(def.slots[9]!.mv[2]).toBe(2);
    expect(def.slots[1]!.duty + def.slots[4]!.duty).toBeLessThan(3); // bekler birlikte çıkmaz
    expect(ROLES[def.slots[10]!.role]!.key).toBe('targetMan'); // santrfor topu tutar
    expect(def.actors.target).toBe(10);

    const hold = buildPlan(2, 0, PLAN.hold);
    expect(hold.slots[6]!.mv[2]).toBe(2); // bir 8 altının yanına iner
    expect(ROLES[hold.slots[10]!.role]!.key).toBe('deepForward'); // santrfor kısa gelir
    expect(hold.dials.tempo).toBe(1);
    expect(hold.dials.passing).toBe(1);
    expect(hold.dials.risk).toBe(1);
    expect(hold.dials.defLine).toBe(2); // geri çekilmez

    const con = buildPlan(2, 0, PLAN.counter);
    expect(con.actors.target).toBe(6); // yakın merkez ilk pası alır
    expect(con.slots[8]!.mv[0]).toBe(2); // hızlı kanat arkaya koşar
    expect(ROLES[con.slots[9]!.role]!.key).toBe('insideForward'); // diğer kanat arka direk
    expect(ROLES[con.slots[10]!.role]!.key).toBe('advancedForward'); // arkaya
    expect(ROLES[buildPlan(2, 0, PLAN.counter, 0, 2).slots[10]!.role]!.key).toBe('targetMan'); // ayağa

    const press = buildPlan(2, 0, PLAN.press);
    expect(press.actors.presser).toBe(10); // santrfor yönlendirir
    expect(press.slots[8]!.mv[3]).toBe(2); // yakın kanat beke çıkar
    expect(press.slots[6]!.mv[3]).toBe(2); // yakın 8 kısa pası kapatır
    expect(press.slots[9]!.mv[1]).toBe(0); // uzak kanat daralır
    expect(press.slots[5]!.duty).toBe(0); // 6 ikinci topu izler
    expect(ROLES[press.slots[0]!.role]!.key).toBe('sweeperKeeper');
    expect(press.dials.counterPress).toBe(1);
  });

  it('ayna: yüklenen kanat sağa geçer, çıktı simetriktir', () => {
    for (let f = 0; f < FORMATIONS.length; f++) {
      for (let p = 1; p < PLAN_COUNT; p++) {
        const a = buildPlan(f, 0, p, 0);
        const b = buildPlan(f, 0, p, 1);
        const layout = layoutOf({ formation: f, variant: 0 });
        // Aynanın imzası: her mevkinin karşı yandaki eşi aynı ayarı taşır.
        const flip = (o: PlanOutput) => o.slots.map((s, i) => [layout[i]!.pos, Math.round((1 - layout[i]!.x) * 100), s.role, s.duty, s.mv]).sort().join('|');
        const plain = (o: PlanOutput) => o.slots.map((s, i) => [MIRROR[layout[i]!.pos], Math.round(layout[i]!.x * 100), s.role, s.duty, s.mv]).sort().join('|');
        expect(flip(b), `${FORMATIONS[f]!.key} ${PLAN_KEYS[p]}`).toBe(plain(a));
      }
    }
  });
});

const MIRROR = [P.GK, P.DR, P.DC, P.DL, P.WBR, P.WBL, P.DM, P.MR, P.MC, P.ML, P.AMR, P.AMC, P.AML, P.ST];

describe('oyun planları: uygulama, durum, kilit', () => {
  it('plan uygulamak 11i, yedekleri, kaptanı, duran top oyuncularını korur; hiçbir oyuncu yer değiştirmez', () => {
    for (let f = 0; f < FORMATIONS.length; f++) {
      const { t } = fresh(f, 0, PLAN.balanced);
      t.guard = 1;
      t.timeWasting = 1;
      for (let p = 0; p < PLAN_COUNT; p++) {
        const before = cloneTactic(t);
        applyPlan(t, p);
        expect(t.slots.map((s) => s.player)).toEqual(before.slots.map((s) => s.player));
        expect(t.slots.map((s) => s.pos)).toEqual(before.slots.map((s) => s.pos));
        expect(t.bench).toEqual(before.bench);
        expect(t.captain).toBe(before.captain);
        expect([t.pens, t.freeKicks, t.corners]).toEqual([110, 108, 107]);
        expect(t.guard).toBe(1);
        // Zaman geçirme rölantiden ayrıdır: plan dokunmaz.
        expect(t.timeWasting).toBe(1);
        expect(t.formation).toBe(f);
      }
    }
  });

  it('elle değişiklik: plan adı kalır, durum "Özel" olur; planı yeniden uygulamak geri getirir', () => {
    const { t } = fresh(2, 0, PLAN.attack);
    expect(planStatus(t)).toEqual({ plan: PLAN.attack, custom: false });
    t.slots[10]!.duty = 1;
    expect(planStatus(t)).toEqual({ plan: PLAN.attack, custom: true });
    applyPlan(t, PLAN.attack);
    expect(planStatus(t).custom).toBe(false);
    t.tempo = 3;
    expect(planStatus(t)).toEqual({ plan: PLAN.attack, custom: true });
    // Plansız (eski kayıttan gelen) taktik en yakın plana zorlanmaz.
    const legacy = createTactic(2);
    legacy.plan = -1;
    expect(planStatus(legacy)).toEqual({ plan: -1, custom: true });
  });

  it('kilitli görev korunur; çakışma ve çözüm önerisi döner', () => {
    const { t } = fresh(2, 0, PLAN.attack);
    // Sağ beki hücuma kilitle: atak planında sol bek de çıkıyor → iki bek birlikte.
    t.slots[4]!.duty = 2;
    t.slots[4]!.mv = [2, 2, 1, 1];
    t.slots[4]!.role = 5;
    t.slots[4]!.lock = 1;
    const conflicts = applyPlan(t, PLAN.attack);
    expect(t.slots[4]!.duty).toBe(2);
    expect(t.slots[4]!.lock).toBe(1);
    expect(conflicts.map((c) => c.kind).sort()).toEqual(['backs', 'lock']);
    const lock = conflicts.find((c) => c.kind === 'lock')!;
    expect(lock.slots).toEqual([4]);
    expect(lock.fix).toMatchObject({ slot: 4, duty: 0 });
    expect(planStatus(t).custom).toBe(true);
    // Defansa geçince kilit yine korunur.
    applyPlan(t, PLAN.defend);
    expect(t.slots[4]!.duty).toBe(2);
    expect(t.slots[4]!.mv).toEqual([2, 2, 1, 1]);
    // Önerilen çözüm kilidi açar ve çakışmayı kaldırır.
    const fix = planConflicts(t).find((c) => c.kind === 'lock')!.fix!;
    applyFix(t, fix);
    expect(t.slots[4]!.lock).toBe(0);
    expect(planConflicts(t)).toEqual([]);
    expect(planStatus(t).custom).toBe(false);
  });

  it('yapısal çakışmalar: geride az adam, genişlik yok, çıkış oyuncusu yok', () => {
    const { t } = fresh(0, 0, PLAN.defend);
    // 4-4-2 defans: iki forveti de geri çek → çıkış oyuncusu kalmaz.
    t.slots[9]!.mv = [0, 1, 2, 1];
    expect(planConflicts(t).map((c) => c.kind)).toContain('outlet');
    const out = planConflicts(t).find((c) => c.kind === 'outlet')!;
    applyFix(t, out.fix!);
    expect(planConflicts(t).map((c) => c.kind)).not.toContain('outlet');

    const { t: a } = fresh(2, 0, PLAN.attack);
    a.slots[9]!.mv = [2, 0, 1, 1]; // sağ kanat da içeri: sağda genişlik kalmaz
    a.slots[4]!.mv = [0, 0, 2, 1];
    const kinds = planConflicts(a).map((c) => c.kind);
    expect(kinds).toContain('width');
    const w = planConflicts(a).find((c) => c.kind === 'width')!;
    applyFix(a, w.fix!);
    expect(planConflicts(a).map((c) => c.kind)).not.toContain('width');

    const { t: r } = fresh(2, 0, PLAN.attack);
    r.slots[4]!.duty = 2;
    r.slots[5]!.duty = 2;
    r.slots[5]!.mv = [2, 1, 1, 1];
    expect(planConflicts(r).map((c) => c.kind)).toContain('rest');
  });

  it('önizleme: hangi görevler değişecek, hangi ayarlar, en büyük risk; taktik değişmez', () => {
    const { t } = fresh(2, 0, PLAN.balanced);
    const before = JSON.stringify(t);
    const pv = previewPlan(t, PLAN.press);
    expect(JSON.stringify(t)).toBe(before);
    expect(pv.risk).toBe('broken');
    expect(pv.changes.length).toBeGreaterThan(4);
    expect(pv.changes.every((c) => !c.locked)).toBe(true);
    expect(pv.dials.map((d) => d[0]).sort()).toEqual(['counterPress', 'defLine', 'offsideTrap', 'pressing']);
    expect(pv.conflicts).toEqual([]);
    expect(pv.actors.presser).toBe(10);
    // Aynı planın önizlemesi boştur.
    applyPlan(t, PLAN.press);
    const again = previewPlan(t, PLAN.press);
    expect(again.changes).toEqual([]);
    expect(again.dials).toEqual([]);
  });

  it('ayarlardan plan tahmini hazır planlarla tutarlıdır', () => {
    for (let p = 0; p < PLAN_COUNT; p++) {
      const { t } = fresh(2, 0, p);
      expect(planOfDials(t), PLAN_KEYS[p]).toBe(p);
    }
  });
});
