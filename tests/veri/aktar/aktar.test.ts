/**
 * Veri içe aktarma komutu (V4 A2): `npm run import:data`. Ağa çıkmaz; yalnızca verilen dosyaları okur.
 *
 *   AKTAR_DOSYA=<yol.csv|yol.json>   işlenecek içe aktarma dosyası (verilmezse buradaki sentetik örnek)
 *   AKTAR_PAKET=<paket.json>         hedef paket (verilmezse: dosya verildiyse yerleşik paket, yoksa sentetik paket)
 *   AKTAR_YAZ=1 AKTAR_CIKTI=<yol>    sonuç paketi bu yola yazar; ikisi birlikte verilmedikçe DENEME MODUdur
 *   AKTAR_RAPOR=<yol>                raporu ayrıca bu dosyaya yazar
 *   AKTAR_ORNEK_YAZ=1                buradaki şablon ve sentetik örnek dosyalarını yeniden üretir
 *
 * Doldurulmuş gerçek dosyalar, ham veriler ve erişim anahtarları depoya eklenmez: `AKTAR_DOSYA` depo dışındaki bir
 * yolu gösterir. Bu klasördeki örnekler sentetiktir (uydurma kimlik ve sayılar) ve kapsam ölçümü sayılmaz.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../../src/engine';
import {
  applyImport, formatImport, importTemplate, IMPORT_VERSION_2, parseImport, validateImport, type ImportCounts, type ImportReport,
} from '../../../src/engine/datapack/importData';
import { SAMPLE_COMMENTS, syntheticImport, syntheticPack, TEMPLATE_COMMENTS, TEMPLATE_COMMENTS_V2 } from '../../../src/engine/datapack/importSample';
import { validatePack, type DataPack } from '../../../src/engine/datapack/schema';

const here = dirname(fileURLToPath(import.meta.url));
const at = (name: string): string => join(here, name);
const read = (path: string): string => readFileSync(path, 'utf8');

const FILES: Record<string, string> = {
  'sablon.csv': importTemplate('csv', TEMPLATE_COMMENTS),
  'sablon.json': importTemplate('json'),
  'sablon-v2.csv': importTemplate('csv', TEMPLATE_COMMENTS_V2, IMPORT_VERSION_2),
  'sablon-v2.json': importTemplate('json', [], IMPORT_VERSION_2),
  'ornek-sentetik.csv': formatImport(syntheticImport(), 'csv', SAMPLE_COMMENTS),
  'ornek-sentetik.json': formatImport(syntheticImport(), 'json'),
  'sentetik-paket.json': `${JSON.stringify(syntheticPack(), null, 1)}\n`,
};

/** Raporun düz metni (komut satırı çıktısı; oyun metni değildir, bu yüzden motorda durmaz). */
function importReportText(report: ImportReport): string {
  const line = (name: string, c: ImportCounts): string =>
    `${name}: eklendi ${c.added}, güncellendi ${c.updated}, değişmedi ${c.unchanged}, eski kaynak atlandı ${c.skippedOlder}, reddedildi ${c.rejected}`;
  const out = [
    report.dryRun ? 'DENEME MODU: paket değişmedi.' : 'YAZMA MODU: sonuç paketi üretildi.',
    `Satır: ${report.rows} · değeri değişen oyuncu: ${report.players} · eklenen kaynak: ${report.sourcesAdded.length > 0 ? report.sourcesAdded.join(', ') : 'yok'}`,
    line('Toplam', report.totals),
    ...report.metrics.map((m) => line(`  ${m.metric}`, m.counts)),
  ];
  for (const issue of report.issues) {
    out.push(`${issue.level === 'error' ? 'HATA' : 'UYARI'} satır ${issue.row < 0 ? '-' : issue.row + 1}: ${issue.code}${issue.detail !== undefined ? ` (${issue.detail})` : ''}`);
  }
  return out.join('\n');
}

const env = process.env;
const kindOf = (path: string): 'json' | 'csv' => (path.toLowerCase().endsWith('.json') ? 'json' : 'csv');

describe('veri içe aktarma komutu', () => {
  it('şablon ve sentetik örnek dosyaları üretildikleri kodla aynıdır', () => {
    for (const [name, text] of Object.entries(FILES)) {
      if (env.AKTAR_ORNEK_YAZ === '1') writeFileSync(at(name), text);
      expect(read(at(name)), name).toBe(text);
    }
  });

  it('şablon boş ve geçerlidir; sentetik örnek sentetik pakete hatasız işlenir ve ikinci işleyişte değişmez', () => {
    for (const kind of ['csv', 'json'] as const) {
      expect(parseImport(read(at(`sablon.${kind}`)), kind)).toEqual({ file: { format: 'tdimport', version: 1, rows: [] }, issues: [] });
      expect(parseImport(read(at(`sablon-v2.${kind}`)), kind)).toEqual({ file: { format: 'tdimport', version: 2, rows: [] }, issues: [] });
      const pack = validatePack(JSON.parse(read(at('sentetik-paket.json'))));
      const parsed = parseImport(read(at(`ornek-sentetik.${kind}`)), kind);
      expect(parsed.issues).toEqual([]);
      expect(validateImport(parsed.file!.rows, pack)).toEqual([]);
      const dry = applyImport(pack, parsed.file!);
      expect(dry.pack).toBe(pack);
      expect(dry.report.totals).toEqual({ added: 9, updated: 0, unchanged: 0, skippedOlder: 0, rejected: 0 });
      const once = applyImport(pack, parsed.file!, { dryRun: false });
      expect(applyImport(once.pack, parsed.file!, { dryRun: false }).pack).toEqual(once.pack);
    }
  });

  it('sentetik örnekteki kimlikler yerleşik pakette yoktur (gerçek kapsam sayılmaz)', () => {
    const report = applyImport(DEFAULT_PACK, syntheticImport()).report;
    expect(report.totals.rejected).toBe(syntheticImport().rows.length);
    expect(report.issues.filter((i) => i.code === 'unknownPlayer').map((i) => i.row)).toEqual(syntheticImport().rows.map((_, i) => i));
  });

  it('komut: dosyayı okur, raporu yazdırır; yalnızca açıkça istenirse sonuç paketi yazar', () => {
    const path = env.AKTAR_DOSYA ?? at('ornek-sentetik.csv');
    const pack: DataPack = env.AKTAR_PAKET ? validatePack(JSON.parse(read(env.AKTAR_PAKET))) : env.AKTAR_DOSYA ? DEFAULT_PACK : syntheticPack();
    const parsed = parseImport(read(path), kindOf(path));
    const write = env.AKTAR_YAZ === '1' && env.AKTAR_CIKTI !== undefined && env.AKTAR_CIKTI !== '';
    const lines = [`Dosya: ${path}`, `Paket: ${pack.id} (${pack.dataVersion ?? '-'})`];
    for (const issue of parsed.issues) lines.push(`HATA dosya${issue.row < 0 ? '' : ` satır ${issue.row + 1}`}: ${issue.code}${issue.detail !== undefined ? ` (${issue.detail})` : ''}`);
    if (parsed.file) {
      const result = applyImport(pack, parsed.file, { dryRun: !write });
      lines.push(importReportText(result.report));
      if (write) {
        writeFileSync(env.AKTAR_CIKTI!, `${JSON.stringify(result.pack)}\n`);
        lines.push(`Sonuç paket yazıldı: ${env.AKTAR_CIKTI}`);
      } else if (env.AKTAR_YAZ === '1') lines.push('AKTAR_CIKTI verilmedi: paket yazılmadı.');
      // Deneme modunda paket hiçbir koşulda değişmez.
      if (!write) expect(result.pack).toBe(pack);
    }
    const text = `${lines.join('\n')}\n`;
    if (env.AKTAR_RAPOR) writeFileSync(env.AKTAR_RAPOR, text);
    process.stdout.write(`\n${text}`);
    // Kullanıcının verdiği dosya çözülemiyorsa komut başarısız biter.
    expect(parsed.file, 'dosya çözülemedi').not.toBeNull();
  });
});
