/**
 * Oyun planı ölçümleri (bölüm 5 kabul deneyleri). Varsayılan test koşusuna girmez:
 *
 *   LAB=grid SEEDS=36 npx vitest run --config vitest.lab.config.ts
 *
 * Deneyler (LAB virgülle ayrılmış liste; boşsa hepsi):
 * - grid: 4-3-3, 4-2-3-1, 4-4-2, 3-5-2, 5-4-1 × altı plan; aynı dünya, aynı kadro, aynı başlangıç kondisyonu, aynı
 *   üç rakip; tohumlar bütün planlarda ortak (eşleştirilmiş). Önce rakip uyumu kapalı (sabit), sonra açık (normal).
 * - all22: 22 dizilişin her birinde altı plan (sabit rakip): planın imza ölçüsünün Dengeli'ye göre farkı.
 * - score: kullanıcı maçı 60. dakikada 0-0 ya da 1-0 (kullanıcı önde) iken Defans ile Rölanti (ve yerinde kalma).
 * - paths: aynı maçın 65. dakika kaydından üç yol (Atakta kal / Rölantiye geç / Defansa geç): geçmiş birebir
 *   aynı; sonraki bölümde oyuncuların topu nerede aldığı, risk, yorgunluk.
 * - dials: karşı pres, kontra ve zaman geçirme ayrı ayrı (her biri tek ayar farkıyla).
 *
 * Sonuçlar `scratch/lab/<deney>.md` dosyalarına yazılır (git dışı).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { it } from 'vitest';
import { advance } from '../../src/engine/sim/advance';
import { playToEnd } from '../../src/engine/match/engine';
import type { GameState } from '../../src/engine/model/state';
import { POS_KEYS } from '../../src/engine/model/attrs';
import {
  labFixtures, labMatch, labWorld, markOf, meanCond, samplePlan, stepSampled, type PlanSample,
} from '../../src/engine/planLab';
import { canonicalStringify } from '../../src/engine/core/hash';
import { deserializeGame, serializeGame } from '../../src/engine/save/save';
import { hashGame } from '../../src/engine/sim/queries';
import { autoPickUserLineup, setUserFormation, setUserPlan, startUserMatch, userMatchPlan, userSide } from '../../src/engine/sim/userMatch';
import { FORMATIONS, layoutOf, variantCount } from '../../src/engine/tactics/formations';
import { applyPlan, buildPlan, PLAN, PLAN_COUNT } from '../../src/engine/tactics/plans';
import { createTactic, tacticProblems } from '../../src/engine/tactics/tactic';
import { resolveStop } from '../../src/engine/testkit';

const LAB = (process.env.LAB ?? 'grid,all22,score,paths,dials').split(',');
const SEEDS = Number(process.env.SEEDS ?? 120);
const WORLD_SEED = process.env.WORLD ?? 'plan-deney';
const CLUB = Number(process.env.CLUB ?? 9);
const OUT = path.resolve(__dirname, '../../scratch/lab');
mkdirSync(OUT, { recursive: true });

const TR = ['Dengeli', 'Atak', 'Defans', 'Rölanti', 'Kontra', 'Önde Baskı'];
const f2 = (v: number): string => v.toFixed(2);
const f1 = (v: number): string => v.toFixed(1);

/** Eşleştirilmiş fark: ortalama ve %95 aralığın yarı genişliği. */
function paired(a: readonly number[], b: readonly number[]): [number, number] {
  const n = Math.min(a.length, b.length);
  const d: number[] = [];
  for (let i = 0; i < n; i++) d.push(a[i]! - b[i]!);
  const mean = d.reduce((s, v) => s + v, 0) / n;
  const sd = Math.sqrt(d.reduce((s, v) => s + (v - mean) * (v - mean), 0) / Math.max(1, n - 1));
  return [mean, (1.96 * sd) / Math.sqrt(n)];
}

const mean = (list: readonly number[]): number => list.reduce((s, v) => s + v, 0) / Math.max(1, list.length);
const pick = (list: readonly PlanSample[], key: keyof PlanSample): number[] => list.map((s) => s[key]);

function write(name: string, lines: string[]): void {
  writeFileSync(path.join(OUT, `${name}.md`), `${lines.join('\n')}\n`);
  console.log(lines.join('\n'));
}

/** Deney dünyası ve sabit rakipler (kullanıcının ilk üç lig maçı). */
function world(): { g: GameState; fixtures: number[] } {
  const g = labWorld(WORLD_SEED, CLUB);
  return { g, fixtures: labFixtures(g, 3) };
}

/** Tohum listesi: her rakibe eşit sayıda maç (rakip = fixtures[i % 3]). */
function runs(n: number, fixtures: readonly number[]): { fixture: number; seed: string }[] {
  const out: { fixture: number; seed: string }[] = [];
  for (let i = 0; i < n; i++) out.push({ fixture: fixtures[i % fixtures.length]!, seed: `mac-${i}` });
  return out;
}

/** Tam maç: verilen diziliş / plan / tohumla; rakibin top saklama tepkisi de döner. */
function full(g: GameState, fixture: number, seed: string, formation: number, plan: number, adapt: boolean, tweak?: (s: GameState) => void): PlanSample & { holdRead: number } {
  const lab = labMatch(g, fixture, seed, formation, plan, { adapt, ...(tweak ? { tweak } : {}) });
  const c0 = meanCond(lab.ms, lab.side);
  playToEnd(lab.ms);
  return { ...samplePlan(lab.ms, lab.side, c0), holdRead: lab.ms.teams[1 - lab.side]!.hold[3]! };
}

/** Planın imza ölçüleri (bölüm 5'te istenen) ve genel ölçüler. */
const SIGNATURE: readonly [plan: number, key: keyof PlanSample, label: string, sign: number][] = [
  [PLAN.attack, 'boxEntries', 'ceza sahasına giriş', 1],
  [PLAN.attack, 'boxRuns', 'koşana oynanan top (ara pası + orta + kesme)', 1],
  [PLAN.defend, 'centralAgainst', 'rakibin merkezden tehlikeli girişi (orta koridordan ceza sahasına)', -1],
  [PLAN.defend, 'xgAgainst', 'yenen xG', -1],
  [PLAN.defend, 'boxAgainst', 'rakibin ceza sahasına girişi', -1],
  [PLAN.defend, 'winHeight', 'savunma yüksekliği (top kazanılan ort. dilim, 0–5)', -1],
  [PLAN.hold, 'poss', 'topa sahip olma payı', 1],
  [PLAN.hold, 'riskyShare', 'riskli pas oranı', -1],
  [PLAN.hold, 'condLoss', 'kondisyon kaybı (ort., sahadakiler)', -1],
  [PLAN.counter, 'breakGain', 'top kazanınca ilk 10 sn ilerleme (dilim)', 1],
  [PLAN.counter, 'breakBox', 'top kazanınca ilk 10 sn ceza sahası girişi', 1],
  [PLAN.press, 'highWins', 'rakip yarı sahada top kazanma', 1],
  [PLAN.press, 'brokenShots', 'pres kırılınca yenen şut', 1],
  [PLAN.press, 'brokenXg', 'pres kırılınca yenen xG', 1],
];
const GENERAL: readonly [keyof PlanSample, string][] = [
  ['poss', 'topa sahip olma'], ['shots', 'şut'], ['xg', 'xG'], ['shotsAgainst', 'yenen şut'], ['xgAgainst', 'yenen xG'], ['goals', 'gol'],
  ['against', 'yenen gol'], ['points', 'puan'], ['boxEntries', 'ceza sahası girişi'], ['boxRuns', 'koşana oynanan top'],
  ['boxAgainst', 'rakibin ceza sahası girişi'], ['centralAgainst', 'rakibin merkezden ceza sahasına girişi'], ['zone14Against', 'rakibin ceza sahası önüne (orta) gelişi'],
  ['winHeight', 'top kazanılan ort. dilim'],
  ['riskyShare', 'riskli pas oranı'], ['breakGain', 'top kazanınca 10 sn ilerleme'], ['highWins', 'rakip yarıda top kazanma'],
  ['caught', 'top kaybında ileride yakalanan (kayıp başına)'], ['condLoss', 'kondisyon kaybı'],
];
const fmt = (key: keyof PlanSample, v: number): string => (key === 'poss' || key === 'riskyShare' || key === 'safeShare' ? `${f1(v * 100)}%` : f2(v));

function gridFor(g: GameState, fixtures: readonly number[], formation: number, adapt: boolean, n: number): string[] {
  const list = runs(n, fixtures);
  const by: (PlanSample & { holdRead: number })[][] = [];
  for (let p = 0; p < PLAN_COUNT; p++) by.push(list.map((r) => full(g, r.fixture, r.seed, formation, p, adapt)));
  const lines: string[] = [];
  lines.push(`#### ${FORMATIONS[formation]!.key} — ${adapt ? 'normal rakip (hoca tepki veriyor)' : 'sabit rakip (maç içi tepki yok)'} — ${n} maç / plan`, '');
  lines.push(`| ölçü | ${TR.join(' | ')} |`, `|---|${TR.map(() => '---:').join('|')}|`);
  for (const [key, label] of GENERAL) lines.push(`| ${label} | ${by.map((l) => fmt(key, mean(pick(l, key)))).join(' | ')} |`);
  lines.push(`| pres kırılma sayısı | ${by.map((l) => f1(mean(pick(l, 'pressBroken')))).join(' | ')} |`);
  if (adapt) lines.push(`| rakip hoca top saklamayı okudu (basıp / bekleyip) | ${by.map((l) => `${l.filter((s) => s.holdRead === 1).length} / ${l.filter((s) => s.holdRead === 2).length}`).join(' | ')} |`);
  lines.push('', 'Planın imza ölçüsü, Dengeli\'ye göre eşleştirilmiş fark (ortalama ± %95 aralık):', '');
  lines.push('| plan | ölçü | Dengeli | plan | fark | beklenen yönde |', '|---|---|---:|---:|---:|---|');
  for (const [p, key, label, sign] of SIGNATURE) {
    const [d, ci] = paired(pick(by[p]!, key), pick(by[0]!, key));
    const ok = sign * d - ci > 0 ? 'evet (anlamlı)' : sign * d > 0 ? 'evet (aralık sıfırı içeriyor)' : 'hayır';
    lines.push(`| ${TR[p]} | ${label} | ${fmt(key, mean(pick(by[0]!, key)))} | ${fmt(key, mean(pick(by[p]!, key)))} | ${key === 'poss' || key === 'riskyShare' ? `${f1(d * 100)} ± ${f1(ci * 100)} puan` : `${f2(d)} ± ${f2(ci)}`} | ${ok} |`);
  }
  lines.push('');
  return lines;
}

it('grid: beş dizilişte eşleştirilmiş plan deneyi', () => {
  if (!LAB.includes('grid')) return;
  const { g, fixtures } = world();
  const forms = (process.env.FORMS ?? '2,1,0,4,19').split(',').map(Number);
  const lines = [`### Eşleştirilmiş deney (dünya tohumu "${WORLD_SEED}", kulüp ${g.clubs[g.user.clubId]!.name}, rakipler: ${fixtures.map((id) => { const f = g.fixtures.find((x) => x.id === id)!; return g.clubs[f.home === g.user.clubId ? f.away : f.home]!.name; }).join(', ')})`, ''];
  for (const f of forms) {
    for (const adapt of [false, true]) {
      const t0 = Date.now();
      lines.push(...gridFor(g, fixtures, f, adapt, SEEDS));
      console.log(`${FORMATIONS[f]!.key} ${adapt} ${Date.now() - t0} ms`);
      write('grid', lines);
    }
  }
});

it('all22: 22 dizilişte planların davranış farkı', () => {
  if (!LAB.includes('all22')) return;
  const { g, fixtures } = world();
  const n = Number(process.env.SEEDS22 ?? 12);
  const list = runs(n, fixtures);
  const keys: [number, keyof PlanSample][] = [
    [PLAN.attack, 'boxEntries'], [PLAN.attack, 'boxRuns'], [PLAN.defend, 'xgAgainst'], [PLAN.defend, 'boxAgainst'], [PLAN.hold, 'poss'],
    [PLAN.counter, 'breakGain'], [PLAN.press, 'highWins'],
  ];
  const sign = [1, 1, -1, -1, 1, 1, 1];
  const lines = [
    `### 22 diziliş × 6 plan (sabit rakip, ${n} ortak tohum; fark Dengeli'ye göre, ortalama ± %95 aralık)`, '',
    'Kurulum: dizilişin her varyantında altı planın kurulduğu, 11 ayrı mevkiye geçerli rol ve görev yazıldığı, taktiğin',
    'doğrulamadan geçtiği ve hiçbir oyuncunun mevki değiştirmediği plan sayısı (varyant × 6 üzerinden).', '',
    '| diziliş | kurulum | Atak: Δ ceza sahası girişi | Atak: Δ koşana top | Defans: Δ yenen xG | Defans: Δ rakibin ceza sahası girişi | Rölanti: Δ topa sahip olma (puan) | Kontra: Δ 10 sn ilerleme | Önde Baskı: Δ rakip yarıda top kazanma | beklenen yönde / anlamlı |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|',
  ];
  for (let f = 0; f < FORMATIONS.length; f++) {
    let built = 0;
    let total = 0;
    for (let v = 0; v < variantCount(f); v++) {
      for (let p = 0; p < PLAN_COUNT; p++) {
        total++;
        const t = createTactic(f, v);
        t.slots.forEach((slot, i) => (slot.player = 100 + i));
        const pos = t.slots.map((slot) => slot.pos);
        const conflicts = applyPlan(t, p);
        const out = buildPlan(f, v, p);
        const ok = out.slots.length === 11 && t.slots.every((slot, i) => slot.pos === pos[i] && slot.pos === layoutOf(t)[i]!.pos) &&
          tacticProblems(t).length === 0 && conflicts.length === 0 && new Set(t.slots.map((slot) => slot.player)).size === 11;
        if (ok) built++;
      }
    }
    const base = list.map((r) => full(g, r.fixture, r.seed, f, PLAN.balanced, false));
    const byPlan = new Map<number, PlanSample[]>();
    let dir = 0;
    let sig = 0;
    const cells: string[] = [];
    keys.forEach(([p, key], i) => {
      if (!byPlan.has(p)) byPlan.set(p, list.map((r) => full(g, r.fixture, r.seed, f, p, false)));
      const [d, ci] = paired(pick(byPlan.get(p)!, key), pick(base, key));
      if (sign[i]! * d > 0) dir++;
      if (sign[i]! * d > ci) sig++;
      cells.push(key === 'poss' ? `${f1(d * 100)} ± ${f1(ci * 100)}` : `${f2(d)} ± ${f2(ci)}`);
    });
    lines.push(`| ${FORMATIONS[f]!.key} | ${built}/${total} | ${cells.join(' | ')} | ${dir}/${keys.length} / ${sig}/${keys.length} |`);
    write('all22', lines);
  }
});

/** Kullanıcının ilk maçının sabahına kadar ilerlemiş dünya (kullanıcı maçı yoluyla ölçüm için). */
function matchMorning(formation: number, plan: number): GameState {
  const g = labWorld(WORLD_SEED, CLUB);
  for (let guard = 0; guard < 80 && g.pending?.kind !== 'match'; guard++) {
    const result = advance(g, { maxDays: 30 });
    if (result.stop !== 'match') resolveStop(g, result.stop);
  }
  setUserFormation(g, formation, 0);
  autoPickUserLineup(g);
  setUserPlan(g, plan);
  return g;
}

const clone = (g: GameState): GameState => JSON.parse(JSON.stringify(g)) as GameState;

it('score: 0-0 ve 1-0 iken Defans ile Rölanti', () => {
  if (!LAB.includes('score')) return;
  const morning = matchMorning(2, PLAN.balanced);
  const want = Number(process.env.SCORE_N ?? 30);
  const at = 60 * 60;
  const groups: Record<string, { base: PlanSample[]; def: PlanSample[]; hold: PlanSample[]; holdWaste: PlanSample[]; result: number[][] }> = {
    '0-0': { base: [], def: [], hold: [], holdWaste: [], result: [[], [], [], []].map(() => [0, 0, 0]) },
    '1-0': { base: [], def: [], hold: [], holdWaste: [], result: [[], [], [], []].map(() => [0, 0, 0]) },
  };
  let tried = 0;
  for (let i = 0; tried < 600 && (groups['0-0']!.base.length < want || groups['1-0']!.base.length < want); i++, tried++) {
    const g = clone(morning);
    g.meta.seed = `skor-${i}`;
    const ms = startUserMatch(g);
    const side = userSide(g, g.fixtures.find((f) => f.id === ms.fixture)!);
    stepSampled(ms, at, side, []);
    const key = ms.score[side] === 0 && ms.score[1 - side] === 0 ? '0-0' : ms.score[side] === 1 && ms.score[1 - side] === 0 ? '1-0' : '';
    if (!key || groups[key]!.base.length >= want) continue;
    const grp = groups[key]!;
    const branches: [PlanSample[], number, number][] = [[grp.base, PLAN.balanced, 1], [grp.def, PLAN.defend, 1], [grp.hold, PLAN.hold, 1], [grp.holdWaste, PLAN.hold, 3]];
    branches.forEach(([list, plan, waste], b) => {
      const h = clone(g);
      const live = h.live!;
      if (plan !== PLAN.balanced) userMatchPlan(h, plan);
      live.teams[side]!.tactic.timeWasting = waste;
      const mark = markOf(live);
      const c0 = meanCond(live, side);
      playToEnd(live);
      const s = samplePlan(live, side, c0, mark);
      list.push(s);
      const final = live.score[side]! - live.score[1 - side]!;
      grp.result[b]![final > 0 ? 0 : final === 0 ? 1 : 2]!++;
    });
  }
  const lines = [`### Defans ile Rölanti: 60. dakikada 0-0 ve 1-0 (kullanıcı önde), 4-3-3, normal rakip; ${tried} maç denendi`, ''];
  const keys: [keyof PlanSample, string][] = [
    ['poss', 'topa sahip olma'], ['inPlay', 'topla oynanan süre (sn, iki takım; yavaş oyun dahil)'], ['passes', 'pas denemesi'], ['riskyShare', 'riskli pas oranı'],
    ['boxAgainst', 'rakibin ceza sahasına girişi'], ['centralAgainst', 'rakibin merkezden girişi'], ['shotsAgainst', 'yenen şut'], ['xgAgainst', 'yenen xG'],
    ['shots', 'şut'], ['xg', 'xG'], ['winHeight', 'top kazanılan ort. dilim'], ['condLoss', 'kondisyon kaybı (60→son)'],
    ['goals', 'atılan gol (60→son)'], ['against', 'yenen gol (60→son)'],
  ];
  for (const [score, grp] of Object.entries(groups)) {
    lines.push(`#### ${score} (60. dakikadan sonrası, ${grp.base.length} maç; aynı maçın aynı anından dört dal)`, '');
    lines.push('| ölçü | Dengeli’de kal | Defans | Rölanti | Rölanti + zaman geçirme (çok) | Defans − Rölanti |', '|---|---:|---:|---:|---:|---:|');
    for (const [key, label] of keys) {
      const [d, ci] = paired(pick(grp.def, key), pick(grp.hold, key));
      const pct = key === 'poss' || key === 'riskyShare';
      lines.push(`| ${label} | ${fmt(key, mean(pick(grp.base, key)))} | ${fmt(key, mean(pick(grp.def, key)))} | ${fmt(key, mean(pick(grp.hold, key)))} | ${fmt(key, mean(pick(grp.holdWaste, key)))} | ${pct ? `${f1(d * 100)} ± ${f1(ci * 100)} puan` : `${f2(d)} ± ${f2(ci)}`} |`);
    }
    lines.push(`| sonuç (G/B/M) | ${grp.result.map((r) => r.join('/')).join(' | ')} | |`, '');
  }
  write('score', lines);
});

it('paths: 65. dakika kaydından üç yol', () => {
  if (!LAB.includes('paths')) return;
  const morning = matchMorning(2, PLAN.attack);
  const n = Number(process.env.PATHS_N ?? 30);
  const at = 65 * 60;
  const plans = [PLAN.attack, PLAN.hold, PLAN.defend];
  const names = ['Atakta kal', 'Rölantiye geç', 'Defansa geç'];
  const touches = plans.map(() => new Array<number>(66).fill(0));
  const tired = plans.map(() => new Array<number>(11).fill(0));
  const samples: PlanSample[][] = plans.map(() => []);
  let identical = 0;
  let slots: number[] = [];
  for (let i = 0; i < n; i++) {
    const g = clone(morning);
    g.meta.seed = `yol-${i}`;
    const ms = startUserMatch(g);
    const side = userSide(g, g.fixtures.find((f) => f.id === ms.fixture)!);
    stepSampled(ms, at, side, []);
    slots = ms.teams[side]!.tactic.slots.map((s) => s.pos);
    // Gerçek kayıt: serialize → üç kez yükle. Geçmiş (olaylar, skor, durum özeti) üç yolda birebir aynı.
    const save = JSON.stringify(serializeGame(g));
    // Üç yükleme aynı durum özetini verir; olaylar ve skor kaydedilen maçınkiyle aynıdır.
    let hash = '';
    // Kayıt alanları sıralı yazar: karşılaştırma alan sırasından bağımsızdır.
    const events = canonicalStringify([ms.events, ms.score, ms.sec]);
    let same = true;
    plans.forEach((plan, b) => {
      const h = deserializeGame(JSON.parse(save));
      if (b === 0) hash = hashGame(h);
      if (hashGame(h) !== hash || canonicalStringify([h.live!.events, h.live!.score, h.live!.sec]) !== events) same = false;
      const live = h.live!;
      const before = live.teams[side]!.xi.map((index) => (index >= 0 ? live.players[index]!.cond : 0));
      if (plan !== PLAN.attack) userMatchPlan(h, plan);
      const mark = markOf(live);
      const c0 = meanCond(live, side);
      stepSampled(live, Infinity, side, touches[b]!);
      samples[b]!.push(samplePlan(live, side, c0, mark));
      live.teams[side]!.xi.forEach((index, s) => {
        if (index >= 0 && before[s]! > 0) tired[b]![s]! += before[s]! - live.players[index]!.cond;
      });
    });
    if (same) identical++;
  }
  const lines = [
    `### Aynı maçın 65. dakika kaydından üç yol (4-3-3, maça Atak planıyla çıkıldı; ${n} maç, her biri kaydedilip üç kez yüklendi)`, '',
    `Geçmiş birebir aynı (durum özeti + 65'e kadarki olaylar): ${identical}/${n} maçta.`, '',
    '| ölçü (65→son) | ' + names.join(' | ') + ' |', '|---|---:|---:|---:|',
  ];
  const keys: [keyof PlanSample, string][] = [
    ['poss', 'topa sahip olma'], ['passes', 'pas denemesi'], ['riskyShare', 'riskli pas oranı'], ['boxEntries', 'ceza sahası girişi'],
    ['boxAgainst', 'rakibin ceza sahası girişi'], ['shots', 'şut'], ['xg', 'xG'], ['shotsAgainst', 'yenen şut'], ['xgAgainst', 'yenen xG'],
    ['caught', 'top kaybında ileride yakalanan'], ['condLoss', 'kondisyon kaybı (ort.)'], ['goals', 'gol'], ['against', 'yenen gol'],
  ];
  for (const [key, label] of keys) lines.push(`| ${label} | ${samples.map((l) => fmt(key, mean(pick(l, key)))).join(' | ')} |`);
  lines.push('', 'Oyuncuların topu aldığı yer (65→son, maç başına top alma sayısı ve ortalama dilim; 0 kendi ceza sahası … 5 rakip ceza sahası) ve kondisyon kaybı:', '');
  lines.push('| mevki | ' + names.map((x) => `${x}: top alma / dilim / kondisyon kaybı`).join(' | ') + ' |', '|---|---:|---:|---:|');
  for (let s = 0; s < 11; s++) {
    const cells = plans.map((_, b) => {
      let c = 0;
      let band = 0;
      for (let k = 0; k < 6; k++) {
        c += touches[b]![s * 6 + k]!;
        band += k * touches[b]![s * 6 + k]!;
      }
      return `${f1(c / n)} / ${c > 0 ? f2(band / c) : '-'} / ${f1(tired[b]![s]! / n)}`;
    });
    lines.push(`| ${s} ${POS_KEYS[slots[s]!] ?? ''} | ${cells.join(' | ')} |`);
  }
  write('paths', lines);
});

it('dials: karşı pres, kontra ve zaman geçirme ayrı ayrı', () => {
  if (!LAB.includes('dials')) return;
  const { g, fixtures } = world();
  const list = runs(SEEDS, fixtures);
  const user = (s: GameState) => s.clubs[s.user.clubId]!.tactic;
  const variants: [string, (s: GameState) => void][] = [
    ['Dengeli (karşı pres kapalı, kontra kapalı)', () => undefined],
    ['+ karşı pres', (s) => (user(s).counterPress = 1)],
    ['+ kontra', (s) => (user(s).counter = 1)],
    ['+ kontra, ilk hedef arkaya', (s) => { user(s).counter = 1; user(s).outlet = 1; }],
    ['+ kontra, ilk hedef ayağa', (s) => { user(s).counter = 1; user(s).outlet = 2; }],
    ['+ önde baskı ayarı (pres 3), karşı pres kapalı', (s) => (user(s).pressing = 3)],
  ];
  const results = variants.map(([, tweak]) => list.map((r) => full(g, r.fixture, r.seed, 2, PLAN.balanced, false, tweak)));
  const keys: [keyof PlanSample, string][] = [
    ['regains', 'top kaybından hemen sonra geri kazanma'], ['breakGainAgainst', 'rakibin top kazanınca 10 sn ilerlemesi'], ['highWins', 'rakip yarıda top kazanma'], ['breakGain', 'top kazanınca 10 sn ilerleme'],
    ['breakBox', '10 sn içinde ceza sahası girişi'], ['poss', 'topa sahip olma'], ['shots', 'şut'], ['xg', 'xG'], ['xgAgainst', 'yenen xG'],
    ['pressBroken', 'pres kırılma'], ['condLoss', 'kondisyon kaybı'],
  ];
  const lines = [`### Tek ayar farkı (4-3-3 Dengeli üzerine, sabit rakip, ${SEEDS} ortak tohum)`, ''];
  lines.push('| ölçü | ' + variants.map((v) => v[0]).join(' | ') + ' |', '|---|' + variants.map(() => '---:').join('|') + '|');
  for (const [key, label] of keys) lines.push(`| ${label} | ${results.map((l) => fmt(key, mean(pick(l, key)))).join(' | ')} |`);
  lines.push('', 'Eşleştirilmiş farklar (Dengeli\'ye göre):', '');
  const diff = (i: number, key: keyof PlanSample): string => {
    const [d, ci] = paired(pick(results[i]!, key), pick(results[0]!, key));
    return `${f2(d)} ± ${f2(ci)}`;
  };
  lines.push(`- karşı pres → hemen geri kazanma: ${diff(1, 'regains')}, rakibin top kazanınca ilerlemesi: ${diff(1, 'breakGainAgainst')}, kondisyon kaybı: ${diff(1, 'condLoss')}`);
  lines.push(`- kontra → top kazanınca ilerleme: ${diff(2, 'breakGain')}, 10 sn içinde ceza sahası: ${diff(2, 'breakBox')}`);
  lines.push(`- kontra arkaya → ilerleme: ${diff(3, 'breakGain')}; ayağa → ilerleme: ${diff(4, 'breakGain')}`);
  lines.push(`- pres 3 → rakip yarıda top kazanma: ${diff(5, 'highWins')}, kondisyon kaybı: ${diff(5, 'condLoss')}`);
  write('dials', lines);
});

