/**
 * Arayüz ↔ Worker mesaj sözleşmesi. Yalnızca tip içerir; iki taraf da buradan import eder.
 * Mesajlar structured clone ile taşınır: düz veri ve ikili diziler dışında bir şey içermez.
 */

import type {
  AdvanceResult, PressOutcome, TalkOutcome, TeamTalkOutcome, ClubChoice, ContractAnswer, ContractTerms, CounterResult, DateView, DealTerms, EngineErrorCode, Queries, QueryArgs, QueryResult, QueryResults,
  QueryType, Tactic, DataPack, PackStats,
} from '../engine';

export type SlotKind = 'auto' | 'manual';

/** Kayıt yuvasının listede gösterilen özeti. */
export interface SlotInfo {
  id: string;
  name: string;
  kind: SlotKind;
  managerName: string;
  /** Kulüp adı ve sezon (eski kayıtlarda bulunmayabilir). */
  club: string;
  season: number;
  seed: string;
  date: DateView;
  schemaVersion: number;
  engineVersion: string;
  /** Kabuk saatine göre son yazma zamanı (ms). Oyun durumunun parçası değildir. */
  updatedAt: number;
  sizeBytes: number;
}

export interface ExportedSave {
  fileName: string;
  bytes: Uint8Array;
}

/** Durumu değiştiren veya kalıcılığa dokunan komutlar: ad → argüman ve sonuç tipi. */
type NoArgs = Record<string, never>;

/** Durumu değiştiren veya kalıcılığa dokunan komutlar: ad → argüman ve sonuç tipi. */
export interface Commands {
  /** Oyun kurulmadan, tohumdan çıkacak kulüpleri listeler. */
  /** `pack`: düzenlenmiş veri paketi (verilmezse yerleşik paket). */
  previewClubs: { args: { seed: string; pack?: unknown }; result: ClubChoice[] };
  /** Yerleşik veri paketi (editörün başlangıç noktası). */
  defaultPack: { args: NoArgs; result: DataPack };
  /** Paketi doğrular; geçersizse `pack.invalid` hatası, geçerliyse özeti. */
  checkPack: { args: { pack: unknown }; result: PackStats };
  /** `nations`: dünyaya alınacak ülkeler; `active`: maçları tam motorla oynanacaklar (verilmezse yalnızca kulübün ülkesi); `background`: yalnız kıta kupaları için hafif kadroyla katılan ülkeler. */
  newGame: { args: { seed: string; managerName: string; clubId: number; nations?: number[]; active?: number[]; pack?: unknown; background?: number[] }; result: null };
  closeGame: { args: NoArgs; result: null };
  advance: { args: { maxDays?: number }; result: AdvanceResult };
  markInboxRead: { args: { id: number | 'all' }; result: null };

  // Kullanıcının maçı
  matchStart: { args: NoArgs; result: null };
  /** Maçı en çok `seconds` oyun saniyesi ilerletir (devre arasında ve maç sonunda durur). */
  matchStep: { args: { seconds: number }; result: null };
  matchSub: { args: { outSlot: number; inPlayerId: number }; result: null };
  matchTactic: { args: { tactic: Tactic }; result: null };
  /** Kalan süreyi hızlı sonuçla oynar ve maçı kapatır. */
  matchFinish: { args: NoArgs; result: null };
  ackSeasonEnd: { args: NoArgs; result: null };
  /** Başka bir kulübün başına geçer (boş koltuk ya da kovulduktan sonra kapısı açık kulüp). */
  takeJob: { args: { clubId: number }; result: null };

  // Taktik
  setTactic: { args: { tactic: Tactic }; result: null };
  setFormation: { args: { formation: number }; result: null };
  autoPick: { args: NoArgs; result: null };
  /** Rotasyon kararı: 0 en güçlü 11, 1 yorgunları dinlendir, 2 ikinci 11. */
  chooseRotation: { args: { level: number }; result: null };
  /** Şimdiki taktiği yuvaya (0..2) kaydeder / yuvadaki düzeni yükler. */
  savePreset: { args: { slot: number }; result: null };
  loadPreset: { args: { slot: number }; result: null };
  /** Basın toplantısını yanıtlar: her soru için ton (0..2). */
  answerPress: { args: { tones: number[] }; result: PressOutcome };
  talkToPlayer: { args: { playerId: number; topic: number }; result: TalkOutcome };
  teamTalk: { args: { tone: number }; result: TeamTalkOutcome };
  hireStaff: { args: { staffId: number }; result: null };
  fireStaff: { args: { staffId: number }; result: null };

  // Transfer ve sözleşme
  makeOffer: { args: { playerId: number; kind?: 'transfer' | 'loan' | 'pre'; terms?: Partial<DealTerms> }; result: null };
  reviseOffer: { args: { offerId: number; terms: Partial<DealTerms> }; result: null };
  acceptCounter: { args: { offerId: number }; result: null };
  withdrawOffer: { args: { offerId: number }; result: null };
  proposeContract: { args: { offerId: number; terms: ContractTerms }; result: ContractAnswer };
  respondOffer: { args: { offerId: number; accept: boolean }; result: null };
  counterOffer: { args: { offerId: number; terms: Partial<DealTerms> }; result: CounterResult };
  setListed: { args: { playerId: number; listed: boolean }; result: null };
  setForLoan: { args: { playerId: number; on: boolean }; result: null };
  setTicketPrice: { args: { level: number }; result: null };
  chooseSponsor: { args: { index: number }; result: null };
  takeLoan: { args: { amount: number }; result: null };
  repayLoan: { args: { amount: number }; result: null };
  startProject: { args: { kind: number }; result: null };
  setTraining: { args: { intensity: number; focus: number }; result: null };
  setPlayerFocus: { args: { playerId: number; focus: number }; result: null };
  setPlayerRetrain: { args: { playerId: number; pos: number }; result: null };
  /** Genci A takıma çıkarır; oyuncunun yeni kimliğini döndürür. */
  promoteYouth: { args: { playerId: number }; result: number };
  releaseYouth: { args: { playerId: number }; result: null };
  /** Gözlemci görevi başlatır (tür 0 oyuncu, 1 lig, 2 gençler, 3 serbestler); görev kimliğini döndürür. */
  startScouting: { args: { kind: number; target: number }; result: number };
  cancelScouting: { args: { id: number }; result: null };
  releasePlayer: { args: { playerId: number }; result: null };
  renewContract: { args: { playerId: number; terms: ContractTerms }; result: ContractAnswer };
  toggleShortlist: { args: { playerId: number }; result: boolean };
  /** Oyuncuyu kıta kupası listesine alır ya da çıkarır. */
  setEuroList: { args: { playerId: number; on: boolean }; result: null };

  // Kayıt
  saveGame: { args: { slotId?: string; name?: string }; result: SlotInfo };
  /** Otomatik kayıt yuvasına yazar (ör. uygulama arka plana alınırken). */
  autosave: { args: NoArgs; result: SlotInfo };
  loadGame: { args: { slotId: string }; result: null };
  listSlots: { args: NoArgs; result: SlotInfo[] };
  deleteSlot: { args: { slotId: string }; result: null };
  exportSlot: { args: { slotId: string }; result: ExportedSave };
  importSave: { args: { bytes: Uint8Array }; result: SlotInfo };
}

export type CommandName = keyof Commands;

export type CommandRequest = {
  [K in CommandName]: { id: number; kind: 'cmd'; name: K; args: Commands[K]['args'] };
}[CommandName];

export type QueryRequest = {
  [K in QueryType]: { id: number; kind: 'query'; type: K; args?: QueryArgs<K> };
}[QueryType];

export type Request = CommandRequest | QueryRequest;

export type HostErrorCode =
  | 'host.noGame'
  | 'host.unknownSlot'
  | 'host.badRequest'
  | 'host.importTooLarge'
  | 'host.storage'
  | 'host.internal';

export type ErrorCode = EngineErrorCode | HostErrorCode;

export interface ErrorInfo {
  code: ErrorCode;
  params: Record<string, string | number>;
}

export type Response =
  | { id: number; ok: true; data: unknown }
  | { id: number; ok: false; error: ErrorInfo };

/** Worker'ın kendiliğinden gönderdiği bildirimler. */
export type Push =
  | { kind: 'progress'; done: number; total: number }
  /** Oyun durumu değişti: önbellekteki bütün görünümler bayat. */
  | { kind: 'invalidate' }
  | { kind: 'slotsChanged'; autosaved: boolean };

export type WorkerMessage = { t: 'res'; res: Response } | { t: 'push'; push: Push };

export type { Queries, QueryArgs, QueryResult, QueryResults, QueryType };
