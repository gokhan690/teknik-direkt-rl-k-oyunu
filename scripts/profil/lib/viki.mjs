// Adım 1b: izinli uç noktalardan (ansiklopedi + Vikiveri) veri çekme işlevleri. Ağ erişimi yalnız `ag.getir` üzerinden.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { DILLER, getir } from './ag.mjs';

const parca = (dizi, n) => Array.from({ length: Math.ceil(dizi.length / n) }, (_, i) => dizi.slice(i * n, i * n + n));

/** İngilizce ansiklopedi madde numarası → Vikiveri kimliği. */
export async function kimlikler(ham, maddeNolari, sec = {}) {
  const sonuc = new Map();
  for (const grup of parca([...new Set(maddeNolari)], 50)) {
    const d = await getir('https://en.wikipedia.org/w/api.php', { action: 'query', pageids: grup.join('|'), prop: 'pageprops', ppprop: 'wikibase_item', format: 'json', formatversion: '2', maxlag: '5' }, { ham, ...sec });
    for (const p of d?.query?.pages ?? []) if (p.pageprops?.wikibase_item) sonuc.set(p.pageid, p.pageprops.wikibase_item);
  }
  return sonuc;
}

const FUTBOLCU = 'Q937857';
const tarihOku = (c) => (c?.mainsnak?.datavalue?.value?.time ?? '').replace(/^\+/, '').slice(0, 10);

/** Vikiveri kayıtları: doğum tarihi, futbolcu mu, kulüp kimlikleri, dil başına madde başlığı. */
export async function ogeler(ham, qidler, sec = {}) {
  const sonuc = new Map();
  const siteler = DILLER.map((d) => `${d}wiki`).join('|');
  for (const grup of parca([...new Set(qidler)], 50)) {
    const d = await getir('https://www.wikidata.org/w/api.php', { action: 'wbgetentities', ids: grup.join('|'), props: 'claims|sitelinks', sitefilter: siteler, format: 'json', maxlag: '5' }, { ham, ...sec });
    for (const [qid, e] of Object.entries(d?.entities ?? {})) {
      const c = e.claims ?? {};
      const dobs = (c.P569 ?? []).map(tarihOku).filter(Boolean);
      const kulupler = (c.P54 ?? []).map((x) => x?.mainsnak?.datavalue?.value?.id).filter(Boolean);
      const futbolcu = (c.P106 ?? []).some((x) => x?.mainsnak?.datavalue?.value?.id === FUTBOLCU) || kulupler.length > 0;
      const sites = {};
      for (const dil of DILLER) { const s = e.sitelinks?.[`${dil}wiki`]; if (s) sites[dil] = s.title; }
      sonuc.set(qid, { qid, dob: dobs, footballer: futbolcu, clubQids: [...new Set(kulupler)], sites, clubs: [] });
    }
  }
  const tumKulupler = [...new Set([...sonuc.values()].flatMap((o) => o.clubQids))];
  const etiket = new Map();
  for (const grup of parca(tumKulupler, 50)) {
    const d = await getir('https://www.wikidata.org/w/api.php', { action: 'wbgetentities', ids: grup.join('|'), props: 'labels', languages: 'en|mul', format: 'json', maxlag: '5' }, { ham, ...sec });
    for (const [q, e] of Object.entries(d?.entities ?? {})) etiket.set(q, e.labels?.en?.value ?? e.labels?.mul?.value ?? '');
  }
  for (const o of sonuc.values()) o.clubs = o.clubQids.map((q) => etiket.get(q)).filter(Boolean);
  return sonuc;
}

const sayfaYolu = (ham, dil, baslik) => join(ham, 'sayfalar', dil, `${createHash('sha1').update(baslik).digest('hex')}.json.gz`);
export function sayfaOku(ham, dil, baslik) {
  const y = sayfaYolu(ham, dil, baslik);
  return existsSync(y) ? JSON.parse(gunzipSync(readFileSync(y)).toString('utf8')) : null;
}
function sayfaYaz(ham, dil, baslik, kayit) {
  const y = sayfaYolu(ham, dil, baslik);
  mkdirSync(join(ham, 'sayfalar', dil), { recursive: true });
  writeFileSync(`${y}.tmp`, gzipSync(JSON.stringify(kayit)));
  renameSync(`${y}.tmp`, y);
}

/** Bir dilde başlık listesinin viki metinleri (sürüm numarası + zaman damgası dahil); kesilen yanıtlarda parça küçülür. Kaldığı yerden devam eder. */
export async function metinler(ham, dil, basliklar, sec = {}) {
  const yapilacak = [...new Set(basliklar)].filter((b) => sayfaOku(ham, dil, b) === null);
  let n = 20;
  for (let i = 0; i < yapilacak.length; ) {
    const grup = yapilacak.slice(i, i + n);
    const d = await getir(`https://${dil}.wikipedia.org/w/api.php`, { action: 'query', prop: 'revisions', rvprop: 'content|ids|timestamp', rvslots: 'main', format: 'json', formatversion: '2', redirects: '1', maxlag: '5', titles: grup.join('|') }, { ham, post: true, ...sec });
    const q = d?.query ?? {};
    const ileri = new Map((q.normalized ?? []).map((m) => [m.from, m.to]));
    const yonlen = new Map((q.redirects ?? []).map((m) => [m.from, m.to]));
    const sayfalar = new Map((q.pages ?? []).map((p) => [p.title, p]));
    const eksik = [];
    for (const t of grup) {
      let f = ileri.get(t) ?? t;
      f = yonlen.get(f) ?? f;
      const p = sayfalar.get(f);
      if (!p || p.missing || p.invalid) { sayfaYaz(ham, dil, t, { title: t, missing: true }); continue; }
      const r = p.revisions?.[0];
      if (!r) { eksik.push(t); continue; }
      sayfaYaz(ham, dil, t, { title: t, final: f, revid: r.revid, timestamp: r.timestamp ?? null, wikitext: r.slots?.main?.content ?? '' });
    }
    if (eksik.length > 0 && eksik.length === grup.length) {
      if (n === 1) { sayfaYaz(ham, dil, grup[0], { title: grup[0], missing: true }); i += 1; continue; }
      n = Math.max(1, Math.floor(n / 2));
      continue;
    }
    i += grup.length; // içeriği kesilen sayfalar aşağıda tek tek yeniden istenir
    for (const t of eksik) {
      const d1 = await getir(`https://${dil}.wikipedia.org/w/api.php`, { action: 'query', prop: 'revisions', rvprop: 'content|ids|timestamp', rvslots: 'main', format: 'json', formatversion: '2', redirects: '1', maxlag: '5', titles: t }, { ham, post: true, ...sec });
      const p = d1?.query?.pages?.[0];
      const r = p?.revisions?.[0];
      if (p && r) sayfaYaz(ham, dil, t, { title: t, final: p.title, revid: r.revid, timestamp: r.timestamp ?? null, wikitext: r.slots?.main?.content ?? '' });
      else sayfaYaz(ham, dil, t, { title: t, missing: true });
    }
  }
}
