#!/usr/bin/env node
/**
 * Gerçek kulüp borçlarını pakete işler: `scripts/borc-veri.json` -> `src/engine/datapack/defaultPack.ts` (`PackTeam.debt`).
 *
 *   node scripts/borc-isle.mjs            kuru çalıştırma: denetler ve değişecek kulüpleri yazar
 *   node scripts/borc-isle.mjs --yaz      paketi yeniden yazar
 *   node scripts/borc-isle.mjs --liste    paketteki kulüplerin kimliği ve kısa adı (veri dosyasını doldurmak için)
 *
 * Veri dosyası gerçek kulüp adı taşımaz:
 *   kaynaklar: [{ "id": "borc-001", "name": "Yıllık mali tablo", "kind": "club", "ref"?, "fp"?, "url"?, "date"?, "lic"? }]
 *     Alanlar paketin kaynak kaydıyla (`PackSource`) aynıdır. Resmî türler (kap, club, federation, provider) adsız bir
 *     bağlantı (`url`) ya da özgün bağlantının SHA-256 özetini (`fp`) ister; adında kulüp geçen bağlantı yazılmaz.
 *   kulupler: [{ "kulup": "TUR/L1/0", "kisa": "<paketteki kısa ad>", "avro": 20000, "tutar": 1000000, "birim"?: "TRY",
 *     "kur"?: 50, "donem": "2026-05-31", "tanim": "toplam-yukumluluk", "kaynak": "borc-001" }]
 *     `kulup` paket kulüp kimliğidir (`ad-lib.mjs clubKey`: ülke/lig ya da H/sıra), `kisa` sıranın kaymadığını doğrular,
 *     `tutar` tablodaki tam sayıdır; birim avro değilse `kur` (dönem tarihinde 1 avro kaç birim) yazılır. `avro` pakete giren
 *     tam sayıdır ve `tutar / kur` ile tutmalıdır. `donem` tablonun tarihi, `tanim` rakamın ne olduğudur
 *     (`toplam-yukumluluk`: bilançodaki toplam yükümlülük; finansal borç ya da net borç değildir).
 *
 * Dosya tek doğrudur: dosyadan çıkarılan kulübün borcu paketten de çıkar. Borç yalnız yeni kariyerde yüklenir.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packClubs, readPackFile } from './ad-lib.mjs';
import { borcIsle } from './borc-lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const { file, head, tail, json, pack } = readPackFile(root);

if (args.includes('--liste')) {
  for (const c of packClubs(pack)) console.log(`${c.key}\t${c.team.short}\t${c.team.debt?.amount ?? 0}`);
  process.exit(0);
}
if (JSON.stringify(pack, null, 1) !== json) {
  console.error('Paket dosyası beklenen biçimde değil (JSON.stringify(…, null, 1)); yazma güvenli değil.');
  process.exit(2);
}
const { hatalar, satirlar } = borcIsle(pack, JSON.parse(readFileSync(join(root, 'scripts/borc-veri.json'), 'utf8')));
if (hatalar.length > 0) {
  for (const h of hatalar) console.error(h);
  console.error(`${hatalar.length} hata: paket yazılmadı.`);
  process.exit(1);
}
for (const s of satirlar) if (s.eski !== s.yeni) console.log(`${s.kulup}\t${s.kisa}\t${s.eski} -> ${s.yeni}`);
console.log(`Borcu olan kulüp: ${satirlar.filter((s) => s.yeni > 0).length}`);
const next = `${head}${JSON.stringify(pack, null, 1)}${tail}`;
if (!args.includes('--yaz')) console.log('Kuru çalıştırma: dosyaya yazılmadı (--yaz ile yazılır).');
else if (next === `${head}${json}${tail}`) console.log('Paket zaten güncel.');
else {
  writeFileSync(file, next);
  console.log(`${file} yazıldı.`);
}
