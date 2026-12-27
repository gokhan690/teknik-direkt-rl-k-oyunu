/**
 * YZ kadro seçimi: oynayabilir oyunculardan dizilişe göre en iyi 11 ve yedekler.
 * Kullanıcının kadrosunu "otomatik seç" ve maç günü eksik kadroyu tamamlama da buradan geçer.
 */

import { P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import type { Player, Tactic } from '../model/state';
import { cachedRating as cachedRating_i, familiarity as familiarity_i, familiarityFast as familiarityFast_i, ratingRow as ratingRow_i } from '../player/rating';
import { BENCH_MAX as BENCH_MAX_i } from './tactic';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const P = P_i;
const POS_LINE = POS_LINE_i;
const cachedRating = cachedRating_i;
const familiarity = familiarity_i;
const familiarityFast = familiarityFast_i;
const ratingRow = ratingRow_i;
const BENCH_MAX = BENCH_MAX_i;

/** Oyuncunun o mevkideki maç günü değeri: etkin puan × kondisyon etkisi. */
export function selectionScore(player: Player, pos: number): number {
  const cond = 0.75 + 0.25 * (player.cond / 100);
  const sharp = 0.94 + 0.06 * (player.sharp / 100);
  // `ratingAt(attrs, pos, p)` ile aynı işlem sırası (puan × yatkınlık × kondisyon × hazırlık), puan satırdan okunur: sonuç bit bit aynı.
  return cachedRating(ratingRow(player.attrs), player.attrs, pos) * familiarityFast(player.pos[pos]!) * cond * sharp;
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
    // Her açık mevkinin en iyi oyuncusu (ilk dizinli en yüksek puan) saklanır; yalnızca o oyuncu alınınca mevki yeniden taranır.
    // Her adımın sonucu bütün (mevki, oyuncu) çiftlerinin sıralı taramasıyla aynıdır: genel en yüksek puanlı çiftlerden ilk mevki
    // ve onun ilk oyuncusu (kümenin yalnızca küçülmesi, taranmamış mevkinin en iyisini değiştirmez).
    const slotBest = new Float64Array(slots);
    const slotArg = new Int32Array(slots).fill(-2);
    for (;;) {
      let bestSlot = -1;
      let best = -1;
      let bestScore = -1;
      for (let i = 0; i < slots; i++) {
        const slot = tactic.slots[i]!;
        if (slot.player !== null) continue;
        let arg = slotArg[i]!;
        if (arg === -2 || (arg >= 0 && taken[arg])) {
          let bv = -1;
          arg = -1;
          for (let j = 0; j < n; j++) {
            if (taken[j]) continue;
            // Kaleci yalnızca kaleye, saha oyuncusu yalnızca sahaya (zorunlu kalmadıkça).
            let value = table[i * n + j]!;
            if (value !== value) {
              const p = pool[j]!;
              value = cachedRating(rows[j]!, p.attrs, slot.pos) * familiarityFast(p.pos[slot.pos]!) * condF[j]! * sharpF[j]!;
              table[i * n + j] = value;
            }
            if (value > bv) {
              bv = value;
              arg = j;
            }
          }
          slotBest[i] = bv;
          slotArg[i] = arg;
        }
        if (arg >= 0 && slotBest[i]! > bestScore) {
          bestScore = slotBest[i]!;
          best = arg;
          bestSlot = i;
        }
      }
      if (best < 0) return;
      const chosen = pool[best]!;
      tactic.slots[bestSlot]!.player = chosen.id;
      used.add(chosen.id);
      for (let j = 0; j < n; j++) if (pool[j]!.id === chosen.id) taken[j] = true;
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

/**
 * Taktiğin boş ve geçersiz yerlerini doldurur; `ok` oyuncuların yeri oynamaz. Kullanıcının seçtiği yedekler, kaptan ve
 * duran top oyuncuları `stays` dediği sürece korunur; kulübede boşalan yerler otomatik seçimle tamamlanır.
 */
export function refillTactic(tactic: Tactic, squad: readonly Player[], ok: (p: Player) => boolean, stays: (id: number) => boolean, limit: number): void {
  const chosen = tactic.bench;
  const takers = [tactic.pens, tactic.freeKicks, tactic.corners, tactic.captain];
  pickLineup(tactic, squad, ok, limit, true);
  const taken = new Set<number>();
  for (const slot of tactic.slots) if (slot.player !== null) taken.add(slot.player);
  const bench: number[] = [];
  const add = (id: number): void => {
    if (bench.length >= limit || taken.has(id)) return;
    taken.add(id);
    bench.push(id);
  };
  const isKeeper = (id: number): boolean => squad.some((p) => p.id === id && p.pos[P.GK]! >= 15);
  for (const id of chosen) if (stays(id)) add(id);
  const keeper = bench.some(isKeeper);
  for (const id of tactic.bench) if (!keeper || !isKeeper(id)) add(id);
  tactic.bench = bench;
  const [pens, freeKicks, corners, captain] = takers.map((id) => (id !== null && stays(id) ? id : null)) as [number | null, number | null, number | null, number | null];
  Object.assign(tactic, { pens, freeKicks, corners, captain });
}
