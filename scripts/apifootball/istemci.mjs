// API istemcisi: tek istek atar, kotayı sayar, yanıtı sınıflandırır. Anahtar yalnız istek başlığında bulunur ve hiçbir yere yazılmaz.

import { sansurle, tabanAdres } from './ortak.mjs';

/**
 * SORGUSUZ KORUMA (V8.1 GUNCELLE): bu ortam değişkeni açıkken (`1`/`true`/`evet`) bu istemci HİÇBİR sorgu göndermez (fetch çağrılmaz, kota sayılmaz);
 * `istek` anlaşılır bir hata fırlatır. Güncelleme aracı bütün alt komutları bu değişkenle (ve anahtarsız) çalıştırır: yanlışlıkla sorgu atılamaz.
 */
export const SORGUSUZ_ORTAM = 'API_FOOTBALL_SORGUSUZ';
export const sorgusuzMu = (env = process.env) => /^\s*(1|true|evet|yes)\s*$/i.test(String(env?.[SORGUSUZ_ORTAM] ?? ''));
export class SorgusuzHata extends Error {}

const sayi = (v) => {
  const n = Number(v);
  return v !== null && v !== undefined && v !== '' && Number.isFinite(n) ? n : undefined;
};

export function hataListesi(errors) {
  if (!errors) return [];
  if (Array.isArray(errors)) return errors.map(String);
  if (typeof errors === 'object') return Object.entries(errors).map(([k, v]) => `${k}: ${v}`);
  return [String(errors)];
}

/** Yanıt hatalarını sınıflandırır: 'askida' (hesap askıya alındı), 'plan' (kalıcı), 'anahtar', 'gunluk', 'hiz', 'diger'. */
export function hataSinifi(errors) {
  const metin = hataListesi(errors).join(' | ');
  if (metin === '') return null;
  const m = metin.toLowerCase();
  if (/suspended|^access\b|access:/.test(m) && !/season|free plans/.test(m)) return 'askida';
  if (/^(plan|season)\b|plan:|season:|free plans|do not have access|not have access/.test(m)) return 'plan';
  if (/token|apikey|api key|authorization|invalid key|application is suspended|account is suspended|subscription/.test(m) && !/season/.test(m)) return 'anahtar';
  if (/request limit for the day|requests:|daily/.test(m)) return 'gunluk';
  if (/ratelimit|rate limit|too many requests|per minute/.test(m)) return 'hiz';
  return 'diger';
}

/**
 * `istek(endpoint, params)` → { ag, http, baslik: {apiKalan, apiLimit, dakikaKalan, dakikaLimit}, govde, hata }
 * Başlıklar yalnız sayı olarak okunur; kaydedilmez.
 */
export function istemciYap({ anahtar, taban = tabanAdres(), fetchImpl = globalThis.fetch, zamanAsimiMs = 30000 }) {
  return {
    async istek(endpoint, params = {}) {
      if (sorgusuzMu()) throw new SorgusuzHata(`${SORGUSUZ_ORTAM}=1: sorgusuz kipte API sorgusu reddedildi (${endpoint}). Bu çalıştırma yalnız diskteki veriyi okur.`);
      const url = new URL(endpoint, taban);
      for (const k of Object.keys(params).sort()) url.searchParams.set(k, String(params[k]));
      try {
        const ctrl = new AbortController();
        const t = setTimeout(() => ctrl.abort(), zamanAsimiMs);
        let res;
        try {
          res = await fetchImpl(url, { headers: { 'x-apisports-key': anahtar, accept: 'application/json' }, signal: ctrl.signal });
        } finally {
          clearTimeout(t);
        }
        const h = res.headers;
        const baslik = {
          apiKalan: sayi(h.get('x-ratelimit-requests-remaining')),
          apiLimit: sayi(h.get('x-ratelimit-requests-limit')),
          dakikaKalan: sayi(h.get('x-ratelimit-remaining')),
          dakikaLimit: sayi(h.get('x-ratelimit-limit')),
        };
        let govde = null;
        try {
          govde = await res.json();
        } catch {
          govde = null;
        }
        return { ag: false, http: res.status, baslik, govde };
      } catch (e) {
        return { ag: true, http: 0, baslik: {}, govde: null, hata: sansurle(e?.cause?.code ?? e?.name ?? 'ağ hatası', anahtar) };
      }
    },
  };
}
