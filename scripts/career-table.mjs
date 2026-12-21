/**
 * Ansiklopedi kariyer tablosu ayrıştırıcısı (V4.1 V1b). Saf işlevler: vikimetin alır, kulüp kariyer tablosunu
 * (sezon × kulüp × yarışma: maç ve gol) çıkarır ve toplam satırlarıyla doğrular. Ağa çıkmaz, dosya okumaz, ad içermez.
 * Komut satırı girişi `scripts/career-import.mjs`; testleri `tests/veri/kariyer/kariyer.test.ts` (sentetik metin).
 *
 * Desteklenen biçim: başlığı iki satırlı (üstte yarışma grupları, altta "Division / Apps / Goals" gibi alt başlıklar) ya
 * da tek satırlı kulüp tablosu; `rowspan`/`colspan` açılır. Milli takım tabloları (başlıkta kulüp sütunu yok ya da
 * milli takım/yıl düzeni) alınmaz. Tanınmayan sütun düzeninde tablo bırakılır ve nedeni sayılır; tahmin edilmez.
 *
 * Doğrulama (bir tablo ya bütünüyle kabul edilir ya bırakılır):
 *  - satır: yarışmaların toplamı satırın "toplam" sütununa eşit olmalı (sütun varsa);
 *  - kulüp: kulüp toplam satırı, o kulübün sezon satırlarının toplamına eşit olmalı;
 *  - kariyer: kariyer toplam satırı, bütün sezon satırlarının toplamına eşit olmalı.
 * Sayısı okunamayan hücre (ör. "?") toplamı doğrulanamaz kılar: tablo `unknownCell` nedeniyle bırakılır.
 * Kabul edilen tablonun güveni: kariyer toplamı tuttuysa 3, yalnız kulüp/satır toplamları tuttuysa 2, hiçbir toplam
 * yoksa (doğrulanamadı) 1.
 */

/** Yarışma grupları (sabit sıra). */
export const GROUPS = ['league', 'cup', 'leaguecup', 'continental', 'other', 'total'];

// --- metin temizliği -------------------------------------------------------------------------------------------------

/** Yorum ve dipnot (ref) etiketlerini siler. */
export function stripRefs(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '');
}

/** Şablonları ({{…}}, iç içe) siler. */
export function stripTemplates(text) {
  let out = '';
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.startsWith('{{', i)) {
      depth++;
      i++;
      continue;
    }
    if (depth > 0 && text.startsWith('}}', i)) {
      depth--;
      i++;
      continue;
    }
    if (depth === 0) out += text[i];
  }
  return out;
}

/** İlk bağlantının hedefi (`[[hedef|görünen]]` → hedef); yoksa null. */
export function linkTarget(text) {
  const m = /\[\[([^\]|]+)(?:\|[^\]]*)?\]\]/.exec(text);
  return m ? m[1].trim() : null;
}

/** Görünen düz metin: şablon, bağlantı, biçim ve HTML etiketleri çıkar. */
export function plainText(text) {
  return stripTemplates(stripRefs(text))
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;|&#160;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Sayı hücresi: tam sayı, `dash` (oynanmadı / yok = 0) ya da `unknown`. */
export function cellNumber(text) {
  const t = plainText(text).replace(/[*†‡§]+$/u, '').replace(/^\|\s*/, '').trim();
  if (/^\d{1,4}$/.test(t)) return { n: Number(t), kind: 'num' };
  // "1+1": aynı grupta iki yarışma (ör. ulusal kupa + lig kupası) tek hücrede.
  if (/^\d{1,4}(?:\s*\+\s*\d{1,4})+$/.test(t)) return { n: t.split('+').reduce((x, v) => x + Number(v), 0), kind: 'num' };
  if (t === '' || /^[—–\-−]+$/u.test(t) || /^n\/?a$/i.test(t)) return { n: 0, kind: 'dash' };
  return { n: 0, kind: 'unknown' };
}

/** Ay kısaltmaları (ilk üç harf; en, it, es, fr, de, pt, nl, tr): ocak–haziran ve temmuz–aralık. */
const FIRST_HALF = new Set(['jan', 'gen', 'ene', 'oca', 'feb', 'fév', 'fev', 'şub', 'sub', 'mar', 'mär', 'apr', 'avr', 'abr', 'nis', 'may', 'mag', 'mai', 'mei', 'jun', 'giu', 'haz']);
const SECOND_HALF = new Set(['jul', 'lug', 'tem', 'aug', 'ago', 'aoû', 'ağu', 'sep', 'set', 'eyl', 'oct', 'ott', 'out', 'okt', 'eki', 'nov', 'kas', 'dec', 'dic', 'déc', 'dez', 'ara']);

/** Sezon metni → başladığı yıl ("2023–24" → 2023, "2024" → 2024); değilse null. */
export function seasonStart(text) {
  const t = plainText(text).replace(/^\|\s*/, '');
  // Ay ile başlayan yarım sezon ("gen.-giu. 2017", "ago. 2016"): yılın ilk yarısındaki ay önceki sezona aittir.
  const month = /^([a-zçğıöşüéèûâäôë]{3,5})\.?[^\d]*?(\d{4})/iu.exec(t);
  if (month) {
    const word = month[1].toLocaleLowerCase('tr');
    const m = word.startsWith('juin') ? 'jun' : word.startsWith('juil') ? 'jul' : word.slice(0, 3);
    const year = Number(month[2]);
    if (FIRST_HALF.has(m)) return year - 1;
    if (SECOND_HALF.has(m)) return year;
    return null;
  }
  const two = /^(\d{4})\s*[–\-/−]\s*(\d{2}|\d{4})\b/u.exec(t);
  if (two) {
    const a = Number(two[1]);
    const b = Number(two[2].length === 2 ? `${two[1].slice(0, 2)}${two[2]}` : two[2]);
    // "1999–00": yüzyıl dönümü.
    const bb = b < a ? b + 100 : b;
    return bb === a + 1 ? a : null;
  }
  // "2025-gen. 2026": sezonun başından devre arasına kadar.
  const toMonth = /^(\d{4})\s*[–\-−]\s*\p{L}/u.exec(t);
  if (toMonth) return Number(toMonth[1]);
  const one = /^(\d{4})(?:\s|$|\[|\()/.exec(t);
  return one ? Number(one[1]) : null;
}

// --- tablo okuma -----------------------------------------------------------------------------------------------------

/** Köşeli/kıvırcık parantez derinliğini gözeterek ayırıcıya göre böler. */
function splitTop(s, sep) {
  const out = [];
  let depthL = 0;
  let depthT = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s.startsWith('[[', i)) { depthL++; i++; continue; }
    if (s.startsWith(']]', i) && depthL > 0) { depthL--; i++; continue; }
    if (s.startsWith('{{', i)) { depthT++; i++; continue; }
    if (s.startsWith('}}', i) && depthT > 0) { depthT--; i++; continue; }
    if (depthL === 0 && depthT === 0 && s.startsWith(sep, i)) {
      out.push(s.slice(start, i));
      start = i + sep.length;
      i += sep.length - 1;
    }
  }
  out.push(s.slice(start));
  return out;
}

/** Hücre: "öznitelik | içerik" ayrımı ve rowspan/colspan. */
function makeCell(raw, header) {
  const parts = splitTop(raw, '|');
  let attrs = '';
  let content = raw;
  if (parts.length > 1 && (parts[0].trim() === '' || /^\s*(?:[a-z-]+\s*=\s*("[^"]*"|'[^']*'|[^\s|]+)\s*)+$/i.test(parts[0]))) {
    attrs = parts[0];
    content = parts.slice(1).join('|');
  }
  const num = (name) => {
    const m = new RegExp(`${name}\\s*=\\s*["']?(\\d+)`, 'i').exec(attrs);
    return m ? Math.max(1, Math.min(50, Number(m[1]))) : 1;
  };
  return { raw: content.trim(), header, rowspan: num('rowspan'), colspan: num('colspan') };
}

/**
 * Vikimetindeki bütün `{| … |}` tablolarını satır/hücre listesi olarak döndürür (iç içe tablo dış tablonun hücresine
 * girmez, ayrı tablo olarak okunur). Her tablo: { caption, rows: [[{raw, header, rowspan, colspan}]], start }.
 */
export function readTables(wikitext) {
  const text = stripRefs(wikitext);
  const lines = text.split('\n');
  const tables = [];
  const stack = [];
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li].trim();
    if (line.startsWith('{|')) {
      stack.push({ caption: '', rows: [], cur: null, start: li, last: null });
      continue;
    }
    const t = stack[stack.length - 1];
    if (!t) continue;
    if (line.startsWith('|}')) {
      if (t.cur && t.cur.length) t.rows.push(t.cur);
      stack.pop();
      tables.push({ caption: t.caption, rows: t.rows, start: t.start });
      continue;
    }
    if (line.startsWith('|+')) {
      t.caption = plainText(line.slice(2));
      continue;
    }
    if (line.startsWith('|-')) {
      if (t.cur && t.cur.length) t.rows.push(t.cur);
      t.cur = [];
      continue;
    }
    if (line.startsWith('!') || line.startsWith('|')) {
      const header = line.startsWith('!');
      const body = line.slice(1);
      const pieces = header ? splitTop(body, '||').flatMap((p) => splitTop(p, '!!')) : splitTop(body, '||');
      t.cur ??= [];
      for (const p of pieces) t.cur.push(makeCell(p, header));
      t.last = t.cur[t.cur.length - 1];
      continue;
    }
    // Devam satırı: önceki hücreye eklenir.
    if (t.cur && t.cur.length) t.cur[t.cur.length - 1].raw += `\n${line}`;
  }
  return tables;
}

/** rowspan/colspan açılmış ızgara: her satır aynı uzunlukta; her hücre {raw, header, origin} (origin: kaynak hücre). */
export function toGrid(rows) {
  const grid = [];
  const pending = []; // sütun → { cell, left }
  for (const row of rows) {
    const out = [];
    let col = 0;
    const fill = () => {
      while (pending[col] && pending[col].left > 0) {
        out[col] = pending[col].cell;
        pending[col].left--;
        col++;
      }
    };
    fill();
    for (const cell of row) {
      fill();
      for (let k = 0; k < cell.colspan; k++) {
        out[col + k] = cell;
        if (cell.rowspan > 1) pending[col + k] = { cell, left: cell.rowspan - 1 };
        else pending[col + k] = undefined;
      }
      col += cell.colspan;
    }
    fill();
    grid.push(out);
  }
  const width = grid.reduce((w, r) => Math.max(w, r.length), 0);
  return grid.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? null));
}

// --- sütun ve satır sınıflaması --------------------------------------------------------------------------------------

/**
 * Başlık sözlüğü (dil başına). Değerler yalnız genel futbol terimleridir (yarışma, sezon, maç, gol); kişi ya da kulüp
 * adı yoktur. Yarışma adlarının ayırt edici parçaları (ör. lig kupası) genel terimlerle tanınır.
 */
const WORDS = {
  club: /^(club|team|verein|squadra|club ?\/ ?squadra|equipo|clube|kulüp|takım|club(e)?|ploeg)$/i,
  season: /^(season|saison|stagione|temporada|sezon|seizoen|época|ano)$/i,
  division: /^(division|div\.?|league|liga|lig|ligue|level|tier|campionato|championnat|competizione|competición|comp\.?|competição|divisione|divisão|klasse|competitie)$/i,
  apps: /^(apps?|appearances|matches|pld|games|spiele|einsätze|pres\.?|presenze|pj|partidos|jogos|j|mj|matchs|wed\.?|wedstrijden|maç|m)$/i,
  goals: /^(goals?|gls|tore|reti|gol(es|s)?|g|buts|b|doelpunten|dp|dlp\.?|gol)$/i,
  national: /national team|nationalmannschaft|nazionale|selección|équipe nationale|seleção|milli takım|nationaal elftal|national side/i,
  total: /^(total|totals|totale|gesamt|insgesamt|totaal|toplam|totaux)\b/i,
  career: /career|karriere|carriera|carrera|carrière|carreira|kariyer|loopbaan|gesamt|totale carriera|total general/i,
  other: /other|state|regional|estadual|global|club world|super ?cup|supercopa|supercoppa|superpokal|supercoupe|supertaça|süper kupa|shield|trophée des champions|play-?offs?|altri|altre|otros|outros|andere|autres|diğer/i,
  leaguecup: /league cup|efl cup|football league cup|coupe de la ligue|taça da liga|ligapokal|ligakupa|cupa ligii|toto cup|copa de la liga|lig kupası|league trophy/i,
  continental: /cont\w{0,3}nental|europe|champions ?league|european|uefa|champions league|europa|conference league|libertadores|sudamericana|concacaf|\bcaf\b|\bafc\b|internationa|internazional|internacional|coppe europee|copas europeas|europapokal|coupes d'europe|europese|avrupa|kıta/i,
  cup: /cup|pokal|coupe|coppa|coppe|copa|beker|taça|kupa|nationale|national/i,
  league: /league|liga|ligue|campionato|championnat|competitie|competición|competição|lig\b|division|eredivisie|bundesliga|competizione nazionale/i,
};

function groupOf(text) {
  const t = text.trim();
  if (WORDS.total.test(t)) return 'total';
  if (WORDS.other.test(t)) return 'other';
  if (WORDS.leaguecup.test(t)) return 'leaguecup';
  if (WORDS.continental.test(t)) return 'continental';
  if (WORDS.cup.test(t)) return 'cup';
  if (WORDS.league.test(t)) return 'league';
  return null;
}

/**
 * Sütun düzeni. Başlık satırları (yalnız başlık hücresi taşıyan baştaki satırlar) okunur; her sütunun üst metni grubu,
 * alt metni alanı (maç / gol / lig) verir. Döndürür: { club, season, division, cols: { grup: { apps: [sütun], goals: [sütun] } } }
 * ya da { error }. Lig ve toplam dışındaki grupların birden çok sütunu olabilir (ör. bölgesel lig + süper kupa → "diğer");
 * okunurken toplanır.
 */
export function columnLayout(grid) {
  let h = 0;
  while (h < grid.length && grid[h].every((c) => c === null || c.header)) h++;
  if (h === 0) return { error: 'noHeader' };
  const head = grid.slice(0, h);
  const width = grid[0].length;
  const top = (c) => (head[0][c] ? plainText(head[0][c].raw) : '');
  const sub = (c) => (head[h - 1][c] ? plainText(head[h - 1][c].raw) : '');
  if (head.some((r) => r.some((c) => c && WORDS.national.test(plainText(c.raw))))) return { error: 'national' };
  const out = { club: -1, season: -1, division: -1, cols: {} };
  let pairs = 0;
  for (let c = 0; c < width; c++) {
    const t = top(c);
    const s = sub(c);
    if (out.club < 0 && WORDS.club.test(t)) { out.club = c; continue; }
    if (out.season < 0 && WORDS.season.test(t)) { out.season = c; continue; }
    const field = WORDS.apps.test(s) ? 'apps' : WORDS.goals.test(s) ? 'goals' : null;
    if (field === null) {
      if (out.division < 0 && h > 1 && WORDS.division.test(s) && groupOf(t) === 'league') out.division = c;
      else if (out.division < 0 && h === 1 && WORDS.division.test(t)) out.division = c;
      continue;
    }
    let group = h > 1 ? groupOf(t) : null;
    if (h === 1) {
      // Tek satır başlık: ilk maç/gol çifti lig, varsa son çift toplam.
      group = pairs === 0 ? 'league' : null;
    }
    if (group === null) return { error: 'unknownGroup' };
    out.cols[group] ??= { apps: [], goals: [] };
    // Lig ve toplam tek olmalıdır; ikinci lig/toplam sütunu düzenin tanınmadığını gösterir.
    if ((group === 'league' || group === 'total') && out.cols[group][field].length > 0) return { error: 'duplicateGroup' };
    out.cols[group][field].push(c);
    if (field === 'goals') pairs++;
  }
  if (out.club < 0 || out.season < 0) return { error: 'noClubSeason' };
  if (!out.cols.league || out.cols.league.apps.length === 0) return { error: 'noLeague' };
  for (const g of Object.keys(out.cols)) {
    const f = out.cols[g];
    if (f.apps.length === 0 || (f.goals.length > 0 && f.goals.length !== f.apps.length)) return { error: 'unknownGroup' };
  }
  out.headerRows = h;
  return out;
}

/** Bir satırdaki yarışma sayıları: { grup: { apps, goals } } ve okunamayan hücre var mı. */
function readNumbers(row, layout) {
  const nums = {};
  let unknown = false;
  const read = (c) => (c !== undefined && row[c] ? cellNumber(row[c].raw) : { n: 0, kind: 'dash' });
  for (const [g, f] of Object.entries(layout.cols)) {
    const v = { apps: 0, goals: 0, played: false };
    for (const c of f.apps) {
      const a = read(c);
      if (a.kind === 'unknown') unknown = true;
      v.apps += a.n;
      if (a.kind === 'num') v.played = true;
    }
    for (const c of f.goals) {
      const gl = read(c);
      if (gl.kind === 'unknown') unknown = true;
      v.goals += gl.n;
    }
    nums[g] = v;
  }
  return { nums, unknown };
}

const sumInto = (acc, nums) => {
  for (const [g, v] of Object.entries(nums)) {
    acc[g] ??= { apps: 0, goals: 0 };
    acc[g].apps += v.apps;
    acc[g].goals += v.goals;
  }
};

/** Kariyer toplamı satırı: "kariyer" sözcüğü + toplam sözcüğü. */
const CAREER_TOTAL = /total|gesamt|totale|toplam|totaal|insgesamt|general/i;

/** Düz metni boş hücrenin (kulüp şablonu) etiketi: son şablonun adı ve ilk değişkeni. */
export function templateLabel(raw) {
  const all = [...raw.matchAll(/\{\{([^{}|]+)((?:\|[^{}|]*)?)/g)];
  if (all.length === 0) return '';
  const m = all[all.length - 1];
  return `${m[1].trim()}${m[2] ? ` ${m[2].slice(1).trim()}` : ''}`.trim();
}

/** Kulüp adının karşılaştırma anahtarı: küçük harf, parantez ve ok işaretleri olmadan ("(loan)", "→"). */
export function clubKey(text) {
  return text.toLocaleLowerCase('tr').replace(/\([^)]*\)/g, '').replace(/[→←*]/g, '').replace(/\s+/g, ' ').trim();
}

function equalSums(a, b, groups) {
  for (const g of groups) {
    const x = a[g] ?? { apps: 0, goals: 0 };
    const y = b[g] ?? { apps: 0, goals: 0 };
    if (x.apps !== y.apps || x.goals !== y.goals) return false;
  }
  return true;
}

/**
 * Kulüp kariyer tablosunu ayrıştırır ve doğrular. Döndürür:
 *   { ok: true, conf, seasons: [{ season, club, clubLink, division, divisionLink, comps }], checks }
 *   ya da { ok: false, reason }.
 * `comps`: { league: { apps, goals }, cup…, total } — yalnız tabloda bulunan gruplar; "—" 0 sayılır, `played` hücrede sayı
 * olup olmadığını söyler.
 */
export function parseCareerTable(table) {
  const grid = toGrid(table.rows);
  if (grid.length < 2) return { ok: false, reason: 'empty' };
  const layout = columnLayout(grid);
  if (layout.error) return { ok: false, reason: layout.error };
  const groups = Object.keys(layout.cols).filter((g) => g !== 'total');
  const allGroups = Object.keys(layout.cols);
  const hasTotal = layout.cols.total !== undefined;
  const seasons = [];
  let career = null;
  let clubTotals = 0;
  let rowChecks = 0;
  // Kulüp toplamı, bir önceki toplam satırından bu yana gelen sezonları (aynı kulübün adını taşıyanları) toplar.
  let segStart = 0;
  let clubId = -1;
  let lastClubCell = null;
  for (let r = layout.headerRows; r < grid.length; r++) {
    const row = grid[r];
    const clubCell = row[layout.club];
    const seasonCell = row[layout.season];
    const clubText = clubCell ? plainText(clubCell.raw) : '';
    const seasonText = seasonCell ? plainText(seasonCell.raw) : '';
    const labels = [clubText, seasonText, layout.division >= 0 && row[layout.division] ? plainText(row[layout.division].raw) : ''];
    if (labels.some((x) => WORDS.career.test(x) && CAREER_TOTAL.test(x))) {
      const { nums, unknown } = readNumbers(row, layout);
      if (unknown) return { ok: false, reason: 'unknownCell' };
      career = nums;
      continue;
    }
    const totalLabel = WORDS.total.test(seasonText) ? seasonText : WORDS.total.test(clubText) ? clubText : null;
    if (totalLabel !== null) {
      const { nums, unknown } = readNumbers(row, layout);
      if (unknown) return { ok: false, reason: 'unknownCell' };
      // Toplamın kulübü: rowspan'li kulüp hücresi ya da "Toplam <kulüp>" metni; yoksa bölümün bütün sezonları.
      const named = clubCell && clubCell !== seasonCell && !WORDS.total.test(clubText) ? clubText : totalLabel.replace(WORDS.total, '');
      // Aday alt kümeler (biri tutmalı): bölümün bütün sezonları, adı toplamdakiyle aynı olanlar, son kulüp hücresinin
      // (rowspan) satırları. Değer tahmin edilmez; toplam, tablonun kendi gruplamasından birine eşit olmalıdır.
      const seg = seasons.slice(segStart);
      const key = clubKey(named);
      const last = seg.length > 0 ? seg[seg.length - 1].clubId : -1;
      const subsets = [seg, key === '' ? [] : seg.filter((x) => clubKey(x.club) === key), seg.filter((x) => x.clubId === last)];
      let matched = null;
      for (const sub of subsets) {
        if (sub.length === 0) continue;
        const acc = {};
        for (const x of sub) sumInto(acc, x.comps);
        if (equalSums(acc, nums, allGroups)) {
          matched = sub;
          break;
        }
      }
      if (matched === null) {
        const acc = {};
        for (const x of seg) sumInto(acc, x.comps);
        return { ok: false, reason: 'clubMismatch', detail: { parsed: acc, table: nums } };
      }
      clubTotals++;
      segStart = seasons.length;
      continue;
    }
    const season = seasonStart(seasonCell ? seasonCell.raw : '');
    if (season === null) continue;
    const { nums, unknown } = readNumbers(row, layout);
    if (unknown) return { ok: false, reason: 'unknownCell' };
    if (hasTotal) {
      const parts = {};
      sumInto(parts, Object.fromEntries(groups.map((g) => [g, nums[g]])));
      const all = Object.values(parts).reduce((x, v) => ({ apps: x.apps + v.apps, goals: x.goals + v.goals }), { apps: 0, goals: 0 });
      if (all.apps !== nums.total.apps || all.goals !== nums.total.goals) return { ok: false, reason: 'rowMismatch' };
      rowChecks++;
    }
    const divCell = layout.division >= 0 ? row[layout.division] : null;
    if (clubCell !== lastClubCell) {
      clubId++;
      lastClubCell = clubCell;
    }
    seasons.push({
      season, clubId, club: clubText || templateLabel(clubCell ? clubCell.raw : ''), clubLink: clubCell ? linkTarget(clubCell.raw) : null,
      division: divCell ? plainText(divCell.raw) : null, divisionLink: divCell ? linkTarget(divCell.raw) : null, comps: nums,
    });
  }
  if (seasons.length === 0) return { ok: false, reason: 'noSeasons' };
  if (career) {
    const acc = {};
    for (const x of seasons) sumInto(acc, x.comps);
    if (!equalSums(acc, career, allGroups)) return { ok: false, reason: 'careerMismatch', detail: { parsed: acc, table: career } };
  }
  const conf = career ? 3 : clubTotals > 0 || rowChecks > 0 ? 2 : 1;
  return { ok: true, conf, seasons, checks: { career: career !== null, clubTotals, rows: rowChecks } };
}

/** Tablo kulüp kariyer tablosu mu (milli takım ve başka tablolar değil)? Başlıkta kulüp + sezon sütunu ve maç sütunu. */
export function isClubTable(table) {
  if (WORDS.national.test(table.caption)) return false;
  const head = table.rows.slice(0, 3).flat().filter((c) => c.header).map((c) => plainText(c.raw));
  return head.some((x) => WORDS.club.test(x)) && head.some((x) => WORDS.season.test(x)) && head.some((x) => WORDS.apps.test(x));
}

/**
 * Maddenin kulüp kariyer tablosu. Birden çok aday varsa ilk doğrulanan alınır; hiçbiri doğrulanmazsa ilk adayın bırakılma
 * nedeni döner. Döndürür: { ok, conf, seasons, checks } | { ok: false, reason } ("noTable": aday yok).
 */
export function careerFromWikitext(wikitext) {
  const candidates = readTables(wikitext).filter(isClubTable);
  if (candidates.length === 0) return { ok: false, reason: 'noTable' };
  let first = null;
  for (const t of candidates) {
    const res = parseCareerTable(t);
    if (res.ok) return res;
    first ??= res;
  }
  return first;
}
