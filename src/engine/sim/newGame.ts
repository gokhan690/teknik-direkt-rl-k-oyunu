/** Yeni oyun: tohumdan dünyayı üretir, ilk sezonun fikstürünü ve takvim olaylarını kurar. */

import { applyCeilings } from '../transfer/economy';
import { assignIdentities } from '../transfer/identity';
import { seedRelegationClauses } from '../transfer/relClause';
import { layerSkipKeys, seedLayerMoves } from '../transfer/layerMoves';
import { seedRealMoves } from '../transfer/planned';
import { ensureManagers, setTargets } from '../career/managers';
import { emptyMedia } from '../career/press';
import { ensureStaff } from '../staff/staff';
import { emptyIntl } from '../intl/intl';
import { deriveRng } from '../core/rng';
import { seedKnowledge } from '../scout/scouting';
import { seedU19 } from '../youth/u19';
import { sellSeasonTickets } from '../finance/finance';
import { scheduleFixtures, scheduleRecurring, scheduleSeasonEvents } from '../comp/season';
import { europeShape, type EuropeShape } from '../comp/cup';
import { REGION_CUPS } from '../comp/regions';
import { syncRegistrations } from '../comp/lists';
import { fromYmd } from '../core/gameDate';
import { OUTER_ALL, OUTER_NATIONS, poolNations, withOuter } from '../datapack/outer';
import { parseLocalLayer, playerKey, type LocalCalibration } from '../datapack/localCalibration';
import { isSourced, packDataInfo, packRules, packView, validatePack, type DataPack, type PackNation } from '../datapack/schema';
import { BALANCE } from '../balance';
import { EngineError } from '../model/errors';
import { DEFAULT_PACK_ID, type GameState } from '../model/state';
import { PACK_GEN } from '../world/packPlayer';
import { generateWorld, type World } from '../world/worldgen';
import { addInboxItem } from './inbox';
import { markValues, marketContext, marketValue, setWorth } from '../player/value';

export interface NewGameOptions {
  seed: string;
  managerName: string;
  /** Yönetilecek kulüp (`previewClubs` listesindeki kimlik). */
  clubId: number;
  /** Özel veri paketi; verilmezse yerleşik paket. */
  pack?: unknown;
  /** Dünyaya alınacak ülkeler (paket indeksleri); verilmezse yalnızca kulübün ülkesi. */
  nations?: number[];
  /** Maçları tam motorla oynanacak ülkeler (`nations` içinden); verilmezse yalnızca kulübün ülkesi. */
  active?: number[];
  /**
   * Arka plan ülkeleri (`nations` dışından): yalnızca kıta kupası rakibi olarak, birinci liglerinin üst sıra
   * kulüpleriyle dünyaya alınır (hafif model). Verilmezse arka plan ülkesi yoktur.
   */
  background?: number[];
  /**
   * Kıta havuzu: paketteki hafif kıta ülkeleri (ligi oynanmayan, kıta kupalarına katılan kulüpleri kayıtlı ülkeler)
   * dünyaya arka plan ülkesi olarak alınır. Üç kıta kupası gerçek büyüklüğüyle (36 takımlı lig aşaması) kurulur.
   */
  light?: boolean;
  /**
   * Gerçek takvimi izle (`GameMeta.realCalendar`): paketteki, başlangıçtan sonraki tarihli geçişler kendi gününde
   * gerçekleşir. Verilmezse kapalıdır.
   */
  realCalendar?: boolean;
  /**
   * Yerel kalibrasyon katmanı (ayrıştırılmış JSON; `datapack/localCalibration.ts`): yalnız yeni kariyer kurulurken adlı
   * oyuncuların özelliklerine uygulanır (güncel kipte ayrıca kadrolar). Verilmezse dünya bugünküyle bit bit aynıdır.
   * Katmanın özeti `meta.calib` alanına yazılır (aynı tohum + aynı katman + aynı komutlar = aynı durum özeti).
   */
  calibration?: unknown;
}

export const START_YEAR = 2026;
export const MAX_SEED_LENGTH = 32;
export const MAX_NAME_LENGTH = 24;

export interface ClubChoice {
  id: number;
  name: string;
  city: string;
  colors: [string, string];
  comp: number;
  compName: string;
  tier: number;
  /** İtibar 1..10000. */
  rep: number;
  balance: number;
  /** Kulübün uzun vadeli borcu; yoksa 0. */
  longDebt: number;
  stadium: number;
  /** Ülke (paket indeksi), kodu ve adı. */
  nation: number;
  nationCode: string;
  nationName: string;
  /** Avrupa dışı lig (`datapack/outer.ts`): varsayılan kapalıdır, kıta kupalarına girmez. */
  outside: boolean;
}

function resolvePack(raw: unknown): DataPack {
  return raw === undefined || raw === null ? withOuter(OUTER_ALL) : validatePack(raw);
}

function checkSeed(raw: string): string {
  const seed = raw.trim();
  if (seed.length === 0 || seed.length > MAX_SEED_LENGTH) throw new EngineError('game.invalidOptions', { field: 'seed' });
  return seed;
}

// --- b9 başlangıç ---
/**
 * Arka plan ülkesinin hafif hali: yalnızca birinci lig, kıta kupası yerlerini dolduracak kadar kulüple (önceki
 * sezonun sırasındaki ilk kulüpler ve kupa şampiyonu; kayıt yoksa itibarca en güçlüler). Düşme ve çıkma yoktur.
 * Kulüpler paketteki künyeleriyle bir kez üretilir: aynı kulüp ya da oyuncu ikinci kez üretilmez.
 */
function backgroundNation(nation: PackNation): PackNation {
  const league = nation.leagues[0]!;
  const teams = league.teams ?? [];
  const count = Math.min(BALANCE.cup.backgroundClubs, league.clubs - (league.clubs % 2));
  const named = (name: string) => teams.find((t) => t.name === name);
  const picked = (nation.prev?.order ?? []).map(named).filter((t) => t !== undefined);
  for (const team of [...teams].sort((a, b) => (b.rep ?? 0) - (a.rep ?? 0))) if (!picked.includes(team)) picked.push(team);
  const keep = picked.slice(0, count);
  const cup = nation.prev?.cup ? named(nation.prev.cup) : undefined;
  if (cup && !keep.includes(cup) && keep.length > 0) keep[keep.length - 1] = cup;
  const reps = keep.map((t) => t.rep ?? league.repBottom);
  return {
    ...nation,
    leagues: [{
      name: league.name, short: league.short, clubs: count, promoted: 0, relegated: 0, weekday: league.weekday,
      repTop: league.repTop, repBottom: Math.min(league.repTop, reps.length === count ? Math.min(...reps) : league.repBottom),
      ...(league.h2h !== undefined ? { h2h: league.h2h } : {}), ...(league.tie !== undefined ? { tie: league.tie } : {}),
      teams: keep,
    }],
  };
}

/** Dünyanın üretildiği paket görünümü: arka plan ülkeleri hafif halleriyle. */
function worldPack(pack: DataPack, background: readonly number[]): DataPack {
  if (background.length === 0) return pack;
  return packView(pack, pack.nations.map((n, i) => (background.includes(i) ? backgroundNation(n) : n)));
}

/**
 * Başlangıç kıta sıralaması ve önceki sezon sonuçları (paketten, kaynağı gösterilen kayıtlar). Sıralaması verilen
 * ülkelerin başlangıç katsayıları, aynı değerler korunarak paketteki sıraya göre dağıtılır.
 */
function seedContinent(pack: DataPack, world: World, loaded: readonly number[]): { nation: number; order: number[]; cup: number }[] {
  const ranked = loaded.filter((n) => pack.nations[n]!.coefRank !== undefined);
  const values = ranked.map((n) => world.nations[n]!.coef[0] ?? 0).sort((a, b) => b - a);
  [...ranked].sort((a, b) => pack.nations[a]!.coefRank! - pack.nations[b]!.coefRank! || a - b).forEach((n, i) => {
    world.nations[n]!.coef = [values[i]!];
  });
  // Kıta havuzlu dünya: beş sezonluk katsayı geçmişi gerçek sıradan doldurulur (tek sezon sıralamayı altüst etmesin).
  if (ranked.some((n) => pack.nations[n]!.leagues.length === 0)) {
    for (const n of ranked) world.nations[n]!.coef = new Array<number>(5).fill(coefSeed(pack.nations[n]!.coefRank!));
  }
  const out: { nation: number; order: number[]; cup: number }[] = [];
  for (const n of loaded) {
    const light = pack.nations[n]!.light;
    const comp = world.comps.find((c) => c.nation === n && c.tier === 1);
    if (light && comp && pack.nations[n]!.leagues.length === 0) {
      // Hafif ülke: kulüpler pakette önceki sezonun sırasıyla durur; kupa şampiyonu kaydı yoktur.
      if (isSourced(pack, light.src)) out.push({ nation: n, order: [...comp.clubs], cup: -1 });
      continue;
    }
    const prev = pack.nations[n]!.prev;
    // Kaynağı paketin kaynak listesinde olmayan kayıt doğrulanamaz: kullanılmaz (sıra itibara göre kurulur).
    if (!prev || !comp || !isSourced(pack, prev.src)) continue;
    const idOf = (name: string) => comp.clubs.find((id) => world.clubs[id]!.name === name) ?? -1;
    out.push({ nation: n, order: prev.order.map(idOf).filter((id) => id >= 0), cup: prev.cup ? idOf(prev.cup) : -1 });
  }
  return out;
}
// --- b9 son ---

function buildWorld(pack: DataPack, seed: string, loaded?: readonly number[], light: readonly number[] = [], calibration?: LocalCalibration): World {
  return generateWorld(pack, seed, fromYmd(START_YEAR, 7, 1), START_YEAR, loaded, light, calibration);
}

// --- ligler başlangıç ---
/** Gerçek ülke sırasının başlangıç sezonluk katsayısı (`BALANCE.cup.coefSeed` noktaları arasında doğrusal). */
function coefSeed(rank: number): number {
  const points = BALANCE.cup.coefSeed;
  for (let i = 1; i < points.length; i++) {
    const [r0, v0] = points[i - 1]!;
    const [r1, v1] = points[i]!;
    if (rank <= r1!) return Math.round(v0! + ((v1! - v0!) * (Math.max(rank, r0!) - r0!)) / (r1! - r0!));
  }
  return points[points.length - 1]![1]!;
}

/** Paketteki hafif kıta ülkeleri (paket indeksleri). */
export function lightNations(pack: DataPack): number[] {
  const out: number[] = [];
  pack.nations.forEach((n, i) => {
    if (n.leagues.length === 0 && n.light && n.coefRank !== undefined && isSourced(pack, n.light.src)) out.push(i);
  });
  return out;
}
/** Yeni oyun ekranı için dünya seçiminin sonucu: kulüp sayısı ve kıta kupalarının biçimi (`europeShape`). */
export interface WorldPreview {
  /** Oyundaki kulüp sayısı (kıta havuzu dahil). */
  clubs: number;
  /** Paketteki kıta havuzu: ülke ve kulüp sayısı (seçilmese de gösterilir). */
  poolNations: number;
  poolClubs: number;
  /** Avrupa kupaları, üstten alta; kurulmuyorsa boş. */
  cups: EuropeShape[];
  /** Açılan Avrupa dışı liglerin kıta kupaları: tür, kulüp sayısı ve ligi oynanmayan rakiplerin dünyaya eklediği kulüp. */
  regions: { kind: number; teams: number; pool: number }[];
}

/**
 * Dünya seçiminin sonucu, dünya üretilmeden: `nations` ligleriyle yüklenen, `background` yalnız kupa rakibi olan
 * ülkelerdir; `light` kıta havuzunu açar. Sıralaması olmayan ülkeler paket sırasıyla sona yazılır.
 */
export function previewWorld(rawPack: unknown, nations: readonly number[], background: readonly number[], light: boolean): WorldPreview {
  const pack = resolvePack(rawPack);
  const pool = lightNations(pack);
  const has = (n: number) => Number.isInteger(n) && (pack.nations[n]?.leagues.length ?? 0) > 0;
  const loaded = [...new Set(nations)].filter(has);
  const back = [...new Set(background)].filter((n) => has(n) && !loaded.includes(n) && !pack.nations[n]!.outside);
  const counts = new Map<number, number>();
  let clubs = 0;
  for (const n of loaded) {
    // Avrupa dışı ülke kulüp sayısına girer, Avrupa kupalarına girmez.
    if (!pack.nations[n]!.outside) counts.set(n, pack.nations[n]!.leagues[0]!.clubs);
    clubs += pack.nations[n]!.leagues.reduce((sum, l) => sum + l.clubs, 0);
  }
  // Açılan Avrupa dışı ligin kıta kupası ve o kupayı dolduran, ligi oynanmayan kulüpler.
  const regions: WorldPreview['regions'] = [];
  for (const region of REGION_CUPS) {
    if (!loaded.some((n) => pack.nations[n]!.outside && pack.nations[n]!.code === region.host)) continue;
    let own = 0;
    for (const [code] of region.slots) own += pack.nations.find((n) => n.code === code)?.light?.teams.length ?? 0;
    if (own === 0) continue;
    regions.push({ kind: region.kind, teams: region.slots.reduce((sum, [, count]) => sum + count, 0), pool: own });
    clubs += own;
  }
  for (const n of back) {
    const size = backgroundNation(pack.nations[n]!).leagues[0]!.clubs;
    counts.set(n, size);
    clubs += size;
  }
  const poolClubs = pool.reduce((sum, n) => sum + pack.nations[n]!.light!.teams.length, 0);
  if (light) {
    for (const n of pool) counts.set(n, pack.nations[n]!.light!.teams.length);
    clubs += poolClubs;
  }
  const rankOf = (n: number) => pack.nations[n]!.coefRank ?? Number.MAX_SAFE_INTEGER;
  const order = [...counts.keys()].sort((a, b) => rankOf(a) - rankOf(b) || a - b);
  return {
    clubs, poolNations: pool.length, poolClubs, regions,
    cups: europeShape(order.map((n) => counts.get(n)!), light && pool.length > 0),
  };
}
// --- ligler son ---

/** Yeni oyun ekranı için: bu tohumla üretilecek dünyanın kulüpleri. */
export function previewClubs(rawSeed: string, rawPack?: unknown): ClubChoice[] {
  const pack = resolvePack(rawPack);
  const world = buildWorld(pack, checkSeed(rawSeed));
  return world.clubs.map((club) => {
    const comp = world.comps[club.comp]!;
    return {
      id: club.id, name: club.name, city: club.city, colors: [...club.colors], comp: comp.id, compName: comp.name,
      tier: comp.tier, rep: club.rep, balance: club.fin.balance, longDebt: club.fin.longDebt, stadium: club.stadium,
      nation: club.nation, nationCode: world.nations[club.nation]!.code, nationName: world.nations[club.nation]!.name,
      outside: pack.nations[club.nation]!.outside === true,
    };
  });
}

export function createGame(options: NewGameOptions): GameState {
  const seed = checkSeed(options.seed);
  const managerName = options.managerName.trim();
  if (managerName.length === 0 || managerName.length > MAX_NAME_LENGTH) {
    throw new EngineError('game.invalidOptions', { field: 'managerName' });
  }
  const whole = resolvePack(options.pack);
  // Kulüp kimliği bütün paketin dünyasındaki sıradır (`previewClubs`); yüklenen ülkelere göre yeniden hesaplanır.
  const sizes = whole.nations.map((n) => n.leagues.reduce((sum, l) => sum + l.clubs, 0));
  let nation = -1;
  let index = Number.isInteger(options.clubId) && options.clubId >= 0 ? options.clubId : -1;
  for (let i = 0; i < sizes.length && index >= 0; i++) {
    if (index < sizes[i]!) {
      nation = i;
      break;
    }
    index -= sizes[i]!;
  }
  if (nation < 0) throw new EngineError('game.invalidOptions', { field: 'clubId' });
  const pick = (raw: number[] | undefined, field: string, allowed: (n: number) => boolean): number[] => {
    const list = [...new Set(raw ?? [nation])].sort((a, b) => a - b);
    if (!list.includes(nation) || list.some((n) => !Number.isInteger(n) || !allowed(n))) {
      throw new EngineError('game.invalidOptions', { field });
    }
    return list;
  };
  const loaded = pick(options.nations, 'nations', (n) => (sizes[n] ?? 0) > 0);
  const active = pick(options.active, 'active', (n) => loaded.includes(n));
  // Arka plan ülkeleri: yüklenenlerin dışında, ligi olan ülkeler. Dünyaya hafif halleriyle girerler.
  const background = [...new Set(options.background ?? [])].sort((a, b) => a - b);
  if (background.some((n) => !Number.isInteger(n) || (sizes[n] ?? 0) <= 0 || loaded.includes(n))) {
    throw new EngineError('game.invalidOptions', { field: 'background' });
  }
  // Yerleşik pakette Avrupa dışı ligler yalnız açılanlarla dünyaya girer: kapalıyken paket birebir ana pakettir.
  if (background.some((n) => whole.nations[n]!.outside)) throw new EngineError('game.invalidOptions', { field: 'background' });
  const builtin = options.pack === undefined || options.pack === null;
  const hosts = builtin ? OUTER_NATIONS.filter((n) => loaded.includes(n)) : [];
  // Açılan ligin kıta kupasını dolduran ülkeler de gelir (hafif kayıtla); Avrupa havuzu seçiminden bağımsızdır.
  const pools = poolNations(hosts);
  const outer = [...hosts, ...pools].sort((a, b) => a - b);
  const pack = builtin ? withOuter(outer) : whole;
  const view = worldPack(pack, background);
  const inWorld = [...loaded, ...background].sort((a, b) => a - b);
  const light = [...(options.light === true ? lightNations(pack) : []), ...pools];
  const calibration = options.calibration === undefined || options.calibration === null ? undefined : parseLocalLayer(options.calibration, START_YEAR);
  const world = buildWorld(view, seed, inWorld, light, calibration);
  const sizeIn = (n: number) => view.nations[n]!.leagues.reduce((sum, l) => sum + l.clubs, 0);
  const clubId = inWorld.filter((n) => n < nation).reduce((sum, n) => sum + sizeIn(n), 0) + index;
  const prev = seedContinent(pack, world, [...inWorld, ...light]);

  const startDay = fromYmd(START_YEAR, 7, 1);
  const state: GameState = {
    meta: {
      seed, packId: builtin ? DEFAULT_PACK_ID : pack.id, managerName, startDay, realCalendar: options.realCalendar === true,
      data: { ...packDataInfo(pack), gen: PACK_GEN, rules: builtin ? packRules(pack) : null },
      ...(calibration ? { calib: { kip: calibration.kip, digest: calibration.digest } } : {}),
    },
    pack: builtin ? null : pack,
    today: startDay,
    season: START_YEAR,
    nextSeq: 0,
    nextInboxId: 1,
    nextPlayerId: world.nextPlayerId,
    queue: [],
    inbox: [],
    nations: world.nations,
    clubs: world.clubs,
    players: world.players,
    comps: world.comps,
    fixtures: [],
    friendlies: [],
    transfers: { window: 1, offers: [], nextOfferId: 1, history: [], shortlist: [], installments: [], clauses: [], heat: [1, 1, 1, 1, 1, 1], moves: [], nextMoveId: 1, light: [], leagues: calibration?.level ? 2 : 1 },
    user: { clubId, rep: world.clubs[clubId]!.rep, since: startDay, fired: false, offers: [], presets: [null, null, null], undo: [], oneOff: null, history: [], trainLog: [], rotation: [] },
    managers: [],
    nextManagerId: 1,
    jobs: [],
    news: [],
    nextNewsId: 1,
    press: null,
    media: emptyMedia(startDay),
    talk: { fixture: -1, used: 0 },
    staffPool: [],
    staffBids: [],
    nextStaffId: 1,
    intl: emptyIntl(),
    records: [],
    monthAwards: [],
    pending: null,
    live: null,
    lastMatch: null,
    archive: [],
    scouting: { missions: [], reports: [], nextId: 1 },
    // Hafif kıta ülkeleri de arka plan ülkesidir (ulusal kupa, alt lig ve iş teklifi yok); `light` onları ayırır.
    world: { active, background: [...background, ...light].sort((a, b) => a - b), light, prev, outer },
    cups: [],
  };
  ensureManagers(state, deriveRng(seed, 'managers', 0));
  // Kulüplerin kalıcı transfer ve altyapı kimliği (C8): gençler gelmeden önce (altyapı profili mevkileri belirler).
  assignIdentities(state);
  // V4.1 / T1: ilk sezonun YZ transfer bütçesi de kimliğin harcama tavanına iner (geçmiş satış yok: gelir payı).
  applyCeilings(state);
  // V4.1 / EKONOMI-2: üretilmiş (kaynaksız) sözleşmelere küme düşme maddesi, tohumdan ve aynı karar işleviyle.
  seedRelegationClauses(state);
  ensureStaff(state, deriveRng(seed, 'staff', 0));
  setTargets(state);
  seedU19(state);
  seedKnowledge(state);
  for (const c of state.clubs) {
    // İlk sponsor anlaşmaları kulüpten kulübe farklı sezonlarda biter; kombineler satılır.
    c.fin.sponsor.until = START_YEAR + (c.id % 3);
    c.fin.ledgerFrom = startDay;
    sellSeasonTickets(state, c);
  }
  scheduleFixtures(state);
  scheduleSeasonEvents(state);
  scheduleRecurring(state);
  // Katmanın doğrulanmış tarihli işlemleri (V8) önce; paketin tarihli gelişi, katmanın belirlediği ya da güncel kadro tablosunda olan oyuncu için kurulmaz.
  seedLayerMoves(state, calibration);
  seedRealMoves(state, calibration ? layerSkipKeys(state, calibration) : undefined);
  // Lig ve kıta kayıt listeleri ilk günden hazırdır (günlük eşitlemeyi beklemez); eşitleme rastgele sayı çekmez.
  syncRegistrations(state);
  // V4.1 (W1): başlangıç değerleri tam bağlamla (lig → ülke → dünya emsali, kulüp düzeyi) kurulur ve değer geçmişinin
  // ilk kaydı yazılır.
  const market = marketContext(state);
  // Güncel piyasa değeri bilinen oyuncu tam o değerle başlar: formülle arasındaki oran oyuncuya yazılır (rezerv ve gençler dahil).
  // Değeri bilinmeyen kanıtsız oyuncunun beklenen oranı üretimde yazılmıştır (`calibratePlayer`).
  if (calibration?.worth) {
    const list = [state.players, ...state.clubs.flatMap((c) => [c.u19, c.reserve])];
    for (const group of list) for (const p of group) {
      const w = p.data ? calibration.worth.get(playerKey(p.data.key)) : undefined;
      if (w) setWorth(p, w.value, state.today, market);
    }
  }
  for (const p of state.players) p.value = marketValue(p, state.today, market);
  for (const c of state.clubs) {
    for (const p of c.u19) p.value = marketValue(p, state.today, market);
    for (const p of c.reserve) p.value = marketValue(p, state.today, market);
  }
  markValues(state, market);
  const club = state.clubs[clubId]!;
  addInboxItem(state, 'inbox.welcome', { manager: managerName, club: club.name }, { t: 'club', id: club.id });
  return state;
}
