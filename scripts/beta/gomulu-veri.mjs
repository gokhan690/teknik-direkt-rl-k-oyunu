// Oyuna GÖMÜLEN gerçek veri (kullanıcı kararı, 22 Aralık 2026): `src/worker/veri/isimler.json` + `src/worker/veri/guncel-kadro.json`.
//   node scripts/beta/gomulu-veri.mjs <veri-yerel klasörü> [çıktı klasörü]
// Girdi yerel dosyalardır (isim paketi + güncel kadro katmanı). Çıktı yalnız oyunun OKUDUĞU alanları taşır: isimler, kulüp üyeliği, uygulanan özellik değerleri ve
// (yalnız 23 yaş ve altında PA kararına giren) `sure`. Ham API yanıtı, anahtar, takım/oyuncu API kimliği, aralık/güven/köken, dakika özeti ve editör kulüp ayarı ALINMAZ.
// Sorgu göndermez. Aynı girdi → aynı bayt (anahtarlar sıralı).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const sirali = (o) => Object.keys(o).sort();
const metin = (v) => typeof v === 'string' && v.trim() !== '';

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
  return { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: k.baslangicYili, kip: k.kip, kadro, oyuncular };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [kaynak, hedef = resolve(fileURLToPath(import.meta.url), '..', '..', '..', 'src', 'worker', 'veri'), gencDosyasi] = process.argv.slice(2);
  if (!kaynak) { console.error('Kullanım: node scripts/beta/gomulu-veri.mjs <veri-yerel klasörü> [çıktı klasörü] [genç anahtarları JSON]'); process.exit(1); }
  const oku = (...p) => JSON.parse(readFileSync(join(kaynak, ...p), 'utf8').replace(/^\uFEFF/, ''));
  // Genç listesi verilmezse `sure` hepsinde korunur (motor 24+ yaşta zaten okumaz).
  const genc = gencDosyasi ? new Set(JSON.parse(readFileSync(gencDosyasi, 'utf8'))) : null;
  const isimler = isimleriSec(oku('isimler', 'gercek-isimler.json'));
  const katman = katmaniSec(oku('kalibrasyon', 'kalibrasyon-katmani-guncel.json'), (id) => genc === null || genc.has(id));
  mkdirSync(hedef, { recursive: true });
  for (const [ad, v] of [['isimler.json', isimler], ['guncel-kadro.json', katman]]) {
    const s = JSON.stringify(v);
    writeFileSync(join(hedef, ad), `${s}\n`);
    console.log(`${ad}: ${(s.length / 1048576).toFixed(2)} MB`);
  }
  console.log(`oyuncu adı ${Object.keys(isimler.oyuncular).length}, kulüp ${Object.keys(isimler.kulupler).length}, hoca ${Object.keys(isimler.hocalar).length}; kadro ${Object.keys(katman.kadro).length}, özellik kaydı ${Object.keys(katman.oyuncular).length}, sure ${Object.values(katman.oyuncular).filter((o) => o.sure).length}`);
}
