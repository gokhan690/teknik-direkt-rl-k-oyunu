/**
 * Maç öncesi karar özeti (ana sayfa): rövanş hazırlığı ve rotasyon kararı. İkisi de yalnızca koşulu varsa dolar:
 * sıradaki maç iki ayaklı bir eşleşmenin rövanşıysa `leg`, ondan birkaç gün sonra bir maç daha varsa `rotation`.
 */

import { LEG_WHYS, planMatch } from '../career/matchPlan';
import { rotationOf, type RotationOption } from '../career/rotation';
import { returnLegOf } from '../comp/cup';
import type { GameState } from '../model/state';
import { findPlayer } from '../world/lookup';
import { clubRef, fullName, type ClubRef } from './common';
import { fixtureView, type FixtureView } from './comp';
import { rivalView } from './matchView';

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
  /** Rakibin rövanş için beklenen değişiklikleri (ilk maçın skoru ve dersinden). */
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
}

export interface BriefView {
  leg: LegBrief | null;
  rotation: RotationView | null;
}

function legBrief(state: GameState): LegBrief | null {
  const id = state.user.clubId;
  const fixture = state.fixtures.find((f) => !f.played && (f.home === id || f.away === id));
  if (!fixture || fixture.cup < 0) return null;
  const leg = returnLegOf(state, fixture, id);
  if (!leg) return null;
  const club = state.clubs[id]!;
  const opponent = state.clubs[fixture.home === id ? fixture.away : fixture.home]!;
  const plan = planMatch(state, opponent, club, fixture.home === opponent.id, fixture);
  return {
    fixture: fixtureView(state, fixture), opponent: clubRef(opponent), rival: rivalView(state, opponent.id),
    first: [...leg.first], lead: leg.lead,
    created: leg.created ? [...leg.created] : null, conceded: leg.conceded ? [...leg.conceded] : null,
    expect: plan.notes.filter((n) => LEG_WHYS.includes(n.why)).map((n) => ({ field: n.field, to: n.to, why: n.why })),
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
    })),
    options: r.options.map((o) => ({ ...o, names: o.rest.map((id) => name(id) ?? '') })),
    current: r.current,
  };
}

export function briefView(state: GameState): BriefView {
  // Maç oynanırken karar verilmez.
  if (state.live) return { leg: null, rotation: null };
  return { leg: legBrief(state), rotation: rotationView(state) };
}
