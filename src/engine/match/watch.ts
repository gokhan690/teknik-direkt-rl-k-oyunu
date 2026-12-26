/**
 * Rakibe özel talimat (şema v23; `Tactic.watch`): "yakın markaj" ve "üstüne bas" emirleri sahada kime düşer.
 *
 * Emir bir rakip oyuncuya verilir, kimin yapacağını takım bulur: savunma yeri o oyuncunun hücum yerine en yakın olan ve işe
 * en yatkın saha oyuncusu (bir oyuncuya bir emir). Rakip o an sahada değilse emir işlemez; oyuna girince kendiliğinden başlar.
 *
 * Etkisi ve bedeli `BALANCE.match.watch` içindedir, iki takım için aynıdır:
 * - markaj: o oyuncunun top alma payı takım arkadaşlarına kayar (`shy`), ona giden pas zorlaşır (`tight`), karşısında hep takipçi vardır;
 * - pres: top ondayken pası, ortası ve çalımı zorlaşır (`press`), karşısına hep takipçi çıkar;
 * - bedel: takipçi kendi yerinden hedefe kayar (`pull`), başka yerlere yetişemez (`tied`), daha çok yorulur (`tire`) ve faul yapar (`foul`).
 *
 * Saf ve belirlenimcidir; rastgele sayı kullanmaz.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { A as A_i } from '../model/attrs';
import { slotShape as slotShape_i } from '../tactics/shape';
import { WATCH as WATCH_i } from '../tactics/tactic';
import type { MatchState } from './types';

const BALANCE = BALANCE_i;
const A = A_i;
const slotShape = slotShape_i;
const WATCH = WATCH_i;

export interface Shadow {
  /** Takipçinin kendi takımındaki yeri ve hedefin rakip takımdaki yeri (0..10). */
  slot: number;
  target: number;
  mode: number;
}

/** İşe yatkınlık (iç ölçek 10..200): markajda yer tutma ve adam takibi, preste ikili mücadele ve çalışkanlık. */
function talent(attrs: readonly number[], mode: number): number {
  return mode === WATCH.mark
    ? (attrs[A.marking]! * 2 + attrs[A.positioning]! + attrs[A.tackling]! + attrs[A.pace]!) / 5
    : (attrs[A.tackling]! * 2 + attrs[A.workRate]! + attrs[A.anticipation]! + attrs[A.pace]!) / 5;
}

/** `side` takımının sahadaki rakiplere işleyen emirleri, emir sırasıyla. */
export function shadowsOf(ms: MatchState, side: number): Shadow[] {
  const own = ms.teams[side]!;
  const opp = ms.teams[1 - side]!;
  const out: Shadow[] = [];
  const busy = new Set<number>();
  for (const order of own.tactic.watch) {
    const target = opp.xi.findIndex((index) => index >= 0 && ms.players[index]!.id === order.id);
    // Kaleciye emir verilmez: topla buluşması ve baskı kaleci kararlarındadır (`match/keeper.ts`).
    if (target <= 0) continue;
    const at = slotShape(opp.tactic, target);
    let best = -1;
    let bestCost = Infinity;
    for (let s = 1; s < own.xi.length; s++) {
      if (own.xi[s]! < 0 || busy.has(s)) continue;
      const shape = slotShape(own.tactic, s);
      const across = shape.dx - (2 - at.ax);
      const down = shape.dy - (5 - at.ay);
      const cost = across * across + down * down - (BALANCE.match.watch.talent * talent(ms.players[own.xi[s]!]!.attrs, order.mode)) / 100;
      if (cost < bestCost - 1e-9) {
        bestCost = cost;
        best = s;
      }
    }
    if (best < 0) continue;
    busy.add(best);
    out.push({ slot: best, target, mode: order.mode });
  }
  return out;
}
