# Veri denetimi (V3)

Paket sürümü: 2026.12.4 · kariyer başlangıcı 1 Temmuz 2026 · komut: `npm run audit:data`

Kulüp adları oyundaki benzetilmiş adlardır; sorunlu kayıtlar paket kimliğiyle verilir. Gerçek ad yoktur.

## Önce / Sonra

| Ölçüt | Önce (54a1f16) | Sonra |
|---|---|---|
| Paket futbolcusu (başlangıç dünyasında, altı ülke) | 5.005 | 5.585 |
| Paketteki adlı futbolcu (tümü; 288 kıta kulübü dahil) | 5.087 | 9.489 |
| Süper Lig paket futbolcusu (başlangıç kadrolarında) | 299 | 412 |
| Süper Lig üretilen futbolcu | 169 | 60 |
| Kaynaklı sözleşme (resmî, başlangıçta) | 220 | 362 |
| Açıklanmış maaş (resmî) | 19 | 33 |
| Sayısal özellik verisi bulunan oyuncu | 0 | 0 |
| Temel veri doğrulama oranı (resmî kaynak) | %1,7 | %3,2 |
| Temel veri teyit oranı (resmî + basın) | %1,7 | %53,8 |
| Ansiklopedi maddesine bağlı oyuncu | 0 | 8.051 |
| Gücü dayanaklı tahmin (yöntem + güven işaretli) | 0 | 4.402 |
| Resmî alan hücresi (doğrulanmış, başlangıç dünyasında) | 592 | 1.443 |

Resmî hücreler Türkiye'den gelir: federasyonun futbolcu bilgileri sayfası (kişi numarasıyla: doğum tarihi, kulüp, sözleşme
başlangıcı ve bitişi) ve KAP özel durum açıklamaları (sözleşme kalemleri, açıklanan ücret). Avrupa'daki oyuncular için resmî kaynak
işlenmedi; teyitleri basın düzeyindedir (ansiklopedi maddesi, ayrı satırda). Resmî oran yavaş artar, çünkü paydası (adlı oyuncu) da büyüdü.

## Ülke başına

Yüzdeler alanın dolu olduğu oyuncu oranıdır; alanın kaynağı (resmî, basın, tahmin) "Sorunlar" bölümündeki teyit tablosunda.

| Ülke | Lig kulübü | Kıta kulübü | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynakta olup pakette olmayan |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| TUR | 36 | 0 | 1.086 | %64,0 | %64,4 | %72,9 | %69,9 | %95,9 | %64,0 | %53,1 | 651 | 49 | 40 | 155 | 10 | 329 | 20 |
| ENG | 36 | 0 | 1.288 | %98,2 | %98,2 | %94,3 | %72,6 | %77,7 | %98,1 | %83,9 | 0 | 0 | 5 | 253 | 267 | 378 | 74 |
| GER | 36 | 0 | 1.092 | %86,3 | %86,0 | %88,3 | %80,2 | %93,9 | %86,1 | %69,0 | 0 | 0 | 8 | 127 | 63 | 225 | 0 |
| ESP | 36 | 0 | 1.004 | %98,4 | %98,4 | %99,1 | %89,6 | %92,8 | %98,3 | %69,7 | 0 | 0 | 6 | 151 | 57 | 106 | 0 |
| ITA | 36 | 0 | 1.169 | %85,3 | %84,6 | %89,3 | %76,7 | %87,9 | %85,1 | %68,4 | 0 | 0 | 26 | 289 | 131 | 293 | 1 |
| FRA | 36 | 0 | 1.026 | %76,3 | %76,1 | %82,6 | %76,3 | %94,6 | %76,2 | %58,4 | 0 | 0 | 11 | 118 | 24 | 247 | 0 |
| NED | 0 | 6 | 186 | %97,3 | %97,3 | %93,5 | %3,8 | %90,3 | %96,2 | %89,2 | 0 | 0 | 9 | 34 | 18 | 186 | 0 |
| POR | 0 | 5 | 156 | %95,5 | %94,9 | %94,9 | %4,5 | %90,4 | %95,5 | %82,1 | 0 | 0 | 8 | 18 | 15 | 156 | 0 |
| BEL | 0 | 5 | 156 | %82,1 | %81,4 | %78,2 | %4,5 | %96,8 | %82,1 | %68,6 | 0 | 0 | 7 | 11 | 4 | 156 | 20 |
| DEN | 0 | 3 | 86 | %86,0 | %86,0 | %83,7 | %2,3 | %95,3 | %86,0 | %74,4 | 0 | 0 | 4 | 9 | 4 | 86 | 0 |
| CRO | 0 | 3 | 103 | %82,5 | %82,5 | %79,6 | %3,9 | %90,3 | %82,5 | %74,8 | 0 | 0 | 7 | 11 | 8 | 103 | 0 |
| SUI | 0 | 3 | 102 | %71,6 | %70,6 | %67,6 | %3,9 | %83,3 | %71,6 | %54,9 | 0 | 0 | 5 | 8 | 3 | 102 | 18 |
| SWE | 0 | 3 | 84 | %73,8 | %72,6 | %61,9 | %2,4 | %95,2 | %73,8 | %61,9 | 0 | 0 | 2 | 1 | 2 | 84 | 0 |
| NOR | 0 | 5 | 141 | %87,9 | %87,9 | %80,9 | %0,7 | %100,0 | %87,9 | %73,8 | 0 | 0 | 2 | 3 | 0 | 141 | 0 |
| SCO | 0 | 4 | 140 | %99,3 | %99,3 | %95,0 | %5,7 | %84,3 | %99,3 | %80,0 | 0 | 0 | 11 | 29 | 22 | 140 | 0 |
| AUT | 0 | 4 | 126 | %86,5 | %86,5 | %85,7 | %4,0 | %91,3 | %86,5 | %77,0 | 0 | 0 | 6 | 12 | 11 | 126 | 0 |
| POL | 0 | 4 | 137 | %75,2 | %75,2 | %74,5 | %0,7 | %90,5 | %75,2 | %67,9 | 0 | 0 | 10 | 11 | 11 | 137 | 0 |
| SRB | 0 | 3 | 101 | %84,2 | %84,2 | %83,2 | %4,0 | %94,1 | %84,2 | %69,3 | 0 | 0 | 7 | 9 | 5 | 101 | 0 |
| BIH | 0 | 2 | 61 | %63,9 | %63,9 | %63,9 | %0,0 | %98,4 | %63,9 | %57,4 | 0 | 0 | 1 | 0 | 0 | 61 | 0 |
| GRE | 0 | 5 | 168 | %95,2 | %95,2 | %95,2 | %4,2 | %86,3 | %95,2 | %85,7 | 0 | 0 | 12 | 34 | 22 | 168 | 0 |
| HUN | 0 | 3 | 103 | %71,8 | %71,8 | %70,9 | %1,0 | %93,2 | %71,8 | %56,3 | 0 | 0 | 1 | 13 | 7 | 103 | 0 |
| CZE | 0 | 5 | 151 | %84,8 | %84,8 | %82,8 | %1,3 | %92,1 | %84,8 | %71,5 | 0 | 0 | 6 | 17 | 12 | 151 | 0 |
| SVK | 0 | 3 | 85 | %70,6 | %70,6 | %69,4 | %1,2 | %98,8 | %70,6 | %64,7 | 0 | 0 | 0 | 2 | 0 | 85 | 0 |
| UKR | 0 | 3 | 102 | %90,2 | %90,2 | %89,2 | %1,0 | %93,1 | %90,2 | %82,4 | 0 | 0 | 3 | 7 | 7 | 102 | 0 |
| ROU | 0 | 3 | 102 | %82,4 | %82,4 | %82,4 | %2,9 | %94,1 | %82,4 | %63,7 | 0 | 0 | 3 | 11 | 6 | 102 | 0 |
| SVN | 0 | 2 | 58 | %69,0 | %69,0 | %67,2 | %0,0 | %96,6 | %69,0 | %65,5 | 0 | 0 | 2 | 2 | 2 | 58 | 0 |
| FIN | 0 | 2 | 70 | %78,6 | %78,6 | %74,3 | %0,0 | %90,0 | %78,6 | %61,4 | 0 | 0 | 2 | 1 | 0 | 70 | 4 |
| ISR | 0 | 3 | 96 | %83,3 | %83,3 | %79,2 | %1,0 | %89,6 | %83,3 | %75,0 | 0 | 0 | 2 | 10 | 8 | 96 | 28 |
| AZE | 0 | 2 | 53 | %88,7 | %88,7 | %86,8 | %0,0 | %98,1 | %88,7 | %66,0 | 0 | 0 | 3 | 4 | 1 | 53 | 0 |
| BUL | 0 | 2 | 54 | %98,1 | %98,1 | %94,4 | %1,9 | %100,0 | %98,1 | %72,2 | 0 | 0 | 4 | 2 | 0 | 54 | 0 |
| CYP | 0 | 3 | 86 | %88,4 | %88,4 | %87,2 | %0,0 | %96,5 | %88,4 | %76,7 | 0 | 0 | 7 | 12 | 3 | 86 | 0 |
| ARM | 0 | 2 | 58 | %75,9 | %75,9 | %75,9 | %0,0 | %98,3 | %75,9 | %50,0 | 0 | 0 | 0 | 11 | 1 | 58 | 0 |
| LVA | 0 | 2 | 59 | %62,7 | %62,7 | %61,0 | %1,7 | %100,0 | %62,7 | %57,6 | 0 | 0 | 1 | 1 | 0 | 59 | 0 |

| Toplam | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|  | 9.489 | %84,8 | %84,7 | %86,1 | %55,0 | %90,8 | %84,8 | %68,9 | 651 | 49 | 221 | 1.376 | 724 | 4.402 |

## Başlangıç dünyası: kim neden var (§6)

Paketteki her oyuncunun 1 Temmuz 2026 başlangıcındaki yeri ve nedeni dünya üretiminin kendi kadrolarından okunur
(`startStatus`); oyuncu oyuncu liste `docs/BASLANGIC-DURUMU.csv` dosyasındadır (kimlik, kulüp, neden, başladığı kulüp,
hangi dünyada, sözleşme ve ücret durumu). Testler bu listenin üretilen dünyayla birebir aynı olduğunu doğrular.

| Neden | Kod | Lig kulübü kaydı | Kıta kulübü kaydı | Altı ülkeli dünyada | Yalnız kıta havuzunda | Hiçbir dünyada |
|---|---|---|---|---|---|---|
| Paketteki kulübünün kadrosunda | `squad` | 4.836 | 2.171 | 4.836 | 2.171 | 0 |
| Sonradan geldi; başlangıçta paketteki eski kulübünde | `oldClub` | 757 | 101 | 725 | 133 | 0 |
| Sonradan serbest geldi; başlangıçta serbest oyuncu | `free` | 24 | 7 | 24 | 7 | 0 |
| Kadro planına sığmayan genç ekleme; kulübünün U19 kadrosunda başlar | `youth` | 74 | 4 | 78 | 0 | 0 |
| Kadro planına sığmayan, gücü tahminli ekleme; başlangıç dünyasında yok | `capped` | 691 | 444 | 0 | 0 | 1.135 |
| Sonradan geldi; eski kulübü pakette yok (yurt dışı); başlangıç dünyasında yok | `abroad` | 283 | 97 | 0 | 0 | 380 |
| Toplam |  | 6.665 | 2.824 | 5.663 | 2.311 | 1.515 |

Farkların açıklaması:

- **9.489 paket oyuncusu ↔ 5.585 başlangıç oyuncusu.** Paketin 2.824 kaydı 288 kıta kulübündedir;
  bu kulüpler yalnızca kıta havuzu açık kariyerde yüklenir. Kalan 6.665 lig kulübü kaydından ve kıta kulübünden ana kulübüne dönenlerden
  5.585 oyuncu altı ülkeli dünyada A takımda ya da serbesttir, 78 genç U19 kadrosundadır. Kıta havuzu açılınca
  2.311 oyuncu daha gelir. 1.515 kayıt hiçbir başlangıç dünyasında yoktur: kadro planına sığmayan tahminli eklemeler
  (`capped`) ve 1 Temmuz'dan sonra pakette olmayan bir kulüpten gelenler (`abroad`); paket onları taşır, kariyer ilerledikçe gelmezler.
- **651 sözleşme ↔ 364 başlangıçta işlenen.** 207 sözleşme başlangıçtan sonra açıklandı
  (yaz dönemi imzası: başlangıçta tahminî sözleşme), 80 sözleşmenin oyuncusu altı ülkeli dünyada değil, 0
  sözleşmenin kaynağı doğrulanmış sayılmıyor.
- **49 açıklanmış ücret ↔ 33 başlangıçta işlenen.** 16 ücretin sözleşmesi başlangıçta
  işlenmiyor (yukarıdaki nedenler), 0 ücretin kuru pakette yok.
- **Süper Lig kadro toplamı 472** (önce 468 = 18 × 26). Kadro planı 26'dır; kulübün paketteki kaynaklı kadrosu ya da
  1 Temmuz'da eski kulübünde sayılan oyuncular planı aşarsa adlı oyuncu düşürülmez, kadro uzar (en çok `startSlack` + 1).
  Aşan kulüpler: Fenerbahça 30 (kendi 22, eski kulübünde sayılan 8, erken gelen 0).

| Kulüp | Kadro | Adlı | Üretilen | Kendi kaydı | Eski kulübünde sayılan | Erken gelen |
|---|---|---|---|---|---|---|
| Galatasaroy | 26 | 26 | 0 | 21 | 5 | 0 |
| Fenerbahça | 30 | 30 | 0 | 22 | 8 | 0 |
| Beşiktaç | 26 | 25 | 1 | 21 | 4 | 0 |
| Trabzanspor | 26 | 26 | 0 | 22 | 4 | 0 |
| Başakşahir | 26 | 26 | 0 | 23 | 3 | 0 |
| Samsonspor | 26 | 22 | 4 | 20 | 2 | 0 |
| Göztepa | 26 | 23 | 3 | 21 | 2 | 0 |
| Çorom FK | 26 | 19 | 7 | 10 | 9 | 0 |
| Kocaalispor | 26 | 19 | 7 | 19 | 0 | 0 |
| Ammedspor | 26 | 17 | 9 | 17 | 0 | 0 |
| Konyespor | 26 | 21 | 5 | 21 | 0 | 0 |
| Gaziantap FK | 26 | 22 | 4 | 21 | 1 | 0 |
| Çaykur Rizaspor | 26 | 26 | 0 | 24 | 2 | 0 |
| Alanyespor | 26 | 26 | 0 | 24 | 2 | 0 |
| Kasımpaşe | 26 | 26 | 0 | 25 | 1 | 0 |
| Eyipspor | 26 | 17 | 9 | 15 | 2 | 0 |
| Gençlerbirliğe | 26 | 22 | 4 | 21 | 1 | 0 |
| Erzurumspar FK | 26 | 19 | 7 | 19 | 0 | 0 |

## Dünya sayımı: rapor ve ekran aynı sorgu (V4 A1.1)

Sayım oyundaki Kulüp → Oyun ekranının ve yeni oyun ekranının kullandığı `worldCensus` fonksiyonundan gelir
(`src/engine/views/census.ts`); bu rapor ayrı bir sayma kuralı kullanmaz. Tohum `v4-ayar-1`, kulüp 0, 1 Temmuz 2026.
Her futbolcu bir kez sayılır: kiralık oyuncu yalnız forma giydiği kulüpte. Kiralık satırları bilgi satırıdır, toplama ayrıca
eklenmez. V3 sütunu `tests/long/baseline/v3-census.json` dosyasıdır (V3 ağacında aynı sayım kuralıyla üretildi; tohumu dosyada
yazılı değil). Adlı oyuncunun yerleşimi tohuma bağlı değildir; üretilen oyuncu sayıları tohuma bağlı olabilir.

### Tek ülke (`tek`)

| Ölçüt | V3 | V4 | Fark |
|---|---|---|---|
| Paketteki adlı futbolcu kaydı | 9.489 | 9.489 | 0 |
| Dünyaya giren adlı futbolcu | 889 | 889 | 0 |
| Lig kulübü sayısı | 36 | 36 | 0 |
| Lig kulübüne bağlı A takım — adlı | 876 | 876 | 0 |
| Lig kulübüne bağlı A takım — üretilen | 64 | 65 | +1 |
| Lig kulübü U19 — adlı | 3 | 3 | 0 |
| Lig kulübü U19 — üretilen | 429 | 429 | 0 |
| Kiralık (sahibi dünyada) | 9 | 9 | 0 |
| Kiralık (sahibi dünya dışında) | 1 | 1 | 0 |
| Hafif kıta kulübü sayısı | 0 | 0 | 0 |
| Hafif kıta kulübü A takım — adlı | 0 | 0 | 0 |
| Hafif kıta kulübü A takım — üretilen | 0 | 0 | 0 |
| Serbest — adlı | 10 | 10 | 0 |
| Serbest — üretilen | 70 | 70 | 0 |
| Üretilen futbolcu (A takım + U19 + serbest) | 563 | 564 | +1 |
| Dünyadaki bütün futbolcular | 1.452 | 1.453 | +1 |

Dünyaya girmeyen paket kayıtları (V3 dosyasında bu döküm yok):

| Neden | Kayıt |
|---|---|
| Ülkesi ya da kıta havuzu bu dünyada yüklü değil | 7.085 |
| Kadro planına sığmayan tahminli ekleme (`capped`) | 1.135 |
| Sonradan geldi; eski kulübü pakette yok (`abroad`) | 380 |
| Başlangıçta bu dünyadaydı, sonra ayrıldı (başlangıçta 0 olmalı) | 0 |
| Toplam (paket − dünyaya giren) | 8.600 |

Geçici kadro fazlası (tescilden ayrı): planı 26 oyuncuyu aşan 2 kulüp, 5 oyuncu,
tek kulüpte en çok +4; yabancı sınırının üstünde başlayan 0 kulüp. Bekleyen planlı geçiş: 0.

### Altı ülke (`alti`)

| Ölçüt | V3 | V4 | Fark |
|---|---|---|---|
| Paketteki adlı futbolcu kaydı | 9.489 | 9.489 | 0 |
| Dünyaya giren adlı futbolcu | 5.634 | 5.663 | +29 |
| Lig kulübü sayısı | 216 | 216 | 0 |
| Lig kulübüne bağlı A takım — adlı | 5.534 | 5.561 | +27 |
| Lig kulübüne bağlı A takım — üretilen | 162 | 193 | +31 |
| Lig kulübü U19 — adlı | 76 | 78 | +2 |
| Lig kulübü U19 — üretilen | 2.516 | 2.514 | −2 |
| Kiralık (sahibi dünyada) | 30 | 25 | −5 |
| Kiralık (sahibi dünya dışında) | 7 | 7 | 0 |
| Hafif kıta kulübü sayısı | 0 | 0 | 0 |
| Hafif kıta kulübü A takım — adlı | 0 | 0 | 0 |
| Hafif kıta kulübü A takım — üretilen | 0 | 0 | 0 |
| Serbest — adlı | 24 | 24 | 0 |
| Serbest — üretilen | 420 | 420 | 0 |
| Üretilen futbolcu (A takım + U19 + serbest) | 3.098 | 3.127 | +29 |
| Dünyadaki bütün futbolcular | 8.732 | 8.790 | +58 |

Dünyaya girmeyen paket kayıtları (V3 dosyasında bu döküm yok):

| Neden | Kayıt |
|---|---|
| Ülkesi ya da kıta havuzu bu dünyada yüklü değil | 2.311 |
| Kadro planına sığmayan tahminli ekleme (`capped`) | 1.135 |
| Sonradan geldi; eski kulübü pakette yok (`abroad`) | 380 |
| Başlangıçta bu dünyadaydı, sonra ayrıldı (başlangıçta 0 olmalı) | 0 |
| Toplam (paket − dünyaya giren) | 3.826 |

Geçici kadro fazlası (tescilden ayrı): planı 26 oyuncuyu aşan 38 kulüp, 138 oyuncu,
tek kulüpte en çok +11; yabancı sınırının üstünde başlayan 0 kulüp. Bekleyen planlı geçiş: 0.

### Altı ülke + kıta havuzu (`havuz`)

| Ölçüt | V3 | V4 | Fark |
|---|---|---|---|
| Paketteki adlı futbolcu kaydı | 9.489 | 9.489 | 0 |
| Dünyaya giren adlı futbolcu | 7.948 | 7.974 | +26 |
| Lig kulübü sayısı | 216 | 216 | 0 |
| Lig kulübüne bağlı A takım — adlı | 5.534 | 5.561 | +27 |
| Lig kulübüne bağlı A takım — üretilen | 162 | 193 | +31 |
| Lig kulübü U19 — adlı | 76 | 78 | +2 |
| Lig kulübü U19 — üretilen | 2.516 | 2.514 | −2 |
| Kiralık (sahibi dünyada) | 59 | 47 | −12 |
| Kiralık (sahibi dünya dışında) | 29 | 29 | 0 |
| Hafif kıta kulübü sayısı | 90 | 90 | 0 |
| Hafif kıta kulübü A takım — adlı | 2.307 | 2.304 | −3 |
| Hafif kıta kulübü A takım — üretilen | 33 | 36 | +3 |
| Serbest — adlı | 31 | 31 | 0 |
| Serbest — üretilen | 420 | 420 | 0 |
| Üretilen futbolcu (A takım + U19 + serbest) | 3.131 | 3.163 | +32 |
| Dünyadaki bütün futbolcular | 11.079 | 11.137 | +58 |

Dünyaya girmeyen paket kayıtları (V3 dosyasında bu döküm yok):

| Neden | Kayıt |
|---|---|
| Ülkesi ya da kıta havuzu bu dünyada yüklü değil | 0 |
| Kadro planına sığmayan tahminli ekleme (`capped`) | 1.135 |
| Sonradan geldi; eski kulübü pakette yok (`abroad`) | 380 |
| Başlangıçta bu dünyadaydı, sonra ayrıldı (başlangıçta 0 olmalı) | 0 |
| Toplam (paket − dünyaya giren) | 1.515 |

Geçici kadro fazlası (tescilden ayrı): planı 26 oyuncuyu aşan 38 kulüp, 138 oyuncu,
tek kulüpte en çok +11; yabancı sınırının üstünde başlayan 0 kulüp. Bekleyen planlı geçiş: 0.

## Lig başına ilk 30

Altı ülkenin birinci liginde en üstteki 30 oyuncu: kaçı paketteki gerçek kadrodan, kaçı üretilmiş. Güç sırası bugünkü
yeteneğe (CA) göre, genel güç 1–99. Değer ve ücret oyunun başlangıç değerlemesidir; yalnız açıklanmış maaşlar kaynaklıdır.

### Güce göre

| Lig | Paketten | Üretilen | En yüksek genel güç | 30. oyuncu | Yaş ortalaması |
|---|---|---|---|---|---|
| TUR | 30 | 0 | 88 | 76 | 29,4 |
| ENG | 30 | 0 | 92 | 85 | 26,7 |
| GER | 30 | 0 | 91 | 81 | 26,9 |
| ESP | 30 | 0 | 93 | 83 | 26,3 |
| ITA | 30 | 0 | 88 | 82 | 27,6 |
| FRA | 30 | 0 | 92 | 80 | 25,7 |

### Piyasa değerine göre

| Lig | Paketten | Üretilen | En değerli | 30. oyuncu | Yaş ortalaması |
|---|---|---|---|---|---|
| TUR | 30 | 0 | €110 mn | €11 mn | 27,4 |
| ENG | 30 | 0 | €190 mn | €51,5 mn | 25,8 |
| GER | 30 | 0 | €145 mn | €34 mn | 24,5 |
| ESP | 30 | 0 | €230 mn | €46 mn | 25,0 |
| ITA | 30 | 0 | €110 mn | €31,5 mn | 25,7 |
| FRA | 30 | 0 | €180 mn | €24,5 mn | 24,5 |

### Haftalık brüt ücrete göre

| Lig | Paketten | Üretilen | Açıklanmış maaş | En yüksek ücret | 30. oyuncu |
|---|---|---|---|---|---|
| TUR | 30 | 0 | 10 | €360 bin | €66 bin |
| ENG | 30 | 0 | 0 | €805 bin | €315 bin |
| GER | 30 | 0 | 0 | €855 bin | €205 bin |
| ESP | 30 | 0 | 0 | €930 bin | €310 bin |
| ITA | 30 | 0 | 0 | €385 bin | €190 bin |
| FRA | 30 | 0 | 0 | €935 bin | €130 bin |

## Sorunlar

| Sorun | Sayı |
|---|---|
| Kopya kayıt (aynı kişi iki kulüpte) | 0 |
| Aynı kulüpte aynı forma numarası | 4 |
| Kariyerin süren kulübü paketteki kulüple çelişiyor | 1 |
| Maddedeki kariyer 2024 öncesinde bitiyor (eski madde ya da adaş: elle bakılmalı) | 28 |
| Olağandışı doğum yılı (1980 öncesi, 2011 sonrası) | 0 |
| Sözleşmesi kaynaklı değil (bitiş ve ücret tahmin) | 8.838 |
| Özellikleri ölçülmemiş (tahmin) | 9.489 |
| Hiçbir kaynakla eşleşmeyen kayıt | 99 |
| Adaş (aynı ad ve soyad; kayıtlar birleştirilmez, ayrı kimlik taşır) | 16 |
| Doğum yılıyla çelişen kariyer (A takım kariyeri ya da katılış 14 yaşından önce) | 1 |
| Katılış tarihi çelişiyor (geliş kaydı ile biyografi 45 günden fazla ayrışıyor) | 1 |
| Katılış günü bilinmiyor (2026 içinde; başlangıçta kulübünde sayıldı — tahmin) | 1.312 |

Örnekler (tür başına en çok 15):

| Sorun | Ülke | Kulüp | Paket kimliği |
|---|---|---|---|
| unmatched | TUR | Göztepa | `bra:allan-godoy:2003` |
| joinClash | TUR | Kocaalispor | `ang:manuel-shou:1999` |
| unmatched | TUR | Kasımpaşe | `tur:atakan-mujda:1999` |
| unmatched | TUR | Fatih Karagümrik | `wal:halis-joshua-esan:2005` |
| unmatched | TUR | Esenler Erakspor | `tur:osman-ertugrul-cetan:1999` |
| unmatched | TUR | Esenler Erakspor | `tur:mikail-okyer:1999` |
| unmatched | TUR | Esenler Erakspor | `tur:burak-coben:1994` |
| unmatched | TUR | Bodrom FK | `tur:ahmet-aslen:1994` |
| unmatched | TUR | Bodrom FK | `tur:yusuf-sertkayo:1999` |
| unmatched | TUR | Pandikspor | `tur:onuralp-cakirogla:2004` |
| unmatched | TUR | Pandikspor | `tur:erdem-gokca:2000` |
| unmatched | TUR | Pandikspor | `tur:efehan-pekdemar:2004` |
| unmatched | TUR | Pandikspor | `tur:bekir-karadenis:1998` |
| unmatched | TUR | Sivaspar | `tur:oguzhan-aksoj:2002` |
| unmatched | TUR | Bandırmespor | `tur:kerem-donertac:2006` |
| unmatched | TUR | Keçiörengüce | `bra:wellington-ferreyra:1991` |
| staleCareer | ENG | Cristal Palece | `eng:remi-mathews:1994` |
| staleCareer | ENG | Burnlay | `sui:zeki-amdouny:2000` |
| staleCareer | ENG | Bristal City | `eng:cameron-pringe:1998` |
| staleCareer | ENG | Bristal City | `eng:jed-wallas:1994` |
| staleCareer | GER | Eintraht Frankfurd | `bel:michy-batshuaii:1993` |
| staleCareer | GER | Verder Bremen | `aut:alexander-schlagar:1996` |
| staleCareer | GER | SV Darmstat 98 | `ger:matthias-badar:1997` |
| staleCareer | GER | Karlsruer SC | `swe:viktor-bargh:1999` |
| careerClub | ESP | Sportin Gijon | `esp:andres-cuence:2007` |
| staleCareer | ITA | SSC Napolli | `ukr:nikita-contino:1996` |
| staleCareer | ITA | Palerno FC | `fin:joel-pohjanpala:1994` |
| staleCareer | ITA | Cesene FC | `ita:dimitri-bisolo:1994` |
| staleCareer | ITA | US Avellina | `ita:cosimo-patierna:1991` |
| staleCareer | ITA | Calcio Padove | `ita:luca-zanimacchio:1998` |
| staleCareer | ITA | LR Vicenzo | `ita:nicolo-brighento:1989` |
| staleCareer | ITA | LR Vicenzo | `alb:silvio-merkay:1997` |
| birthClash | FRA | Angiers SCO | `alg:haris-belkeblah:2000` |
| shirtClash | CRO | Hayduk Split | `esp:alberto-del-maral:2000` |
| shirtClash | CRO | Hayduk Split | `cro:duje-milisik:0` |
| shirtClash | HUN | Ferensvaroş | `hun:gabor-szalae:2000` |
| shirtClash | HUN | Ferensvaroş | `svk:matus-bera:1995` |
| namesake | TUR | Bodrom FK | `tur:ahmet-aslen:1994` |
| namesake | TUR | Bodrom FK | `tur:ahmet-aslen:2001` |
| namesake | TUR | Vanspar FK | `tur:abdulsamed-damlo:2002` |
| namesake | TUR | Vanspar FK | `tur:abdulsamed-damlo:1999` |
| namesake | TUR | İstanbolspor | `tur:muhlis-dagasen:2002` |
| namesake | TUR | İstanbolspor | `tur:muhlis-dagasen:2004` |
| namesake | ENG | Cardif City | `wal:matt-turnar:2000` |
| namesake | FRA | Olympique Lyonn | `usa:matt-turnar:1994` |
| namesake | ESP | AD Seuta | `esp:ale-melendes:2001` |
| namesake | ESP | AD Seuta | `esp:ale-melendes:1999` |
| namesake | POR | FC Portu | `bra:pepe-pepa:1997` |
| namesake | CYP | Pafoz FC | `por:pepe-pepa:1997` |
| namesake | POR | SC Torrense | `bra:danilo-danila:0` |
| namesake | SCO | Rangerz Glasgow | `bra:danilo-danila:1999` |
| namesake | SUI | FC Bazel | `sui:giacomo-kolato:2008` |

Ansiklopedi maddesi olan oyuncularda kaynakla teyit edilemeyen alanlar (madde başka değer veriyor ya da alanı vermiyor):

| Alan | Teyitsiz |
|---|---|
| name | sayılmaz (ad bilerek benzetilmiş) |
| born | 5 |
| nat | 127 |
| pos | 362 |
| height | 1.063 |
| weight | 6.386 |
| foot | 7.674 |
| club | 1.003 |

## Kulüp başına

### TUR

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Galatasaroy | lig | 33 | %93,9 | %93,9 | %90,9 | %78,8 | %97,0 | %93,9 | %87,9 | 31 | 16 | 2 | 5 | 1 | 7 | 32 | 2 |
| Fenerbahça | lig | 34 | %97,1 | %97,1 | %97,1 | %79,4 | %79,4 | %97,1 | %94,1 | 27 | 3 | 0 | 4 | 5 | 8 | 28 | 1 |
| Beşiktaç | lig | 31 | %87,1 | %87,1 | %87,1 | %77,4 | %100,0 | %87,1 | %87,1 | 26 | 3 | 1 | 10 | 0 | 7 | 31 | 1 |
| Trabzanspor | lig | 30 | %93,3 | %93,3 | %93,3 | %86,7 | %100,0 | %93,3 | %83,3 | 29 | 27 | 0 | 6 | 0 | 4 | 30 | 2 |
| Başakşahir | lig | 30 | %90,0 | %90,0 | %90,0 | %90,0 | %90,0 | %90,0 | %86,7 | 27 | 0 | 0 | 4 | 0 | 4 | 28 | 0 |
| Samsonspor | lig | 27 | %77,8 | %77,8 | %81,5 | %81,5 | %100,0 | %77,8 | %63,0 | 19 | 0 | 1 | 7 | 0 | 5 | 27 | 2 |
| Göztepa | lig | 27 | %81,5 | %81,5 | %85,2 | %81,5 | %96,3 | %81,5 | %66,7 | 21 | 0 | 1 | 6 | 0 | 5 | 28 | 4 |
| Çorom FK | lig | 30 | %83,3 | %83,3 | %83,3 | %80,0 | %93,3 | %83,3 | %76,7 | 20 | 0 | 3 | 19 | 1 | 6 | 28 | 0 |
| Kocaalispor | lig | 29 | %72,4 | %75,9 | %75,9 | %75,9 | %100,0 | %72,4 | %72,4 | 17 | 0 | 3 | 10 | 0 | 7 | 28 | 1 |
| Ammedspor | lig | 26 | %76,9 | %76,9 | %76,9 | %76,9 | %92,3 | %76,9 | %69,2 | 19 | 0 | 1 | 9 | 0 | 6 | 26 | 0 |
| Konyespor | lig | 28 | %78,6 | %78,6 | %78,6 | %78,6 | %100,0 | %78,6 | %67,9 | 20 | 0 | 0 | 7 | 0 | 6 | 28 | 0 |
| Gaziantap FK | lig | 29 | %82,8 | %82,8 | %82,8 | %82,8 | %100,0 | %82,8 | %72,4 | 22 | 0 | 1 | 8 | 0 | 5 | 28 | 1 |
| Çaykur Rizaspor | lig | 30 | %76,7 | %76,7 | %76,7 | %73,3 | %96,7 | %76,7 | %66,7 | 21 | 0 | 1 | 5 | 1 | 8 | 28 | 0 |
| Alanyespor | lig | 28 | %71,4 | %75,0 | %75,0 | %71,4 | %96,4 | %71,4 | %42,9 | 18 | 0 | 0 | 4 | 1 | 8 | 28 | 3 |
| Kasımpaşe | lig | 33 | %72,7 | %72,7 | %75,8 | %69,7 | %90,9 | %72,7 | %63,6 | 23 | 0 | 0 | 7 | 0 | 10 | 28 | 0 |
| Eyipspor | lig | 29 | %65,5 | %65,5 | %65,5 | %62,1 | %93,1 | %65,5 | %62,1 | 17 | 0 | 1 | 14 | 1 | 11 | 28 | 0 |
| Gençlerbirliğe | lig | 29 | %75,9 | %75,9 | %75,9 | %75,9 | %100,0 | %75,9 | %69,0 | 17 | 0 | 4 | 8 | 0 | 7 | 28 | 0 |
| Erzurumspar FK | lig | 27 | %66,7 | %74,1 | %74,1 | %74,1 | %88,9 | %66,7 | %51,9 | 16 | 0 | 3 | 8 | 0 | 7 | 28 | 1 |
| Bursespor | lig | 25 | %60,0 | %60,0 | %76,0 | %76,0 | %100,0 | %60,0 | %52,0 | 15 | 0 | 0 | 1 | 0 | 6 | 25 | 0 |
| Antalyespor | lig | 34 | %58,8 | %58,8 | %76,5 | %76,5 | %100,0 | %58,8 | %41,2 | 19 | 0 | 0 | 0 | 0 | 8 | 34 | 0 |
| Fatih Karagümrik | lig | 27 | %63,0 | %63,0 | %81,5 | %81,5 | %96,3 | %63,0 | %59,3 | 17 | 0 | 0 | 1 | 0 | 5 | 26 | 0 |
| Kayserispar | lig | 33 | %51,5 | %51,5 | %57,6 | %57,6 | %100,0 | %51,5 | %39,4 | 16 | 0 | 0 | 0 | 0 | 14 | 33 | 0 |
| Esenler Erakspor | lig | 27 | %63,0 | %63,0 | %81,5 | %77,8 | %96,3 | %63,0 | %48,1 | 17 | 0 | 1 | 3 | 0 | 6 | 26 | 0 |
| Bodrom FK | lig | 31 | %48,4 | %48,4 | %64,5 | %61,3 | %96,8 | %48,4 | %35,5 | 15 | 0 | 2 | 1 | 0 | 12 | 30 | 0 |
| Pandikspor | lig | 31 | %32,3 | %32,3 | %58,1 | %58,1 | %100,0 | %32,3 | %29,0 | 10 | 0 | 1 | 1 | 0 | 13 | 31 | 0 |
| Sivaspar | lig | 32 | %59,4 | %59,4 | %71,9 | %71,9 | %96,9 | %59,4 | %40,6 | 17 | 0 | 2 | 0 | 0 | 9 | 32 | 0 |
| Iğdar FK | lig | 31 | %54,8 | %54,8 | %58,1 | %58,1 | %100,0 | %54,8 | %45,2 | 17 | 0 | 1 | 2 | 0 | 13 | 31 | 0 |
| Bandırmespor | lig | 29 | %41,4 | %41,4 | %58,6 | %58,6 | %100,0 | %41,4 | %27,6 | 11 | 0 | 4 | 0 | 0 | 12 | 29 | 0 |
| Keçiörengüce | lig | 28 | %39,3 | %39,3 | %64,3 | %57,1 | %92,9 | %39,3 | %17,9 | 11 | 0 | 0 | 0 | 0 | 12 | 26 | 0 |
| Batman Petrolspar | lig | 29 | %65,5 | %65,5 | %75,9 | %69,0 | %93,1 | %65,5 | %44,8 | 19 | 0 | 0 | 0 | 0 | 9 | 27 | 0 |
| Manissa FK | lig | 25 | %40,0 | %40,0 | %64,0 | %64,0 | %100,0 | %40,0 | %20,0 | 10 | 0 | 0 | 1 | 0 | 9 | 25 | 0 |
| Sarıyar | lig | 29 | %51,7 | %51,7 | %69,0 | %69,0 | %96,6 | %51,7 | %31,0 | 15 | 0 | 2 | 3 | 0 | 9 | 29 | 0 |
| Ümraniyaspor | lig | 34 | %50,0 | %50,0 | %58,8 | %58,8 | %97,1 | %50,0 | %38,2 | 17 | 0 | 1 | 0 | 0 | 14 | 33 | 0 |
| Vanspar FK | lig | 35 | %40,0 | %40,0 | %60,0 | %54,3 | %94,3 | %40,0 | %28,6 | 13 | 0 | 1 | 1 | 0 | 16 | 33 | 0 |
| İstanbolspor | lig | 40 | %40,0 | %40,0 | %55,0 | %50,0 | %92,5 | %40,0 | %32,5 | 15 | 0 | 0 | 0 | 0 | 20 | 40 | 2 |
| Bolospor | lig | 36 | %19,4 | %19,4 | %44,4 | %41,7 | %91,7 | %19,4 | %11,1 | 7 | 0 | 3 | 0 | 0 | 21 | 33 | 0 |

### ENG

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Arsenel | lig | 25 | %100,0 | %100,0 | %100,0 | %96,0 | %96,0 | %100,0 | %96,0 | 0 | 0 | 0 | 4 | 1 | 2 | 25 | 0 |
| Manchaster City | lig | 40 | %100,0 | %100,0 | %90,0 | %70,0 | %70,0 | %100,0 | %95,0 | 0 | 0 | 0 | 6 | 12 | 14 | 34 | 0 |
| Liverpoul | lig | 40 | %100,0 | %100,0 | %100,0 | %65,0 | %85,0 | %100,0 | %97,5 | 0 | 0 | 0 | 3 | 6 | 14 | 35 | 0 |
| Chelsee | lig | 40 | %100,0 | %100,0 | %97,5 | %65,0 | %72,5 | %97,5 | %97,5 | 0 | 0 | 0 | 8 | 11 | 14 | 30 | 1 |
| Manchaster Unitad | lig | 40 | %100,0 | %100,0 | %100,0 | %67,5 | %70,0 | %100,0 | %92,5 | 0 | 0 | 0 | 4 | 12 | 14 | 30 | 2 |
| Totenham Hotspar | lig | 40 | %100,0 | %100,0 | %97,5 | %67,5 | %75,0 | %100,0 | %97,5 | 0 | 0 | 0 | 8 | 9 | 14 | 38 | 2 |
| Newcastel United | lig | 31 | %96,8 | %96,8 | %96,8 | %80,6 | %83,9 | %96,8 | %93,5 | 0 | 0 | 0 | 7 | 5 | 7 | 26 | 0 |
| Astan Vila | lig | 40 | %100,0 | %100,0 | %95,0 | %67,5 | %65,0 | %100,0 | %97,5 | 0 | 0 | 0 | 10 | 14 | 14 | 28 | 2 |
| Brigton & Hove Albion | lig | 39 | %97,4 | %97,4 | %100,0 | %74,4 | %76,9 | %97,4 | %92,3 | 0 | 0 | 0 | 6 | 8 | 13 | 30 | 0 |
| Bournemoth | lig | 35 | %100,0 | %100,0 | %88,6 | %74,3 | %80,0 | %100,0 | %91,4 | 0 | 0 | 0 | 4 | 7 | 9 | 28 | 0 |
| Notingham Forrest | lig | 40 | %87,5 | %87,5 | %82,5 | %65,0 | %60,0 | %87,5 | %77,5 | 0 | 0 | 0 | 6 | 8 | 16 | 43 | 11 |
| Brentfort | lig | 40 | %100,0 | %100,0 | %97,5 | %65,0 | %72,5 | %100,0 | %90,0 | 0 | 0 | 0 | 4 | 10 | 14 | 43 | 13 |
| Evertan | lig | 28 | %100,0 | %100,0 | %96,4 | %75,0 | %75,0 | %100,0 | %96,4 | 0 | 0 | 0 | 7 | 7 | 7 | 21 | 0 |
| Cristal Palece | lig | 34 | %100,0 | %100,0 | %100,0 | %79,4 | %82,4 | %100,0 | %97,1 | 0 | 0 | 1 | 11 | 6 | 8 | 28 | 0 |
| Fullham | lig | 36 | %97,2 | %97,2 | %97,2 | %72,2 | %72,2 | %97,2 | %91,7 | 0 | 0 | 0 | 6 | 10 | 11 | 26 | 0 |
| Sunderlend | lig | 31 | %96,8 | %96,8 | %100,0 | %83,9 | %93,5 | %96,8 | %90,3 | 0 | 0 | 0 | 6 | 1 | 5 | 29 | 0 |
| Leads United | lig | 30 | %100,0 | %100,0 | %100,0 | %86,7 | %80,0 | %100,0 | %93,3 | 0 | 0 | 0 | 7 | 6 | 6 | 24 | 0 |
| Coventri City | lig | 35 | %100,0 | %100,0 | %100,0 | %77,1 | %85,7 | %100,0 | %74,3 | 0 | 0 | 1 | 11 | 5 | 9 | 30 | 0 |
| West Hem United | lig | 36 | %100,0 | %100,0 | %91,7 | %77,8 | %77,8 | %100,0 | %86,1 | 0 | 0 | 0 | 8 | 8 | 10 | 28 | 0 |
| Wolverhamton Wanderers | lig | 33 | %100,0 | %100,0 | %93,9 | %78,8 | %84,8 | %100,0 | %93,9 | 0 | 0 | 1 | 7 | 5 | 7 | 28 | 0 |
| Burnlay | lig | 38 | %100,0 | %100,0 | %100,0 | %68,4 | %86,8 | %100,0 | %84,2 | 0 | 0 | 1 | 11 | 4 | 12 | 37 | 0 |
| Southamton | lig | 32 | %100,0 | %100,0 | %93,8 | %75,0 | %78,1 | %100,0 | %87,5 | 0 | 0 | 0 | 5 | 7 | 8 | 25 | 0 |
| Birmingam City | lig | 29 | %93,1 | %93,1 | %93,1 | %86,2 | %93,1 | %93,1 | %82,8 | 0 | 0 | 0 | 6 | 2 | 4 | 27 | 0 |
| Midlesbrough | lig | 36 | %100,0 | %100,0 | %94,4 | %75,0 | %75,0 | %100,0 | %72,2 | 0 | 0 | 0 | 11 | 9 | 10 | 27 | 0 |
| Wrexam | lig | 39 | %97,4 | %97,4 | %94,9 | %66,7 | %74,4 | %97,4 | %46,2 | 0 | 0 | 0 | 6 | 10 | 13 | 29 | 0 |
| Shefield United | lig | 38 | %94,7 | %94,7 | %81,6 | %65,8 | %71,1 | %94,7 | %78,9 | 0 | 0 | 0 | 7 | 8 | 13 | 30 | 0 |
| Milwall | lig | 40 | %100,0 | %100,0 | %95,0 | %67,5 | %80,0 | %100,0 | %57,5 | 0 | 0 | 0 | 10 | 8 | 14 | 60 | 27 |
| Stoak City | lig | 34 | %100,0 | %100,0 | %91,2 | %76,5 | %79,4 | %100,0 | %88,2 | 0 | 0 | 0 | 6 | 7 | 8 | 27 | 0 |
| Norwitch City | lig | 37 | %97,3 | %97,3 | %97,3 | %73,0 | %86,5 | %97,3 | %78,4 | 0 | 0 | 1 | 2 | 5 | 11 | 32 | 0 |
| Bristal City | lig | 40 | %95,0 | %95,0 | %85,0 | %65,0 | %75,0 | %95,0 | %65,0 | 0 | 0 | 0 | 8 | 7 | 14 | 49 | 16 |
| Watfort | lig | 35 | %100,0 | %100,0 | %97,1 | %80,0 | %77,1 | %100,0 | %68,6 | 0 | 0 | 0 | 13 | 8 | 9 | 28 | 0 |
| Swansee City | lig | 34 | %100,0 | %100,0 | %100,0 | %76,5 | %76,5 | %100,0 | %82,4 | 0 | 0 | 0 | 8 | 8 | 8 | 26 | 0 |
| Darby County | lig | 40 | %95,0 | %95,0 | %87,5 | %67,5 | %82,5 | %95,0 | %72,5 | 0 | 0 | 0 | 12 | 7 | 14 | 33 | 0 |
| Queens Park Rengers | lig | 39 | %97,4 | %97,4 | %84,6 | %64,1 | %66,7 | %97,4 | %82,1 | 0 | 0 | 0 | 5 | 13 | 14 | 26 | 0 |
| West Bromwick Albion | lig | 30 | %100,0 | %100,0 | %93,3 | %73,3 | %73,3 | %100,0 | %70,0 | 0 | 0 | 0 | 7 | 8 | 8 | 22 | 0 |
| Cardif City | lig | 34 | %91,2 | %91,2 | %88,2 | %70,6 | %82,4 | %91,2 | %70,6 | 0 | 0 | 0 | 3 | 5 | 10 | 28 | 0 |

### GER

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| FC Bayren Münchem | lig | 30 | %100,0 | %100,0 | %100,0 | %80,0 | %80,0 | %100,0 | %86,7 | 0 | 0 | 0 | 2 | 6 | 6 | 24 | 0 |
| Borusia Dortmond | lig | 30 | %100,0 | %100,0 | %96,7 | %90,0 | %100,0 | %100,0 | %90,0 | 0 | 0 | 0 | 5 | 0 | 4 | 30 | 0 |
| Bayer Leverkusan | lig | 32 | %100,0 | %100,0 | %100,0 | %81,3 | %84,4 | %100,0 | %93,8 | 0 | 0 | 0 | 4 | 5 | 6 | 27 | 0 |
| RB Leibzig | lig | 34 | %97,1 | %97,1 | %97,1 | %76,5 | %85,3 | %97,1 | %91,2 | 0 | 0 | 0 | 6 | 5 | 8 | 29 | 0 |
| VfB Stutgart | lig | 32 | %96,9 | %96,9 | %96,9 | %84,4 | %93,8 | %96,9 | %90,6 | 0 | 0 | 0 | 2 | 2 | 6 | 30 | 0 |
| Eintraht Frankfurd | lig | 32 | %90,6 | %87,5 | %96,9 | %87,5 | %84,4 | %90,6 | %84,4 | 0 | 0 | 0 | 4 | 3 | 6 | 27 | 0 |
| TSG Hofenheim | lig | 30 | %93,3 | %93,3 | %96,7 | %86,7 | %90,0 | %93,3 | %90,0 | 0 | 0 | 0 | 2 | 3 | 4 | 27 | 0 |
| SC Freiborg | lig | 27 | %96,3 | %96,3 | %96,3 | %96,3 | %100,0 | %96,3 | %88,9 | 0 | 0 | 0 | 2 | 0 | 1 | 27 | 0 |
| FSV Meinz 05 | lig | 26 | %96,2 | %96,2 | %96,2 | %96,2 | %100,0 | %96,2 | %96,2 | 0 | 0 | 0 | 2 | 0 | 1 | 26 | 0 |
| Borusia Mönchengladbah | lig | 34 | %97,1 | %97,1 | %97,1 | %79,4 | %94,1 | %97,1 | %82,4 | 0 | 0 | 0 | 4 | 2 | 8 | 32 | 0 |
| Verder Bremen | lig | 34 | %91,2 | %91,2 | %91,2 | %76,5 | %97,1 | %91,2 | %82,4 | 0 | 0 | 0 | 8 | 1 | 8 | 33 | 0 |
| Unyon Berlin | lig | 31 | %93,5 | %93,5 | %90,3 | %87,1 | %96,8 | %93,5 | %87,1 | 0 | 0 | 0 | 2 | 1 | 5 | 30 | 0 |
| 1. FC Kölm | lig | 34 | %91,2 | %91,2 | %91,2 | %79,4 | %91,2 | %91,2 | %79,4 | 0 | 0 | 0 | 8 | 3 | 8 | 31 | 0 |
| Hamburgar SV | lig | 28 | %85,7 | %85,7 | %85,7 | %85,7 | %100,0 | %85,7 | %78,6 | 0 | 0 | 0 | 9 | 0 | 4 | 28 | 0 |
| FC Augsburk | lig | 32 | %96,9 | %96,9 | %96,9 | %78,1 | %87,5 | %96,9 | %87,5 | 0 | 0 | 0 | 5 | 4 | 7 | 28 | 0 |
| FC Schalka 04 | lig | 29 | %93,1 | %93,1 | %93,1 | %86,2 | %93,1 | %93,1 | %79,3 | 0 | 0 | 0 | 3 | 2 | 4 | 27 | 0 |
| SC Padderborn 07 | lig | 32 | %84,4 | %84,4 | %84,4 | %78,1 | %100,0 | %84,4 | %56,3 | 0 | 0 | 1 | 3 | 0 | 7 | 32 | 0 |
| SV Elverzberg | lig | 27 | %92,6 | %92,6 | %92,6 | %92,6 | %100,0 | %92,6 | %48,1 | 0 | 0 | 0 | 3 | 0 | 2 | 27 | 0 |
| VfL Wolfsburk | lig | 33 | %90,9 | %90,9 | %90,9 | %81,8 | %87,9 | %90,9 | %78,8 | 0 | 0 | 0 | 2 | 4 | 7 | 29 | 0 |
| FC St. Paoli | lig | 29 | %96,6 | %96,6 | %96,6 | %89,7 | %96,6 | %96,6 | %82,8 | 0 | 0 | 0 | 3 | 1 | 3 | 28 | 0 |
| 1. FC Heidenhaim | lig | 27 | %77,8 | %77,8 | %81,5 | %77,8 | %96,3 | %77,8 | %40,7 | 0 | 0 | 0 | 2 | 1 | 6 | 26 | 0 |
| Hanover 96 | lig | 32 | %65,6 | %65,6 | %65,6 | %62,5 | %100,0 | %62,5 | %40,6 | 0 | 0 | 1 | 3 | 0 | 12 | 32 | 0 |
| Herta BSC | lig | 28 | %71,4 | %71,4 | %78,6 | %75,0 | %96,4 | %71,4 | %64,3 | 0 | 0 | 0 | 2 | 1 | 7 | 27 | 0 |
| 1. FC Kaizerslautern | lig | 30 | %70,0 | %66,7 | %70,0 | %63,3 | %96,7 | %66,7 | %40,0 | 0 | 0 | 2 | 2 | 0 | 11 | 29 | 0 |
| VfL Bochom | lig | 32 | %75,0 | %75,0 | %78,1 | %65,6 | %87,5 | %75,0 | %59,4 | 0 | 0 | 0 | 5 | 4 | 11 | 28 | 0 |
| SV Darmstat 98 | lig | 33 | %87,9 | %87,9 | %87,9 | %78,8 | %97,0 | %87,9 | %57,6 | 0 | 0 | 0 | 4 | 1 | 8 | 32 | 0 |
| Holstain Kiel | lig | 33 | %78,8 | %78,8 | %78,8 | %72,7 | %93,9 | %78,8 | %54,5 | 0 | 0 | 0 | 5 | 2 | 9 | 31 | 0 |
| 1. FC Nürnberk | lig | 30 | %76,7 | %76,7 | %83,3 | %80,0 | %93,3 | %76,7 | %60,0 | 0 | 0 | 0 | 3 | 1 | 6 | 30 | 0 |
| Arminia Bilefeld | lig | 28 | %78,6 | %78,6 | %82,1 | %82,1 | %100,0 | %78,6 | %39,3 | 0 | 0 | 0 | 0 | 0 | 5 | 28 | 0 |
| Karlsruer SC | lig | 29 | %79,3 | %79,3 | %79,3 | %69,0 | %89,7 | %79,3 | %44,8 | 0 | 0 | 0 | 5 | 3 | 9 | 26 | 0 |
| 1. FC Magdeburk | lig | 29 | %72,4 | %72,4 | %82,8 | %82,8 | %100,0 | %72,4 | %51,7 | 0 | 0 | 1 | 5 | 0 | 5 | 29 | 0 |
| Dinamo Dresden | lig | 28 | %85,7 | %85,7 | %85,7 | %85,7 | %100,0 | %85,7 | %57,1 | 0 | 0 | 1 | 2 | 0 | 4 | 28 | 0 |
| Eintraht Braunschweik | lig | 30 | %83,3 | %83,3 | %86,7 | %76,7 | %90,0 | %83,3 | %60,0 | 0 | 0 | 0 | 2 | 3 | 7 | 27 | 0 |
| Greuter Fürth | lig | 30 | %73,3 | %70,0 | %86,7 | %80,0 | %93,3 | %73,3 | %60,0 | 0 | 0 | 1 | 2 | 2 | 6 | 28 | 0 |
| VfL Osnabrük | lig | 28 | %75,0 | %75,0 | %85,7 | %78,6 | %92,9 | %75,0 | %46,4 | 0 | 0 | 0 | 2 | 2 | 6 | 26 | 0 |
| Energie Kotbus | lig | 29 | %65,5 | %65,5 | %75,9 | %72,4 | %96,6 | %65,5 | %37,9 | 0 | 0 | 1 | 4 | 1 | 8 | 28 | 0 |

### ESP

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| FC Barcelone | lig | 30 | %100,0 | %100,0 | %100,0 | %90,0 | %90,0 | %96,7 | %93,3 | 0 | 0 | 0 | 6 | 3 | 4 | 27 | 0 |
| Real Madrit | lig | 26 | %100,0 | %100,0 | %100,0 | %96,2 | %100,0 | %100,0 | %96,2 | 0 | 0 | 0 | 3 | 0 | 1 | 26 | 0 |
| Atletiko Madrid | lig | 25 | %100,0 | %100,0 | %100,0 | %96,0 | %96,0 | %100,0 | %96,0 | 0 | 0 | 0 | 4 | 1 | 1 | 24 | 0 |
| Athletik Bilbao | lig | 30 | %96,7 | %96,7 | %96,7 | %83,3 | %96,7 | %96,7 | %80,0 | 0 | 0 | 0 | 0 | 0 | 5 | 30 | 0 |
| Vilarreal CF | lig | 24 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %83,3 | 0 | 0 | 0 | 2 | 0 | 0 | 24 | 0 |
| Real Bettis | lig | 25 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %88,0 | 0 | 0 | 0 | 5 | 0 | 0 | 25 | 0 |
| Real Sosiedad | lig | 25 | %100,0 | %100,0 | %100,0 | %96,0 | %96,0 | %100,0 | %100,0 | 0 | 0 | 0 | 2 | 1 | 1 | 24 | 0 |
| Selta Vigo | lig | 27 | %100,0 | %100,0 | %100,0 | %92,6 | %92,6 | %100,0 | %85,2 | 0 | 0 | 0 | 5 | 2 | 2 | 25 | 0 |
| Sevila FC | lig | 28 | %96,4 | %96,4 | %96,4 | %89,3 | %92,9 | %96,4 | %82,1 | 0 | 0 | 0 | 7 | 2 | 3 | 26 | 0 |
| Valensia CF | lig | 27 | %100,0 | %100,0 | %100,0 | %96,3 | %92,6 | %100,0 | %81,5 | 0 | 0 | 0 | 1 | 1 | 1 | 26 | 0 |
| RCD Espaniol | lig | 26 | %100,0 | %100,0 | %100,0 | %96,2 | %96,2 | %100,0 | %92,3 | 0 | 0 | 0 | 7 | 1 | 1 | 25 | 0 |
| Rayo Valecano | lig | 29 | %96,6 | %96,6 | %100,0 | %89,7 | %89,7 | %96,6 | %75,9 | 0 | 0 | 0 | 7 | 2 | 3 | 26 | 0 |
| CA Ossasuna | lig | 25 | %96,0 | %96,0 | %100,0 | %96,0 | %96,0 | %96,0 | %72,0 | 0 | 0 | 0 | 1 | 0 | 1 | 24 | 0 |
| Elce CF | lig | 29 | %96,6 | %96,6 | %100,0 | %86,2 | %96,6 | %96,6 | %79,3 | 0 | 0 | 0 | 7 | 0 | 4 | 28 | 0 |
| Getafa CF | lig | 29 | %100,0 | %100,0 | %100,0 | %82,8 | %82,8 | %100,0 | %93,1 | 0 | 0 | 0 | 12 | 5 | 5 | 24 | 0 |
| Deportivo Alavez | lig | 27 | %96,3 | %96,3 | %96,3 | %96,3 | %100,0 | %96,3 | %88,9 | 0 | 0 | 0 | 1 | 0 | 1 | 27 | 0 |
| Rasing Santander | lig | 24 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %79,2 | 0 | 0 | 0 | 9 | 0 | 0 | 24 | 0 |
| Deportibo La Coruna | lig | 31 | %100,0 | %100,0 | %100,0 | %83,9 | %83,9 | %100,0 | %77,4 | 0 | 0 | 0 | 6 | 5 | 5 | 26 | 0 |
| Jirona FC | lig | 26 | %100,0 | %100,0 | %100,0 | %96,2 | %96,2 | %100,0 | %92,3 | 0 | 0 | 0 | 2 | 1 | 1 | 25 | 0 |
| RCD Malorca | lig | 28 | %100,0 | %100,0 | %96,4 | %92,9 | %96,4 | %100,0 | %75,0 | 0 | 0 | 0 | 8 | 1 | 2 | 27 | 0 |
| UD Almeira | lig | 28 | %100,0 | %100,0 | %100,0 | %89,3 | %89,3 | %100,0 | %82,1 | 0 | 0 | 0 | 1 | 3 | 3 | 25 | 0 |
| Real Obiedo | lig | 28 | %100,0 | %100,0 | %100,0 | %92,9 | %96,4 | %100,0 | %32,1 | 0 | 0 | 0 | 4 | 1 | 3 | 27 | 0 |
| UD Las Parmas | lig | 31 | %96,8 | %96,8 | %96,8 | %80,6 | %96,8 | %96,8 | %64,5 | 0 | 0 | 0 | 2 | 0 | 6 | 30 | 0 |
| Granadda CF | lig | 24 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %45,8 | 0 | 0 | 0 | 3 | 0 | 0 | 24 | 0 |
| CD Casteljon | lig | 34 | %94,1 | %94,1 | %97,1 | %73,5 | %85,3 | %94,1 | %38,2 | 0 | 0 | 2 | 3 | 4 | 9 | 29 | 0 |
| CD Leganez | lig | 26 | %100,0 | %100,0 | %100,0 | %88,5 | %88,5 | %100,0 | %53,8 | 0 | 0 | 0 | 5 | 3 | 3 | 23 | 0 |
| Sportin Gijon | lig | 24 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %100,0 | %75,0 | 0 | 0 | 0 | 4 | 0 | 0 | 24 | 0 |
| Real Valladolit | lig | 36 | %97,2 | %97,2 | %100,0 | %72,2 | %77,8 | %97,2 | %72,2 | 0 | 0 | 1 | 2 | 6 | 10 | 29 | 0 |
| SD Eybar | lig | 27 | %100,0 | %100,0 | %100,0 | %92,6 | %92,6 | %100,0 | %40,7 | 0 | 0 | 0 | 0 | 2 | 2 | 25 | 0 |
| Cadis CF | lig | 30 | %96,7 | %96,7 | %96,7 | %83,3 | %93,3 | %96,7 | %56,7 | 0 | 0 | 1 | 7 | 2 | 5 | 28 | 0 |
| Burgoz CF | lig | 27 | %100,0 | %100,0 | %100,0 | %92,6 | %92,6 | %100,0 | %51,9 | 0 | 0 | 0 | 2 | 2 | 2 | 25 | 0 |
| Albasete BP | lig | 26 | %96,2 | %96,2 | %100,0 | %96,2 | %96,2 | %96,2 | %42,3 | 0 | 0 | 0 | 1 | 0 | 1 | 25 | 0 |
| Cordova CF | lig | 28 | %100,0 | %100,0 | %100,0 | %89,3 | %96,4 | %100,0 | %32,1 | 0 | 0 | 1 | 2 | 1 | 3 | 27 | 0 |
| CD Tenerifa | lig | 27 | %96,3 | %96,3 | %100,0 | %92,6 | %96,3 | %96,3 | %44,4 | 0 | 0 | 0 | 2 | 0 | 2 | 26 | 0 |
| FC Andora | lig | 36 | %97,2 | %97,2 | %97,2 | %72,2 | %77,8 | %97,2 | %55,6 | 0 | 0 | 1 | 14 | 6 | 10 | 28 | 0 |
| AD Seuta | lig | 31 | %93,5 | %93,5 | %96,8 | %80,6 | %87,1 | %93,5 | %32,3 | 0 | 0 | 0 | 4 | 2 | 6 | 27 | 0 |

### ITA

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Intar Milano | lig | 29 | %100,0 | %100,0 | %100,0 | %86,2 | %82,8 | %100,0 | %93,1 | 0 | 0 | 0 | 4 | 5 | 5 | 24 | 0 |
| SSC Napolli | lig | 34 | %97,1 | %97,1 | %97,1 | %76,5 | %79,4 | %97,1 | %85,3 | 0 | 0 | 0 | 2 | 7 | 8 | 27 | 0 |
| Juventos | lig | 36 | %100,0 | %100,0 | %97,2 | %77,8 | %80,6 | %100,0 | %94,4 | 0 | 0 | 0 | 9 | 7 | 10 | 29 | 0 |
| AS Rona | lig | 28 | %100,0 | %96,4 | %96,4 | %92,9 | %89,3 | %100,0 | %96,4 | 0 | 0 | 0 | 6 | 3 | 4 | 25 | 0 |
| AC Milen | lig | 35 | %100,0 | %100,0 | %100,0 | %77,1 | %77,1 | %97,1 | %88,6 | 0 | 0 | 0 | 4 | 8 | 9 | 27 | 0 |
| Atalenta | lig | 27 | %96,3 | %96,3 | %96,3 | %88,9 | %92,6 | %96,3 | %88,9 | 0 | 0 | 0 | 6 | 2 | 3 | 25 | 0 |
| Comu 1907 | lig | 31 | %100,0 | %100,0 | %100,0 | %83,9 | %87,1 | %100,0 | %87,1 | 0 | 0 | 0 | 9 | 4 | 5 | 27 | 0 |
| Fiorentino | lig | 26 | %100,0 | %100,0 | %100,0 | %88,5 | %88,5 | %100,0 | %92,3 | 0 | 0 | 0 | 12 | 3 | 3 | 23 | 0 |
| SS Lazzio | lig | 36 | %91,7 | %91,7 | %91,7 | %80,6 | %86,1 | %91,7 | %77,8 | 0 | 0 | 0 | 8 | 5 | 10 | 31 | 0 |
| Bologno FC | lig | 31 | %100,0 | %100,0 | %100,0 | %83,9 | %90,3 | %100,0 | %90,3 | 0 | 0 | 0 | 8 | 3 | 5 | 28 | 0 |
| Torimo FC | lig | 31 | %93,5 | %93,5 | %93,5 | %87,1 | %93,5 | %93,5 | %90,3 | 0 | 0 | 0 | 12 | 2 | 5 | 29 | 0 |
| Sassuola | lig | 37 | %94,6 | %94,6 | %94,6 | %73,0 | %89,2 | %94,6 | %86,5 | 0 | 0 | 2 | 9 | 4 | 11 | 33 | 0 |
| Udinesa | lig | 32 | %96,9 | %96,9 | %96,9 | %84,4 | %87,5 | %96,9 | %96,9 | 0 | 0 | 0 | 6 | 4 | 6 | 28 | 0 |
| Genoe CFC | lig | 35 | %100,0 | %100,0 | %100,0 | %77,1 | %80,0 | %100,0 | %85,7 | 0 | 0 | 0 | 10 | 7 | 9 | 28 | 0 |
| Parna Calcio | lig | 34 | %100,0 | %100,0 | %97,1 | %76,5 | %82,4 | %100,0 | %88,2 | 0 | 0 | 0 | 9 | 6 | 8 | 28 | 0 |
| Cagliaro | lig | 37 | %91,9 | %91,9 | %91,9 | %78,4 | %83,8 | %91,9 | %67,6 | 0 | 0 | 0 | 11 | 6 | 11 | 31 | 0 |
| US Lecca | lig | 36 | %88,9 | %88,9 | %88,9 | %80,6 | %88,9 | %88,9 | %75,0 | 0 | 0 | 0 | 6 | 4 | 10 | 32 | 0 |
| Venezio FC | lig | 40 | %97,5 | %97,5 | %97,5 | %67,5 | %85,0 | %97,5 | %75,0 | 0 | 0 | 1 | 12 | 6 | 14 | 35 | 1 |
| Hellas Verone | lig | 36 | %83,3 | %83,3 | %86,1 | %72,2 | %88,9 | %83,3 | %66,7 | 0 | 0 | 0 | 12 | 4 | 10 | 32 | 0 |
| Palerno FC | lig | 30 | %93,3 | %93,3 | %96,7 | %83,3 | %86,7 | %93,3 | %60,0 | 0 | 0 | 0 | 9 | 4 | 5 | 26 | 0 |
| Piza SC | lig | 35 | %88,6 | %85,7 | %91,4 | %74,3 | %82,9 | %88,6 | %68,6 | 0 | 0 | 1 | 6 | 6 | 9 | 29 | 0 |
| Cremonesa | lig | 32 | %87,5 | %87,5 | %90,6 | %78,1 | %87,5 | %87,5 | %68,8 | 0 | 0 | 0 | 7 | 4 | 7 | 28 | 0 |
| Modeno FC | lig | 33 | %63,6 | %60,6 | %69,7 | %66,7 | %97,0 | %63,6 | %39,4 | 0 | 0 | 1 | 9 | 1 | 11 | 32 | 0 |
| Empolo FC | lig | 27 | %70,4 | %66,7 | %77,8 | %70,4 | %92,6 | %70,4 | %48,1 | 0 | 0 | 1 | 6 | 2 | 8 | 25 | 0 |
| Cesene FC | lig | 32 | %65,6 | %62,5 | %71,9 | %62,5 | %90,6 | %65,6 | %40,6 | 0 | 0 | 4 | 9 | 3 | 12 | 29 | 0 |
| Sampdorio | lig | 28 | %89,3 | %89,3 | %92,9 | %89,3 | %100,0 | %89,3 | %71,4 | 0 | 0 | 0 | 0 | 0 | 3 | 28 | 0 |
| US Avellina | lig | 35 | %80,0 | %80,0 | %82,9 | %68,6 | %77,1 | %80,0 | %51,4 | 0 | 0 | 3 | 9 | 5 | 12 | 29 | 0 |
| Catanzara | lig | 33 | %57,6 | %57,6 | %72,7 | %69,7 | %90,9 | %57,6 | %48,5 | 0 | 0 | 1 | 11 | 1 | 10 | 30 | 0 |
| Calcio Padove | lig | 31 | %71,0 | %71,0 | %83,9 | %77,4 | %93,5 | %71,0 | %41,9 | 0 | 0 | 0 | 11 | 1 | 7 | 29 | 0 |
| LR Vicenzo | lig | 30 | %80,0 | %76,7 | %86,7 | %76,7 | %90,0 | %80,0 | %46,7 | 0 | 0 | 0 | 7 | 3 | 7 | 27 | 0 |
| Mantove 1911 | lig | 31 | %54,8 | %54,8 | %74,2 | %67,7 | %96,8 | %54,8 | %38,7 | 0 | 0 | 4 | 8 | 1 | 10 | 30 | 0 |
| FC Sudtyrol | lig | 29 | %82,8 | %82,8 | %86,2 | %75,9 | %89,7 | %82,8 | %69,0 | 0 | 0 | 1 | 15 | 3 | 7 | 26 | 0 |
| Juve Stabio | lig | 36 | %52,8 | %50,0 | %69,4 | %55,6 | %83,3 | %50,0 | %16,7 | 0 | 0 | 6 | 8 | 3 | 16 | 31 | 0 |
| Beneventa | lig | 33 | %63,6 | %63,6 | %78,8 | %75,8 | %97,0 | %63,6 | %39,4 | 0 | 0 | 0 | 5 | 1 | 8 | 32 | 0 |
| Ascolo Calcio | lig | 31 | %67,7 | %64,5 | %80,6 | %74,2 | %90,3 | %67,7 | %48,4 | 0 | 0 | 0 | 8 | 1 | 8 | 29 | 0 |
| SS Arezza | lig | 32 | %68,8 | %68,8 | %84,4 | %78,1 | %93,8 | %68,8 | %43,8 | 0 | 0 | 1 | 6 | 2 | 7 | 30 | 0 |

### FRA

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Paris Saint-Germein | lig | 26 | %100,0 | %100,0 | %100,0 | %88,5 | %92,3 | %100,0 | %100,0 | 0 | 0 | 0 | 5 | 2 | 3 | 24 | 0 |
| Olympique Lyonn | lig | 29 | %100,0 | %100,0 | %100,0 | %86,2 | %89,7 | %100,0 | %93,1 | 0 | 0 | 0 | 6 | 3 | 4 | 26 | 0 |
| AS Monako | lig | 32 | %87,5 | %84,4 | %84,4 | %78,1 | %93,8 | %87,5 | %87,5 | 0 | 0 | 0 | 3 | 2 | 7 | 30 | 0 |
| Olympique Marseile | lig | 24 | %95,8 | %95,8 | %100,0 | %100,0 | %100,0 | %95,8 | %95,8 | 0 | 0 | 0 | 0 | 0 | 0 | 24 | 0 |
| LOSC Lile | lig | 26 | %96,2 | %96,2 | %100,0 | %96,2 | %96,2 | %96,2 | %84,6 | 0 | 0 | 0 | 5 | 0 | 1 | 25 | 0 |
| RC Lenz | lig | 29 | %96,6 | %96,6 | %93,1 | %93,1 | %100,0 | %96,6 | %82,8 | 0 | 0 | 0 | 3 | 0 | 3 | 29 | 0 |
| Stade Rennas | lig | 27 | %92,6 | %92,6 | %96,3 | %92,6 | %92,6 | %92,6 | %77,8 | 0 | 0 | 0 | 2 | 0 | 2 | 26 | 0 |
| Parris FC | lig | 28 | %96,4 | %96,4 | %96,4 | %85,7 | %89,3 | %96,4 | %85,7 | 0 | 0 | 0 | 4 | 3 | 4 | 25 | 0 |
| RC Strasbourgh | lig | 33 | %93,9 | %93,9 | %97,0 | %78,8 | %84,8 | %90,9 | %81,8 | 0 | 0 | 1 | 10 | 2 | 8 | 30 | 0 |
| OGC Nise | lig | 30 | %93,3 | %93,3 | %93,3 | %83,3 | %96,7 | %93,3 | %86,7 | 0 | 0 | 0 | 5 | 1 | 5 | 29 | 0 |
| Toulouze FC | lig | 26 | %92,3 | %92,3 | %96,2 | %88,5 | %92,3 | %92,3 | %88,5 | 0 | 0 | 0 | 6 | 1 | 3 | 24 | 0 |
| Stade Brast | lig | 25 | %84,0 | %84,0 | %88,0 | %84,0 | %96,0 | %84,0 | %68,0 | 0 | 0 | 0 | 4 | 0 | 4 | 24 | 0 |
| FC Loriant | lig | 28 | %92,9 | %92,9 | %96,4 | %92,9 | %96,4 | %92,9 | %82,1 | 0 | 0 | 0 | 4 | 0 | 2 | 27 | 0 |
| AJ Auxere | lig | 32 | %87,5 | %87,5 | %84,4 | %78,1 | %96,9 | %87,5 | %78,1 | 0 | 0 | 0 | 4 | 1 | 7 | 31 | 0 |
| Le Havra AC | lig | 31 | %90,3 | %90,3 | %96,8 | %83,9 | %83,9 | %90,3 | %77,4 | 0 | 0 | 0 | 12 | 2 | 6 | 27 | 0 |
| Angiers SCO | lig | 25 | %88,0 | %88,0 | %92,0 | %84,0 | %96,0 | %88,0 | %68,0 | 0 | 0 | 0 | 1 | 0 | 4 | 24 | 0 |
| Le Manz FC | lig | 32 | %87,5 | %87,5 | %93,8 | %78,1 | %90,6 | %87,5 | %40,6 | 0 | 0 | 2 | 4 | 0 | 7 | 29 | 0 |
| ES Troyas | lig | 28 | %75,0 | %75,0 | %75,0 | %75,0 | %100,0 | %75,0 | %46,4 | 0 | 0 | 0 | 1 | 0 | 7 | 28 | 0 |
| AS Saint-Etienn | lig | 26 | %92,3 | %92,3 | %92,3 | %88,5 | %96,2 | %92,3 | %88,5 | 0 | 0 | 0 | 2 | 1 | 3 | 25 | 0 |
| FC Nantez | lig | 27 | %85,2 | %85,2 | %88,9 | %88,9 | %100,0 | %85,2 | %66,7 | 0 | 0 | 0 | 6 | 0 | 3 | 27 | 0 |
| Stade de Reins | lig | 32 | %71,9 | %71,9 | %81,3 | %71,9 | %93,8 | %71,9 | %50,0 | 0 | 0 | 0 | 0 | 1 | 9 | 30 | 0 |
| FC Mets | lig | 37 | %75,7 | %75,7 | %81,1 | %70,3 | %86,5 | %75,7 | %59,5 | 0 | 0 | 0 | 1 | 3 | 12 | 32 | 0 |
| Montpelier HSC | lig | 29 | %75,9 | %75,9 | %79,3 | %69,0 | %93,1 | %75,9 | %31,0 | 0 | 0 | 2 | 3 | 1 | 9 | 27 | 0 |
| EA Guingamb | lig | 26 | %50,0 | %50,0 | %69,2 | %69,2 | %100,0 | %50,0 | %34,6 | 0 | 0 | 0 | 1 | 0 | 8 | 26 | 0 |
| Red Ster FC | lig | 26 | %73,1 | %73,1 | %76,9 | %73,1 | %96,2 | %73,1 | %38,5 | 0 | 0 | 2 | 5 | 0 | 7 | 25 | 0 |
| Pao FC | lig | 28 | %71,4 | %71,4 | %82,1 | %75,0 | %92,9 | %71,4 | %25,0 | 0 | 0 | 1 | 10 | 0 | 7 | 26 | 0 |
| Clermond Foot | lig | 30 | %46,7 | %46,7 | %53,3 | %46,7 | %96,7 | %46,7 | %40,0 | 0 | 0 | 1 | 0 | 0 | 16 | 29 | 0 |
| FC Annecie | lig | 29 | %44,8 | %44,8 | %62,1 | %58,6 | %96,6 | %44,8 | %27,6 | 0 | 0 | 0 | 6 | 1 | 12 | 28 | 0 |
| Grenobla Foot 38 | lig | 29 | %65,5 | %65,5 | %69,0 | %69,0 | %100,0 | %65,5 | %37,9 | 0 | 0 | 1 | 1 | 0 | 9 | 29 | 0 |
| USL Dunkerke | lig | 26 | %53,8 | %53,8 | %61,5 | %61,5 | %100,0 | %53,8 | %38,5 | 0 | 0 | 1 | 2 | 0 | 10 | 26 | 0 |
| Rodes AF | lig | 27 | %51,9 | %51,9 | %66,7 | %59,3 | %92,6 | %51,9 | %22,2 | 0 | 0 | 0 | 0 | 0 | 11 | 25 | 0 |
| AS Nancie | lig | 30 | %53,3 | %50,0 | %60,0 | %56,7 | %100,0 | %53,3 | %33,3 | 0 | 0 | 0 | 2 | 0 | 13 | 30 | 0 |
| Stade Lavel | lig | 27 | %48,1 | %48,1 | %74,1 | %66,7 | %92,6 | %48,1 | %25,9 | 0 | 0 | 0 | 0 | 0 | 9 | 25 | 0 |
| Dijonn FCO | lig | 28 | %42,9 | %42,9 | %60,7 | %60,7 | %96,4 | %42,9 | %21,4 | 0 | 0 | 0 | 0 | 0 | 11 | 28 | 0 |
| FC Sochau | lig | 29 | %62,1 | %62,1 | %69,0 | %69,0 | %100,0 | %62,1 | %24,1 | 0 | 0 | 0 | 0 | 0 | 9 | 29 | 0 |
| US Boulonge | lig | 29 | %34,5 | %34,5 | %65,5 | %58,6 | %93,1 | %34,5 | %17,2 | 0 | 0 | 0 | 0 | 0 | 12 | 27 | 0 |

### NED

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| PSW Eindhovan | kıta | 31 | %96,8 | %96,8 | %87,1 | %0,0 | %100,0 | %96,8 | %96,8 | 0 | 0 | 1 | 3 | 0 | 31 | 31 | 0 |
| Feyenord | kıta | 34 | %100,0 | %100,0 | %94,1 | %2,9 | %85,3 | %100,0 | %88,2 | 0 | 0 | 1 | 4 | 5 | 34 | 29 | 0 |
| AZ Alkmar | kıta | 31 | %100,0 | %100,0 | %96,8 | %0,0 | %90,3 | %100,0 | %90,3 | 0 | 0 | 0 | 2 | 3 | 31 | 28 | 0 |
| NEC Nijmegan | kıta | 26 | %88,5 | %88,5 | %88,5 | %0,0 | %100,0 | %88,5 | %80,8 | 0 | 0 | 3 | 9 | 0 | 26 | 26 | 0 |
| Ajaks Amsterdam | kıta | 32 | %100,0 | %100,0 | %100,0 | %12,5 | %87,5 | %100,0 | %100,0 | 0 | 0 | 4 | 11 | 4 | 32 | 28 | 0 |
| FC Twenta | kıta | 32 | %96,9 | %96,9 | %93,8 | %6,3 | %81,3 | %90,6 | %78,1 | 0 | 0 | 0 | 5 | 6 | 32 | 26 | 0 |

### POR

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Sportin Lizbon | kıta | 33 | %100,0 | %100,0 | %100,0 | %9,1 | %87,9 | %100,0 | %93,9 | 0 | 0 | 1 | 5 | 4 | 33 | 29 | 0 |
| FC Portu | kıta | 29 | %100,0 | %96,6 | %100,0 | %3,4 | %96,6 | %100,0 | %93,1 | 0 | 0 | 2 | 4 | 1 | 29 | 29 | 0 |
| Benfika Lizbon | kıta | 35 | %100,0 | %100,0 | %100,0 | %5,7 | %74,3 | %100,0 | %91,4 | 0 | 0 | 3 | 6 | 9 | 35 | 27 | 0 |
| SC Braka | kıta | 28 | %100,0 | %100,0 | %100,0 | %0,0 | %96,4 | %100,0 | %92,9 | 0 | 0 | 0 | 2 | 1 | 28 | 27 | 0 |
| SC Torrense | kıta | 31 | %77,4 | %77,4 | %74,2 | %3,2 | %100,0 | %77,4 | %38,7 | 0 | 0 | 2 | 1 | 0 | 31 | 32 | 0 |

### BEL

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Club Brugga | kıta | 28 | %92,9 | %92,9 | %85,7 | %17,9 | %100,0 | %92,9 | %89,3 | 0 | 0 | 0 | 6 | 0 | 28 | 28 | 0 |
| Unyon Saint-Gilloise | kıta | 30 | %86,7 | %86,7 | %86,7 | %3,3 | %86,7 | %86,7 | %73,3 | 0 | 0 | 1 | 4 | 4 | 30 | 26 | 0 |
| RSC Anderleht | kıta | 33 | %90,9 | %90,9 | %81,8 | %3,0 | %100,0 | %90,9 | %78,8 | 0 | 0 | 2 | 1 | 0 | 33 | 33 | 0 |
| KAA Gant | kıta | 40 | %70,0 | %67,5 | %67,5 | %0,0 | %97,5 | %70,0 | %50,0 | 0 | 0 | 2 | 0 | 0 | 40 | 66 | 20 |
| Sint-Truidan | kıta | 25 | %72,0 | %72,0 | %72,0 | %0,0 | %100,0 | %72,0 | %56,0 | 0 | 0 | 2 | 0 | 0 | 25 | 26 | 0 |

### DEN

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| FC Kopenhak | kıta | 26 | %96,2 | %96,2 | %96,2 | %7,7 | %92,3 | %96,2 | %92,3 | 0 | 0 | 2 | 5 | 2 | 26 | 24 | 0 |
| FC Midtjyland | kıta | 30 | %83,3 | %83,3 | %76,7 | %0,0 | %96,7 | %83,3 | %60,0 | 0 | 0 | 2 | 3 | 1 | 30 | 29 | 0 |
| FC Nordsjaland | kıta | 30 | %80,0 | %80,0 | %80,0 | %0,0 | %96,7 | %80,0 | %73,3 | 0 | 0 | 0 | 1 | 1 | 30 | 29 | 0 |

### CRO

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Dinamo Zagrep | kıta | 34 | %97,1 | %97,1 | %94,1 | %5,9 | %88,2 | %97,1 | %88,2 | 0 | 0 | 2 | 4 | 4 | 34 | 30 | 0 |
| Hayduk Split | kıta | 38 | %81,6 | %81,6 | %76,3 | %5,3 | %89,5 | %81,6 | %73,7 | 0 | 0 | 3 | 5 | 4 | 38 | 35 | 0 |
| HNK Riyeka | kıta | 31 | %67,7 | %67,7 | %67,7 | %0,0 | %93,5 | %67,7 | %61,3 | 0 | 0 | 2 | 2 | 0 | 31 | 32 | 0 |

### SUI

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| FC Tun | kıta | 31 | %77,4 | %77,4 | %71,0 | %3,2 | %96,8 | %77,4 | %51,6 | 0 | 0 | 2 | 4 | 1 | 31 | 30 | 0 |
| FC Luganu | kıta | 31 | %77,4 | %74,2 | %71,0 | %3,2 | %100,0 | %77,4 | %58,1 | 0 | 0 | 2 | 0 | 0 | 31 | 31 | 0 |
| FC Bazel | kıta | 40 | %62,5 | %62,5 | %62,5 | %5,0 | %60,0 | %62,5 | %55,0 | 0 | 0 | 1 | 4 | 2 | 40 | 57 | 18 |

### SWE

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Mjalby AIF | kıta | 29 | %62,1 | %62,1 | %55,2 | %0,0 | %93,1 | %62,1 | %44,8 | 0 | 0 | 2 | 0 | 2 | 29 | 28 | 0 |
| Hamarby IF | kıta | 22 | %72,7 | %68,2 | %63,6 | %4,5 | %100,0 | %72,7 | %68,2 | 0 | 0 | 0 | 0 | 0 | 22 | 23 | 0 |
| Malmu FF | kıta | 33 | %84,8 | %84,8 | %66,7 | %3,0 | %93,9 | %84,8 | %72,7 | 0 | 0 | 0 | 1 | 0 | 33 | 33 | 0 |

### NOR

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Vikink Stavanger | kıta | 30 | %93,3 | %93,3 | %86,7 | %0,0 | %100,0 | %93,3 | %83,3 | 0 | 0 | 1 | 1 | 0 | 30 | 30 | 0 |
| Bodo/Glemt | kıta | 26 | %84,6 | %84,6 | %84,6 | %0,0 | %100,0 | %84,6 | %80,8 | 0 | 0 | 0 | 0 | 0 | 26 | 26 | 0 |
| Lilestrom SK | kıta | 29 | %82,8 | %82,8 | %75,9 | %0,0 | %100,0 | %82,8 | %51,7 | 0 | 0 | 1 | 0 | 0 | 29 | 29 | 0 |
| SK Bran | kıta | 28 | %89,3 | %89,3 | %75,0 | %3,6 | %100,0 | %89,3 | %67,9 | 0 | 0 | 0 | 1 | 0 | 28 | 28 | 0 |
| Rosenbork BK | kıta | 28 | %89,3 | %89,3 | %82,1 | %0,0 | %100,0 | %89,3 | %85,7 | 0 | 0 | 0 | 1 | 0 | 28 | 28 | 0 |

### SCO

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Seltic Glasgow | kıta | 34 | %100,0 | %100,0 | %100,0 | %11,8 | %85,3 | %100,0 | %94,1 | 0 | 0 | 4 | 10 | 5 | 34 | 29 | 0 |
| Heartz Edinburgh | kıta | 40 | %100,0 | %100,0 | %85,0 | %7,5 | %82,5 | %100,0 | %62,5 | 0 | 0 | 0 | 4 | 7 | 40 | 33 | 0 |
| Rangerz Glasgow | kıta | 34 | %100,0 | %100,0 | %100,0 | %2,9 | %82,4 | %100,0 | %91,2 | 0 | 0 | 4 | 9 | 6 | 34 | 28 | 0 |
| Hibernien | kıta | 32 | %96,9 | %96,9 | %96,9 | %0,0 | %87,5 | %96,9 | %75,0 | 0 | 0 | 3 | 6 | 4 | 32 | 28 | 0 |

### AUT

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| LASG Linz | kıta | 27 | %85,2 | %85,2 | %81,5 | %14,8 | %100,0 | %85,2 | %66,7 | 0 | 0 | 1 | 3 | 0 | 27 | 28 | 0 |
| Sturm Gratz | kıta | 32 | %93,8 | %93,8 | %93,8 | %0,0 | %87,5 | %93,8 | %90,6 | 0 | 0 | 3 | 5 | 4 | 32 | 28 | 0 |
| RB Salzburk | kıta | 37 | %91,9 | %91,9 | %91,9 | %0,0 | %81,1 | %91,9 | %89,2 | 0 | 0 | 2 | 4 | 7 | 37 | 30 | 0 |
| Rapit Viyana | kıta | 30 | %73,3 | %73,3 | %73,3 | %3,3 | %100,0 | %73,3 | %56,7 | 0 | 0 | 0 | 0 | 0 | 30 | 30 | 0 |

### POL

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Leh Poznan | kıta | 32 | %71,9 | %71,9 | %68,8 | %0,0 | %93,8 | %71,9 | %65,6 | 0 | 0 | 0 | 0 | 2 | 32 | 32 | 0 |
| Yagiellonia | kıta | 36 | %72,2 | %72,2 | %72,2 | %0,0 | %94,4 | %72,2 | %66,7 | 0 | 0 | 4 | 6 | 1 | 36 | 35 | 0 |
| Legiya Varşova | kıta | 32 | %78,1 | %78,1 | %78,1 | %0,0 | %93,8 | %78,1 | %75,0 | 0 | 0 | 4 | 0 | 2 | 32 | 30 | 0 |
| Rakov Czestochowa | kıta | 37 | %78,4 | %78,4 | %78,4 | %2,7 | %81,1 | %78,4 | %64,9 | 0 | 0 | 2 | 5 | 6 | 37 | 31 | 0 |

### SRB

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Kızılyıldıs Belgrad | kıta | 33 | %93,9 | %93,9 | %90,9 | %6,1 | %97,0 | %93,9 | %87,9 | 0 | 0 | 2 | 3 | 0 | 33 | 56 | 0 |
| Partizen Belgrad | kıta | 37 | %75,7 | %75,7 | %75,7 | %5,4 | %86,5 | %75,7 | %62,2 | 0 | 0 | 5 | 5 | 5 | 37 | 36 | 0 |
| Voyvodina Novi Sad | kıta | 31 | %83,9 | %83,9 | %83,9 | %0,0 | %100,0 | %83,9 | %58,1 | 0 | 0 | 0 | 1 | 0 | 31 | 31 | 0 |

### BIH

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Borats Banya Luka | kıta | 32 | %78,1 | %78,1 | %78,1 | %0,0 | %96,9 | %78,1 | %71,9 | 0 | 0 | 0 | 0 | 0 | 32 | 32 | 0 |
| Zrinyski Mostar | kıta | 29 | %48,3 | %48,3 | %48,3 | %0,0 | %100,0 | %48,3 | %41,4 | 0 | 0 | 1 | 0 | 0 | 29 | 29 | 0 |

### GRE

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| AEG Atina | kıta | 33 | %93,9 | %93,9 | %93,9 | %3,0 | %81,8 | %93,9 | %90,9 | 0 | 0 | 1 | 7 | 6 | 33 | 28 | 0 |
| Olimpiakoz Pire | kıta | 31 | %100,0 | %100,0 | %100,0 | %6,5 | %93,5 | %100,0 | %83,9 | 0 | 0 | 0 | 10 | 2 | 31 | 29 | 0 |
| OFE Girit | kıta | 31 | %80,6 | %80,6 | %80,6 | %3,2 | %96,8 | %80,6 | %67,7 | 0 | 0 | 3 | 2 | 0 | 31 | 36 | 0 |
| Panatinaykoz | kıta | 38 | %100,0 | %100,0 | %100,0 | %2,6 | %76,3 | %100,0 | %86,8 | 0 | 0 | 4 | 7 | 9 | 38 | 29 | 0 |
| PAOG Selanik | kıta | 35 | %100,0 | %100,0 | %100,0 | %5,7 | %85,7 | %100,0 | %97,1 | 0 | 0 | 4 | 8 | 5 | 35 | 30 | 0 |

### HUN

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Ferensvaroş | kıta | 40 | %82,5 | %82,5 | %82,5 | %0,0 | %87,5 | %82,5 | %57,5 | 0 | 0 | 1 | 3 | 5 | 40 | 36 | 0 |
| Puşkaş Akademi | kıta | 28 | %75,0 | %75,0 | %71,4 | %0,0 | %100,0 | %75,0 | %57,1 | 0 | 0 | 0 | 0 | 0 | 28 | 28 | 0 |
| Györ ETU | kıta | 35 | %57,1 | %57,1 | %57,1 | %2,9 | %94,3 | %57,1 | %54,3 | 0 | 0 | 0 | 10 | 2 | 35 | 33 | 0 |

### CZE

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Slavya Prag | kıta | 34 | %91,2 | %91,2 | %91,2 | %0,0 | %76,5 | %91,2 | %70,6 | 0 | 0 | 0 | 1 | 8 | 34 | 26 | 0 |
| Sparte Prag | kıta | 29 | %93,1 | %93,1 | %93,1 | %3,4 | %100,0 | %93,1 | %89,7 | 0 | 0 | 1 | 5 | 0 | 29 | 29 | 0 |
| Viktorya Plzen | kıta | 29 | %93,1 | %93,1 | %89,7 | %3,4 | %93,1 | %93,1 | %86,2 | 0 | 0 | 0 | 3 | 2 | 29 | 28 | 0 |
| FK Jablonets | kıta | 31 | %74,2 | %74,2 | %71,0 | %0,0 | %96,8 | %74,2 | %61,3 | 0 | 0 | 3 | 4 | 1 | 31 | 30 | 0 |
| Banik Ostrova | kıta | 28 | %71,4 | %71,4 | %67,9 | %0,0 | %96,4 | %71,4 | %50,0 | 0 | 0 | 2 | 4 | 1 | 28 | 27 | 0 |

### SVK

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Slovan Bratislova | kıta | 30 | %90,0 | %90,0 | %86,7 | %0,0 | %100,0 | %90,0 | %83,3 | 0 | 0 | 0 | 2 | 0 | 30 | 30 | 0 |
| DAK Dunayska Streda | kıta | 28 | %50,0 | %50,0 | %50,0 | %0,0 | %100,0 | %50,0 | %46,4 | 0 | 0 | 0 | 0 | 0 | 28 | 29 | 0 |
| MSK Jilina | kıta | 27 | %70,4 | %70,4 | %70,4 | %3,7 | %96,3 | %70,4 | %63,0 | 0 | 0 | 0 | 0 | 0 | 27 | 27 | 0 |

### UKR

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Şahter Donetsk | kıta | 34 | %97,1 | %97,1 | %97,1 | %0,0 | %91,2 | %97,1 | %85,3 | 0 | 0 | 1 | 3 | 3 | 34 | 31 | 0 |
| Dinamo Kiyef | kıta | 39 | %84,6 | %84,6 | %84,6 | %2,6 | %89,7 | %84,6 | %82,1 | 0 | 0 | 2 | 4 | 4 | 39 | 35 | 0 |
| Polisya Jitomir | kıta | 29 | %89,7 | %89,7 | %86,2 | %0,0 | %100,0 | %89,7 | %79,3 | 0 | 0 | 0 | 0 | 0 | 29 | 29 | 0 |

### ROU

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Univ. Krayova | kıta | 30 | %90,0 | %90,0 | %90,0 | %3,3 | %100,0 | %90,0 | %70,0 | 0 | 0 | 1 | 1 | 0 | 30 | 30 | 0 |
| FCZB Bükreş | kıta | 33 | %90,9 | %90,9 | %90,9 | %3,0 | %87,9 | %90,9 | %69,7 | 0 | 0 | 1 | 8 | 4 | 33 | 29 | 0 |
| CFR Kluj | kıta | 39 | %69,2 | %69,2 | %69,2 | %2,6 | %94,9 | %69,2 | %53,8 | 0 | 0 | 1 | 2 | 2 | 39 | 37 | 0 |

### SVN

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NK Tselye | kıta | 27 | %81,5 | %81,5 | %77,8 | %0,0 | %100,0 | %81,5 | %77,8 | 0 | 0 | 0 | 0 | 0 | 27 | 27 | 0 |
| NK Maribur | kıta | 31 | %58,1 | %58,1 | %58,1 | %0,0 | %93,5 | %58,1 | %54,8 | 0 | 0 | 2 | 2 | 2 | 31 | 29 | 0 |

### FIN

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| KuBS Kuopio | kıta | 30 | %96,7 | %96,7 | %93,3 | %0,0 | %100,0 | %96,7 | %80,0 | 0 | 0 | 0 | 1 | 0 | 30 | 31 | 0 |
| HYK Helsinki | kıta | 40 | %65,0 | %65,0 | %60,0 | %0,0 | %82,5 | %65,0 | %47,5 | 0 | 0 | 2 | 0 | 0 | 40 | 44 | 4 |

### ISR

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hapoel Ber Şeva | kıta | 28 | %92,9 | %92,9 | %89,3 | %0,0 | %96,4 | %92,9 | %85,7 | 0 | 0 | 1 | 1 | 0 | 28 | 28 | 0 |
| Makabi Tel Avif | kıta | 28 | %85,7 | %85,7 | %78,6 | %0,0 | %100,0 | %85,7 | %78,6 | 0 | 0 | 0 | 1 | 0 | 28 | 28 | 0 |
| Makabi Hayfa | kıta | 40 | %75,0 | %75,0 | %72,5 | %2,5 | %77,5 | %75,0 | %65,0 | 0 | 0 | 1 | 8 | 8 | 40 | 65 | 28 |

### AZE

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Sebah Bakü | kıta | 29 | %86,2 | %86,2 | %82,8 | %0,0 | %100,0 | %86,2 | %65,5 | 0 | 0 | 3 | 1 | 0 | 29 | 30 | 0 |
| Karabak Ağdam | kıta | 24 | %91,7 | %91,7 | %91,7 | %0,0 | %95,8 | %91,7 | %66,7 | 0 | 0 | 0 | 3 | 1 | 24 | 24 | 0 |

### BUL

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Levsky Sofya | kıta | 27 | %96,3 | %96,3 | %96,3 | %0,0 | %100,0 | %96,3 | %66,7 | 0 | 0 | 2 | 1 | 0 | 27 | 27 | 0 |
| TSSKA Sofya | kıta | 27 | %100,0 | %100,0 | %92,6 | %3,7 | %100,0 | %100,0 | %77,8 | 0 | 0 | 2 | 1 | 0 | 27 | 27 | 0 |

### CYP

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Omonya Lefkoşa | kıta | 28 | %82,1 | %82,1 | %82,1 | %0,0 | %96,4 | %82,1 | %71,4 | 0 | 0 | 2 | 2 | 1 | 28 | 27 | 0 |
| Pafoz FC | kıta | 29 | %93,1 | %93,1 | %93,1 | %0,0 | %93,1 | %93,1 | %82,8 | 0 | 0 | 5 | 8 | 2 | 29 | 27 | 0 |
| AEG Larnaka | kıta | 29 | %89,7 | %89,7 | %86,2 | %0,0 | %100,0 | %89,7 | %75,9 | 0 | 0 | 0 | 2 | 0 | 29 | 30 | 0 |

### ARM

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Ararad-Armenya | kıta | 31 | %74,2 | %74,2 | %74,2 | %0,0 | %96,8 | %74,2 | %38,7 | 0 | 0 | 0 | 6 | 1 | 31 | 30 | 0 |
| FC Noa Erivan | kıta | 27 | %77,8 | %77,8 | %77,8 | %0,0 | %100,0 | %77,8 | %63,0 | 0 | 0 | 0 | 5 | 0 | 27 | 27 | 0 |

### LVA

| Kulüp | Tür | Oyuncu | Madde | Doğum günü | Boy | Ayak | Forma | Kariyer | Milli | Sözleşme | Ücret | Kiralık | Sonra gelen | Sonra giden | Güç tahmini | Kaynak listesi | Eksik |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Rika FC | kıta | 30 | %73,3 | %73,3 | %73,3 | %3,3 | %100,0 | %73,3 | %63,3 | 0 | 0 | 0 | 1 | 0 | 30 | 30 | 0 |
| RFZ Riga | kıta | 29 | %51,7 | %51,7 | %48,3 | %0,0 | %100,0 | %51,7 | %51,7 | 0 | 0 | 1 | 0 | 0 | 29 | 29 | 0 |

