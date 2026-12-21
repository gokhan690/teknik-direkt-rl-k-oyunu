# V4.1 ek: API-Football veri toplama ve reyting aracı

Durum (2026-12-18): kullanıcı **API-Football Pro** üyeliğine sahiptir (7.500 sorgu/gün, 300/dk, 2023–2026 sezonları, sayfalama açık). Araç **yalnız yerel sahte sunucuyla** sınandı; bu belgenin
yazıldığı bulut ortamından gerçek API'ye **hiç sorgu atılmadı** ve atılmaz: gerçek sorgular yalnızca kullanıcının Windows bilgisayarından gider. "Sentetik testten geçti" ifadesi hiçbir yerde
"gerçek veride çalışıyor" anlamına gelmez (bkz. "Neyin doğrulanmadığı"). Bugüne kadar gerçek hesaptan yalnız 15 sorguluk bağlantı testi indirildi; toplu indirme **başlatılmadı**.

## Hızlı kurulum (Windows, 5 adım)

1. **Node.js** kurun: https://nodejs.org adresinden "LTS" sürümü (20 ya da üstü). Kontrol: PowerShell'de `node -v`. Başka bir şey kurmak gerekmez (`npm install` yok, vitest yok).
2. **ZIP'i bir klasöre açın.** Daha önce kullandıysanız aynı klasörün üstüne açın: `veri-ham\` altındaki indirilmiş veriler ve ilerleme korunur (ZIP içinde `veri-ham` olarak yalnız oyun paketi dökümü vardır).
   *(ZIP yerine depodan: `node scripts/apifootball/zip-yap.mjs <çıktı.zip> <oyun-paketi.json>` ZIP'i üretir; yalnız `scripts\apifootball` klasörü ve dökümle de çalışır.)*
3. **`BASLAT.cmd` dosyasına çift tıklayın** (içeride `scripts\apifootball\windows\baslat.cmd` çalışır). Node yoksa Türkçe yönlendirme çıkar.
4. Menüden sırayla **1** (bağlantı ve Pro testi), **2** (lig ve kulüp doğrulama), **3** (dört kulüplük pilot). İlk seferde API anahtarınız sorulur: yapıştırıp Enter'a basın (yazılan **görünmez**).
   "Şifreli kaydet (E)" derseniz anahtar bu Windows kullanıcısına özel (DPAPI) şifrelenip `%LOCALAPPDATA%\TeknikDirektorVeri\` altında, **depo dışında** saklanır. Her işlemden önce kapsam,
   tahmini sorgu sayısı, tahmini süre ve bugünkü kalan hak gösterilir; **E/H** sorulur, H derseniz hiçbir sorgu atılmaz.
5. Menü 3 bitince pilot raporu (`veri-ham\api-football\rapor\pilot.html`) tarayıcıda kendiliğinden açılır. **Sonuçları değerlendirmeden bütün veritabanını indirmeyin.** Menü **4** pilot raporu olmadan ve **pilot hedefi karşılanmadan** (reytingi gerçekten hesaplanan ve oyun verisi olan en az 100 oyuncu) açılmaz; ayrıca onay ifadesini (`TAM INDIR`) yazmanızı ister. Kota biterse ertesi gün **5** ile kaldığı yerden sürer; **6** ilerleme ve kalan hakkı gösterir.

Menü: 1 Bağlantı ve Pro üyelik testi · 2 Lig ve kulüp doğrulama · 3 Dört kulüplük pilot çalışma · 4 Bütün veritabanını indir · 5 İndirmeye kaldığı yerden devam et · 6 İlerleme ve kalan API hakkı ·
7 Oyuncuları eşleştir ve reytingleri hesapla · 8 Eski ve yeni oyuncu özelliklerini karşılaştır (HTML açılır) · 9 Oyuna aktarılacak veri paketini oluştur · 10 Kayıtlı API anahtarını sil · 0 Çıkış.
Sonraki maddeler (hepsi sorgusuz): 11 pilota 2–4 ek kulüp (önce plan) · 12 çözülmemiş kulüpler için inceleme dosyası · 13 doldurulmuş kulüp kararlarını içe aktar · 14 kulüp editör ayarı · 15 yarışma türleri (tek sorgu, isteğe bağlı) ·
16 tarihli ayrılış/geliş kaynak denetimi · 17 düşük dakikalı ama yüksek CA/değerli oyuncu denetimi · **18 CA/PA dağılım denetimi** (`cli.mjs ca-pa-dagilim`) · **19 pilot raporunu yeniden üret** (`cli.mjs pilot-rapor`; başlangıç ya da güncel kadro).

**Menü tablosu (V8 sonu):**

| No | İş | Sorgu | Kadro seçimi (B/G) | Çıktı |
|---|---|---|---|---|
| 8 | karşılaştırma raporu | 0 | evet (boş = B) | `rapor\karsilastirma.html` / `karsilastirma-guncel.html` |
| 9 | katmanlar + isim paketi | 0 | evet (boş = ikisi; yalnız konsol özeti daralır) + hoca tarihi (B/G) | `veri-yerel\kalibrasyon\*`, `veri-yerel\isimler\*` |
| 14 | kulüp editör ayarı | 0 | evet (zorunlu, varsayılan yok) | `veri-yerel\kalibrasyon\kulup-ayari.json`, `rapor\kulup-ayari.*` |
| 16 | ayrılış/geliş denetimi | 0 | evet (boş = B) | `rapor\ayrilis-denetim.*` / `ayrilis-denetim-guncel.*` |
| 17 | düşük dakika denetimi | 0 | evet (boş = B) | `rapor\dusuk-dakika-denetim.*` / `…-guncel.*` |
| 18 | CA/PA dağılımı: paket / eski-kural (V7) / **B kuralı (motorun uyguladığı)** | 0 | yok | `veri-yerel\ca-pa-dagilim.csv/.txt` (toplu; ad yok) |
| 19 | pilot raporu | 0 | evet (boş = B) | `rapor\pilot.html` / `pilot-guncel.html` |

**Başlangıç / güncel kadro seçimi (`--kip baslangic|temmuz|guncel`).** Başlatıcıda `-Kip baslangic|guncel` ile soru sormadan verilir; `-Sessiz` ve kip yoksa bayrak eklenmez (eski davranış). CLI'da bayrak yoksa davranış eskisi gibidir; bilinmeyen değer hata verir (`kipCoz`, `katman-oku.mjs`). Hangi kip hangi veriyi okur:
- **Başlangıç (`temmuz-2026`)**: `reyting-sonuc.json` (1 Temmuz başlangıç kariyeri; 2026/27 hiç kullanılmaz). **Güncel (`guncel-2026-27`)**: `reyting-sonuc-guncel.json` (süren 2026/27 sezonu en az `guncelMin` dakikayla katılır). Her iki dosya menü 7 (`rate`) ve menü 9 (`import`) ile üretilir. Güncel dosya yoksa araç başlangıca SESSİZCE düşmez: hata verir.
- **`karsilastir`, `pilot-rapor`**: kip dosyayı seçer; güncel çıktılar `-guncel` ekiyle yazılır, başlangıç dosyalarının üzerine yazılmaz. Güncel `pilot-rapor` **`pilot-ozet.json` dosyasını değiştirmez** (tam indirme kapısı başlangıç kadrosunun hedefidir).
- **`dusuk-dakika`**: güncel kipte son üç sezon bir yıl ileri kayar (2026/27, 2025/26, 2024/25); süren sezon yalnız yeterli dakikası varsa sayılır, yoksa "satır yok" görünür.
- **`ayrilis-denetim`**: ham veri (transfers + squads + paket) iki kipte aynıdır; güncel kip her olayı bugünkü (en yeni) kadro kaydına göre sınıflar: `guncel-kadroya-islenmis`, `guncel-kadroda-hala-var`, `guncel-kadroda-yok`, `bekliyor` (kadro kaydı olaydan önce alınmış), `kadro-kaydi-yok`. Satırlar elenmez; CSV'ye `guncel_kadro_durumu` sütunu eklenir. Dosyalar `-guncel` ekiyle yazılır: menü 14'ün okuduğu `ayrilis-denetim.json` değişmez.
- **`import`**: iki katman HER ZAMAN yazılır; `--kip` yalnız konsol özet satırını seçilen kadroya daraltır (kip yoksa iki özet de yazılır).
- **`kulup-ayari`**: (V8) başlatıcı `kulup-ayari.mjs`'yi doğrudan çağırır; `cli.mjs kulup-ayari` artık aynı `komutSatiri` işlevini kullanır (`--kip`, `--kalibrasyon-denetle`, `--kalibrasyonsuz-evet`; bilinmeyen kip hata verir).

**Menü 9 çıktıları ve hoca satırı.** Menü 9 bitince yerel dosyaların varlığını listeler: `gercek-isimler.json`, `isim-raporu.csv`, `gercek-isimler-lig-kimligi.json` (lig/kupa kanıt ve güven), `gercek-isimler-oyuncu-huni.csv` (oyuncu bazında eşleşme → isim → reyting → kalibrasyon, neden kodlarıyla), iki kalibrasyon katmanı, `karsilastirma.md`, `rapor\mukerrer-denetim.csv`, `rapor\ayrilis-mukerrer.csv` ve `rapor\ayrilis-denetim.csv` (son ikisi menü 16'dan; yoksa "henüz üretilmedi" yazar). Konsol özetindeki `Hoca: N yazıldı; atlanan nedenleri: …` satırında her kodun yanında açıklaması yazılır: `o-tarihte-gorevde-degil` (seçilen tarihte görevde olan hoca yok; ayrıntı `sonra-basladi` / `once-bitti` / `ikisi`), `hoca-kariyerinde-takim-yok` (hoca kayıtlarında bu takım hiç geçmiyor: takım kimliği uyuşmazlığı olabilir), `tarih-yok`, `hoca-indirilmedi`, `hoca-belirsiz`, `kulup-yazilmadi`. Hoca görev tarihi menüde seçilir: B = paket başlangıç tarihi (varsayılan), G = hoca kaydının alındığı gün (`API_FOOTBALL_HOCA_KIPI=guncel`; yalnız o çalıştırma için ortama konur, sonra eski değerine döner; `-HocaKipi guncel` ile soru sormadan).

Menü 5 yalnız **başlamış** bir işi sürdürür (pilot ya da tam indirme); hiçbir şey başlamamışsa "sürdürülecek iş yok" der, tam indirmeyi kendiliğinden başlatamaz (zamanlanmış görev de böyle).
Menü 7–9 sorgu atmaz (indirilmiş ham veriyi işler).

Sorun giderme: "betik çalıştırma devre dışı" derse `baslat.cmd` zaten `-ExecutionPolicy Bypass` (yalnız o süreç için) kullanır; ZIP'ten gelen dosyalar engelliyse PowerShell'de
`Get-ChildItem -Recurse scripts\apifootball | Unblock-File`. Durdurmak için pencerede Ctrl+C (ilerleme kaydedilir).
**Windows'ta denenmedi:** `baslat.cmd` ve `baslat.ps1` Linux ortamında çalıştırılamadı (PowerShell yok); yalnız statik denetimden geçti (`tests/apifootball/windows.test.ts`). İlk çalıştırmada
bir hata görürseniz iletiyi (anahtarsız) paylaşın.

Komut satırı eşdeğerleri (depo kökünden; anahtar `API_FOOTBALL_KEY` ortam değişkeninden): `api:test` · `api:dogrula` · `run --pilot-oto` · `run --tam` · `run --devam` · `api:status` · `api:plan` (anahtarsız; `--pilot-oto` / `--tam`) ·
`api:match` · `api:rate` · `api:import`. Başlatıcı: `baslat.ps1 -Komut test|dogrula|kimlik|pilot|pilot-tamamla|tam|devam|durum|esle|karsilastir|paket|anahtar-sil` (`-Sessiz` yalnız sorusuz komutlarla: `test`, `durum`, `devam`).

## Güvenlik (anahtar ve sorgu sınırları)

- Anahtar yalnız `API_FOOTBALL_KEY` ortam değişkeninden okunur (Node tarafı); başlatıcı bunu **yalnız çalıştırdığı sürecin** ortamına koyar ve iş bitince siler. Komut satırı argümanında,
  log/ilerleme/kuyruk/kota/hata/rapor/ham dosyalarında, çıktıda, URL'de ve **ZIP'te** bulunmaz (istek başlığında `x-apisports-key` ile gider). Hata iletileri anahtardan arındırılır (`sansurle`); `zip-yap.mjs` ortamdaki anahtar değeri içerikte bulursa ZIP üretmeyi reddeder.
- `/status` yanıtındaki hesap sahibi bilgileri (ad, e-posta) saklanmaz.
- DPAPI dosyası (`%LOCALAPPDATA%\TeknikDirektorVeri\apikey.dpapi`) yalnız aynı Windows kullanıcısı/bilgisayarda çözülür; depo içinde değildir. Menü 10 siler.
- **Sert sınırlar (kodda sabit, ayarla yükseltilemez; `ortak.mjs`):** günde en çok **7.000** sorgu (paketin günlük sınırından pay düşülerek hesaplanan değer bunu aşamaz), dakikada en çok **180** (iki sorgu başlangıcı arası ≥ 334 ms; kayan 60 sn
  penceresinde en çok 180 başlangıç), **paralel sorgu yok** (yürütücü aynı anda ikinci sorguya izin vermez).
- **Otomatik durma:** hesap askısı, anahtar reddi, hız sınırı (429) tekrarı, günlük kota, art arda 5 ağ/sunucu hatası ve **sınıflandırılamayan her hata gövdesi** işi durdurur; ilerleme saklanır, düz Türkçe neden yazılır, kör yeniden deneme yoktur
  (beklenmedik yanıtı veren istek "bekleyen" olarak park edilir; sonraki çalıştırma diğer işleri sürdürür). İnmiş ham dosya hiçbir koşulda yeniden istenmez ya da silinmez.
- Denetleyen testler: `limitler.test.ts` (sınırlar, sıralılık, durma), `kosu.test.ts` (anahtar sızıntısı dahil bütün dosyalarda tarama), `pro.test.ts` (CLI süreci çıktıları), `sizinti.test.ts`, `windows.test.ts`, `zipYap.test.ts`.
- Bu bulut ortamından gerçek API'ye istek atılmaz: testler `API_FOOTBALL_BASE` ile yerel sahte sunucuya gider.

## 1. Amaç ve sınırlar

- Amaç: API-Football hesabından (ücretsiz ya da Pro) futbolcu istatistiklerini toplamak, oyundaki futbolcularla eşleştirmek ve gerçek performanstan
  özellik **adayları** üretmek. Yalnız yerel geliştirme ve değerlendirme içindir.
- Araç yalnız geliştirici aracıdır: `scripts/apifootball/` (Node 20+, bağımlılıksız). Oyun kodu (`src/`), Android paketi, `public/` ve
  `index.html` bu aracı ya da API adresini/anahtarını **içermez** (`tests/apifootball/sizinti.test.ts` bunu denetler).
- **Pakete yazan hiçbir komut yoktur.** Reyting sonucu yalnız Git dışı `aday-katman.json` dosyası ve `api:import` ile üretilen Git dışı yerel kalibrasyon katmanıdır (§8b). Lisans izni netleşmeden API verisi
  oyun paketine, GitHub'a ya da yayımlanan pakete girmez.
- Ham ve türetilmiş bütün veri Git dışı klasördedir (varsayılan `veri-ham/api-football/`, `.gitignore` içinde `veri-ham/`).
  `API_FOOTBALL_DIR` ile değişir.
- Araç satın alma ya da abonelik işlemi yapmaz. Pro üyeliği kullanıcı tarafından alınmıştır; yeni ücretli işlem için ayrıca onay gerekir.

## 2. Kurulum (komut satırı yolu; Windows kullanıcısı için en üstteki "Hızlı kurulum" yeterlidir)

1. Node.js 20 ya da üstü (`node -v`).
2. Anahtar yalnız ortam değişkeninde. Windows başlatıcısı bunu şifreli saklayıp süreç ortamına verir; elle yapmak isterseniz (kalıcı, yeni terminal açılınca geçerli; DPAPI'den daha az güvenlidir çünkü düz metin kullanıcı ortamında durur):

```
setx API_FOOTBALL_KEY "anahtarınız"
```

Anahtar kaynak koda, loga, durum dosyasına, ham veriye ya da GitHub'a **yazılmaz**; istek başlığında (`x-apisports-key`) gider ve başlıklar
hiçbir yere kaydedilmez. `/status` yanıtındaki hesap sahibi bilgileri (ad, e-posta) saklanmadan atılır. Anahtar yoksa araç Türkçe bir hata
verip çıkış kodu 2 ile durur.

Taban adres `https://v3.football.api-sports.io/` sabittir; `API_FOOTBALL_BASE` yalnız testte (yerel sahte sunucu) kullanılır.

## 3. Komutlar

Her komut depo kökünden (ZIP'te: açılan klasörden) çalışır.

**Bağlantı ve Pro testi** (menü 1; en çok 20 sorgu, kodda sabit): `npm run api:test` — plan, günlük/dakikalık limit, defter ↔ API sayacı, 2026–2023 sezonlarının her biri, `/players` sayfa 1/3/4,
`/players/squads`, `/injuries`, `/transfers`, `/coachs`. Toplam 15 sorgu. Çıktı `baglanti-testi.md/json` ve `paket.json`. (Lig kimliği yalnız örnek sınama içindir; kademe kararı değildir.)

**Plan (sorgusuz, anahtarsız):** `node scripts/apifootball/cli.mjs plan [--pilot-oto | --tam | --dogrula | --kimlik | --pilot-tamamla | --pilot-ek N]` kapsamı, aşama aşama tahmini sorguyu, tahmini süreyi, bugünkü kalan hakkı ve taşan günleri yazar. Menü 2–5 aynı planı
çalıştırmadan önce gösterir ve E/H sorar.

**Lig ve kulüp doğrulama** (menü 2): `npm run api:dogrula` (`--tur1` yalnız Türkiye 1. kademe, `--yeniden` zorla). Yöntem §6; kulüp ↔ API takımı eşlemesi kalıcı tabloda (§6b, `node scripts/apifootball/cli.mjs kimlik`). Sonuç `ligler.json`, `ligler-dogrulama.md`, `kimlik-tablosu.json`; elle düzeltme `ligler-elle.json` (lig kimliği) ve `kulupler-elle.json` (kulüp ↔ takım).

**Pilot** (menü 3): `node scripts/apifootball/cli.mjs run --pilot-oto`. Pilot kulüpleri **kuraldan** seçilir: oyun paketinde Türkiye 1. kademede itibarı en yüksek dört kulüp (ad koda yazılmaz). Önce Türkiye 1. kademe doğrulanır (yoksa),
kulüpler API takımlarına eşlenir (eşlenemezse durur ve `kulupler-elle.json` önerir), sonra dört kulüp için 2026–2023 kadro, oyuncu sayfaları, takım istatistiği, sakatlık, teknik direktör ve transfer indirilir
(yaklaşık 100–150 sorgu; hedef: reytingi GERÇEKTEN hesaplanan ve oyun verisi olan ≥ 100 oyuncu; eşleşen sayısı hedef değildir). Bitince başlatıcı sırayla `match`, `rate`, `pilot-rapor` çalıştırır ve `rapor\pilot.html` dosyasını açar.
Pilot yarıda kalırsa (iptal, kota, kesinti) çıkış kodu 6 olur ve eşleştirme/rapora geçilmez; menü 5 sürdürür.

**Bütün veritabanı** (menü 4): `run --tam`. Kapılar (hepsi gerekli): 12 lig ve UEFA yarışmaları doğrulanmış (`dogrulandi`), pilot bitmiş, `rapor\pilot.html` var, **pilot hedefi karşılanmış** (`rapor\pilot-ozet.json`: hesaplanan ≥ 100; 118 eşleşme + 74 hesaplanan = KARŞILANMADI), plan gösterilip E denmiş ve `TAM INDIR` ifadesi aynen yazılmış. Hedef karşılanmadıysa neden, kaç oyuncu eksik olduğu ve çözüm (`run --pilot-tamamla`, `plan --pilot-ek N` ardından `run --pilot-oto --pilot-ek N`) yazılır; kullanıcı yine de başlatmak isterse ayrıca `HEDEFSIZ BASLA` ifadesini yazar (`--hedefsiz-onay "HEDEFSIZ BASLA"`): sessiz geçiş yoktur ve tercih `calisma.json`a kaydedilir.
Biri eksikse hiçbir sorgu atılmaz ve eksikler Türkçe listelenir. **Devam** (menü 5): `run --devam`; yalnız başlamış işi sürdürür.

Diğer: `npm run api:status` (ilerleme ve kalan hak), `api:match`, `api:rate`, `api:import`, `karsilastir`, `pilot-rapor` (yeni raporlar §8c), `api:probe` (eski, en çok 10 sorgu).
Seçenekler: `run --en-cok <N>`, `--bekle <sn>` (yalnız **yükseltir**; 334 ms altına inemez), `--pay-yuzde <N>` (varsayılan 5; yalnız günlük kullanımı düşürür), `--sezonlar 2026,2025,2024,2023`, `--ilerleme <N>`,
`--refresh-older-than <gün>`, `--bekleyenleri-dene`, `--strateji takim|lig|oto`, `--evet` (E/H sorusunu atlar; yalnız `devam` ve sınama için), `--pilot` (geliştirici: kimlikleri elle verir).

Çıkış kodları: 0 normal, 1 genel hata, 2 anahtar tanımsız, 3 ağ/sunucu hatası, 4 anahtar reddi ya da hız sınırı tekrarı, 5 hesap askıda, 6 pilot yarım, 7 beklenmedik hata gövdesi.

### Windows Görev Zamanlayıcısı (kaldığı yerden otomatik devam)

`gorev-kur.ps1 -Saat "09:30"` görevi kurar; görev `gunluk-calistir.cmd` → `baslat.ps1 -Komut devam -Sessiz` çalıştırır. Bu komut **yalnız başlamış** pilot/tam indirmeyi sürdürür; pilot raporu ve onay ifadesi olmadan tam indirme **başlatamaz**.
Çıktı `veri-ham\api-football\gunluk.log` dosyasına eklenir (anahtarsız). Önce menü 1 ile anahtarı "şifreli kaydet" seçeneğiyle saklayın. Kaldırma: `gorev-kaldir.ps1`.

## 4. Kota mantığı

- Sınırlar `/status` yanıtından (`subscription.plan`, `requests.limit_day`, `requests.current`) ve yanıt başlıklarından okunur (`paket.json`) ve kendi sayaç defteriyle karşılaştırılır; **kullanılabilir sorgu =
  min(7.000, `limit_day` − pay)**, pay = `limit_day × %pay` (en az 5; varsayılan %5). Pro 7.500 → 7.000 kullanılır, 500 pay kalır. Ücretsiz paket (100/gün) → 95; ücretsiz yol yalnız eski deneme içindir, hedef kullanım Pro'dur.
- **Asıl denetim kendi günlük defteridir** (`kota.json`, UTC gününe göre). Her HTTP yanıtı 1 sayılır; hata yanıtları ve `/status` da sayılır; sunucuya hiç ulaşılamayan ağ hataları sayılmaz.
  Yanıt başlıkları yalnız ek frendir (kalan ≤ 5 ise durur); gecikmeli/tutarsız olabildiğinden defter esastır.
- Hız: iki sorgu başlangıcı arası `max(334 ms, 60000 / (dakikalık sınır × 0,8))`; her kayan 60 sn'de en çok 180 başlangıç. Sorgular tek tek (sıralı) gider. 429/`rateLimit`'te 62 sn beklenir; 3 art arda 429 işi durdurur.
- API "günlük sınır doldu" derse defter o güne doldurulur ve çalışma durur; ertesi UTC günü aynı menü maddesiyle (5) kaldığı yerden sürer, hiçbir istek ikinci kez atılmaz.
- Yeniden deneme: bir istek en çok 3 kez denenir (ağ/5xx); sonra `bekleyen` olur. Plan kaynaklı ret (`errors.plan`) kalıcı "erişilemez" işaretlenir. **Sınıflandırılamayan hata gövdesi** yeniden denenmez: istek park edilir ve çalışma durur.
- **Hesap askıda (`errors.access`):** hemen durur; yanıt kaydedilmez ama deftere sayılır; `askida.json` işareti yazılır; çıkış kodu 5. Sonraki çalıştırmanın ilk işi tek `/status` olur.
- **Defteri elle tohumlama:** `API_FOOTBALL_USED_TODAY=<n>` bugünün sayacını en az `n` yapar (düşürmez); ya da `kota.json` elle düzenlenir.
- Pro'da ilk iş (paket bilgisi yoksa ya da 6 saatten eskiyse) tek `/status`; plan yüzünden reddedilmiş sezon/sayfa varsa yeniden yoklanır (`--yalniz-eksik-sezonlar` mantığı otomatik).

## 5. Klasör yapısı (Git dışı)

| Dosya | İçerik |
|---|---|
| `ham/<uç nokta>/<parametreler>.json` | Ham yanıt (başlıksız); aynı istek ikinci kez atılmaz |
| `kota.json` | Günlük defter |
| `kuyruk.json` | İstek durumları (tamam/tekrar/bekleyen/erişilemez, deneme sayısı) |
| `hatalar.jsonl` | Hata günlüğü (anahtarsız) |
| `ligler.json`, `ligler-dogrulama.md`, `ligler-elle.json`, `kulupler-elle.json` | Doğrulama sonucu (lig durumu, kulüp eşlemesi); elle düzeltmeler |
| `kimlik-tablosu.json`, `eslesmeyen-kulupler.csv`, `esleme-tani.json` | Kalıcı kulüp kimlik tablosu (§6b); çözülmemişler (elle_takim_id sütunu); AD İÇERMEYEN tanı |
| `calisma.json`, `strateji.json` | Pilot/tam indirme durumu ve onay; oyuncu sayfası stratejisi kararı |
| `rapor/pilot.html`, `rapor/karsilastirma.html` | Okunabilir raporlar (menü 3 ve 8) |
| `sezon-araligi.json`, `sayfa-siniri.json` | Plan iletisinden öğrenilen sezon aralığı ve sayfa sınırı |
| `paket.json`, `askida.json`, `pilot.json` | `/status`'tan okunan plan ve günlük limit; askı işareti; pilot seçimi |
| `probe-rapor.md`, `probe-ozet.json` | Eski ücretsiz bağlantı testi (en çok 10 sorgu) |
| `baglanti-testi.md`, `baglanti-testi.json`, `baglanti-testi/` | Pro bağlantı testi raporu ve yanıtları (en çok 20 sorgu) |
| `<API_FOOTBALL_YEREL>/kalibrasyon-katmani.json`, `karsilastirma.md/csv`, `MANIFEST.json` | `api:import` çıktısı: ad içermeyen yerel katman (varsayılan klasör `veri-yerel/kalibrasyon`, `.gitignore`'da `veri-yerel/`) |
| `oyun-paketi.json` | Oyun paketi dökümü (`npm run api:paket`) |
| `esleme.json` (kulüp eşlemesi `kulupler` alanında), `inceleme.csv`, `eslesmeyen.csv` | Eşleştirme |
| `aday-katman.json`, `deger-girdileri.json`, `reyting-sonuc.json`, `reyting-ozet.json` | Reyting çıktıları (`reyting-sonuc.json` gizli PA önerisi içerir: yalnız geliştirici) |
| `pilot-100.md`, `pilot-100.csv`, `pilot-deger.json`, `teslim-raporu.md` | Raporlar (`pilot-deger.json`: oyunun kendi işlevleriyle değer/maaş tahmini) |

Her yanıt geçici dosya + rename ile atomik yazılır; süreç her an kesilse ilerleme kaybolmaz.

## 6. Doğrulama yöntemi ve toplama sırası

**Lig ve kulüp doğrulaması kimlik büyüklüğüne bakmaz.** Her ülke için `/leagues?country=<ülke>` adayları alınır (tür `League`; ad kalıbı kadın/genç/yedek/kupa olanlar elenir); adaylar **kapsam puanına** göre (oyuncu ve puan durumu kapsamı olan sezonlar) sıralanır,
sonra aday ligin `teams?league&season=2025` takım listesi paketteki kulüplerle **bulanık ad + şehir** benzerliğiyle eşlenir (benzetilmiş adlar bir iki harf farklıdır). Kulüp kabulü: benzerlik ≥ 0,80; 0,62–0,80 arası yalnız şehir ≥ 0,85 uyuyorsa ve ikinci adaydan ≥ 0,15 önde ise.
Bir takım yalnız bir kulübe gider. Lig durumu: eşleşen/paket kulübü ≥ %75 (en az 2 kulüp) → `dogrulandi`; ≥ %45 → `supheli`; altı → `bulunamadi`; takım listesi 8'den kısa aday reddedilir; güvenli eşleşmede kalan adaylara bakılmaz (sorgu tasarrufu).
Aynı lig iki kademeye atanamaz. Sonuç `ligler.json` (lig başına kademe, API kimliği, durum, kulüp başına eşleşme) ve `ligler-dogrulama.md`. **İndirme yalnız `dogrulandi` liglerde ve eşlenmiş kulüplerde yapılır**; şüpheli/bulunamadı hiç sorgu almaz.
Elle düzeltme: `ligler-elle.json`, `kulupler-elle.json`.

**UEFA kulüp yarışmaları** (üç tane) adla değil **yapıyla** bulunur: `leagues?country=World` içinde türü `Cup`, 2023–2025 sezonlarının hepsinde oyuncu + puan durumu kapsamı olan, ulusal takım içermeyen, oyundaki ≥ 5 kulübün katıldığı yarışmalar;
tam üç tane çıkarsa `dogrulandi`, aksi halde `supheli` (indirme yok; `ligler-elle.json` içinde `_uefa` ile elle verilir).

**Kapsam:** 12 lig (altı ülke × 2 kademe) **tam**: takımlar, kadrolar, oyuncu istatistikleri (2026, 2025, 2024, 2023), takım istatistikleri, teknik direktörler, transferler, sakatlıklar. Kısa kapsam kipi **kaldırıldı**.
Avrupa havuzu (27 ülke, 90 kulüp): yalnız oyunda bulunan ve eşlenmiş kulüpler **takım bazlı** (kadro, oyuncu sayfaları, takım istatistiği, sakatlık, teknik direktör, transfer); lig geneli indirilmez.
UEFA yarışmalarının oyuncu performansı yarışma+sezon sayfalarıyla alınır.

**Oyuncu sayfası stratejisi (12 lig):** lig bazlı (`players?league&season&page`) ile takım bazlı (`players?team&season&page`) tahmini sorgu sayısına göre seçilir. Karar verilmeden önce ilk ligin lig+sezon 1. sayfası **bir kez** sorulur
(`strateji-yoklama`): gerçek sayfa sayısı ölçülür, karar `strateji.json` dosyasında saklanır (`--strateji` ile elle verilir). Lig bazlı: lig-sezon başına ≈ takım × 2 sayfa (varsayım); takım bazlı: takım-sezon başına ≈ 4 sayfa. Takım sayısı büyük ve
sayfa oranı küçük olduğundan lig bazlı varsayımla yaklaşık yarı fiyatır; yoklama yanlışsa otomatik takıma döner.

Sıra: doğrulama → (pilot) → Türkiye 1. → 2. → İngiltere → İspanya → Almanya → İtalya → Fransa (her ligde: takımlar → kadrolar → oyuncu sayfaları → takım istatistikleri → teknik direktörler → transferler → sakatlıklar) → UEFA yarışmaları → havuz kulüpleri → oyuncu profil ayrıntısı.

## 6b. Kulüp kimlik tablosu (`kimlik-tablosu.json`)

Oyundaki kulüp adları benzetilmiştir; gerçek API takım kimliğiyle eşleşmesi **kalıcı bir tabloda** tutulur ve sonraki bütün adımlar (planlayıcı, pilot, havuz, eşleştirme, içe aktarma) takım kimliğini buradan okur.
Kayıt anahtarı pakettaki kulüp anahtarıdır (`key`; yoksa `ülke|kademe|ad`). Kayıt: `apiTakimId`, `durum` (`dogrulandi` / `supheli` / `bulunamadi`), `kanit` (ad, şehir, ülke, kuruluş, kadro, geçmiş lig puanları), `toplam`, `kaynak` (`oto`, `ligler.json`, `elle`), `kilitli`.
**`dogrulandi` ve elle girilen kayıtlar bir daha yeniden karara bağlanmaz ve sorgulanmaz.** İlk çalıştırmada `ligler.json` içindeki doğrulanmış kulüp eşleşmeleri tabloya **taşınır** (korunur); kalanlar yeniden değerlendirilir.
Ham dosyalar ve ilerleme hiçbir zaman silinmez. Paket yenilenip kulüp anahtarı değişirse eski kayıt silinmez, tablodaki `eski` bölümüne taşınır.

**Kanıt modeli (yalnız isme güvenilmez).** Bir kulüp ancak şu durumlarda `dogrulandi` olur:
(A) güçlü ad benzerliği (≥ 0,80; genel ekler `fc/spor/...` atılır) **ve** en az bir bağımsız onay (şehir ≥ 0,85, kuruluş yılı, kadro örtüşmesi ≥ 5 oyuncu ve ≥ %25, ya da geçmiş sezon ligi: ülkenin lig piramidinde ≥ 2 sezon ve kademe ±1) **ve** ikinci adaydan toplam puanda ≥ 0,10 önde; ya da
(B) kesin kadro kanıtı: paket oyuncularının (benzetilmiş) soyadı + yaş uyumuyla ≥ 8 oyuncu ve ≥ %40 örtüşme, ad ≥ 0,30 ve rakip adayın kadro örtüşmesi yarısını aşmıyor.
Aksi halde `supheli` (neden kodu: `ikinci-kanit-yok`, `fark-yetersiz`, `kadro-yetersiz`, `ad-orta`, `cakisma`) ya da `bulunamadi` (`aday-yok`, `ad-zayif`). Ülke çelişirse aday elenir; paket adında olmayıp API adında olan yedek/B/kadın/genç belirteci taşıyan takımlar aday olmaz.
**Bir API takımı yalnız bir kulübe** gider (küresel atama; belirgin üstün yoksa ikisi de `cakisma` ile şüpheli). Kuruluş yılı **yalnız iki tarafta da varsa** kanıttır: oyun paketi kuruluş yılı **taşımaz** (`founded` alanı yok), bu yüzden bu kanıt şu an devre dışıdır; döküme `founded` eklenirse kendiliğinden devreye girer.

**Aşamalı arama (menü 2).** Önce diskteki veriyle sorgusuz değerlendirilir. Çözülmemiş kulüp varsa aşama aşama (her aşamada tahmini sorgu sayısı ve süre gösterilir, E/H sorulur, çalıştırma başına en çok 150 ek sorgu):
1) `teams?country=<ülke>` (ülke başına 1 sorgu: yükselen/düşen ve başka kademedeki takımlar); 2) başka lig ve sezonların takım listeleri (geçmiş lig üyeliği kanıtı; ülke başına ≤ 8); 3) en iyi iki adayın `players/squads?team=` kadrosu (soyad + yaş karşılaştırması).
Sayılar **tahmindir**; her aşamadan sonra tablo yeniden hesaplanır ve gereksiz aşama atlanır. Disk önceliklidir: ham dosya varsa sorgu atılmaz; ikinci çalıştırma 0 sorgu harcar.

**Elle çözüm.** Menü 2 sonunda çözülmemiş her kulüp için en iyi 3 aday gösterilir (`1/2/3`, `0` geç, `q` bitir); seçim `elle` + `kilitli` yazılır. Aynı bilgi `eslesmeyen-kulupler.csv` dosyasında da vardır: `elle_takim_id` sütununa takım kimliği yazıp menü 2'yi yeniden çalıştırın (ya da `kulupler-elle.json`: `{"<kulüp anahtarı ya da adı>": kimlik}`).
**`esleme-tani.json` ad içermez** (anahtar özetlenmiş; ülke kodu, kademe, durum, kanıt puanları, neden kodu, aday sayısı): sorun giderme için paylaşılabilir. Çözülmemiş kulüpler indirmede **atlanır** (plan, sayısını gösterir); lig, kimliği doğrulanmışsa kulüp eşleşmesinden bağımsız indirilir. Pilot 4 kulübün de çözülmüş olmasını ister.

**Pilot tamamlama (isteğe bağlı).** Pilot yalnız dört kulübün kendi sayfalarını indirir; oyuncuların önceki kulüplerdeki sezonları eksik kaldığı için reyting "yetersiz veri" verir. `cli.mjs run --pilot-tamamla` (menü 3 sonunda otomatik sorulur): pilot kadrosundaki **eşleşmiş** oyuncular için 2025–2023 sezonlarında diskte hiç satırı olmayan her sezon `players?id=&season=` (1 sorgu) olarak sorulur.
Sorgu sayısı disk durumundan **kesin** hesaplanır ve E/H'den önce gösterilir (`--sezonlar 2025,2024,2023`; `--tam-sezon`: satırı olan sezonlar da başka kulüp bölümü için sorulur). `plan --pilot-tamamla` yalnız maliyeti gösterir. **Pilota N kulüp daha:** `plan --pilot-ek N` sıradaki en yüksek itibarlı N kulübün maliyetini sorgusuz gösterir; `run --pilot-oto --pilot-ek N` ekler (mevcut dört kulübün verisi yeniden sorulmaz).

**PowerShell onay sorusu görünmüyordu.** Neden: başlatıcı Node çıktısını `| Out-Host` ile boruya alıyordu; satır sonu olmayan soru metni (`... (E/H): `) PowerShell satır tamponunda kalıp cevap yazılınca görünüyordu. Düzeltme: Node artık `Start-Process -NoNewWindow -Wait -PassThru` ile konsolu doğrudan devralır; ek olarak soru, çıktı terminal değilse satır sonuyla ve cevaptan önce yazılır.
Bu **Windows'ta denenmedi**; yalnız yapısal test ve sahte akımlı birim testi vardır.

**Eski sürümün üzerine güncelleme.** ZIP'i aynı klasörün üstüne açın: yalnız araç dosyaları ve `oyun-paketi.json` yenilenir; `veri-ham` içindeki ham veriler, ilerleme, kota defteri ve `kimlik-tablosu.json` korunur. Sonra menü 2'yi çalıştırın.

## 7. Eşleştirme kuralları

`api:match`: önce kulüp, sonra kulüp içinde oyuncu. Paketteki adlar gerçeklerine benzetilmiş olduğundan bulanık eşleştirme kullanılır.

- Kulüp: ülke + kademe içinde ad benzerliği (kulüp ortak sözcükleri atılır) ve kadro örtüşmesi (`0,4 × ad + 0,6 × örtüşme`); bire bir, eşik 0,55.
- Oyuncu (kadro uç noktasının gerçek biçimine göre; `players/squads` adları kısaltılmış gelir: "A. Soyad", "E. E. Soyad", "Ad Soyad", tek ad; `first`/`last` yoktur):
  - Soyad: API adının baş harf olmayan belirteçleri ve (varsa) `lastname` belirteçleri ile oyun soyadı arasında normalize (aksansız, küçük harf, ı/i, ş/ç/ğ/ö/ü katlanmış) düzenleme benzerliğinin en iyisi; çok parçalı soyadda her belirteç ve birleşik hâli denenir.
  - Ad: tam ad benzerliği ya da baş harf uyumu; baş harf uyuşmazlığı tek başına ret değildir (benzetme baş harfi değiştirmiş olabilir), yalnız puanı düşürür.
  - Ağırlıklar: ad %55 (soyad 0,75 + ad 0,25), doğum %22, mevki %8, forma no %7 (uyuşmazlık 0,3; numara değişebilir), uyruk %8. Mevki uyuşmazlığı iki saha çizgisi arasında 0,5, kaleci ile saha arasında 0.
  - Doğum: kadro yanıtında yalnız `age` vardır, `yıl − yaş` ±1 yanılır; ±1 tam uyum sayılır (0,85), ±2 zayıf, fazlası 0. Kesin `birth.date` varsa yıl **ve** gün-ay oyundaki `born`+`bd` ile karşılaştırılır: uyum güçlü kanıttır (soyad ≥ 0,6 ise skor en az 0,9), çelişki adayı eler.
  - Kabul: skor ≥ 0,80 ve soyad ≥ 0,70; soyad 0,60–0,70 arasındaysa yalnız kesin tarih uyumuyla ya da (forma numarası + doğum yılı ±1) birlikte. Doğum bilgisi olmayan oyun oyuncusu yalnız forma numarası uyarsa (ya da ad-soyad neredeyse birebirse) otomatik; aksi hâlde incelemeye. Adaş: iki aday hem skor (< 0,08) hem soyad (< 0,05) olarak yakınsa inceleme listesine düşer.
  - Kulüp: ad benzerliği ≥ 0,85 ve ülke + kademe tutuyorsa kadro örtüşmesi az ya da sıfır olsa da kabul edilir; örtüşme rapora yazılır. `match` çıktısı kulüp başına **güncel kadro örtüşmesini** (oyun kulübü oyuncularından kaçı API güncel kadrosunda) verir.
- Bir API kimliği yalnız bir oyun oyuncusuna, bir oyun oyuncusu yalnız bir API kimliğine bağlanır; iki oyuncu aynı kimliği istiyorsa fark yeterli
  değilse ikisi de incelemeye gider.
- **Kimlik tablosu (kalıcı kulüp eşlemesi).** `veri-ham/kimlik-tablosu.json` varsa ve kaydı `durum: 'dogrulandi'` + `apiTakimId` taşıyorsa o oyun kulübü **zorla** o API takımına bağlanır (`kulupler[].kaynak: 'kimlik-tablosu'`, `apiTakimId`); bu API takımları ad tabanlı eşleştirmeden çıkarılır, kadrosu diske inmemiş lig atlanmaz. Tablo yoksa eski davranış aynen sürer. Tablo yereldir; katman ve ZIP'e isim girmez.
- Eşleşmeyen API oyuncusu pakete **eklenmez**, `eslesmeyen.csv`'de raporlanır. Eksik alan mevcut veriyi silmez (eşleştirme girdiyi değiştirmez).

## 8. Reyting motoru

> **v4.1 yeniden tasarım (bu bölümün eski ayrıntılarının üstündedir).** Referans artık indirilen örneğin içinden değil, **sabit mevki öncelleri** (GK/CB/FB/DM/CM/WM/AM/ST) ve pakette ≥40 oyunculuk "çekirdek kadro" eğrilerinden gelir; örnek ölçek düzeltmesi yalnız ≥150 satır ve ≥12 takımda (0,7–1,4 kıskaç) uygulanır, aksi hâlde öncel kalır: reyting dünya çapında tutarlıdır, dört kulübe göre göreli değildir (öncellerin kendisi ölçülmemiş varsayımdır). Takım gücü (`teams/statistics`), lig/rakip düzeyi, yaş, sezon güncelliği, penaltısız gol (penaltı dönüşümü (gol+0,78·6)/(atış+6)) ve örneklem büyüklüğü hesaba katılır. Aday = mevcut + R·(x̂ − mevcut) (Bayes harmanı); eşik |Δ|≥2; ölü bant yok. Hazırlık maçları ağırlık 0 (`API_HAZIRLIK_DAHIL=1` / `--hazirlik-dahil` ile 0,3), kupa 0,7. Mükerrer (aynı oyuncu+sezon+takım+lig tek sayılır; farklı takım altında birebir aynı vektör ≥90 dk = şüpheli, dakika bir kez sayılır ve doğru kulüp KANITLA seçilir: kadro, transfer tarihi/sezon aralığı, önceki-sonraki sezon takım geçmişi, takım-lig üyeliği (`kulup-kaniti.mjs`); kayıt alınma tarihi ve takım kimliği kanıt DEĞİLDİR. Kanıt tek kulübü gösteriyorsa o tutulur ve gerekçe raporlanır; çelişki ya da kanıt yoksa satır hiçbir takıma yazılmaz, "şüpheli (kulüp belirsiz)" olarak ayrı listelenir ve takım gücü düzeltmesi nötr kalır; gerçek sezon içi transfer korunur), milli takım ve bilinmeyen kıta kupası satırları ayrı sınıflanır; pilot-tamamla (`players?id=&season=`) kayıtları ek satır olarak okunur ve aynı anahtarla tek sayılır.
>
> **Koruma (özellik bazında).** Eski "editör/atıflı profil" toptan engeli kaldırıldı. Üretilmiş değerler kanıtla güncellenir; kaynaklı ölçümler yalnız mevcut değer %80 kanıt aralığının dışındaysa ve köken "ölçülen" ise aşılır; dolaylı özellik kaynaklı değeri aşmaz. Az dakikada (<900 etkin) düşürme yok, genç+eski veri düşürme yok, yaşlı+eski veri yükseltme yok. CA bileşiği yalnız bilgi amaçlıdır (`uygulanir:false`).
>
> **Santrfor vakası** (5.530 dakikada 55 gol): eski araç hedef dağılımı karışık mevkili tüm saha oyuncularından kuruyor, referansı örneğin içinden alıyor, z'yi sıfıra büzüyor ve ±60 adım sınırı uyguluyordu; güçlü dört kulüplük örnekte bu, 184 olan bitiriciliği 124'e çekiyordu. Yeni tasarımda aynı girdi 172–179 bandına yükselir (sentetik yeniden üretim; gerçek satırlarla doğrulama kullanıcı verisi gerektirir).
>
> **Köken sayıları:** tek doğruluk kaynağı `reyting.mjs ozellikSayilari()`; **TASARIM** sınıfı (doluluktan bağımsız) ve **ETKİN** sayı (alan doluluğuna göre bugün gerçekte hesaplanan) aşağıdaki bölümde, ikisi etiketli ve birlikte verilir. Raporlar ve `rate --tablo` aynı işlevden okur. Eski tablolardaki 6/23/25 ve 8/16/30–6/14/34 karışıklığı kaldırıldı: 8/16/30 yalnız tasarım sınıfıdır.

`api:rate` (`reyting.mjs`, saf fonksiyonlar). Çıktı yalnız **aday**tır (`aday-katman.json`); pakete yazılmaz.

**Sezon seçimi.** Erişilebilen son 3 sezon; kariyer başlangıcından (paketten okunur, 2026-07-01) **önce biten** sezonlar. Sezon bitişi başlangıçtan
sonraysa sezon dışlanır ("kariyer-baslangicindan-sonra"; bitiş tarihi bilinmiyorsa yıl kuralı: yıl < başlangıç yılı). Ağırlık (yeniden eskiye, erişilen
sezon sayısına göre yeniden normalize): orta yaş 0,5/0,3/0,2; ≤22 yaş 0,65/0,25/0,10; ≥31 yaş 0,45/0,30/0,25. Ücretsiz paket yalnız 2022–2024'e izin
verdiğinden **en güncel sezon 2024/25'tir; veri bayattır** (oyun 2026 yazında başlar). Raporlar bunu `eskiVeri` bayrağıyla işaretler.

**Birleştirme.** Bir oyuncunun sezonu yarışma başına ayrı satırdır; aynı sezonun satırları toplanır (dakika ağırlıklı), 0 dakikalı satırlar atılır.
Kaynak alanı API'de `null` ise 0 sayılmaz, "bilinmiyor" olur. Bir alanın seyrek olup olmadığı sabit bir yoklamaya değil, **indirilen gerçek veriden ölçülen doluluğa** bakar (aşağıda "Alan doluluğu ölçümü"); ölçüm yoksa temkinli yedek kullanılır ve raporda "ölçülmedi" yazar.
`passes.accuracy` API'de bazen YÜZDE (ör. 82), bazen İSABETLİ PAS SAYISI (ör. 1230) gelebilir. `pasIsabetCoz(accuracy, passes.total)` iki biçimi ayırır: yalnız yüzde olarak makulse (30–100 ve sayı olarak makul değilse) yüzde, yalnız sayı olarak makulse (≤ toplam ve oran ≥ 0,30) sayı; ikisi de makulse (ör. 80 ve toplam 90) ya da hiçbiri değilse **belirsiz: değer kullanılmaz** (tahmin edilmez). Gerçek veride hangi biçimin geldiği `doluluk.json` `pasIsabetBicimi` alanında sayılır; yine de gerçek veriyle doğrulanmalıdır.

**Normalize.** Her sayı 90 dakikaya çevrilir (`npGol90`, `sut90`, `isabetliSut90`, `kilitPas90`, `mudahale90`…) ya da oran alınır (pas isabeti, çalım oranı,
ikili oranı, kurtarış oranı). Referans dağılım: toplanan veriden (mevki grubu × lig sınıfı) ortalama ve sapma (≥ 450 dakikalık sezon kayıtları, grup başına ≥ 30).

**Formül.** Özellik z-puanı = bileşen z'lerinin ağırlıklı ortalaması; her sezon z'si `dakika / (dakika + 900)` ile **büzülür**; sezon ağırlıklarıyla birleşir;
lig sınıfı kayması eklenir; yüzdelik = Φ(z); hedef değer = oyunun **kendi** özellik dağılımının (mevki grubu: kaleci / saha) o yüzdeliği. Ölçülen özellikte
aday = hedef; dolaylı özellikte aday = mevcut + 0,4 × (hedef − mevcut). Değişim üst sınırı: ölçülen ±60, dolaylı ±30 (10..200 ölçeğinde). Toplam ham dakika
< 270 ise "yetersiz veri" (hiç aday yok). Örnek: 30 dakikada 2 gol atan oyuncu yetersiz veri sayılır.

Lig sınıfı kayması (z birimi; **ölçülmemiş varsayım**): A (büyük beş ülkenin 1. kademesi) +0,35; B (orta ülkelerin 1. kademesi) +0,10; C (diğer 1. kademeler ve
büyük beşin 2. kademesi) 0; D (diğer 2. kademeler) −0,25; E (bilinmeyen/kupa) −0,20.

**Kaleci** ayrı değerlendirilir: yalnız kaleci özellikleri (kurtarış oranı, yenilen gol, pas) ve ortak sakatlık özellikleri; saha özelliklerine aday verilmez.

**CA / PA.** CA adayı: API maç puanı (%40) + mevki bileşiği (%60) → oyunun CA dağılımına eşlenir; mevcut CA'ya doğru `caKatsayi 0,5 × dakika ağırlığı`
kadar çekilir, en çok ±15. **PA performanstan türetilmez**; yalnız yaş ve CA'ya göre "tahmin" etiketli öneri (`paOnerisi`): mevcut PA'nın altına inmez, +10'u aşmaz,
CA'nın altına düşmez. PA `aday-katman.json`'a, `deger-girdileri.json`'a ve arayüze **yazılmaz**; yalnız `reyting-sonuc.json` ve pilot raporunun "Gizli (yalnız geliştirici)" bölümünde bulunur.

**Katman uygulanırken gizli PA (motor, `datapack/localCalibration.ts`; kullanıcı kararı 19 Aralık).** CA artınca PA aynı miktarda KAYMAZ ve CA hiçbir zaman PA'yı aşmaz. ≥24 yaşta PA sabittir (CA, PA'da durur).
≤23 yaşta PA yalnız GÜÇLÜ kanıtla yükselir: son sezonlarda en az 2 düzenli (≥1200 dk) sezon × kalibrasyonun paket tahminine göre CA kazancı ≥ `strongMin`. Dakika kaynağı ÖNCE katmanın isteğe bağlı `sure` alanıdır (§8b; API'den toplanan dakika, maç ve reyting), `sure` yoksa ya da hiçbir sezonunun dakikası bilinmiyorsa `Player.rec` (paket sezon satırları; pakette dakikası bilinen oyuncu azdır). Bilinmeyen dakika (−1) kanıt sayılmaz. `sure` varsa performans sürekliliği de kanıtı ölçekler: son sezonlarda reytingin düzeyi ve sezonlar arası kararlılığı (en az 2 sezon, her biri ≥900 dk, reytingi bilinen) kanıtı en çok ±%20 güçlendirir ya da zayıflatır; reyting bilinmiyorsa ya da yeterli sezon yoksa çarpan tam 1 (nötr: ceza yok), tek başına kanıt yaratmaz (süre ve kazanç yoksa 0);
artış en çok "kalibre CA + yaşa ve mevkiye göre beklenen kalan gelişim × kanıt gücü" kadardır ve `maxRaise` ile sınırlıdır; PA asla düşmez. Kanıt zayıfsa PA sabit kalır ve gencin gelişim alanı sıfırlanmaz:
CA artışı, CA'yı yaşa göre beklenen en az alanın altında tutacak kadar küçülür, ama kalibrasyon öncesi CA'nın altına çekilmez (alan zaten küçükse eski CA korunur). Geç gelişen (düşük CA, düzenli süre, hızlı kazanç) PA kazanır; erken zirve yapan (kazançsız) kazanmaz.
Katsayılar `balance.ts` `calibPotential`; editör kulüp ayarında (`kulup-ayari.mjs`) PA varsayılan olarak değişmez. Katman `sure` alanını `iceaktar.mjs` yazar (§8b); alan yoksa davranış eskisi gibidir (yalnız `rec`). `sure` yalnız yeni oyun kurulurken okunur, kayıt durumuna girmez (kayıt şeması değişmez); katman özeti (`digest`) alanı kapsar. Menü 18 aynı önceliği kullanır. Reyting eşikleri (`ratingLow/High`, `spreadFull/Zero`, `perfNeutral`, `perfSwing`) TASARIM VARSAYIMIDIR: lig ve mevkiye göre reyting farkları ölçülmedi; gerçek API verisiyle doğrulanmadı.

**Bayat veri korumaları** (hepsi `AYAR` tablosunda; katsayılar ölçülmemiş varsayımdır):

| Kural | Katsayı / davranış |
|---|---|
| Bayatlık: veri yaşı = kariyer başlangıç yılı − en yeni kullanılabilir sezon yılı (2024 verisi, 2026 başlangıcı → 2) | adım çarpanı 1 yıl: 1,0; 2 yıl: 0,7; 3 yıl: 0,5; ≥4 yıl: 0,35. Hem yaklaşma katsayısı hem değişim sınırı bununla çarpılır |
| Yaş eğrisi | yaş ≤ 23 ve veri ≥ 2 yıl eski: özellik/CA **aşağı çekilmez** ("genc-oyuncu-eski-veriyle-asagi-cekilmez"); yaş ≥ 31 ve veri ≥ 2 yıl eski: **yukarı çekilmez** |
| Lig değişikliği | her sezon kendi ligin sınıfıyla (A–E kayması) değerlendirilir; yani eski lig kalitesi eski sezona uygulanır |
| Az dakika (sakat/yedek) | ağırlıklı etkin dakika < 900 ise aday mevcut değerin **altına inmez** ("az-dakika-dusurme-yok"); yükselmeye izin vardır |
| Zayıf kanıt | bileşik \|z\| < 0,4 ise hiç değişiklik yazılmaz |
| Eksik veri | `null`/boş alan sıfır **değildir**: o metrik hesaplanmaz, ağırlığı diğer metriklere dağılır; en ağır bileşen yoksa özellik aday üretmez. Gerçek 0 (örn. bilinen 0 şut) bilgidir ve işlenir |

**Gerekçe kaydı.** Her aday (ve CA adayı) `gerekce` taşır: kullanılan metrikler, her metrik için API alanı, sezon, 90 dakika değeri ve z, mevki yüzdeliği, hedef değer,
yaklaşma katsayısı, bayatlık çarpanı, uygulanan adım sınırı ve devreye giren kısıtlar. Pilot raporu bunu "hangi değişiklik hangi istatistikten" olarak yazar.

**Koruma.** `profBasis` editör/atıflı olan oyuncularda ve pakette kaynaklı alanlarda (`givenAttrs`, `imported`) aday üretilir ama `uygulanir: false`
yazılır (yalnız fark raporlanır). Eksik/null API alanı aday üretmez, mevcut değer silinmez.

**Güven ve aralık (v4.1 Pro).** Her aday (ve CA adayı) `guven` ve `aralik` taşır. `guven = dakika/(dakika+900) × bayatlık çarpanı` (0..1; etkin dakika = sezon ağırlıklı dakika). Aralık: bileşik z'nin standart hatası
`se = 1/√(1 + etkinDakika/900)`; **%80 aralık** z ± 1,2816·se değerlerinin aynı mevki dağılımı, aynı yaklaşma katsayısı ve aynı adım sınırından geçirilmiş alt/üst hedefleridir; aralık her zaman adayı içerir ve 10..200 içinde kalır
(`tests/apifootball/kalibrasyon.test.ts`). Bu bir **ölçülmemiş yaklaşım**dır: gerçek veride aralığın kapsama oranı sınanmadı. Mevki ve lig düzeyi normalizasyonu (mevki grubu × lig sınıfı referansı, A–E kayması), dakika eşiği (270 ham dakika altı
yetersiz; 900 etkin dakika altı düşürme yok; 450 dakikalık referans) ve eski sezon ağırlığı v4.1 öncesinden korunmuştur.

### Köken tablosu (54 özellik): tasarım ve etkin sayı

Özellik sayısı: 53 `ATTR_KEYS` + 54. gizli görünüm özelliği `injuryProne` (sakatlığa yatkınlık). Liste `attrs.ts` ile aynı kalır (test denetler).

- **TASARIM sınıfı** (`KOKEN`): hangi özelliğin API'den ölçülebileceği, doluluktan bağımsız kararıdır: **8 ölçülen, 16 dolaylı, 30 ölçülemez**. 8/16/30 yalnız budur.
- **ETKİN sınıf** (`etkinTanim`): tasarım + alan doluluğu. En ağır bileşeni **%30'dan seyrek** (dakika-ağırlıklı) olan özellik için güvenilir bir ALTERNATİF tanım varsa o kullanılır (köken dolaylı, 0,4 katsayı, güvenilirlik düşük); yoksa özellik kapanır ("seyrek": aday üretilmez, mevcut değer kalır; uydurma yok).
- **Doluluk kaynağı.** Kullanıcının diskindeki GERÇEK indirilen veriden ölçülür (`cli.mjs doluluk`, `reytingHesapla` her çalışmada yeniler → `doluluk.json`). Eski sürümün sabit `ALAN_DOLULUK` tablosu, 76 satırlık küçük bir ilk yoklamadan kalma değerdir ve **güvenilir temel değildir**: yalnız ölçüm yokken (ya da örnek bir mevki grubunda 200 satırın altındaysa) temkinli yedek olarak kullanılır ve bu durum raporda/tabloda "ÖLÇÜLMEDİ" diye yazılır. Aşağıdaki sayılar **ölçüm yokken (yedek)** üretilen sayılardır; gerçek veri indirilince etkin sayı değişebilir (ör. `passes.accuracy` dolu çıkarsa `passing` ve `technique` ana tanımla yeniden açılır; etkin sayı tasarıma yaklaşır).
- **Alternatif kararları** (futbol mantığı ve ölçülen doluluk şartıyla; alternatifin tüm bileşenleri yeterince dolu olmalıdır):
  - `passing`: alternatif **YOK, pas isabeti seyrekken KAPALI kalır**. Kilit pas pas isabetini/pas becerisini değil yaratıcılığı ve rolü ölçer (savunmacı ve geri oyun kurucuda sistematik yanlış sonuç verir). `passes.accuracy` ölçümde dolu çıkarsa ana tanımla kendiliğinden açılır.
  - `ballControl`: yalnız **çalım başarı oranı** (0,6; en az 15 deneme, oran mevki öncülüne büzülür, 40 deneme ağırlığıyla) ve **başarılı çalım/90** (0,4); güvenilirlik **düşük**, topu taşıma becerisinin zayıf vekili. Çalım alanları seyrekse bu da kapanır. Çalım başarı oranı bütün özelliklerde aynı eşik ve büzülmeyle okunur.
  - `technique`: alternatif **YOK, kapalı kalır**. Kilit pas ve başarılı çalım iki rol-bağımlı hacim sayısıdır; karışımları teknik beceriyi ölçmez.
  - `distribution` (kaleci): alternatif **YOK, kapalı kalır**. Kalecinin pas sayısı ya da kilit pası dağıtım becerisini ölçmez (takım tarzına ve savunma hattına bağlıdır); yalnız pas isabeti uygundur.
- Tablo, formüller, mevki ve alan doluluğu: `node scripts/apifootball/cli.mjs rate --tablo` (diskteki ölçümle) ve HTML raporun "54 özellik" bölümü. Aşağıdaki blok `ozellikTablosu(null)` çıktısıdır (**ölçüm yokken yedek**); `tests/apifootball/doluluk.test.ts` bu bloğun işlevle birebir aynı olduğunu denetler.

<!-- OZELLIK-TABLOSU:BASLA -->
| Özellik | API alan(lar)ı | Formül | Köken | Güvenilirlik | Mevki | En az örnek |
|---|---|---|---|---|---|---|
| finishing | goals.total, penalty.scored, shots.on, shots.total | Penaltısız gol/90 (hacim), isabetli şut/90 ve şut başına penaltısız gol (şut sayısıyla büzülmüş) mevki tabanına göre z; mevkideki yüzdelik oyunun aynı mevki-sınıf eğrisine eşlenir. Penaltı bitiriciliğe girmez (ayrı özellik). | ölçülen | orta | orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 1140 etkin dakikada |
| longShots | — | API şut mesafesi vermez; şut hacmi uzaktan şut yeteneği değildir. | ölçülemez (mevcut değer kalır) | yok | — | — |
| passing | passes.total, passes.accuracy, passes.key | Pas isabeti % (mevki tabanı) ve kilit pas/90. Pas SAYISI girmez: takım tarzı ve role bağlıdır, beceri değildir. KAPALI: alternatif savunulamaz: kilit pas pas isabetini/pas becerisini değil yaratıcılığı ve rolü ölçer (savunmacı ve geri oyun kurucuda sistematik yanlış sonuç verir); yalnız pas isabeti uygundur. | ölçülemez (veri seyrek) | yok | savunma, orta saha, forvet | aday üretilmez (alan seyrek) |
| crossing | — | API orta sayısı/isabeti vermez; asist ve kilit pas ortaya özgü değildir. | ölçülemez (mevcut değer kalır) | yok | — | — |
| dribbling | dribbles.success, dribbles.attempts | Başarılı çalım/90 ve çalım başarı oranı; mevki tabanına göre z (kanat/forvet rolü tabanı yükseltir). | ölçülen | orta | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 900 etkin dakikada |
| firstTouch | — | API top kontrolü/ilk dokunuş vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| tackling | tackles.total, duels.total, duels.won | Müdahale/90 (takımın savunma yüküne göre düzeltilmiş) ve ikili kazanma oranı; yalnız savunmacı ve orta saha. | ölçülen | orta | savunma, orta saha | 270 ham dakika; kanıtın yarısı ≈ 760 etkin dakikada |
| marking | tackles.interceptions, tackles.total, duels.total, duels.won | Pas arası, müdahale ve ikili oranı (zayıf vekil; birebir markaj ölçülmez). | dolaylı | düşük | savunma, orta saha | 270 ham dakika; kanıtın yarısı ≈ 800 etkin dakikada |
| heading | — | API hava topu ikililerini ayırmaz (ikili toplamı yer + hava). | ölçülemez (mevcut değer kalır) | yok | — | — |
| setPieces | — | API duran top verisi vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| decisions | — | Zihinsel özellik; istatistikle ölçülmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| composure | — | Zihinsel özellik; istatistikle ölçülmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| positioning | tackles.interceptions, tackles.blocks | Pas arası ve blok/90 (savunma yerleşimi için zayıf vekil). | dolaylı | düşük | savunma, orta saha | 270 ham dakika; kanıtın yarısı ≈ 1000 etkin dakikada |
| offTheBall | shots.total, goals.total, penalty.scored | Şut/90 ve penaltısız gol/90 (pozisyona girme için zayıf vekil). | dolaylı | düşük | orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 1200 etkin dakikada |
| vision | passes.key, goals.assists | Kilit pas/90 ve asist/90 (takımın hücum gücüne göre düzeltilmiş; yaratıcılığın vekili). | dolaylı | düşük | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 1540 etkin dakikada |
| workRate | duels.total, tackles.total, tackles.interceptions | İkili, müdahale ve pas arası/90 (savunma çalışma hacmi; role ve takıma bağlı). | dolaylı | düşük | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 650 etkin dakikada |
| teamwork | — | Zihinsel özellik; istatistikle ölçülmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| aggression | fouls.committed, cards.yellow, cards.red | Yapılan faul ve kart/90. | dolaylı | düşük | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 1300 etkin dakikada |
| pace | — | Fiziksel özellik; istatistik ölçmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| acceleration | — | Fiziksel özellik; istatistik ölçmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| stamina | — | Oynama süresi teknik direktör tercihidir; dayanıklılığı ölçmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| strength | duels.total, duels.won | İkili kazanma oranı (güç için zayıf vekil). | dolaylı | düşük | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 900 etkin dakikada |
| jumping | — | Fiziksel özellik; istatistik ölçmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| agility | — | Fiziksel özellik; istatistik ölçmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| reflexes | goals.saves, goals.conceded | Kurtarış oranı = kurtarış / (kurtarış + yenilen gol); şut kalitesi ve savunma ölçülmediği için düşük güven. | ölçülen | düşük | kaleci | 270 ham dakika; kanıtın yarısı ≈ 2500 etkin dakikada |
| handling | goals.saves, goals.conceded | Kurtarış oranı (reflekslerle aynı kanıt; ortak çarpanla azaltılır). | dolaylı | düşük | kaleci | 270 ham dakika; kanıtın yarısı ≈ 2500 etkin dakikada |
| oneOnOnes | — | API birebir pozisyon verisi vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| aerial | — | API kaleci hava topu vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| distribution | passes.total, passes.accuracy | Kalecinin pas isabeti % (alan çoğunlukla boştur). KAPALI: alternatif savunulamaz: kalecinin pas SAYISI ya da kilit pası dağıtım becerisini ölçmez (takım tarzına ve savunma hattına bağlıdır); yalnız pas isabeti uygundur. | ölçülemez (veri seyrek) | yok | kaleci | aday üretilmez (alan seyrek) |
| shotPower | — | API şut hızı vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| ballControl | dribbles.attempts, dribbles.success | ALTERNATİF (pas isabeti alanı seyrek): çalım başarı oranı (en az 15 deneme; oran mevki öncülüne büzülür) ve başarılı çalım/90 (baskı altında topu taşıma/koruma becerisinin zayıf vekili); güvenilirlik düşük, 0,4 katsayıyla yaklaşır. Alan yeterince doluysa uygulanır. | dolaylı (ALTERNATİF tanım: ana bileşen seyrek) | düşük | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 920 etkin dakikada |
| longPassing | — | API pas uzunluğu vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| throughBalls | — | API ara pasını ayırmaz (kilit pas daha geniştir). | ölçülemez (mevcut değer kalır) | yok | — | — |
| penalties | penalty.scored, penalty.missed | Penaltı dönüşümü = (gol + 0,78×6) / (atış + 6) → z = (dönüşüm − 0,78) / 0,10; en az 4 atış. Penaltı atan oyuncu bu özellikte ölçülür. | ölçülen | yüksek | saha oyuncuları (en az 4 penaltı atışı) | 4 atış; yarı-güven ≈ 8 atış |
| corners | — | API korner verisi vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| slidingTackle | — | API müdahale türünü ayırmaz. | ölçülemez (mevcut değer kalır) | yok | — | — |
| technique | passes.key, dribbles.success, passes.total, passes.accuracy | Kilit pas, çalım ve pas isabeti (zayıf vekil). KAPALI: alternatif savunulamaz: kilit pas ve başarılı çalım iki rol-bağımlı hacim sayısıdır; karışımları teknik beceriyi ölçmez. | ölçülemez (veri seyrek) | yok | savunma, orta saha, forvet | aday üretilmez (alan seyrek) |
| balance | — | Fiziksel özellik; istatistik ölçmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| naturalFitness | /injuries | Sezon başına sakatlık kaydı sayısı (/injuries); yalnız o lig-sezonda yanıt doluysa. | dolaylı | düşük | tümü | /injuries yanıtı dolu olan her sezon |
| physicality | duels.total, duels.won, fouls.committed | İkili kazanma, ikili hacmi ve faul (zayıf vekil). | dolaylı | düşük | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 800 etkin dakikada |
| concentration | — | Zihinsel özellik; istatistikle ölçülmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| leadership | — | Zihinsel özellik; kaptanlık sayısı kanıt değildir. | ölçülemez (mevcut değer kalır) | yok | — | — |
| flair | dribbles.attempts, dribbles.success | Çalım denemesi ve başarılı çalım/90. | dolaylı | düşük | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 680 etkin dakikada |
| bravery | fouls.drawn, duels.total | Kazanılan faul ve ikili hacmi/90 (zayıf vekil). | dolaylı | düşük | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 650 etkin dakikada |
| anticipation | tackles.interceptions, duels.total, duels.won | Pas arası/90 ve ikili oranı. | dolaylı | düşük | savunma, orta saha | 270 ham dakika; kanıtın yarısı ≈ 830 etkin dakikada |
| determination | — | Zihinsel özellik; istatistikle ölçülmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| discipline | cards.yellow, cards.red, fouls.committed | Kart ve yapılan faul/90 (az = yüksek disiplin; yön eksi). | ölçülen | orta | savunma, orta saha, forvet | 270 ham dakika; kanıtın yarısı ≈ 1300 etkin dakikada |
| pressure | — | Zihinsel özellik; istatistikle ölçülmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| commandCrosses | — | API kaleci orta kontrolü vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| gkPositioning | — | Yenilen gol takım savunmasına bağlıdır; şut sayısı verilmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| rushingOut | — | API kaleci çıkışı vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| footwork | — | API kaleci ayak oyunu vermez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| penaltySaving | — | Kalecinin karşılaştığı penaltı sayısı verilmez. | ölçülemez (mevcut değer kalır) | yok | — | — |
| injuryProne | /injuries | Sezon başına sakatlık kaydı: yatkınlık = 5 + 1,2 × kayıt/sezon (1–20); yalnız sakatlık yanıtı doluysa. Yüksek = kötü. | dolaylı | düşük | tümü | /injuries yanıtı dolu olan her sezon |

TASARIM sınıfı (doluluktan bağımsız): ölçülen 8, dolaylı 16, ölçülemez 30. Toplam 54.
ETKİN sayı (alan doluluğuna göre bugün gerçekte hesaplanan; ÖLÇÜLMEDİ: indirilen veriden doluluk ölçülemedi, temkinli yedek (eski küçük yoklama) kullanıldı): ölçülen 6, dolaylı 15 (bunun 1 tanesi seyrek ana bileşen yerine ALTERNATİF tanımla), ölçülemez 33 (bunun 3 tanesi veri seyrek olduğu için; kalanı API'nin ölçmediği özellikler: mevcut değer kalır). Toplam 54.
Güvenilirlik: yüksek 1, orta 4, düşük 16, yok (ölçülemez) 33.
<!-- OZELLIK-TABLOSU:BITIS -->

Not: "ölçülen" etiketi, ilgili istatistiğin ilgili özelliği doğrudan temsil ettiği tasarım varsayımıdır; futbol açısından geçerliliği ölçülmemiştir.

### Alan doluluğu ölçümü (`cli.mjs doluluk`, `npm run api:doluluk`)

İndirilen yerel veriden (sorgu atmaz) her API istatistik alanı için: satır sayısı, dolu satır oranı ve **dakika-ağırlıklı doluluk** (dolu satırların dakikası / toplam dakika); saha ve kaleci ayrı, lig sınıfı (A–E, KA–KC) ve sezona göre kırılımla. Sayım birimi tekilleştirilmiş, hesaba giren (hazırlık/milli takım hariç) oyuncu-sezon-takım-lig satırıdır. Çıktı AD İÇERMEZ: `doluluk.json` ve okunur `doluluk.md` (veri klasöründe). Pilot raporu ve `rate --tablo` bu dosyayı okur. Karar ölçüsü dakika-ağırlıklı orandır, eşik `AYAR.seyrekEsik` = %30. Gerçek Pro verisindeki doluluk oranları **henüz ölçülmedi** (bu ortamda gerçek veri yok); kullanıcı pilotu indirip komutu çalıştırınca sayılar çıkar.

## 8b. İçe aktarma ve iki yerel kalibrasyon katmanı (`npm run api:import`, menü 9)

Girdi: `oyun-paketi.json` (`npm run api:paket`) + `esleme.json` (`npm run api:match`); `import` reytingi **iki kipte** yeniden hesaplar ve şunları **Git dışı** `veri-yerel/kalibrasyon/` (ya da `API_FOOTBALL_YEREL`) klasörüne yazar:

| Dosya | İçerik |
|---|---|
| `kalibrasyon-katmani.json` | kip `temmuz-2026`: kariyer başlangıcı 1 Temmuz 2026; **yalnız 2025/26 ve öncesi** sezonlar. 2026/27 satırı eklense de bu dosya DEĞİŞMEZ (testle sabit) |
| `kalibrasyon-katmani-guncel.json` | kip `guncel-2026-27`: süren 2026/27 sezonu da kullanılır (oyuncunun o sezondaki toplam dakikası en az `AYAR.guncelMin` = 270 ise); ayrıca üst düzey `kadro` |
| `karsilastirma.md`, `karsilastirma.csv` | eski ↔ yeni karşılaştırma (temmuz kipi): en az 100 oyuncu (`--en-az`; yetmezse rapor bunu açıkça yazar). Oyuncu = kimlik özeti (ad yok). Adlı okunabilir rapor: §8c |
| `MANIFEST.json` | sürüm, her katman için `sha256` ve sayılar |

Oyuncu anahtarı: paket kimliğinin `sha256` özetinin ilk 16 hanesi, `h` + 16 hane. Oyuncu kaydı: özellik adayları (`deger` 10..200, `onceki`, `aralik` %80, `guven`, `koken`, `etiket`, `uygulanir`, `neden`), CA adayı (`ca`, performans bileşiği), `caTuretilen` (uygulanan adaylarla motorun `computeCa` formülü; etiket "tahmin"), `caAsiyorPA` (**yalnız `true` ise bulunur**; PA değeri yoktur), `aliskanlikAdaylari` (§8d), mevki, dakika, kullanılan sezonlar, `degerGirdisi` (etiket "tahmin").
**Oyuncu kaydındaki isteğe bağlı alanlar (özet tablo).**

| Alan | Biçim | Not |
|---|---|---|
| `ozellikler` | `{ özellik: { deger, onceki, aralik, guven, koken, etiket, uygulanir, neden } }` | yalnız `uygulanir: true` motorda uygulanır |
| `ca`, `caTuretilen`, `caAsiyorPA` | bkz. yukarı | PA değeri yoktur |
| `sure` (KANIT8) | düz tam sayılar `[sezon, dakika, maç, reytingBinde, …]`, dörtlüler, en yeni sezon önce, en çok 3 sezon | **Ad içermez.** Yalnız lig ve resmi kulüp yarışmaları (kupa, kıta); hazırlık, milli takım, türü doğrulanmamış yarışma ve belirsiz mükerrer satır sayılmaz. Yalnız tamamlanmış sezonlar (`sezon < baslangicYili`). Kaynak `reyting-sonuc.json` `istatistik` satırları (mükerrerler zaten tekilleştirilmiş; ikinci kez toplanmaz). `reytingBinde` = dakika ağırlıklı ortalama reyting × 1000 (6,85 → 6850). **Bilinmeyen değer −1** (sıfır değil); satırı olmayan sezon dörtlüye girmez. Alan yoksa motor yalnız `Player.rec` okur. Biçimi bozuk alan motorda katmanı `game.invalidOptions` (reason `sure`) ile reddeder; `katmanDogrula` aynı biçimi denetler |
| `mevki`, `dakika`, `etkinDakika`, `guven`, `sezonlar`, `degerGirdisi` | bkz. yukarı | bilgi amaçlı |

`sure` boyutu: oyuncu başına en çok ~80 bayt (3 sezon); sentetik ham veriyle (2 sezon) katman 273.833 → 280.160 bayt (+%2,3; oyuncu başına ortalama 45 bayt). Gerçek katman daha çok özellik taşıdığından oransal artış daha küçük beklenir; gerçek dosyada ölçülmedi.

Güncel katmanda `kadro`: `{ "<h+16>": { "kulup": "k+16 hane" | null } }`. Kulüp anahtarı motorun `clubKey` biçimidir: `k` + SHA-256(`<ülke kodu>|<kulüp adı>`) ilk 16 hane (dökümdeki `nations[].code` ve `clubs[].name`). Değer `null` = API'nin son takımı oyun dünyasındaki hiçbir kulüple eşleşmiyor (oyuncu dışarı gitti). API'de son takım bilinmiyorsa kayıt YOKTUR (bilgi yok). Yalnız eşleşmiş paket oyuncuları; pakette olmayan yeni oyuncular katmana girmez (ad taşımazlar), motor boşalan yeri kendi tohum üretimiyle doldurur.
Katman şeması `KATMAN_SURUM = 1` kalır; yeni alanlar ekleme niteliğindedir (örnek: `tests/apifootball/ornek/ornek-katman.json`, `ornek-katman-guncel.json`; sonlarındaki `degisiklik` satırları).

Katman **ad içermez**: kişi/kulüp adı, API oyuncu kimliği, gerekçe ve PA yoktur. `katmanDogrula` yalnız izinli anahtarları ve kısa kod değerlerini kabul eder; paket adlarıyla çakışan metni, anahtar olarak PA alanını, `temmuz-2026` katmanında `kadro`yu, dökümdeki (ülke|ad) özetlerinde olmayan `kadro` kulübünü ve bilinmeyen `kip`i reddeder; geçmeyen katman yazılmaz.
API'de olmayan alanlar (maaş, piyasa değeri, sözleşme bitişi, PA) katmana **değer olarak girmez**; `tahminAlanlari` altında "tahmin" etiketiyle listelenir. API'nin ölçmediği özellikler (`kokenTablosu` = "tahmin") için aday yoktur, oyundaki mevcut değer kalır.

Değerlendirme kuralları (hepsi test altında; `tests/apifootball/katmanlar.test.ts`, `reyting.test.ts`): 90 dakikaya çevirme; mevki grubuna göre z (aynı ham şut/90 savunmacıda forvetten yüksek z); lig seviyesi sınıfı (A–E ulusal, KA/KB/KC Avrupa kupaları; **sınıf katsayıları `AYAR.sinifKaymasi` ölçülmemiş varsayımdır**); Avrupa kupası dakikaları kendi sınıfıyla ayrı parçada sayılır; **her metrik kendi alanının dolu dakikasına bölünür, boş (null) alan sıfır sayılmaz**; az dakika mevcut değere büzülür (güven dakikayla artar); eski sezon daha az ağırlıklı; PA performanstan türetilmez; eşleşmeyen ve adaş oyuncular otomatik birleştirilmez.
`uygulanir: false` adaylar (editör/kaynaklı alanlar) katmandadır ama uygulanmaz.

### Oyuna giriş noktası (ilk tasarım; motor okuyucusu sonradan `datapack/localCalibration.ts` ve `worker/localLayer.ts` ile yazıldı)

Araç tarafında `scripts/apifootball/katman-oku.mjs` okuyucu ve `katmaniUygula` işlevini sağlar (kimlik özeti, sürüm denetimi, yalnız `uygulanir: true` adayları uygular, girdiyi değiştirmez). Oyunun yerel geliştirme derlemesinde okuması için önerilen tasarım
(**dağıtım paketine ya da `defaultPack`'e yazılmaz**; izin belirsiz):

1. Yalnız `import.meta.env.DEV` ve açık bir bayrakla (örn. `VITE_YEREL_KATMAN=1`) etkin olur; üretim derlemesinde bu kod dalı ölü kod olarak atılır ve `dist` içinde `kalibrasyon-katmani` dizgisi bulunmadığı bir testle denetlenir.
2. Worker tarafı (`src/worker`), Vite'ın geliştirme sunucusundan `veri-yerel/kalibrasyon/kalibrasyon-katmani.json` dosyasını (`server.fs.allow`) isteğe bağlı olarak getirir; dosya yoksa sessizce yok sayılır.
3. Motor (`src/engine/datapack/`) saf bir `applyLocalCalibration(players, layer)` işlevi alır: `packKeys` kimliğinin SHA-256 özetini (saf TS gerçeklemesi; `crypto` yok) hesaplar, katmandaki adayları yalnız yeni oyun kurulurken oyuncu özelliklerine uygular. Determinizm için katmanın `sha256`'sı yeni oyun
   girdisinin parçası olur (aynı tohum + aynı katman + aynı komutlar = aynı özet); katman yoksa davranış bugünküyle birebir aynıdır. Kayıt şeması değişmez (özellikler zaten durumdadır).
4. Hiçbir arayüz metni eklenmez; katman verisi kullanıcıya "gerçek veri" diye gösterilmez.

Bu tasarım motor/uygulama dosyalarına dokunmadan yazılmıştır; uygulanması ayrı bir iştir (kapsam dışı bırakıldı) ve gerçek veriyle doğrulama olmadan yapılmamalıdır.

## 8c. Raporlar: pilot ve karşılaştırma (`npm run api:pilot-rapor`, menü 8)

| Komut | Çıktı |
|---|---|
| `cli.mjs pilot-rapor [--en-az 100]` | `veri-ham/api-football/rapor/pilot.html` + `pilot.csv` + `pilot-ozet.json` (ad içermeyen hedef özeti: eşleşen, hesaplanan, eksik, karşılandı) (`pilot.json` takımları; yoksa Türkiye 1. kademe). **Pilot hedefi** `pilot-hedef.mjs` `pilotHedefi()` tek işlevindedir: HTML başlık/uyarı, JSON özet, CLI çıktısı, `status` (menü 6) ve tam indirme kapısı hep onu kullanır. |
| `cli.mjs doluluk` | `doluluk.json` + `doluluk.md` (ad içermez): indirilen veriden API alan doluluğu (§8 "Alan doluluğu ölçümü") |
| `cli.mjs karsilastir` | `rapor/karsilastirma.html` + `karsilastirma.csv` (toplanan her şey, kulüp gruplarıyla) |

HTML tek dosya ve çevrimdışıdır (satır içi CSS/JS, dış kaynak yok; Türkçe; sıralanabilir, süzülebilir, oyuncuya tıklayınca ayrıntı). Veri `<script type="application/json">` içinde `<`, `>`, `&` kaçışlı gömülür; istemci metni yalnız `textContent` ile yazar: API'den gelen düşmanca bir ad çalışmaz (testli). Anahtar bu modüllere hiç girmez. Raporlar GERÇEK ad içerir; yalnız Git dışı klasöre yazılır.
İçerik: özet (sayılar, ortalama mutlak özellik değişimi, CA değişim dağılımı, uygulanan/tutulan aday ve nedenleri); oyuncu başına gerçek performans (sezon × yarışma türü, 90 dakika değerleri, boş alan "veri yok"), eski/yeni CA (motorun `computeCa` formülüyle; %80 aralık), 54 özelliğin eski → aday → uygulanan değeri ve kökeni (ölçülen / dolaylı / tahmin-değişmedi), piyasa değeri ve maaş değişimi (**tahmin**; kaynaklı maaş değişmez), alışkanlık adayları, güvenilirlik (eşleşme güveni, dakika güveni, kullanılan sezonlar, veri yaşı), iki taraftaki eşleşmeyenler nedenleriyle.
Eşleşen oyuncu sayısı hedefin (100) altındaysa sayfanın başında kırmızı uyarı çıkar. Karşılaştırma raporu büyüktür: gruplar ayrı JSON olarak tembel ayrıştırılır, 100'lük sayfalama; yalnız değişen özellikler gösterilir (9.000 oyuncu için yaklaşık 12 MB tahmini; gerçek veriyle ölçülmedi).
Değer/maaş tahmini için `oyun-paketi.json` motorun `valueOf` ve `estimateCurrentWage` işlevlerini CA farkı −15…+15 için tablo olarak taşır (`gridV`/`gridW`, tam sayı farklarda motorla birebir; dışı sınırda tutulur ve `aralikDisi` ile işaretlenir). CA formülü dökümde (`esit`) vardır; araç motoru çalıştırmadan hesaplar. Eşitlik `tests/apifootball/paketDokEsitlik.test.ts` ile ölçülür.

## 8d. Alışkanlık adayları (`aliskanlik.mjs`)

Yalnız API'nin gerçekten desteklediği alışkanlıklar için aday üretilir (z, mevki içi 90 dakika değerinden): `tightDribble` (çalım denemesi/90), `shootsEarly` (şut/90), `pressesHard` (ikili+müdahale+pas arası), `divesIn` (faul+kart), `dictatesTempo`/`buildsFromBack` (pas/90), `getsForward` (savunmacıda hücum katkısı); `arguesWithReferee` ve `staysBack` zayıf vekildir (güven en çok 2).
**API'nin desteklemediği** (aday üretilmez): şut mesafesi, orta, ofsayt/koşu, hava topu ayrımı, kaleci çıkışı, kayarak müdahale, vuruş türü, dripling yönü, tek dokunuş ve benzerleri (`DESTEKLENMEYEN` listesi).
Her aday kanıt sayıları, güven (1–3) ve mevcut etiketle ilişkisi (yeni / uyumlu / çelişir) taşır. `uygulanir: true` yalnız güven 3, etiket kaynağı editör/atıflı DEĞİL, çelişki yok ve `HABIT_MAX` altında ise; aksi hâlde yalnız rapordadır. Kaynaklı etiketin üzerine yazılmaz. Mevcut etiketi API desteklemiyorsa "çelişen" olarak raporlanır, silinmez.

## 8e. Gerçek isim paketi (`npm run api:isim`, menü 9)

Oyunun iki isim modu vardır: kurgusal (varsayılan) ve gerçek. Gerçek mod, kullanıcının **kendi bilgisayarında** ürettiği yerel dosyayı oyunda Ayarlar'dan yüklemesiyle açılır. Paket yalnız **gösterim katmanıdır**; oyun durumu, kayıt ve durum özeti değişmez.

- **Dosya:** `veri-yerel/isimler/gercek-isimler.json` (Git dışı; `API_FOOTBALL_ISIM` ile yalnız test için değişir). Adlı ayrıntı yalnız yerel `isim-raporu.csv` dosyasındadır (yazılan/atlanan her kayıt, neden, ulusal kupa adayları).
- **Üretim:** `node scripts/apifootball/cli.mjs isim` (menü 9 önce kalibrasyon katmanlarını, sonra bunu üretir ve yolu ile "yalnız kendi cihazınızda kullanın, paylaşmayın/depoya eklemeyin" uyarısını gösterir). **Sorgu atmaz**, anahtar gerektirmez; yalnız diskteki ham veriyi, `esleme.json`'u ve `kimlik-tablosu.json`'u okur.
  Şema motor sözleşmesidir (`src/engine/names/namePack.ts`): oyuncu `h`+16 hane (paket oyuncu kimliğinin SHA-256 özeti), kulüp ve hoca `k`+16 hane (`<ülke kodu>|<paket kulüp adı>`), lig `<ülke kodu>|<kademe>`, kupa `<tür>|<ülke kodu ya da ->` (2/3/4 = kıta üst/orta/alt kupa, 0/1/5 = ulusal kupa/süper kupa/yükselme play-off'u).
- **Neler girer:** (1) oyuncu: `esleme.json` içindeki eşleşmeler, yalnız güven ≥ 0,80 (eşleştirmenin kabul eşiği), API kimliği tek oyuncuya gitmiş, adı `firstname`/`lastname` (yoksa `name`) ve kısaltmalı/tek sözcüklü değil; (2) kulüp + kod + stadyum: kimlik tablosunda `dogrulandi`/`elle` olan kulüpler (bağımsız onayı olmayan eski `ligler.json` eşleşmeleri yalnız aşağıdaki V8 "lig bağlamı" ölçütünü sağlarsa ya da `--zayif-dahil` ile girer); (3) hoca: kulübün `coachs` yanıtında, paket tarihinde (1 Temmuz 2026) görevde olan **tek** başantrenör; (4) lig: `ligler.json` içinde `dogrulandi` ve dökümde bulunan ligler; (5) kıta kupası: `avrupaKupalari` `dogrulandi` ve sınıfı (KA/KB/KC) kanıtlı ya da `kita-ligleri.json` ile elle verilmiş; (6) ulusal kupa/süper kupa: kullanıcı `kupalar-elle.json` ({"0|ÜLKE": <API lig kimliği>}) içinde seçtiyse (her zaman önce gelir) ve diskteki lig yanıtında türü "Cup" ise; seçmediyse yalnız V8 kimlik sistemi (aşağıda) yapısal kanıtla tek adayı doğrularsa.
- **Neler girmez:** şüpheli/eşleşmeyen kulüp ve oyuncu, belirsiz hoca (birden çok aday, tarih yok, görev ay sonunda bitiyor), sınıfı şüpheli kupa, ulusal kupa adı **tahmini**. Hiçbir şey TAHMİNLE doldurulmaz; yazılmayan her şey oyunda kurgusal adıyla kalır. Motorun uzunluk sınırını (ad 60 karakter) aşan ad **kırpılmaz**, kayıt atlanır.
- **Lisans ve dağıtım ayrımı:** dosya gerçek ad içerir ve API verisinden türer; depoya, ZIP'e (`zip-yap.mjs` `veri-yerel/` içeriğini almaz), Android paketine, kalibrasyon katmanlarına (ad içermez) ve hiçbir dağıtım dosyasına girmez. Kullanıcı yalnız kendi cihazında kullanır; lisans izni (§12) netleşmeden paylaşılmaz.
- **Plan (sorgusuz):** `node scripts/apifootball/cli.mjs plan --isim` bugün diskteki veriyle neyin üretilebildiğini, neyin eksik kaldığını ve eksikleri kapatmanın tahmini sorgu maliyetini yazar (alt sınır = toplu uç nokta, üst sınır = kayıt başına): takım kaydı olmayan kulüp başına `teams?id` (ya da lig başına bir `teams?league&season`), `coachs` kaydı olmayan kulüp başına bir `coachs?team`, adı diskte olmayan oyuncu için `players?id&season` (alt: sayfa başına 20 oyuncu), adsız lig için `leagues?id`, `leagues?country` kaydı olmayan ülke başına bir sorgu. Bu görevde sorgu atan kod EKLENMEDİ; yalnız maliyet raporlanır.
- **V8 — kimlik eşleştirme, zayıf kanıt, hoca ve oyuncu hunisi (hepsi yerel, sorgusuz):**
  - **Zayıf kanıtlı kulüp (`isim-kulup.mjs`):** eşleştirme aşaması bir kulübü, doğrulanmış ligin takım listesinde adı ≥ 0,8 benzediği için `dogrulandi` sayar; isim paketi ise en az bir **bağımsız** onay (şehir, kuruluş, kadro, geçmiş lig) ister. Bağımsız onayı kaydedilmemiş (ya da eski sürümden taşınmış) kulüpler bu yüzden `zayif-kanit` ile dışarıda kalıyordu. Artık bu kulüp, **hepsi** sağlanırsa `lig-baglami` sınıfıyla kabul edilir: lig kaydı `dogrulandi` ve oranı ≥ 0,75, kademe ve ülke aynı, takım diskteki lig takım listesinde, ad benzerliği ≥ 0,8 ve aynı listedeki en yakın başka takımdan ≥ 0,15 açık, ve saklı kanıtlarda çelişki yok. Eşikler eşleştirmedekilerle aynıdır; gevşetilmedi. Kabul edilmeyen her kulüp için `isim-raporu.csv` `ayrinti` sütununda kapalı kümeden kod yazılır (`KULUP_AYRINTI_KODLARI`: `lig-kimligi-yok`, `lig-kaydi-yok`, `lig-dogrulanmadi`, `lig-orani-dusuk`, `kademe-uyumsuz`, `ulke-uyumsuz`, `lig-listesinde-yok`, `takim-kaydi-yok`, `ad-dusuk`, `fark-yetersiz`, çelişki: `ulke-celiski`, `sehir-celiski`, `kurulus-celiski`, `kadro-celiski`; bilgi: `sehir-verisi-yok`, `kadro-verisi-yok`, `gecmis-lig-yetersiz`, `kanit-hesaplanmamis` …). Birincil neden `zayif-kanit` olarak kalır.
  - **Hoca:** (a) tek kaydın açık uçlu satırı, aynı kişinin sonradan başka takıma geçtiğini gösteren daha geç başlayan satır varsa o başlangıçta biter (eski/yarım kariyerler yüzünden tüm kulüplerin `hoca-belirsiz` kalması önlenir); (b) takım kimliği sayı ya da metin olabilir; (c) yalnız yıl yazılı tarihler işlenir; (d) yazılmayan hocanın nedeni ayrıntılıdır: `o-tarihte-gorevde-degil` (`sonra-basladi` | `once-bitti` | `ikisi`) ve `hoca-kariyerinde-takim-yok` (kariyer var ama bu takım yok: kimlik uyuşmazlığı); (e) yazılmayan kulübün hocası da raporda satır olarak görünür (`kulup-yazilmadi`). `API_FOOTBALL_HOCA_KIPI=guncel` verilirse tarih olarak `coachs` kaydının diske alındığı gün kullanılır (paket tarihi 1 Temmuz 2026 yerine güncel görev). Gerçek veride kökenin hangisi olduğu **doğrulanmadı**; sonraki çalıştırmada `isim-raporu.csv` hoca satırlarının `neden`/`ayrinti` sütunları gösterir.
  - **Lig ve ulusal kupa/süper kupa kimliği (`isim-kimlik.mjs`):** ad ile kimlik **bulunmaz**; ad yalnız bulunduktan sonra API kaydından alınır. Lig (`<ülke>|<kademe>`): API ülkesi = oyun ülkesi, API türü `League`, oyundaki aynı kademenin bağımsız onaylı kulüplerinin ligin diskteki takım listesinde bulunma oranı ≥ 0,75, ikinci adayla fark ≥ 0,25, takım sayısı ≥ 8, sezon kaydı var, en az 2 güçlü kulüp ve kapsama ≥ 0,5. İki kademe aynı API ligine düşerse ikisi de yazılmaz. Kupa: API türü `Cup` + ülke + doğrulanmış kulüplerin oyuncu istatistik satırlarındaki katılımı; **süre** (sezon başlangıç–bitiş) ≤ 14 gün ve ≤ 4 katılımcı → süper kupa (`1|ÜLKE`), ≥ 45 gün ve kapsama ≥ 0,6 → ulusal kupa (`0|ÜLKE`); sınıf başına tek aday gerekir (`birden-cok-aday` yazılmaz). Yükselme play-off'u (`5|…`) hiçbir zaman otomatik yazılmaz. Eski `ligler.json` ile yeni kimlik çelişirse (`kimlik-celiski`) yazılmaz. Kapalı nedenler: `LIG_NEDENLERI` ve `KUPA_NEDENLERI` (örn. `katilim-kaniti-yok`, `tur-diskte-yok`, `sure-diskte-yok`, `aday-yok`, `aday-meta-diskte-yok`, `fark-yetersiz`, `takim-sayisi-az`). Kupa kimliği oyuncu istatistik satırı ister; yalnız lig-bazlı indirilmiş veride kupa katılımı görünmez ve kupa yazılamaz (nedeni `katilim-kaniti-yok`).
  - **Kimlik tablosu dosyası:** `veri-yerel/isimler/gercek-isimler-lig-kimligi.json` — her lig/kupa için durum, güven (`yuksek` yalnız yazılanlarda), puan, kanıt (örtüşme, fark, takım sayısı, sezon, süre, katılımcı) ve belirsizse neden. Gerçek yarışma adı içerir; yalnız yerel.
  - **Oyuncu hunisi (`isim-huni.mjs`):** `veri-yerel/isimler/gercek-isimler-oyuncu-huni.csv` — eşleşen her oyuncu için aşama aşama (eşleşti → isim yazıldı → reyting hesaplandı → kalibrasyona aktarıldı; güncel kip de varsa ayrıca) evet/hayır ve düşme nedeni. Nedenler gerçek koşullardan türetilir ve kapalı kümedir (`HUNI_KODLARI`): isim (`guven-dusuk`, `kisaltmali`, `ayni-api-kimligi-birden-cok-oyuncuda`, `ad-diskte-yok`, `isim-uzun` …), reyting (`api-satiri-yok`, `yalniz-hazirlik-ya-da-milli-takim`, `yalniz-kariyer-sonrasi-sezon`, `suren-sezon-az-dakika`, `dakika-yetersiz` [eşik `AYAR.minVeri` = 270 ham dakika], `oyun-verisi-yok`, `reyting-dosyasi-yok`), kalibrasyon (`aday-yok`, `anahtar-cakismasi`, `katmanda-yok-neden-bilinmiyor`). Katman dosyası varsa sonuç dosyayla çapraz kontrol edilir (`TUTARSIZ-…`). Konsol özeti ad içermez; CSV adlı olduğu için yerelde kalır.
  - **Dağıtım ayrımı:** yeni dosya adları `gercek-isimler-…` önekiyle `tests/veri/distTarama.ts` `YASAK_DOSYA_ADI` kalıbına uyar (sızarsa tarama bulgu üretir) ve `veri-yerel/` altında yazıldığı için `zip-yap.mjs` almaz; testler ikisini de sınar.
  - **Plan:** `plan --isim` artık sorgusuz çözülemeyen lig/kupa kimliklerini neden koduna göre sayar ve hangi uç noktanın eksik olduğunu (tahmini maliyet ayrı satırda) yazar; sorgu atmaz.
- **Doğrulanmadı:** gerçek API yanıtlarının `coachs` kariyer alanı (`career[].start/end` biçimi) ve `firstname`/`lastname` doluluk oranı gerçek veriyle görülmedi; testler sentetik yanıt biçimlerini kullanır.

## 8f. Tarihli ayrılış, kulüp ayarı (menü 14), ayrılış denetimi (menü 16) ve düşük dakika denetimi (menü 17)

**Üç veri grubu AYRIDIR ve karıştırılmaz:** (a) *1 Temmuz 2026 başlangıç kadrosu* = oyun paketi dökümü (`oyun-paketi.json`, oyuncu başına `baslangic` alanı); (b) *API güncel kadrosu* = `players/squads` ham kaydının
en yenisi (`alindi` zamanıyla); (c) *geçmiş sezon performansı* = `players?team&season` satırları. Geçmişte bir kulüpte oynamış ama şimdi başka kulüpte olan oyuncu o kulübün başlangıç ya da güncel kadrosuna girmez;
yalnızca (c) olarak reyting kanıtında durur (`kadro-durumu.mjs`: `kulupKadroFarki().yalnizGecmisSezonOyuncusu`). Kiralık bitişi ("Back from loan" çıkışı) artık kalıcı ayrılış değil `kiralik-bitti` durumudur (önceki sürümde kalıcı sayılırdı: hata düzeltildi).

**Tarihli ayrılışın yolu (adım adım):**
1. Pakette olgunun kendisi (`left`: tarih + kaynak) yalnız bilgidir; oyun ayrılışı ZORLAMAZ. Döküme `baslangic.ayrilis` (+ `ayrilisKaynak`) olarak geçer; `durum = ayrildi` yalnız tarih başlangıç gününden önce/eşitse. Dünya kurulurken `left` yalnız adlandırılmış kadro kesiminde sıralama eşitliğini bozar.
2. Sonuç: 1 Temmuz sonrası tarihli ayrılışı olan oyuncu **oyunda kadroda başlar** (`baslangic.durum = kadro`). Katman dosyaları ayrılış taşımaz; yalnız `guncel-2026-27` katmanının `kadro` tablosu oyuncunun güncel kulübünü (ya da `null`) yazar.
3. API tarafında ayrılış `transfers` ham kaydından (`kadro-durumu.mjs`) ve `players/squads` kaydından okunur; `reyting-sonuc.json` `kadro` alanına yalnız rapor için yazılır.
4. **Eski davranış (hata):** kulüp ayarı yalnız `baslangic.durum === kadro` bakıyordu; 20 Temmuz'da ayrılacak oyuncu ilk 11'e seçilip güçlendiriliyordu. **Yeni davranış:** aşağıdaki kurallar.

**Menü 16 — ayrılış/geliş kaynak denetimi** (`cli.mjs ayrilis-denetim`; sorgu 0; yalnız diskteki veriden): her tarihli ayrılış ve gelişin ham kaydını (transfer tarihi/türü, giren/çıkan takım, kaydın diske alındığı an),
güncel kadro kaydının olaydan önce/sonra alınmışlığını, hedef takım kadrosunu ve geçmiş sezon satırlarıyla tutarlılığı tek tabloda gösterir: `rapor\ayrilis-denetim.csv` (gerçek adlı; yerel), `.html`, ad içermeyen `.json` ve pilot raporunda bir bölüm.
Güven: **dogrulanmis** (transfer kaydı VE olaydan en az bir gün sonra alınmış güncel kadro kaydı uyuşuyor) · **eski-tarihli** (kadro kaydı olaydan önce alınmış) · **tek-kaynak** (yalnız paket ya da yalnız API, kadro kaydı yok) ·
**celiskili** (aşağıdaki işaretlerden biri). İşaretler: `guncel-kadroda-hala-var`, `guncel-kadroda-yok-gelis`, `ayni-gun-iki-hedef`, `iki-yil-ayni-cift` (aynı giren/çıkan/tür ~1 yıl arayla: olası yinelenen kayıt), `paket-api-tarih-farki` (> 45 gün),
`ayrildiktan-sonra-ayni-takimda-oynadi`. Türler: `kalici`, `kiralik-giden`, `kiralik-bitisi`, `sozlesme-bitisi`, `serbest`, `belirsiz`, `gelis-*`. **Gerçek kayıtlar yalnız kullanıcının kendi bilgisayarındaki veriyle görülür**; bulutta yalnız sentetik veriyle sınandı.

**Menü 14 — kulüp ayarı (güncel ve kalıcı kadro):**
- 1 Temmuz sonrası tarihli ayrılışı olan oyuncu (kalıcı transfer, kiralık giden, sözleşme bitişi) ilk 11 adayı DEĞİLDİR ve güçlendirilmez. Neden `yakinda-ayrilacak` (yalnız **dogrulanmis** ayrılış; tarih ve güvenle raporlanır).
- Tek kaynaklı, çelişkili ya da eski tarihli ayrılış: **ayrılmış sayılmaz ama güçlendirilmez** (`ayrilis-dogrulanmadi`). Kullanıcı tek tek `--ayrilisi-yok-say <anahtar,anahtar>` ile (anahtarlar `kulup-ayari-kadro.csv` ve rapordadır) ayrılışı yok sayıp oyuncuyu dahil edebilir; raporda ayrıca görünür.
- Kadro: `--kip guncel` ve `kalibrasyon-katmani-guncel.json` kadro tablosu varsa güncel katman; yoksa 1 Temmuz kadrosu eksi tarihli ayrılanlar. Katmanın bu kulübe yazdığı gelenler (geliş kaydı çelişkili değilse) dahil edilir. 1 Temmuz kipinde gelenler başka kulüpte başladığı için dahil EDİLMEZ (uyarı verilir) — "artı tarihli gelenler" yalnız güncel kipte uygulanır.
- Denetim dosyası (`rapor\ayrilis-denetim.json`) yoksa paketin kendi tarihi `tek-kaynak` sayılır ve uyarı verilir: **önce menü 16, sonra menü 14.**
- **PA varsayılan olarak DEĞİŞMEZ**; CA artışı PA'da durur. PA artışı yalnız açık seçenekle (`--pa-artir`; menüde "PA da artırılsın mı? E/H") ve ayrı alanda (`paArtisi`), raporda ayrı sütun/bölümde. Varsayılan çalışma, `--pa-artir` olsaydı ne olacağını yalnız bilgi olarak yazar (dosyaya yazılmaz).
  Motor yalnız `paArtisi` alanını okur; eski ayar dosyalarındaki `pa` alanı **UYGULANMAZ** (sayılır ve uyarılır: kullanıcının kararı "varsayılan potansiyeli koru"; sessizce PA artırmak o kararla çelişirdi). Eski davranışı isteyen ayarı `--pa-artir` ile yeniden üretir. `--pa-dokunma` eski bayrağı varsayılanla aynıdır.

**Menü 14 — oyuncu başına sınır, dengeli dağılım ve ulaşılamayan hedef (V8):**
- **Sabitler** (`kulup-ayari.mjs` başı, adlandırılmış): `OYUNCU_CA_SINIRI = 4` (oyuncu başına en çok +4 CA), `OYUNCU_PAY_SINIRI = 0,25` (bir oyuncu istenen toplamın [hedef × ilk 11 sayısı] en çok %25'ini alır; en az 1), `PA_ARTIS_SINIRI = 3` (yalnız isteğe bağlı `--pa-artir`: oyuncu başına en çok +3 PA), `ADIM_SINIRI = 15` (özellik başına), özellik sayısı sınırı 5/oyuncu. Oyuncunun kapasitesi bunların ve PA − CA alanının en küçüğüdür.
- **Dağılım = su doldurma:** toplam hedef +1'lerle, payı en az olan ve kapasitesi dolmamış oyuncuya verilir (eşitlikte kapasitesi geniş olan önce). Pay önce herkeste eşitlenir; alanı dar (ör. CA = PA) oyuncunun payı alanı geniş olanlara kayar ama yukarıdaki sınır aşılmaz. Artış yalnız **ilk 11'e** verilir; ilk 11 seçimi sınırlardan, `--pa-artir`'dan ve eski davranıştan bağımsız aynıdır; yedeklerden alan açılmaz.
- **Hedefe ulaşılamazsa gizlenmez:** konsol (`HEDEF / ULAŞILAN`, `UYARI`), HTML raporun üstündeki kutu ve `ulasma` alanı hedef/ulaşılan toplamı, kaç oyuncuda CA = PA olduğunu, kaç oyuncunun oyuncu-başı sınıra, PA artış sınırına ya da özellik kapasitesine dayandığını yazar. Terminalde seçenekler sorulur: **D** ulaşılan kadarla devam (a), **İ** iptal (b; boş/başka yanıt da iptaldir), **P** isteğe bağlı PA artışı ile yeniden hesap (c; varsayılan HAYIR; oyuncu başına en çok +3 PA; sonuç yine gösterilir ve onay sorulur). `--evet` ile (etkileşimsiz) (a) kabul edilir ve not düşülür; PA kendiliğinden artırılmaz.
- **Gerçek API kalibrasyonu yoksa uyarı İŞLEMDEN ÖNCE:** katman dosyası yok, bozuk, boş ya da gerçek toplamadan gelmiyorsa komut, paketi okumadan ve hiçbir hesap/dosya yazımı yapmadan önce uyarır ve E/H sorar; hayır = hiçbir şey yazılmaz. **`--evet` bu soruyu geçmez**; etkileşimsiz çalıştırmada bilerek geçmek için ayrı `--kalibrasyonsuz-evet` gerekir. Katmanın GERÇEK sayılma ölçütü (`kalibrasyonDurumu`): tür `kalibrasyon-katmani`, sürüm 1, kip dosyanın kipiyle uyumlu, `kaynak` = `api-football (yerel toplama)` (içe aktarma `katmanUret` yazar), `kimlikKipi` `sha256-16`, `uretim` tarihi var, `ozet.katmandakiOyuncu` > 0 ve oyuncu kayıt sayısına eşit, ve `sentetik`/`test`/`ornek` işareti ya da kaynakta bu sözcükler yok. Boş (`oyuncular: {}`), elle yazılmış ya da test çıktısı katman bunlardan birinde takılır. Yalnız denetim: `kulup-ayari.mjs --kalibrasyon-denetle [--kip guncel]` (hesap/yazım yok; çıkış kodu 0 gerçek, 10 değil).
- **Başlangıç / güncel kadro seçimi (menü 14):** menü ilk olarak sorar: **B** = BAŞLANGIÇ kadrosu (1 Temmuz başlangıç kariyeri), **G** = GÜNCEL kadro (bugünkü kadro; tarihli ayrılış/gelişler uygulanmış, güncel katman gerekir). Varsayılan yoktur (bilinçli seçim). Bayrak: `--kip baslangic|temmuz|guncel` (`kipCoz`; bilinmeyen değer hata verir). Kalibrasyon denetimi seçilen kipin katman dosyasına bakar. Ayar dosyası kipten bağımsızdır (kulüp + oyuncu anahtarı); seçim hangi oyuncuların ilk 11 adayı olduğunu belirler.
- **Menü 14 sırası:** U/G → kadro (B/G) → kalibrasyon denetimi (gerekirse uyarı + E/H) → kulüp, hedef, PA (E/H), doğrulanmamış ayrılış anahtarları → Node önce/sonra, ulaşılan/hedef, D/İ/P ve yazma onayı. Windows menüsü yeni bayraklar için `kulup-ayari.mjs`'yi doğrudan çağırır; `cli.mjs kulup-ayari` eski bayraklarla çalışmayı sürdürür ve kalibrasyon sorusunu terminalde sorar.
- Kulüp eşleşme dosyalarına (`kimlik-tablosu.json`, `esleme.json`, `kulupler-elle.json`) ve indirilen ham veriye bu komut hiç yazmaz; test bunu bayt bayt doğrular.

**Menü 17 — düşük dakika denetimi** (`cli.mjs dusuk-dakika [--esik 900] [--en-cok N]`; sorgu 0): son üç sezonun HER BİRİNDE dakikası < eşik (900 = reytingin `dusurmeMin` değeri) olup aynı lig düzeyi × hat içinde CA ya da değeri ilk %25'te olan oyuncuları, CA ve değerin neye dayandığıyla listeler
(`rapor\dusuk-dakika-denetim.csv/.json`). **Hiçbir değer değiştirilmez.** Satır yok (dakika bilinmiyor) ile bilinen düşük dakika ayrı işaretlenir; bilinmeyen dakika sıfır sayılmaz. Bulgular: (1) `sezonlariSec` yalnız satırı olan sezonlardan son üçünü alır, yani
yalnız eski bir sezonu olan oyuncunun etkin dakikası o eski sezonun dakikasıdır (bayatlık çarpanı güveni düşürür, dakikayı sıfırlamaz; `eski-sezon-kaniti` ile işaretlenir). (2) Oyundaki değerin dakika etkeni (`vParts.minutes`) yeni oyunda geçmiş dakika izi yoksa nötrdür (ln 0): düşük dakika başlangıç değerini kendiliğinden düşürmez — motor davranışıdır, burada yalnız ölçülür.

**Kullanıcının kendi bilgisayarında, sorgusuz adımlar (sıra):** menü **7** (eşleştir + reytingle) → **16** (ayrılış denetimi; CSV'yi inceleyin) → **17** (düşük dakika denetimi) → **9** (katmanlar + isim paketi; özet satırlarını ve yeni yerel dosyaları kontrol edin) → **14** (kulüp ayarı; PA sorusuna varsayılan H, doğrulanmamış ayrılışlar için anahtarları yalnız bilerek girin) → **18** (CA/PA dağılımı; kalibrasyon sonrası genç oyuncuların gelişim alanını kontrol edin). Menü 16/17 için önce başlangıç (B), sonra istenirse güncel (G) kadroyu çalıştırın.
Gerçek telefon performansı ölçülmedi.

## 8g. V8 sonrası: kullanıcı bilgisayarında çalıştırma sırası ve gerçek veriyle önce / sonra ölçüm planı

V8'in bütün araç ve motor değişiklikleri **yalnız sentetik veriyle** sınandı (bulutta gerçek ham kayıt yok). Aşağıdaki ölçümler kullanıcının bilgisayarında, diskteki ham veriyle ve **sorgusuz** yapılır
(menü 7, 9, 14, 16, 17, 18, 19; yeni indirme gerekmez). Çıktıların adlı dosyaları (`*.csv`, `isim-raporu.csv`, `gercek-isimler-*`) gerçek ad içerir: paylaşmayın; paylaşılacak olan ad içermeyen `.json` / `.txt` özetlerdir.

**0. "Önce" kopyası.** V8 araçlarını çalıştırmadan önce mevcut `veri-ham\api-football\rapor\` ve `veri-yerel\` klasörlerini başka bir klasöre kopyalayın (özellikle `pilot-ozet.json`, `karsilastirma.*`, `ayrilis-denetim.*`, `dusuk-dakika-denetim.*`, `kalibrasyon\*`, `isimler\*`). Aşağıdaki "önce" sütunu bu kopyadan, "sonra" yeni çıktıdan okunur.

**Sıra** (menü 16, menü 9'dan ÖNCE çalışmalıdır: katmana yazılan tarihli işlemler 16'nın denetim sonucundan gelir; 14, 16'nın `ayrilis-denetim.json` dosyasını okur; kadro sorulan menülerde önce B, sonra G):

| Adım | Menü | Ana çıktı dosyası | Neye bakılacak |
|---|---|---|---|
| 1 | 7 eşleştir + reytingle | `reyting-sonuc.json`, `reyting-sonuc-guncel.json` | Oyuncu başına `dakikaGuveni` ve `eksikSezonlar`: satırı olmayan sezon "bilinmiyor" görünmeli, sıfır dakika değil |
| 2 | 16 ayrılış / geliş denetimi (B, sonra G) | `rapor\ayrilis-denetim.csv/.json`, `rapor\ayrilis-mukerrer.csv`, konsolda "Mükerrer transfer: N grup" | **Mükerrer:** grup sayısı ve seçilen tarih nedeni (`cogunluk` / `en-erken`); V7 CSV'sinde satır düzeyi simülasyon 22 grup, 2133 → 2111 satır verdi, gerçek sayı bu çalıştırmada kesinleşir. **Ayrılış güvenleri:** `dogrulanmis` / `tek-kaynak` / `eski-tarihli` / `celiskili` / yeni `tarih-dogrulanamadi` sayıları; V7'de 59 / 2070 / – / 4 idi, simülasyonda 39 / 2070 / `tarih-dogrulanamadi` 2 / `celiskili` 0 beklenir. Ayrılıştan sonra başlayan sezonda aynı takımda dakikası olan oyuncu `celiskili` kalmalı; yalnız ayrılış sezonunun toplamı olan oyuncu `tarih-dogrulanamadi` olmalı |
| 3 | 17 düşük dakika denetimi (B, sonra G) | `rapor\dusuk-dakika-denetim.csv/.json` | Yıllardır düşük dakikalı ama yüksek CA / değerli oyuncular; `v8_*` sütunları (taban, yaş, potansiyel, dakika), `deger-algilanan-potansiyel-artisi` / `deger-dakika-dusurdu` / `deger-dakika-guveni-dusuk` etiketleri; "satır yok" ile "bilinen düşük dakika"nın ayrı işaretlenmesi; `deger_v7` ile V8 farkı (28+ yaşta mevkiye göre; ≤ 27 yaş kayıtsızsa aynı) |
| 4 | 9 katmanlar + isim paketi | `veri-yerel\kalibrasyon\*` (özette `tarihliIslem` sayısı), `veri-yerel\isimler\isim-raporu.csv` (`durum`, `ayrinti`), `gercek-isimler-lig-kimligi.json`, `gercek-isimler-oyuncu-huni.csv` | **İsim hunisi:** eşleşti → isim → reyting → kalibrasyon aşamalarında kaç oyuncu kaldı (V7: 170 / 169 / 137 / 135) ve her düşenin neden kodu; kodlar kapalı kümedir, "bilinmeyen neden" (`yetersiz-veri-bilinmeyen-neden`, `katmanda-yok-neden-bilinmiyor`) kalmamalı. **Kulüp:** `ayrinti = lig-baglami` olan yeni kabuller; V7'de 294 / 306 paketlenmişti, kalan `zayif-kanit` satırlarının neden kodları. **Hoca:** yazılan sayı ve atlanan nedenler (`o-tarihte-gorevde-degil`, `hoca-kariyerinde-takim-yok`, `kulup-yazilmadi`); V7'de 6 pilot kulüp 0 idi, gerçek kök neden ilk kez burada görünür. **Lig / kupa:** kimlik tablosunda `durum: dogrulandi` sayısı (V7: lig 13 / 39, ulusal + süper kupa 0 / 66) ve `katilim-kaniti-yok` gibi kodlar |
| 5 | 18 CA/PA dağılımı | `veri-yerel\ca-pa-dagilim.csv/.txt` | **CA = PA oranı** (PA − CA < 1) ve PA − CA < 3 oranı, yaş × mevki; üç durum: "paket" kalibrasyon ÖNCESİ tabandır (≥ 27 yaşta %92–100 tasarım gereğidir, ≤ 23 yaşta düşük olmalı), "eski-kural" V7'dir (kalibrasyonla yükselen CA PA'da durur), "b-kurali" **B kuralı (motorun uyguladığı)**dır: ≥ 24 yaşta PA sabit ve CA ≤ PA; ≤ 23 yaşta yalnız güçlü kanıtla (son üç sezon dakikaları + kalibrasyonun CA kazancı) PA sınırlı artar; kanıt zayıfsa PA sabit kalır ve CA, PA − en az alan sınırında tutulur (eski CA'nın altına inmez). CA artınca PA otomatik kaymaz; kural kodu motordaki `potentialPlan` / `evidenceStrength` ile birebir aynıdır ve katsayıları `BALANCE.calibPotential` ile vitest'le eşitlenir. Her yaş kovası için ayrıca yazılır: dakika kaydı olan / olmayan oyuncu sayısı, PA'sı artan oyuncu sayısı, artış p50 / p90 / max, kanıtı zayıf olduğu için kalibrasyonu kısılan oyuncu sayısı. **Dakika kaydı kaynağı** motorla aynı önceliktedir: önce katmanın (`kalibrasyon-katmani.json`) oyuncu başına `sure` alanı (reyting sürekliliği dahil), yoksa pakette `game.rec` (aracın kendisi API dakikalarından kayıt türetmez); ikisi de yoksa kanıt zayıf sayılır ve PA artışı sıfır çıkar. CSV'de `sureVar` sütunu `sure`si olan oyuncu sayısını verir. Çıktıdaki "dakika kaydı var / yok" sütunu bunu gösterir; hepsi "yok" ise araç uyarı yazar. Araç CA için ikili arama yapmaz: kalibre CA üst sınırı aşarsa sınıra eşitlenir (yaklaşıklık). Gerçek veriyle B'nin etkisi ancak dökümde `rec` varsa ölçülür |
| 6 | 14 kulüp editör ayarı (pilot kulüp; kadro B ve G; PA sorusu H) | `kalibrasyon\kulup-ayari.json`, `rapor\kulup-ayari.*`, `kulup-ayari-kadro.csv` | **İlk 11 dağılımı:** oyuncu başına artış (en çok +4, hiçbir oyuncu istenen toplamın %25'inden fazlasını almamalı), kaç oyuncu 0 aldı, `HEDEF / ULAŞILAN` ve `ulasma` bloğu (kaç oyuncuda CA = PA, kaç oyuncu hangi sınıra dayandı). **PA:** varsayılanda değişmediğini `paArtisi` alanının boşluğundan doğrulayın. **Ayrılış:** 1 Temmuz sonrası ayrılacak oyuncu `yakinda-ayrilacak`, doğrulanmamış ayrılış `ayrilis-dogrulanmadi` olarak güçlenmemeli (`tarih-dogrulanamadi` dahil). Kalibrasyon gerçek değilse işlemden önce uyarı gelmeli |
| 7 | 19 pilot raporu (B, sonra G), 8 karşılaştırma | `rapor\pilot.html` / `pilot-guncel.html`, `karsilastirma.html` | Eski ↔ yeni özellik farkları, CA düşüş / yükseliş payı, değer ve maaş tahminlerinin yaş / mevki dağılımı. `pilot-ozet.json` yalnız başlangıç kipinde yazılır |

Menü 18 diskteki paket ve reyting dosyasından okur; sırası serbesttir (§8f onu 14'ten sonra önerir).

**Oyunda doğrulama (geliştirme derlemesi, `VITE_YEREL_KATMAN=1`).** Katmanlı ve katmansız iki yeni kariyer aynı kulüple kurulur ("önce" = katmansız, "sonra" = katmanlı): tarihli bir geliş / ayrılış oyunda kendi gününde işlenmeli (1 Temmuz sonrası), doğrulanmamış ayrılış oyuncuyu kaybettirmemeli, güncel kadro kipinde aynı işlem ikinci kez uygulanmamalı. Gizli PA oyunda görünmediğinden CA = PA oranı yalnız menü 18 ve menü 14 çıktılarından izlenir.

**Karar kuralı.** Bir ölçüt gerçek veriyle tutmazsa katsayı ya da eşik sessizce değiştirilmez; sayılar rapora yazılır ve ayar kararı ayrıca verilir. Gerçek veriyle doğrulanana kadar V8 maddeleri `docs/V41-KABUL.md` içinde en çok "kısmi" kalır.

## 8h. V8.1: merkezi gerçek isim çözümleyici, menü 20 ve tek tıkla güncelleme

**Gerçek isim çözümleyici (`isim-coz.mjs`, `gosterim-ad.mjs`).** Aracın bütün menüleri (terminal, CSV, HTML) kullanıcıya gösterdiği oyuncu, kulüp, hoca,
stadyum, lig ve kupa adını tek yerden alır. Yerel paket (`veri-yerel/isimler/gercek-isimler.json`) varsa ve gerçek isim modu açıksa doğrulanmış kaydın
gerçek adı ANA gösterimdir; kaydı olmayan varlık kurgusal adıyla kalır (ad tahmin edilmez). CSV'lerde denetim için en sonda `kurgusal_ad`, `paket_kimligi`,
`ad_kaynagi` sütunları vardır. Eşleştirme dosyaları (`esleme.json`, `kimlik-tablosu.json`, `ligler.json`), kalibrasyon katmanları ve `kulup-ayari.json`
mod açık da kapalı da bayt bayt aynıdır (testli). Mod: `--isim gercek|kurgusal` > `API_FOOTBALL_ISIM_MODU` > `veri-yerel/isimler/mod.json` (menü 20)
> varsayılan (paket varsa açık). Paket yoksa ya da bozuksa araç kurgusal adla çalışır ve bir kez uyarır.

**Kulüp arama.** Gerçek ad, kurgusal ad, önek, API kodu, pakette varsa kısa ad, çok sözcüklü adların baş harfleri ve yerel takma ad dosyası
(`veri-yerel/isimler/kulup-takma-adlari.json`, Git dışı) kabul edilir; Türkçe harfler katlanır; birden çok aday numaralı listeden seçilir. Tek sözcüklü
addan baş harf kısaltması türetilmez (uydurma olurdu): bu tür kısaltma bir kez takma ad olarak kaydedilir (menü 14 kulüp seçerken sorar).

**İsim paketi tanıları (menü 9).** `gercek-isimler-hoca-tani.csv` (kulüp başına hoca adayları, eski / yeni kural aday sayısı, sınıf), `gercek-isimler-kulup-tani.csv`
(pakete girmeyen kulübün nedeni, eksik kanıt, çözüm ve tahmini sorgu), `gercek-isimler-lig-kupa-tani.csv` (eksik lig / kupa kimliği nedeni, aranan ham kayıt,
gereken sorgu). Hoca kuralı (V8.1): bitişi yazılmamış eski hoca satırı, aynı takıma açıkça daha geç ve paket gününden önce başlayan başka hocanın
başlangıcında kapanır; açık tarihlerle gerçek çakışma ve aynı gün başlangıç belirsiz kalır. Paket oyuncu / hoca kaydında isteğe bağlı `tam` (resmi tam ad)
alanı vardır; oyunda profil detayında gösterilir. Ek sorgu gerektirenler yalnız listelenir.

**Tek tıkla güncelleme.**
1. V8.1 ZIP'ini ayrı bir klasöre açın (V8 klasörünün yanına; üstüne açmak şart değil).
2. Açılan klasörde `GUNCELLE.cmd`'ye çift tıklayın. Mevcut V8 klasörü kardeş klasörlerde, Masaüstü / İndirilenler / Belgeler ve OneDrive'da aranır;
   birden çok bulunursa numaralı liste gösterilir (en son kullanılan önerilir); bulunamazsa yol sorulur.
3. Onaydan sonra sırasıyla: yedek (`yedek-<tarih>`; ham veri kopyalanmaz, dokunulmaz ve dosya sayısı / boyutu önce / sonra karşılaştırılır) → araç
   dosyaları kurulur (`veri-yerel/`, ham veri ve şifreli anahtar dosyasına dokunulmaz) → 22 sorgusuz adım (eşleştirme, reyting, başlangıç ve güncel
   kalibrasyon, gerçek isim paketi, ayrılış ve düşük dakika denetimleri, CA / PA, değer, pilot raporları, karşılaştırmalar) → `veri-yerel/raporlar/kontrol.html`
   tarayıcıda açılır.
4. API anahtarı ortama verilmez ve `API_FOOTBALL_SORGUSUZ=1` iken istemci hiçbir sorgu göndermez. Ek sorgu gerektirenler kontrol ekranında
   "ONAY BEKLİYOR" olarak listelenir; çalıştırılmaz.
5. Korunanlar (SHA-256 ile önce / sonra karşılaştırılır; biri değişirse sonuç KALDI): kota ve indirme ilerlemesi, kuyruk, kimlik tablosu / kulüp eşleşmesi,
   elle karar dosyaları, `kulup-ayari.json` (editör ayarı yazılmaz; etkisi önce / sonra gösterilir).
6. Bir adım başarısız olursa kalan adımlar atlanır ve `GERI-AL.cmd` önerilir (son yedeği geri yükler; ham veriye dokunmaz; sonradan değişen ilerleme
   dosyalarını yalnız `--zorla` ile ezer).

Gelişmiş: `GUNCELLE.cmd -Eski "<V8 klasörü>" -Evet` (sormadan), `GERI-AL.cmd -Yedek yedek-<tarih>`, `-Acma` (tarayıcıyı açma). Komut satırı:
`node scripts/apifootball/cli.mjs guncelle --yeni <yeni klasör> --eski <V8 klasörü> --evet`.

Doğrulanmayan: Windows PowerShell 5.1'de hiç çalıştırılmadı (Linux'ta PowerShell 7 ile ayrıştırma ve sentetik klasörde prova; başarılı yol Node uçtan
uca testiyle). Gerçek 306 kulüplük veri, gerçek isim paketi ve gerçek editör ayarı ile denenmedi.

## 9. Piyasa değeri ve maaş

> **Maaş/değer tutarlılığı ve tarife basamağı.** Rapor, CA yönü ile değer/maaş yönünün tutarlılığını ve kaynaklı maaşın korunduğunu satır başına denetler. `|ΔCA|≤3` iken maaş %15'ten fazla değişirse "tarife basamağı" işaretlenir. Neden: oyun motorunda maaş, kadro sırasına bağlı basamaklı bir fonksiyondur (`wages.ts` çapa mantığı); değer ızgarası ise düzgündür (en büyük sıçrama CA başına %12). Ayrıntı: sürüm çıktısındaki `MAAS-ESIK.md`.

API piyasa değeri ve maaş **vermez**; kaynak uydurulmaz. `api:rate` yalnız **girdi** üretir (`deger-girdileri.json`, hepsi "tahmin" etiketli); motor kodu değişmez.
Doğrulanmış maaş ve sözleşmeler korunur (API sözleşme bitişi de vermez).

| Girdi dosyasındaki alan | Değerleme motorundaki karşılığı (`src/engine/player/value.ts`, yalnız okundu) |
|---|---|
| `performansEgilimi` (son iki sezon ortalama maç puanı farkı) | form (`track.perf`) |
| `sezonlar[].dakika` | süre payı (`minutes`) |
| `sakatlikMacSayisi` (sezon başına maç kaçıran kayıt; gün değildir) | sakatlık geçmişi (`injury`) |
| `milliDakika` (takım adı = uyruk ise; yoksa `null`) | milli takım (`intl`) |
| `transferler[]` (bedel metni ham, ayrışırsa `bedelEUR`, tür; "API'nin bildirdiği") | piyasa sinyali / bilgi (`market`); sözleşme API'de yok |
| lig sınıfı (`aday-katman` sınıf bilgisi) | lig seviyesi (`level`) |
| CA adayı | oyuncu kalitesi (`development`) |

Başlangıçtan sonraki transferler geçmişe uygulanmaz (filtrelenir).

## 10. İstenen veri alanları × API

"G" = gerçek API ile doğrulandı (koordinatörün 10 sorguluk testi; 76 satırlık örnek). "B" = belgeden/varsayım, `probe`/ilk `run` ile doğrulanacak.

| İstenen | API'de | Durum |
|---|---|---|
| Doğum tarihi, yaş, boy, kilo, uyruk | `/players` oyuncu bloğu 20/20 dolu | G |
| Mevki, forma no, kulüp | kadro (`/players/squads`: id, name, age, number, position, photo hepsi dolu) | G |
| Transfer geçmişi | `/transfers?player=` çalışıyor; tür serbest metin ("Loan", "€ 12M", "Back from Loan"…) | G |
| Maç, dakika, ilk 11, yedek | games.appearences 75/76, minutes 64, lineups 64; substitutes.in 64, out/bench 27 | G |
| Gol, asist, şut, isabetli şut | goals.total 54, assists 57, shots.total 36, on 29 | G |
| Pas sayısı, kilit pas | passes.total 45, key 36 | G |
| **Pas isabeti** | eski ilk yoklamada passes.accuracy 10/76 (çoğunlukla boş); GÜVENİLİR TEMEL DEĞİL, gerçek doluluk `cli.mjs doluluk` ile ölçülür | G (yoklama) |
| Çalım | dribbles.attempts 33, success 29 (`past` boş) | G |
| İkili mücadele | duels.total 43, won 42 | G |
| Top kapma, müdahale, pas arası, blok | tackles.total 35, interceptions 29, blocks 16 | G |
| Faul, kart, penaltı | fouls 33/35, cards.yellow/red 75, penalty.scored/missed 50, saved 6 (`won`/`commited` boş) | G |
| Kaleci kurtarış | goals.saves 4, conceded 51 (kaleci sayısı az; örnek yetersiz) | G (kısmen) |
| Sezonluk ortalama maç puanı | games.rating 46/76 | G |
| Sakatlık geçmişi | `/injuries` (maç bazlı; lig-sezon kapsamına bağlı, bazı kademelerde `injuries:false`) | B (sınanamadı: askı) |
| Teknik direktör | `/coachs?team=` | B (sınanamadı: askı) |
| Takım istatistikleri | `/teams/statistics` | B (sınanamadı: askı) |
| Milli takım performansı | `/players` satırları arasında takım adı uyruğa eşitse; garanti yok | B (sınanamadı: askı) |
| Sayfa 2–3 erişimi (ücretsiz) | sınanamadı (askı); sayfa 4 reddi G: "maximum value of 3" | B / G |
| Piyasa değeri, maaş, sözleşme | API'de yok | — |
| Hız, ivme, zıplama, çeviklik, denge, zihinsel özellikler | API ölçmez | — |

Ayrıca sınanamayanlar: takım bazlı transfer listesi (`transfers?team=`) ve lig geneli oyuncu listesi (`players?league=&season=`; ücretsizde sayfa sınırına da takılır).

Gerçek API'de ayrıca: yarışma başına ayrı satır (lig, kupa, Avrupa, hazırlık; başka ülke ligindeki 0 dakikalı satırlar); `players` mevkisi "Forward" (kadroda "Attacker"
olabilir; araç ikisini de tanır); `errors` boşken `[]`, doluyken nesnedir.

## 11. İş yükü ve sorgu optimizasyonu

**Aşağıdaki sayılar TAHMİNDİR** (varsayımlar: lig başına 19 takım, takım-sezon başına ≈ 4 oyuncu sayfası, lig-sezon başına ≈ takım × 2 sayfa, UEFA yarışması-sezon başına ≈ 40 sayfa). Gerçek sayılar menü 6 / `api:status` ile izlenir;
`api:plan` aynı varsayımları indirilmiş ölçümlerle günceller. 216 yerli kulüp (12 lig × 18), 90 havuz kulübü.

| Aşama | Hesap | Sorgu |
|---|---|---|
| Doğrulama | 33 ülke lig listesi + büyük ligler için aday takım listeleri ≈ 24 + havuz ≈ 40 + UEFA ≈ 8 | ≈ 100–230 |
| Pilot (4 kulüp) | doğrulama 6 + kadro 4 + oyuncu sayfaları 4 kulüp × 4 sezon × ≈ 3–4 = 48–64 + takım istatistiği 16 + sakatlık 16 + teknik direktör 4 + transfer 4 | ≈ 100–120 |
| 12 lig: takım listeleri | 12 × 4 sezon | 48 |
| 12 lig: kadro / teknik direktör / transfer | 12 × 19 = 228 takım × 3 | 684 |
| 12 lig: takım istatistikleri | 228 × 4 sezon | 912 |
| 12 lig: sakatlık (lig+sezon) | 12 × 4 | 48 |
| 12 lig: oyuncu sayfaları (lig bazlı) | 12 × 4 × (19 × 2) | 1.824 (takım bazlı olsaydı 228 × 4 × 4 = 3.648) |
| UEFA yarışmaları | 3 × 4 sezon × 40 + takım/yoklama ≈ 12 | ≈ 490 |
| Havuz (90 kulüp) | kadro + teknik direktör + transfer 270; takım istatistiği 360; sakatlık 360; oyuncu 90 × 4 × 4 = 1.440 | ≈ 2.430 |
| **Tam indirme toplamı** | 48 + 684 + 912 + 48 + 1.824 + 490 + 2.430 | **≈ 6.440** |

Doğrulama + pilot + tam ≈ 6.700 sorgu: **tek günlük 7.000 sınırına neredeyse sığar**; sığmazsa ertesi gün kaldığı yerden sürer. Süre: 334 ms alt sınırla 6.440 × 0,334 ≈ 36 dakika; gerçekte API gecikmesi nedeniyle birkaç saat beklenmelidir.
Plan her zaman bugünkü kalan hakla karşılaştırıp taşan günleri yazar. Bu sayılar gerçek veriyle ölçülene kadar yaklaşıktır; en büyük belirsizlik oyuncu sayfası sayısı ve takım başına kadro büyüklüğüdür (±%30).

Eski ücretsiz paket planları (95/gün, sayfa ≤ 3, 34 günlük çekirdek) **geçersizdir**; hedef kullanım Pro'dur.

## 12. Lisans incelemesi (erişim tarihi 2026-12-17)

`https://www.api-football.com/terms`, `/documentation-v3`, `/pricing`, `/privacy`, `/faq` sayfalarına erişilemedi: Cloudflare doğrulama sayfası (HTTP 403,
"Just a moment...") döndü; `api-sports.io` ağ tarafından engelli. Aşağıdaki maddelerin **hepsi okunamadı**; tahmin yürütülmez:

| Konu | Durum |
|---|---|
| Ticari kullanım | erişilemedi — belirsiz, yazılı izin gerekir |
| Veriyi saklama/önbellekleme | erişilemedi — belirsiz, yazılı izin gerekir (araç yalnız yerel, Git dışı saklar) |
| Türetilmiş veri (istatistikten hesaplanan özellikler) | erişilemedi — belirsiz, yazılı izin gerekir |
| Yeniden dağıtım / çevrimdışı oyun paketine gömme | erişilemedi — belirsiz, yazılı izin gerekir; **bu yüzden pakete yazan komut yoktur** |
| Atıf zorunluluğu | erişilemedi — belirsiz |
| Ücretsiz paket kısıtları | belge okunamadı; gerçek API'den gözlendi: günde 100 sorgu, dakikada 10, yalnız 2022–2024 sezonları |
| Hesap başına tek anahtar | erişilemedi — belirsiz |

Sonuç: izin netleşene kadar API verisi yalnız yerel değerlendirmede kalır. Kullanıcının tarayıcıyla bu sayfaları okuması ve gerekirse sağlayıcıdan yazılı izin istemesi gerekir.

### Sağlayıcı desteğinin yanıtı (kullanıcının aktardığı, 2026-12-17)

Aşağıdakiler kullanıcının destek ekibinden aldığı yanıtın özetidir; koşullar sayfası hâlâ okunamadığı için sözleşme metniyle karşılaştırılmadı.

| Konu | Destek yanıtı |
|---|---|
| Hesap askısı | ücretli pakete geçiş genellikle askıyı kaldırır |
| Güncel sezonlar | ücretli pakette açılır |
| Türetilmiş ölçütler (istatistikten hesaplanan özellikler) | kurum içi kullanımda sorun yok |
| Ham API verisinin yeniden dağıtımı | yapılamaz |
| Türetilmiş verinin oyunla dağıtımı | üçüncü taraf (lig, kulüp, oyuncu) haklarına bağlı; sağlayıcı bu hakları vermez |

Sonuç değişmedi: API'den gelen ya da ondan türetilen hiçbir değer oyun paketine ve depoya girmez; yalnız yerel değerlendirmede kullanılır.

Uç nokta/hız sınırı/sezon bilgisi belge sayfasından doğrulanamadı; yukarıdaki değerler gerçek API yanıtlarından (G) ya da varsayımdır (B).

## Neyin doğrulanmadığı (2026-12-18)

- **Gerçek Pro hesabıyla hiçbir şey denenmedi.** Pro'nun gerçek günlük/dakikalık limitleri (7.500/gün, 300/dk beklenir) araçta sabit değildir; ilk `api:test` bunları okuyup raporlar.
- 2026/27 ve 2025/26 sezonlarının erişimi, `players?league&season&page≥4` (3. sayfa sonrası), sakatlık, teknik direktör, takım bazlı transfer ve takım istatistiği uçlarının gerçek yanıt biçimleri **doğrulanmadı**; yalnız sahte sunucuyla sınandı.
  `passes.accuracy` anlamı, alan dolulukları ve lig/kulüp doğrulamasının eşik değerleri (`dogrula.mjs` `ESIK`) ile UEFA yarışmalarının yapısal bulunması gerçek veride teyit edilmelidir; doğrulama kimlik büyüklüğüne bakmaz ama eşikler gerçek ad farklarıyla sınanmadı.
- Kulüp kimlik tablosunun eşikleri (§6b) yalnız sentetik adlarla sınandı; gerçek adlardaki başarı oranı, kuruluş yılı kanıtının yokluğu (pakette `founded` yok) ve `teams?country=` yanıtlarının gerçek biçimi **bilinmiyor**.
- `baslat.cmd` / `baslat.ps1` **Windows'ta denenmedi** (burada PowerShell yok); yalnız statik denetim.
- DPAPI saklama ve `Read-Host -AsSecureString` akışı Windows'ta denenmedi.
- Reyting katsayıları, güven aralığı ve lig sınıfı kayması ölçülmemiş varsayımlardır; **eşleştirme gerçek veriyle** (306 kulüp, 9.489 oyuncu) çalıştırılmadı; adayların futbol açısından doğruluğu bilinmez.
- İçe aktarma yalnız sentetik veriyle (150 oyunculu sahte lig) sınandı; oyun tarafı okuyucusu (yukarıdaki tasarım) yazılmadı.
- Lisans: sağlayıcı ham verinin yeniden dağıtımına izin vermiyor; türetilmiş verinin oyunla dağıtımı üçüncü taraf haklarına bağlı (§12). Bu yüzden katman ve ham veri dağıtım paketine eklenmez.
- Veri entegrasyonu gerçek verilerle doğrulanmadan **tamamlanmış sayılmaz**.

## 13. Testler

`npx vitest run tests/apifootball` (sentetik yerel sunucu; **gerçek API ile uçtan uca sınama değildir**):

- `limitler.test.ts`: sert sınırlar (7.000/gün, 180/dk, 334 ms), paralel sorgu yok, 181. sorgu 60 sn dolmadan başlamaz, askı/anahtar/429/kota/5 ağ hatası/beklenmedik gövdede durma, inmiş ham dosyanın korunması.
- `dogrula.test.ts`: kimlik büyüklüğünden bağımsız doğrulama, eşikler, UEFA yapısal bulma, doğrulanamayan lig/kulübün indirilmemesi, elle düzeltme.
- `kosu.test.ts`: plan, doğrulama E/H, pilot → kesinti → devam → kota → ertesi gün, menü 4 kapıları, tam indirme uçtan uca, anahtar taraması.
- `kimlik.test.ts`: kanıt modeli (ikiz kulüpler, aynı ad iki ülkede, yedek/kadın/genç takımlar, karşılıksız kulüp, kademe değiştiren, kadro, küresel atama), göç/kalıcılık/elle çözüm/CSV, ad içermeyen tanı, 306 kulüplük senaryo (sıfır yanlış eşleşme, ikinci çalıştırma 0 sorgu), PowerShell soru görünürlüğü. `pilotTamamla.test.ts`: pilot tamamlama (kesin sorgu sayısı, E/H) ve N kulüp daha planı.
- `zipYap.test.ts`: ZIP içeriği ve gizli değer reddi. `dunyaSunucu.ts`: sentetik dünya sunucusu.
- Hata işleme: 429, plan reddi, sezon aralığı ayrıştırma, sayfa sınırı (`maximum value of 3`), **hesap askıda** (anında durma, yeniden deneme yok, ham veriye yazılmaz, deftere sayılır, sonraki ilk iş `/status`).
- Toplama: sayfalama, eksik sayfa, **eksik tamamlama** (`players?id=&season=`), **pilot** (yalnız verilen takımlar), strateji `lig`, **Pro geçişi** (`--yalniz-eksik-sezonlar`: önce `/status`, sezon yoklaması, limit `limit_day`, yeniden sorma yok).
- Güvenlik: anahtar ve hesap e-postasının hiçbir dosyada bulunmaması; anahtar yokken hata; `sizinti.test.ts` (kaynakta anahtar/adres yok).
- Eşleştirme: benzetilmiş ad, adaş, mükerrer, eksik alan.
- Reyting: per-90, ağırlıklar, büzme, kaleci, köken, editör koruması, PA sızıntısı, kariyer başlangıcı, 54 özellik = `attrs.ts`; **null ≠ 0**, bayatlık, yaş eğrisi, az dakika, zayıf kanıt, gerekçe kaydı, 54 satırlık özellik tablosu.
- Uçtan uca (sentetik): toplama → eşleştirme → reyting → pilot → rapor, pilot hattı.
- `pro.test.ts`: bağlantı testi (≤ 20 sorgu, dört sezon, sayfa 1/3/4, askıda durma, defter ↔ API farkı), limitlerin `/status`'tan okunması, güvenlik payı yüzdesi, dakikalık hız sınırlayıcı (300/dk → 334 ms sert alt sınır; 10/dk → 7,5 sn), Pro sezon listesi ve lig stratejisi,
  ilerleme yüzdesi/kalan hak, kesinti sonrası devam (yinelenen istek yok), ücretsizden Pro'ya geçiş, anahtar sızıntısı (çıktı, dosyalar, CLI süreci).
- `kalibrasyon.test.ts`: güven ve %80 aralık değişmezleri, 2026/27 sezonunun geçmişe uygulanmaması, katman ad denetimi (paket adı sızarsa reddedilir), tahmin etiketli alanlar, uygulama (yalnız `uygulanir: true`).
- `iceaktar.test.ts`: sentetik toplama → eşleştirme → reyting → `import` (150 oyuncu): ad/PA/API kimliği içermeyen katman, ≥ 100 oyunculu karşılaştırma, katmanın Git dışı klasörde olması, `.gitignore` kapsamı, anahtar sızıntısı yok.
- `windows.test.ts`: başlatıcı statik denetimi (BOM, parantez dengesi, menü, anahtar akışı kuralları) ve aracın yalnız Node yerleşikleriyle bağımsız çalışması (PowerShell çalıştırılmadı).
- `pilot-deger.test.ts`: katman verilirse oyunun `valueOf` ve `wageDemandFor` işlevleriyle eski/yeni değer ve maaş istemi tahmini yazar; yoksa "veri yok" notuyla geçer.
