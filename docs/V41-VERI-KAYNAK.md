# V4.1 Veri Kaynağı Ölçümü (Görev D1)

Bu belge yalnızca **ölçüm ve belgelemedir**; motor ya da paket davranışı değiştirilmedi. Sayılar `npm run audit:provenance`
(`tests/veri/kaynakDokumu.test.ts`) ile üretilir, makine çıktısı `docs/v4-olcum/kaynak-dokumu.json` dosyasındadır.
Belgede gerçek kişi/kulüp adı yoktur; paketteki adlar bilerek değiştirilmiş adlardır, örnekler nötr kimliklerle (P01..P30) anılır.

## 1. Özet (başlık sayıları)

| Soru | Gerçek (doğrulanmış) kaynağa dayanan | Toplam | Not |
|---|---:|---:|---|
| Özellik: doğrudan sayı / ölçülmüş / "hesaplanan" | **0** oyuncu | 9.489 | 53 özelliğin hiçbiri kaynaktan sayı olarak gelmez (502.917 hücre) |
| Özellik: kaynakta yönü yazılı (`ct`, yalnız yön) | 2.017 oyuncu (%21,3) | 9.489 | sayı tahmindir; yalnız "güçlü/zayıf" yönü kaynaktan |
| Özellik: maç/gol ile zayıf çekim (yalnız bitiricilik) | 1.733 oyuncu (%18,3) | 9.489 | en çok 1,2 puan; oyunda "model" etiketli kalır |
| Maaş | **49** oyuncu (%0,5), hepsi TUR1 | 9.489 | KAP; 9.440 tahmin |
| Piyasa değeri | **0** | 9.489 | şemada alan yok, içe aktarma yolu yok; tamamı model |
| Sözleşme bitiş yılı | **651** (%6,9) | 9.489 | yalnız yıl (gün varsayım); TUR1 390 + TUR2 261 |
| Sözleşme: bonservis / opsiyon / imza / prim | 20 / 21 / 6 / 2 | 9.489 | yalnız TUR1 |
| Serbest kalma bedeli (clause) | **0** | 9.489 | alan yok, her zaman model |
| Özel futbolcu profili (hedef 1.000) | **1.426** kaynaklı (%142,6) | 1.000 | yüksek güvenli 807 tek başına hedefin %80,7'si |
| 30'luk örnek doğrulaması | 30/30 kaynak var; 165/173 iddia açık destekli (%95,4) | 30 profil | örneği yapan da bir yapay zeka okuru; bağımsız insan değil |
| "Gerçek VE dağıtılabilir" alan | **0** oyuncu | 9.489 | doğrulanmış ücret/sözleşme/biyografi kaynakları nonCommercial ya da unknown |

## 2. Yöntem ve katı tanımlar

- **Gerçek kaynak**: alana doğrudan bağlı, doğrulanmış türde (`kap`, `club`, `federation`, `provider`; `isVerifiedSource`) kaynak kimliği olan alan.
- `press` (ansiklopedi/Vikipedi) ve `estimate` doğrulanmış sayılmaz; "basın/ansiklopedi" olarak ayrı sayılır.
- Türetilmiş/modellenmiş değer hiçbir zaman "gerçek" sayılmaz. Her oyuncu bir kez sayılır.
- Lisans sınıfı (`sourceLicence`): 107 kaynak = açık 1 / atıf 9 / ticari olmayan 18 / bilinmeyen 79. TFF = nonCommercial; KAP = unknown.
- Testin kendi denetimleri (6 test, ~3 sn): her oyuncu bir kez; paket anahtarları `attrs/stats/seasons/imp` yok; piyasa değeri alanı yok; hiçbir ailede "computed" yok;
  kaynaklı profil tutarlılığı; oyun içi etiket ile görünüm tutarlılığı; rapor yazıcı.

Paket: 9.489 oyuncu (altı üst lig 3.321, ikinci ligler 3.344, kıta havuzu 2.824).

| Oyuncu | TUR1 | ENG1 | GER1 | ESP1 | ITA1 | FRA1 | Altı üst lig | İkinci ligler (6) | Kıta havuzu | Tümü |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Paket oyuncusu | 530 | 644 | 554 | 487 | 595 | 511 | 3.321 | 3.344 | 2.824 | 9.489 |

## 3. Özellikler

| Özellik | TUR1 | ENG1 | GER1 | ESP1 | ITA1 | FRA1 | Altı üst lig | İkinci ligler (6) | Kıta havuzu | Tümü |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Sezon (maç/gol) kaydı olan oyuncu | 248 (%46,8) | 513 (%79,7) | 399 (%72,0) | 369 (%75,8) | 451 (%75,8) | 329 (%64,4) | 2.309 (%69,5) | 1.219 (%36,5) | 1.456 (%51,6) | 4.984 (%52,5) |
| Olay verili sezon kaydı / tek bloklu istatistik / doğrudan sayı | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) |
| En az bir özelliği "hesaplanan" (gerçek ölçüm) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) |
| Bitiricilik hücresi maç/gol ile zayıf çekilen | 89 (%16,8) | 166 (%25,8) | 148 (%26,7) | 132 (%27,1) | 136 (%22,9) | 107 (%20,9) | 778 (%23,4) | 446 (%13,3) | 509 (%18,0) | 1.733 (%18,3) |
| En az bir özelliğin yönü kaynakta yazılı (ct) | 114 (%21,5) | 370 (%57,5) | 212 (%38,3) | 227 (%46,6) | 390 (%65,5) | 167 (%32,7) | 1.480 (%44,6) | 274 (%8,2) | 263 (%9,3) | 2.017 (%21,3) |
| Hiçbir özelliğinde kaynak girdisi yok | 366 (%69,1) | 220 (%34,2) | 275 (%49,6) | 212 (%43,5) | 171 (%28,7) | 285 (%55,8) | 1.529 (%46,0) | 2.703 (%80,8) | 2.139 (%75,7) | 6.371 (%67,1) |

- 53 özellik x 9.489 = 502.917 hücre: tahmin 493.267, yalnız yön 7.917, zayıf 1.523, zayıf+yön 210.
- Sezon satırı (maç+gol; dakika yok): 19.997 kayıt, 4.984 oyuncu (2023-2026). Olay verili kayıt 0, tek bloklu istatistik 0.
- Yön (`ct`): 2.017 oyuncu (633 iki okurlu, 1.384 tek okurlu), 7.594 kelime, 8.127 hücre. Sayı tahmin, yalnız yön kaynaktan.
- 53 özelliğin 34'ü kaynaktan yön alabilir; 19'u hiç alamaz (karar verme, topsuz hareket, takım oyunu, çeviklik, şut gücü, top kontrolü, uzun pas, ara pas, korner, kayarak müdahale, denge, doğal kondisyon, fizik, konsantrasyon, yaratıcılık, cesaret, azim, baskı, çıkış).
- 29 özelliğin istatistik tarifi var ama olay verisi pakette yok, bu yüzden hiçbiri çalışmaz.
- Bitiricilik: 1.740 kanıtlı oyuncunun 1.733'ünde sıfırdan farklı çekim; yalnız bu tek özellik, etiket "model".
- Aile bazında yalnız tahminli oyuncu: pas 8.654, bitiricilik 7.503, hız 8.710, top sürme 8.386, savunma 8.925, fizik 8.620, hava 8.957, kalecilik 9.369, zihin 8.785. "Hesaplanan" her ailede 0.
- Genel güç (`ovr`, 9.489) ve potansiyel (`pot`, 5.087) editör/kural tahminidir: 5.087 elle derlenmiş, 4.402 kural türevli; hiçbiri kaynaklı değil.

## 4. Maaş ve sözleşme

| Ücret / sözleşme | TUR1 | ENG1 | GER1 | ESP1 | ITA1 | FRA1 | Altı üst lig | İkinci ligler (6) | Kıta havuzu | Tümü |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Ücret: açıklanmış tutar (doğrulanmış kaynak) | 49 (%9,2) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 49 (%1,5) | 0 (%0,0) | 0 (%0,0) | 49 (%0,5) |
| Ücret: tahmin | 481 (%90,8) | 644 (%100,0) | 554 (%100,0) | 487 (%100,0) | 595 (%100,0) | 511 (%100,0) | 3.272 (%98,5) | 3.344 (%100,0) | 2.824 (%100,0) | 9.440 (%99,5) |
| Sözleşme kaydı (bitiş yılı) | 390 (%73,6) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 390 (%11,7) | 261 (%7,8) | 0 (%0,0) | 651 (%6,9) |
| Sözleşme var, ücret tutarı yok | 341 (%64,3) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 341 (%10,3) | 261 (%7,8) | 0 (%0,0) | 602 (%6,3) |
| Bonservis bedeli açıklanmış | 20 (%3,8) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 20 (%0,6) | 0 (%0,0) | 0 (%0,0) | 20 (%0,2) |
| Geliş tarihi (move) doğrulanmış | 121 (%22,8) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 121 (%3,6) | 0 (%0,0) | 0 (%0,0) | 121 (%1,3) |
| Geliş tarihi (move) yalnız basın/ansiklopedi | 20 (%3,8) | 118 (%18,3) | 74 (%13,4) | 85 (%17,5) | 143 (%24,0) | 79 (%15,5) | 519 (%15,6) | 453 (%13,5) | 283 (%10,0) | 1.255 (%13,2) |
| Kiralık, doğrulanmış | 21 (%4,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 0 (%0,0) | 21 (%0,6) | 0 (%0,0) | 0 (%0,0) | 21 (%0,2) |
| Kiralık, yalnız basın/ansiklopedi | 1 (%0,2) | 2 (%0,3) | 1 (%0,2) | 0 (%0,0) | 3 (%0,5) | 3 (%0,6) | 10 (%0,3) | 65 (%1,9) | 125 (%4,4) | 200 (%2,1) |

- Maaş: 49 oyuncu KAP kaynaklı (25 `wage` + 24 `wages`); 17 net, 1 brüt, 31 net/brüt belirtilmemiş; 38 EUR, 11 TRY; 35'i 2026-07-01 başlangıcında yürürlükte.
  Dayanak sınıfı (W2, `world/dealCost.ts wageBasisOf`): kesin brüt avro 1; net (brüte varsayımla) 17; net/brüt belirtilmemiş (brüt sayıldı) 31; brüt ama yabancı para 0.
  Kurla çevrilen (TRY) 11 (hepsi net ya da belirtilmemiş sınıfında), kuru bulunamayan 0; oyundaki karşılığı tahmin olan 48/49.
  602 sözleşmenin bitiş yılı var ama tutarı yok (341 TUR1, 261 ikinci lig).
- Bitiş yılı: 651 (tff-oyuncu 598, kap 53); gün varsayımdır. `deal.date` anlamı kaynağa göre açıklama/başlangıç tarihi arasında değişir; oyunda `contract.start` gerçek başlangıç değil kariyer başlangıç günüdür.
- Geliş tarihi (`move`) doğrulanmış 121; basın düzeyinde 1.255. `since` basın düzeyinde 7.908. Kiralık doğrulanmış 21, basın düzeyinde 200.
- Bonservis 20, opsiyon 21, imza 6, prim 2, menajer yüzdesi 17 (hepsi TUR1).
- Piyasa değeri: şemada alan yok, içe aktarma yolu yok; oyunda `marketValue` modeldir, görünümde "tahmin" notu (`player.valueWhy.estimate`) çıkar.
- Serbest kalma bedeli: alan yok; her zaman model.

### Biyografi (doğrulanmış / basın / pakette kaynaksız / tohumdan üretilmiş)

| Alan | Doğrulanmış | Basın/ansiklopedi | Kaynaksız | Üretilmiş |
|---|---:|---:|---:|---:|
| Doğum yılı | 679 | 7.371 | 255 | 1.184 |
| Doğum günü (ay-gün) | 679 | 7.359 | 0 | 1.451 |
| Uyruk | 275 | 7.649 | 1.565 | 0 |
| Mevki | 74 | 7.615 | 1.800 | 0 |
| Boy | 0 | 6.988 | 1.179 | 1.322 |
| Kilo | 0 | 1.665 | 0 | 7.824 |
| Ayak | 0 | 377 | 4.843 | 4.269 |
| Kulüp | 567 | 6.485 | 2.437 | 0 |

Ad: bilerek değiştirilmiş (gerçek değil). Doğrulanmış biyografi kaynaklarının hepsi nonCommercial/unknown lisanslıdır.

## 5. Oyun içi etiket denetimi

Altı ulusluk dünyada (5.585 paket + 613 üretilmiş oyuncu) etiket-görünüm tutarlılığı tüm oyuncularda denendi: hata yok.

- Özellik etiketi (5.585 x 53 = 296.005 hücre): model 289.595, kaynaklı yön (cited) 6.410, computed 0, disclosed 0.
- Maaş etiketi (W2 sonrası): disclosed 0, derived (dönüştürülmüş/varsayımlı) 33 (net 11, belirtilmemiş 22), model 5.528 ("tahmin gösterilir" ile aynı), bilinmiyor 24 (sözleşmesiz).
- Sözleşme bitişi: disclosed 362, model 5.199, bilinmiyor 24. Serbest kalma bedeli: model 5.561, bilinmiyor 24. Potansiyel: editör 4.739 / model 846.
- **Bulgu (W2 ile giderildi)**: önceden "disclosed" maaş 33 oyuncunun 33'ünde brüte çevrilmiş ya da net/belirtilmemiş varsayımlıdır (`applied=false`); kesin brüt 0. Etiket kesinliği olduğundan fazla gösteriyor; paket genelinde de 49 tutarın yalnız 1'i brüt açık yazılı. Artık bu 33'ü `derived` etiketi taşır ("Dönüştürüldü / varsayımla (tahmin)"); `disclosed` yalnız avro ve açık brüt tutardadır (oyunda 0).

## 6. 1.000 özel profil hedefi

Hedef aşıldı: **1.426 kaynaklı profil** (hedefin %142,6). "Özel profil" burada alışkanlık (habit) listesidir, özellik sayısı değil.

### Kanıt düzeyleri

| Düzey | Oyuncu | Pay |
|---|---:|---:|
| Kaynaklı (cited) | 1.426 | %14,8 |
| - yüksek güven (en az bir alışkanlık 3) | 807 | %8,4 |
| - orta güven | 619 | %6,4 |
| - tüm alışkanlıkları iki okurlu | 448 | %4,7 |
| - tüm alışkanlıkları yüksek güvenli VE iki okurlu | 101 | %1,1 |
| Editör profili (tahmin) | 34 | %0,4 |
| - bunun 26'sı okunup kanıt bulunamayanlardandır (`noStyle` da taşır), 8'i hiç okunmamış | 26 + 8 | |
| İstatistik dayanaklı profil | 0 | %0 |
| Okundu, kanıt yok (`noStyle`), editör profili YOK (ayrık) | **715** | %7,4 |
| Okundu, kanıt yok (`noStyle`) bayrağı taşıyan, editörlü olanlar dahil (çakışık sayı) | 741 | %7,8 |
| İncelenen toplam (kaynaklı 1.426 + `noStyle` 741; 26 oyuncu editör profiliyle de anılır) | 2.167 | %22,5 |
| Okunmamış, tohumdan üretilmiş | 7.475 | %77,5 |
| **Toplam (yüksek 807 + orta 619 + editör 34 + okundu-kanıtsız 715 + tohum 7.475)** | **9.650** | **%100** |

Alışkanlık sayısı/profil: 0:1, 1:722, 2:439, 3:169, 4:95.

### 9.650 oyuncunun ayrık dökümü ve 715 farkı

Veri 2026.12.5 ile 56 kopya kayıt çıktı (9.489 → 9.433; hepsi "tohumdan" sınıfındaydı); 2026.12.7 ile 12 kayıt daha çıktı, pakette olmayan 54 oyuncu eklendi (9.475); 2026.12.8 ile 62 oyuncu daha eklendi (9.537); 2026.12.9 ile altı yeni kulübün oyunda olmayan 113 oyuncusu eklendi (9.650). Belgenin sınıf tabloları yeni sayımdır; öteki tablolar 2026.12.4 (9.489 oyuncu) sayımıdır.

Her oyuncu tam bir sınıfa girer (`tests/veri/profilSinif.test.ts` ayrıklığı ve toplamı zorlar):

| Sınıf | Oyuncu |
|---|---:|
| Kaynaklı, yüksek güven | 807 |
| Kaynaklı, orta güven | 619 |
| Editör profili (26'sı `noStyle` da taşır, 8'i hiç okunmamış) | 34 |
| Okunup kanıt bulunamayan (`noStyle`), editör profili yok | **715** |
| Okunmamış, tohumdan üretilmiş | 7.475 |
| **Toplam** | **9.650** |

Önceki toplam "1.426 + 7.314 + 34 = 8.774" idi ve paketten 715 eksikti: eksik olan, kaynak metni OKUNUP oyun tarzına dair kanıt bulunamayan, profili olmayan oyunculardır. Bunlar "profilsiz" değil "okundu, kanıt yok"tur; bu yüzden ne kaynaklı ne tohumdan sayılmışlardı. Eşdeğer yazım: 2.167 okunan (1.426 profil + 741 `noStyle`) + 7.314 + 8 okunmamış editör = 9.489. `noStyle` bayrağı 741 oyuncuda vardır ama 26'sı editör profiliyle çakıştığından toplamda 715 sayılır (741 + 7.314 + 1.426 + 34 yazılsaydı 9.515 çıkardı). Bu belgedeki diğer sayılar (özellik 0, yönü yazılı 2.017, sezon satırı 4.984, sözleşme bitişi 651, maaş 49, bonservis 20, opsiyon 21, piyasa değeri alanı yok) bağımsız olarak yeniden sayıldı ve doğru çıktı; yanlış olan yalnız sınıf dökümüydü.

### Nasıl üretildi (`scripts/profil/`)

Özgün üretim (dönem içi, depo dışı): Vikipedi oyun-tarzı bölümleri 8 dilde toplandı (profil atıf dili: it 1.068, en 522, fr 221, pt 95, es 53, tr 26, de 24, nl 8); yapay zeka "okurları" yazılı bir kılavuzu izleyerek sınıfladı (36 alışkanlık, güven 2/3, kota yok, sıfır alışkanlık geçerli; **okurlar insan değil, yapay zekadır**); 655 oyuncu bağımsız ikinci okuma aldı; birleştirme belirleyici; paket yazıcı `prof.basis='cited'`, kaynak `vikipedi-tarz`, `[dil, revid]` yazar. Bir çizgi kalecisi atfı elle verildi (`kurallar/elle-atif.v1.json`).

Bu hat artık depoda `scripts/profil/` altındadır (ayrıntı: `scripts/profil/README.md`; çalıştırma: `npm run profil -- <altkomut>`). Gerçek isimli ham kaynak ve isim-kimlik eşlemesi yalnız Git dışı `veri-ham/profil/` klasöründedir; klasör yoksa hat açık hata verir. Depoya yalnız tarafsız çıktı (parmak izi + tür + tarih; isim yok) girer.

| Adım | Altkomut | Kural mı, model mi |
|---|---|---|
| 1 Kaynak listesi + indirme (yalnız ansiklopedi/Wikidata, genel UA, hız sınırı) | `kaynak-listesi`, `indir` | kural |
| 2 Kanıt cümlesi çıkarma | `kanit` | kural (metin çıkarımı kayıtlı sayfalarda 630/630 birebir) |
| 3 Eşleştirme (doğum tarihi + kulüp geçmişi + kimlik; adaşlar otomatik birleştirilmez) | `esle` | kural (kayıtlı bağlantı doğrulaması 8.078 kabul / 24 ret birebir) |
| 4 Sınıflandırma | `siniflandir` (kural tablosu `kurallar/siniflandirma.v1.json`) / `model-girdi`, `model-dogrula`, `model-birlestir` | kural tablosu yalnız ön eleme; asıl sınıflama MODEL okumasıdır |
| 5 Güven (kaynak sayısı, açıklık, güncellik: yüksek/orta) | `siniflandir` / `model-birlestir` | kural |
| 6 Tarafsız çıktı + paket uygulaması | `cikti`, `uygula` (varsayılan kuru çalıştırma; `--yaz` ile yazar) | kural |

Yeniden üretim ölçümü (kayıtlı okur çıktılarından, bu makinede):

- Okur çıktısı doğrulaması 0 hata; belirleyici birleştirme 2.167/2.167 kaydı birebir üretti (1.426 profil, 807 yüksek, 619 orta, 741 `noStyle`); paket uygulaması 9.489 oyuncunun tamamında `prof`/`noStyle` farkı 0 ve paket tümüyle eşit. Bu, "ham okur çıktısı elimizdeyken" 1.426 profil birebir yeniden üretilir demektir; `tests/veri/profilSinif.test.ts` ham veri klasörü varsa bunu çalıştırır, yoksa atlar.
- Kural tabanlı sınıflayıcı okur etiketlerini YENİDEN ÜRETEMEZ: 2.167 oyuncuda kesinlik 0,54, anma 0,45, F1 0,49, alışkanlık kümesi birebir eşleşme 858/2.167 (%39,6); budama yarılama ile yapıldı (hold-out F1 0,443 → 0,482). Yani 4. adım model okuması gerektirir; "yapay zeka okuru adımı yeniden üretim doğrulanamadı".
- Canlı çekim kontrolü 5 oyuncuyla yapıldı (indir→eşle→kanıt→sınıfla→çıktı çalıştı); canlı revizyonlar atıf revid'lerinden ilerlemiş olduğundan atıf kümesi canlı veriden yeniden üretilemez, yalnız kayıtlı ham veriden.
- Wikidata kulüp oyu ile çözülen 63 bağlantı (özgün `resolve` adımı) hatta taşınmadı.

### Lig başına kapsam

| Profil | TUR1 | ENG1 | GER1 | ESP1 | ITA1 | FRA1 | Altı üst lig | İkinci ligler (6) | Kıta havuzu | Tümü |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Kaynaklı profil (cited) | 83 (%15,7) | 271 (%42,1) | 146 (%26,4) | 143 (%29,4) | 286 (%48,1) | 110 (%21,5) | 1.039 (%31,3) | 177 (%5,3) | 210 (%7,4) | 1.426 (%15,0) |
|   yüksek güven (≥1 alışkanlık 3) | 41 (%7,7) | 162 (%25,2) | 80 (%14,4) | 79 (%16,2) | 192 (%32,3) | 63 (%12,3) | 617 (%18,6) | 90 (%2,7) | 100 (%3,5) | 807 (%8,5) |
|   orta güven | 42 (%7,9) | 109 (%16,9) | 66 (%11,9) | 64 (%13,1) | 94 (%15,8) | 47 (%9,2) | 422 (%12,7) | 87 (%2,6) | 110 (%3,9) | 619 (%6,5) |
|   bütün alışkanlıkları iki okurlu | 38 (%7,2) | 83 (%12,9) | 43 (%7,8) | 49 (%10,1) | 79 (%13,3) | 20 (%3,9) | 312 (%9,4) | 51 (%1,5) | 85 (%3,0) | 448 (%4,7) |
| Editör profili (tahmin; `noStyle` taşıyan 26'sı dahil) | 12 (%2,3) | 4 (%0,6) | 2 (%0,4) | 9 (%1,8) | 5 (%0,8) | 2 (%0,4) | 34 (%1,0) | 0 (%0,0) | 0 (%0,0) | 34 (%0,4) |
| Okundu, kanıt yok (`noStyle`), editör profili yok (ayrık) | 39 (%7,4) | 113 (%17,5) | 100 (%18,1) | 96 (%19,7) | 116 (%19,5) | 73 (%14,3) | 537 (%16,2) | 116 (%3,5) | 62 (%2,2) | 715 (%7,5) |
| Profil yok, tohumdan (tahmin) | 396 (%74,7) | 256 (%39,8) | 306 (%55,2) | 239 (%49,1) | 188 (%31,6) | 326 (%63,8) | 1.711 (%51,5) | 3.051 (%91,2) | 2.552 (%90,4) | 7.314 (%77,1) |
| **Toplam (kaynaklı + editör + okundu-kanıtsız + tohum; ayrık)** | 530 | 644 | 554 | 487 | 595 | 511 | 3.321 | 3.344 | 2.824 | 9.489 |

### Uydurma işaretleri (kontrol)

- 2.017 profil atfı ve 3.400 `ct` atfı: hepsi (dil, revid) çift olarak tekil, hiçbiri iki oyuncuda ortak değil; hepsi ham derlemede var (%100). Canlı Vikipedi sürümleri ağ kullanılmadığı için sorgulanmadı.
- 1.426 profilin hepsinde en az bir atıf (976x1, 328x2, 103x3, 19x4). Alışkanlık çakışması 0, kaleci kuralı ihlali 0.
- Aynı alışkanlık kümesi: 394 farklı küme; üç ve üzeri alışkanlıklı 264 profilde 23 yinelenen küme (en büyük 4). Tohumdan üretilen taban çizgisinde 464 profilde 64 yinelenen, en büyüğü 10: kaynaklı profil daha az kalıplı.
- Kaynak metin boyu: zengin 1.108, kısa 268, tek özellik 50.
- Profil düzeyinde atıf, alışkanlıklarının kaynaklarının birleşimidir; alışkanlıktan revizyona bağ pakette tutulmaz, bazı atıf revizyonları az destek verebilir (örnek P13).
- Zayıf nokta: `powerShots` 211 oyuncu, 195'i orta güven (V2 de en zayıf diye işaretledi).

### 30 profillik örnek (sabit tohum 4101)

- 30/30 atıf pakette (`vikipedi-tarz`: tür press, atıf lisansı, doğrulanmış tür değil) ve ham derlemede var; 30/30 alışkanlık listesi ve güven ham sonuçla aynı.
- Alışkanlık iddiaları: 57 iddia, 55 açık destekli, 2 sınırda (P05, P18), 0 desteksiz. 28/30 profilin tamamı açık destekli.
- Yön (`ct`) iddiaları: 116 iddia, 110 destekli, 5 sınırda (P04, P12, P16, P21, P24), 1 desteksiz (P24 +dayanıklılık "atletik yetenek").
- Toplam 173 iddia: 165 açık (%95,4), 7 sınırda, 1 desteksiz (hoşgörülü %99,4).
- Sınır: hükmü bir yapay zeka (ben) verdim, bağımsız insan değil; ham metin depoya kopyalanmadı.

## 7. Açıklar (dürüst liste)

1. Gerçek ölçülmüş özellik sayısı sıfır; olay/izleme verisi (pas, sprint, dakika) yok. Hız ve fizik için izleme verisi gerekir.
2. Piyasa değeri ve serbest kalma bedeli için kaynak yolu yok.
3. Maaş yalnız TUR1'de 49 oyuncu; beş büyük ligde 0. Doğrulanmış verinin dağıtım lisansı yok (0 gerçek+dağıtılabilir).
4. Sözleşme yalnız TUR1/TUR2; yalnız yıl.
5. Profillerin %77,1'i okunmamış tohum üretimi; kaynaklılar üst liglerde yoğun (ENG1/ITA1 yarıya yakın, ikinci lig %5,3, havuz %7,4).
6. Profil üretim betikleri artık `scripts/profil/` altında; ama okur (model) adımı belirleyici değildir ve ham okur çıktıları yalnız Git dışı `veri-ham/profil/` içinde durur (git ile taşınmaz, saklanmalıdır); atıf doğrulaması canlı değil.
7. Ücret "disclosed" etiketi kesinlik için fazla iddialıydı (bkz. bölüm 5); W2 ile giderildi: çevrilmiş/varsayımlı tutar `derived` etiketi alır.

### Sağlayıcı tablosu (kayıtlı ham sayfalardan yeniden kontrol; yeni fiyat uydurulmadı)

| Sağlayıcı | Doğrulanan | Bilinmeyen |
|---|---|---|
| Sportmonks | aylık 29/99/249 EUR, yıllık 24/79/199 EUR; şartlar çoğaltma/dağıtım/saklamayı yasaklar, kişisel ticari olmayan kullanım | özel plan fiyatı; ek satırlar (4/15/129 EUR aylık) açıklanmamış |
| football-data.org | 0/12/29/49/59/99/199 EUR, ek 15/30 EUR; madde 7.1 atıf, 9.1 iptal sonrası veri kullanılamaz | - |
| TheSportsDB | 0/9/20 USD; ücretsiz API geliştirme/test, mağaza yayını Premium/Business gerektirir; önbellek serbest | - |
| StatsBomb açık veri | lisans 1.2.1 dağıtım yok, 1.2.2 ticari kullanım yok (türev analiz dahil), 1.4 atıf, 2.2 kayıt | - |
| Hudl/Wyscout | site şartları bot/kazıma/izinsiz ticari kullanımı yasaklar (veri lisansı değil) | fiyat yok (demo iste): bilinmiyor |
| SkillCorner | açık veri MIT, 10 maç, tek lig 2024/25 | ticari fiyat bilinmiyor |
| Stats Perform, API-Football | sayfa okunamadı (erişim reddi / koruma) | hepsi bilinmiyor |
| openfootball | CC0 | - |
| Vikipedi | CC BY-SA (benzer paylaşım notu); hukuki değerlendirme yapılmadı | - |
| Serie A | şartlar 2.4/5.2 doğrulandı | - |
| KAP | kullanım şartları sayfası bulunamadı | bilinmiyor |

Bu tablo hukuki görüş değildir.

## 8. Önceki ajan taslaklarıyla farklar

| # | Önceki iddia | Ölçülen | Açıklama |
|---|---|---:|---|
| 1 | V1: 8.053 madde / 8.052 bağlı | 8.051 | `wiki` sayımı |
| 2 | V1b: kaydı çıkan 4.986 | 4.984 | V3: 2 oyuncunun lig satırı yok |
| 3 | V1b: 1.745 hücum oyuncusu | 1.740 (1.733 sıfırdan farklı) | tanım farkı |
| 4 | V3 bitiricilik: zayıf 1.740 / kaynaklı 251 / tahmin 7.498 | 1.733 / 253 / 7.503 | 7 sıfır çekimli kanıt oyuncusu; diğer aileler birebir aynı |
| 5 | V1 lisans 1/3/18/79 | 1/9/18/79 (107 kaynak) | sonradan 6 atıf kaynağı eklendi; taslak eski |
| 6 | V1: KAP şartları okunmadı | bulunamadı, bilinmiyor | çelişki değil, eski |
| 7 | V2: orta güvende ikinci okur uyumu %61 | örneğimde 35 orta alışkanlıktan 2 sınırda | ölçüt ve örnek farklı |
| 8 | Maaş "disclosed" kaynaklı sayılır | oyunda 33/33 dönüştürülmüş/varsayımlı | bulgu |
| 9 | V1b: ~10.855 düzeyi bilinen | 10.848 | güncel |
| 10 | V3: paket 13.099.706 B | 13.100.012 B | önemsiz |
| 11 | Kaynaklı 1.426 + tohum 7.314 + editör 34 = 8.774 (paket 9.489) | 9.489 = 807 + 619 + 34 + 715 + 7.314 | eksik 715: okundu, kanıt yok, editör profili yok (bkz. 6. bölüm) |

Birebir doğrulananlar: V2 lig profil tablosu, alışkanlık/arketip sayıları, 807/619/34, 2.167 incelenen, 139+34=173; V3: 19.997 kayıt, 4.984, 2.017 ct (633 iki okurlu), 651 sözleşme/679 doğum (TFF).

## 9. Doğrulanamayanlar

- Canlı Vikipedi revizyonlarının varlığı (ağ yok; yalnız ham derlemeyle karşılaştırıldı).
- Yapay zeka okuru adımının yeniden çalıştırılınca aynı etiketleri vereceği (model belirleyici değil; yalnız kayıtlı çıktılar birebir yeniden üretilir).
- V3'ün 25 kalan çelişkisi ve V2'nin 469'u (pakette açık çelişki bayrağı yok, yeniden sayılmadı).
- 30'luk örnek hükmü bir yapay zeka okurundan; bağımsız insan değil.
- V1'in StatsBomb/ham sayıları yeniden sayılmadı; arayüz ekranları görsel değil, yalnız görünüm modeli denetlendi.
- Tam test/e2e koşulmadı (görev kuralı).

## 10. Yeniden üretim

```bash
npm run audit:profil                          # sınıf toplamı + profil hattı testleri
npm run profil                               # hat altkomutları (bkz. scripts/profil/README.md)
npm run audit:provenance                      # docs/v4-olcum/kaynak-dokumu.json
KAYNAK_HAM=1 KAYNAK_RAPOR=/tmp/kaynak.json npx vitest run tests/veri/kaynakDokumu.test.ts   # örneklem dahil (depoya yazılmaz)
```
