/**
 * Futbolcu karşılaştırması (D11): kullanıcının taktiğindeki bir mevkide (rol, görev ve talimatlarıyla) iki aday.
 *
 * Yeni bir uyum formülü yoktur; motorun var olan hesapları yan yana konur:
 *  - mevki gücü: `ratingAt` (özelliklerin mevki ağırlıklı ortalaması × mevki yatkınlığı; maç motoru ve kadro seçimi aynı
 *    işlevi kullanır), genel güç en iyi mevkisindeki aynı değerdir;
 *  - plana uyum: maç motorunun alışkanlık çarpanı `habitMods(...).fit` (alışkanlığın takım planına uyması / ters düşmesi,
 *    talimatla çatışması) ve transferdeki oyun anlayışı uyumu `styleFit` (topa sahip olan takımda pasör, kontrada koşucu);
 *  - rol uyumu: rolün kilit özelliklerinin ortalaması (oyuncu ekranındaki rol uygunluğuyla aynı hesap).
 * "Uyum" = mevki gücü × alışkanlık çarpanı + oyun anlayışı payı, genel güç ölçeğinde. Genel gücü düşük adayın neden daha
 * iyi uyduğu bu parçaların farkından okunur (en çok üç gerekçe, anahtar + sayı).
 *
 * Bilgi sisi: başka kulübün oyuncusunda hesaplar gerçek özelliklerden değil, kullanıcının gördüğü tahminlerden yapılır
 * (oyuncu ekranındaki aralığın ortası; aralığın alt / üst ucu ayrıca verilir). Alışkanlıklar yalnızca oyuncu ekranında
 * görünüyorsa (`habit.knownToSee`) hesaba girer. Gizli değer buradan sızmaz.
 */

import { BALANCE } from '../balance';
import { habitFit, habitMods, habitStance } from '../match/habits';
import { ATTR_COUNT, ATTR_KEYS, POS_KEYS } from '../model/attrs';
import { HABIT_KEYS } from '../model/habits';
import type { GameState, Player, Tactic, TacticSlot } from '../model/state';
import { archetypeOf } from '../player/archetypes';
import { GROUP_OF_POS } from '../player/groups';
import { bestPosition, ratingAt } from '../player/rating';
import { ROLES } from '../tactics/roles';
import { userAcquisition } from '../transfer/acquisition';
import { contractCostOf, termsCost } from '../transfer/contractCost';
import { packPrevSeason } from './data';
import { STYLE, styleFit, styleOf } from '../transfer/fit';
import { ownerOf } from '../transfer/market';
import { findPlayer, squadOf } from '../world/lookup';
import { playerRow, shownAttrs, toOverall } from './common';
import { fogFor, knownOf } from './fog';

const CB = BALANCE.compare;

/** Güçlü / zayıf hareket: rolün kilit özelliği (görünen değer ya da aralık) ya da plana uyan / ters düşen alışkanlık. */
export interface CompareMove {
  kind: 'attr' | 'habit';
  key: string;
  /** Özellikte görünen değer (1..20; sisliyse alt uç) ve üst uç; alışkanlıkta neden: `fit`, `agree`, `misfit`, `clash`. */
  value: number;
  hi: number;
  why: 'attr' | 'fit' | 'agree' | 'misfit' | 'clash';
}

export interface CompareCost {
  /** `contract` yürürlükteki sözleşme (kendi oyuncusu), `demand` açılış talebi + istenen bedel (başka oyuncu). */
  basis: 'contract' | 'demand';
  /** Yıllık ücret (+ menajer payı), bedelin yıllık payı, imza parası ve beklenen primlerin yıllık payı, toplam. */
  wages: number;
  fee: number;
  other: number;
  total: number;
  /** Paylaştırmanın yılı. */
  years: number;
}

export interface ComparePlayerView {
  id: number;
  first: string;
  last: string;
  age: number;
  own: boolean;
  club: string | null;
  known: number;
  /** En iyi mevki (POS anahtarı). */
  bestPos: string;
  /** Genel güç (en iyi mevkide), bu mevkideki güç, rol uyumu ve plana uyum; sisliyse [değer, üst uç]. */
  ovr: number;
  ovrHi: number;
  slotOvr: number;
  slotOvrHi: number;
  roleFit: number;
  roleFitHi: number;
  fit: number;
  fitHi: number;
  /** Alışkanlıklar görünüyor mu; motorun plan çarpanı (binde, 0 = etkisiz), plana uyan / ters düşen / talimatla çatışan sayısı. */
  habitsKnown: boolean;
  habitPm: number;
  fits: number;
  misfits: number;
  clashes: number;
  /** Oyun anlayışı payı (genel güç puanı; dengeli oyunda 0). */
  style: number;
  arch: string | null;
  strong: CompareMove[];
  weak: CompareMove[];
  /** Geçen sezon dakika (bilinmiyorsa null) ve maç; bu sezon dakika ve maç. */
  minsLast: number | null;
  /**
   * Oyunda geçen sezon kaydı yokken (kariyerin ilk sezonu) paketteki kaynaklı lig satırı: maç, gol ve künye (V4.1 V1b).
   * Dakika kaynakta yoksa `mins` null'dır ve tahmin edilmez. Oyunda geçen sezon oynandıysa null.
   */
  prev: ComparePrevSeason | null;
  appsLast: number;
  minsNow: number;
  appsNow: number;
  /** İstatistik güveni 0 düşük, 1 orta, 2 yüksek; sınırlayan neden (`apps` az maç, `scout` az bilgi). */
  conf: number;
  confBy: 'apps' | 'scout' | null;
  cost: CompareCost | null;
}

/** Paketten gelen önceki sezon lig satırı (kaynaklı olgu). */
export interface ComparePrevSeason {
  season: number;
  apps: number;
  goals: number | null;
  mins: number | null;
  source: string;
  date: string;
  conf: number;
}

/** Uyumu yüksek adayın üstünlüğünün bir parçası (genel güç puanı) ve sayıları. */
export interface CompareReason {
  key: 'position' | 'habits' | 'style' | 'role';
  pts: number;
  params: Record<string, number | string>;
}

export interface CompareSlotOption {
  slot: number;
  pos: string;
  role: string;
  /** O yerin bugünkü oyuncusu (soyadı); boşsa ''. Aynı mevki ve rolden birkaç yer varsa ayırt eder. */
  player: string;
}

export interface CompareCandidate {
  id: number;
  first: string;
  last: string;
  pos: string;
  ovr: number;
  ovrHi: number;
  own: boolean;
  club: string | null;
  /** Mevkinin grubuna uyuyor mu (listede önce). */
  same: boolean;
}

export interface CompareView {
  /** Karşılaştırılan mevki (kullanıcının taktiğinde) ve oradaki rol, görev. */
  slot: number;
  pos: string;
  role: string;
  duty: number;
  /** Takımın oyun anlayışı (`styleFit` ölçüsü): 0 dengeli, 1 topa sahip olma, 2 kontra. */
  style: number;
  slots: CompareSlotOption[];
  /** İkinci aday için seçenekler: kendi kadrosu (aynı mevki grubu önce) ve izleme listesi. */
  candidates: CompareCandidate[];
  a: ComparePlayerView;
  b: ComparePlayerView | null;
  /** Uyumu yüksek olan (0 a, 1 b; eşitse -1) ve genel gücü yüksek olan. */
  fitter: number;
  stronger: number;
  /** Genel gücü düşük aday daha iyi uyuyorsa nedenleri (en çok 3); değilse boş. */
  why: CompareReason[];
  /** Sis yüzünden aralıklar örtüşüyor: üstünlük kesin değil. */
  uncertain: boolean;
}

export interface CompareArgs {
  a: number;
  b?: number;
  slot?: number;
}

/** Kullanıcının gördüğü özellik tahmini (iç ölçek): alt uç, orta, üst uç. Kendi oyuncusunda gerçek değer. */
function estimates(state: GameState, p: Player): { lo: number[]; mid: number[]; hi: number[]; shownLo: number[]; shownHi: number[]; exact: boolean } {
  const fog = fogFor(state, p, 'attrs');
  const shownLo: number[] = [];
  const shownHi: number[] = [];
  // Oyuncu ekranıyla aynı sıra ve aynı akış: aynı aralıklar.
  for (const value of shownAttrs(p)) {
    const [lo, hi] = fog.range(value, fog.width, 1, 20);
    shownLo.push(lo);
    shownHi.push(hi);
  }
  const exact = fog.width === 0;
  if (exact) return { lo: [...p.attrs], mid: [...p.attrs], hi: [...p.attrs], shownLo, shownHi, exact };
  const lo: number[] = [];
  const mid: number[] = [];
  const hi: number[] = [];
  for (let i = 0; i < ATTR_COUNT; i++) {
    lo.push(shownLo[i]! * 10);
    hi.push(shownHi[i]! * 10);
    mid.push(((shownLo[i]! + shownHi[i]!) * 10) / 2);
  }
  return { lo, mid, hi, shownLo, shownHi, exact };
}

function roleFitOf(attrs: readonly number[], role: number): number {
  const keys = ROLES[role]?.keyAttrs ?? [];
  if (keys.length === 0) return 0;
  let sum = 0;
  for (const k of keys) sum += attrs[k]!;
  return toOverall(sum / keys.length);
}

interface Parts {
  ovr: number;
  slotOvr: number;
  roleFit: number;
  fit: number;
  habitFit: number;
  style: number;
  fits: number;
  misfits: number;
  clashes: number;
}

function parts(state: GameState, p: Player, attrs: number[], habits: readonly number[], ts: TacticSlot, tactic: Tactic): Parts {
  const best = bestPosition(attrs, p.pos);
  const slotRating = ratingAt(attrs, p.pos, ts.pos);
  const mods = habitMods(habits, attrs, ts, tactic);
  const style = styleFit(state.clubs[state.user.clubId]!, { ...p, attrs });
  const planRating = slotRating * mods.fit;
  return {
    ovr: toOverall(ratingAt(attrs, p.pos, best)),
    slotOvr: toOverall(slotRating),
    roleFit: roleFitOf(attrs, ts.role),
    fit: toOverall(planRating + style),
    habitFit: mods.fit,
    style: toOverall(planRating + style) - toOverall(planRating),
    fits: mods.fits,
    misfits: mods.misfits,
    clashes: mods.clashes,
  };
}

function seasonsApps(p: Player, season: number): { mins: number | null; apps: number; rows: number } {
  let mins: number | null = null;
  let apps = 0;
  let rows = 0;
  for (const h of p.history) {
    if (h.season !== season) continue;
    rows++;
    apps += h.apps;
    if (h.mins >= 0) mins = (mins ?? 0) + h.mins;
  }
  return { mins, apps, rows };
}

/** Oyunda o sezonun kaydı yoksa paketteki kaynaklı lig satırı (yalnız başlangıçtan önceki sezon; paketten okunur). */
function prevOf(state: GameState, p: Player, season: number, rows: number): ComparePrevSeason | null {
  if (rows > 0) return null;
  const prev = packPrevSeason(state, p, season);
  return prev ? { ...prev } : null;
}

function costOfPlayer(state: GameState, p: Player): CompareCost | null {
  const userClub = state.clubs[state.user.clubId]!;
  if (ownerOf(p) === userClub.id) {
    const cost = contractCostOf(state, p);
    if (!cost) return null;
    const years = Math.max(1, cost.seasons.length);
    const other = Math.round(cost.contingent / years);
    return { basis: 'contract', wages: cost.annual, fee: 0, other, total: cost.annual + other, years };
  }
  // V4.1 (D11.1): transfer masasıyla aynı edinme maliyeti (`userAcquisition`): bonservis satıcının açılış talebi,
  // sözleşme oyuncunun gerçekten isteyeceği süreyle (`askedYears`: 33+ yaş 1, 30–32 yaş 2, daha genç 3 yıl).
  const acq = userAcquisition(state, p);
  if (!acq) return null;
  const years = acq.years;
  const terms = acq.terms;
  const cost = termsCost(state, p, terms);
  const fee = acq.ask;
  const feeYear = Math.round(fee / years);
  const other = Math.round((terms.signing + cost.contingent) / years);
  return { basis: 'demand', wages: cost.annual, fee: feeYear, other, total: cost.annual + feeYear + other, years };
}

function playerSide(state: GameState, p: Player, ts: TacticSlot, tactic: Tactic): { view: ComparePlayerView; mid: Parts } {
  const userClub = state.clubs[state.user.clubId]!;
  const own = p.clubId === userClub.id;
  const known = knownOf(state, p);
  const habitsKnown = own || known >= BALANCE.habit.knownToSee;
  const habits = habitsKnown ? p.habits : [];
  const est = estimates(state, p);
  const mid = parts(state, p, est.mid, habits, ts, tactic);
  const lo = est.exact ? mid : parts(state, p, est.lo, habits, ts, tactic);
  const hi = est.exact ? mid : parts(state, p, est.hi, habits, ts, tactic);
  // Güçlü / zayıf hareketler: önce plana uyan ya da talimatla aynı yöndeki alışkanlık, sonra rolün kilit özellikleri.
  const strong: CompareMove[] = [];
  const weak: CompareMove[] = [];
  for (const h of habits) {
    const fit = habitFit(h, tactic, ts.pos);
    const stance = habitStance(h, ts);
    const key = HABIT_KEYS[h] ?? String(h);
    if (fit > 0 || stance > 0) strong.push({ kind: 'habit', key, value: 0, hi: 0, why: fit > 0 ? 'fit' : 'agree' });
    if (fit < 0 || stance < 0) weak.push({ kind: 'habit', key, value: 0, hi: 0, why: fit < 0 ? 'misfit' : 'clash' });
  }
  const keys = [...(ROLES[ts.role]?.keyAttrs ?? [])].sort(
    (x, y) => est.shownLo[y]! + est.shownHi[y]! - (est.shownLo[x]! + est.shownHi[x]!) || x - y,
  );
  const attrMove = (k: number): CompareMove => ({ kind: 'attr', key: ATTR_KEYS[k]!, value: est.shownLo[k]!, hi: est.shownHi[k]!, why: 'attr' });
  for (const k of keys.slice(0, 2)) strong.push(attrMove(k));
  for (const k of keys.slice(-2).reverse()) weak.push(attrMove(k));
  const last = seasonsApps(p, state.season - 1);
  const now = p.stats.apps + p.stats.subs;
  const apps = last.apps + now;
  const appsConf = apps >= CB.confApps[1] ? 2 : apps >= CB.confApps[0] ? 1 : 0;
  const scoutConf = own || known >= BALANCE.scouting.exact ? 2 : known >= BALANCE.habit.knownToSee ? 1 : 0;
  const conf = Math.min(appsConf, scoutConf);
  const row = playerRow(state, p);
  const view: ComparePlayerView = {
    id: p.id, first: p.first, last: p.last, age: row.age, own, club: row.club?.short ?? null, known,
    bestPos: POS_KEYS[bestPosition(est.mid, p.pos)]!,
    ovr: Math.min(lo.ovr, mid.ovr), ovrHi: Math.max(hi.ovr, mid.ovr),
    slotOvr: Math.min(lo.slotOvr, mid.slotOvr), slotOvrHi: Math.max(hi.slotOvr, mid.slotOvr),
    roleFit: Math.min(lo.roleFit, mid.roleFit), roleFitHi: Math.max(hi.roleFit, mid.roleFit),
    fit: Math.min(lo.fit, mid.fit), fitHi: Math.max(hi.fit, mid.fit),
    habitsKnown, habitPm: Math.round((mid.habitFit - 1) * 1000), fits: mid.fits, misfits: mid.misfits, clashes: mid.clashes,
    style: mid.style,
    arch: habitsKnown ? archetypeOf(p.habits, ts.pos) : null,
    strong: strong.slice(0, 3), weak: weak.slice(0, 3),
    minsLast: last.mins, prev: prevOf(state, p, state.season - 1, last.rows), appsLast: last.apps, minsNow: p.stats.mins, appsNow: now,
    conf, confBy: conf >= 2 ? null : scoutConf <= appsConf ? 'scout' : 'apps',
    cost: costOfPlayer(state, p),
  };
  return { view, mid };
}

/**
 * Uyumu yüksek adayın genel güç farkını kapatan parçalar. Uyum = genel güç − mevki kaybı + alışkanlık payı + oyun
 * anlayışı payı olduğundan, kazananın lehine olan parçalar farkı açıklar; rol uyumu ayrıca (uyuma girmeyen bilgi) verilir.
 */
function reasons(w: Parts, l: Parts, wv: ComparePlayerView, lv: ComparePlayerView, ctx: { pos: string; role: string; style: number }): CompareReason[] {
  const out: CompareReason[] = [];
  const lossW = w.ovr - w.slotOvr;
  const lossL = l.ovr - l.slotOvr;
  if (lossL - lossW > 0) out.push({ key: 'position', pts: lossL - lossW, params: { pos: ctx.pos, lossW, lossL } });
  const habW = w.fit - w.style - w.slotOvr;
  const habL = l.fit - l.style - l.slotOvr;
  if (habW - habL > 0) {
    out.push({
      key: 'habits', pts: habW - habL,
      params: { fitsW: wv.fits, misfitsW: wv.misfits, clashesW: wv.clashes, fitsL: lv.fits, misfitsL: lv.misfits, clashesL: lv.clashes },
    });
  }
  if (w.style - l.style > 0) out.push({ key: 'style', pts: w.style - l.style, params: { style: ctx.style === STYLE.possession ? 'possession' : 'counter' } });
  if (w.roleFit - l.roleFit > 0) out.push({ key: 'role', pts: w.roleFit - l.roleFit, params: { role: ctx.role, w: w.roleFit, l: l.roleFit } });
  const order = ['position', 'habits', 'style', 'role'];
  return out.sort((x, y) => y.pts - x.pts || order.indexOf(x.key) - order.indexOf(y.key)).slice(0, 3);
}

/** Varsayılan mevki: oyuncunun taktikteki yeri, yoksa bu mevkide en güçlü olduğu yer. */
function defaultSlot(tactic: Tactic, p: Player): number {
  const at = tactic.slots.findIndex((s) => s.player === p.id);
  if (at >= 0) return at;
  let best = 0;
  let top = -Infinity;
  tactic.slots.forEach((s, i) => {
    const r = ratingAt(p.attrs, p.pos, s.pos);
    if (r > top) {
      top = r;
      best = i;
    }
  });
  return best;
}

export function compareView(state: GameState, args: CompareArgs): CompareView | null {
  const pa = typeof args?.a === 'number' ? findPlayer(state, args.a) : undefined;
  if (!pa) return null;
  const club = state.clubs[state.user.clubId]!;
  const tactic = club.tactic;
  const slot = typeof args.slot === 'number' && tactic.slots[args.slot] ? args.slot : defaultSlot(tactic, pa);
  const ts = tactic.slots[slot]!;
  const pos = POS_KEYS[ts.pos]!;
  const role = ROLES[ts.role]?.key ?? '';
  const style = styleOf(club);
  const group = GROUP_OF_POS[ts.pos]!;
  const pb = typeof args.b === 'number' && args.b !== pa.id ? findPlayer(state, args.b) : undefined;
  // Adaylar: kendi kadrosu ve izleme listesi (aynı mevki grubu önce, sonra genel güç).
  const pool = new Map<number, Player>();
  for (const p of squadOf(state, club)) pool.set(p.id, p);
  for (const id of state.transfers.shortlist) {
    const p = findPlayer(state, id);
    if (p) pool.set(p.id, p);
  }
  const candidates: CompareCandidate[] = [...pool.values()]
    .filter((p) => p.id !== pa.id)
    .map((p) => {
      const row = playerRow(state, p);
      return {
        id: p.id, first: p.first, last: p.last, pos: POS_KEYS[row.positions[0]!]!, ovr: row.ovr, ovrHi: row.ovrHi,
        own: p.clubId === club.id, club: row.club?.short ?? null, same: GROUP_OF_POS[row.positions[0]!] === group,
      };
    })
    .sort((x, y) => Number(y.same) - Number(x.same) || Number(y.own) - Number(x.own) || y.ovr - x.ovr || x.id - y.id);
  const A = playerSide(state, pa, ts, tactic);
  const B = pb ? playerSide(state, pb, ts, tactic) : null;
  let fitter = -1;
  let stronger = -1;
  let why: CompareReason[] = [];
  let uncertain = false;
  if (B) {
    fitter = A.mid.fit > B.mid.fit ? 0 : B.mid.fit > A.mid.fit ? 1 : -1;
    stronger = A.mid.ovr > B.mid.ovr ? 0 : B.mid.ovr > A.mid.ovr ? 1 : -1;
    if (fitter >= 0 && stronger >= 0 && fitter !== stronger) {
      const [w, l] = fitter === 0 ? [A, B] : [B, A];
      why = reasons(w.mid, l.mid, w.view, l.view, { pos, role, style });
    }
    // Sisli aralıklar örtüşüyorsa sıralama kesin değildir.
    const [w, l] = fitter === 1 ? [B.view, A.view] : [A.view, B.view];
    uncertain = fitter >= 0 && w.fit <= l.fitHi && (w.fit !== w.fitHi || l.fit !== l.fitHi);
  }
  return {
    slot, pos, role, duty: ts.duty, style,
    slots: tactic.slots.map((s, i) => ({ slot: i, pos: POS_KEYS[s.pos]!, role: ROLES[s.role]?.key ?? '', player: s.player !== null ? findPlayer(state, s.player)?.last ?? '' : '' })),
    candidates, a: A.view, b: B ? B.view : null, fitter, stronger, why, uncertain,
  };
}
