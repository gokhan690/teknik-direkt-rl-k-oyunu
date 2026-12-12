/**
 * Sorgular: arayüzün ihtiyaç duyduğu görünüm modellerini (DTO) üretir.
 * Arayüz bütün oyun durumunu görmez; yalnızca bu DTO'ları ister. Her sorgunun adı, argümanı ve sonucu
 * `Queries` eşlemesinde tanımlıdır.
 */

import { hashValue } from '../core/hash';
import { ENGINE_VERSION, type GameState } from '../model/state';
import { SCHEMA_VERSION } from '../save/save';
import {
  clubView, fixturesView, seasonSummaryView, statsView, tableView, type ClubView, type FixturesArgs, type FixturesView,
  type SeasonSummaryView, type StatsView, type TableView,
} from '../views/comp';
import { careerView, type CareerView } from '../views/career';
import { dataInfoView, type DataInfoView } from '../views/data';
import { dynamicsView, type DynamicsView } from '../views/dynamics';
import { personnelView, type PersonnelView } from '../views/personnel';
import { intlView, recordsView, type IntlView, type RecordsView } from '../views/intl';
import { briefView, type BriefView } from '../views/brief';
import { mediaView, newsView, pressView, type MediaView, type NewsItemView, type PressView } from '../views/press';
import { cupsView, cupView, type CupRef, type CupView } from '../views/cup';
import { homeView, inboxView, shellView, type HomeView, type InboxItemView, type ShellView } from '../views/home';
import { matchView, reportView, type MatchView, type ReportView } from '../views/matchView';
import { facilitiesView, type FacilitiesView } from '../views/facilities';
import { scoutingView, trainingView, youthView, type ScoutingView, type TrainingView, type YouthView } from '../views/staff';
import { financeView, offersView, type FinanceView, type OffersView } from '../views/money';
import {
  playerView, searchView, squadView, type PlayerView, type SearchArgs, type SearchView, type SquadView,
} from '../views/squad';
import { catalogView, planPreviewView, tacticView, type CatalogView, type TacticView } from '../views/tacticView';
import type { PlanPreview } from '../tactics/plans';

/** Geliştirici/tanılama bilgisi. Özet hesabı bütün durumu dolaştığı için ayrı sorgudur. */
export interface DebugView {
  /** Durumun özeti; aynı tohum + aynı komutlar her yerde aynı değeri verir. */
  stateHash: string;
  engineVersion: string;
  schemaVersion: number;
  queuedEvents: number;
  players: number;
}

type NoArgs = Record<string, never>;

export interface Queries {
  shell: { args: NoArgs; result: ShellView };
  home: { args: NoArgs; result: HomeView };
  inbox: { args: NoArgs; result: InboxItemView[] };
  debug: { args: NoArgs; result: DebugView };
  dataInfo: { args: NoArgs; result: DataInfoView };
  catalog: { args: NoArgs; result: CatalogView };
  squad: { args: { clubId?: number }; result: SquadView };
  player: { args: { id: number }; result: PlayerView };
  search: { args: SearchArgs; result: SearchView };
  tactic: { args: NoArgs; result: TacticView };
  /** Planı uygulamadan önce neyin değişeceği (görevler, ayarlar, kilit oyuncular, en büyük risk, çakışmalar). */
  planPreview: { args: { plan: number; mirror?: number; outlet?: number; inMatch?: boolean }; result: PlanPreview | null };
  table: { args: { comp?: number }; result: TableView };
  fixtures: { args: FixturesArgs; result: FixturesView };
  stats: { args: { comp?: number }; result: StatsView };
  cups: { args: Record<string, never>; result: CupRef[] };
  cup: { args: { id?: number }; result: CupView };
  club: { args: { id?: number }; result: ClubView };
  career: { args: NoArgs; result: CareerView };
  press: { args: NoArgs; result: PressView | null };
  media: { args: NoArgs; result: MediaView };
  brief: { args: NoArgs; result: BriefView };
  dynamics: { args: NoArgs; result: DynamicsView };
  personnel: { args: NoArgs; result: PersonnelView };
  intl: { args: { nation?: number }; result: IntlView };
  records: { args: NoArgs; result: RecordsView };
  news: { args: NoArgs; result: NewsItemView[] };
  offers: { args: NoArgs; result: OffersView };
  finance: { args: NoArgs; result: FinanceView };
  facilities: { args: NoArgs; result: FacilitiesView };
  training: { args: NoArgs; result: TrainingView };
  youth: { args: NoArgs; result: YouthView };
  scouting: { args: NoArgs; result: ScoutingView };
  match: { args: { from?: number }; result: MatchView | null };
  report: { args: NoArgs; result: ReportView | null };
  seasonSummary: { args: { season?: number }; result: SeasonSummaryView | null };
}

export type QueryType = keyof Queries;
export type QueryArgs<K extends QueryType> = Queries[K]['args'];
export type QueryResult<K extends QueryType> = Queries[K]['result'];
export type QueryResults = { [K in QueryType]: Queries[K]['result'] };

export const QUERY_TYPES: readonly QueryType[] = [
  'shell', 'home', 'inbox', 'debug', 'dataInfo', 'catalog', 'squad', 'player', 'search', 'tactic', 'planPreview', 'table', 'fixtures', 'stats',
  'cups', 'cup', 'club', 'career', 'press', 'media', 'brief', 'dynamics', 'personnel', 'intl', 'records', 'news', 'offers', 'finance', 'facilities', 'training', 'youth', 'scouting', 'match', 'report', 'seasonSummary',
];

export function hashGame(state: GameState): string {
  return hashValue(state);
}

type AnyArgs = { [K in QueryType]: QueryArgs<K> };

export function runQuery<K extends QueryType>(state: GameState, type: K, args?: QueryArgs<K>): QueryResult<K>;
export function runQuery(state: GameState, type: QueryType, rawArgs: unknown = {}): QueryResults[QueryType] {
  const a = (rawArgs ?? {}) as Partial<AnyArgs[QueryType]> & Record<string, never>;
  switch (type) {
    case 'shell':
      return shellView(state);
    case 'home':
      return homeView(state);
    case 'inbox':
      return inboxView(state);
    case 'debug':
      return {
        stateHash: hashGame(state),
        engineVersion: ENGINE_VERSION,
        schemaVersion: SCHEMA_VERSION,
        queuedEvents: state.queue.length,
        players: state.players.length,
      };
    case 'dataInfo':
      return dataInfoView(state);
    case 'catalog':
      return catalogView();
    case 'squad':
      return squadView(state, (a as AnyArgs['squad']).clubId);
    case 'player':
      return playerView(state, (a as AnyArgs['player']).id);
    case 'search':
      return searchView(state, a as AnyArgs['search']);
    case 'tactic':
      return tacticView(state);
    case 'planPreview':
      return planPreviewView(state, a as AnyArgs['planPreview']);
    case 'table':
      return tableView(state, (a as AnyArgs['table']).comp);
    case 'fixtures':
      return fixturesView(state, a as AnyArgs['fixtures']);
    case 'stats':
      return statsView(state, (a as AnyArgs['stats']).comp);
    case 'cups':
      return cupsView(state);
    case 'cup':
      return cupView(state, (a as AnyArgs['cup']).id);
    case 'club':
      return clubView(state, (a as AnyArgs['club']).id);
    case 'career':
      return careerView(state);
    case 'press':
      return pressView(state);
    case 'media':
      return mediaView(state);
    case 'brief':
      return briefView(state);
    case 'dynamics':
      return dynamicsView(state);
    case 'personnel':
      return personnelView(state);
    case 'intl':
      return intlView(state, (a as AnyArgs['intl']).nation);
    case 'records':
      return recordsView(state);
    case 'news':
      return newsView(state);
    case 'offers':
      return offersView(state);
    case 'finance':
      return financeView(state);
    case 'facilities':
      return facilitiesView(state);
    case 'training':
      return trainingView(state);
    case 'youth':
      return youthView(state);
    case 'scouting':
      return scoutingView(state);
    case 'match':
      return matchView(state, (a as AnyArgs['match']).from);
    case 'report':
      return reportView(state);
    case 'seasonSummary':
      return seasonSummaryView(state, (a as AnyArgs['seasonSummary']).season);
  }
}
