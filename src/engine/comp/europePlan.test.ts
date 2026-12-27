/**
 * Kıta kupalarının kuruluş planı: hangi basamaktan kimin girdiği, tur boyları ve elenenin düştüğü yer. Hesap tek bir
 * denklemden çıkar (her eşleşme bir kulüp eler); denklem gerçek ülke listesinde ve çok sayıda uydurma dünyada denenir.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { deriveRng } from '../core/rng';
import { accessCup, DROP, LEVEL, planEurope, slotOf, type EuroPlan, type EuroSlot } from './europePlan';

const C = BALANCE.cup;

/** Erişim tablosundan yerler: ülke başına kulüp sayısıyla, kulüp kimliği sıradan sayıdır. */
function slotsOf(counts: readonly number[]): EuroSlot[] {
  const out: EuroSlot[] = [];
  let id = 0;
  counts.forEach((count, rank) => {
    const row = C.accessFull[Math.min(rank, C.accessFull.length - 1)]!;
    for (let i = 0; i < Math.min(count, row.length); i++) out.push(slotOf(row[i]!, i, id++)!);
  });
  return out;
}

const packCounts = (): number[] =>
  DEFAULT_PACK.nations.filter((n) => n.coefRank !== undefined).sort((a, b) => a.coefRank! - b.coefRank!).map((n) => n.leagues[0]?.clubs ?? n.light!.teams.length);

/** Planın iç tutarlılığı: turların havuzu, play-off'un ve lig aşamasının sayısı; aynı kulüp iki yerde olamaz. */
function problems(plan: readonly EuroPlan[]): string[] {
  const out: string[] = [];
  const league = [0, 0, 0];
  const po = [0, 0, 0];
  const pre = [0, 1, 2].map(() => new Map<number, number>());
  const seen = new Set<number>();
  plan.forEach((p, k) => {
    for (const id of [...p.direct, ...p.qual, ...p.pre.flatMap((r) => r.enter)]) {
      if (seen.has(id)) out.push(`kulüp ${id} iki yerde`);
      seen.add(id);
    }
    let winners = 0;
    p.pre.forEach((round, j) => {
      const pool = round.enter.length + winners + (pre[k]!.get(-(j + 1)) ?? 0);
      if (pool !== 2 * round.size) out.push(`${k}. kupa ${j + 1}. tur: ${pool} kulüp, ${round.size} eşleşme`);
      if (round.champs > round.size || round.size < 1) out.push(`${k}. kupa ${j + 1}. tur yolları`);
      winners = round.size;
      [round.champs, round.size - round.champs].forEach((count, path) => {
        const cup = round.to[2 * path]!;
        const stage = round.to[2 * path + 1]!;
        if (cup < 0 || count === 0) return;
        if (!plan[cup] || cup <= k) out.push(`${k}. kupadan ${cup}. kupaya düşüş`);
        else if (stage === DROP.league) league[cup]! += count;
        else if (stage === DROP.playoff) po[cup]! += count;
        else pre[cup]!.set(stage, (pre[cup]!.get(stage) ?? 0) + count);
      });
    });
    if (p.pre.length > 3) out.push(`${k}. kupada ${p.pre.length} tur`);
    if (p.qual.length + winners + po[k]! !== 2 * p.ties) out.push(`${k}. kupa play-off: ${p.qual.length} + ${winners} + ${po[k]!} kulüp, ${p.ties} eşleşme`);
    if (p.direct.length + p.ties + league[k]! !== p.size) out.push(`${k}. kupa lig aşaması: ${p.direct.length} + ${p.ties} + ${league[k]!} / ${p.size}`);
    if (p.size % 2 !== 0 || p.size > C.phaseSize) out.push(`${k}. kupa boyu ${p.size}`);
    if (plan[k + 1]) league[k + 1]! += p.ties;
  });
  return out;
}

describe('kıta kupası planı: 2026/27 listesi', () => {
  const plan = planEurope(slotsOf(packCounts()));

  it('üst kupa: 29 doğrudan, play-off 7; üçüncü tur gerçekteki gibi 6 + 4 eşleşme (şampiyonlar + lig yolu), ikinci turda lig yolu 2', () => {
    const top = plan[0]!;
    expect(top.direct).toHaveLength(29);
    expect(top.ties).toBe(7);
    expect(top.qual).toHaveLength(4);
    expect(top.pre.map((r) => [r.champs, r.size - r.champs])).toEqual([[2, 0], [4, 2], [6, 4]]);
    // Lig yolunun girişleri de listedeki gibi: ikinci turda 4, üçüncü turda 6 kulüp.
    const champs = new Set(top.champs);
    expect(top.pre.map((r) => r.enter.filter((id) => !champs.has(id)).length)).toEqual([0, 4, 6]);
    expect(top.champs).toHaveLength(22);
  });

  it('orta kupa: 13 doğrudan, 12 play-off, üçüncü turda 13 eşleşme; alt kupa: 24 play-off, kendi ön turu yok', () => {
    const [, mid, low] = plan;
    expect([mid!.direct.length, mid!.qual.length, mid!.ties]).toEqual([13, 5, 12]);
    expect(mid!.pre.map((r) => r.size)).toEqual([2, 5, 13]);
    expect([low!.direct.length, low!.ties, low!.pre.length]).toEqual([0, 24, 0]);
    expect(plan.map((p) => p.size)).toEqual([36, 36, 36]);
    // Bütün kulüpler yer bulur: 132 kulüp, üç lig aşamasında 108 yer, alt kupanın play-off'unda elenen 24.
    expect(plan.flatMap((p) => [...p.direct, ...p.qual, ...p.pre.flatMap((r) => r.enter)])).toHaveLength(132);
  });

  it('elenen bir alt kupaya resmî düzendeki yerden girer', () => {
    // Üst kupa: 1. tur alt kupanın play-off'una; 2. tur orta kupanın 3. turuna; 3. tur play-off'a ya da lig aşamasına.
    expect(plan[0]!.pre.map((r) => r.to)).toEqual([[2, 0, 2, 0], [1, -3, 1, -3], [1, 0, 1, 1]]);
    for (const r of plan[1]!.pre) expect(r.to.slice(0, 2)).toEqual([2, 0]);
    expect(problems(plan)).toEqual([]);
  });

  it('unvan sahibi ligden yer alamadıysa boşalan yerden girenler ön elemeye döner, bay geçen çıkmaz', () => {
    const slots = slotsOf(packCounts());
    const extra = (id: number): EuroSlot => ({ club: id, cup: 0, level: LEVEL.league, champ: false, swing: 0 });
    const one = planEurope([extra(900), ...slots]);
    const two = planEurope([extra(900), extra(901), ...slots]);
    for (const p of [one, two]) {
      expect(problems(p)).toEqual([]);
      expect(p[0]!.direct).toHaveLength(29);
      expect(p.map((x) => x.size)).toEqual([36, 36, 36]);
    }
    const champion11 = slots.find((s) => s.swing === 2)!.club;
    const second7 = slots.find((s) => s.swing === 1)!.club;
    expect(one[0]!.qual).toContain(champion11);
    expect(one[0]!.direct).toContain(second7);
    expect(two[0]!.direct).not.toContain(second7);
    expect(two[0]!.pre[2]!.enter).toContain(second7);
    // Öbür ülkelerin şampiyonları yerini korur (10. sıradaki ülkenin şampiyonu dahil).
    const direct10 = slots.filter((s) => s.cup === 0 && s.level === LEVEL.league && s.champ && s.swing === 0).map((s) => s.club);
    for (const id of direct10) expect(two[0]!.direct).toContain(id);
  });
});

describe('kıta kupası planı: başka dünyalar', () => {
  it('ülke ve kulüp sayısı ne olursa olsun sayılar tutar (20.000 uydurma dünya)', () => {
    const rng = deriveRng('plan', 1);
    const wrong: string[] = [];
    for (let i = 0; i < 20000 && wrong.length === 0; i++) {
      const slots = slotsOf(Array.from({ length: rng.int(4, 43) }, () => rng.int(1, 9)));
      for (let h = rng.int(0, 3); h > 0; h--) slots.unshift({ club: 10000 + h, cup: h === 1 ? 1 : 0, level: LEVEL.league, champ: false, swing: 0 });
      wrong.push(...problems(planEurope(slots)));
    }
    expect(wrong).toEqual([]);
  }, 60000);

  it('erişim harfleri: bilinmeyen harf kupa değildir; tablodaki her harf tanınır', () => {
    expect(accessCup('x')).toBe(-1);
    for (const row of [...C.accessFull, ...C.access]) for (const ch of row) expect(accessCup(ch)).toBeGreaterThanOrEqual(0);
  });
});
