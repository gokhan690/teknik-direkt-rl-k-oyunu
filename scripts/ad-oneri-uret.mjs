#!/usr/bin/env node
/**
 * Kurgusal kulüp adı üretici (V4.1 AD). Deterministiktir: aynı paket + aynı sözcük bankası + aynı gerçek ad listesi
 * aynı tabloyu verir. Çıktı `scripts/ad-oneri.json` (elle gözden geçirilmiş sonuç tablosu; bu betik yalnız taslağı üretir).
 *
 * Her paket kulübü için: ülkenin dilinden bir sözcük bankasından (önek, sözcük, bölge adı) kalıplara göre aday adlar
 * üretilir; adaylar kulüp kimliğinden türeyen tohumla karıştırılır; ilk aday şu koşulları sağlıyorsa seçilir:
 *   1. gerçek ad listesine karşı (`ad-lib.mjs` kuralları) ihlal ya da şüpheli çıkmaz (ad ve kısa ad);
 *   2. pakette (tüm ülkelerde) başka bir seçilmiş adla uzaklık ≤ 2 değildir; kısa ad ülke içinde tekildir;
 *   3. ad ≤ 28, kısa ad ≤ 12 karakterdir.
 * Tabloda eski ad YOKTUR: yalnız eski adın parmak izi (SHA-256 özeti ilk 12 hane) tutulur; bu iz hem uygulama
 * betiğinin doğru kulübe dokunduğunu doğrular hem de eski kayıtlardaki adı yeni adla eşlemek için anahtardır.
 *
 *   node scripts/ad-oneri-uret.mjs [--yaz]     (varsayılan: yalnız özet; --yaz scripts/ad-oneri.json dosyasını yazar)
 *
 * Gerçek ad listesi (`veri-ham/gercek-kulupler.json`, Git dışı) gerekir; yoksa durur.
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditClub, buildRealIndex, form, lev, oldFp, packClubs, readPackFile, readRealList } from './ad-lib.mjs';
import { BANKS } from './ad-sozluk.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SEED = 'ad-v1';

/** FNV-1a 32 bit + mulberry32: deterministik, bağımlılıksız. */
function seedOf(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rngOf(text) {
  let a = seedOf(text);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle(list, rnd) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const real = readRealList(root);
if (!real) {
  console.error('Gerçek ad listesi yok (veri-ham/gercek-kulupler.json): üretim yapılamaz.');
  process.exit(2);
}
const index = buildRealIndex(real);
const { pack } = readPackFile(root);
const clubs = packClubs(pack);

const chosen = []; // {compact, nat, short}
const shortsByNat = new Map();
const table = {};
const unfilled = [];
const usage = new Map();

/** Aday adları: bankanın kalıplarını sözcük/önek/bölge ile doldurur. */
function candidates(bank, city, multi) {
  const out = [];
  const areas = multi && bank.areas?.[city] ? bank.areas[city] : [];
  for (const pat of bank.patterns) {
    const needsW = pat.includes('{w}');
    const needsP = pat.includes('{p}');
    const needsA = pat.includes('{a}');
    if (needsA && areas.length === 0) continue;
    for (const w of needsW ? bank.words : [''])
      for (const p of needsP ? bank.prefixes : [''])
        for (const a of needsA ? areas : ['']) {
          const name = pat.replace('{c}', city).replace('{w}', w).replace('{p}', p).replace('{a}', a).replace(/\s+/g, ' ').trim();
          out.push({ name, word: w, area: a, prefix: p });
        }
  }
  return out;
}

/** Şehir adının 12 harfe sığan en uzun sözcüğü (tireden ve boşluktan bölünür; "de/la/on/di..." atılır). */
function cityWord(city) {
  const skip = new Set(['de', 'la', 'le', 'di', 'on', 'sur', 'del', 'am', 'an', 'der', 'a', 'san', 'santa']);
  const toks = city.split(/[\s-]+/).filter((t) => t.length > 1 && !skip.has(t.toLowerCase()));
  const fit = toks.filter((t) => t.length <= 12);
  return fit.length ? fit.reduce((a, b) => (b.length > a.length ? b : a)) : '';
}

function shortOf(c, city, taken) {
  const options = [c.word, c.area, city, cityWord(city), `${c.word} ${city}`.trim(), c.name, c.word ? `${city[0]}. ${c.word}` : `${c.prefix} ${city[0]}.`.trim()].filter((s) => s && s.length <= 12 && !taken.has(s));
  for (const o of options) if (!auditClub({ name: '', short: o, city }, index).short) return o;
  return null;
}

const countByCity = new Map();
for (const c of clubs) countByCity.set(`${c.nat}|${c.team.city}`, (countByCity.get(`${c.nat}|${c.team.city}`) ?? 0) + 1);

const t0 = Date.now();
for (const c of clubs) {
  if (process.env.AD_ONLY && !new RegExp(process.env.AD_ONLY).test(c.key)) continue;
  const bank = BANKS[c.nat];
  if (!bank) {
    unfilled.push(c.key);
    continue;
  }
  const taken = shortsByNat.get(c.nat) ?? new Set();
  const multi = (countByCity.get(`${c.nat}|${c.team.city}`) ?? 1) > 1;
  const rnd = rngOf(`${SEED}|${c.key}`);
  const cand = shuffle(candidates(bank, c.team.city, multi), rnd);
  // Çeşitlilik: az kullanılmış sözcük/önek öne alınır (kararlı sıralama: eşitlikte tohum sırası korunur).
  const use = usage.get(c.nat) ?? new Map();
  usage.set(c.nat, use);
  const score = (x) => (x.word ? use.get(`w|${x.word}`) ?? 0 : 0) * 2 + (x.prefix ? use.get(`p|${x.prefix}`) ?? 0 : 0) + (x.area ? use.get(`a|${x.area}`) ?? 0 : 0);
  cand.sort((x, y) => score(x) - score(y));
  // Çok kulüplü şehirde bölge adlı adaylar öne alınır (kulüpleri ayıran sözcük bölgedir).
  if (multi) cand.sort((x, y) => (x.area ? 0 : 1) - (y.area ? 0 : 1));
  let done = false;
  const why = { uzun: 0, kisaYok: 0, kisaAd: 0, yineleme: 0, ihlal: 0 };
  for (const cd of cand) {
    if (cd.name.length > 28) { why.uzun++; continue; }
    const f = form(cd.name);
    if (f.compact.length < 5) { why.kisaAd++; continue; }
    if (chosen.some((o) => lev(o.compact, f.compact, 2) <= 2)) { why.yineleme++; continue; }
    const r = auditClub({ name: cd.name, short: '', city: c.team.city }, index);
    if (r.name) { why.ihlal++; continue; }
    const short = shortOf(cd, c.team.city, taken);
    if (!short) { why.kisaYok++; continue; }
    chosen.push({ compact: f.compact, nat: c.nat });
    taken.add(short);
    for (const [k, v] of [['w', cd.word], ['p', cd.prefix], ['a', cd.area]]) if (v) usage.get(c.nat).set(`${k}|${v}`, (usage.get(c.nat).get(`${k}|${v}`) ?? 0) + 1);
    shortsByNat.set(c.nat, taken);
    table[c.key] = { ad: cd.name, kisa: short, eski: oldFp(c.nat, c.team.name) };
    done = true;
    break;
  }
  if (!done) { unfilled.push(c.key); console.error(c.key, c.team.city, cand.length, JSON.stringify(why)); }
  if (process.env.AD_ZAMAN) console.error(c.key, Date.now() - t0);
}

// Eski adın neden değiştiği: ihlal / şüpheli / elle (otomatik ölçütlerin yakalamadığı, yazımı yerelleştirilmiş gerçek ad).
for (const c of clubs) {
  const row = table[c.key];
  if (!row) continue;
  const r = auditClub({ name: c.team.name, short: c.team.short, city: c.team.city }, index);
  const worst = [r.name, r.short].filter(Boolean).sort((a, b) => (a.sev === b.sev ? a.dist - b.dist : a.sev === 'ihlal' ? -1 : 1))[0];
  row.siddet = worst ? worst.sev : 'elle';
  row.kural = worst ? worst.rule : 'elle';
}

const counts = { ihlal: 0, supheli: 0, elle: 0 };
for (const row of Object.values(table)) counts[row.siddet]++;
console.log(`Kulüp: ${clubs.length}; üretilen: ${Object.keys(table).length}; üretilemeyen: ${unfilled.length} ${unfilled.join(' ')}`);
console.log(`Neden dağılımı: ihlal ${counts.ihlal}, şüpheli ${counts.supheli}, elle ${counts.elle}`);

if (process.argv.includes('--yaz')) {
  const sorted = {};
  for (const c of clubs) if (table[c.key]) sorted[c.key] = table[c.key];
  const doc = {
    surum: 1,
    paketSurumu: pack.dataVersion,
    aciklama: 'Paket kulüp kimliği -> kurgusal ad ve kısa ad. Eski ad yoktur: `eski` eski adın SHA-256 özetinin ilk 12 hanesidir (ad|ÜLKE|ad). siddet: ihlal | supheli | elle.',
    kulupler: sorted,
  };
  writeFileSync(join(root, 'scripts/ad-oneri.json'), `${JSON.stringify(doc, null, 1)}\n`);
  console.log('scripts/ad-oneri.json yazıldı.');
}
