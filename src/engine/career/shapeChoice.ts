/**
 * V4.1 / M1, M1b — rakip hocanın maç önü diziliş ve varyant seçimi. Aday kümesi 22 dizilişin 47 varyantının
 * HEPSİDİR; tek sert eleme kadronun o yerleşimi kuramamasıdır (`AI.misfit`ten çok mevkide o mevkiye en az
 * `AI.minFam` yatkın oyuncu bulunamıyorsa: ör. kanat beki olmayan kadroda beşli savunma). Kalan adaylar arasında
 * seçimi bir puan belirler:
 *
 * - kadro: ilk 11'in o yerleşimdeki mevki uyumu (açgözlü yerleştirme; şu ankine oranla),
 * - hocanın anlayışı bir AĞIRLIKTIR, duvar değil: yerleşimin hocanın inandığı iki diziliş ailesine yapısal uzaklığı
 *   (`shapeDistance`: savunmacı, stoper, ön libero, forvet, hücumcu sayısı, merkez / kanat ağırlığı) uyumu az hocada
 *   ağır, uyumlu hocada hafif bir bedeldir; aile tam tutuyorsa pay alır. Ayrıca temkinli / gözü kara ve kısa / uzun
 *   pas anlayışı ile ikiz dizilişlerde (C7) ölçülen fark,
 * - rakip (yalnızca herkese açık bilgi — sahada görülen dizilişi, pres ve pas oyunu, açıklanan ilk 11'in gücü):
 *   merkezde sayıca geri kalmamak, iki forvete karşı üç stoper, kanat oyunu gösteren rakibe kanadı kapatan savunma,
 *   yoğun pres gösteren rakibe ön libero (top çıkışı), uzun oynayan rakibe üç stoper, güç farkına göre savunma ağırlığı,
 * - maçın durumu: ev / deplasman, kazanmak zorunda olmak (rövanşta toplamda geride), Avrupa yükü.
 *
 * Saf ve belirlenimcidir (rastgelelik yok). Seçim kalıcı taktiğe yazılır (`changeFormation`); ilk 11 ardından seçilir.
 * Tam motor ve hızlı model aynı fonksiyonu aynı bağlamla (`shapeContext`) çağırır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { A as A_i, P as P_i, POS_COUNT as POS_COUNT_i } from '../model/attrs';
import { returnLegOf as returnLegOf_i } from '../comp/cup';
import type { Club, Fixture, GameState, Player } from '../model/state';
import { FORMATIONS as FORMATIONS_i, layoutOf as layoutOf_i } from '../tactics/formations';
import { cachedRating as cachedRating_i, familiarity as familiarity_i, familiarityTable as familiarityTable_i, ratingRow as ratingRow_i } from '../player/rating';
import { profile as profile_i, shapeProfiles as shapeProfiles_i, type ShapeProfile } from '../tactics/shapeProfile';
import { managerOf as managerOf_i } from './managers';
import { xiStrength as xiStrength_i } from './matchPlan';
import { estimateStyle as estimateStyle_i } from './observe';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const A = A_i;
const P = P_i;
const POS_COUNT = POS_COUNT_i;
const returnLegOf = returnLegOf_i;
const FORMATIONS = FORMATIONS_i;
const layoutOf = layoutOf_i;
const cachedRating = cachedRating_i;
const familiarity = familiarity_i;
const familiarityTable = familiarityTable_i;
const ratingRow = ratingRow_i;
const profile = profile_i;
const shapeProfiles = shapeProfiles_i;
const managerOf = managerOf_i;
const xiStrength = xiStrength_i;
const estimateStyle = estimateStyle_i;

const AI = BALANCE.coachAi;

/** İkiz dizilişler (dengeli planda aynı yerleşim, atak planında ölçülen fark; C7): 4-3-3 ↔ 4-1-2-3, 3-4-1-2 ↔ 5-2-1-2. */
const TWINS: readonly (readonly [number, number])[] = [[2, 13], [17, 21]];

export function twinOf(formation: number): number {
  for (const [a, b] of TWINS) {
    if (formation === a) return b;
    if (formation === b) return a;
  }
  return -1;
}

/** Seçimin gerekçesi (maç önü karar kaydı): ana etken. `situation`: ev / deplasman ya da kazanma zorunluluğu (M1b). */
export const SHAPE_WHY = { squad: 0, style: 1, opponent: 2, twin: 3, load: 4, keep: 5, situation: 6 } as const;
const PARTS = 7;

/** Maçın durumu (herkesin bildiği): ev sahibi mi, kazanmak zorunda mı (rövanşta toplamda geride), Avrupa yükü. */
export interface ShapeContext {
  home: boolean;
  mustWin: boolean;
  loaded: boolean;
}

export interface ShapeChoice {
  formation: number;
  variant: number;
  /** En büyük katkıyı yapan etken (`SHAPE_WHY`). */
  why: number;
  /** Aday sayısı ve seçilenin puanı (ölçüm ve test için). */
  candidates: number;
  score: number;
}

/**
 * Seçimde kullanılan mevki puanı tablosu: mevki başına oyuncuların puanı (`selectionScore(oyuncu, mevki)` ile aynı işlemle:
 * mevki puanı × yatkınlık × kondisyon × maç hazırlığı, aynı sırayla; sonuç bit bit aynıdır) ve puana göre azalan, eşitlikte
 * küçük dizinli sıranın ilk `TOP` oyuncusu. Açgözlü yerleştirme her mevki için bu sıradaki ilk boşta oyuncuyu alır: "kalan en
 * yüksek puan, eşitlikte ilk dizin" ile aynı seçimdir; bir yerleşimde en çok 10 oyuncu önceden alınmış olabileceğinden ilk
 * 11 (`TOP` = 12) yeter. Mevki puanı oyuncunun özellik dizisi başına önbelleklidir (`ratingRow`; kadro seçimi de aynı satırı
 * kullanır). Tablo çağrıya özeldir (modül içi tek tampon, yeniden girişsiz), durumun parçası değildir.
 */
const TOP = 12;

interface ScoreTable {
  squad: readonly Player[];
  n: number;
  rows: Float64Array[];
  /** Oyuncu başına kondisyon ve maç hazırlığı çarpanları (`selectionScore` ile aynı ifade). */
  condF: Float64Array;
  sharpF: Float64Array;
  /** Mevki × oyuncu puanları (düz dizi, `pos * n + i`) ve mevki başına ilk `TOP` oyuncunun dizinleri (`pos * TOP + k`). */
  scores: Float64Array;
  orders: Int32Array;
  /** Mevki başına sıranın uzunluğu; -1: henüz kurulmadı. */
  topLen: Int8Array;
  /** Yerleşim ağacı düğümü başına: toplam puan, yatkın olmayan yer sayısı, seçilen oyuncu (-1: yok), hesaplandı damgası. */
  nSum: Float64Array;
  nMis: Int32Array;
  nPick: Int32Array;
  nStamp: Int32Array;
}

/** Mevki × yerleşim ağacı: bütün diziliş ve varyantların mevki dizileri ortak önekleriyle tek ağaçta (düğüm 0 = boş önek). */
interface FitTrie {
  parent: Int32Array;
  pos: Int32Array;
  size: number;
  leaf: Map<ShapeProfile, number>;
}

let trieCache: FitTrie | null = null;

function fitTrie(): FitTrie {
  if (trieCache) return trieCache;
  const parent: number[] = [-1];
  const pos: number[] = [-1];
  const child = new Map<number, number>();
  const leaf = new Map<ShapeProfile, number>();
  for (const row of shapeProfiles()) {
    for (const p of row) {
      let node = 0;
      for (const q of p.pos) {
        const key = node * 32 + q;
        let next = child.get(key);
        if (next === undefined) {
          next = parent.length;
          parent.push(node);
          pos.push(q);
          child.set(key, next);
        }
        node = next;
      }
      leaf.set(p, node);
    }
  }
  trieCache = { parent: Int32Array.from(parent), pos: Int32Array.from(pos), size: parent.length, leaf };
  return trieCache;
}

let scratch: ScoreTable | null = null;
let stampCounter = 0;

function scoreTable(squad: readonly Player[]): ScoreTable {
  const n = squad.length;
  const trie = fitTrie();
  let t = scratch;
  if (t === null || t.condF.length < n || t.nSum.length < trie.size) {
    const cap = Math.max(n, 40);
    t = {
      squad, n, rows: [], condF: new Float64Array(cap), sharpF: new Float64Array(cap),
      scores: new Float64Array(POS_COUNT * cap), orders: new Int32Array(POS_COUNT * TOP), topLen: new Int8Array(POS_COUNT),
      nSum: new Float64Array(trie.size), nMis: new Int32Array(trie.size), nPick: new Int32Array(trie.size), nStamp: new Int32Array(trie.size),
    };
    scratch = t;
  }
  t.squad = squad;
  t.n = n;
  t.rows.length = n;
  for (let i = 0; i < n; i++) {
    const p = squad[i]!;
    t.rows[i] = ratingRow(p.attrs);
    t.condF[i] = 0.75 + 0.25 * (p.cond / 100);
    t.sharpF[i] = 0.94 + 0.06 * (p.sharp / 100);
  }
  t.topLen.fill(-1);
  // Yeni çağrı: eski damgalar geçersiz (düğüm 0 = boş önek her çağrıda hazır).
  stampCounter++;
  t.nSum[0] = 0;
  t.nMis[0] = 0;
  t.nPick[0] = -1;
  t.nStamp[0] = stampCounter;
  return t;
}

/** Mevkinin oyuncu puanları ve ilk `TOP` oyuncunun sırası (ilk istekte kurulur). */
function columnOf(t: ScoreTable, pos: number): void {
  const n = t.n;
  const { squad, rows, condF, sharpF, scores, orders } = t;
  const base = pos * n;
  const ob = pos * TOP;
  const cap = n < TOP ? n : TOP;
  let len = 0;
  const ft = familiarityTable();
  for (let i = 0; i < n; i++) {
    const p = squad[i]!;
    const row = rows[i]!;
    let r = row[pos]!;
    if (r !== r) r = cachedRating(row, p.attrs, pos);
    const fv = p.pos[pos]!;
    const v = r * (ft[fv] ?? familiarity(fv)) * condF[i]! * sharpF[i]!;
    scores[base + i] = v;
    // Azalan puan, eşitlikte küçük dizin önce: yeni oyuncu eşit puanlıların arkasına girer (dizinler artarak gelir).
    if (len === cap && v <= scores[base + orders[ob + len - 1]!]!) continue;
    let k = len < cap ? len : len - 1;
    while (k > 0 && scores[base + orders[ob + k - 1]!]! < v) {
      orders[ob + k] = orders[ob + k - 1]!;
      k--;
    }
    orders[ob + k] = i;
    if (len < cap) len++;
  }
  t.topLen[pos] = len;
}

/** Yerleşim ağacı düğümünün açgözlü yerleştirmesi (öneklerin sonucu paylaşılır; toplam puan sırası yerleşimdeki ile aynı). */
function fitNode(t: ScoreTable, trie: FitTrie, node: number): void {
  if (t.nStamp[node] === stampCounter) return;
  const par = trie.parent[node]!;
  fitNode(t, trie, par);
  const pos = trie.pos[node]!;
  if (t.topLen[pos]! < 0) columnOf(t, pos);
  const ob = pos * TOP;
  const len = t.topLen[pos]!;
  let best = -1;
  for (let j = 0; j < len; j++) {
    const idx = t.orders[ob + j]!;
    let taken = false;
    for (let a = par; a > 0; a = trie.parent[a]!) if (t.nPick[a] === idx) { taken = true; break; }
    if (!taken) {
      best = idx;
      break;
    }
  }
  if (best < 0 && len < t.n) {
    // Ilk `TOP` oyuncunun hepsi alınmış (11 yerlik yerleşimde olmaz): kalan en yüksek puanlıyı tara.
    let bestScore = -Infinity;
    const base = pos * t.n;
    for (let i = 0; i < t.n; i++) {
      let taken = false;
      for (let a = par; a > 0; a = trie.parent[a]!) if (t.nPick[a] === i) { taken = true; break; }
      if (!taken && t.scores[base + i]! > bestScore) {
        bestScore = t.scores[base + i]!;
        best = i;
      }
    }
  }
  let sum = t.nSum[par]!;
  let misfit = t.nMis[par]!;
  if (best < 0) misfit++;
  else {
    sum += t.scores[pos * t.n + best]!;
    if ((t.squad[best]!.pos[pos] ?? 0) < AI.minFam) misfit++;
  }
  t.nSum[node] = sum;
  t.nMis[node] = misfit;
  t.nPick[node] = best;
  t.nStamp[node] = stampCounter;
}

/** Son `squadFit` çağrısının yatkın olmayan yer sayısı (çağıran toplamı okur, sayıyı buradan alır; dizi üretilmez). */
let fitMisfit = 0;

/**
 * Açgözlü ilk 11 uyumu: her mevkiye kalan en uygun oyuncu (toplam seçim puanı); yatkın olmayan yer sayısı `fitMisfit`e
 * yazılır. Aynı çağrıdaki yerleşimler ortak mevki öneklerinin sonucunu paylaşır.
 */
function squadFit(p: ShapeProfile, t: ScoreTable): number {
  const trie = fitTrie();
  const node = trie.leaf.get(p)!;
  fitNode(t, trie, node);
  fitMisfit = t.nMis[node]!;
  return t.nSum[node]!;
}

/** Bir yerleşimde kadronun yatkın oyuncu bulamadığı mevki sayısı (sert elemenin ölçüsü; test ve ölçüm için). */
export function shapeMisfit(squad: readonly Player[], formation: number, variant: number): number {
  squadFit(profile(formation, variant), scoreTable(squad));
  return fitMisfit;
}

/** Açgözlü ilk 11 uyumunun toplam puanı ve yatkın olmayan yer sayısı (test ve ölçüm için). */
export function shapeFit(squad: readonly Player[], formation: number, variant: number): [number, number] {
  const sum = squadFit(profile(formation, variant), scoreTable(squad));
  return [sum, fitMisfit];
}

/**
 * İki yerleşimin yapısal uzaklığı (hocanın anlayışına uzaklık): savunmacı, stoper, ön libero, forvet ve hücumcu sayısı
 * farkları ile merkez / kanat ağırlığı farkı (ağırlıklar `AI.dist`).
 */
export function shapeDistance(a: ShapeProfile, b: ShapeProfile): number {
  const w = AI.dist;
  return w[0]! * Math.abs(a.defenders - b.defenders) + w[1]! * Math.abs(a.centreBacks - b.centreBacks) + w[2]! * Math.abs(a.dm - b.dm) +
    w[3]! * Math.abs(a.strikers - b.strikers) + w[4]! * Math.abs(a.attackers - b.attackers) + w[5]! * Math.abs(a.central - b.central) +
    w[6]! * Math.abs(a.wide - b.wide);
}

/** Yerleşimin bir diziliş ailesine (herhangi bir varyantına) en kısa yapısal uzaklığı. */
function familyDistance(p: ShapeProfile, formation: number): number {
  // Saf ve statik (yerleşim profilleri ve ağırlıklar değişmez): (profil, aile) başına bir kez hesaplanır.
  const slot = (p.formation * 16 + p.variant) * FORMATIONS.length + formation;
  const known = familyDistCache.get(p);
  if (known !== undefined) {
    const hit = known[formation]!;
    if (!Number.isNaN(hit)) {
      if (familyAudit.on) {
        familyAudit.hits++;
        if (hit !== familyDistanceRaw(p, formation)) throw new Error(`aile uzaklığı belleği eskidi: ${slot}`);
      }
      return hit;
    }
  }
  const value = familyDistanceRaw(p, formation);
  let row = known;
  if (row === undefined) {
    row = new Float64Array(FORMATIONS.length).fill(Number.NaN);
    familyDistCache.set(p, row);
  }
  row[formation] = value;
  return value;
}

const familyDistCache = new WeakMap<ShapeProfile, Float64Array>();
/** Hata ayıklama: bellekten okunan uzaklık baştan hesaplananla karşılaştırılır (testler açar; üretimde kapalı). */
export const familyAudit = { on: false, hits: 0 };

function familyDistanceRaw(p: ShapeProfile, formation: number): number {
  let best = Infinity;
  const n = FORMATIONS[formation]?.variants.length ?? 0;
  const row = shapeProfiles()[formation];
  for (let v = 0; v < n; v++) best = Math.min(best, shapeDistance(p, row?.[v] ?? row![0]!));
  return best;
}

/** Maç önü seçimin bağlamı: ev / deplasman, rövanşta toplamda geride olmak, Avrupa yükü (tam motor ve hızlı model aynı). */
export function shapeContext(state: GameState, club: Club, fixture: Fixture | undefined, loaded: boolean): ShapeContext {
  if (!fixture) return { home: true, mustWin: false, loaded };
  const leg = fixture.cup >= 0 ? returnLegOf(state, fixture, club.id) : null;
  return { home: fixture.home === club.id, mustWin: leg !== null && leg.lead < 0, loaded };
}

/** Kadronun en iyi "koşan sekizi" (dayanıklılık + çalışkanlık + topsuz oyun; 1..20 ortalaması − 12, sınırlı). */
function runnerEdge(squad: readonly Player[]): number {
  let best = 0;
  for (const p of squad) {
    if ((p.pos[P.MC] ?? 0) < 15) continue;
    // İç ölçek (10..200) → ekran ölçeği (1..20) (M1b düzeltmesi: önceden her kadro sınırda, 2, çıkıyordu).
    const v = (p.attrs[A.stamina]! + p.attrs[A.workRate]! + p.attrs[A.offTheBall]!) / 30;
    if (v > best) best = v;
  }
  return best === 0 ? 0 : Math.max(-2, Math.min(2, (best - 12) / 2));
}

/**
 * Kanat oyuncusu kalitesi (M1b): kanat mevkilerine yatkın (≥15) oyuncuların en iyi ikisinin orta + hız + çalım
 * ortalaması, ekran ölçeğinde 12'den sapma / 4 (−1..1). Gerçek kanatçılar çizgide oynar; yoksa dar varyant mantıklıdır.
 */
function wingEdge(squad: readonly Player[]): number {
  const v: number[] = [];
  for (const p of squad) {
    if (Math.max(p.pos[P.ML] ?? 0, p.pos[P.MR] ?? 0, p.pos[P.AML] ?? 0, p.pos[P.AMR] ?? 0) < 15) continue;
    v.push((p.attrs[A.crossing]! + p.attrs[A.pace]! + p.attrs[A.dribbling]!) / 30);
  }
  if (v.length === 0) return -1;
  v.sort((a, b) => b - a);
  const top = v.slice(0, 2);
  return Math.max(-1, Math.min(1, (top.reduce((a, b) => a + b, 0) / top.length - 12) / 4));
}

const flankMidCache = new Map<number, number>();
/** Orta saha hattında çizgiye yakın oyuncu sayısı (bek + kanat orta sahası ikilisi kanadı ikiye katlar). */
function flankMids(p: ShapeProfile): number {
  const key = p.formation * 16 + p.variant;
  let n = flankMidCache.get(key);
  if (n === undefined) {
    n = 0;
    for (const s of layoutOf({ formation: p.formation, variant: p.variant })) {
      if (s.pos === P.ML || s.pos === P.MR || ((s.pos === P.AML || s.pos === P.AMR) && Math.abs(s.x - 0.5) >= 0.3)) n++;
    }
    flankMidCache.set(key, n);
  }
  return n;
}

/**
 * Hocanın bu maç için dizilişi ve varyantı. `squad`: seçilebilir oyuncular (cezalı / sakat hariç), `ctx`: maçın durumu
 * (eski çağrılarda yalnızca Avrupa yükü). Hocası olmayan kulüp ya da kısa kadro için mevcut yerleşim döner.
 */
export function chooseShape(state: GameState, club: Club, opponent: Club | undefined, squad: readonly Player[], ctx: ShapeContext | boolean): ShapeChoice {
  const c: ShapeContext = typeof ctx === 'boolean' ? { home: true, mustWin: false, loaded: ctx } : ctx;
  const t = club.tactic;
  const keep: ShapeChoice = { formation: t.formation, variant: t.variant, why: SHAPE_WHY.keep as number, candidates: 1, score: 0 };
  const m = managerOf(state, club);
  if (!m || squad.length < 11) return keep;
  const main = m.formation;
  const alt = m.alt ?? m.formation;
  const table = scoreTable(squad);
  const current = profile(t.formation, t.variant);
  // Şu anki yerleşimin uyumu bir kez hesaplanır (aday döngüsünde de aynı değer kullanılır).
  const currentSum = squadFit(current, table);
  const currentMisfit = fitMisfit;
  const fitNow = Math.max(1, currentSum);
  const base = profile(main, 0);
  // Rakip: sahada görülen dizilişi, pres ve pas oyunu, açıklanan ilk 11'in gücü (gizli talimat değil).
  const seen = opponent ? estimateStyle(state, club, opponent) : null;
  const oppShape = seen && seen.formation >= 0 ? profile(seen.formation, 0) : null;
  const own = xiStrength(state, t);
  const gap = opponent && own > 0 ? Math.max(-0.3, Math.min(0.3, xiStrength(state, opponent.tactic) / own - 1)) : 0;
  const adapt = m.adapt;
  // Anlayışın ağırlığı: uyumu az hoca inandığı şekilden uzaklaşmaya daha çok direnir.
  const belief = AI.phil * (6 - adapt) / 5;
  const lean = 3 - m.mentality + (3 - m.risk) * 0.5;
  const runner = runnerEdge(squad);
  const wing = wingEdge(squad);
  const away = c.home ? 0 : 1;
  let best = keep;
  let bestScore = -Infinity;
  let candidates = 0;
  const parts = new Float64Array(PARTS);
  FORMATIONS.forEach((f, formation) => {
    for (let variant = 0; variant < f.variants.length; variant++) {
      const p = profile(formation, variant);
      const isNow = formation === t.formation && variant === t.variant;
      // Tek sert eleme: kadro bu yerleşimi kuramıyor (yatkın oyuncu bulunamayan mevki `misfit`ten çok).
      const fitSum = isNow ? currentSum : squadFit(p, table);
      const misfit = isNow ? currentMisfit : fitMisfit;
      if (!isNow && misfit > AI.misfit) continue;
      candidates++;
      parts.fill(0);
      parts[SHAPE_WHY.squad] = fitSum / fitNow - 1;
      // Hocanın anlayışı: inandığı ailelere yapısal uzaklık (ikinci aile biraz daha uzak sayılır) ve tam tutan aile payı.
      const dist = Math.min(familyDistance(p, main), familyDistance(p, alt) + AI.altGap);
      const fam = formation === main || formation === twinOf(main) ? AI.famMain : formation === alt || formation === twinOf(alt) ? AI.famAlt : 0;
      // Bildiğini oynamak: şu anki yerleşime pay (uyumu az hoca daha çok bağlıdır); aynı dizilişin öbür varyantı çeyreğini alır.
      const stick = formation === t.formation ? (variant === t.variant ? 1 : 0.25) * AI.famMain * (6 - adapt) / 10 : 0;
      parts[SHAPE_WHY.style] = fam - belief * dist + AI.style * (lean * (p.defIndex - base.defIndex) + (2 - m.passing) * (p.central - base.central));
      let opp = 0;
      if (oppShape) {
        // Merkezde sayıca geri kalmamak (eşitlikten sonrası ödül değil: M1b, yoksa en dar varyant hep kazanıyordu); dar
        // oynayan rakibe karşı çizgideki oyuncu boş kanadı kullanır; iki forvete karşı üç stoper; kanat oyunlu rakibe
        // kanadı da kapatan savunma.
        opp += AI.opp * adapt * Math.max(-2, Math.min(0, p.central - oppShape.central));
        if (oppShape.wide <= 1) opp += AI.opp * adapt * 0.25 * Math.min(4, p.wide);
        if (oppShape.strikers >= 2) opp += AI.opp * adapt * (p.centreBacks >= 3 ? 1 : -0.5);
        if (oppShape.strikers <= 1 && p.centreBacks >= 3) opp -= AI.opp * adapt * 0.5;
        // Kanadı kapatmanın üç yolu (M1b): beşli savunma, üç kanat oyuncusu ya da bek + kanat orta sahası ikilisi
        // (kanat beki olmayan kadro dörtlü savunmayla da kanadı ikiye katlar).
        const cover = p.defenders >= 5 || p.wide >= 3 || flankMids(p) >= 2;
        opp += AI.opp * adapt * 0.5 * Math.max(-2, Math.min(2, oppShape.wide - 2)) * (cover ? 1 : -0.5);
      }
      if (seen) {
        // Yoğun pres gösteren rakibe ön libero (top çıkışı); uzun oynayan rakibe üç stoper.
        if (seen.pressing === 3) opp += AI.opp * adapt * (p.dm >= 1 ? 1 : -0.5);
        if (seen.passing === 3) opp += AI.opp * adapt * (p.centreBacks >= 3 ? 0.5 : 0);
      }
      opp += AI.edge * gap * (p.defIndex - base.defIndex) / 3;
      parts[SHAPE_WHY.opponent] = opp;
      // Kanatçı kalitesi: çizgideki her oyuncuya pay (iyi kanatçı) ya da bedel (kanatçı yok); aynı mevkili temel / dar
      // varyant arasında kadronun kendisi seçtirir.
      parts[SHAPE_WHY.squad] = parts[SHAPE_WHY.squad]! + AI.wing * wing * p.wide;
      if (formation === 2) parts[SHAPE_WHY.twin] = AI.twin * runner;
      if (formation === 13) parts[SHAPE_WHY.twin] = -AI.twin * runner;
      if (formation === 21) parts[SHAPE_WHY.twin] = AI.twin * (3 - m.risk);
      if (formation === 17) parts[SHAPE_WHY.twin] = -AI.twin * (3 - m.risk);
      if (c.loaded) parts[SHAPE_WHY.load] = -AI.load * (p.attackers + p.strikers);
      // Durum: deplasmanda biraz daha savunma ağırlığı; kazanmak zorunda olan forvet ve hücumcu ekler.
      parts[SHAPE_WHY.situation] = AI.away * away * (p.defIndex - base.defIndex) / 3 + (c.mustWin ? AI.mustWin * (p.strikers + p.attackers * 0.5) : 0);
      let total = 0;
      for (let k = 0; k < PARTS; k++) total += parts[k]!;
      const score = total + stick;
      if (score > bestScore + 1e-9) {
        bestScore = score;
        let why: number = SHAPE_WHY.squad;
        for (let k = 1; k < parts.length; k++) if (k !== SHAPE_WHY.keep && Math.abs(parts[k]!) > Math.abs(parts[why]!)) why = k;
        best = { formation, variant, why, candidates: 0, score };
      }
    }
  });
  const same = best.formation === t.formation && best.variant === t.variant;
  return { ...best, why: same ? SHAPE_WHY.keep : best.why, candidates };
}
