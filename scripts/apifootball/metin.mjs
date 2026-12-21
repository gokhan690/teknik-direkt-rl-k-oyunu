// Metin yardımcıları (yalnız Node, bağımlılıksız, SORGU ATMAZ): API metinlerindeki karakter bozulmalarını onarır,
// CSV'yi Excel uyumlu yazar/okur, kullanıcı elle düzenlediği JSON'u BOM'a takılmadan okur.
//
// Bozulma kaynakları ve burada ele alınanlar:
//   1) HTML varlıkları ("&apos;", "&amp;", "&#x27;", "&ccedil;", çift kodlama "&amp;apos;") → gerçek karakter.
//   2) UTF-8 baytlarının Latin-1/Windows-1252/1254 sanılıp yeniden kodlanması ("Ã§" → ç, "ÅŸ" → ş, "Ä±" → ı, "Ä°" → İ).
//      Yalnız GEÇERLİ UTF-8 dizisine dönüşen ve özgün dizgenin açıkça bozuk olduğu parçalar onarılır (parça başına); belirsiz parça dokunulmaz.
//   3) Unicode NFC (ayrık aksan + harf → tek karakter).
//   4) Excel/PowerShell'in eklediği UTF-8 BOM (JSON ve CSV okurken atılır; CSV yazarken eklenir).

import { existsSync, readFileSync } from 'node:fs';

// --- HTML varlıkları ---

const LATIN1_AD = 'nbsp iexcl cent pound curren yen brvbar sect uml copy ordf laquo not shy reg macr deg plusmn sup2 sup3 acute micro para middot cedil sup1 ordm raquo frac14 frac12 frac34 iquest Agrave Aacute Acirc Atilde Auml Aring AElig Ccedil Egrave Eacute Ecirc Euml Igrave Iacute Icirc Iuml ETH Ntilde Ograve Oacute Ocirc Otilde Ouml times Oslash Ugrave Uacute Ucirc Uuml Yacute THORN szlig agrave aacute acirc atilde auml aring aelig ccedil egrave eacute ecirc euml igrave iacute icirc iuml eth ntilde ograve oacute ocirc otilde ouml divide oslash ugrave uacute ucirc uuml yacute thorn yuml'.split(' ');
const VARLIK = new Map([['amp', '&'], ['lt', '<'], ['gt', '>'], ['quot', '"'], ['apos', "'"], ['Scaron', 'Š'], ['scaron', 'š'], ['Zcaron', 'Ž'], ['zcaron', 'ž'], ['Gbreve', 'Ğ'], ['gbreve', 'ğ'], ['Idot', 'İ'], ['imath', 'ı'], ['Scedil', 'Ş'], ['scedil', 'ş'], ['Cacute', 'Ć'], ['cacute', 'ć'], ['Ccaron', 'Č'], ['ccaron', 'č'], ['Lstrok', 'Ł'], ['lstrok', 'ł'], ['Dstrok', 'Đ'], ['dstrok', 'đ'], ['OElig', 'Œ'], ['oelig', 'œ']]);
LATIN1_AD.forEach((ad, i) => VARLIK.set(ad, String.fromCharCode(160 + i)));

const kodNoktasi = (n) => (Number.isInteger(n) && n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : null);

/** HTML varlıklarını çözer; çift kodlanmış ("&amp;apos;") dizgeyi de (en çok 3 geçiş). Tanınmayan varlık olduğu gibi kalır. */
export function varlikCoz(s) {
  let t = String(s);
  for (let i = 0; i < 3; i++) {
    const yeni = t.replace(/&(?:#(\d{1,7})|#[xX]([0-9a-fA-F]{1,6})|([A-Za-z][A-Za-z0-9]{1,8}));/g, (tam, d, h, ad) => {
      if (d !== undefined) return kodNoktasi(Number(d)) ?? tam;
      if (h !== undefined) return kodNoktasi(parseInt(h, 16)) ?? tam;
      return VARLIK.get(ad) ?? tam;
    });
    if (yeni === t) break;
    t = yeni;
  }
  return t;
}

// --- UTF-8 → Windows-1252 sanılma (mojibake) ---

const CP1252_OZEL = { 0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x0192, 0x84: 0x201e, 0x85: 0x2026, 0x86: 0x2020, 0x87: 0x2021, 0x88: 0x02c6, 0x89: 0x2030, 0x8a: 0x0160, 0x8b: 0x2039, 0x8c: 0x0152, 0x8e: 0x017d, 0x91: 0x2018, 0x92: 0x2019, 0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014, 0x98: 0x02dc, 0x99: 0x2122, 0x9a: 0x0161, 0x9b: 0x203a, 0x9c: 0x0153, 0x9e: 0x017e, 0x9f: 0x0178 };
const KARAKTER_BAYT = new Map(); // karakter → bayt (0x80..0xFF)
for (let b = 0x80; b <= 0xff; b++) KARAKTER_BAYT.set(b >= 0x80 && b <= 0x9f && CP1252_OZEL[b] ? String.fromCharCode(CP1252_OZEL[b]) : String.fromCharCode(b), b);
const DEVAM = `[\\u0080-\\u00BF${Object.values(CP1252_OZEL).map((c) => `\\u${c.toString(16).padStart(4, '0')}`).join('')}]`;
const MOJIBAKE = new RegExp(`[\\u00C2-\\u00DF]${DEVAM}|[\\u00E0-\\u00EF]${DEVAM}{2}|[\\u00F0-\\u00F4]${DEVAM}{3}`, 'g');
const UTF8_KATI = new TextDecoder('utf-8', { fatal: true });

/** Bir bozuk parçayı onarır; geçerli UTF-8'e dönüşmüyorsa null. */
function parcaOnar(p) {
  const baytlar = [];
  for (const c of p) {
    const b = KARAKTER_BAYT.get(c);
    if (b === undefined) return null;
    baytlar.push(b);
  }
  try {
    const sonuc = UTF8_KATI.decode(Uint8Array.from(baytlar));
    return sonuc.includes('\uFFFD') ? null : sonuc;
  } catch {
    return null;
  }
}

/** "Ã§" → "ç", "ÅŸ" → "ş", "Ä±" → "ı", "Ä°" → "İ"… Yalnız geçerli UTF-8'e dönen parçalar; çift bozulma için en çok 2 geçiş. */
export function mojibakeOnar(s) {
  let t = String(s);
  for (let i = 0; i < 2; i++) {
    const yeni = t.replace(MOJIBAKE, (p) => parcaOnar(p) ?? p);
    if (yeni === t) break;
    t = yeni;
  }
  return t;
}

// eslint-disable-next-line no-control-regex
const DENETIM = /[\u0000-\u001F\u007F-\u009F\u00AD\u200B-\u200F\u2028-\u202E\u2060-\u206F\uFEFF]/g;

/**
 * Görünen ad metni: varlık çöz → mojibake onar → denetim/yön karakterlerini sil → boşlukları tekilleştir → NFC.
 * Kırpma YOK. Metin değilse null. Yerine konmuş bozuk karakter (U+FFFD) içeriyorsa onarılamaz sayılıp null döner.
 */
export function adTemizle(deger) {
  if (typeof deger !== 'string') return null;
  const t = mojibakeOnar(varlikCoz(deger)).replace(/\u00A0/g, ' ').replace(DENETIM, ' ').replace(/\s+/g, ' ').trim().normalize('NFC');
  if (t === '' || t.includes('\uFFFD')) return null;
  return t;
}

// --- BOM'a dayanıklı okuma ---

export const bomAt = (m) => (typeof m === 'string' && m.charCodeAt(0) === 0xfeff ? m.slice(1) : m);

/** JSON'u BOM'u atarak okur (PowerShell `Set-Content -Encoding UTF8` BOM ekler). Dosya yoksa/bozuksa `varsayilan`. */
export function jsonOkuBom(yol, varsayilan = null) {
  if (!existsSync(yol)) return varsayilan;
  try {
    return JSON.parse(bomAt(readFileSync(yol, 'utf8')));
  } catch {
    return varsayilan;
  }
}

// --- CSV (Excel: UTF-8 BOM + ayırıcı) ---

/** Excel'in Türkçe/Avrupa ayarlarında sütunlara bölmesi için varsayılan ayırıcı `;`. */
export const CSV_AYIRAC = ';';

export const csvHucre = (v, ayirac = CSV_AYIRAC) => {
  const s = v === null || v === undefined ? '' : String(v);
  return s.includes('"') || s.includes('\n') || s.includes('\r') || s.includes(ayirac) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** Satırlar (dizi dizisi) → BOM'lu, ayırıcılı, CRLF'li Excel CSV metni. */
export function csvYaz(satirlar, ayirac = CSV_AYIRAC) {
  return `\uFEFF${satirlar.map((r) => r.map((h) => csvHucre(h, ayirac)).join(ayirac)).join('\r\n')}\r\n`;
}

/**
 * CSV okur: BOM atılır, `sep=;` satırı atlanır, ayırıcı (; , veya sekme) başlık satırından otomatik bulunur. Tırnaklı alanlarda satır sonu ve çift tırnak desteklenir.
 * @returns { baslik: string[], satirlar: string[][], ayirac }
 */
export function csvOku(metin) {
  let m = bomAt(String(metin));
  const sep = /^sep=(.)\r?\n/i.exec(m);
  if (sep) m = m.slice(sep[0].length);
  const ilk = m.split(/\r?\n/, 1)[0] ?? '';
  const say = (c) => ilk.split(c).length - 1;
  const ayirac = [';', '\t', ','].map((c) => [c, say(c)]).sort((a, b) => b[1] - a[1])[0][1] > 0 ? [';', '\t', ','].map((c) => [c, say(c)]).sort((a, b) => b[1] - a[1])[0][0] : ',';
  const satirlar = [];
  let s = [];
  let h = '';
  let tirnak = false;
  const bitir = () => { s.push(h); h = ''; if (s.some((x) => x !== '')) satirlar.push(s); s = []; };
  for (let i = 0; i < m.length; i++) {
    const c = m[i];
    if (tirnak) {
      if (c === '"' && m[i + 1] === '"') { h += '"'; i++; } else if (c === '"') tirnak = false; else h += c;
    } else if (c === '"') tirnak = true;
    else if (c === ayirac) { s.push(h); h = ''; } else if (c === '\n' || c === '\r') {
      if (c === '\r' && m[i + 1] === '\n') i++;
      bitir();
    } else h += c;
  }
  if (h !== '' || s.length) bitir();
  const [baslik = [], ...govde] = satirlar;
  return { baslik: baslik.map((x) => x.trim()), satirlar: govde, ayirac };
}
