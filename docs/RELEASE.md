# Yayın rehberi

Oyun tek bir web derlemesidir (`dist/`); PWA olarak tarayıcıdan, Capacitor kabuğuyla Android ve iOS'tan çalışır.
Bu belge imzalı sürüm ve mağaza adımlarını anlatır. **Hesap, anahtar ve mağaza kaydı gerektiren adımlar depo
sahibine aittir**; depoda hiçbir imza anahtarı veya parola tutulmaz.

## 0. Yayından önce kesinleştirilecekler

| Karar | Nerede | Not |
|---|---|---|
| Uygulama kimliği (`appId`) | `capacitor.config.ts`, `android/app/build.gradle` (`namespace`, `applicationId`), `android/app/src/main/res/values/strings.xml` | Şu an yer tutucu: `com.teknikdirektor.app`. Mağazaya ilk yüklemeden sonra **değiştirilemez**; sahip olduğun bir alan adının tersini kullan. |
| Sürüm | `package.json` `version` (uygulama içinde görünür), `android/app/build.gradle` `versionCode` (her yüklemede +1) ve `versionName` | |
| Uygulama adı | `capacitor.config.ts` `appName`, `strings.xml`, `vite.config.ts` manifest | Mağazada aynı adın alınmamış olduğunu kontrol et. |
| Gizlilik politikası | Mağaza kaydı | Oyun çevrimdışıdır, veri toplamaz, ağ isteği yapmaz; kayıtlar yalnızca cihazdadır. Mağazalar yine de bir politika adresi ister. |

## 1. Web / PWA (GitHub Pages)

1. Depo ayarları → **Settings → Pages → Source: GitHub Actions**. (Açıldı; adres: <https://gokhan690.github.io/teknik-direkt-rl-k-oyunu/>)
2. `.github/workflows/pages.yml` her itmede `dist/` klasörünü yayımlar.
3. Özel depoda Pages ücretli plan ister ve yayımlanan site herkese açıktır.

**iPhone'da oynamak (mağaza olmadan):** yayımlanan adresi Safari'de aç → Paylaş → **Ana Ekrana Ekle**. Simgeden açınca
tam ekran çalışır; ilk açılıştan sonra internet gerekmez. Kayıtlar cihazdadır: Safari verileri silinirse gider, bu yüzden
Kayıtlar → Dışa aktar ile arada yedek al.

Yerelde denemek için:

```bash
npm run build
```

```bash
npm run preview
```

## 2. Android

### 2.1 Deneme sürümü (debug APK)

`.github/workflows/android.yml` her itmede imzasız bir debug APK derler: **Actions → Android → son koşu →
Artifacts → `teknik-direktor-debug-apk`**. Telefonda "bilinmeyen kaynaklardan kurulum" açıkken kurulabilir.

Yerelde (Node 22, JDK 21 ve Android SDK kuruluyken):

```bash
npm run android:sync
```

```bash
cd android && ./gradlew assembleDebug
```

APK: `android/app/build/outputs/apk/debug/app-debug.apk`.

### 2.2 İmzalı sürüm (Play Store)

1. **Yükleme anahtarı üret** (bir kez; dosyayı ve parolaları depoya koyma, yedeğini al):

   ```bash
   keytool -genkeypair -v -keystore upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload
   ```

2. `android/keystore.properties` dosyasını oluştur (`.gitignore` içinde olmalı):

   ```properties
   storeFile=/tam/yol/upload.jks
   storePassword=...
   keyAlias=upload
   keyPassword=...
   ```

3. `android/app/build.gradle` içine imza yapılandırmasını ekle:

   ```groovy
   def keystoreProps = new Properties()
   def keystoreFile = rootProject.file("keystore.properties")
   if (keystoreFile.exists()) keystoreProps.load(new FileInputStream(keystoreFile))

   android {
       signingConfigs {
           release {
               if (keystoreFile.exists()) {
                   storeFile file(keystoreProps["storeFile"])
                   storePassword keystoreProps["storePassword"]
                   keyAlias keystoreProps["keyAlias"]
                   keyPassword keystoreProps["keyPassword"]
               }
           }
       }
       buildTypes { release { signingConfig signingConfigs.release } }
   }
   ```

4. `versionCode` değerini artır, sonra paket üret:

   ```bash
   npm run android:sync
   ```

   ```bash
   cd android && ./gradlew bundleRelease
   ```

   Çıktı: `android/app/build/outputs/bundle/release/app-release.aab`.

5. **Play Console** (tek seferlik 25 $ geliştirici hesabı):
   - Uygulama oluştur → Play App Signing'i kabul et → `.aab` dosyasını önce **dahili test** kanalına yükle.
   - Mağaza kaydı: kısa/uzun açıklama, 512×512 simge (`public/pwa-512.png`), 1024×500 öne çıkan görsel, en az iki
     telefon ekran görüntüsü (e2e çıktıları kullanılabilir: `E2E_SCREENSHOT_DIR=shots npx playwright test`).
   - İçerik derecelendirme anketi, hedef kitle, veri güvenliği formu ("veri toplanmaz / paylaşılmaz").
   - Yeni kişisel hesaplarda üretime çıkmadan önce kapalı test koşulu (en az 12 test kullanıcısı, 14 gün) aranır.

### 2.3 Simge ve açılış ekranı

`public/icon.svg` değişirse:

```bash
node scripts/gen-icons.mjs
```

```bash
node scripts/gen-android-assets.mjs
```

## 3. iOS (App Store)

macOS + Xcode + Apple Developer Program (yıllık 99 $) gerekir; bu depoda iOS projesi **yoktur** (Linux'ta üretilip
derlenemez). Mac'te:

```bash
npm install @capacitor/ios@latest-8
```

```bash
npm run build && npx cap add ios && npx cap sync ios
```

```bash
npx cap open ios
```

Xcode'da: Signing & Capabilities → takım seç, Bundle Identifier = `appId`; yalnızca dikey yön; `App/Assets` içine
simgeler; Product → Archive → Distribute App → App Store Connect. App Store Connect'te gizlilik etiketleri ("veri
toplanmıyor"), ekran görüntüleri (6,7" ve 6,5") ve TestFlight ile deneme.

## 4. Her sürümde denetim listesi

- [ ] `npm run check`, `npm run balance`, `npm run e2e` yeşil
- [ ] Kayıt şeması değiştiyse migration + örnek kayıt var; eski sürümün kaydı yeni sürümde açılıyor
- [ ] `package.json` sürümü ve Android `versionCode`/`versionName` artırıldı
- [ ] Gerçek cihazda: yeni oyun, bir hafta ilerleme (< 2 sn), kaydet/yükle, kayıt dışa aktarma (paylaşım sayfası),
      geri tuşu, uygulamayı arka plana alıp dönme
- [ ] Mağazaya çıkmadan önce gerçek isim ve güncel kadro dosyaları (`src/worker/veri/`) çıkarıldı ya da dağıtım izni alındı; arma ve forma içermediği doğrulandı
