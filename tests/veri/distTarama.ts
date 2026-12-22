/**
 * Üretim paketi (dist/) sızıntı tarayıcısı: saf işlev, testlerden (dist-katman.test.ts, distTarama.test.ts) çağrılır.
 * Ne aradığı ve neyi arayamadığı `dist-katman.test.ts` başındaki belgede açıklanır. Gerçek ad/değer BU DOSYADA YOKTUR:
 * yerel dosyalardan örnek değerler çalışma anında okunur ve bulgularda yalnız sayı olarak raporlanır (değer yazdırılmaz).
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export interface Bulgu {
  /** dist/ köküne göre dosya yolu. */
  dosya: string;
  /** Kanıt türü: 'dosya-adi' | 'yukleyici' | 'katman-icerik' | 'isim-icerik' | 'ayar-icerik' | 'ham-veri' | 'yerel-deger'. */
  tur: string;
  /** Kısa açıklama (gerçek değer içermez). */
  ayrinti: string;
}

export interface TaramaSecenek {
  /** Yerel veri klasörü (varsayılan: yok → yerel değer adımı atlanır). Çalışma anında okunur; değerler asla yazdırılmaz. */
  yerelKok?: string | null;
  /** Yerel dosyadan alınacak en çok örnek (anahtar ve ad başına). */
  ornekSayisi?: number;
  /** Taranmayacak dosya (dist köküne göre yol): yalnız içeriği ayrıca BİREBİR doğrulanan gömülü veri parçaları (`gomuluParca`). */
  haric?: (rel: string) => boolean;
}

/**
 * Oyunla gelen gerçek veri (kullanıcı kararı, 22 Aralık 2026): `src/worker/veri/<ad>.json` → `assets/<ad>-<özet>.js`. Yalnız bu iki dosya izinlidir;
 * çağıran, parçanın kaynak dosyayla birebir aynı olduğunu ayrıca denetler.
 */
export const GOMULU_VERI = ['isimler', 'guncel-kadro'] as const;
const GOMULU_PARCA = new RegExp(`(?:^|/)assets/(${GOMULU_VERI.join('|')})-[A-Za-z0-9_-]{8}\\.js$`);

/** Yol gömülü veri parçasıysa kaynak adını (`isimler` / `guncel-kadro`), değilse null döner. */
export function gomuluParca(rel: string): string | null {
  return GOMULU_PARCA.exec(rel)?.[1] ?? null;
}

export interface TaramaSonucu {
  bulgular: Bulgu[];
  taranan: number;
  /** Atlanan adımlar ve nedeni (ör. yerel veri yok). */
  atlanan: string[];
  /** Yerel dosyalardan kaç örnek değer aranabildi (değerler yok, yalnız sayı). */
  yerelOrnek: { anahtar: number; kulup: number; ad: number };
}

/** Dosya adı kanıtı: katman / ayar / isim paketi / ham veri dosya ve klasör adları. */
export const YASAK_DOSYA_ADI = /(kalibrasyon-katmani|kulup-ayari|gercek-isimler|isimler-elle|veri-yerel|veri-ham)/i;

/** Yükleyici izi: dizgi geçmesi yeterlidir (kod değil, yalnız yükleyicinin/yerel klasörün bildiği adlar). */
export const YUKLEYICI_IZLERI: readonly string[] = [
  '__yerel-katman',
  'YEREL_KATMAN',
  'veri-yerel',
  'veri-ham',
  'kalibrasyon-katmani.json',
  'kalibrasyon-katmani-guncel.json',
  'kulup-ayari.json',
  'gercek-isimler.json',
  'isimler-elle.json',
];

/**
 * İZİN LİSTESİ (dar): motorun katman ayrıştırıcısındaki TÜR ETİKETİ doğrulama sabitleri. Katman/ayar dosyalarının kendi
 * `tur` alanında yazılı etiketlerdir (`localCalibration.ts`: `raw.tur !== 'kalibrasyon-katmani'`, `raw.tur !== 'kulup-ayari'`);
 * kullanıcının mevcut dosyalarıyla uyum için değiştirilemez. Yalnız bir etiketin KENDİSİNİ taşır: veri, yol, yükleyici ya da
 * dosya adı taşımaz, dolayısıyla zararsızdır. İzin yalnız şu bağlamda geçerlidir: dizgi, bir (eş)itlik karşılaştırma işlecinden hemen
 * sonra tırnak içinde, tırnaktan sonra başka karakter eklenmeden (`.json`, `-guncel` vb. yok) durur. Başka bağlamda (ör. dosya adı
 * biçiminde `kalibrasyon-katmani.json`) aynı dizgi YAKALANIR.
 */
export const IZINLI_TUR_ETIKETLERI: readonly { etiket: string; neden: string }[] = [
  { etiket: 'kalibrasyon-katmani', neden: 'katman ayrıştırıcısı tür etiketi doğrulaması (raw.tur karşılaştırması); veri/yükleyici içermez' },
  { etiket: 'kulup-ayari', neden: 'kulüp ayarı bölümü ayrıştırıcısı tür etiketi doğrulaması (raw.tur karşılaştırması); veri/yükleyici içermez' },
];

const KARSILASTIRMA_ONCESI = /(?:!==|===|!=|==)\s*$/;

/** Etiket çıplak bir tür-etiketi karşılaştırması mı (izinli bağlam)? */
function izinliBaglam(metin: string, bas: number, etiket: string): boolean {
  const onceki = metin.slice(Math.max(0, bas - 12), bas);
  const q = onceki.slice(-1);
  if (q !== '`' && q !== "'" && q !== '"') return false;
  if (!KARSILASTIRMA_ONCESI.test(onceki.slice(0, -1))) return false;
  return metin.charAt(bas + etiket.length) === q;
}

/** `kalibrasyon-katman` / `kulup-ayari` geçişlerinden izinli bağlam DIŞINDA kalanların sayısı. */
function izinsizEtiketSayisi(metin: string): { etiket: string; sayi: number }[] {
  const out: { etiket: string; sayi: number }[] = [];
  for (const { etiket } of IZINLI_TUR_ETIKETLERI) {
    // Kök dizgi (ör. 'kalibrasyon-katman' önekiyle de eşleşsin): etiketin kendisi ya da daha uzun bir devamı.
    const kok = etiket === 'kalibrasyon-katmani' ? 'kalibrasyon-katman' : etiket;
    let sayi = 0;
    let i = metin.indexOf(kok);
    while (i !== -1) {
      if (!(metin.startsWith(etiket, i) && izinliBaglam(metin, i, etiket))) sayi++;
      i = metin.indexOf(kok, i + kok.length);
    }
    if (sayi > 0) out.push({ etiket, sayi });
  }
  return out;
}

/**
 * Kimlik anahtarı biçimi: `h`/`k` + 16 onaltılık hane, iki yanı kelime karakteri değil. Ayrıştırıcı kodu bu biçimi YALNIZ düzenli ifade
 * olarak taşır (`/^h[0-9a-f]{16}$/`: hane sayısı gösterimli, tek bir anahtar değil); VERİ ise yüzlerce somut anahtar taşır. Ölçüt:
 * bir dosyada farklı anahtar sayısı ≥ ANAHTAR_ESIGI.
 */
export const KIMLIK_ANAHTARI = /(?<![0-9A-Za-z_])[hk][0-9a-f]{16}(?![0-9A-Za-z_])/g;
export const ANAHTAR_ESIGI = 5;

/**
 * Yapısal imzalar (JSON VERİSİ biçimi: çift tırnaklı anahtar + iki nokta). Ayrıştırıcının kodu alan adlarını `raw.oyuncular`,
 * `kimlikKipi:` ya da şablon dizgisi gibi OKUR; çift tırnaklı `"anahtar":` ve değerinin birlikte durması veriye (gömülü JSON) özgüdür.
 * Kip etiketleri (`temmuz-2026`, `guncel-2026-27`) kodda doğrulama dizisi sabiti olarak bulunabilir; YALNIZ `"kip":"…"` veri biçiminde sayılır.
 */
const KATMAN_IMZALARI: readonly { ad: string; re: RegExp }[] = [
  { ad: '"tur":"kalibrasyon-katmani"', re: /"tur"\s*:\s*"kalibrasyon-katmani"/ },
  { ad: '"kimlikKipi":"sha256-16"', re: /"kimlikKipi"\s*:\s*"sha256-16"/ },
  { ad: '"kip":"temmuz-2026|guncel-2026-27"', re: /"kip"\s*:\s*"(?:temmuz-2026|guncel-2026-27)"/ },
  { ad: '"oyuncular":{"h…"', re: /"oyuncular"\s*:\s*\{\s*"h[0-9a-f]{16}"/ },
  { ad: '"kadro":{"h…"', re: /"kadro"\s*:\s*\{\s*"h[0-9a-f]{16}"/ },
  { ad: '"uygulanir":true|false', re: /"uygulanir"\s*:\s*(?:true|false)/ },
  { ad: '"olcek":"1-20"', re: /"olcek"\s*:\s*"1-20"/ },
];
const AYAR_IMZALARI: readonly { ad: string; re: RegExp }[] = [
  { ad: '"tur":"kulup-ayari"', re: /"tur"\s*:\s*"kulup-ayari"/ },
  { ad: '"kulupAyari":{', re: /"kulupAyari"\s*:\s*\{/ },
  { ad: '"kulupler":{"k…":{"hedefCA"', re: /"kulupler"\s*:\s*\{\s*"k[0-9a-f]{16}"/ },
  { ad: '"hedefCA":', re: /"hedefCA"\s*:\s*\d/ },
  { ad: '"artis":{', re: /"artis"\s*:\s*\{/ },
  { ad: '"tabanOzeti":', re: /"tabanOzeti"\s*:/ },
];
const ISIM_IMZALARI: readonly { ad: string; re: RegExp }[] = [
  { ad: '"tur":"isim-paketi"', re: /"tur"\s*:\s*"isim-paketi"/ },
  { ad: 'isim paketi uyarı cümlesi', re: /Bu dosya gerçek adlar içerir/ },
  { ad: '"hocalar":{"h…|k…"', re: /"hocalar"\s*:\s*\{\s*"[hk][0-9a-f]{16}"/ },
  { ad: '"kulupler":{"k…":{"ad"', re: /"kulupler"\s*:\s*\{\s*"k[0-9a-f]{16}"\s*:\s*\{\s*"(?:ad|soyad)"/ },
];
/** Kişi kaydı biçimi `{"ad":"…","soyad":"…"}` / `{"soyad":"…"}`: tek örnek değil, yoğunluk (eşik) aranır. */
const KISI_KAYDI = /\{\s*(?:"ad"\s*:\s*"[^"]{1,40}"\s*,\s*)?"soyad"\s*:\s*"[^"]{1,40}"\s*\}/g;
export const KISI_ESIGI = 5;
/** Ham API-Football yanıtı. */
const HAM_IMZALARI: readonly { ad: string; re: RegExp }[] = [
  { ad: 'x-apisports', re: /x-apisports/i },
  { ad: 'x-rapidapi-key', re: /x-rapidapi-key/i },
];
const HAM_YANIT = /"response"\s*:\s*\[/;
const HAM_OYUNCU = /"player"\s*:\s*\{\s*"id"\s*:\s*\d/;

function dosyalar(dir: string): string[] {
  const out: string[] = [];
  for (const ad of readdirSync(dir).sort()) {
    const p = join(dir, ad);
    if (statSync(p).isDirectory()) out.push(...dosyalar(p));
    else out.push(p);
  }
  return out;
}

function jsonOku(p: string): Record<string, unknown> | null {
  try {
    const v = JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, '')) as unknown;
    return v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function anahtarlar(o: unknown): string[] {
  return o !== null && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o as object).sort() : [];
}

/** Sıralı listeden eşit aralıklı (deterministik) en çok n örnek. */
function ornekle<T>(liste: readonly T[], n: number): T[] {
  if (liste.length <= n) return [...liste];
  const out: T[] = [];
  for (let i = 0; i < n; i++) out.push(liste[Math.floor((i * liste.length) / n)]!);
  return out;
}

interface YerelOrnekler {
  anahtar: string[];
  kulup: string[];
  ad: string[];
}

/** Yerel klasördeki katman/ayar/isim dosyalarından aranacak örnek değerleri çıkarır (yoksa boş). */
export function yerelOrnekleri(kok: string, n: number): YerelOrnekler {
  const o: YerelOrnekler = { anahtar: [], kulup: [], ad: [] };
  if (!existsSync(kok)) return o;
  const anahtar = new Set<string>();
  const kulup = new Set<string>();
  const ad = new Set<string>();
  for (const p of dosyalar(kok)) {
    if (!/\.json$/i.test(p)) continue;
    const d = jsonOku(p);
    if (!d) continue;
    for (const k of anahtarlar(d.oyuncular)) if (/^h[0-9a-f]{16}$/.test(k)) anahtar.add(k);
    for (const k of anahtarlar(d.kadro)) if (/^h[0-9a-f]{16}$/.test(k)) anahtar.add(k);
    for (const k of anahtarlar(d.kulupler)) if (/^k[0-9a-f]{16}$/.test(k)) kulup.add(k);
    if (d.tur === 'isim-paketi') {
      for (const bolum of ['oyuncular', 'hocalar', 'kulupler'] as const) {
        const b = d[bolum];
        for (const k of anahtarlar(b)) {
          const kayit = (b as Record<string, unknown>)[k];
          if (kayit !== null && typeof kayit === 'object') {
            const r = kayit as { ad?: unknown; soyad?: unknown };
            for (const s of [r.soyad, r.ad]) if (typeof s === 'string' && s.length >= 5) ad.add(s);
          }
        }
      }
    }
  }
  o.anahtar = ornekle([...anahtar].sort(), n);
  o.kulup = ornekle([...kulup].sort(), n);
  o.ad = ornekle([...ad].sort(), n);
  return o;
}

/** Ad örnekleri tırnak içinde tam dizgi olarak aranır (düz sözcük eşleşmesi değil) ve tek değil ≥ AD_ESIGI farklı örnek şart koşulur. */
export const AD_ESIGI = 3;

export function tara(dist: string, secenek: TaramaSecenek = {}): TaramaSonucu {
  const n = secenek.ornekSayisi ?? 200;
  const bulgular: Bulgu[] = [];
  const atlanan: string[] = [];
  const liste = dosyalar(dist).filter((f) => !secenek.haric?.(relative(dist, f).split(sep).join('/')));
  const yerel = secenek.yerelKok ? yerelOrnekleri(secenek.yerelKok, n) : null;
  if (!yerel) atlanan.push('yerel değer araması: yerel klasör verilmedi');
  else if (yerel.anahtar.length + yerel.kulup.length + yerel.ad.length === 0) {
    atlanan.push(`yerel değer araması: yerel klasörde (${secenek.yerelKok}) katman/ayar/isim dosyası yok ya da boş; bu makinede gerçek veriyle doğrulanmadı`);
  }
  for (const f of liste) {
    const rel = relative(dist, f).split(sep).join('/');
    if (YASAK_DOSYA_ADI.test(rel)) bulgular.push({ dosya: rel, tur: 'dosya-adi', ayrinti: 'katman/ayar/isim/yerel klasör adı dosya yolunda' });
    const buf = readFileSync(f);
    const metin = buf.toString('latin1');
    const utf = buf.toString('utf8');
    // a) yükleyici izleri
    for (const iz of YUKLEYICI_IZLERI) if (metin.includes(iz)) bulgular.push({ dosya: rel, tur: 'yukleyici', ayrinti: `yükleyici/yerel yol izi: ${iz}` });
    for (const { etiket, sayi } of izinsizEtiketSayisi(metin)) {
      bulgular.push({ dosya: rel, tur: 'yukleyici', ayrinti: `izin listesi dışı bağlamda "${etiket}" (${sayi} yer)` });
    }
    // b) kalibrasyon içeriği
    const anahtarSayisi = new Set(metin.match(KIMLIK_ANAHTARI) ?? []).size;
    if (anahtarSayisi >= ANAHTAR_ESIGI) bulgular.push({ dosya: rel, tur: 'katman-icerik', ayrinti: `${anahtarSayisi} farklı kimlik anahtarı (h/k+16 hane; eşik ${ANAHTAR_ESIGI})` });
    for (const s of KATMAN_IMZALARI) if (s.re.test(utf)) bulgular.push({ dosya: rel, tur: 'katman-icerik', ayrinti: `katman veri imzası: ${s.ad}` });
    // d) kulüp editör ayarı
    for (const s of AYAR_IMZALARI) if (s.re.test(utf)) bulgular.push({ dosya: rel, tur: 'ayar-icerik', ayrinti: `kulüp ayarı veri imzası: ${s.ad}` });
    // c) isim paketi içeriği
    for (const s of ISIM_IMZALARI) if (s.re.test(utf)) bulgular.push({ dosya: rel, tur: 'isim-icerik', ayrinti: `isim paketi veri imzası: ${s.ad}` });
    const kisi = (utf.match(KISI_KAYDI) ?? []).length;
    if (kisi >= KISI_ESIGI) bulgular.push({ dosya: rel, tur: 'isim-icerik', ayrinti: `${kisi} adet {"ad","soyad"} kişi kaydı (eşik ${KISI_ESIGI})` });
    // e) ham veri
    for (const s of HAM_IMZALARI) if (s.re.test(utf)) bulgular.push({ dosya: rel, tur: 'ham-veri', ayrinti: `API istemci izi: ${s.ad}` });
    if (HAM_YANIT.test(utf) && HAM_OYUNCU.test(utf)) bulgular.push({ dosya: rel, tur: 'ham-veri', ayrinti: 'API-Football yanıt biçimi ("response":[ ve "player":{"id")' });
    // c/d) yerel dosyalardan gerçek değerler
    if (yerel) {
      const bul = (liste2: string[]) => liste2.filter((v) => utf.includes(v)).length;
      const a = bul(yerel.anahtar);
      if (a > 0) bulgular.push({ dosya: rel, tur: 'yerel-deger', ayrinti: `yerel dosyalardaki ${a}/${yerel.anahtar.length} oyuncu anahtarı pakette` });
      const k = bul(yerel.kulup);
      if (k > 0) bulgular.push({ dosya: rel, tur: 'yerel-deger', ayrinti: `yerel dosyalardaki ${k}/${yerel.kulup.length} kulüp anahtarı pakette` });
      const ad = yerel.ad.filter((v) => ['"', "'", '`'].some((q) => utf.includes(q + v + q))).length;
      if (ad >= Math.min(AD_ESIGI, yerel.ad.length) && ad > 0) bulgular.push({ dosya: rel, tur: 'yerel-deger', ayrinti: `yerel isim dosyasındaki ${ad}/${yerel.ad.length} ad dizgisi tırnak içinde pakette (eşik ${AD_ESIGI})` });
    }
  }
  return { bulgular, taranan: liste.length, atlanan, yerelOrnek: { anahtar: yerel?.anahtar.length ?? 0, kulup: yerel?.kulup.length ?? 0, ad: yerel?.ad.length ?? 0 } };
}
