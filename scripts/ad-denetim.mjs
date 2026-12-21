#!/usr/bin/env node
/**
 * Kulüp adı denetimi (V4.1 AD). Paketteki her kulüp adını ve kısa adını gerçek kulüp adlarıyla karşılaştırır;
 * kuralların tamamı `scripts/ad-lib.mjs` başlığında yazılıdır.
 *
 *   node scripts/ad-denetim.mjs [--oneri] [--cikti ozet.json] [--ayrinti dosya.json] [--liste gercek.json] [--kati]
 *
 *  --oneri    Paket dosyasına dokunmadan `scripts/ad-oneri.json` tablosunu bellekte uygular ve ÖNERİLEN adları denetler.
 *  --cikti    AD İÇERMEYEN özeti (ülke başına sayılar + paket kulüp kimliği/uzaklık/kural) JSON olarak yazar.
 *  --ayrinti  Gerçek adlı ayrıntı (Git dışı!). Varsayılan: veri-ham/ad-denetim-ayrinti.json
 *  --kati     İhlal ya da şüpheli varsa çıkış kodu 1 (CI için).
 *
 * Gerçek ad listesi `veri-ham/gercek-kulupler.json` (Git dışı) dosyasından okunur; yoksa "liste yok" yazılır ve yalnız
 * yapısal denetim çalışır. Stdout ve --cikti dosyası gerçek ad içermez.
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditClub, buildRealIndex, oldFp, packClubs, readPackFile, readRealList, structuralChecks } from './ad-lib.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d) => (args.includes(n) ? args[args.indexOf(n) + 1] : d);

const { pack } = readPackFile(root);
if (flag('--oneri')) {
  const table = JSON.parse(readFileSync(join(root, 'scripts/ad-oneri.json'), 'utf8')).kulupler;
  for (const c of packClubs(pack)) {
    const row = table[c.key];
    if (row) {
      c.team.name = row.ad;
      c.team.short = row.kisa;
    }
  }
}

const clubs = packClubs(pack);
const problems = structuralChecks(pack);
const nations = pack.nations.length;
const withClubs = new Set(clubs.map((c) => c.nat)).size;
console.log(`Paket: ${nations} ülke, ${withClubs} ülkede kulüp, ${clubs.length} kulüp. Yapısal sorun: ${problems.length}`);
for (const p of problems.slice(0, 30)) console.log(`  ! ${p}`);

const list = readRealList(root, opt('--liste'));
const perNation = {};
for (const n of pack.nations) perNation[n.code] = { kulup: 0, ihlal: 0, supheli: 0 };
const items = [];
const detail = [];
if (!list) {
  console.log('Gerçek ad listesi bulunamadı (liste yok: veri-ham/gercek-kulupler.json): yalnız yapısal denetim çalıştı.');
} else {
  const index = buildRealIndex(list);
  console.log(`Gerçek ad listesi: ${list.length} girdi, ${index.length} benzersiz normalleştirilmiş ad.`);
  for (const c of clubs) {
    perNation[c.nat].kulup++;
    const r = auditClub({ name: c.team.name, short: c.team.short, city: c.team.city }, index);
    const worst = [r.name, r.short].filter(Boolean).sort((a, b) => (a.sev === b.sev ? a.dist - b.dist : a.sev === 'ihlal' ? -1 : 1))[0];
    if (!worst) continue;
    perNation[c.nat][worst.sev]++;
    items.push({
      kimlik: c.key,
      ulke: c.nat,
      siddet: worst.sev,
      kural: worst.rule,
      uzaklik: worst.dist,
      alan: r.name && worst === r.name ? 'ad' : 'kisa',
      eskiParmakIzi: oldFp(c.nat, c.team.name),
    });
    detail.push({ kimlik: c.key, ad: c.team.name, kisa: c.team.short, sehir: c.team.city, ad_eslesme: r.name ? { sev: r.name.sev, rule: r.name.rule, dist: r.name.dist, gercek: r.name.real.ad, gercekUlke: r.name.real.ulke } : null, kisa_eslesme: r.short ? { sev: r.short.sev, rule: r.short.rule, dist: r.short.dist, gercek: r.short.real.ad } : null });
  }
  console.log('Ülke  kulüp  ihlal  şüpheli');
  let tk = 0, ti = 0, ts = 0;
  for (const code of Object.keys(perNation)) {
    const v = perNation[code];
    if (v.kulup === 0) continue;
    tk += v.kulup; ti += v.ihlal; ts += v.supheli;
    console.log(`${code.padEnd(5)} ${String(v.kulup).padStart(5)} ${String(v.ihlal).padStart(6)} ${String(v.supheli).padStart(8)}`);
  }
  console.log(`TOPLAM ${String(tk).padStart(4)} ${String(ti).padStart(6)} ${String(ts).padStart(8)}   (kulübü olmayan ülkeler: ${nations - withClubs}, kulüp yok = denetlenecek ad yok)`);
  const out = opt('--cikti');
  if (out) writeFileSync(out, `${JSON.stringify({ surum: 1, oneriUygulandi: flag('--oneri'), yapisal: problems, ulkeler: perNation, bulgular: items }, null, 1)}\n`);
  const det = opt('--ayrinti', join(root, 'veri-ham/ad-denetim-ayrinti.json'));
  mkdirSync(dirname(det), { recursive: true });
  writeFileSync(det, `${JSON.stringify(detail)}\n`);
  console.log(`Ayrıntı (gerçek adlı, Git dışı): ${existsSync(det) ? 'yazıldı' : '-'}`);
  if (flag('--kati') && (ti > 0 || ts > 0)) process.exitCode = 1;
}
if (problems.length > 0 && flag('--kati')) process.exitCode = 1;
