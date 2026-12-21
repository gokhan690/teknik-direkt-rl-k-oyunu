import { describe, expect, it } from 'vitest';
import { P, POS_LINE } from '../model/attrs';
import type { Player, Tactic } from '../model/state';
import { cachedRating, familiarity, familiarityFast, ratingRow } from '../player/rating';
import { BENCH_MAX } from './tactic';
import { cloneTactic } from './tactic';
import { newGame, play } from '../testkit';
import { isAvailable } from '../world/lookup';
import { squadOf } from '../world/lookup';
import { pickLineup } from './select';

/**
 * Hız turu 5: `pickLineup` içindeki açgözlü yerleştirme artık her açık mevkinin en iyisini saklar. Aşağıdaki başvuru, eski
 * (her adımda bütün mevki × oyuncu çiftlerini tarayan) sürümün aynısıdır; çıktılar bire bir aynı olmalıdır.
 */
function pickLineupReference(
  tactic: Tactic, squad: readonly Player[], isAvailable: (p: Player) => boolean, benchSize: number, keep = false,
): void {
  const used = new Set<number>();
  const byId = new Map<number, Player>();
  for (const p of squad) byId.set(p.id, p);
  // Mevki puanı (özelliklerin ağırlıklı ortalaması) oyuncu × mevki başına bir kez hesaplanır: aynı mevkide iki yer
  // (iki stoper), değiş tokuş adımı ve özellikleri değişmemiş oyuncunun sonraki seçimleri aynı değeri kullanır
  // (`ratingRow`). İşlem sırası `selectionScore` ile aynıdır: sonuç bit bit aynı.
  const rated = new Map<number, Float64Array>();
  const score = (p: Player, pos: number): number => {
    let row = rated.get(p.id);
    if (!row) {
      row = ratingRow(p.attrs);
      rated.set(p.id, row);
    }
    return cachedRating(row, p.attrs, pos) * familiarity(p.pos[pos]!) * (0.75 + 0.25 * (p.cond / 100)) * (0.94 + 0.06 * (p.sharp / 100));
  };

  for (const slot of tactic.slots) {
    const current = slot.player === null ? undefined : byId.get(slot.player);
    if (keep && current && isAvailable(current) && !used.has(current.id)) used.add(current.id);
    else slot.player = null;
  }

  const fill = (pool: readonly Player[]) => {
    // Açgözlü atama: her adımda (boş mevki, oyuncu) çiftleri içinde en yüksek puanlıyı yerleştir.
    // Puan seçim boyunca değişmez (oyuncu ve mevki sabit): her (mevki, oyuncu) çifti bir kez hesaplanır.
    const slots = tactic.slots.length;
    const n = pool.length;
    let open = false;
    for (let i = 0; i < slots; i++) if (tactic.slots[i]!.player === null) open = true;
    if (!open) return;
    const taken = pool.map((p) => used.has(p.id));
    // Oyuncu başına satır ve çarpanlar bir kez okunur (`score` ile aynı ifade, aynı işlem sırası: sonuç bit bit aynı).
    const rows = pool.map((p) => ratingRow(p.attrs));
    const condF = new Float64Array(n);
    const sharpF = new Float64Array(n);
    for (let j = 0; j < n; j++) {
      condF[j] = 0.75 + 0.25 * (pool[j]!.cond / 100);
      sharpF[j] = 0.94 + 0.06 * (pool[j]!.sharp / 100);
    }
    const table = new Float64Array(slots * n).fill(NaN);
    for (;;) {
      let bestSlot = -1;
      let best: Player | null = null;
      let bestScore = -1;
      for (let i = 0; i < slots; i++) {
        const slot = tactic.slots[i]!;
        if (slot.player !== null) continue;
        for (let j = 0; j < n; j++) {
          if (taken[j]) continue;
          // Kaleci yalnızca kaleye, saha oyuncusu yalnızca sahaya (zorunlu kalmadıkça).
          let value = table[i * n + j]!;
          if (value !== value) {
            const p = pool[j]!;
            value = cachedRating(rows[j]!, p.attrs, slot.pos) * familiarityFast(p.pos[slot.pos]!) * condF[j]! * sharpF[j]!;
            table[i * n + j] = value;
          }
          if (value > bestScore) {
            bestScore = value;
            best = pool[j]!;
            bestSlot = i;
          }
        }
      }
      if (best === null) return;
      tactic.slots[bestSlot]!.player = best.id;
      used.add(best.id);
      for (let j = 0; j < n; j++) if (pool[j]!.id === best.id) taken[j] = true;
    }
  };

  fill(squad.filter(isAvailable));
  fill(squad); // yeterli oynayabilir oyuncu yoksa

  // Bir kez iyileştir: iki oyuncunun yerini değiştirmek toplamı artırıyorsa değiştir.
  if (!keep) {
    for (let i = 1; i < 11; i++) {
      for (let j = i + 1; j < 11; j++) {
        const a = byId.get(tactic.slots[i]!.player ?? -1);
        const b = byId.get(tactic.slots[j]!.player ?? -1);
        if (!a || !b) continue;
        const now = score(a, tactic.slots[i]!.pos) + score(b, tactic.slots[j]!.pos);
        const swapped = score(a, tactic.slots[j]!.pos) + score(b, tactic.slots[i]!.pos);
        if (swapped > now + 0.01) {
          tactic.slots[i]!.player = b.id;
          tactic.slots[j]!.player = a.id;
        }
      }
    }
  }

  // Yedekler: bir kaleci, sonra her hattan sırayla en iyiler.
  const rest = squad.filter((p) => !used.has(p.id) && isAvailable(p));
  const overall = (p: Player) => p.ca * (0.75 + 0.25 * (p.cond / 100));
  const lineOf = (p: Player) => {
    let best = 0;
    for (let i = 1; i < p.pos.length; i++) if (p.pos[i]! > p.pos[best]!) best = i;
    return POS_LINE[best]!;
  };
  const bench: number[] = [];
  const keepers = rest.filter((p) => p.pos[P.GK]! >= 15).sort((a, b) => overall(b) - overall(a) || a.id - b.id);
  if (keepers[0]) bench.push(keepers[0].id);
  const lines = [1, 2, 3].map((line) =>
    rest.filter((p) => lineOf(p) === line).sort((a, b) => overall(b) - overall(a) || a.id - b.id),
  );
  const limit = Math.min(benchSize, BENCH_MAX);
  for (let round = 0; bench.length < limit && round < 12; round++) {
    for (const line of lines) {
      const p = line[round];
      if (p && bench.length < limit) bench.push(p.id);
    }
  }
  tactic.bench = bench;

  const inXi = new Set(tactic.slots.map((s) => s.player));
  const valid = (id: number | null) => (id !== null && inXi.has(id) ? id : null);
  tactic.pens = valid(tactic.pens);
  tactic.freeKicks = valid(tactic.freeKicks);
  tactic.corners = valid(tactic.corners);
  tactic.captain = valid(tactic.captain);
}


describe('pickLineup: en iyi aday saklayan yerleştirme eski tam tarama ile aynı', () => {
  it('bütün kulüpler, kondisyon / sakatlık karışımıyla, keep açık ve kapalı: ilk 11, yedekler ve kaptan alanları aynı', () => {
    const g = newGame('hiz5-lineup', 3);
    play(g, 40);
    let checked = 0;
    for (const club of g.clubs) {
      const squad = squadOf(g, club);
      if (squad.length < 11) continue;
      for (const variant of [0, 1, 2]) {
        const avail = (p: Player) => (variant === 0 ? true : isAvailable(p, g.today) && (variant === 1 || p.id % 3 !== 0));
        for (const keep of [false, true]) {
          const a: Tactic = cloneTactic(club.tactic);
          const b: Tactic = cloneTactic(club.tactic);
          pickLineup(a, squad, avail, 7, keep);
          pickLineupReference(b, squad, avail, 7, keep);
          expect(a.slots.map((s) => s.player)).toEqual(b.slots.map((s) => s.player));
          expect(a.bench).toEqual(b.bench);
          expect([a.pens, a.freeKicks, a.corners, a.captain]).toEqual([b.pens, b.freeKicks, b.corners, b.captain]);
          checked++;
        }
      }
    }
    expect(checked).toBeGreaterThan(100);
  });
});
