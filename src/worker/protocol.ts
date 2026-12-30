/**
 * Arayüz ↔ Worker mesaj sözleşmesi. Yalnızca tip içerir; iki taraf da buradan import eder.
 * Mesajlar structured clone ile taşınır: düz veri ve ikili diziler dışında bir şey içermez.
 */

import type {
  AdvanceResult, PressOutcome, TalkOutcome, TeamTalkOutcome, ClubChoice, ContractAnswer, ContractTerms, CounterResult, DateView, DealTerms, EngineErrorCode, Queries, QueryArgs, QueryResult, QueryResults,
  QueryType, ScoutFilter, Tactic, DataPack, PackStats, PlanConflict, WorldPreview, CensusView, NamePackCounts, WorldMatch,
} from '../engine';

export type SlotKind = 'auto' | 'manual';

/** İsim modu (cihaza özgü, kayda yazılmaz): kurgusal adlar (varsayılan) ya da yerel pakette bulunan gerçek adlar. */
export type NameMode = 'fiction' | 'real';

/** Uygulama açıldığından beri bu cihazda ölçülen süreler (ms). Henüz bir hafta oynanmadıysa ya da kayıt alınmadıysa null. */
export interface SpeedInfo {
  /** Son yedi oyun gününün hesabı (kullanıcının canlı maçı sayılmaz). */
  weekMs: number | null;
  /** Bu açılışta görülen en uzun hafta. */
  worstMs: number | null;
  saveMs: number | null;
}

/** Yerel isim paketinin durumu. Paketin içeriği arayüze gelmez; yalnız sayılar ve kupa adı tablosu gelir. */
export interface NamesInfo {
  present: boolean;
  /** Etkin paket oyunla gelen pakettir (kullanıcının yüklediği dosya değil): kaldırılamaz, yalnız kip değişir. */
  builtIn: boolean;
  mode: NameMode;
  /** Pakette bulunan kayıt sayıları (paket yoksa null). */
  counts: NamePackCounts | null;
  /** Paketin üretim tarihi (metin; boş olabilir). */
  stamp: string;
  /** Açık oyundaki tanınan / bulunan kayıt sayıları (açık oyun yoksa ya da paket yoksa null). */
  world: WorldMatch | null;
  /** Gerçek mod etkinse `tür|ülke adı` → kupa adı (kıta kupalarında ülke adı boş); değilse boş. */
  cupNames: Record<string, string>;
}

/** Yeni oyun başlangıç seçeneği: 1 Temmuz 2026 ya da 2026/27 güncel kadro (oyunla gelir; ekranda varsayılan). Komutta verilmezse 1 Temmuz. */
export type StartVariant = 'temmuz' | 'guncel';

/** Hangi başlangıçların katmanı var: normal derlemede yalnız güncel kadro; yerel (geliştirme / beta) kaynakta dosyalara göre. */
export interface LocalLayerInfo {
  temmuz: boolean;
  guncel: boolean;
  /** Katman dosyası var ama reddedildi: neden (motor `reason` kodu ya da 'kip-uyusmuyor'/'gecersiz') ve varsa oyuncu özeti (ad değil). Katman hiç yoksa alan yok. */
  temmuzHata?: LocalLayerError;
  guncelHata?: LocalLayerError;
}

export interface LocalLayerError {
  neden: string;
  oyuncu?: string;
}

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
  newGame: { args: { seed: string; managerName: string; clubId: number; nations?: number[]; active?: number[]; pack?: unknown; background?: number[]; light?: boolean; realCalendar?: boolean; start?: StartVariant }; result: null };
  /** Yerel kalibrasyon katmanı yüklü mü (yalnız geliştirme derlemesi; yoksa ikisi de false). Katman içeriği arayüze gelmez. */
  localLayers: { args: NoArgs; result: LocalLayerInfo };
  /** Yerel isim paketinin durumu (oyun açık olmasa da çalışır). */
  namesInfo: { args: NoArgs; result: NamesInfo };
  /** Bu cihazda ölçülen süreler (Ayarlar ekranı). */
  speedInfo: { args: NoArgs; result: SpeedInfo };
  /** İsim paketini doğrular ve cihazda saklar (`host.namePack` hatası: geçersiz); mod değişmez. */
  namesLoad: { args: { pack: unknown }; result: NamesInfo };
  /** Paketi siler ve kurgusal moda döner. */
  namesRemove: { args: NoArgs; result: NamesInfo };
  /** İsim modunu seçer; gerçek mod yalnız paket varken seçilebilir. */
  namesMode: { args: { mode: NameMode }; result: NamesInfo };
  /** Dünya seçiminin sonucu (kulüp sayısı, kıta kupalarının biçimi), oyun kurulmadan. `light`: kıta havuzu açık mı. */
  previewWorld: { args: { pack?: unknown; nations: number[]; background: number[]; light: boolean }; result: WorldPreview };
  /**
   * Yeni oyun ekranının dünya sayımı (V4 A1): `newGame` ile aynı seçeneklerle dünya kurulur ve oyundaki veri ekranının
   * sayımıyla (`worldCensus`) sayılır; oyun açılmaz, açık oyun değişmez. Menajer adı da verilirse kurulan dünya saklanır ve ardından aynı
   * seçeneklerle gelen `newGame` onu kullanır (dünya iki kez kurulmaz).
   */
  previewCensus: { args: { seed: string; managerName?: string; clubId: number; nations?: number[]; active?: number[]; pack?: unknown; background?: number[]; light?: boolean; realCalendar?: boolean; start?: StartVariant }; result: CensusView };
  closeGame: { args: NoArgs; result: null };
  advance: { args: { maxDays?: number }; result: AdvanceResult };
  markInboxRead: { args: { id: number | 'all' }; result: null };

  // Kullanıcının maçı
  matchStart: { args: NoArgs; result: null };
  /** Maçı en çok `seconds` oyun saniyesi ilerletir (devre arasında ve maç sonunda durur). */
  matchStep: { args: { seconds: number }; result: null };
  matchSub: { args: { outSlot: number; inPlayerId: number }; result: null };
  matchTactic: { args: { tactic: Tactic }; result: null };
  /**
   * Maç içinde tek dokunuşla oyun planı (PLAN 0..5). Oyuncular yer değiştirmez, kilitli görevler korunur.
   * `permanent`: kalıcı taktiğe de yazılır (verilmezse yalnızca bu maç). `mirror` 0/1, `outlet` 1 arkaya / 2 ayağa.
   */
  matchPlan: { args: { plan: number; permanent?: boolean; mirror?: number; outlet?: number }; result: null };
  /** Maç içinde diziliş / varyant: sahadakiler uyuma göre dağıtılır; çıkan ya da atılan oyuncu geri dönmez. */
  matchShape: { args: { formation: number; variant?: number; permanent?: boolean }; result: null };
  /** Maç içinde top rakipteyken alınacak diziliş (`formation` -1: tek diziliş). */
  matchSecond: { args: { formation: number; variant?: number; permanent?: boolean }; result: null };
  /** Eksik kalınca boşalan bölge: 1 hücumdan çek, 2 orta sahadan çek, 3 boş bırak, 0 yardımcıya bırak. */
  matchCover: { args: { mode: number }; result: null };
  /** Kalan süreyi hızlı sonuçla oynar ve maçı kapatır. */
  matchFinish: { args: NoArgs; result: null };
  ackSeasonEnd: { args: NoArgs; result: null };
  /** Başka bir kulübün başına geçer (boş koltuk ya da kovulduktan sonra kapısı açık kulüp). */
  takeJob: { args: { clubId: number }; result: null };

  // Milli takım hocalığı
  /** Bekleyen teklifi kabul eder / geri çevirir; görevden ayrılır. */
  acceptNational: { args: NoArgs; result: null };
  refuseNational: { args: NoArgs; result: null };
  resignNational: { args: NoArgs; result: null };
  /** Kadrodaki oyuncunun yerine başkasını çağırır. */
  swapNational: { args: { out: number; into: number }; result: null };
  /** Kadroyu ve ilk 11'i yardımcıya bırakır. */
  assistantNational: { args: NoArgs; result: null };

  // Taktik
  setTactic: { args: { tactic: Tactic }; result: null };
  setFormation: { args: { formation: number; variant?: number }; result: null };
  /** Dizilişin varyantı (0 temel yerleşim). */
  setVariant: { args: { variant: number }; result: null };
  /** Top rakipteyken alınacak ikinci diziliş (`formation` -1: tek diziliş) ve orada iki oyuncunun yerini değiştirme. */
  setSecond: { args: { formation: number; variant?: number }; result: null };
  swapSecond: { args: { a: number; b: number }; result: null };
  /** Rakibe özel talimat: 0 kaldır, 1 yakın markaj, 2 üstüne bas (maç sürerken o maça, değilse sıradaki maça). */
  setWatch: { args: { playerId: number; mode: number }; result: null };
  /**
   * Oyun planı (PLAN 0..5). `once`: yalnızca sıradaki maç için (kalıcı taktik değişmez). İlk 11, yedekler, kaptan,
   * duran toplar ve kilitli görevler korunur. Kalan çakışmaları önerilen çözümleriyle döndürür.
   */
  setPlan: { args: { plan: number; once?: boolean; mirror?: number; outlet?: number }; result: PlanConflict[] };
  /** Yalnızca sıradaki maç için kurulan planı siler. */
  clearOneOff: { args: NoArgs; result: null };
  /** Planı öbür kanada çevirir (0 güçlü kanat sol, 1 sağ). */
  setMirror: { args: { mirror: number }; result: PlanConflict[] };
  /** Mevkinin görev kilidi: kilitli görev plan değişince korunur. */
  setLock: { args: { slot: number; lock: boolean }; result: PlanConflict[] };
  /** Çakışmanın önerilen çözümünü uygular (`index`: çakışma listesindeki sıra). */
  fixPlan: { args: { index: number }; result: PlanConflict[] };
  /** Son taktik değişikliğini geri alır. */
  undoTactic: { args: NoArgs; result: null };
  autoPick: { args: NoArgs; result: null };
  /** Rotasyon kararı: 0 en güçlü 11, 1 yorgunları dinlendir, 2 ikinci 11. */
  chooseRotation: { args: { level: number }; result: null };
  /** Şimdiki taktiği yuvaya (0..2) kaydeder / yuvadaki düzeni yükler (`once`: yalnızca sıradaki maç için). */
  savePreset: { args: { slot: number }; result: null };
  loadPreset: { args: { slot: number; once?: boolean }; result: null };
  /** Basın toplantısını yanıtlar: her soru için ton (0..2). */
  answerPress: { args: { tones: number[] }; result: PressOutcome };
  talkToPlayer: { args: { playerId: number; topic: number }; result: TalkOutcome };
  teamTalk: { args: { tone: number }; result: TeamTalkOutcome };
  /** Boştaki kişiyi `years` (1..3) sezonluğuna işe alır; `poachStaff` başka kulübün çalışanını tazminatıyla alır. */
  hireStaff: { args: { staffId: number; years: number }; result: null };
  poachStaff: { args: { staffId: number; years: number }; result: null };
  fireStaff: { args: { staffId: number }; result: null };
  /** Çalışanın sözleşmesini bu sezondan başlayarak `years` sezona uzatır. */
  renewStaff: { args: { staffId: number; years: number }; result: null };
  /** Çalışana gelen teklifi yanıtlar: 0 bırak, 1 aynı maaşı verip tut, 2 geri çevir. */
  answerStaffBid: { args: { staffId: number; choice: number }; result: null };

  // Transfer ve sözleşme
  makeOffer: { args: { playerId: number; kind?: 'transfer' | 'loan' | 'pre'; terms?: Partial<DealTerms> }; result: null };
  reviseOffer: { args: { offerId: number; terms: Partial<DealTerms> }; result: null };
  acceptCounter: { args: { offerId: number }; result: null };
  withdrawOffer: { args: { offerId: number }; result: null };
  /** Planlı alımdan (katılış günü gelmemiş, oyun içinde anlaşılmış) vazgeçer; ayrılan bütçe geri döner. */
  proposeContract: { args: { offerId: number; terms: ContractTerms }; result: ContractAnswer };
  /** Sağlık raporundan sonra karar (D10.2): 0 imzala, 1 bedeli forma başı ödemeye çevir, 2 vazgeç. */
  medicalDecision: { args: { offerId: number; choice: number }; result: 'signed' | 'restructured' | 'refused' | 'withdrawn' };
  respondOffer: { args: { offerId: number; accept: boolean }; result: null };
  counterOffer: { args: { offerId: number; terms: Partial<DealTerms> }; result: CounterResult };
  setListed: { args: { playerId: number; listed: boolean }; result: null };
  setForLoan: { args: { playerId: number; on: boolean }; result: null };
  /** "Satılık değil" işareti. */
  setKeep: { args: { playerId: number; on: boolean }; result: null };
  setTicketPrice: { args: { level: number }; result: null };
  chooseSponsor: { args: { index: number }; result: null };
  takeLoan: { args: { amount: number }; result: null };
  repayLoan: { args: { amount: number; target?: number }; result: null };
  /** Uzun vadeli borcun ödeme planı: 0 olağan, 1 uzun, 2 kısa vade. */
  restructureDebt: { args: { plan: number }; result: null };
  /** Transfer bütçesi tutarını maaş bütçesine (`back` ise geri) kaydırır; haftalık karşılığı 52'ye bölünür. */
  shiftBudget: { args: { amount: number; back: boolean }; result: null };
  startProject: { args: { kind: number }; result: null };
  setTraining: { args: { intensity: number; focus: number }; result: null };
  /** Gün gün antrenman programı: düzen (0 haftalık, 1 kendi günlerim, 2 yardımcı hoca), bir günün işi, hazır hafta. */
  setProgram: { args: { mode: number }; result: null };
  setProgramDay: { args: { weekday: number; job: number }; result: null };
  setProgramPreset: { args: { preset: number }; result: null };
  /** Kiradaki kendi oyuncunu kış döneminde geri çağırır. */
  recallLoan: { args: { playerId: number }; result: null };
  setPlayerFocus: { args: { playerId: number; focus: number }; result: null };
  setPlayerRetrain: { args: { playerId: number; pos: number }; result: null };
  setPlayerHabit: { args: { playerId: number; habit: number; learn: boolean }; result: null };
  /** Genci A takıma çıkarır; oyuncunun yeni kimliğini döndürür. */
  promoteYouth: { args: { playerId: number }; result: number };
  releaseYouth: { args: { playerId: number }; result: null };
  /** Rezerv (kadro dışı) oyuncuyu A takıma çıkarır; yeni kimliğini döndürür. */
  promoteReserve: { args: { playerId: number }; result: number };
  /** Kadrodaki oyuncuyu rezerve indirir (kimliği korunur). */
  demoteToReserve: { args: { playerId: number }; result: null };
  releaseReserve: { args: { playerId: number }; result: null };
  /** Gözlemci görevi başlatır (tür 0 oyuncu, 1 lig, 2 gençler, 3 serbestler, 4 süzgeçli arama); görev kimliğini döndürür. */
  startScouting: { args: { kind: number; target: number; filter?: ScoutFilter }; result: number };
  cancelScouting: { args: { id: number }; result: null };
  releasePlayer: { args: { playerId: number }; result: null };
  renewContract: { args: { playerId: number; terms: ContractTerms }; result: ContractAnswer };
  /** Kendi oyuncusunun sözleşmesindeki uzatma opsiyonunu kullanır (aynı sözleşme sürer). */
  extendOption: { args: { playerId: number }; result: null };
  toggleShortlist: { args: { playerId: number }; result: boolean };
  /** Oyuncuyu kıta kupası listesine alır ya da çıkarır. */
  setEuroList: { args: { playerId: number; on: boolean }; result: null };
  setLeagueList: { args: { playerId: number; on: boolean }; result: null };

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
  | 'host.namePack'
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
  /** İlerleyen gün sayısı; uzun süren günün içinde ondalıklı ilerler. */
  | { kind: 'progress'; done: number; total: number }
  /** Oyun durumu değişti: önbellekteki bütün görünümler bayat. */
  | { kind: 'invalidate' }
  | { kind: 'slotsChanged'; autosaved: boolean }
  /** Arkada yazılan otomatik kayıt başarısız oldu (yer kalmadı vb.); onu bekleyen komut yoktur. */
  | { kind: 'autosaveFailed'; error: ErrorInfo };

export type WorkerMessage = { t: 'res'; res: Response } | { t: 'push'; push: Push };

export type { Queries, QueryArgs, QueryResult, QueryResults, QueryType };
