import { createServer } from 'node:net';
import { createServer as httpSunucu } from 'node:http';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gecici, getir, yaz, yukleBeta } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const kapatilacak: Array<() => Promise<void>> = [];
afterEach(async () => { while (kapatilacak.length) await kapatilacak.pop()!(); });

const GIZLI_AD = 'UYDURMA-GIZLI-AD-123';

async function kur({ veri = true }: { veri?: boolean } = {}) {
  const m = await yukleBeta('sunucu');
  const kok = gecici('beta-sunucu-');
  const oyun = join(kok, 'oyun');
  yaz(oyun, 'index.html', '<html>oyun</html>');
  yaz(oyun, 'sw.js', '// sw');
  yaz(oyun, 'assets/a.js', 'console.log(1)');
  yaz(oyun, 'assets/b.css', 'a{}');
  yaz(oyun, 'icon.svg', '<svg/>');
  yaz(oyun, 'manifest.webmanifest', '{"name":"x"}');
  yaz(oyun, 'sade.txt', 'sade');
  yaz(kok, 'gizli.txt', 'DIŞARIDAKİ GİZLİ DOSYA'); // oyun klasörünün DIŞINDA
  const veriKok = join(kok, 'veri');
  if (veri) {
    yaz(veriKok, 'veri-yerel/kalibrasyon/kalibrasyon-katmani.json', '{"k":"temmuz"}');
    yaz(veriKok, 'veri-yerel/kalibrasyon/kalibrasyon-katmani-guncel.json', '{"k":"guncel"}');
    yaz(veriKok, 'veri-yerel/kalibrasyon/kulup-ayari.json', '{"k":"ayar"}');
    yaz(veriKok, 'veri-yerel/isimler/gercek-isimler.json', JSON.stringify({ kulupler: { a: { ad: GIZLI_AD } } }));
    yaz(veriKok, 'veri-ham/api-football/kota.json', '{"gun":"x"}');
    yaz(veriKok, 'veri-yerel/isimler/tercih.json', '{"hocaKipi":"guncel"}');
  }
  const s = await m.sunucuBaslat({ oyunKlasoru: oyun, veriKoku: veri ? veriKok : null, port: 0 });
  kapatilacak.push(() => s.kapat());
  return { m, s, kok, oyun, veriKok, port: s.port as number };
}

describe('sunucu: statik dosyalar', () => {
  it('/ → index.html; imza, nosniff ve no-cache başlıkları', async () => {
    const { port } = await kur();
    const r = await getir(port, '/');
    expect(r.kod).toBe(200);
    expect(r.govde).toBe('<html>oyun</html>');
    expect(r.baslik['x-teknik-direktor-beta']).toBe('1');
    expect(r.baslik['x-content-type-options']).toBe('nosniff');
    expect(r.baslik['cache-control']).toBe('no-cache');
    expect(String(r.baslik['content-type'])).toContain('text/html');
    expect((await getir(port, '/sw.js')).baslik['cache-control']).toBe('no-cache');
  });

  it('MIME türleri', async () => {
    const { port } = await kur();
    const tur = async (y: string) => String((await getir(port, y)).baslik['content-type']);
    expect(await tur('/assets/a.js')).toContain('text/javascript');
    expect(await tur('/assets/b.css')).toContain('text/css');
    expect(await tur('/icon.svg')).toBe('image/svg+xml');
    expect(await tur('/manifest.webmanifest')).toContain('application/manifest+json');
    expect(await tur('/sade.txt')).toContain('text/plain');
  });

  it('HEAD gövdesiz 200 döner; sorgu dizgisi yok sayılır', async () => {
    const { port } = await kur();
    const r = await getir(port, '/assets/a.js?v=3', { yontem: 'HEAD' });
    expect(r.kod).toBe(200);
    expect(r.govde).toBe('');
    expect(r.baslik['x-teknik-direktor-beta']).toBe('1');
  });

  it('olmayan dosya ve dizin → 404 (dizin listesi yok)', async () => {
    const { port } = await kur();
    for (const y of ['/yok.js', '/assets', '/assets/']) expect((await getir(port, y)).kod, y).toBe(404);
  });

  it('GET/HEAD dışındaki yöntemler 405', async () => {
    const { port } = await kur();
    for (const y of ['POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS']) {
      const r = await getir(port, '/', { yontem: y });
      expect(r.kod, y).toBe(405);
      expect(r.baslik['x-teknik-direktor-beta']).toBe('1');
    }
  });
});

describe('sunucu: yol geçişi ve Host savunması', () => {
  it('geçiş saldırıları 404 döner ve dış dosya sızmaz', async () => {
    const { port } = await kur();
    const saldirilar = [
      '/../gizli.txt', '/%2e%2e/gizli.txt', '/%2E%2E/gizli.txt', '/%2e%2e%2fgizli.txt', '/assets/..%2f..%2fgizli.txt', '/assets/../../gizli.txt',
      '/..\\gizli.txt', '/%5c..%5cgizli.txt', '/assets/..%5c..%5cgizli.txt', '/%00', '/index.html%00.png', '/C:/Windows/win.ini', '/C%3A/x', '//gizli.txt', '///etc/passwd',
      '/./index.html', '/assets//a.js', '/%', '/%zz', '/%252e%252e/gizli.txt',
    ];
    for (const y of saldirilar) {
      const r = await getir(port, y);
      expect(r.kod, y).toBe(404);
      expect(r.govde, y).not.toContain('GİZLİ');
    }
  });

  it('Host başlığı 127.0.0.1:<port> / localhost:<port> değilse 403', async () => {
    const { port } = await kur();
    expect((await getir(port, '/', { host: `localhost:${port}` })).kod).toBe(200);
    for (const h of ['evil.example', `evil.example:${port}`, `127.0.0.1:${port + 1}`, '127.0.0.1', 'localhost', `127.0.0.1.evil.example:${port}`, '[::1]:' + port]) {
      const r = await getir(port, '/', { host: h });
      expect(r.kod, h).toBe(403);
      expect(r.govde).not.toContain('oyun');
    }
    expect((await getir(port, '/yerel-veri/durum.json', { host: 'evil.example' })).kod).toBe(403);
  });
});

describe('sunucu: /yerel-veri', () => {
  it('durum.json: şekil, AD İÇERMEZ, no-store', async () => {
    const { port } = await kur();
    const r = await getir(port, '/yerel-veri/durum.json');
    expect(r.kod).toBe(200);
    expect(r.baslik['cache-control']).toBe('no-store');
    expect(String(r.baslik['content-type'])).toContain('application/json');
    expect(JSON.parse(r.govde)).toEqual({ surum: 1, katman: { temmuz: true, guncel: true }, kulupAyari: true, isimPaketi: true });
    expect(r.govde).not.toContain(GIZLI_AD);
  });

  it('durum.json: veri klasörü yokken hepsi false', async () => {
    const { port } = await kur({ veri: false });
    expect(JSON.parse((await getir(port, '/yerel-veri/durum.json')).govde)).toEqual({ surum: 1, katman: { temmuz: false, guncel: false }, kulupAyari: false, isimPaketi: false });
    for (const y of ['kalibrasyon-katmani', 'kalibrasyon-katmani-guncel', 'kulup-ayari', 'isim-paketi']) expect((await getir(port, `/yerel-veri/${y}.json`)).kod, y).toBe(404);
  });

  it('beş yol: dosya içeriği olduğu gibi, no-store; eksik dosya 404', async () => {
    const { port, veriKok } = await kur();
    const bekle: Record<string, string> = {
      'kalibrasyon-katmani': '{"k":"temmuz"}', 'kalibrasyon-katmani-guncel': '{"k":"guncel"}', 'kulup-ayari': '{"k":"ayar"}',
    };
    for (const [ad, icerik] of Object.entries(bekle)) {
      const r = await getir(port, `/yerel-veri/${ad}.json`);
      expect(r.kod, ad).toBe(200);
      expect(r.govde).toBe(icerik);
      expect(r.baslik['cache-control']).toBe('no-store');
    }
    const isim = await getir(port, '/yerel-veri/isim-paketi.json');
    expect(isim.kod).toBe(200);
    expect(isim.govde).toContain(GIZLI_AD);
    expect(isim.baslik['cache-control']).toBe('no-store');
    expect((await getir(port, '/yerel-veri/isim-paketi.json', { yontem: 'HEAD' })).govde).toBe('');
    // durum dosyası yok → 404 ve durum.json false
    const { rmSync } = await import('node:fs');
    rmSync(join(veriKok, 'veri-yerel', 'kalibrasyon', 'kulup-ayari.json'));
    expect((await getir(port, '/yerel-veri/kulup-ayari.json')).kod).toBe(404);
    expect(JSON.parse((await getir(port, '/yerel-veri/durum.json')).govde).kulupAyari).toBe(false);
  });

  it('sözleşme dışı hiçbir veri dosyası sunulmaz', async () => {
    const { port } = await kur();
    const yollar = [
      '/yerel-veri/', '/yerel-veri', '/yerel-veri/kota.json', '/yerel-veri/tercih.json', '/yerel-veri/gercek-isimler.json', '/yerel-veri/baska.json',
      '/yerel-veri/veri-ham/api-football/kota.json', '/yerel-veri/veri-yerel/isimler/tercih.json', '/yerel-veri/../gizli.txt', '/yerel-veri/%2e%2e/gizli.txt',
      '/yerel-veri/durum.json/x', '/yerel-veri/Durum.json', '/yerel-veri/kulup-ayari.json/..%2fisim-paketi.json',
      '/veri-yerel/isimler/gercek-isimler.json', '/veri-ham/api-football/kota.json',
    ];
    for (const y of yollar) {
      const r = await getir(port, y);
      expect(r.kod, y).toBe(404);
      expect(r.govde, y).not.toContain(GIZLI_AD);
      expect(r.govde, y).not.toContain('"gun"');
    }
  });
});

describe('sunucu: port', () => {
  it('port dolu + imzalı beta sunucusu → "zaten açık" (yeni sunucu başlatılmaz)', async () => {
    const { m, port, oyun } = await kur();
    const ikinci = await m.sunucuBaslat({ oyunKlasoru: oyun, veriKoku: null, port });
    expect(ikinci.zatenAcik).toBe(true);
    expect(ikinci.url).toBe(`http://127.0.0.1:${port}/`);
    await ikinci.kapat(); // işlevsiz: ilk sunucu açık kalır
    expect((await getir(port, '/')).kod).toBe(200);
  });

  it('port dolu + imzasız program → Türkçe hata, port DEĞİŞMEZ', async () => {
    const { m, oyun } = await kur();
    const yabanci = httpSunucu((_q, r) => { r.writeHead(200); r.end('baska'); });
    await new Promise<void>((c) => yabanci.listen(0, '127.0.0.1', () => c()));
    kapatilacak.push(() => new Promise<void>((c) => { yabanci.close(() => c()); yabanci.closeAllConnections(); }));
    const p = (yabanci.address() as any).port as number;
    await expect(m.sunucuBaslat({ oyunKlasoru: oyun, veriKoku: null, port: p })).rejects.toThrow(/başka bir program.*port değiştirilmiyor/s);
  });

  it('port dolu + HTTP olmayan dinleyici → hata (imza yok)', async () => {
    const { m, oyun } = await kur();
    const ham = createServer((s) => s.destroy());
    await new Promise<void>((c) => ham.listen(0, '127.0.0.1', () => c()));
    kapatilacak.push(() => new Promise<void>((c) => ham.close(() => c())));
    const p = (ham.address() as any).port as number;
    await expect(m.sunucuBaslat({ oyunKlasoru: oyun, veriKoku: null, port: p })).rejects.toThrow(/başka bir program/);
  });

  it('oyun klasöründe index.html yoksa açıkça hata verir', async () => {
    const m = await yukleBeta('sunucu');
    await expect(m.sunucuBaslat({ oyunKlasoru: gecici(), port: 0 })).rejects.toThrow(/index\.html/);
  });

  it('yolParcalari: birim', async () => {
    const m = await yukleBeta('sunucu');
    expect(m.yolParcalari('/')).toEqual(['index.html']);
    expect(m.yolParcalari('/a/b.js?x=1#y')).toEqual(['a', 'b.js']);
    for (const k of ['a', '/../a', '/a/%2e%2e/b', '/a\\b', '/a%00', '/a//b', '/c:/x', '/%zz']) expect(m.yolParcalari(k), k).toBeNull();
  });
});
