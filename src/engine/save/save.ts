/**
 * Kayıt formatı: sürümlü zarf + parçalar (chunk).
 *
 * Motor yalnızca durum ↔ zarf dönüşümünü yapar; diske yazma (IndexedDB, gzip) Worker
 * kabuğunun işidir. Durum şekli değiştiğinde SCHEMA_VERSION artırılır ve MIGRATIONS
 * dizisine `vN → vN+1` adımı eklenir. Durum düz veridir; her üst düzey alan bir parçadır.
 */

import { canonicalParse, canonicalStringify, hashHex } from '../core/hash';
import { fromYmd, type Day } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import type { DataPack } from '../datapack/schema';
import { createTable } from '../comp/table';
import { annualIncome } from '../finance/income';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { ENGINE_VERSION, type GameState } from '../model/state';
import { initialKnown } from '../scout/scouting';

export const SAVE_FORMAT = 'tdsave';
export const SCHEMA_VERSION = 14;
/** Açılabilen en eski şema sürümü. Daha eskisi `save.tooOld` ile reddedilir (v1 = Faz 0 iskeleti). */
export const MIN_SUPPORTED_VERSION = 2;

export type SaveChunks = Record<string, unknown>;

export interface SaveSummary {
  managerName: string;
  today: Day;
  /** Kulüp adı ve sezon (kayıt listesi için; v1 kayıtlarında yoktur). */
  club?: string;
  season?: number;
}

export interface SaveEnvelope {
  format: typeof SAVE_FORMAT;
  schemaVersion: number;
  engineVersion: string;
  seed: string;
  packId: string;
  summary: SaveSummary;
  chunks: SaveChunks;
}

/** `MIGRATIONS[i]`, şema sürümü `MIN_SUPPORTED_VERSION + i` olan parçaları bir sonraki sürüme taşır. Saf fonksiyon olmalıdır. */
export type Migration = (chunks: SaveChunks) => SaveChunks;

type Raw = Record<string, unknown>;

/**
 * v2 → v3 (Faz 2 transfer modeli): sözleşmeye imza parası ve primler, oyuncuya kiralama/ön anlaşma
 * alanları, kulübe kiralık gönderilenler listesi, tekliflere anlaşma şartları, taksit ve madde listeleri.
 * Eski sözleşmenin maaşının %8'i, role göre beklenen maç sayısı üzerinden maç başı ücrete çevrilir.
 */
function v2to3(chunks: SaveChunks): SaveChunks {
  const expectedApps = [30, 26, 15, 6, 3];
  const players = (chunks.players as Raw[]).map((p) => {
    const old = p.contract as Raw | null;
    let contract: Raw | null = null;
    if (old) {
      const wage = old.wage as number;
      const role = old.role as number;
      const paid = role <= 2;
      contract = {
        ...old,
        wage: paid ? Math.round(wage * 0.92) : wage,
        signing: 0,
        appFee: paid ? Math.round((wage * 52 * 0.08) / expectedApps[role]!) : 0,
        goalBonus: 0,
      };
    }
    return { ...p, contract, forLoan: false, loan: null, pre: null };
  });
  const clubs = (chunks.clubs as Raw[]).map((c) => ({ ...c, loanedOut: [] }));
  const transfers = chunks.transfers as Raw;
  const offers = (transfers.offers as Raw[]).map((o) => {
    const deal = (fee: unknown) => ({ fee, later: 0, months: 0, sellOn: 0, bonus: 0, share: 100, option: 0 });
    const wage = o.wage as number;
    return {
      id: o.id, kind: 'transfer', player: o.player, from: o.from, to: o.to, terms: deal(o.fee),
      counter: o.status === 'countered' ? deal(o.counter) : null, rounds: 0,
      contract: wage > 0 ? { wage, years: (o.years as number) || 3, role: 2, signing: 0, appFee: 0, goalBonus: 0, clause: 0 } : null,
      talks: null, day: o.day, status: o.status,
    };
  });
  return { ...chunks, players, clubs, transfers: { ...transfers, offers, installments: [], clauses: [] } };
}

/**
 * v3 → v4 (Faz 2 finans ve tesisler): deftere faiz kalemi, kulübe bilet düzeyi, sponsor anlaşması, borç,
 * aylık kapanışlar ve tesis yatırımları. Sponsor tutarı o günkü itibardan türetilir; anlaşmalar kulüpten
 * kulübe farklı sezonlarda biter. Süren sezonda kombine yoktur (bilet geliri maç günü satışından gelir).
 */
function v3to4(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const season = sim.season as number;
  const pack = (chunks.pack as DataPack | null) ?? DEFAULT_PACK;
  const pad = (ledger: unknown) => {
    const list = [...(ledger as number[])];
    while (list.length < 13) list.push(0);
    return list;
  };
  const clubs = (chunks.clubs as Raw[]).map((c) => {
    const fin = c.fin as Raw;
    const wealth = pack.nations[c.nation as number]?.wealth ?? 1;
    const sponsor = Math.round(annualIncome(c.rep as number, wealth) * 0.3);
    return {
      ...c,
      projects: [],
      fin: {
        ...fin, ledger: pad(fin.ledger), prev: pad(fin.prev), ledgerFrom: fromYmd(season, 7, 1), ticket: 2, seasonTickets: 0,
        sponsor: { amount: sponsor, until: season + ((c.id as number) % 3), bonus: 0 }, sponsorOffers: [], debt: 0, months: [], warned: false,
      },
    };
  });
  return { ...chunks, clubs };
}

/**
 * v4 → v5 (Faz 2 antrenman, altyapı, scouting): oyuncuya bireysel odak ve bilgi düzeyi, kulübe antrenman
 * düzeni ve U19 kadrosu, lige U19 puan durumu, duruma gözlemci görevleri. Bilgi düzeyi yeni oyundaki kuralla
 * verilir. U19 kadroları boş başlar; ilk sezon devrinde kurulur.
 */
function v4to5(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const userClub = (sim.user as Raw).clubId as number;
  const rawClubs = chunks.clubs as Raw[];
  const userComp = rawClubs[userClub]!.comp as number;
  const players = (chunks.players as Raw[]).map((p) => {
    const clubId = p.clubId as number | null;
    const comp = clubId === null ? null : (rawClubs[clubId]!.comp as number);
    return { ...p, focus: 0, known: initialKnown(clubId, comp, userClub, userComp) };
  });
  const clubs = rawClubs.map((c) => ({ ...c, regime: { intensity: 1, focus: 0 }, u19: [] }));
  const comps = (chunks.comps as Raw[]).map((c) => ({ ...c, u19: { table: createTable(c.clubs as number[]), round: 0 } }));
  return { ...chunks, players, clubs, comps, scouting: { missions: [], reports: [], nextId: 1 } };
}

/** v5 → v6 (Faz 3 çok ülke): dünyanın kuruluşu; eski kayıtlarda yalnızca kullanıcının ülkesi vardır ve tam motorla oynanır. */
function v5to6(chunks: SaveChunks): SaveChunks {
  const userClub = ((chunks.sim as Raw).user as Raw).clubId as number;
  const nation = (chunks.clubs as Raw[])[userClub]!.nation as number;
  return { ...chunks, world: { active: [nation] } };
}

/**
 * v6 → v7 (Faz 3 kupalar): fikstürlere kupa alanı, ülkelere katsayı, arşive kupa özeti. Süren sezonda kupa
 * yoktur; ilk kupalar bir sonraki sezon başında kurulur.
 */
function v6to7(chunks: SaveChunks): SaveChunks {
  return {
    ...chunks,
    fixtures: (chunks.fixtures as Raw[]).map((f) => ({ ...f, cup: -1 })),
    nations: (chunks.nations as Raw[]).map((n) => ({ ...n, coef: [] })),
    archive: (chunks.archive as Raw[]).map((a) => ({ ...a, cups: [] })),
    cups: [],
  };
}

/** v7 → v8 (Faz 3 yabancı sınırı): kayıtla taşınan özel paketin ülkelerine yabancı sınırı (yok = 0). */
function v7to8(chunks: SaveChunks): SaveChunks {
  const pack = chunks.pack as Raw | null;
  if (!pack) return chunks;
  return { ...chunks, pack: { ...pack, nations: (pack.nations as Raw[]).map((n) => ({ foreignLimit: 0, ...n })) } };
}

/**
 * v8 → v9 (Faz 3 menajerler ve yönetim): kulüplere menajer ve yönetim alanı, menajer listesi, iş ilanları,
 * kullanıcının kariyer alanları. Menajerler ve beklentiler bir sonraki sezon başında oluşur.
 */
function v8to9(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const user = sim.user as Raw;
  const clubs = chunks.clubs as Raw[];
  const rep = (clubs[user.clubId as number]?.rep as number | undefined) ?? 1;
  const since = ((chunks.meta as Raw).startDay as number | undefined) ?? (sim.today as number);
  return {
    ...chunks,
    clubs: clubs.map((c) => ({ ...c, manager: null, board: { target: 0, confidence: 60, warned: false } })),
    managers: [],
    sim: { ...sim, nextManagerId: 1, jobs: [], user: { ...user, rep, since, fired: false, offers: [] } },
  };
}

/**
 * v9 → v10 (Faz 3 basın ve taktik derinliği): haber akışı, basın toplantısı, kayıtlı taktik düzenleri;
 * taktiklere oyuncu talimatları ve hücum yönü (kulüplerde ve süren maçta).
 */
function v9to10(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const tactic = (t: Raw): Raw => ({ ...t, focus: 0, slots: (t.slots as Raw[]).map((s) => ({ ...s, ins: [1, 1, 1] })) });
  const live = chunks.live as Raw | null;
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => ({ ...c, tactic: tactic(c.tactic as Raw) })),
    live: live ? { ...live, teams: (live.teams as Raw[]).map((t) => ({ ...t, tactic: tactic(t.tactic as Raw) })) } : live,
    news: [],
    sim: { ...sim, nextNewsId: 1, press: null, user: { ...(sim.user as Raw), presets: [null, null, null] } },
  };
}

/** v10 → v11 (Faz 4 kadro dinamikleri): oyuncuda söz, son görüşme ve ayrılma isteği; takım konuşması durumu. */
function v10to11(chunks: SaveChunks): SaveChunks {
  return {
    ...chunks,
    players: (chunks.players as Raw[]).map((p) => ({ ...p, promise: null, talked: 0, wantAway: false })),
    sim: { ...(chunks.sim as Raw), talk: { fixture: -1, used: 0 } },
  };
}

/** v11 → v12 (Faz 4 personel): kulüplerde personel listesi ve boştakiler havuzu. Kadrolar ilk haftada oluşur. */
function v11to12(chunks: SaveChunks): SaveChunks {
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => ({ ...c, staff: [] })),
    sim: { ...(chunks.sim as Raw), staffPool: [], nextStaffId: 1 },
  };
}

/**
 * v12 → v13 (Faz 4 milli takımlar ve kariyer kayıtları): oyuncuda milli maç/gol; milli takım durumu (fikstür bir
 * sonraki sezon başında çıkar), rekorlar, ayın oyuncusu ödülleri, kullanıcının kariyer geçmişi.
 */
function v12to13(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  return {
    ...chunks,
    players: (chunks.players as Raw[]).map((p) => ({ ...p, caps: 0, intGoals: 0 })),
    intl: { season: 0, table: [], fixtures: [], squads: [], history: [], called: false },
    sim: { ...sim, records: [], monthAwards: [], user: { ...(sim.user as Raw), history: [] } },
  };
}

/**
 * v13 → v14 (gerçekçilik paketi): taktiklere kontra, karşı baskı, zaman geçirme ve ofsayt tuzağı (kulüpler, kayıtlı
 * düzenler, süren maç); süren maçta el değiştirme sayacı ve antrenman odağı; oyuncuda öğrenilen mevki; haftalık
 * antrenman özeti.
 */
function v13to14(chunks: SaveChunks): SaveChunks {
  const sim = chunks.sim as Raw;
  const user = sim.user as Raw;
  const tactic = (t: Raw): Raw => ({ ...t, counter: 0, counterPress: 0, timeWasting: 1, offsideTrap: 0 });
  const live = chunks.live as Raw | null;
  return {
    ...chunks,
    clubs: (chunks.clubs as Raw[]).map((c) => ({
      ...c,
      tactic: tactic(c.tactic as Raw),
      u19: (c.u19 as Raw[]).map((p) => ({ ...p, retrain: -1 })),
    })),
    players: (chunks.players as Raw[]).map((p) => ({ ...p, retrain: -1 })),
    live: live
      ? { ...live, since: 0, teams: (live.teams as Raw[]).map((t) => ({ ...t, drill: 0, tactic: tactic(t.tactic as Raw) })) }
      : live,
    sim: {
      ...sim,
      user: { ...user, trainLog: [], presets: (user.presets as (Raw | null)[]).map((t) => (t ? tactic(t) : null)) },
    },
  };
}

export const MIGRATIONS: readonly Migration[] = [v2to3, v3to4, v4to5, v5to6, v6to7, v7to8, v8to9, v9to10, v10to11, v11to12, v12to13, v13to14];

function deepCopy<T>(value: T): T {
  return canonicalParse(canonicalStringify(value)) as T;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/** Durumun parçalara ayrıldığı alanlar. `sim` küçük sayaçları ve kuyruğu bir arada tutar. */
const ARRAY_CHUNKS = ['inbox', 'nations', 'clubs', 'players', 'comps', 'fixtures', 'archive', 'cups', 'managers', 'news'] as const;

/** Durumun kayıt zarfı. Dönen değer durumdan bağımsız bir kopyadır. */
export function serializeGame(state: GameState): SaveEnvelope {
  return deepCopy<SaveEnvelope>({
    format: SAVE_FORMAT,
    schemaVersion: SCHEMA_VERSION,
    engineVersion: ENGINE_VERSION,
    seed: state.meta.seed,
    packId: state.meta.packId,
    summary: {
      managerName: state.meta.managerName,
      today: state.today,
      club: state.clubs[state.user.clubId]?.name ?? '',
      season: state.season,
    },
    chunks: {
      meta: state.meta,
      pack: state.pack,
      sim: {
        today: state.today, season: state.season, nextSeq: state.nextSeq, nextInboxId: state.nextInboxId,
        nextPlayerId: state.nextPlayerId, queue: state.queue, pending: state.pending, user: state.user,
        nextManagerId: state.nextManagerId, jobs: state.jobs, nextNewsId: state.nextNewsId, press: state.press, talk: state.talk,
        staffPool: state.staffPool, nextStaffId: state.nextStaffId, records: state.records, monthAwards: state.monthAwards,
      },
      inbox: state.inbox,
      nations: state.nations,
      clubs: state.clubs,
      players: state.players,
      comps: state.comps,
      fixtures: state.fixtures,
      transfers: state.transfers,
      live: state.live,
      lastMatch: state.lastMatch,
      archive: state.archive,
      scouting: state.scouting,
      world: state.world,
      cups: state.cups,
      managers: state.managers,
      intl: state.intl,
      news: state.news,
    },
  });
}

/** Bilinmeyen bir değerin zarf biçiminde olduğunu doğrular (içeriği taşımaz, kopyalamaz). */
export function assertEnvelope(value: unknown): asserts value is SaveEnvelope {
  if (!isRecord(value) || value.format !== SAVE_FORMAT) throw new EngineError('save.badFormat');
  const v = value.schemaVersion;
  if (typeof v !== 'number' || !Number.isInteger(v) || v < 1) throw new EngineError('save.badFormat');
  if (!isRecord(value.chunks) || !isRecord(value.summary)) throw new EngineError('save.corrupt');
  if (typeof value.seed !== 'string' || typeof value.packId !== 'string') throw new EngineError('save.corrupt');
  if (typeof value.summary.managerName !== 'string' || typeof value.summary.today !== 'number') {
    throw new EngineError('save.corrupt');
  }
}

/** Zarfı hedef şema sürümüne taşır. Girdi değiştirilmez. */
export function migrateEnvelope(
  envelope: SaveEnvelope,
  migrations: readonly Migration[] = MIGRATIONS,
  target: number = SCHEMA_VERSION,
  oldest: number = MIN_SUPPORTED_VERSION,
): SaveEnvelope {
  if (envelope.schemaVersion > target) {
    throw new EngineError('save.tooNew', { version: envelope.schemaVersion, supported: target });
  }
  if (envelope.schemaVersion < oldest) {
    throw new EngineError('save.tooOld', { version: envelope.schemaVersion, supported: oldest });
  }
  let chunks = deepCopy(envelope.chunks);
  for (let version = envelope.schemaVersion; version < target; version++) {
    const step = migrations[version - oldest];
    if (!step) throw new EngineError('save.migrationMissing', { version });
    chunks = step(chunks);
  }
  return { ...envelope, summary: { ...envelope.summary }, schemaVersion: target, chunks };
}

function corrupt(path: string): never {
  throw new EngineError('save.corrupt', {}, path);
}

function num(value: unknown, path: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) corrupt(path);
  return value;
}

function str(value: unknown, path: string): string {
  if (typeof value !== 'string') corrupt(path);
  return value;
}

function rec(value: unknown, path: string): Record<string, unknown> {
  if (!isRecord(value)) corrupt(path);
  return value;
}

function arr(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) corrupt(path);
  return value;
}

function nullableRec(value: unknown, path: string): Record<string, unknown> | null {
  return value === null || value === undefined ? null : rec(value, path);
}

/**
 * Zarftan oyun durumunu kurar: biçimi doğrular, gerekirse eski sürümden taşır. Parçaların genel şekli
 * ve çapraz başvurular denetlenir; tek tek alanların türü, zarfı yalnızca motor ürettiği için ayrıca
 * doğrulanmaz.
 */
export function deserializeGame(input: unknown): GameState {
  assertEnvelope(input);
  const { chunks } = migrateEnvelope(input);

  const meta = rec(chunks.meta, 'meta');
  const sim = rec(chunks.sim, 'sim');
  const user = rec(sim.user, 'sim.user');
  const transfers = rec(chunks.transfers, 'transfers');
  for (const key of ARRAY_CHUNKS) {
    for (const [i, item] of arr(chunks[key], key).entries()) rec(item, `${key}[${i}]`);
  }
  for (const [i, raw] of arr(sim.queue, 'sim.queue').entries()) {
    const e = rec(raw, `sim.queue[${i}]`);
    num(e.day, 'queue.day');
    num(e.priority, 'queue.priority');
    num(e.seq, 'queue.seq');
    num(e.arg, 'queue.arg');
    str(e.type, 'queue.type');
  }
  for (const [i, raw] of (chunks.inbox as unknown[]).entries()) {
    const item = rec(raw, `inbox[${i}]`);
    num(item.id, 'inbox.id');
    str(item.key, 'inbox.key');
    const params = rec(item.params, `inbox[${i}].params`);
    for (const key of Object.keys(params)) {
      const v = params[key];
      if (typeof v !== 'string' && typeof v !== 'number') corrupt(`inbox[${i}].params`);
    }
  }
  arr(transfers.offers, 'transfers.offers');
  arr(transfers.history, 'transfers.history');
  arr(transfers.shortlist, 'transfers.shortlist');
  arr(transfers.installments, 'transfers.installments');
  arr(transfers.clauses, 'transfers.clauses');
  const scouting = rec(chunks.scouting, 'scouting');
  arr(scouting.missions, 'scouting.missions');
  arr(scouting.reports, 'scouting.reports');
  num(scouting.nextId, 'scouting.nextId');
  const world = rec(chunks.world, 'world');
  arr(world.active, 'world.active');

  const state = {
    meta: {
      seed: str(meta.seed, 'meta.seed'),
      packId: str(meta.packId, 'meta.packId'),
      managerName: str(meta.managerName, 'meta.managerName'),
      startDay: num(meta.startDay, 'meta.startDay'),
    },
    pack: nullableRec(chunks.pack, 'pack'),
    today: num(sim.today, 'sim.today'),
    season: num(sim.season, 'sim.season'),
    nextSeq: num(sim.nextSeq, 'sim.nextSeq'),
    nextInboxId: num(sim.nextInboxId, 'sim.nextInboxId'),
    nextPlayerId: num(sim.nextPlayerId, 'sim.nextPlayerId'),
    queue: sim.queue,
    inbox: chunks.inbox,
    nations: chunks.nations,
    clubs: chunks.clubs,
    players: chunks.players,
    comps: chunks.comps,
    fixtures: chunks.fixtures,
    transfers,
    user: {
      clubId: num(user.clubId, 'sim.user.clubId'),
      rep: num(user.rep, 'sim.user.rep'),
      since: num(user.since, 'sim.user.since'),
      fired: user.fired === true,
      offers: arr(user.offers, 'sim.user.offers'),
      presets: arr(user.presets, 'sim.user.presets'),
      history: arr(user.history, 'sim.user.history'),
      trainLog: arr(user.trainLog, 'sim.user.trainLog'),
    },
    managers: chunks.managers,
    nextManagerId: num(sim.nextManagerId, 'sim.nextManagerId'),
    jobs: arr(sim.jobs, 'sim.jobs'),
    news: chunks.news,
    nextNewsId: num(sim.nextNewsId, 'sim.nextNewsId'),
    press: nullableRec(sim.press, 'sim.press'),
    talk: rec(sim.talk, 'sim.talk'),
    staffPool: arr(sim.staffPool, 'sim.staffPool'),
    nextStaffId: num(sim.nextStaffId, 'sim.nextStaffId'),
    intl: rec(chunks.intl, 'intl'),
    records: arr(sim.records, 'sim.records'),
    monthAwards: arr(sim.monthAwards, 'sim.monthAwards'),
    pending: nullableRec(sim.pending, 'sim.pending'),
    live: nullableRec(chunks.live, 'live'),
    lastMatch: nullableRec(chunks.lastMatch, 'lastMatch'),
    archive: chunks.archive,
    cups: chunks.cups,
    scouting,
    world,
  } as unknown as GameState;

  let problems: string[];
  try {
    problems = stateProblems(state, 1);
  } catch {
    corrupt('state');
  }
  if (problems.length > 0) corrupt(problems[0]!);
  return state;
}

/** Zarfın dosya metni (kanonik JSON; ikili diziler base64). */
export function encodeSaveFile(envelope: SaveEnvelope): string {
  return canonicalStringify(envelope);
}

/** Dosya metninden zarf. Biçim doğrulanır; sürüm taşıma `deserializeGame` içinde yapılır. */
export function decodeSaveFile(text: string): SaveEnvelope {
  let parsed: unknown;
  try {
    parsed = canonicalParse(text);
  } catch {
    throw new EngineError('save.badFormat');
  }
  assertEnvelope(parsed);
  return parsed;
}

/** Bir parçanın özeti ve yaklaşık boyutu; kabuk, değişmeyen parçaları yeniden yazmamak için kullanır. */
export function digestChunk(chunk: unknown): { hash: string; size: number } {
  const text = canonicalStringify(chunk);
  return { hash: hashHex(text), size: text.length };
}
