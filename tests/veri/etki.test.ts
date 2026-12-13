/**
 * V3 etki raporu (`npm run audit:effects` → `docs/V3-ETKI-RAPORU.md`): 54 özelliğin, 36 alışkanlığın ve 12 kişilik
 * özelliğinin ölçülen etkisi. Normal test koşusunda atlanır (uzun sürer); rapor yalnızca istendiğinde yazılır.
 *
 * Yöntem: aynı maçlar (aynı tohum, aynı zar akışı) ev sahibi takımın tek bir özelliği / alışkanlığı değiştirilerek
 * yeniden oynanır; tabloda değişikliğin maç başına ortalama farkı durur (eşleştirilmiş karşılaştırma).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { setupMatch } from '../../src/engine/sim/matchday';
import { newGame } from '../../src/engine/testkit';
import { playToEnd } from '../../src/engine/match/engine';
import type { MatchState } from '../../src/engine/match/types';
import { ATTR_COUNT, ATTR_KEYS, ATTR_MAX, A, H } from '../../src/engine/model/attrs';
import { HABIT_COUNT, HABIT_KEYS, HABIT_MAX, habitsConflict } from '../../src/engine/model/habits';
import type { Player } from '../../src/engine/model/state';
import {
  benchFactor, bigMatchForm, choiceTilt, demandFactor, dropFactor, growthFactor, harmonyFactor, interestShift, mediaShift,
  patienceShift, PERSONALITY_KEYS, resultsFactor, settleMood, wageMoodFactor, awayShift,
} from '../../src/engine/player/personality';

const OUT = process.env.ETKI_RAPOR;
const tr = JSON.parse(readFileSync('src/app/i18n/tr.json', 'utf8')) as Record<string, Record<string, string>>;
const N = Number(process.env.ETKI_MAC ?? 1000);

const g = newGame('etki-raporu');
// Ülkenin iki liginin bütün maçları (2 × 306): maçlar ilk farklı olaydan sonra ayrıştığı için eşleştirme varyansı
// az düşürür; 40 maçta gol sütunu ±0,4 oynuyordu.
const league = g.fixtures.filter((f) => f.cup < 0).slice(0, N);

type Read = (ms: MatchState) => number;
const COLS: { label: string; read: Read; digits: number }[] = [
  { label: 'Atılan gol', read: (ms) => ms.score[0]!, digits: 2 },
  { label: 'Yenen gol', read: (ms) => ms.score[1]!, digits: 2 },
  { label: 'xG', read: (ms) => ms.teams[0]!.stats.xg, digits: 2 },
  { label: 'Şut', read: (ms) => ms.teams[0]!.stats.shots, digits: 1 },
  { label: 'Pas %', read: (ms) => (100 * ms.teams[0]!.stats.passOk) / Math.max(1, ms.teams[0]!.stats.passes), digits: 1 },
  { label: 'Top kapma', read: (ms) => ms.teams[0]!.stats.tackles, digits: 1 },
  { label: 'Faul', read: (ms) => ms.teams[0]!.stats.fouls, digits: 1 },
  { label: 'Kart', read: (ms) => ms.teams[0]!.stats.yellows + 2 * ms.teams[0]!.stats.reds, digits: 2 },
  { label: 'Kurtarış', read: (ms) => ms.teams[0]!.stats.saves, digits: 1 },
  { label: 'Kondisyon', read: (ms) => avg(ms.players.filter((p) => p.side === 0 && p.slot >= 0).map((p) => p.cond)), digits: 1 },
  { label: 'Sakatlık', read: (ms) => ms.players.filter((p) => p.side === 0 && p.injury > 0).length, digits: 2 },
];

function avg(xs: readonly number[]): number {
  return xs.length === 0 ? 0 : xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Bütün maçları oynar; `tweak` maç kurulduktan sonra ev sahibinin oyuncularını değiştirir. */
function means(tweak: ((ms: MatchState) => void) | null): number[] {
  const sums = COLS.map(() => 0);
  for (const fixture of league) {
    const ms = setupMatch(g, fixture, false, [true, true]);
    if (tweak) tweak(ms);
    playToEnd(ms);
    COLS.forEach((c, i) => (sums[i]! += c.read(ms)));
  }
  return sums.map((s) => s / league.length);
}

const fmt = (x: number, digits: number): string => {
  const v = x.toFixed(digits);
  if (Number(v) === 0) return '·';
  return (x > 0 ? '+' : '') + v.replace('.', ',');
};

function table(rows: { name: string; delta: number[] }[]): string[] {
  const out = [`| | ${COLS.map((c) => c.label).join(' | ')} |`, `|---|${COLS.map(() => '---:').join('|')}|`];
  for (const r of rows) out.push(`| ${r.name} | ${r.delta.map((d, i) => fmt(d, COLS[i]!.digits)).join(' | ')} |`);
  return out;
}

describe('etki raporu', () => {
  it.runIf(OUT)('54 özellik, 36 alışkanlık ve 12 kişilik özelliğinin etkisini ölçer ve yazar', () => {
    const base = means(null);
    // Gürültü: değişikliksiz maçlardaki atılan gol dağılımından, iki bağımsız koşunun farkının standart hatası.
    const goals = league.map((fixture) => {
      const ms = setupMatch(g, fixture, false, [true, true]);
      playToEnd(ms);
      return ms.score[0]!;
    });
    const mean = goals.reduce((a, b) => a + b, 0) / goals.length;
    const variance = goals.reduce((a, b) => a + (b - mean) * (b - mean), 0) / Math.max(1, goals.length - 1);
    const noise = 2 * Math.sqrt((2 * variance) / goals.length);
    const lines: string[] = [];
    lines.push('# V3 etki raporu: özellikler, alışkanlıklar, kişilik', '');
    lines.push(`Bu dosyayı \`npm run audit:effects\` üretir (elle düzenlenmez). Maç sayısı: ${league.length} lig maçı, aynı tohum.`);
    lines.push('Her satır, ev sahibi takımın yalnızca o özelliği (ya da alışkanlığı) değiştirilerek aynı maçların yeniden');
    lines.push('oynanmasıyla ölçülür; hücreler değişikliğin **maç başına ortalama farkıdır** (· = fark yok). Kondisyon');
    lines.push('maç sonundaki ortalama (0–100), sakatlık maçta sakatlanan oyuncu sayısıdır.', '');
    lines.push('Taban (değişikliksiz): ' + COLS.map((c, i) => `${c.label} ${base[i]!.toFixed(c.digits).replace('.', ',')}`).join(' · ') + '.', '');
    lines.push(`Gürültü: maçlar ilk farklı olaydan sonra ayrıştığı için "Atılan gol" ve "Yenen gol" sütunlarında yaklaşık ±${noise.toFixed(2).replace('.', ',')}`);
    lines.push('içinde kalan farklar (iki standart hata) rastlantı olabilir; şut, top kapma, faul, kart ve kondisyon sütunları daha kararlıdır.', '');

    // 1) 53 özellik: +40 iç birim (görünen ölçekte +4) ve gizli sakatlığa yatkınlık.
    lines.push('## 1. Özellikler (54)', '');
    lines.push('Değişiklik: ev sahibinin bütün oyuncularında özellik +4 (1–20 ölçeğinde; içeride +40, en çok 20).', '');
    const attrRows: { name: string; delta: number[] }[] = [];
    let inert = 0;
    for (let a = 0; a < ATTR_COUNT; a++) {
      const m = means((ms) => {
        for (const p of ms.players) if (p.side === 0) p.attrs[a] = Math.min(ATTR_MAX, p.attrs[a]! + 40);
      });
      const delta = m.map((v, i) => v - base[i]!);
      if (delta.every((d) => Math.abs(d) < 1e-9)) inert++;
      attrRows.push({ name: tr.attr![ATTR_KEYS[a]!] ?? ATTR_KEYS[a]!, delta });
    }
    const prone = means((ms) => {
      for (const p of ms.players) if (p.side === 0) p.injuryProne = Math.min(20, p.injuryProne + 6);
    });
    attrRows.push({ name: `${tr.attr!.injuryProne ?? 'Sakatlığa yatkınlık'} (gizli, +6)`, delta: prone.map((v, i) => v - base[i]!) });
    lines.push(...table(attrRows), '');
    lines.push(`Bazı özelliklerin etkisi seyrek olaylara bağlıdır (penaltı, serbest vuruş, kalecinin oyun kurması): ${league.length} maçta küçük`);
    lines.push('ya da sıfır görünebilir. Her özelliğin en az bir kararı değiştirdiği ayrıca `src/engine/match/attrEffect.test.ts`');
    lines.push('içinde sınanır.', '');

    // 2) Alışkanlıklar: ev sahibinin ilk on birine eklenir (çelişen alışkanlık çıkarılır, en çok HABIT_MAX).
    lines.push('## 2. Alışkanlıklar (36)', '');
    lines.push('Değişiklik: alışkanlık ev sahibinin sahadaki bütün oyuncularına eklenir (çelişen alışkanlık çıkarılır). Kaleci');
    lines.push('alışkanlıkları yalnız kalecide, öteki alışkanlıklar kalecide etkisizdir; talimat ve disiplinle etkileşim');
    lines.push('`src/engine/match/habits.test.ts` içinde sınanır.', '');
    const habitRows: { name: string; delta: number[] }[] = [];
    for (let h = 0; h < HABIT_COUNT; h++) {
      const m = means((ms) => {
        for (const p of ms.players) {
          if (p.side !== 0 || p.slot < 0) continue;
          const kept = p.habits.filter((x) => x !== h && !habitsConflict(x, h)).slice(0, HABIT_MAX - 1);
          p.habits = [...kept, h].sort((x, y) => x - y);
        }
      });
      habitRows.push({ name: tr.habit![HABIT_KEYS[h]!] ?? HABIT_KEYS[h]!, delta: m.map((v, i) => v - base[i]!) });
    }
    lines.push(...table(habitRows), '');

    // 3) Kişilik: işlevlerin düşük (4), orta (11) ve yüksek (18) değerdeki çıktısı; öteki özellikler 11.
    lines.push('## 3. Kişilik (12)', '');
    lines.push('Her özellik tek başına 4 / 11 / 18 yapılır (öteki on biri 11). Çarpanlarda 1 = etkisiz; kaymalarda 0 = etkisiz.');
    lines.push('Maç içi etkiler (istikrar → form sapması, sportmenlik → faul ve kart, baskı altında performans → son dakika ve');
    lines.push('penaltı) ilk tabloda ve `src/engine/player/personality.test.ts` içinde ölçülür.', '');
    const proto = g.players.find((p) => p.clubId !== null)!;
    const person = (key: string, value: number): Player => {
      const p: Player = { ...proto, hidden: proto.hidden.map(() => 11), attrs: proto.attrs.slice() };
      p.attrs[A.pressure] = 110;
      if (key === 'pressure') p.attrs[A.pressure] = value * 10;
      else p.hidden[H[key as keyof typeof H]] = value;
      return p;
    };
    const effects: { label: string; f: (p: Player) => number }[] = [
      { label: 'Büyük maçta form çarpanı', f: bigMatchForm },
      { label: 'Gelişim çarpanı (20 yaş)', f: (p) => growthFactor(p, 20, 0) },
      { label: 'Gelişim çarpanı (20 yaş, yeni ülkede)', f: (p) => growthFactor(p, 20, 1) },
      { label: 'Yeni ülkede moral etkisi', f: (p) => settleMood(p, 1) },
      { label: 'Ücret talebi (kendi kulübünde kalırken)', f: (p) => demandFactor(p, true, false) },
      { label: 'Ücret talebi (başka kulübe geçerken)', f: (p) => demandFactor(p, false, true) },
      { label: 'Küçük kulübe geçişte talep artışı çarpanı', f: dropFactor },
      { label: 'İlgi eşiği kayması (itibar oranı)', f: interestShift },
      { label: 'Pazarlık sabrı kayması (tur)', f: patienceShift },
      { label: 'Transfer seçimi: para ağırlığı', f: (p) => choiceTilt(p)[0] },
      { label: 'Transfer seçimi: forma süresi ağırlığı', f: (p) => choiceTilt(p)[1] },
      { label: 'Transfer seçimi: kulüp düzeyi ağırlığı', f: (p) => choiceTilt(p)[2] },
      { label: 'Yedek kalma şikâyeti çarpanı', f: benchFactor },
      { label: 'Maaş kıyası moral çarpanı', f: wageMoodFactor },
      { label: 'Sonuçlara duyarlılık çarpanı', f: resultsFactor },
      { label: 'Lider ve takım havası etkisi çarpanı', f: harmonyFactor },
      { label: 'Ayrılma isteği eşiği kayması', f: awayShift },
      { label: 'Basındaki söze tepki kayması', f: mediaShift },
    ];
    lines.push('| Özellik | Etki | 4 | 11 | 18 |', '|---|---|---:|---:|---:|');
    let personalityRows = 0;
    for (const key of PERSONALITY_KEYS) {
      for (const e of effects) {
        const [lo, mid, hi] = [4, 11, 18].map((v) => e.f(person(key, v)));
        if (Math.abs(hi! - lo!) < 1e-9) continue;
        personalityRows++;
        const n = (x: number) => x.toFixed(3).replace('.', ',');
        lines.push(`| ${tr.personality![key] ?? key} | ${e.label} | ${n(lo!)} | ${n(mid!)} | ${n(hi!)} |`);
      }
    }
    lines.push('');
    writeFileSync(OUT!, lines.join('\n'));
    // Rapor ölçümü anlamlı olsun: özelliklerin hiçbiri bu maçlarda tümüyle etkisiz kalmamalı, kişilik tablosu dolu olmalı.
    expect(inert).toBeLessThanOrEqual(2);
    expect(personalityRows).toBeGreaterThanOrEqual(12);
  }, 1_800_000);
});
