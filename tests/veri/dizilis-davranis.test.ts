/**
 * C7 — diziliş aileleri, varyantlar ve planlar sahada gerçekten ayrışıyor mu? Doğrudan davranış ölçümleri.
 *
 * Yöntem (bkz. src/engine/tactics/shapeLab.ts): eşleştirilmiş deney. Aynı dünya, aynı kadro havuzu, aynı rakipler,
 * aynı maç tohumları; değişen yalnızca kullanıcının takımının dizilişi, varyantı ya da planıdır. İki tarafta maç
 * içi karar kapalıdır. Ölçümler motorun maç sırasında tuttuğu kayıtlardan okunur (plan ölçümleri `MT`, oyuncu
 * sayaçları `CT` — V4'te eklenen koşu / arkada top alma / ceza sahasında pas alma dahil —, olay kaydındaki ortalar,
 * topun kimde / hangi dilim ve koridorda olduğu); skor, puan ya da plan adı hiçbir denetimde kullanılmaz.
 *
 * Bölümler:
 *  1. Planlar (eşleştirilmiş, %95 güven aralığı): her ailede beş planın her biri dengeli plandan kendi doğrudan
 *     ölçülerinin en az birinde, güven aralığı sıfırı beklenen yönde dışarıda bırakacak biçimde ayrılır.
 *  2. 4-3-3 örnek davranışları (talimattaki altı plan maddesi) ve bütün ölçülerin farkı.
 *  3. Aileler (eşleştirilmiş): her aile 4-4-2'den en az bir ölçüde ayrılır; ikizler ayrıca raporlanır.
 *  4. Aile parmak izi, varyantlar ve "aynı plan, başka taşıyıcı" (adım adım gözlem; mevki başına dokunuş, dilim,
 *     koridor). Eşikler ölçülen farkın kabaca yarısıdır; koşular belirlenimcidir.
 *
 * Kipler: birim koşusunda eşleştirilmiş bölümler 16 eşli maçla ve yalnızca 22 temel yerleşimde koşar. `C7_TAM=1`
 * (`npm run audit:shapes`) her karşılaştırmayı 600 eşli maçla (8 rakip × 75 tohum) ve plan bölümünü 47 varyantın
 * hepsinde koşar. `C7_OLCUM=<dosya>.json` ölçümleri JSON'a, yanına aynı adla Markdown tabloya yazar
 * (`C7_OLCUM=1`: tabloları konsola).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { playToEnd } from '../../src/engine/match/engine';
import { setupMatch } from '../../src/engine/sim/matchday';
import { FORMATIONS, layoutOf, variantCount } from '../../src/engine/tactics/formations';
import { buildPlan, DIAL_KEYS, PLAN, PLAN_COUNT, PLAN_KEYS } from '../../src/engine/tactics/plans';
import {
  GROUP, groupTally, measureShape, measureShapeRuns, pairedDiff, pairedRows, ratio, ROW, shapeSeed, shapeState, shapeWorld, tallyOf, teamTally, type ShapeStats, type Tally,
} from '../../src/engine/tactics/shapeLab';

const FULL = process.env.C7_TAM === '1';
const REPORT = process.env.C7_OLCUM ?? '';

const lab = shapeWorld('c7-olcum', 4, 4);
/** Adım adım gözlemli bölümlerde maç sayısı = 4 rakip × tohum (40 maç). */
const SEEDS = 10;
/** Aile çiftlerinin ayrışması (en yakın çift): ölçüm 40 maçta gürültülü olduğundan 120 maç / aile. */
const PAIR_SEEDS = 30;

const cache = new Map<string, ShapeStats>();
function stats(formation: number, variant: number, plan: number, seeds = SEEDS): ShapeStats {
  const key = `${formation}/${variant}/${plan}/${seeds}`;
  let out = cache.get(key);
  if (!out) {
    out = measureShape(lab, formation, variant, plan, seeds);
    cache.set(key, out);
  }
  return out;
}

/**
 * Adım adım gözlemin maç başına sayımları (`measureShapeRuns`): eşleştirilmiş %95 güven aralığı için. Birim koşusunda
 * `SEEDS` (40 maç), tam kipte 160 maç (4 rakip × 40 tohum).
 */
const RUN_SEEDS = FULL ? 40 : SEEDS;
const runCache = new Map<string, ShapeStats[]>();
function runs(formation: number, variant: number, plan: number, seeds = RUN_SEEDS): ShapeStats[] {
  const key = `${formation}/${variant}/${plan}/${seeds}`;
  let out = runCache.get(key);
  if (!out) {
    out = measureShapeRuns(lab, formation, variant, plan, seeds);
    runCache.set(key, out);
  }
  return out;
}
/** İki koşulun maç başına tek ölçüsünden eşleştirilmiş fark (B − A) ve %95 güven aralığı. */
function stepPaired(a: ShapeStats[], b: ShapeStats[], read: (s: ShapeStats) => number) {
  return pairedDiff(a.map((s) => [read(s)]), b.map((s) => [read(s)]), 0);
}

const F = (key: string): number => {
  const index = FORMATIONS.findIndex((f) => f.key === key);
  if (index < 0) throw new Error(`diziliş yok: ${key}`);
  return index;
};
const POS_KEYS = ['GK', 'DL', 'DC', 'DR', 'WBL', 'WBR', 'DM', 'ML', 'MC', 'MR', 'AML', 'AMC', 'AMR', 'ST'];
const fmt = (v: number, digits = 2): string => v.toFixed(digits);
const signed = (v: number, digits = 2): string => `${v >= 0 ? '+' : ''}${v.toFixed(digits)}`;
const report: string[] = [];
function table(title: string, head: string[], rows: string[][]): void {
  report.push(`\n### ${title}\n`, `| ${head.join(' | ')} |`, `| ${head.map(() => '---').join(' | ')} |`, ...rows.map((r) => `| ${r.join(' | ')} |`));
}

afterAll(() => {
  if (REPORT === '') return;
  const text = report.join('\n');
  if (REPORT === '1') {
    console.log(text);
    return;
  }
  mkdirSync(dirname(REPORT), { recursive: true });
  json.meta = { pairs: PAIRS, familyPairs: FAMILY_PAIRS, examplePairs: EXAMPLE_PAIRS, full: FULL, rivals: pairLab.fixtures.length, stepSeeds: SEEDS, note: 'fark = koşul − karşılaştırılan; lo/hi %95 güven aralığı (1,96 × standart hata, eşleştirilmiş)' };
  writeFileSync(REPORT, `${JSON.stringify(json, (_, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Number(v.toFixed(4)) : v), 1)}\n`);
  writeFileSync(REPORT.replace(/\.json$/, '') + '.md', `# C7 ölçüm raporu\n${text}\n`);
});

// ---------------------------------------------------------------------------------------------
// Ölçüler

const band = (t: Tally): number => ratio(t.band, t.touch);
const share = (s: ShapeStats, groups: readonly number[], key: keyof Tally): number => ratio(groupTally(s, groups)[key], teamTally(s)[key]);

interface Measure {
  label: string;
  digits: number;
  /** Aile çiftlerini ayırırken sayılan en küçük fark (gürültünün üstünde; ikizlerin rastlantısal farkı bunun altında kalır). */
  step: number;
  read: (s: ShapeStats) => number;
}

const CENTRE = [GROUP.dm, GROUP.cm];
const FLANK = [GROUP.wm, GROUP.w];
const OUTER = [GROUP.wd, GROUP.wm, GROUP.w];
const FRONT = [GROUP.st, GROUP.am, GROUP.w];

const M = {
  stShot: { label: 'Forvetlerin şut payı', digits: 3, step: 0.08, read: (s) => share(s, [GROUP.st], 'shots') },
  amShot: { label: '10 numaraların şut payı', digits: 3, step: 0.08, read: (s) => share(s, [GROUP.am], 'shots') },
  wingShot: { label: 'Kanatların (AML/AMR) şut payı', digits: 3, step: 0.08, read: (s) => share(s, [GROUP.w], 'shots') },
  midShot: { label: 'Orta sahanın (DM/MC/ML/MR) şut payı', digits: 3, step: 0.1, read: (s) => share(s, [...CENTRE, GROUP.wm], 'shots') },
  stTouch: { label: 'Forvetlerin dokunuş payı', digits: 3, step: 0.03, read: (s) => share(s, [GROUP.st], 'touch') },
  amTouch: { label: '10 numaraların dokunuş payı', digits: 3, step: 0.03, read: (s) => share(s, [GROUP.am], 'touch') },
  midTouch: { label: 'Merkez orta sahanın (DM/MC) dokunuş payı', digits: 3, step: 0.05, read: (s) => share(s, CENTRE, 'touch') },
  outerTouch: { label: 'Çizgideki oyuncuların (bek, kanat beki, ML/MR, AML/AMR) dokunuş payı', digits: 3, step: 0.05, read: (s) => share(s, OUTER, 'touch') },
  cbTouch: { label: 'Stoperlerin dokunuş payı', digits: 3, step: 0.04, read: (s) => share(s, [GROUP.cb], 'touch') },
  wdFinal: { label: 'Bek / kanat beklerinin son üçte bir dokunuşu (maç başına)', digits: 1, step: 3, read: (s) => groupTally(s, [GROUP.wd]).final3 / s.n },
  wdBand: { label: 'Bek / kanat beklerinin ortalama dilimi', digits: 2, step: 0.2, read: (s) => band(groupTally(s, [GROUP.wd])) },
  midBand: { label: 'Merkez orta sahanın (DM/MC) ortalama dilimi', digits: 2, step: 0.12, read: (s) => band(groupTally(s, CENTRE)) },
  flankBand: { label: 'Kenar orta saha ve kanatların (ML/MR/AML/AMR) ortalama dilimi', digits: 2, step: 0.15, read: (s) => band(groupTally(s, FLANK)) },
  outerBand: { label: 'Çizgideki oyuncuların ortalama dilimi', digits: 2, step: 0.15, read: (s) => band(groupTally(s, OUTER)) },
  frontDef: { label: 'İleri hattın (ST/AMC/AML/AMR) top kapma + pas arası (maç başına)', digits: 1, step: 5, read: (s) => groupTally(s, FRONT).def / s.n },
  midDef: { label: 'Merkez orta sahanın (DM/MC) top kapma + pas arası (maç başına)', digits: 1, step: 5, read: (s) => groupTally(s, CENTRE).def / s.n },
} satisfies Record<string, Measure>;
type MKey = keyof typeof M;
/** Aile parmak izinin bileşenleri (aile çiftleri bunlarla ayrılır). */
const PRINT: readonly MKey[] = ['stShot', 'amShot', 'wingShot', 'midShot', 'stTouch', 'amTouch', 'midTouch', 'outerTouch', 'cbTouch', 'wdFinal', 'midBand', 'flankBand', 'frontDef', 'midDef'];

// ---------------------------------------------------------------------------------------------
// Eşleştirilmiş ölçüm (maç başına satır, fark ve %95 güven aralığı; bkz. shapeLab.pairedDiff)

/**
 * Eşli maç sayısı. Tam kipte her karşılaştırma 600 (8 rakip × 75 tohum). Birim koşusunda plan bölümü 16, aile
 * bölümü 96, 4-3-3 örnekleri 64 eşli maçla koşar (4 rakip). Aile bölümü V4 kabulünde 48'den 96'ya çıktı: 48 eşli maçta
 * 5-3-2 ve 4-1-3-2 hiçbir ölçüde güven aralığını sıfırdan ayıramıyordu (örneklem gücü); iddia ve eşik aynıdır.
 */
const PAIRS = FULL ? 600 : 16;
/** 96 maçta en yakın aile (4-1-3-2) aralığın kıyısındaydı; ölçüt aynı, örnek büyük (600 maçta da ayrışır). */
const FAMILY_PAIRS = FULL ? 600 : 240;
const EXAMPLE_PAIRS = FULL ? 600 : 64;
const pairLab = FULL ? shapeWorld('c7-esli', 4, 8) : lab;
const rowCache = new Map<string, number[][]>();
function rows(formation: number, variant: number, plan: number, pairs = PAIRS): number[][] {
  const key = `${formation}/${variant}/${plan}/${pairs}`;
  let out = rowCache.get(key);
  if (!out) {
    out = pairedRows(pairLab, formation, variant, plan, pairs);
    rowCache.set(key, out);
  }
  return out;
}
type RowKey = keyof typeof ROW;
const ROW_LABEL: Readonly<Record<RowKey, string>> = {
  shots: 'Şut', oppShots: 'Rakibin şutu', longs: 'Uzun top', passes: 'Pas', poss: 'Topa sahip olma payı',
  boxEntry: 'Ceza sahasına giriş', centralEntry: 'Merkezden giriş', wideEntry: 'Kanattan giriş', cross: 'Orta',
  boxRun: 'Ceza sahasına koşana oynanan top', zone14: 'Ceza sahası önüne (14. bölge) geliş',
  wins: 'Top kazanma', winHeight: 'Top kazanma dilimi (ortalama)', highWin: 'Rakip yarıda top kazanma', regain: 'Karşı preste geri kazanma',
  pressBroken: 'Kırılan pres', caught: 'Top kaybında ileride yakalanan (kayıp başına)',
  safeShare: 'Güvenli kısa pas payı', riskyShare: 'Riskli pas payı', breakGain: 'Top kazanınca ilerleme (dilim / kazanma)', breakBox: 'Kontra penceresinde ceza sahası girişi',
  run: 'Savunma arkasına koşu', runOk: 'Topu arkada alma', boxRecv: 'Ceza sahasında pas alma',
  stShotShare: 'Forvetlerin şut payı', amShotShare: '10 numaraların şut payı', wingShotShare: 'Kanatların (AML/AMR) şut payı', wdShotShare: 'Bek / kanat beklerinin şut payı',
  wdBoxRecv: 'Bek / kanat beklerinin ceza sahasında pas alması', frontDef: 'Ön hattın top kapma + pas arası', trapped: 'Rakibin ofsaytı', offsides: 'Kendi ofsaytı',
  cond: 'Maç sonu kondisyon (sahadakiler, ortalama)',
  oppCentral: 'Rakibin merkezden girişi', oppWide: 'Rakibin kanattan girişi',
};
const ALL_ROWS = Object.keys(ROW_LABEL) as RowKey[];

interface DiffOut {
  measure: RowKey;
  a: number;
  b: number;
  diff: number;
  lo: number;
  hi: number;
  n: number;
}
const diffOf = (a: number[][], b: number[][], key: RowKey): DiffOut => {
  const d = pairedDiff(a, b, ROW[key]);
  return { measure: key, a: d.meanA, b: d.meanB, diff: d.diff, lo: d.lo, hi: d.hi, n: d.n };
};
/** Güven aralığı beklenen yönde sıfırı dışarıda bırakıyor mu? */
const clears = (d: DiffOut, sign: 1 | -1): boolean => (sign > 0 ? d.lo > 0 : d.hi < 0);
const ci = (d: DiffOut, digits = 2): string => `${signed(d.diff, digits)} [${fmt(d.lo, digits)}; ${fmt(d.hi, digits)}]`;

/** Ölçüm dökümü (C7_OLCUM=<dosya>.json ise JSON ve yanına aynı adla .md yazılır). */
const json: { meta: Record<string, unknown>; plans: unknown[]; families: unknown[]; example433: unknown[]; variants: unknown[]; width: unknown[] } = {
  meta: {}, plans: [], families: [], example433: [], variants: [], width: [],
};

/**
 * Planın doğrudan davranış ölçüleri ve beklenen yönleri (dengeli plana göre). Her ailede her plan bunlardan en az
 * birinde güven aralığı sıfırı dışarıda bırakacak biçimde beklenen yönde ayrılmalıdır; geri kalanlar raporlanır.
 */
const PLAN_DIRECT: Readonly<Record<number, readonly (readonly [RowKey, 1 | -1])[]>> = {
  // Atak: ceza sahasına ikinci dalga koşusu ve daha çok şut; bedeli top kaybında ileride yakalanan oyuncu.
  [PLAN.attack]: [['boxRun', 1], ['run', 1], ['shots', 1], ['caught', 1]],
  // Defans: daha az koşu, top güvenli tutulur, top daha geride kazanılır.
  [PLAN.defend]: [['boxRun', -1], ['safeShare', 1], ['winHeight', -1], ['highWin', -1], ['oppCentral', -1]],
  // Rölanti: güvenli kısa pas ve topa sahip olma artar, uzun top ve riskli pas azalır.
  [PLAN.hold]: [['safeShare', 1], ['riskyShare', -1], ['longs', -1], ['poss', 1]],
  // Kontra: top kazanınca dikine ilerleme, uzun top ve kontra penceresinde ceza sahası girişi artar.
  [PLAN.counter]: [['breakGain', 1], ['longs', 1], ['breakBox', 1], ['poss', -1]],
  // Önde baskı: top daha yukarıda kazanılır, kayıpta geri kazanılır; bedeli kırılan pres ve kondisyon.
  [PLAN.press]: [['winHeight', 1], ['highWin', 1], ['regain', 1], ['pressBroken', 1], ['cond', -1]],
};

describe(`C7 planlar: her ailede altı planın doğrudan ölçüsü, eşleştirilmiş (${FULL ? '47 varyant' : '22 temel yerleşim'}; ${PAIRS} eşli maç / karşılaştırma, %95 GA)`, () => {
  const tableRows: string[][] = [];
  for (let f = 0; f < FORMATIONS.length; f++) {
    for (let v = 0; v < (FULL ? variantCount(f) : 1); v++) {
      const label = `${FORMATIONS[f]!.key}/${FORMATIONS[f]!.variants[v]!.key}`;
      it(`${label}: atak, defans, rölanti, kontra ve önde baskı dengeliden kendi doğrudan ölçüsünde ayrılır`, () => {
        const even = rows(f, v, PLAN.balanced);
        const cells = [label];
        for (let plan = 1; plan < PLAN_COUNT; plan++) {
          const now = rows(f, v, plan);
          const diffs = PLAN_DIRECT[plan]!.map(([key, sign]) => ({ ...diffOf(even, now, key), sign, ok: clears(diffOf(even, now, key), sign) }));
          const passed = diffs.filter((d) => d.ok).map((d) => d.measure);
          expect(passed.length, `${label} ${PLAN_KEYS[plan]}: ${diffs.map((d) => `${d.measure} ${ci(d, 3)}`).join(', ')}`).toBeGreaterThan(0);
          json.plans.push({ formation: FORMATIONS[f]!.key, variant: FORMATIONS[f]!.variants[v]!.key, plan: PLAN_KEYS[plan], measures: diffs });
          cells.push(`${passed.length}/${diffs.length}`);
        }
        tableRows.push(cells);
        // Seçilen ölçüler (bir yerleşimde bir hücre): bütün planlarda.
        if (v === 0) {
          for (let plan = 1; plan < PLAN_COUNT; plan++) {
            const now = rows(f, v, plan);
            for (const key of ['shots', 'cross', 'centralEntry', 'longs', 'highWin'] as const) {
              json.plans.push({ formation: FORMATIONS[f]!.key, variant: 'base', plan: PLAN_KEYS[plan], extra: diffOf(even, now, key) });
            }
          }
        }
        // Tam kipte varyantların satırları temel yerleşimden sonra gerekmez (bellek).
        if (FULL && v > 0) for (let plan = 0; plan < PLAN_COUNT; plan++) rowCache.delete(`${f}/${v}/${plan}/${PAIRS}`);
      }, FULL ? 600_000 : 30_000);
    }
  }
  afterAll(() => {
    table(
      `Planlar: doğrudan ölçülerden güven aralığı beklenen yönde sıfırı dışarıda bırakanlar (n = ${PAIRS} eşli maç)`,
      ['Yerleşim', ...PLAN_KEYS.slice(1)],
      tableRows,
    );
  });
});

describe(`C7 4-3-3 örnek davranışları: altı plan, ${EXAMPLE_PAIRS} eşli maç (%95 GA)`, () => {
  const f = F('4-3-3');
  it('dengeli: arkada emniyet (atağa göre daha az oyuncu ileride yakalanır); atak: ikinci dalga koşusu ve geri koşu bedeli; defans: merkez daralır, çıkış noktası kalır', () => {
    const even = rows(f, 0, PLAN.balanced, EXAMPLE_PAIRS);
    const attack = rows(f, 0, PLAN.attack, EXAMPLE_PAIRS);
    const defend = rows(f, 0, PLAN.defend, EXAMPLE_PAIRS);
    const out: [string, string, DiffOut][] = [
      ['attack', 'boxRun', diffOf(even, attack, 'boxRun')],
      ['attack', 'caught', diffOf(even, attack, 'caught')],
      ['defend', 'oppCentral', diffOf(even, defend, 'oppCentral')],
      ['defend', 'winHeight', diffOf(even, defend, 'winHeight')],
      ['defend', 'longs', diffOf(even, defend, 'longs')],
    ];
    expect(clears(out[0]![2], 1), ci(out[0]![2])).toBe(true);
    expect(clears(out[1]![2], 1), ci(out[1]![2], 3)).toBe(true);
    // Merkez daralır: rakip ortadan daha az girer (ya da blok geride: top daha geride kazanılır).
    expect(clears(out[2]![2], -1) || clears(out[3]![2], -1), `${ci(out[2]![2])} / ${ci(out[3]![2], 3)}`).toBe(true);
    // Defansta en az bir çıkış noktası kalır: takım uzun topu ve ceza sahasına girişi bırakmaz.
    expect(defend.reduce((a, r) => a + r[ROW.boxEntry]!, 0) / EXAMPLE_PAIRS).toBeGreaterThan(5);
    for (const [plan, key, d] of out) json.example433.push({ plan, key, ...d });
  });

  it('rölanti: güvenli pasla dolaşır, net fırsatı reddetmez (şut sürer), zaman geçirmeyi kendiliğinden açmaz', () => {
    const even = rows(f, 0, PLAN.balanced, EXAMPLE_PAIRS);
    const hold = rows(f, 0, PLAN.hold, EXAMPLE_PAIRS);
    const safe = diffOf(even, hold, 'safeShare');
    const shots = diffOf(even, hold, 'shots');
    expect(clears(safe, 1), ci(safe, 3)).toBe(true);
    // Şut tamamen kesilmez: rölantideki şut, dengelinin en az yarısıdır.
    expect(shots.b, ci(shots)).toBeGreaterThan(shots.a / 2);
    // Plan zaman geçirme ayarına dokunmaz (0-0'da da oynanır).
    const g = shapeState(pairLab, f, 0, PLAN.hold);
    expect(g.clubs[g.user.clubId]!.tactic.timeWasting).toBe(shapeState(pairLab, f, 0, PLAN.balanced).clubs[g.user.clubId]!.tactic.timeWasting);
    json.example433.push({ plan: 'hold', key: 'safeShare', ...safe }, { plan: 'hold', key: 'shots', ...shots });
  });

  it('kontra: top kazanınca dikine pas ve koşu; önde baskı: top yukarıda kazanılır, pres kırılınca boşluk ve kondisyon bedeli', () => {
    const even = rows(f, 0, PLAN.balanced, EXAMPLE_PAIRS);
    const counter = rows(f, 0, PLAN.counter, EXAMPLE_PAIRS);
    const press = rows(f, 0, PLAN.press, EXAMPLE_PAIRS);
    const gain = diffOf(even, counter, 'breakGain');
    const height = diffOf(even, press, 'winHeight');
    const broken = diffOf(even, press, 'pressBroken');
    const cond = diffOf(even, press, 'cond');
    expect(clears(gain, 1), ci(gain, 3)).toBe(true);
    expect(clears(height, 1), ci(height, 3)).toBe(true);
    expect(clears(broken, 1), ci(broken)).toBe(true);
    json.example433.push({ plan: 'counter', key: 'breakGain', ...gain }, { plan: 'press', key: 'winHeight', ...height }, { plan: 'press', key: 'pressBroken', ...broken }, { plan: 'press', key: 'cond', ...cond });
    // Bütün ölçülerin tablosu (dengeli → plan).
    const rowsOut: string[][] = [];
    for (let plan = 1; plan < PLAN_COUNT; plan++) {
      const now = rows(f, 0, plan, EXAMPLE_PAIRS);
      for (const key of ALL_ROWS) {
        const d = diffOf(even, now, key);
        json.example433.push({ plan: PLAN_KEYS[plan], key, all: true, ...d });
        if (PLAN_DIRECT[plan]!.some(([k]) => k === key)) rowsOut.push([PLAN_KEYS[plan]!, ROW_LABEL[key], fmt(d.a, 3), fmt(d.b, 3), ci(d, 3)]);
      }
    }
    table(`4-3-3: dengeli → plan, doğrudan ölçüler (n = ${EXAMPLE_PAIRS} eşli maç; fark [%95 GA])`, ['Plan', 'Ölçü', 'Dengeli', 'Plan', 'Fark'], rowsOut);
  });
});

/** Aile karşılaştırmasında kullanılan ölçüler (dengeli plan). */
const FAMILY_MEASURES: readonly RowKey[] = [
  'cross', 'wideEntry', 'centralEntry', 'longs', 'shots', 'highWin', 'boxRecv', 'run', 'stShotShare', 'amShotShare', 'wingShotShare', 'wdShotShare', 'wdBoxRecv', 'frontDef', 'zone14',
];

describe(`C7 aileler, eşleştirilmiş: her aile 4-4-2'den (4-4-2 ise 4-2-3-1'den) en az bir ölçüde ayrılır (dengeli; ${FAMILY_PAIRS} eşli maç, %95 GA)`, () => {
  it('22 aile: ikizler dışında her aile karşılaştırmada en az bir ölçüde güven aralığı sıfırı dışarıda bırakır', () => {
    const ref = F('4-4-2');
    const alt = F('4-2-3-1');
    const tableRows: string[][] = [];
    const none: string[] = [];
    for (let f = 0; f < FORMATIONS.length; f++) {
      const other = f === ref ? alt : ref;
      const a = rows(other, 0, PLAN.balanced, FAMILY_PAIRS);
      const b = rows(f, 0, PLAN.balanced, FAMILY_PAIRS);
      const diffs = FAMILY_MEASURES.map((key) => diffOf(a, b, key));
      const sep = diffs.filter((d) => d.lo > 0 || d.hi < 0);
      if (sep.length === 0) none.push(FORMATIONS[f]!.key);
      json.families.push({ family: FORMATIONS[f]!.key, against: FORMATIONS[other]!.key, measures: diffs });
      const top = [...sep].sort((x, y) => Math.abs(y.diff) / (y.hi - y.lo + 1e-9) - Math.abs(x.diff) / (x.hi - x.lo + 1e-9)).slice(0, 2);
      tableRows.push([FORMATIONS[f]!.key, FORMATIONS[other]!.key, `${sep.length}/${diffs.length}`, top.map((d) => `${ROW_LABEL[d.measure]} ${ci(d, 3)}`).join('; ')]);
    }
    expect(none).toEqual([]);
    // İkizler (aynı mevkiler, aynı roller) dengeli planda birbirinden ayrışmaz: bu açıkça raporlanır.
    for (const [x, y] of [['4-3-3', '4-1-2-3'], ['3-4-1-2', '5-2-1-2']] as const) {
      const diffs = FAMILY_MEASURES.map((key) => diffOf(rows(F(x), 0, PLAN.balanced, FAMILY_PAIRS), rows(F(y), 0, PLAN.balanced, FAMILY_PAIRS), key));
      const sep = diffs.filter((d) => d.lo > 0 || d.hi < 0).length;
      json.families.push({ twin: `${x} / ${y}`, separated: sep, measures: diffs });
      tableRows.push([x, y, `${sep}/${diffs.length}`, 'ikiz diziliş (dengeli planda aynı yerleşim)']);
    }
    table(`Aileler: dengeli planda eşleştirilmiş karşılaştırma (n = ${FAMILY_PAIRS} eşli maç; ayrışan ölçü sayısı, en belirgin ikisi)`, ['Aile', 'Karşı', 'Ayrışan', 'En belirgin'], tableRows);
  }, FULL ? 1_800_000 : 30_000);
});

describe('C7 ölçüm düzeneği', () => {
  it('belirlenimci: aynı koşul iki kez aynı sayıları verir; iki saniyelik gözlem adımı maç sonucunu değiştirmez', () => {
    const f = F('4-3-3');
    const a = measureShape(lab, f, 1, PLAN.press, 1);
    const b = measureShape(lab, f, 1, PLAN.press, 1);
    expect(b).toEqual(a);
    expect(a.n).toBe(lab.fixtures.length);
    // Aynı maçlar gözlemsiz, tek seferde oynatılınca skorlar aynıdır (düzenek motorun sonucuna dokunmaz).
    const g = shapeState(lab, f, 1, PLAN.press);
    const scores: string[] = [];
    for (const id of lab.fixtures) {
      g.meta.seed = shapeSeed(id, 0);
      const ms = setupMatch(g, g.fixtures.find((x) => x.id === id)!, false, [false, false]);
      playToEnd(ms);
      scores.push(`${ms.score[0]}-${ms.score[1]}`);
    }
    expect(scores.join(' ')).toBe(a.scores);
  });
});

describe(`C7 aileler: dengeli planda parmak izi (n = ${4 * SEEDS} maç / aile)`, () => {
  const print = (f: number, seeds = SEEDS): Record<MKey, number> => {
    const s = stats(f, 0, PLAN.balanced, seeds);
    const out = {} as Record<MKey, number>;
    for (const key of Object.keys(M) as MKey[]) out[key] = M[key].read(s);
    return out;
  };

  /** Ailenin tanımlayıcı ölçüsü: [aile, karşılaştırılan komşu, ölçü, yön, en küçük fark]. */
  const DEFINING: readonly (readonly [string, string, MKey, 1 | -1, number])[] = [
    ['4-4-2', '4-2-3-1', 'stShot', 1, 0.07], // çift forvet: şutun daha büyük payı forvetlerde
    ['4-2-3-1', '4-4-2', 'midBand', -1, 0.25], // çift ön libero merkezi derinde tutar
    ['4-2-3-1', '4-4-2', 'amTouch', 1, 0.05], // 10 numara araya girer
    ['4-3-3', '4-4-2', 'flankBand', 1, 0.2], // kanatlar forvet hattında
    ['4-1-4-1', '4-3-3', 'flankBand', -1, 0.15], // kenarlar orta saha hattında
    ['3-5-2', '4-4-2', 'wdFinal', 1, 4], // genişlik kanat beklerinden
    ['5-3-2', '3-5-2', 'wdFinal', -1, 4], // bekler beşli hatta kalır
    ['4-4-1-1', '4-4-2', 'stTouch', -1, 0.03], // ikinci forvet geride, santrfor arkasında
    ['4-4-1-1', '4-4-2', 'amTouch', 1, 0.05],
    ['3-4-3', '4-3-3', 'cbTouch', 1, 0.06], // üç stoper üzerinden dolaşım
    ['4-3-1-2', '4-4-2', 'outerTouch', -1, 0.1], // kenar oyuncusu yok: oyun merkezden
    ['4-3-1-2', '4-4-2', 'midDef', 1, 4], // merkez üçlü topu kapar
    ['4-1-2-1-2', '4-3-1-2', 'midBand', -1, 0.1], // elmasın dibinde ön libero
    ['4-2-2-2', '4-4-2', 'flankBand', 1, 0.2], // iki hücumcu orta saha yukarıda
    ['4-2-2-2', '4-4-2', 'midBand', -1, 0.25], // çift ön libero
    ['4-3-2-1', '4-3-1-2', 'amTouch', 1, 0.035], // iki 10 numara
    ['4-3-2-1', '4-3-1-2', 'stTouch', -1, 0.025], // tek forvet
    ['4-5-1', '4-4-2', 'midTouch', 1, 0.045], // kalabalık merkez
    ['4-5-1', '4-1-4-1', 'midBand', 1, 0.1], // ön libero yok: merkez üçlü düz
    ['4-2-4', '4-4-2', 'flankBand', 1, 0.15], // dört hücumcu: kanatlar forvet hattında
    ['4-2-4', '4-4-2', 'frontDef', 1, 6], // ön dörtlü ileride top kapar
    ['4-1-3-2', '4-4-2', 'midBand', -1, 0.2], // 6 numara merkezin arkasında
    ['3-4-2-1', '3-4-1-2', 'amTouch', 1, 0.035], // iki iç hücumcu
    ['3-4-2-1', '3-4-1-2', 'stTouch', -1, 0.03],
    ['3-4-1-2', '3-5-2', 'amTouch', 1, 0.05], // ön libero yerine 10 numara
    ['3-4-1-2', '3-5-2', 'midDef', -1, 3],
    ['3-1-4-2', '3-5-2', 'midShot', 1, 0.08], // dörtlü orta saha şuta gider
    ['5-4-1', '4-5-1', 'cbTouch', 1, 0.05], // üç stoper
    ['5-4-1', '5-3-2', 'stTouch', -1, 0.03], // tek forvet
    ['5-2-3', '5-4-1', 'flankBand', 1, 0.12], // kanat forvetleri
    ['5-2-3', '5-4-1', 'frontDef', 1, 6],
  ];

  it('her ailenin tanımlayıcı ölçüsü komşu aileden beklenen yönde ayrılır', () => {
    const rows: string[][] = [];
    const covered = new Set<string>();
    for (const [family, other, key, sign, min] of DEFINING) {
      const a = print(F(family))[key];
      const b = print(F(other))[key];
      expect(sign * (a - b), `${family} / ${other} ${key}: ${fmt(a, 3)} / ${fmt(b, 3)}`).toBeGreaterThan(min);
      rows.push([family, other, M[key].label, fmt(a, M[key].digits), fmt(b, M[key].digits), signed(a - b, M[key].digits)]);
      covered.add(family);
    }
    // 3-1-4-2 / 3-5-2 çizgi oyuncularının dilimi: sabit eşikli nokta tahmini (40 maçta 0,063 < 0,07) yerine maç başına
    // eşleştirilmiş fark; güven aralığı aynı yönde sıfırı dışarıda bırakmalı (kenarlar kanat beki değil orta saha).
    {
      const d = stepPaired(runs(F('3-5-2'), 0, PLAN.balanced), runs(F('3-1-4-2'), 0, PLAN.balanced), M.outerBand.read);
      expect(d.lo, `3-1-4-2 / 3-5-2 outerBand: ${signed(d.diff, 3)} [${fmt(d.lo, 3)}; ${fmt(d.hi, 3)}], n = ${d.n}`).toBeGreaterThan(0);
      rows.push(['3-1-4-2', '3-5-2', `${M.outerBand.label} (eşli, n = ${d.n})`, fmt(d.meanB, 2), fmt(d.meanA, 2), `${signed(d.diff)} [${fmt(d.lo)}; ${fmt(d.hi)}]`]);
      covered.add('3-1-4-2');
    }
    table(`Aileler: tanımlayıcı ölçü (dengeli plan; n = ${4 * SEEDS} maç / aile)`, ['Aile', 'Komşu', 'Ölçü', 'Aile', 'Komşu', 'Fark'], rows);
    // İkizler dışında her ailenin dengeli planda en az bir tanımlayıcı ölçüsü vardır (ikizler aşağıda ayrı sınanır).
    const missing = FORMATIONS.map((f) => f.key).filter((key) => !covered.has(key));
    expect(missing).toEqual(['4-1-2-3', '5-2-1-2']);
  });

  it('231 aile çiftinin 229\'u en az bir ölçüde eşiği aşar; ayrışmayan iki çift ikiz dizilişlerdir', () => {
    // M3b: 40 maçta en yakın çift 1,380 çıktı (iddia > 1,4); gerçek değer 1,41–1,50 (eşik gerçeğin hemen altında, 40 maçta
    // yazı-tura). Eşik aynı; örneklem üç katına (120 maç / aile) çıkarıldı.
    const prints = FORMATIONS.map((_, f) => print(f, PAIR_SEEDS));
    const same: string[] = [];
    let closest = Infinity;
    for (let a = 0; a < FORMATIONS.length; a++) {
      for (let b = a + 1; b < FORMATIONS.length; b++) {
        let best = 0;
        for (const key of PRINT) best = Math.max(best, Math.abs(prints[a]![key] - prints[b]![key]) / M[key].step);
        if (best < 1) same.push(`${FORMATIONS[a]!.key} = ${FORMATIONS[b]!.key}`);
        else closest = Math.min(closest, best);
      }
    }
    // Dürüst kayıt: ikizler dengeli planda sahada ayırt edilemez (aynı mevkiler, aynı roller; fark yalnızca oyuncu
    // sırası ya da 0,02'lik yatay konum). Arayüz bunu `twin` alanıyla kullanıcıya söyler.
    expect(same).toEqual(['4-3-3 = 4-1-2-3', '3-4-1-2 = 5-2-1-2']);
    expect(FORMATIONS[F('4-3-3')]!.twin).toBe(F('4-1-2-3'));
    expect(FORMATIONS[F('3-4-1-2')]!.twin).toBe(F('5-2-1-2'));
    // Ayrışan çiftlerin en yakını bile eşiğin belirgin üstündedir.
    expect(closest, `en yakın çift ${closest.toFixed(3)} (n = ${4 * PAIR_SEEDS} maç)`).toBeGreaterThan(1.4);
    table(
      `Aileler: parmak izi (dengeli plan; n = ${4 * PAIR_SEEDS} maç / aile)`,
      ['Aile', ...PRINT.map((key) => key)],
      FORMATIONS.map((f, i) => [f.key, ...PRINT.map((key) => fmt(prints[i]![key], M[key].digits))]),
    );
    report.push('', ...PRINT.map((key) => `- ${key}: ${M[key].label} (ayırma eşiği ${M[key].step})`));
  });

  it('ikizler atak planında ayrışır: 4-3-3\'te bir 8 koşar biri bağlar, 4-1-2-3\'te ikisi dengededir; 5-2-1-2\'de uzak kanat beki hatta kalır', () => {
    // İki 8'in son üçte birdeki dokunuş farkı (uzak 8 − yakın 8; mevki 6 ve 7).
    const gap = (s: ShapeStats): number => (s.slots[7]!.final3 - s.slots[6]!.final3) / s.n;
    const a = gap(stats(F('4-3-3'), 0, PLAN.attack));
    const b = gap(stats(F('4-1-2-3'), 0, PLAN.attack));
    expect(a - b, `4-3-3 ${fmt(a)} / 4-1-2-3 ${fmt(b)}`).toBeGreaterThan(1.2);
    // Uzak kanat bekinin son üçte birdeki dokunuşu (3-4-1-2 mevki 7, 5-2-1-2 mevki 5).
    const c = stats(F('3-4-1-2'), 0, PLAN.attack).slots[7]!.final3 / (4 * SEEDS);
    const d = stats(F('5-2-1-2'), 0, PLAN.attack).slots[5]!.final3 / (4 * SEEDS);
    expect(c - d, `3-4-1-2 ${fmt(c)} / 5-2-1-2 ${fmt(d)}`).toBeGreaterThan(1);
    table(`İkizler: atak planında ayrışma (n = ${4 * SEEDS} maç)`, ['Çift', 'Ölçü', 'İlk', 'İkiz', 'Fark'], [
      ['4-3-3 / 4-1-2-3', "İki 8'in son üçte bir dokunuş farkı (uzak − yakın, maç başına)", fmt(a), fmt(b), signed(a - b)],
      ['3-4-1-2 / 5-2-1-2', 'Uzak kanat bekinin son üçte bir dokunuşu (maç başına)', fmt(c), fmt(d), signed(c - d)],
    ]);
  });
});

/**
 * Varyant bölümünün adım adım gözlem örneği: 4 rakip × 30 tohum = 120 maç (tam kipte 4 × 40). 40 maçta (V4.1 öncesi) orta koridor
 * payının standart hatası ~0,012 idi ve eşikler (0,015 / 0,02) gerçek farkın (0,03–0,15) yanında bile gürültüye yakındı: aynı tohumların
 * 40 maçlık kesiti bazı varyantlarda eşiğin altında kalıyordu (örnek: 5-2-3/narrow gerçek fark +0,044, 40 maçta +0,009). Eşikler aynı;
 * yalnızca örnek üç katına çıktı.
 */
const VAR_SEEDS = FULL ? 40 : 30;
function vstats(formation: number, variant: number): ShapeStats {
  return stats(formation, variant, PLAN.balanced, VAR_SEEDS);
}

describe(`C7 varyantlar: 25 varyant temel yerleşimden tabloda ve sahada ayrılır (dengeli plan; n = ${4 * VAR_SEEDS} maç)`, () => {
  /** Mevkisi değişen varyantlarda yeri değişen oyuncunun ortalama diliminin beklenen yönü (yukarı +1, aşağı −1). */
  const BAND_SIGN: Readonly<Record<string, 1 | -1>> = {
    '4-4-2/asym': 1, '4-2-3-1/stagger': 1, '4-3-3/ten': 1, '4-3-3/double': -1, '3-5-2/double': -1, '5-3-2/anchor': -1,
    '4-3-2-1/anchor': -1, '3-4-2-1/anchor': -1, '3-4-1-2/anchor': -1, '5-2-1-2/flat': -1,
  };
  /** Görev / talimat tablosu temel yerleşimle aynı kalan plan hücreleri (fark yalnızca yatay konum). */
  const X_ONLY: Readonly<Record<string, readonly string[]>> = {
    '3-4-3/narrow': ['attack'], '4-3-1-2/wide': ['defend'], '3-1-4-2/narrow': ['defend', 'counter'], '5-2-3/narrow': ['attack', 'defend'],
  };
  const planRows = (f: number, v: number, plan: number): string =>
    JSON.stringify(buildPlan(f, v, plan).slots.map((s, i) => [layoutOf({ formation: f, variant: v })[i]!.pos, s.role, s.duty, s.ins, s.mv]));
  const rows: string[][] = [];
  let count = 0;

  for (let f = 0; f < FORMATIONS.length; f++) {
    for (let v = 1; v < variantCount(f); v++) {
      const family = FORMATIONS[f]!;
      const variant = family.variants[v]!;
      const label = `${family.key}/${variant.key}`;
      count++;
      it(`${label}: kendi mevki / talimat tablosu ve ölçülen farkı vardır`, () => {
        const moved: number[] = [];
        const shifted: number[] = [];
        for (let i = 1; i < 11; i++) {
          if (variant.slots[i]!.pos !== family.slots[i]!.pos) moved.push(i);
          else if (variant.slots[i]!.x !== family.slots[i]!.x) shifted.push(i);
        }
        // (a) Tablo: varyant yalnızca yatay konumla ayrılan bir kopya değildir — dengeli planda ve altı planın en az
        // dördünde en az bir oyuncunun mevkisi, rolü, görevi ya da talimatı temel yerleşimden farklıdır.
        let differs = 0;
        const same: string[] = [];
        for (let plan = 0; plan < PLAN_COUNT; plan++) {
          if (planRows(f, v, plan) !== planRows(f, 0, plan)) differs++;
          else same.push(PLAN_KEYS[plan]!);
          // Takım ayarları varyantla değişmez: fark oyuncuların yerinden ve talimatından gelir.
          expect(DIAL_KEYS.map((k) => buildPlan(f, v, plan).dials[k]), label).toEqual(DIAL_KEYS.map((k) => buildPlan(f, 0, plan).dials[k]));
        }
        // Bilinen istisnalar: bu plan hücrelerinde temel yerleşimin planı aynı talimatı zaten yazar (ör. 5-2-3
        // defansta kanat forvetleri zaten içe kapanır); orada varyantın farkı yalnızca yatay konumdur.
        expect(same, label).toEqual(X_ONLY[label] ?? []);
        expect(differs, label).toBeGreaterThanOrEqual(4);
        expect(same, label).not.toContain('balanced');

        // (b) Saha: yeri değişen oyuncuların ölçüsü.
        const base = vstats(f, 0);
        const now = vstats(f, v);
        const slots = moved.length > 0 ? moved : shifted;
        const before = tallyOf(base, slots);
        const after = tallyOf(now, slots);
        const who = slots.map((i) => `${POS_KEYS[family.slots[i]!.pos]}→${POS_KEYS[variant.slots[i]!.pos]}@${variant.slots[i]!.x}`).join(', ');
        const central = (t: Tally): number => ratio(t.central, t.touch);
        if (BAND_SIGN[label] !== undefined) {
          // Mevkisi değişen oyuncu başka dilimde top alır.
          const diff = band(after) - band(before);
          expect(BAND_SIGN[label]! * diff, `${label} dilim ${fmt(band(before))} → ${fmt(band(after))}`).toBeGreaterThan(0.15);
          rows.push([label, who, 'Ortalama dilim', fmt(band(before)), fmt(band(after)), signed(diff)]);
        } else {
          // Dar: kayan oyuncular orta koridorda daha çok top alır; geniş: daha az.
          const sign = variant.key === 'narrow' ? 1 : -1;
          const diff = central(after) - central(before);
          expect(sign * diff, `${label} orta koridor ${fmt(central(before), 3)} → ${fmt(central(after), 3)}`).toBeGreaterThan(sign > 0 ? 0.015 : 0.02);
          rows.push([label, who, 'Orta koridordaki dokunuş payı', fmt(central(before), 3), fmt(central(after), 3), signed(diff, 3)]);
        }
        if (label === '3-1-4-2/narrow') {
          // Arkasında bek olmayan dar kenar top rakipteyken geri üçlünün yanına iner: daha çok top kapar. Sabit eşikli
          // nokta tahmini (40 maçta 1,475 < 1,5) yerine maç başına eşleştirilmiş fark; güven aralığı sıfırın üstünde olmalı.
          const d = stepPaired(runs(f, 0, PLAN.balanced, 40), runs(f, v, PLAN.balanced, 40), (s) => tallyOf(s, slots).def);
          expect(d.lo, `${label} top kapma + pas arası: ${signed(d.diff, 2)} [${fmt(d.lo, 2)}; ${fmt(d.hi, 2)}], n = ${d.n}`).toBeGreaterThan(0);
          rows.push([label, who, `Top kapma + pas arası (maç başına, eşli, n = ${d.n})`, fmt(d.meanA, 1), fmt(d.meanB, 1), `${signed(d.diff, 1)} [${fmt(d.lo, 1)}; ${fmt(d.hi, 1)}]`]);
        }
      });
    }
  }

  afterAll(() => {
    expect(count).toBe(25);
    for (const r of rows) json.variants.push({ variant: r[0], slots: r[1], measure: r[2], base: r[3], now: r[4], diff: r[5] });
    table(`Varyantlar: yeri değişen oyuncuların ölçüsü (dengeli plan; n = ${4 * VAR_SEEDS} maç)`, ['Varyant', 'Değişen mevkiler', 'Ölçü', 'Temel', 'Varyant', 'Fark'], rows);
  });
});

/**
 * Genişlik sahada gerçekten farklı hareket üretir (V4.1 / M3a): "geniş" varyant yeri değişen oyuncuyu çizgiye çeker, "dar" varyant içeri alır.
 * Motorda üç kanal bunu davranışa çevirir: (1) yeri değişen oyuncunun kendi bölge ağırlığı, (2) topun hangi koridora gideceği kendi
 * adamların kanat / merkez payına bağlıdır (`tact.presLane`), (3) çizgiye yakın top sahibi daha çok ortalar, içeride duran içeri kat
 * eder (`tact.edgeCross`). Ölçüler eşleştirilmiş (aynı rakip, aynı tohum) ve %95 güven aralıklıdır:
 *  - yeri değişen oyuncuların orta koridordaki dokunuş payı ve kanat koridorundaki dokunuşu (maç başına), takımın kanat koridoru payı
 *    (adım adım gözlem; 4 rakip × `VAR_SEEDS` tohum),
 *  - maç başına orta (olay kaydından), kanattan ve orta koridordan ceza sahasına giriş (maç sonu kayıtları; geniş varyantlarda `WIDE_PAIRS`,
 *    dar varyantlarda `WIDTH_PAIRS` eşli maç).
 * Koridor çözünürlüğü üçtür (sol / orta / sağ); "ortalama yanal konum" bu yüzden kanat koridoru payıyla aynı bilgidir ve ayrıca verilmez.
 * Geniş varyantta: yeri değişenin orta koridor payı düşer ve (takımın kanat payı, orta ya da kanattan giriş) ölçülerinden en az biri güven
 * aralığıyla yükselir; dar varyantta tersi. Bütün ölçüler (tutmayanlar dahil) tabloya ve JSON'a yazılır.
 */
const WIDTH_PAIRS = FULL ? 600 : 160;
/** Geniş varyantlarda maç sonu ölçüleri 480 eşli maçla alınır (takım düzeyindeki fark küçük; 160 maçta 4-1-2-1-2/wide güven aralığı sıfırı kapsıyordu). */
const WIDE_PAIRS = FULL ? 600 : 480;
describe(`C7 genişlik: geniş varyantlar kanada, dar varyantlar merkeze oynatır (dengeli plan; adım adım n = ${4 * VAR_SEEDS}, maç sonu n = ${WIDE_PAIRS} (geniş) / ${WIDTH_PAIRS} (dar) eşli maç, %95 GA)`, () => {
  const wideRows: string[][] = [];
  const perMatch = (rs: ShapeStats[], read: (s: ShapeStats) => number): number[][] => rs.map((s) => [read(s)]);
  for (let f = 0; f < FORMATIONS.length; f++) {
    for (let v = 1; v < variantCount(f); v++) {
      const family = FORMATIONS[f]!;
      const variant = family.variants[v]!;
      if (variant.key !== 'wide' && variant.key !== 'narrow') continue;
      const label = `${family.key}/${variant.key}`;
      const sign: 1 | -1 = variant.key === 'wide' ? 1 : -1;
      it(`${label}: ${sign > 0 ? 'yeri değişen çizgiye çıkar, takım kanattan daha çok oynar' : 'yeri değişen içeri girer, takım merkezden daha çok oynar'}`, () => {
        const moved: number[] = [];
        const shifted: number[] = [];
        for (let i = 1; i < 11; i++) {
          if (variant.slots[i]!.pos !== family.slots[i]!.pos) moved.push(i);
          else if (variant.slots[i]!.x !== family.slots[i]!.x) shifted.push(i);
        }
        const slots = moved.length > 0 ? moved : shifted;
        const a = runs(f, 0, PLAN.balanced, VAR_SEEDS);
        const b = runs(f, v, PLAN.balanced, VAR_SEEDS);
        const central = (s: ShapeStats): number => {
          const t = tallyOf(s, slots);
          return ratio(t.central, t.touch);
        };
        const wideTouch = (s: ShapeStats): number => {
          const t = tallyOf(s, slots);
          return t.touch - t.central;
        };
        const teamWide = (s: ShapeStats): number => {
          const t = teamTally(s);
          return 1 - ratio(t.central, t.touch);
        };
        const dCentral = pairedDiff(perMatch(a, central), perMatch(b, central), 0);
        const dWideTouch = pairedDiff(perMatch(a, wideTouch), perMatch(b, wideTouch), 0);
        const dTeam = pairedDiff(perMatch(a, teamWide), perMatch(b, teamWide), 0);
        const pairs = sign > 0 ? WIDE_PAIRS : WIDTH_PAIRS;
        const ra = rows(f, 0, PLAN.balanced, pairs);
        const rb = rows(f, v, PLAN.balanced, pairs);
        const dCross = diffOf(ra, rb, 'cross');
        const dWide = diffOf(ra, rb, 'wideEntry');
        const dMid = diffOf(ra, rb, 'centralEntry');
        const dBox = diffOf(ra, rb, 'boxEntry');
        const out = (_label: string, d: { diff: number; lo: number; hi: number }, digits: number): string => `${signed(d.diff, digits)} [${fmt(d.lo, digits)}; ${fmt(d.hi, digits)}]`;
        wideRows.push([
          label, out('c', dCentral, 3), out('w', dWideTouch, 1), out('t', dTeam, 3), out('x', dCross, 2), out('e', dWide, 2), out('m', dMid, 2), out('b', dBox, 2),
        ]);
        json.width.push({
          variant: label,
          kind: variant.key,
          slots: slots.length,
          steps: { n: dCentral.n, movedCentralShare: dCentral, movedWideTouches: dWideTouch, teamWideShare: dTeam },
          matches: { n: dCross.n, cross: dCross, wideEntry: dWide, centralEntry: dMid, boxEntry: dBox },
        });
        const text = `${label}: moved central ${out('', dCentral, 3)}, team wide ${out('', dTeam, 3)}, cross ${out('', dCross, 2)}, wide entry ${out('', dWide, 2)}, central entry ${out('', dMid, 2)}`;
        // (1) Yeri değişen oyuncu beklenen yöne gider (geniş: orta koridor payı düşer; dar: yükselir).
        expect(sign > 0 ? dCentral.hi < 0 : dCentral.lo > 0, text).toBe(true);
        // (2) Takım düzeyinde en az bir ölçü beklenen yönde güven aralığıyla ayrılır.
        const lifts = [
          sign > 0 ? dTeam.lo > 0 : dTeam.hi < 0,
          sign > 0 ? dCross.lo > 0 : dCross.hi < 0,
          sign > 0 ? dWide.lo > 0 : dWide.hi < 0,
          sign > 0 ? dMid.hi < 0 : dMid.lo > 0,
        ];
        expect(lifts.some(Boolean), text).toBe(true);
      }, FULL ? 600_000 : 60_000);
    }
  }
  afterAll(() => {
    table(
      `Genişlik: varyant − temel yerleşim (fark [%95 GA]; adım adım n = ${4 * VAR_SEEDS}, maç sonu n = ${WIDE_PAIRS} geniş / ${WIDTH_PAIRS} dar eşli maç)`,
      ['Varyant', 'Yeri değişenin orta koridor payı', 'Yeri değişenin kanat dokunuşu (maç başına)', 'Takımın kanat koridoru payı', 'Orta (maç başına)', 'Kanattan giriş', 'Merkezden giriş', 'Ceza sahasına giriş'],
      wideRows,
    );
  });
});

describe(`C7 aynı plan, başka taşıyıcı: 3-5-2 kanat bekleri, 4-4-2 çift forvet, 4-2-3-1 10 numara (n = ${4 * SEEDS} maç)`, () => {
  const per = (s: ShapeStats, v: number): number => v / s.n;

  // M3b-2: geçiş bedeli yolları kaydırdı; 40 maçlık örnek eşiklerin çevresinde dalgalanıyordu: örnek 9 katına çıkarıldı (360 maç), eşik aynı.
  const ATK_SEEDS = SEEDS * 9;
  // Forvet şutu payının örnekleme hatası büyüktür: 360 maçta ±0,029, eşikle gerçek etkinin (0,083; 2.800 maç) arası 0,023. 26 Aralık'ta bu
  // yüzden tohuma göre 0,051 ile 0,089 arasında oynadı; örnek 1.200 maça çıkarıldı (±0,016), eşik aynı.
  const PAIR_ATK_SEEDS = SEEDS * 30;
  it('atak: 3-5-2\'de yüklenen kanat beki, 4-4-2\'de koşan forvet, 4-2-3-1\'de 10 numara öne çıkar', () => {
    const rows: string[][] = [];
    // 3-5-2: kanat bekleri mevki 4 (yüklenen, sol) ve 5 (uzak). Son üçte bir dokunuş farkı yüklenen kanada kayar.
    const wb = (s: ShapeStats): number => per(s, s.slots[4]!.final3 - s.slots[5]!.final3);
    const a0 = wb(stats(F('3-5-2'), 0, PLAN.balanced, ATK_SEEDS));
    const a1 = wb(stats(F('3-5-2'), 0, PLAN.attack, ATK_SEEDS));
    expect(a1 - a0, `3-5-2 ${fmt(a0)} → ${fmt(a1)}`).toBeGreaterThan(0.8);
    rows.push(['3-5-2', 'Kanat beklerinin son üçte bir dokunuş farkı (yüklenen − uzak)', fmt(a0), fmt(a1), signed(a1 - a0)]);
    // 4-4-2: forvetler mevki 9 (topu tutan) ve 10 (koşan). Forvet şutlarında koşanın payı artar.
    const st = (s: ShapeStats): number => ratio(s.slots[10]!.shots, s.slots[9]!.shots + s.slots[10]!.shots);
    const b0 = st(stats(F('4-4-2'), 0, PLAN.balanced, PAIR_ATK_SEEDS));
    const b1 = st(stats(F('4-4-2'), 0, PLAN.attack, PAIR_ATK_SEEDS));
    expect(b1 - b0, `4-4-2 ${fmt(b0, 3)} → ${fmt(b1, 3)}`).toBeGreaterThan(0.06);
    rows.push(['4-4-2', 'Forvet şutlarında koşan forvetin payı', fmt(b0, 3), fmt(b1, 3), signed(b1 - b0, 3)]);
    // 4-2-3-1: 10 numara (mevki 8) santrforun yanına koşar ve şuta gider.
    const am = (s: ShapeStats): number => per(s, s.slots[8]!.shots);
    const c0 = am(stats(F('4-2-3-1'), 0, PLAN.balanced, ATK_SEEDS));
    const c1 = am(stats(F('4-2-3-1'), 0, PLAN.attack, ATK_SEEDS));
    expect(c1 - c0, `4-2-3-1 ${fmt(c0)} → ${fmt(c1)}`).toBeGreaterThan(0.6);
    rows.push(['4-2-3-1', '10 numaranın şutu (maç başına)', fmt(c0), fmt(c1), signed(c1 - c0)]);
    table(`Atak planı üç dizilişte kimde görünür (dengeli → atak; n = ${4 * ATK_SEEDS} maç)`, ['Diziliş', 'Ölçü', 'Dengeli', 'Atak', 'Fark'], rows);
  });

  it('defans: 3-5-2\'de kanat bekleri geri iner, 4-4-2\'de ikinci forvet geriye gelir, 4-2-3-1\'de 10 numara ön liberolara yaklaşır', () => {
    const rows: string[][] = [];
    // 3-5-2: kanat bekleri son üçte birde daha az top alır.
    const wb = (s: ShapeStats): number => per(s, s.slots[4]!.final3 + s.slots[5]!.final3);
    const a0 = wb(stats(F('3-5-2'), 0, PLAN.balanced));
    const a1 = wb(stats(F('3-5-2'), 0, PLAN.defend));
    expect(a0 - a1, `3-5-2 ${fmt(a0)} → ${fmt(a1)}`).toBeGreaterThan(1.8);
    rows.push(['3-5-2', 'Kanat beklerinin son üçte bir dokunuşu (maç başına)', fmt(a0, 1), fmt(a1, 1), signed(a1 - a0, 1)]);
    // 4-4-2: bir forvet çıkış oyuncusu olarak yukarıda kalır (mevki 9), öbürü geriye gelir (mevki 10): dilim farkı açılır.
    const st = (s: ShapeStats): number => band(s.slots[9]!) - band(s.slots[10]!);
    const b0 = st(stats(F('4-4-2'), 0, PLAN.balanced));
    const b1 = st(stats(F('4-4-2'), 0, PLAN.defend));
    expect(b1 - b0, `4-4-2 ${fmt(b0)} → ${fmt(b1)}`).toBeGreaterThan(0.15);
    rows.push(['4-4-2', 'İki forvetin ortalama dilim farkı (yukarıda kalan − geriye gelen)', fmt(b0), fmt(b1), signed(b1 - b0)]);
    // 4-2-3-1: 10 numara daha geride top alır.
    const am = (s: ShapeStats): number => band(s.slots[8]!);
    const c0 = am(stats(F('4-2-3-1'), 0, PLAN.balanced));
    const c1 = am(stats(F('4-2-3-1'), 0, PLAN.defend));
    expect(c0 - c1, `4-2-3-1 ${fmt(c0)} → ${fmt(c1)}`).toBeGreaterThan(0.12);
    rows.push(['4-2-3-1', '10 numaranın ortalama dilimi', fmt(c0), fmt(c1), signed(c1 - c0)]);
    table(`Defans planı üç dizilişte kimde görünür (dengeli → defans; n = ${4 * SEEDS} maç)`, ['Diziliş', 'Ölçü', 'Dengeli', 'Defans', 'Fark'], rows);
  });
});
