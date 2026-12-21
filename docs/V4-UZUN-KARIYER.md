# V4 uzun kariyer

Bu belge V4 kabul testlerinin 3, 4 ve 5. maddeleri için uzun koşuların yöntemini, sonuçlar gelmeden önce yazılan ölçütleri,
V3 taban ölçümlerini ve V4 sonuçlarını verir. V4 sayıları son motorla koşulan 25 koşudan gelir (§4). Hiçbir sayı tahminle
doldurulmadı; ölçülmeyen büyüklük "ölçülmedi" diye yazılır.

## 1. Yöntem

- **Dünyalar** (`tests/long/long.test.ts`, `LONG_WORLD`):
  - `tek`: yalnız Türkiye;
  - `alti`: altı ülke (ülkeler 0–5);
  - `havuz`: altı ülke + kıta havuzu (`light`);
  - `istanbul`: kabul senaryosu — tohum `istanbul`, kullanıcı kulübü 0, ülkeler 0–5, etkin ülke 0, arka plan boş, `light = true`.
- **Tohumlar.** Ayar tohumları `v4-ayar-1`, `v4-ayar-2`, `v4-ayar-3`: ayar yapılırken yalnız bunlara bakılır. Doğrulama tohumları
  `v4-dogrulama-1`, `v4-dogrulama-2`, `v4-dogrulama-3`: ayarda kullanılmaz, yalnız son doğrulamada koşulur. Başarısız bir tohum
  başka tohumla değiştirilmez; rapor eksik koşuyu "koşulmadı" diye yazar.
- **Uzunluk.** Her dünya en az üç tohumla 10 sezon, en az bir tohumla (`v4-ayar-1`) 30 sezon.
- **Karşılaştırma noktaları.** 1, 5, 10, 15, 20, 25 ve 30. sezonlar; dönemler 1–10, 11–20, 21–30 ayrı.
- **Ölçüm anı.** Her sezonun sonunda, defter kapanmadan. Kayıt boyutu karşılaştırma noktalarında ölçülür (sıkıştırılmamış).
- **V3 tabanı.** Aynı test dosyası V3 ağacında (`bc3dae8`) aynı dünya ve tohumlarla koşuldu; çıktılar
  `tests/long/baseline/v3-*.json` (22 koşu + başlangıç sayımı).
- **Komutlar.** Uzun koşular olağan testlere, denge testine ve CI'a girmez (`vitest.long.config.ts`).

```bash
# 10 sezon, üç ayar tohumu, üç dünya
LONG_WORLD=tek,alti,havuz LONG_SEASONS=10 npm run long
# Son doğrulama (ayarda kullanılmayan tohumlar)
LONG_WORLD=tek,alti,havuz LONG_SEEDS=v4-dogrulama-1,v4-dogrulama-2,v4-dogrulama-3 LONG_SEASONS=10 npm run long
# 30 sezon, her dünyada bir tohum
LONG_WORLD=tek,alti,havuz LONG_SEEDS=v4-ayar-1 LONG_SEASONS=30 npm run long
# Kabul senaryosu
LONG_WORLD=istanbul LONG_SEASONS=10 npm run long
# Raporlar (V3 tabanıyla yan yana; eksik koşu "koşulmadı" görünür)
node scripts/long-report.mjs docs/v4-olcum/UZUN-KARIYER-TABLO.md
LONG_OUT=long-results node scripts/wage-report.mjs docs/v4-olcum/MAAS-AYRISTIRMA.md
```

Çıktılar `long-results/` klasörüne yazılır (`<etiket>-<dünya>-<tohum>-<sezon>.json`). Bu klasör `.gitignore` içindedir; koşu
dosyaları depoya girmez, raporlar `docs/v4-olcum/` altına yazılır. V3 taban dosyaları `tests/long/baseline/` içindedir.

## 2. Ölçütler (sonuçlardan önce yazıldı)

Eşikler kullanıcının talimatından ve proje kurallarından gelir; sonuç görüldükten sonra değiştirilmez.

| No | Ölçüt | Eşik | Kaynak |
|---|---|---|---|
| U1 | Lig toplamı maaş/gelir, 1–10, 11–20 ve 21–30 dönemleri, her dünya | %45–70 | Kabul 4; mevcut denge hedefi |
| U2 | Her kulübü aynı orana zorlamama | Kulüp dağılımı raporlanır (çeyrekler, kademeler, ülkeler); oran tek değere çekilmez | Kabul 4 |
| U3 | Mevcut 109 denge ölçütü | Eşikler gevşetilmez; `npm run balance` yeşil | Kabul 4 |
| U4 | İflas ve çöküş | İflas eşiğindeki kulüp (kasa < −0,5 × gelir), eksi kasalı kulüp ve maaş/gelir > %90 kulüp sayısı her karşılaştırma noktasında yazılır. Ortalama iyi görünürken çöken lig ya da kulüp varsa ayrıca gösterilir | Kabul 4 |
| U5 | Raporlanacak diğer büyüklükler | Kasa, borç, değer medyanı ve en üst %1, gerçekleşen satış/değer oranı, oyuncu kalitesi (ort. ve en iyi 100 CA), yaş dağılımı, altyapı dakikaları, hafif kulüp gücü, kıta kupası başarısı | Kabul 4 |
| U6 | Kayıt boyutu | Her dünyada 30. sezonda 20 MiB'ın (20.971.520 bayt) altında; 30. sezon boyutu ayrıca yazılır | Kabul 5; CLAUDE.md |
| U7 | Kayıt göçü | v18 ve desteklenen eski örnek kayıtlar açılır, ilerler, kaydedilir, yeniden açılır, bütünlük denetimi geçer; eski kariyerdeki alışkanlık, transfer, kişilik ve sözleşmeler yeniden üretilmez | Kabul 5 |
| U8 | Performans | Orta seviye Android'de bir haftanın simülasyonu 2 sn altında; koşularda en yavaş hafta raporlanır | CLAUDE.md |
| U9 | Doğrulama tohumları | U1, U4 ve U6 doğrulama tohumlarında da tutar; tutmayan tohum gizlenmez | Kabul 1 |

## 3. V3 taban ölçümleri

### 3.1 Koşu özeti (`tests/long/baseline/`)

"İflas eşiği": kasa < −0,5 × gelir olan lig kulübü (`long.test.ts`).

| Dünya | Tohum | Maaş/gelir 1–10 | 10. sezon | İflas eşiğindeki kulüp (10 sezon toplamı) | Kayıt (koşu sonu) | En yavaş hafta |
|---|---|---|---|---|---|---|
| Tek ülke | `v4-ayar-1` | %55,9 | %56,7 | 0 | 2,33 MiB | 361 ms |
| Tek ülke | `v4-ayar-2` | %56,6 | %54,9 | 0 | 2,35 MiB | 235 ms |
| Tek ülke | `v4-ayar-3` | %55,7 | %56,9 | 0 | 2,33 MiB | 222 ms |
| Tek ülke | `v4-dogrulama-1` | %54,2 | %57,1 | 0 | 2,35 MiB | 189 ms |
| Tek ülke | `v4-dogrulama-2` | %55,8 | %58,1 | 0 | 2,35 MiB | 221 ms |
| Tek ülke | `v4-dogrulama-3` | %55,0 | %57,8 | 0 | 2,38 MiB | 250 ms |
| Altı ülke | `v4-ayar-1` | %46,9 | %43,1 | 0 | 13,43 MiB | 701 ms |
| Altı ülke | `v4-ayar-2` | %47,2 | %43,6 | 0 | 13,48 MiB | 779 ms |
| Altı ülke | `v4-ayar-3` | %47,5 | %44,3 | 0 | 13,49 MiB | 6.603 ms |
| Altı ülke | `v4-dogrulama-1` | %47,3 | %44,4 | 0 | 13,49 MiB | 413 ms |
| Altı ülke | `v4-dogrulama-2` | %47,0 | %43,2 | 0 | 13,50 MiB | 498 ms |
| Altı ülke | `v4-dogrulama-3` | %47,3 | %43,7 | 0 | 13,49 MiB | 624 ms |
| Altı ülke + kıta havuzu | `v4-ayar-1` | %50,2 | %48,6 | 0 | 17,96 MiB | 945 ms |
| Altı ülke + kıta havuzu | `v4-ayar-2` | %49,6 | %47,5 | 0 | 18,00 MiB | 982 ms |
| Altı ülke + kıta havuzu | `v4-ayar-3` | %50,1 | %48,3 | 0 | 17,95 MiB | 734 ms |
| Altı ülke + kıta havuzu | `v4-dogrulama-1` | %49,9 | %48,7 | 0 | 18,00 MiB | 621 ms |
| Altı ülke + kıta havuzu | `v4-dogrulama-2` | %49,6 | %48,1 | 0 | 18,03 MiB | 591 ms |
| Altı ülke + kıta havuzu | `v4-dogrulama-3` | %50,0 | %49,2 | 0 | 17,99 MiB | 613 ms |

30 sezon (tohum `v4-ayar-1`), lig toplamı maaş/gelir:

| Dünya | 1–10 | 11–20 | 21–30 | Hafif kulüpler 1–10 / 11–20 / 21–30 |
|---|---|---|---|---|
| Tek ülke | %55,9 | %60,5 | %63,5 | – |
| Altı ülke | %46,9 | %40,6 | %39,6 | – |
| Altı ülke + kıta havuzu | %50,2 | %47,0 | %49,0 | %59,3 / %59,3 / %63,5 |

**Tek ülke, `v4-ayar-1`, 30 sezon**

| Sezon | Maaş/gelir | Değer medyanı | En üst %1 değer | Satış/değer medyanı | Ort. CA | En iyi 100 CA | Ort. yaş | 30+ payı | Altyapı dakika payı | Hafif kulüp gücü | Eksi kasalı kulüp | Maaş/gelir > %90 kulüp | İflas eşiği | Kayıt |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | %51,9 | 0,70 M€ | 28,0 M€ | 1,23 | 98,0 | 127,0 | 28,3 | %35,3 | %0,3 | – | 0 | 0 | 0 | 2,19 MiB |
| 5 | %56,8 | 0,66 M€ | 29,0 M€ | 0,95 | 96,8 | 130,9 | 26,9 | %36,4 | %13,1 | – | 0 | 1 | 0 | 2,59 MiB |
| 10 | %56,7 | 0,76 M€ | 40,5 M€ | 0,88 | 97,4 | 133,1 | 26,0 | %29,8 | %49,6 | – | 0 | 1 | 0 | 2,48 MiB |
| 15 | %61,8 | 0,91 M€ | 42,0 M€ | 0,88 | 98,9 | 133,5 | 25,9 | %23,1 | %78,9 | – | 1 | 1 | 0 | 2,41 MiB |
| 20 | %65,6 | 0,98 M€ | 33,0 M€ | 0,89 | 99,9 | 132,9 | 26,1 | %28,5 | %88,2 | – | 2 | 2 | 0 | 2,49 MiB |
| 25 | %62,4 | 1,05 M€ | 31,5 M€ | 0,89 | 100,3 | 132,6 | 26,0 | %26,4 | %89,7 | – | 1 | 1 | 0 | 2,45 MiB |
| 30 | %67,4 | 1,05 M€ | 32,0 M€ | 0,86 | 101,2 | 133,6 | 26,2 | %28,4 | %88,6 | – | 2 | 1 | 0 | 2,45 MiB |

**Altı ülke, `v4-ayar-1`, 30 sezon**

| Sezon | Maaş/gelir | Değer medyanı | En üst %1 değer | Satış/değer medyanı | Ort. CA | En iyi 100 CA | Ort. yaş | 30+ payı | Altyapı dakika payı | Hafif kulüp gücü | Eksi kasalı kulüp | Maaş/gelir > %90 kulüp | İflas eşiği | Kayıt |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | %48,0 | 1,90 M€ | 64,0 M€ | 1,28 | 109,0 | 154,5 | 27,3 | %26,5 | %0,3 | – | 0 | 0 | 0 | 10,69 MiB |
| 5 | %48,7 | 1,65 M€ | 57,0 M€ | 1,00 | 108,3 | 156,3 | 27,0 | %34,6 | %12,0 | – | 0 | 1 | 0 | 13,67 MiB |
| 10 | %43,1 | 1,55 M€ | 47,5 M€ | 0,91 | 107,2 | 156,4 | 26,4 | %33,1 | %46,8 | – | 0 | 0 | 0 | 14,23 MiB |
| 15 | %40,3 | 1,75 M€ | 39,5 M€ | 0,88 | 106,9 | 154,1 | 25,6 | %21,7 | %88,0 | – | 0 | 0 | 0 | 14,45 MiB |
| 20 | %41,4 | 1,70 M€ | 35,5 M€ | 0,88 | 107,6 | 151,8 | 26,4 | %28,4 | %98,7 | – | 0 | 1 | 0 | 15,22 MiB |
| 25 | %40,4 | 1,65 M€ | 34,0 M€ | 0,88 | 107,2 | 151,3 | 26,4 | %30,0 | %98,8 | – | 0 | 1 | 0 | 15,36 MiB |
| 30 | %38,2 | 1,60 M€ | 33,5 M€ | 0,88 | 106,9 | 150,6 | 26,2 | %27,2 | %98,8 | – | 0 | 1 | 0 | 15,13 MiB |

**Altı ülke + kıta havuzu, `v4-ayar-1`, 30 sezon**

| Sezon | Maaş/gelir | Değer medyanı | En üst %1 değer | Satış/değer medyanı | Ort. CA | En iyi 100 CA | Ort. yaş | 30+ payı | Altyapı dakika payı | Hafif kulüp gücü | Eksi kasalı kulüp | Maaş/gelir > %90 kulüp | İflas eşiği | Kayıt |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| 1 | %48,1 | 2,75 M€ | 53,5 M€ | 1,26 | 112,2 | 154,6 | 27,3 | %26,6 | %0,5 | 124,9 | 0 | 0 | 0 | 13,84 MiB |
| 5 | %51,3 | 2,45 M€ | 47,5 M€ | 0,99 | 112,5 | 157,2 | 27,3 | %33,8 | %9,6 | 127,2 | 1 | 1 | 0 | 18,52 MiB |
| 10 | %48,6 | 2,35 M€ | 47,5 M€ | 0,88 | 112,7 | 157,4 | 27,2 | %37,7 | %33,0 | 129,0 | 1 | 1 | 0 | 19,12 MiB |
| 15 | %46,3 | 2,45 M€ | 49,0 M€ | 0,89 | 112,5 | 157,1 | 26,6 | %28,5 | %60,7 | 130,0 | 0 | 1 | 0 | 19,10 MiB |
| 20 | %49,3 | 2,55 M€ | 63,5 M€ | 0,88 | 113,8 | 159,3 | 26,9 | %31,5 | %69,0 | 132,4 | 2 | 3 | 0 | 19,59 MiB |
| 25 | %49,1 | 2,70 M€ | 63,5 M€ | 0,88 | 114,7 | 160,4 | 27,0 | %33,1 | %68,3 | 134,9 | 4 | 2 | 0 | 19,73 MiB |
| 30 | %49,3 | 2,70 M€ | 81,5 M€ | 0,88 | 115,3 | 163,0 | 26,9 | %31,7 | %68,0 | 136,9 | 3 | 1 | 0 | 19,63 MiB |

Gözlemler (yalnız V3 tabanı):
- Altı ülke dünyasında maaş/gelir ikinci ve üçüncü on yılda %40,6 ve %39,6; U1 eşiğinin altında. Bu V3'te bilinen sorundur.
- Tek ülkede oran yükselir (%55,9 → %60,5 → %63,5); eşiğin içinde ama yukarı gidiyor.
- Havuzlu dünyada lig oranı %47–50 bandında kalır; hafif kulüplerde %59–64.
- Kabul senaryosu `istanbul` (V3, 10 sezon): lig maaş/gelir 1–10 %49,7; iflas eşiğinde kulüp yok; 10. sezonda kayıt 19,10 MiB.
- Hiçbir V3 koşusunda iflas eşiğine düşen lig kulübü yok.
- Havuzlu dünyada kayıt 30. sezonda 19,63 MiB: 20 MiB sınırının %98'i. V4 yeni durum alanları eklediği için U6 bu dünyada risklidir.
- Altı ülke `v4-ayar-3` koşusunda en yavaş hafta 6.603 ms; öbür koşularda 1 sn altı. Tek aykırı
  ölçümdür; nedeni bu belgede araştırılmadı.

### 3.2 Maaş/gelir ayrıştırması (V3 tabanı, B5)

Kaynak: B5 görevi, `tests/long/baseline` dosyaları (altı ülke, `v4-ayar-1`, 30 sezon).

| Altı ülke, `v4-ayar-1`, 30 sezon | 1–10 | 11–20 | 21–30 |
|---|---|---|---|
| Maaş / gelir (lig) | %47,0 | %40,6 | %39,6 |
| En zengin çeyrek / en yoksul çeyrek | %47,6 / %54,6 | %40,0 / %54,3 | %38,7 / %56,2 |
| 1. kademe / 2. kademe | %46,5 / %50,1 | %39,4 / %48,5 | %38,0 / %48,3 |
| Gelir (sezon ort.) | 27,37 Mr | 27,42 Mr | 26,35 Mr |
| Ücret gideri (sezon ort.) | 12,84 Mr | 11,14 Mr | 10,43 Mr |
| Ortalama haftalık ücret / yeni imza ortalaması | 39.531 / 53.991 | 34.732 / 55.246 | 32.822 / 52.766 |
| Tek seferlik gelir / düzenli gelir | %27,4 | %31,6 | %31,1 |
| 30+ yaş oyuncu payı | %33,2 | %24,8 | %29,2 |
| Ortalama CA / en iyi 100 CA | 108,2 / 156,0 | 107,2 / 153,9 | 107,3 / 151,1 |

(İlk satırdaki %47,0 ile §3.1'deki %46,9 arasındaki fark yuvarlama ve toplama yolundandır.)

Ülke bazında (1–10 → 11–20 → 21–30): İngiltere %45,8 → %38,1 → %37,1; Almanya %44,6 → %40,3 → %39,3; İspanya %48,2 →
%41,2 → %38,8; İtalya %49,1 → %41,2 → %40,1; Fransa %49,0 → %44,3 → %44,4; Türkiye %49,8 → %45,9 → %46,9.

Okuma (B5):
- Gelir artmıyor: gelir itibardan doğar, enflasyon yok. İkinci on yılda gelir %0,2 artar, ücret %13,2 azalır. Oranı düşüren
  ücret tarafıdır.
- Yeni oyuncu ücretleri neden değil: yeni imza ortalaması sabit (54 B → 55 B → 53 B €/hafta). Düşüş sözleşme stokunda
  (yenilemeler, kariyer başındaki yüksek sözleşmelerin bitmesi, altyapı).
- Tek seferlik gelir paydada değil; payı artıyor ama oranı etkilemiyor.
- Düşüş zengin kulüplerde: en zengin çeyrek −7,6 puan, en yoksul −0,3; 1. kademe −7,1, 2. kademe −1,6.
- Kadro yaşı: 30+ payı 2032'de %37,7'den 2039'da %20,8'e iner; en dik ücret düşüşü bu döneme denk gelir.
- Seçkin düzey: en iyi 100'ün CA'sı 156'dan 151'e iner; ücret CA ile üstel arttığı için en iyi oyuncuların ücreti %8–19 düşer.

V4 düzeltmesi (B5, `balance.ts` `wage`): yeni sözleşme talebi kulübün gelirinden doğan ücret yapısına çekilir. B5 görevinde
çekme payı %50'ydi (`slotWeight` 0,5); koordinatör ayarında 1'e çıkarıldı ve donduruldu (§4.2). Çekilen talep, oyuncu düzeyinden
çıkan tutarın 0,75–1,5 katı aralığında kalır (`slotClamp`). Açıklanmış sözleşmelere ve başlangıç ücretlerine dokunulmadı.
Yeni oyunda ölçülen talep oranı (talep × 52 / beklenen gelir; uzun koşu değil; `slotWeight` 0,5 iken alındı):

| | Tek ülke | Altı ülke |
|---|---|---|
| V3 talebi | 0,537 | 0,525 |
| V4 talebi | 0,537 | 0,533 |
| Kadronun ilk 5'i 4 CA zayıflayınca V3 / V4 | 0,511 (−%4,8) / 0,523 (−%2,6) | 0,499 (−%5,0) / 0,517 (−%3,0) |

Bu tablo uzun koşunun yerini tutmaz. B5'in kaba beklentisi (ikinci on yıl için %43–46) ölçüm değildi; ölçülen sonuç §4.1–4.2'de.

İlk V4 denge koşusu (koordinatör, makine üç başka işle paylaşılırken): 98 davranış ölçütünün hepsi değişmemiş aralıklarında;
maaş/gelir tek ülke %53,7, altı ülke %46,9, havuz %50,4; beraberlik %23,2; 0-0 %6,1. 11 zamanlama ölçütü aralık dışıydı;
sessiz makinedeki sonraki koşular §4.11'de. Bu 10 sezonluk uzun koşu değil, denge testinin kendi kısa koşusudur.

## 4. V4 sonuçları

Kaynaklar (hepsi son motorla, `BALANCE.wage.slotWeight = 1`):
- [`docs/v4-olcum/UZUN-KARIYER-TABLO.md`](v4-olcum/UZUN-KARIYER-TABLO.md): V3 ↔ V4 tam tablolar (her dünya, her tohum, sezon
  kesitleri, on yıllar, ülke ve gelir grupları).
- [`docs/v4-olcum/MAAS-AYRISTIRMA.md`](v4-olcum/MAAS-AYRISTIRMA.md): her koşu için maaş/gelir ayrıştırması (dönem, grup, sezon
  sezon ücret kökeni, yaş, tek seferlik gelir).
- Ham koşu dosyaları `long-results/*.json` (depoya girmez; `npm run long` ile yeniden üretilir). V3 tabanı `tests/long/baseline/`.
- Bu bölümdeki sezon kesiti tabloları ve kayıt boyutları ham dosyalardan okundu (`lines[]`, `finalSaveBytes`).

Koşulan 25 V4 koşusu: üç dünya × (ayar tohumları `v4-ayar-1..3` + doğrulama tohumları `v4-dogrulama-1..3`) × 10 sezon; her dünyada
`v4-ayar-1` ve `v4-dogrulama-1` × 30 sezon; `istanbul` senaryosu × 10 sezon. Koşulmayan koşu yok. 25 koşunun hiçbirinde durum
bütünlüğü sorunu çıkmadı (`problems` boş).

"Ayar" = katsayı seçilirken bakılan tohum. "Doğrulama" = ayarda kullanılmayan, yalnız son ölçümde koşulan tohum. Aşağıda her sayının
hangi tohumdan geldiği yazılıdır.

### 4.1 Lig toplamı maaş/gelir (U1)

**30 sezon, on yıllık dönemler** (lig kulüpleri; kaynak `MAAS-AYRISTIRMA.md`, V3 sütunu `UZUN-KARIYER-TABLO.md`):

| Dünya | Tohum | 1–10 | 11–20 | 21–30 |
|---|---|---|---|---|
| Tek ülke | V3, `v4-ayar-1` | %56,0 | %60,6 | %63,5 |
| Tek ülke | V4, `v4-ayar-1` (ayar) | %52,3 | %53,7 | %58,3 |
| Tek ülke | V4, `v4-dogrulama-1` (doğrulama) | %52,5 | %54,2 | %57,9 |
| Altı ülke | V3, `v4-ayar-1` | %47,0 | %40,6 | %39,6 |
| Altı ülke | V4, `v4-ayar-1` (ayar) | %47,6 | %45,7 | %46,9 |
| Altı ülke | V4, `v4-dogrulama-1` (doğrulama) | %47,6 | %46,4 | %46,8 |
| Altı ülke + kıta havuzu | V3, `v4-ayar-1` | %50,1 | %47,0 | %49,1 |
| Altı ülke + kıta havuzu | V4, `v4-ayar-1` (ayar) | %49,1 | %48,8 | %50,5 |
| Altı ülke + kıta havuzu | V4, `v4-dogrulama-1` (doğrulama) | %49,0 | %49,3 | %50,8 |

(`UZUN-KARIYER-TABLO.md` tek ülke 21–30 için %58,4 yazar; fark iki raporun toplama yolundandır.)

**10 sezon, bütün tohumlar** (lig maaş/gelir 1–10; V3 sütunu §3.1, V4 sütunu `MAAS-AYRISTIRMA.md`; 10. sezon değeri
`UZUN-KARIYER-TABLO.md`):

| Dünya | Tohum | Tür | 1–10 V3 | 1–10 V4 | 10. sezon V3 | 10. sezon V4 | İflas V3 / V4 |
|---|---|---|---|---|---|---|---|
| Tek ülke | `v4-ayar-1` | ayar | %55,9 | %52,3 | %56,7 | %51,3 | 0 / 0 |
| Tek ülke | `v4-ayar-2` | ayar | %56,6 | %54,2 | %54,9 | %56,0 | 0 / 0 |
| Tek ülke | `v4-ayar-3` | ayar | %55,7 | %53,1 | %56,9 | %53,1 | 0 / 0 |
| Tek ülke | `v4-dogrulama-1` | doğrulama | %54,2 | %52,5 | %57,1 | %52,9 | 0 / 0 |
| Tek ülke | `v4-dogrulama-2` | doğrulama | %55,8 | %54,4 | %58,1 | %56,0 | 0 / 0 |
| Tek ülke | `v4-dogrulama-3` | doğrulama | %55,0 | %53,5 | %57,8 | %54,5 | 0 / 0 |
| Altı ülke | `v4-ayar-1` | ayar | %46,9 | %47,6 | %43,1 | %45,9 | 0 / 0 |
| Altı ülke | `v4-ayar-2` | ayar | %47,2 | %47,6 | %43,6 | %45,3 | 0 / 0 |
| Altı ülke | `v4-ayar-3` | ayar | %47,5 | %47,7 | %44,3 | %45,9 | 0 / 0 |
| Altı ülke | `v4-dogrulama-1` | doğrulama | %47,3 | %47,6 | %44,4 | %46,5 | 0 / 0 |
| Altı ülke | `v4-dogrulama-2` | doğrulama | %47,0 | %47,5 | %43,2 | %45,8 | 0 / 0 |
| Altı ülke | `v4-dogrulama-3` | doğrulama | %47,3 | %47,7 | %43,7 | %45,8 | 0 / 0 |
| Havuz | `v4-ayar-1` | ayar | %50,2 | %49,1 | %48,6 | %48,5 | 0 / 0 |
| Havuz | `v4-ayar-2` | ayar | %49,6 | %48,9 | %47,5 | %47,8 | 0 / 0 |
| Havuz | `v4-ayar-3` | ayar | %50,1 | %48,8 | %48,3 | %47,6 | 0 / 0 |
| Havuz | `v4-dogrulama-1` | doğrulama | %49,9 | %49,0 | %48,7 | %48,8 | 0 / 0 |
| Havuz | `v4-dogrulama-2` | doğrulama | %49,6 | %49,0 | %48,1 | %48,3 | 0 / 0 |
| Havuz | `v4-dogrulama-3` | doğrulama | %50,0 | %49,0 | %49,2 | %48,3 | 0 / 0 |
| `istanbul` | `istanbul` | senaryo | %49,7 | %48,9 | – | %48,3 | 0 / 0 |

Havuz satırlarının 10. sezon değeri lig kulüplerinindir (ham dosya `league.ratio`); `UZUN-KARIYER-TABLO.md` 10 sezon tablosundaki
"M/G" sütunu hafif kulüpleri de içerir (ör. `v4-ayar-1` %49,4).

### 4.2 Ayar öyküsü (yalnız ayar tohumu `v4-ayar-1`, 30 sezon)

Ayar tek katsayıyla yapıldı: `BALANCE.wage.slotWeight` (yeni sözleşme talebinin kulübün ücret yapısına çekilme payı). Açıklanmış
sözleşmeler ve başlangıç ücretleri değiştirilmedi; yalnız yeni sözleşme talebi kulübün ücret yapısına bağlandı. Ayar sırasında yalnız
`v4-ayar-1` tohumuna bakıldı.

| `slotWeight` | Dünya | 1–10 | 11–20 | 21–30 | Not |
|---|---|---|---|---|---|
| V3 (yok) | Altı ülke | %47,0 | %40,6 | %39,6 | 2. ve 3. on yıl alt sınırın altında |
| 0,5 | Altı ülke | %47,2 | %43,8 | %43,5 | 2. ve 3. on yıl %45'in altında |
| 0,75 | Altı ülke | %47,3 | %45,1 | %44,8 | 3. on yıl %45'in altında |
| **1 (donduruldu)** | Altı ülke | %47,6 | %45,7 | %46,9 | üç dönem de bant içinde |
| V3 (yok) | Tek ülke | %56,0 | %60,6 | %63,5 | – |
| 0,5 | Tek ülke | %53,8 | %56,5 | %59,9 | – |
| **1 (donduruldu)** | Tek ülke | %52,3 | %53,7 | %58,3 | – |

Sonra doğrulama tohumu `v4-dogrulama-1` (ayarda kullanılmadı) 30 sezon koşuldu: altı ülke %47,6 / %46,4 / %46,8; tek ülke
%52,5 / %54,2 / %57,9; havuz %49,0 / %49,3 / %50,8. Doğrulama tohumu ayar tohumuyla aynı sonuca vardı.

Dikkat: altı ülkede ayar tohumunun ikinci on yılı %45,7; alt sınırın yalnız 0,7 puan üstünde.

### 4.3 Bandın dışında kalan gruplar (U2)

Kullanıcı her kulübün aynı orana zorlanmasını istemedi; bu yüzden grup dağılımı tek değere çekilmedi. Aşağıdaki gruplar %45–70
bandının dışında (30 sezonluk koşular, `MAAS-AYRISTIRMA.md`):

| Dünya | Grup | Tohum | 1–10 | 11–20 | 21–30 |
|---|---|---|---|---|---|
| Tek ülke | 2. kademe | ayar | %66,5 | %70,0 | **%71,2** |
| Tek ülke | 2. kademe | doğrulama | %65,8 | %69,2 | **%72,3** |
| Tek ülke | en yoksul çeyrek (q4) | ayar | %68,9 | **%71,6** | **%72,8** |
| Tek ülke | en yoksul çeyrek (q4) | doğrulama | %67,3 | **%72,0** | **%72,1** |
| Tek ülke | 2. çeyrek (q2) | doğrulama | **%44,2** | %49,2 | %52,6 |
| Altı ülke | 2. çeyrek (q2) | ayar | **%44,5** | **%43,7** | **%43,6** |
| Altı ülke | 2. çeyrek (q2) | doğrulama | **%44,7** | **%44,4** | %45,2 |
| Altı ülke | 1. kademe | ayar | %46,7 | **%44,4** | %45,5 |
| Altı ülke | İngiltere | ayar | %46,7 | **%44,7** | %46,6 |
| Altı ülke | İspanya | ayar | %47,5 | **%44,5** | %45,0 |

Havuzlu dünyada bütün gruplar bandın içinde (en düşük q2 %46,0, en yüksek q4 %59,4). Hafif kıta kulüpleri: V3 %58,6 / %59,2 /
%63,3; V4 ayar tohumu %52,6 / %52,2 / %55,3, doğrulama tohumu %53,0 / %53,4 / %55,8.

Okuma: tek ülkede yoksul kulüpler ve 2. kademe gelirinin %70'inden fazlasını ücrete veriyor; altı ülkede orta-üst gelirli çeyrek
%44 dolayında kalıyor. Lig toplamı bandın içinde olsa da bu gruplar uç kalıyor.

### 4.4 Kasa, borç, iflas (U4)

| Ölçü | Sonuç (25 V4 koşusu) |
|---|---|
| İflas eşiğindeki kulüp (kasa < −0,5 × gelir) | Hiçbir koşuda, hiçbir sezon sonunda yok (V3'te de yok) |
| Eksi kasalı kulüp, bir sezon sonunda en çok | 2 (tek ülke, altı ülke ve havuzda birkaç koşuda) |
| Maaş/gelir > %90 lig kulübü, bir sezon sonunda en çok | 4 (havuz, `v4-dogrulama-1`, 20. sezon) |
| En yüksek mali baskı düzeyindeki (2) kulüp, en çok | 1 |
| Toplam borç | Çoğu sezonda 0; en yüksek 22,5 M€ (havuz, `v4-ayar-1`, bütün dünyada toplam) |
| Çöken lig | Yok; hiçbir ligde iflas eşiğinde kulüp yok. Ama tek bir sezonda lig toplamı %70'i aşan lig kesiti 6.750 kesitin 143'ünde var; en yüksek %80,7 (TUR-2: altı ülke `v4-ayar-1` 27. sezon, havuz `v4-dogrulama-1` 20. sezon). Uç değerler çoğunlukla Türkiye 2. liginde |

### 4.5 Sezon kesitleri (U5), ayar tohumu `v4-ayar-1`, 30 sezon

Hücreler "V3 → V4". Kayıt boyutu sezon sonunda, defter kapanmadan, sıkıştırılmamış kayıt metni (`saveSizeBytes`).

**Tek ülke**

| Ölçü (V3 → V4) | 1. | 5. | 10. | 15. | 20. | 25. | 30. |
|---|---|---|---|---|---|---|---|
| Lig maaş/gelir | %51,9 → %50,7 | %56,8 → %53,0 | %56,7 → %51,3 | %61,8 → %55,7 | %65,6 → %55,6 | %62,4 → %57,8 | %67,4 → %56,8 |
| Eksi kasalı kulüp | 0 → 0 | 0 → 0 | 0 → 1 | 1 → 0 | 2 → 0 | 1 → 1 | 2 → 1 |
| Maaş/gelir > %90 lig kulübü | 0 → 0 | 1 → 0 | 1 → 0 | 1 → 0 | 2 → 0 | 1 → 0 | 1 → 0 |
| Toplam kasa (Mr €) | 0,7 → 0,8 | 0,9 → 1,0 | 0,8 → 1,1 | 0,7 → 1,0 | 0,5 → 1,0 | 0,5 → 0,8 | 0,4 → 0,6 |
| Değer medyanı (M€) | 0,70 → 0,69 | 0,66 → 0,68 | 0,76 → 0,74 | 0,91 → 0,94 | 0,98 → 0,94 | 1,05 → 0,96 | 1,05 → 1,10 |
| En üst %1 değer (M€) | 28,0 → 27,0 | 29,0 → 32,5 | 40,5 → 37,0 | 42,0 → 33,0 | 33,0 → 32,0 | 31,5 → 35,5 | 32,0 → 36,5 |
| Satış bedeli / değer medyanı | 1,23 → 1,32 | 0,95 → 1,06 | 0,88 → 1,00 | 0,88 → 1,00 | 0,89 → 1,00 | 0,89 → 0,99 | 0,86 → 1,03 |
| Ort. CA | 98,0 → 97,4 | 96,8 → 96,8 | 97,4 → 97,2 | 98,9 → 99,0 | 99,9 → 100,5 | 100,3 → 100,7 | 101,2 → 102,1 |
| En iyi 100 CA | 127,0 → 126,7 | 130,9 → 131,1 | 133,1 → 132,2 | 133,5 → 132,1 | 132,9 → 131,9 | 132,6 → 134,1 | 133,6 → 136,1 |
| Ort. yaş | 28,3 → 28,2 | 26,9 → 26,8 | 26,0 → 26,2 | 25,9 → 25,9 | 26,1 → 26,6 | 26,0 → 26,4 | 26,2 → 26,3 |
| 30+ payı | %35,3 → %34,9 | %36,4 → %35,6 | %29,8 → %31,2 | %23,1 → %23,0 | %28,5 → %30,0 | %26,4 → %30,7 | %28,4 → %29,4 |
| U21 dakika payı | %1,5 → %1,7 | %5,4 → %6,0 | %4,7 → %7,2 | %6,4 → %7,5 | %9,3 → %5,3 | %7,2 → %7,9 | %7,3 → %5,4 |
| Altyapı dakika payı | %0,3 → %0,5 | %13,1 → %14,0 | %49,6 → %47,3 | %78,9 → %81,4 | %88,2 → %87,7 | %89,7 → %87,0 | %88,6 → %86,7 |
| Kayıt (MiB) | 2,19 → 2,26 | 2,59 → 2,63 | 2,48 → 2,56 | 2,41 → 2,48 | 2,49 → 2,52 | 2,45 → 2,51 | 2,45 → 2,51 |

**Altı ülke**

| Ölçü (V3 → V4) | 1. | 5. | 10. | 15. | 20. | 25. | 30. |
|---|---|---|---|---|---|---|---|
| Lig maaş/gelir | %48,0 → %47,8 | %48,7 → %48,3 | %43,1 → %45,9 | %40,3 → %45,2 | %41,4 → %47,6 | %40,4 → %47,3 | %38,2 → %46,5 |
| Eksi kasalı kulüp | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 0 | 0 → 1 | 0 → 0 | 0 → 0 |
| Maaş/gelir > %90 lig kulübü | 0 → 0 | 1 → 0 | 0 → 0 | 0 → 0 | 1 → 0 | 1 → 0 | 1 → 0 |
| Toplam kasa (Mr €) | 17,4 → 17,5 | 28,8 → 30,1 | 33,9 → 32,2 | 36,0 → 32,2 | 34,9 → 31,9 | 34,4 → 31,9 | 35,1 → 31,8 |
| Değer medyanı (M€) | 1,90 → 1,85 | 1,65 → 1,65 | 1,55 → 1,55 | 1,75 → 1,70 | 1,70 → 1,75 | 1,65 → 1,70 | 1,60 → 1,65 |
| En üst %1 değer (M€) | 64,0 → 64,0 | 57,0 → 56,0 | 47,5 → 44,5 | 39,5 → 37,0 | 35,5 → 34,0 | 34,0 → 35,0 | 33,5 → 34,5 |
| Satış bedeli / değer medyanı | 1,28 → 1,30 | 1,00 → 1,00 | 0,91 → 0,93 | 0,88 → 0,96 | 0,88 → 0,92 | 0,88 → 0,91 | 0,88 → 0,92 |
| Ort. CA | 109,0 → 108,8 | 108,3 → 108,3 | 107,2 → 107,2 | 106,9 → 106,6 | 107,6 → 107,6 | 107,2 → 107,3 | 106,9 → 106,8 |
| En iyi 100 CA | 154,5 → 154,4 | 156,3 → 156,7 | 156,4 → 155,8 | 154,1 → 153,5 | 151,8 → 151,7 | 151,3 → 151,2 | 150,6 → 151,2 |
| Ort. yaş | 27,3 → 27,3 | 27,0 → 27,0 | 26,4 → 26,4 | 25,6 → 25,6 | 26,4 → 26,2 | 26,4 → 26,3 | 26,2 → 26,2 |
| 30+ payı | %26,5 → %26,3 | %34,6 → %34,6 | %33,1 → %33,3 | %21,7 → %22,2 | %28,4 → %27,9 | %30,0 → %29,5 | %27,2 → %28,2 |
| U21 dakika payı | %2,4 → %2,7 | %4,7 → %4,8 | %7,0 → %7,4 | %8,2 → %7,9 | %6,8 → %7,7 | %8,0 → %7,3 | %7,7 → %7,5 |
| Altyapı dakika payı | %0,3 → %0,4 | %12,0 → %12,7 | %46,8 → %46,6 | %88,0 → %87,3 | %98,7 → %98,7 | %98,8 → %98,8 | %98,8 → %98,8 |
| Kayıt (MiB) | 10,69 → 10,86 | 13,67 → 13,94 | 14,23 → 14,64 | 14,45 → 14,80 | 15,22 → 15,47 | 15,36 → 15,56 | 15,13 → 15,54 |

**Altı ülke + kıta havuzu**

| Ölçü (V3 → V4) | 1. | 5. | 10. | 15. | 20. | 25. | 30. |
|---|---|---|---|---|---|---|---|
| Lig maaş/gelir | %48,1 → %47,9 | %51,3 → %49,9 | %48,6 → %48,5 | %46,3 → %48,3 | %49,3 → %51,5 | %49,1 → %49,9 | %49,3 → %51,3 |
| Eksi kasalı kulüp | 0 → 0 | 1 → 0 | 1 → 0 | 0 → 0 | 2 → 0 | 4 → 1 | 3 → 1 |
| Maaş/gelir > %90 lig kulübü | 0 → 0 | 1 → 0 | 1 → 1 | 1 → 1 | 3 → 2 | 2 → 2 | 1 → 0 |
| Toplam kasa (Mr €) | 22,3 → 22,4 | 34,9 → 36,8 | 37,4 → 41,3 | 42,3 → 44,9 | 39,5 → 45,7 | 39,3 → 46,4 | 37,6 → 47,7 |
| Değer medyanı (M€) | 2,75 → 2,75 | 2,45 → 2,40 | 2,35 → 2,20 | 2,45 → 2,40 | 2,55 → 2,55 | 2,70 → 2,60 | 2,70 → 2,65 |
| En üst %1 değer (M€) | 53,5 → 53,0 | 47,5 → 50,5 | 47,5 → 51,5 | 49,0 → 50,0 | 63,5 → 63,0 | 63,5 → 64,5 | 81,5 → 84,0 |
| Satış bedeli / değer medyanı | 1,26 → 1,29 | 0,99 → 0,94 | 0,88 → 0,91 | 0,89 → 0,92 | 0,88 → 0,91 | 0,88 → 0,91 | 0,88 → 0,91 |
| Ort. CA | 112,2 → 112,0 | 112,5 → 112,3 | 112,7 → 112,3 | 112,5 → 112,2 | 113,8 → 113,6 | 114,7 → 114,3 | 115,3 → 114,9 |
| En iyi 100 CA | 154,6 → 154,6 | 157,2 → 157,2 | 157,4 → 157,6 | 157,1 → 157,3 | 159,3 → 159,4 | 160,4 → 160,6 | 163,0 → 162,6 |
| Ort. yaş | 27,3 → 27,2 | 27,3 → 27,2 | 27,2 → 27,2 | 26,6 → 26,6 | 26,9 → 26,9 | 27,0 → 27,0 | 26,9 → 26,9 |
| 30+ payı | %26,6 → %26,4 | %33,8 → %33,4 | %37,7 → %38,0 | %28,5 → %29,4 | %31,5 → %31,5 | %33,1 → %33,5 | %31,7 → %32,3 |
| U21 dakika payı | %2,5 → %2,7 | %4,0 → %3,6 | %4,8 → %4,9 | %6,0 → %6,3 | %5,4 → %5,1 | %4,8 → %5,2 | %5,2 → %5,1 |
| Altyapı dakika payı | %0,5 → %0,6 | %9,6 → %9,6 | %33,0 → %31,4 | %60,7 → %60,6 | %69,0 → %68,8 | %68,3 → %69,6 | %68,0 → %68,5 |
| Hafif kulüp gücü (ort. CA) | 124,9 → 124,9 | 127,2 → 127,0 | 129,0 → 128,5 | 130,0 → 129,7 | 132,4 → 131,9 | 134,9 → 133,8 | 136,9 → 136,1 |
| Kayıt (MiB) | 13,84 → 14,05 | 18,52 → 18,95 | 19,12 → 19,58 | 19,10 → 19,51 | 19,59 → 19,98 | 19,73 → **20,12** | 19,63 → **20,08** |

Okuma:
- **Maaş.** V3'ün altı ülkedeki düşüşü (%48 → %38) V4'te yok; oran %45–48 arasında kalıyor. Tek ülkede V3'ün yükselişi
  (%67,4'e) V4'te %56,8'de duruyor. Havuzda iki sürüm yakın.
- **Gerçekleşen satış bedeli / değer.** V4'te medyan ilk sezondan sonra 0,91–1,06 arasında; V3'te 0,86–0,89'a iniyordu. V4'te
  satıcı ilk sezondan sonra değerin biraz altında ya da değerinde satıyor. Medyan yalnız bedelli transferlerden hesaplanır.
- **Kalite, yaş, değer.** Ortalama CA, en iyi 100 CA, yaş dağılımı ve değer medyanı iki sürümde birbirine çok yakın (fark ≤ 1 CA,
  ≤ 0,5 yaş). V4 bu büyüklükleri bozmadı; belirgin biçimde iyileştirdiği de söylenemez.
- **U21 ve altyapı dakikaları.** İki sürümde aynı düzeyde. "Altyapı dakika payı", dünyada altyapıdan çıkmış oyuncuların oynadığı
  dakikaların payıdır; kariyer başındaki oyuncular emekli oldukça %70–99'a çıkar. Sezon sonu U21 dakika payı %5–8.
- **Kasa.** Havuzda toplam kasa V4'te daha yüksek (30. sezonda 47,7 Mr € ↔ 37,6 Mr €); altı ülkede biraz düşük (31,8 ↔ 35,1).
- Doğrulama tohumu `v4-dogrulama-1` aynı tabloları verir (ham dosya `long-results/v4-*-v4-dogrulama-1-30.json`); sezon 30'da
  altı ülke lig oranı %45,7, havuz %51,2, tek ülke %60,5.

### 4.6 Hafif kulüpler ve kıta kupası (U5)

Yalnız havuzlu dünya, ayar tohumu `v4-ayar-1` (hafif kulüp takviye kaydı yalnız V4'te var; V3 ölçmüyordu):

| Sezon | Dışarıdan üretilen takviye (adet) | Dünya içinden takviye | Üretilen takviyenin ort. CA | Kadroya göre fark (CA) |
|---|---|---|---|---|
| 5 | 228 | 367 | 123,3 | −2,6 |
| 10 | 219 | 441 | 126,1 | −1,5 |
| 20 | 231 | 446 | 129,0 | −1,1 |
| 30 | 226 | 393 | 132,7 | −2,2 |

Hafif kulüpler her sezon yaklaşık 220–230 oyuncuyu dünya dışından, bedelsiz üretilmiş oyuncu olarak alıyor. Takviyeler kadronun biraz
altında kalıyor (kayma sınırı çalışıyor), ama hafif kulüp gücü 30 sezonda 124,9'dan 136,1'e çıkıyor (V3: 136,9). Takviyenin bedel
ve maaşı kayıtta var; ayrı ekran yok.

Kıta kupaları (üç kupa × 10 sezon = 30 final, her dönemde):

| Dönem | Altı lig ülkesinin kazandığı kupa V3 | V4 ayar | V4 doğrulama | Son 8'de hafif kulüp payı V3 | V4 ayar | V4 doğrulama |
|---|---|---|---|---|---|---|
| 1–10 | 12 / 30 | 11 / 30 | 11 / 30 | %63 | %62 | %65 |
| 11–20 | 8 / 30 | 9 / 30 | 7 / 30 | %73 | %73 | %79 |
| 21–30 | 2 / 30 | 5 / 30 | 8 / 30 | %79 | %79 | %79 |

Hafif kulüplerin kıta kupalarındaki ağırlığı iki sürümde de zamanla artıyor. V4 bunu değiştirmedi. Kullanıcı kulübünün kıta başarısı
bu koşularda ayrıca ölçülmedi (koşularda kullanıcı kulübü otomatik yönetiliyor).

### 4.7 Kayıt boyutu (U6)

Bütçe: testlerde 20 MiB (`20 × 1024 × 1024` = 20.971.520 bayt; `tests/balance/world.test.ts`, `tests/fixtures/gocV19.test.ts`).
Ölçü sıkıştırılmamış kayıt metnidir; dışa aktarılan dosya ayrıca gzip ile sıkıştırılır.

| Dünya | Tohum | 30. sezon sonu, defter kapanmadan | Koşu bitince (`finalSaveBytes`) | Koşu boyunca en büyük kesit | V3 (aynı ölçüler) |
|---|---|---|---|---|---|
| Havuz | `v4-ayar-1` (ayar) | **20,08 MiB** | 18,87 MiB (19,78 MB) | **20,12 MiB** (25. sezon) | 19,63 / 18,51 / 19,73 MiB |
| Havuz | `v4-dogrulama-1` (doğrulama) | **20,02 MiB** | 18,80 MiB (19,71 MB) | **20,08 MiB** (25. sezon) | – |
| Altı ülke | `v4-ayar-1` | 15,54 MiB | 14,64 MiB (15,35 MB) | 15,56 MiB | 15,13 / 14,33 / 15,36 MiB |
| Altı ülke | `v4-dogrulama-1` | 15,42 MiB | 14,49 MiB (15,19 MB) | 15,50 MiB | – |
| Tek ülke | `v4-ayar-1` | 2,51 MiB | 2,38 MiB (2,50 MB) | 2,63 MiB | 2,45 / 2,33 / 2,59 MiB |
| `istanbul` (10 sezon) | `istanbul` | 19,44 MiB (10. sezon) | 18,13 MiB | 19,44 MiB | 19,10 / 17,94 MiB |

İlk ölçümün sonucu (yukarıdaki tablo): koşu bittikten sonraki kayıt bütün dünyalarda bütçenin altında (havuz 18,87 MiB), ama
havuzlu dünyada sezon sonu kesiti 25. ve 30. sezonda 20 MiB'ı **aşıyordu** (en çok 20,12 MiB); doğrulama tohumunda da aynı. V3'te
en büyük kesit 19,73 MiB idi; V4'ün yeni alanları yaklaşık 0,4 MiB ekledi. Koşu günlüğündeki "19,8 MB" değeri `finalSaveBytes`'ın
10⁶ bayt cinsinden yazılışıdır.

**Düzeltme (kabul aşamasında).** Bütçe gevşetilmedi; kaydın yazım biçimi küçültüldü. Oyuncu kaydı artık alan adları olmadan, sabit
sıralı bir satır olarak yazılıyor (`save/save.ts`, `PLAYER_KEYS`, 49 alan; listede olmayan alan satırın sonundaki ek nesnede, eksik
alanı olan kayıt nesne olarak kalır). Okuma iki biçimi de kabul eder; durumun şekli ve `SCHEMA_VERSION` (19) değişmedi, açılan durum
yazılanla birebir aynıdır (`save.test.ts` "oyuncu kaydı kayıtta satır olarak yazılır"; `gocV19.test.ts` v18 örneğini açıp satır
biçimiyle yazıp aynı özete açıyor). Yalnız `tests/fixtures/saves/v19.json` yeniden üretildi (1.254.886 → 1.095.470 bayt).

Aynı koşu yeniden yapıldı (havuz, 30 sezon). Sezon satırları, kovulan menajerler, bütünlük sonucu ve hafta sayısı önceki koşuyla
birebir aynı; yalnız kayıt boyutu değişti:

| Sezon sonu kesiti | `v4-ayar-1` önce | `v4-ayar-1` sonra | `v4-dogrulama-1` önce | `v4-dogrulama-1` sonra |
|---|---|---|---|---|
| 1. sezon | 14,05 MiB | 9,62 MiB | 14,05 MiB | 9,62 MiB |
| 5. sezon | 18,95 MiB | 13,57 MiB | 18,79 MiB | 13,45 MiB |
| 10. sezon | 19,58 MiB | 14,31 MiB | 19,34 MiB | 14,13 MiB |
| 15. sezon | 19,51 MiB | 14,29 MiB | 19,36 MiB | 14,17 MiB |
| 20. sezon | 19,98 MiB | 14,70 MiB | 19,89 MiB | 14,63 MiB |
| 25. sezon | **20,12 MiB** | 14,86 MiB | **20,08 MiB** | 14,84 MiB |
| 30. sezon | **20,08 MiB** | 14,81 MiB | **20,02 MiB** | 14,78 MiB |
| Koşu bitince | 18,87 MiB | 13,61 MiB | 18,80 MiB | 13,56 MiB |

Bu bölümün başındaki tablo ile §3 ve §4.1–4.6 tablolarındaki "Kayıt" sütunları ilk ölçümdür (eski yazım biçimi); altı ülke ve tek
ülke dünyaları yeni biçimle 30 sezon yeniden koşulmadı. Denge testinin 10. sezon ölçümü yeni biçimle: tek ülke 1,74 MiB, altı ülke
9,85 MiB, havuz 13,08 MiB (önce 2,4 / 13,7 / 18,3 MiB).

Sonuç: **U6 tuttu**, ayar ve doğrulama tohumunda. Havuzlu dünyada en büyük kesit 14,86 MiB (15.582.217 bayt; doğrulama tohumu
14,84 MiB), 30. sezon kesiti 14,81 / 14,78 MiB; bütçe 20 MiB (20.971.520 bayt), pay yaklaşık %26.

### 4.8 Performans (U8)

Geliştirme makinesinde (Node, paylaşımlı makine; makinenin o anki yükü kayıtlı değil) en yavaş hafta:

| Dünya | 10 sezon koşuları (6 tohum), en yavaş hafta | 30 sezon ayar / doğrulama | Ortalama hafta (30 sezon, ayar) | V3 30 sezon |
|---|---|---|---|---|
| Tek ülke | 209–334 ms | 715 / 472 ms | 101 ms | 6.527 ms (tek aykırı ölçüm) |
| Altı ülke | 710–1.079 ms | 1.031 / 951 ms | 371 ms | 948 ms |
| Havuz | 995–1.793 ms | **2.077 / 2.235 ms** | 522 ms | 1.005 ms |
| `istanbul` | 999 ms | – | – | – |

Bu ilk ölçümde havuzlu dünyanın 30 sezonluk koşularında en yavaş hafta 2 saniyeyi aştı (V3'te 1,0 sn). Ortalama hafta 0,1–0,5 sn.

**Düzeltme (kabul aşamasında).** Simülasyon sonucunu değiştirmeyen hızlandırmalar yapıldı (ayrıntı `docs/V4-SONUC-RAPORU.md`,
"Hız ve kayıt boyutu düzeltmesi"). Havuz dünyasının 30 sezonluk koşusu yeniden ölçüldü:

| Koşu | Toplam süre önce → sonra | En yavaş hafta önce → sonra |
|---|---|---|
| Havuz, `v4-ayar-1`, 30 sezon | 817 sn → 398 sn | 2.077 ms → 738 ms |
| Havuz, `v4-dogrulama-1`, 30 sezon | 663 sn → 321 sn | 2.235 ms → 548 ms |

Durum özetleri beş sabit senaryoda ve 30 sezonluk koşunun bütün sezon satırlarında öncekiyle birebir aynı. Dikkat: kazancın büyük
kısmı test ortamına özgüdür (Vitest, içe aktarılan adların her okunuşunu bir erişimciden geçiriyor; sıcak döngülerde bu pahalıydı).
Üretim paketinde bu maliyet yoktur, oradaki kazanç daha küçüktür. Orta seviye Android'de ölçüm **yapılmadı**; CLAUDE.md'deki
"haftanın simülasyonu 2 sn altında" bütçesi için telefon sonucu yoktur.

### 4.9 Kayıt göçü (U7)

Kaynak: kabul ajanının raporu (tam metin koordinatörde). Yeni örnek kayıt `tests/fixtures/saves/v19.json` (1.254.886 bayt), katsayı
dondurulduktan sonra `WRITE_FIXTURE=1 npx vitest run tests/fixtures` ile üretildi. Var olan örnek dosyalara dokunulmadı.

- Yeni test `tests/fixtures/gocV19.test.ts`: 23 test, hepsi geçti. Her desteklenen eski örnek için v19'a göçmüş oyun, aynı dosyanın
  v18'e kadar göçmüş hâliyle karşılaştırılır: oyuncular kayıt kayıt aynı; kulüpler (eklenen `ident` hariç) aynı; alışkanlık, gizli
  özellik, sözleşme, anlaşma, geçmiş, istatistik, transfer geçmişi, taksit, madde, teklif, kullanıcı, arşiv ve haberler aynı. Yani
  eski kariyerdeki alışkanlık, transfer, kişilik ve sözleşmeler yeniden üretilmiyor. V4 alanları varsayılanla doluyor; paket kaynak
  kimlikleri nötr adlarla değişiyor; oyun ≥ 14 gün ve bir maç ilerliyor; kaydet → yükle durum özeti aynı; boyut 20 MiB altında.
  Canlı maç sayaçları 21'den 25'e sıfırla doldurulur.
- Örnekler: v2, v3–v12, v13, v14, v14-world (1.986 oyuncu), v15, v15-kariyer, v15-world, v16, v17, v18 (290 oyuncu): hepsi geçti.
- `tests/fixtures` klasörü: 11 dosya, 65 test geçti.

### 4.10 Kabul senaryosu `istanbul`

Altı ülke + havuz, kullanıcı kulübü 0, 10 sezon. Lig maaş/gelir 1–10: V3 %49,7, V4 %48,9 (10. sezon %48,3). İflas eşiğinde kulüp
yok. Ortalama CA 10. sezonda 112,7 → 112,9. Kayıt: koşu sonunda 18,13 MiB, 10. sezon kesitinde 19,44 MiB (V3 17,94 / 19,10 MiB).
En yavaş hafta 999 ms. Bütünlük sorunu yok.

### 4.11 Son denge koşusu

109 ölçütün eşikleri değiştirilmedi. Koşular sırayla:

| Koşu | Sonuç | Dışarıda kalan |
|---|---|---|
| İlk V4 koşusu (paylaşımlı makine) | 98 / 109 | 11 zamanlama ölçütü |
| Sessiz makine, hızlandırmadan önce | 101 / 109 | 8 zamanlama ölçütü (ör. tam mod en yavaş hafta 1.135 ms, sınır 900; havuz sezon devri 999 ms, sınır 750) |
| Hızlandırmadan sonra, ajanın üç koşusu | 108, 107, 109 / 109 | Hızlı mod en yavaş hafta 375 ve 397 ms (sınır 330); ikinci koşuda ayrıca havuz sezon devri 763 ms (sınır 750) |
| Koordinatörün doğrulama koşusu | 108 / 109 | Hızlı mod en yavaş hafta 365 ms (sınır 330) |
| Transfer son günlerindeki pazar taraması kısaltıldıktan sonra, iki koşu | 109, 108 / 109 | İkinci koşuda hızlı mod en yavaş hafta 372 ms (sınır 330) |

109 / 109 biten son koşunun zamanlama ölçümleri (ms; parantezde sınır): tek ülke en yavaş hafta 207 (330), ortalama 38,5 (82,5); hızlı mod en yavaş
hafta 311 (330), sezon devri 272 (750), ortalama 106 (165); tam mod en yavaş 625 (900), ortalama 209 (330); havuz en yavaş 317
(450), sezon devri 494 (750), ortalama 160 (330); bot yurt dışında en yavaş 301 ve 379 (900). Davranış ölçütleri bütün koşularda
aralıkta. Bu makinede aynı kod koşudan koşuya yaklaşık ±%20 oynuyor ve V3'ün kendisi bugün aynı makinede 4 zamanlama ölçütünden
kalıyor. Sekiz ölçütten yedisi güvenle düzeldi; "hızlı mod en yavaş hafta" düzelmedi: hızlandırmadan sonraki altı koşunun dördünde
dışarıda (365–397 ms), ikisinde içeride (294 ve 311 ms). Bu ölçütü belirleyen hafta koşunun ilk lig maç haftasıdır (ilk sezon,
ağustos ortası; maç motoru ilk kez çalışıyor). V3 bugün aynı makinede 344 ms. Eşik gevşetilmedi.

## 5. Değerlendirme

| No | Ölçüt | Sonuç | Sayı |
|---|---|---|---|
| U1 | Lig maaş/gelir %45–70, üç dönem, her dünya | **tuttu** | En düşük: altı ülke 11–20 %45,7 (ayar tohumu), en yüksek: tek ülke 21–30 %58,3. Her 10 sezonluk tohumda 1–10 dönemi %47,5–54,4 |
| U2 | Kulüpleri aynı orana zorlamama, dağılım raporu | **tuttu** | Dağılım raporlandı; bandın dışında kalan gruplar §4.3'te açıkça yazılı (tek ülke 2. kademe ve en yoksul çeyrek %71–73; altı ülke q2 %43,6–44,7) |
| U3 | 109 denge ölçütü gevşetilmeden yeşil | **kısmen** | Eşikler değişmedi; 98 davranış ölçütü her koşuda aralıkta. Son iki koşu 109 / 109 ve 108 / 109: "hızlı mod en yavaş hafta" altı koşunun dördünde dışarıda (§4.11) |
| U4 | İflas, eksi kasa, > %90 kulüp, çöken lig | **tuttu** | 25 koşuda iflas eşiğinde kulüp 0; eksi kasa en çok 2, > %90 en çok 4 kulüp; çöken lig yok |
| U5 | Diğer büyüklükler raporlanır | **kısmen** | Kasa, borç, değer medyanı ve en üst %1, satış/değer, CA, yaş, U21 ve altyapı dakikası, hafif kulüp gücü ve takviyesi, kıta kupası raporlandı. Kullanıcı kulübünün kıta başarısı ölçülmedi |
| U6 | Kayıt 30. sezonda 20 MiB altında | **tuttu** (düzeltmeden sonra) | İlk ölçümde havuzun 30. sezon kesiti 20,08 MiB, 25. sezon 20,12 MiB idi (üstünde). Oyuncu kaydının yazım biçimi küçültüldükten sonra havuz: 30. sezon 14,81 MiB, en büyük kesit 14,86 MiB. Altı ülke 15,54 ve tek ülke 2,51 MiB eski biçimle ölçüldü (zaten altında) |
| U7 | Kayıt göçü | **tuttu** | `gocV19.test.ts` 23 / 23; `tests/fixtures` 65 / 65; v2–v18 ve üç dünya / kariyer örneği |
| U8 | En yavaş hafta raporlanır; Android'de 2 sn | **kısmen** | Raporlandı; havuzda 30 sezonda en yavaş hafta ilk ölçümde 2,08–2,24 sn, hızlandırmadan sonra 0,74 / 0,55 sn (geliştirme makinesi). Android'de ölçülmedi |
| U9 | U1, U4, U6 doğrulama tohumlarında da | **tuttu** | U1 ve U4 doğrulama tohumlarında da tuttu (altı ülke 30 sezon %47,6 / %46,4 / %46,8). U6 doğrulama tohumunda ilk ölçümde aynı biçimde tutmuyordu (20,02–20,08 MiB); düzeltmeden sonra 14,78–14,84 MiB |
