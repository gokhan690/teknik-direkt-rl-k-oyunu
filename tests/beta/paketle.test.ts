import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yaz, yukleArac, yukleBeta } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ANAHTAR = 'TESTANAHTAR-gizli-9f3a7c';

/** Sahte dist-beta: normal oyun dosyaları. */
function oyunKur(): string {
  const d = join(gecici('beta-dist-'), 'dist-beta');
  yaz(d, 'index.html', '<html>oyun</html>');
  yaz(d, 'assets/index-abc.js', 'console.log("oyun")');
  yaz(d, 'assets/index-abc.css', 'a{}');
  yaz(d, 'icon.svg', '<svg/>');
  yaz(d, 'manifest.webmanifest', '{"name":"Teknik Direktör"}');
  yaz(d, 'sw.js', '// sw');
  return d;
}
function dokumYaz(): string {
  const p = join(gecici('beta-dokum-'), 'oyun-paketi.json');
  writeFileSync(p, JSON.stringify({ format: 'td-oyun-paketi-dok', nations: [], esit: { posWeights: {} } }));
  return p;
}

async function paketle(oyun: string, anahtarlar: string[] = []) {
  const m = await yukleBeta('paketle');
  const z = await yukleArac('zip-yap');
  const cikis = join(gecici('beta-cikti-'), 'teknik-direktor-beta-v1.zip');
  const r = m.betaPaketle({ cikis, dokum: dokumYaz(), oyunKlasoru: oyun, anahtarlar });
  const icerik = new Map<string, Buffer>(z.zipOku(readFileSync(cikis)).map((d: any) => [d.ad, d.veri]));
  return { m, r, icerik, cikis };
}

describe('paketle: ZIP içeriği', () => {
  it('kök klasör, dosya yerleşimi, CRLF + ASCII betikler', async () => {
    const { r, icerik } = await paketle(oyunKur());
    const adlar = [...icerik.keys()];
    expect(adlar.every((a) => a.startsWith('teknik-direktor-beta/'))).toBe(true);
    for (const a of ['BASLAT.cmd', 'OKU-BENI.txt', 'beta/sunucu.mjs', 'beta/hazirla.mjs', 'beta/baslat.mjs', 'oyun/index.html', 'oyun/assets/index-abc.js', 'oyun/manifest.webmanifest', 'oyun/sw.js',
      'arac/BASLAT.cmd', 'arac/GUNCELLE.cmd', 'arac/GERI-AL.cmd', 'arac/TANI.cmd', 'arac/package.json', 'arac/OKU-BENI.txt', 'arac/scripts/apifootball/cli.mjs', 'arac/scripts/apifootball/guncelle.mjs',
      'arac/scripts/apifootball/windows/baslat.cmd', 'arac/veri-ham/api-football/oyun-paketi.json']) expect(adlar, a).toContain(`teknik-direktor-beta/${a}`);
    expect(r.dosyaSayisi).toBe(adlar.length);
    expect(r.boyut).toBeGreaterThan(1000);
    expect(r.dosyalar).toEqual(adlar);

    const cmd = icerik.get('teknik-direktor-beta/BASLAT.cmd')!.toString('latin1');
    expect(cmd).toMatch(/^@echo off\r\nchcp 65001 >nul\r\ncd \/d "%~dp0"\r\nwhere node/);
    expect(cmd).toContain('node beta\\baslat.mjs %*');
    expect(cmd).toContain('pause');
    expect(cmd).toContain('https://nodejs.org');
    expect(cmd.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
    for (const ad of ['BASLAT.cmd', 'OKU-BENI.txt']) {
      const b = icerik.get(`teknik-direktor-beta/${ad}`)!;
      expect([...b].every((x) => x < 128), `${ad} yalnız ASCII`).toBe(true);
      expect(b.toString('latin1').replace(/\r\n/g, '').includes('\n'), `${ad} yalın LF yok`).toBe(false);
    }
    const oku = icerik.get('teknik-direktor-beta/OKU-BENI.txt')!.toString('latin1');
    for (const s of ['47820', '--veri', '--yeniden-hazirla', 'GERI-AL.cmd', 'yedek-', 'beta\\baslat.log', 'Ayarlar', 'TARAYICIDA']) expect(oku, s).toContain(s);
  });

  it('oyun/ = dist-beta; beta/ betikleri depodakiyle aynı; araç ZIP\'i zipHazirla çıktısı', async () => {
    const oyun = oyunKur();
    const { icerik } = await paketle(oyun);
    expect(icerik.get('teknik-direktor-beta/oyun/assets/index-abc.js')!.toString()).toBe('console.log("oyun")');
    for (const ad of ['sunucu', 'hazirla', 'baslat']) {
      expect(icerik.get(`teknik-direktor-beta/beta/${ad}.mjs`)!.equals(readFileSync(new URL(`../../scripts/beta/${ad}.mjs`, import.meta.url)))).toBe(true);
    }
    const dok = JSON.parse(icerik.get('teknik-direktor-beta/arac/veri-ham/api-football/oyun-paketi.json')!.toString());
    expect(dok.format).toBe('td-oyun-paketi-dok');
  });

  it('paket hiçbir yerel/ham veri dosyası, isim paketi ya da anahtar içermez; aynı girdi → aynı ZIP', async () => {
    const oyun = oyunKur();
    const a = await paketle(oyun, [ANAHTAR]);
    const b = await paketle(oyun, [ANAHTAR]);
    expect(readFileSync(a.cikis).equals(readFileSync(b.cikis))).toBe(true);
    for (const [ad, veri] of a.icerik) {
      expect(ad).not.toMatch(/veri-yerel|(^|\/)ham\/|kota\.json|kimlik-tablosu|\.dpapi|\.env/);
      expect(ad).not.toMatch(/gercek-isimler|isim-paketi\.json/);
      expect(veri.includes(ANAHTAR), ad).toBe(false);
    }
  });

  it('dist-beta yoksa "önce npm run build:beta" hatası', async () => {
    const m = await yukleBeta('paketle');
    expect(() => m.betaPaketle({ cikis: join(gecici(), 'x.zip'), dokum: dokumYaz(), oyunKlasoru: join(gecici(), 'yok') })).toThrow(/npm run build:beta/);
  });

  it('argümansız çağrı kullanım hatası verir', async () => {
    const m = await yukleBeta('paketle');
    expect(() => m.betaPaketle({})).toThrow(/Kullanım/);
  });
});

describe('paketle: sızıntı kapısı (her yasak üretimi reddeder)', () => {
  const YASAKLAR: Array<[string, string, string, RegExp]> = [
    ['veri-yerel klasörü', 'veri-yerel/kalibrasyon/x.txt', 'x', /veri-yerel/],
    ['ham klasörü', 'ham/lig/1.txt', 'x', /ham\//],
    ['kota.json', 'kota.json', '{}', /kota\.json/],
    ['kimlik-tablosu.json', 'assets/kimlik-tablosu.json', '{}', /kimlik-tablosu/],
    ['.dpapi', 'apikey.dpapi', 'x', /dpapi/],
    ['.env', '.env', 'A=B', /\.env/],
    ['.env.yerel', '.env.yerel', 'A=B', /\.env/],
    ['isim-paketi adlı dosya', 'isim-paketi.txt', 'x', /isim paketi/],
    ['gercek-isimler adlı dosya', 'gercek-isimler.json', '{}', /isim paketi/],
    ['ham API yanıt imzası', 'assets/x.txt', '{"parameters":{},"response":[],"paging":{"current":1}}', /imzası/],
    ['verilen anahtar değeri', 'assets/anahtar.txt', `x ${ANAHTAR} y`, /anahtar değerini/],
    ['oyun/ içinde manifest dışı json', 'veri.json', '{}', /manifest/],
  ];
  for (const [ad, yol, icerik, desen] of YASAKLAR) {
    it(`reddeder: ${ad}`, async () => {
      const oyun = oyunKur();
      yaz(oyun, yol, icerik);
      const m = await yukleBeta('paketle');
      const cikis = join(gecici('beta-red-'), 'x.zip');
      expect(() => m.betaPaketle({ cikis, dokum: dokumYaz(), oyunKlasoru: oyun, anahtarlar: [ANAHTAR] })).toThrow(/REDDEDİLDİ/);
      expect(() => m.betaPaketle({ cikis, dokum: dokumYaz(), oyunKlasoru: oyun, anahtarlar: [ANAHTAR] })).toThrow(desen);
      expect(() => readFileSync(cikis)).toThrow(); // ZIP yazılmadı
    });
  }

  it('manifest türleri (manifest.json, *.webmanifest) serbesttir; kod dosyası adı isim-paketi.mjs olabilir', async () => {
    const m = await yukleBeta('paketle');
    const bos = Buffer.from('x');
    expect(m.sizintiKapisi([
      { ad: 'oyun/manifest.json', veri: bos }, { ad: 'oyun/app.webmanifest', veri: bos }, { ad: 'arac/scripts/apifootball/isim-paketi.mjs', veri: bos },
      { ad: 'arac/scripts/apifootball/windows/baslat.cmd', veri: bos }, { ad: 'arac/veri-ham/api-football/oyun-paketi.json', veri: bos },
    ])).toEqual([]);
  });

  it('kısa anahtar değerleri (< 8 karakter) yok sayılır; imza üç anahtar birlikte aranır', async () => {
    const m = await yukleBeta('paketle');
    expect(m.sizintiKapisi([{ ad: 'oyun/a.txt', veri: Buffer.from('abc') }], ['abc'])).toEqual([]);
    expect(m.sizintiKapisi([{ ad: 'oyun/a.txt', veri: Buffer.from('{"parameters":1,"response":2}') }])).toEqual([]);
    expect(m.sizintiKapisi([{ ad: 'oyun/a.txt', veri: Buffer.from('{"parameters":1,"response":2,"paging":3}') }]).length).toBe(1);
  });
});
