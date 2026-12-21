// Ağ katmanı (adım 1): yalnızca izinli ansiklopedi / Vikiveri uç noktaları, genel User-Agent, ana makine başına hız sınırı,
// 429/maxlag için artan bekleme, ham yanıt önbelleği. Kimlik, e-posta ya da proje adı ASLA istek başlığına yazılmaz.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { HatHatasi } from './ortak.mjs';

export const DILLER = ['en', 'it', 'es', 'de', 'fr', 'pt', 'nl', 'tr'];
export const IZINLI = new Set([...DILLER.map((d) => `${d}.wikipedia.org`), 'www.wikidata.org']);
export const UA = 'Mozilla/5.0 (compatible; generic-client)';
const sonIstek = new Map();
export const sayac = { istek: 0, onbellek: 0, r429: 0, hata: 0 };
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * @param {string} url temel adres (izinli ana makine zorunlu)
 * @param {Record<string,string>} params sorgu parametreleri
 * @param {{ham: string, post?: boolean, aralikMs?: number, fetchFn?: typeof fetch, denemeSayisi?: number}} sec
 */
export async function getir(url, params, sec) {
  const ana = new URL(url).hostname;
  if (!IZINLI.has(ana)) throw new HatHatasi(`İzinli olmayan ana makine reddedildi: ${ana} (yalnız ${[...IZINLI].join(', ')})`);
  const anahtar = `${url}?${new URLSearchParams(Object.entries(params).sort()).toString()}`;
  const dizin = join(sec.ham, 'onbellek', 'http');
  const yol = join(dizin, `${createHash('sha1').update(anahtar).digest('hex')}.json.gz`);
  if (existsSync(yol)) {
    sayac.onbellek++;
    return JSON.parse(gunzipSync(readFileSync(yol)).toString('utf8'));
  }
  const f = sec.fetchFn ?? fetch;
  const aralik = sec.aralikMs ?? 1100;
  let bek = 5000;
  for (let deneme = 0; deneme < (sec.denemeSayisi ?? 8); deneme++) {
    const gecen = Date.now() - (sonIstek.get(ana) ?? 0);
    if (gecen < aralik) await bekle(aralik - gecen);
    sonIstek.set(ana, Date.now());
    sayac.istek++;
    let r;
    try {
      r = await f(sec.post ? url : `${url}?${new URLSearchParams(params)}`, {
        method: sec.post ? 'POST' : 'GET',
        headers: { 'User-Agent': UA, Accept: 'application/json', ...(sec.post ? { 'Content-Type': 'application/x-www-form-urlencoded' } : {}) },
        body: sec.post ? new URLSearchParams(params).toString() : undefined,
        signal: AbortSignal.timeout(60_000),
      });
    } catch {
      sayac.hata++;
      await bekle(bek);
      bek = Math.min(bek * 2, 60_000);
      continue;
    }
    if (r.status === 429) {
      sayac.r429++;
      const ra = Number(r.headers.get('retry-after'));
      await bekle(Math.min(Number.isFinite(ra) && ra > 0 ? ra * 1000 : bek, bek));
      bek = Math.min(bek * 2, 90_000);
      continue;
    }
    if (r.status !== 200) {
      sayac.hata++;
      await bekle(bek);
      bek = Math.min(bek * 2, 60_000);
      continue;
    }
    let veri;
    try {
      veri = await r.json();
    } catch {
      sayac.hata++;
      await bekle(bek);
      continue;
    }
    if (veri?.error?.code === 'maxlag') {
      await bekle(bek);
      bek = Math.min(bek * 2, 90_000);
      continue;
    }
    mkdirSync(dizin, { recursive: true });
    writeFileSync(`${yol}.tmp`, gzipSync(JSON.stringify(veri)));
    renameSync(`${yol}.tmp`, yol);
    return veri;
  }
  throw new HatHatasi(`İstek başarısız (tekrar denemeler tükendi): ${ana}`, 3);
}
