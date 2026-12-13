/**
 * Motorun tek dış yüzeyi. Worker kabuğu ve testler yalnızca buradan import eder;
 * arayüz buradan yalnızca tip alır.
 */

export type { Day, Weekday, Ymd } from './core/gameDate';
export { hashHex } from './core/hash';
export { DEFAULT_PACK } from './datapack/defaultPack';
export { PACK_FORMAT, PACK_VERSION, packStats, validatePack, type DataPack, type PackLeague, type PackNation, type PackStats } from './datapack/schema';
export { EV, SHOT, type MatchEvent, type MatchReport, type MatchState, type ReportPlayer, type TeamStats } from './match/types';
export { EngineError, type EngineErrorCode } from './model/errors';
export { stateProblems } from './model/integrity';
export {
  DEFAULT_PACK_ID,
  ENGINE_VERSION,
  type ClubSeasonLine,
  type ContractTerms,
  type DealTerms,
  type Duty,
  type GameMeta,
  type GameState,
  type InboxItem,
  type InboxParams,
  type InboxRef,
  type Offer,
  type OfferKind,
  type OfferStatus,
  type PlayerSeasonLine,
  type PlayerStats,
  type SeasonAward,
  type Tactic,
  type TacticSlot,
  type Talks,
  type TransferKind,
} from './model/state';
export {
  assertEnvelope,
  decodeSaveFile,
  deserializeGame,
  digestChunk,
  encodeSaveFile,
  migrateEnvelope,
  MIGRATIONS,
  MIN_SUPPORTED_VERSION,
  SAVE_FORMAT,
  SCHEMA_VERSION,
  serializeGame,
  type Migration,
  type SaveChunks,
  type SaveEnvelope,
  type SaveSummary,
} from './save/save';
export { advance, MAX_ADVANCE_DAYS, type AdvanceOptions, type AdvanceResult, type StopReason } from './sim/advance';
export { markInboxRead } from './sim/inbox';
export {
  createGame, MAX_NAME_LENGTH, MAX_SEED_LENGTH, previewClubs, previewWorld, START_YEAR, type ClubChoice, type NewGameOptions, type WorldPreview,
} from './sim/newGame';
export {
  hashGame,
  QUERY_TYPES,
  runQuery,
  type DebugView,
  type Queries,
  type QueryArgs,
  type QueryResult,
  type QueryResults,
  type QueryType,
} from './sim/queries';
export {
  acknowledgeSeasonEnd, autoPickUserLineup, chooseRotation, finishUserMatch, setUserFormation, setUserTactic, startUserMatch, stepUserMatch,
  loadPreset, savePreset, userMatchTactic, userSubstitute,
  clearUserOneOff, fixUserPlan, setUserLock, setUserMirror, setUserPlan, setUserVariant, undoUserTactic, userMatchCover, userMatchPlan, userMatchShape,
} from './sim/userMatch';
export type { TacticProblem } from './tactics/tactic';
export type { ContractAnswer } from './transfer/contract';
export { setEuroList } from './comp/cup';
export {
  acceptCounter, counterOffer, extendByOption, makeOffer, openRenewal, proposeContract, releaseOwnPlayer, renewContract, respondOffer,
  reviseOffer, setForLoan, setListed, simpleTerms, toggleShortlist, withdrawOffer, type CounterResult, type OfferInput,
} from './transfer/offers';
export { dateView, type ClubRef, type DateView, type InjuryView, type PlayerRow } from './views/common';
export type {
  ClubView, CompRef, FixturesArgs, FixturesView, FixtureView, SeasonSummaryView, StatLine, StatsView, TableRowView,
  TableView,
} from './views/comp';
export type { DataInfoView, DataSourceRef, PlayerBioView, PlayerDataView } from './views/data';
export type { HomeView, InboxItemView, ShellView } from './views/home';
export type { MatchPlayerView, MatchView, ReportView } from './views/matchView';
export type {
  ChangeView, ClaimView, CoverMoveView, DiagnosisView, EntryView, FlankView, SetPieceView, SpanView,
} from './views/diagnosis';
export type { FacilitiesView, FacilityRow } from './views/facilities';
export type { ScoutingView, TrainingView, YouthRow, YouthView } from './views/staff';
export type { CupRef, CupRoundView, CupRowView, CupTag, CupTieView, CupView, EuroListRow, EuroListView, NationRankRow } from './views/cup';
export { TEAM_FOCUS_COUNT, setPlayerFocus, setPlayerHabit, setPlayerRetrain, setTraining } from './player/training';
export { cancelScouting, startScouting } from './scout/scouting';
export { promoteUserYouth, releaseUserYouth } from './youth/u19';
export type { FinanceView, OffersView, OfferView, TransferRecordView } from './views/money';
export { chooseSponsor, repayLoan, setTicketPrice, startUserProject, takeLoan } from './finance/commands';
export type { HistoryLineView, PlayerView, SearchArgs, SearchView, SquadView } from './views/squad';
export type { CatalogView, HabitNote, PitchSpot, PlanPanelView, PresetPlanView, TacticPlayerView, TacticView } from './views/tacticView';
export { PLAN, PLAN_COUNT, PLAN_KEYS } from './tactics/plans';
export type { ConflictKind, PlanActors, PlanChange, PlanConflict, PlanPreview, PlanSlot } from './tactics/plans';
export type { PlanChangeView } from './views/matchView';
export { takeJob } from './career/jobs';
export type { BoardSourceView, CareerView, JobRow } from './views/career';
export { answerPress, type PressOutcome, type PressReaction } from './career/press';
export type { BriefView, LegBrief, PayoffGroup, PayoffRowView, PayoffView, RotationRowView, RotationView } from './views/brief';
export type { CoverView } from './views/money';
export type { JournalistView, MediaView, NewsItemView, PledgeView, PlanStoryView, PressMemoryView, PressQuestionView, PressView } from './views/press';
export { talkToPlayer, teamTalk, type TalkOutcome, type TeamTalkOutcome } from './dynamics/talks';
export type { MoodFactor } from './dynamics/dynamics';
export { fireStaff, hireStaff } from './staff/staff';
export type { PersonnelView, StaffRow } from './views/personnel';
export type { IntlFixtureView, IntlSquadRow, IntlView, NationRef, RecordsView } from './views/intl';
export type { DynamicsGroup, DynamicsRow, DynamicsView } from './views/dynamics';
