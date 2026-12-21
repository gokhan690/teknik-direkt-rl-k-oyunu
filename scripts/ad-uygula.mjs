#!/usr/bin/env node
/**
 * Kurgusal kulüp adlarını pakete uygular (V4.1 AD): `scripts/ad-oneri.json` -> `src/engine/datapack/defaultPack.ts`.
 *
 *   node scripts/ad-uygula.mjs                       kuru çalıştırma (varsayılan): kaç ad/kısa ad/başvuru değişir, dosyaya yazılmaz
 *   node scripts/ad-uygula.mjs --yaz                 dosyayı yeniden yazar (yalnız koordinatör işaretiyle)
 *   node scripts/ad-uygula.mjs --siddet ihlal,supheli   yalnız bu nedenlerle işaretli kulüpler (varsayılan: hepsi)
 *
 * Güvenlik: tablodaki `eski` parmak izi pakettekiyle tutmazsa o kulübe dokunulmaz (paket değişmiş ya da tablo zaten
 * uygulanmış demektir). Kulüp kimliği = paket sırası: ad değişince sıra, dolayısıyla oyundaki kulüp numarası ve eski kayıt
 * bağlantıları değişmez. Dosya biçimi korunur (JSON.stringify(…, null, 1)); yazmadan önce dosyanın bu biçimle birebir
 * yeniden üretilebildiği doğrulanır.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyTable, readPackFile, readTable } from './ad-lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const write = args.includes('--yaz');
const sIdx = args.indexOf('--siddet');
const siddet = sIdx >= 0 ? args[sIdx + 1].split(',') : undefined;

const { file, head, tail, json, pack } = readPackFile(root);
if (JSON.stringify(pack, null, 1) !== json) {
  console.error('Paket dosyası beklenen biçimde değil (JSON.stringify(…, null, 1)); yazma güvenli değil.');
  process.exit(2);
}
const table = readTable(root);
const res = applyTable(pack, table, siddet);
console.log(`Değişecek kulüp (ad + kısa ad): ${res.changed}`);
console.log(`Ada bağlı başvuru: kariyer satırı ${res.refs.car}, geliş kulübü ${res.refs.from}, kiralık sahibi ${res.refs.owner}, önceki sezon sırası ${res.refs.order}, önceki kupa ${res.refs.cup}`);
console.log(`Atlanan (neden süzgeci): ${res.skipped}; parmak izi tutmayan: ${res.mismatched.length}${res.mismatched.length ? ` (${res.mismatched.slice(0, 8).join(', ')}…)` : ''}; tabloda olup pakette olmayan kimlik: ${res.missing.length}`);
console.log(`Uygulama sonrası artakalan eski ad başvurusu: ${res.leftovers}`);
if (!write) {
  console.log('Kuru çalıştırma: dosyaya yazılmadı (--yaz ile yazılır).');
} else {
  if (res.mismatched.length > 0 || res.missing.length > 0) {
    console.error('Parmak izi uyuşmazlığı ya da eksik kimlik var: yazılmadı.');
    process.exit(1);
  }
  writeFileSync(file, `${head}${JSON.stringify(pack, null, 1)}${tail}`);
  console.log(`${file} yazıldı.`);
}
