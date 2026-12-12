/**
 * Maç içi plan değişikliğinin basına yansıyan öyküsü. Yalnızca maçın kaydından okunur (olay akışındaki
 * `EV.tactic` sırası ve gol olayları, plan kaydı `MatchReport.plans`): değişiklik dakikası, o andaki skor,
 * değişiklikten sonraki ilk ilgili gol ve değişiklikten önceki / sonraki eşit süreli dilimde giriş ve şut
 * sayıları. Öykü bir sıralamadır, neden değildir: golü planın doğurduğunu söylemez; arayüz de öyle anlatır.
 * Kayıt yoksa (izlenmeyen maç, eski kayıt) öykü de yoktur.
 */

import { COACH, EV, type MatchEvent, type MatchReport } from '../match/types';
import { PLAN } from '../tactics/plans';

/** 0: öndeyken koruyan plana (Savunma, Rölanti) geçildi, ardından gol yenildi; 1: geride ya da berabereyken hücum planına (Hücum, Pres) geçildi, ardından gol atıldı. */
export const PLAN_STORY = { held: 0, turned: 1 } as const;

const SHOTS = new Set<number>([EV.goal, EV.shotSaved, EV.shotOff, EV.shotBlocked, EV.post, EV.penaltyMissed]);
/** Karşılaştırma diliminin en kısa süresi (dakika): değişiklikten hemen sonra gelen golde dilim sıfıra inmesin. */
const MIN_WINDOW = 5;

export interface PlanStory {
  kind: number;
  /** Değişikliğin dakikası ve uzatma dakikası (45+2 → 45, 2). */
  minute: number;
  added: number;
  /** Geçilen plan (`PLAN`) ve diziliş (`FORMATIONS` indeksi; kayıtta yoksa -1). */
  plan: number;
  formation: number;
  /** Değişiklik anındaki skor [kullanıcı, rakip]. */
  score: [number, number];
  /** Değişiklikten sonraki ilk ilgili gol (held: rakibin, turned: kullanıcının). */
  goal: { m: number; a: number };
  /** Maçın sonucu [kullanıcı, rakip] (uzatma dâhil). */
  final: [number, number];
  /** Karşılaştırma diliminin süresi (dakika): değişiklikten gole kadar geçen süre, en az `MIN_WINDOW`. */
  window: number;
  /** İzlenen tarafın (held: rakip, turned: kullanıcı) dilimdeki [giriş, şut] sayısı: değişiklikten önce ve sonra (gol dâhil). */
  before: [number, number];
  after: [number, number];
}

const protective = (plan: number) => plan === PLAN.defend || plan === PLAN.hold;
const attacking = (plan: number) => plan === PLAN.attack || plan === PLAN.press;

function formationAt(report: MatchReport, side: number, minute: number, plan: number): number {
  const log = report.plans ?? [];
  let out = -1;
  for (let i = 0; i + 4 < log.length; i += 5) {
    if (log[i + 1] === side && log[i]! === minute && log[i + 2] === plan) out = log[i + 3]!;
  }
  return out;
}

function count(events: readonly MatchEvent[], from: number, to: number, side: number, lo: number, hi: number): [number, number] {
  let entries = 0;
  let shots = 0;
  for (let i = from; i < to; i++) {
    const e = events[i]!;
    if (e.s !== side || e.m < lo || e.m > hi) continue;
    if (e.t === EV.entry) entries++;
    else if (SHOTS.has(e.t)) shots++;
  }
  return [entries, shots];
}

/**
 * Kullanıcının (`userSide`) maç içindeki plan değişikliklerinden basına konu olan ilki: öndeyken koruyan plana
 * geçip ardından gol yemek ya da geride/berabereyken hücum planına geçip ardından gol atmak. Değişiklikten
 * sonra yeni bir değişiklik yapıldıysa sayılan, golden önceki son değişikliktir; arada yardımcı (YZ) planı
 * değiştirdiyse öykü düşer. Yoksa null.
 */
export function planStory(report: MatchReport, userSide: number): PlanStory | null {
  const events = report.events;
  const score = [0, 0];
  let pending: { at: number; m: number; a: number; plan: number; kind: number; score: [number, number] } | null = null;
  for (let i = 0; i < events.length; i++) {
    const e = events[i]!;
    if (e.t === EV.tactic && e.s === userSide && e.x > 0) {
      const plan = e.x - 1;
      const us = score[userSide]!;
      const them = score[1 - userSide]!;
      const kind = protective(plan) && us > them ? PLAN_STORY.held : attacking(plan) && us <= them ? PLAN_STORY.turned : -1;
      pending = kind < 0 ? null : { at: i, m: e.m, a: e.a, plan, kind, score: [us, them] };
      continue;
    }
    // Maçı izlemeden bitirince yardımcı (YZ) da plan değiştirebilir: o andan sonraki gol kullanıcının kararına yazılmaz.
    if (e.t === EV.coach && e.s === userSide && e.x === COACH.planSwitch) {
      pending = null;
      continue;
    }
    if (e.t !== EV.goal) continue;
    score[e.s] = score[e.s]! + 1;
    if (pending === null) continue;
    const ours = e.s === userSide;
    if ((pending.kind === PLAN_STORY.held && ours) || (pending.kind === PLAN_STORY.turned && !ours)) continue;
    const watched = pending.kind === PLAN_STORY.held ? 1 - userSide : userSide;
    const window = Math.max(MIN_WINDOW, e.m - pending.m);
    const final: [number, number] = [report.score[userSide]!, report.score[1 - userSide]!];
    return {
      kind: pending.kind, minute: pending.m, added: pending.a, plan: pending.plan, formation: formationAt(report, userSide, pending.m, pending.plan),
      score: pending.score, goal: { m: e.m, a: e.a }, final, window,
      before: count(events, 0, pending.at, watched, pending.m - window, pending.m),
      after: count(events, pending.at + 1, i + 1, watched, pending.m, e.m),
    };
  }
  return null;
}
