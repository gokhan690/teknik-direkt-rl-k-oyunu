# Teknik Direktör — kalıcı kurallar

Telefon (dikey ekran) için çevrimdışı, tek oyunculu futbol menajerlik simülasyonu.
Ayrıntılı plan ve faz görevleri: `docs/PLAN.md`.

## Komutlar

```bash
npm run dev         # geliştirme sunucusu
npm run lint        # ESLint (motor sınırı yasakları dahil)
npm run typecheck   # tsc: uygulama + DOM'suz motor yapılandırması
npm test            # Vitest birim testleri
npm run balance     # arayüzsüz denge testi + metrik raporu
npm run build       # üretim derlemesi (PWA)
npm run e2e         # Playwright duman testi (360×740); önce build gerekir
node scripts/gen-icons.mjs   # public/icon.svg dosyasından PWA simgelerini yeniden üretir
node scripts/gen-android-assets.mjs   # Android simgeleri + açılış ekranı
npm run android:sync   # build + Capacitor eşitleme (Android projesi: android/)
npm run check       # lint + typecheck + test + build
```

Bir işi bitmiş saymadan önce `npm run check` yeşil olmalı; arayüze dokunulduysa `npm run e2e` de.

## Mimari sınırlar

- `src/engine` saf TypeScript'tir: React, DOM, tarayıcı API'si, Dexie, `src/app` ve `src/worker` import
  edemez. `tsconfig.engine.json` DOM tiplerini içermez, ESLint yasakları da bunu zorlar.
- Bağımlılık yönü: `app → worker/protocol → engine`. Tersi yasak.
- `src/app` motor fonksiyonlarını doğrudan çağırmaz; yalnızca `engine/index.ts` içindeki **tipleri** import
  eder, her çağrı `app/bridge/engineClient.ts` üzerinden Worker'a gider.
- Oyun durumunun tek kopyası Worker'dadır. Arayüz bütün durumu almaz; ekran başına görünüm modeli (DTO)
  sorgular. Zustand yalnızca DTO önbelleği ve arayüz durumunu tutar.
- Tarayıcı API'si gerektiren kalıcılık (Dexie, gzip) `src/worker` içindedir; motor yalnızca
  `serialize`/`deserialize` sağlar.

## Determinizm

- Aynı tohum + aynı komutlar = aynı durum özeti (hash). Bunu bozan değişiklik hatadır.
- Motor içinde `Math.random`, `Date`, `performance` yasak. Rastgelelik yalnızca `core/rng.ts`.
- Her alt sistem kendi adlandırılmış RNG akışını kullanır (`deriveRng(seed, 'match', matchId)`); bir sisteme
  rastgele çağrı eklemek başka sistemin sonuçlarını kaydırmamalıdır.
- Testlerdeki "dondurulmuş altın değer"ler (RNG çıktıları, durum özeti) bilerek kırılgandır: kırılırsa
  motor davranışı değişmiştir. Değişiklik kasıtlıysa değeri güncelle ve kayıt uyumluluğunu düşün.
- `Math.exp/pow/log/sin/cos/tan` ve benzerleri yasak (JS motorları arasında son bit farkı). Yalnızca
  `+ − × ÷`, `Math.sqrt`, tam sayı yardımcıları ve `core/detMath.ts`.
- Yineleme yalnızca diziler ve id sıralı döngüler üzerinden; nesne anahtarı sırasına güvenilmez.
- Tarih = tam sayı gün (`core/gameDate.ts`), para = tam sayı, özellikler = tam sayı.

## Veri ve metin

- Oyun paketindeki (`src/engine/datapack`) kulüp ve kadro adları gerçeklerine **benzetilmiş** adlardır: gerçek adın bir iki harfi
  değiştirilir, birebir gerçek ad yazılmaz (`validatePack` engel listeleriyle bunu zorlar).
- Gerçek isimler ve 2026/27 güncel kadro oyunla birlikte gelir (kullanıcı kararı, 22 Aralık 2026), ama **yalnız iki dosyada** durur:
  `src/worker/veri/isimler.json` ve `guncel-kadro.json`. Kadro dosyasının bölümleri: `gun` (kadronun günü), `kadro` (kulüp), `oyuncular` (ölçülmüş
  özellikler), `deger` (güncel piyasa değeri ve günü), `eski` (yalnız eski değeri bulunan), `dogum`, `dogumEk` (sonradan bulunan ya da düzeltilen;
  yalnız yaşı düzeltir), `mac` (bu sezonun lig maçı), `mevki`, `sozlesme` (bitiş yılı), `kira` (sahibi ve dönüşü), `beden` (ayak, boy),
  `guc` (tek tek güç hedefi; bölüm varsa düzey adımı ve potansiyel aralığı işler, `player/levelStep.ts`), `kulupAyari`.
  Üretici: `scripts/beta/gomulu-veri.mjs`; eksik adlar: `ad-tamamla.mjs`, yalnız kaynakta bulunan ad yazılır. İsimler yalnız gösterimde takas edilir; kurgusal
  isimlere geçilebilir. Başka hiçbir dosyaya gerçek ad, ham API yanıtı ya da API anahtarı yazılmaz (`tests/boundary`, `tests/veri/dist-katman.test.ts`).
- Arma ve forma kullanılmaz; yetenekler, yaşlar ve sonradan gelen bütün oyuncular (altyapı, serbestler) tohumdan üretilir.
- Motor kullanıcıya dönük metin üretmez: olaylar ve gelen kutusu `anahtar + parametre` taşır, çeviri
  arayüzdedir. Arayüz metinleri `src/app/i18n/tr.json` içindedir; bileşene gömülü Türkçe metin yazılmaz.
- Türkçe ekler `app/i18n/trSuffix.ts` yardımcılarıyla, büyük/küçük harf `tr` yerel ayarıyla üretilir.

## Kayıt

- Kayıt formatı sürümlüdür (`engine/save`). Durum şeklini değiştiren her değişiklik: `SCHEMA_VERSION`
  artışı + `migrations.ts` içinde `vN → vN+1` adımı + `tests/fixtures/saves/` altına eski sürüm örneği.
- Yeni sürümün örnek kaydı: `WRITE_FIXTURE=1 npx vitest run tests/fixtures`. Var olan örnek dosyalar değiştirilmez.
- Şema Faz 1 sonunda **v2** olarak donduruldu (`MIN_SUPPORTED_VERSION = 2`; daha eski kayıtlar "çok eski"
  hatasıyla reddedilir). Artık her şekil değişikliği gerçek migration + örnek kayıtla gelir.
- Bütçe: kayıt dosyası 20 MB altında.

## Test

- Motorun her modülünün birim testi vardır (`*.test.ts`, modülün yanında).
- Denge metrikleri (`tests/balance`) hedef aralıkta kalmadan maç motoru/ekonomi değişikliği tamamlanmış
  sayılmaz. Ayar katsayıları yalnızca `engine/balance.ts` içinde durur.
- Performans bütçesi: orta seviye Android'de bir haftanın simülasyonu 2 saniyenin altında.

## Telefon arayüzü

- 360 px genişlik ve tek elle kullanım esas. Alt sekme çubuğu + ekran içi sekmeler.
- Yatay kaydırmalı tablo yok: öncelikli 3–4 sütun, satıra dokununca detay, seçilebilir sütun setleri,
  filtre ve sıralama alt sayfada (bottom sheet).
- "Devam et" butonu her ekranda sabit ve aynı yerde (alt sekmenin hemen üstü).
- Dokunma hedefi en az 44 px. Koyu tema varsayılan.
- Özellikler sayı + renk kodu ile gösterilir.
- Varsayılan dil Türkçe; her metin i18n anahtarından gelir. `en.json` aynı anahtar kümesini taşır (kapsam testi zorlar):
  yeni anahtar iki dosyaya birlikte eklenir.

## Çalışma düzeni

- Fazlar sırayla ve **durmadan** yapılır (kullanıcı kararı); faz sonunda onay beklenmez.
- Bir faz, **kapanış kapısı** geçilmeden kapanmaz: `npm run check` + `npm run balance` + `npm run e2e` yeşil →
  `docs/PLAN.md` durum tablosu ve fazın sonuç notları güncel → commit + push → CI yeşil → kısa durum notu.
- Her faz sonunda oyun baştan sona çalışır durumda olmalı.
- Görevler küçük ve kendi testiyle biter; her görev ayrı commit. Biten görev `docs/PLAN.md` içinde işaretlenir
  (uzun oturumlarda kalıcı hafıza orasıdır).
- Yeni faz başlarken görev listesi `docs/PLAN.md` dosyasına eklenir, biten fazın durumu güncellenir.
- Bir sistem basitleştirilirse sessizce atlanmaz; `docs/PLAN.md` sonuç notlarına "basitleştirildi: …" yazılır.
- Yalnızca kullanıcıya ait kararlar (mağaza hesabı, imza anahtarı vb.) durum notunda sorulur; iş durmaz.
