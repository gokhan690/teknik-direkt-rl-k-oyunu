/** TANI.cmd / tani.ps1 / baslat.ps1 (21) ve ZIP kökü: STATİK denetim (PowerShell bu ortamda çalıştırılamaz; sözdizimi ayrıca pwsh ayrıştırıcısıyla denendi). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';

const W = new URL('../../scripts/apifootball/windows/', import.meta.url).pathname;
const oku = (ad: string): Buffer => readFileSync(join(W, ad));

describe('TANI.cmd ve tani.ps1', () => {
  it('TANI.cmd yalnız ASCII + CRLF; tani.ps1 çağırır; anahtar içermez', () => {
    const b = oku('TANI.cmd');
    expect([...b].every((x) => x < 128)).toBe(true);
    const m = b.toString('utf8');
    expect(m).toContain('tani.ps1');
    expect(m.split('\n').every((s, i, a) => i === a.length - 1 || s.endsWith('\r'))).toBe(true);
    expect(m).not.toMatch(/API_FOOTBALL_KEY|[0-9a-f]{32}/i);
  });

  it('tani.ps1: BOM; sorgusuz bayrağı; anahtar yalnız okunur/ortama verilir, hiçbir dosyaya YAZILMAZ ve ortamdan silinir; Node tani komutu; Gezgin açma -Acma ile kapanır', () => {
    const b = oku('tani.ps1');
    expect([...b.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const m = b.toString('utf8');
    expect(m).toContain("$env:API_FOOTBALL_SORGUSUZ = '1'");
    expect(m).toMatch(/node \$cli tani/);
    expect(m).toMatch(/Remove-Item -Path Env:\\API_FOOTBALL_KEY/);
    expect(m).toContain('[switch]$Acma');
    expect(m).toMatch(/if \(-not \$Acma\) \{ Start-Process explorer\.exe/);
    // anahtar yazma/saklama yok: ConvertFrom-SecureString, Set-Content, Out-File, Read-Host yok
    expect(m).not.toMatch(/ConvertFrom-SecureString|Set-Content|Out-File|Add-Content|Read-Host|AsPlainText/);
    expect(m).not.toMatch(/[0-9a-f]{32}/i);
    // anahtar yalnız kayıtlı şifreli dosyadan okunur (baslat.ps1 ile aynı yer)
    expect(m).toContain("'TeknikDirektorVeri'");
    expect(m).toContain("'apikey.dpapi'");
  });

  it('tani.ps1 parantez/küme dengesi (metin sabitleri ve yorumlar ayıklanarak)', () => {
    const src = oku('tani.ps1').toString('utf8');
    let kod = '';
    for (let i = 0; i < src.length; i++) {
      const c = src[i];
      if (c === '#') { while (i < src.length && src[i] !== '\n') i++; continue; }
      if (c === "'") { i++; while (i < src.length) { if (src[i] === "'" && src[i + 1] === "'") { i += 2; continue; } if (src[i] === "'") break; i++; } kod += 'S'; continue; }
      if (c === '"') { i++; while (i < src.length && src[i] !== '"') { if (src[i] === '`') i++; i++; } kod += 'S'; continue; }
      kod += c;
    }
    for (const [a, b] of [['(', ')'], ['[', ']'], ['{', '}']] as [string, string][]) expect(kod.split(a).length, a).toBe(kod.split(b).length);
  });

  it('baslat.ps1: 21 = Tanı paketi; -Komut tani başlıkta ve girişte; sorgusuz (anahtarsız) Node çağrısı', () => {
    const ps = readFileSync(join(W, 'baslat.ps1'), 'utf8');
    expect(ps).toMatch(/Yaz '\s{2}21\s{2}Tanı paketi \(sorgusuz\)/);
    expect(ps).toMatch(/'21' \{ \[void\]\(Tani-Calistir\) \}/);
    expect(ps).toMatch(/'tani' \{ exit \(Tani-Calistir\) \}/);
    expect(ps).toContain("Node-Calistir @('tani') $false");
  });
});

describe('ZIP kökü: TANI.cmd ve yeni betikler', () => {
  it('teslim ZIP\'inde kökte TANI.cmd, tani-paketi.mjs ve windows\\TANI.cmd + tani.ps1 vardır; anahtar yok', async () => {
    const m = await yukle('zip-yap');
    const k = gecici();
    const dokum = join(k, 'd.json');
    (await import('node:fs')).writeFileSync(dokum, JSON.stringify({ nations: [] }));
    const r = m.zipHazirla({ cikis: join(k, 'a.zip'), dokum, anahtarlar: [TEST_ANAHTAR] });
    for (const gerek of ['TANI.cmd', 'scripts/apifootball/tani-paketi.mjs', 'scripts/apifootball/windows/TANI.cmd', 'scripts/apifootball/windows/tani.ps1']) expect(r.dosyalar, gerek).toContain(gerek);
    const liste = m.zipOku(readFileSync(join(k, 'a.zip'))) as { ad: string; veri: Buffer }[];
    const tani = liste.find((x) => x.ad === 'TANI.cmd')!.veri.toString('utf8');
    expect(tani).toContain('scripts\\apifootball\\windows\\TANI.cmd');
    expect(tani).toMatch(/\r\n/);
    expect(m.PAKET_SURUMU).toBe('8.3');
    expect(m.ZIP_ADI).toBe('teknik-direktor-api-araci-v8.3.zip');
  });
});
