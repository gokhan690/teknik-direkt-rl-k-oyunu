/**
 * Piyasa değeri ve maaş beklentisi. Değer yalnızca herkesin görebildiği bilgiden doğar: yetenek, yaş, mevki,
 * süre, performans, sözleşme ve emsal bedeller. Gizli potansiyel (PA) burada hiç okunmaz; aynı görünen iki
 * oyuncunun potansiyeli farklı olsa da piyasa tahmini aynıdır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { clamp as clamp_i, exp as exp_i, ln as ln_i, pow as pow_i } from '../core/detMath';
import { ageOn as ageOn_i, fromYmd as fromYmd_i, toYmd as toYmd_i, type Day } from '../core/gameDate';
import { annualIncome as annualIncome_i } from '../finance/income';
import type { GameState, Player, SeasonAvail } from '../model/state';
import { packNation as packNation_i, packOf } from '../world/pack';
import { GROUP_COUNT as GROUP_COUNT_i, GROUP_TARGET as GROUP_TARGET_i, groupOf as groupOf_i } from './groups';
import { ILLNESS as ILLNESS_i } from './injury';
import { SCOPE_LEAGUE as SCOPE_LEAGUE_i } from './stats';

const ILLNESS = ILLNESS_i;

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const clamp = clamp_i;
const exp = exp_i;
const ln = ln_i;
const pow = pow_i;
const ageOn = ageOn_i;
const fromYmd = fromYmd_i;
const toYmd = toYmd_i;
const annualIncome = annualIncome_i;
const GROUP_COUNT = GROUP_COUNT_i;
const GROUP_TARGET = GROUP_TARGET_i;
const groupOf = groupOf_i;
const SCOPE_LEAGUE = SCOPE_LEAGUE_i;
const packNation = packNation_i;

const B = BALANCE.player;
const E = BALANCE.economy;
const K = BALANCE.contract;
const PR = BALANCE.transfer.pricing;
const VM = BALANCE.valueModel;

/** Parayı okunur basamağa yuvarlar: 2 anlamlı basamak, 5'in katları. */
export function roundMoney(amount: number): number {
  if (amount <= 0) return 0;
  let step = 1;
  while (amount / step >= 100) step *= 10;
  const unit = step / 2 >= 1 ? step / 2 : 1;
  return Math.round(amount / unit) * unit;
}

/** Oyuncunun bu sezon bir kulüpteki dönemi: `from` gününden (dahil) bir sonraki dönemin başına kadar. */
export interface Stint {
  club: number | null;
  from: Day;
}

/** Değerlemenin dünyadan aldığı bilgi: kulüplerin oynadığı maçlar ve mevki gruplarının emsal çarpanı. */
export interface MarketContext {
  /** Kulüp kimliğiyle: bu sezon oynanan lig maçı ve sezonun toplam lig maçı. */
  played: readonly number[];
  total: readonly number[];
  /** Mevki grubuyla: emsal bedellerden gelen çarpan (1 = nötr). */
  heat: readonly number[];
  /**
   * Kulüp kimliğiyle: bu sezon oynanmış lig maçlarının ve (kupalar dahil) bütün maçların günleri, artan sırada.
   * Verilmezse (tekil testler) oyuncunun bütün sezonu bugünkü kulübünde geçmiş ve yalnız `played` lig maçı
   * oynanmış sayılır.
   */
  leagueDays?: readonly (readonly Day[])[];
  allDays?: readonly (readonly Day[])[];
  /** Bu sezon kulüp değiştiren oyuncuların dönemleri (oyuncu kimliğiyle); listede olmayan bütün sezonu bugünkü kulübünde geçirmiştir. */
  stints?: ReadonlyMap<number, readonly Stint[]>;
  /**
   * V4.1 (B4.2): kulüp kimliğiyle, o kulübün oyuncularına uygulanan emsal çarpanları (mevki grubuyla): lig → ülke → dünya
   * kapsamından, en az `valueModel.scopeMin` emsali olan en dar kapsam (bkz. `scopedHeat`). Verilmezse `heat` (dünya).
   */
  clubHeat?: readonly (readonly number[])[];
  /** V4.1: kulüp kimliğiyle lig/kulüp düzeyi çarpanı (`levelFactor`); verilmezse 1. */
  level?: readonly number[];
  /**
   * Gerçek değer turu: kulüp kimliği → kulübün liginin piyasa payı (ln; `clubShare`). Oyuncu kulüp, kulüp küme değiştirince pay yeni
   * lige kademeli yaklaşır (`leagueShare`). Verilmezse (tekil testler, bu paydan önce başlamış kariyer) pay 1'dir.
   */
  leagueOf?: (club: number | string) => number | undefined;
  /** V8: bağlamın sezonu (biten sezon bağlamında o sezon); süre kaydının hangi sezonlara karşılık geldiğini belirler. Yoksa kayıtlardan çıkarılır. */
  season?: number;
  /** V8: kulüp kimliğiyle kulübün ligindeki ortalama gelirin düzeyi (`levelFactor`; yalnız ayrıştırma: lig / kulüp itibarı). */
  leagueLevel?: readonly number[];
  /** V8: mevki grubuyla kıtlık çarpanı (1 = nötr; `transfers.scarcity`). */
  scarcity?: readonly number[];
  /** V4.1: sakatlık kayıtlarının bağlı olduğu sezon (`transfers.injSeason`); verilmezse değerleme gününün sezonu. */
  injSeason?: number;
  /**
   * V4.1 / P1c-3: para ölçeğinin çapası (`caShiftTable`): tam sayı CA ile indekslenen kayma (CA puanı ×100). Değerlemedeki
   * görünen yetenekten oyuncunun kendi CA'sının kayması düşülür: dünyanın yetenek dağılımı başlangıca göre kaydıysa aynı
   * dağılım diliminde (yüzdelik) duran oyuncu başlangıçtaki değerini alır. Verilmezse 0.
   */
  caShift?: readonly number[];
}

const NEUTRAL: MarketContext = { played: [], total: [], heat: [] };

export function neutralHeat(): number[] {
  return new Array<number>(GROUP_COUNT).fill(1);
}

/** Son sorulan günün sezonu: haftalık değerlemede binlerce oyuncu için aynı gün sorulur (saf önbellek). */
let seasonDay = Number.NaN;
let seasonOfMemo = 0;

/** Günün sezonu (sezon 1 Temmuz'da başlar). */
function seasonOf(day: Day): number {
  if (day === seasonDay) return seasonOfMemo;
  const d = toYmd(day);
  seasonOfMemo = d.month >= 7 ? d.year : d.year - 1;
  seasonDay = day;
  return seasonOfMemo;
}

/** Sezonun ilk günü (yeni sezon 1 Temmuz'da başlar). */
function seasonStart(season: number): Day {
  return fromYmd(season, 7, 1);
}

/** Bağlamın fikstürden gelen kısmı: kulüp başına oynanan ve toplam lig maçı, maç günleri. */
interface FixtureMarket {
  played: number[];
  total: number[];
  leagueDays: Day[][];
  allDays: Day[][];
}

function sortDays(days: Day[]): void {
  for (let i = 1; i < days.length; i++) {
    if (days[i - 1]! > days[i]!) {
      days.sort((a, b) => a - b);
      return;
    }
  }
}

function fixtureMarket(state: GameState, season: number): FixtureMarket {
  const played = new Array<number>(state.clubs.length).fill(0);
  const total = new Array<number>(state.clubs.length).fill(0);
  for (const comp of state.comps) {
    const games = Math.max(1, comp.conf ? comp.rounds : (comp.table.length - 1) * 2);
    for (const row of comp.table) total[row.club] = games;
  }
  // Oynanan maçlar fikstürden sayılır (puan tablosu değil): sezon devrinde tablo yeni fikstür kurulana dek eski
  // sezonu gösterir, fikstür ise gününe göre ayrılır; geçen sezonun maçları bu sezonun payına girmez.
  const start = seasonStart(season);
  const end = seasonStart(season + 1);
  const leagueDays: Day[][] = state.clubs.map(() => []);
  const allDays: Day[][] = state.clubs.map(() => []);
  const clubCount = state.clubs.length;
  for (const f of state.fixtures) {
    if (!f.played || f.day < start || f.day >= end) continue;
    // Önce ev sahibi, sonra deplasman (eski [home, away] döngüsüyle aynı sıra; dizi kurulmaz).
    for (let side = 0; side < 2; side++) {
      const club = side === 0 ? f.home : f.away;
      if (club < 0 || club >= clubCount) continue;
      allDays[club]!.push(f.day);
      if (f.cup < 0) {
        leagueDays[club]!.push(f.day);
        played[club]!++;
      }
    }
  }
  // Fikstür çoğunlukla gün sırasındadır: sıralı diziye sıralama çağrısı yapılmaz (sonuç aynı).
  for (const days of leagueDays) sortDays(days);
  for (const days of allDays) sortDays(days);
  return { played, total, leagueDays, allDays };
}

/** `withHeldFixtures` süresince fikstür kısmı (ilk kullanımda) bir kez kurulur. */
let heldFixtures: { state: GameState; season: number; part: FixtureMarket | null } | null = null;

/** Dünyanın değerlemeye giren bilgisi; `season` verilirse o sezonun maçları ve dönemleri (sezon devrinde biten sezon). */
export function marketContext(state: GameState, season = state.season): MarketContext {
  return buildContext(state, season, -1);
}

/**
 * `only` ≥ 0 ise dönemler yalnız o oyuncu için çıkarılır: tek oyuncunun değerlemesi (`valueOf`) bağlamdan yalnız
 * kendi dönemlerini okur ve bir oyuncunun dönem listesi öbür oyuncuların kayıtlarından bağımsızdır.
 */
function buildContext(state: GameState, season: number, only: number, onlyClub?: number | null): MarketContext {
  let part: FixtureMarket;
  if (heldFixtures !== null && heldFixtures.state === state && heldFixtures.season === season) {
    part = heldFixtures.part ??= fixtureMarket(state, season);
  } else part = fixtureMarket(state, season);
  const { played, total, leagueDays, allDays } = part;
  const heat = comparableHeat(state.transfers.heat, state.transfers.heatN);
  const stints = seasonStints(state, seasonStart(season), seasonStart(season + 1), only);
  if (only >= 0 && onlyClub !== undefined) {
    // Tek oyuncunun değerlemesi (`onlyClub`: oyuncunun kulübü, kulüpsüzse null) yalnız kendi kulübünün düzeyini ve emsal çarpanını okur: öbür kulüplerin hücreleri boş kalır
    // (dizinler kulüp kimliğidir; okunmayan hücre sonucu etkilemez).
    const club = onlyClub !== null ? state.clubs[onlyClub] : undefined;
    const clubHeat: number[][] = [];
    const level: number[] = [];
    if (club) {
      clubHeat[club.id] = clubHeatRow(state, club, heat);
      level[club.id] = clubLevelOf(state, club);
    }
    return { played, total, heat, leagueDays, allDays, stints, clubHeat, level, season, scarcity: scarcityOf(state), injSeason: state.transfers.injSeason, caShift: caShiftTable(state), leagueOf: leagueLookup(state) };
  }
  return {
    played, total, heat, leagueDays, allDays, stints, season,
    clubHeat: clubHeats(state, heat), level: clubLevels(state), leagueLevel: leagueLevels(state), scarcity: scarcityOf(state), injSeason: state.transfers.injSeason, caShift: caShiftTable(state), leagueOf: leagueLookup(state),
  };
}

// ---------------------------------------------------------------------------------------------
// V4.1 / P1c-3: para ölçeğinin dünya çapası

/**
 * Dünyanın kulüplü oyuncularının CA dağılımının `anchorKnots` binde-yüzdelik düğümlerindeki değeri (×100, tam sayı).
 * CA tam sayı olduğundan sayım dizisiyle (sıralamasız) bulunur; her CA değeri [CA − 0,5, CA + 0,5) aralığına düzgün
 * yayılmış sayılır (düğüm değeri sürekli, yığılmalı dağılımda basamak vermez).
 */
export function worldCaQuantiles(state: GameState): number[] {
  const counts: number[] = [];
  let total = 0;
  for (const p of state.players) {
    if (p.clubId === null) continue;
    const ca = Math.max(0, Math.round(p.ca));
    while (counts.length <= ca) counts.push(0);
    counts[ca] = counts[ca]! + 1;
    total++;
  }
  const out: number[] = [];
  if (total === 0) return VM.anchorKnots.map(() => 0);
  let ca = 0;
  let below = 0;
  for (const permille of VM.anchorKnots) {
    const rank = (total * permille) / 1000;
    while (ca < counts.length - 1 && below + counts[ca]! < rank) {
      below += counts[ca]!;
      ca++;
    }
    const n = counts[ca] ?? 0;
    const inside = n > 0 ? Math.min(1, Math.max(0, (rank - below) / n)) : 0;
    out.push(Math.round((ca - 0.5 + inside) * 100));
  }
  return out;
}

/**
 * Haftalık (`market.ts coolHeat`): dünyanın bugünkü CA dağılımı (`transfers.caQNow`) ve kariyerin başındaki dağılımı
 * (`transfers.caQBase`, ilk ölçümde yazılır; eski kayıtta o günün dağılımı başlangıç sayılır).
 */
export function updateCaAnchor(state: GameState): void {
  const t = state.transfers;
  const now = worldCaQuantiles(state);
  t.caQNow = now;
  t.caQBase ??= now;
  // Mevki kıtlığı dört haftada bir (gruplar bütün oyuncular için bir kez hesaplanır).
  if (t.scarcity === undefined || state.today % 28 < 7) t.scarcity = computeScarcity(state, now);
}

/**
 * Mevki kıtlığı (V8): her grubun nitelikli (CA ≥ dünya ortancası) oyuncu arzının kulüplerin kadro ihtiyacına (`GROUP_TARGET`) oranı;
 * ihtiyaç payı / arz payı, ihtiyaç ağırlıklı ortalamaya göre ln'de ortalanır (ortalama kıtlık 1), üssü `scarcityExp`, sınır `scarcityRange`.
 */
export function computeScarcity(state: GameState, quantiles: readonly number[]): number[] {
  const knot = VM.anchorKnots.indexOf(500);
  const median = (knot >= 0 ? quantiles[knot] ?? 0 : 0) / 100;
  const supply = new Array<number>(GROUP_COUNT).fill(0);
  let supplyAll = 0;
  for (const p of state.players) {
    if (p.clubId === null || p.ca < median) continue;
    supply[groupOf(p)]!++;
    supplyAll++;
  }
  let need = 0;
  for (const n of GROUP_TARGET) need += n;
  if (supplyAll === 0) return new Array<number>(GROUP_COUNT).fill(1000);
  const lns: number[] = [];
  let mean = 0;
  for (let g = 0; g < GROUP_COUNT; g++) {
    const ratio = (GROUP_TARGET[g]! / need) / Math.max(1e-6, Math.max(1, supply[g]!) / supplyAll);
    const x = ln(ratio);
    lns.push(x);
    mean += (GROUP_TARGET[g]! / need) * x;
  }
  return lns.map((x) => Math.round(1000 * clamp(exp(VM.scarcityExp * (x - mean)), VM.scarcityRange[0]!, VM.scarcityRange[1]!)));
}


let shiftMemo: { now: readonly number[]; base: readonly number[]; table: number[] } | null = null;

/**
 * Tam sayı CA (0..255) → değerlemeden düşülecek kayma (CA puanı ×100): CA'nın bugünkü dağılımdaki yeri, başlangıç
 * dağılımının aynı yerindeki CA'ya eşlenir; kayma = bugünkü CA − eşlenen CA, `anchorShare` ile çarpılır. Dağılımın
 * uçlarında (ilk ve son düğümün ötesi) en yakın düğümün kayması sabit sürer. Gelirler itibarla sınırlı ve sabitken
 * dünyanın yetenek dağılımı kaydığında (gençlerin gelişimi, yaşlanma eğrisi, kadro devri) değerler üstel büyür ya da
 * küçülürdü (30 sezonda ilk 100'ün değer ortancası 70 → 105 M; havuzlu dünyada bütün oyuncuların medyanı 10 sezonda
 * −%36): para ölçeği geliri izler, yetenek dağılımını değil. Çapa yoksa (kariyerin ilk haftası) kayma 0.
 */
export function caShiftTable(state: GameState): readonly number[] | undefined {
  const t = state.transfers;
  const now = t.caQNow;
  const base = t.caQBase;
  if (!now || !base || VM.anchorShare <= 0 || now.length !== base.length || now.length < 2) return undefined;
  if (shiftMemo !== null && shiftMemo.now === now && shiftMemo.base === base) return shiftMemo.table;
  const last = now.length - 1;
  const table: number[] = [];
  for (let ca = 0; ca <= 255; ca++) {
    const c = ca * 100;
    let mapped: number;
    if (c <= now[0]!) mapped = c - (now[0]! - base[0]!);
    else if (c >= now[last]!) mapped = c - (now[last]! - base[last]!);
    else {
      let k = 0;
      while (k < last - 1 && c > now[k + 1]!) k++;
      const width = now[k + 1]! - now[k]!;
      const f = width > 0 ? (c - now[k]!) / width : 1;
      mapped = base[k]! + f * (base[k + 1]! - base[k]!);
    }
    table.push(Math.round((c - mapped) * VM.anchorShare));
  }
  shiftMemo = { now, base, table };
  return table;
}

// ---------------------------------------------------------------------------------------------
// V4.1 (B4.2): emsal kapsamı lig → ülke → dünya

/**
 * Kapsamın (lig ya da ülke) mevki grubu çarpanı. Emsal sayısı `scopeMin`in altındaysa kapsam kullanılmaz, bir üst kapsamın
 * çarpanı döner; yeterliyse çarpan üst kapsama `scopeShrink` emsal ağırlığıyla çekilir (az emsalli lig üst kapsamdan
 * uzaklaşamaz, tek uç bedel ligi sürükleyemez).
 */
export function scopedHeat(own: number | undefined, count: number | undefined, parent: number): number {
  if (own === undefined || count === undefined || count < VM.scopeMin) return parent;
  return (count * own + VM.scopeShrink * parent) / (count + VM.scopeShrink);
}

/** Kulüp başına çözülmüş emsal çarpanları: lig kapsamı, yoksa ülke kapsamı, yoksa dünya (`heat`). */
function clubHeats(state: GameState, world: readonly number[]): number[][] {
  return state.clubs.map((club) => clubHeatRow(state, club, world));
}

/** Tek kulübün çözülmüş emsal çarpanları (mevki grubu sırasıyla). */
function clubHeatRow(state: GameState, club: GameState['clubs'][number], world: readonly number[]): number[] {
  const t = state.transfers;
  const G = GROUP_COUNT;
  const out: number[] = [];
  for (let g = 0; g < G; g++) {
    const nat = scopedHeat(t.heatNat?.[club.nation * G + g], t.heatNatN?.[club.nation * G + g], world[g]!);
    out.push(club.comp >= 0 ? scopedHeat(t.heatComp?.[club.comp * G + g], t.heatCompN?.[club.comp * G + g], nat) : nat);
  }
  return out;
}

/**
 * Bonservisin kapsam emsallerine katkısı (satıcının ligi ve ülkesi): `market.ts feedHeat` dünya çarpanını aynı oranla
 * iterken çağırır. `ratio`: kırpılmış bedel / (tahmin × olağan oran).
 */
export function feedScopedHeat(state: GameState, clubId: number, group: number, ratio: number): void {
  const club = state.clubs[clubId];
  if (!club) return;
  const t = state.transfers;
  const G = GROUP_COUNT;
  const push = (heat: number[], counts: number[], index: number) => {
    while (heat.length <= index) heat.push(1);
    while (counts.length <= index) counts.push(0);
    heat[index] = clamp(heat[index]! + E.heatAlpha * (ratio - heat[index]!), E.heatRange[0]!, E.heatRange[1]!);
    counts[index] = counts[index]! + 1;
  };
  push((t.heatNat ??= []), (t.heatNatN ??= []), club.nation * G + group);
  if (club.comp >= 0) push((t.heatComp ??= []), (t.heatCompN ??= []), club.comp * G + group);
}

/** Kapsam emsalleri de dünya çarpanı gibi haftada bir 1'e döner; sayılar aynı oranla söner. */
export function coolScopedHeat(state: GameState): void {
  const t = state.transfers;
  const cool = (heat: number[] | undefined, counts: number[] | undefined) => {
    if (heat) for (let i = 0; i < heat.length; i++) heat[i] = heat[i]! + E.heatBack * (1 - heat[i]!);
    if (counts) for (let i = 0; i < counts.length; i++) counts[i] = Math.round(counts[i]! * (1 - E.heatBack) * 1000) / 1000;
  };
  cool(t.heatNat, t.heatNatN);
  cool(t.heatComp, t.heatCompN);
}

// ---------------------------------------------------------------------------------------------
// V4.1: lig/kulüp düzeyi, milli takım, sakatlık geçmişi

/**
 * Lig/kulüp düzeyi: oynadığı kulübün beklenen yıllık gelirinden (kıta kupası yok). Aynı güçteki oyuncu küçük
 * pazarda daha az, büyük kulüpte biraz daha çok değer görür: exp(levelExp × ln(gelir / levelRef)), `levelRange`
 * içinde. Gelir yalnız itibar ve ülke zenginliğinden doğar (herkesin gördüğü bilgi).
 */
export function levelFactor(income: number): number {
  return clamp(exp(VM.levelExp * ln(Math.max(1, income) / VM.levelRef)), VM.levelRange[0]!, VM.levelRange[1]!);
}

function clubLevels(state: GameState): number[] {
  return state.clubs.map((club) => clubLevelOf(state, club));
}

/** Kulüp kimliğiyle kulübün ligindeki ortalama gelirin düzeyi (lig ayrışımı; ligi olmayan kulüpte kendi düzeyi). */
function leagueLevels(state: GameState): number[] {
  const mean = new Map<number, number>();
  for (const comp of state.comps) {
    let sum = 0;
    for (const id of comp.clubs) {
      const c = state.clubs[id];
      if (c) sum += annualIncome(c.rep, packNation(state, c.nation).wealth);
    }
    if (comp.clubs.length > 0) mean.set(comp.id, sum / comp.clubs.length);
  }
  return state.clubs.map((club) => {
    const m = mean.get(club.comp);
    return m === undefined ? clubLevelOf(state, club) : levelFactor(m);
  });
}

/** Mevki kıtlığı çarpanları (`transfers.scarcity`, ×1000); yoksa undefined (nötr). */
function scarcityOf(state: GameState): number[] | undefined {
  const sc = state.transfers.scarcity;
  return sc && sc.length === GROUP_COUNT ? sc.map((x) => x / 1000) : undefined;
}

function clubLevelOf(state: GameState, club: GameState['clubs'][number]): number {
  return levelFactor(annualIncome(club.rep, packNation(state, club.nation).wealth));
}

const LM = VM.leagueMarket;

/**
 * Ligin piyasa payı (ln): aynı yaş, mevki ve güçteki oyuncunun piyasada o ligde gördüğü değerin formüle oranı. Binlerce gerçek
 * değerden ülke ve kademe başına ölçülmüştür (`valueModel.leagueMarket`); ölçümü olmayan hafif ülkede `light`, öbürlerinde 1.
 * `levelled`: güçler düzey adımından geçmiş (`player/levelStep.ts`); aynı oyuncu başka güçte olduğundan pay da onların tablosundan okunur.
 */
export function leagueMarketLn(code: string, tier: number, light: boolean, levelled = false): number {
  const T = levelled ? LM.levelled : LM;
  const row = (T.table as Record<string, readonly number[] | undefined>)[code];
  return ln(row ? row[Math.min(row.length, Math.max(1, tier)) - 1]! : light ? T.light : 1);
}

/** Kariyerin güçleri düzey adımından geçmiş mi (`transfers.leagues` 2)? */
function levelledWorld(state: GameState): boolean {
  return state.transfers.leagues === 2;
}

/** Kulüp → lig piyasa payı (ln); pay yalnız `transfers.leagues` işaretli (bu sürümle başlamış) kariyerde uygulanır. */
function leagueLookup(state: GameState): ((club: number | string) => number | undefined) | undefined {
  if (state.transfers.leagues !== 1 && !levelledWorld(state)) return undefined;
  const clubs = new Map<number, number>();
  const named = new Map<string, number | undefined>();
  return (id) => {
    if (typeof id === 'string') {
      if (!named.has(id)) named.set(id, namedLeague(state, id));
      return named.get(id);
    }
    const c = state.clubs[id];
    if (!c) return undefined;
    let v = clubs.get(id);
    if (v === undefined) clubs.set(id, (v = clubShare(state, c)));
    return v;
  };
}

/**
 * Kulübün bugünkü lig payı (ln). Küme değiştiren kulübün oyuncularının değeri bir günde yeni kümenin düzeyine sıçramaz (payı alt
 * kümede daha yüksek olan ülkede düşen kulübün oyuncuları bir günde pahalanırdı): pay, kulübün geçtiği kümelerden (`history`)
 * transferdeki hızla (`leagueMarket.settle`) yeni kümeninkine yaklaşır. Küme değiştirmemiş kulüpte kümesinin payıdır.
 */
function clubShare(state: GameState, club: GameState['clubs'][number]): number {
  const nation = packNation(state, club.nation);
  const levelled = levelledWorld(state);
  const at = (comp: number) => leagueMarketLn(nation.code, state.comps[comp]?.tier ?? 1, nation.leagues.length === 0, levelled);
  let now: number | undefined;
  for (const line of club.history) {
    if (line.season >= state.season) break; // süren sezon aşağıda gün gün sayılır
    const here = at(line.comp);
    now = now === undefined ? here : settled(now, here, 365);
  }
  const home = at(club.comp);
  return now === undefined ? home : settled(now, home, state.today - seasonStart(state.season));
}

/** Yüklü dünyanın dışındaki kulübün (kiralığın sahibi) lig payı: kulüp pakette adıyla aranır, bulunmazsa undefined. */
function namedLeague(state: GameState, name: string): number | undefined {
  for (const nation of packOf(state).nations) {
    for (let i = 0; i < nation.leagues.length; i++) {
      if (nation.leagues[i]!.teams?.some((t) => t.name === name)) return leagueMarketLn(nation.code, i + 1, false, levelledWorld(state));
    }
    if (nation.light?.teams.some((t) => t.name === name)) return leagueMarketLn(nation.code, 1, true, levelledWorld(state));
  }
  return undefined;
}

/**
 * Oyuncunun taşıdığı lig piyasa payı: hiç kulüp değiştirmemiş oyuncuda kulübünün liginin payı. Transfer olan oyuncunun değeri bir
 * günde yeni ligin düzeyine sıçramaz: eski payı, yeni kulüpte geçen süreyle (`leagueMarket.settle`, yıllık hız) yeni lige yaklaşır.
 * Kiralık oyuncu sahibinin ligindedir. `club`: değerleme günündeki kulübü (serbest oyuncuda null: son payını korur). Kariyere serbest başlayan
 * oyuncunun ligi yoktur (pay 1); ilk kulübünün ligine o da yavaş yaklaşır.
 */
function leagueShare(player: Player, club: number | null, today: Day, ctx: MarketContext): number {
  const of = ctx.leagueOf;
  if (of === undefined) return 1;
  const at = (id: number | null): number | undefined => (id === null || id < 0 ? undefined : of(id));
  const loan = player.loan;
  const home = loan === null ? at(club) : loan.from >= 0 ? at(loan.from) : (loan.owner === null ? undefined : of(loan.owner)) ?? at(club);
  let now: number | undefined;
  let day = 0;
  for (const d of player.deals) {
    if (d.day > today || d.kind === 'loan' || d.kind === 'loanEnd') continue;
    const from = at(d.from);
    now = now === undefined ? (from ?? (d.kind === 'free' ? 0 : at(d.to))) : settled(now, from, d.day - day);
    day = d.day;
  }
  const v = now === undefined ? home : settled(now, home, today - day);
  return v === undefined ? 1 : exp(v);
}

function settled(now: number, target: number | undefined, days: number): number {
  if (target === undefined || target === now) return now;
  return target + (now - target) * exp((-LM.settle * Math.max(0, days)) / 365);
}

/**
 * Oyuncunun kendi piyasa payı (`Player.worth`): kariyer başındaki gerçek değerinin formüle oranı. Kendiliğinden silinmez; oyuncu o
 * günkü gücünün üstüne çıktıkça payı azalır (`worthFade` CA puanında biter): gelişen oyuncunun değerini artık gelişimi belirler.
 */
function ownShare(player: Player): number {
  const w = player.worth;
  if (!w) return 1;
  const keep = clamp(1 - Math.max(0, player.ca - w[1]!) / VM.worthFade, 0, 1);
  return keep <= 0 ? 1 : exp((w[0]! * keep) / 1000);
}

/** Tek kulüplü düzey bağlamı (dünya kurulurken: kulübün oyuncularının ilk değeri). */
export function levelContext(clubId: number, income: number): MarketContext {
  const level: number[] = [];
  level[clubId] = levelFactor(income);
  return { ...NEUTRAL, level };
}

/** Milli takım: maç sayısıyla (`intlCaps` maçta tam) `intlMax` kadar prim. Herkesin gördüğü bilgi. */
export function intlFactor(player: Player): number {
  // Milli maç sayısı tutulmayan oyuncu (eski kayıtta altyapıdan gelen) 0 sayılır.
  const caps = Number.isFinite(player.caps) ? player.caps : 0;
  return 1 + VM.intlMax * Math.min(1, Math.max(0, caps) / VM.intlCaps);
}

/**
 * Sakatlık geçmişi (oyuncu başına `inj`): son `injSeasons` sezonda olağan yükün (sezon başına `injFreeDays` gün,
 * `injFree` sakatlık) üstünde kaybedilen gün ve sakatlık sayısı değeri düşürür, en çok `injMax`. Hastalık sayılmaz;
 * gizli sakatlık yatkınlığı okunmaz (yalnız yaşanmış, herkesin gördüğü sakatlıklar). `base`: kaydın bağlı olduğu sezon
 * (`transfers.injSeason`; hücre i, `base − i` sezonunundur).
 */
export function injuryHistoryFactor(player: Player, season: number, base = season): number {
  const log = player.inj;
  if (!log || log.length === 0) return 1;
  let count = 0;
  let days = 0;
  for (let i = 0; i < log.length; i++) {
    if (base - i <= season - VM.injSeasons || base - i > season) continue;
    count += Math.floor(log[i]! / INJ_UNIT);
    days += log[i]! % INJ_UNIT;
  }
  // Olağan sakatlık yükü (sezon başına `injFreeDays` gün, `injFree` sakatlık) düşmez: yalnız fazlası değeri keser.
  const cut = VM.injDays * (Math.max(0, days - VM.injFreeDays * VM.injSeasons) / 365) + VM.injCount * Math.max(0, count - VM.injFree * VM.injSeasons);
  return 1 - Math.min(VM.injMax, cut);
}

/** Sakatlık kaydında sezon hücresi: sakatlık sayısı × INJ_UNIT + kaybedilen gün (sezonda en çok INJ_UNIT − 1 gün). */
const INJ_UNIT = 1000;

/**
 * Sakatlık kayıtlarını dünyanın sezonuna kaydırır: kayıtlar `transfers.injSeason` sezonuna bağlıdır (hücre 0 o sezonun);
 * sezon ilerlediyse her kayda boş hücre eklenir, pencere dışı ve sondaki boş hücreler atılır, boş kayıt silinir.
 * Sezon devrinde (`markValues`) ve sakatlık yazılmadan önce çağrılır; sezon aynıysa iş yapmaz.
 */
export function shiftInjuries(state: GameState): void {
  const t = state.transfers;
  const from = t.injSeason ?? state.season;
  t.injSeason = state.season;
  const gap = state.season - from;
  if (gap <= 0) return;
  for (const p of state.players) {
    const log = p.inj;
    if (!log) continue;
    for (let i = 0; i < gap && i < VM.injSeasons; i++) log.unshift(0);
    if (log.length > VM.injSeasons) log.length = VM.injSeasons;
    while (log.length > 0 && log[log.length - 1] === 0) log.length--;
    // `delete` nesneyi sözlük kipine düşürür (her erişim yavaşlar); boş kayıt `undefined` olarak bırakılır (kayıt ve özet
    // `undefined` alanları atladığından yokluğuyla aynıdır).
    if (log.length === 0) p.inj = undefined;
  }
}

/**
 * Oyuncuya `until` gününe kadar sakatlık verilmeden ÖNCE çağrılır: süren (hastalık olmayan) sakatlık uzuyorsa yalnız
 * uzayan gün, yoksa yeni sakatlık olarak geçmişe yazılır. Hastalık (`ILLNESS`) yazılmaz.
 */
export function recordInjury(state: GameState, player: Player, kind: number, until: Day): void {
  if (kind === ILLNESS) return;
  shiftInjuries(state);
  const cur = player.injury;
  const ongoing = cur !== null && cur.until > state.today && cur.kind !== ILLNESS;
  if (ongoing) noteInjury(player, until - cur.until, false);
  else noteInjury(player, until - state.today, true);
}

/**
 * Yeni sakatlığı oyuncunun bu sezonki hücresine yazar (kayıt `shiftInjuries` ile bu sezona kaydırılmış olmalı): `days`
 * kaybedilecek gün (süren sakatlık uzadıysa yalnız fark). `fresh` yeni sakatlıksa sayaç artar. Hücre = sayı × 1000 + gün.
 */
export function noteInjury(player: Player, days: number, fresh: boolean): void {
  if (days <= 0 && !fresh) return;
  const log = (player.inj ??= [0]);
  if (log.length === 0) log.push(0);
  const cell = log[0]!;
  const d = Math.min(INJ_UNIT - 1, (cell % INJ_UNIT) + Math.max(0, Math.round(days)));
  log[0] = (Math.floor(cell / INJ_UNIT) + (fresh ? 1 : 0)) * INJ_UNIT + d;
}

/**
 * `fn` süresince bağlamın fikstür kısmı her `marketContext` çağrısında baştan taranmaz. Yalnızca maç oynatmayan
 * işler için (ör. günün transferleri): oynanan maçlar ve lig tabloları değişmez; transfer geçmişi (dönemler) ve emsal
 * çarpanı ise her çağrıda güncel okunur, bu yüzden sonuç her çağrıda baştan kurulanla aynıdır.
 */
export function withHeldFixtures<T>(state: GameState, fn: () => T): T {
  const prev = heldFixtures;
  heldFixtures = { state, season: state.season, part: null };
  try {
    return fn();
  } finally {
    heldFixtures = prev;
  }
}

/**
 * Değerlemeye giren emsal çarpanı (V4): mevki grubunun çarpanı, o gruptaki emsal sayısı azsa geniş gruba, yani bütün
 * mevkilerin uzun dönem düzeyine (nötr çarpan 1; çarpanlar zamanla oraya döner) yaklaşır: `pricing.heatShrink`
 * emsalde yarı yarıya. Böylece birkaç uç bedel bir mevkiyi sürükleyemez, başka mevkiye de taşmaz. Emsal sayısı
 * bilinmiyorsa (eski kayıt) grubun çarpanı olduğu gibi kullanılır.
 */
export function comparableHeat(heat: readonly number[], counts: readonly number[] | undefined): number[] {
  if (!counts || counts.length !== heat.length) return [...heat];
  return heat.map((h, g) => (counts[g]! * h + PR.heatShrink) / (counts[g]! + PR.heatShrink));
}

/**
 * Görünen sakatlık geçmişinin çarpanı: süren sakatlığın kalan günü ve yakın zamandaki dönüş. Herkesin gördüğü bilgidir;
 * gizli sakatlık yatkınlığı (HIDDEN) okunmaz.
 */
export function injuryFactor(player: Player, today: Day, base?: number): number {
  const season = seasonOf(today);
  let factor = injuryHistoryFactor(player, season, base ?? season);
  if (player.injury && player.injury.until > today) factor *= 1 - PR.injuryMax * Math.min(1, (player.injury.until - today) / PR.injuryDays);
  else if (player.back > 0 && today - player.back < PR.injuryBack) factor *= 1 - PR.injuryBackCut;
  return factor;
}

/** Sezonun kulüp değişikliklerinden oyuncu başına dönemler (transfer geçmişi sezon başında boşalır). */
function seasonStints(state: GameState, start: Day, end: Day, only = -1): Map<number, Stint[]> {
  const out = new Map<number, Stint[]>();
  for (const t of state.transfers.history) {
    if ((only >= 0 && t.player !== only) || t.day < start || t.day >= end || t.from === t.to) continue;
    let list = out.get(t.player);
    if (!list) {
      list = [{ club: t.from, from: start }];
      out.set(t.player, list);
    }
    list.push({ club: t.to, from: t.day });
  }
  return out;
}

/** Sıralı günler içinde [from, to) aralığına düşenlerin sayısı. */
function countBetween(days: readonly Day[], from: Day, to: Day): number {
  // Günler artan sıralıdır (`fixtureMarket`): [from, to) sayısı iki ikili aramanın farkıdır.
  return firstAtLeast(days, to) - firstAtLeast(days, from);
}

/** Artan sıralı dizide `x`e eşit ya da büyük ilk elemanın dizini (yoksa dizi uzunluğu). */
function firstAtLeast(days: readonly Day[], x: Day): number {
  let lo = 0;
  let hi = days.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (days[mid]! < x) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

let availLeague = 0;
let availAll = 0;

/** `availability` hesabı, çıktıyı nesne kurmadan `availLeague` / `availAll` değişkenlerine yazar; bağlamda gün bilgisi yoksa false. */
function availabilityRaw(player: Player, ctx: MarketContext): boolean {
  const leagueDays = ctx.leagueDays;
  const allDays = ctx.allDays;
  if (!leagueDays || !allDays) return false;
  const known = ctx.stints?.get(player.id);
  let league = 0;
  let all = 0;
  if (known === undefined) {
    // Bütün sezon bugünkü kulüpte: [-∞, ∞) aralığındaki gün sayısı dizinin uzunluğudur.
    const club = player.clubId;
    if (club !== null) {
      league = leagueDays[club]?.length ?? 0;
      all = allDays[club]?.length ?? 0;
    }
  } else {
    for (let i = 0; i < known.length; i++) {
      const st = known[i]!;
      if (st.club === null) continue;
      const to = i + 1 < known.length ? known[i + 1]!.from : Infinity;
      league += countBetween(leagueDays[st.club] ?? [], st.from, to);
      all += countBetween(allDays[st.club] ?? [], st.from, to);
    }
  }
  availLeague = league;
  availAll = all;
  return true;
}

/**
 * Oyuncunun bu sezon oynayabileceği maç sayısı: forma giydiği ya da kadrosunda bulunduğu kulüplerin, o kulüpte
 * bulunduğu günlerde oynadığı lig maçları ve (kupalar dahil) bütün maçları. Bağlamda gün bilgisi yoksa null.
 */
export function availability(player: Player, ctx: MarketContext): { league: number; all: number } | null {
  return availabilityRaw(player, ctx) ? { league: availLeague, all: availAll } : null;
}

/** Bu sezon lig maçlarında oynanan dakika (hangi kulüpte olursa olsun); satır ayrımı yoksa (eski veri) sezon toplamı. */
function leagueMinutes(player: Player): number {
  if (player.lines.length === 0) return player.stats.mins;
  let mins = 0;
  for (const line of player.lines) if (line.scope === SCOPE_LEAGUE) mins += line.stats.mins;
  return mins;
}

const AC = VM.ageCurve;
const CF = VM.confidence;

/** Yaş (yıl, kesirli): eğriler doğum gününde basamak vermesin diye gün gün ilerler. */
function ageYears(birth: Day, today: Day): number {
  return (today - birth) / 365.25;
}

/**
 * Mevki grubunun yaş eğrisi (V8): `start` yaşında 1, sonra `shape` basamaklarıyla (aralarında doğrusal) düşer. YALNIZ düşüşü
 * taşır; gençlik beklentisi burada değil algılanan potansiyeldedir (yaş iki kez sayılmaz).
 */
export function ageCurve(age: number, group: number): number {
  const i = age - AC.start[group]!;
  if (i <= 0) return 1;
  const shape = AC.shape;
  const last = shape.length - 1;
  if (i >= last) return shape[last]!;
  const k = Math.floor(i);
  return shape[k]! + (shape[k + 1]! - shape[k]!) * (i - k);
}

/** Yaşa göre piyasanın biçtiği gelişme beklentisi (yetenek puanı). */
export function promiseAt(age: number): number {
  const index = Math.max(0, age - 16);
  return index < E.promiseByAge.length ? E.promiseByAge[index]! : 0;
}

/** `promiseAt`ın kesirli yaşta doğrusal hâli (düğümler yaşın ortasında: tam sayı yaşın tamamı eski basamakla aynı ortalamayı verir). */
function promiseSmooth(age: number): number {
  const t = age - 16.5;
  const table = E.promiseByAge;
  if (t <= 0) return table[0]!;
  const k = Math.floor(t);
  if (k >= table.length) return 0;
  const hi = k + 1 < table.length ? table[k + 1]! : 0;
  return table[k]! + (hi - table[k]!) * (t - k);
}

/** Gençlik kanalının ağırlığı: ≤ youthFrom → 1, ≥ youthTo → 0, arası doğrusal. Aynı kanıt (süre) iki kanala birden girmez. */
export function youthShare(age: number): number {
  if (age <= VM.youthFrom) return 1;
  if (age >= VM.youthTo) return 0;
  return (VM.youthTo - age) / (VM.youthTo - VM.youthFrom);
}

interface Track {
  /** Gözlenen süre payı 0..1 (bu sezon + son üç sezonun doğrulanmış kaydı, güvenle ağırlıklı); hiç veri yoksa null (SIFIR DEĞİL). */
  share: number | null;
  /** Bütün yarışmalarda süre payı (bu sezon ve geçen sezon); yeterli veri yoksa null. */
  allShare: number | null;
  /** Performans çarpanındaki sapma (ör. +0,12). */
  perf: number;
  /** Süre kaydının güveni 0..1 (`dakikaGuveni`): kaç sezonun kaydı var, ne kadar yeni, dakika mı yalnız maç sayısı mı. */
  conf: number;
}

let lmAll = 0;
let lmRated = 0;
let lmSum = 0;

/** Geçen sezonun ligdeki ve bütün yarışmalardaki dakikası; satır dakikası bilinmiyorsa (v16 öncesi) maç × 90 × `appsMins` (`lmEst`). */
function lastMinutes(player: Player, season: number): void {
  let all = 0;
  let rated = 0;
  let sum = 0;
  for (const h of player.history) {
    if (h.season !== season) continue;
    const mins = h.mins >= 0 ? h.mins : h.apps * 90 * CF.appsMins;
    all += mins;
    if (h.avg > 0) {
      sum += h.avg * h.apps;
      rated += h.apps;
    }
  }
  lmAll = all;
  lmRated = rated;
  lmSum = sum;
}

/** Bir sezonun lig payı kanıtı (`priorSeason` çıktısı). */
let psShare = 0;
let psQ = 0;

/**
 * `season` sezonunun süre kanıtı: oyun içi geçmiş satırları, yoksa oyun öncesi paket kaydı (`Player.rec`). Satır yoksa sezon
 * BİLİNMİYOR sayılır (false döner; sıfır dakika değildir). Dönüş true ise `psShare` (0..1) ve `psQ` (1 dakika biliniyor,
 * `confidence.apps` yalnız maç sayısı biliniyor) yazılır. `games`: o sezon oynanabilecek lig maçı (≤ 0 ise `refGames`).
 */
function priorSeason(player: Player, season: number, games: number): boolean {
  const avail = (games > 0 ? games : CF.refGames) * 90;
  let rows = 0;
  let mins = 0;
  let apps = 0;
  let exact = true;
  for (const h of player.history) {
    if (h.season !== season || !(h.scope === SCOPE_LEAGUE || h.scope < 0)) continue;
    rows++;
    apps += h.apps;
    if (h.mins >= 0) mins += h.mins;
    else exact = false;
  }
  if (rows === 0) {
    const rec = player.rec;
    if (!rec) return false;
    let hit = -1;
    for (let i = 0; i + 2 < rec.length; i += 3) {
      if (rec[i] === season) {
        hit = i;
        break;
      }
    }
    if (hit < 0) return false;
    mins = rec[hit + 1]!;
    apps = rec[hit + 2]!;
    exact = mins >= 0;
    if (!exact && apps < 0) return false;
  }
  if (exact) {
    psShare = clamp(mins / avail, 0, 1);
    psQ = 1;
  } else {
    psShare = clamp((apps * 90 * CF.appsMins) / avail, 0, 1);
    psQ = CF.apps;
  }
  return true;
}

/**
 * Oyuncunun süre payı, güveni ve performansı: bu sezon ile son üç sezon, sezonun ilerleyişine göre harmanlanır. Pay, aynı yarışma
 * ve aynı dönem üzerinden hesaplanır (kupa dakikası lig payını şişirmez). Kaydı olmayan sezon BİLİNMİYOR sayılır: sıfır dakika
 * sayılmaz, yalnız güveni düşürür (`conf`); değer güvensiz payı kadro ortalamasına çeker (bkz. `valueFactors`).
 * `season`: değerleme gününün sezonu (verilmezse son saklanan sezondan çıkarılır).
 */
export function trackRecord(player: Player, ctx: MarketContext = NEUTRAL, season = -1): Track {
  const out: Track = { share: null, allShare: null, perf: 0, conf: 0 };
  trackInto(player, ctx, out, season);
  return out;
}

/** `trackRecord`un hesabı; sonucu verilen nesneye yazar (haftalık değerlemede nesne kurulmaz). */
function trackInto(player: Player, ctx: MarketContext, out: Track, seasonIn = -1): void {
  const club = player.clubId;
  const clubPlayed = club === null ? 0 : ctx.played[club] ?? 0;
  const total = club === null ? 0 : ctx.total[club] ?? 0;
  const progress = total > 0 ? clamp(clubPlayed / total, 0, 1) : 0;
  const hasAvail = availabilityRaw(player, ctx);
  const leagueGames = hasAvail ? availLeague : clubPlayed;
  const allGames = hasAvail ? availAll : clubPlayed;
  const s = player.stats;
  const leagueMins = leagueMinutes(player);
  const cur = leagueGames > 0 ? clamp(leagueMins / (leagueGames * 90), 0, 1) : 0;
  const curAll = allGames > 0 ? clamp(s.mins / (allGames * 90), 0, 1) : 0;
  // Geçen sezon: saklanan payda varsa o sezonun gerçek dakikasıyla; yoksa (eski kayıt) son geçmiş sezonu ve ligin
  // maç sayısıyla tahmin edilir.
  let lastSeason = -1;
  let lastLeagueGames = 0;
  let lastAllGames = 0;
  const known = player.seasonAvail;
  if (known) {
    if (known.league > 0 || known.all > 0) {
      lastSeason = known.season;
      lastLeagueGames = known.league;
      lastAllGames = known.all;
    }
  } else {
    for (const h of player.history) if (h.season > lastSeason) lastSeason = h.season;
    lastLeagueGames = Math.max(1, total > 0 ? total : 34);
    lastAllGames = lastLeagueGames;
  }
  if (lastSeason >= 0) lastMinutes(player, lastSeason);
  else {
    lmAll = 0;
    lmRated = 0;
    lmSum = 0;
  }
  if (known && lastSeason >= 0) {
    lmRated = known.rated;
    lmSum = known.ratingSum;
  }
  // Sezon: verilmediyse son bilinen sezonun ertesi.
  let season = seasonIn >= 0 ? seasonIn : ctx.season ?? -1;
  if (season < 0) {
    if (lastSeason >= 0) season = lastSeason + 1;
    else if (known) season = known.season + 1;
    else if (player.rec && player.rec.length > 0) season = player.rec[0]! + 1;
  }
  // Son üç sezonun kanıtı (bu sezon kısmen): her sezonun ağırlığı ve güvene katkısı sezonun ilerleyişiyle kayar (sezon devrinde
  // pay sıçramaz): j = 0 bu sezon, j ≥ 1 önceki sezonlar; ağırlık(j) = (1 − p)·W[j] + p·W[j + 1], W[0..2] = `weights`, ötesi 0.
  // Kaydı olmayan sezon BİLİNMİYOR sayılır (ağırlığı ve güveni yok); sıfır dakika yalnız kayıtlı sıfırdır.
  let priorW = 0;
  let priorS = 0;
  let missing = 1;
  const curKnown = leagueGames >= E.minMatches;
  for (let j = 0; j <= CF.seasons; j++) {
    let q = 0;
    let sh = 0;
    if (j === 0) {
      if (curKnown) {
        q = 1;
        sh = cur;
      }
    } else if (season >= 0) {
      const sk = season - j;
      // Payda: geçen sezonun saklanan oynanabilir maç sayısı; eski sezonlarda sabit referans (bugünkü kulübe bağlı olmasın: devirde pay sıçramaz).
      const games = sk === lastSeason && known && lastLeagueGames > 0 ? lastLeagueGames : 0;
      let ok = priorSeason(player, sk, games);
      if (!ok && sk === lastSeason && known && known.season === sk && (known.league > 0 || known.all > 0)) {
        // Oynayabileceği maçı olan geçen sezonda satırı olmayan oyuncu gerçekten oynamamıştır (kayıtlı sıfır).
        psShare = 0;
        psQ = 1;
        ok = true;
      }
      if (ok) {
        q = psQ;
        sh = psShare;
      }
    }
    if (q <= 0) continue;
    const w = ((1 - progress) * (j >= 1 ? CF.weights[j - 1]! : 0) + progress * (j < CF.seasons ? CF.weights[j]! : 0)) * q;
    // Bu sezonun güveni yarı sezonda dolar (20 maçlık ölçüm güvenilirdir); sezon sonunda geçen sezonun katkısına eşittir.
    const c = j === 0 ? CF.season[0]! * Math.min(1, 2 * progress) : (1 - progress) * CF.season[j - 1]! + progress * (j < CF.seasons ? CF.season[j]! : 0);
    priorW += w;
    priorS += w * sh;
    missing *= 1 - c * q;
  }
  const conf = 1 - missing;
  const share: number | null = priorW > 0 ? priorS / priorW : null;
  let allShare: number | null;
  if (lastSeason < 0) allShare = allGames >= E.minMatches ? curAll : null;
  else {
    const lastAll = lastAllGames > 0 ? clamp(lmAll / (lastAllGames * 90), 0, 1) : curAll;
    const any = leagueGames >= E.minMatches || lmAll > 0 || s.mins > 0 || (known !== null && lastLeagueGames >= E.minMatches);
    allShare = any ? curAll * progress + lastAll * (1 - progress) : null;
  }
  const n1 = s.rated;
  const n2 = lmRated * (1 - progress);
  let perf = 0;
  if (n1 + n2 > 0) {
    const avg = (s.ratingSum + (lmRated > 0 ? (lmSum / lmRated) * n2 : 0)) / (n1 + n2);
    perf = clamp((avg - E.perfMid) * E.perfScale * Math.min(1, (n1 + n2) / E.perfGames), E.perfRange[0]!, E.perfRange[1]!);
  }
  out.share = conf > 0 ? share : null;
  out.allShare = allShare;
  out.perf = perf;
  out.conf = conf;
}

/** Sezon devrinde saklanan payda: oyuncunun biten sezonda oynayabileceği lig ve bütün maç sayısı. */
export function seasonAvailOf(player: Player, ended: MarketContext, season: number): SeasonAvail | null {
  const avail = availability(player, ended);
  const s = player.stats;
  return avail ? { season, league: avail.league, all: avail.all, rated: s.rated, ratingSum: s.ratingSum } : null;
}

/** Sözleşmenin kalan süresine göre çarpan: iki yıl ve üstü tam değer, bitime doğru kademesiz düşer. */
export function contractFactor(daysLeft: number): number {
  if (daysLeft >= E.contractFull) return 1;
  const gone = 1 - Math.max(0, daysLeft) / E.contractFull;
  return 1 - (1 - E.contractFloor) * pow(gone, E.contractCurve);
}

/** Gelişme beklentisinin yetenek tavanına göre kalan payı: 0..1 (bkz. economy.promiseRoom). */
export function promiseRoom(ca: number): number {
  const [low, high] = E.promiseRoom;
  return clamp((high! - ca) / (high! - low!), 0, 1);
}

/** Pazarın derinliği: en zengin kulübün yıllık gelirinin `valueDepth` payı (bkz. economy.valueDepth). */
export function marketDepth(): number {
  return E.valueDepth * annualIncome(10000, 1);
}

/** Gözlenen CA gelişim hızının yaşa göre beklenenden sapması (−1,5..1,5; kayıt yoksa 0 = nötr). Gizli potansiyeli OKUMAZ. */
function growthEvidence(player: Player, age: number, group: number): number {
  const log = player.caLog;
  if (!log || log.length < 2) return 0;
  let sum = 0;
  let n = 0;
  for (let k = 0; k + 1 < log.length && k < 2; k++) {
    const observed = log[k]! - log[k + 1]!;
    const a = age - (k + 1) - VM.promiseShift[group]!;
    const expected = promiseSmooth(a) - promiseSmooth(a + 1);
    sum += clamp((observed - expected) / VM.growthSigma, -1.5, 1.5);
    n++;
  }
  // Tek sezonluk kayıt gürültülüdür: yarım güvenle.
  return (sum / n) * (n >= 2 ? 1 : 0.5);
}

/** Süre payı, kanalın nötr değerine güvenle çekilir (veri yoksa nötr). */
function shrunkShare(track: Track, mid: number): number {
  return track.share === null ? mid : track.conf * track.share + (1 - track.conf) * mid;
}

/**
 * Algılanan gelişme (CA puanı): yaşın biçtiği beklenti × herkesin gördüğü kanıt (süre payı ve güveni, gözlenen gelişim hızı).
 * Gizli potansiyel (PA) OKUNMAZ. Kanıt gençlik kanalı (`youthShare`) kadar etkilidir; gelişme beklentisi yetenek tavanına
 * yaklaştıkça daralır. Yaş tam yıl olarak (yıl ortası) verilir: beklenti tablosu yıllıktır, herkes oyuncuyu "23 yaşında" görür.
 */
function perceivedGrowth(player: Player, age: number, group: number, track: Track, evidence = 1): number {
  const base = promiseSmooth(age - VM.promiseShift[group]!) * promiseRoom(player.ca);
  if (base <= 0) return 0;
  const youth = youthShare(age);
  if (youth <= 0) return base;
  const m = 1 + evidence * ((shrunkShare(track, E.promiseMid) - E.promiseMid) * E.promiseSlope + VM.growthWeight * growthEvidence(player, age, group));
  return base * (1 + youth * (clamp(m, VM.evidence[0]!, VM.evidence[1]!) - 1));
}

/** Süre etkeni: gençlikte süre potansiyel kanalına girer (burada yok), yetişkinde doğrudan değer etkenidir. */
function minutesFactor(track: Track, age: number): number {
  const direct = 1 - youthShare(age);
  if (direct <= 0) return 1;
  return 1 + E.minutes * (shrunkShare(track, E.minutesMid) - E.minutesMid) * direct;
}

/** Lig düzeyine göre performansın ağırlığı: düşük düzeyli ligde yüksek puan tam sayılmaz (düşük puan olduğu gibi kalır). */
function leaguePerf(perf: number, level: number): number {
  if (perf <= 0) return perf;
  const [lo, hi] = VM.levelRange;
  const w = VM.leagueWeight[0]! + (VM.leagueWeight[1]! - VM.leagueWeight[0]!) * clamp((level - lo!) / (hi! - lo!), 0, 1);
  return perf * w;
}

/** Form etkeni: sezon performansı (lig düzeyine göre) × son maçların sezon ortalamasından sapması (aynı puan ikinci kez sayılmaz: sapma). */
function formFactor(player: Player, track: Track, level: number): number {
  let f = 1 + leaguePerf(track.perf, level);
  const recent = player.form;
  if (recent.length >= VM.formRecentMin) {
    let sum = 0;
    for (let i = 0; i < recent.length; i++) sum += recent[i]!;
    const s = player.stats;
    const season = s.rated > 0 ? s.ratingSum / s.rated : E.perfMid;
    f *= 1 + clamp((sum / recent.length - season) * VM.formRecentScale, -VM.formRecentMax, VM.formRecentMax);
  }
  return f;
}

/**
 * Değerin etkenleri (V8): değer bu çarpanların çarpımının pazar derinliğine doymuş hâlidir. Sıra `VALUE_PARTS` ile aynıdır (arayüz
 * açıklaması); ayrıntılı ayrıştırma `valueBreakdown`:
 * - gelişim = taban (CA → değer) × algılanan potansiyel × yaş-mevki eğrisi × yeniden satış ufku × mevki;
 * - form: maç puanı sapması (lig düzeyine göre) ve son maçlar; süre: doğrudan etken (gençte potansiyel kanalında);
 * - sözleşme, sakatlık (süreklilik dahil), düzey (lig ve kulüp itibarı), milli (oyuncu itibarı);
 * - pazar: talep (emsal çarpanı), mevki kıtlığı ve doyum.
 * Gizli potansiyel ve kişilik hiçbir etkene girmez.
 */
export const VALUE_PARTS = ['development', 'form', 'minutes', 'contract', 'injury', 'level', 'intl', 'market'] as const;
export type ValuePart = (typeof VALUE_PARTS)[number];

interface Factors {
  base: number;
  potential: number;
  age: number;
  resale: number;
  group: number;
  form: number;
  minutes: number;
  contract: number;
  injury: number;
  level: number;
  /** Ligin piyasa payı ve oyuncunun kendi payı (`leagueShare`, `ownShare`). */
  market: number;
  own: number;
  intl: number;
  heat: number;
  scarcity: number;
  conf: number;
  growth: number;
}

const factorsOut: Factors = {
  base: 0, potential: 1, age: 1, resale: 1, group: 1, form: 1, minutes: 1, contract: 1, injury: 1, level: 1, market: 1, own: 1, intl: 1, heat: 1, scarcity: 1, conf: 0, growth: 0,
};
const trackScratch: Track = { share: null, allShare: null, perf: 0, conf: 0 };

function valueFactors(player: Player, today: Day, ctx: MarketContext, evidence = 1): Factors {
  const age = ageYears(player.birth, today);
  const group = groupOf(player);
  const track = trackScratch;
  trackInto(player, ctx, track, seasonOf(today));
  const club = player.clubId;
  const f = factorsOut;
  const level = club !== null ? ctx.level?.[club] ?? 1 : 1;
  const growth = perceivedGrowth(player, Math.floor(age) + 0.5, group, track, evidence);
  f.growth = growth;
  f.conf = track.conf;
  f.base = B.valueBase * exp(B.valueGrowth * (player.ca - anchorShift(ctx, player) - 100));
  f.potential = growth > 0 ? exp(B.valueGrowth * growth * (ctx.leagueOf ? LM.promise : 1)) : 1;
  const now = ageCurve(age, group);
  const later = ageCurve(age + VM.resaleYears, group);
  f.age = now;
  f.resale = later < now ? pow(later / now, VM.resaleShare) : 1;
  f.group = E.groupValue[group]!;
  f.form = formFactor(player, track, level);
  f.minutes = minutesFactor(track, age);
  f.contract = player.contract ? contractFactor(player.contract.end - today) : 1;
  f.injury = injuryFactor(player, today, ctx.injSeason);
  f.level = level;
  f.market = leagueShare(player, club, today, ctx);
  f.own = ownShare(player);
  f.intl = intlFactor(player);
  f.heat = (club !== null ? ctx.clubHeat?.[club]?.[group] : undefined) ?? ctx.heat[group] ?? 1;
  f.scarcity = ctx.scarcity?.[group] ?? 1;
  return f;
}

/** Oyuncunun kendi CA'sının dünya dağılımındaki kayması (CA puanı): bkz. `caShiftTable`. */
function anchorShift(ctx: MarketContext, player: Player): number {
  const table = ctx.caShift;
  if (!table) return 0;
  return (table[Math.min(255, Math.max(0, Math.round(player.ca)))] ?? 0) / 100;
}

/** Ödeme gücü: tahmin, alıcıların ödeyebileceği düzeye yumuşakça doyar (sert tavan yok, sıralama korunur). */
function saturate(raw: number): number {
  const depth = marketDepth();
  return Math.max(B.minValue, roundMoney(depth * (1 - exp(-raw / depth))));
}

function rawValue(f: Factors): number {
  return f.base * f.potential * f.age * f.resale * f.group * f.form * f.minutes * f.contract * f.injury * f.level * f.market * f.own * f.intl * f.heat * f.scarcity;
}

/** Piyasa tahmini. `ctx` verilmezse süre ve emsal nötr sayılır (kariyer başı, tekil testler). */
export function marketValue(player: Player, today: Day, ctx: MarketContext = NEUTRAL): number {
  return saturate(rawValue(valueFactors(player, today, ctx)));
}

/** Nötr bağlam, ligin piyasa payı açık ve 1 (`plainValue`). */
const PLAIN: MarketContext = { ...NEUTRAL, leagueOf: () => undefined };

/**
 * Formülün doyumdan önceki değeri, sözleşme ve süre nötrken (yalnız oyuncunun kendisi: güç, yaş, mevki). Güç–değer denetimi içindir
 * (`datapack/localCalibration.ts`): `market` oyuncunun kulübünün düzeyi × liginin piyasa payıdır.
 */
export function plainValue(player: Player, today: Day, market: number): number {
  const f = valueFactors(player, today, PLAIN);
  return f.base * f.potential * f.age * f.resale * f.group * f.intl * market;
}

/** Doyumun tersi: ekranda `value` görünmesi için gereken ham değer (derinliğin %98'inden sonrası aynı sayılır). */
export function rawOf(value: number): number {
  const depth = marketDepth();
  return -depth * ln(1 - Math.min(value, depth * 0.98) / depth);
}

/** Oyuncunun kendi piyasa payını yazar: bugünkü bağlamda piyasa tahmini tam `value` olur (yuvarlama payı içinde). */
export function setWorth(player: Player, value: number, today: Day, ctx: MarketContext): void {
  player.worth = undefined;
  const raw = rawValue(valueFactors(player, today, ctx));
  player.worth = [Math.round(1000 * ln(Math.max(1, rawOf(value)) / Math.max(1e-6, raw))), player.ca];
}

/** Süre kaydının güveni 0..1 (`dakikaGuveni`): kaç sezonun kaydı var, ne kadar yeni, dakika mı yalnız maç mı. */
export function valueConfidence(player: Player, today: Day, ctx: MarketContext = NEUTRAL): number {
  trackInto(player, ctx, trackScratch, seasonOf(today));
  return trackScratch.conf;
}

/**
 * Algılanan gelişme (CA puanı, ≥ 0): gizli potansiyeli OKUMADAN, yaş, CA, görünen süre kaydı ve gözlenen gelişim hızından.
 * `evidence` 0..1: kulübün oyuncuyu tanıma düzeyi (az tanınan oyuncuda kanıt azalır, yaş ortalamasına yaklaşılır).
 */
export function perceivedGrowthOf(player: Player, today: Day, ctx: MarketContext = NEUTRAL, evidence = 1): number {
  const age = ageYears(player.birth, today);
  const group = groupOf(player);
  trackInto(player, ctx, trackScratch, seasonOf(today));
  return perceivedGrowth(player, Math.floor(age) + 0.5, group, trackScratch, evidence);
}

/**
 * Değer ve etkenlerinin logaritmik payları (×1000, tam sayı; `VALUE_PARTS` sırasıyla). Payların toplamı
 * round(1000 × ln(değer)) eder: "pazar" payı talep, kıtlık, doyum ve yuvarlamayı birlikte taşır.
 */
export function valueParts(player: Player, today: Day, ctx: MarketContext = NEUTRAL): { value: number; parts: number[] } {
  const f = valueFactors(player, today, ctx);
  const value = saturate(rawValue(f));
  const dev = f.base * f.potential * f.age * f.resale * f.group * f.own;
  const parts = [dev, f.form, f.minutes, f.contract, f.injury, f.level * f.market, f.intl].map((x) => Math.round(1000 * ln(Math.max(1e-9, x))));
  let sum = 0;
  for (const x of parts) sum += x;
  parts.push(Math.round(1000 * ln(value)) - sum);
  return { value, parts };
}

/** Ayrıntılı ayrıştırmanın bileşen adları (sıra sabit). */
export const BREAKDOWN_KEYS = [
  'base', 'age', 'resale', 'potential', 'group', 'minutes', 'form', 'league', 'club', 'contract', 'injury', 'scarcity', 'demand', 'reputation', 'own', 'saturation',
] as const;
export type BreakdownKey = (typeof BREAKDOWN_KEYS)[number];

export interface ValueBreakdown {
  value: number;
  /** Süre kaydı güveni 0..1. */
  conf: number;
  /** Algılanan gelişme (CA puanı). */
  growth: number;
  /** ln × 1000 katkıları (BREAKDOWN_KEYS sırası); toplamı round(1000 × ln(değer)) ± yuvarlama. */
  ln: number[];
  /** € katkıları: değer − taban değer, logaritmik payla bölünür (taban satırı taban değerin kendisi); toplamı değerdir. */
  eur: number[];
}

/**
 * Bileşenlere ayrıştırma (açıklama ve denetim): taban (CA → değer), yaş eğrisi (mevkiye özel), yeniden satış ufku, algılanan
 * potansiyel, mevki sabiti, süre (güvenle), form/performans, lig, kulüp itibarı, sözleşme, sakatlık/süreklilik, mevki kıtlığı,
 * talep (emsal), oyuncu itibarı (milli), oyuncunun kendi piyasa payı, doyum. `ctx.leagueLevel` yoksa tüm düzey `league` satırındadır.
 */
export function valueBreakdown(player: Player, today: Day, ctx: MarketContext = NEUTRAL, evidence = 1): ValueBreakdown {
  const f = { ...valueFactors(player, today, ctx, evidence) };
  const value = saturate(rawValue(f));
  const club = player.clubId;
  const leagueLevel = club !== null ? ctx.leagueLevel?.[club] : undefined;
  const league = leagueLevel === undefined ? f.level : leagueLevel;
  const l = (x: number) => Math.round(1000 * ln(Math.max(1e-9, x)));
  const pre = [f.base, f.age, f.resale, f.potential, f.group, f.minutes, f.form, league * f.market, f.level / league, f.contract, f.injury, f.scarcity, f.heat, f.intl, f.own].map(l);
  let sum = 0;
  for (const x of pre) sum += x;
  const ln1000 = [...pre, Math.round(1000 * ln(value)) - sum];
  const base = l(f.base);
  const rest = ln1000.slice(1).reduce((a, b) => a + b, 0);
  const total = base + rest;
  const eur = ln1000.map((x, i) => (i === 0 ? Math.round(f.base) : total === base ? 0 : Math.round(((value - f.base) * x) / (total - base))));
  return { value, conf: f.conf, growth: f.growth, ln: ln1000, eur };
}

// ---------------------------------------------------------------------------------------------
// V4.1: değer geçmişi ve "değer neden değişti?"

/** Değerin kayıt biçimi: v = m × 10^e (e ≤ 9) → m × 10 + e (yuvarlanmış değerde 3–4 basamak). */
export function packValue(v: number): number {
  let m = Math.max(0, Math.round(v));
  let e = 0;
  while (m > 0 && m % 10 === 0 && e < 9) {
    m /= 10;
    e++;
  }
  return m * 10 + e;
}

export function unpackValue(code: number): number {
  let v = Math.floor(code / 10);
  for (let e = code % 10; e > 0; e--) v *= 10;
  return v;
}

/** Kayıt birimi: etken payı ×100 ln (tam sayı). */
const MARK_UNIT = 10;
const part1000 = (x: number) => Math.round(1000 * ln(Math.max(1e-9, x)));

/** Sakatlık geçmişinin çarpanı, bu sezonun hücresi sayılmadan (sezon başında bu sezonun hücresi boştu). */
function injuryHistoryBefore(state: GameState, player: Player): number {
  const log = player.inj;
  const base = state.transfers.injSeason ?? state.season;
  if (!log || log.length === 0 || base !== state.season) return injuryHistoryFactor(player, state.season, base);
  return injuryHistoryFactor({ ...player, inj: [0, ...log.slice(1)] }, state.season, base);
}

/** Emsal çarpanının kayıt hassasiyeti (o günün çarpanları bu hassasiyetle saklanır). */
const HEAT_STEP = 10000;
const q4 = (list: readonly number[] | undefined): number[] => (list ?? []).map((x) => Math.round(x * HEAT_STEP) / HEAT_STEP);

/**
 * Doyumun payı (×1000): ln(değer) − ln(ham değer); ham değer doyumun tersinden bulunur. Değer tabanda ise ham değer
 * bilinmez, pay 0 (fark gelişim payına kalır).
 */
function saturationPart(value: number): number {
  const depth = marketDepth();
  if (value <= B.minValue || value >= depth) return 0;
  const raw = -depth * ln(1 - value / depth);
  return Math.round(1000 * ln(value)) - Math.round(1000 * ln(raw));
}

/**
 * Sezon devrinde (ve yeni oyunda) her oyuncunun sezon başı değeri yazılır (`vh`, tek kayıt): [değer kodu, sözleşme,
 * milli takım, süren sakatlık] (etken payları ×100 ln; sondaki sıfırlar yazılmaz). Yazıldığı gün `transfers.vhDay`,
 * o günün emsal çarpanları `transfers.vhHeat` ([dünya, lig, lig sayısı, ülke, ülke sayısı]; dünya başına bir kez).
 * Türetilenler saklanmaz: form ve süre (biten sezonun özeti), lig düzeyi ve emsal (o günkü kulüp), doyum (değerden),
 * sakatlık geçmişi (bu sezonun hücresi hariç; yalnız süren sakatlığın ve yakın dönüşün payı yazılır); yaş/gelişim payı
 * değerden kalan paydır (yuvarlama da). Sakatlık kayıtları da burada yeni sezona kaydırılır (`shiftInjuries`).
 * Kulüpsüz serbest oyuncuya kayıt yazılmaz.
 */
function recordCa(p: Player): void {
  const log = (p.caLog ??= []);
  log.unshift(p.ca);
  if (log.length > 3) log.length = 3;
}

export function markValues(state: GameState, ctx: MarketContext): void {
  const day = state.today;
  const t = state.transfers;
  t.vhDay = day;
  t.vhHeat = [q4(ctx.heat.length > 0 ? ctx.heat : neutralHeat()), q4(t.heatComp), q4(t.heatCompN), q4(t.heatNat), q4(t.heatNatN)];
  const at = (k: ValuePart) => VALUE_PARTS.indexOf(k);
  shiftInjuries(state);
  const marked = { ...ctx, injSeason: state.season };
  for (const p of state.players) {
    recordCa(p);
    // Serbest oyuncunun değeri kulübe bağlı değildir ve sık değişmez: açıklama kaydı tutulmaz (kayıt boyutu).
    if (p.clubId === null && !p.loan) {
      if (p.vh !== undefined) p.vh = undefined;
      continue;
    }
    const { value, parts } = valueParts(p, day, marked);
    const acute = parts[at('injury')]! - part1000(injuryHistoryBefore(state, p));
    const log = [packValue(value), ...[parts[at('contract')]!, parts[at('intl')]!, acute].map((x) => Math.round(x / MARK_UNIT) + 0)];
    while (log.length > 1 && log[log.length - 1] === 0) log.length--;
    p.vh = log;
  }
}

/** Kayıt günündeki emsal çarpanı (kulübün o günkü lig/ülke kapsamından; kulüpsüzde dünya). */
function markHeat(state: GameState, club: number | null, group: number): number {
  const [world = [], comp, compN, nat, natN] = state.transfers.vhHeat ?? [];
  const w = world[group] ?? 1;
  const c = club !== null && club >= 0 ? state.clubs[club] : undefined;
  if (!c) return w;
  const G = GROUP_COUNT;
  const n = scopedHeat(nat?.[c.nation * G + group], natN?.[c.nation * G + group], w);
  return c.comp >= 0 ? scopedHeat(comp?.[c.comp * G + group], compN?.[c.comp * G + group], n) : n;
}

/** Sezon başındaki etken payları (×1000): saklananlar kayıttan, ötekiler o günün bilinen durumundan, gelişim kalan pay. */
function markParts(state: GameState, player: Player, log: readonly number[], day: Day, ctx: MarketContext): { value: number; parts: number[] } {
  const value = unpackValue(log[0]!);
  const parts = VALUE_PARTS.map(() => 0);
  const at = (k: ValuePart) => VALUE_PARTS.indexOf(k);
  parts[at('contract')] = MARK_UNIT * (log[1] ?? 0);
  parts[at('intl')] = MARK_UNIT * (log[2] ?? 0);
  parts[at('injury')] = part1000(injuryHistoryBefore(state, player)) + MARK_UNIT * (log[3] ?? 0);
  // Biten sezonun özeti sezon boyunca değişmez: sezon başındaki form ve süre, bu sezonun istatistiği sıfırken aynıdır.
  const fresh = { ...player, stats: { ...player.stats, mins: 0, rated: 0, ratingSum: 0, apps: 0 }, lines: [], form: [] };
  const track = trackRecord(fresh, ctx, seasonOf(day));
  const age = ageYears(player.birth, day);
  // O günkü kulüp: kayıt gününden sonraki ilk kulüp değişikliğinin çıkış kulübü, yoksa bugünkü kulüp (o gün yapılan
  // değişiklik kayıttan önce işlenmiştir).
  const moved = player.deals.find((d) => d.day > day);
  const club = moved ? moved.from : player.clubId;
  const level = club !== null && club >= 0 ? ctx.level?.[club] ?? 1 : 1;
  parts[at('form')] = part1000(formFactor(fresh, track, level));
  parts[at('minutes')] = part1000(minutesFactor(track, age));
  parts[at('level')] = part1000(level * leagueShare(player, club !== null && club >= 0 ? club : null, day, ctx));
  parts[at('market')] = part1000(markHeat(state, club, groupOf(player)) * (ctx.scarcity?.[groupOf(player)] ?? 1)) + saturationPart(value);
  let others = 0;
  for (const x of parts) others += x;
  parts[at('development')] = Math.round(1000 * ln(Math.max(1, value))) - others;
  return { value, parts };
}

export interface ValueReason {
  key: ValuePart;
  /** İşaretli para katkısı. */
  amount: number;
}

export interface ValueChange {
  /** Dayanak: sezon başından bugüne. */
  basis: 'season';
  fromSeason: number;
  from: number;
  to: number;
  /** En büyük katkılı etkenler (en çok `valueModel.explainMax`), büyükten küçüğe; kalanların toplamı `other`. */
  reasons: ValueReason[];
  other: number;
}

/**
 * İki değerleme arasındaki değişimin etkenlere bölünmesi: etkenin logaritmik pay farkı, iki değerin logaritmik
 * ortalamasıyla paraya çevrilir (L = Δdeğer / Δln değer); katkıların toplamı değişimin kendisidir (yuvarlama farkı en
 * büyük katkıya eklenir).
 */
export function splitChange(from: { value: number; parts: readonly number[] }, to: { value: number; parts: readonly number[] }): ValueReason[] {
  const d = VALUE_PARTS.map((_, i) => (to.parts[i] ?? 0) - (from.parts[i] ?? 0));
  let dl = 0;
  for (const x of d) dl += x;
  const delta = to.value - from.value;
  const mean = dl === 0 ? from.value : (delta * 1000) / dl;
  const out = VALUE_PARTS.map((key, i) => ({ key, amount: Math.round((mean * d[i]!) / 1000) }));
  let sum = 0;
  let big = 0;
  for (let i = 0; i < out.length; i++) {
    sum += out[i]!.amount;
    if (Math.abs(out[i]!.amount) > Math.abs(out[big]!.amount)) big = i;
  }
  out[big]!.amount += delta - sum;
  return out;
}

/** Değişimi gösterilecek etkenlere indirger: küçük katkılar (`explainMin` payından az) ve fazlası "diğer"e. */
function rankReasons(list: ValueReason[], base: number): { reasons: ValueReason[]; other: number } {
  const min = Math.max(1, Math.round(base * VM.explainMin));
  const sorted = list.filter((r) => r.amount !== 0).sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount) || VALUE_PARTS.indexOf(a.key) - VALUE_PARTS.indexOf(b.key));
  const reasons: ValueReason[] = [];
  let other = 0;
  for (const r of sorted) {
    if (reasons.length < VM.explainMax && Math.abs(r.amount) >= min) reasons.push(r);
    else other += r.amount;
  }
  return { reasons, other };
}

/**
 * Oyuncunun değeri neden değişti: sezon başındaki kayıttan bugüne (bugünkü etkenler canlı hesaplanır; haftalık
 * önbellek farkı "pazar"a düşer). Katkıların toplamı değişimin kendisidir. Kayıt yoksa (sezon içinde gelen oyuncu,
 * eski kayıt) null.
 */
export function valueChangeOf(state: GameState, player: Player, given?: MarketContext): ValueChange | null {
  const log = player.vh;
  if (!log || log.length < 1) return null;
  const ctx = given ?? (held !== null && held.state === state ? held.ctx : buildContext(state, state.season, player.id));
  const day = state.transfers.vhDay;
  if (day === undefined) return null;
  const last = markParts(state, player, log, day, ctx);
  const now = valueParts(player, state.today, ctx);
  if (now.value !== player.value) {
    now.parts[now.parts.length - 1] = now.parts[now.parts.length - 1]! + Math.round(1000 * ln(player.value)) - Math.round(1000 * ln(now.value));
    now.value = player.value;
  }
  const base = { basis: 'season' as const, fromSeason: state.season, from: last.value, to: now.value };
  if (now.value === last.value) return { ...base, reasons: [], other: 0 };
  return { ...base, ...rankReasons(splitChange(last, now), last.value) };
}

/** Dünyanın bugünkü haliyle piyasa tahmini (tek oyuncu için; toplu güncellemede `marketContext` bir kez kurulur). */
export function valueOf(state: GameState, player: Player): number {
  return marketValue(player, state.today, held !== null && held.state === state ? held.ctx : buildContext(state, state.season, player.id, player.clubId));
}

let held: { state: GameState; ctx: MarketContext } | null = null;

/**
 * `fn` süresince `valueOf` bağlamı her çağrıda fikstür ve transfer geçmişi baştan taranarak kurulmaz, bir kez kurulur.
 * Yalnızca bağlamı değiştirmeyen işler için: sezon devrinde yeni sezonun oynanmış maçı yoktur (gün listeleri boştur),
 * bu yüzden devir sırasında eklenen transfer kayıtları (gençler, serbest kalanlar) hiçbir oyuncunun değerini
 * değiştirmez. Altı ülkeli dünyada devir haftası bu taramalar yüzünden iki katına çıkıyordu.
 */
export function withHeldMarket<T>(state: GameState, fn: () => T): T {
  const prev = held;
  held = { state, ctx: marketContext(state) };
  try {
    return fn();
  } finally {
    held = prev;
  }
}

/**
 * Tahminin güven aralığı [alt, üst]: genç ve az süre almış oyuncuda genişler. Oyuncunun bilinen verisine bağlıdır,
 * potansiyeline değil.
 */
export function valueBand(player: Player, today: Day, ctx: MarketContext = NEUTRAL): [number, number] {
  const age = ageOn(player.birth, today);
  const track = trackRecord(player, ctx, seasonOf(today));
  let half = E.band;
  if (age <= E.youngAge) half += E.bandYoung;
  // Süre kaydı eksik ya da eskiyse belirsizlik artar (güven düşük); kaydı güvenilir ama pay düşükse de.
  const low = track.share === null || track.share < 0.25;
  half += E.bandLowMinutes * (low ? 1 : 0.5 * (1 - track.conf));
  return [Math.max(B.minValue, roundMoney(player.value * (1 - half))), roundMoney(player.value * (1 + half))];
}

/** Dünyanın bugünkü haliyle tahminin güven aralığı (tek oyuncu; bağlam yalnız onun dönemleriyle kurulur). */
export function valueBandOf(state: GameState, player: Player): [number, number] {
  return valueBand(player, state.today, held !== null && held.state === state ? held.ctx : buildContext(state, state.season, player.id, player.clubId));
}

/** Oyuncunun yeni sözleşmede isteyeceği haftalık maaş. */
export function wageDemand(player: Player, today: Day): number {
  const age = ageOn(player.birth, today);
  const ability = player.ca + (age <= E.youngAge ? promiseAt(age) * promiseRoom(player.ca) * E.wagePromise : 0);
  const wage = B.wageBase * exp(B.wageGrowth * (ability - 100)) * wageAge(age);
  return Math.max(B.minWage, roundMoney(wage));
}

const WM = BALANCE.wageModel;

/** Ücret beklentisinin yaş eğrisi (`wageModel.ageCurve` düğümleri arasında doğrusal). */
export function wageAge(age: number): number {
  const c = WM.ageCurve;
  if (age <= c[0]![0]!) return c[0]![1]!;
  for (let i = 1; i < c.length; i++) {
    const [a1, f1] = c[i]! as readonly number[];
    if (age <= a1!) {
      const [a0, f0] = c[i - 1]! as readonly number[];
      return f0! + ((f1! - f0!) * (age - a0!)) / (a1! - a0!);
    }
  }
  return c[c.length - 1]![1]!;
}

/** Geçen sezonun gol ve dakikası (bütün yarışmalar); dakikası bilinmeyen satırda maç × 90. */
function lastSeasonGoals(player: Player): { goals: number; mins: number } {
  let season = -1;
  for (const h of player.history) if (h.season > season) season = h.season;
  let goals = 0;
  let mins = 0;
  for (const h of player.history) {
    if (h.season !== season) continue;
    goals += h.goals;
    mins += h.mins >= 0 ? h.mins : h.apps * 90;
  }
  return { goals, mins };
}

/**
 * Ücret beklentisinde geçmiş performans: biten sezonun ortalama puanı, süre payı ve (hücum oyuncusunda) gol sayısı.
 * Herkesin gördüğü bilgidir; `wageModel.recordRange` içinde kalır. Sezonu olmayan oyuncuda 1.
 */
export function wageRecord(player: Player, today: Day): number {
  const track = trackRecord(player);
  let f = 1 + WM.formWeight * track.perf;
  if (ageOn(player.birth, today) > E.youngAge && track.share !== null) f *= 1 + WM.minutesWeight * (track.share - E.minutesMid);
  const group = groupOf(player);
  if (group >= 4) {
    const { goals, mins } = lastSeasonGoals(player);
    if (mins >= E.minMatches * 90) {
      const rate = (goals * 90) / mins / K.goalsPerApp[group]!;
      f *= 1 + WM.goalWeight * clamp(rate - 1, -1, 1);
    }
  }
  return clamp(f, WM.recordRange[0]!, WM.recordRange[1]!);
}

/**
 * Sözleşmenin ücret beklentisine etkisi (kendi kulübüyle yenileme): kalan süre `leverageDays`ten azsa pazarlık payı.
 * `floor`: eski maaşın taban katsayısı; sözleşme `staleSeasons` sezondan eskiyse `staleFloor` katına iner.
 */
export function contractLeverage(player: Player, today: Day, season: number): { raise: number; floor: number } {
  const c = player.contract;
  if (!c) return { raise: 1, floor: 1 };
  const left = c.end - today;
  const raise = left < WM.leverageDays ? 1 + WM.leverage * (1 - Math.max(0, left) / WM.leverageDays) : 1;
  const floor = season - c.wageSeason >= WM.staleSeasons ? WM.staleFloor : 1;
  return { raise, floor };
}

/** Haftalık beklentiyi standart pakete böler: maaş + maç başı ücret + (hücum oyuncusunda) gol primi. */
export function splitDemand(demand: number, role: number, group: number): { wage: number; appFee: number; goalBonus: number } {
  const apps = K.expectedApps[role]!;
  const annual = demand * 52;
  const appFee = role <= 2 ? roundMoney((annual * K.appFeeShare) / apps) : 0;
  const perApp = K.goalsPerApp[group]!;
  const goalBonus = group >= 4 && role <= 2 ? roundMoney((annual * K.goalBonusShare) / (apps * perApp)) : 0;
  const rest = demand - (appFee * apps + goalBonus * apps * perApp) / 52;
  return { wage: Math.max(B.minWage, roundMoney(rest)), appFee, goalBonus };
}
