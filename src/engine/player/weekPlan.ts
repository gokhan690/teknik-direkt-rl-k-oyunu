/**
 * Gün gün antrenman programı (şema v22). Haftanın her gününe bir iş verilir; programı kullanıcı kurar ya da yardımcı
 * hoca maç takvimine göre her gün kendisi seçer. Program yoksa kulüp eski haftalık yoğunluk ve odakla çalışır.
 *
 * Her işin dört ağırlığı vardır (`BALANCE.training.day`): gelişim, sakatlık, maç formunu koruma ve o geceki toparlanma.
 * Haftanın toplamı tek maçlı hazır haftanın toplamına oranlanır; o hafta eski "Normal" düzene denktir. Ağır gün gelişimi
 * artırır ama gecesini zayıflatır ve sakatlık riskini büyütür.
 *
 * Yalnızca kullanıcının kulübünde işler: YZ'nin yönettiği kulüp (kullanıcı ayrılınca eski kulübü de) haftalık düzendedir.
 * Rastgele sayı kullanmaz.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { startOfWeek } from '../core/gameDate';
import type { Club, Fixture, GameState } from '../model/state';

const BALANCE = BALANCE_i;
const D = BALANCE.training.day;

/** Günün işi. `match`: maç günü (seçilemez, takvimden gelir). */
export const DAY_JOB = {
  rest: 0, recover: 1, technical: 2, physical: 3, attack: 4, defence: 5, setPiece: 6, tactical: 7, prep: 8, match: 9,
} as const;
/** Seçilebilen iş sayısı (maç günü hariç). */
export const DAY_JOB_COUNT = 9;

/** Hazır programlar: tek maçlı hafta, iki maçlı hafta, toparlanma haftası. */
export const WEEK_PRESET = { one: 0, two: 1, recovery: 2 } as const;
export const WEEK_PRESET_COUNT = 3;

/** Programın düzeni: 0 eski haftalık düzen, 1 kullanıcının günleri, 2 yardımcı hoca. */
export const PROGRAM = { basic: 0, own: 1, assistant: 2 } as const;

const J = DAY_JOB;

/** İşin geliştirdiği alan (takım odağı numarası; 0: belli bir alan yok). */
const JOB_FOCUS: readonly number[] = [0, 0, 1, 3, 4, 5, 6, 7, 0, 0];

export function programOf(state: GameState, club: Club): number {
  if (club.id !== state.user.clubId) return PROGRAM.basic;
  if (club.regime.assist) return PROGRAM.assistant;
  return club.regime.week.length === 7 ? PROGRAM.own : PROGRAM.basic;
}

/** Kulübün `from` … `to` günleri arasındaki maçları (resmî ve hazırlık), güne göre sıralı. */
export function matchesBetween(state: GameState, clubId: number, from: number, to: number): Fixture[] {
  const out: Fixture[] = [];
  const own = (f: Fixture) => f.home === clubId || f.away === clubId;
  // Fikstür güne göre sıralıdır: ilk gün ikili aramayla bulunur.
  const list = state.fixtures;
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]!.day < from) lo = mid + 1;
    else hi = mid;
  }
  for (let i = lo; i < list.length && list[i]!.day <= to; i++) if (own(list[i]!)) out.push(list[i]!);
  for (const f of state.friendlies) if (f.day >= from && f.day <= to && own(f)) out.push(f);
  return out.sort((a, b) => a.day - b.day || a.id - b.id);
}

/** Yardımcı hocanın işi: `since` son maçtan bu yana, `until` sıradaki maça kalan gün (yakında maç yoksa büyük sayı). */
export function assistantJob(since: number, until: number, day: number): number {
  if (until === 0) return J.match;
  if (until === 1) return J.prep;
  if (since === 1) return J.recover;
  if (since === 2 && until >= 3) return J.rest;
  if (until === 2) return J.tactical;
  const week = Math.floor(day / 7);
  if (until === 3) return [J.technical, J.attack, J.defence][week % 3]!;
  if (until === 4) return J.physical;
  if (until === 5) return J.technical;
  // Uzun ara (milli ara, sezon öncesi): haftada iki dinlenme, kalan günlerde sırayla bütün işler.
  return [J.technical, J.physical, J.attack, J.rest, J.defence, J.setPiece, J.rest][day % 7]!;
}

const LOOK = 14;

/** `from` gününden başlayan `days` günün işleri (program yoksa boş). */
export function jobsFrom(state: GameState, club: Club, from: number, days: number): number[] {
  const program = programOf(state, club);
  if (program === PROGRAM.basic) return [];
  const matches = matchesBetween(state, club.id, from - LOOK, from + days + LOOK);
  const out: number[] = [];
  for (let day = from; day < from + days; day++) {
    if (program === PROGRAM.own) {
      out.push(matches.some((f) => f.day === day) ? J.match : club.regime.week[day - startOfWeek(day)]!);
      continue;
    }
    let since = LOOK * 2;
    let until = LOOK * 2;
    for (const f of matches) {
      if (f.day < day) since = day - f.day;
      else {
        until = f.day - day;
        break;
      }
    }
    out.push(assistantJob(since, until, day));
  }
  return out;
}

/** O işin gecesinde kondisyon toparlanmasının çarpanı. */
export function nightFactor(job: number): number {
  return D.recovery[job]!;
}

export interface WeekEffect {
  growth: number;
  injury: number;
  sharpDecay: number;
}

/** Yapılan günlerin haftalık etkisi. Eksik günler (program hafta ortasında başladıysa) olağan gün sayılır. */
export function weekEffect(done: readonly number[]): WeekEffect {
  const missing = Math.max(0, 7 - done.length);
  const ratio = (weights: readonly number[], normal: number): number => {
    let sum = (missing * normal) / 7;
    for (const job of done) sum += weights[job]!;
    return sum / normal;
  };
  const clamp = (v: number, [lo, hi]: readonly number[]) => Math.max(lo!, Math.min(hi!, v));
  return {
    growth: clamp(1 + D.growthSlope * (ratio(D.growth, D.normal[0]!) - 1), D.growthRange),
    injury: clamp(ratio(D.injury, D.normal[1]!), D.injuryRange),
    sharpDecay: clamp(1 - D.sharpSlope * (ratio(D.sharp, D.normal[2]!) - 1), D.sharpRange),
  };
}

/** Haftanın oyuncuya düşen takım odağı: çalışılan alanlar oyuncular ve haftalar arasında günleri oranında dağılır. */
export function weekFocus(done: readonly number[], playerId: number, week: number): number {
  let n = 0;
  for (const job of done) if (JOB_FOCUS[job]! > 0) n++;
  if (n === 0) return 0;
  let k = (playerId + week) % n;
  for (const job of done) {
    if (JOB_FOCUS[job]! === 0) continue;
    if (k-- === 0) return JOB_FOCUS[job]!;
  }
  return 0;
}

/** Haftalık işin maça yansıyan kısmı (6 duran top, 7 taktik uyum): o işe haftada en az `drillDays` gün ayıran program. */
export function drillOf(state: GameState, club: Club): number {
  const program = programOf(state, club);
  if (program === PROGRAM.basic) return club.regime.focus;
  if (program === PROGRAM.assistant) return 0;
  const count = (job: number) => club.regime.week.filter((x) => x === job).length;
  const set = count(J.setPiece);
  const tactical = count(J.tactical);
  if (Math.max(set, tactical) < D.drillDays) return 0;
  return set >= tactical ? 6 : 7;
}

/**
 * Hazır program (pazartesiden pazara yedi iş). Günler kulübün sıradaki maçına göre yerleşir: maçın ertesi günü toparlanma,
 * maçtan önceki gün maç hazırlığı. İki maçlı haftada ikinci maç takvimde varsa kendi gününde, yoksa ilk maçtan üç gün sonradır.
 */
export function presetWeek(state: GameState, club: Club, preset: number): number[] {
  const matches = matchesBetween(state, club.id, state.today, state.today + LOOK);
  const first = matches[0]?.day ?? startOfWeek(state.today) + 5;
  const slot = (day: number) => day - startOfWeek(day);
  const at = slot(first);
  const second = matches[1];
  const gap = second && second.day - first < 7 ? second.day - first : 3;
  const games = preset === WEEK_PRESET.two ? [at, (at + gap) % 7] : [at];
  const out: number[] = [];
  for (let d = 0; d < 7; d++) {
    let since = 7;
    let until = 7;
    for (const g of games) {
      since = Math.min(since, (d - g + 7) % 7);
      until = Math.min(until, (g - d + 7) % 7);
    }
    if (preset === WEEK_PRESET.recovery) out.push(until <= 1 ? J.prep : since === 2 || since === 4 ? J.rest : since === 3 ? J.technical : J.recover);
    // Maç günü takvimde kayarsa o gün hafif bir hazırlık yapılır.
    else if (until === 0) out.push(J.prep);
    else if (until === 1) out.push(J.prep);
    else if (since === 1) out.push(J.recover);
    else if (since === 2 && until >= 3) out.push(J.rest);
    else if (until === 2) out.push(J.tactical);
    else if (until === 3) out.push(J.technical);
    else out.push(until === 4 ? J.physical : J.technical);
  }
  return out;
}
