// public/icon.svg dosyasından PWA simgelerini üretir: node scripts/gen-icons.mjs
// Playwright gerektirir (e2e için zaten kurulu). Çıktılar depoya eklenir; her derlemede çalışmaz.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;

const targets = [
  { file: 'pwa-192.png', size: 192, scale: 1 },
  { file: 'pwa-512.png', size: 512, scale: 1 },
  { file: 'apple-touch-icon.png', size: 180, scale: 1 },
  // Maskelenebilir simge: içerik, dairesel kırpmada kaybolmaması için güvenli alana küçültülür.
  { file: 'pwa-maskable-512.png', size: 512, scale: 0.74 },
];

const browser = await chromium.launch();
for (const { file, size, scale } of targets) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  await page.setContent(
    `<body style="margin:0;background:#0b1016;display:grid;place-items:center;height:100vh">
       <img src="${dataUrl}" style="width:${size * scale}px;height:${size * scale}px">
     </body>`,
  );
  await page.screenshot({ path: new URL(`../public/${file}`, import.meta.url).pathname });
  await page.close();
}
await browser.close();
console.log(`${targets.length} simge üretildi.`);
