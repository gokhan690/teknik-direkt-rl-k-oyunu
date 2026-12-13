import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

/** Derleme kimliği: kısa commit (CI'da GITHUB_SHA, yerelde git; ikisi de yoksa "dev") + derleme günü (UTC). */
function buildId(): string {
  let commit = process.env.GITHUB_SHA?.slice(0, 7) ?? '';
  if (!commit) {
    try {
      commit = execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    } catch {
      commit = 'dev';
    }
  }
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${commit} · ${pad(d.getUTCDate())}.${pad(d.getUTCMonth() + 1)}.${d.getUTCFullYear()}`;
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version), __APP_BUILD__: JSON.stringify(buildId()) },
  // Göreli taban: alt dizinden (GitHub Pages) ve Capacitor içinden de çalışır.
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Teknik Direktör',
        short_name: 'Teknik Direktör',
        description: 'Çevrimdışı çalışan futbol teknik direktörlük simülasyonu.',
        lang: 'tr',
        start_url: '.',
        scope: '.',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0b1016',
        theme_color: '#0b1016',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Uygulamanın tamamı önbelleğe alınır: ilk açılıştan sonra ağ gerekmez.
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        // Veri paketi (V3: 306 kulübün gerçek kadroları) motor dosyasının içindedir: 4,4 MB (gzip ~0,9 MB). Varsayılan
        // 2 MiB sınırında motor önbelleğe girmez ve oyun çevrimdışı açılmaz. Sınır aynı zamanda bütçedir: aşılırsa derleme kırılır.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
      },
    }),
  ],
  worker: { format: 'es' },
  // Dexie yalnızca Worker'dan import edilir; önceden paketlenmezse geliştirme sunucusu onu geç
  // keşfedip sayfayı yeniler ve açık oyun kaybolur.
  optimizeDeps: { include: ['dexie'] },
  build: { target: 'es2022' },
});
