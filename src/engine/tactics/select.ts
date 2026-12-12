/**
 * YZ kadro seçimi: oynayabilir oyunculardan dizilişe göre en iyi 11 ve yedekler.
 * Kullanıcının kadrosunu "otomatik seç" ve maç günü eksik kadroyu tamamlama da buradan geçer.
 */

import { P, POS_LINE } from '../model/attrs';
import type { Player, Tactic } from '../model/state';
import { ratingAt } from '../player/rating';
import { BENCH_MAX } from './tactic';

/** Oyuncunun o mevkideki maç günü değeri: etkin puan × kondisyon etkisi. */
export function selectionScore(player: Player, pos: number): number {
  const cond = 0.75 + 0.25 * (player.cond / 100);
  const sharp = 0.94 + 0.06 * (player.sharp / 100);
  return ratingAt(player.attrs, player.pos, pos) * cond * sharp;
}

/**
 * İlk 11'i ve yedekleri seçer. `keep` true ise taktikte zaten atanmış, oynayabilir oyuncular yerinde
 * kalır ve yalnızca boş/geçersiz yerler doldurulur. Sonuç her zaman 11 farklı oyuncudur; oynayabilir
 * oyuncu sayısı 11'den azsa kalan yerler oynayamayanlarla tamamlanır.
 */
export function pickLineup(
  tactic: Tactic, squad: readonly Player[], isAvailable: (p: Player) => boolean, benchSize: number, keep = false,
): void {
  const used = new Set<number>();
  const byId = new Map<number, Player>();
  for (const p of squad) byId.set(p.id, p);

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
    const taken = pool.map((p) => used.has(p.id));
    const table = new Array<number>(slots * n).fill(NaN);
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
          let score = table[i * n + j]!;
          if (score !== score) {
            score = selectionScore(pool[j]!, slot.pos);
            table[i * n + j] = score;
          }
          if (score > bestScore) {
            bestScore = score;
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
        const now = selectionScore(a, tactic.slots[i]!.pos) + selectionScore(b, tactic.slots[j]!.pos);
        const swapped = selectionScore(a, tactic.slots[j]!.pos) + selectionScore(b, tactic.slots[i]!.pos);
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
