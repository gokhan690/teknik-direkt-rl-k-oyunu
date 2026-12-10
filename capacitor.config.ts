import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Android/iOS kabuğu: `dist/` içindeki PWA derlemesini yerel WebView içinde çalıştırır.
 * `appId` mağazaya ilk yüklemeden önce kesinleştirilmelidir (sonradan değiştirilemez); bkz. docs/RELEASE.md.
 */
const config: CapacitorConfig = {
  appId: 'com.teknikdirektor.app',
  appName: 'Teknik Direktör',
  webDir: 'dist',
  backgroundColor: '#0b1016',
  android: { backgroundColor: '#0b1016' },
};

export default config;
