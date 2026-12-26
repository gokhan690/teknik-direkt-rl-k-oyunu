# Ligler, Avrupa ve millî takımlar: kaynak notları (talimat 11)

Bu dosya, 11. başlık için doğrulanan kuralların kaynağını, kaynağın tarihini ve neyi doğruladığını tutar.
Kaynakların kendisi veri paketinin `sources` listesindedir (`src/engine/datapack/defaultPack.ts`; kimlik, ad, tür,
bağlantı, tarih). Lig başına kural durumu paketteki `official.status` alanındadır (0 kaynaklı, 1 tahmin,
2 ulaşılamadı) ve oyunda "Lig kuralları" penceresinde görünür. Okuma tarihi: 2026-12-11 / 2026-12-12 (ikinci işçi: TFF 1. Lig statüsü, TFF yabancı kuralı duyurusu ve UEFA oyuncu listesi duyurusu 2026-12-12'de okundu).

Güven düzeyi: **resmî** = federasyon / konfederasyon sayfası; **basın** = ansiklopedi ya da haber (resmî belgenin
kendisi okunmadı); **tahmin** = kaynak gösterilemedi, oyun varsayımı.

## Avrupa kupaları (2026/27)

| Kural | Oyundaki karşılığı | Kaynak (paket kimliği) | Kaynak tarihi | Güven |
|---|---|---|---|---|
| Lig aşaması 36 takım; üst kupada 8 maç (4 iç, 4 dış), tek puan tablosu | `BALANCE.cup.phaseSize`, `CONT_PHASE_MATCHES` | UEFA Şampiyonlar Ligi Yönetmeliği md. 17 (`uefa-ucl-yon-2627`) | 2026-07-29 | resmî |
| Kura: dört torba × dokuz kulüp; her torbadan iki rakip, biri içeride biri dışarıda; aynı ülkeden rakip yok; bir ülkeden en çok iki rakip | `pottedPhase`, `BALANCE.cup.potCap` | UEFA Şampiyonlar Ligi Yönetmeliği md. 16 (`uefa-ucl-yon-2627`) | 2026-07-29 | resmî |
| Üst kupa torbaları: 36 kulüp, dört torba, unvan sahibi birinci torbanın başında | `phasePotList` (unvan sahibi + kulüp itibarı sırası) | UEFA torba duyurusu (`uefa-ucl-torba-2627`) | 2026-08-27 | resmî |
| Alt kupa: 36 kulüp, altı torba × altı, 6 maç (3 iç, 3 dış); eleme takvimi (play-off turu şubat, son 16 mart, çeyrek final nisan, yarı final nisan–mayıs, final tek maç) | `pottedPhase` 6 × 6, `CONT_KO_WEEKS_FULL` | UEFA torba duyurusu (`uefa-uecl-torba-2627`) | 2026-08-28 | resmî |
| Katılım: üst kupa 29 doğrudan + 7 play-off galibi; orta kupa 13 doğrudan + 12 play-off galibi + üst kupadan düşenler; alt kupa 24 play-off galibi + 12 orta kupa play-off mağlubu; ilk 8 son 16'ya, 9–24 play-off turuna, 25–36 elenir | `BALANCE.cup.accessFull`, `fullEntrants`, `phaseBracket` | UEFA "lig aşaması kuraları" açıklaması (bağlantısı saklanmadı; aynı bilgi `vikipedi-uefa-2627` sayfalarında) | 2026-08-27 | resmî (bağlantı eksik) |
| Ülke sırası (1 İngiltere … 10 Türkiye … 55) ve ülke başına yer sayısı; 2026/27 lig aşaması katılımcıları | `coefRank`, hafif ülkelerin kulüp listeleri (`PackNation.light`) | Vikipedi (en) 2026–27 UEFA kupa sayfaları (`vikipedi-uefa-2627`) | 2026-12-07 | basın |
| Kayıt listesi: A listesi en çok 25 oyuncu (en az 2 kaleci); B listesi sınırsız, 1 Ocak 2005 ve sonrası doğmuş, kulüpte iki yıl kesintisiz | `BALANCE.cup.listSize` 25 (değişmedi); listesiz oynama hakkı artık doğum yılıyla (`isListYouth`: sezon yılı − 21, 1 Ocak); "kulüpte iki yıl" koşulu ve A listesindeki 8 yerli yetişmiş yer uygulanmaz | UEFA lig aşaması oyuncu listeleri duyurusu (`uefa-ucl-liste-2627`) | 2026-09-03 | resmî (yerli yetişmiş kotası uygulanmıyor) |
| Para ödülleri | oyundaki tutarlar değişmedi (kulüp başına aynı; 36 takımlı düzende toplam havuz büyür, eleme turu primi tur sırasıyla artar) | doğrulanamadı | – | tahmin |

Oyunda sadeleşen yanlar: ön eleme turları tek play-off turuna indirildi (23. sıra ve sonrasının şampiyonları alt
kupa play-off'undan girer); eleme ağacı her turda yeniden çekilir (resmî sabit ağaç kurulmadı); ilk sezonda unvan
sahibi yeri yoktur (önceki sezonun kupa şampiyonları pakette kayıtlı değil).

## Ligler (2026/27)

| Lig | Eşitlik bozma (oyundaki zincir) | Düşme / play-off | Kaynak | Güven |
|---|---|---|---|---|
| Türkiye 1 | ikili puan → ikili averaj → averaj → gol (zincir 1) | 3 kulüp düşer | Vikipedi (en) 2026–27 lig sayfası (`vikipedi-2026`) | basın |
| İngiltere 1 | averaj → gol → ikili puan (zincir 2); gerçek zincirde deplasman golü ve play-off da var | 3 kulüp düşer; 20 kulüp, 38 hafta | `vikipedi-2026` | basın |
| Almanya 1 | averaj → gol → ikili (zincir 2) | son 2 düşer, 16. sıra alt ligin 3.'süyle çift maç oynar (`relPlayoff`) | `vikipedi-2026` | basın |
| İspanya 1 | ikili puan → ikili averaj → averaj → gol (zincir 1); gerçek zincirde centilmenlik puanı ve play-off da var | 3 kulüp düşer (sayı sayfada açık yazmıyordu); 20 kulüp, 38 hafta | `vikipedi-2026` | basın; düşen sayısı tahmin |
| İtalya 1 | ikili puan → ikili averaj → averaj → gol (zincir 1); gerçekte şampiyonluk ve 17. sıra eşitliğinde play-off | 3 kulüp düşer (sayı sayfada açık yazmıyordu); 20 kulüp, 38 hafta | `vikipedi-2026` | basın; düşen sayısı tahmin |
| Fransa 1 | averaj → ikili puan → ikili averaj → gol (zincir 3) | son 2 düşer, 16. sıra düşme play-off'u oynar (`relPlayoff`; gerçekte alt ligin 3–5.'leri önce kendi aralarında oynar) | `vikipedi-2026` | basın |

İngiltere, İspanya ve İtalya'nın birinci ligi 25 Aralık 2026'daki paketle (`dataVersion` 2026.12.9) gerçekteki gibi 20 kulüptür. Bu tarihten önce
başlayan kariyerlerin ligi 18 kulüple sürer: lig büyüklüğü kariyerin kayıtlı kuralıdır. İkinci ligler oyunda 18 kulüptür.

| Kural | Durum | Kaynak | Güven |
|---|---|---|---|
| Türkiye yabancı kuralı (2026-27): A takım listesi en çok 28; Türkiye A Millî Takımı'nda oynama hakkı olmayan en çok 14 oyuncu, bunların en az 4'ü 01.01.2003 ve sonrası doğumlu (10+4); en az 14 oyuncu millî takıma uygun | Karar: oyunda **16** kalır, yaş koşulu yok. Gerekçe: kuraldaki "yabancı" millî takıma uygun olmayan oyuncudur; uygun çifte vatandaşlar yabancı sayılmaz. Paketteki kadrolarda tek uyruk alanı var, bu oyuncular yabancı görünüyor; 18 kadronun 10'unda bu yüzden 15–16 "yabancı" çıkıyor, 14 uygulanırsa bu kulüpler sezona kural dışı başlar. Sınır `transfer/market.ts` içinde uygulanır (bu bölümün dışında) | TFF duyurusu, basından (`tff-yabanci-2627b`, Habertürk 2026-05-21; `tff-yabanci-2627`, 2026-07-01) | basın (TFF metninin kendisi okunmadı) |
| Türkiye 2. kademe (2026-27): 20 kulüp; 2 doğrudan yükselir; 3.–7. play-off (4–7 ve 5–6 tek maç, kazananlar çift maç, galip 3.'yle tarafsız sahada tek maç final); 4 kulüp düşer; maç listesi 21, en çok 10 yedek, 5 değişiklik (3 duraksamada, uzatmada +1); A listesinde en çok 8 yabancı (en az 2'si 01.01.2003+ doğumlu, 8 yazılırsa) | Oyunda 18 kulüp, 2 doğrudan + 3.–6. arası dört kulüplü play-off, alt kademe yok (düşme yok), yedek 9, yabancı sınırı ülke başına tek değer (16). Süper Lig'den 3 kulüp düştüğü statüdeki katılım sayısından da doğrulanır (3 düşen + 4 çıkan + 13) | TFF 1. Lig statüsü 2026-27, madde 1, 3, 7, 13, Ek-2 (`tff-1lig-statu-2627`) | resmî; oyunda ölçekli |
| Öbür beş ligde yabancı / AB dışı / kulüpte yetişmiş oyuncu kuralları | oyunda sınır yok; resmî metne ulaşılamadı | – | tahmin |
| Değişiklik ve yedek sayısı (5 değişiklik, 9 yedek), kayıt listesi, kart cezası eşikleri | oyundaki değerler değişmedi; lig başına resmî metin okunmadı | – | tahmin |
| İkinci ligler (çıkan sayısı, yükselme play-off'u) | oyundaki değerler değişmedi | – | tahmin |

## Millî takımlar

| Kural | Oyundaki karşılığı | Kaynak (paket kimliği) | Kaynak tarihi | Güven |
|---|---|---|---|---|
| 2026'dan başlayarak yılda dört ara: mart (2 maç), haziran (2 maç), eylül sonu – ekim başı tek uzun ara (16 gün, 4 maç), kasım (2 maç) | `BALANCE.intl.breaks` (23 Eylül, 1 Ekim, 11 Kasım, 25 Mart), `summer` (10 Haziran) | FIFA Konseyi kararı (`fifa-takvim-2530`) | 2023-03-14 | resmî |
| Kıta turnuvası 2028 elemeleri: mart, haziran (11–15 Haziran), eylül–ekim, kasım 2027; play-off mart 2028 | dört sezonluk dönem: 2026–28 döngüsü kıta turnuvasına çıkar; haziran 2027 dinlenme yazında iki eleme maçı | UEFA EURO 2028 eleme kurası açıklaması (`uefa-euro28-eleme`) | 2026-12-06 | resmî |
| Dünya turnuvası 2030 ve elemelerinin günleri; turnuvaların temmuza sarkan gerçek takvimi | oyunda turnuvalar sezon devrinden (1 Temmuz) önce biter: kıta turnuvası 16–21 Haziran, dünya turnuvası 10–20 Haziran dolayı; izin süreleri oyun ayarıdır | doğrulanamadı | – | tahmin |
| Dünya turnuvasının konukları ve güçleri | kıta sıralaması olmayan ülkelerden, dünyadaki oyuncularına göre dört konuk; eksik oyuncu düzeyi `BALANCE.intl.guestRep` | – | – | tahmin |
