/**
 * Taktik teşhis: maçın olay kayıtlarından (motorun yazdığı `entry` ve `coach` olayları) kanat kanat tehlikeli
 * giriş dökümü. Anlatım, devre arası raporu ve 2B canlandırma da aynı kayıtları okur; burada ayrı bir sayım
 * tutulmaz.
 */

import { EV, type MatchEvent } from '../match/types';

export interface EntryView {
  m: number;
  a: number;
  /** 0 ilk yarı, 1 ikinci yarı. */
  half: number;
  /** ENTRY türü: 0 pas, 1 ara pası, 2 dripling, 3 orta. */
  kind: number;
  /** Ceza sahasına giren / topu oraya gönderen oyuncu ve (varsa) pası veren. */
  runner: number;
  passer: number;
  /** Kanat: yenen girişlerde savunanın, yapılanlarda hücum edenin bakışıyla (0 sol, 1 merkez, 2 sağ). */
  lane: number;
  /** Mutlak bölge (2B saha için). */
  zone: number;
}

export interface FlankView {
  /** İlk ve ikinci yarıdaki giriş sayısı. */
  halves: [number, number];
  entries: EntryView[];
}

export interface DiagnosisView {
  /** Kullanıcının yediği girişler, kendi kanadına göre [sol, merkez, sağ]. */
  against: FlankView[];
  /** Kullanıcının yaptığı girişler, hücum kanadına göre [sol, merkez, sağ]. */
  created: FlankView[];
  /** En çok açık veren yer (en az 3 giriş); `defender` o kanattaki savunmacı (yoksa -1). */
  alert: { lane: number; count: number; defender: number } | null;
  /**
   * Kullanıcının maç içindeki son taktik / rol değişikliği: o ana kadar en çok açık veren kanattan değişiklikten
   * önce ve sonra yenen giriş sayısı ve geçen dakikalar.
   */
  change: { m: number; lane: number; before: number; after: number; beforeMin: number; afterMin: number } | null;
  /** Rakip menajerin maç içi hamleleri (COACH türü `x`, ilgili oyuncu `p`). */
  coach: { m: number; a: number; x: number; p: number }[];
}

const ALERT_AT = 3;

function emptyFlanks(): FlankView[] {
  return [0, 1, 2].map(() => ({ halves: [0, 0], entries: [] }));
}

function worst(counts: readonly number[]): number {
  // Eşitlikte kanatlar merkezden önce gelir (bek değişikliğiyle çözülebilir olan).
  let lane = -1;
  let best = 0;
  for (const l of [0, 2, 1]) {
    if (counts[l]! > best) {
      best = counts[l]!;
      lane = l;
    }
  }
  return lane;
}

/**
 * @param minuteNow maçın şu anki dakikası (biten maçta 90)
 * @param defenders kullanıcının kanat savunmacıları [sol, -1, sağ] (oyuncu kimliği; yoksa -1)
 */
export function diagnose(
  events: readonly MatchEvent[], userSide: number, minuteNow: number, defenders: readonly number[],
): DiagnosisView {
  const against = emptyFlanks();
  const created = emptyFlanks();
  const coach: DiagnosisView['coach'] = [];
  let half = 0;
  let changeAt = -1;
  let changeMinute = 0;
  const beforeChange = [0, 0, 0];
  const afterChange = [0, 0, 0];
  for (const e of events) {
    if (e.t === EV.halfTime) half = 1;
    else if (e.t === EV.tactic && e.s === userSide) {
      changeAt = 1;
      changeMinute = e.m;
      for (let l = 0; l < 3; l++) {
        beforeChange[l] = beforeChange[l]! + afterChange[l]!;
        afterChange[l] = 0;
      }
    } else if (e.t === EV.coach && e.s !== userSide) coach.push({ m: e.m, a: e.a, x: e.x, p: e.p });
    else if (e.t === EV.entry) {
      const abs = e.z % 3;
      // Mutlak koridor ev sahibinin solundan sayılır; kullanıcının bakışına çevrilir.
      const lane = userSide === 0 ? abs : 2 - abs;
      const view: EntryView = { m: e.m, a: e.a, half, kind: e.x, runner: e.p, passer: e.q, lane, zone: e.z };
      const list = e.s === userSide ? created : against;
      list[lane]!.halves[half]!++;
      list[lane]!.entries.push(view);
      if (e.s !== userSide) afterChange[lane]!++;
    }
  }
  const totals = against.map((f) => f.halves[0] + f.halves[1]);
  const lane = worst(totals);
  const alert = lane >= 0 && totals[lane]! >= ALERT_AT ? { lane, count: totals[lane]!, defender: defenders[lane] ?? -1 } : null;
  let change: DiagnosisView['change'] = null;
  if (changeAt >= 0) {
    // Karşılaştırma, değişiklik anında en çok açık veren kanat üzerindendir.
    const was = worst(beforeChange);
    const l = was >= 0 ? was : lane >= 0 ? lane : 0;
    change = {
      m: changeMinute, lane: l, before: beforeChange[l]!, after: afterChange[l]!,
      beforeMin: changeMinute, afterMin: Math.max(0, minuteNow - changeMinute),
    };
  }
  return { against, created, alert, change, coach };
}
