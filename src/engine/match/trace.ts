/**
 * Pozisyon izi: izlenen maçta motorun bir pozisyonu çözerken gerçekten hesapladığı ayrıntıları (pasın çıktığı ve
 * ulaştığı bölge, eşleştirilen savunmacı, koşan oyuncunun mevkisi, pozisyonun sonucu, şutun beklenen golü)
 * aynı olay kaydına yazar. Anlatım, taktik teşhis, rapor ve 2B saha yalnızca bu kaydı okur; ayrı bir hesap ya
 * da tahmin yoktur.
 *
 * Buradaki hiçbir şey maçın sonucunu etkilemez: rastgele sayı tüketilmez, maç durumundan yalnızca olay listesi
 * değişir ve çağrılar yalnızca izlenen maçta (`ms.verbose`) yapılır. Motor bir değeri hesaplamadıysa alan
 * yazılmaz; alanın yokluğu görünümde "bilinmiyor" olarak kalır.
 */

import { clockMinute } from './clock';
import { defensiveLine, slotSpot } from './spots';
import type { Tactic } from '../model/state';
import { ENTRY, EV, OUTCOME, TC, TC_DIALS, type MatchEvent, type MatchState } from './types';

/**
 * Maçın o anki dakikası ve uzatma dakikası (olay kaydındaki `m` / `a` ile aynı hesap). Uzatma devrelerinde
 * 91–120 döner: 105. ve 120. dakikadaki top kaybı 90'a yazılmaz.
 */
function minuteNow(ms: MatchState): [number, number] {
  return clockMinute(ms.period, ms.sec, ms.reg.length > 0);
}

/** Bir pozisyonu açan olaylar: sonucu (`o`) daha sonra aynı kayda yazılır. */
function opens(t: number): boolean {
  return t === EV.entry || t === EV.corner || t === EV.freeKick || t === EV.penalty;
}

function absZone(side: number, band: number, lane: number): number {
  return (side === 0 ? band : 5 - band) * 3 + (side === 0 ? lane : 2 - lane);
}

function idOf(ms: MatchState, side: number, slot: number): number {
  const index = slot < 0 ? -1 : ms.teams[side]!.xi[slot]!;
  return index >= 0 ? ms.players[index]!.id : -1;
}

/**
 * Açık duran son pozisyonu `side` hücum ediyorsa kapatır. Aynı anda en çok bir pozisyon açıktır: top el
 * değiştirdiğinde, şutta, kornerde, faulde ve düdükte kapanır; bu yüzden listedeki son açan olaya bakmak yeter.
 */
function settle(ms: MatchState, from: number, side: number, outcome: number, who: number, minute: number, added: number, xg = -1): void {
  for (let i = from; i >= 0; i--) {
    const ev = ms.events[i]!;
    if (!opens(ev.t)) continue;
    if (ev.s !== side) return;
    if (ev.o !== undefined) {
      // Aynı pozisyonun devamı (kurtarılan ya da bloklanan şutun aynı dakikadaki tekrarı): şut kalitesi
      // toplanır, sonuç son şutunkidir. Başka her durumda kapanmış pozisyona dokunulmaz.
      if (xg >= 0 && ev.g !== undefined && ev.om === minute && (ev.oa ?? 0) === added && (ev.o === OUTCOME.saved || ev.o === OUTCOME.blocked)) {
        ev.g += xg;
        ev.o = outcome;
        if (who >= 0) ev.w = who;
      }
      return;
    }
    ev.o = outcome;
    ev.om = minute;
    if (added > 0) ev.oa = added;
    if (who >= 0) ev.w = who;
    if (xg >= 0) ev.g = xg;
    return;
  }
}

/** `shot` içinde hesaplanan beklenen gol; aynı çağrıda yazılan şut olayına işlenir (maç durumu değildir). */
let shotXg = 0;

export function noteXg(xg: number): void {
  shotXg = xg;
}

const SHOT_OUTCOME: Readonly<Record<number, number>> = {
  [EV.goal]: OUTCOME.goal, [EV.shotSaved]: OUTCOME.saved, [EV.shotOff]: OUTCOME.off, [EV.post]: OUTCOME.off,
  [EV.shotBlocked]: OUTCOME.blocked, [EV.penaltyMissed]: OUTCOME.saved,
};

/** Yeni yazılan olaya göre açık pozisyonu sonuçlandırır. `emit` her olaydan sonra çağırır. */
export function traceEmit(ms: MatchState): void {
  const last = ms.events.length - 1;
  const ev = ms.events[last]!;
  const outcome = SHOT_OUTCOME[ev.t];
  if (outcome !== undefined) {
    ev.g = Math.round(shotXg * 1000);
    settle(ms, last - 1, ev.s, ev.t === EV.penaltyMissed && ev.x === 0 ? OUTCOME.off : outcome, ev.p, ev.m, ev.a, ev.g);
  } else if (ev.t === EV.corner) settle(ms, last - 1, ev.s, OUTCOME.corner, -1, ev.m, ev.a);
  else if (ev.t === EV.foul || ev.t === EV.claim) settle(ms, last - 1, 1 - ev.s, ev.t === EV.foul ? OUTCOME.foul : OUTCOME.claimed, ev.p, ev.m, ev.a);
  else if (ev.t === EV.halfTime || ev.t === EV.fullTime || ev.t === EV.normalEnd || ev.t === EV.extraHalf) {
    settle(ms, last - 1, 0, OUTCOME.whistle, -1, ev.m, ev.a);
    settle(ms, last - 1, 1, OUTCOME.whistle, -1, ev.m, ev.a);
  }
}

/** Top rakibe geçti: açık pozisyon top kaybıyla kapanır (`slot` topu kazanan savunmacı). `turnover` çağırır. */
export function traceLoss(ms: MatchState, slot: number): void {
  const [m, a] = minuteNow(ms);
  settle(ms, ms.events.length - 1, ms.side, OUTCOME.lost, idOf(ms, 1 - ms.side, slot), m, a);
}

/** Sahadaki mevkinin motor konumu (hücum ya da savunma); mevki boşsa yok. */
function spotOf(ms: MatchState, side: number, slot: number, attacking: boolean): number[] | undefined {
  const team = ms.teams[side]!;
  if (slot < 0 || team.xi[slot] === undefined || team.xi[slot]! < 0) return undefined;
  return slotSpot(team.tactic, slot, side, attacking);
}

/** Koşanın ve savunmacının pozisyon başındaki konumu ile savunan takımın hattı olay kaydına yazılır. */
function placeActors(ms: MatchState, ev: MatchEvent, side: number, runner: number, defender: number): void {
  const rp = spotOf(ms, side, runner, true);
  if (rp) ev.rp = rp;
  const dp = spotOf(ms, 1 - side, defender, false);
  if (dp) ev.dp = dp;
  const line = defensiveLine(ms, 1 - side);
  if (line >= 0) ev.l = line;
}

/**
 * Tehlikeli giriş olayına motorun hesapladığı konumları ve eşleşmeyi yazar: pozisyonun çıktığı bölge, topun
 * ulaştığı bölge (ara pası ve ortada ceza sahasının ortası), hamleyi karşılayan savunmacı ve koşan oyuncunun
 * mevkisi. Önceki giriş hâlâ açıksa (top hücumda kaldı, yeni giriş geldi) o kayıt sonuçsuz kalır.
 */
export function traceEntry(ms: MatchState, fromBand: number, fromLane: number, marker: number, runner: number, lane: number): void {
  const ev: MatchEvent | undefined = ms.events[ms.events.length - 1];
  if (!ev || ev.t !== EV.entry) return;
  const side = ev.s;
  ev.f = absZone(side, fromBand, fromLane);
  // Ara pası hamlenin geldiği koridorda ceza sahasına ulaşır (koşu bekin arkasından); orta ceza sahasının ortasına iner.
  ev.e = absZone(side, 5, ev.x === ENTRY.cross ? 1 : lane);
  const d = idOf(ms, 1 - side, marker);
  if (d >= 0) ev.d = d;
  const slot = runner >= 0 ? ms.teams[side]!.tactic.slots[runner] : undefined;
  if (slot) ev.r = slot.pos;
  placeActors(ms, ev, side, runner, marker);
}

/**
 * Kademe: savunmanın arkasına atılan ara pasını kesen savunmacının ve koşanın konumu, savunma hattı ve pasın
 * hedeflendiği bölge (ceza sahası, pasın çıktığı koridor). `cover` olayından hemen sonra çağrılır.
 */
export function traceCover(ms: MatchState, marker: number, runner: number, lane: number): void {
  const ev = ms.events[ms.events.length - 1];
  if (!ev || ev.t !== EV.cover) return;
  const attacking = 1 - ev.s;
  ev.e = absZone(attacking, 5, lane);
  placeActors(ms, ev, attacking, runner, marker);
}

/** Ofsayt: koşanın konumu ve savunan takımın hattı. `offside` olayından hemen sonra çağrılır. */
export function traceOffside(ms: MatchState, runner: number): void {
  const ev = ms.events[ms.events.length - 1];
  if (!ev || ev.t !== EV.offside) return;
  placeActors(ms, ev, ev.s, runner, -1);
}

/**
 * Kaleci çıkışı: kalecinin yerleşimdeki konumu ve topu aldığı yer (hücum edenin bakışıyla ceza sahasının ortası).
 * `claim` olayından hemen sonra çağrılır (olayın tarafı savunan takımdır).
 */
export function traceClaim(ms: MatchState): void {
  const ev = ms.events[ms.events.length - 1];
  if (!ev || ev.t !== EV.claim) return;
  ev.e = absZone(1 - ev.s, 5, 1);
  const dp = spotOf(ms, ev.s, 0, false);
  if (dp) ev.dp = dp;
}

/**
 * Ceza sahasına gelen yüksek topta motorun seçtiği eşleşme (hedef oyuncu ve onu tutan savunmacı), topu gönderen
 * olaya (orta girişi, korner, serbest vuruş) yazılır. `aerialInBox` çağırır.
 */
export function traceDuel(ms: MatchState, target: number, marker: number): void {
  const ev = ms.events[ms.events.length - 1];
  if (!ev || !opens(ev.t) || ev.s !== ms.side || ev.o !== undefined) return;
  const h = idOf(ms, ms.side, target);
  const hm = idOf(ms, 1 - ms.side, marker);
  if (h >= 0) ev.h = h;
  if (hm >= 0) ev.hm = hm;
}

/** Bir özette en çok bu kadar değişiklik tutulur (kayıt boyutu). */
const TC_MAX = 8;

/**
 * Maç içi taktik değişikliğinin özeti (D11): son yazılan `tactic` olayına önceki ve yeni taktiğin farkını yazar
 * (bkz. `MatchEvent.tc`). Yalnızca karşılaştırma yapar; maç durumundan olay listesi dışında hiçbir şey değişmez.
 */
export function traceTactic(ms: MatchState, before: Tactic, after: Tactic): void {
  const ev = ms.events[ms.events.length - 1];
  if (!ev || ev.t !== EV.tactic) return;
  const out: number[] = [];
  const push = (kind: number, a: number, b: number, c: number): void => {
    if (out.length < TC_MAX * 4) out.push(kind, a, b, c);
  };
  if (before.plan !== after.plan) push(TC.plan, after.plan, before.plan, 0);
  if (before.formation !== after.formation || before.variant !== after.variant) push(TC.shape, after.formation, after.variant, 0);
  else {
    // Diziliş aynıysa mevki mevki görev farkı (diziliş değişince mevkiler zaten yeniden kurulur).
    after.slots.forEach((slot, i) => {
      const old = before.slots[i];
      if (!old || old.pos !== slot.pos) return;
      let mask = 0;
      if (old.role !== slot.role) mask |= 1;
      if (old.duty !== slot.duty) mask |= 2;
      if (old.ins.some((v, k) => v !== slot.ins[k])) mask |= 4;
      if (old.mv.some((v, k) => v !== slot.mv[k])) mask |= 8;
      if (mask === 0) return;
      // Yön: görev ve ileri koşu talimatı birlikte (savunma görevine çekmek ya da koşuyu azaltmak geri tutmaktır).
      const lean = slot.duty - old.duty + (slot.mv[0]! - old.mv[0]!);
      push(TC.slot, slot.pos, mask, lean > 0 ? 1 : lean < 0 ? -1 : 0);
    });
  }
  const a = before as unknown as Record<string, number>;
  const b = after as unknown as Record<string, number>;
  TC_DIALS.forEach((key, i) => {
    if (a[key] !== b[key]) push(TC.dial, i, a[key]!, b[key]!);
  });
  if (out.length > 0) ev.tc = out;
}

/** Son yazılan menajer kararına onu doğuran gözlemi ekler (`of` içinde `n`). */
export function traceObservation(ms: MatchState, n: number, of: number): void {
  const ev = ms.events[ms.events.length - 1];
  if (!ev || ev.t !== EV.coach) return;
  ev.n = n;
  ev.of = of;
}
