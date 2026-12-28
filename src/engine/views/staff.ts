/** Antrenman, altyapı ve scouting görünümleri. */

import { BALANCE } from '../balance';
import { compareRows } from '../comp/table';
import { ageOn, fromYmd } from '../core/gameDate';
import type { GameState, Player, ScoutFilter } from '../model/state';
import { bestPosition, naturalPositions, otherPositions, ratingAt } from '../player/rating';
import { learnableHabits, retrainable } from '../player/training';
import { DAY_JOB, jobsFrom, matchesBetween, nightFactor, PROGRAM, programOf, weekEffect } from '../player/weekPlan';
import { SCOUT, scoutCount, scoutDays } from '../scout/scouting';
import { hasSquadPlace } from '../transfer/market';
import { estimatePa } from '../transfer/insight';
import { findPlayer, squadOf } from '../world/lookup';
import { clubRef, dateView, playerRow, shownAttrs, toOverall, toStars, type ClubRef, type DateView, type PlayerRow } from './common';

const TR = BALANCE.training;
const Y = BALANCE.youth;
const pct = (x: number) => Math.round(x * 100);

export interface TrainingView {
  intensity: number;
  focus: number;
  /** Tesis seviyesi 1..10. */
  facility: number;
  /** Seçili yoğunluğun etkileri, normal düzene göre yüzde (100 = aynı). */
  effects: { growth: number; injury: number; recovery: number; sharp: number };
  /** Her yoğunluk düzeyinin etkileri (seçim ekranı için). */
  levels: { growth: number; injury: number; recovery: number }[];
  /**
   * Gün gün program: düzen (0 haftalık, 1 kendi günlerim, 2 yardımcı hoca) ve bugünden başlayan yedi gün (`job`: `DAY_JOB`, maç
   * gününde 9). Haftalık düzende `days` boştur; `effects` program açıkken bu yedi günün toplamıdır.
   */
  program: { mode: number; days: { date: DateView; job: number; match: { opponent: ClubRef; home: boolean } | null }[] };
  players: TrainingRow[];
  /** Son haftada özellik puanı değişenler (artış önce). */
  summary: { id: number; first: string; last: string; delta: number }[];
}

export interface TrainingRow {
  id: number;
  first: string;
  last: string;
  age: number;
  pos: number;
  ovr: number;
  pot: number;
  focus: number;
  /** Antrenman yükü: 0 düşük, 1 orta, 2 yüksek (yorgun oyuncu ağır antrenmanda sakatlığa yakındır), 3 sakat (takımla çalışmıyor). */
  load: number;
  /** Öğrendiği mevki (-1 = yok) ve o mevkideki yatkınlığı 0..20. */
  retrain: number;
  retrainFam: number;
  /** Öğrenebileceği mevkiler. */
  canLearn: number[];
  /** Alışkanlıkları (HABIT_KEYS indeksleri), süren alışkanlık çalışması ve kazanabileceği alışkanlıklar (V3). */
  habits: number[];
  habitTrain: { habit: number; learn: boolean; progress: number } | null;
  canLearnHabits: number[];
}

export function trainingView(state: GameState): TrainingView {
  const club = state.clubs[state.user.clubId]!;
  const i = club.regime.intensity;
  const mode = programOf(state, club);
  const jobs = jobsFrom(state, club, state.today, 7);
  const matches = mode === PROGRAM.basic ? [] : matchesBetween(state, club.id, state.today, state.today + 6);
  const days = jobs.map((job, k) => {
    const f = job === DAY_JOB.match ? matches.find((x) => x.day === state.today + k) : undefined;
    return { date: dateView(state.today + k), job, match: f ? { opponent: clubRef(state.clubs[f.home === club.id ? f.away : f.home]!), home: f.home === club.id } : null };
  });
  const week = jobs.length > 0 ? weekEffect(jobs) : null;
  const injury = week ? week.injury : TR.injury[i]!;
  const night = jobs.length > 0 ? jobs.reduce((sum, job) => sum + nightFactor(job), 0) / jobs.length : TR.recovery[i]!;
  const players = squadOf(state, club).map((p) => {
    const row = playerRow(state, p);
    const strain = (100 - p.cond) * injury;
    const load = p.injury !== null ? 3 : strain >= TR.loadLevels[1]! ? 2 : strain >= TR.loadLevels[0]! ? 1 : 0;
    return {
      id: p.id, first: p.first, last: p.last, age: row.age, pos: row.positions[0]!, ovr: row.ovr, pot: row.pot, focus: p.focus,
      load, retrain: p.retrain, retrainFam: p.retrain >= 0 ? p.pos[p.retrain]! : 0, canLearn: retrainable(p),
      habits: [...p.habits], habitTrain: p.habitTrain ? { ...p.habitTrain, progress: Math.floor(p.habitTrain.progress) } : null,
      canLearnHabits: learnableHabits(p),
    };
  });
  const summary = state.user.trainLog
    .map((entry) => ({ entry, p: findPlayer(state, entry.id) }))
    .filter((x) => x.p !== undefined && x.p.clubId === club.id)
    .map(({ entry, p }) => ({ id: entry.id, first: p!.first, last: p!.last, delta: entry.d }))
    .sort((a, b) => b.delta - a.delta || a.id - b.id);
  players.sort((a, b) => a.pos - b.pos || b.ovr - a.ovr || a.id - b.id);
  return {
    intensity: i,
    focus: club.regime.focus,
    facility: club.training,
    effects: {
      growth: pct(week ? week.growth : TR.growth[i]!), injury: pct(injury), recovery: pct(night), sharp: pct(2 - (week ? week.sharpDecay : TR.sharpDecay[i]!)),
    },
    program: { mode, days },
    levels: TR.growth.map((g, k) => ({ growth: pct(g), injury: pct(TR.injury[k]!), recovery: pct(TR.recovery[k]!) })),
    players,
    summary,
  };
}

export interface YouthRow {
  id: number;
  first: string;
  last: string;
  age: number;
  positions: number[];
  /** Asıl mevkisi dışında oynayabildiği mevkiler (`PlayerRow.also` ile aynı kural). */
  also: number[];
  ovr: number;
  pot: number;
  focus: number;
  apps: number;
  goals: number;
  /** ATTR sırasıyla özellikler 1..20. */
  attrs: number[];
  /** A takıma çıkarılabilir yaşta mı; yabancı sınırı doluyken çıkamayan yabancı mı; bu sezonun sonunda yaşı doluyor mu. */
  canPromote: boolean;
  foreignFull: boolean;
  leaving: boolean;
}

export interface YouthView {
  /** Altyapı tesisi seviyesi 1..10. */
  facility: number;
  players: YouthRow[];
  max: number;
  squadFull: boolean;
  table: { club: ClubRef; own: boolean; played: number; points: number; gd: number }[];
  round: number;
}

function youthRow(state: GameState, p: Player, nextSeason: number): YouthRow {
  const best = bestPosition(p.attrs, p.pos);
  const age = ageOn(p.birth, state.today);
  return {
    id: p.id,
    first: p.first,
    last: p.last,
    age,
    positions: [best, ...naturalPositions(p.pos).filter((x) => x !== best)],
    also: otherPositions(p.pos, best),
    ovr: toOverall(ratingAt(p.attrs, p.pos, best)),
    pot: toStars(estimatePa(state, state.clubs[state.user.clubId]!, p)),
    focus: p.focus,
    apps: p.stats.apps,
    goals: p.stats.goals,
    attrs: shownAttrs(p),
    canPromote: age >= Y.promoteAge,
    foreignFull: !hasSquadPlace(state, state.clubs[state.user.clubId]!, p),
    leaving: ageOn(p.birth, nextSeason) >= Y.u19MaxAge,
  };
}

export function youthView(state: GameState): YouthView {
  const club = state.clubs[state.user.clubId]!;
  const comp = state.comps[club.comp]!;
  const nextSeason = fromYmd(state.season + 1, 7, 1);
  const players = club.u19.map((p) => youthRow(state, p, nextSeason));
  players.sort((a, b) => b.pot - a.pot || b.ovr - a.ovr || a.id - b.id);
  const table = [...comp.u19.table].sort(compareRows).map((r) => ({
    club: clubRef(state.clubs[r.club]!), own: r.club === club.id, played: r.p, points: r.pts, gd: r.gf - r.ga,
  }));
  return {
    facility: club.youth,
    players,
    max: Y.u19Max,
    squadFull: club.squad.length >= BALANCE.transfer.squadMax,
    table,
    round: comp.u19.round,
  };
}

export interface ScoutingView {
  scouts: number;
  busy: number;
  missions: {
    id: number; kind: number; target: number;
    /** Hedefin adı (oyuncu ya da lig; diğer türlerde boş) ve ligse ülkesi (aynı adlı ligler ayrılsın; değilse boş). */
    name: string; nation: string;
    until: DateView; daysLeft: number; found: number;
    /** Süzgeçli aramanın ölçütleri (diğer türlerde null). */
    filter: ScoutFilterView | null;
  }[];
  reports: { id: number; kind: number; name: string; nation: string; date: DateView; players: PlayerRow[]; filter: ScoutFilterView | null }[];
  comps: { id: number; name: string; nation: string }[];
  /** Görev türü başına süre (gün). */
  days: number[];
  /** Süzgeçli aramada seçilebilen ülkeler (oynanan kulübü olanlar; kullanıcının ülkesi başta) ve o ülkedeki arama süresi. */
  nations: { id: number; name: string; days: number }[];
  /** Ülke seçilmeden aramanın süresi. */
  anyDays: number;
  /** Kulübün transfer bütçesi ("bütçem kadar" ölçütü). */
  budget: number;
}

export interface ScoutFilterView {
  /** Ülkenin adı; bütün ülkelerse boş. */
  nation: string;
  positions: number[];
  maxAge: number;
  maxValue: number;
}

function filterView(state: GameState, f: ScoutFilter | null): ScoutFilterView | null {
  return f && { nation: f.nation < 0 ? '' : (state.nations[f.nation]?.name ?? ''), positions: [...f.positions], maxAge: f.maxAge, maxValue: f.maxValue };
}

function scoutNations(state: GameState): ScoutingView['nations'] {
  const home = state.clubs[state.user.clubId]!.nation;
  const ids = [...new Set(state.clubs.map((c) => c.nation))].sort((a, b) => Number(b === home) - Number(a === home) || a - b);
  return ids.map((id) => ({ id, name: state.nations[id]?.name ?? '', days: scoutDays(state, SCOUT.filter, id) }));
}

function targetName(state: GameState, kind: number, target: number): string {
  if (kind === 0) {
    const p = findPlayer(state, target);
    return p ? `${p.first} ${p.last}` : '';
  }
  return kind === 1 ? (state.comps[target]?.name ?? '') : '';
}

/** Taranan ligin ülkesi (lig taraması değilse boş). */
function targetNation(state: GameState, kind: number, target: number): string {
  const comp = kind === 1 ? state.comps[target] : undefined;
  return comp ? (state.nations[comp.nation]?.name ?? '') : '';
}

/** Raporun geleceği gün: gözlemciler haftada bir rapor verir, süre hafta içinde dolarsa rapor sıradaki hafta başına kalır. */
function reportDay(state: GameState, until: number): number {
  const week = state.queue.find((e) => e.type === 'week');
  if (!week) return until;
  return week.day + Math.max(0, Math.ceil((until - week.day) / 7)) * 7;
}

export function scoutingView(state: GameState): ScoutingView {
  const sc = state.scouting;
  return {
    scouts: scoutCount(state),
    busy: sc.missions.length,
    missions: sc.missions.map((m) => ({
      id: m.id, kind: m.kind, target: m.target, name: targetName(state, m.kind, m.target), nation: targetNation(state, m.kind, m.target),
      until: dateView(reportDay(state, m.until)), daysLeft: Math.max(0, reportDay(state, m.until) - state.today), found: m.found.length, filter: filterView(state, m.filter),
    })),
    reports: sc.reports.map((r) => ({
      id: r.id, kind: r.kind, name: targetName(state, r.kind, r.target), nation: targetNation(state, r.kind, r.target), date: dateView(r.day),
      players: r.players.map((id) => findPlayer(state, id)).filter((p): p is Player => p !== undefined).map((p) => playerRow(state, p)),
      filter: filterView(state, r.filter),
    })),
    comps: state.comps.map((c) => ({ id: c.id, name: c.name, nation: state.nations[c.nation]?.name ?? '' })),
    days: [...BALANCE.scouting.days],
    nations: scoutNations(state),
    anyDays: scoutDays(state, SCOUT.filter),
    budget: Math.max(0, state.clubs[state.user.clubId]!.fin.transferBudget),
  };
}
