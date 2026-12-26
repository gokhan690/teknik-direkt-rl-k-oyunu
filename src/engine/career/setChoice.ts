/**
 * Rakip hocanın rakibe özel talimatı ve duran top düzeni (şema v23). Kullanıcının seçtiğiyle aynı alanlara yazılır
 * (`Tactic.watch`, `Tactic.pieces`), aynı bedeli öder (`BALANCE.match.watch` / `pieces`). Karar yalnızca o maçın kopyasındadır.
 *
 * - Talimat: uyumlu hoca, rakibin açıklanan ilk 11'inde takım arkadaşlarından belirgin öne çıkan tek bir oyuncu varsa ona adam
 *   verir (forvete markaj, oyun kurucuya pres). Öne çıkan yoksa kimseyi yerinden oynatmaz.
 * - Duran top: hoca kendi ilk 11'ine bakar (uzun boylu kafacı, çevik kafacı, usta vuruşçu, adam takibi ya da yer tutma) ve hava
 *   gücünü rakibinkiyle karşılaştırır. Rakibin duran top düzeni gizlidir ve okunmaz.
 *
 * Saf ve belirlenimcidir; rastgele sayı kullanmaz.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { A as A_i, P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import type { GameState, Player, SetPieces, Tactic, WatchOrder } from '../model/state';
import { ratingAt as ratingAt_i } from '../player/rating';
import { WATCH as WATCH_i } from '../tactics/tactic';
import { findPlayer as findPlayer_i } from '../world/lookup';

const BALANCE = BALANCE_i;
const A = A_i;
const P = P_i;
const POS_LINE = POS_LINE_i;
const ratingAt = ratingAt_i;
const WATCH = WATCH_i;
const findPlayer = findPlayer_i;

const W = BALANCE.coachAi.watch;
const S = BALANCE.coachAi.pieces;

interface Man {
  p: Player;
  pos: number;
}

/** Sahaya çıkacak saha oyuncuları (kaleci hariç), diziliş sırasıyla. */
function outfield(state: GameState, tactic: Tactic): Man[] {
  const out: Man[] = [];
  for (const slot of tactic.slots) {
    const p = slot.player === null || slot.pos === P.GK ? undefined : findPlayer(state, slot.player);
    if (p) out.push({ p, pos: slot.pos });
  }
  return out;
}

/** Rakibin öne çıkan oyuncusuna verilecek emir; öne çıkan yoksa ya da hocanın uyumu düşükse boş. */
export function chooseWatch(state: GameState, lineup: Tactic, adapt: number): WatchOrder[] {
  if (adapt < W.adaptFrom) return [];
  const men = outfield(state, lineup);
  if (men.length < 8) return [];
  const rates = men.map((m) => ratingAt(m.p.attrs, m.p.pos, m.pos));
  const mean = rates.reduce((a, b) => a + b, 0) / rates.length;
  let best = -1;
  men.forEach((m, i) => {
    if (POS_LINE[m.pos]! < 2 || m.pos === P.DM) return;
    if (best < 0 || rates[i]! > rates[best]!) best = i;
  });
  if (best < 0 || rates[best]! < mean * (1 + W.standout - W.perAdapt * (adapt - W.adaptFrom))) return [];
  const star = men[best]!;
  const at = star.p.attrs;
  // Topu dağıtan oyuncu markajla durmaz, top ayağına gelince sıkıştırılır; koşan ve vuran oyuncu sıkı izlenir.
  const maker = star.pos === P.MC || (star.pos === P.AMC && at[A.passing]! + at[A.vision]! > at[A.finishing]! + at[A.offTheBall]!);
  return [{ id: star.p.id, mode: maker ? WATCH.press : WATCH.mark }];
}

/** En iyi `n` değerin ortalaması. */
function top(values: number[], n: number): number {
  const list = [...values].sort((a, b) => b - a).slice(0, n);
  return list.length > 0 ? list.reduce((a, b) => a + b, 0) / list.length : 0;
}

const air = (p: Player): number => (p.attrs[A.jumping]! + p.attrs[A.heading]! + p.attrs[A.strength]!) / 3;

/** Hocanın duran top düzeni: kendi oyuncularının yapısı, risk iştahı (1..5) ve rakibi okuyan hocada hava gücü farkı. */
export function choosePieces(state: GameState, tactic: Tactic, lineup: Tactic, risk: number, adapt: number): SetPieces {
  const own = outfield(state, tactic).map((m) => m.p);
  const foe = outfield(state, lineup).map((m) => m.p);
  const out: SetPieces = { att: 0, def: 0, men: 0, fk: 0 };
  if (own.length < 8 || foe.length < 8) return out;
  // Uyumu düşük hoca rakibe bakmaz: her maça aynı düzenle çıkar.
  const gap = adapt >= S.adaptFrom ? top(own.map(air), 4) - top(foe.map(air), 4) : 0;
  // Hava topunda ezilen takım orta açmaz; öbürleri en iyi kafacısının yapısına göre direği seçer.
  if (gap <= -S.airGap) out.att = 3;
  else {
    const head = own.reduce((a, b) => (air(b) > air(a) ? b : a));
    const lean = (head.attrs[A.acceleration]! + head.attrs[A.anticipation]!) / 2 - head.attrs[A.jumping]!;
    if (lean >= S.near) out.att = 1;
    else if (lean <= S.far) out.att = 2;
  }
  if (out.att !== 3) out.men = gap >= S.airGap && risk >= 3 ? 2 : risk <= S.shyRisk ? 1 : 0;
  // Savunma: adam takibi iyi olan kadro adam adama, yer tutması iyi olan alan savunur.
  const hold = top(own.map((p) => p.attrs[A.marking]!), 5) - top(own.map((p) => p.attrs[A.positioning]!), 5);
  if (hold >= S.defGap) out.def = 1;
  else if (hold <= -S.defGap) out.def = 2;
  const taker = top(own.map((p) => p.attrs[A.setPieces]!), 1);
  if (taker >= S.shooter) out.fk = 2;
  else if (gap >= S.airGap) out.fk = 1;
  return out;
}
