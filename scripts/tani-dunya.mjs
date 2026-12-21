// Tanı dünyası (V82D): ZIP'ten çıkan AD İÇERMEYEN girdilerle (kalibrasyon katmanları + kulüp ayarı) oyun dünyasını oyunun kurduğu gibi kurup denetler.
// Kullanım: node scripts/tani-dunya.mjs <girdi-klasörü> [çıkış-klasörü] [gün=45] [tohum]
// Girdi klasöründe `kalibrasyon/` altında (ya da doğrudan) kalibrasyon-katmani.json, kalibrasyon-katmani-guncel.json, kulup-ayari.json aranır. ZIP'e girmez.
import { spawnSync } from 'node:child_process';
import { resolve, join } from 'node:path';

const [girdi, cikis, gun, tohum] = process.argv.slice(2);
if (!girdi) { console.error('Kullanım: node scripts/tani-dunya.mjs <girdi-klasörü> [çıkış-klasörü] [gün] [tohum]'); process.exit(2); }
const klasor = resolve(girdi);
const env = { ...process.env, API_TANI_KLASOR: klasor, API_TANI_CIKIS: resolve(cikis ?? join(klasor, 'tani-dunya-cikti')), API_TANI_GUN: gun ?? '45' };
if (tohum) env.API_TANI_TOHUM = tohum;
const r = spawnSync('npx', ['vitest', 'run', 'tests/apifootball/taniDunya.test.ts'], { stdio: 'inherit', shell: true, env });
if (r.status === 0) console.log(`Tanı dünyası çıktısı: ${env.API_TANI_CIKIS}`);
process.exit(r.status ?? 1);
