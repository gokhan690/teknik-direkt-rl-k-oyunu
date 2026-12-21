// BETA yerel sunucusu (BASLAT.cmd): derlenmiş oyunu (`oyun/`) ve kullanıcının YEREL verisini (`/yerel-veri/...`, yalnız 5 sabit yol) 127.0.0.1 üzerinden sunar.
// Yalnız Node yerleşikleri. Kayıtlar (IndexedDB) köken başına olduğundan port SABİTTİR (47820): port doluysa PORT DEĞİŞTİRİLMEZ.
// Güvenlik: yalnız GET/HEAD; Host başlığı 127.0.0.1:<port> / localhost:<port> değilse 403 (DNS yeniden bağlama savunması); yol geçişi (.., %2e, \, NUL, mutlak yol,
// sürücü harfi, sembolik bağ) 404; dizin listesi yok; /yerel-veri/ altında başka hiçbir dosya sunulmaz; durum.json AD İÇERMEZ.

import { createServer, request as httpIstek } from 'node:http';
import { existsSync, readFileSync, realpathSync, statSync, createReadStream } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

export const VARSAYILAN_PORT = 47820;
export const IMZA_BASLIGI = 'x-teknik-direktor-beta';
export const DURUM_YOLU = '/yerel-veri/durum.json';

/** Sözleşmedeki 5 yerel veri yolu → `<veriKoku>` altındaki göreli dosya (başka hiçbir yol sunulmaz). */
export const YEREL_DOSYALAR = Object.freeze({
  '/yerel-veri/kalibrasyon-katmani.json': ['veri-yerel', 'kalibrasyon', 'kalibrasyon-katmani.json'],
  '/yerel-veri/kalibrasyon-katmani-guncel.json': ['veri-yerel', 'kalibrasyon', 'kalibrasyon-katmani-guncel.json'],
  '/yerel-veri/kulup-ayari.json': ['veri-yerel', 'kalibrasyon', 'kulup-ayari.json'],
  '/yerel-veri/isim-paketi.json': ['veri-yerel', 'isimler', 'gercek-isimler.json'],
});

const MIME = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
});

const dosyaMi = (p) => { try { return statSync(p).isFile(); } catch { return false; } };

function ortakBasliklar(ek = {}) {
  return { 'X-Teknik-Direktor-Beta': '1', 'X-Content-Type-Options': 'nosniff', ...ek };
}

function yanitla(res, kod, govde, ek = {}, bas = false) {
  const tampon = typeof govde === 'string' ? Buffer.from(govde, 'utf8') : govde;
  res.writeHead(kod, ortakBasliklar({ 'Content-Type': 'text/plain; charset=utf-8', 'Content-Length': tampon.length, 'Cache-Control': 'no-store', ...ek }));
  res.end(bas ? undefined : tampon);
}

/**
 * İstek yolunu güvenli parçalara ayırır; geçersizse null. `/` → ['index.html'].
 * Reddedilenler: çözülemeyen yüzde kodu, NUL, ters bölü, `..` / `.` / boş parça, sürücü harfi (`:`), mutlak yol.
 */
export function yolParcalari(hamYol) {
  let yol = String(hamYol ?? '');
  const q = yol.search(/[?#]/);
  if (q >= 0) yol = yol.slice(0, q);
  if (!yol.startsWith('/')) return null;
  let cozuk;
  try { cozuk = decodeURIComponent(yol); } catch { return null; }
  if (cozuk.includes('\0') || cozuk.includes('\\') || yol.includes('\\')) return null;
  if (cozuk === '/') return ['index.html'];
  const parcalar = cozuk.slice(1).split('/');
  for (const p of parcalar) {
    if (p === '' || p === '.' || p === '..' || p.includes(':')) return null;
  }
  return parcalar;
}

/** durum.json içeriği: yalnız var/yok bayrakları (AD İÇERMEZ). */
export function durumNesnesi(veriKoku) {
  const var_ = (...rel) => Boolean(veriKoku) && dosyaMi(join(veriKoku, ...rel));
  return {
    surum: 1,
    katman: {
      temmuz: var_('veri-yerel', 'kalibrasyon', 'kalibrasyon-katmani.json'),
      guncel: var_('veri-yerel', 'kalibrasyon', 'kalibrasyon-katmani-guncel.json'),
    },
    kulupAyari: var_('veri-yerel', 'kalibrasyon', 'kulup-ayari.json'),
    isimPaketi: var_('veri-yerel', 'isimler', 'gercek-isimler.json'),
  };
}

function statikDosya(oyunKok, parcalar) {
  const hedef = resolve(oyunKok, ...parcalar);
  if (!hedef.startsWith(oyunKok + sep)) return null;
  if (!dosyaMi(hedef)) return null;
  try {
    const gercek = realpathSync(hedef);
    const gercekKok = realpathSync(oyunKok);
    if (!gercek.startsWith(gercekKok + sep)) return null;
    return gercek;
  } catch { return null; }
}

function istekIsle(req, res, { oyunKok, veriKoku, izinliHostlar }) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    yanitla(res, 405, 'Yalnız GET/HEAD desteklenir.', { Allow: 'GET, HEAD' });
    return;
  }
  const bas = req.method === 'HEAD';
  const host = String(req.headers.host ?? '').toLowerCase();
  if (!izinliHostlar().has(host)) { yanitla(res, 403, 'Bu adresle erişime izin verilmiyor.', {}, bas); return; }

  const parcalar = yolParcalari(req.url);
  if (!parcalar) { yanitla(res, 404, 'Bulunamadı.', {}, bas); return; }
  const yol = `/${parcalar.join('/')}`;

  if (yol.startsWith('/yerel-veri/') || yol === '/yerel-veri') {
    if (yol === DURUM_YOLU) {
      yanitla(res, 200, JSON.stringify(durumNesnesi(veriKoku)), { 'Content-Type': MIME['.json'] }, bas);
      return;
    }
    const rel = Object.prototype.hasOwnProperty.call(YEREL_DOSYALAR, yol) ? YEREL_DOSYALAR[yol] : null;
    const dosya = rel && veriKoku ? join(veriKoku, ...rel) : null;
    if (!dosya || !dosyaMi(dosya)) { yanitla(res, 404, 'Bulunamadı.', {}, bas); return; }
    let boyut;
    try { boyut = statSync(dosya).size; } catch { yanitla(res, 404, 'Bulunamadı.', {}, bas); return; }
    res.writeHead(200, ortakBasliklar({ 'Content-Type': MIME['.json'], 'Content-Length': boyut, 'Cache-Control': 'no-store' }));
    if (bas) { res.end(); return; }
    const akis = createReadStream(dosya);
    akis.on('error', () => res.destroy());
    akis.pipe(res);
    return;
  }

  const dosya = statikDosya(oyunKok, parcalar);
  if (!dosya) { yanitla(res, 404, 'Bulunamadı.', {}, bas); return; }
  const tur = MIME[extname(parcalar[parcalar.length - 1]).toLowerCase()] ?? 'application/octet-stream';
  let tampon;
  try { tampon = readFileSync(dosya); } catch { yanitla(res, 404, 'Bulunamadı.', {}, bas); return; }
  res.writeHead(200, ortakBasliklar({ 'Content-Type': tur, 'Content-Length': tampon.length, 'Cache-Control': 'no-cache' }));
  res.end(bas ? undefined : tampon);
}

/** Verilen adreste imzalı bir beta sunucusu var mı (port doluyken "zaten açık" ayrımı için). */
export function imzaliSunucuVarMi({ host = '127.0.0.1', port = VARSAYILAN_PORT, zamanAsimiMs = 3000 } = {}) {
  return new Promise((coz) => {
    const r = httpIstek({ host, port, path: DURUM_YOLU, method: 'GET', headers: { Host: `${host}:${port}` }, timeout: zamanAsimiMs }, (cevap) => {
      const imza = cevap.headers[IMZA_BASLIGI];
      cevap.resume();
      coz(imza === '1');
    });
    r.on('timeout', () => { r.destroy(); coz(false); });
    r.on('error', () => coz(false));
    r.end();
  });
}

/**
 * Sunucuyu başlatır.
 * @returns {Promise<{url:string, port:number, zatenAcik:boolean, kapat:()=>Promise<void>}>}
 *   `zatenAcik`: port doluydu ve imzalı bir beta sunucusu yanıtladı (yeni sunucu başlatılmadı; `kapat` işlevsizdir).
 * Port başka bir programdaysa Türkçe hata fırlatır (port DEĞİŞTİRİLMEZ).
 */
export function sunucuBaslat({ oyunKlasoru, veriKoku = null, port = VARSAYILAN_PORT, host = '127.0.0.1' } = {}) {
  if (!oyunKlasoru) return Promise.reject(new Error('Oyun klasörü verilmedi.'));
  const oyunKok = resolve(oyunKlasoru);
  if (!existsSync(join(oyunKok, 'index.html'))) return Promise.reject(new Error(`Oyun dosyaları bulunamadı (${join(oyunKok, 'index.html')} yok). Paket eksik ya da bozuk.`));
  const veri = veriKoku ? resolve(veriKoku) : null;
  let gercekPort = port;
  const izinliHostlar = () => new Set([`127.0.0.1:${gercekPort}`, `localhost:${gercekPort}`]);
  const sunucu = createServer((req, res) => {
    try { istekIsle(req, res, { oyunKok, veriKoku: veri, izinliHostlar }); } catch { try { yanitla(res, 500, 'Sunucu hatası.'); } catch { /* yanıt yazılamadı */ } }
  });
  sunucu.headersTimeout = 15000;
  return new Promise((coz, red) => {
    sunucu.once('error', async (h) => {
      if (h?.code === 'EADDRINUSE') {
        if (await imzaliSunucuVarMi({ host, port })) {
          coz({ url: `http://127.0.0.1:${port}/`, port, zatenAcik: true, kapat: async () => {} });
        } else {
          red(new Error(`Port ${port} başka bir program tarafından kullanılıyor. Kayıtlarınızın korunması için port değiştirilmiyor. O programı kapatıp BASLAT.cmd'yi yeniden çalıştırın.`));
        }
        return;
      }
      red(h);
    });
    sunucu.listen(port, host, () => {
      gercekPort = sunucu.address().port;
      coz({
        url: `http://127.0.0.1:${gercekPort}/`,
        port: gercekPort,
        zatenAcik: false,
        kapat: () => new Promise((k) => { sunucu.close(() => k()); sunucu.closeAllConnections?.(); }),
      });
    });
  });
}
