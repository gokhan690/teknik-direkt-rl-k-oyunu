/** Maç görünümleri: oynanan maç (canlı) ve biten maçın raporu. */

import { BALANCE } from '../balance';
import { FRIENDLY_ID, fixtureById, INTL_ID, isFriendly, isNational } from '../model/friendly';
import type { GameState, Tactic } from '../model/state';
import { tieOf } from '../comp/cup';
import { periodBase } from '../match/clock';
import { planLog } from '../match/planLog';
import { GK_LINE, keeperLine } from '../match/keeper';
import { defensiveLine, teamSpots } from '../match/spots';
import { injuryGaps } from '../match/engine';
import { ratingOf } from '../match/rating';
import { varOn } from '../match/var';
import { clamp } from '../core/detMath';
import { ratingAt } from '../player/rating';
import { fixtureDisc } from '../player/stats';
import type { MatchEvent, MatchReport, MatchState, ReportPlayer, Shootout, TeamStats } from '../match/types';
import { layoutOf } from '../tactics/formations';
import { cloneTactic } from '../tactics/tactic';
import { findPlayer } from '../world/lookup';
import { dateView, joinName, toOverall, type ClubRef, type DateView } from './common';
import { isFiller } from '../intl/filler';
import { intlTag, seenShift, teamRef, type IntlTag } from './national';
import { userSide as sideOf } from '../sim/ownTeam';
import { cupTag, type CupTag } from './cup';
import { diagnose, type DiagnosisView } from './diagnosis';
import { famLevel, planPanel, swapViews, type LineupSwapView, type PlanPanelView } from './tacticView';
import { P } from '../model/attrs';
import { coachOf, managerOf } from '../career/managers';

export interface MatchPlayerView {
  id: number;
  name: string;
  side: number;
  /** 0..10 sahadaki mevki sırası, -1 yedek, -2 oyundan çıktı. */
  slot: number;
  /** Sahadaki mevkisi (POS indeksi; sahada değilse en yatkın olduğu). */
  pos: number;
  /** Dizilişteki yatay konum (0 sol … 1 sağ); sahada değilse 0,5. */
  x: number;
  cond: number;
  /** Anlık maç puanı ×10 (oynamadıysa 0). */
  rating: number;
  yellow: number;
  red: boolean;
  goals: number;
  injured: boolean;
  /**
   * Sahadaysa motorun bu oyuncu için hesapladığı konum (binde bir mutlak [x, y], bkz. match/spots.ts): takımı
   * topa sahipken (`atk`) ve rakip topa sahipken (`def`). Plan, rol, görev ve hareket talimatı buradan görünür
   * (ör. Atak'ta bindiren bek, Rölanti'de geriye gelen forvet). Sahada değilse yok.
   */
  spot?: { atk: number[]; def: number[] };
  /** Yalnız kullanıcının yedekleri: POS sırasıyla o mevkideki genel güç (1..99) ve uygunluk (0 yabancı, 1 idare eder, 2 doğal). */
  at?: { ovr: number[]; fam: number[] };
}

export interface MatchView {
  fixture: number;
  comp: string;
  cup: CupTag | null;
  /** Hazırlık maçı (`comp` ve `cup` boştur). */
  friendly: boolean;
  /** Yönetilen milli takımın maçı (`comp` ve `cup` boştur). */
  intl: IntlTag | null;
  round: number;
  clubs: [ClubRef, ClubRef];
  /**
   * 0 başlamadı, 1 ilk yarı, 2 devre arası, 3 ikinci yarı, 4 bitti, 5 uzatma öncesi ara, 6 uzatmanın ilk devresi,
   * 7 uzatma arası, 8 uzatmanın ikinci devresi.
   */
  period: number;
  /** Maç saati: dakika ve uzatma dakikası. */
  minute: number;
  added: number;
  score: [number, number];
  /** Uzatmaya gidildiyse normal sürenin (90 dk) skoru; aksi halde boş. */
  reg: number[];
  /** Turu belirleyen eleme maçı mı (toplam skor eşit biterse uzatma ve penaltılara gidilir). İlk maçın skoru `cup.first`. */
  decider: boolean;
  /** Bu turda uzatma yok: toplam skor eşit biterse doğrudan penaltılar atılır. */
  noExtra: boolean;
  /**
   * Rövanşta canlı toplam skor [ev, deplasman] (ilk maç + bu maçın o anki skoru); rövanş değilse boş. Maçın kendi
   * skoru `score` içinde ayrı durur: ikisi karıştırılmaz.
   */
  agg: number[];
  /**
   * Maç böyle biterse turu kimin geçeceği, maçın tarafıyla: 0 ev sahibi, 1 deplasman, -1 toplam skor eşit (uzatma /
   * penaltılar). Yalnızca rövanşta dolar; diğer maçlarda -2.
   */
  through: number;
  /** Kullanıcının farkı (artı: önde): rövanşta toplam skorla, diğer bütün maçlarda maçın kendi skoruyla. */
  lead: number;
  /** Maç bitti ve tur penaltılarla belirlenecek (uzatma oynanmayan kupada 90 dakika, diğerlerinde uzatma sonunda eşitlik). */
  toPens: boolean;
  stats: [TeamStats, TeamStats];
  /** Kaleci hareketleri [ev, deplasman] (`GK_LINE` sırasıyla; sayaç yoksa null). */
  keeper: [KeeperLineView, KeeperLineView] | null;
  /** `from` indeksinden itibaren olaylar ve toplam olay sayısı. */
  events: MatchEvent[];
  eventCount: number;
  players: MatchPlayerView[];
  userSide: number;
  subsLeft: number;
  /** Kullanıcının maç içindeki taktiği. */
  tactic: Tactic;
  /** Topun yeri: taraf ve mutlak bölge (0..17), ev sahibinin kalesinden bakışla. */
  ball: { side: number; zone: number };
  /** İki takımın savunma hattı (ofsayt çizgisi): motor yerleşiminde kalesine en yakın saha oyuncusu, mutlak x binde bir (-1 yok). */
  lines: [number, number];
  /** Taktik teşhis: kanat kanat tehlikeli girişler (maçın olay kayıtlarından). */
  diagnosis: DiagnosisView;
  /** Rakip menajer: adı ve karakteri [risk, sabır, uyum] (1..5); menajeri yoksa null. */
  rival: { name: string; coach: number[] } | null;
  /** Kullanıcının maç içindeki plan paneli (plan, "Özel" durumu, faz görünümleri, kilit oyuncular, risk). */
  plan: PlanPanelView;
  /** Kullanıcının maçtaki plan / diziliş değişiklikleri, dakikasıyla (ilk kayıt maça çıkılan plandır, dakika 0). */
  changes: PlanChangeView[];
  /**
   * Eksik kalınca boşalan bölge. `men`: sahadaki oyuncu sayısı; `mode`: seçim (0 yardımcıya bırakıldı, 1 hücumdan
   * çek, 2 orta sahadan çek, 3 boş bırak); `pending`: kapatılmayı bekleyen boş bir mevki var (seçim sorulur).
   */
  cover: { men: number; mode: number; pending: boolean };
  /**
   * Kullanıcının takımında sakatlanıp çıkan oyuncudan boş kalan ve hâlâ oyuncu sokulabilecek yerler: `slot` 'sub'
   * komutunun beklediği yer numarası, `player` çıkan oyuncu (bilinmiyorsa -1). Kırmızı kartla eksilen yer girmez; hak
   * ya da yedek kalmadıysa boştur.
   */
  vacant: { slot: number; pos: number; player: number }[];
  /** Yalnız başlama vuruşundan önce: ilk 11'de oynayamayacak oyuncular ve bu maçlık yerlerine girenler. */
  swaps: LineupSwapView[];
  /** Hava (`CatalogView.weathers` sırası) ve maçta video hakem olup olmadığı. */
  weather: number;
  video: boolean;
}

/** Sakatlıktan boş kalan, doldurulabilir yerler (hak ve oyuna girmemiş yedek varsa). */
function vacantView(ms: MatchState, side: number): MatchView['vacant'] {
  const team = ms.teams[side]!;
  if (team.subsLeft <= 0 || !ms.players.some((p) => p.side === side && p.slot === -1)) return [];
  return injuryGaps(ms, side).map((g) => ({ slot: g.slot, pos: team.tactic.slots[g.slot]!.pos, player: ms.players[g.out]?.id ?? -1 }));
}

/** Plan / diziliş değişikliği: dakika, plan (PLAN; -1 "Özel"), diziliş ve varyant. */
export interface PlanChangeView {
  minute: number;
  side: number;
  plan: number;
  formation: number;
  variant: number;
}

function changeViews(log: readonly number[]): PlanChangeView[] {
  const out: PlanChangeView[] = [];
  for (let i = 0; i + 4 < log.length; i += 5) out.push({ minute: log[i]!, side: log[i + 1]!, plan: log[i + 2]!, formation: log[i + 3]!, variant: log[i + 4]! });
  return out;
}

/** Kullanıcının bakışıyla kanat savunmacıları [sol, -1, sağ]: mevkiye göre ilk bulunan. */
function wideDefenders(list: readonly { id: number; pos: number }[]): number[] {
  const find = (a: number, b: number): number => list.find((p) => p.pos === a || p.pos === b)?.id ?? -1;
  return [find(P.DL, P.WBL), -1, find(P.DR, P.WBR)];
}

export function rivalView(state: GameState, clubId: number): { name: string; coach: number[] } | null {
  const club = state.clubs[clubId];
  const manager = club ? managerOf(state, club) : undefined;
  const coach = club ? coachOf(state, club) : null;
  return manager && coach ? { name: joinName(manager.first, manager.last), coach } : null;
}

function bestFam(fam: readonly number[]): number {
  let best = 0;
  for (let i = 1; i < fam.length; i++) if (fam[i]! > fam[best]!) best = i;
  return best;
}

function names(state: GameState, ms: MatchState): string[] {
  return ms.players.map((mp) => {
    const p = findPlayer(state, mp.id);
    return p ? joinName(p.first, p.last) : '';
  });
}

/** Yedeğin her mevkideki gücü ve uygunluğu (taktik ekranındaki aday listesiyle aynı ölçü). */
function benchFit(state: GameState, id: number): { ovr: number[]; fam: number[] } {
  const p = findPlayer(state, id);
  if (!p) return { ovr: [], fam: [] };
  const shift = seenShift(state, p);
  return { ovr: p.pos.map((_, pos) => clamp(toOverall(ratingAt(p.attrs, p.pos, pos)) + shift, 1, 99)), fam: p.pos.map(famLevel) };
}

export function matchView(state: GameState, from = 0): MatchView | null {
  const ms = state.live;
  if (ms === null || (state.pending?.kind !== 'match' && state.pending?.kind !== 'intl')) return null;
  const fixture = fixtureById(state, ms.fixture)!;
  const userSide = sideOf(state, fixture);
  const national = isNational(fixture);
  const playerNames = names(state, ms);
  const base = periodBase(ms.period, ms.reg.length > 0);
  const clock = Math.min(ms.sec, base);
  const start = Math.max(0, Math.min(ms.events.length, Math.floor(from)));
  const band = ms.side === 0 ? ms.band : 5 - ms.band;
  const lane = ms.side === 0 ? ms.lane : 2 - ms.lane;
  const minute = ms.period === 0 ? 0 : Math.min(base / 60, Math.floor(clock / 60) + (clock < base ? 1 : 0));
  const mine = ms.teams[userSide]!;
  const spots = [teamSpots(ms, 0), teamSpots(ms, 1)];
  const onPitch: { id: number; pos: number }[] = [];
  mine.xi.forEach((index, slot) => {
    if (index >= 0) onPitch.push({ id: ms.players[index]!.id, pos: mine.tactic.slots[slot]!.pos });
  });
  // Penaltılara gidiş: turu belirleyen eleme maçı (tek maç ya da rövanş) bitti ve toplam skor eşit.
  const tie = tieOf(state, fixture);
  const firstLeg = tie && tie.second === fixture.id ? state.fixtures[tie.fixture] : undefined;
  const deciding = (tie !== undefined && (tie.second < 0 || tie.second === fixture.id)) || (national && ms.tieAgg.length === 2);
  // Toplam skor ilk maçın fikstüründen okunur (maçın kendi skoruyla karışmasın diye tek yerde hesaplanır).
  const agg: [number, number] = [ms.score[0] + (firstLeg ? firstLeg.ag : 0), ms.score[1] + (firstLeg ? firstLeg.hg : 0)];
  const level = agg[0] === agg[1];
  return {
    fixture: ms.fixture,
    comp: state.comps[fixture.comp]?.short ?? '',
    cup: cupTag(state, fixture),
    friendly: isFriendly(fixture),
    intl: intlTag(state, fixture),
    round: fixture.round,
    clubs: [teamRef(state, fixture.home), teamRef(state, fixture.away)],
    period: ms.period,
    minute,
    added: ms.sec > base ? Math.floor((ms.sec - base) / 60) + 1 : 0,
    score: [ms.score[0], ms.score[1]],
    reg: [...ms.reg],
    decider: ms.tieAgg.length === 2,
    noExtra: ms.noExtra === true,
    agg: firstLeg ? agg : [],
    through: firstLeg ? (level ? -1 : agg[0] > agg[1] ? 0 : 1) : -2,
    lead: agg[userSide]! - agg[1 - userSide]!,
    toPens: ms.period === 4 && deciding && level,
    stats: [{ ...ms.teams[0].stats }, { ...ms.teams[1].stats }],
    keeper: liveKeeper(ms),
    events: ms.events.slice(start).map((e) => ({ ...e })),
    eventCount: ms.events.length,
    players: ms.players.map((mp, index) => ({
      id: mp.id,
      name: playerNames[index]!,
      side: mp.side,
      slot: mp.slot,
      pos: mp.slot >= 0 ? ms.teams[mp.side]!.tactic.slots[mp.slot]!.pos : bestFam(mp.fam),
      x: mp.slot >= 0 ? (layoutOf(ms.teams[mp.side]!.tactic)[mp.slot]?.x ?? 0.5) : 0.5,
      cond: Math.round(mp.cond),
      rating: ratingOf(ms, index),
      yellow: mp.yellow,
      red: mp.red,
      goals: mp.c[9]!,
      injured: mp.injury > 0,
      ...(spots[mp.side]!.has(index) ? { spot: { atk: [...spots[mp.side]!.get(index)![0]], def: [...spots[mp.side]!.get(index)![1]] } } : {}),
      ...(mp.side === userSide && mp.slot === -1 ? { at: benchFit(state, mp.id) } : {}),
    })),
    userSide,
    subsLeft: ms.teams[userSide]!.subsLeft,
    tactic: cloneTactic(ms.teams[userSide]!.tactic),
    ball: { side: ms.side, zone: band * 3 + lane },
    lines: [defensiveLine(ms, 0), defensiveLine(ms, 1)],
    diagnosis: diagnose(ms.events, userSide, minute, wideDefenders(onPitch)),
    rival: rivalView(state, userSide === 0 ? fixture.away : fixture.home),
    plan: planPanel(mine.tactic, false, null, (id) => ms.players.find((p) => p.id === id && p.side === userSide)),
    // Rakibin plan değişiklikleri gösterilmez (gizli seçim); yalnızca kullanıcının kendi tarafı.
    changes: changeViews(planLog(ms)).filter((c) => c.side === userSide),
    cover: { men: mine.xi.filter((index) => index >= 0).length, mode: mine.cover, pending: mine.hole >= 0 },
    vacant: vacantView(ms, userSide),
    swaps: ms.period === 0 && !national ? swapViews(state, fixtureDisc(state, fixture)).filter((s) => ms.players.some((p) => p.id === s.in && p.slot >= 0)) : [],
    weather: ms.weather ?? 0,
    video: varOn(ms),
  };
}

/** Hazırlık maçının bir oyuncuya etkisi: maç hazırlığı ve kondisyon [önce, sonra]. */
export interface PrepRowView {
  id: number;
  name: string;
  mins: number;
  sharp: [number, number];
  cond: [number, number];
}

export interface ReportView {
  fixture: number;
  comp: string;
  cup: CupTag | null;
  /** Hazırlık maçı (`comp` ve `cup` boştur) ve kullanıcının oynayan oyuncularına etkisi. */
  friendly: boolean;
  /** Yönetilen milli takımın maçı (`comp` ve `cup` boştur). */
  intl: IntlTag | null;
  prep: PrepRowView[];
  /** Maç hazırlığının hazırlık döneminde çıkabildiği en yüksek düzey. */
  prepCap: number;
  round: number;
  date: DateView;
  clubs: [ClubRef, ClubRef];
  score: [number, number];
  stats: [TeamStats, TeamStats];
  /** Kaleci hareketleri [ev, deplasman] (`GK_LINE` sırasıyla); eski raporda null. */
  keeper: [KeeperLineView, KeeperLineView] | null;
  /** `filler`: milli takımın geçici oyuncusu (oyuncu sayfası yoktur). */
  players: (ReportPlayer & { filler: boolean })[];
  events: MatchEvent[];
  motm: number;
  att: number;
  userSide: number;
  /** Uzatma oynandıysa normal sürenin (90 dk) skoru; aksi halde boş. `score` uzatmayı içerir, penaltıları içermez. */
  reg: number[];
  /** Penaltı atışları (yoksa null): sonuç ve sırayla vuruşlar. Normal skor `score` içinde ayrı durur. */
  shootout: Shootout | null;
  /** Taktik teşhis: kanat kanat tehlikeli girişler (maçın olay kayıtlarından). */
  diagnosis: DiagnosisView;
  /** Kullanıcının maça çıktığı plan (dakika 0) ve maç içindeki plan / diziliş değişiklikleri, dakikasıyla. */
  plans: PlanChangeView[];
  /** Rakibin maça çıktığı plan ve maç içindeki değişiklikleri (maç bittikten sonra görülür). */
  rivalPlans: PlanChangeView[];
}

/** Kalecinin maç satırı (V4.1 M2b): arkaya atılan topa çıkış, yüksek top, karşı karşıya, dağıtım, hızlı oyuna sokma. */
export interface KeeperLineView {
  out: number;
  outWon: number;
  claim: number;
  punch: number;
  miss: number;
  oneFaced: number;
  oneSaved: number;
  short: number;
  long: number;
  quick: number;
}

function lineView(v: readonly number[]): KeeperLineView {
  const at = (k: number): number => v[k] ?? 0;
  return {
    out: at(GK_LINE.out), outWon: at(GK_LINE.outWon), claim: at(GK_LINE.claim), punch: at(GK_LINE.punch), miss: at(GK_LINE.miss),
    oneFaced: at(GK_LINE.oneFaced), oneSaved: at(GK_LINE.oneSaved), short: at(GK_LINE.short), long: at(GK_LINE.long), quick: at(GK_LINE.quick),
  };
}

/** Süren maçın kaleci satırı (iki takımda da sayaç varsa). */
function liveKeeper(ms: MatchState): [KeeperLineView, KeeperLineView] | null {
  const home = keeperLine(ms.teams[0]!.gk);
  const away = keeperLine(ms.teams[1]!.gk);
  return home && away ? [lineView(home), lineView(away)] : null;
}

/** Raporun kupa etiketi: rapor bu sezonun fikstürüne aitse oradan okunur. */
function reportCup(state: GameState, report: MatchReport): CupTag | null {
  const f = state.fixtures[report.fixture];
  if (!f || f.cup < 0 || f.day !== report.day || f.home !== report.clubs[0]) return null;
  return cupTag(state, f);
}

/** Hazırlık maçının oyunculara etkisi, oyuncunun raporda yazan adıyla (resmî maçta boş). */
function prepViews(report: MatchReport): PrepRowView[] {
  const log = report.prep ?? [];
  const out: PrepRowView[] = [];
  for (let i = 0; i + 4 < log.length; i += 5) {
    const p = report.players.find((x) => x.id === log[i]);
    if (p) out.push({ id: p.id, name: p.name, mins: p.mins, sharp: [log[i + 1]!, log[i + 2]!], cond: [log[i + 3]!, log[i + 4]!] });
  }
  return out;
}

export function reportView(state: GameState, report: MatchReport | null = state.lastMatch): ReportView | null {
  if (report === null) return null;
  const national = report.fixture >= INTL_ID;
  if (!national && (!state.clubs[report.clubs[0]] || !state.clubs[report.clubs[1]])) return null;
  // Milli maçın raporu görev bittikten sonra da okunur: kullanıcının tarafını raporun kendisi taşır.
  const userSide = national ? (report.intl?.side ?? 0) : report.clubs[0] === state.user.clubId ? 0 : 1;
  // Kanat savunmacısı: o mevkide en çok süre alan.
  const backs = report.players.filter((p) => p.side === userSide && p.mins > 0).sort((a, b) => b.mins - a.mins);
  return {
    fixture: report.fixture,
    comp: state.comps[report.comp]?.short ?? '',
    cup: reportCup(state, report),
    friendly: report.fixture >= FRIENDLY_ID && !national,
    intl: national ? { stage: report.intl?.stage ?? 0, kind: report.intl?.kind ?? 0, pens: report.shootout ? (report.shootout.score[0] > report.shootout.score[1] ? 0 : 1) : -1 } : null,
    prep: prepViews(report),
    prepCap: BALANCE.sim.prepCap,
    round: report.round,
    date: dateView(report.day),
    clubs: [teamRef(state, report.clubs[0]), teamRef(state, report.clubs[1])],
    score: [report.score[0], report.score[1]],
    reg: [...report.reg],
    stats: [{ ...report.stats[0] }, { ...report.stats[1] }],
    keeper: report.keeper ? [lineView(report.keeper[0]), lineView(report.keeper[1])] : null,
    players: report.players.map((p) => ({ ...p, filler: isFiller(p.id) })),
    events: report.events.map((e) => ({ ...e })),
    motm: report.motm,
    att: report.att,
    userSide,
    diagnosis: diagnose(report.events, userSide, report.reg.length === 2 ? 120 : 90, wideDefenders(backs)),
    plans: changeViews(report.plans ?? []).filter((c) => c.side === userSide),
    rivalPlans: changeViews(report.plans ?? []).filter((c) => c.side !== userSide),
    shootout: report.shootout ? { score: [report.shootout.score[0], report.shootout.score[1]], kicks: report.shootout.kicks.map((k) => ({ ...k })) } : null,
  };
}
