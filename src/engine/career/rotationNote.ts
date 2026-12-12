/**
 * Rotasyonun karşılığı: kullanıcının yakın iki maçından ilkinde verdiği karar (kim oynadı, kim dinlendi) kaydedilir
 * ve ikinci maçta ne olduğu yanına yazılır — oyuncuların o maça gerçekte hangi kondisyonla girdiği, kaç dakika
 * oynadığı ve aldığı puan. Karar anındaki tahmin (oynarsa / dinlenirse) kayıtta durur; kullanıcı tahminle gerçeği
 * ve dinlendirdikleriyle oynattıklarının farkını ertesi maçta görür.
 *
 * Kayıt `state.user.rotation` içindedir (en çok iki not: karşılığı görülmüş son karar ve bekleyen karar). Pazar–
 * perşembe–pazar dizisinde perşembe maçı hem pazar kararının karşılığıdır hem de yeni bir kararın ilk maçıdır.
 */

import type { Fixture, GameState, RotationNote } from '../model/state';
import type { MatchReport } from '../match/types';
import { findPlayer } from '../world/lookup';
import { rotationOf } from './rotation';

function mine(state: GameState, fixture: Fixture): boolean {
  return fixture.home === state.user.clubId || fixture.away === state.user.clubId;
}

/**
 * Kullanıcının maçı kurulmadan hemen önce çağrılır (taktik son halini almıştır). Bu maç önceki bir kararın
 * "sonraki maçı" ise oyuncuların başlangıç kondisyonu yazılır; ardından yakın bir maç daha varsa yeni karar açılır.
 */
export function openRotationNote(state: GameState, fixture: Fixture): void {
  if (!mine(state, fixture)) return;
  const club = state.clubs[state.user.clubId]!;
  const notes = state.user.rotation;
  const byId = new Map<number, number>();
  for (const id of club.squad) {
    const p = findPlayer(state, id);
    if (p) byId.set(id, Math.round(p.cond));
  }
  for (const note of notes) {
    if (note.done || note.following !== fixture.id || note.day !== fixture.day) continue;
    for (const mark of note.marks) mark.cond = byId.get(mark.id) ?? -1;
  }
  // Bu maçla ilgisi kalmamış (ertelenmiş, sezonu geçmiş) açık notlar düşer.
  state.user.rotation = notes.filter((n) => n.done || (n.following === fixture.id && n.day === fixture.day));
  const rotation = rotationOf(state);
  if (!rotation || rotation.next.id !== fixture.id) return;
  const starters = new Set<number>();
  for (const slot of club.tactic.slots) if (slot.player !== null) starters.add(slot.player);
  state.user.rotation.push({
    match: fixture.id, following: rotation.following.id, day: rotation.following.day, done: false, score: [],
    marks: rotation.rows.map((row) => ({
      id: row.id, started: starters.has(row.id), mins: 0, ifPlays: row.ifPlays, ifRests: row.ifRests, cond: -1, nextMins: 0, rating: 0,
    })),
  });
}

/** Kullanıcının maçı bittiğinde çağrılır: açık kararın ilk maç dakikaları ve biten kararın karşılığı yazılır. */
export function closeRotationNote(state: GameState, fixture: Fixture, report: MatchReport): void {
  if (!mine(state, fixture)) return;
  const side = fixture.home === state.user.clubId ? 0 : 1;
  const played = new Map<number, { mins: number; rating: number; started: boolean }>();
  for (const p of report.players) if (p.side === side) played.set(p.id, { mins: p.mins, rating: p.rating, started: p.started });
  let closed: RotationNote | null = null;
  for (const note of state.user.rotation) {
    if (note.done) continue;
    if (note.match === fixture.id) {
      for (const mark of note.marks) {
        const row = played.get(mark.id);
        mark.started = row?.started ?? false;
        mark.mins = row?.mins ?? 0;
      }
    } else if (note.following === fixture.id && note.day === fixture.day) {
      for (const mark of note.marks) {
        const row = played.get(mark.id);
        mark.nextMins = row?.mins ?? 0;
        mark.rating = row?.rating ?? 0;
      }
      note.score = [report.score[side]!, report.score[1 - side]!];
      note.done = true;
      closed = note;
    }
  }
  // Yeni bir karşılık görüldüyse eskisi düşer; en çok bir görülmüş, bir bekleyen not kalır.
  const notes = state.user.rotation;
  const lastDone = closed ?? [...notes].reverse().find((n) => n.done) ?? null;
  state.user.rotation = notes.filter((n) => !n.done || n === lastDone);
}
