/**
 * Piyasa değeri ve maaş beklentisi. Değer yalnızca herkesin görebildiği bilgiden doğar: yetenek, yaş, mevki,
 * süre, performans, sözleşme ve emsal bedeller. Gizli potansiyel (PA) burada hiç okunmaz; aynı görünen iki
 * oyuncunun potansiyeli farklı olsa da piyasa tahmini aynıdır.
 */

import { BALANCE } from '../balance';
import { clamp, exp, pow } from '../core/detMath';
import { ageOn, fromYmd, type Day } from '../core/gameDate';
import { annualIncome } from '../finance/income';
import type { GameState, Player, SeasonAvail } from '../model/state';
import { GROUP_COUNT, groupOf } from './groups';
import { SCOPE_LEAGUE } from './stats';

const B = BALANCE.player;
const E = BALANCE.economy;
const K = BALANCE.contract;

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
}

const NEUTRAL: MarketContext = { played: [], total: [], heat: [] };

export function neutralHeat(): number[] {
  return new Array<number>(GROUP_COUNT).fill(1);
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

function fixtureMarket(state: GameState, season: number): FixtureMarket {
  const played = new Array<number>(state.clubs.length).fill(0);
  const total = new Array<number>(state.clubs.length).fill(0);
  for (const comp of state.comps) {
    const games = Math.max(1, (comp.table.length - 1) * 2);
    for (const row of comp.table) total[row.club] = games;
  }
  // Oynanan maçlar fikstürden sayılır (puan tablosu değil): sezon devrinde tablo yeni fikstür kurulana dek eski
  // sezonu gösterir, fikstür ise gününe göre ayrılır; geçen sezonun maçları bu sezonun payına girmez.
  const start = seasonStart(season);
  const end = seasonStart(season + 1);
  const leagueDays: Day[][] = state.clubs.map(() => []);
  const allDays: Day[][] = state.clubs.map(() => []);
  for (const f of state.fixtures) {
    if (!f.played || f.day < start || f.day >= end) continue;
    for (const club of [f.home, f.away]) {
      if (club < 0 || club >= state.clubs.length) continue;
      allDays[club]!.push(f.day);
      if (f.cup < 0) {
        leagueDays[club]!.push(f.day);
        played[club]!++;
      }
    }
  }
  for (const days of leagueDays) days.sort((a, b) => a - b);
  for (const days of allDays) days.sort((a, b) => a - b);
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
function buildContext(state: GameState, season: number, only: number): MarketContext {
  let part: FixtureMarket;
  if (heldFixtures !== null && heldFixtures.state === state && heldFixtures.season === season) {
    part = heldFixtures.part ??= fixtureMarket(state, season);
  } else part = fixtureMarket(state, season);
  const { played, total, leagueDays, allDays } = part;
  return {
    played, total, heat: state.transfers.heat, leagueDays, allDays,
    stints: seasonStints(state, seasonStart(season), seasonStart(season + 1), only),
  };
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
  let n = 0;
  for (const d of days) if (d >= from && d < to) n++;
  return n;
}

/**
 * Oyuncunun bu sezon oynayabileceği maç sayısı: forma giydiği ya da kadrosunda bulunduğu kulüplerin, o kulüpte
 * bulunduğu günlerde oynadığı lig maçları ve (kupalar dahil) bütün maçları. Bağlamda gün bilgisi yoksa null.
 */
export function availability(player: Player, ctx: MarketContext): { league: number; all: number } | null {
  if (!ctx.leagueDays || !ctx.allDays) return null;
  const stints = ctx.stints?.get(player.id) ?? [{ club: player.clubId, from: -Infinity }];
  let league = 0;
  let all = 0;
  for (let i = 0; i < stints.length; i++) {
    const st = stints[i]!;
    if (st.club === null) continue;
    const to = i + 1 < stints.length ? stints[i + 1]!.from : Infinity;
    league += countBetween(ctx.leagueDays[st.club] ?? [], st.from, to);
    all += countBetween(ctx.allDays[st.club] ?? [], st.from, to);
  }
  return { league, all };
}

/** Bu sezon lig maçlarında oynanan dakika (hangi kulüpte olursa olsun); satır ayrımı yoksa (eski veri) sezon toplamı. */
function leagueMinutes(player: Player): number {
  if (player.lines.length === 0) return player.stats.mins;
  let mins = 0;
  for (const line of player.lines) if (line.scope === SCOPE_LEAGUE) mins += line.stats.mins;
  return mins;
}

function ageFactor(age: number, keeper: boolean): number {
  const index = age - 27 - (keeper ? B.keeperAgeShift : 0);
  if (index <= 0) return 1;
  return B.ageValue[Math.min(index, B.ageValue.length - 1)]!;
}

/** Yaşa göre piyasanın biçtiği gelişme beklentisi (yetenek puanı). */
export function promiseAt(age: number): number {
  const index = Math.max(0, age - 16);
  return index < E.promiseByAge.length ? E.promiseByAge[index]! : 0;
}

interface Track {
  /** Lig süre payı 0..1 (lig dakikası / oynayabileceği lig maçı × 90); yeterli veri yoksa null. */
  share: number | null;
  /** Bütün yarışmalarda süre payı (dakika / oynayabileceği bütün maçlar × 90); yeterli veri yoksa null. */
  allShare: number | null;
  /** Performans çarpanındaki sapma (ör. +0,12). */
  perf: number;
}

/** Geçen sezonun ligdeki ve bütün yarışmalardaki dakikası; satır dakikası bilinmiyorsa (v16 öncesi) maç × 90. */
function lastMinutes(player: Player, season: number): { league: number; all: number; rated: number; sum: number } {
  let league = 0;
  let all = 0;
  let rated = 0;
  let sum = 0;
  for (const h of player.history) {
    if (h.season !== season) continue;
    const mins = h.mins >= 0 ? h.mins : h.apps * 90;
    all += mins;
    if (h.scope === SCOPE_LEAGUE || h.scope < 0) league += mins;
    if (h.avg > 0) {
      sum += h.avg * h.apps;
      rated += h.apps;
    }
  }
  return { league, all, rated, sum };
}

/**
 * Oyuncunun son bir sezona yayılan süre payı ve performansı: bu sezon ile geçen sezon, sezonun ilerleyişine göre
 * harmanlanır. Pay, aynı yarışma ve aynı dönem üzerinden hesaplanır: lig payı = lig dakikası / (oyuncunun
 * kulüplerinde bulunduğu günlerde oynanan lig maçı × 90); kupa dakikası lig payını şişirmez, bütün yarışmaların
 * payı ayrıca tutulur. Sezon içinde kulüp değiştiren oyuncunun paydası kulüp dönemlerinin toplamıdır; geçen sezon
 * gerçek dakika ve o sezon oynayabileceği maç sayısıyla girer (bir dakikalık on yedeklik on tam maç sayılmaz).
 */
export function trackRecord(player: Player, ctx: MarketContext = NEUTRAL): Track {
  const club = player.clubId;
  const clubPlayed = club === null ? 0 : ctx.played[club] ?? 0;
  const total = club === null ? 0 : ctx.total[club] ?? 0;
  const progress = total > 0 ? clamp(clubPlayed / total, 0, 1) : 0;
  const avail = availability(player, ctx);
  const leagueGames = avail ? avail.league : clubPlayed;
  const allGames = avail ? avail.all : clubPlayed;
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
  const last = lastSeason >= 0 ? lastMinutes(player, lastSeason) : { league: 0, all: 0, rated: 0, sum: 0 };
  // Saklanan sezon özetinde puanlanan maç ve puan toplamı yuvarlamasızdır (geçmiş satırı maç başı ortalamayı ve
  // puanlanmayan kısa süreleri de sayan maç sayısını tutar).
  if (known && lastSeason >= 0) {
    last.rated = known.rated;
    last.sum = known.ratingSum;
  }
  const blend = (now: number, before: number) => now * progress + before * (1 - progress);
  let share: number | null;
  let allShare: number | null;
  if (lastSeason < 0) {
    share = leagueGames >= E.minMatches ? cur : null;
    allShare = allGames >= E.minMatches ? curAll : null;
  } else {
    const lastShare = lastLeagueGames > 0 ? clamp(last.league / (lastLeagueGames * 90), 0, 1) : cur;
    const lastAll = lastAllGames > 0 ? clamp(last.all / (lastAllGames * 90), 0, 1) : curAll;
    // Geçen sezonu bütün maçları oynanabilir olduğu hâlde hiç forma giymeden geçiren oyuncunun payı 0'dır (bilinmez değil).
    const any = leagueGames >= E.minMatches || last.all > 0 || s.mins > 0 || (known !== null && lastLeagueGames >= E.minMatches);
    share = any ? blend(cur, lastShare) : null;
    allShare = any ? blend(curAll, lastAll) : null;
  }
  const n1 = s.rated;
  const n2 = last.rated * (1 - progress);
  let perf = 0;
  if (n1 + n2 > 0) {
    const avg = (s.ratingSum + (last.rated > 0 ? (last.sum / last.rated) * n2 : 0)) / (n1 + n2);
    perf = clamp((avg - E.perfMid) * E.perfScale * Math.min(1, (n1 + n2) / E.perfGames), E.perfRange[0]!, E.perfRange[1]!);
  }
  return { share, allShare, perf };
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

/** Değerlemeye giren "görünen yetenek": yetenek + (genç oyuncuda) yaşın, sürenin ve performansın biçtiği beklenti. */
function publicAbility(player: Player, age: number, track: Track): number {
  let promise = promiseAt(age) * promiseRoom(player.ca);
  if (promise > 0 && age <= E.youngAge) {
    const byShare = track.share === null ? 1 : 1 + (track.share - E.promiseMid) * E.promiseSlope;
    promise *= Math.max(0.5, byShare + track.perf * E.promisePerf);
  }
  return player.ca + promise;
}

/** Piyasa tahmini. `ctx` verilmezse süre ve emsal nötr sayılır (kariyer başı, tekil testler). */
export function marketValue(player: Player, today: Day, ctx: MarketContext = NEUTRAL): number {
  const age = ageOn(player.birth, today);
  const group = groupOf(player);
  const track = trackRecord(player, ctx);
  let value = B.valueBase * exp(B.valueGrowth * (publicAbility(player, age, track) - 100)) * ageFactor(age, group === 0);
  value *= E.groupValue[group]!;
  value *= 1 + track.perf;
  if (age > E.youngAge && track.share !== null) value *= 1 + E.minutes * (track.share - E.minutesMid);
  if (player.contract) value *= contractFactor(player.contract.end - today);
  value *= ctx.heat[group] ?? 1;
  // Ödeme gücü: tahmin, alıcıların ödeyebileceği düzeye yumuşakça doyar (sert tavan yok, sıralama korunur).
  const depth = marketDepth();
  value = depth * (1 - exp(-value / depth));
  return Math.max(B.minValue, roundMoney(value));
}

/** Dünyanın bugünkü haliyle piyasa tahmini (tek oyuncu için; toplu güncellemede `marketContext` bir kez kurulur). */
export function valueOf(state: GameState, player: Player): number {
  return marketValue(player, state.today, held !== null && held.state === state ? held.ctx : buildContext(state, state.season, player.id));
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
  const track = trackRecord(player, ctx);
  let half = E.band;
  if (age <= E.youngAge) half += E.bandYoung;
  if (track.share === null || track.share < 0.25) half += E.bandLowMinutes;
  return [Math.max(B.minValue, roundMoney(player.value * (1 - half))), roundMoney(player.value * (1 + half))];
}

/** Oyuncunun yeni sözleşmede isteyeceği haftalık maaş. */
export function wageDemand(player: Player, today: Day): number {
  const age = ageOn(player.birth, today);
  const ability = player.ca + (age <= E.youngAge ? promiseAt(age) * promiseRoom(player.ca) * E.wagePromise : 0);
  let wage = B.wageBase * exp(B.wageGrowth * (ability - 100));
  if (age <= 19) wage *= 0.6;
  else if (age <= 21) wage *= 0.8;
  else if (age >= 34) wage *= 0.75;
  return Math.max(B.minWage, roundMoney(wage));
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
