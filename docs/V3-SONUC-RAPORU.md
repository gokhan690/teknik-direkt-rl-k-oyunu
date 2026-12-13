# V3 sonuç raporu: gerçekçi futbolcu veritabanı, 54 özellik, alışkanlıklar ve kişilik

Başlangıç sürümü: `54a1f16` · paket sürümü: `2026.12.4` · kayıt şeması: **v18** · kariyer başlangıcı: 1 Temmuz 2026.

Ayrıntılı raporlar:
- [`docs/VERI-DENETIM.md`](VERI-DENETIM.md): veri kapsamı; ülke ve kulüp başına sayılar; sorunlar; başlangıç dünyasına kimin
  neden girdiği. `npm run audit:data` üretir.
- [`docs/BASLANGIC-DURUMU.csv`](BASLANGIC-DURUMU.csv): oyuncu başına başlangıç durumu.
- [`docs/V3-ETKI-RAPORU.md`](V3-ETKI-RAPORU.md): 54 özelliğin, 36 alışkanlığın ve 12 kişilik özelliğinin ölçülen etkisi.
  `npm run audit:effects` üretir.
- [`docs/PLAN.md`](PLAN.md), "V3 talimatı" bölümü: teknik notlar ve "basitleştirildi" kayıtları.

## Kısaca

- **Veri.** Gerçek kadrolar araştırıldı ve pakete işlendi.
  - Paketteki adlı futbolcu sayısı **5.087'den 9.489'a** çıktı; 306 kulübün hepsinin adlı kadrosu var.
  - Süper Lig'de oyunun ürettiği futbolcu sayısı **169'dan 59'a** indi.
  - Bu turda ağ erişimi vardı. Türkiye'de resmî kaynak (TFF futbolcu bilgileri, KAP açıklamaları) işlendi: resmî
    doğrulanmış alan hücresi **592'den 1.443'e** çıktı.
- **Özellikler.** Oyuncunun **54 özelliği** var: 53 sayısal özellik ve gizli "sakatlığa yatkınlık". Hepsi maç motorunda
  en az bir karara bağlı. CA ile PA ayrı; potansiyel hiçbir kulübe tam görünmüyor.
- **Alışkanlıklar.** **36 alışkanlık** var; oyuncu başına en çok 4. Alışkanlıklar talimatla, taktik disiplinle ve
  takımın oyun planına uyumla etkileşiyor. Antrenmanla alışkanlık kazandırılabiliyor ya da bıraktırılabiliyor.
- **Kişilik.** **12 kişilik özelliği** var. Etki alanları:
  - sözleşme pazarlığı ve transfer kararı;
  - gelişim;
  - soyunma odası;
  - maç performansı.
- **Korunanlar.**
  - 282 taktik kombinasyonu (`plans.test`).
  - Maç motorunun yapısı ve kariyer sistemi.
  - Benzetilmiş ad sistemi: depoda gerçek kişi ya da kulüp adı yok; kaynak bağlantısı yalnız kimlik numarasıyla tutuluyor.
- **Testler.**
  - Denge testi **109/109**.
  - Birim testleri **963 geçti, 0 kırık**.
  - Ekran testleri **15/15**.
  - Eski kayıtların hepsi (v2…v17) açılıyor.
- **Açık bulgu.** 20 sezonluk ekonomi koşusunda maaş/gelir oranı ikinci on yılda **%41–42**'ye iniyor. Bu, 10 sezonluk
  hedefin (%45–70) altı. Ayrıntısı ve önerisi aşağıda, "Açık kalanlar" bölümünde.

## Önce / Sonra

| Kontrol | Önce (`54a1f16`) | Sonra |
|---|---|---|
| Paketteki adlı futbolcu (306 kulüp) | 5.087 | **9.489** |
| Başlangıç dünyasındaki paket futbolcusu (altı ülke) | 5.005 | **5.558** |
| Süper Lig: paket futbolcusu / üretilen futbolcu | 299 / 169 | **412 / 59** |
| Resmî doğrulanmış alan hücresi (başlangıç dünyası) | 592 | **1.443** |
| Kaynaklı sözleşme (başlangıçta işlenen) | 220 | **362** (pakette 651) |
| Açıklanmış maaş (başlangıçta işlenen) | 19 | **33** (pakette 49) |
| Federasyon kişi numarasıyla bağlı futbolcu | 0 | **679** |
| Ansiklopedi maddesine bağlı futbolcu | 0 | **8.051** |
| Kilosu kaynaktan gelen futbolcu | 0 | **1.665** (kalanı boy ve mevkiden tahmin) |
| Temel veri teyit oranı (resmî + basın) | %1,7 | **%53,9** |
| Gücü dayanaklı tahmin (yöntem + güven işaretli) | 0 | **4.402** |
| Oyuncu özelliği | 29 görünür + 8 gizli | **53 görünür + gizli sakatlığa yatkınlık = 54**; 14 gizli |
| Oyun alışkanlığı | yok (paketteki artı/eksi yönler eğilime çevriliyordu) | **36**; oyuncu başına en çok 4; 12 çelişen çift |
| Kişilik özelliği | 6 (istikrar, büyük maç, profesyonellik, hırs, sadakat, mizaç) | **12** (aşağıda) |
| Gizli potansiyel | kullanıcı ve YZ kendi oyuncusunda gerçek değeri görüyordu | hiçbir kulüp tam göremiyor; kararlar tahmine dayanıyor |
| Kayıt şeması | v17 | **v18** (v17 → v18 geçişi ve örnek kayıt) |
| Denge ölçümleri | 89/89 | **109/109** (20 yeni ölçüm) |
| Kayıt boyutu: altı ülke / havuzlu dünya | 15,6 MB / 20,3 MB (V3 ilk tur) | **14,1 MB / 18,8 MB** (sınır 20 MB) |

## Veri araştırması ve kaynaklar

Kullanılan kaynaklar:

| Kaynak | Düzey | Ne alındı |
|---|---|---|
| TFF futbolcu bilgileri (kişi numarasıyla) | resmî | doğum tarihi, kulüp, sözleşme başlangıç ve bitişi (679 futbolcu) |
| TFF A takım listeleri ve kulüp siteleri | resmî | Türkiye kadroları (V2'den) |
| KAP özel durum açıklamaları (55 bildirim) | resmî | sözleşme kalemleri ve açıklanan ücret |
| ECB referans kurları (1 Temmuz 2026) | resmî | ücretlerin avroya çevrilmesi |
| İngilizce ve Türkçe Vikipedi, bağlı Vikiveri öğesi | basın | kadro, doğum, mevki, boy, kilo, ayak, kariyer, milli takım, transfer ve kiralık tarihleri |

Kaynak kayıtları:
- Pakette yalnız kimlik numarası tutuluyor (`tff:…`, `KAP …`, madde kimliği).
- Gerçek ad hiçbir dosyaya yazılmadı.
- Eşleştirme kimlik numarası, doğum ve kulüp birlikte tutunca yapıldı.

Kullanılmayanlar:
- Transfermarkt, FBref ve sofifa kullanılmadı.
- Avrupa liglerinde resmî kişi kaydı işlenmedi; bu oyuncuların teyidi basın düzeyinde.

Eksik kalanlar (dürüst durum):

| Alan | Durum |
|---|---|
| Sayısal özellik verisi (ölçülmüş) | **0 oyuncu.** İzinli bir kaynak yok; özellikler güç, mevki, yaş, boy, ayak ve kişilikten tahmin ediliyor ve oyunda "tahmin" işaretli |
| Zayıf ayak seviyesi | kaynak yok; tahmin |
| Sakatlık geçmişi | kaynak yok; gizli yatkınlık tahmin |
| Avrupa'da sözleşme ve ücret | resmî kaynak yok; oyunun ücret tarifesinden tahmin |
| Ayak bilgisinin teyidi | maddesi olan oyuncularda 7.674 kayıt teyitsiz (ayak dolu oranı %55) |
| TFF eşleşmesi | 266 aday kişi numarasına güvenle bağlanamadı (ad, doğum ve kulüp birlikte tutmadı); bağlanmadı |

Ülke ve kulüp başına sayılar `docs/VERI-DENETIM.md` içinde. Lig başına güce, değere ve ücrete göre ilk 30:
- güce göre altı ligde 30 oyuncunun 29–30'u paketteki gerçek kadrodan;
- en yüksek genel güç: Türkiye 88, İngiltere 92, Almanya 91, İspanya 93, İtalya 88, Fransa 92.

## 54 özellik

| Grup | Sayı | Yeni eklenenler (V3) |
|---|---|---|
| Teknik | 18 | şut gücü, top kontrolü, uzun pas, ara pası, penaltı, korner, kayarak müdahale, teknik kapasite |
| Zihinsel | 16 | konsantrasyon, liderlik, yaratıcılık, cesaret, sezgi, kararlılık, taktik disiplin, baskı altında performans |
| Fiziksel | 10 | denge, doğal kondisyon, fiziksel mücadele (+ ekranda gizli sakatlığa yatkınlık) |
| Kalecilik | 10 | yan toplar, pozisyon alma, kaleden çıkış, ayakla oyun, penaltı kurtarma |

- Her özellik maç motorunda en az bir kararı değiştiriyor. `src/engine/match/attrEffect.test.ts` bunu her özellik için
  ayrı sınıyor.
- Ölçülen etkiler `docs/V3-ETKI-RAPORU.md` içinde: 612 lig maçı, eşleştirilmiş. Örnekler (ev sahibinin bütün
  oyuncularında özellik +4):
  - bitiricilik atılan golü +0,11 artırıyor;
  - pozisyon alma yenen golü −0,14 azaltıyor;
  - agresiflik faulü +1,9, kartı +0,48 artırıyor;
  - dayanıklılık maç sonu kondisyonunu +1,7 artırıyor;
  - top kapma kapılan topu +1,5 artırıyor.
- Genel güç (1–99), CA ve PA ayrı tutuluyor.
  - Lig değiştiren oyuncunun yeteneği değişmiyor.
  - Potansiyel her kulüp için bir tahmin: kendi oyuncusunda dar, başkasının oyuncusunda geniş sapmalı.
- Yaşlanma mevkiye göre farklı:
  - kalecide yaş kayması var;
  - mevkiye göre düşüş ağırlıkları var;
  - özelliğe göre düşüş farklı (fiziksel önce, zihinsel geç).
- Gelişim etkenleri: süre, antrenman, antrenör, tesis, yaş, sakatlık; V3'te hırs ve adaptasyon da eklendi.
- Ölçek kalibrasyonu:
  - Özellik sayısı 29'dan 53'e çıkınca bir gelişim puanının CA karşılığı azaldı (ölçüm: 0,050).
  - `caPerPoint` 0,08 → 0,06 yapıldı; testi `src/engine/player/develop.test.ts`.

## Alışkanlıklar (36)

İçeri kat eder, çizgiye iner, savunma arkasına koşar, sırtı dönük oynar, uzaktan şut dener, ilk fırsatta şut çeker,
aşırtma dener, tek pas oynar, riskli pas dener, temposunu belirler, topla geriden çıkar, bindirme yapar, ceza sahasına geç
koşar, yakın markaj yapar, kayarak müdahale eder, sık yön değiştirir, dar alanda dripling yapar, topu ayağında tutar, oyunun
yönünü değiştirir, savunma arkasını süpürür (kaleci), yoğun baskı yapar, geride kalır, hücuma katılır, aceleci müdahaleye
girer, topla ileri taşır, basit oynar, erken orta açar, hava toplarına iddialı gider, gösteriş hareketleri dener, plase vuruş,
sert vuruş, topu almak için geriye gelir, kanatlara açılır, topu hızlı oyuna sokar (kaleci), yumruklamayı tercih eder
(kaleci), hakemle tartışır.

- **Talimatla etkileşim.**
  - Alışkanlıkların çoğu bir talimat eksenine bağlı (ör. "uzaktan şut dener" → şut ekseni).
  - Aynı yöndeki talimat alışkanlığı güçlendiriyor.
  - Ters talimat, oyuncunun taktik disiplini ve takım oyunu oranında bastırıyor.
  - Bastırılamayan pay bir **çatışma** sayılıyor ve oyuncunun becerilerine küçük bir bedel yazıyor.
- **Takım planına uyum.** Örnekler:
  - tek pas + hızlı tempo uyuyor;
  - topu ayakta tutmak + hızlı tempo ters düşüyor;
  - yoğun baskı + önde baskı uyuyor.
  - Uyum, becerilere küçük bir çarpan veriyor.
- **Üretim.** Alışkanlık özelliklerden, mevkiden, ayaktan, boydan ve kişilikten yatkınlıkla çekiliyor. Çelişen iki
  alışkanlık birlikte bulunmuyor. Pakette alışkanlık verisi yok: hepsi tahmin.
- **Antrenman.**
  - Kullanıcı bir oyuncuya alışkanlık kazandırmayı ya da bıraktırmayı seçebiliyor.
  - İlerleme haftalık birikiyor.
  - Hıza etki edenler: yaş, profesyonellik, kararlılık, taktik disiplin, adaptasyon, antrenman tesisi ve yatkınlık.
  - Oyuncu ekranında ve antrenman listesinde görünüyor.
- **Ölçülen etkiler** (612 maç; bütün saha oyuncularına eklendiğinde):
  - uzaktan şut dener → şut +1,0 (uzaktan şut sayısı en az %20 artıyor; `habits.test`);
  - hakemle tartışır → kart +0,76;
  - yoğun baskı → kondisyon −0,8;
  - bindirme → kondisyon −0,8.
  - Gol sütunlarındaki farklar alışkanlıklarda çoğunlukla ±0,15 gürültü sınırının içinde.
  - Tablonun tamamı etki raporunda.

## Kişilik (12)

| Özellik | Etkilediği yerler |
|---|---|
| Profesyonellik | gelişim, pazarlık sabrı, soyunma odası ağırlığı, basın |
| Sadakat | kalırken ücret indirimi, ayrılırken prim, başka kulübü düşünme eşiği, ayrılma isteği |
| Hırs | transfer seçimi (kulüp düzeyi), küçük kulübe gitme direnci, sonuçlara duyarlılık, gençken gelişim |
| Baskı altında performans | son dakikalarda başa baş skorda ve penaltıda şut becerisi |
| Büyük maç karakteri | büyük maçta form |
| İstikrar | maçtan maça form sapması |
| Sportmenlik | faul ve kart, hakemle tartışma alışkanlığına yatkınlık |
| Adaptasyon | yeni ülkede alışma dönemi (moral, gelişim), alışkanlık edinme hızı |
| Medyayla ilişki | basındaki söze tepki |
| Takım arkadaşlarıyla uyum | takım uyumu; lider ve takım havası etkisi; kırgınlığın yayılması |
| Yedek kalmaya tolerans | forma süresi şikâyeti; transferde forma süresinin ağırlığı |
| Para / kariyer önceliği | ücret talebi, pazarlık sabrı, maaş kıyası, transferde paranın ağırlığı |

- Değerler gizli. Oyuncu tanındıkça ekranda düşük / orta / yüksek bandı görünüyor.
- Etki büyüklükleri (4 / 11 / 18 değerinde) etki raporunun 3. tablosunda. Örnekler:
  - para önceliği 18 → ücret talebi ×1,07;
  - sadakat 18 → kalırken talep ×0,944;
  - yedek kalmaya tolerans 4 → şikâyet ×1,35.

## Maç motoru genişletmeleri

Yapı korundu: aynı olay zinciri, aynı taktik ve plan sistemi, 282 kombinasyon. Eklenenler:

- Yeni özellikler maç kararlarına bağlandı:
  - şut türü ve gücü;
  - ilk dokunuş ve top kontrolü;
  - ara pası ve uzun pas;
  - kayarak müdahale;
  - konsantrasyon (yorulunca savunma becerisinin korunması);
  - liderlik ve kararlılık (geride kalınca);
  - taktik disiplin (talimata uyma);
  - doğal kondisyon (yorulma);
  - kaleci çıkışları, yan toplar ve penaltı kurtarma.
- Alışkanlık katmanı eklendi: eğilim, konum, beceri, yorulma ve olay anları.
- Kişiliğin maç içi etkileri eklendi: istikrar, büyük maç, sportmenlik, baskı altında performans.
- Teknik direktör kararlarına iki kural eklendi:
  - **rahat önde olan takım geri çekilir ve oyunu yavaşlatır:** 55. dakikadan sonra 3+ farkla öndeyken;
  - **beraberliğe razı olma:** 78. dakikadan sonra, düşük riskli deplasman takımı.
  - Beraberliğe razı olma kuralının eşli ölçümü (22.032 maç): beraberlik +0,37 puan, 0-0 +0,42 puan; şut ve gol
    değişmedi.

## Veri tutarsızlıkları ve başlangıç dünyası (§6)

- Paketteki her oyuncunun 1 Temmuz 2026'daki yeri ve nedeni dünya üretiminin kendi kadrolarından okunuyor.
- Oyuncu oyuncu liste `docs/BASLANGIC-DURUMU.csv` dosyasında. Testler bu listenin üretilen dünyayla birebir aynı olduğunu
  doğruluyor.
- Neden kodları:
  - `squad`: kulübünün kadrosunda;
  - `oldClub`: sonradan geldi, başlangıçta eski kulübünde;
  - `early`: eski kulübüne sığmadı, yeni kulübünde erken başlıyor;
  - `free`: serbest;
  - `youth`: U19 kadrosunda;
  - `capped`: kadro planına sığmayan tahminli ekleme;
  - `abroad`: paketin dışındaki bir kulüpten geldi.
- Neden 9.489 paket oyuncusundan 5.558'i altı ülkeli başlangıç dünyasında?
  - 2.824 kayıt yalnız kıta havuzu açıkken yüklenen 288 kıta kulübünde.
  - 1.548 kayıt hiçbir başlangıç dünyasında yok: kadro planına sığmayan tahminli eklemeler ve paket dışı kulüpten
    gelenler.
- Sözleşme ve ücret farkları (651 ↔ 362, 49 ↔ 33) ve kadrosu 26'yı aşan kulüpler aynı bölümde açıklanıyor.
- Sorun listesi:
  - yinelenen kişi 0;
  - aynı kulüpte aynı forma numarası 4 kayıt;
  - kariyer–kulüp çelişkisi 1;
  - eskimiş madde ya da adaş olabilecek kayıt 28 (elle bakılmalı);
  - hiçbir kaynakla eşleşmeyen kayıt 99.
  - Çelişkiler veride düzeltilmedi; raporda listeleniyor.
- Kulüp ve rol dayanaklı güç tahmini (1.189 kayıt) bu turda kulübün paket düzeyine bağlandı:
  - tahminlerin ortası, kulübün en iyi 11'inin 18 iç puan altında;
  - önceki tahminler bu düzeyin 15–25 puan altına yığılmıştı;
  - test: `tests/veri/tahmin.test.ts`.

## Denge ve ayar değişiklikleri

`npm run balance`: **109/109 ölçüm aralıkta.** Tek ülke 57/57, altı ülke ve havuzlu dünya 52/52.

| Ölçüm (tek ülke, 10 sezon) | Değer | Hedef |
|---|---|---|
| Maç başına gol | 2,66 | 2,5–3 |
| Beraberlik | %23,5 | 23–28 |
| 0-0 | %7,2 | 6–9 |
| 5+ farklı maç | %2,0 | ≤ 2,5 |
| Takım başına şut | 13,5 | 11–14 |
| Kadro gücü ↔ puan korelasyonu | 0,747 | 0,72–0,90 |
| Ortalama CA kayması | %−1,2 | ±3 |
| Para artışı (yıllık) | **%−4,8** | ±5 (sınıra yakın; aşağıda) |
| Maaş / gelir | %56,8 | 45–70 |
| İflas | 0 | 0 |

| Ölçüm (altı ülke / havuzlu dünya, 10 sezon) | Değer | Hedef |
|---|---|---|
| Ortalama CA kayması | %−1,7 | ±4 |
| Para artışı (yıllık) | %3,3 / %2,0 | ±5 |
| Maaş / gelir | %47,3 / %53,4 | 45–70 |
| Oyuncu değeri medyanı | %−18,4 / %−16,7 | ±25 |
| İflas | 0 / 0 | 0 |
| Yeni kuşakta yıldız (CA ≥ 150) | %1,2 | 0,05–8 |
| Hafif kıta kulübündeki genç / lig genci gelişim oranı | 0,98 | 0,4–1,6 |

Değişen katsayılar (hepsi `src/engine/balance.ts` içinde, gerekçesi yanında yazılı):

| Katsayı | Önce | Sonra | Neden |
|---|---|---|---|
| `develop.caPerPoint` | 0,08 | 0,06 | 53 özellikte bir gelişim puanının CA karşılığı azaldı |
| `player.wageBase` | 8.500 | 9.100 | altı ülkede maaş/gelir %42–44'te kalıyordu |
| `economy.heatBack` | 0,02 | 0,05 | piyasa ısısı alt sınırına yapışıyordu |
| `world.importsWorld` / `importCaShift` | 2 / 7 | 3 / 11 | paket yıldızları yaşlanırken üst düzey yenilenmiyordu |
| `match.skillScale` | 73 | 76 | beraberlik ve 5+ farklı maç hedef dışındaydı |
| `match.shotXg` | 0,094… | 0,088… | gol 2,82 çıkıyordu |
| Uzak şut ağırlığı (`match.actions`) | 0,016 / 0,034 | 0,014 / 0,029 | takım başına şut 14,08 çıkıyordu |
| `match.coach.comfort…`, `settle…` | yok | yeni | rahat önde ve beraberliğe razı takım davranışı |

Ekonomi kuralı değişiklikleri:
- Mali baskıdaki YZ kulübü sözleşme yenilerken bütçesine sığmayan zammı vermiyor; oyuncu serbest kalıyor.
- Kasası eksiye düşen mali baskıdaki kulüp, açığı kapatacak kadar satış arıyor.
- Önceden yalnız kriz anında satış yapılıyordu. Havuzlu dünyada bir kulüp sahibinin taban desteğine yapışıp iflas sayılıyordu;
  şimdi iflas 0.

## Uzun koşular

Hepsi altı ülkeli dünyada, bot menajerle oynandı.

| Koşu | Kulüp | İflas | Para (yıllık) | Maaş / gelir | CA kayması | Değer medyanı | Kovulma |
|---|---|---|---|---|---|---|---|
| Kariyer 1 (10 sezon) | büyük kulüp | 0 | %+3,2 | %47,8 | %−1,4 | %−15,8 | 0 |
| Kariyer 2 (10 sezon) | orta sıra | 0 | %+3,3 | %47,1 | %−1,3 | %−15,8 | 3 |
| Kariyer 3 (10 sezon) | 1. Lig | 0 | %+3,9 | %47,2 | %−1,5 | %−20,5 | 2 |
| Ekonomi (20 sezon) | — | 0 | %+2,0 | %44,2 | %−1,4 | %−15,8 | 4 |

- 20 sezonda ekonomi kararlı:
  - iflas yok;
  - kasa her yıl büyüyor;
  - CA düzeyi 14. sezondan sonra yeniden yükseliyor (106,3 → 107,3).
- Maaş/gelir ilk on yılda %48'den %44'e, ikinci on yılda %41–42'de düz gidiyor.
  - Neden: ücret tarifesi kulüp gelirinin 0,55 üssüyle ölçekleniyor (`finance.payExp`). Zengin liglerde gelir sabit
    kalırken ücretler oyuncu düzeyine iniyor (İngiltere ortalama ücreti 79 bin → 65 bin €).
  - İki kaldıraç denendi: dışarıdan gelen yıldız sayısı ve düzeyi. Oranı değiştirmediler (%44,4 / %44,5).
- Tek ülkede (Türkiye) beş tohumda para artışı: %−4,8 / −2,8 / +0,6 / −0,4 / −1,4.
  - Ortalaması %−1,7, aralıkta.
  - Denge testinin tohumu dağılımın kenarında. İki büyük kulüp kasasını harcıyor; biri 10. sezonun sonunda mali krizde
    (borçlu, maaş/gelir %72).

## Eski kayıtlar

- v2…v17 örnek kayıtların hepsi açılıyor ve oynanıyor. Eski motorla oynanmış v15 kariyeri ve altı ülkeli v14/v15 dünyaları
  da açılıyor.
- v17 → v18 geçişi:
  - yeni 24 özelliği eski özelliklerden türetiyor;
  - kişiliği ve alışkanlıkları dolduruyor.
- Yeni örnek kayıt: `tests/fixtures/saves/v18.json`. Var olan örneklere dokunulmadı.
- Kayıt paketlenmesi: oyuncu alt kayıtları anahtarsız yazılıyor. Havuzlu dünya 20,3 MB'tan 18,8 MB'a indi.

## Mobil performans ve çevrimdışı

Ölçümler bu bulut makinesinde yapıldı (4 çekirdek). Orta seviye Android telefonda ayrıca ölçülmedi.

| Ölçüm | Değer | Bütçe |
|---|---|---|
| Hızlı mod: en yavaş hafta / ortalama hafta | 240 ms / 123 ms | 330 / 165 ms |
| Havuzlu dünya: en yavaş hafta / ortalama | 292 ms / 154 ms | 450 / 330 ms |
| Tam mod (6 ülke tam motor): en yavaş / ortalama | 742 ms / 298 ms | 900 / 330 ms |
| Tek ülke: en yavaş hafta / tek maç | 126 ms / 4,0 ms | 330 / 8 ms |

- Çevrimdışı açılış ve oynama ekran testiyle doğrulandı (PWA).
- Önbellek 23 dosya, 5,4 MB. Motor dosyası 4,5 MB (veri paketi içinde).

## Test özeti

| Test | Sonuç |
|---|---|
| `npm run check` (lint + tip + birim test + derleme) | geçti: 963 test, 0 kırık |
| Ekran testleri (Playwright, 360×740) | 15/15 |
| Denge testi (`npm run balance`) | 109/109 |
| 282 taktik kombinasyonu (`plans.test`) | geçti |
| Eski kayıt örnekleri (v2…v18) | geçti |
| 3 kariyer × 10 sezon, 1 × 20 sezon | iflas 0 (tablo yukarıda) |
| Özellik ve alışkanlık etki raporu | `docs/V3-ETKI-RAPORU.md` |
| Veri denetimi | `docs/VERI-DENETIM.md` |

Bu turda değişen testler:
- Dondurulmuş durum özetleri güncellendi.
- Dünyaya bağlı üç senaryo testi yeni tohuma alındı:
  - yönetim değerlendirmesi;
  - kırmızı kart akışı (forvet 30. dakikadan önce sakatlanıyordu);
  - "iddialı söz" basın testi.
- Yoğun baskı testi artık sahadaki oyuncuların **ortalama** kondisyonunu ölçüyor. Toplam, sakatlanıp çıkan oyuncu sayısına
  bağlıydı.

## Açık kalanlar ve kararınız gerekenler

1. **Uzun vadeli maaş/gelir (20 sezon).** Önerim: ücret tarifesine ülke zenginliği terimi eklemek ya da `payExp`'i
   yükseltmek. Ancak bu Türkiye'yi (tek ülke, maaş/gelir %57, kasa sınıra yakın) ters yönde etkiler; iki dünya birlikte
   ayarlanmalı. Ayrı bir ekonomi turu olarak yapabilirim.
2. **Tek ülkede para artışı %−4,8.** Hedef içinde ama sınıra yakın; beş tohumun ortalaması %−1,7.
3. **Avrupa'da resmî veri.** Avrupa federasyonları ya da lisanslı bir sağlayıcı için kullanım izni ve kaynak kararı
   sizin. Sayısal özellik verisi için de izinli bir kaynak gerekiyor.
4. **Commit ve push.** Hiçbir değişiklik commit'lenmedi ve gönderilmedi; onayınızı bekliyor.
