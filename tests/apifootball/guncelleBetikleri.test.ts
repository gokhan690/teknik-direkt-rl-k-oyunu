/** GUNCELLE/GERI-AL Windows betikleri ve V8.1 ZIP: STATİK denetim (PowerShell bu ortamda çalıştırılamaz; sözdizimi ayrıca pwsh ayrıştırıcısıyla denendi). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';

const WIN = new URL('../../scripts/apifootball/windows/', import.meta.url).pathname;
const oku = (ad: string) => readFileSync(join(WIN, ad));

describe('GUNCELLE / GERI-AL betikleri (statik)', () => {
  it('.cmd dosyaları ASCII + CRLF; ExecutionPolicy Bypass ile ilgili .ps1 çağrılır', () => {
    for (const [cmd, ps] of [['GUNCELLE.cmd', 'guncelle.ps1'], ['GERI-AL.cmd', 'geri-al.ps1']] as [string, string][]) {
      const b = oku(cmd);
      expect([...b].every((x) => x < 128), cmd).toBe(true);
      const m = b.toString('utf8');
      expect(m, cmd).toContain('\r\n');
      expect(m.replace(/\r\n/g, '')).not.toContain('\n');
      expect(m).toMatch(/ExecutionPolicy Bypass/);
      expect(m).toContain(ps);
      expect(m).toMatch(/pause/i);
    }
  });

  it('.ps1 dosyaları UTF-8 BOM ile; anahtar dosyasına/DPAPI\'ye dokunmaz; sorgusuz işareti ve anahtar temizliği vardır', () => {
    for (const f of ['guncelle.ps1', 'geri-al.ps1']) {
      const b = oku(f);
      expect([...b.subarray(0, 3)], f).toEqual([0xef, 0xbb, 0xbf]);
      const m = b.toString('utf8');
      expect(m, f).not.toMatch(/dpapi|ConvertFrom-SecureString|ConvertTo-SecureString|ProtectedData|apikey/i);
      expect(m, f).not.toMatch(/[0-9a-f]{32}/i);
    }
    const g = oku('guncelle.ps1').toString('utf8');
    expect(g).toContain("$env:API_FOOTBALL_SORGUSUZ = '1'");
    expect(g).toMatch(/Remove-Item -Path Env:\\API_FOOTBALL_KEY/);
    expect(g).toContain('guncelle');
    expect(g).toContain('geri-al');
    expect(oku('geri-al.ps1').toString('utf8')).toContain('guncelle.ps1');
  });

  it('parantez/küme dengesi (metin sabitleri ve yorumlar ayıklanarak)', () => {
    for (const f of ['guncelle.ps1', 'geri-al.ps1']) {
      const src = oku(f).toString('utf8');
      let kod = '';
      for (let i = 0; i < src.length; i++) {
        const c = src[i];
        if (c === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
        if (c === "'") { i++; while (i < src.length) { if (src[i] === "'" && src[i + 1] === "'") { i += 2; continue; } if (src[i] === "'") break; i++; } kod += 'S'; continue; }
        if (c === '"') { i++; while (i < src.length && src[i] !== '"') { if (src[i] === '`') i++; i++; } kod += 'S'; continue; }
        kod += c;
      }
      for (const [a, b] of [['(', ')'], ['[', ']'], ['{', '}']] as [string, string][]) expect(kod.split(a).length, `${f} ${a}`).toBe(kod.split(b).length);
    }
  });
});

describe('V8.3 ZIP (GUNCELLE/GERI-AL/TANI kökte)', () => {
  it('adı/sürümü V8.3; GUNCELLE.cmd, GERI-AL.cmd ve TANI.cmd kökte; veri-yerel, isim paketi, ham veri ve anahtar yok; kök düzeni V8 ile uyumlu', async () => {
    const m = await yukle('zip-yap');
    expect(m.ZIP_ADI).toBe('teknik-direktor-api-araci-v8.3.zip');
    const k = gecici();
    const dokum = join(k, 'oyun-paketi.json');
    // gerçek ad içermeyen uydurma döküm
    (await import('node:fs')).writeFileSync(dokum, JSON.stringify({ nations: [] }));
    const cikis = join(k, 'a.zip');
    const r = m.zipHazirla({ cikis, dokum, anahtarlar: [TEST_ANAHTAR] });
    const adlar: string[] = r.dosyalar;
    for (const gerek of ['BASLAT.cmd', 'GUNCELLE.cmd', 'GERI-AL.cmd', 'TANI.cmd', 'OKU-BENI.txt', 'package.json', 'scripts/apifootball/guncelle.mjs', 'scripts/apifootball/kontrol-ekrani.mjs', 'scripts/apifootball/windows/GUNCELLE.cmd', 'scripts/apifootball/windows/GERI-AL.cmd', 'scripts/apifootball/windows/guncelle.ps1', 'scripts/apifootball/windows/geri-al.ps1', 'scripts/apifootball/windows/TANI.cmd', 'scripts/apifootball/windows/tani.ps1', 'scripts/apifootball/tani-paketi.mjs', 'veri-ham/api-football/oyun-paketi.json']) expect(adlar, gerek).toContain(gerek);
    for (const ad of adlar) {
      expect(ad, ad).not.toMatch(/^veri-yerel\//);
      expect(ad, ad).not.toMatch(/gercek-isimler|isim-raporu|(^|\/)ham\/|yedek-|\.dpapi|apikey/i);
      if (ad.startsWith('veri-ham/')) expect(ad).toBe('veri-ham/api-football/oyun-paketi.json');
    }
    const liste = m.zipOku((await import('node:fs')).readFileSync(cikis)) as { ad: string; veri: Buffer }[];
    const al = (ad: string) => liste.find((x) => x.ad === ad)!.veri.toString('utf8');
    expect(JSON.parse(al('package.json')).version).toBe('8.3');
    expect(al('GUNCELLE.cmd')).toContain('scripts\\apifootball\\windows\\GUNCELLE.cmd');
    expect(al('GERI-AL.cmd')).toContain('scripts\\apifootball\\windows\\GERI-AL.cmd');
    expect(al('OKU-BENI.txt')).toContain('V8.3');
    expect(al('OKU-BENI.txt')).toContain('TANI.cmd');
    expect(al('TANI.cmd')).toContain('scripts\\apifootball\\windows\\TANI.cmd');
    expect(al('OKU-BENI.txt').split(/\r?\n/).filter((s) => /^[1-5]\) /.test(s)).length).toBe(5);
    for (const d of liste) {
      expect(d.veri.toString('utf8'), d.ad).not.toContain(TEST_ANAHTAR);
      if (/\.cmd$/.test(d.ad)) expect([...d.veri].every((b) => b < 128), d.ad).toBe(true);
    }
  });
});
