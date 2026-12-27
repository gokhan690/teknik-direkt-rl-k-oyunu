/**
 * Kullanıcının o an yönettiği takım: olağan günde kulübü, milli maç durağında milli takımı. Taktik ekranının ve maç içinin komutları
 * takımı buradan okur; böylece aynı komut milli maçta milli takımın taktiğine yazar, kulüp taktiğine dokunmaz.
 */

import { BALANCE } from '../balance';
import { nationalFit, nationalSquad, pickNationalSquad } from '../intl/job';
import { INTL_ID, teamNation } from '../model/friendly';
import type { Fixture, GameState, IntlFixture, NationalJob, Player, PlayerId, Tactic } from '../model/state';
import { nextDisc } from '../player/stats';
import { benchFor, canPlay, squadOf } from '../world/lookup';

export interface OwnTeam {
  /** Milli takım mı (yoksa kulüp). */
  intl: boolean;
  tactic: Tactic;
  /** Takımın oyuncuları (kulüpte A takım, milli takımda aday kadro). */
  squad: Player[];
  ids: ReadonlySet<PlayerId>;
  /** Sıradaki maçta yedek sayısı. */
  bench: number;
  undo: Tactic[];
  /** Oyuncu sıradaki maçta oynayabilir mi. */
  can(p: Player): boolean;
}

/** Milli maç durağındaysa görev, değilse null. */
export function nationalTurn(state: GameState): NationalJob | null {
  return state.pending?.kind === 'intl' ? state.intl.job : null;
}

export function ownTeam(state: GameState): OwnTeam {
  const job = nationalTurn(state);
  if (job) {
    const squad = nationalSquad(state, job);
    return {
      intl: true,
      get tactic() {
        return job.tactic;
      },
      set tactic(next: Tactic) {
        job.tactic = next;
      },
      squad,
      ids: new Set(job.squad),
      bench: BALANCE.intl.job.bench,
      undo: job.undo,
      can: (p) => nationalFit(state, p),
    };
  }
  const club = state.clubs[state.user.clubId]!;
  const disc = nextDisc(state, club.id);
  return {
    intl: false,
    get tactic() {
      return club.tactic;
    },
    set tactic(next: Tactic) {
      club.tactic = next;
    },
    squad: squadOf(state, club),
    ids: new Set(club.squad),
    bench: benchFor(state, club, disc),
    undo: state.user.undo,
    can: (p) => canPlay(state, club, p, disc),
  };
}

/** Kullanıcının yalnız taktiği gerektiğinde (kadro ve kulübe hesaplanmaz). */
export function ownTactic(state: GameState): Tactic {
  return nationalTurn(state)?.tactic ?? state.clubs[state.user.clubId]!.tactic;
}

/** Maçta kullanıcının tarafı: 0 ev sahibi, 1 deplasman. */
export function userSide(state: GameState, fixture: Pick<Fixture, 'home'>): number {
  const nation = teamNation(fixture.home);
  if (nation >= 0) return state.intl.job?.nation === nation ? 0 : 1;
  return fixture.home === state.user.clubId ? 0 : 1;
}

/** Milli maçın durumdaki kaydı. */
export function intlFixtureOf(state: GameState, fixture: Pick<Fixture, 'id'>): IntlFixture {
  return state.intl.fixtures[fixture.id - INTL_ID]!;
}

/** Bir takımın oyuncu kimlikleri: kulübün kadrosu ya da milli takımın yardımcı kadrosu (kullanıcının milli takımında kendi kadrosu). */
export function teamPlayers(state: GameState, team: number): readonly PlayerId[] {
  const nation = teamNation(team);
  if (nation < 0) return state.clubs[team]?.squad ?? [];
  const job = state.intl.job;
  return job && job.nation === nation ? job.squad : pickNationalSquad(state, nation).map((p) => p.id);
}
