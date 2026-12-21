# V3 etki raporu: özellikler, alışkanlıklar, kişilik

Bu dosyayı `npm run audit:effects` üretir (elle düzenlenmez). Maç sayısı: 612 lig maçı, aynı tohum.
Her satır, ev sahibi takımın yalnızca o özelliği (ya da alışkanlığı) değiştirilerek aynı maçların yeniden
oynanmasıyla ölçülür; hücreler değişikliğin **maç başına ortalama farkıdır** (· = fark yok). Kondisyon
maç sonundaki ortalama (0–100), sakatlık maçta sakatlanan oyuncu sayısıdır.

Taban (değişikliksiz): Atılan gol 1,53 · Yenen gol 1,08 · xG 1,40 · Şut 14,7 · Pas % 74,7 · Top kapma 28,5 · Faul 12,2 · Kart 2,25 · Kurtarış 3,2 · Kondisyon 84,3 · Sakatlık 0,18.

Gürültü: maçlar ilk farklı olaydan sonra ayrıştığı için "Atılan gol" ve "Yenen gol" sütunlarında yaklaşık ±0,15
içinde kalan farklar (iki standart hata) rastlantı olabilir; şut, top kapma, faul, kart ve kondisyon sütunları daha kararlıdır.

## 1. Özellikler (54)

Değişiklik: ev sahibinin bütün oyuncularında özellik +4 (1–20 ölçeğinde; içeride +40, en çok 20).

| | Atılan gol | Yenen gol | xG | Şut | Pas % | Top kapma | Faul | Kart | Kurtarış | Kondisyon | Sakatlık |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Bitiricilik | +0,14 | -0,01 | +0,01 | · | · | · | +0,1 | +0,07 | · | +0,1 | -0,01 |
| Uzaktan şut | · | · | · | · | · | · | · | +0,03 | · | · | -0,01 |
| Kısa pas | +0,04 | +0,07 | +0,08 | +0,4 | +0,7 | -0,3 | · | +0,02 | -0,1 | +0,1 | -0,01 |
| Orta açma | +0,01 | +0,04 | +0,02 | +0,2 | · | -0,1 | -0,1 | +0,09 | · | +0,1 | +0,02 |
| Dripling | · | +0,02 | +0,05 | +0,4 | -0,2 | -0,3 | -0,1 | +0,03 | · | +0,1 | -0,01 |
| İlk dokunuş | +0,03 | · | +0,05 | +0,3 | +0,4 | -0,3 | -0,1 | +0,08 | -0,1 | +0,1 | -0,02 |
| Top kapma | +0,04 | -0,04 | +0,03 | +0,1 | · | +1,5 | -0,2 | -0,01 | · | · | · |
| Markaj | +0,07 | -0,03 | +0,04 | +0,3 | -0,1 | -0,7 | -0,2 | +0,13 | -0,2 | · | · |
| Kafa vuruşu | +0,05 | +0,05 | +0,07 | +0,6 | +0,3 | -0,7 | -0,1 | +0,06 | -0,1 | · | -0,03 |
| Frikik | +0,03 | · | · | · | · | · | · | -0,03 | · | · | · |
| Karar verme | +0,12 | -0,04 | +0,09 | +0,5 | +0,2 | -0,3 | -0,2 | +0,04 | -0,2 | +0,2 | -0,01 |
| Soğukkanlılık | +0,14 | +0,04 | +0,04 | +0,2 | +0,1 | -0,3 | · | +0,03 | · | +0,1 | · |
| Pozisyon alma | +0,02 | -0,11 | +0,03 | +0,3 | -0,2 | +0,1 | -0,2 | +0,02 | -0,3 | +0,1 | -0,02 |
| Topsuz koşu | +0,14 | · | +0,07 | +0,4 | +0,3 | -0,1 | -0,1 | -0,02 | -0,1 | +0,2 | -0,02 |
| Vizyon | +0,12 | -0,01 | +0,07 | +0,4 | +0,3 | -0,3 | · | -0,01 | -0,1 | +0,1 | -0,02 |
| Çalışkanlık | +0,01 | +0,04 | · | -0,1 | -0,1 | +0,1 | -0,1 | · | · | · | -0,01 |
| Takım oyunu | +0,04 | -0,01 | · | -0,1 | +0,1 | -0,2 | -0,2 | +0,06 | · | · | -0,03 |
| Agresiflik | +0,05 | +0,05 | +0,02 | -0,1 | · | -1,0 | +1,8 | +0,44 | · | · | -0,01 |
| Maksimum hız | +0,13 | -0,04 | +0,08 | +0,4 | · | · | · | -0,02 | · | +0,1 | +0,01 |
| Hızlanma | +0,10 | +0,01 | +0,06 | +0,2 | · | -0,1 | · | -0,03 | · | +0,1 | · |
| Dayanıklılık | +0,06 | -0,01 | · | -0,1 | +0,1 | -0,1 | -0,2 | -0,05 | · | +2,0 | -0,01 |
| Güç | +0,06 | +0,05 | +0,03 | +0,2 | +0,1 | -0,4 | -0,1 | +0,03 | · | · | -0,02 |
| Zıplama | +0,02 | +0,07 | +0,05 | +0,3 | +0,1 | -0,4 | -0,1 | +0,01 | · | +0,1 | -0,01 |
| Çeviklik | +0,03 | +0,01 | +0,02 | +0,1 | -0,1 | · | -0,1 | -0,10 | · | +0,1 | · |
| Refleks | · | -0,06 | · | · | · | · | · | +0,01 | +0,1 | · | · |
| Top tutma | · | -0,03 | · | · | · | · | · | +0,01 | · | · | +0,01 |
| Bire bir | · | -0,03 | · | · | · | +0,1 | · | +0,01 | +0,1 | · | · |
| Hava hâkimiyeti | · | · | · | -0,1 | · | · | · | · | · | · | · |
| Top dağıtımı | -0,02 | -0,01 | -0,01 | · | +0,1 | · | -0,1 | +0,02 | · | · | · |
| Şut gücü | +0,04 | · | · | · | · | -0,1 | · | +0,04 | · | · | -0,01 |
| Top kontrolü | · | +0,05 | +0,04 | +0,3 | +0,2 | -0,3 | · | · | · | +0,1 | -0,02 |
| Uzun pas | +0,01 | +0,01 | +0,03 | +0,2 | +0,3 | -0,2 | · | +0,01 | · | · | -0,01 |
| Ara pası | +0,07 | +0,02 | +0,04 | +0,1 | · | -0,1 | +0,1 | -0,01 | · | · | · |
| Penaltı | +0,01 | · | · | · | · | -0,1 | · | -0,01 | · | · | · |
| Korner | · | +0,02 | +0,01 | +0,2 | · | -0,1 | · | · | -0,1 | · | -0,01 |
| Kayarak müdahale | -0,01 | · | +0,01 | · | · | +0,2 | -0,1 | -0,04 | · | · | · |
| Teknik kapasite | +0,05 | +0,02 | +0,04 | +0,2 | +0,2 | -0,5 | -0,1 | -0,03 | · | +0,2 | -0,01 |
| Denge | +0,05 | +0,05 | +0,02 | +0,1 | · | -0,1 | · | -0,01 | · | +0,1 | -0,01 |
| Doğal kondisyon | +0,02 | · | -0,01 | -0,1 | · | +0,1 | · | -0,03 | · | +0,9 | -0,01 |
| Fiziksel mücadele | +0,04 | +0,06 | +0,02 | -0,1 | · | -0,3 | +0,4 | +0,11 | · | · | -0,01 |
| Konsantrasyon | +0,05 | -0,03 | +0,02 | +0,1 | · | -0,5 | -0,1 | +0,05 | -0,2 | +0,1 | +0,01 |
| Liderlik | +0,01 | +0,03 | · | -0,1 | · | -0,1 | -0,1 | +0,03 | · | · | · |
| Yaratıcılık | +0,07 | +0,02 | +0,04 | +0,1 | -0,1 | +0,1 | · | -0,01 | · | · | · |
| Cesaret | +0,06 | +0,04 | +0,03 | +0,2 | +0,1 | -0,3 | · | +0,05 | · | · | -0,02 |
| Sezgi | +0,10 | -0,07 | +0,08 | +0,7 | · | -0,3 | -0,2 | +0,09 | -0,3 | +0,2 | · |
| Kararlılık | +0,01 | +0,03 | · | -0,1 | · | -0,1 | -0,1 | +0,03 | · | · | · |
| Taktik disiplin | · | +0,07 | +0,02 | · | -0,1 | +0,2 | +0,1 | +0,04 | -0,1 | +0,1 | -0,04 |
| Baskı altında performans | · | · | · | · | · | · | · | · | · | · | · |
| Yan toplar | · | · | -0,01 | -0,1 | · | · | -0,1 | · | · | · | · |
| Pozisyon alma (kaleci) | · | -0,03 | · | · | · | · | · | · | · | · | · |
| Kaleden çıkış | +0,01 | -0,03 | +0,01 | · | · | · | +0,1 | +0,02 | · | · | +0,01 |
| Ayakla oyun | -0,01 | · | -0,01 | · | +0,1 | · | · | · | · | · | · |
| Penaltı kurtarma | · | -0,01 | · | · | · | · | · | · | · | · | · |
| Sakatlığa yatkınlık (gizli, +6) | -0,01 | +0,02 | · | · | · | +0,1 | +0,1 | -0,02 | · | · | +0,07 |

Bazı özelliklerin etkisi seyrek olaylara bağlıdır (penaltı, serbest vuruş, kalecinin oyun kurması): 612 maçta küçük
ya da sıfır görünebilir. Her özelliğin en az bir kararı değiştirdiği ayrıca `src/engine/match/attrEffect.test.ts`
içinde sınanır.

## 2. Alışkanlıklar (36)

Değişiklik: alışkanlık ev sahibinin sahadaki bütün oyuncularına eklenir (çelişen alışkanlık çıkarılır). Kaleci
alışkanlıkları yalnız kalecide, öteki alışkanlıklar kalecide etkisizdir; talimat ve disiplinle etkileşim
`src/engine/match/habits.test.ts` içinde sınanır.

| | Atılan gol | Yenen gol | xG | Şut | Pas % | Top kapma | Faul | Kart | Kurtarış | Kondisyon | Sakatlık |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| İçeri kat eder | +0,05 | +0,04 | +0,04 | +0,5 | +0,5 | -0,1 | -0,1 | +0,12 | · | +0,1 | -0,02 |
| Çizgiye iner | -0,17 | +0,04 | -0,05 | -0,8 | -0,6 | +0,5 | +0,1 | +0,10 | +0,1 | +0,1 | -0,02 |
| Savunma arkasına koşar | -0,02 | +0,04 | +0,02 | · | -0,1 | -0,2 | -0,3 | -0,05 | · | +0,1 | -0,02 |
| Sırtı dönük oynar | +0,01 | -0,03 | +0,01 | · | +0,1 | -0,4 | -0,2 | +0,03 | · | +0,1 | -0,02 |
| Uzaktan şut dener | +0,05 | +0,04 | +0,04 | +1,1 | +0,1 | -0,4 | +0,1 | +0,20 | · | +0,1 | +0,01 |
| İlk fırsatta şut çeker | +0,03 | -0,01 | +0,02 | +0,9 | +0,1 | · | -0,3 | +0,10 | · | +0,1 | -0,02 |
| Aşırtma dener | -0,03 | · | -0,03 | -0,2 | · | +0,1 | · | +0,01 | · | +0,1 | · |
| Tek pas oynar | +0,03 | +0,01 | +0,02 | +0,3 | · | -0,3 | -0,2 | -0,01 | -0,1 | +0,1 | -0,04 |
| Riskli pas dener | +0,14 | +0,06 | +0,16 | +0,2 | -0,5 | -0,2 | +0,1 | +0,01 | · | +0,2 | -0,02 |
| Oyunun temposunu belirler | · | -0,03 | +0,02 | -0,1 | +0,2 | · | -0,2 | -0,04 | · | +0,1 | +0,01 |
| Topla geriden çıkar | -0,04 | +0,03 | -0,01 | -0,6 | +1,7 | -0,8 | -0,2 | +0,05 | · | +0,1 | -0,01 |
| Sık bindirme yapar | · | +0,02 | · | -0,3 | -0,3 | · | · | +0,05 | +0,1 | -0,8 | · |
| Ceza sahasına geç koşar | -0,02 | -0,01 | -0,03 | -0,3 | -0,1 | +0,1 | +0,1 | +0,02 | · | +0,1 | · |
| Yakın markaj yapar | +0,02 | +0,03 | +0,01 | -0,1 | -0,1 | -0,6 | +0,4 | +0,11 | · | +0,1 | -0,01 |
| Kayarak müdahale eder | +0,02 | +0,04 | -0,01 | -0,2 | -0,1 | +0,1 | +0,7 | +0,15 | · | +0,1 | +0,01 |
| Sık yön değiştirir | -0,08 | +0,03 | -0,01 | -0,1 | +0,1 | +0,1 | -0,1 | +0,08 | -0,1 | · | -0,02 |
| Dar alanda dripling yapar | +0,01 | +0,07 | +0,01 | · | · | -0,2 | · | -0,02 | · | +0,1 | -0,01 |
| Topu ayağında tutar | -0,11 | +0,04 | -0,02 | -0,3 | +0,3 | +0,3 | +0,1 | +0,15 | +0,1 | +0,1 | -0,01 |
| Oyunun yönünü değiştirir | -0,04 | +0,13 | +0,02 | +0,2 | -1,6 | +0,4 | +0,1 | +0,09 | · | +0,2 | -0,03 |
| Savunma arkasını süpürür | · | -0,04 | -0,02 | -0,3 | · | -0,2 | · | +0,07 | -0,1 | +0,1 | +0,02 |
| Yoğun baskı yapar | +0,04 | -0,02 | +0,01 | -0,1 | · | · | -0,1 | +0,08 | · | -0,8 | +0,01 |
| Geride kalır | -0,10 | +0,07 | -0,03 | -0,3 | -0,1 | +0,2 | +0,1 | +0,13 | · | +0,5 | -0,01 |
| Hücuma katılır | -0,03 | +0,06 | · | +0,2 | -0,1 | -0,3 | +0,1 | +0,13 | -0,1 | -0,8 | -0,03 |
| Aceleci müdahaleye girer | +0,06 | +0,06 | +0,01 | -0,1 | -0,1 | -0,5 | +1,3 | +0,26 | · | +0,1 | -0,02 |
| Topla ileri taşır | -0,08 | +0,08 | -0,01 | -0,5 | +0,2 | +0,1 | -0,2 | +0,08 | · | -0,2 | -0,03 |
| Basit oynar | -0,10 | -0,03 | -0,11 | -0,4 | +0,2 | -0,5 | -0,1 | +0,12 | · | +0,1 | -0,01 |
| Erken orta açar | -0,05 | +0,09 | +0,01 | · | -0,3 | +0,3 | · | +0,06 | -0,1 | +0,1 | · |
| Hava toplarına iddialı gider | -0,07 | · | · | -0,1 | +0,1 | -0,1 | -0,1 | +0,02 | · | · | · |
| Gösteriş hareketleri dener | · | +0,12 | -0,01 | -0,4 | +0,1 | +0,1 | · | +0,18 | -0,1 | +0,2 | +0,01 |
| Plase vuruş yapar | -0,01 | -0,01 | -0,01 | · | · | · | · | +0,03 | · | · | · |
| Sert vuruş yapar | -0,03 | +0,05 | -0,03 | -0,1 | · | +0,1 | -0,1 | +0,04 | +0,1 | +0,1 | · |
| Topu almak için geriye gelir | -0,04 | -0,02 | +0,01 | · | · | -0,1 | · | -0,01 | · | +0,1 | -0,03 |
| Kanatlara açılır | -0,06 | +0,07 | · | -0,4 | -0,4 | +0,3 | +0,3 | +0,12 | · | +0,2 | -0,02 |
| Topu hızlı oyuna sokar | +0,07 | +0,03 | +0,04 | +0,3 | -1,6 | +0,3 | +0,1 | +0,17 | · | +0,2 | · |
| Yumruklamayı tercih eder | +0,03 | +0,05 | +0,01 | · | · | +0,1 | · | +0,04 | · | +0,1 | +0,02 |
| Hakemle tartışır | -0,06 | +0,02 | -0,03 | -0,2 | · | +0,2 | -0,2 | +0,57 | -0,1 | +0,1 | · |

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
