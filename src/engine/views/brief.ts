/**
 * Maç öncesi karar özeti (ana sayfa): rövanş hazırlığı ve rotasyon kararı. İkisi de yalnızca koşulu varsa dolar:
 * sıradaki maç iki ayaklı bir eşleşmenin rövanşıysa `leg`, ondan birkaç gün sonra bir maç daha varsa `rotation`.
 */

import { legOutlook } from '../career/matchPlan';
import { rotationOf, type RotationOption } from '../career/rotation';
import { returnLegOf } from '../comp/cup';
import { travelClass, travelLoad } from '../comp/travel';
import { BALANCE } from '../balance';
import type { GameState } from '../model/state';
import { findPlayer } from '../world/lookup';
import { clubRef, fullName, type ClubRef } from './common';
import { fixtureView, type FixtureView } from './comp';
import { rivalView } from './matchView';
import { rivalCoachView, type RivalCoachView } from './rivalCoach';

export interface LegBrief {
  fixture: FixtureView;
  opponent: ClubRef;
  /** Rakip menajer ve karakteri [risk, sabır, uyum, ...]; menajeri yoksa null. */
  rival: { name: string; coach: number[] } | null;
  /** İlk maçın skoru (biz, rakip) ve toplamdaki farkımız. */
  first: number[];
  lead: number;
  /** İlk maçta kanatlara göre tehlikeli giriş [sol, orta, sağ], kendi bakışımızla: ürettiğimiz / verdiğimiz; kayıt yoksa null. */
  created: number[] | null;
  conceded: number[] | null;
  /**
   * Rakibin rövanş için beklenen değişiklikleri. Yalnızca herkesin bildiğinden çıkarılır (ilk maçın skoru ve
   * dersi, hocanın bilinen karakteri); rakibin taktiği ya da o maç için kurduğu plan okunmaz. `to`: mentalitede
   * yön (+1 açılır, −1 kapanır), kanatta taraf (1 sol, 2 sağ; rakibin bakışıyla).
   */
  expect: { field: string; to: number; why: string }[];
}

export interface RotationRowView {
  id: number;
  name: string;
  pos: number;
  cond: number;
  ifPlays: number;
  ifRests: number;
  /** Yerine oynayacak oyuncu ve o mevkideki genel puan farkı. */
  cover: string | null;
  gap: number;
  /** Yük: son ağır maçından bu maça gün sayısı (yakın maç yoksa -1); oynarsa `span` günde `run` maç eder. */
  since: number;
  span: number;
  run: number;
  /** Sonraki maçta yorgunluktan gelen sakatlık riskinin yüzde fazlası: bu maçta oynarsa / dinlenirse. */
  riskPlays: number;
  riskRests: number;
  /** Sakatlıktan yeni döndüyse kaç gün oldu (aksi halde -1), maç hazırlığı ve tekrar sakatlanma riskinin yüzde fazlası. */
  back: number;
  sharp: number;
  relapse: number;
  /** Hastalıktan yeni döndüyse kaç gün oldu (aksi halde -1); hastalık tekrar sakatlanma riskini artırmaz. */
  ill: number;
  /** Yedeğin asıl mevkisi, bu mevkiye yatkınlığı (0..20), asa göre üstün ve eksik yanı (tarz grubu; yoksa -1). */
  coverPos: number;
  coverFam: number;
  plus: number;
  minus: number;
  /** Yedeğin maç hazırlığı (0..100) ve bu mevkiyi şu an antrenmanda çalışıp çalışmadığı. */
  coverSharp: number;
  coverLearning: boolean;
}

/** Rotasyonun karşılığındaki bir oyuncu: ilk maçta oynadı mı, sonraki maça nasıl girdi, ne yaptı. */
export interface PayoffRowView {
  id: number;
  name: string;
  /** İlk maçta dinlendirildi mi (11'de başlamadı) ve o maçta oynadığı dakika. */
  rested: boolean;
  mins: number;
  /** Sonraki maçın başındaki gerçek kondisyon ve karar anındaki tahminler (oynarsa / dinlenirse). */
  cond: number;
  ifPlays: number;
  ifRests: number;
  /** Sonraki maçta oynadığı dakika ve puanı ×10 (puansızsa 0). */
  nextMins: number;
  rating: number;
}

/** Bir grubun (dinlendirilenler / oynatılanlar) sonraki maçtaki özeti; `count` 0 ise diğer alanlar 0. */
export interface PayoffGroup {
  count: number;
  /** Sonraki maçın başındaki ortalama kondisyon. */
  cond: number;
  /** Sonraki maçta puan alanların sayısı ve ortalama puanı ×10. */
  rated: number;
  rating: number;
}

export interface PayoffView {
  /** Kararın verildiği maç ve karşılığının görüldüğü maç. */
  match: FixtureView;
  following: FixtureView;
  /** Sonraki maçın skoru, kullanıcının bakışıyla [attığı, yediği]. */
  score: number[];
  rested: PayoffGroup;
  played: PayoffGroup;
  /** Dinlendirilenler oynasaydı tahmin edilen ortalama kondisyon (dinlendirilen yoksa 0). */
  restedIfPlayed: number;
  rows: PayoffRowView[];
}

export interface RotationView {
  next: FixtureView;
  following: FixtureView;
  gap: number;
  /** Kıta kupası maçı: 0 yok, 1 sıradaki maç, 2 ondan sonraki maç. */
  continental: number;
  rows: RotationRowView[];
  options: (RotationOption & { names: string[] })[];
  current: number;
  /** Seçili planın yorgunluk yükü, dengeli plana göre yüzde (tempo, pres, karşı baskı). */
  load: number;
}

export interface BriefView {
  leg: LegBrief | null;
  rotation: RotationView | null;
  /** Son rotasyon kararının karşılığı (sonraki maç oynandıktan sonra, birkaç gün); yoksa null. */
  payoff: PayoffView | null;
  /**
   * Sıradaki maçın deplasman yolculuğu yük getiriyorsa: uzaklık sınıfı (2 yakın yurt dışı, 3 uzak yurt dışı; bkz.
   * `comp/travel.ts`), maç kadrosundaki her oyuncunun maçtan sonra kaybedeceği kondisyon puanı ve rakip. Yük yoksa null.
   */
  travel: TravelBrief | null;
  /** Sıradaki rakibin hocası genelde ne yapar (C6; `rivalCoach.ts`); sıradaki maç yoksa null. */
  rival: RivalCoachView | null;
}

export interface TravelBrief {
  fixture: FixtureView;
  opponent: ClubRef;
  kind: number;
  cond: number;
}

function travelBrief(state: GameState): TravelBrief | null {
  const id = state.user.clubId;
  const fixture = state.fixtures.find((f) => !f.played && (f.home === id || f.away === id));
  if (!fixture || fixture.home < 0 || fixture.away < 0) return null;
  const cond = travelLoad(state, fixture, id);
  if (cond <= 0) return null;
  const opponent = state.clubs[fixture.home === id ? fixture.away : fixture.home]!;
  return { fixture: fixtureView(state, fixture), opponent: clubRef(opponent), kind: travelClass(state, fixture, id), cond };
}

function legBrief(state: GameState): LegBrief | null {
  const id = state.user.clubId;
  const fixture = state.fixtures.find((f) => !f.played && (f.home === id || f.away === id));
  if (!fixture || fixture.cup < 0) return null;
  const leg = returnLegOf(state, fixture, id);
  if (!leg) return null;
  const opponent = state.clubs[fixture.home === id ? fixture.away : fixture.home]!;
  return {
    fixture: fixtureView(state, fixture), opponent: clubRef(opponent), rival: rivalView(state, opponent.id),
    first: [...leg.first], lead: leg.lead,
    created: leg.created ? [...leg.created] : null, conceded: leg.conceded ? [...leg.conceded] : null,
    expect: legOutlook(state, opponent, fixture),
  };
}

function rotationView(state: GameState): RotationView | null {
  const r = rotationOf(state);
  if (!r) return null;
  const name = (id: number | null): string | null => {
    const p = id === null ? undefined : findPlayer(state, id);
    return p ? fullName(p) : null;
  };
  return {
    next: fixtureView(state, r.next), following: fixtureView(state, r.following), gap: r.gap, continental: r.continental,
    rows: r.rows.map((row) => ({
      id: row.id, name: name(row.id) ?? '', pos: row.pos, cond: row.cond, ifPlays: row.ifPlays, ifRests: row.ifRests,
      cover: name(row.cover), gap: row.gap,
      since: row.since, span: row.span, run: row.run, riskPlays: row.riskPlays, riskRests: row.riskRests,
      back: row.back, sharp: row.sharp, relapse: row.relapse, ill: row.ill,
      coverPos: row.coverPos, coverFam: row.coverFam, plus: row.plus, minus: row.minus,
      coverSharp: row.coverSharp, coverLearning: row.coverLearning,
    })),
    options: r.options.map((o) => ({ ...o, names: o.rest.map((id) => name(id) ?? '') })),
    current: r.current,
    load: r.load,
  };
}

/** Son rotasyon kararının karşılığı: sonraki maç oynandıysa ve üzerinden `payoffDays` günden az geçtiyse. */
export function payoffView(state: GameState): PayoffView | null {
  const note = [...state.user.rotation].reverse().find((n) => n.done);
  if (!note || state.today - note.day > BALANCE.rotation.payoffDays) return null;
  const first = state.fixtures[note.match];
  const second = state.fixtures[note.following];
  if (!first || !second || !second.played || second.day !== note.day) return null;
  const rows: PayoffRowView[] = note.marks.map((m) => {
    const p = findPlayer(state, m.id);
    return {
      id: m.id, name: p ? fullName(p) : '', rested: !m.started, mins: m.mins, cond: m.cond, ifPlays: m.ifPlays, ifRests: m.ifRests,
      nextMins: m.nextMins, rating: m.rating,
    };
  });
  const group = (rested: boolean): PayoffGroup => {
    const list = rows.filter((r) => r.rested === rested && r.cond >= 0);
    const rated = list.filter((r) => r.rating > 0);
    return {
      count: list.length,
      cond: list.length > 0 ? Math.round(list.reduce((s, r) => s + r.cond, 0) / list.length) : 0,
      rated: rated.length,
      rating: rated.length > 0 ? Math.round(rated.reduce((s, r) => s + r.rating, 0) / rated.length) : 0,
    };
  };
  const restedRows = rows.filter((r) => r.rested && r.cond >= 0);
  return {
    match: fixtureView(state, first), following: fixtureView(state, second), score: [...note.score],
    rested: group(true), played: group(false),
    restedIfPlayed: restedRows.length > 0 ? Math.round(restedRows.reduce((s, r) => s + r.ifPlays, 0) / restedRows.length) : 0,
    rows,
  };
}

export function briefView(state: GameState): BriefView {
  // Maç oynanırken karar verilmez.
  if (state.live) return { leg: null, rotation: null, payoff: null, travel: null, rival: null };
  return { leg: legBrief(state), rotation: rotationView(state), payoff: payoffView(state), travel: travelBrief(state), rival: rivalCoachView(state) };
}
