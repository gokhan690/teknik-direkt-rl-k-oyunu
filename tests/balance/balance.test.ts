import { describe, expect, it } from 'vitest';
import { formatReport, isInRange, saveSizeBytes, simulateSeasons, type Metric, type SeasonSnapshot } from './harness';

const SEASONS = Number(process.env.BALANCE_SEASONS ?? 10);
const SEED = process.env.BALANCE_SEED ?? 'denge-2026';

/**
 * Performans bütçesi: orta seviye Android telefonda bir hafta < 2 sn.
 * Telefonun bu makineden ~6 kat yavaş olduğu varsayılır → burada hafta başına 330 ms eşiği.
 */
const WEEK_BUDGET_MS = 330;
const SAVE_BUDGET_BYTES = 20 * 1024 * 1024;

const avg = (list: SeasonSnapshot[], pick: (s: SeasonSnapshot) => number) =>
  list.reduce((sum, s) => sum + pick(s), 0) / list.length;

describe(`denge testi: ${SEASONS} sezon arayüzsüz simülasyon`, () => {
  const run = simulateSeasons(SEED, SEASONS);
  const t = run.totals;
  const seasons = run.seasons;
  // Lig düzeyindeki metrikler (sezon başına 2 lig = az örnek) ikinci bir tohumla birlikte ortalanır;
  // tek tohumda bu ortalamalar aralığın kenarında gürültüyle oynar.
  const second = simulateSeasons(`${SEED}-b`, SEASONS, 0, false);
  const league = [...seasons, ...second.seasons];
  // Kadro gücü ↔ puan korelasyonu 22 tohumun ortalamasından ölçülür (kullanıcı onayı, 20 Aralık; 0,72 alt sınırı
  // ve 0,90 üst sınırı DEĞİŞMEDİ). Gerekçe (KOREL8): iki tohumluk ortalamanın sd'si ≈ 0,023, popülasyon ortalaması
  // ≈ 0,725 olduğundan iki tohumla ölçüm aynı kodda ~%45 olasılıkla 0,72'nin altına düşüyordu (tek tohum sd 0,033).
  // Tohumlar sabit kuraldır, seçme yoktur: `SEED`, `${SEED}-b`, `${SEED}-k3` … `${SEED}-k22`. İlk ikisinin koşusu
  // yeniden kullanılır; ek 20 tohum yalnız bu ölçüt içindir (diğer league.* ölçütleri hâlâ iki tohumdan).
  // Bağımsız doğrulama (ayrı 22 tohumluk aile) sonucu KOREL8b raporunda.
  const CORRELATION_SEEDS = 22;
  const correlationRuns = [seasons, second.seasons];
  for (let k = 3; k <= CORRELATION_SEEDS; k++) correlationRuns.push(simulateSeasons(`${SEED}-k${k}`, SEASONS, 0, false).seasons);
  const correlation = correlationRuns.reduce((sum, list) => sum + avg(list, (s) => s.strengthCorrelation), 0) / correlationRuns.length;
  // Boş koltuk: her dünyanın on sezondaki en yüksek sayısı, aynı 22 dünyada ortalanır (kullanıcı onayı, 28 Aralık; 8 sınırı DEĞİŞMEDİ). Gerekçe:
  // tek dünyanın en yükseği aynı kodda 6 ile 12 arasında oynar. 22 dünyada sınırı aşan: önceki kodda 5 (ortalama 7,64), bu kodda 3 (7,50).
  const vacancies = correlationRuns.reduce((sum, list) => sum + Math.max(...list.map((s) => s.vacancies)), 0) / correlationRuns.length;
  // Sonuç dağılımı (ev / beraberlik / deplasman) da iki tohumun toplamından ölçülür: tek tohumun dünyasında
  // beraberlik oranı sezonlar arasında %20–26 oynar ve on sezonluk ortalama aralığın alt kenarına gürültüyle değer
  // (yedi tohumda ölçülen ortalama %24,2; tek tek %22,6–24,9).
  const results = {
    matches: t.matches + second.totals.matches, home: t.home + second.totals.home, draw: t.draw + second.totals.draw,
    away: t.away + second.totals.away,
  };
  const first = seasons[0]!;
  const last = seasons[seasons.length - 1]!;
  const per = (n: number) => n / t.matches;
  const pct = (n: number, of: number) => (100 * n) / of;
  // Para artışı: ilk iki sezonun geçiş dönemi dışarıda, sonrası yıllık bileşik.
  const base = seasons[Math.min(2, seasons.length - 1)]!;
  const years = Math.max(1, seasons.length - 1 - Math.min(2, seasons.length - 1));
  const growth = base === last ? 0 : 100 * (Math.exp(Math.log(last.totalBalance / base.totalBalance) / years) - 1);

  const metrics: Metric[] = [
    { id: 'match.goals', label: 'Maç başına gol', value: per(t.goals), min: 2.5, max: 3.0 },
    { id: 'match.home', label: 'Ev sahibi galibiyeti', value: pct(results.home, results.matches), min: 43, max: 48, unit: '%' },
    { id: 'match.draw', label: 'Beraberlik', value: pct(results.draw, results.matches), min: 23, max: 28, unit: '%' },
    { id: 'match.away', label: 'Deplasman galibiyeti', value: pct(results.away, results.matches), min: 26, max: 32, unit: '%' },
    { id: 'match.nilNil', label: '0-0 oranı', value: pct(t.nilNil, t.matches), min: 6, max: 9, unit: '%' },
    { id: 'match.bigMargin', label: '5+ farklı maç', value: pct(t.bigMargin, t.matches), min: 0, max: 2.5, unit: '%' },
    { id: 'match.shots', label: 'Takım başına şut', value: per(t.shots) / 2, min: 11, max: 14 },
    { id: 'match.onTarget', label: 'İsabet oranı', value: pct(t.onTarget, t.shots), min: 32, max: 38, unit: '%' },
    { id: 'match.conversion', label: 'Gole çevirme', value: pct(t.goals, t.shots), min: 9, max: 12, unit: '%' },
    { id: 'match.xg', label: 'xG ↔ gol sapması', value: pct(t.goals - t.xg, t.xg), min: -5, max: 5, unit: '%' },
    { id: 'match.possession', label: 'Topa sahip olma %30–70 dışı', value: pct(t.possExtreme, t.matches), min: 0, max: 3, unit: '%' },
    { id: 'match.yellows', label: 'Maç başına sarı kart', value: per(t.yellows), min: 3.5, max: 4.5 },
    { id: 'match.reds', label: 'Maç başına kırmızı kart', value: per(t.reds), min: 0.15, max: 0.25 },
    { id: 'match.pens', label: 'Maç başına penaltı', value: per(t.pens), min: 0.22, max: 0.32 },
    { id: 'match.corners', label: 'Maç başına korner', value: per(t.corners), min: 9, max: 11 },
    { id: 'match.fouls', label: 'Maç başına faul', value: per(t.fouls), min: 22, max: 28 },
    { id: 'league.champion', label: 'Şampiyon maç başına puan', value: avg(league, (s) => s.championPpg), min: 2.1, max: 2.5 },
    { id: 'league.bottom', label: 'Sonuncu maç başına puan', value: avg(league, (s) => s.bottomPpg), min: 0.5, max: 0.95 },
    { id: 'league.correlation', label: 'Kadro gücü ↔ puan korelasyonu', value: correlation, min: 0.72, max: 0.9 },
    { id: 'player.topScorer', label: 'Gol kralı (34 maç)', value: avg(league, (s) => s.topScorer), min: 18, max: 33 },
    { id: 'player.rating', label: 'Ortalama maç puanı', value: avg(seasons, (s) => s.avgRating), min: 6.6, max: 6.9 },
    { id: 'rating.mean', label: 'Maç puanı ortalaması (45+ dk oynayanlar)', value: t.lineRating.reduce((a, b) => a + b, 0) / t.lineRated.reduce((a, b) => a + b, 0), min: 6.6, max: 7 },
    { id: 'rating.high', label: '8,0 ve üstü puan oranı', value: pct(t.ratedHigh, t.lineRated.reduce((a, b) => a + b, 0)), min: 3, max: 8, unit: '%' },
    { id: 'rating.lineGap', label: 'Hatlar arası ortalama puan farkı (en çok)', value: Math.max(...t.lineRating.map((sum, i) => sum / t.lineRated[i]!)) - Math.min(...t.lineRating.map((sum, i) => sum / t.lineRated[i]!)), min: 0, max: 0.2 },
    { id: 'rating.motmAttack', label: 'Maçın adamı: hücum oyuncusu oranı', value: pct(t.motmLine[3]!, t.matches), min: 15, max: 55, unit: '%' },
    { id: 'rating.motmKeeper', label: 'Maçın adamı: kaleci oranı', value: pct(t.motmLine[0]!, t.matches), min: 3, max: 20, unit: '%' },
    { id: 'player.injuries', label: 'Takım başına sezonluk sakatlık', value: avg(seasons, (s) => s.injuriesPerTeam), min: 15, max: 25 },
    { id: 'world.caDrift', label: 'Ortalama CA kayması', value: pct(last.avgCa - run.start.avgCa, run.start.avgCa), min: -3, max: 3, unit: '%' },
    { id: 'world.age', label: 'Yaş ortalaması', value: last.avgAge, min: 25, max: 27 },
    { id: 'world.money', label: 'Toplam para artışı (yıllık)', value: growth, min: -5, max: 5, unit: '%' },
    { id: 'world.wages', label: 'Maaş / gelir', value: 100 * avg(seasons.slice(1), (s) => s.wageToIncome), min: 45, max: 70, unit: '%' },
    // Değer, sözleşmenin kalan süresine bağlıdır; bu yüzden takvimin aynı noktaları (sezon sonları) karşılaştırılır.
    { id: 'world.valueMedian', label: 'Oyuncu değeri medyanı (ilk sezon sonuna göre)', value: pct(last.valueMedian - first.valueMedian, first.valueMedian), min: -25, max: 25, unit: '%' },
    // Yaklaşık on oyuncunun değeri: tek tohumda gürültülü (çok tohumlu turda −29 % görüldü), aralık buna göre.
    { id: 'world.valueTop', label: 'Oyuncu değeri en üst %1 (ilk sezon sonuna göre)', value: pct(last.valueTop - first.valueTop, first.valueTop), min: -30, max: 30, unit: '%' },
    { id: 'world.bankrupt', label: 'İflas eden kulüp', value: Math.max(...seasons.map((s) => s.bankrupt)), min: 0, max: 0 },
    { id: 'world.squadMin', label: 'En küçük kadro', value: Math.min(...seasons.map((s) => s.squadMin)), min: 20, max: 32 },
    { id: 'world.squadMax', label: 'En büyük kadro', value: Math.max(...seasons.map((s) => s.squadMax)), min: 20, max: 32 },
    { id: 'world.players', label: 'Oyuncu sayısı', value: last.players, min: 900, max: 1400 },
    { id: 'world.transfers', label: 'Sezon başına transfer', value: avg(seasons.slice(1), (s) => s.transfers), min: 60, max: 260 },
    { id: 'world.loans', label: 'Sezon başına kiralama', value: avg(seasons.slice(1), (s) => s.loans), min: 10, max: 90 },
    { id: 'youth.promoted', label: 'Kulüp başına A takıma çıkan genç', value: avg(seasons.slice(1), (s) => s.youthPromoted), min: 2, max: 4 },
    { id: 'youth.squad', label: 'U19 kadro büyüklüğü', value: avg(seasons.slice(1), (s) => s.u19Size), min: 10, max: 20 },
    { id: 'youth.caDrift', label: 'U19 ortalama CA kayması', value: 100 * (last.u19Ca / seasons[1]!.u19Ca - 1), unit: '%', min: -8, max: 8 },
    { id: 'career.changes', label: 'Kulüp başına sezonluk menajer değişimi', value: avg(seasons.slice(1), (s) => s.managerChanges), min: 0.1, max: 0.45 },
    { id: 'dynamics.morale', label: 'Sezon sonu ortalama moral', value: avg(seasons, (s) => s.moraleAvg), min: 50, max: 70 },
    { id: 'dynamics.unhappy', label: 'Morali 35 altında olan oyuncu oranı', value: avg(seasons, (s) => s.moraleLow), min: 0.005, max: 0.12 },
    { id: 'career.vacancies', label: 'Sezon sonunda boş koltuk (en çok; 22 dünyanın ortalaması)', value: vacancies, min: 0, max: 8 },
    { id: 'world.integrity', label: 'Durum bütünlüğü sorunu', value: seasons.reduce((n, s) => n + s.problems.length, 0), min: 0, max: 0 },
    { id: 'perf.slowestWeek', label: 'En yavaş hafta', value: run.slowestWeekMs, min: 0, max: WEEK_BUDGET_MS, unit: 'ms' },
    { id: 'perf.avgWeek', label: 'Ortalama hafta', value: run.elapsedMs / run.weeks, min: 0, max: WEEK_BUDGET_MS / 4, unit: 'ms' },
    // CI koşucusu yerel makineden yavaş: eşik ölçülen değerin (~3 ms) rahat üstünde tutulur; asıl bütçe haftalık süredir.
    { id: 'perf.match', label: 'Tek maç (dünya işlemleri dahil)', value: run.elapsedMs / t.matches, min: 0, max: 8, unit: 'ms' },
    { id: 'save.size', label: 'Kayıt boyutu (sıkıştırılmamış)', value: saveSizeBytes(run.game), min: 1, max: SAVE_BUDGET_BYTES, unit: 'B' },
    // Sezon başına 612 lig, 35 kupa, 1 süper kupa ve 3 yükselme play-off maçı.
    { id: 'sim.matches', label: 'Oynanan maç', value: t.matches, min: SEASONS * 651, max: SEASONS * 651 },
    { id: 'sim.queue', label: 'Kuyruktaki olay (sızıntı yok)', value: run.game.queue.length, min: 1, max: 8 },
    { id: 'sim.inbox', label: 'Gelen kutusu kaydı (sınırlı)', value: run.game.inbox.length, min: 1, max: 200 },
  ];

  it('metrik raporu', () => {
    console.log(formatReport(`Denge raporu — tohum "${SEED}", ${SEASONS} sezon`, metrics));
    const rows = seasons.map((s) =>
      [
        s.season, `CA ${s.avgCa.toFixed(1)}`, `yaş ${s.avgAge.toFixed(1)}`, `kadro ${s.squadMin}-${s.squadMax}`,
        `oyuncu ${s.players} (serbest ${s.freeAgents})`, `kasa ${(s.totalBalance / 1e6).toFixed(0)}M`,
        `maaş/gelir ${(100 * s.wageToIncome).toFixed(0)}%`, `transfer ${s.transfers}`, `kiralık ${s.loans}`, `sakatlık ${s.injuriesPerTeam.toFixed(1)}`,
        `medyan ${(s.valueMedian / 1e3).toFixed(0)}K`, `üst ${(s.valueTop / 1e6).toFixed(1)}M`,
      ].join('  '),
    );
    console.log(rows.join('\n') + '\n');
    expect(metrics.length).toBeGreaterThan(0);
  });

  it.each(metrics.map((m) => [m.id, m] as const))('%s hedef aralıkta', (_id, metric) => {
    expect(isInRange(metric), `${metric.label}: ${metric.value} ∉ [${metric.min}, ${metric.max}]`).toBe(true);
  });

  it('aynı tohumla ikinci koşu her sezon sonunda aynı özeti verir', () => {
    const again = simulateSeasons(SEED, Math.min(3, SEASONS));
    expect(again.seasons.map((s) => s.hash)).toEqual(seasons.slice(0, again.seasons.length).map((s) => s.hash));
  });

  it('farklı tohum farklı sonuç verir', () => {
    expect(simulateSeasons(`${SEED}-b`, 1).seasons[0]!.hash).not.toBe(seasons[0]!.hash);
  });
});
