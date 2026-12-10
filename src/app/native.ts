/**
 * Yerel (Capacitor) kabuk köprüsü: Android geri tuşu ve dosya paylaşımı. Tarayıcıda/PWA'da hiçbir şey yapmaz.
 * Eklentiler yalnızca yerel kabukta, gerektiğinde yüklenir; web paketinin açılışını ağırlaştırmaz.
 */

import { Capacitor } from '@capacitor/core';

export function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/** Baytları base64'e çevirir (büyük kayıtlar için parça parça). */
export function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/**
 * Geri tuşu: açık bir alt sayfa varsa onu kapatır (Escape), değilse bir önceki ekrana döner;
 * ana menüde uygulamadan çıkar.
 */
export async function initNative(): Promise<void> {
  if (!isNative()) return;
  const { App } = await import('@capacitor/app');
  await App.addListener('backButton', () => {
    if (document.querySelector('[role="dialog"]')) {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      return;
    }
    const route = window.location.hash.replace(/^#/, '');
    if (route === '' || route === '/') void App.exitApp();
    else window.history.back();
  });
}

/** Dosyayı önbelleğe yazar ve sistemin paylaşım sayfasını açar (kayıt dışa aktarma). */
export async function shareFile(fileName: string, bytes: Uint8Array, title: string): Promise<void> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import('@capacitor/filesystem'), import('@capacitor/share')]);
  const written = await Filesystem.writeFile({ path: fileName, data: toBase64(bytes), directory: Directory.Cache });
  await Share.share({ title, files: [written.uri] });
}
