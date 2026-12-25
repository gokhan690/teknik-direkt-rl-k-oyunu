// Oyuna GÖMÜLEN gerçek veri (kullanıcı kararı, 22 Aralık 2026): `src/worker/veri/isimler.json` + `src/worker/veri/guncel-kadro.json`.
//   node scripts/beta/gomulu-veri.mjs <veri-yerel klasörü> [çıktı klasörü]
// Girdi yerel dosyalardır (isim paketi + güncel kadro katmanı). Çıktı yalnız oyunun OKUDUĞU alanları taşır: isimler, kulüp üyeliği, uygulanan özellik değerleri ve
// (yalnız 23 yaş ve altında PA kararına giren) `sure`; pakette tam doğum tarihi olmayan oyuncunun doğum tarihi (`dogum`; sonradan bulunan ve yalnız yaşı düzelten `dogumEk`); oyuncunun güncel piyasa değeri ve günü (`deger`); güncel değeri bulunamayanın eski değeri (`eski`); sürmekte olan sezondaki lig maçı (`mac`); paketteki mevkisi yanlış oyuncunun mevkileri (`mevki`); kadro tablosunun günü (`gun`), sözleşmenin (`sozlesme`) ve kiralığın (`kira`: [sahibi | null, yıl]) biteceği yıl, ayak ve boy (`beden`), tek tek incelenmiş oyuncunun hedef gücü (`guc`; bölümün varlığı motorun düzey adımını açar); varsa kullanıcının editör kulüp ayarının oyuncu artışları (`kulupAyari`). Ham API yanıtı, anahtar,
// takım/oyuncu API kimliği, aralık/güven/köken, dakika özeti ve ayarın hedef/özet alanları ALINMAZ.
// Çıktı klasöründeki isim paketi, doğum tarihleri ve piyasa değerleri SİLİNMEZ: girdide olmayanlar (ör. `ad-tamamla.mjs` ile kaynaktan tamamlananlar) korunur,
// çakışmada mevcut kalır (piyasa değerinde tarihi yeni olan, öteki yeni bölümlerde girdi kalır).
// Sorgu göndermez. Aynı girdi → aynı bayt (anahtarlar sıralı).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sirali = (o) => Object.keys(o).sort();
const TARIH = /^\d{4}-\d{2}-\d{2}$/;
const MEVKILER = ['GK', 'DL', 'DC', 'DR', 'WBL', 'WBR', 'DM', 'ML', 'MC', 'MR', 'AML', 'AMC', 'AMR', 'ST'];
/** Mevki satırı: ana mevki + en çok iki yan mevki, tekrarsız; kaleci tek başına (motorun `parsePlaces` kuralı). */
const mevkiMi = (v) => {
  const l = typeof v === 'string' ? v.split(' ') : [];
  return l.length > 0 && l.length <= 3 && new Set(l).size === l.length && l.every((x) => MEVKILER.includes(x)) && (l.length === 1 || !l.includes('GK'));
};
const metin = (v) => typeof v === 'string' && v.trim() !== '';
const yilMi = (v) => Number.isInteger(v) && v > 2000 && v < 2100;
/** Kiralık satırı: [sahibinin kulüp özeti | null, bitiş yılı]. Beden satırı: ayak ("R", "L", "B") ve/veya boy (cm). */
const kiraMi = (v) => Array.isArray(v) && v.length === 2 && (v[0] === null || /^k[0-9a-f]{16}$/.test(String(v[0]))) && yilMi(v[1]);
const bedenMi = (v) => metin(v) && /^([RLB])?(\d{3})?$/.test(v);

/** Kaynaktaki kupa adlarının bir kısmı ad değil tür: "Cup", "Super Cup". Alınmazsa oyun hangi ülkenin kupası olduğunu söyleyen kendi adını gösterir. */
const TUR_ADI = /^((super|league) )?cup$/i;

/** İsim paketi: yalnız şemadaki alanlar. */
export function isimleriSec(p) {
  if (p?.tur !== 'isim-paketi' || p.surum !== 1 || p.kimlikKipi !== 'sha256-16') throw new Error('İsim paketi geçersiz.');
  const bolum = (ad, alanlar) => {
    const out = {};
    for (const k of sirali(p[ad] ?? {})) {
      if (ad === 'kupalar' && TUR_ADI.test(String(p[ad][k]?.ad ?? '').trim())) continue;
      const r = {};
      for (const a of alanlar) if (metin(p[ad][k]?.[a])) r[a] = p[ad][k][a];
      out[k] = r;
    }
    return out;
  };
  return {
    surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: String(p.uretim ?? ''),
    oyuncular: bolum('oyuncular', ['ad', 'soyad', 'tam']), kulupler: bolum('kulupler', ['ad', 'kisa', 'kod', 'stadyum']),
    hocalar: bolum('hocalar', ['ad', 'soyad', 'tam']), ligler: bolum('ligler', ['ad', 'kisa']), kupalar: bolum('kupalar', ['ad']),
  };
}

/** Güncel kadro katmanı: üyelik + uygulanan özellikler. `gencMi(anahtar)`: `sure` yalnız bu oyuncularda kalır (24+ yaşta motor okumaz). */
export function katmaniSec(k, gencMi) {
  if (k?.tur !== 'kalibrasyon-katmani' || k.surum !== 1 || k.kip !== 'guncel-2026-27' || k.kimlikKipi !== 'sha256-16') throw new Error('Güncel kadro katmanı geçersiz.');
  const kadro = {};
  for (const id of sirali(k.kadro ?? {})) kadro[id] = { kulup: k.kadro[id]?.kulup ?? null };
  const oyuncular = {};
  for (const id of sirali(k.oyuncular ?? {})) {
    const oz = {};
    for (const a of sirali(k.oyuncular[id]?.ozellikler ?? {})) {
      const v = k.oyuncular[id].ozellikler[a];
      if (v?.uygulanir !== true || !Number.isFinite(v.deger)) continue;
      oz[a] = { uygulanir: true, deger: Math.round(v.olcek === '1-20' ? v.deger * 10 : v.deger) };
    }
    if (Object.keys(oz).length === 0) continue;
    const sure = k.oyuncular[id].sure;
    oyuncular[id] = { ozellikler: oz, ...(Array.isArray(sure) && gencMi(id) ? { sure } : {}) };
  }
  const dogum = {};
  for (const id of sirali(k.dogum ?? {})) if (TARIH.test(String(k.dogum[id]))) dogum[id] = k.dogum[id];
  const dogumEk = {};
  // İlk bölümde de olan oyuncunun ek tarihi yalnız farklıysa kalır (yaşı o düzeltir, potansiyel ilk tarihten gelir).
  for (const id of sirali(k.dogumEk ?? {})) if (TARIH.test(String(k.dogumEk[id])) && dogum[id] !== k.dogumEk[id]) dogumEk[id] = k.dogumEk[id];
  const degerler = (bolum) => {
    const out = {};
    for (const id of sirali(bolum ?? {})) {
      const v = bolum[id];
      if (Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && v[0] > 0 && TARIH.test(String(v[1]))) out[id] = [v[0], v[1]];
    }
    return out;
  };
  const deger = degerler(k.deger);
  // Güncel değeri olan oyuncunun eski değeri taşınmaz.
  const eski = Object.fromEntries(Object.entries(degerler(k.eski)).filter(([id]) => deger[id] === undefined));
  const suz = (bolum, gecerli) => Object.fromEntries(sirali(bolum ?? {}).filter((id) => gecerli(bolum[id])).map((id) => [id, bolum[id]]));
  const mac = suz(k.mac, (v) => Number.isInteger(v) && v >= 0);
  const mevki = suz(k.mevki, mevkiMi);
  const sozlesme = suz(k.sozlesme, yilMi);
  const kira = suz(k.kira, kiraMi);
  const beden = suz(k.beden, bedenMi);
  const guc = suz(k.guc, (v) => Number.isInteger(v) && v >= 1 && v <= 200);
  const varsa = (ad, bolum) => (Object.keys(bolum).length > 0 ? { [ad]: bolum } : {});
  const ayar = ayariSec(k.kulupAyari, k.baslangicYili);
  return { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: k.baslangicYili, kip: k.kip, ...(TARIH.test(String(k.gun)) ? { gun: k.gun } : {}), kadro, oyuncular, ...varsa('dogum', dogum), ...varsa('dogumEk', dogumEk), ...varsa('deger', deger), ...varsa('eski', eski), ...varsa('mac', mac), ...varsa('mevki', mevki), ...varsa('sozlesme', sozlesme), ...varsa('kira', kira), ...varsa('beden', beden), ...varsa('guc', guc), ...(ayar ? { kulupAyari: ayar } : {}) };
}

/** İki değer bölümünü birleştirir: aynı oyuncuda tarihi yeni olan kalır (eşitse ilk verilen). */
export function degerleriBirlestir(mevcut = {}, yeni = {}) {
  const out = { ...yeni };
  for (const [id, v] of Object.entries(mevcut)) if (!out[id] || String(v[1]) >= String(out[id][1])) out[id] = v;
  return out;
}

/** Editör kulüp ayarı: yalnız oyuncu özeti → tam sayı özellik artışı (ve açık seçenekle verilmiş `paArtisi`). Kulüp, hedef ve taban özeti alanları düşer; artışı olmayan ayar yazılmaz. */
export function ayariSec(a, baslangicYili) {
  if (a === undefined || a === null) return null;
  if (a.tur !== 'kulup-ayari' || a.surum !== 1 || (a.baslangicYili !== undefined && a.baslangicYili !== baslangicYili)) throw new Error('Kulüp ayarı geçersiz.');
  const oyuncular = {};
  for (const id of sirali(a.oyuncular ?? {})) {
    const artis = {};
    for (const oz of sirali(a.oyuncular[id]?.artis ?? {})) {
      const v = a.oyuncular[id].artis[oz];
      if (Number.isInteger(v) && v > 0) artis[oz] = v;
    }
    const pa = a.oyuncular[id]?.paArtisi;
    if (Object.keys(artis).length > 0) oyuncular[id] = { artis, ...(Number.isInteger(pa) && pa > 0 ? { paArtisi: pa } : {}) };
  }
  return Object.keys(oyuncular).length > 0 ? { surum: 1, tur: 'kulup-ayari', baslangicYili, oyuncular } : null;
}

/** Var olan isim paketini yeni üretimle birleştirir: mevcut kayıt kalır, yalnız eksik olan eklenir. */
export function isimleriBirlestir(mevcut, yeni) {
  if (!mevcut) return yeni;
  const out = { ...yeni };
  for (const b of ['oyuncular', 'kulupler', 'hocalar', 'ligler', 'kupalar']) {
    const hepsi = { ...yeni[b], ...mevcut[b] };
    out[b] = Object.fromEntries(sirali(hepsi).map((k) => [k, hepsi[k]]));
  }
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [kaynak, hedef = resolve(fileURLToPath(import.meta.url), '..', '..', '..', 'src', 'worker', 'veri'), gencDosyasi] = process.argv.slice(2);
  if (!kaynak) { console.error('Kullanım: node scripts/beta/gomulu-veri.mjs <veri-yerel klasörü> [çıktı klasörü] [genç anahtarları JSON]'); process.exit(1); }
  const oku = (...p) => JSON.parse(readFileSync(join(kaynak, ...p), 'utf8').replace(/^\uFEFF/, ''));
  // Genç listesi verilmezse `sure` hepsinde korunur (motor 24+ yaşta zaten okumaz).
  const genc = gencDosyasi ? new Set(JSON.parse(readFileSync(gencDosyasi, 'utf8'))) : null;
  const eski = join(hedef, 'isimler.json');
  const isimler = isimleriBirlestir(existsSync(eski) ? isimleriSec(JSON.parse(readFileSync(eski, 'utf8'))) : null, isimleriSec(oku('isimler', 'gercek-isimler.json')));
  const ayarVar = existsSync(join(kaynak, 'kalibrasyon', 'kulup-ayari.json'));
  const yeni = oku('kalibrasyon', 'kalibrasyon-katmani-guncel.json');
  const eskiKatman = join(hedef, 'guncel-kadro.json');
  const onceki = existsSync(eskiKatman) ? JSON.parse(readFileSync(eskiKatman, 'utf8')) : {};
  // Potansiyeller ilk katmandaki tarihlerle verildi: sonradan bulunan tarih `dogumEk`e girer, yalnız yaşı düzeltir.
  const dogum = onceki.dogum ?? yeni.dogum ?? {};
  const dogumEk = { ...Object.fromEntries(Object.entries(yeni.dogum ?? {}).filter(([id]) => dogum[id] === undefined)), ...onceki.dogumEk, ...yeni.dogumEk };
  const deger = degerleriBirlestir(onceki.deger, yeni.deger);
  const eskiler = degerleriBirlestir(onceki.eski, yeni.eski);
  const ek = Object.fromEntries(['mac', 'mevki', 'sozlesme', 'kira', 'beden', 'guc'].map((b) => [b, { ...onceki[b], ...yeni[b] }]));
  const katman = katmaniSec({ ...yeni, gun: yeni.gun ?? onceki.gun, dogum, dogumEk, deger, eski: eskiler, ...ek, ...(ayarVar ? { kulupAyari: oku('kalibrasyon', 'kulup-ayari.json') } : {}) }, (id) => genc === null || genc.has(id));
  mkdirSync(hedef, { recursive: true });
  for (const [ad, v] of [['isimler.json', isimler], ['guncel-kadro.json', katman]]) {
    const s = JSON.stringify(v);
    writeFileSync(join(hedef, ad), `${s}\n`);
    console.log(`${ad}: ${(s.length / 1048576).toFixed(2)} MB`);
  }
  console.log(`oyuncu adı ${Object.keys(isimler.oyuncular).length}, kulüp ${Object.keys(isimler.kulupler).length}, hoca ${Object.keys(isimler.hocalar).length}; kadro ${Object.keys(katman.kadro).length}, özellik kaydı ${Object.keys(katman.oyuncular).length}, sure ${Object.values(katman.oyuncular).filter((o) => o.sure).length}, doğum tarihi ${Object.keys(katman.dogum ?? {}).length} + ${Object.keys(katman.dogumEk ?? {}).length}, piyasa değeri ${Object.keys(katman.deger ?? {}).length}, eski değer ${Object.keys(katman.eski ?? {}).length}, sezon maçı ${Object.keys(katman.mac ?? {}).length}, mevki ${Object.keys(katman.mevki ?? {}).length}, sözleşme bitişi ${Object.keys(katman.sozlesme ?? {}).length}, kiralık ${Object.keys(katman.kira ?? {}).length}, ayak/boy ${Object.keys(katman.beden ?? {}).length}, güç hedefi ${Object.keys(katman.guc ?? {}).length}, kulüp ayarı ${Object.keys(katman.kulupAyari?.oyuncular ?? {}).length}`);
}
