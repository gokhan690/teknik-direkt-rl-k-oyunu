/**
 * Yedek hazırlığı: bir oyuncu giderse yerine kim oynar ve takım ne kadar zayıflar. Transfer pazarlığının iki
 * yanında da aynı hesap kullanılır:
 *  - Kullanıcının oyuncusuna teklif geldiğinde ekranda gösterilir (son gün stoperine gelen teklif gibi).
 *  - Kullanıcı bir YZ kulübünün oyuncusunu istediğinde satıcı bu hesaba bakar: yedeği hazır değilse ve dönemin
 *    bitmesine az kaldıysa satmaz ya da bedeli yükseltir.
 *
 * Hesap kadronun *bugünkü* hâlinden yapılır: en iyi 11 (kondisyon sayılmaz), oyuncu çıkarılınca kurulan 11 ve
 * aradaki puan kaybı. Pazar seçeneği: serbest ya da satış listesindeki, yedekten iyi ve bütçeye sığan oyuncular.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { dataEpoch as dataEpoch_i } from '../core/dataEpoch';
import type { Club, GameState, Player } from '../model/state';
import { GROUP_MIN as GROUP_MIN_i, GROUP_OF_POS as GROUP_OF_POS_i, groupCounts as groupCounts_i, groupOf as groupOf_i } from '../player/groups';
import { ratingAt as ratingAt_i } from '../player/rating';
import { pickLineup as pickLineup_i } from '../tactics/select';
import { cloneTactic as cloneTactic_i } from '../tactics/tactic';
import { squadOf as squadOf_i } from '../world/lookup';
import { isInterested as isInterested_i } from './contract';
import { askingPrice as askingPrice_i, hasForeignRoom as hasForeignRoom_i } from './market';
import { spendable as spendable_i } from './rivals';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const dataEpoch = dataEpoch_i;
const GROUP_MIN = GROUP_MIN_i;
const GROUP_OF_POS = GROUP_OF_POS_i;
const groupCounts = groupCounts_i;
const groupOf = groupOf_i;
const ratingAt = ratingAt_i;
const pickLineup = pickLineup_i;
const cloneTactic = cloneTactic_i;
const squadOf = squadOf_i;
const isInterested = isInterested_i;
const askingPrice = askingPrice_i;
const hasForeignRoom = hasForeignRoom_i;
const spendable = spendable_i;

const T = BALANCE.transfer;

export interface Readiness {
  /** Oyuncu kulübün en iyi 11'inde mi ve hangi mevkide (11'de değilse en iyi mevkisi). */
  starter: boolean;
  pos: number;
  /** Oyuncunun o mevkideki puanı (iç ölçek). */
  rating: number;
  /** Gidince 11'e giren oyuncu ve onun oynayacağı mevkideki puanı; 11'de değilse ya da kimse yoksa null / 0. */
  cover: number | null;
  coverRating: number;
  /** En iyi 11'in toplam puan kaybı (iç ölçek; 2 puan ≈ 1 genel puan). */
  loss: number;
  /** Transfer döneminin kapanmasına kalan gün; dönem kapalıysa −1. */
  daysLeft: number;
  /** Yedekten iyi, bütçeye sığan ve gelmeye razı pazar seçenekleri: serbest oyuncular / satış listesindekiler. */
  free: number;
  listed: number;
  /** Mevki grubunda kalan oyuncu sayısı asgarinin altına düşer mi. */
  thin: boolean;
  /** 0 hazır, 1 riskli, 2 açıkta. */
  level: number;
}

/** Transfer döneminin kapanmasına kalan gün (kapanış günü 0); dönem kapalıysa −1. */
export function windowDaysLeft(state: GameState): number {
  if (state.transfers.window === 0) return -1;
  let day = -1;
  for (const e of state.queue) if (e.type === 'windowClose' && e.day >= state.today && (day < 0 || e.day < day)) day = e.day;
  return day < 0 ? -1 : day - state.today;
}

interface Xi {
  ids: (number | null)[];
  pos: number[];
  total: number;
}

/**
 * Gün içi en iyi 11 belleği (yalnızca `withReadinessMemo` süresince, aksi hâlde null): (kulüp, çıkarılan oyuncu) başına son
 * sonuç; kadro kimlikleri ve yerleşimin mevkileri aynıysa aynı sonuç döner. 11, yalnızca kimlik, özellik, yatkınlık ve yetenekten
 * kurulur; bunlar günün transfer işlerinde değişmez (kadro değişirse kimlik listesi farklı olur ve bellek kullanılmaz).
 */
let xiMemo: Map<number, { ids: number[]; slotPos: number[]; xi: Xi }> | null = null;

/** Hata ayıklama: bellekten okunan her sonuç baştan hesaplananla karşılaştırılır (testler açar; üretimde kapalı). */
export const xiMemoAudit = { on: false, hits: 0 };

/** `fn` süresince `bestXi` sonuçları bellekten gelir (bkz. `xiMemo`); yalnızca oyuncuların özellikleri değişmeyen işler için. */
export function withReadinessMemo<T>(fn: () => T, owner?: object, week = 0): T {
  const prev = xiMemo;
  // `owner` (oyuncu dizisi) verilirse bellek günler arası korunur: sahip, hafta ve veri sürümü (`core/dataEpoch.ts`) aynıysa
  // özellik ve yatkınlık değişmemiştir; sonuç yalnızca kimlik listesi, mevki dizilimi ve bunlara bağlı olduğundan (kadro değişirse
  // kimlik listesi farklıdır) önceki günün 11'i geçerlidir.
  const k = xiStore;
  if (owner !== undefined && k !== null && k.owner === owner && k.week === week && k.epoch === dataEpoch.n) xiMemo = k.map;
  else {
    xiMemo = new Map();
    if (owner !== undefined) xiStore = { map: xiMemo, owner, week, epoch: dataEpoch.n };
  }
  try {
    return fn();
  } finally {
    xiMemo = prev;
  }
}

let xiStore: { map: Map<number, { ids: number[]; slotPos: number[]; xi: Xi }>; owner: object; week: number; epoch: number } | null = null;

const sameList = (a: readonly number[], b: readonly number[]): boolean => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

function bestXi(club: Club, squad: readonly Player[], without: number): Xi {
  const memo = xiMemo;
  if (memo === null || club.id >= 8192 || without >= 1e7) return computeXi(club, squad, without);
  const key = (without + 1) * 8192 + club.id;
  const hit = memo.get(key);
  const slots = club.tactic.slots;
  if (hit !== undefined && sameList(hit.ids, club.squad) && hit.slotPos.length === slots.length && hit.slotPos.every((q, i) => q === slots[i]!.pos)) {
    if (xiMemoAudit.on) {
      xiMemoAudit.hits++;
      const fresh = computeXi(club, squad, without);
      if (JSON.stringify(fresh) !== JSON.stringify(hit.xi)) throw new Error(`en iyi 11 belleği eskidi: kulüp ${club.id}`);
    }
    return hit.xi;
  }
  const xi = computeXi(club, squad, without);
  memo.set(key, { ids: club.squad.slice(), slotPos: slots.map((x) => x.pos), xi });
  return xi;
}

function computeXi(club: Club, squad: readonly Player[], without: number): Xi {
  const tactic = cloneTactic(club.tactic);
  // Kondisyon ve maç eksiği sayılmaz: soru "bu kadro kâğıt üstünde ne kadar zayıflar".
  // Seçim yalnız kimliği, özellikleri, mevki yatkınlığını, yeteneği, kondisyonu ve maç hazırlığını okur: bütün kaydı
  // kopyalamak yerine bu alanlar taşınır (sonuç aynı, ayırma çok daha küçük).
  const pool = squad
    .filter((p) => p.id !== without)
    .map((p) => ({ id: p.id, attrs: p.attrs, pos: p.pos, ca: p.ca, cond: 100, sharp: 100 }) as unknown as Player);
  pickLineup(tactic, pool, () => true, 0, false);
  const byId = new Map<number, Player>();
  for (const p of pool) byId.set(p.id, p);
  let total = 0;
  for (const slot of tactic.slots) {
    const p = slot.player === null ? undefined : byId.get(slot.player);
    if (p) total += ratingAt(p.attrs, p.pos, slot.pos);
  }
  return { ids: tactic.slots.map((s) => s.player), pos: tactic.slots.map((s) => s.pos), total };
}

/**
 * `club`, `player`ı bugün verirse yerini ne kadar doldurabilir. Durum değişmez.
 *
 * `levelOnly`: çağıran yalnız `level`, `starter`, `loss` ve `daysLeft` okuyorsa (YZ satıcısı). Pazar yalnız düzeyi
 * değiştirebileceği zaman (düzey > 0 ve grup ince değil) ve ilk uygun oyuncuya kadar taranır; `level` tam hesapla
 * aynıdır, `free` / `listed` ise sayım değildir (0 ya da ilk bulunan). Ekran tam sayımı ister, bu yüzden varsayılan kapalı.
 */
export function replacementReadiness(state: GameState, club: Club, player: Player, levelOnly = false): Readiness {
  const squad = squadOf(state, club);
  const daysLeft = windowDaysLeft(state);
  const group = groupOf(player);
  const thin = groupCounts(squad)[group]! - 1 < GROUP_MIN[group]!;
  const best = bestXi(club, squad, -1);
  const at = best.ids.indexOf(player.id);
  if (at < 0) {
    const pos = best.pos.find((q) => GROUP_OF_POS[q] === group) ?? 0;
    return {
      starter: false, pos, rating: ratingAt(player.attrs, player.pos, pos), cover: null, coverRating: 0, loss: 0, daysLeft,
      free: 0, listed: 0, thin, level: thin ? 1 : 0,
    };
  }
  const pos = best.pos[at]!;
  const rating = ratingAt(player.attrs, player.pos, pos);
  const rest = bestXi(club, squad, player.id);
  const before = new Set(best.ids);
  let cover: Player | null = null;
  let coverRating = 0;
  rest.ids.forEach((id, i) => {
    if (id === null || before.has(id)) return;
    const p = squad.find((q) => q.id === id);
    if (!p) return;
    cover = p;
    coverRating = ratingAt(p.attrs, p.pos, rest.pos[i]!);
  });
  const loss = Math.max(0, Math.round(best.total - rest.total));

  // Pazar: yedekten belirgin iyi, o mevki grubundan, bütçeye sığan ve gelmeye razı oyuncular.
  let free = 0;
  let listed = 0;
  const need = rating - T.readyLoss;
  const budget = spendable(club);
  let level = loss <= T.readyLoss ? 0 : loss <= T.exposedLoss ? 1 : 2;
  if (thin && level < 1) level = 1;
  // Pazar düzeyi yalnız "düzey > 0 ve grup ince değil" iken ve tek bir uygun oyuncuyla değiştirir (aşağıdaki son adım).
  if (!levelOnly || (level > 0 && !thin)) {
    for (const p of state.players) {
      if (p.clubId === club.id || p.loan !== null || p.pre !== null) continue;
      if (p.clubId !== null && !p.listed) continue;
      if (groupOf(p) !== group || ratingAt(p.attrs, p.pos, pos) < need) continue;
      if (!hasForeignRoom(state, club, p) || !isInterested(state, p, club, true)) continue; // kişilik ortalama sayılır: kulüp bilmez, talep de sızdırmaz
      if (p.clubId === null) free++;
      else if (daysLeft > T.deadlineDays && askingPrice(state, p) <= budget) listed++;
      if (levelOnly && free + listed > 0) break;
    }
  }

  // Serbest oyuncu dönem dışında da alınır; listedeki oyuncu için pazarlık süresi gerekir.
  if (level > 0 && !thin && free + listed > 0) level--;
  return { starter: true, pos, rating, cover: cover ? (cover as Player).id : null, coverRating, loss, daysLeft, free, listed, thin, level };
}
