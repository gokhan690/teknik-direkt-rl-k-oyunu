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

import { BALANCE } from '../balance';
import type { Club, GameState, Player } from '../model/state';
import { GROUP_MIN, GROUP_OF_POS, groupCounts, groupOf } from '../player/groups';
import { ratingAt } from '../player/rating';
import { pickLineup } from '../tactics/select';
import { cloneTactic } from '../tactics/tactic';
import { squadOf } from '../world/lookup';
import { isInterested } from './contract';
import { askingPrice, hasForeignRoom } from './market';
import { spendable } from './rivals';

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

function bestXi(club: Club, squad: readonly Player[], without: number): Xi {
  const tactic = cloneTactic(club.tactic);
  // Kondisyon ve maç eksiği sayılmaz: soru "bu kadro kâğıt üstünde ne kadar zayıflar".
  const pool = squad.filter((p) => p.id !== without).map((p): Player => ({ ...p, cond: 100, sharp: 100 }));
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

/** `club`, `player`ı bugün verirse yerini ne kadar doldurabilir. Durum değişmez. */
export function replacementReadiness(state: GameState, club: Club, player: Player): Readiness {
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
  for (const p of state.players) {
    if (p.clubId === club.id || p.loan !== null || p.pre !== null) continue;
    if (p.clubId !== null && !p.listed) continue;
    if (groupOf(p) !== group || ratingAt(p.attrs, p.pos, pos) < need) continue;
    if (!hasForeignRoom(state, club, p) || !isInterested(state, p, club)) continue;
    if (p.clubId === null) free++;
    else if (daysLeft > T.deadlineDays && askingPrice(state, p) <= budget) listed++;
  }

  let level = loss <= T.readyLoss ? 0 : loss <= T.exposedLoss ? 1 : 2;
  if (thin && level < 1) level = 1;
  // Serbest oyuncu dönem dışında da alınır; listedeki oyuncu için pazarlık süresi gerekir.
  if (level > 0 && !thin && free + listed > 0) level--;
  return { starter: true, pos, rating, cover: cover ? (cover as Player).id : null, coverRating, loss, daysLeft, free, listed, thin, level };
}
