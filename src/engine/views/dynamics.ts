/** Kadro dinamikleri görünümü: atmosfer, uyum, hiyerarşi, gruplar, oyuncu etkenleri, sözler, konuşma durumu. */

import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { clubMood, mainConcern, moodFactors, moodTarget, type MoodFactor } from '../dynamics/dynamics';
import { suggestTone, talkTopics, teamTalkContext, teamTalkPhase, TEAM_TONES } from '../dynamics/talks';
import type { GameState } from '../model/state';
import { arrivedOn } from '../player/deals';
import { bestPosition } from '../player/rating';
import { joinName } from './common';

const D = BALANCE.dynamics;

export interface DynamicsRow {
  id: number;
  name: string;
  pos: number;
  age: number;
  morale: number;
  /** Moralin yöneldiği hedef. */
  target: number;
  /** 0 lider, 1 etkili, 2 diğer. */
  tier: number;
  factors: MoodFactor[];
  /** En ağır olumsuz etken (yoksa null). */
  concern: string | null;
  promise: { kind: number; days: number } | null;
  wantAway: boolean;
  /** Şu an açılabilecek görüşme konuları. */
  topics: number[];
  /** Yeniden görüşmeye kalan gün (0 = görüşülebilir). */
  wait: number;
}

export interface DynamicsGroup {
  /** 'core' | 'new' | 'young' | 'senior' */
  key: string;
  count: number;
  morale: number;
}

export interface DynamicsView {
  /** Kadronun ortalama morali. */
  atmosphere: number;
  cohesion: number;
  players: DynamicsRow[];
  groups: DynamicsGroup[];
  unhappy: number;
  promises: number;
  /** Takım konuşması: şu an yapılabilecek an (0 yok, 1 maç önü, 2 devre, 4 maç sonu), bağlam, ton sayısı, yardımcının önerdiği ton (-1 yok). */
  talk: { phase: number; context: number; tones: number; suggest: number };
}

export function dynamicsView(state: GameState): DynamicsView {
  const club = state.clubs[state.user.clubId]!;
  const mood = clubMood(state, club);
  const byId = new Map(mood.squad.map((p) => [p.id, p]));
  const players: DynamicsRow[] = [];
  const groups = new Map<string, { count: number; sum: number }>();
  const tally = (key: string, morale: number) => {
    const g = groups.get(key) ?? { count: 0, sum: 0 };
    g.count++;
    g.sum += morale;
    groups.set(key, g);
  };
  let sum = 0;
  let unhappy = 0;
  let promises = 0;
  mood.order.forEach((id, index) => {
    const p = byId.get(id)!;
    const factors = moodFactors(state, mood, p);
    const age = ageOn(p.birth, state.today);
    const days = state.today - arrivedOn(p);
    sum += p.morale;
    if (p.wantAway || p.morale < 40) unhappy++;
    if (p.promise) promises++;
    tally(days < 180 ? 'new' : age <= 21 ? 'young' : age >= 30 ? 'senior' : 'core', p.morale);
    players.push({
      id: p.id,
      name: joinName(p.first, p.last),
      pos: bestPosition(p.attrs, p.pos),
      age,
      morale: p.morale,
      target: moodTarget(factors),
      tier: index < D.leaders ? 0 : index < D.leaders + D.influential ? 1 : 2,
      factors,
      concern: mainConcern(factors),
      promise: p.promise ? { kind: p.promise.kind, days: Math.max(0, p.promise.due - state.today) } : null,
      wantAway: p.wantAway,
      topics: talkTopics(state, p),
      wait: p.talked > 0 ? Math.max(0, D.talkCooldown - (state.today - p.talked)) : 0,
    });
  });
  return {
    atmosphere: players.length > 0 ? Math.round(sum / players.length) : D.base,
    cohesion: mood.cohesion,
    players,
    groups: ['core', 'senior', 'young', 'new']
      .filter((key) => groups.has(key))
      .map((key) => ({ key, count: groups.get(key)!.count, morale: Math.round(groups.get(key)!.sum / groups.get(key)!.count) })),
    unhappy,
    promises,
    talk: { phase: teamTalkPhase(state), context: teamTalkContext(state), tones: TEAM_TONES, suggest: suggestTone(state) },
  };
}
