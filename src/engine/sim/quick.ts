/**
 * Hızlı sonuç modeli: tam motorla oynanmayan liglerin maçları. Olay zinciri yoktur; skor iki takımın gücünden
 * çıkar, oyunculara maç, gol, puan, yorgunluk ve (seyrek) sakatlık dağıtılır. Tablo, gelir ve sözleşme primleri
 * tam motorla aynı yoldan işlenir.
 */

import { BALANCE } from '../balance';
import { applyCupResult } from '../comp/cup';
import { applyResult } from '../comp/table';
import { clamp, exp } from '../core/detMath';
import { poisson } from '../core/dist';
import { deriveRng, type Rng } from '../core/rng';
import { earn, L, spend } from '../finance/ledger';
import { attendance, matchdayIncome } from '../finance/tickets';
import { P, POS_LINE } from '../model/attrs';
import type { Club, Fixture, GameState, Player } from '../model/state';
import { injuryDays, pickInjuryKind } from '../player/injury';
import { bestPosition } from '../player/rating';
import { physioFactor } from '../staff/staff';
import { noteAppearance } from '../transfer/deal';
import { isAvailable, squadOf } from '../world/lookup';
import { bump } from './matchday';

const Q = BALANCE.quick;
const S = BALANCE.sim;
/** Eksik oyuncunun yerine sayılan güç. */
const MISSING_CA = 40;

export interface QuickSide {
  eleven: Player[];
  strength: number;
}

/** Sahaya çıkacak 11: bir kaleci + oynayabilecek en iyi 10 oyuncu (yorgunlar geriye düşer). */
export function quickSide(state: GameState, club: Club): QuickSide {
  const fit = squadOf(state, club).filter((p) => isAvailable(p, state.today));
  const score = (p: Player) => p.ca * (1 - Q.condWeight + (Q.condWeight * p.cond) / 100);
  fit.sort((a, b) => score(b) - score(a) || a.id - b.id);
  const keeper = fit.find((p) => p.pos[P.GK]! >= 15);
  const eleven = keeper ? [keeper] : [];
  for (const p of fit) {
    if (eleven.length >= 11) break;
    if (p !== keeper && (p.pos[P.GK]! < 15 || !keeper)) eleven.push(p);
  }
  let sum = 0;
  for (let i = 0; i < 11; i++) sum += eleven[i]?.ca ?? MISSING_CA;
  return { eleven, strength: sum / 11 };
}

function scorerWeight(p: Player): number {
  const line = POS_LINE[bestPosition(p.attrs, p.pos)]!;
  return line === 3 ? 10 : line === 2 ? 4 : line === 1 ? 1 : 0.02;
}

function playSide(state: GameState, rng: Rng, club: Club, side: QuickSide, goals: number, conceded: number): void {
  const eleven = side.eleven;
  if (eleven.length === 0) return;
  const tally = new Map<number, [number, number]>();
  const weights = eleven.map(scorerWeight);
  for (let g = 0; g < goals; g++) {
    const scorer = eleven[rng.weightedIndex(weights)]!;
    (tally.get(scorer.id) ?? tally.set(scorer.id, [0, 0]).get(scorer.id)!)[0]++;
    if (rng.float() < 0.7 && eleven.length > 1) {
      let helper = eleven[rng.int(0, eleven.length - 1)]!;
      if (helper === scorer) helper = eleven[(eleven.indexOf(scorer) + 1) % eleven.length]!;
      (tally.get(helper.id) ?? tally.set(helper.id, [0, 0]).get(helper.id)!)[1]++;
    }
  }
  const delta = goals > conceded ? S.moraleResult[0]! : goals === conceded ? S.moraleResult[1]! : S.moraleResult[2]!;
  let best: Player | null = null;
  let bestRating = 0;
  for (const p of eleven) {
    const [scored, assisted] = tally.get(p.id) ?? [0, 0];
    const rating = clamp(
      Math.round(
        rng.normal(Q.rating + (p.ca - side.strength) * Q.ratingPerCa + (goals - conceded) * Q.ratingPerGoalDiff, Q.ratingSpread) +
          scored * Q.ratingGoal + assisted * Q.ratingAssist,
      ),
      40, 100,
    );
    const st = p.stats;
    st.apps++;
    st.mins += 90;
    st.goals += scored;
    st.assists += assisted;
    st.shots += scored * 2 + (rng.float() < 0.4 ? 1 : 0);
    st.ratingSum += rating;
    st.rated++;
    if (conceded === 0 && POS_LINE[bestPosition(p.attrs, p.pos)]! <= 1) st.cleanSheets++;
    if (rng.float() < Q.yellow) st.yellows++;
    if (rating > bestRating) {
      best = p;
      bestRating = rating;
    }
    const deal = p.contract;
    if (deal) {
      const bonus = deal.appFee + deal.goalBonus * scored;
      if (bonus > 0) spend(club, L.wages, bonus);
    }
    noteAppearance(state, p);
    p.cond = Math.max(1, p.cond - rng.int(Q.cond[0]!, Q.cond[1]!));
    p.sharp = Math.min(100, p.sharp + S.sharpGain);
    bump(p.form, rating, 5);
    p.morale = clamp(p.morale + delta + (rating >= 75 ? 1 : rating < 60 ? -1 : 0), 0, 100);
    if (rng.float() < Q.injury) {
      const kind = pickInjuryKind(rng);
      const until = state.today + Math.max(1, Math.round(injuryDays(rng, kind) * (p.clubId === null ? 1 : physioFactor(state.clubs[p.clubId]!))));
      if (!p.injury || p.injury.until < until) p.injury = { kind, until };
    }
  }
  if (best) best.stats.motm++;
  // Oynamayan cezalıların cezası bir maç azalır (ceza tam motorlu bir ligden taşınmış olabilir).
  const played = new Set(eleven.map((p) => p.id));
  for (const p of squadOf(state, club)) if (p.susp > 0 && !played.has(p.id)) p.susp--;
}

/** Fikstürü hızlı sonuçla oynatır ve sonucu dünyaya işler. */
export function quickFixture(state: GameState, fixture: Fixture, expectedIncome: (club: Club) => number): void {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const rng = deriveRng(state.meta.seed, 'quick', state.season, fixture.id);
  const h = quickSide(state, home);
  const a = quickSide(state, away);
  const diff = ((h.strength - a.strength) * Q.strength) / 2;
  const hg = poisson(rng, Q.goals * exp(diff + Q.home / 2));
  const ag = poisson(rng, Q.goals * exp(-diff - Q.home / 2));
  fixture.played = true;
  fixture.hg = hg;
  fixture.ag = ag;
  fixture.att = attendance(state, home, away);
  fixture.goals = [];
  if (fixture.cup < 0) {
    const comp = state.comps[fixture.comp]!;
    applyResult(comp.table, comp.rules, home.id, away.id, hg, ag);
  }
  earn(home, L.tickets, matchdayIncome(state, home, fixture.att, expectedIncome(home)));
  playSide(state, rng, home, h, hg, ag);
  playSide(state, rng, away, a, ag, hg);
  applyCupResult(state, fixture);
}
