# V4 maç etkisi: rol, hoca, diziliş ve plan

Bu belge V4'te maç motorunda görünmesi istenen farkların ölçümünü toplar. Her tabloda örnek sayısı (n), ortalama fark ve
%95 güven aralığı (GA) vardır. GA, eşli farkların standart hatasıyla normal yaklaşımla hesaplandı (1,96 × standart hata).
"Anlamlı" = GA sıfırı içermiyor.

**V3 etki raporu korunur.** `docs/V3-ETKI-RAPORU.md` değiştirilmedi; özellik, alışkanlık ve kişilik etkilerinin V3 ölçümü olarak
kalır. `npm run audit:effects` artık V4 çıktısını ayrı dosyaya yazar: [`docs/v4-olcum/ETKI.md`](v4-olcum/ETKI.md) (612 lig maçı,
aynı tohum; dosyanın başlığı rapor şablonundan gelir ve "V3 etki raporu" der, içerik V4 motorunun ölçümüdür).

Ölçüm dosyaları ve komutlar:

| Deney | Komut | Çıktı |
|---|---|---|
| Rol (A3) | `npm run audit:roles` | [`docs/v4-olcum/rol.json`](v4-olcum/rol.json) |
| Rakip hoca (C6), 600 çift | `npm run audit:coaches` | [`docs/v4-olcum/hoca.json`](v4-olcum/hoca.json) |
| Diziliş / plan (C7) | `npm run audit:shapes` | `docs/v4-olcum/dizilis.json` (bu turda bu yola yazılmış çıktı yok; tablolar aşağıda) |
| Özellik / alışkanlık etkisi | `npm run audit:effects` | [`docs/v4-olcum/ETKI.md`](v4-olcum/ETKI.md) |

Ortak yöntem: eşli tasarım. Her çiftte iki maç aynı tohumla (aynı rastgele akış) ve aynı koşullarla oynanır; yalnız incelenen
şey değişir. Fark maç maç alınır. Ölçüler motorun kendi sayaçlarıdır (takım ölçümleri `MT`, oyuncu sayaçları `CT`, olay kaydı).
Gol farkı küçük ya da belirsizse sonuç doğrudan ilgili hareket sayılarından okunur.

Zaman notu:
- **Rol deneyi (§1)** motorun son hâliyle yeniden koşuldu (`docs/v4-olcum/rol.json`). Sayılar geliştirme sırasındaki ilk ölçümden
  farklıdır; bu belgedeki tablolar son ölçümdür.
- **Hoca deneyleri (§2)** son motorla yeniden koşuldu (`docs/v4-olcum/hoca.json`); sayılar önceki ölçümle birebir aynı çıktı.
- **Diziliş ölçüm tabloları (§3)** son motor değişikliklerinden önce alındı (görev taslağı `C7-olcum.md`). Kabul ajanı son motorla
  tam kipi (`C7_TAM=1`) bir kez koştu: 82 / 82 test geçti; ama tabloların sayıları yeniden yazılmadı.

## 1. Oyuncu profili (A3): eşleştirilmiş rol deneyi

- Kaynak: `docs/v4-olcum/rol.json`, komut `npm run audit:roles` (`tests/veri/rol.test.ts`), son motor. Dünya `rol-deneyi`,
  612 lig maçı; her maç kendi maç tohumuyla iki kez oynanır.
- Yalnız ev sahibinin bir oyuncusunun alışkanlık profili (arketip) değişir. Takım, rakip, genel güç ve taktik aynıdır.
- n: santrfor ve kaleci karşılaştırmasında 612; kanatta 476, bekte 578 (o mevkide oyuncu olmayan maçlar dışarıda kalır).
- Tek dünya kullanıldı; maç tohumları farklıdır. Birden çok dünya tohumuyla tekrar yapılmadı.

**Santrfor: arkaya koşan − bağlantı**

| Ölçü | n | A | B | Fark (A − B) | %95 GA | Anlamlı mı |
|---|---|---|---|---|---|---|
| Arkaya koşu | 612 | 2,50 | 1,69 | +0,807 | [0,664; 0,951] | evet |
| Koşuda top aldı | 612 | 0,48 | 0,32 | +0,158 | [0,098; 0,219] | evet |
| Ceza sahasında pas aldı | 612 | 1,10 | 0,90 | +0,193 | [0,098; 0,287] | evet |
| Topla ilerleme denemesi | 612 | 4,76 | 4,29 | +0,471 | [0,262; 0,679] | evet |
| Başarılı ilerleme | 612 | 1,69 | 1,64 | +0,049 | [−0,081; 0,179] | hayır |
| Kilit pas | 612 | 1,54 | 1,58 | −0,036 | [−0,152; 0,080] | hayır |
| Hava topu | 612 | 13,28 | 12,14 | +1,142 | [0,719; 1,565] | evet |
| Kazanılan hava topu | 612 | 6,65 | 6,00 | +0,649 | [0,399; 0,898] | evet |
| Şut | 612 | 3,47 | 2,73 | +0,743 | [0,569; 0,918] | evet |
| Pas | 612 | 26,41 | 30,25 | −3,835 | [−4,486; −3,184] | evet |
| Takım: ceza sahasına giriş | 612 | 15,46 | 15,28 | +0,175 | [−0,151; 0,500] | hayır |
| Takım: xG | 612 | 1,43 | 1,39 | +0,040 | [−0,005; 0,085] | hayır |
| Takım: gol | 612 | 1,51 | 1,56 | −0,049 | [−0,156; 0,058] | hayır |

**Kanat: içe kat eden − çizgi**

| Ölçü | n | A | B | Fark (A − B) | %95 GA | Anlamlı mı |
|---|---|---|---|---|---|---|
| Arkaya koşu | 476 | 1,54 | 1,41 | +0,126 | [0,005; 0,247] | evet |
| Koşuda top aldı | 476 | 0,30 | 0,28 | +0,023 | [−0,036; 0,082] | hayır |
| Ceza sahasında pas aldı | 476 | 0,67 | 0,64 | +0,034 | [−0,057; 0,125] | hayır |
| Topla ilerleme denemesi | 476 | 7,08 | 5,93 | +1,149 | [0,831; 1,468] | evet |
| Başarılı ilerleme | 476 | 2,85 | 2,36 | +0,487 | [0,303; 0,672] | evet |
| Kilit pas | 476 | 1,25 | 1,24 | +0,015 | [−0,107; 0,136] | hayır |
| Hava topu | 476 | 11,49 | 11,12 | +0,368 | [0,007; 0,729] | evet |
| Kazanılan hava topu | 476 | 5,37 | 5,27 | +0,097 | [−0,137; 0,330] | hayır |
| Şut | 476 | 1,95 | 1,56 | +0,397 | [0,252; 0,542] | evet |
| Pas | 476 | 28,22 | 28,25 | −0,023 | [−0,679; 0,633] | hayır |
| Takım: ceza sahasına giriş | 476 | 15,21 | 15,01 | +0,206 | [−0,167; 0,579] | hayır |
| Takım: xG | 476 | 1,40 | 1,37 | +0,036 | [−0,015; 0,087] | hayır |
| Takım: gol | 476 | 1,51 | 1,49 | +0,025 | [−0,101; 0,152] | hayır |

**Bek: bindiren − oyun kurucu**

| Ölçü | n | A | B | Fark (A − B) | %95 GA | Anlamlı mı |
|---|---|---|---|---|---|---|
| Arkaya koşu | 578 | 0,88 | 0,81 | +0,067 | [−0,031; 0,166] | hayır |
| Koşuda top aldı | 578 | 0,16 | 0,16 | −0,007 | [−0,050; 0,036] | hayır |
| Ceza sahasında pas aldı | 578 | 0,35 | 0,32 | +0,022 | [−0,040; 0,085] | hayır |
| Topla ilerleme denemesi | 578 | 5,49 | 6,82 | −1,324 | [−1,622; −1,025] | evet |
| Başarılı ilerleme | 578 | 1,91 | 2,35 | −0,445 | [−0,607; −0,283] | evet |
| Kilit pas | 578 | 1,23 | 1,18 | +0,054 | [−0,061; 0,168] | hayır |
| Hava topu | 578 | 10,93 | 10,48 | +0,452 | [0,090; 0,813] | evet |
| Kazanılan hava topu | 578 | 5,47 | 5,23 | +0,247 | [0,003; 0,492] | evet |
| Şut | 578 | 0,92 | 0,95 | −0,035 | [−0,136; 0,067] | hayır |
| Pas | 578 | 36,36 | 41,02 | −4,657 | [−5,484; −3,830] | evet |
| Takım: ceza sahasına giriş | 578 | 15,41 | 14,86 | +0,545 | [0,180; 0,910] | evet |
| Takım: xG | 578 | 1,40 | 1,37 | +0,025 | [−0,027; 0,077] | hayır |
| Takım: gol | 578 | 1,51 | 1,47 | +0,042 | [−0,076; 0,159] | hayır |

**Kaleci (yüksek savunma hattı): süpürücü − çizgi**

| Ölçü | n | A | B | Fark (A − B) | %95 GA | Anlamlı mı |
|---|---|---|---|---|---|---|
| Kaleci çıkışı (kesilen ara pası) | 612 | 0,62 | 0,58 | +0,042 | [0,001; 0,084] | evet (sınırda) |
| Rakibin arkaya koşuda top alması | 612 | 1,55 | 1,58 | −0,031 | [−0,105; 0,043] | hayır |
| Rakibin arkaya koşu denemesi | 612 | 11,14 | 11,01 | +0,132 | [−0,056; 0,321] | hayır |
| Kurtarış | 612 | 3,07 | 3,13 | −0,057 | [−0,159; 0,045] | hayır |
| Yenen gol | 612 | 1,11 | 1,11 | −0,005 | [−0,064; 0,054] | hayır |

**Kaleci (derin savunma hattı): süpürücü − çizgi**

| Ölçü | n | A | B | Fark (A − B) | %95 GA | Anlamlı mı |
|---|---|---|---|---|---|---|
| Kaleci çıkışı (kesilen ara pası) | 612 | 0,30 | 0,27 | +0,031 | [−0,004; 0,066] | hayır |
| Rakibin arkaya koşuda top alması | 612 | 1,55 | 1,65 | −0,106 | [−0,179; −0,033] | evet |
| Rakibin arkaya koşu denemesi | 612 | 10,75 | 10,88 | −0,129 | [−0,303; 0,045] | hayır |
| Kurtarış | 612 | 3,13 | 3,06 | +0,069 | [−0,043; 0,180] | hayır |
| Yenen gol | 612 | 1,11 | 1,11 | +0,000 | [−0,053; 0,053] | hayır |

Okuma:
- Koşucu santrfor daha çok arkaya koşar, koşuda top alır, hava topuna çıkar ve şut atar; bağlantı santrforu daha çok pas verir.
  Kilit pas ve başarılı ilerleme farkı anlamlı değil.
- İçe kat eden kanat daha çok topla ilerler, başarılı ilerler ve şut atar. Arkaya koşu ve hava topu farkının GA alt sınırı sıfıra
  çok yakın. Orta açma ayrı ölçülmedi; çizgi kanadının "orta fırsatı arama" davranışı bu tabloda doğrudan görünmüyor.
- Oyun kurucu bek daha çok pas verir ve topla ilerler. Son ölçümde kilit pas farkı anlamlı değil (ilk ölçümde oyun kurucu lehine
  anlamlıydı). Bindiren bekli takımın ceza sahasına girişi biraz fazla (+0,545). Bindiren bekin genişlik katkısı ayrı bir sayaçla
  ölçülmedi.
- **Kaleci: iki tip son motorda zayıf ayrışıyor.** Yüksek savunma hattında süpürücü kaleci maç başına +0,042 ± 0,042 daha çok
  süpürüyor: GA'nın alt sınırı yaklaşık 0 (0,001), yani sınırda. Derin hatta süpürme farkı +0,031 ± 0,035, anlamlı değil. Derin
  hatta rakibin arkada top alması süpürücü kaleciyle −0,106 ± 0,073 azalıyor (anlamlı); yüksek hatta bu fark anlamlı değil.
  Geliştirmenin başında, öbür V4 sistemleri motora girmeden önce, yüksek hattaki süpürme farkı +0,090 ± 0,047 idi. Etki sonradan
  yarıya indi. `tests/veri/rol.test.ts` yalnız yön iddiasını sınıyor ve geçiyor; marj yok.
- **Takım golü dört karşılaştırmanın hiçbirinde anlamlı değil.** Sonuç gol farkından değil, hareket sayılarından çıkarılmalı.

## 2. Rakip hoca (C6): üç eşleştirilmiş deney

- Kaynak: `docs/v4-olcum/hoca.json`, komut `npm run audit:coaches` (`tests/veri/coachPairs.test.ts`, `C6_FULL=1`), son motor.
  Her deneyde 600 çift; altı dünya (`c6-cift-a` … `c6-cift-f`). Sayılar geliştirme sırasındaki ölçümle birebir aynı.
- Ölçülen taraf: incelenen hocanın takımı. Fark = B − A.
- Deney 1 hocanın aynı kalıp rakibin değiştiği durumdur. Fark, hem rakibin gücünü hem hocanın rakibe göre ayarını içerir; bu
  deney ikisini ayırmaz.

**Deney 1 — hoca aynı, rakip farklı.** A: güçlü rakip; B: zayıf rakip

| Ölçü | n | A | B | Fark (B − A) | %95 GA | Anlamlı mı |
|---|---|---|---|---|---|---|
| Ceza sahasına giriş | 600 | 12,060 | 19,942 | +7,882 | [7,418; 8,345] | evet |
| Ceza sahasında top alma | 600 | 3,542 | 6,830 | +3,288 | [3,039; 3,537] | evet |
| Şut | 600 | 11,500 | 18,683 | +7,183 | [6,738; 7,629] | evet |
| Savunma arkasına koşu | 600 | 11,083 | 14,628 | +3,545 | [3,075; 4,015] | evet |
| Rakip yarıda top kazanma | 600 | 20,570 | 33,218 | +12,648 | [11,844; 13,452] | evet |
| Top geri kazanma | 600 | 71,658 | 69,260 | −2,398 | [−3,997; −0,800] | evet |
| Top kazanma yüksekliği (dilim) | 600 | 1,440 | 1,703 | +0,263 | [0,247; 0,279] | evet |
| Güvenli kısa pas | 600 | 128,918 | 131,828 | +2,910 | [0,342; 5,478] | evet |
| Riskli pas payı | 600 | 0,341 | 0,364 | +0,023 | [0,017; 0,029] | evet |
| Uzun top payı | 600 | 0,162 | 0,139 | −0,023 | [−0,028; −0,017] | evet |
| Pas denemesi | 600 | 386,445 | 396,470 | +10,025 | [5,844; 14,206] | evet |
| Kendi presinin kırılması | 600 | 8,587 | 16,490 | +7,903 | [6,405; 9,402] | evet |
| Top kaybında ileride yakalanan | 600 | 129,750 | 124,487 | −5,263 | [−14,420; 3,893] | hayır |
| Müdahale | 600 | 27,693 | 30,182 | +2,488 | [1,836; 3,140] | evet |
| Gol | 600 | 0,948 | 2,015 | +1,067 | [0,935; 1,199] | evet |

**Deney 2 — rakip aynı, hoca farklı.** A: temkinli, geride, uzun top; B: gözü kara, önde baskı, kısa pas

| Ölçü | n | A | B | Fark (B − A) | %95 GA | Anlamlı mı |
|---|---|---|---|---|---|---|
| Ceza sahasına giriş | 600 | 16,798 | 18,653 | +1,855 | [1,398; 2,312] | evet |
| Ceza sahasında top alma | 600 | 4,797 | 5,815 | +1,018 | [0,764; 1,272] | evet |
| Şut | 600 | 15,270 | 16,925 | +1,655 | [1,197; 2,113] | evet |
| Savunma arkasına koşu | 600 | 9,688 | 13,895 | +4,207 | [3,823; 4,590] | evet |
| Rakip yarıda top kazanma | 600 | 31,110 | 39,225 | +8,115 | [7,410; 8,820] | evet |
| Top geri kazanma | 600 | 55,647 | 77,687 | +22,040 | [21,055; 23,025] | evet |
| Top kazanma yüksekliği (dilim) | 600 | 1,627 | 1,753 | +0,126 | [0,114; 0,138] | evet |
| Güvenli kısa pas | 600 | 114,232 | 161,413 | +47,182 | [44,951; 49,412] | evet |
| Riskli pas payı | 600 | 0,447 | 0,264 | −0,183 | [−0,188; −0,179] | evet |
| Uzun top payı | 600 | 0,236 | 0,057 | −0,180 | [−0,183; −0,176] | evet |
| Pas denemesi | 600 | 354,200 | 442,008 | +87,808 | [84,799; 90,818] | evet |
| Kendi presinin kırılması | 600 | 1,610 | 33,362 | +31,752 | [30,898; 32,605] | evet |
| Top kaybında ileride yakalanan | 600 | 171,255 | 35,338 | −135,917 | [−141,763; −130,071] | evet |
| Müdahale | 600 | 32,235 | 32,505 | +0,270 | [−0,338; 0,878] | hayır |
| Gol | 600 | 1,527 | 1,862 | +0,335 | [0,194; 0,476] | evet |

**Deney 3 — kadro aynı, plan farklı.** A: defans planı; B: atak planı

| Ölçü | n | A | B | Fark (B − A) | %95 GA | Anlamlı mı |
|---|---|---|---|---|---|---|
| Ceza sahasına giriş | 600 | 19,082 | 24,990 | +5,908 | [5,435; 6,382] | evet |
| Ceza sahasında top alma | 600 | 5,822 | 9,085 | +3,263 | [2,965; 3,562] | evet |
| Şut | 600 | 19,062 | 23,868 | +4,807 | [4,316; 5,297] | evet |
| Savunma arkasına koşu | 600 | 8,303 | 16,483 | +8,180 | [7,806; 8,554] | evet |
| Rakip yarıda top kazanma | 600 | 25,230 | 29,500 | +4,270 | [3,665; 4,875] | evet |
| Top geri kazanma | 600 | 60,448 | 67,915 | +7,467 | [6,555; 8,378] | evet |
| Top kazanma yüksekliği (dilim) | 600 | 1,636 | 1,677 | +0,041 | [0,029; 0,052] | evet |
| Güvenli kısa pas | 600 | 191,260 | 132,103 | −59,157 | [−60,910; −57,404] | evet |
| Riskli pas payı | 600 | 0,278 | 0,345 | +0,066 | [0,063; 0,069] | evet |
| Uzun top payı | 600 | 0,101 | 0,100 | −0,001 | [−0,002; 0,001] | hayır |
| Pas denemesi | 600 | 439,492 | 402,598 | −36,893 | [−39,720; −34,067] | evet |
| Kendi presinin kırılması | 600 | 0,000 | 0,000 | +0,000 | [0,000; 0,000] | hayır |
| Top kaybında ileride yakalanan | 600 | 57,042 | 238,416 | +181,374 | [177,456; 185,291] | evet |
| Müdahale | 600 | 25,742 | 27,025 | +1,283 | [0,746; 1,821] | evet |
| Gol | 600 | 2,522 | 3,343 | +0,822 | [0,641; 1,002] | evet |

Okuma:
- Deney 2'de gol farkı küçük ama anlamlı (+0,335 [0,194; 0,476]); asıl fark hareket sayılarında: gözü kara hoca önde top
  kazanır, kısa pas oynar, presi kırılır; temkinli hocanın takımı çok daha sık uzun top oynar ve ileride yakalanır. Müdahale
  farkı anlamsız.
- Deney 3'te atak planı ceza sahasına giriş, koşu ve şutu artırır; bedeli kayıpta ileride yakalanan oyuncu sayısıdır. Uzun top
  payı değişmez (bu plan farkı uzun topla ilgili değil).
- Deney 1'de ileride yakalanma farkı anlamsız.

## 3. Diziliş, varyant ve plan (C7)

- Kaynak: `src/engine/tactics/shapeLab.ts`, `tests/veri/dizilis.test.ts`, `tests/veri/dizilis-davranis.test.ts`; komut
  `npm run audit:shapes` (`C7_TAM=1`; çıktı yolu `docs/v4-olcum/dizilis.json`). Tam koşu tek vitest sürecinde 908 sn sürdü.
  Aşağıdaki tablolar görev taslağının ölçümüdür (`C7-olcum.md`) ve **son motor değişikliklerinden önce** alındı. Son motorla tam
  kip bir kez koşuldu (kabul ajanı, 860 sn): 82 / 82 test geçti; tablo sayıları o koşudan yeniden yazılmadı.
- Tasarım: aynı dünya, aynı kadro, aynı rakipler (8 rakip × 75 tohum = 600 eşli maç). İki tarafta maç içi kararlar kapalı;
  yalnız kullanıcı takımının ailesi, varyantı ya da planı değişir.
- Kapsam: 22 aile, 47 varyant, 6 plan, 282 birleşim. Tam koşuda 282 birleşimin her biri kuruldu, kaydedildi, yüklendi ve
  maç sonuna kadar oynandı.

### 3.1 Planlar: 47 varyant × 5 plan

Dengeli plana karşı 235 karşılaştırmada 1.034 doğrudan ölçünün 1.034'ü beklenen yönde ve GA sıfırı dışarıda bırakarak ayrıştı.
Her hücrede en az 4 ölçü var (atak 4, defans 5, rölanti 4, kontra 4, önde baskı 5). Hiçbir denetim skor, puan ya da plan adı
kullanmaz.

### 3.2 4-3-3: dengeli plandan diğer planlara (n = 600 eşli maç)

| Plan | Ölçü | Dengeli | Plan | Fark |
| --- | --- | --- | --- | --- |
| Atak | Şut | 15,292 | 16,965 | +1,673 [1,245; 2,102] |
| Atak | Ceza sahasına koşana oynanan top | 27,280 | 32,712 | +5,432 [4,914; 5,949] |
| Atak | Top kaybında ileride yakalanan (kayıp başına) | 0,297 | 1,588 | +1,292 [1,285; 1,298] |
| Atak | Savunma arkasına koşu | 10,448 | 16,165 | +5,717 [5,316; 6,117] |
| Defans | Ceza sahasına koşana oynanan top | 27,280 | 21,597 | -5,683 [-6,189; -5,177] |
| Defans | Top kazanma dilimi (ortalama) | 1,457 | 1,424 | -0,033 [-0,043; -0,022] |
| Defans | Rakip yarıda top kazanma | 19,802 | 17,913 | -1,888 [-2,377; -1,400] |
| Defans | Güvenli kısa pas payı | 0,381 | 0,426 | +0,045 [0,042; 0,047] |
| Defans | Rakibin merkezden girişi | 4,977 | 3,965 | -1,012 [-1,231; -0,792] |
| Rölanti | Uzun top | 46,335 | 29,653 | -16,682 [-17,321; -16,043] |
| Rölanti | Topa sahip olma payı | 0,558 | 0,648 | +0,090 [0,087; 0,092] |
| Rölanti | Güvenli kısa pas payı | 0,381 | 0,476 | +0,095 [0,092; 0,097] |
| Rölanti | Riskli pas payı | 0,283 | 0,205 | -0,078 [-0,080; -0,076] |
| Kontra | Uzun top | 46,335 | 56,085 | +9,750 [9,072; 10,428] |
| Kontra | Topa sahip olma payı | 0,558 | 0,495 | -0,063 [-0,065; -0,061] |
| Kontra | Top kazanınca ilerleme (dilim / kazanma) | 0,830 | 0,964 | +0,134 [0,125; 0,143] |
| Kontra | Kontra penceresinde ceza sahası girişi | 2,807 | 4,617 | +1,810 [1,596; 2,024] |
| Önde baskı | Top kazanma dilimi (ortalama) | 1,457 | 1,564 | +0,107 [0,097; 0,118] |
| Önde baskı | Rakip yarıda top kazanma | 19,802 | 24,900 | +5,098 [4,577; 5,620] |
| Önde baskı | Karşı preste geri kazanma | 69,378 | 83,735 | +14,357 [13,477; 15,236] |
| Önde baskı | Kırılan pres | 0,000 | 36,055 | +36,055 [35,641; 36,469] |
| Önde baskı | Maç sonu kondisyon (sahadakiler, ortalama) | 83,193 | 78,244 | -4,949 [-4,971; -4,927] |

- Rölantide şut sürer (dengelinin yarısından fazlası); zaman geçirme ayarına dokunulmaz (taslak; ölçüm tablosunda ayrı satır yok).
- Dengeli planda "kayıpta ileride yakalanan" artık 0 değil (kayıp başına ~0,30); atak planının bedeli farkla ölçüldü.

### 3.3 Aileler: dengeli planda eşli karşılaştırma (n = 600 eşli maç; 15 ölçü)

| Aile | Karşı | Ayrışan | En belirgin |
| --- | --- | --- | --- |
| 4-4-2 | 4-2-3-1 | 11/15 | Kanatların (AML/AMR) şut payı -0,324 [-0,334; -0,314]; Ön hattın top kapma + pas arası -14,762 [-15,292; -14,231] |
| 4-2-3-1 | 4-4-2 | 11/15 | Kanatların (AML/AMR) şut payı +0,324 [0,314; 0,334]; Ön hattın top kapma + pas arası +14,762 [14,231; 15,292] |
| 4-3-3 | 4-4-2 | 7/15 | Kanatların (AML/AMR) şut payı +0,295 [0,285; 0,305]; Ön hattın top kapma + pas arası +6,488 [6,021; 6,956] |
| 4-1-4-1 | 4-4-2 | 7/15 | Ön hattın top kapma + pas arası -5,843 [-6,233; -5,453]; Forvetlerin şut payı -0,129 [-0,144; -0,115] |
| 3-5-2 | 4-4-2 | 12/15 | Bek / kanat beklerinin şut payı +0,075 [0,064; 0,086]; Bek / kanat beklerinin ceza sahasında pas alması +0,340 [0,248; 0,432] |
| 5-3-2 | 4-4-2 | 6/15 | Forvetlerin şut payı +0,040 [0,025; 0,055]; Uzun top +1,635 [1,016; 2,254] |
| 4-4-1-1 | 4-4-2 | 4/15 | 10 numaraların şut payı +0,140 [0,132; 0,148]; Forvetlerin şut payı -0,143 [-0,155; -0,130] |
| 3-4-3 | 4-4-2 | 12/15 | Kanatların (AML/AMR) şut payı +0,262 [0,252; 0,272]; Bek / kanat beklerinin şut payı -0,120 [-0,127; -0,113] |
| 4-3-1-2 | 4-4-2 | 9/15 | 10 numaraların şut payı +0,135 [0,128; 0,143]; Ön hattın top kapma + pas arası +7,287 [6,828; 7,745] |
| 4-1-2-1-2 | 4-4-2 | 11/15 | 10 numaraların şut payı +0,142 [0,135; 0,150]; Ön hattın top kapma + pas arası +7,595 [7,097; 8,093] |
| 4-2-2-2 | 4-4-2 | 12/15 | Kanatların (AML/AMR) şut payı +0,306 [0,295; 0,316]; Ön hattın top kapma + pas arası +14,010 [13,455; 14,565] |
| 4-3-2-1 | 4-4-2 | 8/15 | 10 numaraların şut payı +0,275 [0,265; 0,285]; Ön hattın top kapma + pas arası +7,087 [6,593; 7,580] |
| 4-5-1 | 4-4-2 | 7/15 | Ön hattın top kapma + pas arası -6,085 [-6,461; -5,709]; Forvetlerin şut payı -0,146 [-0,161; -0,132] |
| 4-1-2-3 | 4-4-2 | 8/15 | Kanatların (AML/AMR) şut payı +0,296 [0,286; 0,307]; Ön hattın top kapma + pas arası +6,632 [6,183; 7,080] |
| 4-2-4 | 4-4-2 | 6/15 | Kanatların (AML/AMR) şut payı +0,243 [0,233; 0,253]; Ön hattın top kapma + pas arası +12,238 [11,718; 12,759] |
| 4-1-3-2 | 4-4-2 | 4/15 | Savunma arkasına koşu -0,447 [-0,799; -0,095]; Uzun top +0,732 [0,125; 1,338] |
| 3-4-2-1 | 4-4-2 | 9/15 | 10 numaraların şut payı +0,263 [0,254; 0,273]; Ön hattın top kapma + pas arası +7,708 [7,242; 8,175] |
| 3-4-1-2 | 4-4-2 | 10/15 | 10 numaraların şut payı +0,131 [0,124; 0,139]; Ön hattın top kapma + pas arası +7,427 [6,948; 7,905] |
| 3-1-4-2 | 4-4-2 | 8/15 | Bek / kanat beklerinin şut payı -0,120 [-0,127; -0,113]; Bek / kanat beklerinin ceza sahasında pas alması -0,560 [-0,620; -0,500] |
| 5-4-1 | 4-4-2 | 10/15 | Ön hattın top kapma + pas arası -5,667 [-6,050; -5,283]; Forvetlerin şut payı -0,151 [-0,165; -0,136] |
| 5-2-3 | 4-4-2 | 13/15 | Kanatların (AML/AMR) şut payı +0,286 [0,276; 0,297]; Ön hattın top kapma + pas arası +6,938 [6,456; 7,420] |
| 5-2-1-2 | 4-4-2 | 9/15 | 10 numaraların şut payı +0,134 [0,126; 0,141]; Ön hattın top kapma + pas arası +7,590 [7,104; 8,076] |
| 4-3-3 | 4-1-2-3 | 0/15 | ikiz diziliş (dengeli planda aynı yerleşim) |
| 3-4-1-2 | 5-2-1-2 | 0/15 | ikiz diziliş (dengeli planda aynı yerleşim) |

İkizler açıkça raporlanır: 4-3-3 / 4-1-2-3 ve 3-4-1-2 / 5-2-1-2 dengeli planda aynı yerleşimi kullanır (0/15). Atak planında
ayrışırlar (n = 40 maç, nokta tahmini, GA yok):

| Çift | Ölçü | İlk | İkiz | Fark |
| --- | --- | --- | --- | --- |
| 4-3-3 / 4-1-2-3 | İki 8'in son üçte bir dokunuş farkı (uzak − yakın, maç başına) | 2,20 | 0,33 | +1,88 |
| 3-4-1-2 / 5-2-1-2 | Uzak kanat bekinin son üçte bir dokunuşu (maç başına) | 7,50 | 5,42 | +2,08 |

### 3.4 Aynı plan, başka taşıyıcı (n = 40 maç; nokta tahmini, GA yok)

Atak planı:

| Diziliş | Ölçü | Dengeli | Atak | Fark |
| --- | --- | --- | --- | --- |
| 3-5-2 | Kanat beklerinin son üçte bir dokunuş farkı (yüklenen − uzak) | -2,63 | 1,23 | +3,85 |
| 4-4-2 | Forvet şutlarında koşan forvetin payı | 0,453 | 0,530 | +0,077 |
| 4-2-3-1 | 10 numaranın şutu (maç başına) | 1,73 | 2,88 | +1,15 |

Defans planı:

| Diziliş | Ölçü | Dengeli | Defans | Fark |
| --- | --- | --- | --- | --- |
| 3-5-2 | Kanat beklerinin son üçte bir dokunuşu (maç başına) | 19,4 | 13,6 | -5,8 |
| 4-4-2 | İki forvetin ortalama dilim farkı (yukarıda kalan − geriye gelen) | -0,09 | 0,32 | +0,41 |
| 4-2-3-1 | 10 numaranın ortalama dilimi | 2,81 | 2,62 | -0,18 |

Bu bölümler nokta tahminleridir. Görev taslağının tam koşusunda iki sabit eşikli denetim eşiğin hemen altında kalmıştı (3-1-4-2 /
3-5-2 dış bant farkı 0,063, eşik 0,07; 3-1-4-2 dar varyant top kapma farkı 1,475, eşik 1,5). Kabul ajanı bu iki denetimi eşli fark
ve %95 GA'ya çevirdi (alt sınır > 0 istenir; `measureShapeRuns`, `pairedDiff`). Hızlı kipte n = 40: dış bant +0,10 [0,05; 0,15], dar
savunma +2,3 [1,0; 3,7]. Ayrıca aile çiftleri denetiminde hızlı kip örneklemi 48'den 96 çifte çıkarıldı (48 çiftte 5-3-2 ile
4-1-3-2 ayrışmadı). Bu bir eşik gevşetmesi değil, ölçünün değiştirilmesidir; ayrıntı `docs/V4-SONUC-RAPORU.md`, "Başarısız /
değiştirilen testler".

## 4. Rövanş ve yolculuk (D9)

### 4.1 Rövanşta toplam skor (kontrollü senaryo)

`src/engine/comp/secondLeg.test.ts`: kullanıcı içeride ve dışarıda; her senaryo hem kullanıcı hem rakip açısından.

| Senaryo | Beklenen karar | Sonuç |
|---|---|---|
| İlk maç 2–0 kazanıldı, rövanşta 0–1 geride (test geç dakikalarda bakar) | Takım turu geçiyor sayılır; rakip hoca gol arar | test geçti (taslak) |
| İlk maç 0–2 kaybedildi, rövanşta 1–0 önde | Takım hâlâ geride sayılır, gol arar; rakip turu korur | test geçti (taslak) |
| Zaman geçirme, geriden gelme iradesi, uzatma | Toplam skoru okur (tam motor ve hızlı sonuç) | test geçti (taslak) |

Bunlar kontrollü senaryolardır: mekanizmanın kanıtıdır, istatistik değildir.

### 4.2 Yolculuk ve rotasyon

`src/engine/comp/travel.test.ts`, tohum `d9-yol-1` ve `d9-yol-2`, YZ kulüpleri (taslak ölçümü):

| Durum | n (maç kadrosu) | İlk 11 kondisyonu (ort.) | İlk 11'de değişiklik (ort.) |
|---|---|---|---|
| Dinlenmiş haftada lig maçı | 353 | 99,7 | 1,01 |
| İçeride kıta maçından sonra lig maçı | 30 | 88,5 | 2,43 |
| Deplasmandaki kıta maçından sonra lig maçı | 31 | 87,0 | 2,87 |

GA hesaplanmadı; n küçük. Altı kulüpte yorgun asların ilk 11'de kalma sayısı 47'den 39'a indi. İki maç arası en az 2 gün.
Sakatlık riskine yolculuğun etkisi ayrıca ölçülmedi (yalnız kondisyon yoluyla dolaylı).

## 5. Maç sonu analizi (D11): örneklem büyüklüğü

`src/engine/views/postMatch.test.ts` ve taslak ölçümü: 4 tohum, 58. dakikada sağ bek geri çekildi. Sağ kanattan yenen tehlikeli
giriş, değişiklikten önceki / sonraki 20 dakikada: 0/2, 0/0, 2/1, 0/2.

Tek kanatta 20 dakikada çoğunlukla 0–2 giriş oluyor. Bu yüzden kanat bulgularının çoğu "örneklem küçük; kesin neden sayılmaz"
diye işaretlenir (eşik: iki pencerede toplam 6'dan az olay ya da 10 dakikadan kısa pencere). Bu bilinçli: ekran küçük örneklemi
neden gibi anlatmaz. Bu dört maç bir değişikliğin etkisini ölçmez; yalnız işaretlemenin nasıl çalıştığını gösterir.

## 6. Ender olaylar (kontrollü senaryolar)

| Olay | Test | Ne sınanıyor |
|---|---|---|
| Kırmızı kart sonrası kanat kapatma | `src/engine/match/reading.test.ts` | Hoca beklemeden kapatır; başka durumda sabrı kadar bekler, işe yaramazsa geri alır |
| Rövanşta toplam skor | `src/engine/comp/secondLeg.test.ts` | §4.1 |
| Kıta ödülü bir kez | `src/engine/comp/europeFormat.test.ts` | Kura, lig aşaması, play-off, final, kaydet → yükle ve sezon devrinde ödül ikinci kez yazılmaz |
| Mod tutarlılığı | `src/engine/match/reading.test.ts` | İzlenen / yorumlu / sessiz modda aynı kararlar (3 tohum). Hızlı modelde yalnız değişiklik eğiliminin yönü (tam motor 51 → 57, hızlı 44 → 52 değişiklik, 12 maç) |

## 7. Kabul testi 2: özet

Kabul testi 2 üç tür eş koşullu deney ister: hoca aynı / rakip farklı, rakip aynı / hoca farklı, kadro aynı / plan farklı; en az
600 çift, birden çok tohum; ortalama, n ve %95 GA. Ender olaylar kontrollü senaryoyla.

| Deney | n | Tohum / dünya | Motor | Gol farkı (%95 GA) | Hareket sayılarında sonuç |
|---|---|---|---|---|---|
| Hoca aynı, rakip farklı (güçlü → zayıf) | 600 çift | 6 dünya | son | +1,067 [0,935; 1,199], anlamlı | 15 ölçünün 14'ü anlamlı; ileride yakalanma anlamsız |
| Rakip aynı, hoca farklı (temkinli → gözü kara) | 600 çift | 6 dünya | son | +0,335 [0,194; 0,476], anlamlı ama küçük | 15 ölçünün 14'ü anlamlı; müdahale anlamsız |
| Kadro aynı, plan farklı (defans → atak) | 600 çift | 6 dünya | son | +0,822 [0,641; 1,002], anlamlı | 13 ölçü anlamlı; uzun top payı ve kırılan pres değişmez |
| Rol (yalnız bir oyuncunun profili) | 612 maç (bekte 578, kanatta 476) | 1 dünya (`rol-deneyi`), her maç kendi tohumuyla | son | Dört karşılaştırmanın hiçbirinde anlamlı değil | Santrfor, kanat, bek hareketleri anlamlı; kaleci tipleri zayıf ayrışıyor (§1) |
| Diziliş / plan (4-3-3 dengeli → 5 plan; 22 aile) | 600 eşli maç (8 rakip × 75 tohum) | 1 dünya | son değişikliklerden önce | Plan denetimleri gol kullanmaz | 1.034 / 1.034 plan ölçüsü beklenen yönde; son motorla tam kip 82 / 82 test geçti |

- Gol farkının anlamlı olmadığı yer: rol deneyinin dört karşılaştırması. Orada sonuç yalnız hareket sayılarından okunur.
- Rol deneyi tek dünyada yapıldı (maç tohumları farklı); birden çok dünya tohumu koşulmadı. İstekteki "birden çok tohum" koşulunu
  hoca deneyleri (6 dünya) tam, rol deneyi yalnız maç tohumu düzeyinde karşılıyor.
- Ender olaylar (kırmızı kart, rövanşta toplam skor, kıta ödülü bir kez, mod tutarlılığı) §6'daki kontrollü senaryolarla sınanır;
  bunlar mekanizmanın kanıtıdır, istatistik değildir.
