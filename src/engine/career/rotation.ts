/**
 * Rotasyon kararı: kullanıcının sıradaki maçından birkaç gün sonra bir maç daha varsa (hafta içi kıta kupası +
 * hafta sonu lig gibi) kimin oynayıp kimin dinleneceği gerçek bir takastır. Bu modül takası sayıya döker:
 * her as oyuncunun sonraki maça hangi kondisyonla gireceğini (oynarsa / dinlenirse) motorun kendi yorgunluk ve
 * dinlenme formülleriyle hesaplar ve üç seçenek sunar: en güçlü 11, yorgunları dinlendir, ikinci 11.
 *
 * Hesap bir tahmindir: 90 dakika, maç içinde değişmeyen tempo ve baskı varsayar; uzatma, oyuncu değişikliği ve
 * sakatlık hesaba girmez. Katsayılar motorla ortaktır (BALANCE.match yorgunluk, BALANCE.sim dinlenme).
 */

import { BALANCE as BALANCE_i } from '../balance';
import { MATCH_TICKS as MATCH_TICKS_i } from '../match/engine';
import { WORKLOAD as WORKLOAD_i } from '../match/prepare';
import { A as A_i, P as P_i } from '../model/attrs';
import type { Club, Fixture, GameState, Player, Tactic } from '../model/state';
import { relapseFactor as relapseFactor_i } from '../player/injury';
import { jobsFrom as jobsFrom_i, nightFactor as nightFactor_i } from '../player/weekPlan';
import { staminaDrain as staminaDrain_i, tacticLoad as tacticLoad_i } from '../sim/planLoad';
import { fixtureDisc as fixtureDisc_i } from '../player/stats';
import { bestPosition as bestPosition_i, ratingAt as ratingAt_i } from '../player/rating';
import { pickLineup as pickLineup_i, selectionScore as selectionScore_i } from '../tactics/select';
import { cloneTactic as cloneTactic_i } from '../tactics/tactic';
import { benchFor as benchFor_i, canPlay as canPlay_i, squadOf as squadOf_i } from '../world/lookup';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const MATCH_TICKS = MATCH_TICKS_i;
const WORKLOAD = WORKLOAD_i;
const A = A_i;
const P = P_i;
const relapseFactor = relapseFactor_i;
const jobsFrom = jobsFrom_i;
const nightFactor = nightFactor_i;
const staminaDrain = staminaDrain_i;
const tacticLoad = tacticLoad_i;
const fixtureDisc = fixtureDisc_i;
const bestPosition = bestPosition_i;
const ratingAt = ratingAt_i;
const pickLineup = pickLineup_i;
const selectionScore = selectionScore_i;
const cloneTactic = cloneTactic_i;
const benchFor = benchFor_i;
const canPlay = canPlay_i;
const squadOf = squadOf_i;

const M = BALANCE.match;
const S = BALANCE.sim;
const TR = BALANCE.training;
const R = BALANCE.rotation;

/** 90 dakikanın kondisyon maliyeti (bkz. match/engine.ts `fatigueTick`). */
export function matchDrain(player: Player, pos: number, tactic: Tactic): number {
  return MATCH_TICKS * M.fatigue * WORKLOAD[pos]! * tacticLoad(tactic) * staminaDrain(player);
}

/**
 * `nights` gece sonra kondisyon (bkz. sim/advance.ts gece dinlenmesi); ilk `slow` gece ağır maç sonrasıdır
 * (yavaş toparlanma). Sakatlık hesaba girmez. `jobs`: günlük program varsa o gecelerin işleri (yoğunluğun yerine geçer).
 */
export function recoverCond(player: Player, cond: number, nights: number, intensity: number, slow = 0, jobs: readonly number[] = []): number {
  const gain = S.recovery * (0.6 + (0.4 * player.attrs[A.stamina]!) / 100);
  let c = cond;
  for (let i = 0; i < nights && c < 100; i++) c = Math.min(100, Math.round(c + gain * (i < slow ? S.slowRecovery : 1) * (jobs[i] === undefined ? TR.recovery[intensity]! : nightFactor(jobs[i]!))));
  return c;
}

/** `from` gününden sonraki `nights` gecenin kaçı oyuncunun son ağır maçının yavaş toparlanma dönemine düşer. */
function slowLeft(player: Player, from: number, nights: number): number {
  return player.played > 0 ? Math.max(0, Math.min(nights, player.played + S.slowNights - from)) : 0;
}

export interface RotationRow {
  id: number;
  /** En güçlü 11'deki mevkisi. */
  pos: number;
  /** Bugünkü kondisyon. */
  cond: number;
  /** Sonraki maça gireceği kondisyon: bu maçta 90 dakika oynarsa / dinlenirse. */
  ifPlays: number;
  ifRests: number;
  /** Yerine en iyi oynayacak oyuncu (kadro dışı kalan en iyisi) ve o mevkideki puan farkı; yoksa null. */
  cover: number | null;
  gap: number;
  /**
   * Yük: son ağır maçından sıradaki maça kaç gün geçmiş olacak (yakın maç yoksa -1). 0..`gapDays` ise oyuncu bu
   * maçla birlikte kısa aralıkla üst üste oynuyor demektir: `span` günde `run` maç (sonraki maç dahil).
   */
  since: number;
  span: number;
  run: number;
  /**
   * Sonraki maçtaki yorgunluk kaynaklı sakatlık riski, dinç oyuncuya göre yüzde fazlası: bu maçta oynarsa /
   * dinlenirse (motorun yorgunluk çarpanının 90 dakikalık ortalaması; 0 = fazladan risk yok).
   */
  riskPlays: number;
  riskRests: number;
  /**
   * Sakatlıktan yeni dönen oyuncu: döneli kaç gün oldu (yeni dönmediyse -1), maç hazırlığı ve bu maçtaki tekrar
   * sakatlanma riskinin yüzde fazlası (maç eksiğinden; yorgunluk riskinden ayrıdır).
   */
  back: number;
  sharp: number;
  relapse: number;
  /**
   * Hastalıktan yeni dönen oyuncu: döneli kaç gün oldu (yeni dönmediyse -1). Hastalık tekrar sakatlanma riskini
   * artırmaz; oyuncunun sağlığı (kondisyon, `cond`) ve maç eksiği (`sharp`) ayrı ayrı okunur.
   */
  ill: number;
  /**
   * Yedeğin rol farkı: asıl mevkisi, bu mevkiye yatkınlığı (0..20) ve asa göre en belirgin üstün / eksik yanı
   * (STYLE indeksi; belirgin fark yoksa -1).
   */
  coverPos: number;
  coverFam: number;
  plus: number;
  minus: number;
  /** Yedeğin hazırlığı: maç hazırlığı (0..100) ve bu mevkiyi şu an antrenmanda öğrenmeye çalışıp çalışmadığı. */
  coverSharp: number;
  coverLearning: boolean;
}

/** Oyun tarzı grupları (yedeğin asa göre farkı bu gruplarla anlatılır). Sıra arayüz anahtarıdır. */
export const STYLE: readonly (readonly number[])[] = [
  [A.pace, A.acceleration],
  [A.strength, A.jumping, A.heading],
  [A.passing, A.vision, A.firstTouch],
  [A.tackling, A.marking, A.positioning],
  [A.finishing, A.offTheBall, A.composure],
  [A.stamina, A.workRate],
];

function styleOf(player: Player, group: readonly number[]): number {
  let sum = 0;
  for (const a of group) sum += player.attrs[a]!;
  return sum / group.length;
}

/** Yedeğin asa göre en belirgin üstün ve eksik yanı [artı, eksi] (fark `styleGap` altındaysa -1). */
export function styleDiff(starter: Player, cover: Player): [number, number] {
  let plus = -1;
  let minus = -1;
  let top = R.styleGap;
  let low = -R.styleGap;
  STYLE.forEach((group, i) => {
    const d = styleOf(cover, group) - styleOf(starter, group);
    if (d >= top) {
      top = d + 1e-9;
      plus = i;
    }
    if (d <= low) {
      low = d - 1e-9;
      minus = i;
    }
  });
  return [plus, minus];
}

/**
 * `cond` kondisyonla başlayıp 90 dakikada `drain` kadar düşen oyuncunun yorgunluk kaynaklı sakatlık riskinin
 * dinç oyuncuya göre yüzde fazlası: motorun dilim başına çarpanının (kondisyon 70'in altında 1 + (70 − k) / 40,
 * bkz. match/engine.ts `fatigueTick`) maç boyunca ortalaması.
 */
export function fatigueRisk(cond: number, drain: number): number {
  const end = cond - drain;
  if (end >= 70 || drain <= 0) return cond >= 70 ? 0 : Math.round(((70 - cond) / 40) * 100);
  const from = Math.max(0, Math.min(1, (cond - 70) / drain));
  // [from, 1] aralığında (70 − cond + drain·t) / 40 integrali.
  const area = ((70 - cond) * (1 - from) + (drain * (1 - from * from)) / 2) / 40;
  return Math.round(area * 100);
}

export interface RotationOption {
  /** 0 en güçlü 11, 1 yorgunları dinlendir, 2 ikinci 11. */
  level: number;
  /** Bu maçta kadro dışı bırakılan oyuncular. */
  rest: number[];
  /** Bu maçın 11'inin gücü (en güçlü 11 = 100). */
  strength: number;
  /** Sonraki maçın en iyi 11'i: güç (üç seçeneğin en iyisi = 100), ortalama kondisyon, yorgun girecek oyuncu sayısı. */
  nextStrength: number;
  nextCond: number;
  tired: number;
}

export interface Rotation {
  next: Fixture;
  following: Fixture;
  /** İki maç arasındaki gün sayısı. */
  gap: number;
  /** Kıta kupası maçı: 0 yok, 1 sıradaki maç, 2 ondan sonraki maç. */
  continental: number;
  rows: RotationRow[];
  options: RotationOption[];
  /** Şimdiki ilk 11'in denk geldiği seçenek; hiçbiri değilse -1. */
  current: number;
  /**
   * Seçili planın (tempo, pres, karşı baskı) yorgunluk yükü, dengeli plana göre yüzde (+ daha yorucu). `ifPlays`
   * bu yükle hesaplanır: yoğun planın maliyeti ertesi maçın giriş kondisyonunda görünür.
   */
  load: number;
}

interface Pick {
  ids: (number | null)[];
  pos: number[];
  score: number;
}

function lineup(club: Club, squad: readonly Player[], ok: (p: Player) => boolean, bench: number): Pick {
  const tactic = cloneTactic(club.tactic);
  pickLineup(tactic, squad, ok, bench, false);
  const byId = new Map<number, Player>();
  for (const p of squad) byId.set(p.id, p);
  let score = 0;
  for (const slot of tactic.slots) {
    const p = slot.player === null ? undefined : byId.get(slot.player);
    if (p) score += selectionScore(p, slot.pos);
  }
  return { ids: tactic.slots.map((s) => s.player), pos: tactic.slots.map((s) => s.pos), score };
}

/** Kullanıcının sıradaki iki maçı (oynanmamış, tarih sırasıyla). */
function nextTwo(state: GameState): [Fixture | undefined, Fixture | undefined] {
  const id = state.user.clubId;
  // Sırada hazırlık maçı varken iki resmî maçlık hesap yapılmaz (arada oynanacak maçı görmezdi).
  if (state.friendlies.some((f) => !f.played && (f.home === id || f.away === id))) return [undefined, undefined];
  let first: Fixture | undefined;
  for (const f of state.fixtures) {
    if (f.played || (f.home !== id && f.away !== id)) continue;
    if (!first) first = f;
    else return [first, f];
  }
  return [first, undefined];
}

/**
 * Rotasyon tablosu; sıradaki maçtan sonraki maç `gapDays` günden uzaksa (ya da yoksa) null. Seçenekler şimdiki
 * kadro durumundan hesaplanır, durum değişmez.
 */
export function rotationOf(state: GameState): Rotation | null {
  const club = state.clubs[state.user.clubId]!;
  const [next, following] = nextTwo(state);
  if (!next || !following) return null;
  const gap = following.day - next.day;
  if (gap > R.gapDays) return null;

  const squad = squadOf(state, club);
  const disc = fixtureDisc(state, next);
  const disc2 = fixtureDisc(state, following);
  const bench = benchFor(state, club, disc);
  const ok = (p: Player) => canPlay(state, club, p, disc);
  const ok2 = (p: Player) => canPlay(state, club, p, disc2);
  const intensity = club.regime.intensity;
  const wait = Math.max(0, next.day - state.today);
  // Günlük antrenman programı varsa gecelerin toparlanması o günlerin işine göredir.
  const before = jobsFrom(state, club, state.today, wait);
  const after = jobsFrom(state, club, next.day, gap);

  // Maç günü kondisyonu (bugünden maça kadar dinlenir) ve sonraki maça iki ihtimalle taşınan kondisyon.
  const atMatch = new Map<number, number>();
  for (const p of squad) atMatch.set(p.id, recoverCond(p, p.cond, wait, intensity, slowLeft(p, state.today, wait), before));
  const fresh = (p: Player): Player => ({ ...p, cond: atMatch.get(p.id)! });
  const pool = squad.map(fresh);
  const best = lineup(club, pool, ok, bench);
  const plays = (p: Player, pos: number) =>
    recoverCond(p, Math.max(1, Math.round(atMatch.get(p.id)! - matchDrain(p, pos, club.tactic))), gap, intensity, Math.min(gap, S.slowNights), after);
  const rests = (p: Player) => recoverCond(p, atMatch.get(p.id)!, gap, intensity, slowLeft(p, next.day, gap), after);

  const byId = new Map<number, Player>();
  for (const p of pool) byId.set(p.id, p);
  const starters = new Set<number>();
  for (const id of best.ids) if (id !== null) starters.add(id);
  const rows: RotationRow[] = [];
  best.ids.forEach((id, i) => {
    const p = id === null ? undefined : byId.get(id);
    if (!p) return;
    const pos = best.pos[i]!;
    let cover: Player | null = null;
    let top = -1;
    for (const q of pool) {
      if (starters.has(q.id) || !ok(q) || (pos === P.GK) !== (q.pos[P.GK]! >= 15)) continue;
      const score = selectionScore(q, pos);
      if (score > top) {
        top = score;
        cover = q;
      }
    }
    const ifPlays = plays(p, pos);
    const ifRests = rests(p);
    const drain = matchDrain(p, pos, club.tactic);
    const since = p.played > 0 && next.day - p.played <= R.gapDays ? Math.max(0, next.day - p.played) : -1;
    const returned = p.back > 0 && next.day - p.back < S.backDays ? Math.max(0, next.day - p.back) : -1;
    const sick = p.ill > 0 && next.day - p.ill < S.illDays ? Math.max(0, next.day - p.ill) : -1;
    const [plus, minus] = cover && pos !== P.GK ? styleDiff(p, cover) : [-1, -1];
    rows.push({
      id: p.id, pos, cond: p.cond, ifPlays, ifRests,
      cover: cover ? cover.id : null,
      gap: cover ? Math.max(0, Math.round((ratingAt(p.attrs, p.pos, pos) - ratingAt(cover.attrs, cover.pos, pos)) / 2)) : 0,
      since, span: since < 0 ? gap : since + gap, run: since < 0 ? 2 : 3,
      riskPlays: fatigueRisk(ifPlays, drain), riskRests: fatigueRisk(ifRests, drain),
      back: returned, sharp: Math.round(p.sharp), relapse: Math.round((relapseFactor(p.back, p.sharp, next.day) - 1) * 100),
      ill: sick,
      coverPos: cover ? bestPosition(cover.attrs, cover.pos) : -1, coverFam: cover ? cover.pos[pos]! : 0, plus, minus,
      coverSharp: cover ? Math.round(cover.sharp) : 0, coverLearning: cover ? cover.retrain === pos : false,
    });
  });

  // Dinlendirilecekler: en yorgun girecek olandan başlanır; kaleci dinlendirilmez, maç kadrosu boş kalmaz.
  const able = pool.filter(ok).length;
  const room = Math.max(0, able - R.minSquad);
  const outfield = rows.filter((r) => r.pos !== P.GK && r.cover !== null).sort((a, b) => a.ifPlays - b.ifPlays || a.id - b.id);
  const restSets: number[][] = [
    [],
    outfield.filter((r) => r.ifPlays < R.tiredAt).slice(0, Math.min(R.restMax, room)).map((r) => r.id),
    outfield.slice(0, Math.min(10, room)).map((r) => r.id),
  ];

  const drafts = restSets.map((rest, level) => {
    const out = new Set(rest);
    const xi = level === 0 ? best : lineup(club, pool, (p) => ok(p) && !out.has(p.id), bench);
    const played = new Map<number, number>();
    xi.ids.forEach((id, i) => {
      if (id !== null) played.set(id, xi.pos[i]!);
    });
    // Sonraki maçın en iyi 11'i: bu maçta oynayanlar yorgun, dinlenenler diri girer.
    const later = squad.map((p): Player => {
      const pos = played.get(p.id);
      return { ...p, cond: pos === undefined ? rests(p) : plays(p, pos) };
    });
    const nextXi = lineup(club, later, ok2, bench);
    const laterById = new Map<number, Player>();
    for (const p of later) laterById.set(p.id, p);
    let cond = 0;
    let tired = 0;
    let n = 0;
    for (const id of nextXi.ids) {
      const p = id === null ? undefined : laterById.get(id);
      if (!p) continue;
      n++;
      cond += p.cond;
      if (p.cond < R.tiredAt) tired++;
    }
    return { level, rest, ids: xi.ids, score: xi.score, nextScore: nextXi.score, nextCond: n > 0 ? Math.round(cond / n) : 100, tired };
  });
  const topNext = Math.max(...drafts.map((d) => d.nextScore), 1e-9);
  const options: RotationOption[] = drafts.map((d) => ({
    level: d.level, rest: d.rest, strength: Math.round((d.score / Math.max(best.score, 1e-9)) * 100),
    nextStrength: Math.round((d.nextScore / topNext) * 100), nextCond: d.nextCond, tired: d.tired,
  }));

  const now = new Set<number>();
  for (const slot of club.tactic.slots) if (slot.player !== null) now.add(slot.player);
  const same = (ids: (number | null)[]) => ids.every((id) => id !== null && now.has(id));
  let current = -1;
  for (const d of drafts) if (current < 0 && same(d.ids)) current = d.level;

  return {
    next, following, gap,
    continental: disc === 2 ? 1 : disc2 === 2 ? 2 : 0,
    rows, options, current,
    load: Math.round((tacticLoad(club.tactic) - 1) * 100),
  };
}

/**
 * Rotasyon seçeneğini uygular: dinlendirilenler maç kadrosuna (yedekler dahil) alınmaz, kalanlardan en iyi 11
 * kurulur. Diziliş ve talimatlar korunur. Uygulanamıyorsa (yakın ikinci maç yok, geçersiz seçenek) false döner.
 */
export function applyRotation(state: GameState, level: number): boolean {
  const rotation = rotationOf(state);
  const option = rotation?.options[level];
  if (!rotation || !option) return false;
  const club = state.clubs[state.user.clubId]!;
  const disc = fixtureDisc(state, rotation.next);
  const out = new Set(option.rest);
  // Seçim maç günü kondisyonuna göre yapılır (tabloyla aynı 11 çıksın diye).
  const intensity = club.regime.intensity;
  const wait = Math.max(0, rotation.next.day - state.today);
  const jobs = jobsFrom(state, club, state.today, wait);
  const pool = squadOf(state, club).map((p): Player => ({ ...p, cond: recoverCond(p, p.cond, wait, intensity, slowLeft(p, state.today, wait), jobs) }));
  pickLineup(club.tactic, pool, (p) => canPlay(state, club, p, disc) && !out.has(p.id), benchFor(state, club, disc), false);
  return true;
}
