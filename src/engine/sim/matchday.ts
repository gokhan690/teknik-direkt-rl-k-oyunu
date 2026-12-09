/**
 * Maç günü: kadroların hazırlanması, maçın kurulması ve sonucun dünyaya işlenmesi.
 * Kullanıcının maçı da arka plandaki maçlar da buradan geçer.
 */

import { BALANCE } from '../balance';
import { applyResult } from '../comp/table';
import { deriveRng } from '../core/rng';
import { earn, L, spend } from '../finance/ledger';
import { POS_LINE } from '../model/attrs';
import type { Club, Fixture, GameState, Player } from '../model/state';
import { createMatch, playToEnd } from '../match/engine';
import { matchRatings, minutesPlayed, positionPlayed } from '../match/rating';
import { CT, EV, SHOT, type MatchReport, type MatchState, type ReportPlayer } from '../match/types';
import { injuryDays } from '../player/injury';
import { pickLineup } from '../tactics/select';
import { tacticProblems } from '../tactics/tactic';
import { noteAppearance } from '../transfer/deal';
import { findPlayer, isAvailable, squadOf } from '../world/lookup';
import { addInboxItem } from './inbox';

const S = BALANCE.sim;
const F = BALANCE.finance;

/** Maçtan önce kadroyu hazırlar. YZ kulübü baştan seçer; kullanıcının kadrosunda yalnızca geçersiz yerler doldurulur. */
export function prepareLineup(state: GameState, club: Club): void {
  const squad = squadOf(state, club);
  const bench = state.comps[club.comp]!.rules.bench;
  const available = (p: Player) => isAvailable(p, state.today);
  if (club.id !== state.user.clubId) {
    pickLineup(club.tactic, squad, available, bench, false);
    return;
  }
  const ids = new Set(club.squad);
  const problems = tacticProblems(club.tactic, ids, (id) => {
    const p = findPlayer(state, id);
    return p !== undefined && available(p);
  });
  const benchInvalid = club.tactic.bench.some((id) => {
    const p = findPlayer(state, id);
    return !p || !ids.has(id) || !available(p);
  });
  if (problems.length > 0 || benchInvalid || club.tactic.bench.length === 0) {
    pickLineup(club.tactic, squad, available, bench, true);
  }
}

export function setupMatch(state: GameState, fixture: Fixture, verbose: boolean, auto: [boolean, boolean]): MatchState {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  prepareLineup(state, home);
  prepareLineup(state, away);
  return createMatch({
    fixture: fixture.id,
    seed: state.meta.seed,
    season: state.season,
    clubs: [home.id, away.id],
    tactics: [home.tactic, away.tactic],
    squads: [squadOf(state, home), squadOf(state, away)],
    subsAllowed: state.comps[fixture.comp]!.rules.subs,
    verbose,
    auto,
  });
}

function attendance(state: GameState, home: Club, away: Club): number {
  const row = state.comps[home.comp]!.table.find((r) => r.club === home.id);
  let form = 0;
  if (row && row.form.length > 0) form = row.form.reduce((a, b) => a + b, 0) / row.form.length - 1.3;
  const fill = F.fillBase + (F.fillHomeRep * home.rep) / 9000 + (F.fillAwayRep * away.rep) / 9000 + F.fillForm * form;
  return Math.round(home.stadium * Math.max(0.15, Math.min(1, fill)));
}

/** Maç başına bilet geliri: sezonluk bilet payı iç saha maçlarına, doluluğa göre dağıtılır. */
function ticketIncome(state: GameState, home: Club, att: number, expectedIncome: number): number {
  const comp = state.comps[home.comp]!;
  const homeGames = comp.rounds / 2;
  const typicalFill = F.fillBase + (F.fillHomeRep * home.rep) / 9000 + F.fillAwayRep * 0.5;
  const typical = home.stadium * Math.max(0.15, Math.min(1, typicalFill));
  return Math.round(((expectedIncome * F.ticketShare) / homeGames) * (att / typical));
}

function bump(list: number[], value: number, max: number): void {
  list.push(value);
  if (list.length > max) list.shift();
}

/** Biten maçın sonucunu dünyaya işler: fikstür, tablo, oyuncu istatistikleri, kondisyon, kart, sakatlık, gelir. */
export function applyMatchResult(
  state: GameState, fixture: Fixture, ms: MatchState, expectedIncome: (club: Club) => number,
): MatchReport {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const comp = state.comps[fixture.comp]!;
  const [hg, ag] = ms.score;
  const userClub = state.user.clubId;
  const involvesUser = home.id === userClub || away.id === userClub;

  fixture.played = true;
  fixture.hg = hg;
  fixture.ag = ag;
  fixture.att = attendance(state, home, away);
  fixture.goals = [];
  for (const e of ms.events) {
    if (e.t === EV.goal) fixture.goals.push(e.m, e.p, e.s + (e.x === SHOT.penalty ? 2 : 0));
  }
  applyResult(comp.table, comp.rules, home.id, away.id, hg, ag);
  earn(home, L.tickets, ticketIncome(state, home, fixture.att, expectedIncome(home)));

  // Maça çıkmayan cezalıların cezası bir maç azalır (yeni cezalar eklenmeden önce).
  const played = new Set<number>();
  for (const mp of ms.players) if (mp.onAt >= 0) played.add(mp.id);
  for (const club of [home, away]) {
    for (const id of club.squad) {
      const p = findPlayer(state, id);
      if (p && p.susp > 0 && !played.has(id)) p.susp--;
    }
  }

  const { ratings, motm } = matchRatings(ms);
  const injuryRng = deriveRng(state.meta.seed, 'injury', state.season, fixture.id);
  const reportPlayers: ReportPlayer[] = [];
  ms.players.forEach((mp, index) => {
    const p = findPlayer(state, mp.id);
    if (!p) return;
    const mins = minutesPlayed(ms, mp);
    const started = mp.onAt === 0;
    const pos = positionPlayed(ms, index);
    const rating = ratings[index]!;
    if (mp.onAt >= 0) {
      const st = p.stats;
      if (started) st.apps++;
      else st.subs++;
      st.mins += mins;
      st.goals += mp.c[CT.goal]!;
      st.assists += mp.c[CT.assist]!;
      st.shots += mp.c[CT.shot]!;
      st.yellows += mp.yellow;
      if (mp.red) st.reds++;
      st.ratingSum += rating;
      st.rated++;
      if (index === motm) st.motm++;
      // Sözleşme primleri (kulübü öder) ve transfer anlaşmasındaki maç sayısı bonusu.
      const deal = p.contract;
      if (deal && p.clubId !== null) {
        const bonus = (started ? deal.appFee : 0) + deal.goalBonus * mp.c[CT.goal]!;
        if (bonus > 0) spend(state.clubs[p.clubId]!, L.wages, bonus);
      }
      noteAppearance(state, p);
      const conceded = mp.side === 0 ? ag : hg;
      if (conceded === 0 && mins >= 45 && pos >= 0 && POS_LINE[pos]! <= 1) st.cleanSheets++;
      p.cond = Math.max(1, Math.round(mp.cond));
      p.sharp = Math.min(100, p.sharp + Math.round((S.sharpGain * Math.min(90, mins)) / 90));
      bump(p.form, rating, 5);

      const mine = mp.side === 0 ? hg : ag;
      const theirs = mp.side === 0 ? ag : hg;
      const delta = mine > theirs ? S.moraleResult[0] : mine === theirs ? S.moraleResult[1] : S.moraleResult[2];
      p.morale = Math.max(0, Math.min(100, p.morale + delta + (rating >= 75 ? 1 : rating < 60 ? -1 : 0)));

      // Kartlar ve ceza.
      const secondYellow = mp.red && mp.yellow >= 2;
      if (mp.red) {
        p.susp += secondYellow ? S.redBan[0] : S.redBan[1];
        if (p.clubId === userClub) addInboxItem(state, 'inbox.suspended', { player: `${p.first} ${p.last}`, matches: p.susp }, { t: 'player', id: p.id });
      } else if (mp.yellow > 0) {
        p.yellowAcc += mp.yellow;
        if (p.yellowAcc >= S.yellowLimit) {
          p.yellowAcc -= S.yellowLimit;
          p.susp += 1;
          if (p.clubId === userClub) addInboxItem(state, 'inbox.suspendedYellows', { player: `${p.first} ${p.last}` }, { t: 'player', id: p.id });
        }
      }
      if (mp.injury >= 0) {
        const days = injuryDays(injuryRng, mp.injury);
        const until = state.today + days;
        if (!p.injury || p.injury.until < until) p.injury = { kind: mp.injury, until };
        if (p.clubId === userClub) {
          addInboxItem(state, 'inbox.injury', { player: `${p.first} ${p.last}`, kind: mp.injury, days }, { t: 'player', id: p.id });
        }
      }
    }
    if (involvesUser) {
      reportPlayers.push({
        id: p.id, name: `${p.first} ${p.last}`, side: mp.side, pos, started, mins: mp.onAt >= 0 ? mins : 0, rating,
        goals: mp.c[CT.goal]!, assists: mp.c[CT.assist]!, yellow: mp.yellow, red: mp.red, shots: mp.c[CT.shot]!,
        passes: mp.c[CT.pass]!, passOk: mp.c[CT.passOk]!, tackles: mp.c[CT.tackle]! + mp.c[CT.intercept]!,
        saves: mp.c[CT.save]!,
      });
    }
  });

  const report: MatchReport = {
    fixture: fixture.id,
    comp: fixture.comp,
    round: fixture.round,
    day: fixture.day,
    clubs: [home.id, away.id],
    score: [hg, ag],
    stats: [{ ...ms.teams[0].stats }, { ...ms.teams[1].stats }],
    players: reportPlayers,
    events: involvesUser ? ms.events.map((e) => ({ ...e })) : [],
    motm: motm >= 0 ? ms.players[motm]!.id : -1,
    att: fixture.att,
  };
  if (involvesUser) state.lastMatch = report;
  return report;
}

/** Arka plan maçı: kurar, sonuna kadar oynatır, sonucu işler. */
export function simulateFixture(state: GameState, fixture: Fixture, expectedIncome: (club: Club) => number): MatchState {
  const ms = setupMatch(state, fixture, false, [true, true]);
  playToEnd(ms);
  applyMatchResult(state, fixture, ms, expectedIncome);
  return ms;
}

/** Verilen günün fikstürlerinin `fixtures` dizisindeki aralığı [başlangıç, bitiş). Dizi güne göre sıralıdır. */
export function fixturesOn(state: GameState, day: number): [number, number] {
  const list = state.fixtures;
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid]!.day < day) lo = mid + 1;
    else hi = mid;
  }
  let end = lo;
  while (end < list.length && list[end]!.day === day) end++;
  return [lo, end];
}
