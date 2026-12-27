/**
 * Sorgular: arayüzün ihtiyaç duyduğu görünüm modellerini (DTO) üretir.
 * Arayüz bütün oyun durumunu görmez; yalnızca bu DTO'ları ister. Her sorgunun adı, argümanı ve sonucu
 * `Queries` eşlemesinde tanımlıdır.
 */

import { hashValue as hashValue_i } from '../core/hash';
import { ENGINE_VERSION as ENGINE_VERSION_i, type GameState } from '../model/state';
import { SCHEMA_VERSION as SCHEMA_VERSION_i } from '../save/save';
import { clubView as clubView_i, fixturesView as fixturesView_i, seasonSummaryView as seasonSummaryView_i, statsView as statsView_i, tableView as tableView_i, type ClubView, type FixturesArgs, type FixturesView, type SeasonSummaryView, type StatsView, type TableView } from '../views/comp';
import { careerView as careerView_i, type CareerView } from '../views/career';
import { dataInfoView as dataInfoView_i, type DataInfoView } from '../views/data';
import { dynamicsView as dynamicsView_i, type DynamicsView } from '../views/dynamics';
import { directorView as directorView_i, type DirectorView } from '../views/director';
import { personnelView as personnelView_i, type PersonnelView } from '../views/personnel';
import { intlView as intlView_i, recordsView as recordsView_i, type IntlView, type RecordsView } from '../views/intl';
import { nationalCandidates as nationalCandidates_i, nationalView as nationalView_i, type NationalCandidatesView, type NationalView } from '../views/national';
import { briefView as briefView_i, type BriefView } from '../views/brief';
import { rivalAnalysisView as rivalAnalysisView_i, type RivalAnalysisView } from '../views/rivalAnalysis';
import { watchView as watchView_i, type WatchView } from '../views/watchView';
import { mediaView as mediaView_i, newsView as newsView_i, pressView as pressView_i, type MediaView, type NewsItemView, type PressView } from '../views/press';
import { cupsView as cupsView_i, cupView as cupView_i, type CupRef, type CupView } from '../views/cup';
import { homeView as homeView_i, inboxView as inboxView_i, shellView as shellView_i, type HomeView, type InboxItemView, type ShellView } from '../views/home';
import { matchView as matchView_i, reportView as reportView_i, type MatchView, type ReportView } from '../views/matchView';
import { facilitiesView as facilitiesView_i, type FacilitiesView } from '../views/facilities';
import { scoutingView as scoutingView_i, trainingView as trainingView_i, youthView as youthView_i, type ScoutingView, type TrainingView, type YouthView } from '../views/staff';
import { expiringView as expiringView_i, type ExpiringView } from '../views/expiring';
import { debtPreview as debtPreview_i, financeView as financeView_i, offersView as offersView_i, type DebtPreview, type FinanceView, type OffersView } from '../views/money';
import { playerPageView as playerPageView_i, playerView as playerView_i, searchView as searchView_i, squadView as squadView_i, type PlayerPageView, type PlayerView, type SearchArgs, type SearchView, type SquadView } from '../views/squad';
import { catalogView as catalogView_i, planPreviewView as planPreviewView_i, tacticView as tacticView_i, type CatalogView, type TacticView } from '../views/tacticView';
import type { PlanPreview } from '../tactics/plans';
import { contractCostView as contractCostView_i, wageInfoView as wageInfoView_i, type ContractCostArgs, type ContractCostView, type WageInfoView } from '../views/wages';
import { compareView as compareView_i, type CompareArgs, type CompareView } from '../views/compare';
import { postMatchView as postMatchView_i, type PostMatchView } from '../views/postMatch';
import { deskView as deskView_i, type DeskArgs, type DeskView } from '../views/desk';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const hashValue = hashValue_i;
const ENGINE_VERSION = ENGINE_VERSION_i;
const SCHEMA_VERSION = SCHEMA_VERSION_i;
const clubView = clubView_i;
const fixturesView = fixturesView_i;
const seasonSummaryView = seasonSummaryView_i;
const statsView = statsView_i;
const tableView = tableView_i;
const careerView = careerView_i;
const dataInfoView = dataInfoView_i;
const dynamicsView = dynamicsView_i;
const directorView = directorView_i;
const personnelView = personnelView_i;
const intlView = intlView_i;
const nationalView = nationalView_i;
const nationalCandidates = nationalCandidates_i;
const recordsView = recordsView_i;
const briefView = briefView_i;
const rivalAnalysisView = rivalAnalysisView_i;
const watchView = watchView_i;
const mediaView = mediaView_i;
const newsView = newsView_i;
const pressView = pressView_i;
const cupsView = cupsView_i;
const cupView = cupView_i;
const homeView = homeView_i;
const inboxView = inboxView_i;
const shellView = shellView_i;
const matchView = matchView_i;
const reportView = reportView_i;
const facilitiesView = facilitiesView_i;
const scoutingView = scoutingView_i;
const trainingView = trainingView_i;
const youthView = youthView_i;
const financeView = financeView_i;
const debtPreview = debtPreview_i;
const offersView = offersView_i;
const expiringView = expiringView_i;
const playerView = playerView_i;
const playerPageView = playerPageView_i;
const searchView = searchView_i;
const squadView = squadView_i;
const catalogView = catalogView_i;
const planPreviewView = planPreviewView_i;
const tacticView = tacticView_i;
const contractCostView = contractCostView_i;
const wageInfoView = wageInfoView_i;
const compareView = compareView_i;
const postMatchView = postMatchView_i;
const deskView = deskView_i;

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
  /** Oyuncu ekranı: `player` ile aynı görünüm, ama oyuncu dünyada yoksa hata yerine `view: null`. */
  playerPage: { args: { id: number }; result: PlayerPageView };
  search: { args: SearchArgs; result: SearchView };
  /** Teklif ekranının canlı maliyet satırları (V4): şartlar her değiştiğinde sorulur. */
  contractCost: { args: ContractCostArgs; result: ContractCostView | null };
  /** Oyuncunun ücret nicelikleri: açıklanmış, tahmini, yeni talep ve toplam maliyet (V4). */
  wageInfo: { args: { id: number }; result: WageInfoView | null };
  /** Futbolcu karşılaştırması (D11): taktikteki bir mevkide iki aday, uyum parçaları ve gerekçeler. */
  compare: { args: CompareArgs; result: CompareView | null };
  /** Son maçın maç sonu analizi (D11): kullanıcının değişikliklerinden önce / sonra gerçek sayılar. */
  postMatch: { args: NoArgs; result: PostMatchView | null };
  /** Transfer masası (V4): hazırlanan paketin değer, talep, ödeme takvimi ve bütçe özeti; paket değiştikçe sorulur. */
  desk: { args: DeskArgs; result: DeskView | null };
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
  /** Sıradaki rakibin son maçlarından bulgular, önlemler ve yardımcının önerisi (D11); sıradaki maç yoksa null. */
  rivalAnalysis: { args: NoArgs; result: RivalAnalysisView | null };
  /** Rakibe özel talimat paneli; sıradaki ya da süren maçın rakibi belli değilse null. */
  watch: { args: NoArgs; result: WatchView | null };
  dynamics: { args: NoArgs; result: DynamicsView };
  personnel: { args: NoArgs; result: PersonnelView };
  /** Sportif direktörün önerileri (yalnız görünüm). */
  director: { args: NoArgs; result: DirectorView };
  intl: { args: { nation?: number }; result: IntlView };
  /** Milli takım hocalığı: görev, teklif, ülkelerin aradığı itibar ve geçmiş; `nationalPick`: kadrodaki oyuncunun yerine çağrılabilecekler. */
  national: { args: NoArgs; result: NationalView };
  nationalPick: { args: { out: number }; result: NationalCandidatesView };
  records: { args: NoArgs; result: RecordsView };
  news: { args: NoArgs; result: NewsItemView[] };
  offers: { args: NoArgs; result: OffersView };
  /** Sözleşmesi bu sezonun sonunda biten kendi oyuncularımız, yenileme talebiyle. */
  expiring: { args: NoArgs; result: ExpiringView };
  finance: { args: NoArgs; result: FinanceView };
  debtPreview: { args: { amount: number; target: number }; result: DebtPreview };
  facilities: { args: NoArgs; result: FacilitiesView };
  training: { args: NoArgs; result: TrainingView };
  youth: { args: NoArgs; result: YouthView };
  scouting: { args: NoArgs; result: ScoutingView };
  match: { args: { from?: number }; result: MatchView | null };
  /** Son maçın raporu; `intl`: yönetilen milli takımın son maçının raporu. */
  report: { args: { intl?: boolean }; result: ReportView | null };
  seasonSummary: { args: { season?: number }; result: SeasonSummaryView | null };
}

export type QueryType = keyof Queries;
export type QueryArgs<K extends QueryType> = Queries[K]['args'];
export type QueryResult<K extends QueryType> = Queries[K]['result'];
export type QueryResults = { [K in QueryType]: Queries[K]['result'] };

export const QUERY_TYPES: readonly QueryType[] = [
  'shell', 'home', 'inbox', 'debug', 'dataInfo', 'catalog', 'squad', 'player', 'playerPage', 'search', 'contractCost', 'wageInfo', 'compare', 'postMatch', 'desk', 'tactic', 'planPreview', 'table', 'fixtures', 'stats',
  'cups', 'cup', 'club', 'career', 'press', 'media', 'brief', 'rivalAnalysis', 'watch', 'dynamics', 'personnel', 'director', 'intl', 'national', 'nationalPick', 'records', 'news', 'offers', 'expiring', 'finance', 'debtPreview', 'facilities', 'training', 'youth', 'scouting', 'match', 'report', 'seasonSummary',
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
    case 'playerPage':
      return playerPageView(state, (a as AnyArgs['playerPage']).id);
    case 'search':
      return searchView(state, a as AnyArgs['search']);
    case 'contractCost':
      return contractCostView(state, a as AnyArgs['contractCost']);
    case 'wageInfo':
      return wageInfoView(state, (a as AnyArgs['wageInfo'])?.id);
    case 'compare':
      return compareView(state, a as AnyArgs['compare']);
    case 'postMatch':
      return postMatchView(state);
    case 'desk':
      return deskView(state, a as AnyArgs['desk']);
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
    case 'rivalAnalysis':
      return rivalAnalysisView(state);
    case 'watch':
      return watchView(state);
    case 'dynamics':
      return dynamicsView(state);
    case 'personnel':
      return personnelView(state);
    case 'director':
      return directorView(state);
    case 'intl':
      return intlView(state, (a as AnyArgs['intl']).nation);
    case 'national':
      return nationalView(state);
    case 'nationalPick':
      return nationalCandidates(state, (a as AnyArgs['nationalPick']).out);
    case 'records':
      return recordsView(state);
    case 'news':
      return newsView(state);
    case 'offers':
      return offersView(state);
    case 'expiring':
      return expiringView(state);
    case 'finance':
      return financeView(state);
    case 'debtPreview':
      return debtPreview(state, (a as Partial<AnyArgs['debtPreview']>).amount ?? 0, (a as Partial<AnyArgs['debtPreview']>).target ?? 0);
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
      return reportView(state, (a as AnyArgs['report']).intl === true ? state.intl.report : state.lastMatch);
    case 'seasonSummary':
      return seasonSummaryView(state, (a as AnyArgs['seasonSummary']).season);
  }
}
