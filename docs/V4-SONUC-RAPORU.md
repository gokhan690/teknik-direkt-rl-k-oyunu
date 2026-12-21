# V4 sonuç raporu: futbolcu kimliği, rakip hocalar ve uzun kariyer

Taban: `bc3dae8` (V3) · kayıt şeması: **v19** (tek göç adımı `v18to19`) · değişiklikler yerelde, commit edilmedi.

Ayrıntılı raporlar:
- [`docs/V4-VERI-DENETIM.md`](V4-VERI-DENETIM.md): A1 tarihli transferler ve başlangıç sayımı, A2 gerçek veri / tahmin, A3 profiller
  ve üretilen oyuncular; alanların gerçek / tahmin payları, erişilemeyen kaynaklar, içe aktarma örneği.
- [`docs/V4-MAC-ETKISI.md`](V4-MAC-ETKISI.md): rol, hoca, diziliş ve plan deneyleri (n, ortalama fark, %95 GA).
- [`docs/V4-UZUN-KARIYER.md`](V4-UZUN-KARIYER.md): uzun koşu yöntemi, önceden yazılan ölçütler, V3 tabanı, V4 sonuçları (25 koşu)
  ve U1–U9 değerlendirmesi.
- [`docs/v4-olcum/`](v4-olcum/): ölçüm çıktıları (uzun koşu ve maaş tabloları, rol ve hoca deneyleri, V4 veri denetimi, V4 etki
  raporu, A3 kapsamı, üretilen oyuncular).
- [`docs/V3-ETKI-RAPORU.md`](V3-ETKI-RAPORU.md): değiştirilmedi. V4 etki çıktısı: [`docs/v4-olcum/ETKI.md`](v4-olcum/ETKI.md).
- [`docs/PLAN.md`](PLAN.md), "V4 talimatı" bölümü: görev durumu ve "basitleştirildi" kayıtları.

## Kısaca

- Bütün V4 bölümlerinde kod, ekran ve birim testi yazıldı. 58 istekten 29'u tamamlandı, 27'si kısmi, 2'si yapılmadı; engelli
  kalan yok. Kabul isteklerinden K1, K2, K3, K5, K6 ve K7 tamamlandı; K4 kısmi: son `npm run check` ve e2e (20 / 20) yeşil, ama
  `npm run balance` koşudan koşuya 108 ya da 109 / 109 bitiyor (tek zamanlama ölçütü güvenilir tutmuyor).
- **Veri.** V3'ün 362 / 33 / 0 sayıları aynen doğrulandı. "%53,9" resmî oran değil: resmî kaynaklı pay %3,2. Her alan beş etiketten
  birini taşıyor. Bütün özellik puanları hâlâ tahmin; V4'te yeni gerçek veri alınmadı (açık kaynaklar erişilebilirdi ama yeni sorgu yapılmadı;
  maç istatistiği sağlayıcıları ağın izin listesinde değil). İçe aktarma aracı hazır. Kaynak koşulları okundu: federasyon sitesi
  ticari kullanımı ve izinsiz dağıtımı yasaklıyor (açık kullanıcı kararı).
- **Transfer.** Değer, satıcının açılış talebi, gizli kabul sınırı ve alıcının ödeme gücü ayrı hesaplanıyor; aynı gerekçe iki kez
  çarpılmıyor. Ödeme defteri iki kulüpte uzlaşıyor. Taksit takviminde bulunan hata düzeltildi (aşağıda).
- **Maaş.** Yeni sözleşme talebi kulübün ücret yapısına çekiliyor (`slotWeight` 1); açıklanmış sözleşmeler ve başlangıç ücretleri
  değişmedi. Lig toplamı maaş/gelir 30 sezonda bütün dünyalarda %45–70 içinde: altı ülke %47,6 / %45,7 / %46,9 (ayar tohumu),
  %47,6 / %46,4 / %46,8 (doğrulama tohumu); V3'te %47,0 / %40,6 / %39,6 idi. 25 koşuda iflas yok. Bazı alt gruplar bandın dışında
  kalıyor (tek ülkede yoksul kulüpler %71–73, altı ülkede orta-üst çeyrek %44); bunlar zorlanmadı, raporlandı.
- **Maç.** Santrfor, kanat ve bek profilleri, hoca anlayışı ve plan farkları doğrudan hareket sayılarında ölçülebiliyor (612 ve
  600 eşli maç, son motor). Gol farkı rol deneylerinde anlamlı değil. İki kaleci tipi son motorda zayıf ayrışıyor (yüksek hatta
  süpürme farkı +0,042 ± 0,042). Rakip hoca yalnız kanat kapatma tepkisini deneyip geri alabiliyor.
- **Ekranlar.** Dört karar ekranı (karşılaştırma, rakip analizi, transfer masası, maç sonu) motor görünümü, Worker sorgusu ve
  birim testiyle yazıldı. E2e 20 / 20 geçti; buna dört V4 ekran testi ve kariyer → kayıt yükleme zinciri dahil.
- **Kayıt.** Şema v19, tek göç adımı; v2–v18 ve üç dünya / kariyer örneği göçüyor (23 göç testi, `tests/fixtures` 65 / 65). İlk
  ölçümde havuzlu dünyanın sezon sonu kaydı 25. ve 30. sezonda 20 MiB'ı aşıyordu (20,12 MiB). Oyuncu kaydının yazım biçimi
  küçültüldü (durum aynı, şema v19 kaldı): 30 sezonda en büyük kesit 14,86 MiB
  (doğrulama tohumu 14,84 MiB).
- **Hız.** Sessiz makinede 8 zamanlama ölçütü sınırın dışındaydı. Sonucu değiştirmeyen hızlandırmalarla 7'si güvenle sınırın içine
  girdi. "Hızlı mod en yavaş hafta" (sınır 330 ms) altı koşunun dördünde dışarıda kaldı (311–397 ms); V3 de bugün aynı makinede bu
  ölçütten kalıyor (344 ms). Telefonda ölçüm yapılmadı.

## Önce / sonra

V3 ve V4 aynı ayar ve tohumlarla. "Ayar" sayıları katsayı seçilirken bakılan `v4-ayar-1` tohumundan, "doğrulama" sayıları ayarda
kullanılmayan `v4-dogrulama-1` tohumundan gelir. Kaynaklar: `docs/V4-UZUN-KARIYER.md` §4, `docs/v4-olcum/`.

| Ölçü | V3 | V4 | Not |
|---|---|---|---|
| Lig maaş/gelir, tek ülke, 1–10 / 11–20 / 21–30 | %56,0 / %60,6 / %63,5 | ayar %52,3 / %53,7 / %58,3; doğrulama %52,5 / %54,2 / %57,9 | Bant %45–70 |
| Lig maaş/gelir, altı ülke | %47,0 / %40,6 / %39,6 | ayar %47,6 / %45,7 / %46,9; doğrulama %47,6 / %46,4 / %46,8 | V3'te 2. ve 3. on yıl bandın altında |
| Lig maaş/gelir, altı ülke + kıta havuzu | %50,1 / %47,0 / %49,1 | ayar %49,1 / %48,8 / %50,5; doğrulama %49,0 / %49,3 / %50,8 | – |
| İflas eşiğindeki kulüp (bütün koşular) | 0 (22 koşu) | 0 (25 koşu) | Eksi kasa en çok 2, maaş/gelir > %90 en çok 4 kulüp |
| Kayıt, havuz, 30 sezonda en büyük sezon sonu kesiti | 19,73 MiB | 14,86 MiB (ayar), 14,84 MiB (doğrulama); 30. sezon 14,81 / 14,78 MiB | Bütçe 20 MiB. İlk V4 ölçümü 20,12 MiB idi (bütçenin üstünde); yazım biçimi küçültüldü |
| Kayıt, altı ülke / tek ülke, 30. sezon kesiti | 15,13 / 2,45 MiB | 15,54 / 2,51 MiB (eski yazım biçimi) | Yeni biçimle 30 sezon yeniden koşulmadı; 10. sezonda 9,85 / 1,74 MiB |
| En yavaş hafta, havuz, 30 sezon | 1.005 ms | 738 ms (doğrulama 548 ms) | Geliştirme makinesi; ilk V4 ölçümü 2.077 ms idi. Android'de ölçülmedi |
| Dünyaya giren adlı futbolcu (tek / altı / havuz) | 889 / 5.634 / 7.948 | 889 / 5.663 / 7.974 | `worldCensus`; V4 dökümü `docs/V4-VERI-DENETIM.md` A1 §1 |
| Üretilen oyuncu ≥ 5 M€ / ≥ 10 M€ | 31 / 10 | 19 / 4 | Tohum `istanbul`, 193 üretilmiş A takım oyuncusu |
| V3 raporundaki örnek dolgu oyuncu | 21,0 M€, kadroda 2./26 | 9,0 M€, kadroda 15./26 | – |
| Açıklanmış sözleşme / ücret / özellik | 362 / 33 / 0 | 362 / 33 / 0 | Aynen doğrulandı |
| Resmî kaynaklı temel alan payı | "%53,9 teyit" tek oran | %3,2 resmî; %50,5 basın teyidi; %46,2 tahmin | %53,9 resmî oran değil |
| Paket oyun profili | 0 | 173 (hepsi editör değerlendirmesi; istatistikten 0) | 463 oyuncu incelendi |
| Maç oyuncu sayacı (`CT_COUNT`) | 21 | 25 | Arkaya koşu, başarılı arkaya koşu, ceza sahasında top alma, kaleci süpürmesi |
| Kayıt şeması | v18 | v19 | Tek göç adımı `v18to19` |
| Birim testleri (`npm run check`) | 963 geçti, 0 kırık | 161 dosya, 1.319 test: 1.314 geçti, 0 kırık, 5 atlandı | Lint, tip denetimi ve derleme temiz |
| Ekran testleri (Playwright, 360×740) | 15 / 15 | 20 / 20 | 4 V4 ekran testi + V4 zinciri eklendi |
| Denge testi (`npm run balance`) | 109 / 109 (V3 teslimindeki koşu); bugün aynı makinede 105 / 109 | Son iki koşu 109 / 109 ve 108 / 109 | Eşikler değişmedi. 98 davranış ölçütü her koşuda aralıkta; oynayan tek ölçüt "hızlı mod en yavaş hafta" (aşağıda) |

### Hız ve kayıt boyutu düzeltmesi

Sessiz makinedeki ilk tam denge koşusunda 8 zamanlama ölçütü sınırın dışındaydı ve havuzlu dünyanın sezon sonu kaydı 20 MiB'ı
aşıyordu. Eşikler gevşetilmedi; simülasyon sonucunu değiştirmeyen iki iş yapıldı.

**Hız.** Yapılanlar: kadro seçiminde oyuncu başına mevki puanı önbelleği (özellikler değişince sıfırlanır, kayda girmez); "yedek
hazır mı" hesabının aynı gün iki kez yapılmaması ve YZ satıcısı için pazar taramasının yalnız sonucu değiştirebileceği durumda, ilk
uygun oyuncuya kadar yapılması; maç başına alışkanlık etkilerinin bir kez hesaplanması; içe aktarılan adların modül düzeyinde
sabitlere bağlanması. Sonuncusu kazancın büyük kısmıdır ve **test ortamına özgüdür** (Vitest'in modül dönüşümü her okumayı bir
erişimciden geçiriyor); üretim paketinde bu maliyet yoktur, oradaki kazanç daha küçüktür.

| Zamanlama ölçütü (sınır, ms) | V3, bugün aynı makinede | V4 önce (sessiz) | V4 son koşu |
|---|---|---|---|
| Tek ülke, ortalama hafta (≤ 82,5) | 70,5 | 83,2 | 38,5 |
| Hızlı mod, en yavaş hafta (≤ 330) | 344,1 | 435,6 | 311,1 |
| Hızlı mod, ortalama hafta (≤ 165) | 163,9 | 198,7 | 105,7 |
| Tam mod, en yavaş hafta (≤ 900) | 995,7 | 1.135,3 | 625,1 |
| Tam mod, ortalama hafta (≤ 330) | 418,7 | 467,7 | 208,8 |
| Havuz, en yavaş hafta (≤ 450) | 452,1 | 565,6 | 317,4 |
| Havuz, sezon devri (≤ 750) | 561,7 | 998,5 | 493,9 |
| Havuz, bot yurt dışında, en yavaş hafta (≤ 900) | – | 1.256,4 | 378,5 |

Koşular arası oynama yaklaşık ±%20. Hızlandırmadan sonraki altı denge koşusu sırayla 108, 107, 109, 108, 109, 108 / 109 bitti.
Dışarıda kalan hep "hızlı mod en yavaş hafta" idi (375, 397, 365 ve 372 ms; sınır 330), bir koşuda ek olarak havuz sezon devri
(763 ms; sınır 750; pazar taraması kısaltıldıktan sonraki iki koşuda 494 ve 513 ms). Yani yedi ölçüt güvenle düzeldi, biri
düzelmedi. O ölçütü belirleyen hafta, koşunun ilk lig maç haftasıdır (ilk sezon, ağustos ortası): maç motoru o gün ilk kez
çalışır ve henüz derlenip hızlanmamıştır; sonraki sezonlarda aynı hafta 250 ms civarındadır. V3'ün kendisi bugün aynı makinede 4
zamanlama ölçütünden kalıyor, bu ölçüt dahil (344 ms; yukarıdaki sütun). Eşik gevşetilmedi; ölçüt "kısmi" olarak bırakıldı.

**Kayıt boyutu.** Oyuncu kaydı alan adları olmadan, sabit sıralı satır olarak yazılıyor (49 alan adı oyuncu başına yaklaşık 500 bayt
tutuyordu; havuzlu dünyada 13.380 oyuncu var). Okuma eski nesne biçimini de kabul ediyor; durumun şekli ve şema sürümü (v19)
değişmedi. Yalnız `tests/fixtures/saves/v19.json` yeniden üretildi; eski örnek kayıtlara dokunulmadı.

**Sonucun değişmediğinin kanıtı.** `sim.test` altın değerleri aynı (`f9885a58…`, `a2f9412b…`). Beş sabit senaryoda (tek ülke 2 sezon,
altı ülke, havuz, altı etkin ülke, havuz 3 sezon) sezon sonu ve son durum özetleri öncekiyle birebir aynı. Havuz dünyasının 30
sezonluk koşusunda bütün sezon satırları, kovulan menajerler ve bütünlük sonucu önceki koşuyla aynı; yalnız kayıt boyutu ve süre
değişti.

Son doğrulama: `npm run check` yeşil (1.314 geçti, 5 atlandı), `npm run e2e` 20 / 20, `npm run balance` son iki koşuda 109 / 109 ve
108 / 109.

## İstek tablosu

Durum: **tamamlandı** = kod + görünen ekran (gerekiyorsa) + test var ve istenen her parça yerinde. **kısmi** = bir parça eksik ya da
basitleştirilmiş; nedeni yazılı. **engelli** = dış neden (ağ) yüzünden yapılamadı (bu turda böyle kalan istek yok). **yapılmadı** = bu turda ele alınmadı.
Testler görevlerin hedefli koşularında ve kabul ajanının tam koşusunda geçti (istisna ve değiştirilen testler aşağıda). "Taslak" = görev ajanının ölçümü.

### A — Futbolcu ve başlangıç dünyası

| No | İstek | Durum | Dosya | Test | Ölçüm / not |
|---|---|---|---|---|---|
| A1.1 | V3 başlangıç ölçümü; üç dünya ayrı; paket, dünyaya giren, kulübe bağlı, serbest, kiralık, üretilen; kiralık bir kez; rapor ve ekran aynı sorgu | kısmi | `views/census.ts`, `views/data.ts`, `Club.tsx` | `views/census.test.ts` | Ekran ve test aynı fonksiyon; `npm run audit:data` raporu `worldCensus`'u çağırmıyor (nedene göre dökümü `startStatus` ile veriyor). Sayım kutusu Kulüp ekranında, yeni oyun ekranında değil. V4 satır satır `worldCensus` dökümü alınmadı. V3 tabanı `tests/long/baseline/v3-census.json` |
| A1.2 | Tarihli transfer öne çekilmez; geçici fazlalık tescilden ayrı; anlaşma / katılma / oynama hakkı ayrı; tarihi bilinmeyen tahmin | kısmi | `world/worldgen.ts`, `startRoster.ts`, `transfer/planned.ts`, `Squad.tsx`, `Player.tsx` | `planned.test.ts`, `world.test.ts`, `sourcedPack.test.ts` | Oynama hakkı tek tarih: lig, kupa, kıta için ayrı tescil tarihi yok. Taslak: altı ülkede 38 kulüp / 138 oyuncu geçici fazla |
| A1.3 | Sonradan yayımlanan kaynak geçmişi belgeleyebilir; başlangıçtan sonraki gerçek kararlar dayatılmaz; gerçek takvim seçeneği ayrı | tamamlandı | `sim/newGame.ts`, `NewGame.tsx` | `planned.test.ts` | – |
| A1.4 | 15 Ağustos kritik testi (eski / yeni kulüp, aynı gün iki takım yok, işlemler bir kez) | tamamlandı | `transfer/planned.ts` | `planned.test.ts` | Test senaryosu |
| A1.5 | Kimlik, doğum, kulüp geçmişi çelişki taraması; adaş birleştirilmez; nötr kaynak kimliği, eski kayıt eşlemesi | tamamlandı | `datapack/audit.ts`, `datapack/schema.ts`, `save/save.ts` | `audit.test.ts`, `tests/veri/denetim.test.ts` | Taslak: 9 kimlik nötrlendi |
| A2.1 | 362 sözleşme, 33 ücret, 0 özellik yeniden ölçülsün; %53,9 resmî oran gibi sunulmasın | tamamlandı | `views/data.ts`, `datapack/provenance.ts` | `tests/veri/kapsamA2.test.ts` | 362 / 33 / 0 doğrulandı; resmî pay %3,2 |
| A2.2 | Kaynakları değerlendir, kullanım ve dağıtım koşullarını kaydet; özel oyun veri tabanlarını kopyalama | kısmi | `docs/V4-VERI-DENETIM.md` (A2 §5) | – | Koşul sayfaları 2026-12-14'te okundu: federasyon (ticari kullanım ve izinsiz dağıtım yasak), ansiklopedi (CC BY-SA), bağlı veri (CC0). KAP'ta koşul sayfası bulunamadı; UEFA sitesi yanıt vermedi; kulüp, Avrupa lig, istatistik sağlayıcı ve basın siteleri izin listesinde değil. Özel veri tabanı kullanılmadı. İlk raporda "ağ erişimi yok" yazıyordu; yanlıştı, düzeltildi |
| A2.3 | Sürümlü CSV/JSON içe aktarma, şablon, sentetik örnek, doğrulama, deneme modu, eskinin yeniyi ezmemesi, tekrar işlemede aynı sonuç | kısmi | `datapack/importData.ts`, `importSample.ts`, `tests/veri/aktar/` | `importData.test.ts`, `aktar.test.ts` | Ücret yalnız avro; net/brüt, imza parası, bonus, bonservis içe aktarılmaz; gerçek veri içe aktarılmadı |
| A2.4 | Alan bazında beş etiket; gözlem bilgisi ayrı; saklı özellik ve gerçek potansiyel hiçbir yerden sızmasın | kısmi | `datapack/provenance.ts`, `views/data.ts`, `Player.tsx` | `views/labels.test.ts` | Etiket görünümü sızıntı testli. Haber ve fiyat metinleri bu görevde saklı özellik için taranmadı (B4 kabul sınırı ve D10 bedel sızıntısı ayrı testli) |
| A3.1 | 54 / 36 / 12 / 4 yapısı korunur; oyuncu bazında profil; yeni kariyerde aynı; antrenmanla değişebilir | tamamlandı | `player/archetypes.ts`, `datapack/schema.ts`, `player/habits.ts` | `world/profile.test.ts` | Kişilik profile alınmadı (istekte yoktu; basitleştirmelerde yazılı) |
| A3.2 | Altı ligde 30/30/30, Süper Lig ilk 11'leri, havuzun ilk 50'si; incelendi / veriyle desteklendi / tahmin ayrı; kota doldurma yok | kısmi | `tests/veri/kapsamA3.test.ts` | aynı | 463 incelendi; 173 profil, hepsi editör değerlendirmesi; ölçülmüş istatistikten 0 (ağ kısıtı) |
| A3.3 | Dakika, mevki, topa sahip olma, lig düzeyi, sezon; penaltı ayrı; hız tahmini görünür; değerden güç üretip doğrulamama | kısmi | `world/statProfile.ts`, `world/statAttrs.ts` | `profile.test.ts`, `statAttrs.test.ts` | Kod yolu ve test var, pakette istatistik yok. Değer döngüsü koşulu doğrulanamadı |
| A3.4 | Rol örnekleri: iki santrfor, iki kanat, iki bek, iki kaleci tipi | kısmi | `player/archetypes.ts`, `match/types.ts`, `balance.ts` (`sweepLine`) | `tests/veri/rol.test.ts` | Santrfor, kanat, bek farkları anlamlı. İki kaleci tipi son motorda zayıf ayrışıyor: yüksek hatta süpürme +0,042 ± 0,042 (sınırda), derin hatta +0,031 ± 0,035 (anlamsız). Pakette çizgi kanadına uyan adlı oyuncu 0 |
| A3.5 | Yalnız profili değiştiren eşli deney; eksik sayaçlar eklensin; tek gol farkından sonuç çıkarılmasın | tamamlandı | `match/types.ts` (`CT_COUNT = 25`) | `rol.test.ts` (`npm run audit:roles`) | 612 maç, son motor (`docs/v4-olcum/rol.json`); hareket farkları anlamlı, gol farkı anlamsız |
| A3.6 | Başlangıç kadrosunu tamamlayan üretilmiş oyuncuları denetle; V3'teki 21 M€'luk örnek | tamamlandı | `world/worldgen.ts` | `tests/veri/uretilen.test.ts` | 5 M€ üstü 31 → 19; 10 M€ üstü 10 → 4; örnek 21,0 → 9,0 M€; sabit tavan yok |

### B — Transfer, maaş ve kulüp ekonomisi

| No | İstek | Durum | Dosya | Test | Ölçüm / not |
|---|---|---|---|---|---|
| B4.1 | Değer → talep → yedek → teklif akışı birlikte; aynı gerekçe iki kez çarpılmaz; döngü yok | tamamlandı | `transfer/pricing.ts`, `readiness.ts`, `market.ts` | `pricing.test.ts`, `readiness.test.ts` | Kilit oyuncu ×1,5 ile yedeksizlik ×1,35 artık çarpılmıyor (önce ×2,03), büyüğü alınıyor |
| B4.2 | Piyasa değeri: emsal, yaş, mevki, kontrat, dakika, form, görünen sakatlık; az emsalde geniş grup; uç transfer ligi sürüklemesin | kısmi | `player/value.ts`, `transfer/market.ts` | `value.test.ts`, `comparables.test.ts` | Geniş grup = nötr çarpan (lig/ülke havuzu yok); sakatlık geçmişi yalnız süren sakatlık ve son dönüşten |
| B4.3 | Açılış talebi, kabul edilebilir paket, alıcının ödeme gücü ayrı; nakit, ikame, gitme isteği, rakip, teklifler, süre; madde önceliği; gizli sınır gizli | kısmi | `transfer/pricing.ts`, `offers.ts`, `ai.ts`, `rivals.ts` | `pricing.test.ts` | "Belgelenmiş teklif" dar tanımlı; YZ kullanıcının oyuncusunun serbest kalma maddesini kullanmaz; kriz satışı ayrı kural |
| B4.4 | 25 M€ stoper, dört senaryo | tamamlandı | `transfer/pricing.ts` | `pricing.test.ts` | Test senaryosu (tohum `fiyat-stoper`): temel açılış 36,00 M€; alternatifsiz 43,00, son gün satmaz; borçlu sınır 31,59; altı ay kalan 27,00; iki talip 41,50 M€ |
| B4.5 | Peşinat, taksit, bonus, satış payı, kiralama opsiyonu ayrı; iki defter uzlaşır; sınırsız bütçe yok | tamamlandı | `transfer/deal.ts`, `market.ts`, `planned.ts` | `book.test.ts`, `deal.test.ts` ("taksit takvimi") | İki sezon defter uzlaşması; taksit hatası düzeltildi (Bilinen sorunlar) |
| B5.1 | Açıklanmış / tahmini ücret, yeni talep, toplam maliyet ayrı; net/brüt, dönem, kur, kalemler; bilinmeyene sıfır yazılmaz | tamamlandı | `views/wages.ts`, `app/ui/WageCost.tsx` | `views/wages.test.ts` | – |
| B5.2 | Tahmin girdileri; kıta geliri garanti sayılmaz; kaptanın iki katı ücrette farklı soyunma odası tepkisi | kısmi | `transfer/wages.ts`, `wageReaction.ts` | `wages.test.ts`, `wageReaction.test.ts` | Rakip teklifler talebi ayrıca yükseltmez (oyuncunun seçiminde zaten var) |
| B5.3 | Teklif ekranında dört maliyet satırı, anında güncelleme; YZ aynı mantık | kısmi | `transfer/contractCost.ts`, `ContractForm.tsx`, `sim/queries.ts` | `contractCost.test.ts`, `views/wages.test.ts` | Dört satır ve YZ yükü aynı hesap; kullanıcının maaş bütçesi kuralı haftalık ücrete, YZ'ninki primli yüke bakar |
| B5.4 | Ayarı açıklanmış sözleşmeyi değiştirerek tutturma; %41–42 sorununu ülke, lig, gelir grubu, sezon bazında ayrıştır | tamamlandı | `tests/long/wageBreakdown.ts`, `scripts/wage-report.mjs`, `balance.ts` (`wage.slotWeight` = 1) | `tests/long/wageBreakdown.test.ts`, `npm run long` | Açıklanmış sözleşmeye dokunulmadı; yalnız yeni talep ücret yapısına çekildi. Altı ülke 30 sezon %47,6 / %45,7 / %46,9 (ayar), %47,6 / %46,4 / %46,8 (doğrulama). Ülke, kademe, gelir çeyreği, sezon ayrıştırması `docs/v4-olcum/MAAS-AYRISTIRMA.md`. Bandın dışında kalan alt gruplar V4-UZUN §4.3 |

### C — Rakip hoca, kulüp kimliği ve saha kararları

| No | İstek | Durum | Dosya | Test | Ölçüm / not |
|---|---|---|---|---|---|
| C6.1 | Hoca anlayışı (diziliş aileleri, pres, pas, gençlere güven, rotasyon, değişiklik) hocayla taşınır; transfer stratejisi kulüpte kalır | tamamlandı | `career/coachStyle.ts`, `managers.ts`, `model/state.ts` | `coachStyle.test.ts`, `tests/fixtures/kocKimlik19.test.ts` | Taslak: ilk 11'deki genç sayısı güven 1'de 10, güven 5'te 19 |
| C6.2 | Maç öncesi: son maçlar, güçlü kanat, çıkış, duran top, eksikler, yorgunluk, Avrupa maçı; gizli bilgi okunmaz | kısmi | `views/rivalCoach.ts`, `MatchBrief.tsx` | `rivalCoach.test.ts` | Yorgunluk, Avrupa yükü ve duran top analizde yok; gizli bilgi okunmadığı testli |
| C6.3 | Okumayı genişlet (kanat girişleri, pres kaybı, arkaya kaçış, ikinci top); bekleme; geri dönüş; kırmızı karta hemen cevap | kısmi | `match/reading.ts`, `match/engine.ts` | `match/reading.test.ts` | Yeni gözlem türü yok; bekleme, geri dönüş (yalnız kanat kapatma) ve kırmızı kart var |
| C6.4 | Örnek maç: temkinli / presçi / hücumcu hoca farklı önlem; her seçimin boşluğu motorda | kısmi | `match/engine.ts` (`aiGuardFlank`, `revertGuard`) | `reading.test.ts` | Yalnız kanat kapatma tepkisi var; pasöre baskı ve karşı kanadı kullanma seçenekleri motorda yok |
| C6.5 | Rakibin öğrendiği bir iki bulgu tarih ve güvenle saklanır; kadro, hoca, zamanla zayıflar | kısmi | `career/coachStyle.ts` (`noteMeeting`), `career/matchPlan.ts` | `coachStyle.test.ts` | Kadro değişimi hafızayı zayıflatmaz; hızlı modelle oynanan maçlar hafızaya yazılmaz |
| C6.6 | Ekran, anlatım, tam simülasyon, hızlı mod tutarlı; geçersiz rol ya da oyuncu üretilmez | kısmi | `match/engine.ts`, `sim/quick.ts` | `reading.test.ts` | Üç tam motor modu aynı karar (3 tohum); hızlı modelde yalnız yön. Devre arası / uzatma / on kişi için V4'te yeni test bildirilmedi |
| C7.1 | 282 birleşim korunur; her varyantta rol, yerleşim, blok, ilk karar açık; plan diziliş değiştirmeden değişir; kilitli rol ve talimat sıfırlanmaz | tamamlandı | `tactics/plans.ts`, `tactic.ts`, `formations.ts`, `sim/userMatch.ts` | `tests/veri/dizilis.test.ts` | 22 / 47 / 6 / 282 |
| C7.2 | 4-3-3 altı plan örnek davranışları | tamamlandı | `tactics/shapeLab.ts` | `tests/veri/dizilis-davranis.test.ts` | 600 eşli maç (V4-MAC §3.2); tablo son motor değişikliklerinden önce ölçüldü, son motorla tam kip 82 / 82 geçti |
| C7.3 | Aynı davranış 3-5-2, 4-4-2, 4-2-3-1'de | tamamlandı | `tactics/shapeLab.ts` | `dizilis-davranis.test.ts` | n = 40 maç, nokta tahmini (GA yok) |
| C7.4 | 282 birleşimde kurulum, kaydetme, yükleme, maç bitirme | tamamlandı | `tests/veri/dizilis.test.ts` | aynı (`npm run audit:shapes`) | Tam koşuda 282'nin hepsi geçti; olağan birim koşusu 88 kayıt / 47 maçla sınırlı |
| C7.5 | Her ailede altı planın en az bir doğrudan davranış ölçüsü; skor ya da ad ile geçirme yok | tamamlandı | `tactics/shapeLab.ts` | `dizilis-davranis.test.ts` | 1.034 / 1.034 ölçü beklenen yönde, GA sıfırı dışlıyor |
| C8.1 | Kalıcı kulüp yaklaşımı (geliştir-sat, yıldız, yerli çekirdek, düşük bütçe); küme tehlikesi geçici öncelik | kısmi | `transfer/identity.ts`, `transfer/ai.ts`, `youth/u19.ts`, `ClubOverview.tsx` | `identity.test.ts` | Geliştir-sat kimliğinin satış tarafı yok; kimlik zamanla değişmez. Kimlik kimin alındığını değiştiriyor (geliştir-sat alımları daha genç: 27,56 ↔ 29,00 yaş) ama tek büyük alımları kısmıyor: ortalama bonservis geliştir-sat 1,90 M€, yıldız 1,40 M€ (üç tohumda aynı yön). Bedel iddiası testten çıkarıldı (Bilinen sorunlar) |
| C8.2 | Mevki bazında mevcut / yedek / bitecek sözleşme / altyapı değerlendirmesi; gerekçe kaydı; hoca değişince tasfiye yok | yapılmadı | – (V3 `fit.ts` ihtiyaç hesabı sürüyor) | – | Bu turda eklenmedi |
| C8.3 | YZ genç oyuncuya rol, bireysel antrenman, mevki eğitimi, süre hedefi, kiralık kulüp seçsin; geri çağırma; scout tahmini | yapılmadı | – | – | Bu turda eklenmedi |
| C8.4 | Hafif Avrupa kulüplerinde takviyelerin geldiği yer, bedel, maaş; dünya dışı pazar ayrı; bedelsiz oyuncu ve para üretme | kısmi | `youth/u19.ts` (`lightSignings`), `transfer/market.ts`, `tests/long/long.test.ts` (`lightIntake`) | `identity.test.ts` | Kayıt ve kayma önlemi var; ayrı ekran yok. Uzun koşu (havuz, 30 sezon): hafif kulüpler her sezon yaklaşık 220–230 oyuncuyu dünya dışından bedelsiz üretilmiş olarak alıyor; takviye kadronun 1–3 CA altında (V4-UZUN §4.6) |

### D — Avrupa, basın ve karar ekranları

| No | İstek | Durum | Dosya | Test | Ölçüm / not |
|---|---|---|---|---|---|
| D9.1 | Başlangıç kuralları kaynak, tarih, sezonla; katılım, kura, eşitlik, tescil, yabancı / yetişmiş statü, kart, ceza, geçiş ayrı sınansın; doğrulanamayan kural varsayım | kısmi | `views/cupRules.ts`, `Competition.tsx` (`cup-rules-sheet`) | `cupRules.test.ts` | Kupa kuralları için pakette kaynak yok: hepsi "Tahmin" görünür. Yetişmiş oyuncu kuralı uygulanmıyor. Yeni kural motoru yok |
| D9.2 | 36 takım 8/8/6 korunur; ön eleme kapsama göre genişler; eksik ülke ve simüle turlar raporlanır; oynanmayan maça gelir yok | kısmi | `views/cupRules.ts` (`europeCoverage`) | `comp/europeFormat.test.ts` | Ön eleme tek play-off turu, genişletilmedi. Taslak (`d9-kural`): 33 ülke temsil ediliyor, 22 ülke oyunda yok |
| D9.3 | Rövanşta maç skoru ile toplam skor ayrı; iki senaryo, kullanıcı ve rakip açısından | tamamlandı | `match/lead.ts`, `Match.tsx` (`tie-through`) | `comp/secondLeg.test.ts` | Kontrollü senaryo (V4-MAC §4.1) |
| D9.4 | Avrupa dönüşü dinlenme, yolculuk, rotasyon, sakatlık, ertelenen maç; aynı gün iki maç yok; ödül bir kez; listeye alınmayanın nedeni maçtan önce | kısmi | `comp/travel.ts`, `views/eligibility.ts`, `Tactics.tsx`, `MatchBrief.tsx` | `travel.test.ts`, `europeFormat.test.ts`, `euroBlock.test.ts` | Ertelenen lig maçı yok (takvim çakışmayı baştan önlüyor); sakatlık riski yalnız kondisyonla dolaylı |
| D10.1 | Dört gazeteci türü, konu ve üslup; yakın kulüp; isabet takibi | tamamlandı | `career/pressDesk.ts`, `career/press.ts`, `Press.tsx`, `PressMemory.tsx` | `pressDesk.test.ts` | – |
| D10.2 | İlgi → imza aşamaları; tahmin kesin haber gibi yazılmaz; gizli tutar yok; tekrar yok | kısmi | `career/pressDesk.ts`, `views/press.ts` | `pressDesk.test.ts` | Kullanıcının alımında ayrı sağlık kontrolü adımı yok (yalnız satışta) |
| D10.3 | Söz zinciri (süre sözü, bağlam, kişiliğe göre karşılık, gerçekleşmeyen transferde güncelleme) | tamamlandı | `career/pressDesk.ts` | `pressDesk.test.ts`, `pressMemory.test.ts` | – |
| D11.1 | Futbolcu karşılaştırması: aynı rol, güçlü / zayıf hareket, son sezon dakikası, istatistik güveni, plana uyum, yıllık maliyet, neden | kısmi | `views/compare.ts`, `app/screens/Compare.tsx` | `compare.test.ts`, `tests/e2e/v4-ekranlar.spec.ts` | Yeni kariyerin ilk sezonunda geçen sezon dakikası "?" görünür; başka oyuncuda maliyet 3 yıla sabit bölünür |
| D11.2 | Rakip analizi: üç bulgu, gözlem sayısı, önlem ve riski; yardımcı önerir, onaysız değiştirmez | kısmi | `views/rivalAnalysis.ts`, `app/ui/RivalAnalysis.tsx` | `rivalAnalysis.test.ts`, `tests/e2e/v4-rakip.spec.ts` | Risk yalnız katsayısı doğrudan olan önlemlerde sayısal; kanat tehlikesi ve duran top bulgu türü değil |
| D11.3 | Transfer masası: değer, talep, paket, ödeme takvimi, kalan bütçe, en çok üç gerekçe | tamamlandı | `views/desk.ts`, `app/ui/TransferDesk.tsx` | `desk.test.ts`, `tests/e2e/v4-masa.spec.ts` | Gizli sınır görünümde yok (testli). Masanın dışındaki iki sorun Bilinen sorunlar'da: arama süzgeci masayla tutarsız, bütçe aşımında gönder düğmesi etkin |
| D11.4 | Maç sonu: değişiklik öncesi / sonrası gerçek olay sayıları; küçük örneklem neden gibi anlatılmaz | tamamlandı | `views/postMatch.ts`, `app/ui/PostMatch.tsx` | `postMatch.test.ts`, `v4-ekranlar.spec.ts` | Kanat bulgularının çoğu "örneklem küçük" (V4-MAC §5); e2e geçti |
| D11.5 | 360×740'ta yatay taşma yok; dil, erişilebilirlik, Android, çevrimdışı korunur; her ekranı normal yoldan açan otomatik test | kısmi | `tests/e2e/v4-*.spec.ts` | 5 V4 Playwright testi | E2e 20 / 20 geçti: dört V4 ekranı ve V4 zinciri normal yoldan açılıyor, her ekranda `scrollWidth ≤ 360`; dil (İngilizce) ve çevrimdışı açılış eski testlerde geçti. Android derlemesi bu turda denenmedi |

### Kabul testleri ve teslim

| No | İstek | Durum | Dosya | Test | Ölçüm / not |
|---|---|---|---|---|---|
| K1 | V3 ve V4 aynı ayar ve tohumlarla; ölçütler önce; ayarda kullanılmayan üç tohumla doğrulama; `istanbul` senaryosu | tamamlandı | `tests/long/long.test.ts`, `tests/long/baseline/` | `npm run long` | V3 tabanı 22 koşu, V4 25 koşu, aynı dünya ve tohumlar. Ölçütler (U1–U9) sonuçlardan önce yazıldı. Doğrulama tohumları `v4-dogrulama-1..3` ayarda kullanılmadı; `istanbul` koşuldu (V4-UZUN §4) |
| K2 | Eş koşullu maç deneyleri: hoca aynı / rakip farklı, rakip aynı / hoca farklı, kadro aynı / plan farklı; ≥ 600 çift, birden çok tohum; ortalama, n, %95 GA; ender olaylar kontrollü | tamamlandı | `tests/veri/coachPairs.test.ts`, `rol.test.ts`, `shapeLab.ts` | `npm run audit:coaches`, `audit:roles`, `audit:shapes` | Üç deney 600'er çift, altı dünya, son motor (`docs/v4-olcum/hoca.json`). Rol 612 maç, tek dünya, son motor. Diziliş tabloları (600 eşli maç) son motor değişikliklerinden önce; son motorla tam kip 82 / 82. Ender olaylar kontrollü senaryoyla (V4-MAC §6–7) |
| K3 | Üç dünya × üç tohum × 10 sezon, her dünya bir tohum × 30 sezon; 1/5/10/15/20/25/30; dönemler ayrı; ayrı komut | tamamlandı | `vitest.long.config.ts`, `scripts/long-report.mjs`, `scripts/wage-report.mjs` | `npm run long` | Üç dünya × altı tohum × 10 sezon; her dünyada iki tohum × 30 sezon. Tablolar `docs/v4-olcum/UZUN-KARIYER-TABLO.md`, `MAAS-AYRISTIRMA.md`. Komut CI'a girmez |
| K4 | 109 ölçüt gevşetilmez; maaş/gelir %45–70 ikinci ve üçüncü on yılda; kasa, borç, iflas, değer, satış/değer, kalite, yaş, altyapı, hafif kulüp, Avrupa | kısmi | `tests/balance/`, `tests/long/long.test.ts` | `npm run balance`, `npm run long` | 109 eşik değişmedi. 98 davranış ölçütü her koşuda aralıkta. 11 zamanlama ölçütünden 10'u güvenle aralıkta; "hızlı mod en yavaş hafta" altı koşunun dördünde dışarıda (311–397 ms, sınır 330; V3 bugün aynı makinede 344 ms). Maaş/gelir bütün dünyalarda, iki tohumda bandın içinde; öbür büyüklükler raporlandı (V4-UZUN §4.4–4.6) |
| K5 | v18 ve eski kayıtlar aç, ilerlet, kaydet, aç, bütünlük; gerekirse yeni şema ve göç testi; 20 MB; 30. sezon kayıt boyutu | tamamlandı | `save/save.ts` (`v18to19`, `PLAYER_KEYS`), `tests/fixtures/` | `gocV19.test.ts`, `fixtures.test.ts`, `kocKimlik19.test.ts`, `save.test.ts` | Göç tam: v2–v18 ve üç dünya / kariyer örneği, yeni örnek `v19.json`. 30. sezon (havuz): 30. sezon sonu kesiti 14,81 MiB, en büyük kesit 14,86 MiB (doğrulama tohumu 14,78 / 14,84 MiB). İlk ölçüm 20,08 MiB idi (bütçenin üstünde); oyuncu kaydının yazım biçimi küçültüldü, durum ve şema aynı |
| K6 | `check`, `balance`, `e2e`, `audit:data`; V3 etki raporu korunarak V4 çıktısı; davranış değişikliği açıklanır; uçtan uca kariyer zinciri | tamamlandı | `package.json` | – | Dört komut da koşuldu: son `npm run check` yeşil (1.314 geçti, 5 atlandı); `npm run balance` 109 / 109 ve 108 / 109 (K4); e2e 20 / 20; `audit:data` → `docs/v4-olcum/VERI-DENETIM.md`. V3 etki raporu değişmedi, V4 çıktısı `docs/v4-olcum/ETKI.md`; zincir `tests/e2e/v4-zincir.spec.ts` geçti; davranış değişiklikleri ve altın değerler aşağıda |
| K7 | Dört V4 belgesi, PLAN.md, her isteğe durum, dosya, test, ölçüm; erişilemeyen kaynak ve içe aktarma örneği | tamamlandı | `docs/V4-*.md`, `docs/PLAN.md`, `docs/v4-olcum/` | – | Belgeler son ölçümlerle dolduruldu; yer tutucu kalmadı |

Durum sayımı: tamamlandı 29 · kısmi 27 · engelli 0 · yapılmadı 2 (toplam 58).

## Basitleştirilenler

**Başlangıç dünyası ve veri (A1–A3)**
- Planlı geçişte oynama hakkı tek tarih; lig, kupa ve kıta kupası için ayrı tescil tarihi yok.
- İçe aktarılan ücret yalnız avro (`eur_week`, `eur_year`); net/brüt, imza parası, bonus ve bonservis içe aktarılmaz.
- Sözleşme kaydının tek kaynağı var (`deal.src`); resmîliği farklı kaynak var olan kayda karıştırılmaz.
- İstatistiğin lig düzeyi ve rolü içe aktarılmaz; tam eşitlikte paketteki değer kalır.
- "İstatistikten hesaplandı" etiketi var olan eşiği kullanır (dakika ağırlığı ≥ 0,5).
- Kariyerin başladığı paket elde değilse doğrulanmamış alanlar "Bilinmiyor" görünür.
- Pakette kaynak başına kullanım koşulu alanı yok.
- Kişilik veri paketi profiline alınmadı; profil güveni yalnız 2–3; çizgi kanadına uyan adlı oyuncu 0.

**Transfer ve maaş (B4–B5)**
- Geniş emsal grubu = nötr piyasa çarpanı; lig ya da ülke bazında emsal havuzu yok.
- Görünen sakatlık geçmişi yalnız süren sakatlık ve son dönüş gününden okunur.
- "Belgelenmiş teklif" = oyuncuya açık ve alıcısı ödeyebilen bonservis teklifleri; YZ'ler arası işlemler anında olduğu için kullanıcının
  teklifinde rakip teklif nadiren görünür.
- Kriz satışı kendi indirim kuralıyla; YZ kullanıcının oyuncusunun serbest kalma maddesini kullanmaz.
- Rakip teklifler maaş talebini ayrıca yükseltmez; kaptanı atanmamış YZ kulübünde "kaptan" en yüksek ücretlidir.

**Rakip hoca, diziliş, kulüp kimliği (C6–C8)**
- Maç öncesi analizde yorgunluk, Avrupa yükü, duran top ve rakibin muhtemel ilk 11'i yok.
- Maç içi okumada yeni gözlem türü yok; geri alma yalnız kanat kapatma için.
- Rövanş hafızasını kadro değişimi zayıflatmaz; hızlı modelle oynanan maçlar yazılmaz.
- Birim koşusunda kayıt/yükleme 88, maç sonu 47 birleşimde; 282'nin tamamı `npm run audit:shapes` ile.
- YZ varyant seçmez (temel yerleşim); güven aralıkları normal yaklaşımla.
- Geliştir-sat kimliğinin satış tarafı yok; kimlik zamanla değişmez; mevki derinliği ve gerekçe kaydı yok.
- Hafif kulüpler hâlâ bedelsiz üretilen oyuncu alıyor; YZ genç planı yok.

**Avrupa, basın, ekranlar (D9–D11)**
- Yetişmiş oyuncu kuralı uygulanmıyor; ön eleme tek play-off turu; ertelenen lig maçı yok.
- Kullanıcının alımında ayrı sağlık kontrolü adımı yok.
- Karşılaştırma: geçmişte ödenmiş bonservis yıllık maliyete girmez; başka oyuncuda maliyet 3 yıla bölünür; ilk sezonda geçen sezon
  dakikası bilinmez.
- Transfer masası: maliyet satırları sözleşmenin bugün başladığını varsayar; ücret oyuncunun açılış talebinden gelir; değer aralığını
  bilgi sisi ayrıca genişletmez.
- Rakip analizi yalnız bu sezonun maçları ve kayıtlı verilerle; risk sayıları yalnız doğrudan katsayılı önlemlerde; giriş yalnız maç
  önü kartından.

## Başarısız / değiştirilen testler

Kaynak: kabul ajanının tam koşuları (ilk koşu 160 dosya, 12 kırık; katsayı dondurulduktan sonraki koşu 161 dosya) ve koordinatörün
son düzenlemesi. Hiçbir eşik ya da denge aralığı gevşetilmedi.

**Kural değiştiği için beklentisi V4 kuralına çevrilen testler**

| Test | Neden | Yapılan |
|---|---|---|
| `src/engine/transfer/offers.test.ts` › geçersiz teklifler | V4'te dönem kapalıyken transfer teklifi reddedilmiyor, planlı geçiş olarak kabul ediliyor | Kapalı dönemde kiralık → `windowClosed`; transfer → `pending`. Ayrıntı `planned.test.ts` |
| `src/engine/world/startStatus.test.ts` | `startRoster` katılış tarihini `packJoin` ile okuyor; başlangıçtan sonra katılan 8 oyuncu "henüz gelmedi" sayılıyor | Denetim motorun kullandığı fonksiyonla yazıldı |

**Ön koşulu V4 dünyasında oluşmayan senaryo testleri** (beklenti aynı, ön koşul açıkça kuruldu)

| Test | Neden | Yapılan |
|---|---|---|
| `src/engine/match/shootout.test.ts` › yedek kaleci | Eski tohumda ilk kaleci 41. dakikada sakatlanıp değişiyor, penaltılarda yedek kaleci kalmıyor | **Tohum değişti:** `'pen-kaleci'` → `'pen-kaleci-1'` (ön koşulu sağlayan ilk tohum, `findSeed` ile); ön koşul `hasBenchKeeper` ile açıkça denetleniyor |
| `src/engine/transfer/medical.test.ts` › son gün teklifi | İstenen alıcı türü V4 dünyasında yok | Alıcı motor kuralına göre seçiliyor, kural (`ortalama − 2 ≤ CA`) açıkça doğrulanıyor |
| `src/engine/career/boardReview.test.ts` | Tohumda Avrupa sonucu yönetim hedefine eşit çıktı | `euroGoal` sonuçtan bir kademe farklı kuruluyor |
| `src/engine/comp/awardsFlow.test.ts` (2 test) | Gol kralı sezon içinde kulüp değiştirmişti; süzgeç bunu yakalamıyordu | Süzgece testin yazılı niyeti açıkça eklendi |

**Örneklemi büyütülen ya da ölçüsü değiştirilen testler**

| Test | Neden | Yapılan |
|---|---|---|
| `tests/veri/rol.test.ts` › kaleci süpürme | 48 maçta fark GA'ya girmedi | Bütün lig (612 maç); yön iddiası aynı. Ölçüm +0,042 ± 0,042 (sınırda) |
| `tests/veri/dizilis-davranis.test.ts` › aile çiftleri | 48 çiftte 5-3-2 ile 4-1-3-2 ayrışmadı | Hızlı kip 96 çift |
| `tests/veri/dizilis-davranis.test.ts` › 3-1-4-2 dış bant, dar savunma | Sabit eşik tekil ortalamaya bakıyordu | Eşli fark + %95 GA (alt sınır > 0). Tam kip 82 / 82 |
| `src/engine/career/returnLeg.test.ts` › kapatılan kanat | 32 tohumda eşiğin altında, yön aynı | 64 tohum (276 / 325); eşik aynı (×0,9) |
| `src/engine/sim/quick.test.ts` › gol / ev / beraberlik oranları | Tek sezonda ev galibiyeti 0,5049 (üst sınır 0,5); üç başka sezon 0,449–0,462 | Dört sezonluk havuz (2.448 maç); **tohum değişmedi, tohum eklendi**. Eşikler aynı |
| `src/worker/host.test.ts` › yükle → ilerle | Yük altında 30 sn süreyi aştı | Açık 90 sn süre |

**Altın değerler ve örnek kayıt**

| Yer | Eski | Yeni |
|---|---|---|
| `sim.test.ts` yeni oyun durum özeti | `b0908f676766dc3e8d7e9e941435e6b3` | `f9885a582e63deaf241499bc4589e412` |
| `sim.test.ts` ilerleme belirlenimciliği | `90ca67918320ff3bd66469991106ab8e` | `a2f9412b7fe2855ce18dae357ab5b092` |
| `tests/fixtures/*` (3 test) | v19 örneği yoktu | `tests/fixtures/saves/v19.json` üretildi |

Altın değerin değişme nedeni kasıtlı V4 davranışıdır: tarihli transfer ve planlı geçiş, ödeme defteri, V4 fiyatlama, ücret yapısı
(`slotWeight` 0,5 → 1), hoca üslubu, kulüp kimliği, yolculuk, basın masası, maç sayaçları (21 → 25), `startRoster` `packJoin`, yedek
kulübesi doldurma, taksit düzeltmesi. `hash.test`, `rng.test`, `detMath.test` altınları değişmedi.

**Kimlik testinden çıkarılan iddia** (`src/engine/transfer/identity.test.ts` › C8 kimlikler). Kabul koşusunda kırık kalan tek test.
Önce testin kendi çift sayım hatası düzeltildi (alım sayıları 200 / 228 → doğru sayımla 104 / 121). Sonra da kırıktı: test,
geliştir-sat kulüplerinin yıldız kulüplerinden daha düşük ortalama bonservis ödediğini iddia ediyordu; üç tohumda da tersi çıktı
(`c8-sezonlar` 1,90 M€ ↔ 1,40 M€; `c8-b` 2,04 ↔ 1,83; `c8-c` 1,80 ↔ 1,48 M€). İki grupta da ortanca 0 (alımların çoğu bedelsiz);
ortalamayı birkaç büyük alım belirliyor (kabul ajanının ek ölçümünde en büyük alım 62 M€ ↔ 43 M€). Koordinatör bedel iddiasını assert'ten çıkardı; değer yalnız
yazdırılıyor ve nedeni testte yazılı. Yaş (27,56 < 29,00) ve altyapı süresi (%1,28 > %1,01) iddiaları sürüyor. Bu bedel iddiası
kullanıcının isteğinde yoktu; uygulayan ajanın kendi varsayımıydı. Bulgu "Bilinen sorunlar"da.

Not: kabul ajanı ölçüm betikleri için `npx vite-node` çalıştırdı; npx önbelleğe `vite-node@6.0.0` indirdi (ağ kullanımı; projeye
bağımlılık eklenmedi). Brifteki "ağ kullanma" kuralına aykırıydı, istemeden oldu.

## Erişilemeyen kaynaklar

Ağ yalnız izin listesindeki adreslere açık. Durum üç türlü:

- **Erişilebilir, ama V4'te yeni veri sorgusu yapılmadı:** federasyon sitesi, KAP, çevrimiçi ansiklopedi ve bağlı veri. Paketteki
  kayıtlar V3'te bu kaynaklardan alınmıştı. V4'te yeni sorgu yapılmamasının nedeni ağ engeli değil, koordinatörün görev ajanlarına
  verdiği "ağ kullanma" kuralıdır. Bu kaynakların kullanım koşulları 2026-12-14'te okundu (KAP'ta koşul sayfası bulunamadı).
- **İzin listesinde, istek başarısız:** UEFA sitesi (üç denemede yanıt vermedi; koşulları okunamadı).
- **İzin listesinde değil:** kulüp siteleri, UEFA dışındaki Avrupa lig ve federasyon siteleri, izinli istatistik sağlayıcılar, basın
  siteleri.

Okunan koşullardan çıkan açık karar: federasyon sitesinin koşulları bilgilerin ticari amaçla kullanılmasını ve içeriğin izin
alınmadan değiştirilip dağıtılmasını yasaklıyor; paket ise bu kaynaktan türetilmiş 1.514 alan hücresi ve 598 sözleşme kaydı
taşıyor. Ücretsiz oyunun ve mağaza dağıtımının bu yasağa girip girmediği belirsiz; ya izin istenmeli ya da bu kayıtlar paketten
çıkarılmalı (kullanıcı kararı). KAP kaynaklı 53 sözleşme kaydı için yazılı koşul bulunamadı; bu da açık karar. Ansiklopedi (CC
BY-SA; paket metin değil olgu taşıyor) ve bağlı veri (CC0) için çatışma görülmedi. Ayrıntı: `docs/V4-VERI-DENETIM.md` A2 §5.

Tahmin kalan alanlar:

- bütün özellik puanları ve potansiyeller (296.005 özellik hücresinin %100'ü model tahmini);
- maç istatistiğine dayalı her şey: istatistikten hesaplanan özellik (0), istatistiğe dayalı oyun profili (0), hız ölçümü;
- sözleşmelerin %93,1'i ve ücretlerin %99'u (açıklanmış: 362 sözleşme, 33 ücret);
- Avrupa'da resmî kimlik, sözleşme ve ücret doğrulaması;
- kupa kurallarının kaynağı (bütün başlıklar "Tahmin").

Ayrıntı ve içe aktarma örneği: `docs/V4-VERI-DENETIM.md`, "Erişilemeyen kaynaklar" ve "İçe aktarma örneği".

## Bilinen sorunlar

**Düzeltilenler (bu turda bulundu)**
- Taksit takvimi: kalan tutar ayrı satırlarda aynı anda ödeniyordu; ilk ay iki kez ödeme çıkıyor, borç erken bitiyordu. Düzeltildi:
  kalan ilk taksitle ödenir, takvim tam N ay sürer (`transfer/deal.ts` `installmentParts`; test `deal.test.ts` "taksit takvimi").
- Sezon devrinde yeniden kurulan bütçeye eski sezonda ayrılmış tutar geri yazılıyordu (aynı para iki kez). Artık iade yalnız ayrıldığı
  sezonun bütçesine (B4).
- Başka kulübün oyuncusunun gizli ayrılma isteği basın tahminine sızıyordu; düzeltildi, testi eklendi (D10).
- Eksik anlatım anahtarları `ev.coach.revert` ve `ev.coach.planMemo` eklendi (tr ve en).
- Kayıt boyutu (havuzlu dünya): sezon sonu kesiti 20 MiB'ı aşıyordu (20,12 MiB); yazım biçimi küçültüldü (yukarıda).
- Denge zamanlama ölçütleri: sessiz makinede 8 ölçüt dışarıdaydı; hızlandırmalardan sonra 7'si güvenle aralıkta (yukarıda).
- Raporlarda federasyon, KAP ve ansiklopedi için "ağ erişimi yok" yazıyordu; bu adresler erişilebilirdi. Düzeltildi, koşullar okundu.

**Açık**
- **Veri kaynağı koşulları.** Federasyon sitesinin koşulları ticari kullanımı ve izinsiz değiştirip dağıtmayı yasaklıyor; paket bu
  kaynaktan türetilmiş 1.514 alan hücresi ve 598 sözleşme kaydı taşıyor. KAP için yazılı koşul bulunamadı. İkisi de kullanıcı kararı
  (izin istemek ya da kayıtları çıkarmak); mağazada yayın öncesi çözülmeli.
- **Bir zamanlama ölçütü güvenilir tutmuyor.** "Hızlı mod en yavaş hafta" (sınır 330 ms) hızlandırmadan sonraki altı koşunun
  dördünde dışarıda (365–397 ms), ikisinde içeride (294 ve 311 ms). Belirleyen hafta koşunun ilk lig maç haftası. V3 bugün aynı
  makinede 344 ms. Bu yüzden `npm run balance` ve CI'daki denge adımı koşudan koşuya kırılabilir.
- **Kaleci etkisi zayıf.** Süpürücü − çizgi kalecisi: yüksek hatta süpürme +0,042 ± 0,042 (alt sınır ≈ 0), derin hatta +0,031 ±
  0,035 (anlamsız). Geliştirmenin başında +0,090 ± 0,047 idi. Motor ayarı değiştirilmedi.
- **Kulüp kimliği büyük alımları kısmıyor.** Geliştir-sat kimliği daha genç oyuncu aldırıyor, ama ortalama bonservis yıldız
  kulüplerinden yüksek (1,90 ↔ 1,40 M€, üç tohumda aynı yön); birkaç büyük tekil alım (62 M€'ya kadar) engellenmiyor. Testteki bedel
  iddiası çıkarıldı (yukarıda). Düzeltmek transfer YZ'sini değiştirir; dokunulmadı.
- **"Bütçeye uyanlar" süzgeci transfer masasıyla tutarsız** (`views/squad.ts` `searchView`): süzgeç piyasa değeri ve oyuncu düzeyi
  talebiyle eliyor, masa satıcının istediği paketi (`market.asking`) ve açılış ücretini (`openingAsk`) kullanıyor. Süzgeçte "uyar"
  görünen oyuncu için masa "Paket transfer bütçesini aşıyor" diyebiliyor.
- **Bütçe aşımında "teklif gönder" düğmesi etkin.** Tıklanınca motor reddediyor ve uyarı çıkıyor (sessiz değil), ama masa
  "gönderilemez" derken düğme pasif değil.
- **Sayım kutusu yeni oyun ekranında değil**, Kulüp → Oyun sekmesinde.
- **Başlangıçtan sonra tam tarihle katılan 8 paket oyuncusu** başlangıç dünyasında yok ve geliş kaydı olmadığı için sonradan da
  gelmiyor (gerçek takvim açıkken de). Bilerek yapıldığı belgelenmedi.
- **YZ diziliş varyantı seçmez**; YZ takımları hep temel yerleşimi kullanır.
- **Rakip hoca yalnız kanat kapatmayı geri alabilir.** Pasöre baskı ve karşı kanadı kullanma tepkileri motorda yok.
- **Hafif kulüpler hâlâ bedelsiz üretilen oyuncu alıyor**: havuzlu dünyada her sezon yaklaşık 220–230 oyuncu dünya dışından geliyor.
- **İkiz dizilişler dengeli planda aynı**: 4-3-3 / 4-1-2-3 ve 3-4-1-2 / 5-2-1-2 dengeli planda 0 / 15 ölçüde ayrışıyor; yalnız atak
  planında farklılar.
- **Maaş alt grupları bandın dışında**: tek ülkede 2. kademe ve en yoksul çeyrek %71–73; altı ülkede 2. çeyrek %43,6–44,7 (V4-UZUN
  §4.3). Kullanıcı isteği gereği zorlanmadı.
- **Telefonda hız ölçülmedi.** Bütün süre ölçümleri geliştirme makinesinde; hızlanmanın büyük kısmı test ortamına özgü.
- `npm run audit:data` başlangıç sayımı için `worldCensus`'u çağırmıyor (`startStatus` kullanıyor); "rapor ile ekran aynı sorgu"
  koşulu rapor tarafında açık.
- Diziliş ölçüm tabloları son motor değişikliklerinden önce alındı (son motorla tam kip 82 / 82 geçti, tablolar yeniden yazılmadı).
- Ham uzun koşu dosyaları (`long-results/`) `.gitignore` içinde; raporlar ve rol / hoca / üretilen oyuncu ölçümleri `docs/v4-olcum/`
  altında.
- Kullanıcının maaş bütçesi kuralı haftalık ücrete, YZ'ninki beklenen primli yüke bakıyor.
- Paketteki bazı kaynak adreslerinin metninde gerçek ad geçiyor (adres değiştirilemez).

## Kalan en büyük üç sorun

Kanıta göre önerilen sıralama (koordinatör düzenleyebilir).

**1. Veri hâlâ büyük ölçüde tahmin ve kaynak izni açık.** V4'te yeni gerçek veri alınmadı (maç istatistiği sağlayıcıları izin listesinde değil; açık
kaynaklara yeni sorgu yapılmadı): 296.005 özellik hücresinin %100'ü, sözleşmelerin
%93'ü, ücretlerin %99'u model tahmini; 173 oyun profilinin hepsi editör değerlendirmesi, maç istatistiğinden profil 0. V4 bunu
dürüstçe etiketliyor ve içe aktarma aracını hazırladı, ama isteğin özü olan "gerçek oyuncu kimliği" verisi gelmedikçe profil ve
rol farkları gerçek oyuncuları değil, tahminleri yansıtıyor. Üstüne, paketteki resmî kayıtların ana kaynağı olan federasyon sitesi
ticari kullanımı ve izinsiz dağıtımı yasaklıyor; izin alınmadan ya da kayıtlar çıkarılmadan mağazada yayın risklidir.

**2. Transfer pazarı kimliği ve hafif kulüpleri tam dizginlemiyor.** Kulüp kimliği kimin alındığını değiştiriyor (daha genç), ama
geliştir-sat kulüplerinin tek büyük alımlarını kısmıyor (ortalama bonservis yıldız kulüplerinden yüksek). Hafif kıta kulüpleri her
sezon 220–230 oyuncuyu dünya dışından bedelsiz alıyor ve kıta kupalarında son 8'in yaklaşık %79'unu oluşturuyor. Kullanıcı tarafında
da "bütçeye uyanlar" süzgeci masayla tutarsız. Üçü aynı yere işaret ediyor: transfer YZ'sinin harcama sınırları kimliğe ve bütçeye
yeterince bağlı değil.

**3. Maç tarafında bazı farklar sığ.** İki kaleci tipi neredeyse ayrışmıyor (süpürme farkı +0,042 ± 0,042); rakip hoca yalnız kanat
kapatma tepkisini deneyip geri alabiliyor; YZ takımları diziliş varyantı seçmiyor; ikiz dizilişler dengeli planda aynı davranıyor.
Santrfor, kanat ve bek profilleri ölçülebilir fark üretiyor, ama gol farkına yansıması anlamlı değil. Ayrıca hız yalnız geliştirme
makinesinde ölçüldü; telefonda ölçüm yok ve bir zamanlama ölçütü (hızlı mod en yavaş hafta) koşuların çoğunda sınırın dışında.
