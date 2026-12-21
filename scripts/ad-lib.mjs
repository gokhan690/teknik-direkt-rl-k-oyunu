/**
 * Kulüp adı denetimi ortak kitaplığı (V4.1 AD). Paketteki kulüp adı ve kısa adını gerçek kulüp adlarına karşı tarar.
 * Gerçek ad listesi depoya GİRMEZ: `veri-ham/gercek-kulupler.json` (Git dışı) dosyasından okunur. Bu dosya yoksa
 * yalnız yapısal denetim çalışır. Bu dosyada hiçbir gerçek ad yoktur.
 *
 * Karşılaştırma (hepsi normalleştirilmiş biçim üzerinde):
 *  - Normalleştirme: küçük harf (İ/I → i), aksan ve işaretler kalkar, ß ø æ œ ł đ ð þ açılır, parantez içi atılır,
 *    noktalama boşluk olur, sayılar ve yaygın ek sözcükler (FC, SK, AFC, FK, ...) atılır, boşluklar kapatılır.
 *  - D (düzenleme uzaklığı): kapalı ad ya da sözcükleri sıralı ad ile gerçek ad arasındaki Levenshtein uzaklığı.
 *      uzaklık ≤ 1 (en az 4 harf)          -> IHLAL   (kural D1; 0 ise birebir)
 *      uzaklık = 2 ve ikisi de ≥ 6 harf     -> SUPHELI (kural D2)
 *  - D3 (uzun ad): her iki ad ≥ 10 harf ve uzaklık 3 ise SUPHELI (kural D3). Komşu harf yer değişimi 1 düzenleme sayılır.
 *  - TR1: ses anahtarları arasında uzaklık ≤ 1 ve ikisi de ≥ 7 harf ise SUPHELI (kural TR1).
 *  - TR (transliterasyon eşdeğerliği): ses anahtarı (sh/sch/ş→s, ch/ç/ts/tz/c→c, y→i, j→i, w→v, k/q→c, z→s,
 *    çift harf teke, ae/oe/ue→a/o/u ...) eşit ve ikisi de ≥ 6 harf -> SUPHELI (kural TR).
 *  - SK (şehir aynı + ayırt edici kelime aynı): paket kulübünün şehir sözcükleri iki addan da çıkarılır; kalan
 *    "ayırt edici kısım" boş değilse yukarıdaki D1/D2/TR ölçütleri bu kısımlara uygulanır (kural SK; yalnız tam ad
 *    ölçütü yakalamadıysa raporlanır). Şehir adının kendisi (coğrafi ad) serbesttir: ayırt edici kısmı boş olan ad
 *    ihlal sayılmaz. İhlal olan, kulübü TANIMLAYAN birleşimin (ayırt edici kelime + şehir) gerçeğine çok yakın olmasıdır.
 *  - K1 (kısa ad): ≥ 4 harfli kısa ad (şehir adının kendisi değilse) bir gerçek adla/takma adla uzaklık ≤ 1 ise IHLAL.
 *    3 harfli kısaltmalar karşılaştırılmaz (sonsuz çakışma olur).
 */

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Kulübü tanımlamayan yaygın ek sözcükler (normalleştirilmiş biçimde). */
export const STOP = new Set([
  'fc', 'sk', 'afc', 'cf', 'fk', 'ac', 'sc', 'ssc', 'ud', 'cd', 'sd', 'rc', 'rcd', 'as', 'us', 'sv', 'tsv', 'vfb', 'vfl', 'fsv',
  'kv', 'krc', 'kaa', 'kfc', 'ksv', 'rsc', 'nk', 'hnk', 'gnk', 'bk', 'if', 'ik', 'ff', 'jk', 'sfk', 'cfc', 'sad', 'club',
  'asd', 'ssd', 'spa', 'calcio', 'futbol', 'futebol', 'football', 'voetbal', 'fotbal', 'nogomet', 'klub', 'kulubu', 'kulup',
  'ass', 'fa', 'aif', 'fotboll', 'og', 'ev', 'ag', 'gmbh', 'ltd', 'sa', 'sas', 'cp',
]);

/** Tek başına kulübü tanımlamayan genel sözcükler (Town, City, United...): gerçek listede tek başına durmaları eşleşme sayılmaz. */
export const GENERIC = new Set([
  'town', 'city', 'rovers', 'athletic', 'wanderers', 'albion', 'harriers', 'borough', 'county', 'vale', 'rangers', 'orient', 'argyle', 'victoria',
  'stanley', 'olympic', 'united', 'sporting', 'sport', 'stars', 'union', 'rovers', 'athletico', 'atletico', 'deportivo', 'real', 'racing', 'olympique',
  'dynamo', 'dinamo', 'spartak', 'sparta', 'lokomotiv', 'rapid', 'hapoel', 'maccabi', 'borussia', 'eintracht', 'fortuna', 'concordia', 'germania',
  'viktoria', 'slavia', 'olympia', 'juventud', 'academica', 'dosta', 'rovers',
]);
const allGeneric = (toks) => toks.length > 0 && toks.every((t) => GENERIC.has(t));

const FOLD = { ß: 'ss', ø: 'o', æ: 'ae', œ: 'oe', ł: 'l', đ: 'd', ð: 'd', þ: 'th', ı: 'i', ħ: 'h', ŧ: 't' };

/** Sözcük dizisine normalleştirir. */
export function normTokens(text) {
  let s = String(text).replace(/\([^)]*\)/g, ' ').replace(/İ/g, 'i').replace(/I/g, 'i').toLowerCase();
  s = s.normalize('NFD').replace(/\p{M}+/gu, '');
  s = s.replace(/[ßøæœłđðþıħŧ]/g, (c) => FOLD[c] ?? c);
  s = s.replace(/[^a-z0-9\u0370-\u03ff\u0400-\u04ff\u0530-\u058f\u0590-\u05ff]+/g, ' ').trim();
  return s.split(' ').filter((t) => t.length > 0 && !/^\d+$/.test(t) && !STOP.has(t));
}

/** Ses (transliterasyon) anahtarı: yazım farklarını eritir. */
export function phon(compact) {
  let s = compact;
  s = s.replace(/sch/g, 's').replace(/sh/g, 's').replace(/ch/g, 'c').replace(/ph/g, 'f').replace(/th/g, 't').replace(/ts/g, 'c').replace(/tz/g, 'c');
  s = s.replace(/cz/g, 'c').replace(/sz/g, 's').replace(/zs/g, 's').replace(/ae/g, 'a').replace(/oe/g, 'o').replace(/ue/g, 'u').replace(/ou/g, 'u').replace(/ee/g, 'i').replace(/ie/g, 'i').replace(/ij/g, 'i');
  s = s.replace(/y/g, 'i').replace(/j/g, 'i').replace(/w/g, 'v').replace(/k/g, 'c').replace(/q/g, 'c').replace(/x/g, 'cs').replace(/z/g, 's');
  s = s.replace(/(.)\1+/g, '$1');
  return s;
}

/** Sınırlı Damerau-Levenshtein (komşu harf yer değişimi 1 sayılır): uzaklık `max`ı aşarsa max+1 döner. */
export function lev(a, b, max = 3) {
  if (a === b) return 0;
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let prev2 = new Array(lb + 1).fill(0);
  let prev = new Array(lb + 1);
  let cur = new Array(lb + 1);
  for (let j = 0; j <= lb; j++) prev[j] = j;
  for (let i = 1; i <= la; i++) {
    cur[0] = i;
    let rowMin = cur[0];
    for (let j = 1; j <= lb; j++) {
      const c = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      let v = prev[j - 1] + c;
      if (prev[j] + 1 < v) v = prev[j] + 1;
      if (cur[j - 1] + 1 < v) v = cur[j - 1] + 1;
      if (i > 1 && j > 1 && a.charCodeAt(i - 1) === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === b.charCodeAt(j - 1) && prev2[j - 2] + 1 < v) v = prev2[j - 2] + 1;
      cur[j] = v;
      if (v < rowMin) rowMin = v;
    }
    if (rowMin > max) return max + 1;
    [prev2, prev, cur] = [prev, cur, prev2];
  }
  return prev[lb] > max ? max + 1 : prev[lb];
}

/** Bir adın karşılaştırma biçimleri. */
export function form(text) {
  const toks = normTokens(text);
  const compact = toks.join('');
  const sorted = [...toks].sort().join('');
  return { toks, compact, sorted, phon: phon(compact), phonSorted: phon(sorted) };
}

/** Gerçek ad dizini; `girdiler`: [{ulke, ad}]. */
export function buildRealIndex(entries) {
  const seen = new Set();
  const list = [];
  for (const e of entries) {
    const f = form(e.ad);
    if (f.compact.length < 3 || allGeneric(f.toks)) continue;
    const key = `${e.ulke}|${f.compact}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ ulke: e.ulke, ad: e.ad, ...f });
  }
  return list;
}

const SEV = { ihlal: 2, supheli: 1 };

/** İki biçimi (paket / gerçek) tam ad ölçütleriyle karşılaştırır; {sev, rule, dist} ya da null. */
function cmpForms(a, b, tag) {
  const minLen = Math.min(a.compact.length, b.compact.length);
  if (minLen < 4) return null;
  const d = Math.min(lev(a.compact, b.compact, 3), lev(a.sorted, b.sorted, 3));
  if (d <= 1) return { sev: 'ihlal', rule: `${tag}D1`, dist: d };
  if (d === 2 && minLen >= 6) return { sev: 'supheli', rule: `${tag}D2`, dist: d };
  if (minLen >= 6 && (a.phon === b.phon || a.phon === (b.phonSorted ?? phon(b.sorted)) || (a.phonSorted ?? phon(a.sorted)) === b.phon)) return { sev: 'supheli', rule: `${tag}TR`, dist: lev(a.compact, b.compact, 9) };
  // D3: uzun adlarda 3 düzenleme (yaklaşık %20'ye kadar) hâlâ aynı adın bozulmuş biçimidir; ses anahtarında 1 fark da öyle (TR1).
  if (minLen >= 10 && d >= 3 && Math.min(lev(a.compact, b.compact, 3), lev(a.sorted, b.sorted, 3)) <= 3) return { sev: 'supheli', rule: `${tag}D3`, dist: 3 };
  if (minLen >= 7 && lev(a.phon, b.phon, 1) <= 1) return { sev: 'supheli', rule: `${tag}TR1`, dist: lev(a.compact, b.compact, 9) };
  return null;
}

function better(x, y) {
  if (!y) return x;
  if (!x) return y;
  if (SEV[y.sev] !== SEV[x.sev]) return SEV[y.sev] > SEV[x.sev] ? y : x;
  return y.dist < x.dist ? y : x;
}

/**
 * Bir paket kulübünü (ad, kısa ad, şehir) gerçek ad dizinine karşı tarar. Dönüş: {name, short} her biri null ya da
 * {sev, rule, dist, real} (real = dizindeki girdi; yalnız Git dışı ayrıntı dosyasına yazılır).
 */
export function auditClub(club, index) {
  const nameF = form(club.name);
  const cityToks = normTokens(club.city ?? '');
  const strip = (toks) => toks.filter((t) => !cityToks.includes(t));
  const dPack = strip(nameF.toks);
  const dPackForm = { toks: dPack, compact: dPack.join(''), sorted: [...dPack].sort().join(''), phon: phon(dPack.join('')) };
  const shortF = form(club.short ?? '');
  const shortIsCity = cityToks.length > 0 && shortF.compact === cityToks.join('');
  let nameBest = null;
  let shortBest = null;
  for (const r of index) {
    // Tam ad.
    if (Math.abs(r.compact.length - nameF.compact.length) <= 3 || r.phon === nameF.phon) {
      const hit = cmpForms(nameF, r, '');
      if (hit) nameBest = better(nameBest, { ...hit, real: r });
    }
    // Şehir aynı + ayırt edici kısım aynı: yalnız tam ad ölçütü yakalamadıysa.
    if (dPack.length > 0 && cityToks.length > 0 && (dPack.length < nameF.toks.length || r.toks.some((t) => cityToks.includes(t)))) {
      const dReal = strip(r.toks);
      if (dReal.length > 0) {
        const rf = { toks: dReal, compact: dReal.join(''), sorted: [...dReal].sort().join(''), phon: phon(dReal.join('')) };
        const hit = cmpForms(dPackForm, rf, 'SK:');
        if (hit && (hit.rule === 'SK:D1' || hit.rule === 'SK:D2' || hit.rule === 'SK:TR')) {
          // Ayırt edici kısım ancak gerçek ad şehri de içeriyorsa ya da pakettekiyle eşitse anlamlıdır.
          const realHasCity = cityToks.every((t) => r.toks.includes(t));
          const packHasCity = cityToks.every((t) => nameF.toks.includes(t));
          if (realHasCity || (dPackForm.compact.length >= 6 && !allGeneric(dPack) && packHasCity === packHasCity)) nameBest = better(nameBest, { ...hit, real: r });
        }
      }
    }
    // Kısa ad.
    if (!shortIsCity && !allGeneric(shortF.toks) && shortF.compact.length >= 4 && Math.abs(r.compact.length - shortF.compact.length) <= 1) {
      const d = lev(shortF.compact, r.compact, 1);
      if (d <= 1) shortBest = better(shortBest, { sev: 'ihlal', rule: 'K1', dist: d, real: r });
    }
  }
  return { name: nameBest, short: shortBest };
}

/** Paket kulüp kimliği: ülke/lig-kademesi(L1..)|hafif(H)/sıra. Paket sırasına bağlıdır; ad değişince değişmez. */
export function clubKey(nat, kind, li, ti) {
  return `${nat}/${kind === 'lig' ? `L${li + 1}` : 'H'}/${ti}`;
}

/** Eski adın SHA-256 parmak izinin ilk 12 hanesi (eski adın kendisi tablolara yazılmaz). */
export function oldFp(nat, name) {
  return createHash('sha256').update(`ad|${nat}|${name}`, 'utf8').digest('hex').slice(0, 12);
}

export const PACK_HEAD = 'export const DEFAULT_PACK: DataPack = ';

/** Paket dosyasını okur: {head, pack, tail, json}. */
export function readPackFile(root) {
  const file = join(root, 'src/engine/datapack/defaultPack.ts');
  const text = readFileSync(file, 'utf8');
  const i = text.indexOf(PACK_HEAD);
  if (i < 0) throw new Error('DEFAULT_PACK bulunamadı');
  const body = text.slice(i + PACK_HEAD.length);
  const end = body.lastIndexOf('};');
  const json = body.slice(0, end + 1);
  return { file, head: text.slice(0, i + PACK_HEAD.length), tail: body.slice(end + 1), json, pack: JSON.parse(json) };
}

/** Paketin bütün kulüpleri: {key, nat, kind, li, ti, team, nation}. */
export function packClubs(pack) {
  const out = [];
  for (const n of pack.nations) {
    n.leagues.forEach((l, li) => (l.teams ?? []).forEach((t, ti) => out.push({ key: clubKey(n.code, 'lig', li, ti), nat: n.code, kind: 'lig', li, ti, team: t, nation: n })));
    if (n.light) n.light.teams.forEach((t, ti) => out.push({ key: clubKey(n.code, 'light', -1, ti), nat: n.code, kind: 'light', li: -1, ti, team: t, nation: n }));
  }
  return out;
}

/** Git dışı gerçek ad listesi; yoksa null. Biçim: {"kulupler":[{"ulke":"XXX","ad":"..."}]}. */
export function readRealList(root, file = join(root, 'veri-ham/gercek-kulupler.json')) {
  if (!existsSync(file)) return null;
  const data = JSON.parse(readFileSync(file, 'utf8'));
  return Array.isArray(data) ? data : data.kulupler;
}

/** Yapısal denetim (gerçek liste gerekmez): uzunluk, boşluk, benzersizlik, engel listesi, şehir/ülke kapsamı. */
export function structuralChecks(pack) {
  const problems = [];
  const clubs = packClubs(pack);
  const seen = new Map();
  const shortSeen = new Map();
  for (const c of clubs) {
    const { name, short, city } = c.team;
    if (name.length === 0 || name.length > 28) problems.push(`${c.key}: ad uzunluğu`);
    if (short.length === 0 || short.length > 12) problems.push(`${c.key}: kısa ad uzunluğu`);
    if (name !== name.trim() || /\s{2,}/.test(name)) problems.push(`${c.key}: ad boşluk biçimi`);
    if (!city) problems.push(`${c.key}: şehir yok`);
    const nk = `${c.nat}|${name}`;
    if (seen.has(nk)) problems.push(`${c.key}: ad ülke içinde yinelenir (${seen.get(nk)})`);
    seen.set(nk, c.key);
    const sk = `${c.nat}|${short}`;
    if (shortSeen.has(sk) && short !== name) problems.push(`${c.key}: kısa ad ülke içinde yinelenir (${shortSeen.get(sk)})`);
    shortSeen.set(sk, c.key);
    if ((c.nation.blockedClubs ?? []).includes(name)) problems.push(`${c.key}: ad engel listesindeki bir adla birebir`);
  }
  // Ülkeler arası aynı ad (aynı dizgi iki ülkede): başvuru eşlemesini belirsiz kılar.
  const byName = new Map();
  for (const c of clubs) byName.set(c.team.name, [...(byName.get(c.team.name) ?? []), c.key]);
  for (const [, keys] of byName) if (keys.length > 1) problems.push(`ad ülkeler arası yinelenir: ${keys.join(', ')}`);
  return problems;
}

/** Bir klübün adı ya da kısa adının geçtiği, ada bağlı başvuru alanlarına uygulanacak yeniden adlandırma. */
export function renamePack(pack, map) {
  // map: Map<eskiAd, yeniAd> (yalnız pakette ülkeler arası benzersiz adlar için güvenlidir).
  const counts = { team: 0, car: 0, from: 0, owner: 0, order: 0, cup: 0 };
  const fix = (v, k) => {
    const n = map.get(v);
    if (n === undefined) return v;
    counts[k]++;
    return n;
  };
  for (const nation of pack.nations) {
    const lists = [...nation.leagues.map((l) => l.teams ?? []), nation.light ? nation.light.teams : []];
    for (const teams of lists) {
      for (const t of teams) {
        for (const p of t.players ?? []) {
          if (p.move?.from !== undefined) p.move.from = fix(p.move.from, 'from');
          if (p.loan?.owner !== undefined) p.loan.owner = fix(p.loan.owner, 'owner');
          for (const row of p.car ?? []) if (typeof row.c === 'string') row.c = fix(row.c, 'car');
        }
      }
    }
    if (nation.prev) {
      if (Array.isArray(nation.prev.order)) nation.prev.order = nation.prev.order.map((v) => fix(v, 'order'));
      if (typeof nation.prev.cup === 'string') nation.prev.cup = fix(nation.prev.cup, 'cup');
    }
  }
  return counts;
}

/** `scripts/ad-oneri.json` içeriğini okur: {kulupler:{kimlik:{ad,kisa,eski,siddet,kural}}}. */
export function readTable(root) {
  return JSON.parse(readFileSync(join(root, 'scripts/ad-oneri.json'), 'utf8'));
}

/**
 * Öneri tablosunu pakete (bellekte) uygular. `siddet`: izin verilen nedenler (varsayılan hepsi: ihlal, supheli, elle).
 * Kulüp kimliği korunur (paket sırası değişmez); ada bağlı başvurular (kariyer satırı, geliş/kiralık kulübü, önceki sezon
 * sırası ve kupa) yeni adla yeniden yazılır. Dönüş: {changed, skipped, mismatched, refs, leftovers}.
 */
export function applyTable(pack, table, siddet = ['ihlal', 'supheli', 'elle']) {
  const rows = table.kulupler;
  const map = new Map();
  const mismatched = [];
  const missing = [];
  let skipped = 0;
  let changed = 0;
  const clubs = packClubs(pack);
  for (const c of clubs) {
    const row = rows[c.key];
    if (!row) continue;
    if (!siddet.includes(row.siddet)) {
      skipped++;
      continue;
    }
    if (oldFp(c.nat, c.team.name) !== row.eski) {
      mismatched.push(c.key);
      continue;
    }
    map.set(c.team.name, row.ad);
  }
  for (const key of Object.keys(rows)) if (!clubs.some((c) => c.key === key)) missing.push(key);
  const old = new Set(map.keys());
  for (const c of clubs) {
    const row = rows[c.key];
    if (row && map.has(c.team.name)) {
      c.team.name = row.ad;
      c.team.short = row.kisa;
      changed++;
    }
  }
  const refs = renamePack(pack, map);
  // Artakalan başvuru: eski adın tam eşleşme ya da alt dizgi olarak geçtiği dizgiler (yalnız sayı).
  let leftovers = 0;
  const walk = (v) => {
    if (typeof v === 'string') {
      for (const o of old) if (v === o || (o.length >= 8 && v.includes(o))) leftovers++;
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') for (const k of Object.keys(v)) walk(v[k]);
  };
  walk(pack.nations);
  return { changed, skipped, mismatched, missing, refs, leftovers };
}
