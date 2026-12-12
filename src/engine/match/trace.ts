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

import { ENTRY, EV, OUTCOME, type MatchEvent, type MatchState } from './types';

const HALF = 2700;

/** Maçın o anki dakikası (olay kaydındaki `m` ile aynı hesap). */
function minuteNow(ms: MatchState): number {
  const second = ms.period >= 3;
  const base = second ? HALF * 2 : HALF;
  return ms.sec >= base ? (second ? 90 : 45) : Math.floor(ms.sec / 60) + 1;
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
function settle(ms: MatchState, from: number, side: number, outcome: number, who: number, minute: number, xg = -1): void {
  for (let i = from; i >= 0; i--) {
    const ev = ms.events[i]!;
    if (!opens(ev.t)) continue;
    if (ev.s !== side) return;
    if (ev.o !== undefined) {
      // Aynı pozisyonun devamı (kurtarılan ya da bloklanan şutun aynı dakikadaki tekrarı): şut kalitesi
      // toplanır, sonuç son şutunkidir. Başka her durumda kapanmış pozisyona dokunulmaz.
      if (xg >= 0 && ev.g !== undefined && ev.om === minute && (ev.o === OUTCOME.saved || ev.o === OUTCOME.blocked)) {
        ev.g += xg;
        ev.o = outcome;
        if (who >= 0) ev.w = who;
      }
      return;
    }
    ev.o = outcome;
    ev.om = minute;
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
    settle(ms, last - 1, ev.s, ev.t === EV.penaltyMissed && ev.x === 0 ? OUTCOME.off : outcome, ev.p, ev.m, ev.g);
  } else if (ev.t === EV.corner) settle(ms, last - 1, ev.s, OUTCOME.corner, -1, ev.m);
  else if (ev.t === EV.foul || ev.t === EV.claim) settle(ms, last - 1, 1 - ev.s, ev.t === EV.foul ? OUTCOME.foul : OUTCOME.claimed, ev.p, ev.m);
  else if (ev.t === EV.halfTime || ev.t === EV.fullTime) {
    settle(ms, last - 1, 0, OUTCOME.whistle, -1, ev.m);
    settle(ms, last - 1, 1, OUTCOME.whistle, -1, ev.m);
  }
}

/** Top rakibe geçti: açık pozisyon top kaybıyla kapanır (`slot` topu kazanan savunmacı). `turnover` çağırır. */
export function traceLoss(ms: MatchState, slot: number): void {
  settle(ms, ms.events.length - 1, ms.side, OUTCOME.lost, idOf(ms, 1 - ms.side, slot), minuteNow(ms));
}

/**
 * Tehlikeli giriş olayına motorun hesapladığı konumları ve eşleşmeyi yazar: pozisyonun çıktığı bölge, topun
 * ulaştığı bölge (ara pası ve ortada ceza sahasının ortası), hamleyi karşılayan savunmacı ve koşan oyuncunun
 * mevkisi. Önceki giriş hâlâ açıksa (top hücumda kaldı, yeni giriş geldi) o kayıt sonuçsuz kalır.
 */
export function traceEntry(ms: MatchState, fromBand: number, fromLane: number, marker: number, runner: number): void {
  const ev: MatchEvent | undefined = ms.events[ms.events.length - 1];
  if (!ev || ev.t !== EV.entry) return;
  const side = ev.s;
  ev.f = absZone(side, fromBand, fromLane);
  ev.e = absZone(side, 5, ev.x === ENTRY.cross ? 1 : ms.lane);
  const d = idOf(ms, 1 - side, marker);
  if (d >= 0) ev.d = d;
  const slot = runner >= 0 ? ms.teams[side]!.tactic.slots[runner] : undefined;
  if (slot) ev.r = slot.pos;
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

/** Son yazılan menajer kararına onu doğuran gözlemi ekler (`of` içinde `n`). */
export function traceObservation(ms: MatchState, n: number, of: number): void {
  const ev = ms.events[ms.events.length - 1];
  if (!ev || ev.t !== EV.coach) return;
  ev.n = n;
  ev.of = of;
}
