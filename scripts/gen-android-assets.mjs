// public/icon.svg dosyasından Android simgelerini ve açılış ekranlarını üretir: node scripts/gen-android-assets.mjs
// Playwright gerektirir. Çıktılar android/app/src/main/res altına yazılır ve depoya eklenir.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const BG = '#0b1016';
const svg = readFileSync(new URL('../public/icon.svg', import.meta.url), 'utf8');
const dataUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const res = (path) => new URL(`../android/app/src/main/res/${path}`, import.meta.url).pathname;

const DENSITIES = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
];
const SPLASH = { mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };

const browser = await chromium.launch();
let count = 0;
async function render(path, width, height, iconSize, { round = false } = {}) {
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  await page.setContent(
    `<body style="margin:0;background:${BG};display:grid;place-items:center;height:100vh;${round ? `clip-path:circle(50%);` : ''}">
       <img src="${dataUrl}" style="width:${iconSize}px;height:${iconSize}px">
     </body>`,
  );
  await page.screenshot({ path: res(path), omitBackground: round });
  await page.close();
  count++;
}

for (const [name, scale] of DENSITIES) {
  const legacy = Math.round(48 * scale);
  const adaptive = Math.round(108 * scale);
  await render(`mipmap-${name}/ic_launcher.png`, legacy, legacy, legacy);
  await render(`mipmap-${name}/ic_launcher_round.png`, legacy, legacy, legacy, { round: true });
  // Uyarlanabilir simge: içerik güvenli alanda (ortadaki 66 dp) kalır, arka plan rengi kaynaklardan gelir.
  await render(`mipmap-${name}/ic_launcher_foreground.png`, adaptive, adaptive, Math.round(66 * scale));
  const [w, h] = SPLASH[name];
  await render(`drawable-port-${name}/splash.png`, w, h, Math.round(w * 0.36));
  await render(`drawable-land-${name}/splash.png`, h, w, Math.round(w * 0.36));
}
await render('drawable/splash.png', 480, 320, 116);
await browser.close();
console.log(`${count} Android görseli üretildi.`);
