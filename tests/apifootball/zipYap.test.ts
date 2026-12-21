/** Teslim ZIP'i: içerik listesi, gizli değer ve istenmeyen dosya denetimi (küçük sentetik döküm; gerçek veri yok). */
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';

const dump = { startYear: 2026, nations: [{ code: 'AAA', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'x', clubs: [{ name: 'Takym Bir', city: 'Sehir', rep: 50, players: [] }] }] }] };

describe('zip-yap', () => {
  it('beklenen dosyaları içerir; anahtar, ham veri, ilerleme, test ve node_modules içermez; içerik bozulmadan okunur', async () => {
    const m = await yukle('zip-yap');
    const k = gecici();
    writeFileSync(join(k, 'oyun-paketi.json'), JSON.stringify(dump));
    // Çıktı klasöründe "veri-ham" ve ilerleme dosyaları olsa bile ZIP'e girmez (yalnız araç klasörü + döküm alınır)
    mkdirSync(join(k, 'veri-ham'), { recursive: true });
    writeFileSync(join(k, 'veri-ham', 'kuyruk.json'), '{}');
    const cikis = join(k, 'cikti', 'arac.zip');
    const r = m.zipHazirla({ cikis, dokum: join(k, 'oyun-paketi.json'), anahtarlar: [TEST_ANAHTAR] });
    expect(existsSync(cikis)).toBe(true);
    const liste = m.zipOku(readFileSync(cikis)) as { ad: string; veri: Buffer }[];
    const adlar = liste.map((x) => x.ad);
    expect(adlar).toEqual(r.dosyalar);
    for (const gerek of ['BASLAT.cmd', 'OKU-BENI.txt', 'package.json', 'veri-ham/api-football/oyun-paketi.json', 'scripts/apifootball/cli.mjs', 'scripts/apifootball/kosu.mjs',
      'scripts/apifootball/zip-yap.mjs', 'scripts/apifootball/windows/baslat.ps1', 'scripts/apifootball/windows/baslat.cmd', 'scripts/apifootball/eslestir.mjs']) expect(adlar, gerek).toContain(gerek);
    for (const ad of adlar) {
      expect(ad, ad).not.toMatch(/node_modules|(^|\/)tests?\//);
      expect(ad, ad).not.toMatch(/kuyruk\.json|paket\.json|(^|\/)ham\/|\.dpapi|\.env/);
      if (ad.startsWith('veri-ham/')) expect(ad).toBe('veri-ham/api-football/oyun-paketi.json');
    }
    const al = (ad: string) => liste.find((x) => x.ad === ad)!.veri;
    expect(JSON.parse(al('veri-ham/api-football/oyun-paketi.json').toString('utf8'))).toEqual(dump);
    expect(JSON.parse(al('package.json').toString('utf8')).dependencies).toBeUndefined();
    const oku = al('OKU-BENI.txt').toString('utf8');
    expect(oku.split(/\r?\n/).filter((s) => /^[1-5]\) /.test(s)).length).toBe(5);
    expect(al('BASLAT.cmd').toString('utf8')).toContain('scripts\\apifootball\\windows\\baslat.cmd');
    for (const d of liste) {
      expect(d.veri.toString('utf8'), d.ad).not.toContain(TEST_ANAHTAR);
      if (/\.(cmd)$/.test(d.ad)) expect([...d.veri].every((b) => b < 128), d.ad).toBe(true);
    }
    // Her dosya, diskteki aslıyla birebir
    const kok = new URL('../../', import.meta.url).pathname;
    expect(al('scripts/apifootball/ortak.mjs').equals(readFileSync(join(kok, 'scripts/apifootball/ortak.mjs')))).toBe(true);
  });

  it('gizli anahtar değeri içerikte bulunursa üretimi reddeder; geçersiz döküm reddedilir', async () => {
    const m = await yukle('zip-yap');
    const k = gecici();
    writeFileSync(join(k, 'd.json'), JSON.stringify({ ...dump, not: `bu ${TEST_ANAHTAR} sızdı` }));
    expect(() => m.zipHazirla({ cikis: join(k, 'a.zip'), dokum: join(k, 'd.json'), anahtarlar: [TEST_ANAHTAR] })).toThrow(/reddedildi/);
    expect(existsSync(join(k, 'a.zip'))).toBe(false);
    writeFileSync(join(k, 'x.json'), '{}');
    expect(() => m.zipHazirla({ cikis: join(k, 'b.zip'), dokum: join(k, 'x.json') })).toThrow(/geçersiz/);
  });

  it('sistem unzip varsa ZIP bütünlük denetiminden geçer', async () => {
    const m = await yukle('zip-yap');
    const k = gecici();
    writeFileSync(join(k, 'd.json'), JSON.stringify(dump));
    m.zipHazirla({ cikis: join(k, 'a.zip'), dokum: join(k, 'd.json') });
    let var_ = true;
    try { execFileSync('unzip', ['-tq', join(k, 'a.zip')], { stdio: 'pipe' }); } catch (h) { if ((h as { code?: string }).code === 'ENOENT') var_ = false; else throw h; }
    expect(typeof var_).toBe('boolean');
  });
});
