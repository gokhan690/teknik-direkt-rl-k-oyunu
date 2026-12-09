import { readFileSync } from 'node:fs';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string };

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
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
      },
    }),
  ],
  worker: { format: 'es' },
  // Dexie yalnızca Worker'dan import edilir; önceden paketlenmezse geliştirme sunucusu onu geç
  // keşfedip sayfayı yeniler ve açık oyun kaybolur.
  optimizeDeps: { include: ['dexie'] },
  build: { target: 'es2022' },
});
