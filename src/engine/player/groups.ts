/** Mevki grupları: kadro ihtiyacı analizi ve sözleşme beklentileri için. */

import { BALANCE } from '../balance';
import { dataEpoch as dataEpoch_i } from '../core/dataEpoch';
import type { Player } from '../model/state';
import { bestPosition as bestPosition_i } from './rating';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const bestPosition = bestPosition_i;
const dataEpoch = dataEpoch_i;

/** Mevki grubu: 0 kaleci, 1 stoper, 2 bek, 3 merkez orta saha, 4 kanat, 5 forvet. */
export const GROUP_OF_POS: readonly number[] = [0, 2, 1, 2, 2, 2, 3, 4, 3, 4, 4, 3, 4, 5];
export const GROUP_COUNT = 6;
export const GROUP_MIN: readonly number[] = [2, 3, 3, 4, 3, 2];
export const GROUP_TARGET: readonly number[] = [3, 4, 4, 6, 4, 4];

/**
 * Gün içi grup önbelleği (yalnızca `withGroupMemo` süresince, aksi hâlde null): oyuncu kimliğine göre mevki grubu, henüz
 * hesaplanmayan -1. Grup yalnızca mevki yatkınlığına ve (eşitlikte) özelliklere bağlıdır; bunlar haftalık gelişim, mevki
 * eğitimi ve sezon devrinde değişir, günün transfer işlerinde değişmez. Önbellek durumun parçası değildir, kaydedilmez.
 */
let memo: Int8Array | null = null;

/** Hata ayıklama: önbellekten okunan her değer baştan hesaplananla karşılaştırılır (testler açar; üretimde kapalı). */
export const groupMemoAudit = { on: false, hits: 0, reused: 0 };

/**
 * `fn` süresince `groupOf` oyuncu başına bir kez hesaplanır. Yalnızca oyuncuların özelliklerini ve mevki yatkınlığını
 * değiştirmeyen işler için (günün transferleri); `size` kimliklerin üst sınırıdır (`nextPlayerId`), ondan büyük kimlikli
 * (süre içinde doğan) oyuncu önbelleğe girmez.
 */
export function withGroupMemo<T>(size: number, fn: () => T, owner?: object, week = 0): T {
  const prev = memo;
  const len = Math.max(0, size);
  // `owner` (oyuncu dizisi) verilirse tablo günler arasında korunur: sahip, boyut, hafta ve veri sürümü (`core/dataEpoch.ts`)
  // aynıysa özellik ve yatkınlık değişmemiştir, önceki günün grupları geçerlidir.
  const k = persistKey;
  if (owner !== undefined && persistBuf !== null && k !== null && k.owner === owner && k.size === len && k.week === week && k.epoch === dataEpoch.n) {
    memo = persistBuf;
    groupMemoAudit.reused++;
  } else if (owner !== undefined && persistBuf !== null && k !== null && k.owner === owner && k.size < len && k.week === week && k.epoch === dataEpoch.n) {
    // Yalnızca yeni kimlikler doğdu (özellik ve yatkınlık sürümü aynı): eski oyuncuların grupları geçerlidir, yeni kuyruk -1.
    const grown = new Int8Array(len).fill(-1);
    grown.set(persistBuf);
    memo = grown;
    persistBuf = grown;
    persistKey = { owner, size: len, week, epoch: k.epoch };
    groupMemoAudit.reused++;
  } else {
    memo = new Int8Array(len).fill(-1);
    if (owner !== undefined) {
      persistBuf = memo;
      persistKey = { owner, size: len, week, epoch: dataEpoch.n };
    }
  }
  try {
    return fn();
  } finally {
    memo = prev;
  }
}

let persistBuf: Int8Array | null = null;
let persistKey: { owner: object; size: number; week: number; epoch: number } | null = null;

export function groupOf(player: Player): number {
  const m = memo;
  if (m !== null) {
    const id = player.id;
    if (id >= 0 && id < m.length) {
      const cached = m[id]!;
      if (cached >= 0) {
        if (groupMemoAudit.on) {
          groupMemoAudit.hits++;
          if (GROUP_OF_POS[bestPosition(player.attrs, player.pos)] !== cached) throw new Error(`grup önbelleği eskidi: oyuncu ${id}`);
        }
        return cached;
      }
      const fresh = GROUP_OF_POS[bestPosition(player.attrs, player.pos)]!;
      m[id] = fresh;
      return fresh;
    }
  }
  return GROUP_OF_POS[bestPosition(player.attrs, player.pos)]!;
}

export function groupCounts(squad: readonly Player[]): number[] {
  const counts = [0, 0, 0, 0, 0, 0];
  for (const p of squad) counts[groupOf(p)]!++;
  return counts;
}

/** Oyuncunun kadrodaki yetenek sırası (0 = en iyi). */
export function rankInSquad(squad: readonly Player[], player: Player): number {
  let rank = 0;
  for (const p of squad) if (p.id !== player.id && p.ca > player.ca) rank++;
  return rank;
}

/** Oyuncu "Genç" kadro rolüyle sözleşme yapacak yaşta mı. */
export function isYouthRoleAge(age: number): boolean {
  return age <= BALANCE.contract.youthRoleAge;
}
