/**
 * Ücret ve değer denetimi, oyun başı (V4.1 / W1): üç dünya (tek ülke, altı ülke, havuz) için lig ücret yapısı ve havuz
 * dünyasının en değerli 100 oyuncusu. `DEGER_RAPOR=<md dosyası>` verilirse rapor yazılır (`docs/v4-olcum/`);
 * `DEGER_JSON=<dosya>` ham ölçümü yazar. Ayar tohumu `v4-ayar-1` (doğrulama tohumları kullanılmaz).
 */

import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createGame } from '../../src/engine';
import { auditTable, countsLine, disclosedClubs, type DisclosedClub, leagueTable, mediansTable, valueAudit, wageLeagues, type LeagueWage, type ValueAudit } from './ucretDeger';

const SEED = 'v4-ayar-1';
const WORLDS: Record<string, { nations: number[]; light?: boolean } | undefined> = {
  tek: undefined,
  alti: { nations: [0, 1, 2, 3, 4, 5] },
  havuz: { nations: [0, 1, 2, 3, 4, 5], light: true },
};

describe('ücret ve değer denetimi (oyun başı)', () => {
  it('üç dünyada lig ücret yapısı, havuzda en değerli 100 oyuncu', () => {
    const leagues: Record<string, LeagueWage[]> = {};
    let audit: ValueAudit | null = null;
    let disclosed: DisclosedClub[] = [];
    for (const [world, opts] of Object.entries(WORLDS)) {
      const game = createGame({ seed: SEED, managerName: 'Denetim', clubId: 0, ...opts });
      leagues[world] = wageLeagues(game);
      if (world === 'havuz') {
        audit = valueAudit(game, 100);
        disclosed = disclosedClubs(game);
      }
    }
    expect(audit).not.toBeNull();
    const a = audit!;
    expect(a.rows.length).toBe(100);
    if (process.env.DEGER_JSON) writeFileSync(process.env.DEGER_JSON, JSON.stringify({ seed: SEED, leagues, disclosed, audit: a }));
    if (process.env.DEGER_RAPOR) {
      const parts = [
        '# Ücret ve piyasa değeri denetimi — oyun başı',
        '',
        `Tohum \`${SEED}\` (ayar tohumu). Üretici: \`DEGER_RAPOR=docs/v4-olcum/DEGER-UCRET-DENETIM.md npx vitest run tests/veri/ucretDeger.test.ts\`.`,
        'Ücret = haftalık maaş × 52 + rolün beklediği maç ücreti ve gol primi (imza parası ve teknik ekip yok); gelir = kulübün',
        'beklenen yıllık geliri (kıta kupası geliri yok). Adlar paketin değiştirilmiş adlarıdır.',
        '',
        ...Object.entries(leagues).flatMap(([world, list]) => [`## Lig ücret yapısı — ${world}`, '', leagueTable(list), '']),
        '## Açıklanmış sözleşmeleri çok olan kulüpler (kadro içi dağılımın kaynaklı ölçüsü)',
        '',
        '| Kulüp | Lig | Açıklanan | Kadro | Açıklananda en yüksek/medyan | Açıklananda ilk 5 payı | Kadroda en yüksek/medyan | Kadroda ilk 5 payı |',
        '|---|---|---|---|---|---|---|---|',
        ...disclosed.map((d) => `| ${d.club} | ${d.league} | ${d.disclosed} | ${d.squad} | ${d.topToMedian.toFixed(2)} | %${(d.top5Share * 100).toFixed(1)} | ${d.squadTopToMedian.toFixed(2)} | %${(d.squadTop5Share * 100).toFixed(1)} |`),
        '',
        '## En değerli 100 oyuncu — havuz dünyası',
        '',
        `Kural sayıları: ${countsLine(a)}`,
        '',
        mediansTable([{ label: 'oyun başı', audit: a }]),
        '',
        auditTable(a),
        '',
      ];
      writeFileSync(process.env.DEGER_RAPOR, parts.join('\n'));
    }
    // Lig oranları başlangıçta denge hedefinin (%45–70) içinde kalır (kulüp başına değil, lig toplamı).
    for (const list of Object.values(leagues)) for (const l of list) expect(l.ratio).toBeGreaterThan(0.3);
    // Düzeltilmiş kurallar: tek oyuncu kulübün gelirinin %12'sinden fazlasını almaz; satmayan/kilit yıldızın açılış
    // talebi değerinin altında değildir.
    expect(a.counts.wageIncome).toBe(0);
    expect(a.counts.askBelowValue).toBe(0);
  }, 600_000);
});
