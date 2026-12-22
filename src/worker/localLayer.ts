/// <reference types="vite/client" />
/**
 * Başlangıç katmanını getirir. Normal derlemede oyunla gelen 2026/27 güncel kadrodur (`embedded.ts`; 1 Temmuz kipinde katman yok). Aşağıdaki iki yerel
 * kaynak (geliştirme sunucusu, beta yapısı) kendi derlemelerinde onun YERİNE geçer.
 *
 * Yerel kalibrasyon katmanı geliştirme sunucusundan gelir (YALNIZ geliştirme derlemesi + açık bayrak).
 *
 * Etkin olmak için `npm run dev` iki koşulu birlikte ister: Vite'ın geliştirme kipi (`import.meta.env.DEV`) ve
 * `VITE_YEREL_KATMAN=1`. Üretim derlemesinde `import.meta.env.DEV` sabit `false` olur ve aşağıdaki dal (yol dizgileri dahil)
 * pakete girmez; bunu `tests/veri/dist-katman.test.ts` mevcut `dist/` üzerinde denetler. Katman dosyası Git dışı
 * `veri-yerel/kalibrasyon/` klasöründedir (`vite.config.ts` içindeki yalnız-geliştirme eklentisi sunar). Dosya yoksa sessizce null.
 */

import { embeddedNames, embeddedSquads } from './embedded';
import type { StartVariant } from './protocol';

/** Beta derleme bayrağı (`vite build --mode beta`); Vite `define` ile yerleştirilir. Testlerde tanımsız olabilir. */
declare const __BETA_YEREL__: boolean | undefined;

type Fetcher = (url: string, init?: { cache?: 'no-store' }) => Promise<{ ok: boolean; json(): Promise<unknown> }>;

/** Yerel dosyayı getirir; yoksa/okunamazsa/JSON nesnesi değilse null. */
async function fetchJson(prefix: string, name: string, fetcher: Fetcher): Promise<Record<string, unknown> | null> {
  try {
    const res = await fetcher(`${prefix}${name}`, { cache: 'no-store' });
    if (!res.ok) return null;
    const data = await res.json();
    return data !== null && typeof data === 'object' && !Array.isArray(data) ? (data as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Katman + (varsa) ayrı `kulup-ayari.json` birleştirmesi; önek ve `fetch` dışarıdan verilir (testlenebilir).
 * Editör kulüp ayarı AYRI dosyadır; API katmanı dosyasına yazılmaz, yalnız bellekte `kulupAyari` bölümü olarak eklenir
 * (motor onu API kalibrasyonundan sonra uygular). Ayar yoksa dönen değer katmanın kendisidir.
 */
export async function loadLayerFrom(prefix: string, variant: StartVariant, fetcher: Fetcher): Promise<unknown> {
  const layer = await fetchJson(prefix, variant === 'guncel' ? 'kalibrasyon-katmani-guncel.json' : 'kalibrasyon-katmani.json', fetcher);
  const adjust = await fetchJson(prefix, 'kulup-ayari.json', fetcher);
  if (adjust === null) return layer;
  // API katmanı yoksa ayar tek başına yalnız 1 Temmuz kipinde etkindir (güncel kadro kipi gerçek bir güncel katman ister).
  if (layer === null) return variant === 'guncel' ? null : { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip: 'temmuz-2026', kulupAyari: adjust };
  return { ...layer, kulupAyari: adjust };
}

// Beta yapısı (`vite build --mode beta`): `__BETA_YEREL__` derleme sabitidir; normal derlemede `false` olup aşağıdaki dallar (yol dizgisi dahil) pakete girmez.
export async function fetchLocalLayer(variant: StartVariant): Promise<unknown> {
  if (import.meta.env.DEV && import.meta.env.VITE_YEREL_KATMAN === '1') return loadLayerFrom('/__yerel-katman/', variant, fetch);
  if (typeof __BETA_YEREL__ !== 'undefined' && __BETA_YEREL__) return loadLayerFrom('/yerel-veri/', variant, fetch);
  return variant === 'guncel' ? embeddedSquads() : null;
}

/** Oyunla gelen isim paketi; beta yapısında yok (orada isimler kullanıcının kendi veri klasöründen gelir). */
export async function fetchEmbeddedNames(): Promise<unknown> {
  if (typeof __BETA_YEREL__ !== 'undefined' && __BETA_YEREL__) return null;
  return embeddedNames();
}

/** Beta yapısında yerel sunucudan isim paketini (ham JSON) getirir; yok/bozuk/beta değil → null. Doğrulama çağıranındır. */
export async function fetchLocalNames(): Promise<unknown> {
  if (typeof __BETA_YEREL__ === 'undefined' || !__BETA_YEREL__) return null;
  try {
    const res = await fetch('/yerel-veri/isim-paketi.json', { cache: 'no-store' });
    return res.ok ? ((await res.json()) as unknown) : null;
  } catch {
    return null;
  }
}
