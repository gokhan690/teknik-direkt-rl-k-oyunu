/**
 * Maç istatistiğinden özellik hesabı (V4.1 V1): dokuz aile, her birinin ayrı yöntemi.
 *
 *   pas · bitiricilik · hız · top sürme · savunma · fizik · hava topu · kalecilik · zihinsel
 *
 * Girdi oyuncunun sezon kayıtlarıdır (`PackSeasonStats`, `seasonStats.ts`); çıktı her özellik için tam sayı tahmin ve
 * kanıtıdır (hangi ölçütler, kaç dakika, hangi sezonlar, güven, uyarı işaretleri). Saf hesaptır; yalnızca + − × ÷ kullanır.
 *
 * Ortak kurallar (her aile aynı makineyi kullanır; aileyi ayıran ölçütleri, mevki tabanları ve ölçekleridir):
 *
 *  1. Her kayıt 90 dakikaya çevrilir. Dakika yoksa maç sayısı × `MIN_PER_APP` kullanılır ve güven düşer.
 *  2. Mevki: her ölçütün mevki grubuna göre olağan değeri (taban) vardır; oran ya da fark bu tabana göre okunur.
 *     Tabanı 0 olan mevkide ölçüt kullanılmaz (kalecinin golü, stoperin kurtarışı).
 *  3. Topa sahip olma: topla yapılan iş 50/sahip olma, topsuz yapılan iş 50/(100 − sahip olma) ile çarpılır
 *     (sınır ±%35). Pas isabeti sahip olma oranındaki her puan için 0,25 puan düzeltilir.
 *  4. Lig düzeyi: tabana eşit üretim o ligin olağan oyuncusunun özelliğine (`ovrToCa(lvl)`) karşılık gelir; güçlü ligde
 *     aynı üretim daha yüksek özellik demektir. Düzeyi verilmemiş kayıt orta düzey sayılır ve güveni düşer.
 *     Hız ve dayanıklılık (izleme ölçümü) mutlak ölçektir: lig düzeyine bağlı değildir.
 *  5. Sezonlar: oyunun başlangıcından önceki son tamamlanmış sezon (`refSeasonFor(başlangıç yılı)`) 1, her eski sezon
 *     0,6 ile çarpılır; ondan 4 sezondan eskisi kullanılmaz. Sürmekte olan sezonun kaydı da 1 sayılır. Yakınlık kayıtların en yeni sezonundan ÖLÇÜLMEZ:
 *     tek başına kalmış eski bir sezon yeni sayılmaz. Ağırlık hem tahmini hem güveni belirler.
 *  6. Küçük örnek büzülmesi: güven k = E / (E + K). E ağırlıklı maruziyettir (dakika ya da deneme sayısı); K, ölçütün
 *     gürültüsüne göre seçilir. Seyrek olaylarda K beklenen olay sayısından çıkar (K = 90 × P / taban): stoperin golü
 *     gibi nadir olay az bilgi taşır. Gösterilen değer öncül + k × (ham − öncül); öncül, ligin olağan oyuncusudur.
 *     Oyun içinde öncül, oyuncunun profil tahminidir (bkz. `world/packPlayer.ts`).
 *  6b. Çekme sınırı (V4.1 V1b): güven ne olursa olsun çekme |güven × (ham − öncül)| kanıtın büyüklüğüyle sınırlıdır
 *     (`pullCap`, katsayılar `BALANCE.statEvidence`): dakika, sezon sayısı, düzeyin bilinip bilinmediği ve dakikanın
 *     ölçülüp ölçülmediği sınırı büyütür ya da küçültür. Tek turnuvanın 1.000–2.000 dakikası bir özelliği 1–2 puandan
 *     fazla oynatamaz.
 *  6c. Yalnız maç + gol kanıtı (`countsOnly`: ansiklopedi kariyer tablosu, dakika yok): yalnız bitiricilik hesaplanır,
 *     yalnız hücum mevkilerinde; güven `countsOnlyConfCap` ile sınırlıdır ("hesaplandı" olmaz), sınır ayrıca küçülür.
 *     Maç sayısı sakatlık ile kadro dışı kalmayı ayıramaz: dayanıklılık/sakatlık özelliklerine bağlanmaz.
 *  7. Bir özelliği birden çok ölçüt besliyorsa ham değer güvenle ağırlıklı ortalamadır; güven ağırlıkların toplamıdır.
 *     Eksik ölçüt güveni düşürür (eksik parça güven getirmez).
 *  8. Güveni `COMPUTED_CONF` ve üstü olan sonuç "İstatistikten hesaplandı" sayılır. Dolaylı gösterge (`proxy`: ör. ikili
 *     mücadeleden güç, hava topundan sıçrama) en çok `PROXY_CAP` güven alır: değer biraz çekilir ama tahmin kalır.
 *  9. Hız ailesi yalnızca izleme ölçümüyle (en yüksek hız, sprint) çalışır; ölçüm yoksa aile "yalnız tahmin" döner.
 * 10. Piyasa değeri, ücret, güç ya da potansiyel girdi DEĞİLDİR: hesap yalnız maç sayılarını okur. Bu yüzden değerden
 *     güç türetip aynı güçle değeri doğrulama döngüsü kurulamaz.
 *
 * Yöntem sabitleri (tabanlar, K) oyun dengesi katsayısı değil, ölçümün tanımıdır; `world/statAttrs.ts` ile aynı düzende
 * burada durur.
 */

import { BALANCE } from '../balance';
import { clamp } from '../core/detMath';
import { A, ATTR_MAX, ATTR_MIN, POS_KEYS } from '../model/attrs';
import { ovrToCa } from '../player/scale';
import { SEASON_METRICS, type PackSeasonStats, type SeasonMetric } from './seasonStats';

export const STAT_FAMILIES = ['passing', 'finishing', 'pace', 'dribbling', 'defending', 'physical', 'aerial', 'goalkeeping', 'mental'] as const;
export type StatFamily = (typeof STAT_FAMILIES)[number];

/**
 * Kanıt işaretleri: `minutesFromApps` dakika maç sayısından tahmin edildi; `pensUnknown` penaltı golü ayrılamadı;
 * `noLevel` lig düzeyi verilmemiş; `noPossession` topa sahip olma verilmemiş; `proxy` dolaylı gösterge; `tracking`
 * izleme ölçümü kullanıldı; `countsOnly` kanıt yalnız maç ve gol sayısıdır (dakika ve olay verisi yok).
 */
export const EVIDENCE_FLAGS = ['minutesFromApps', 'pensUnknown', 'noLevel', 'noPossession', 'proxy', 'tracking', 'countsOnly'] as const;
export type EvidenceFlag = (typeof EVIDENCE_FLAGS)[number];

/** Varsayılan lig düzeyi (`world/statAttrs.ts` ile aynı). */
export const METHOD_REF_LEVEL = 68;
/** Dakikası bilinmeyen kayıtta maç başına varsayılan dakika. */
export const MIN_PER_APP = 70;
/**
 * Yakınlığın ölçüldüğü varsayılan sezon: oyunun başlangıç sezonundan önceki, son TAMAMLANMIŞ sezon (`sim/newGame.ts`
 * START_YEAR − 1; test eşitliği zorlar). Oyun üretimi bunu başlangıç yılından açıkça verir (`refSeasonFor`).
 */
export const DEFAULT_REF_SEASON = 2025;

/** Başlangıç yılı verilen kariyerde yakınlığın ölçüldüğü sezon (son tamamlanmış sezon). */
export function refSeasonFor(startYear: number): number {
  return startYear - 1;
}
/** Yalnız maç/gol kanıtında kullanılabilen ölçütler (bunların dışında ölçüt taşıyan kayıt olay verisidir). */
export const COUNT_METRICS: readonly SeasonMetric[] = ['apps', 'starts', 'goals'];
/** Her eski sezonun ağırlık çarpanı ve kullanılan en eski sezon farkı. */
export const RECENCY = 0.6;
export const MAX_SEASON_AGE = 4;
/** "İstatistikten hesaplandı" için gereken en düşük güven (0..100). */
export const COMPUTED_CONF = 50;
/** Dolaylı göstergenin alabileceği en yüksek güven. */
export const PROXY_CAP = 30;
/** Oran ölçütlerinde (−1..1 arası sapma) iç ölçekte en büyük fark (±9 ekran puanı). */
const SPREAD = 90;
/** Topa sahip olma çarpanının sınırı. */
const POSS_CAP = 0.35;
/** Pas isabetinde topa sahip olmanın her puanı için yüzde düzeltmesi. */
const PASS_POSS = 0.25;

/** Mevki grubu: 0 kaleci, 1 stoper, 2 bek/kanat bek, 3 ön libero, 4 merkez orta saha, 5 kanat, 6 ofansif orta saha, 7 forvet. */
const GROUP: readonly number[] = [0, 2, 1, 2, 2, 2, 3, 5, 4, 5, 5, 6, 5, 7];

export function posGroup(pos: number): number {
  return GROUP[pos] ?? 4;
}

type Get = (m: Partial<Record<SeasonMetric, number>>) => number | undefined;
const get = (k: SeasonMetric): Get => (m) => m[k];
/** Birden çok ölçütün (katsayılı) toplamı; hiçbiri yoksa tanımsız. */
const sum = (...parts: [SeasonMetric, number][]): Get => (m) => {
  let out = 0;
  let any = false;
  for (const [k, w] of parts) {
    const v = m[k];
    if (v !== undefined) {
      out += v * w;
      any = true;
    }
  }
  return any ? out : undefined;
};

/** Penaltısız gol (penaltı bilinmiyorsa bütün goller; işaretlenir). */
const npGoals: Get = (m) => (m.goals === undefined ? undefined : m.goals - (m.pens ?? 0));
/** Penaltısız şut: penaltı denemesi, yoksa penaltı golü düşülür. */
const npShots: Get = (m) => (m.shots === undefined ? undefined : Math.max(0, m.shots - (m.penAtt ?? m.pens ?? 0)));

interface RateSpec {
  kind: 'rate';
  val: Get;
  metrics: SeasonMetric[];
  /** Mevki grubuna göre 90 dakikadaki olağan değer. */
  base: readonly number[];
  /** Az olması iyi (top kaybı, faul). */
  inverse?: boolean;
  /** Topa sahip olma: 1 topla, −1 topsuz, 0 düzeltme yok. */
  side: number;
  /** Güvenin yarıya ulaştığı beklenen olay sayısı (K = 90 × P / taban). */
  events: number;
  /** Mutlak ölçek (lig düzeyinden bağımsız) ve iç ölçekte birim başına puan; verilmezse oransal okunur. */
  absolute?: number;
}

interface PctSpec {
  kind: 'pct';
  num: Get;
  den: Get;
  metrics: SeasonMetric[];
  base: readonly number[];
  /** Beklenen yüzdeyi kayda göre değiştiren işlev (ör. beklenen kurtarış). */
  expected?: (m: Partial<Record<SeasonMetric, number>>) => number | undefined;
  /** Yüzde puanı başına iç ölçek puanı. */
  points: number;
  /** Güvenin yarıya ulaştığı deneme sayısı. */
  half: number;
  /** Pas isabeti topa sahip olmaya göre düzeltilir. */
  possAdj?: boolean;
}

interface DiffSpec {
  kind: 'diff';
  /** (a − b) / den: ör. (penaltısız gol − penaltısız beklenen gol) / penaltısız şut. */
  a: Get;
  b: Get;
  den: Get;
  metrics: SeasonMetric[];
  base: readonly number[];
  points: number;
  half: number;
}

interface PeakSpec {
  kind: 'peak';
  val: Get;
  metrics: SeasonMetric[];
  base: readonly number[];
  /** Birim (km/sa) başına iç ölçek puanı. */
  points: number;
  /** Güvenin yarıya ulaştığı dakika. */
  half: number;
}

type Spec = RateSpec | PctSpec | DiffSpec | PeakSpec;

interface Recipe {
  attr: number;
  family: StatFamily;
  parts: { spec: Spec; w: number }[];
  proxy?: boolean;
  tracking?: boolean;
  /** Penaltı ayrımı gerekir (bitiricilik). */
  needsPens?: boolean;
}

const NO_GK = (xs: number[]): readonly number[] => [0, ...xs];
const OUTFIELD = (x: number): readonly number[] => [0, x, x, x, x, x, x, x];
const GK_ONLY = (x: number): readonly number[] => [x, 0, 0, 0, 0, 0, 0, 0];

const savePctExpected = (m: Partial<Record<SeasonMetric, number>>): number | undefined =>
  m.psxg !== undefined && m.shotsFaced !== undefined && m.shotsFaced > 0 ? clamp(100 * (1 - m.psxg / m.shotsFaced), 30, 95) : undefined;

/**
 * Bütün tarifler: aile → özellik → ölçütler. Tabanlar [GK, DC, bek, DM, MC, kanat, AMC, ST] sırasıyla; taban 0 = o mevki
 * grubunda bu tarif uygulanmaz. Kalecide yalnız kalecilik ailesi hesaplanır: öbür özellikleri kaleci profilinin düşük
 * ölçeğindedir, lig ortalamasına göre kurulan ham değer onları yanlışça yukarı çekerdi (ör. kalecinin uzun pası).
 */
const RECIPES: readonly Recipe[] = [
  // --- pas
  { attr: A.passing, family: 'passing', parts: [{ w: 1, spec: { kind: 'pct', num: get('passesCmp'), den: get('passes'), metrics: ['passes', 'passesCmp'], base: [0, 87, 80, 87, 85, 77, 79, 70], points: 4, half: 400, possAdj: true } }] },
  { attr: A.longPassing, family: 'passing', parts: [{ w: 1, spec: { kind: 'pct', num: get('longPassesCmp'), den: get('longPasses'), metrics: ['longPasses', 'longPassesCmp'], base: [0, 60, 50, 60, 58, 45, 50, 40], points: 2, half: 120 } }] },
  { attr: A.vision, family: 'passing', parts: [{ w: 1, spec: { kind: 'rate', val: get('keyPasses'), metrics: ['keyPasses'], base: NO_GK([0.25, 0.8, 0.7, 1.1, 1.5, 1.9, 1.0]), side: 1, events: 15 } }] },
  { attr: A.throughBalls, family: 'passing', parts: [{ w: 1, spec: { kind: 'rate', val: get('throughBalls'), metrics: ['throughBalls'], base: NO_GK([0.02, 0.05, 0.1, 0.15, 0.15, 0.25, 0.1]), side: 1, events: 6 } }] },
  {
    attr: A.crossing, family: 'passing', parts: [
      { w: 0.5, spec: { kind: 'rate', val: get('crossesCmp'), metrics: ['crossesCmp'], base: NO_GK([0.05, 0.7, 0.1, 0.3, 0.8, 0.4, 0.15]), side: 1, events: 15 } },
      { w: 0.5, spec: { kind: 'pct', num: get('crossesCmp'), den: get('crosses'), metrics: ['crosses', 'crossesCmp'], base: OUTFIELD(25), points: 2, half: 40 } },
    ],
  },
  // --- bitiricilik (penaltı ayrı)
  {
    attr: A.finishing, family: 'finishing', needsPens: true, parts: [
      { w: 0.6, spec: { kind: 'diff', a: npGoals, b: get('npxg'), den: npShots, metrics: ['goals', 'pens', 'npxg', 'shots'], base: OUTFIELD(1), points: 300, half: 120 } },
      { w: 0.4, spec: { kind: 'rate', val: npGoals, metrics: ['goals', 'pens'], base: NO_GK([0.04, 0.04, 0.05, 0.09, 0.2, 0.23, 0.38]), side: 1, events: 6 } },
    ],
  },
  { attr: A.penalties, family: 'finishing', parts: [{ w: 1, spec: { kind: 'pct', num: get('pens'), den: get('penAtt'), metrics: ['pens', 'penAtt'], base: OUTFIELD(76), points: 1, half: 15 } }] },
  {
    attr: A.offTheBall, family: 'finishing', parts: [
      { w: 0.6, spec: { kind: 'rate', val: get('npxg'), metrics: ['npxg'], base: NO_GK([0.04, 0.04, 0.05, 0.08, 0.2, 0.22, 0.38]), side: 1, events: 4 } },
      { w: 0.4, spec: { kind: 'rate', val: npShots, metrics: ['shots', 'penAtt'], base: NO_GK([0.5, 0.5, 0.7, 1.1, 1.9, 2.0, 2.7]), side: 1, events: 30 } },
    ],
  },
  // --- hız (yalnız izleme ölçümü)
  { attr: A.pace, family: 'pace', tracking: true, parts: [{ w: 1, spec: { kind: 'peak', val: get('topSpeed'), metrics: ['topSpeed'], base: [28, 32, 33.5, 31.5, 32, 34, 32.5, 33.5], points: 12, half: 270 } }] },
  { attr: A.acceleration, family: 'pace', tracking: true, proxy: true, parts: [{ w: 1, spec: { kind: 'rate', val: get('sprints'), metrics: ['sprints'], base: [2, 8, 14, 9, 11, 16, 12, 14], side: 0, events: 60, absolute: 40 } }] },
  // --- top sürme
  {
    attr: A.dribbling, family: 'dribbling', parts: [
      { w: 0.5, spec: { kind: 'rate', val: get('dribbles'), metrics: ['dribbles'], base: NO_GK([0.3, 0.8, 0.6, 0.9, 1.8, 1.6, 1.1]), side: 1, events: 20 } },
      { w: 0.5, spec: { kind: 'pct', num: get('dribbles'), den: get('dribbleAtt'), metrics: ['dribbles', 'dribbleAtt'], base: NO_GK([60, 55, 58, 55, 50, 52, 48]), points: 1.5, half: 60 } },
    ],
  },
  { attr: A.ballControl, family: 'dribbling', parts: [{ w: 1, spec: { kind: 'pct', num: get('dispossessed'), den: get('touches'), metrics: ['dispossessed', 'touches'], base: [0, 1, 2.5, 2, 2.3, 4, 3.5, 5], points: -8, half: 1500 } }] },
  { attr: A.firstTouch, family: 'dribbling', parts: [{ w: 1, spec: { kind: 'pct', num: get('miscontrols'), den: get('touches'), metrics: ['miscontrols', 'touches'], base: [0, 1, 2, 1.5, 1.8, 3, 2.8, 4.5], points: -8, half: 1500 } }] },
  // --- savunma (topsuz iş: topa sahip olmaya göre düzeltilir)
  {
    attr: A.tackling, family: 'defending', parts: [
      { w: 0.5, spec: { kind: 'rate', val: get('tackles'), metrics: ['tackles'], base: NO_GK([1.2, 1.5, 1.8, 1.4, 0.9, 0.8, 0.4]), side: -1, events: 25 } },
      { w: 0.5, spec: { kind: 'pct', num: get('tackles'), den: get('tackleAtt'), metrics: ['tackles', 'tackleAtt'], base: OUTFIELD(60), points: 1.5, half: 40 } },
    ],
  },
  { attr: A.marking, family: 'defending', parts: [{ w: 1, spec: { kind: 'rate', val: get('dribbledPast'), metrics: ['dribbledPast'], base: NO_GK([0.6, 0.9, 0.8, 0.8, 0.7, 0.6, 0.4]), inverse: true, side: -1, events: 20 } }] },
  { attr: A.positioning, family: 'defending', parts: [{ w: 1, spec: { kind: 'rate', val: sum(['interceptions', 1], ['blocks', 1]), metrics: ['interceptions', 'blocks'], base: NO_GK([2.2, 1.6, 1.8, 1.3, 0.8, 0.7, 0.4]), side: -1, events: 25 } }] },
  // --- fizik
  { attr: A.strength, family: 'physical', proxy: true, parts: [{ w: 1, spec: { kind: 'pct', num: get('duelsWon'), den: sum(['duelsWon', 1], ['duelsLost', 1]), metrics: ['duelsWon', 'duelsLost'], base: OUTFIELD(50), points: 1.5, half: 80 } }] },
  { attr: A.stamina, family: 'physical', tracking: true, parts: [{ w: 1, spec: { kind: 'rate', val: get('distance'), metrics: ['distance'], base: [5.5, 9.8, 10.3, 11, 11.2, 10.3, 10.8, 9.8], side: 0, events: 30, absolute: 25 } }] },
  // --- hava topu
  { attr: A.heading, family: 'aerial', parts: [{ w: 1, spec: { kind: 'pct', num: get('aerialWon'), den: sum(['aerialWon', 1], ['aerialLost', 1]), metrics: ['aerialWon', 'aerialLost'], base: NO_GK([62, 48, 52, 48, 38, 40, 42]), points: 2, half: 40 } }] },
  { attr: A.jumping, family: 'aerial', proxy: true, parts: [{ w: 1, spec: { kind: 'pct', num: get('aerialWon'), den: sum(['aerialWon', 1], ['aerialLost', 1]), metrics: ['aerialWon', 'aerialLost'], base: NO_GK([62, 48, 52, 48, 38, 40, 42]), points: 2, half: 40 } }] },
  // --- kalecilik
  { attr: A.reflexes, family: 'goalkeeping', parts: [{ w: 1, spec: { kind: 'pct', num: get('saves'), den: get('shotsFaced'), metrics: ['saves', 'shotsFaced', 'psxg'], base: GK_ONLY(70), expected: savePctExpected, points: 4, half: 60 } }] },
  { attr: A.commandCrosses, family: 'goalkeeping', parts: [{ w: 1, spec: { kind: 'rate', val: sum(['claims', 1], ['punches', 1]), metrics: ['claims', 'punches'], base: GK_ONLY(1.0), side: 0, events: 15 } }] },
  { attr: A.rushingOut, family: 'goalkeeping', parts: [{ w: 1, spec: { kind: 'rate', val: get('sweeps'), metrics: ['sweeps'], base: GK_ONLY(0.6), side: 0, events: 10 } }] },
  { attr: A.distribution, family: 'goalkeeping', parts: [{ w: 1, spec: { kind: 'pct', num: get('gkLongPassesCmp'), den: get('gkLongPasses'), metrics: ['gkLongPasses', 'gkLongPassesCmp'], base: GK_ONLY(45), points: 2, half: 100 } }] },
  { attr: A.penaltySaving, family: 'goalkeeping', parts: [{ w: 1, spec: { kind: 'pct', num: get('penSaved'), den: get('penFaced'), metrics: ['penSaved', 'penFaced'], base: GK_ONLY(20), points: 1, half: 12 } }] },
  // --- zihinsel
  { attr: A.workRate, family: 'mental', parts: [{ w: 1, spec: { kind: 'rate', val: sum(['pressures', 1], ['recoveries', 1]), metrics: ['pressures', 'recoveries'], base: NO_GK([14, 19, 23.5, 22.5, 20, 21, 17.5]), side: -1, events: 200 } }] },
  { attr: A.anticipation, family: 'mental', parts: [{ w: 1, spec: { kind: 'rate', val: sum(['interceptions', 1], ['recoveries', 1]), metrics: ['interceptions', 'recoveries'], base: NO_GK([6.2, 6, 7.7, 6.3, 4.5, 4.4, 2.7]), side: -1, events: 60 } }] },
  { attr: A.discipline, family: 'mental', parts: [{ w: 1, spec: { kind: 'rate', val: sum(['fouls', 1], ['yellows', 3], ['reds', 10]), metrics: ['fouls', 'yellows', 'reds'], base: NO_GK([1.5, 1.5, 2.1, 1.7, 1.4, 1.5, 1.8]), inverse: true, side: 0, events: 20 } }] },
  { attr: A.composure, family: 'mental', parts: [{ w: 1, spec: { kind: 'pct', num: get('passesPressCmp'), den: get('passesPress'), metrics: ['passesPress', 'passesPressCmp'], base: [0, 75, 70, 75, 74, 68, 70, 62], points: 2, half: 150 } }] },
];

/** Ailelerin hesapladığı özellikler (rapor ve test için). */
export function familyAttrs(family: StatFamily): number[] {
  return RECIPES.filter((r) => r.family === family).map((r) => r.attr);
}

export interface AttrEvidence {
  attr: number;
  family: StatFamily;
  /** Ligin olağan oyuncusuna doğru büzülmüş tahmin (iç ölçek 10..200, tam sayı). */
  value: number;
  /** Büzülmemiş ham tahmin (tam sayı). Oyun içinde öncül profil tahminidir: sonuç = öncül + güven × (ham − öncül). */
  raw: number;
  /** Ölçeğin öncülü (ligin olağan oyuncusu ya da mutlak ölçekte 100). */
  prior: number;
  /** Güven 0..100. */
  conf: number;
  /** Bu kanıtla izin verilen en büyük çekme (iç ölçek; `pullCap`). */
  cap: number;
  /** Güven eşiği aşıldı ve gösterge dolaylı değil: "İstatistikten hesaplandı". */
  computed: boolean;
  /** Kullanılan ölçütler (dosyada gerçekten bulunanlar, sözlük sırasıyla). */
  metrics: SeasonMetric[];
  /** Kullanılan kayıtların dakika toplamı (dakikası maç sayısından tahmin edilenler dâhil) ve sezonları. */
  minutes: number;
  seasons: number[];
  flags: EvidenceFlag[];
}

export type FamilyStatus = 'computed' | 'weak' | 'noData' | 'estimateOnly';

export interface FamilyResult {
  family: StatFamily;
  /** `computed`: en az bir özellik hesaplandı; `weak`: kanıt var ama eşiğin altında; `noData`: ölçüt yok;
   *  `estimateOnly`: hız ailesi ve izleme ölçümü yok (hız tahmin kalır). */
  status: FamilyStatus;
  attrs: AttrEvidence[];
}

interface Obs {
  rec: PackSeasonStats;
  /** Kayıt yalnız maç/gol sayısı taşıyor (dakikasız ansiklopedi satırı). */
  countsOnly: boolean;
  /** Sezon ağırlığı (yakınlık). */
  rho: number;
  minutes: number;
  fromApps: boolean;
  group: number;
  typical: number;
}

/** Topa sahip olma çarpanı (topla yapılan iş için 50/poss, topsuz iş için 50/(100−poss); sınırlı). */
export function possessionFactor(poss: number | undefined, side: number): number {
  if (poss === undefined || side === 0) return 1;
  const share = side > 0 ? poss : 100 - poss;
  return clamp(50 / share, 1 - POSS_CAP, 1 + POSS_CAP);
}

/** Sezon yakınlık ağırlığı: 0,6^(fark); fark `MAX_SEASON_AGE`'i aşarsa 0. */
export function recencyWeight(age: number): number {
  if (age > MAX_SEASON_AGE) return 0;
  let w = 1;
  for (let i = 0; i < age; i++) w *= RECENCY;
  return w;
}

const ratio = (x: number, b: number, inverse: boolean): number => (inverse ? (b - x) / (b + x) : (x - b) / (x + b));

/** Çekme sınırının girdisi: kanıtın büyüklüğü. Paylar 0..1 (dakikayla ağırlıklı). */
export interface EvidenceSize {
  minutes: number;
  seasons: number;
  noLevelShare: number;
  appsShare: number;
  countsOnly: boolean;
}

/** Kanıtın izin verdiği en büyük çekme (iç ölçek, ≥ 0). Katsayılar `BALANCE.statEvidence`. */
export function pullCap(size: EvidenceSize): number {
  const S = BALANCE.statEvidence;
  const factors = S.seasonFactor;
  const seasons = factors[Math.min(Math.max(0, Math.floor(size.seasons)), factors.length - 1)]!;
  let cap = S.pullMax * clamp(size.minutes / S.fullMinutes, 0, 1) * seasons;
  cap *= 1 - S.noLevelCut * clamp(size.noLevelShare, 0, 1);
  cap *= 1 - S.appsCut * clamp(size.appsShare, 0, 1);
  if (size.countsOnly) cap *= S.countsOnly;
  return cap;
}

/** Öncülden ham tahmine güveni kadar, ama en çok `cap` kadar çekilmiş değer (tam sayı, 10..200). */
export function pulledValue(prior: number, ev: Pick<AttrEvidence, 'raw' | 'conf' | 'cap'>): number {
  const pull = clamp((ev.conf * (ev.raw - prior)) / 100, -ev.cap, ev.cap);
  return clamp(Math.round(prior + pull), ATTR_MIN, ATTR_MAX);
}

interface Part {
  raw: number;
  k: number;
  exposure: number;
  used: Obs[];
  metrics: SeasonMetric[];
}

/** Bir ölçütün kayıtlar üzerinden ham değeri ve güveni. */
function evalSpec(spec: Spec, obs: readonly Obs[], flags: Set<EvidenceFlag>): Part | null {
  let wSum = 0;
  let rawSum = 0;
  let exposure = 0;
  let halfSum = 0;
  const used: Obs[] = [];
  const present = new Set<SeasonMetric>();
  for (const o of obs) {
    const m = o.rec.m;
    const b = spec.base[o.group]!;
    if (b <= 0) continue;
    let raw: number;
    let e: number;
    let half: number;
    if (spec.kind === 'rate') {
      const v = spec.val(m);
      if (v === undefined) continue;
      const rate = ((v * 90) / o.minutes) * possessionFactor(o.rec.poss, spec.side);
      if (spec.side !== 0 && o.rec.poss === undefined) flags.add('noPossession');
      raw = spec.absolute !== undefined ? 100 + spec.absolute * (rate - b) : o.typical + SPREAD * ratio(rate, b, spec.inverse === true);
      e = o.minutes;
      half = (90 * spec.events) / b;
    } else if (spec.kind === 'pct') {
      const n = spec.num(m);
      const d = spec.den(m);
      if (n === undefined || d === undefined || d <= 0) continue;
      let pct = (100 * n) / d;
      if (spec.possAdj) {
        if (o.rec.poss === undefined) flags.add('noPossession');
        else pct -= PASS_POSS * (o.rec.poss - 50);
      }
      const expected = spec.expected?.(m) ?? b;
      raw = o.typical + spec.points * (pct - expected);
      e = d;
      half = spec.half;
    } else if (spec.kind === 'diff') {
      const a = spec.a(m);
      const bb = spec.b(m);
      const d = spec.den(m);
      if (a === undefined || bb === undefined || d === undefined || d <= 0) continue;
      raw = o.typical + spec.points * ((a - bb) / d);
      e = d;
      half = spec.half;
    } else {
      const v = spec.val(m);
      if (v === undefined) continue;
      raw = 100 + spec.points * (v - b);
      e = o.minutes;
      half = spec.half;
    }
    for (const k of spec.metrics) if (m[k] !== undefined) present.add(k);
    const w = o.rho * e;
    if (w <= 0) continue;
    wSum += w;
    rawSum += w * raw;
    exposure += w;
    halfSum += w * half;
    used.push(o);
  }
  if (wSum <= 0) return null;
  const half = halfSum / wSum;
  const k = exposure / (exposure + half);
  return { raw: rawSum / wSum, k, exposure, used, metrics: [...present] };
}

/** Ölçek öncülü: en ağır kaydın ligindeki olağan oyuncu. */
function priorOf(used: readonly Obs[], absolute: boolean): number {
  if (absolute) return 100;
  let best = used[0]!;
  for (const o of used) if (o.rho * o.minutes > best.rho * best.minutes) best = o;
  return best.typical;
}

const toInt = (x: number): number => clamp(Math.round(x), ATTR_MIN, ATTR_MAX);

/**
 * Oyuncunun sezon kayıtlarından aile aile özellik tahmini. `pos` asıl mevki indeksidir (kayıtta mevki yazılmışsa o kaydın
 * mevkisi kullanılır). `refSeason` yakınlık ağırlığının ölçüldüğü sezondur: başlangıçtan önceki son tamamlanmış sezon
 * (verilmezse `DEFAULT_REF_SEASON`; kayıtların en yeni sezonu DEĞİL). Ondan sonraki (sürmekte olan) sezon 1 sayılır.
 */
export function statFamilies(seasons: readonly PackSeasonStats[] | undefined, pos: number, refSeason?: number): FamilyResult[] {
  const recs = seasons ?? [];
  const ref = refSeason ?? DEFAULT_REF_SEASON;
  const obs: Obs[] = [];
  for (const rec of recs) {
    const rho = recencyWeight(Math.max(0, ref - rec.season));
    if (rho <= 0) continue;
    const fromApps = rec.min === undefined;
    const minutes = rec.min ?? (rec.m.apps ?? 0) * MIN_PER_APP;
    if (minutes <= 0) continue;
    const p = rec.pos !== undefined ? (POS_KEYS as readonly string[]).indexOf(rec.pos) : pos;
    const countsOnly = fromApps && Object.keys(rec.m).every((k) => (COUNT_METRICS as readonly string[]).includes(k));
    obs.push({ rec, rho, minutes, fromApps, countsOnly, group: posGroup(p >= 0 ? p : pos), typical: ovrToCa(rec.lvl ?? METHOD_REF_LEVEL) });
  }
  // Kısa yol (sonuç aynıdır): yalnız maç/gol kaydı olan ve hücum mevkisinde olmayan oyuncuda hiçbir ölçüt kullanılamaz.
  const S0 = BALANCE.statEvidence;
  const idle = obs.every((o) => o.countsOnly && !(S0.countsOnlyGroups as readonly number[]).includes(o.group));
  // Yalnız maç/gol kaydı varsa bitiricilik dışındaki tariflerin kullanılabilir kaydı yoktur (kısa yol; sonuç aynıdır).
  const anyFull = obs.some((o) => !o.countsOnly);
  return STAT_FAMILIES.map((family): FamilyResult => {
    const attrs: AttrEvidence[] = [];
    if (idle) return { family, status: family === 'pace' ? 'estimateOnly' : 'noData', attrs };
    for (const recipe of RECIPES) {
      if (recipe.family !== family || (!anyFull && recipe.attr !== A.finishing)) continue;
      const flags = new Set<EvidenceFlag>();
      const parts: { part: Part; w: number; absolute: boolean }[] = [];
      // Yalnız maç/gol kaydı yalnız hücum mevkisinde bitiriciliğe kanıt olur; öbür özellikler için yok sayılır.
      const S = BALANCE.statEvidence;
      const usable = obs.filter((o) => !o.countsOnly || (recipe.attr === A.finishing && (S.countsOnlyGroups as readonly number[]).includes(o.group)));
      // Kullanılabilir kayıt yoksa hiçbir ölçüt değer vermez (kısa yol; sonuç aynıdır).
      if (usable.length === 0) continue;
      for (const { spec, w } of recipe.parts) {
        const part = evalSpec(spec, usable, flags);
        if (part) parts.push({ part, w, absolute: spec.kind === 'peak' || (spec.kind === 'rate' && spec.absolute !== undefined) });
      }
      if (parts.length === 0) continue;
      let num = 0;
      let den = 0;
      let k = 0;
      const used = new Set<Obs>();
      const metrics = new Set<SeasonMetric>();
      for (const { part, w } of parts) {
        num += w * part.k * part.raw;
        den += w * part.k;
        k += w * part.k;
        for (const o of part.used) used.add(o);
        for (const mk of part.metrics) metrics.add(mk);
      }
      const usedList = obs.filter((o) => used.has(o));
      const raw = den > 0 ? num / den : parts[0]!.part.raw;
      // Güveni düşüren durumlar: dakikası maç sayısından tahmin edilen pay, düzeyi bilinmeyen pay, ayrılamayan penaltı.
      let total = 0;
      let appsShare = 0;
      let noLevel = 0;
      let minutes = 0;
      for (const o of usedList) {
        const w = o.rho * o.minutes;
        total += w;
        minutes += o.minutes;
        if (o.fromApps) appsShare += w;
        if (o.rec.lvl === undefined) noLevel += w;
      }
      const countsOnly = usedList.length > 0 && usedList.every((o) => o.countsOnly);
      if (countsOnly) flags.add('countsOnly');
      if (total > 0) {
        if (appsShare > 0) flags.add('minutesFromApps');
        if (noLevel > 0) flags.add('noLevel');
        k *= 1 - (0.4 * appsShare) / total;
        k *= 1 - (0.15 * noLevel) / total;
      }
      if (recipe.needsPens && usedList.some((o) => o.rec.m.goals !== undefined && o.rec.m.pens === undefined)) {
        flags.add('pensUnknown');
        k *= 0.7;
      }
      if (recipe.tracking) flags.add('tracking');
      let conf = Math.round(100 * clamp(k, 0, 1));
      if (recipe.proxy) {
        flags.add('proxy');
        conf = Math.min(conf, PROXY_CAP);
      }
      if (countsOnly) conf = Math.min(conf, S.countsOnlyConfCap);
      const seasonsUsed = [...new Set(usedList.map((o) => o.rec.season))].sort((x, y) => x - y);
      const cap = pullCap({
        minutes, seasons: seasonsUsed.length, noLevelShare: total > 0 ? noLevel / total : 0, appsShare: total > 0 ? appsShare / total : 0, countsOnly,
      });
      const prior = priorOf(usedList, parts.every((x) => x.absolute));
      const rawInt = toInt(raw);
      const value = pulledValue(prior, { raw: rawInt, conf, cap });
      attrs.push({
        attr: recipe.attr, family, value, raw: rawInt, prior: toInt(prior), conf, cap: Math.round(cap * 10) / 10,
        computed: conf >= COMPUTED_CONF && recipe.proxy !== true && !countsOnly,
        metrics: [...metrics].sort((x, y) => SEASON_ORDER.get(x)! - SEASON_ORDER.get(y)!),
        minutes,
        seasons: seasonsUsed,
        flags: EVIDENCE_FLAGS.filter((f) => flags.has(f)),
      });
    }
    const status: FamilyStatus = attrs.some((x) => x.computed) ? 'computed' : attrs.length > 0 ? 'weak' : family === 'pace' ? 'estimateOnly' : 'noData';
    return { family, status, attrs };
  });
}

const SEASON_ORDER = new Map<SeasonMetric, number>(SEASON_METRICS.map((m, i) => [m, i]));

/** Bütün ailelerin özellik kanıtları tek listede (özellik indeksine göre artan). */
export function statEvidence(seasons: readonly PackSeasonStats[] | undefined, pos: number, refSeason?: number): AttrEvidence[] {
  return statFamilies(seasons, pos, refSeason).flatMap((f) => f.attrs).sort((a, b) => a.attr - b.attr);
}

/**
 * Etiket hesabında kullanılan mevki: paketteki asıl mevki, yoksa hattın tipik mevkisi (G → GK, D → DC, M → MC, F → ST).
 * Oyuncu üretimi mevkiyi hattan tohumla seçebilir; sezon kaydında mevki yazılıysa ikisi de kaydınkini kullanır.
 */
export function entryPos(p: string | undefined, line: string): number {
  const i = p !== undefined ? (POS_KEYS as readonly string[]).indexOf(p) : -1;
  if (i >= 0) return i;
  return line === 'G' ? 0 : line === 'D' ? 2 : line === 'M' ? 8 : 13;
}

/** "İstatistikten hesaplandı" sayılan özelliklerin indeksleri (artan). */
export function computedAttrs(seasons: readonly PackSeasonStats[] | undefined, pos: number, refSeason?: number): number[] {
  if (!seasons || seasons.length === 0) return [];
  // Yalnız maç/gol taşıyan kayıtlar hiçbir özelliği "hesaplandı" yapmaz (kısa yol; sonuç aynıdır).
  if (seasons.every((r) => r.min === undefined && Object.keys(r.m).every((k) => (COUNT_METRICS as readonly string[]).includes(k)))) return [];
  return statEvidence(seasons, pos, refSeason).filter((e) => e.computed).map((e) => e.attr);
}
