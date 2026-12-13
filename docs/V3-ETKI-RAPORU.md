# V3 etki raporu: özellikler, alışkanlıklar, kişilik

Bu dosyayı `npm run audit:effects` üretir (elle düzenlenmez). Maç sayısı: 612 lig maçı, aynı tohum.
Her satır, ev sahibi takımın yalnızca o özelliği (ya da alışkanlığı) değiştirilerek aynı maçların yeniden
oynanmasıyla ölçülür; hücreler değişikliğin **maç başına ortalama farkıdır** (· = fark yok). Kondisyon
maç sonundaki ortalama (0–100), sakatlık maçta sakatlanan oyuncu sayısıdır.

Taban (değişikliksiz): Atılan gol 1,57 · Yenen gol 1,07 · xG 1,41 · Şut 14,5 · Pas % 74,8 · Top kapma 28,7 · Faul 12,3 · Kart 2,20 · Kurtarış 3,1 · Kondisyon 84,7 · Sakatlık 0,19.

Gürültü: maçlar ilk farklı olaydan sonra ayrıştığı için "Atılan gol" ve "Yenen gol" sütunlarında yaklaşık ±0,15
içinde kalan farklar (iki standart hata) rastlantı olabilir; şut, top kapma, faul, kart ve kondisyon sütunları daha kararlıdır.

## 1. Özellikler (54)

Değişiklik: ev sahibinin bütün oyuncularında özellik +4 (1–20 ölçeğinde; içeride +40, en çok 20).

| | Atılan gol | Yenen gol | xG | Şut | Pas % | Top kapma | Faul | Kart | Kurtarış | Kondisyon | Sakatlık |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Bitiricilik | +0,11 | +0,02 | -0,01 | -0,1 | -0,1 | · | +0,1 | · | · | · | · |
| Uzaktan şut | · | · | · | · | · | · | +0,1 | +0,01 | · | · | · |
| Kısa pas | +0,04 | +0,01 | +0,04 | +0,5 | +0,5 | -0,1 | -0,1 | +0,04 | -0,1 | +0,1 | -0,02 |
| Orta açma | · | +0,02 | +0,03 | +0,4 | -0,1 | · | · | +0,12 | +0,1 | · | -0,01 |
| Dripling | +0,04 | +0,04 | +0,04 | +0,5 | -0,2 | -0,2 | -0,1 | +0,05 | -0,1 | · | -0,01 |
| İlk dokunuş | +0,01 | · | +0,01 | +0,1 | +0,3 | -0,4 | -0,1 | · | +0,1 | +0,1 | · |
| Top kapma | -0,06 | +0,02 | -0,01 | · | -0,2 | +1,5 | -0,1 | +0,09 | -0,1 | · | +0,02 |
| Markaj | -0,06 | · | +0,02 | +0,4 | -0,1 | -0,8 | -0,2 | +0,16 | -0,1 | · | -0,02 |
| Kafa vuruşu | +0,05 | -0,08 | +0,04 | +0,7 | +0,1 | -0,6 | -0,2 | +0,07 | -0,1 | · | -0,03 |
| Frikik | +0,02 | · | · | · | · | · | · | · | · | · | · |
| Karar verme | +0,07 | -0,03 | +0,05 | +0,5 | +0,1 | -0,8 | -0,3 | -0,02 | -0,1 | +0,1 | · |
| Soğukkanlılık | +0,07 | -0,01 | +0,03 | +0,3 | · | -0,2 | -0,2 | +0,05 | · | · | -0,01 |
| Pozisyon alma | -0,01 | -0,14 | +0,03 | +0,4 | -0,2 | · | -0,3 | +0,04 | -0,2 | · | · |
| Topsuz koşu | +0,03 | -0,02 | +0,04 | +0,4 | +0,3 | -0,2 | -0,1 | +0,05 | · | +0,1 | -0,01 |
| Vizyon | +0,04 | +0,04 | +0,08 | +0,6 | +0,4 | -0,2 | -0,2 | +0,05 | · | · | -0,02 |
| Çalışkanlık | +0,03 | +0,03 | +0,01 | +0,1 | -0,1 | +0,2 | -0,2 | -0,01 | · | · | -0,02 |
| Takım oyunu | +0,05 | · | +0,01 | +0,1 | · | -0,1 | -0,2 | · | · | · | · |
| Agresiflik | · | +0,07 | -0,06 | -0,2 | · | -1,0 | +1,9 | +0,48 | · | · | -0,03 |
| Maksimum hız | -0,04 | · | +0,03 | +0,3 | -0,1 | +0,2 | +0,1 | +0,13 | -0,1 | · | -0,01 |
| Hızlanma | +0,03 | -0,01 | +0,03 | +0,2 | -0,1 | -0,2 | +0,1 | +0,06 | +0,1 | · | -0,02 |
| Dayanıklılık | · | · | · | · | · | · | -0,1 | · | · | +1,7 | -0,02 |
| Güç | -0,01 | -0,02 | +0,03 | +0,2 | +0,1 | +0,1 | -0,2 | +0,02 | -0,1 | · | -0,03 |
| Zıplama | -0,05 | +0,01 | +0,02 | +0,4 | · | -0,4 | -0,1 | +0,07 | · | · | -0,02 |
| Çeviklik | · | -0,01 | +0,02 | +0,2 | -0,1 | -0,1 | +0,1 | +0,02 | · | · | -0,01 |
| Refleks | +0,01 | -0,09 | · | · | · | +0,2 | · | +0,02 | +0,1 | · | · |
| Top tutma | +0,01 | -0,01 | · | · | · | +0,1 | · | +0,01 | · | · | · |
| Bire bir | +0,01 | -0,05 | · | · | · | +0,1 | · | +0,03 | +0,1 | · | · |
| Hava hâkimiyeti | +0,02 | · | · | -0,1 | · | · | +0,1 | +0,05 | · | · | +0,01 |
| Top dağıtımı | +0,02 | -0,01 | · | · | · | +0,1 | · | +0,02 | · | · | · |
| Şut gücü | +0,01 | · | · | -0,1 | · | +0,1 | +0,1 | +0,02 | · | · | · |
| Top kontrolü | +0,01 | · | +0,04 | +0,4 | +0,2 | -0,3 | · | +0,02 | · | +0,1 | · |
| Uzun pas | +0,02 | · | +0,02 | +0,3 | +0,2 | -0,2 | · | +0,05 | · | +0,1 | -0,01 |
| Ara pası | +0,03 | -0,01 | +0,04 | +0,2 | +0,1 | · | · | +0,04 | · | · | -0,01 |
| Penaltı | · | · | · | · | · | · | · | +0,01 | · | · | · |
| Korner | +0,03 | · | +0,01 | +0,1 | · | +0,1 | · | +0,05 | -0,1 | · | -0,01 |
| Kayarak müdahale | · | -0,01 | -0,01 | · | -0,1 | +0,5 | · | +0,03 | · | · | -0,01 |
| Teknik kapasite | +0,05 | +0,01 | +0,04 | +0,4 | +0,1 | -0,3 | -0,1 | +0,04 | · | +0,1 | -0,01 |
| Denge | +0,01 | -0,01 | +0,04 | +0,3 | +0,1 | -0,2 | -0,1 | -0,01 | · | · | · |
| Doğal kondisyon | -0,02 | · | · | +0,1 | · | -0,1 | · | +0,03 | · | +0,8 | -0,01 |
| Fiziksel mücadele | · | +0,02 | -0,01 | -0,1 | · | +0,1 | +0,4 | +0,13 | · | · | -0,03 |
| Konsantrasyon | +0,03 | -0,03 | +0,02 | +0,3 | -0,1 | -0,4 | -0,4 | +0,11 | -0,1 | · | -0,01 |
| Liderlik | +0,04 | · | +0,01 | · | · | · | -0,1 | +0,01 | · | · | -0,01 |
| Yaratıcılık | · | -0,01 | +0,01 | · | -0,1 | · | · | +0,02 | · | · | · |
| Cesaret | -0,02 | -0,05 | +0,03 | +0,2 | +0,1 | +0,2 | -0,2 | +0,02 | -0,1 | · | -0,03 |
| Sezgi | +0,06 | -0,07 | +0,04 | +0,4 | · | -0,3 | -0,1 | +0,15 | -0,2 | +0,1 | · |
| Kararlılık | +0,04 | · | +0,01 | · | · | · | -0,1 | +0,01 | -0,1 | · | -0,01 |
| Taktik disiplin | · | +0,10 | -0,01 | · | -0,2 | -0,3 | +0,1 | +0,17 | · | · | -0,05 |
| Baskı altında performans | · | · | · | · | · | · | · | · | · | · | · |
| Yan toplar | +0,01 | · | · | · | · | · | +0,1 | +0,03 | · | · | +0,01 |
| Pozisyon alma (kaleci) | · | -0,01 | · | · | · | · | · | · | · | · | · |
| Kaleden çıkış | · | -0,04 | +0,01 | · | · | +0,1 | · | +0,03 | · | · | · |
| Ayakla oyun | +0,02 | · | · | · | · | · | · | +0,03 | · | · | · |
| Penaltı kurtarma | · | -0,01 | · | · | · | · | · | · | · | · | · |
| Sakatlığa yatkınlık (gizli, +6) | +0,01 | +0,01 | · | · | · | -0,1 | -0,1 | -0,07 | · | · | +0,07 |

Bazı özelliklerin etkisi seyrek olaylara bağlıdır (penaltı, serbest vuruş, kalecinin oyun kurması): 612 maçta küçük
ya da sıfır görünebilir. Her özelliğin en az bir kararı değiştirdiği ayrıca `src/engine/match/attrEffect.test.ts`
içinde sınanır.

## 2. Alışkanlıklar (36)

Değişiklik: alışkanlık ev sahibinin sahadaki bütün oyuncularına eklenir (çelişen alışkanlık çıkarılır). Kaleci
alışkanlıkları yalnız kalecide, öteki alışkanlıklar kalecide etkisizdir; talimat ve disiplinle etkileşim
`src/engine/match/habits.test.ts` içinde sınanır.

| | Atılan gol | Yenen gol | xG | Şut | Pas % | Top kapma | Faul | Kart | Kurtarış | Kondisyon | Sakatlık |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| İçeri kat eder | +0,02 | +0,02 | +0,02 | +0,6 | +0,6 | · | · | +0,07 | +0,2 | · | -0,05 |
| Çizgiye iner | -0,15 | +0,10 | -0,04 | -0,7 | -0,7 | +0,3 | -0,3 | +0,17 | +0,2 | · | -0,02 |
| Savunma arkasına koşar | -0,06 | +0,09 | · | +0,1 | -0,2 | -0,5 | · | +0,14 | +0,1 | · | +0,01 |
| Sırtı dönük oynar | +0,07 | -0,05 | +0,04 | +0,3 | +0,1 | -0,1 | -0,1 | +0,08 | · | · | -0,03 |
| Uzaktan şut dener | · | +0,03 | +0,01 | +1,0 | -0,2 | -0,1 | · | +0,08 | +0,1 | · | -0,03 |
| İlk fırsatta şut çeker | · | +0,02 | · | +0,7 | -0,2 | +0,1 | -0,1 | +0,10 | -0,1 | · | -0,03 |
| Aşırtma dener | · | -0,01 | · | -0,1 | -0,1 | -0,1 | +0,1 | +0,04 | · | · | -0,02 |
| Tek pas oynar | -0,06 | +0,06 | · | +0,3 | -0,2 | -0,7 | · | +0,21 | · | · | -0,06 |
| Riskli pas dener | +0,01 | +0,04 | +0,10 | +0,1 | -0,4 | · | -0,2 | +0,08 | +0,1 | · | -0,04 |
| Oyunun temposunu belirler | -0,01 | +0,03 | · | · | · | -0,4 | · | +0,06 | · | · | -0,03 |
| Topla geriden çıkar | -0,04 | +0,07 | +0,02 | -0,2 | +1,6 | -0,6 | -0,4 | +0,07 | · | +0,1 | -0,01 |
| Sık bindirme yapar | -0,10 | +0,03 | -0,04 | -0,4 | -0,5 | -0,2 | +0,1 | +0,18 | +0,2 | -0,8 | -0,03 |
| Ceza sahasına geç koşar | +0,04 | -0,01 | · | -0,1 | · | -0,2 | +0,2 | +0,06 | +0,1 | · | -0,02 |
| Yakın markaj yapar | +0,01 | +0,02 | +0,01 | +0,1 | -0,2 | -0,2 | +0,2 | +0,14 | · | · | -0,02 |
| Kayarak müdahale eder | · | -0,01 | -0,03 | -0,2 | -0,1 | · | +0,7 | +0,19 | · | · | -0,01 |
| Sık yön değiştirir | -0,08 | +0,05 | -0,01 | · | · | +0,1 | -0,1 | +0,26 | -0,1 | +0,1 | -0,02 |
| Dar alanda dripling yapar | · | +0,01 | +0,03 | +0,2 | · | -0,5 | +0,1 | +0,02 | +0,1 | · | -0,02 |
| Topu ayağında tutar | -0,12 | +0,06 | -0,06 | -0,4 | · | +0,1 | +0,1 | +0,28 | · | +0,1 | -0,02 |
| Oyunun yönünü değiştirir | -0,04 | +0,03 | +0,01 | +0,1 | -1,6 | · | · | +0,10 | +0,1 | · | -0,04 |
| Savunma arkasını süpürür | · | -0,01 | · | -0,2 | -0,2 | -0,1 | +0,1 | +0,03 | · | · | -0,02 |
| Yoğun baskı yapar | -0,02 | -0,05 | · | +0,1 | -0,2 | -0,4 | -0,2 | +0,12 | +0,2 | -0,8 | -0,03 |
| Geride kalır | -0,05 | -0,05 | -0,02 | -0,2 | -0,2 | -0,1 | +0,1 | +0,08 | · | +0,5 | · |
| Hücuma katılır | -0,15 | -0,01 | -0,02 | +0,2 | · | -0,3 | +0,1 | +0,09 | · | -0,7 | -0,03 |
| Aceleci müdahaleye girer | -0,03 | +0,04 | -0,06 | -0,3 | -0,1 | -0,6 | +1,4 | +0,34 | +0,1 | +0,1 | -0,02 |
| Topla ileri taşır | -0,15 | +0,04 | -0,05 | -0,4 | · | +0,3 | · | +0,12 | +0,1 | -0,4 | -0,05 |
| Basit oynar | -0,22 | +0,04 | -0,15 | -0,4 | +0,1 | -0,7 | · | +0,23 | · | · | -0,04 |
| Erken orta açar | -0,14 | +0,05 | · | -0,1 | -0,4 | -0,3 | · | +0,19 | · | · | -0,02 |
| Hava toplarına iddialı gider | · | +0,01 | +0,01 | · | · | -0,3 | · | +0,06 | · | · | -0,02 |
| Gösteriş hareketleri dener | -0,03 | +0,04 | · | -0,2 | -0,1 | +0,2 | -0,1 | +0,11 | · | +0,1 | -0,02 |
| Plase vuruş yapar | -0,01 | +0,01 | -0,02 | -0,2 | -0,1 | -0,1 | +0,2 | +0,05 | · | · | -0,02 |
| Sert vuruş yapar | -0,08 | +0,01 | -0,03 | -0,2 | · | -0,2 | · | -0,03 | +0,1 | · | -0,01 |
| Topu almak için geriye gelir | -0,04 | +0,03 | -0,01 | -0,3 | -0,3 | · | -0,2 | +0,19 | · | +0,1 | · |
| Kanatlara açılır | -0,11 | +0,07 | -0,03 | -0,3 | -0,7 | +0,1 | · | +0,17 | · | · | -0,03 |
| Topu hızlı oyuna sokar | -0,05 | +0,11 | -0,02 | +0,2 | -1,7 | +0,1 | +0,1 | +0,16 | · | · | -0,01 |
| Yumruklamayı tercih eder | +0,02 | -0,01 | +0,01 | +0,1 | -0,1 | · | +0,2 | -0,02 | · | +0,1 | -0,01 |
| Hakemle tartışır | · | -0,01 | -0,01 | · | · | -0,1 | · | +0,76 | +0,1 | +0,1 | -0,02 |

## 3. Kişilik (12)

Her özellik tek başına 4 / 11 / 18 yapılır (öteki on biri 11). Çarpanlarda 1 = etkisiz; kaymalarda 0 = etkisiz.
Maç içi etkiler (istikrar → form sapması, sportmenlik → faul ve kart, baskı altında performans → son dakika ve
penaltı) ilk tabloda ve `src/engine/player/personality.test.ts` içinde ölçülür.

| Özellik | Etki | 4 | 11 | 18 |
|---|---|---:|---:|---:|
| Sadakat | Ücret talebi (kendi kulübünde kalırken) | 1,056 | 1,000 | 0,944 |
| Sadakat | Ücret talebi (başka kulübe geçerken) | 0,944 | 1,000 | 1,056 |
| Sadakat | İlgi eşiği kayması (itibar oranı) | -0,042 | 0,000 | 0,042 |
| Sadakat | Ayrılma isteği eşiği kayması | 4,200 | 0,000 | -4,200 |
| Hırs | Gelişim çarpanı (20 yaş) | 0,965 | 1,000 | 1,035 |
| Hırs | Gelişim çarpanı (20 yaş, yeni ülkede) | 0,965 | 1,000 | 1,035 |
| Hırs | Küçük kulübe geçişte talep artışı çarpanı | 0,650 | 1,000 | 1,350 |
| Hırs | İlgi eşiği kayması (itibar oranı) | -0,042 | 0,000 | 0,042 |
| Hırs | Transfer seçimi: kulüp düzeyi ağırlığı | 0,755 | 1,000 | 1,245 |
| Hırs | Sonuçlara duyarlılık çarpanı | 0,790 | 1,000 | 1,210 |
| Büyük maç karakteri | Büyük maçta form çarpanı | 0,965 | 1,000 | 1,035 |
| Adaptasyon | Gelişim çarpanı (20 yaş, yeni ülkede) | 0,930 | 1,000 | 1,070 |
| Adaptasyon | Yeni ülkede moral etkisi | -6,800 | -4,000 | -1,200 |
| Medyayla ilişki | Basındaki söze tepki kayması | -4,200 | 0,000 | 4,200 |
| Takım arkadaşlarıyla uyum | Lider ve takım havası etkisi çarpanı | 0,720 | 1,000 | 1,280 |
| Yedek kalmaya tolerans | Transfer seçimi: forma süresi ağırlığı | 1,210 | 1,000 | 0,790 |
| Yedek kalmaya tolerans | Yedek kalma şikâyeti çarpanı | 1,350 | 1,000 | 0,650 |
| Para önceliği | Ücret talebi (kendi kulübünde kalırken) | 0,930 | 1,000 | 1,070 |
| Para önceliği | Ücret talebi (başka kulübe geçerken) | 0,930 | 1,000 | 1,070 |
| Para önceliği | Pazarlık sabrı kayması (tur) | 1,000 | 0,000 | -1,000 |
| Para önceliği | Transfer seçimi: para ağırlığı | 0,755 | 1,000 | 1,245 |
| Para önceliği | Maaş kıyası moral çarpanı | 0,650 | 1,000 | 1,350 |
