#!/usr/bin/env node
/**
 * Kaynak parmak izi denetimi (K1). Yerleşik paketteki (`src/engine/datapack/defaultPack.ts`) her kaynak kaydını okur:
 *  - Biçim: parmak izi (`fp`) 64 küçük harfli onaltılık hane olmalı; adresi (`url`) olan kaynak https olmalı; doğrulanmış
 *    türde (kap, club, federation, provider) bağlantı ya da parmak izi bulunmalı.
 *  - Eşleme dosyası verilirse: `{ "sources": { "<kaynak kimliği>": { "url": "<özgün bağlantı>" } } }` biçimindeki dosyada
 *    her `fp` taşıyan kaynak için özgün bağlantının SHA-256 özeti pakettekiyle karşılaştırılır. Eşlemesi olmayan ya da
 *    özeti tutmayan kaynak raporlanır ve çıkış kodu 1 olur. Eşleme dosyası depoda tutulmaz.
 *
 * Kullanım: node scripts/verify-sources.mjs [eşleme.json]      (npm run audit:sources -- [eşleme.json])
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const text = readFileSync(join(root, 'src/engine/datapack/defaultPack.ts'), 'utf8');
const start = text.indexOf('"sources": [');
const end = text.indexOf('"nations": [');
if (start < 0 || end < start) {
  console.error('Pakette "sources" bölümü bulunamadı.');
  process.exit(2);
}
const sources = JSON.parse(text.slice(start + 11, end).trim().replace(/,\s*$/, ''));
const VERIFIED = ['kap', 'club', 'federation', 'provider'];
const sha = (s) => createHash('sha256').update(s, 'utf8').digest('hex');

const problems = [];
let withFp = 0;
let withUrl = 0;
for (const s of sources) {
  if (s.fp !== undefined && !/^[0-9a-f]{64}$/.test(s.fp)) problems.push(`${s.id}: fp biçimi geçersiz`);
  if (s.url !== undefined && !/^https:\/\//.test(s.url)) problems.push(`${s.id}: url https değil`);
  if (VERIFIED.includes(s.kind) && s.url === undefined && s.fp === undefined) problems.push(`${s.id}: doğrulanmış tür ama bağlantı da parmak izi de yok`);
  if (s.fp !== undefined) withFp++;
  if (s.url !== undefined) withUrl++;
}
console.log(`Kaynak: ${sources.length}; bağlantılı: ${withUrl}; parmak izli: ${withFp}`);

const mapFile = process.argv[2];
if (mapFile === undefined) {
  console.log('Eşleme dosyası verilmedi: yalnızca biçim denetlendi.');
} else {
  const map = JSON.parse(readFileSync(mapFile, 'utf8')).sources ?? {};
  let ok = 0;
  const noMap = [];
  for (const s of sources) {
    if (s.fp === undefined) continue;
    const entry = map[s.id];
    if (!entry || typeof entry.url !== 'string') {
      noMap.push(s.id);
      continue;
    }
    if (sha(entry.url) === s.fp) ok++;
    else problems.push(`${s.id}: eşlemedeki bağlantının özeti paketteki parmak iziyle tutmuyor`);
  }
  const known = new Set(sources.map((s) => s.id));
  const extra = Object.keys(map).filter((id) => !known.has(id));
  console.log(`Eşleme: ${Object.keys(map).length} kayıt; doğrulanan: ${ok}/${withFp}`);
  if (noMap.length > 0) {
    console.log(`Eşlemesi olmayan kaynak (${noMap.length}): ${noMap.join(', ')}`);
    problems.push(`${noMap.length} parmak izli kaynağın eşlemesi yok`);
  }
  if (extra.length > 0) console.log(`Pakette olmayan eşleme kaydı (${extra.length}): ${extra.join(', ')}`);
}
if (problems.length > 0) {
  for (const p of problems) console.error(`HATA ${p}`);
  process.exit(1);
}
console.log('Tamam.');
