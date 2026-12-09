/**
 * Motorun tek dış yüzeyi. Worker kabuğu ve testler yalnızca buradan import eder;
 * arayüz buradan yalnızca tip alır.
 */

export type { Day, Weekday, Ymd } from './core/gameDate';
export { EngineError, type EngineErrorCode } from './model/errors';
export {
  DEFAULT_PACK_ID,
  ENGINE_VERSION,
  type GameMeta,
  type GameState,
  type InboxItem,
  type InboxParams,
} from './model/state';
export { advance, type AdvanceOptions, type AdvanceResult, type StopReason } from './sim/advance';
export { markInboxRead } from './sim/inbox';
export { createGame, MAX_NAME_LENGTH, MAX_SEED_LENGTH, type NewGameOptions } from './sim/newGame';
export {
  dateView,
  hashGame,
  runQuery,
  type DateView,
  type DebugView,
  type InboxItemView,
  type QueryResults,
  type QueryType,
  type ShellView,
} from './sim/queries';
export {
  assertEnvelope,
  decodeSaveFile,
  deserializeGame,
  digestChunk,
  encodeSaveFile,
  migrateEnvelope,
  MIGRATIONS,
  SAVE_FORMAT,
  SCHEMA_VERSION,
  serializeGame,
  type Migration,
  type SaveChunks,
  type SaveEnvelope,
  type SaveSummary,
} from './save/save';
export { hashHex } from './core/hash';
