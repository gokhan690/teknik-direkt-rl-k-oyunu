#!/usr/bin/env node
/**
 * Olay verisinden (açık olay verisi biçimi: maç listesi + kadro + olay dosyaları) sürüm 2 içe aktarma dosyası üretir.
 * Bağımlılık yok; yalnızca Node. Ham veri, gerçek ad ve üretilen dosya bu depoya GİRMEZ: hepsi depo dışındaki bir
 * dizinde tutulur (bkz. V4.1 V1 notu). Betik ad içermez; adlar yalnızca çalışırken verilen dizin dosyasından okunur.
 *
 * Kullanım:
 *   node scripts/statsbomb-import.mjs <olay-dizini> <oyuncu-dizini.json> <çıktı-dizini>
 *
 * <olay-dizini>: matches/<yarışma>_<sezon>.json, lineups/<maç>.json(.gz), events/<maç>.json(.gz)
 * <oyuncu-dizini.json>: [{ key: "wiki:<sayı>", names: [..], nat: ["TUR", ..], born: 1996 }] — paketin tarafsız
 *   anahtarı ve eşleştirme için ad(lar). Eşleşme: ad (aksan ve büyük/küçük harf yok sayılarak) + uyruk. Birden çok
 *   adaya uyan ya da uyruğu tutmayan oyuncu eşleştirilmez (yanlış eşleşme, eksik eşleşmeden kötüdür).
 * Çıktı: import.csv (tdimport sürüm 2, "s." ölçütleri) ve report.json (sayılar).
 *
 * Ölçüt tanımları (90 dakikaya çevirme ve düzey/sahip olma düzeltmesi motorda yapılır; burada yalnız toplam sayılır):
 *   - dakika: kadrodaki mevki aralıklarından, devre sonu uzatmaları dahil, penaltı atışları hariç (5. devre sayılmaz)
 *   - pas/isabetli pas: taç atışı hariç her pas; sonucu boşsa isabetli. Uzun pas: ≥ 30 yarda. Kilit pas: şutla biten pas.
 *   - ara pası, orta: olayın işaretinden. Baskı altında pas: `under_pressure` işaretli pas.
 *   - gol, şut (penaltı dahil), isabetli şut (gol + kurtarılan), penaltı denemesi ve golü, penaltısız xG.
 *   - top sürme (başarılı/deneme), top kaybı, kontrol hatası. Topla buluşma: verinin doğrudan karşılığı yok; başarılı
 *     top alma + top kazanma + pas arası + uzaklaştırma + blok toplamı (YAKLAŞIK; etiketi raporda).
 *   - müdahale (ikili mücadele türü "Tackle"; kazanılan/deneme), pas arası (başarılı), blok, uzaklaştırma, top kazanma
 *     (başarısız olanlar hariç), baskı, geçilme.
 *   - hava topu: kazanılan (olaydaki `aerial_won`) / kaybedilen (ikili mücadele "Aerial Lost").
 *   - ikili mücadele (yer): müdahale + top sürme kazanılan/kaybedilen, geçilme kaybedilen.
 *   - faul, sarı (ikinci sarı kırmızı sayılır), kırmızı.
 *   - kaleci: isabetli şut (kurtarış + gol), kurtarış, yenilen gol, penaltı (karşılaşılan/kurtarılan), top toplama,
 *     yumruklama, kaleden çıkış (süpürücü), uzun pas (≥ 40 yarda) ve isabetlisi. Şut sonrası xG verisi yok (psxg yazılmaz).
 *   - hız, sprint, mesafe: olay verisinde YOK; yazılmaz (hız ailesi tahmin olarak kalır).
 * Takımın topa sahip olma oranı: maçtaki pas payı (yaklaşık), oyuncunun dakikalarıyla ağırlıklı ortalama.
 */
import { readFileSync, readdirSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { join } from 'node:path';

const [, , SB, INDEX, OUT] = process.argv;
if (!SB || !INDEX || !OUT) {
  console.error('kullanım: node scripts/statsbomb-import.mjs <olay-dizini> <oyuncu-dizini.json> <çıktı-dizini>');
  process.exit(2);
}

/**
 * Yarışmalar: kimlik → sezon (başladığı yıl), yarışma anahtarı ve düzey (paket ölçeğinde ortalama oyuncunun gücü).
 * Düzeyler yargıdır: yerleşik paketteki birinci lig ortalamalarına göre seçildi (İng 75, İsp 75, İta 74, Alm 73,
 * Fra 71, Tür 69). Milli turnuvalar en güçlü liglerin ortalamasına yakın, kıta turnuvaları buna göre ayarlandı.
 */
const COMPS = {
  '55_282': { season: 2024, comp: 'milli', lvl: 75 },
  '43_106': { season: 2022, comp: 'milli', lvl: 76 },
  '55_43': { season: 2021, comp: 'milli', lvl: 75 },
  '223_282': { season: 2024, comp: 'milli', lvl: 72 },
  '1267_107': { season: 2023, comp: 'milli', lvl: 66 },
  '9_281': { season: 2023, comp: 'lig', lvl: 73 },
  '7_235': { season: 2022, comp: 'lig', lvl: 71 },
  '7_108': { season: 2021, comp: 'lig', lvl: 71 },
  '11_90': { season: 2020, comp: 'lig', lvl: 75 },
};

/** Olay verisinin mevki kimliği → paket mevkisi. */
const POS = {
  1: 'GK', 2: 'DR', 3: 'DC', 4: 'DC', 5: 'DC', 6: 'DL', 7: 'WBR', 8: 'WBL', 9: 'DM', 10: 'DM', 11: 'DM', 12: 'MR', 13: 'MC',
  14: 'MC', 15: 'MC', 16: 'ML', 17: 'AMR', 18: 'AMC', 19: 'AMC', 20: 'AMC', 21: 'AML', 22: 'ST', 23: 'ST', 24: 'ST', 25: 'ST',
};

/** Ülke adı (olay verisindeki İngilizce ad) → paketteki üç harfli kod. Listede olmayan ülkede uyruk denetimi yapılamaz. */
const COUNTRY = {
  Turkey: 'TUR', 'Türkiye': 'TUR', England: 'ENG', Scotland: 'SCO', Wales: 'WAL', 'Northern Ireland': 'NIR', Ireland: 'IRL',
  'Republic of Ireland': 'IRL', Germany: 'GER', France: 'FRA', Spain: 'ESP', Italy: 'ITA', Portugal: 'POR', Netherlands: 'NED',
  Belgium: 'BEL', Switzerland: 'SUI', Austria: 'AUT', Denmark: 'DEN', Norway: 'NOR', Sweden: 'SWE', Finland: 'FIN',
  Iceland: 'ISL', Poland: 'POL', 'Czech Republic': 'CZE', Czechia: 'CZE', Slovakia: 'SVK', Hungary: 'HUN', Romania: 'ROU',
  Bulgaria: 'BUL', Serbia: 'SRB', Croatia: 'CRO', Slovenia: 'SVN', 'Bosnia and Herzegovina': 'BIH', Montenegro: 'MNE',
  Albania: 'ALB', Kosovo: 'KOS', 'North Macedonia': 'MKD', Greece: 'GRE', Cyprus: 'CYP', Ukraine: 'UKR', Russia: 'RUS',
  Georgia: 'GEO', Armenia: 'ARM', Azerbaijan: 'AZE', Israel: 'ISR', Brazil: 'BRA', Argentina: 'ARG', Uruguay: 'URU',
  Colombia: 'COL', Chile: 'CHI', Ecuador: 'ECU', Peru: 'PER', Paraguay: 'PAR', Venezuela: 'VEN', Bolivia: 'BOL',
  Mexico: 'MEX', 'United States': 'USA', Canada: 'CAN', Jamaica: 'JAM', Panama: 'PAN', 'Costa Rica': 'CRC',
  Morocco: 'MAR', Algeria: 'ALG', Tunisia: 'TUN', Egypt: 'EGY', Senegal: 'SEN', Mali: 'MLI', 'Côte d\'Ivoire': 'CIV',
  'Ivory Coast': 'CIV', Ghana: 'GHA', Nigeria: 'NGA', Cameroon: 'CMR', 'Burkina Faso': 'BFA', Guinea: 'GUI',
  'Guinea-Bissau': 'GNB', Gambia: 'GAM', 'Cape Verde Islands': 'CPV', 'Cape Verde': 'CPV', 'Congo DR': 'COD',
  'DR Congo': 'COD', Congo: 'CGO', Gabon: 'GAB', 'Equatorial Guinea': 'EQG', Angola: 'ANG', Zambia: 'ZAM',
  Mozambique: 'MOZ', 'South Africa': 'RSA', Namibia: 'NAM', Mauritania: 'MTN', Tanzania: 'TAN', Japan: 'JPN',
  'Korea Republic': 'KOR', 'South Korea': 'KOR', Australia: 'AUS', 'Saudi Arabia': 'KSA', Iran: 'IRN', Qatar: 'QAT',
};

const readJson = (path) => {
  const gz = existsSync(`${path}.gz`);
  const buf = readFileSync(gz ? `${path}.gz` : path);
  return JSON.parse((gz ? gunzipSync(buf) : buf).toString('utf8'));
};

const norm = (s) =>
  s
    .toLowerCase()
    .replace(/ß/g, 'ss').replace(/[øö]/g, 'o').replace(/æ/g, 'ae').replace(/ł/g, 'l').replace(/ı/g, 'i').replace(/đ/g, 'd')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z ]+/g, ' ').replace(/\s+/g, ' ').trim();
const shortName = (n) => {
  const t = n.split(' ');
  return t.length >= 2 ? `${t[0]} ${t[t.length - 1]}` : n;
};

// Oyuncu dizini: tam ad ve "ilk + son" kısa ad üzerinden.
const index = JSON.parse(readFileSync(INDEX, 'utf8'));
const byName = new Map();
const byShort = new Map();
const add = (map, k, e) => map.set(k, [...(map.get(k) ?? []), e]);
for (const e of index) for (const n of e.names) {
  add(byName, norm(n), e);
  add(byShort, shortName(norm(n)), e);
}

const clock = (s) => {
  const [m, sec] = s.split(':').map(Number);
  return m * 60 + sec;
};

const SUCCESS = new Set(['Won', 'Success', 'Success In Play', 'Success Out']);
const ON_TARGET = new Set(['Goal', 'Saved', 'Saved To Post']);
const players = new Map(); // `${sbId}|${compKey}` → birikim
const report = { matches: 0, competitions: {}, players: 0, matched: 0, ambiguous: 0, unmatched: 0, natMismatch: 0, rows: 0 };

function acc(id, ck, info) {
  const k = `${id}|${ck}`;
  if (!players.has(k)) players.set(k, { id, ck, info, min: 0, apps: 0, starts: 0, possW: 0, posMin: {}, last: '', m: {} });
  return players.get(k);
}
const inc = (p, k, v = 1) => {
  p.m[k] = (p.m[k] ?? 0) + v;
};

for (const file of readdirSync(join(SB, 'matches')).sort()) {
  const ck = file.replace(/\.json$/, '');
  const meta = COMPS[ck];
  if (!meta) continue;
  report.competitions[ck] = { ...meta, matches: 0, players: 0, matched: 0 };
  for (const match of readJson(join(SB, 'matches', file))) {
    const mid = match.match_id;
    if (!existsSync(join(SB, 'events', `${mid}.json.gz`)) && !existsSync(join(SB, 'events', `${mid}.json`))) continue;
    const events = readJson(join(SB, 'events', `${mid}.json`)).filter((e) => e.period <= 4);
    const lineups = readJson(join(SB, 'lineups', `${mid}.json`));
    report.matches++;
    report.competitions[ck].matches++;
    // Devre başı/sonu saatleri (oyun saati, saniye).
    const pStart = {};
    const pEnd = {};
    for (const e of events) {
      const t = e.minute * 60 + e.second;
      pStart[e.period] = Math.min(pStart[e.period] ?? t, t);
      pEnd[e.period] = Math.max(pEnd[e.period] ?? t, t);
    }
    const lastPeriod = Math.max(...Object.keys(pEnd).map(Number));
    const span = (from, fp, to, tp) => {
      if (tp === null || tp > lastPeriod) {
        tp = lastPeriod;
        to = pEnd[lastPeriod];
      }
      if (fp === tp) return Math.max(0, to - from);
      let s = Math.max(0, pEnd[fp] - from);
      for (let q = fp + 1; q < tp; q++) s += pEnd[q] - pStart[q];
      return s + Math.max(0, to - pStart[tp]);
    };
    // Takımın pas payı (topa sahip olma yaklaşığı).
    const passes = {};
    for (const e of events) if (e.type.name === 'Pass') passes[e.team.id] = (passes[e.team.id] ?? 0) + 1;
    const totalPasses = Object.values(passes).reduce((a, b) => a + b, 0) || 1;
    const date = match.match_date;
    for (const team of lineups) {
      const poss = (100 * (passes[team.team_id] ?? 0)) / totalPasses;
      for (const pl of team.lineup) {
        let secs = 0;
        const posSec = {};
        for (const x of pl.positions) {
          const s = span(clock(x.from), x.from_period, x.to === null ? null : clock(x.to), x.to_period);
          secs += s;
          const code = POS[x.position_id];
          if (code) posSec[code] = (posSec[code] ?? 0) + s;
        }
        const p = acc(pl.player_id, ck, { names: [pl.player_name, pl.player_nickname].filter(Boolean), country: pl.country?.name });
        for (const c of pl.cards ?? []) {
          if (c.card_type === 'Yellow Card') inc(p, 'yellows');
          else if (c.card_type === 'Red Card' || c.card_type === 'Second Yellow') inc(p, 'reds');
        }
        if (secs <= 0) continue;
        const min = secs / 60;
        p.min += min;
        p.apps++;
        if (pl.positions[0]?.start_reason === 'Starting XI') p.starts++;
        p.possW += poss * min;
        for (const [code, s] of Object.entries(posSec)) p.posMin[code] = (p.posMin[code] ?? 0) + s / 60;
        if (date > p.last) p.last = date;
      }
    }
    for (const e of events) {
      if (!e.player) continue;
      const p = acc(e.player.id, ck, { names: [e.player.name], country: undefined });
      const t = e.type.name;
      if (t === 'Pass') {
        const x = e.pass;
        const gk = e.position?.id === 1;
        if (x.type?.name === 'Throw-in') continue;
        const ok = x.outcome === undefined;
        inc(p, 'passes');
        if (ok) inc(p, 'passesCmp');
        if (x.length >= 30) {
          inc(p, 'longPasses');
          if (ok) inc(p, 'longPassesCmp');
        }
        if (gk && x.length >= 40) {
          inc(p, 'gkLongPasses');
          if (ok) inc(p, 'gkLongPassesCmp');
        }
        if (x.shot_assist || x.goal_assist) inc(p, 'keyPasses');
        if (x.through_ball || x.technique?.name === 'Through Ball') inc(p, 'throughBalls');
        if (x.cross) {
          inc(p, 'crosses');
          if (ok) inc(p, 'crossesCmp');
        }
        if (e.under_pressure) {
          inc(p, 'passesPress');
          if (ok) inc(p, 'passesPressCmp');
        }
        if (x.aerial_won) inc(p, 'aerialWon');
      } else if (t === 'Shot') {
        const x = e.shot;
        const pen = x.type?.name === 'Penalty';
        inc(p, 'shots');
        if (ON_TARGET.has(x.outcome?.name)) inc(p, 'shotsOn');
        if (x.outcome?.name === 'Goal') {
          inc(p, 'goals');
          if (pen) inc(p, 'pens');
        }
        if (pen) inc(p, 'penAtt');
        else inc(p, 'npxg', x.statsbomb_xg ?? 0);
        if (x.aerial_won) inc(p, 'aerialWon');
      } else if (t === 'Dribble') {
        inc(p, 'dribbleAtt');
        if (e.dribble?.outcome?.name === 'Complete') {
          inc(p, 'dribbles');
          inc(p, 'duelsWon');
        } else inc(p, 'duelsLost');
      } else if (t === 'Ball Receipt*') {
        if (e.ball_receipt?.outcome === undefined) inc(p, 'touches');
      } else if (t === 'Miscontrol') {
        inc(p, 'miscontrols');
        if (e.miscontrol?.aerial_won) inc(p, 'aerialWon');
      } else if (t === 'Dispossessed') inc(p, 'dispossessed');
      else if (t === 'Duel') {
        const dt = e.duel?.type?.name;
        if (dt === 'Tackle') {
          inc(p, 'tackleAtt');
          if (SUCCESS.has(e.duel?.outcome?.name)) {
            inc(p, 'tackles');
            inc(p, 'duelsWon');
          } else inc(p, 'duelsLost');
        } else if (dt === 'Aerial Lost') inc(p, 'aerialLost');
      } else if (t === 'Interception') {
        if (SUCCESS.has(e.interception?.outcome?.name)) {
          inc(p, 'interceptions');
          inc(p, 'touches');
        }
      } else if (t === 'Block') {
        inc(p, 'blocks');
        inc(p, 'touches');
      } else if (t === 'Clearance') {
        inc(p, 'clearances');
        inc(p, 'touches');
        if (e.clearance?.aerial_won) inc(p, 'aerialWon');
      } else if (t === 'Ball Recovery') {
        if (!e.ball_recovery?.recovery_failure) {
          inc(p, 'recoveries');
          inc(p, 'touches');
        }
      } else if (t === 'Pressure') inc(p, 'pressures');
      else if (t === 'Dribbled Past') {
        inc(p, 'dribbledPast');
        inc(p, 'duelsLost');
      } else if (t === 'Foul Committed') inc(p, 'fouls'); // kartlar kadro dosyasından sayılır
      else if (t === 'Goal Keeper') {
        const gt = e.goalkeeper?.type?.name;
        if (gt === 'Shot Saved' || gt === 'Shot Saved to Post') {
          inc(p, 'shotsFaced');
          inc(p, 'saves');
        } else if (gt === 'Goal Conceded') {
          inc(p, 'shotsFaced');
          inc(p, 'goalsConceded');
        } else if (gt === 'Penalty Saved' || gt === 'Penalty Saved to Post') {
          inc(p, 'shotsFaced');
          inc(p, 'saves');
          inc(p, 'penFaced');
          inc(p, 'penSaved');
        } else if (gt === 'Penalty Conceded') {
          inc(p, 'shotsFaced');
          inc(p, 'goalsConceded');
          inc(p, 'penFaced');
        } else if (gt === 'Collected') inc(p, 'claims');
        else if (gt === 'Punch') inc(p, 'punches');
        else if (gt === 'Keeper Sweeper') inc(p, 'sweeps');
      }
    }
  }
}

// Eşleştirme: oyuncu kimliği başına bir kez (yarışmalar arasında aynı kişi).
const infoById = new Map();
for (const p of players.values()) {
  const prev = infoById.get(p.id) ?? { names: new Set(), country: undefined };
  for (const n of p.info.names) prev.names.add(n);
  prev.country ??= p.info.country;
  infoById.set(p.id, prev);
}
mkdirSync(OUT, { recursive: true });
const match = new Map();
for (const [id, info] of infoById) {
  report.players++;
  const code = COUNTRY[info.country];
  const cands = new Map();
  for (const n of info.names) for (const e of byName.get(norm(n)) ?? []) cands.set(e.key, e);
  if (cands.size === 0) for (const n of info.names) for (const e of byShort.get(shortName(norm(n))) ?? []) cands.set(e.key, e);
  let list = [...cands.values()];
  if (code) list = list.filter((e) => e.nat.length === 0 || e.nat.includes(code));
  else if (list.length > 0) list = list.filter((e) => e.nat.length === 0); // ülke bilinmiyorsa yalnız uyruksuz kayıt
  if (cands.size > 0 && list.length === 0) report.natMismatch++;
  if (list.length === 1) {
    match.set(id, list[0]);
    report.matched++;
  } else if (list.length > 1) report.ambiguous++;
  else report.unmatched++;
}

// İki farklı olay kimliği aynı paket oyuncusuna eşleşirse ikisi de bırakılır (hangisinin doğru olduğu bilinemez).
const owners = new Map();
for (const [id, e] of match) owners.set(e.key, [...(owners.get(e.key) ?? []), id]);
report.collisions = 0;
for (const ids of owners.values()) if (ids.length > 1) for (const id of ids) {
  match.delete(id);
  report.collisions++;
}
// Denetim için eşleşme listesi (çıktı dizinine; adlar içerir, depoya girmez).
writeFileSync(join(OUT, 'matches.json'), JSON.stringify([...match].map(([id, e]) => ({ id, from: [...infoById.get(id).names], to: e.names, key: e.key }))));

const URL = 'https://github.com/statsbomb/open-data';
const COLS = ['player', 'season', 'metric', 'value', 'unit', 'source', 'kind', 'date', 'conf', 'team', 'minutes', 'url', 'sourceName', 'comp', 'level', 'poss', 'pos'];
const lines = ['# tdimport,2', '# Olay verisinden üretildi; dağıtılamaz katman (lisans: ticari olmayan, yeniden dağıtım yok).', COLS.join(',')];
const perKey = new Map();
const seen = new Set();
for (const p of [...players.values()].sort((a, b) => a.id - b.id || (a.ck < b.ck ? -1 : 1))) {
  const e = match.get(p.id);
  if (!e || p.min < 1) continue;
  const meta = COMPS[p.ck];
  // Aynı paket oyuncusu aynı sezon + yarışmada iki kayıt alamaz (ör. aynı yıl iki milli turnuva): ilki kalır.
  const rk = `${e.key}|${meta.season}|${meta.comp}`;
  if (seen.has(rk)) continue;
  seen.add(rk);
  report.competitions[p.ck].matched++;
  const minutes = Math.round(p.min);
  const pos = Object.entries(p.posMin).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0] ?? '';
  const poss = Math.min(80, Math.max(20, Math.round(p.possW / p.min)));
  const m = { ...p.m, apps: p.apps, starts: p.starts };
  if (m.npxg !== undefined) m.npxg = Math.round(m.npxg * 100) / 100;
  const keys = Object.keys(m).filter((k) => m[k] !== undefined).sort();
  for (const k of keys) {
    lines.push([e.key, meta.season, `s.${k}`, m[k], 'total', 'statsbomb-open', 'provider', p.last, 2, '', minutes, URL, 'Açık olay verisi', meta.comp, meta.lvl, poss, pos].join(','));
    report.rows++;
  }
  const s = perKey.get(e.key) ?? { league: e.league, records: 0, metrics: new Set(), minutes: 0 };
  s.records++;
  s.minutes += minutes;
  for (const k of keys) s.metrics.add(k);
  perKey.set(e.key, s);
}
for (const c of Object.values(report.competitions)) c.players = 0;
const byLeague = {};
for (const s of perKey.values()) {
  const l = (byLeague[s.league] ??= { players: 0, records: 0, minutes: 0, metricsSum: 0 });
  l.players++;
  l.records += s.records;
  l.minutes += s.minutes;
  l.metricsSum += s.metrics.size;
}
for (const l of Object.values(byLeague)) l.metricsPerPlayer = Math.round((10 * l.metricsSum) / l.players) / 10;
report.packPlayers = perKey.size;
report.byLeague = byLeague;
mkdirSync(OUT, { recursive: true });
writeFileSync(join(OUT, 'import.csv'), `${lines.join('\n')}\n`);
writeFileSync(join(OUT, 'report.json'), `${JSON.stringify(report, null, 1)}\n`);
console.log(JSON.stringify({ matches: report.matches, sbPlayers: report.players, matched: report.matched, collisions: report.collisions, ambiguous: report.ambiguous, unmatched: report.unmatched, natMismatch: report.natMismatch, packPlayers: report.packPlayers, rows: report.rows }));
