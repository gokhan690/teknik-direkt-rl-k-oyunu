#!/usr/bin/env node
/**
 * Ansiklopedi kariyer tablolarından sürüm 2 içe aktarma dosyası üretir (V4.1 V1b). Bağımlılık yok; yalnız Node.
 * Ham metin, gerçek ad ve üretilen dosyalar bu depoya GİRMEZ: hepsi depo dışındaki dizinlerde durur. Betik ad içermez;
 * adlar, madde başlıkları ve lig eşlemesi yalnız çalışırken verilen dosyalardan okunur.
 *
 * Kullanım:
 *   node scripts/career-import.mjs <oyuncu-dizini.json> <madde-önbelleği> <lig-eşlemesi.json> <çıktı-dizini> [sürüm-tarihleri.json]
 *
 * <oyuncu-dizini.json>: [{ key, packKey, league, idConf, wiki, titles: { en, it, … } }] — `key` paketin tarafsız kimliği
 *   (`wiki:<sayı>` ya da kalıcı paket anahtarı). Kimlik güveni `low` olan oyuncu alınmaz (yanlış kişi, eksik veriden kötüdür).
 * <madde-önbelleği>: <dil>/<sha1(başlık)>.json.gz — { title, pageid, revid, wikitext } ya da { missing: true }.
 * <lig-eşlemesi.json>: { "<dil>:<lig bağlantısı ya da adı>": düzey (1..99) } — paket ölçeğinde ligin ortalama gücü.
 *   Eşlemede olmayan lig düzeysiz yazılır (motor güveni düşürür); tahmin edilmez.
 * [sürüm-tarihleri.json]: { "<dil>:<revid>": "YYYY-AA-GG" } — maddenin okunan sürümünün tarihi; yoksa bugün.
 *
 * Ortam: KARIYER_ILK / KARIYER_SON (sezon başlangıç yılı aralığı; varsayılan 2023..2026 — oyunun başlangıcından önceki
 * üç tamamlanmış sezon + sürmekte olan sezon), KARIYER_DILLER (sıra; varsayılan en,it,nl,tr,es,pt,fr,de).
 *
 * Çıktı: kariyer.json (ayrıştırılmış bütün sezonlar ve tablo durumu), import.csv (tdimport sürüm 2; `s.apps`, `s.goals`),
 * report.json (sayılar). Dakika YAZILMAZ: tabloda yoktur; motor dakikayı maç sayısından tahmin eder ve işaretler.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { careerFromWikitext } from './career-table.mjs';

const [, , INDEX, CACHE, LEAGUES, OUT, REVDATES] = process.argv;
if (!INDEX || !CACHE || !LEAGUES || !OUT) {
  console.error('kullanım: node scripts/career-import.mjs <oyuncu-dizini.json> <madde-önbelleği> <lig-eşlemesi.json> <çıktı-dizini> [sürüm-tarihleri.json]');
  process.exit(2);
}
const FIRST = Number(process.env.KARIYER_ILK ?? 2023);
const LAST = Number(process.env.KARIYER_SON ?? 2026);
const LANGS = (process.env.KARIYER_DILLER ?? 'en,it,nl,tr,es,pt,fr,de').split(',');
const TODAY = new Date().toISOString().slice(0, 10);

/** Yarışma grubu → kayıt anahtarı (aynı sezonda ikinci kulüp "2", üçüncüsü "3" eki alır). */
const COMP = { league: 'lig', cup: 'kupa', leaguecup: 'ligkupa', continental: 'avrupa', other: 'diger' };

const players = JSON.parse(readFileSync(INDEX, 'utf8'));
const levels = JSON.parse(readFileSync(LEAGUES, 'utf8'));
const revDates = REVDATES && existsSync(REVDATES) ? JSON.parse(readFileSync(REVDATES, 'utf8')) : {};

function page(lang, title) {
  const p = join(CACHE, lang, `${createHash('sha1').update(title).digest('hex')}.json.gz`);
  if (!existsSync(p)) return null;
  return JSON.parse(gunzipSync(readFileSync(p)).toString('utf8'));
}

/** Lig bağlantısının sezonsuz biçimi ("2023–24 X", "X 2023-2024 (Y)" → "X", "X (Y)"). */
const leagueName = (s) => (s ?? '').replace(/(^|\s)\d{4}([–\-/]\d{2,4})?(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim();

/** Bir tablodaki sezonların lig düzeyi: bağlantı yoksa aynı görünen adın tablodaki bağlantısı kullanılır. */
function levelsFor(lang, seasons) {
  const linkOf = new Map();
  for (const s of seasons) if (s.divisionLink && s.division) linkOf.set(s.division, s.divisionLink);
  return seasons.map((s) => {
    const link = s.divisionLink ?? (s.division ? linkOf.get(s.division) : undefined);
    const keys = [link && `${lang}:${leagueName(link)}`, s.division && `${lang}:${leagueName(s.division)}`].filter(Boolean);
    for (const k of keys) if (levels[k] !== undefined) return { lvl: levels[k], name: keys[0] };
    return { lvl: undefined, name: keys[0] ?? null };
  });
}

const report = {
  players: players.length, skippedLowId: 0, noArticle: 0, enPageIdMismatch: 0, used: { byLang: {} }, tables: {}, byLang: {},
  withRecords: 0, rows: 0, records: 0, seasonsPerPlayer: {}, conf: {}, byLeague: {}, unmappedLeagues: {}, recordsWithLevel: 0,
};
const career = [];
const lines = [
  '# tdimport,2',
  '# Ansiklopedi kariyer tablolarından üretildi (V4.1 V1b): sezon × yarışma maç ve gol sayısı. Dakika yok (motor maç',
  '# sayısından tahmin eder). Kaynak lisansı: atıf + aynı lisans (CC BY-SA 4.0). Güven: 3 kariyer toplamı tuttu, 2 kulüp/satır',
  '# toplamı tuttu, 1 doğrulanamadı.',
  'player,season,metric,value,unit,source,kind,date,conf,team,minutes,url,sourceName,comp,level,poss,pos',
];

for (const pl of players) {
  const lg = (report.byLeague[pl.league] ??= { players: 0, withRecords: 0, seasons: 0 });
  lg.players++;
  if (pl.idConf === 'low') {
    report.skippedLowId++;
    continue;
  }
  let chosen = null;
  const tried = {};
  for (const lang of LANGS) {
    const title = pl.titles?.[lang];
    if (!title) continue;
    const pg = page(lang, title);
    if (!pg || pg.missing || !pg.wikitext) {
      tried[lang] = 'noPage';
      continue;
    }
    if (lang === 'en' && pl.wiki && pg.pageid && pg.pageid !== pl.wiki) {
      // Paketteki madde numarası ile kimlik eşleşmesinin maddesi farklı: kişi belirsiz, alınmaz.
      report.enPageIdMismatch++;
      tried[lang] = 'pageIdMismatch';
      break;
    }
    const res = careerFromWikitext(pg.wikitext);
    tried[lang] = res.ok ? `ok${res.conf}` : res.reason;
    const T = (report.byLang[lang] ??= {});
    T[tried[lang]] = (T[tried[lang]] ?? 0) + 1;
    if (res.ok) {
      chosen = { lang, res, revid: pg.revid };
      break;
    }
  }
  if (Object.keys(tried).length === 0) report.noArticle++;
  const status = chosen ? `${chosen.lang}:ok${chosen.res.conf}` : `none:${tried.en ?? Object.values(tried)[0] ?? 'noArticle'}`;
  report.tables[status] = (report.tables[status] ?? 0) + 1;
  if (!chosen) {
    career.push({ key: pl.key, league: pl.league, tried });
    continue;
  }
  report.used.byLang[chosen.lang] = (report.used.byLang[chosen.lang] ?? 0) + 1;
  const { res, lang, revid } = chosen;
  const date = revDates[`${lang}:${revid}`] ?? TODAY;
  const lv = levelsFor(lang, res.seasons);
  career.push({ key: pl.key, league: pl.league, lang, revid, date, conf: res.conf, checks: res.checks, tried, seasons: res.seasons.map((s, i) => ({ ...s, lvl: lv[i].lvl, leagueKey: lv[i].name })) });
  // Sezon × yarışma kayıtları (yalnız istenen aralık). Aynı sezonda ikinci kulübün kayıtları ayrı yarışma anahtarı alır;
  // aynı kulübün aynı sezondaki iki satırı (yarım sezonlar) toplanır.
  const clubsBySeason = new Map();
  const byKey = new Map();
  const recs = [];
  res.seasons.forEach((s, i) => {
    if (s.season < FIRST || s.season > LAST) return;
    const list = clubsBySeason.get(s.season) ?? [];
    if (!list.includes(s.clubId)) list.push(s.clubId);
    clubsBySeason.set(s.season, list);
    const n = list.indexOf(s.clubId) + 1;
    for (const [group, key] of Object.entries(COMP)) {
      const v = s.comps[group];
      if (!v) continue;
      // Lig satırı oynanmamış olsa da (0 maç) yazılır: "geçen sezon 0 maç" bir olgudur. Öbür yarışmalarda yalnız oynananlar.
      if (group === 'league' ? !v.played : !v.played || v.apps === 0) continue;
      const comp = n === 1 ? key : `${key}${n}`;
      const lvl = group === 'league' ? lv[i].lvl : undefined;
      const id = `${s.season}|${comp}`;
      const prev = byKey.get(id);
      if (prev) {
        prev.apps += v.apps;
        prev.goals += v.goals;
        // Yarım sezonların ligi farklıysa düzey bilinmiyor sayılır.
        if (prev.lvl !== lvl) prev.lvl = undefined;
        continue;
      }
      const rec = { season: s.season, comp, apps: v.apps, goals: v.goals, lvl };
      byKey.set(id, rec);
      recs.push(rec);
      if (group === 'league' && lvl === undefined && lv[i].name) report.unmappedLeagues[lv[i].name] = (report.unmappedLeagues[lv[i].name] ?? 0) + 1;
    }
  });
  if (recs.length === 0) continue;
  report.withRecords++;
  lg.withRecords++;
  const seasonsN = new Set(recs.map((r) => r.season)).size;
  lg.seasons += seasonsN;
  report.seasonsPerPlayer[seasonsN] = (report.seasonsPerPlayer[seasonsN] ?? 0) + 1;
  report.conf[res.conf] = (report.conf[res.conf] ?? 0) + 1;
  const src = lang === 'en' ? 'ansiklopedi-kariyer' : `ansiklopedi-kariyer-${lang}`;
  const url = `https://${lang}.wikipedia.org`;
  const name = `Ansiklopedi kariyer tablosu (${lang}; CC BY-SA 4.0)`;
  for (const r of recs) {
    report.records++;
    if (r.lvl !== undefined) report.recordsWithLevel++;
    for (const [metric, value] of [['s.apps', r.apps], ['s.goals', r.goals]]) {
      lines.push([pl.key, r.season, metric, value, 'total', src, 'press', date, res.conf, '', '', url, name, r.comp, r.lvl ?? '', '', ''].join(','));
      report.rows++;
    }
  }
}
for (const L of Object.values(report.byLeague)) L.seasonsPerPlayer = L.withRecords ? +(L.seasons / L.withRecords).toFixed(2) : 0;
report.unmappedLeagues = Object.fromEntries(Object.entries(report.unmappedLeagues).sort((a, b) => b[1] - a[1]).slice(0, 60));
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'kariyer.json'), JSON.stringify(career));
writeFileSync(join(OUT, 'import.csv'), `${lines.join('\n')}\n`);
writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ ...report, byLeague: undefined, unmappedLeagues: Object.keys(report.unmappedLeagues).length }, null, 1));
