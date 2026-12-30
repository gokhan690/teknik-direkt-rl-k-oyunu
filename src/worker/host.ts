/**
 * Motor sunucusu: oyun durumunun tek sahibi. İstekleri sırayla işler, motoru çağırır,
 * kalıcılığı yönetir ve arayüze bildirim gönderir. Taşıma katmanından (Worker mesajları)
 * bağımsızdır; testlerde doğrudan kullanılır.
 */

import {
  acceptCounter, acknowledgeSeasonEnd, censusPreview, answerPress, talkToPlayer, teamTalk, hireStaff, fireStaff, poachStaff, renewStaff, answerStaffBid, loadPreset, savePreset, takeJob, advanceResult, beginAdvance, stepAdvance, autoPickUserLineup, chooseRotation, counterOffer, createGame, dateView, deserializeGame, EngineError,
  finishUserMatch, extendByOption, makeOffer, DEFAULT_PACK, OUTER_NATIONS, withOuter, packStats, markInboxRead, previewClubs, previewWorld, proposeContract, medicalDecision, releaseOwnPlayer, renewContract,
  cancelScouting, chooseSponsor, demoteUserToReserve, promoteUserReserve, releaseUserReserve, promoteUserYouth, releaseUserYouth, repayLoan, restructureDebt, setPlayerFocus, setPlayerHabit, setPlayerRetrain, setTraining, startScouting, respondOffer, reviseOffer, runQuery, saveSlices, saveTexts, setForLoan, setKeep, setListed, setTicketPrice, shiftBudget, startUserProject, takeLoan, setEuroList, setLeagueList, setUserFormation, setUserTactic, startUserMatch, stepUserMatch, toggleShortlist,
  userMatchTactic, userSubstitute, withdrawOffer, parseLocalLayer, START_YEAR, NameBook, NamePackError, validateNamePack, namePackForStorage, DEFAULT_PACK_ID,
  acceptNational, assistantNational, refuseNational, resignNational, swapNational,
  clearUserOneOff, fixUserPlan, setUserLock, setUserMirror, setUserPlan, setUserVariant, undoUserTactic, userMatchCover, setUserSecond, setUserWatch, swapUserSecond, userMatchSecond, setProgram, setProgramDay, setProgramPreset, recallLoan, userMatchPlan, userMatchShape, type AdvanceRun, type GameState, type NamePack, type NamePackCounts, type SaveTexts,
} from '../engine';
import { Ahead } from './ahead';
import type { NameStore } from './nameStore';
import { packSaveFile, unpackSaveFile, type SaveStore, type SlotRecord, type SlotTarget } from './persistence';
import type {
  CommandName, CommandRequest, Commands, ErrorCode, ErrorInfo, HostErrorCode, LocalLayerError, LocalLayerInfo, NameMode, NamesInfo, Push, Request, Response, SlotInfo, SpeedInfo, StartVariant,
} from './protocol';

export const AUTOSAVE_SLOT_ID = 'auto';
/** Maç oynanmayan dönemde otomatik kayıtlar arasındaki en uzun süre (oyun günü). */
export const AUTOSAVE_EVERY_DAYS = 7;
/** Ertelenen otomatik kayıt, son istekten bu kadar ms sonra yazılır (önce ekranın sorguları yanıtlanır). */
const AUTOSAVE_QUIET_MS = 250;
/** Sorgular hiç kesilmese de (canlı maç) kayıt en çok bu kadar bekler; önden hazırlama da kaydı en çok bu kadar geciktirir. */
const AUTOSAVE_WAIT_MS = 4000;
/** Dilim dilim bitemeyen kayıt (canlı maçta her adım yarım metni atar) bu kadar bekledikten sonra tek seferde yazılır. */
const AUTOSAVE_FORCE_MS = 8000;
/** Boş zamanda yapılan işin (dünyayı kopyalama, kaydı metne çevirme) bir dilimi: araya giren dokunuş en çok bu kadar bekler (gün hesabı bölünmez). */
const IDLE_SLICE_MS = 25;
/** Hazırlık üst üste bundan çok boşa giderse (oyuncu taktik kuruyor, transfer yapıyor) her defasında iki katı beklenir. */
const AHEAD_WASTE = 1;
const AHEAD_MAX_WAIT_MS = 4000;
/** İlk hazırlığın gün sayısı: "Devam et"in istediği kadar (arayüzde `CONTINUE_MAX_DAYS`). Sonrakiler son istenen sayıyı izler. */
export const AHEAD_DAYS = 7;
/** Oyuncu hiç duraklamadan ilerlese de kayıt en çok bu kadar oyun günü geride kalır. */
export const AUTOSAVE_LAG_DAYS = 14;
/** Hız göstergesinin "haftası" (oyun günü). */
const SPEED_DAYS = 7;
export const MAX_IMPORT_BYTES = 64 * 1024 * 1024;
export const MAX_SLOT_NAME_LENGTH = 40;

export class HostError extends Error {
  readonly code: HostErrorCode;
  readonly params: Record<string, string | number>;

  constructor(code: HostErrorCode, params: Record<string, string | number> = {}) {
    super(code);
    this.name = 'HostError';
    this.code = code;
    this.params = params;
  }
}

export interface HostDeps {
  store: SaveStore;
  emit: (push: Push) => void;
  /** Kabuk saati (ms). Yalnızca kayıt zaman damgası ve yuva kimliği için; oyun mantığına girmez. */
  now: () => number;
  /** Süre ölçümü için ince saat (ms); verilmezse `now`. Yalnız Ayarlar'daki hız göstergesine yazılır, oyuna ve kayda girmez. */
  clock?: () => number;
  /**
   * İşi `ms` sonra çalıştırır. Verilirse otomatik kayıt komutun yanıtını bekletmez, ekran çizildikten sonra yazılır ve sıradaki günler oyuncu
   * ekranlara bakarken önden hazırlanır (`ahead.ts`); verilmezse (testler) kayıt komutun içinde yazılır, hazırlama yoktur.
   */
  later?: (run: () => void, ms: number) => void;
  /**
   * Başlangıç katmanını getirir (kipe göre; yoksa null): normal derlemede oyunla gelen güncel kadro (`worker/localLayer.ts`).
   * Verilmezse katman yoktur ve yeni oyun 1 Temmuz paket kadrosuyla kurulur.
   */
  layer?: (variant: StartVariant) => Promise<unknown>;
  /**
   * Yerel isim paketi deposu (kayıt deposundan ayrı; yalnız gösterim katmanı). Verilmezse paket yüklenemez ve
   * oyun bugünkü gibi kurgusal adlarla çalışır.
   */
  names?: NameStore;
  /**
   * Yerel sunucudan (yalnız beta yapısı) gelen ham isim paketi; yok ise null. `loadNames` içinde doğrulanır: geçersizse YOK SAYILIR,
   * geçerli ve cihazdakinden farklıysa kaydedilir. Cihazda paket yokken gelen ilk paket gerçek modu açar; sonra kullanıcının seçimi korunur.
   */
  localNames?: () => Promise<unknown>;
  /**
   * Oyunla gelen isim paketi (ham). Cihazda kullanıcının kendi paketi yoksa kullanılır, DEPOYA YAZILMAZ (yeni sürümle kendiliğinden güncellenir).
   * Kullanıcı kip seçmediyse gerçek adlarla açılır.
   */
  embeddedNames?: () => Promise<unknown>;
}

/** Sorgular içinde gerçek ad gösterimine girmeyenler: ad taşımazlar ya da durum özetini hesaplarlar (özet gösterimden etkilenmemeli). */
const NO_DISPLAY: ReadonlySet<string> = new Set(['debug', 'catalog']);

/**
 * Sonucu oyun durumundan türetilen ve OYUNCU/KULÜP ADI taşıyan komutlar (basın toplantısı tepkileri ve sözü, sözleşme
 * görüşmesinin rakip kulübü...). Komut durumu kurgusal adla değiştirir; sonuç nesnesi gerçek modda `NameBook.translate` ile
 * çevrilir. Yeni bir komutun sonucu ad taşıyorsa BURAYA eklenir (`names.test.ts` bu listeyi sınar).
 */
export const NAMED_RESULTS: ReadonlySet<string> = new Set(['answerPress', 'proposeContract', 'renewContract', 'talkToPlayer', 'teamTalk']);

/**
 * Açık oyunu değiştirmeyen komutlar: önden hazırlanan günler bunlarda atılmaz. Listede OLMAYAN her komut hazırlığı atar (yeni komut unutulursa
 * yalnız hız kaybolur, sonuç bozulmaz). `advance` ve `markInboxRead` ayrıca ele alınır.
 */
const HARMLESS: ReadonlySet<CommandName> = new Set<CommandName>([
  'previewClubs', 'previewWorld', 'previewCensus', 'defaultPack', 'checkPack', 'localLayers', 'namesInfo', 'namesLoad', 'namesRemove', 'namesMode', 'speedInfo',
  'autosave', 'saveGame', 'listSlots', 'deleteSlot', 'exportSlot', 'importSave',
]);

/** Kayıt deposuna dokunan komutlar: arka planda süren yazma önce biter. */
const STORE: ReadonlySet<CommandName> = new Set<CommandName>([
  'autosave', 'newGame', 'closeGame', 'saveGame', 'loadGame', 'listSlots', 'deleteSlot', 'exportSlot', 'importSave',
]);

function toSlotInfo(record: SlotRecord, book: NameBook | null = null): SlotInfo {
  return {
    id: record.id,
    name: record.name,
    kind: record.kind,
    managerName: record.summary.managerName,
    // Yuva başlığındaki kulüp adı kayıtta kurgusal kalır; gerçek mod açıkken yalnız gösterimde, paketin tek kulübüne çözülürse çevrilir.
    club: book !== null && record.packId === DEFAULT_PACK_ID ? book.slotClub(record.summary.club ?? '') : (record.summary.club ?? ''),
    season: record.summary.season ?? 0,
    seed: record.seed,
    date: dateView(record.summary.today),
    schemaVersion: record.schemaVersion,
    engineVersion: record.engineVersion,
    updatedAt: record.updatedAt,
    sizeBytes: record.sizeBytes,
  };
}

function toErrorInfo(error: unknown): ErrorInfo {
  if (error instanceof EngineError || error instanceof HostError) {
    return { code: error.code satisfies ErrorCode, params: error.params };
  }
  const name = error instanceof Error ? error.name : '';
  // Dexie ve IndexedDB hataları (kota, erişim engeli…)
  if (/Dexie|Quota|Database|Transaction|IDB|InvalidState|Abort/i.test(name)) return { code: 'host.storage', params: {} };
  return { code: 'host.internal', params: {} };
}

/** Dosya adında güvenli, aksansız kısa ad: "Şule Güneş" → "sule-gunes". */
function fileSafe(text: string): string {
  const cleaned = text
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/\p{M}+/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase();
  return cleaned.length > 0 ? cleaned.slice(0, 24) : 'kayit';
}

/** Dünyayı belirleyen bütün seçenekler (yeni oyun ile sayımı aynıysa aynı metin). */
function worldKey(a: Commands['newGame']['args'] | Commands['previewCensus']['args']): string {
  return JSON.stringify([a.seed, a.managerName ?? null, a.clubId, a.nations ?? null, a.active ?? null, a.background ?? null, a.light ?? null, a.realCalendar ?? null, a.start ?? null, a.pack ?? null]);
}

export class EngineHost {
  private game: GameState | null = null;
  /** Son otomatik kaydın oyun günü; haftada en az bir otomatik kayıt bununla ölçülür. */
  private autosavedOn = 0;
  private queue: Promise<unknown> = Promise.resolve();
  private slotCounter = 0;
  /** Yeni oyun ekranının sayımı için kurulan dünya: oyuncu aynı seçeneklerle başlarsa oyun olarak açılır, yoksa ilk fırsatta bırakılır. */
  private preview: { key: string; world: GameState } | null = null;
  /** Yazılmayı bekleyen otomatik kayıt var mı ve ne zamandır bekliyor. */
  private saveDue = false;
  private saveDueAt = 0;
  /** Boş zamanda metne çevrilen kayıt: hangi dünyanın olduğu ve şimdiye kadar harcadığı süre (ms). */
  private saving: { game: GameState; work: ReturnType<typeof saveSlices>; ms: number } | null = null;
  /** Arka planda süren yazma (hiç reddedilmez). */
  private writing: Promise<void> = Promise.resolve();
  private lastRequestAt = 0;
  /** Boş zaman işi: kurulu bekleme var mı; uygulama gizlenince sonraki isteğe kadar durur. */
  private idleArmed = false;
  private hidden = false;
  /** Önden hazırlanan günler (yalnız `later` varsa) ve üst üste boşa giden hazırlık sayısı. */
  private readonly ahead: Ahead | null;
  private aheadWasted = 0;
  private aheadDays = AHEAD_DAYS;
  /** Açık gerçek ad gösterimi: arka arkaya gelen sorgular adları bir kez uygular (`display`, `undress`). */
  private closeDisplay: (() => void) | null = null;
  /** Hız göstergesi: son günlerin süresi (ms), bu açılıştaki en uzun hafta ve son kaydın süresi. */
  private dayMs: number[] = [];
  private worstWeekMs = 0;
  private lastSaveMs: number | null = null;
  private readonly deps: HostDeps;
  /** Yerel isim paketi durumu: ilk kullanımda depodan okunur (`ensureNames`). */
  private namesReady: Promise<void> | null = null;
  private namePack: NamePack | null = null;
  /** Etkin paket oyunla gelen paket mi (kullanıcının dosyası değil). */
  private nameBuiltIn = false;
  private nameCounts: NamePackCounts | null = null;
  private nameBook: NameBook | null = null;
  private nameMode: NameMode = 'fiction';

  constructor(deps: HostDeps) {
    this.deps = deps;
    this.ahead = deps.later ? new Ahead(deps.clock ?? deps.now) : null;
  }

  /** İstekler geliş sırasıyla, biri bitmeden diğeri başlamadan işlenir. */
  handle(request: Request): Promise<Response> {
    this.lastRequestAt = this.deps.now();
    // Uygulama gizlenirken kaydettirir; kaydın bildirimine arayüzün kendisi `listSlots` ile karşılık verir, o oyuncunun dönüşü sayılmaz.
    if (request.kind === 'cmd' && request.name === 'autosave') this.hidden = true;
    else if (request.kind !== 'cmd' || request.name !== 'listSlots') this.hidden = false;
    const run = this.queue.then(() => this.process(request));
    this.queue = run.catch(() => undefined).then(() => this.armIdle());
    return run;
  }

  private async process(request: Request): Promise<Response> {
    try {
      let data: unknown;
      if (request.kind === 'query') {
        await this.ensureNames();
        const game = this.requireGame();
        // Gerçek isim modu: görünüm gösterim katmanı içinde üretilir (oyun durumu hiç değişmez; bkz. names/book.ts).
        this.dress(game, !NO_DISPLAY.has(request.type));
        data = runQuery(game, request.type, request.args as never);
      } else {
        // Komut oyunu gerçek adlarla görmez: açık kalan gösterim önce kapanır.
        this.undress();
        if (STORE.has(request.name)) await this.writing;
        this.beforeCommand(request.name);
        data = await this.execute(request);
        // Ad taşıyan komut sonuçları gerçek modda çevrilir (durum değişmez; yalnız dönen nesne).
        const book = this.activeBook();
        if (book !== null && this.game !== null && NAMED_RESULTS.has(request.name)) data = book.translate(this.game, data);
      }
      return { id: request.id, ok: true, data };
    } catch (error) {
      return { id: request.id, ok: false, error: toErrorInfo(error) };
    }
  }

  /** Sorgudan önce gerçek ad gösterimini açar ya da (`on` değilse, kip kurgusalsa) kapatır. Açık gösterim sonraki sorgularda yeniden kurulmaz. */
  private dress(game: GameState, on: boolean): void {
    const book = on ? this.activeBook() : null;
    if (book === null) this.undress();
    else this.closeDisplay ??= book.openDisplay(game);
  }

  /** Gösterimi kapatır: oyun durumu kurgusal adlarına döner. Durumu değiştiren, kopyalayan ya da kaydeden her işten ÖNCE çağrılır. */
  private undress(): void {
    const close = this.closeDisplay;
    this.closeDisplay = null;
    close?.();
  }

  /** Oyunu değiştirebilecek komut, önden hazırlanan günleri ve yarım kalmış kayıt metnini geçersiz kılar. */
  private beforeCommand(name: CommandName): void {
    if (HARMLESS.has(name) || name === 'advance' || name === 'markInboxRead') return;
    if (this.saving !== null && this.saving.game === this.game) this.saving = null;
    if (this.ahead !== null && this.game !== null && this.ahead.world(this.game) !== null) this.aheadWasted++;
    this.ahead?.drop();
  }

  /** Kipe uygun, doğrulanmış katman (ham JSON) ya da null. Geçersiz katman yok sayılır (içeriği hiçbir yere yazılmaz); ret nedeni `error` ile döner. */
  private async loadLayerChecked(variant: StartVariant): Promise<{ raw: unknown; error?: LocalLayerError }> {
    if (!this.deps.layer) return { raw: null };
    let raw: unknown;
    try {
      raw = await this.deps.layer(variant);
    } catch {
      return { raw: null };
    }
    if (raw === null || raw === undefined) return { raw: null };
    try {
      const parsed = parseLocalLayer(raw, START_YEAR);
      if (parsed.kip === (variant === 'guncel' ? 'guncel-2026-27' : 'temmuz-2026')) return { raw };
      return { raw: null, error: { neden: 'kip-uyusmuyor' } };
    } catch (error) {
      const p = error instanceof EngineError ? error.params : {};
      const neden = typeof p.reason === 'string' ? p.reason : typeof p.field === 'string' ? p.field : 'gecersiz';
      return { raw: null, error: typeof p.player === 'string' ? { neden, oyuncu: p.player } : { neden } };
    }
  }

  /**
   * Seçilen başlangıcın katmanı (yeni oyun ve sayım ön izlemesi aynı katmanı kullanır). 1 Temmuz için katman yoksa (normal derleme) null: paket
   * kadrosuyla kurulur. Güncel kadro istenip katman yüklenemiyorsa sessizce başka bir şey kurulmaz, hata verilir.
   */
  private async startLayer(start: StartVariant | undefined): Promise<unknown> {
    const variant: StartVariant = start === 'guncel' ? 'guncel' : 'temmuz';
    const layer = (await this.loadLayerChecked(variant)).raw;
    if (variant === 'guncel' && layer === null) throw new EngineError('game.invalidOptions', { field: 'start' });
    return layer;
  }

  private async localLayers(): Promise<LocalLayerInfo> {
    const t = await this.loadLayerChecked('temmuz');
    const g = await this.loadLayerChecked('guncel');
    return {
      temmuz: t.raw !== null,
      guncel: g.raw !== null,
      ...(t.error ? { temmuzHata: t.error } : {}),
      ...(g.error ? { guncelHata: g.error } : {}),
    };
  }

  private async ensureNames(): Promise<void> {
    this.namesReady ??= this.loadNames();
    await this.namesReady;
  }

  private async loadNames(): Promise<void> {
    const store = this.deps.names;
    if (!store) return;
    let chosen: NameMode | null = null;
    try {
      const saved = await store.load();
      chosen = saved.mode;
      if (saved.pack !== null) {
        // Depodaki içerik de güvenilmez sayılır: yeniden doğrulanır; bozuksa yok sayılır.
        try {
          // Eski sürümlerin sakladığı paket tek sözcüklü adları `ad: ''` ile tutar: saklama biçimine çevrilip doğrulanır (aksi halde bu adlar düşerdi).
          this.setNamePack(validateNamePack(namePackForStorage(saved.pack)));
          this.nameMode = saved.mode === 'real' ? 'real' : 'fiction';
        } catch {
          this.clearNamePack();
        }
      }
    } catch {
      this.clearNamePack();
    }
    await this.adoptLocalNames();
    if (this.namePack === null) await this.useEmbeddedNames(chosen);
  }

  /** Yerel (beta) isim paketi: geçerliyse ve cihazdakinden farklıysa kaydedilir; hiçbir hata açılışı bozmaz. İlk pakette mod gerçek olur, sonra değişmez. */
  private async adoptLocalNames(): Promise<void> {
    const fetchNames = this.deps.localNames;
    const store = this.deps.names;
    if (!fetchNames || !store) return;
    try {
      const raw = await fetchNames();
      if (raw === null || raw === undefined) return;
      const valid = validateNamePack(raw);
      if (this.namePack !== null && JSON.stringify(this.namePack) === JSON.stringify(valid.pack)) return;
      // Cihazda hiç paket yokken gelen İLK yerel paket gerçek modda açılır (beta varsayılanı); sonraki seçim (kurgusal/gerçek) korunur.
      const first = this.namePack === null;
      await store.savePack(namePackForStorage(valid.pack));
      this.setNamePack(valid);
      if (first) {
        await store.saveMode('real');
        this.nameMode = 'real';
      }
    } catch {
      // Geçersiz/okunamayan paket yok sayılır; cihazdaki paket (varsa) olduğu gibi kalır.
    }
  }

  /** Oyunla gelen paketi etkinleştirir (yalnız bellekte); geçersiz ya da okunamazsa oyun kurgusal adlarla sürer. */
  private async useEmbeddedNames(mode: NameMode | null): Promise<void> {
    if (!this.deps.embeddedNames) return;
    try {
      const raw = await this.deps.embeddedNames();
      if (raw === null || raw === undefined) return;
      this.setNamePack(validateNamePack(raw), true);
      this.nameMode = mode ?? 'real';
    } catch {
      this.clearNamePack();
    }
  }

  private setNamePack(valid: { pack: NamePack; counts: NamePackCounts }, builtIn = false): void {
    this.namePack = valid.pack;
    this.nameBuiltIn = builtIn;
    this.nameCounts = valid.counts;
    this.nameBook = new NameBook(valid.pack, withOuter(OUTER_NATIONS));
  }

  private clearNamePack(): void {
    this.namePack = null;
    this.nameBuiltIn = false;
    this.nameCounts = null;
    this.nameBook = null;
    this.nameMode = 'fiction';
  }

  /** Gerçek mod etkinse (paket var ve mod gerçek) defter; değilse null. */
  private activeBook(): NameBook | null {
    return this.nameMode === 'real' ? this.nameBook : null;
  }

  private namesInfo(): NamesInfo {
    const book = this.nameBook;
    const active = this.activeBook();
    return {
      present: book !== null,
      builtIn: this.nameBuiltIn,
      mode: this.nameMode,
      counts: this.nameCounts === null ? null : { ...this.nameCounts },
      stamp: this.namePack?.uretim ?? '',
      world: book !== null && this.game !== null ? book.worldMatch(this.game) : null,
      cupNames: active !== null ? active.cupNames() : {},
    };
  }

  private requireGame(): GameState {
    if (!this.game) throw new HostError('host.noGame');
    return this.game;
  }

  private invalidate(): void {
    this.deps.emit({ kind: 'invalidate' });
  }

  /** Oyun durumunu değiştiren komut: çalıştır, görünümleri bayat işaretle. */
  private mutate<T>(run: (game: GameState) => T): T {
    const result = run(this.requireGame());
    this.invalidate();
    return result;
  }

  private async execute(request: CommandRequest): Promise<Commands[CommandName]['result']> {
    switch (request.name) {
      case 'previewClubs': {
        await this.ensureNames();
        const list = previewClubs(request.args.seed, request.args.pack);
        // Yeni oyun kulüp listesi de gerçek modda gerçek adla gelir (yalnız yerleşik paket; özel paket adları eşleşmez).
        const book = this.activeBook();
        return book !== null && (request.args.pack === undefined || request.args.pack === null) ? book.clubChoices(list) : list;
      }
      case 'previewWorld':
        return previewWorld(request.args.pack, request.args.nations, request.args.background, request.args.light);
      case 'previewCensus': {
        const { start, ...options } = request.args;
        const layer = await this.startLayer(start);
        this.preview = null;
        return censusPreview(layer === null ? options : { ...options, calibration: layer }, (world) => {
          this.preview = { key: worldKey(request.args), world };
        });
      }
      case 'defaultPack':
        return DEFAULT_PACK;
      case 'checkPack':
        return packStats(request.args.pack);
      case 'localLayers':
        return this.localLayers();
      case 'namesInfo': {
        await this.ensureNames();
        return this.namesInfo();
      }
      case 'namesLoad': {
        await this.ensureNames();
        let valid: { pack: NamePack; counts: NamePackCounts };
        try {
          valid = validateNamePack(request.args.pack);
        } catch (error) {
          if (error instanceof NamePackError) throw new HostError('host.namePack', { reason: error.reason });
          throw error;
        }
        await this.deps.names?.savePack(namePackForStorage(valid.pack));
        // O anki kip de yazılır: oyunla gelen paket gerçek adlarla açıkken yüklenen dosya sonraki açılışta kurgusala dönmesin.
        await this.deps.names?.saveMode(this.nameMode);
        this.setNamePack(valid);
        this.invalidate();
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return this.namesInfo();
      }
      case 'namesRemove': {
        await this.ensureNames();
        // Oyunla gelen paket kaldırılmaz; kullanıcının dosyası kalkınca oyunla gelen pakete dönülür.
        if (this.nameBuiltIn) return this.namesInfo();
        await this.deps.names?.removePack();
        this.clearNamePack();
        await this.useEmbeddedNames(null);
        this.invalidate();
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return this.namesInfo();
      }
      case 'namesMode': {
        await this.ensureNames();
        const mode: NameMode = request.args.mode === 'real' ? 'real' : 'fiction';
        if (mode === 'real' && this.nameBook === null) throw new HostError('host.namePack', { reason: 'noPack' });
        await this.deps.names?.saveMode(mode);
        this.nameMode = mode;
        this.invalidate();
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return this.namesInfo();
      }
      case 'speedInfo':
        return this.speedInfo();
      case 'newGame': {
        await this.flushAutosave();
        const { start, ...options } = request.args;
        const ready = this.preview;
        this.preview = null;
        if (ready !== null && ready.key === worldKey(request.args)) this.game = ready.world;
        else {
          const layer = await this.startLayer(start);
          this.game = createGame(layer === null ? options : { ...options, calibration: layer });
        }
        this.opened(this.game);
        this.invalidate();
        return null;
      }
      case 'closeGame': {
        await this.flushAutosave();
        this.game = null;
        this.preview = null;
        return null;
      }
      case 'advance': {
        const run = this.takeAhead(this.requireGame(), request.args.maxDays ?? 1);
        const { state: game, maxDays: total } = run;
        this.preview = null;
        const clock = this.deps.clock ?? this.deps.now;
        /** `part`: uzun süren günün (sezon devri) biten payı; çubuk o gün boyunca da ilerler. */
        const progress = (part = 0): void => {
          if (total > 1 && run.days + part > 0) this.deps.emit({ kind: 'progress', done: run.days + part, total });
        };
        progress();
        while (run.stop === null) {
          const from = clock();
          stepAdvance(run, { onPart: progress });
          this.noteDay(clock() - from);
          progress();
        }
        const result = advanceResult(run);
        this.invalidate();
        // Otomatik kayıt: sezon sonu durağında ve maçsız dönemde haftada bir (maç sonları ayrıca kaydedilir).
        if (result.stop === 'seasonEnd' || game.today - this.autosavedOn >= AUTOSAVE_EVERY_DAYS) await this.autosaveSoon(game);
        return result;
      }
      case 'autosave':
        return this.autosave(this.requireGame());
      case 'markInboxRead': {
        const game = this.requireGame();
        const changed = markInboxRead(game, request.args.id) > 0;
        // Okundu işaretinin günlere etkisi yoktur: oyuncunun gördüğü iletiler hazır dünyada da işaretlenir, hazırlık atılmaz.
        const ready = this.ahead?.world(game) ?? null;
        if (ready !== null) markInboxRead(ready, request.args.id, game.nextInboxId);
        else if (changed) this.ahead?.drop();
        // Yarım kayıt metni gelen kutusunu eski hâliyle taşıyor olabilir: baştan yazılır.
        if (changed && this.saving?.game === game) this.saving = null;
        if (changed) this.invalidate();
        return null;
      }
      case 'matchStart':
        return this.mutate((g) => void startUserMatch(g)) ?? null;
      case 'matchStep':
        return this.mutate((g) => void stepUserMatch(g, request.args.seconds)) ?? null;
      case 'matchSub':
        return this.mutate((g) => userSubstitute(g, request.args.outSlot, request.args.inPlayerId)) ?? null;
      case 'matchTactic':
        return this.mutate((g) => userMatchTactic(g, request.args.tactic)) ?? null;
      case 'matchPlan':
        return this.mutate((g) => userMatchPlan(g, request.args.plan, request.args.permanent === true, request.args.mirror ?? -1, request.args.outlet ?? -1)) ?? null;
      case 'matchShape':
        return this.mutate((g) => userMatchShape(g, request.args.formation, request.args.variant ?? 0, request.args.permanent === true)) ?? null;
      case 'matchSecond':
        return this.mutate((g) => userMatchSecond(g, request.args.formation, request.args.variant ?? 0, request.args.permanent === true)) ?? null;
      case 'matchCover':
        return this.mutate((g) => userMatchCover(g, request.args.mode)) ?? null;
      case 'matchFinish': {
        const game = this.requireGame();
        finishUserMatch(game);
        this.invalidate();
        await this.autosaveSoon(game);
        return null;
      }
      case 'ackSeasonEnd':
        return this.mutate((g) => acknowledgeSeasonEnd(g)) ?? null;
      case 'savePreset':
        return this.mutate((g) => savePreset(g, request.args.slot)) ?? null;
      case 'loadPreset':
        return this.mutate((g) => loadPreset(g, request.args.slot, request.args.once === true)) ?? null;
      case 'answerPress':
        return this.mutate((g) => answerPress(g, request.args.tones));
      case 'talkToPlayer':
        return this.mutate((g) => talkToPlayer(g, request.args.playerId, request.args.topic));
      case 'teamTalk':
        return this.mutate((g) => teamTalk(g, request.args.tone));
      case 'hireStaff':
        return this.mutate((g) => hireStaff(g, request.args.staffId, request.args.years)) ?? null;
      case 'poachStaff':
        return this.mutate((g) => poachStaff(g, request.args.staffId, request.args.years)) ?? null;
      case 'fireStaff':
        return this.mutate((g) => fireStaff(g, request.args.staffId)) ?? null;
      case 'renewStaff':
        return this.mutate((g) => renewStaff(g, request.args.staffId, request.args.years)) ?? null;
      case 'answerStaffBid':
        return this.mutate((g) => answerStaffBid(g, request.args.staffId, request.args.choice)) ?? null;
      case 'takeJob':
        return this.mutate((g) => takeJob(g, request.args.clubId)) ?? null;
      case 'acceptNational':
        return this.mutate((g) => acceptNational(g)) ?? null;
      case 'refuseNational':
        return this.mutate((g) => refuseNational(g)) ?? null;
      case 'resignNational':
        return this.mutate((g) => resignNational(g)) ?? null;
      case 'swapNational':
        return this.mutate((g) => swapNational(g, request.args.out, request.args.into)) ?? null;
      case 'assistantNational':
        return this.mutate((g) => assistantNational(g)) ?? null;
      case 'setTactic':
        return this.mutate((g) => setUserTactic(g, request.args.tactic)) ?? null;
      case 'setFormation':
        return this.mutate((g) => setUserFormation(g, request.args.formation, request.args.variant ?? 0)) ?? null;
      case 'setVariant':
        return this.mutate((g) => setUserVariant(g, request.args.variant)) ?? null;
      case 'setSecond':
        return this.mutate((g) => setUserSecond(g, request.args.formation, request.args.variant ?? 0)) ?? null;
      case 'swapSecond':
        return this.mutate((g) => swapUserSecond(g, request.args.a, request.args.b)) ?? null;
      case 'setWatch':
        return this.mutate((g) => setUserWatch(g, request.args.playerId, request.args.mode)) ?? null;
      case 'setPlan':
        return this.mutate((g) => setUserPlan(g, request.args.plan, request.args.once === true, request.args.mirror ?? -1, request.args.outlet ?? -1));
      case 'clearOneOff':
        return this.mutate((g) => clearUserOneOff(g)) ?? null;
      case 'setMirror':
        return this.mutate((g) => setUserMirror(g, request.args.mirror));
      case 'setLock':
        return this.mutate((g) => setUserLock(g, request.args.slot, request.args.lock));
      case 'fixPlan':
        return this.mutate((g) => fixUserPlan(g, request.args.index));
      case 'undoTactic':
        return this.mutate((g) => undoUserTactic(g)) ?? null;
      case 'autoPick':
        return this.mutate((g) => autoPickUserLineup(g)) ?? null;
      case 'chooseRotation':
        return this.mutate((g) => chooseRotation(g, request.args.level)) ?? null;
      case 'makeOffer':
        return this.mutate((g) => void makeOffer(g, request.args.playerId, { kind: request.args.kind, terms: request.args.terms })) ?? null;
      case 'reviseOffer':
        return this.mutate((g) => reviseOffer(g, request.args.offerId, request.args.terms)) ?? null;
      case 'acceptCounter':
        return this.mutate((g) => acceptCounter(g, request.args.offerId)) ?? null;
      case 'withdrawOffer':
        return this.mutate((g) => withdrawOffer(g, request.args.offerId)) ?? null;
      case 'proposeContract':
        return this.mutate((g) => proposeContract(g, request.args.offerId, request.args.terms));
      case 'medicalDecision':
        return this.mutate((g) => medicalDecision(g, request.args.offerId, request.args.choice));
      case 'respondOffer':
        return this.mutate((g) => respondOffer(g, request.args.offerId, request.args.accept)) ?? null;
      case 'counterOffer':
        return this.mutate((g) => counterOffer(g, request.args.offerId, request.args.terms));
      case 'setListed':
        return this.mutate((g) => setListed(g, request.args.playerId, request.args.listed)) ?? null;
      case 'setKeep':
        return this.mutate((g) => setKeep(g, request.args.playerId, request.args.on)) ?? null;
      case 'setForLoan':
        return this.mutate((g) => setForLoan(g, request.args.playerId, request.args.on)) ?? null;
      case 'setTicketPrice':
        return this.mutate((g) => setTicketPrice(g, request.args.level)) ?? null;
      case 'chooseSponsor':
        return this.mutate((g) => chooseSponsor(g, request.args.index)) ?? null;
      case 'takeLoan':
        return this.mutate((g) => takeLoan(g, request.args.amount)) ?? null;
      case 'repayLoan':
        return this.mutate((g) => repayLoan(g, request.args.amount, request.args.target)) ?? null;
      case 'restructureDebt':
        return this.mutate((g) => restructureDebt(g, request.args.plan)) ?? null;
      case 'shiftBudget':
        return this.mutate((g) => shiftBudget(g, request.args.amount, request.args.back)) ?? null;
      case 'startProject':
        return this.mutate((g) => startUserProject(g, request.args.kind)) ?? null;
      case 'setProgram':
        return this.mutate((g) => setProgram(g, request.args.mode)) ?? null;
      case 'setProgramDay':
        return this.mutate((g) => setProgramDay(g, request.args.weekday, request.args.job)) ?? null;
      case 'setProgramPreset':
        return this.mutate((g) => setProgramPreset(g, request.args.preset)) ?? null;
      case 'recallLoan':
        return this.mutate((g) => recallLoan(g, request.args.playerId)) ?? null;
      case 'setTraining':
        return this.mutate((g) => setTraining(g, request.args.intensity, request.args.focus)) ?? null;
      case 'setPlayerFocus':
        return this.mutate((g) => setPlayerFocus(g, request.args.playerId, request.args.focus)) ?? null;
      case 'setPlayerRetrain':
        return this.mutate((g) => setPlayerRetrain(g, request.args.playerId, request.args.pos)) ?? null;
      case 'setPlayerHabit':
        return this.mutate((g) => setPlayerHabit(g, request.args.playerId, request.args.habit, request.args.learn)) ?? null;
      case 'promoteYouth':
        return this.mutate((g) => promoteUserYouth(g, request.args.playerId));
      case 'releaseYouth':
        return this.mutate((g) => releaseUserYouth(g, request.args.playerId)) ?? null;
      case 'promoteReserve':
        return this.mutate((g) => promoteUserReserve(g, request.args.playerId));
      case 'demoteToReserve':
        return this.mutate((g) => demoteUserToReserve(g, request.args.playerId)) ?? null;
      case 'releaseReserve':
        return this.mutate((g) => releaseUserReserve(g, request.args.playerId)) ?? null;
      case 'startScouting':
        return this.mutate((g) => startScouting(g, request.args.kind, request.args.target, request.args.filter));
      case 'cancelScouting':
        return this.mutate((g) => cancelScouting(g, request.args.id)) ?? null;
      case 'releasePlayer':
        return this.mutate((g) => releaseOwnPlayer(g, request.args.playerId)) ?? null;
      case 'renewContract':
        return this.mutate((g) => renewContract(g, request.args.playerId, request.args.terms));
      case 'extendOption':
        return this.mutate((g) => extendByOption(g, request.args.playerId)) ?? null;
      case 'toggleShortlist':
        return this.mutate((g) => toggleShortlist(g, request.args.playerId));
      case 'setEuroList':
        return this.mutate((g) => setEuroList(g, request.args.playerId, request.args.on)) ?? null;
      case 'setLeagueList':
        return this.mutate((g) => setLeagueList(g, request.args.playerId, request.args.on)) ?? null;
      case 'saveGame': {
        const game = this.requireGame();
        const { slotId, name } = request.args;
        let target: SlotTarget;
        if (slotId === undefined) {
          target = { id: this.newSlotId(), name: this.cleanName(name, game.meta.managerName), kind: 'manual' };
        } else {
          const existing = await this.deps.store.get(slotId);
          if (!existing) throw new HostError('host.unknownSlot', { slotId });
          target = { id: existing.id, name: name === undefined ? existing.name : this.cleanName(name, existing.name), kind: existing.kind };
        }
        const texts = saveTexts(game);
        const info = await this.writeSlot(target, texts);
        // Bekleyen otomatik kayıt aynı metinle hemen yazılır: elle kaydeden oyuncu çoğu kez uygulamayı kapatır.
        await this.flushAutosave(texts);
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return info;
      }
      case 'loadGame': {
        await this.flushAutosave();
        const envelope = await this.deps.store.read(request.args.slotId);
        if (!envelope) throw new HostError('host.unknownSlot', { slotId: request.args.slotId });
        this.preview = null;
        this.game = deserializeGame(envelope);
        this.opened(this.game);
        this.invalidate();
        return null;
      }
      case 'listSlots': {
        await this.ensureNames();
        const book = this.activeBook();
        return (await this.deps.store.list()).map((record) => toSlotInfo(record, book));
      }
      case 'deleteSlot': {
        await this.flushAutosave();
        await this.deps.store.remove(request.args.slotId);
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return null;
      }
      case 'exportSlot': {
        await this.flushAutosave();
        const envelope = await this.deps.store.read(request.args.slotId);
        if (!envelope) throw new HostError('host.unknownSlot', { slotId: request.args.slotId });
        const d = dateView(envelope.summary.today);
        const date = `${d.year}-${String(d.month).padStart(2, '0')}-${String(d.day).padStart(2, '0')}`;
        return {
          fileName: `teknik-direktor-${fileSafe(envelope.summary.managerName)}-${date}.tdsave`,
          bytes: await packSaveFile(envelope),
        };
      }
      case 'importSave': {
        const { bytes } = request.args;
        if (!(bytes instanceof Uint8Array)) throw new HostError('host.badRequest');
        if (bytes.length > MAX_IMPORT_BYTES) throw new HostError('host.importTooLarge', { maxMb: MAX_IMPORT_BYTES / 1048576 });
        const imported = await unpackSaveFile(bytes);
        // Yüklenebildiğini doğrula ve güncel şema sürümüyle sakla.
        const state = deserializeGame(imported);
        const target: SlotTarget = { id: this.newSlotId(), name: state.meta.managerName, kind: 'manual' };
        const info = await this.writeSlot(target, saveTexts(state));
        this.deps.emit({ kind: 'slotsChanged', autosaved: false });
        return info;
      }
    }
  }

  private async autosave(game: GameState, ready?: SaveTexts): Promise<SlotInfo> {
    this.saveDue = false;
    const clock = this.deps.clock ?? this.deps.now;
    const from = clock();
    const info = await this.writeAuto(ready ?? this.textsOf(game), game.today);
    this.lastSaveMs = clock() - from;
    return info;
  }

  private async writeAuto(texts: SaveTexts, day: number): Promise<SlotInfo> {
    const info = await this.writeSlot({ id: AUTOSAVE_SLOT_ID, name: '', kind: 'auto' }, texts);
    this.autosavedOn = day;
    this.deps.emit({ kind: 'slotsChanged', autosaved: true });
    return info;
  }

  /** Oyunun kayıt metni; boş zamanda yarım kalmış aynı metin varsa oradan sürer. */
  private textsOf(game: GameState): SaveTexts {
    const saving = this.saving;
    this.saving = null;
    if (saving === null || saving.game !== game) return saveTexts(game);
    for (;;) {
      const next = saving.work.next();
      if (next.done === true) return next.value;
    }
  }

  /**
   * Kaydı komutun yanıtından sonraya bırakır: oyuncu yeni ekranı beklemeden görür, kayıt sorgular bitince yazılır. Arka arkaya gelen istekler tek
   * kayda iner; kayıt `AUTOSAVE_LAG_DAYS` günden çok geride kalacaksa beklenir.
   */
  private async autosaveSoon(game: GameState): Promise<void> {
    if (!this.deps.later || (this.saveDue && game.today - this.autosavedOn >= AUTOSAVE_LAG_DAYS)) {
      await this.writing;
      await this.autosave(game);
      return;
    }
    if (!this.saveDue) this.saveDueAt = this.deps.now();
    this.saveDue = true;
  }

  /** Hazır günleri devralır (varsa oyun artık hazırlanmış dünyadır) ya da ilerlemeyi baştan kurar. */
  private takeAhead(game: GameState, maxDays: number): AdvanceRun {
    this.aheadDays = maxDays;
    const ready = this.ahead?.take(game, maxDays) ?? null;
    this.aheadWasted = 0;
    if (ready === null) {
      // İlerleme bu dünyayı değiştirecek: onun yarım kalmış kayıt metni atılır.
      if (this.saving !== null && this.saving.game === game) this.saving = null;
      return beginAdvance(game, maxDays);
    }
    for (const ms of ready.dayMs) this.noteDay(ms);
    this.nameBook?.carry(game, ready.run.state);
    this.game = ready.run.state;
    return ready.run;
  }

  /** Boş zamanda yapılacak iş varsa ve bekleme kurulu değilse kurar. */
  private armIdle(): void {
    const later = this.deps.later;
    if (!later || this.idleArmed || this.hidden || !this.idleWork()) return;
    this.idleArmed = true;
    later(() => {
      this.idleArmed = false;
      this.queue = this.queue.then(() => this.idle()).catch(() => undefined).then(() => this.armIdle());
    }, this.idleWait());
  }

  private idleWork(): boolean {
    return this.game !== null && (this.saveDue || this.aheadPending(this.game));
  }

  private aheadPending(game: GameState): boolean {
    return this.ahead !== null && this.ahead.pending(game);
  }

  /** Sıradaki dilime kadar beklenecek süre (ms): oyuncu ekrana dokunurken iş yapılmaz. */
  private idleWait(): number {
    const save = this.saveDue ? this.saveWait() : AHEAD_MAX_WAIT_MS;
    return this.game !== null && this.aheadPending(this.game) ? Math.min(save, this.aheadWait()) : save;
  }

  private saveWait(): number {
    const now = this.deps.now();
    return now - this.saveDueAt >= AUTOSAVE_WAIT_MS ? 0 : Math.max(0, AUTOSAVE_QUIET_MS - (now - this.lastRequestAt));
  }

  /** Hazırlık üst üste boşa gittiyse gereken sessizlik uzar: taktik kuran oyuncunun telefonu boş yere çalışmasın. */
  private aheadWait(): number {
    const extra = Math.max(0, this.aheadWasted - AHEAD_WASTE);
    return Math.max(0, Math.min(AHEAD_MAX_WAIT_MS, AUTOSAVE_QUIET_MS * 2 ** extra) - (this.deps.now() - this.lastRequestAt));
  }

  /** Boş zamanın bir dilimi: önce sıradaki günler, sonra bekleyen kayıt (`AUTOSAVE_WAIT_MS` dolduysa önce kayıt). */
  private idle(): void {
    const game = this.game;
    if (game === null || this.hidden) return;
    const late = this.saveDue && this.deps.now() - this.saveDueAt >= AUTOSAVE_WAIT_MS;
    if (!late && this.aheadPending(game) && this.aheadWait() === 0) {
      this.undress();
      this.ahead!.step(game, this.aheadDays, IDLE_SLICE_MS);
    } else if (this.saveDue && this.saveWait() === 0) {
      this.undress();
      this.saveSlice(game);
    }
  }

  /** Bekleyen otomatik kaydın bir dilimi; metin bitince yazma arka planda sürer, istekleri bekletmez. */
  private saveSlice(game: GameState): void {
    const clock = this.deps.clock ?? this.deps.now;
    const from = clock();
    const saving = (this.saving ??= { game, work: saveSlices(game), ms: 0 });
    // Canlı maçta her adım yarım metni atar: kayıt çok geciktiyse tek seferde biter.
    const budget = this.deps.now() - this.saveDueAt >= AUTOSAVE_FORCE_MS ? Infinity : IDLE_SLICE_MS;
    let texts: SaveTexts | null = null;
    try {
      do {
        const next = saving.work.next();
        if (next.done === true) texts = next.value;
      } while (texts === null && clock() - from < budget);
    } catch (error) {
      this.saving = null;
      this.saveDue = false;
      this.deps.emit({ kind: 'autosaveFailed', error: toErrorInfo(error) });
      return;
    }
    saving.ms += clock() - from;
    if (texts === null) return;
    this.saving = null;
    // Metin alındıktan sonra oyun ilerlediyse (hazır günler devralındı) yeni durum ayrıca kaydedilir.
    this.saveDue = saving.game !== game;
    this.saveDueAt = this.deps.now();
    const ready = texts;
    this.writing = this.writing.then(async () => {
      const start = clock();
      try {
        await this.writeAuto(ready, ready.summary.today);
        this.lastSaveMs = saving.ms + clock() - start;
      } catch (error) {
        this.deps.emit({ kind: 'autosaveFailed', error: toErrorInfo(error) });
      }
    });
  }

  /** Bekleyen otomatik kaydı yazar (oyun değişmeden ya da kapanmadan önce de çağrılır). Yazılamazsa arayüze bildirilir, asıl komut sürer. */
  private async flushAutosave(ready?: SaveTexts): Promise<void> {
    if (!this.saveDue) return;
    this.saveDue = false;
    if (!this.game) return;
    try {
      await this.autosave(this.game, ready);
    } catch (error) {
      this.deps.emit({ kind: 'autosaveFailed', error: toErrorInfo(error) });
    }
  }

  /** Yeni açılan oyun: kayıt sayacı ve hız ölçümü baştan başlar (dünyanın büyüklüğü değişmiş olabilir). */
  private opened(game: GameState): void {
    this.saving = null;
    this.aheadWasted = 0;
    this.aheadDays = AHEAD_DAYS;
    this.autosavedOn = game.today;
    this.dayMs = [];
    this.worstWeekMs = 0;
  }

  private noteDay(ms: number): void {
    this.dayMs.push(ms);
    if (this.dayMs.length > SPEED_DAYS) this.dayMs.shift();
    if (this.dayMs.length === SPEED_DAYS) this.worstWeekMs = Math.max(this.worstWeekMs, this.weekMs());
  }

  private weekMs(): number {
    return this.dayMs.reduce((sum, ms) => sum + ms, 0);
  }

  private speedInfo(): SpeedInfo {
    const full = this.dayMs.length === SPEED_DAYS;
    return { weekMs: full ? this.weekMs() : null, worstMs: full ? this.worstWeekMs : null, saveMs: this.lastSaveMs };
  }

  private async writeSlot(target: SlotTarget, save: SaveTexts): Promise<SlotInfo> {
    const { record } = await this.deps.store.write(target, save, this.deps.now());
    await this.ensureNames();
    return toSlotInfo(record, this.activeBook());
  }

  private newSlotId(): string {
    return `slot-${this.deps.now().toString(36)}-${(this.slotCounter++).toString(36)}`;
  }

  private cleanName(name: string | undefined, fallback: string): string {
    const trimmed = (name ?? '').trim().slice(0, MAX_SLOT_NAME_LENGTH);
    return trimmed.length > 0 ? trimmed : fallback;
  }
}
