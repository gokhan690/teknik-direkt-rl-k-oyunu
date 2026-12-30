/**
 * Motorun tek dış yüzeyi. Worker kabuğu ve testler yalnızca buradan import eder;
 * arayüz buradan yalnızca tip alır.
 */

export type { Day, Weekday, Ymd } from './core/gameDate';
export { hashHex } from './core/hash';
export { DEFAULT_PACK } from './datapack/defaultPack';
export { OUTER_ALL, OUTER_NATIONS, withOuter } from './datapack/outer';
export { CALIBRATION_KIPS, parseLocalLayer, type CalibrationKip, type LocalCalibration } from './datapack/localCalibration';
export { PACK_FORMAT, PACK_VERSION, packStats, validatePack, type DataPack, type PackLeague, type PackNation, type PackStats } from './datapack/schema';
export { EV, SHOT, type MatchEvent, type MatchReport, type MatchState, type ReportPlayer, type TeamStats } from './match/types';
export { EngineError, type EngineErrorCode } from './model/errors';
export {
  NAME_PACK_MAX_BYTES, NamePackError, validateNamePack, namePackForStorage, type NamePack, type NamePackCounts, type NamePackReason,
} from './names/namePack';
export { NameBook, type MatchCount, type WorldMatch } from './names/book';
/** Yalnız testler ve e2e için uydurma paket üretici (hiçbir uygulama modülü kullanmaz; üretim paketine girmez). */
export { fakeNamePack, type FakePackOptions } from './names/fakePack';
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
  type ScoutFilter,
  type SeasonAward,
  type SetPieces,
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
  envelopeTexts,
  migrateEnvelope,
  MIGRATIONS,
  MIN_SUPPORTED_VERSION,
  parseChunk,
  SAVE_FORMAT,
  saveSlices,
  saveTexts,
  SCHEMA_VERSION,
  serializeGame,
  type Migration,
  type SaveChunks,
  type SaveEnvelope,
  type SaveSummary,
  type SaveTexts,
} from './save/save';
export {
  advance, advanceResult, beginAdvance, MAX_ADVANCE_DAYS, seasonStartsNext, stepAdvance,
  type AdvanceOptions, type AdvanceResult, type AdvanceRun, type StopReason,
} from './sim/advance';
export { cloneSlices, cloneTree } from './core/clone';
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
  setUserSecond, setUserWatch, swapUserSecond, userMatchSecond,
  clearUserOneOff, fixUserPlan, setUserLock, setUserMirror, setUserPlan, setUserVariant, undoUserTactic, userMatchCover, userMatchPlan, userMatchShape,
} from './sim/userMatch';
export type { TacticProblem } from './tactics/tactic';
export type { ContractAnswer } from './transfer/contract';
export { recallLoan } from './youth/recall';
export { setEuroList } from './comp/cup';
export { setLeagueList } from './comp/lists';
export {
  acceptCounter, counterOffer, extendByOption, makeOffer, openRenewal, proposeContract, releaseOwnPlayer, renewContract, respondOffer,
  reviseOffer, setForLoan, setKeep, setListed, simpleTerms, toggleShortlist, withdrawOffer, type CounterResult, type OfferInput,
  MED_CHOICE, medicalDecision, type MedicalOutcome,
} from './transfer/offers';
export { MED_FINDING, MED_FLAG } from './transfer/medical';
export { dateView, type ClubRef, type DateView, type InjuryView, type PlayerRow } from './views/common';
export type {
  ClubView, CompRef, FixturesArgs, FixturesView, FixtureView, SeasonSummaryView, StatLine, StatsView, TableRowView,
  TableView,
} from './views/comp';
export type { DataInfoView, DataSourceRef, PlayerBioView, PlayerDataView } from './views/data';
export type { HomeView, InboxItemView, ShellView } from './views/home';
export type { ExpiringRow, ExpiringView } from './views/expiring';
export type { WatchTargetView, WatchView } from './views/watchView';
export type { MatchPlayerView, MatchView, PrepRowView, ReportView } from './views/matchView';
export type {
  ChangeView, ClaimView, CoverMoveView, DiagnosisView, EntryView, FlankView, SetPieceView, SpanView,
} from './views/diagnosis';
export type { FacilitiesView, FacilityRow } from './views/facilities';
export type { ScoutFilterView, ScoutingView, TrainingView, YouthRow, YouthView } from './views/staff';
export type { CupRef, CupRoundView, CupRowView, CupTag, CupTieView, CupView, EuroListRow, EuroListView, NationRankRow } from './views/cup';
export type { RegListRow, RegListView } from './views/regList';
export type { CupRuleKey, CupRuleRow, CupRulesView } from './views/cupRules';
export { TEAM_FOCUS_COUNT, setPlayerFocus, setPlayerHabit, setPlayerRetrain, setProgram, setProgramDay, setProgramPreset, setTraining } from './player/training';
export { cancelScouting, startScouting } from './scout/scouting';
export { promoteUserYouth, releaseUserYouth } from './youth/u19';
export { demoteUserToReserve, promoteUserReserve, releaseUserReserve } from './youth/reserve';
export type { DebtPreview, FinanceView, LongPlanView, PenaltyView, OffersView, OfferView, PlannedMoveView, TransferRecordView } from './views/money';
export { CENSUS_MISSING, censusPreview, type CensusGroup, type CensusMissing, type CensusSplit, type CensusView } from './views/census';
export { restructureDebt } from './finance/restructure';
export { chooseSponsor, repayLoan, setTicketPrice, shiftBudget, startUserProject, takeLoan } from './finance/commands';
export type { DealAction, DealActionView, DealBlock } from './views/dealAction';
export type { HistoryLineView, PlayerPageView, PlayerView, SearchArgs, SearchView, SquadView, ValueWhyView } from './views/squad';
export type { ContractCostArgs, ContractCostView, CostLinesView, DisclosedWageView, WageInfoView } from './views/wages';
export type {
  CompareArgs, CompareCandidate, CompareCost, CompareMove, ComparePlayerView, CompareReason, CompareSlotOption, CompareView,
} from './views/compare';
export type { PostMatchCount, PostMatchFinding, PostMatchView } from './views/postMatch';
export type { DeskArgs, DeskPayment, DeskView } from './views/desk';
export type { SellOnRow } from './transfer/sellOn';
export type { SellOnClauseView, SellOnLedgerView, SellOnOpenView } from './views/sellOn';
export type { CatalogView, HabitNote, PitchSpot, PlanPanelView, PresetPlanView, TacticPlayerView, TacticView } from './views/tacticView';
export type { BlockReason } from './views/eligibility';
export { PLAN, PLAN_COUNT, PLAN_KEYS } from './tactics/plans';
export type { ConflictKind, PlanActors, PlanChange, PlanConflict, PlanPreview, PlanSlot } from './tactics/plans';
export type { KeeperLineView, PlanChangeView } from './views/matchView';
export { takeJob } from './career/jobs';
export type { BoardSourceView, CareerView, JobRow } from './views/career';
export { answerPress, type PressOutcome, type PressReaction } from './career/press';
export type { BriefView, LegBrief, PayoffGroup, PayoffRowView, PayoffView, RotationRowView, RotationView, TravelBrief } from './views/brief';
export type { RivalCoachProfile, RivalCoachView, RivalMemoryView } from './views/rivalCoach';
export type { MeasureField, RivalAnalysisView, RivalFinding, RivalLoad, RivalMeasure, RivalRisk } from './views/rivalAnalysis';
export type { CoverView } from './views/money';
export type { JournalistView, MediaView, NewsItemView, PledgeView, PlanStoryView, PressMemoryView, PressQuestionView, PressView, StoryView, VowView } from './views/press';
export { talkToPlayer, teamTalk, type TalkOutcome, type TeamTalkOutcome } from './dynamics/talks';
export type { MoodFactor } from './dynamics/dynamics';
export { answerStaffBid, fireStaff, hireStaff, poachStaff, renewStaff } from './staff/staffDeals';
export type { DirectorNeed, DirectorRenewal, DirectorSale, DirectorTarget, DirectorView } from './views/director';
export type { MarketRow, OwnStaffRow, PersonnelView, StaffBidRow, StaffRow } from './views/personnel';
export type { IntlFixtureView, IntlSquadRow, IntlView, RecordsView } from './views/intl';
export { acceptNational, assistantNational, refuseNational, resignNational, swapNational } from './intl/job';
export type {
  IntlTag, NationalCandidatesView, NationalJobView, NationalNeedView, NationalNoteView, NationalOfferView, NationalPastView, NationalPlayerRow, NationalView, NationRef,
} from './views/national';
export type { DynamicsGroup, DynamicsRow, DynamicsView } from './views/dynamics';
