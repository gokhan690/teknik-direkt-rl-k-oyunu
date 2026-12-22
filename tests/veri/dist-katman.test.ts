/**
 * Üretim derlemesi yerel dosyaları (katmanlar, kulüp editör ayarı, kullanıcının isim paketi, ham veri) ve yükleyicilerini İÇERMEZ
 * (V4.1 / Pro-2; V4.1 son düzeltmeler madde 4).
 *
 * TEK İSTİSNA (kullanıcı kararı, 22 Aralık 2026): oyunla gelen iki veri parçası, `src/worker/veri/isimler.json` ve `guncel-kadro.json`
 * (`distTarama.ts` `GOMULU_VERI`). Parça, depodaki kaynak dosyayla BİREBİR aynı olmalıdır; kaynakların alan listesini
 * `tests/beta/gomuluVeri.test.ts` denetler. Bu iki parça dışındaki her dosya eskisi gibi taranır.
 *
 * Katman (`veri-yerel/kalibrasyon/`) Git dışıdır ve yalnız `npm run dev` + `VITE_YEREL_KATMAN=1` ile yerel olarak okunur
 * (`src/worker/localLayer.ts`). Bu test derlemeyi KENDİSİ ÇALIŞTIRMAZ: var olan `dist/` klasörünü tarar. `dist/` yoksa atlanır
 * (nedeni açıkça yazılır). Koordinatör: `npm run build` sonrasında `npx vitest run tests/veri/dist-katman.test.ts`.
 * Başka bir klasörü denetlemek için DIST_DIR, yerel veri klasörü için YEREL_DIR (varsayılan `veri-yerel`).
 *
 * Tarama mantığı `distTarama.ts` içindedir ve `distTarama.test.ts` ile BİLEREK SIZINTI EKLENMİŞ örneklerde başarısız olduğu kanıtlanır.
 *
 * NE TARANIR (her dosya, ikili dosyalar dahil; bulgu = test başarısız):
 *  a) Dosya adı: katman/ayar/isim dosya adları ve `veri-yerel`/`veri-ham` klasör adları dosya yolunda.
 *  a) Yükleyici izi: `__yerel-katman`, `YEREL_KATMAN`, `veri-yerel`, `veri-ham` ve TAM dosya adları (`kalibrasyon-katmani.json`,
 *     `kalibrasyon-katmani-guncel.json`, `kulup-ayari.json`, `gercek-isimler.json`, `isimler-elle.json`).
 *  b) Kalibrasyon İÇERİĞİ: (1) farklı kimlik anahtarı (`h`/`k` + 16 onaltılık hane) sayısı ≥ 5 (ayrıştırıcı kodu bu biçimi yalnız
 *     düzenli ifade olarak taşır, veri yüzlerce somut anahtar taşır; tek anahtar değil eşik); (2) çift tırnaklı JSON veri imzaları:
 *     `"tur":"kalibrasyon-katmani"`, `"kimlikKipi":"sha256-16"`, `"kip":"temmuz-2026|guncel-2026-27"`, `"oyuncular":{"h…`, `"kadro":{"h…`,
 *     `"uygulanir":…`, `"olcek":"1-20"`. Kip etiketleri kodda doğrulama dizisi sabiti olarak bulunur (`['temmuz-2026', …]`):
 *     bu bulgu DEĞİLDİR; yalnız `"kip":"…"` veri biçimi sayılır. Ayrıştırıcı alan adlarını `e.oyuncular` gibi okur, `"alan":` çift tırnaklı
 *     anahtar+değer biçimi veriye özgüdür.
 *  c) Gerçek isim paketi içeriği: `"tur":"isim-paketi"` veri biçimi, uyarı cümlesi, `"hocalar":{"h…`, kulüp kaydı biçimi, ve
 *     `{"ad":…,"soyad":…}` kişi kaydı yoğunluğu (≥ 5). Not: oyun isim paketini kullanıcıdan çalışma anında yükleyen kodu İÇERİR
 *     (`isim-paketi` tür etiketi kodda meşrudur: bu etiket tek başına bulgu sayılmaz); paketin kendisi dağıtımda yoktur.
 *  d) Kulüp editör ayarı: `"tur":"kulup-ayari"`, `"kulupAyari":{`, `"kulupler":{"k…`, `"hedefCA":`, `"artis":{`, `"tabanOzeti":`.
 *  e) Ham veri: `x-apisports`, `x-rapidapi-key`, `"response":[` ile `"player":{"id":` birlikte.
 *  c/d) GERÇEK YEREL DEĞERLER: `veri-yerel/` içindeki json dosyalarından (katman, kulüp ayarı, isim paketi) çalışma anında en çok 200
 *     örnek oyuncu anahtarı, kulüp anahtarı ve ad okunur; `dist/` içinde aranır (anahtar: 1 eşleşme yeter; ad: tırnak içinde tam dizgi,
 *     ≥ 3 farklı ad). Değerler hiçbir yere yazılmaz, bulgu yalnız sayı verir. Yerel dosya YOKSA bu adım ATLANIR ve test çıktısında yazılır
 *     (bu makinede gerçek veriyle doğrulanmış sayılmaz; kullanıcının kendi bilgisayarında dosyalar varken çalışır).
 *
 * İZİN LİSTESİ (distTarama.ts `IZINLI_TUR_ETIKETLERI`): motorun katman ve ayar ayrıştırıcısındaki tür etiketi doğrulama sabitleri
 * (`kalibrasyon-katmani`, `kulup-ayari`; kullanıcının mevcut dosyalarında yazılı olduğundan değiştirilemez). Yalnız bir (eş)itlik
 * karşılaştırmasının hemen sağında, tırnak içinde, etiketten sonra başka karakter olmadan geçerse izinlidir; `.json` ya da `-guncel`
 * eklenirse, ya da başka bağlamda geçerse yakalanır.
 *
 * NE TARANAMAZ: (1) yerel değerler yoksa gerçek veriyle karşılaştırma (yukarıda); (2) sıkıştırılmış/kodlanmış (gzip, base64, bölünmüş
 * dizgi) içerik: yalnız düz metin ve JSON biçimleri aranır; (3) anahtarsız/değiştirilmiş biçimle gömülmüş veri: yapı imzası ve anahtar
 * yoğunluğu ölçütleri dışında kalırsa görülmez; (4) başka makinedeki yerel dosyalar. Bunlar bu testin kanıtı olarak sayılmaz.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { GOMULU_VERI, gomuluParca, tara } from './distTarama';

const dist = resolve(process.env.DIST_DIR ?? 'dist');
const yerel = resolve(process.env.YEREL_DIR ?? 'veri-yerel');

describe.skipIf(!existsSync(dist))('dist: yerel kalibrasyon katmanı, kulüp ayarı, isim paketi ve ham veri yok', () => {
  it('hiçbir dosya yükleyici izi, katman/ayar/isim içeriği, ham veri ya da yerel dosyalardaki gerçek değerleri içermez', () => {
    const sonuc = tara(dist, { yerelKok: yerel, haric: (rel) => gomuluParca(rel) !== null });
    expect(sonuc.taranan).toBeGreaterThan(0);
    for (const a of sonuc.atlanan) console.warn(`[dist-katman] ATLANDI: ${a}`);
    console.info(`[dist-katman] taranan dosya ${sonuc.taranan}; yerel örnek: oyuncu anahtarı ${sonuc.yerelOrnek.anahtar}, kulüp anahtarı ${sonuc.yerelOrnek.kulup}, ad ${sonuc.yerelOrnek.ad}`);
    expect(sonuc.bulgular).toEqual([]);
  });

  it('oyunla gelen veri: tam iki parça var ve kaynak dosyayla birebir aynı', async () => {
    const parcalar = dosyalar(dist).map((f) => ({ f, ad: gomuluParca(relative(dist, f).split(sep).join('/')) })).filter((x) => x.ad !== null);
    expect(parcalar.map((x) => x.ad).sort()).toEqual([...GOMULU_VERI].sort());
    for (const { f, ad } of parcalar) {
      const modul = (await import(/* @vite-ignore */ pathToFileURL(f).href)) as { default: string };
      expect(modul.default === readFileSync(join(__dirname, '../../src/worker/veri', `${ad}.json`), 'utf8')).toBe(true);
      expect(Object.keys(modul)).toEqual(['default']);
    }
  });
});

/** Dosya yollarını özyinelemeli listeler. */
function dosyalar(kok: string): string[] {
  return readdirSync(kok).flatMap((ad) => {
    const yol = join(kok, ad);
    return statSync(yol).isDirectory() ? dosyalar(yol) : [yol];
  });
}

// Beta yapısının yerel veri yolu (`/yerel-veri/`) yalnız `npm run build:beta` çıktısında bulunabilir; normal derlemede ölü kod olarak silinir.
describe.skipIf(!existsSync(dist))('dist: beta yerel veri yolu normal derlemede yok', () => {
  it('hiçbir dosyada "yerel-veri" dizgisi geçmez', () => {
    const bulunan = dosyalar(dist).filter((f) => readFileSync(f).includes('yerel-veri'));
    expect(bulunan).toEqual([]);
  });
});

if (!existsSync(dist)) {
  describe('dist: yerel kalibrasyon katmanı yok', () => {
    it.skip(`atlandı: ${dist} yok (önce npm run build)`, () => undefined);
  });
}
