/**
 * Kullanıcının yönettiği milli takımın maçı: kulüp maçıyla aynı motorda kurulur (`createMatch`), ister canlı oynanır ister hızlı
 * bitirilir. Rakibin kadrosunu, dizilişini ve maç içi değişikliklerini yardımcı kuralı yönetir; iki tarafa da ek avantaj yoktur.
 *
 * Etkisi hızlı milli maçınki kadardır: milli maç ve gol sayısı, yorgunluk, sakatlık, yaz izni, tablo ve tur. Kulüp istatistiği, form,
 * maç hazırlığı, kart cezası, gelir, prim, basın ve takım konuşması yazılmaz.
 */

import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { createMatch } from '../match/engine';
import { matchRatings, minutesPlayed } from '../match/rating';
import { penSideOfMatch, runShootout } from '../match/shootout';
import { CT, type MatchReport, type MatchState, type ReportPlayer } from '../match/types';
import { weatherOf } from '../match/weather';
import { INTL_ID, nationTeam } from '../model/friendly';
import type { Fixture, GameState, IntlFixture, NationalJob, Player, Tactic } from '../model/state';
import { injuryDays } from '../player/injury';
import { recordInjury } from '../player/value';
import { addInboxItem } from '../sim/inbox';
import { matchReport, reportPlayer } from '../sim/matchday';
import { teamPlayers } from '../sim/ownTeam';
import { refillTactic } from '../tactics/select';
import { cloneTactic } from '../tactics/tactic';
import { findPlayer } from '../world/lookup';
import { isFiller } from './filler';
import { bookTable, intlKind, intlProgress, STAGE, summerLeave } from './intl';
import { bestNationalTactic, nationalFit, nationalOutlook, nationalSquad, pickNationalSquad, reviewNationalMatch } from './job';

const J = BALANCE.intl.job;

/** Maça çıkacak taktik (kopya): boş kalan ya da oynayamayanın yeri kadrodan dolar, oynayabilenin yeri oynamaz. */
export function nationalLineup(state: GameState, job: NationalJob): Tactic {
  const next = cloneTactic(job.tactic);
  const squad = nationalSquad(state, job);
  const fit = new Set(squad.filter((p) => nationalFit(state, p)).map((p) => p.id));
  const valid = next.slots.every((s) => s.player !== null && fit.has(s.player)) && next.bench.length > 0 && next.bench.every((id) => fit.has(id));
  if (!valid) refillTactic(next, squad, (p) => fit.has(p.id), (id) => fit.has(id), J.bench);
  return next;
}

/** Maçı kurar. `auto`: tarafı yardımcı mı yönetiyor [ev, deplasman]. */
export function setupIntlMatch(state: GameState, f: IntlFixture, verbose: boolean, auto: [boolean, boolean]): MatchState {
  const job = state.intl.job!;
  const side = (nation: number): { tactic: Tactic; squad: Player[] } => {
    if (nation === job.nation) return { tactic: nationalLineup(state, job), squad: nationalSquad(state, job) };
    const squad = pickNationalSquad(state, nation);
    return { tactic: bestNationalTactic(squad), squad };
  };
  const home = side(f.home);
  const away = side(f.away);
  const team = nationTeam(f.home);
  const ms = createMatch({
    fixture: INTL_ID + f.id,
    seed: state.meta.seed,
    season: state.season,
    clubs: [team, nationTeam(f.away)],
    tactics: [home.tactic, away.tactic],
    squads: [home.squad, away.squad],
    subsAllowed: J.subs,
    verbose,
    auto,
    // Turnuva maçları tarafsız sahadadır (hızlı modelle aynı).
    neutral: f.stage !== STAGE.group,
    big: f.stage !== STAGE.group,
    today: state.today,
    hands: f.home === job.nation ? 0 : 1,
    weather: weatherOf(state, { home: team, day: f.day }),
    video: true,
    // Turnuva maçında tur belli olmalı: 90 dakika berabere biterse uzatma, sonra penaltılar.
    ...(f.stage !== STAGE.group ? { tieAgg: [0, 0] } : {}),
  });
  // Yönetilen ülkenin ve rakiplerinin oyuncuları öteki milli maçlardakinden sık sakatlanmaz.
  for (const mp of ms.players) mp.relapse *= J.injury;
  return ms;
}

/** Biten milli maçı dünyaya işler ve raporunu saklar. */
export function applyIntlResult(state: GameState, fixture: Fixture, f: IntlFixture, ms: MatchState): MatchReport {
  const job = state.intl.job!;
  // Beklenti ve kulüp kayırma maçtan önceki duruma göre ölçülür (yorgunluk ve sakatlık işlenmeden).
  const outlook = nationalOutlook(state, f);
  const [hg, ag] = ms.score;
  f.hg = hg;
  f.ag = ag;
  f.played = true;
  const pens = f.stage !== STAGE.group && hg === ag
    ? runShootout(deriveRng(state.meta.seed, 'pens', state.season, INTL_ID + f.id), [penSideOfMatch(ms, 0), penSideOfMatch(ms, 1)])
    : null;
  if (pens) f.pens = pens.score[0] > pens.score[1] ? 0 : 1;

  const { ratings, motm } = matchRatings(ms);
  const rng = deriveRng(state.meta.seed, 'injury', state.season, INTL_ID + f.id);
  const players: ReportPlayer[] = [];
  // Milli göreve giden bütün aday kadrodur (maç kadrosuna giremeyen üçüncü kaleci dahil; hızlı modelle aynı).
  const squads = [f.home, f.away].map((nation) => teamPlayers(state, nationTeam(nation)).flatMap((id) => (isFiller(id) ? [] : findPlayer(state, id) ?? [])));
  const user = state.user.clubId;
  ms.players.forEach((mp, index) => {
    const p = findPlayer(state, mp.id);
    if (!p) return;
    if (mp.onAt >= 0 && !isFiller(p.id)) {
      p.caps++;
      p.intGoals += mp.c[CT.goal]!;
      p.cond = Math.max(1, Math.round(mp.cond));
      if (minutesPlayed(ms, mp) >= BALANCE.sim.heavyMins) p.played = state.today;
      if (mp.injury >= 0) {
        const days = injuryDays(rng, mp.injury);
        const until = state.today + days;
        if (!p.injury || p.injury.until < until) {
          recordInjury(state, p, mp.injury, until);
          p.injury = { kind: mp.injury, until };
        }
        if (p.clubId === user) addInboxItem(state, 'inbox.intlInjury', { player: `${p.first} ${p.last}`, kind: mp.injury, days }, { t: 'player', id: p.id });
      }
    }
    players.push(reportPlayer(ms, index, p, ratings[index]!));
  });
  state.intl.squads[f.home] = squads[0]!.map((p) => p.id);
  state.intl.squads[f.away] = squads[1]!.map((p) => p.id);
  summerLeave(state, f, squads);
  bookTable(state, f);
  intlProgress(state);
  // Rakibe özel talimat yalnız oynanan maç içindir; geri alma da o durağa aittir.
  job.tactic.watch = [];
  job.undo = [];
  const report = matchReport({ ...fixture, hg, ag, played: true }, ms, players, motm, pens, true);
  report.intl = { stage: f.stage, kind: intlKind(state), side: f.home === job.nation ? 0 : 1 };
  state.intl.report = report;
  reviewNationalMatch(state, f, outlook);
  return report;
}
