/**
 * Çok ülkeli denge ve bütçe testi (Faz 3.11): altı ülke yüklü dünya.
 *  - "hızlı" mod (yalnızca kullanıcının ülkesi tam motorla): 10 sezon; dünya dengesi, süre ve kayıt boyutu bütçeleri.
 *  - "tam" mod (altı ülke de tam motorla): 2 sezon; süre ölçülür (bütçenin üstündedir, eşik ayrı tutulur).
 *  - "havuzlu" dünya (ligler): altı ülke hızlı mod + kıta havuzu (27 hafif ülke, 90 kulüp), aynı sezon sayısı;
 *    yeni oyun ekranının varsayılanı havuz açık olduğundan en büyük dünya budur: süre ve kayıt bütçesi ölçülür.
 */

import { describe, expect, it } from 'vitest';
import { ageOn } from '../../src/engine/core/gameDate';
import { formatReport, isInRange, saveSizeBytes, simulateSeasons, type Metric, type SeasonSnapshot, type SimulationRun } from './harness';

const SEASONS = Number(process.env.BALANCE_WORLD_SEASONS ?? 10);
const SEED = process.env.BALANCE_SEED ?? 'dunya-2026';
const NATIONS = [0, 1, 2, 3, 4, 5];

/** Telefon bu makineden ~6 kat yavaş varsayılır: 2 sn → 330 ms. Tam modda altı ülke bu bütçeyi aşar (bilinen sınır). */
/** CI koşucusu geliştirme makinesinden yavaştır; süre eşikleri `PERF_SCALE` ile çarpılır (yerelde 1). */
const SCALE = Number(process.env.PERF_SCALE ?? 1);
const WEEK_BUDGET_MS = 330 * SCALE;
const FULL_WEEK_LIMIT_MS = 900 * SCALE;
const ROLLOVER_LIMIT_MS = 750 * SCALE;
const SAVE_BUDGET_BYTES = 20 * 1024 * 1024;
/**
 * Havuzlu dünya (ligler): 222 yerine 312 kulüp, ~%30 daha çok oyuncu; haftanın işi dünya büyüklüğüyle orantılıdır
 * (profil: maçlar, kadro seçimi, transfer yapay zekâsı; havuza özgü ağır bir adım yok). Boş makinede en yavaş hafta
 * 248 ms ölçüldü (bütçenin içinde); paylaşılan makinede 394 ms'ye çıktı. Eşik, hızlı mod bütçesinin dünya oranı
 * kadar (×1,35) ayrı tutulur; tam moddaki gibi bilinen sınır olarak raporlanır.
 */
const POOL_WEEK_LIMIT_MS = 450 * SCALE;

/** Hafta başına süre; hiç hafta yoksa 0. */
const perWeek = (ms: number, weeks: number) => (weeks > 0 ? ms / weeks : 0);

const avg = (list: SeasonSnapshot[], pick: (s: SeasonSnapshot) => number) => list.reduce((sum, s) => sum + pick(s), 0) / list.length;

/** Yıldız düzeyi (CA): altı ülkeli başlangıç dünyasında ~80 oyuncu. */
const STAR = 150;

/**
 * V3 §6 — altyapıdan yıldıza: başlangıçtan sonra dünyaya giren oyuncular (çoğu altyapıdan çıkan gençler; sezonda iki
 * dış dünya oyuncusu da bu kuşaktadır). `rate`: 21 yaşını geçenlerin yüzde kaçı yıldız düzeyinde; `share`: son
 * sezondaki yıldızların yüzde kaçı bu yeni kuşaktan.
 */
function youthStars(r: SimulationRun): { rate: number; share: number } {
  const g = r.game;
  const grown = g.players.filter((p) => p.id >= r.firstNewId && ageOn(p.birth, g.today) >= 21);
  const stars = g.players.filter((p) => p.ca >= STAR);
  return {
    rate: grown.length ? (100 * grown.filter((p) => p.ca >= STAR).length) / grown.length : 0,
    share: stars.length ? (100 * stars.filter((p) => p.id >= r.firstNewId).length) / stars.length : 0,
  };
}

/** V3 §6 — Avrupa gelişimi: başlangıçta 21 yaş ve altı, dünyada kalan oyuncuların ortalama CA artışı (hafif kıta / lig kulübü). */
function youngGrowth(r: SimulationRun, light: boolean): number {
  const byId = new Map(r.game.players.map((p) => [p.id, p]));
  let sum = 0;
  let n = 0;
  for (const y of r.startYoung) {
    const p = y.light === light ? byId.get(y.id) : undefined;
    if (!p) continue;
    sum += p.ca - y.ca;
    n++;
  }
  return n > 0 ? sum / n : 0;
}

describe(`çok ülkeli denge: ${SEASONS} sezon, altı ülke`, () => {
  const run = simulateSeasons(SEED, SEASONS, 0, false, { nations: NATIONS, active: [0] });
  // Hızlı mod süresi en az iki sezonda ölçülür. Ana tohumda bot daha erken kovulup yurt dışına geçerse eksik haftalar sıradaki yazılı
  // tohumlarla (`-1`, `-2`, …) tamamlanır; ana tohum atılmaz: bütün denge ölçütleri ve onun haftaları sayılmaya devam eder.
  // 24 Aralık: 24 dünyada erken geçiş yayındaki sürümde 1, yenide 2; yenide biri ana tohuma denk geldi (47 hafta).
  const fastNeed = Math.min(100, SEASONS * 50);
  const fast = { weeks: run.fastWeeks, ms: run.fastElapsedMs, slowest: run.slowestNormalWeekMs, rollover: run.rolloverWeekMs };
  for (let i = 1; fast.weeks < fastNeed && i <= 5; i++) {
    const extra = simulateSeasons(`${SEED}-${i}`, Math.min(2, SEASONS), 0, false, { nations: NATIONS, active: [0] });
    fast.weeks += extra.fastWeeks;
    fast.ms += extra.fastElapsedMs;
    fast.slowest = Math.max(fast.slowest, extra.slowestNormalWeekMs);
    fast.rollover = Math.max(fast.rollover, extra.rolloverWeekMs);
  }
  const full = simulateSeasons(`${SEED}-tam`, Math.min(2, SEASONS), 0, false, { nations: NATIONS, active: NATIONS });
  const pool = simulateSeasons(`${SEED}-havuz`, SEASONS, 0, false, { nations: NATIONS, active: [0], light: true });
  // Havuzlu dünyada (yeni sezonun kurulan kupaları) üç kıta kupası da 2026/27 düzeninde mi: 8, 8, 6 maçlı lig
  // aşaması ve beş turlu eleme (play-off, son 16, çeyrek final, yarı final, final; yalnız 36 takımlı düzende kurulur).
  const poolPhases = pool.game.cups.filter((c) => c.nation < 0).sort((a, b) => a.kind - b.kind)
    .filter((c, i) => c.groupRounds === [8, 8, 6][i] && c.rounds.length === 5).length;
  const game = run.game;
  const seasons = run.seasons;
  const first = seasons[0]!;
  const last = seasons[seasons.length - 1]!;
  const pct = (n: number, of: number) => (100 * n) / of;
  const base = seasons[Math.min(2, seasons.length - 1)]!;
  const years = Math.max(1, seasons.length - 1 - Math.min(2, seasons.length - 1));
  const growth = base === last ? 0 : 100 * (Math.exp(Math.log(last.totalBalance / base.totalBalance) / years) - 1);

  // Yabancı sınırı: sınırı olan ülkelerde hiçbir kulüp aşmaz.
  let overLimit = 0;
  for (const club of game.clubs) {
    const limit = [16, 0, 0, 0, 0, 0][club.nation] ?? 0;
    if (limit === 0) continue;
    const foreign = game.players.filter((p) => p.clubId === club.id && p.nation !== club.nation).length;
    if (foreign > limit) overLimit++;
  }
  const archive = game.archive[game.archive.length - 1]!;
  const contWinners = game.archive.filter((a) => a.cups.filter((c) => c.nation < 0 && c.winner >= 0).length === 3).length;
  // Yalnızca kulübü olan ülkeler katsayı toplar (ligsiz ülkeler yalnızca uyruktur).
  const coefSeasons = Math.min(...game.nations.filter((n) => game.clubs.some((c) => c.nation === n.id)).map((n) => n.coef.length));
  // Kıta kupalarını farklı ülkeler kazanabiliyor mu (tek ülke hâkimiyeti yok).
  const contNations = new Set(game.archive.flatMap((a) => a.cups.filter((c) => c.nation < 0 && c.winner >= 0).map((c) => game.clubs[c.winner]!.nation)));
  const stars = youthStars(run);
  // V3 §6: üçüncü kariyer (havuzlu dünya) için de on sezonluk ekonomi dengesi (ilki `balance.test`, ikincisi `run`).
  const ps = pool.seasons;
  const pFirst = ps[0]!;
  const pLast = ps[ps.length - 1]!;
  const pBase = ps[Math.min(2, ps.length - 1)]!;
  const pYears = Math.max(1, ps.length - 1 - Math.min(2, ps.length - 1));
  const poolGrowth = pBase === pLast ? 0 : 100 * (Math.exp(Math.log(pLast.totalBalance / pBase.totalBalance) / pYears) - 1);
  const poolStars = youthStars(pool);
  const lightGrowth = youngGrowth(pool, true);
  const leagueGrowth = youngGrowth(pool, false);

  const metrics: Metric[] = [
    { id: 'world.clubs', label: 'Kulüp sayısı', value: game.clubs.length, min: 222, max: 222 },
    { id: 'world.caDrift', label: 'Ortalama CA kayması', value: pct(last.avgCa - run.start.avgCa, run.start.avgCa), min: -4, max: 4, unit: '%' },
    { id: 'world.age', label: 'Yaş ortalaması', value: last.avgAge, min: 24.5, max: 27 },
    { id: 'world.money', label: 'Toplam para artışı (yıllık)', value: growth, min: -5, max: 5, unit: '%' },
    { id: 'world.wages', label: 'Maaş / gelir', value: 100 * avg(seasons.slice(1), (s) => s.wageToIncome), min: 45, max: 70, unit: '%' },
    { id: 'world.valueMedian', label: 'Oyuncu değeri medyanı (ilk sezon sonuna göre)', value: pct(last.valueMedian - first.valueMedian, first.valueMedian), min: -25, max: 25, unit: '%' },
    { id: 'world.bankrupt', label: 'İflas eden kulüp', value: Math.max(...seasons.map((s) => s.bankrupt)), min: 0, max: 0 },
    { id: 'world.squadMin', label: 'En küçük kadro', value: Math.min(...seasons.map((s) => s.squadMin)), min: 20, max: 32 },
    { id: 'world.squadMax', label: 'En büyük kadro', value: Math.max(...seasons.map((s) => s.squadMax)), min: 20, max: 32 },
    { id: 'world.players', label: 'Oyuncu sayısı', value: Math.max(...seasons.map((s) => s.players)), min: 5400, max: 8400 },
    { id: 'world.transfers', label: 'Kulüp başına sezonluk transfer', value: avg(seasons.slice(1), (s) => s.transfers) / game.clubs.length, min: 1.5, max: 7 },
    { id: 'world.foreign', label: 'Yabancı sınırını aşan kulüp', value: overLimit, min: 0, max: 0 },
    { id: 'quick.goals', label: 'Hızlı sonuç: maç başına gol', value: avg(seasons, (s) => s.quickGoals), min: 2.4, max: 3.1 },
    { id: 'quick.home', label: 'Hızlı sonuç: ev sahibi galibiyeti', value: 100 * avg(seasons, (s) => s.quickHome), min: 41, max: 50, unit: '%' },
    // On iki ligin ortalaması; onu hızlı sonuç modeliyle oynanır (tek maç gürültüsü tam motordan biraz fazladır).
    { id: 'league.correlation', label: 'Kadro gücü ↔ puan korelasyonu', value: avg(seasons, (s) => s.strengthCorrelation), min: 0.58, max: 0.92 },
    { id: 'cup.continental', label: 'Üç kıta kupası da tamamlanan sezon', value: contWinners, min: SEASONS, max: SEASONS },
    { id: 'cup.nations', label: 'Kıta kupası kazanan farklı ülke', value: contNations.size, min: Math.min(2, SEASONS), max: 6 },
    { id: 'cup.coef', label: 'Ülke katsayısı sezonu', value: coefSeasons, min: Math.min(5, SEASONS), max: 5 },
    // Altı ulusal kupa, altı süper kupa, üç kıta kupası ve dört yükselme play-off'u (TUR, ENG, ESP, ITA).
    // Ligler: Almanya ve Fransa'nın düşme play-off'u da kupa olarak arşivlenir (19 → 21).
    { id: 'cup.summaries', label: 'Son sezonda arşivlenen kupa', value: archive.cups.length, min: 21, max: 21 },
    { id: 'career.changes', label: 'Kulüp başına sezonluk menajer değişimi', value: avg(seasons.slice(1), (s) => s.managerChanges), min: 0.1, max: 0.45 },
    { id: 'career.vacancies', label: 'Sezon sonunda boş koltuk (en çok)', value: Math.max(...seasons.map((s) => s.vacancies)), min: 0, max: 40 },
    { id: 'world.integrity', label: 'Durum bütünlüğü sorunu', value: seasons.reduce((n, s) => n + s.problems.length, 0), min: 0, max: 0 },
    { id: 'perf.slowestWeek', label: 'Hızlı mod: en yavaş hafta (sezon devri hariç)', value: fast.slowest, min: 0, max: WEEK_BUDGET_MS, unit: 'ms' },
    // Sezon devri (emeklilik, sözleşmeler, altyapı, fikstür) yılda bir kez ve ilerleme göstergesiyle çalışır.
    { id: 'perf.rollover', label: 'Hızlı mod: sezon devri haftası', value: fast.rollover, min: 0, max: ROLLOVER_LIMIT_MS, unit: 'ms' },
    { id: 'perf.avgWeek', label: 'Hızlı mod: ortalama hafta', value: perWeek(fast.ms, fast.weeks), min: 0, max: WEEK_BUDGET_MS / 2, unit: 'ms' },
    // Hızlı mod ölçümü en az iki sezonu kapsar (bot erken yurt dışına geçip ölçümü boşaltmasın).
    { id: 'perf.fastWeeks', label: 'Hızlı mod: ölçülen hafta (bot yurt dışına geçmeden)', value: fast.weeks, min: fastNeed, max: SEASONS * 53 },
    // Bot kovulup yurt dışına geçince o ülke de tam motora girer (1 → 3 ülke): tam mod eşikleriyle ayrı ölçülür.
    { id: 'perf.movedSlowest', label: 'Bot yurt dışında (çok ülke tam motorla): en yavaş hafta', value: run.movedSlowestWeekMs, min: 0, max: FULL_WEEK_LIMIT_MS, unit: 'ms' },
    { id: 'perf.movedAvg', label: 'Bot yurt dışında (çok ülke tam motorla): ortalama hafta', value: perWeek(run.movedElapsedMs, run.movedWeeks), min: 0, max: WEEK_BUDGET_MS, unit: 'ms' },
    { id: 'perf.fullSlowest', label: 'Tam mod (6 ülke): en yavaş hafta', value: full.slowestNormalWeekMs, min: 0, max: FULL_WEEK_LIMIT_MS, unit: 'ms' },
    { id: 'perf.fullAvg', label: 'Tam mod (6 ülke): ortalama hafta', value: full.elapsedMs / full.weeks, min: 0, max: WEEK_BUDGET_MS, unit: 'ms' },
    { id: 'save.size', label: 'Kayıt boyutu (sıkıştırılmamış)', value: saveSizeBytes(game), min: 1, max: SAVE_BUDGET_BYTES, unit: 'B' },
    { id: 'save.sizeFull', label: 'Kayıt boyutu, tam mod', value: saveSizeBytes(full.game), min: 1, max: SAVE_BUDGET_BYTES, unit: 'B' },
    { id: 'pool.phases', label: 'Havuzlu dünya: 2026/27 düzenindeki kıta kupası', value: poolPhases, min: 3, max: 3 },
    { id: 'pool.slowestWeek', label: 'Havuzlu dünya: en yavaş hafta (sezon devri hariç)', value: pool.slowestNormalWeekMs, min: 0, max: POOL_WEEK_LIMIT_MS, unit: 'ms' },
    { id: 'pool.rollover', label: 'Havuzlu dünya: sezon devri haftası', value: pool.rolloverWeekMs, min: 0, max: ROLLOVER_LIMIT_MS, unit: 'ms' },
    { id: 'pool.avgWeek', label: 'Havuzlu dünya: ortalama hafta', value: perWeek(pool.fastElapsedMs, pool.fastWeeks), min: 0, max: WEEK_BUDGET_MS, unit: 'ms' },
    { id: 'pool.fastWeeks', label: 'Havuzlu dünya: ölçülen hafta (bot yurt dışına geçmeden)', value: pool.fastWeeks, min: Math.min(100, SEASONS * 50), max: SEASONS * 53 },
    { id: 'pool.movedSlowest', label: 'Havuzlu dünya, bot yurt dışında: en yavaş hafta', value: pool.movedSlowestWeekMs, min: 0, max: FULL_WEEK_LIMIT_MS, unit: 'ms' },
    { id: 'pool.integrity', label: 'Havuzlu dünya: durum bütünlüğü sorunu', value: pool.seasons.reduce((n, s) => n + s.problems.length, 0), min: 0, max: 0 },
    { id: 'save.sizePool', label: 'Kayıt boyutu, havuzlu dünya', value: saveSizeBytes(pool.game), min: 1, max: SAVE_BUDGET_BYTES, unit: 'B' },
    { id: 'pool.money', label: 'Havuzlu dünya: toplam para artışı (yıllık)', value: poolGrowth, min: -5, max: 5, unit: '%' },
    { id: 'pool.wages', label: 'Havuzlu dünya: maaş / gelir', value: 100 * avg(ps.slice(1), (s) => s.wageToIncome), min: 45, max: 70, unit: '%' },
    { id: 'pool.valueMedian', label: 'Havuzlu dünya: oyuncu değeri medyanı (ilk sezon sonuna göre)', value: pct(pLast.valueMedian - pFirst.valueMedian, pFirst.valueMedian), min: -25, max: 25, unit: '%' },
    { id: 'pool.bankrupt', label: 'Havuzlu dünya: iflas eden kulüp', value: Math.max(...ps.map((s) => s.bankrupt)), min: 0, max: 0 },
    // V3 §6: altyapıdan yıldıza ve Avrupa (hafif kıta kulüpleri) gelişimi.
    { id: 'youth.starRate', label: 'Yeni kuşak (21+) içinde yıldız (CA ≥ 150)', value: stars.rate, min: 0.05, max: 8, unit: '%' },
    { id: 'youth.starShare', label: 'Son sezon yıldızlarında yeni kuşak payı', value: stars.share, min: 5, max: 85, unit: '%' },
    { id: 'pool.starShare', label: 'Havuzlu dünya: son sezon yıldızlarında yeni kuşak payı', value: poolStars.share, min: 5, max: 85, unit: '%' },
    { id: 'europe.youngGrowth', label: 'Havuzlu dünya: hafif kıta kulübündeki gencin CA artışı', value: lightGrowth, min: 3, max: 60 },
    { id: 'europe.growthRatio', label: 'Havuzlu dünya: hafif kıta / lig genci CA artışı oranı', value: leagueGrowth > 0 ? lightGrowth / leagueGrowth : 0, min: 0.4, max: 1.6 },
    { id: 'sim.queue', label: 'Kuyruktaki olay (sızıntı yok)', value: game.queue.length, min: 1, max: 8 },
    { id: 'sim.news', label: 'Haber kaydı (sınırlı)', value: game.news.length, min: 1, max: 120 },
  ];

  it('metrik raporu', () => {
    console.log(formatReport(`Çok ülkeli denge — tohum "${SEED}", ${SEASONS} sezon`, metrics));
    console.log(seasons.map((s) => `${s.season}  CA ${s.avgCa.toFixed(1)}  yaş ${s.avgAge.toFixed(1)}  kadro ${s.squadMin}-${s.squadMax}  oyuncu ${s.players} (serbest ${s.freeAgents})  kasa ${(s.totalBalance / 1e6).toFixed(0)}M  transfer ${s.transfers}  menajer ${s.managerChanges.toFixed(2)}  boş ${s.vacancies}`).join('\n') + '\n');
    expect(metrics.length).toBeGreaterThan(0);
  });

  it.each(metrics.map((m) => [m.id, m] as const))('%s hedef aralıkta', (_id, metric) => {
    expect(isInRange(metric), `${metric.label}: ${metric.value} ∉ [${metric.min}, ${metric.max}]`).toBe(true);
  });
});
