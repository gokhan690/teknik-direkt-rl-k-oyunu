/// <reference types="vite/client" />
/**
 * Oyunla gelen gerçek veri (kullanıcı kararı, 22 Aralık 2026): isim paketi ve 2026/27 güncel kadro katmanı.
 *
 * Dosyalar `src/worker/veri/` içindedir ve `scripts/beta/gomulu-veri.mjs` ile üretilir: yalnız motorun okuduğu alanları taşır (ham API yanıtı,
 * anahtar, API kimliği, güven / aralık / köken ve editör kulüp ayarı YOKTUR; `tests/boundary/isim-dagitim.test.ts` denetler).
 * Ayrı parçalara (chunk) derlenir ve yalnız gerektiğinde ayrıştırılır; servis çalışanı parçaları önbelleğe aldığı için çevrimdışı da açılır.
 * Metin olarak alınır (`?raw`): TypeScript binlerce anahtarın tipini çıkarmaz, tarayıcı `JSON.parse` ile hızlı ayrıştırır.
 */

/** Parçayı yükleyip ayrıştırır; yüklenemezse (ör. ağ kesintisi) null: oyun kurgusal adlarla ve 1 Temmuz kadrosuyla açılır. */
async function parse(load: () => Promise<{ default: string }>): Promise<unknown> {
  try {
    return JSON.parse((await load()).default) as unknown;
  } catch {
    return null;
  }
}

export const embeddedNames = (): Promise<unknown> => parse(() => import('./veri/isimler.json?raw'));

export const embeddedSquads = (): Promise<unknown> => parse(() => import('./veri/guncel-kadro.json?raw'));
