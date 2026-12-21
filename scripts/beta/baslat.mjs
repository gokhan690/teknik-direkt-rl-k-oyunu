// BETA başlatıcı (BASLAT.cmd → `node beta\baslat.mjs`): Node denetimi → veri hazırlığı → yerel sunucu → tarayıcı.
// Bayraklar: --veri <klasör>, --yeniden-hazirla, --hazirlama, --port <n> (yalnız test; varsayılan 47820), --tarayici-acma.
// Günlük: <durum klasörü>/baslat.log (API anahtarı ve ad yazılmaz). Yalnız Node yerleşikleri.

import { spawn } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { hazirla } from './hazirla.mjs';
import { sunucuBaslat, VARSAYILAN_PORT } from './sunucu.mjs';

const BU = dirname(fileURLToPath(import.meta.url));
const EN_AZ_NODE = 20;

/** Komut satırı bayrakları. */
export function bayrakAyir(argv) {
  const o = { veri: null, yenidenHazirla: false, hazirlama: false, port: VARSAYILAN_PORT, tarayiciAcma: false, bilinmeyen: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--veri') { o.veri = argv[++i] ?? null; continue; }
    if (a.startsWith('--veri=')) { o.veri = a.slice(7); continue; }
    if (a === '--yeniden-hazirla') { o.yenidenHazirla = true; continue; }
    if (a === '--hazirlama') { o.hazirlama = true; continue; }
    if (a === '--tarayici-acma') { o.tarayiciAcma = true; continue; }
    if (a === '--port') { o.port = Number(argv[++i]); continue; }
    if (a.startsWith('--port=')) { o.port = Number(a.slice(7)); continue; }
    o.bilinmeyen.push(a);
  }
  return o;
}

/**
 * Klasör yerleşimi. ZIP: `<kök>/beta/baslat.mjs`, `<kök>/oyun`, `<kök>/arac`. Depo: `<depo>/scripts/beta/baslat.mjs`, `<depo>/dist-beta`, araç = depo kökü;
 * depoda ayar/günlük depoyu kirletmesin diye geçici klasöre yazılır.
 */
export function yerlesim(betaKlasoru = BU) {
  const depoMu = basename(dirname(betaKlasoru)).toLowerCase() === 'scripts';
  const kok = depoMu ? resolve(betaKlasoru, '..', '..') : resolve(betaKlasoru, '..');
  const durum = depoMu ? join(tmpdir(), 'teknik-direktor-beta-gelistirme') : betaKlasoru;
  return {
    depoMu,
    kok,
    oyun: depoMu ? join(kok, 'dist-beta') : join(kok, 'oyun'),
    arac: depoMu ? kok : join(kok, 'arac'),
    durum,
    ayarDosyasi: join(durum, 'ayar.json'),
    logDosyasi: join(durum, 'baslat.log'),
  };
}

/** Node ana sürümü yeterli mi. */
export const nodeYeterliMi = (surum = process.versions.node) => Number(String(surum).split('.')[0]) >= EN_AZ_NODE;

/** Tarayıcıyı açar (win32: `cmd /c start "" <url>`); diğer sistemlerde yalnız URL yazılır. */
export function tarayiciAc(url, { platform = process.platform, baslat = spawn } = {}) {
  if (platform !== 'win32') return false;
  try {
    const c = baslat('cmd.exe', ['/c', 'start', '""', url], { windowsVerbatimArguments: true, detached: true, stdio: 'ignore', windowsHide: true });
    c.on?.('error', () => {});
    c.unref?.();
    return true;
  } catch { return false; }
}

function terminalSoru() {
  return (metin) => new Promise((coz, red) => {
    if (!process.stdin.isTTY) { red(new Error('etkileşimsiz')); return; }
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    rl.question(metin, (c) => { rl.close(); coz(c); });
  });
}

/**
 * Giriş noktası. `bag` (test): { yerlesim, log, soru, hazirla, sunucuBaslat, tarayiciAc, sinyalBekle }.
 * @returns {Promise<{kod:number, url?:string, sunucu?:object}>} `sinyalBekle` verilmezse sunucu açık kalır (süreç Ctrl+C ile kapanır).
 */
export async function calistir(argv, bag = {}) {
  const o = bayrakAyir(argv);
  const y = bag.yerlesim ?? yerlesim();
  const ekranLog = bag.log ?? ((m) => console.log(m));
  const logYaz = (m) => { try { mkdirSync(y.durum, { recursive: true }); appendFileSync(y.logDosyasi, `${new Date().toISOString()} ${String(m).replace(/API_FOOTBALL_KEY=\S+/g, 'API_FOOTBALL_KEY=***')}\n`); } catch { /* günlük yazılamadı */ } };
  const log = (m) => { ekranLog(m); logYaz(m); };

  if (!nodeYeterliMi()) { log(`Node.js ${EN_AZ_NODE} ya da daha yenisi gerekli (sizdeki: ${process.versions.node}). https://nodejs.org adresinden LTS sürümünü kurun.`); return { kod: 1 }; }
  if (o.bilinmeyen.length) log(`Bilinmeyen bayrak yok sayıldı: ${o.bilinmeyen.join(' ')}`);
  if (!Number.isInteger(o.port) || o.port < 0 || o.port > 65535) { log('Geçersiz --port değeri.'); return { kod: 1 }; }
  if (!existsSync(join(y.oyun, 'index.html'))) { log(`Oyun dosyaları bulunamadı (${y.oyun}).${y.depoMu ? ' Önce: npm run build:beta' : ' Paket eksik; ZIP dosyasını yeniden açın.'}`); return { kod: 1 }; }

  log('Teknik Direktör BETA başlatılıyor …');
  let h = { veriKoku: null, uyarilar: [] };
  try {
    h = await (bag.hazirla ?? hazirla)({
      aracKok: y.arac, betaKok: y.kok, ayarDosyasi: y.ayarDosyasi, veriArg: o.veri, yenidenHazirla: o.yenidenHazirla, hazirlama: o.hazirlama,
      log, soru: bag.soru ?? terminalSoru(), bag: bag.hazirlaBag ?? {},
    });
  } catch (e) {
    log(`Veri hazırlığı başarısız oldu: ${e?.message ?? e}. Oyun mevcut verilerle açılacak. Geri almak için GERI-AL.cmd kullanabilirsiniz.`);
  }
  for (const u of h.uyarilar ?? []) log(`UYARI: ${u}`);

  let s;
  try {
    s = await (bag.sunucuBaslat ?? sunucuBaslat)({ oyunKlasoru: y.oyun, veriKoku: h.veriKoku ?? null, port: o.port });
  } catch (e) {
    log(`Sunucu başlatılamadı: ${e?.message ?? e}`);
    return { kod: 1 };
  }
  if (!o.tarayiciAcma) {
    const acildi = (bag.tarayiciAc ?? tarayiciAc)(s.url);
    if (!acildi) log(`Tarayıcıyı kendiniz açın: ${s.url}`);
  }
  if (s.zatenAcik) {
    log(`Oyun zaten açık: ${s.url}  (tarayıcıda yeniden açıldı; yeni sunucu başlatılmadı).`);
    return { kod: 0, url: s.url, sunucu: s };
  }
  log(`Oyun açık: ${s.url}. Bu pencereyi kapatınca oyun kapanır; kayıtlarınız tarayıcıda kalır.`);
  if (bag.sinyalBekle) { await bag.sinyalBekle(s); await s.kapat(); return { kod: 0, url: s.url, sunucu: s }; }
  const kapat = async () => { log('Kapatılıyor …'); await s.kapat(); process.exit(0); };
  process.once('SIGINT', kapat);
  process.once('SIGTERM', kapat);
  return { kod: 0, url: s.url, sunucu: s };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  calistir(process.argv.slice(2)).then((r) => { if (r.kod !== 0) process.exitCode = r.kod; }).catch((e) => { console.error(`Beklenmeyen hata: ${e?.message ?? e}`); process.exitCode = 1; });
}
