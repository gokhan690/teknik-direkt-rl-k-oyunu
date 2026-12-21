# V4 veri denetimi

Bu belge V4'ün A bölümünü (futbolcu ve başlangıç dünyası) belgeler: A1 tarihli transferler ve başlangıç sayımı, A2 gerçek
veri ile tahminin ayrılması, A3 oyuncu profilleri ve üretilen oyuncu denetimi. Sonda alanların ne kadarının gerçek, ne
kadarının tahmin olduğunun özeti, erişilemeyen kaynaklar ve içe aktarma örneği vardır.

Okuma notu: sayıların yanında kaynağı yazılıdır. "Taslak ölçümü" görevi yapan ajanın kendi koşusunda ölçtüğü sayıdır; bu
belgeyi yazarken yeniden koşulmadı. Testin içinde kurulan örnek senaryolar mekanizmanın kanıtıdır, verinin kanıtı değildir.

## A1 — Bir futbolcunun hangi tarihte hangi takımda olduğu

### 1. Başlangıç sayımı

Sayım tek fonksiyondan gelir: `worldCensus` (`src/engine/views/census.ts`). Oyundaki veri ekranı (Kulüp → Oyun → Veri
paketi, `data-census`) bunu `dataInfoView.census` alanıyla gösterir. Sayım kutusu **Kulüp ekranında**dır; yeni oyun ekranında yok
(kabul brifi yeni oyun ekranında bekliyordu). Uçtan uca test (`tests/e2e/v4-zincir.spec.ts`) kutuyu bulunduğu yerde sınar
(`census-pack`, `census-in-world`). Her futbolcu bir kez sayılır: kiralık oyuncu yalnız
forma giydiği kulüpte sayılır, sahibinin listesinden ayrıca toplanmaz. Toplam = A takım + U19 + serbest; her biri adlı
(pakette kaydı olan) ve üretilmiş olarak ayrılır. `src/engine/views/census.test.ts` üç dünyada sayımın başlangıç durumuyla
(`startStatus`) uzlaştığını, kiralığın iki kez sayılmadığını ve kayıttan sonra aynı kaldığını sınar.

Açık not: `npm run audit:data` raporu (`tests/veri/denetim.test.ts`) bugün `worldCensus`'u çağırmıyor. "Rapor ile ekran aynı
sorgudan" koşulu ekran ve test için doğrulandı; denetim raporu için **doğrulanamadı**.

V3 taban sayımı (`tests/long/baseline/v3-census.json`, V3 ağacında aynı sayım kuralıyla üretildi; tohum dosyada yazılı değil):

| Ölçüt | Tek ülke | Altı ülke | Altı ülke + kıta havuzu |
|---|---|---|---|
| Paketteki adlı futbolcu kaydı | 9.489 | 9.489 | 9.489 |
| Dünyaya giren adlı futbolcu | 889 | 5.634 | 7.948 |
| Lig kulüpleri | 36 | 216 | 216 |
| Lig kulübüne bağlı, A takım (adlı / üretilen) | 876 / 64 | 5.534 / 162 | 5.534 / 162 |
| Lig kulübüne bağlı, U19 (adlı / üretilen) | 3 / 429 | 76 / 2.516 | 76 / 2.516 |
| Kiralık (sahibi dünyada / dünya dışında) | 9 / 1 | 30 / 7 | 30 / 7 |
| Hafif kıta kulüpleri | – | – | 90 kulüp; A takım 2.307 adlı / 33 üretilen; kiralık 29 / 22 |
| Serbest (adlı / üretilen) | 10 / 70 | 24 / 420 | 31 / 420 |
| Dünyadaki bütün futbolcular | 1.452 | 8.732 | 11.079 |

Kiralıklar toplama ayrıca eklenmez (bilgi satırıdır).

V4 sayımı (görev taslağı, tohum `v4-ayar-1`, `worldCensus`):

| Ölçüt | Tek ülke | Altı ülke | Altı ülke + kıta havuzu |
|---|---|---|---|
| Dünyaya giren adlı futbolcu | 889 | 5.663 | 7.974 |
| Dünyadaki bütün futbolcular | 1.453 | 8.790 | 11.137 |

Taslakta ikinci satır "pakette" diye adlandırılmıştı; V3 dosyasıyla karşılaştırınca bu sayı paketteki kayıt değil, dünyadaki
bütün futbolculardır (`CensusView.total`).

**V4 denetim raporundaki döküm** (`npm run audit:data` → [`docs/v4-olcum/VERI-DENETIM.md`](v4-olcum/VERI-DENETIM.md), "Başlangıç
dünyası: kim neden var"; oyuncu oyuncu liste [`docs/v4-olcum/BASLANGIC-DURUMU.csv`](v4-olcum/BASLANGIC-DURUMU.csv)). Bu döküm
`worldCensus` ile değil `startStatus` ile üretilir; adlı paket oyuncularını nedene göre ayırır:

| Neden | Kod | Lig kulübü kaydı | Kıta kulübü kaydı | Altı ülkeli dünyada | Yalnız kıta havuzunda | Hiçbir dünyada |
|---|---|---|---|---|---|---|
| Paketteki kulübünün kadrosunda | `squad` | 4.836 | 2.171 | 4.836 | 2.171 | 0 |
| Sonradan geldi; başlangıçta eski kulübünde | `oldClub` | 757 | 101 | 725 | 133 | 0 |
| Sonradan serbest geldi; başlangıçta serbest | `free` | 24 | 7 | 24 | 7 | 0 |
| Kadro planına sığmayan genç; U19'da başlar | `youth` | 74 | 4 | 78 | 0 | 0 |
| Kadro planına sığmayan tahminli ekleme | `capped` | 691 | 444 | 0 | 0 | 1.135 |
| Sonradan geldi; eski kulübü pakette yok | `abroad` | 283 | 97 | 0 | 0 | 380 |
| Toplam |  | 6.665 | 2.824 | 5.663 | 2.311 | 1.515 |

Altı ülkeli dünyada 5.663 adlı oyuncu, havuz açılınca 2.311 daha: 7.974. Bu, `worldCensus` taslak sayımıyla birebir aynıdır.
Raporun tek ülke sütunu yoktur.

Ölçülen / ölçülmeyen:
- Ölçüldü (V4): dünyaya giren adlı oyuncu (üç dünya), dünyadaki bütün oyuncular (üç dünya), adlı oyuncuların nedene göre dökümü
  (altı ülke ve havuz).
- **Ölçülmedi (V4):** kulübe bağlı A takım ve U19'un adlı / üretilen ayrımı, kiralıkların sahibine göre ayrımı, serbestlerin adlı /
  üretilen ayrımı ve hafif kulüplerin satırı. Bu satırlar V3 tablosunda var; V4 için satır satır `worldCensus` dökümü bu turda
  alınmadı. Ekran ve `census.test.ts` bu satırları üretir, ama sayıları belgeye aktarılmadı.
- V3 ile fark: altı ülkede 29, havuzlu dünyada 26 adlı oyuncu fazla. `startStatus` tohum almaz; adlı oyuncunun yerleşimi tohuma
  bağlı değildir (kod okuması). Fark bu yüzden tohumdan değil, V4 başlangıç kurallarından gelir (ör. tarihli transferin öne
  çekilmemesi, `startRoster`'ın katılış tarihini `packJoin` ile okuması). Hangi kuralın kaç oyuncu eklediği ölçülmedi.

**Başlangıçtan sonra tam tarihle katılan 8 oyuncu.** Paketteki tam tarihli katılışı (`since`) 1 Temmuz 2026'dan sonra olan ve geliş
kaydı (`move`) bulunmayan 8 oyuncu V4'te başlangıç dünyasında yok; `abroad` satırında sayılırlar. Kod okumasına göre
(`world/startRoster.ts`, `transfer/planned.ts` `seedRealMoves`) sonradan da gelmezler: planlı geçiş yalnız `move` kaydı olan ve
eski kulübü dünyada bulunan oyuncu için kurulur; gerçek takvim açık olsa bile bu 8 oyuncu için geçiş kurulmaz. Bu davranış
"başlangıçtan sonraki gerçek karar dayatılmaz" kuralıyla uyumlu, ama oyuncular oyunda hiç görünmez. Bilerek mi yapıldığı
belgelenmedi (bilinen sorunlar listesinde).

### 2. Tarihli transfer ve tescil

| İstek | Uygulama | Dosya | Test / ölçüm |
|---|---|---|---|
| Sonradan gelen oyuncuyu eski takımın kadrosu dolu diye öne çekmeme | Dünya kurulurken başlangıçtan sonra tarihli transfer artık öne çekilmez | `world/worldgen.ts`, `world/startRoster.ts`, `world/startStatus.ts` | `world/world.test.ts`, `world/sourcedPack.test.ts` |
| Geçici kadro fazlası tescilden ayrı | Kadro planını aşan oyuncular ayrı sayılır; kıta listesi ve yabancı sınırından bağımsız | `views/census.ts` (`surplus`), `views/squad.ts`, `Squad.tsx` (`squad-surplus`) | Taslak ölçümü, altı ülke: 38 kulüp, 138 oyuncu fazla, tek kulüpte en çok 11 |
| Anlaşma, katılma ve oynama hakkı ayrı tarihler | Planlı geçiş (`PlannedMove`), oyuncuda `eligible` | `transfer/planned.ts`, `model/state.ts`, `world/lookup.ts`, `Transfers.tsx` (`planned-moves`) | `transfer/planned.test.ts` |
| Tarihi bilinmeyen işlem tahmin olarak işaretli | Yalnız yılı bilinen katılma tarihi "tahmin" etiketi taşır | `datapack/schema.ts`, `views/data.ts` (`sinceEst`), `Player.tsx` | Taslak ölçümü: 1.312 oyuncunun katılma tarihi yalnız yıl; 8 oyuncu tam tarihle başlangıçtan sonra katılıyor ve başlangıç dünyasında yok (§1) |
| Sonradan yayımlanan kaynak geçmişi belgeleyebilir; başlangıçtan sonraki gerçek kararlar dayatılmaz | Gerçek takvim kapalıyken başlangıçtan sonraki gerçek transfer uygulanmaz | `sim/newGame.ts` (`realCalendar`, `seedRealMoves`) | `planned.test.ts` |
| Gerçek takvimi izleyen seçenek ayrı | Yeni oyun ekranında ayrı seçenek; açıkken geçişler tarihinde uygulanır, kullanıcının kulübüne dayatılmaz | `NewGame.tsx` (`world-real-calendar`), `worker/protocol.ts` | `planned.test.ts` |
| Kritik 15 Ağustos testi | 14 Ağustos'ta eski kulüpte, 15 Ağustos'ta yeni kulüpte; aynı gün iki takımda oynamaz; maaş, bonservis, kayıt yükleme ve kiralıktan dönüş tek kez | `transfer/planned.ts` | `transfer/planned.test.ts` |

### 3. Kimlik çelişkileri ve nötr kaynak kimlikleri

- Çelişki taraması `datapack/audit.ts` içindedir: adaş (`namesake`), doğum tarihi çelişkisi (`birthClash`), kulüp geçmişi
  çelişkisi (`joinClash`), tarihi bilinmeyen katılma (`joinUnknown`). Adaşlar otomatik birleştirilmez; içe aktarmada da
  türetilmiş kimlikle verilen adaş satırı reddedilir. Testler: `datapack/audit.test.ts`, `tests/veri/denetim.test.ts`.
- V2'den kalan soyadlı kaynak kimlikleri nötr kimliklerle değiştirildi (`PACK_SOURCE_ALIASES`, `renamePackSources`,
  `datapack/schema.ts`). Taslak ölçümü: 9 kimlik. Kendi paketini taşıyan eski kayıt göçte çevrilir (`save/save.ts`, `v18to19`).
- Kalan: paketteki bazı kaynak adreslerinin (URL) metninde gerçek ad geçiyor. Adres değiştirilemez; kimlik ve görünen ad nötr.

basitleştirildi: planlı geçişte oynama hakkı tek tarihtir. Lig, kupa ve kıta kupası için ayrı tescil tarihi yok; kıta
listesi D9'da ayrıca denetlenir.

## A2 — Gerçek veri ile tahminin ayrılması

Bu bölümdeki sayılar elle yazılmadı; `tests/veri/kapsamA2.test.ts` ile ölçüldü (`A2_OLCUM=<yol> npx vitest run tests/veri/kapsamA2.test.ts`).
Ölçülen dünya V3 raporuyla aynıdır: yerleşik paket (veri sürümü 2026.12.4), altı ülke, tohum `istanbul`, 1 Temmuz 2026.
Sayılar tek sorgudan gelir: `dataInfo` sorgusunun `measure` alanı (`src/engine/views/data.ts`). Oyundaki veri ekranı
(Kulüp → Oyun → Veri paketi) aynı sorguyu gösterir; bütün paketin sayıları aynı toplayıcının paket düzeyindeki
karşılığıdır (`packMeasure`, `src/engine/datapack/provenance.ts`).

### 1. Yeniden ölçüm

| Ölçüt | V3 raporu | V4 yeniden ölçüm (başlangıç dünyası) | Bütün paket (9.489 adlı oyuncu) |
|---|---|---|---|
| Paket oyuncusu | – | 5.585 (ayrıca 613 üretilen oyuncu) | 9.489 |
| Sözleşme bitişi "Açıklanmış" (resmî kaynak, başlangıçta yürürlükte) | 362 | **362** | 370 |
| Ücreti "Açıklanmış" (resmî kaynak, oyuna yazılabilen) | 33 | **33** | 35 |
| Doğrudan sayısal özelliği olan oyuncu | 0 | **0** | 0 |
| Maç istatistiği olan oyuncu | – | **0** | 0 |
| İstatistikten en az bir özelliği hesaplanan oyuncu | – | **0** | 0 |
| İçe aktarılmış (künyeli) değeri olan oyuncu | – | 0 | 0 |

V3'ün üç sayısı (362 / 33 / 0) aynen doğrulandı. Pakette 651 sözleşme kaydı vardır; başlangıç gününden sonra açıklananlar ve
başlangıçta o kulüpte olmayan oyuncuların kayıtları başlangıçta yürürlükte sayılmaz (bkz. `docs/VERI-DENETIM.md`).

### 2. "%53,9" resmî oran değildir

Temel alan hücreleri (oyuncu × ad, doğum yılı, uyruk, mevki, boy, kilo, ayak, kulüp):

| Pay | Başlangıç dünyası (44.680 hücre) | Bütün paket (75.912 hücre) |
|---|---|---|
| **Resmî kaynak** (federasyon, KAP, kulüp, lisanslı sağlayıcı) | 1.443 — **%3,2** | 1.595 — **%2,1** |
| – federasyon kişi kaydı | 1.376 | 1.514 |
| – kulüp sitesi kadro sayfası | 67 | 81 |
| – KAP | 0 (KAP yalnızca sözleşme kayıtlarının kaynağıdır) | 0 |
| – lisanslı sağlayıcı | 0 | 0 |
| **Basın / ansiklopedi teyidi** (resmî değil) | 22.584 — %50,5 | 38.150 — %50,3 |
| **Tahmin** (editör ya da model) | 20.653 — %46,2 | 36.167 — %47,6 |

V3 raporundaki "%53,9 temel veri teyit oranı" resmî pay ile basın teyidinin toplamıdır (bugünkü paketle aynı tanım %53,8 verir).
Bu oran resmî doğrulama oranı olarak sunulamaz: resmî kaynaklı pay **%3,2**'dir. Oyundaki veri ekranı artık üç payı ayrı
satırlarda gösterir ve altına bu uyarıyı yazar; eski tek satır ("Doğrulanmış alan oranı") zaten yalnızca resmî payı gösteriyordu.

### 3. Alan bazında etiketler

Her gösterilen alan tam olarak şu beş etiketten birini taşır (anahtar → ekrandaki metin):

| Anahtar | Metin | Kural |
|---|---|---|
| `disclosed` | Açıklanmış | Değer resmî kaynaktan (federasyon, KAP, kulüp) ya da lisanslı sağlayıcıdan aynen alındı. |
| `computed` | İstatistikten hesaplandı | Özellik, yeterli dakikalı maç istatistiğinden hesaplandı (ağırlık ≥ 0,5; `world/statAttrs.ts`). Ölçüm değil, yorumdur (ör. şut istatistiğinden bitiricilik). |
| `editor` | Editör tahmini | Değer pakete elle yazıldı ya da yalnızca basın/ansiklopedi düzeyinde teyitli; resmî kaynağı yok. |
| `model` | Model tahmini | Değer pakette yok; oyun üretti (profil, tohum, bütçe/emsal hesabı). Üretilen oyuncunun her alanı; kariyerde imzalanan sözleşme ve kariyerde değişen kulüp de böyledir. |
| `unknown` | Bilinmiyor | Değer yok (sözleşmesiz oyuncu) ya da kariyerin başladığı paket artık elde olmadığı için kaynağı saptanamıyor. |

Etiketlenen alanlar: kulüp, doğum yılı, doğum günü, uyruk, mevki, boy, kilo, ayak, sözleşme bitişi, ücret, potansiyel tahmini ve
dört özellik grubu (teknik, zihinsel, fiziksel, kalecilik; grubun etiketi çoğunluk etiketidir, öbür etiketlerin sayısı yanında yazılır).
Oyuncu ekranının veri bölümünde "Verinin kaynağı (alan alan)" kutusunda görünür.

Başlangıç dünyasındaki 5.585 paket oyuncusunun etiket dağılımı:

| Alan | Açıklanmış | İstatistikten | Editör | Model | Bilinmiyor |
|---|---|---|---|---|---|
| Kulüp | 532 | 0 | 5.053 | 0 | 0 |
| Doğum yılı | 584 | 0 | 4.516 | 485 | 0 |
| Doğum günü | 584 | 0 | 4.254 | 747 | 0 |
| Uyruk | 263 | 0 | 5.322 | 0 | 0 |
| Mevki | 64 | 0 | 5.521 | 0 | 0 |
| Boy | 0 | 0 | 5.091 | 494 | 0 |
| Kilo | 0 | 0 | 1.126 | 4.459 | 0 |
| Ayak | 0 | 0 | 4.753 | 832 | 0 |
| Sözleşme bitişi | 362 | 0 | 0 | 5.199 | 24 |
| Ücret | 33 | 0 | 0 | 5.528 | 24 |
| Potansiyel tahmini | 0 | 0 | 4.739 | 846 | 0 |
| Özellikler (53 özellik × oyuncu = 296.005 hücre) | 0 | 0 | 0 | 296.005 | 0 |

Yani bugün oyundaki bütün özellik puanları ve bütün potansiyeller tahmindir; hiçbir özellik ölçülmüş ya da istatistikten
hesaplanmış değildir.

Sızıntı denetimi: etiket yalnızca verinin nereden geldiğini söyler, değer taşımaz. Girdi olarak paket kaydı, künye, sözleşme ve
transfer geçmişi okunur; saklı özellikler, gerçek potansiyel (`pa`), bugünkü yetenek, piyasa değeri ve gözlem düzeyi okunmaz.
`src/engine/views/labels.test.ts` bunu sınar: az tanınan (özellikleri bilgi sisiyle aralık görünen) oyuncuda saklı değerler ve
gözlem düzeyi değiştirildiğinde etiketler birebir aynı kalır; görünümde etiket sözcükleri, alan/grup adları ve grup sayıları
dışında hiçbir değer yoktur. Gözlemcinin oyuncuyu ne kadar tanıdığı (`known`, bilgi sisi) ayrı bilgi olarak kalır.

### 4. Sürümlü içe aktarma aracı

Motor modülü: `src/engine/datapack/importData.ts` (saf hesap; dosya okumaz, ağa çıkmaz). Komut: `npm run import:data`
(`tests/veri/aktar/aktar.test.ts`). Oyun çevrimdışı kalır: araç yalnızca verilen yerel dosyayı okur; çıkan paket oyuna
editör ekranından JSON olarak yüklenir.

```bash
# Deneme modu (varsayılan): paket değişmez, yalnızca rapor yazdırılır.
AKTAR_DOSYA=/depo/disi/veri.csv npm run import:data
# Başka bir pakete karşı ve raporu dosyaya da yazarak:
AKTAR_DOSYA=/depo/disi/veri.json AKTAR_PAKET=/depo/disi/paket.json AKTAR_RAPOR=/depo/disi/rapor.txt npm run import:data
# Yazma: yalnızca ikisi birlikte verilirse sonuç paket AKTAR_CIKTI yoluna yazılır (girdi paket değişmez).
AKTAR_DOSYA=/depo/disi/veri.csv AKTAR_YAZ=1 AKTAR_CIKTI=/depo/disi/paket-yeni.json npm run import:data
```

`AKTAR_DOSYA` verilmezse komut depodaki sentetik örneği sentetik pakete karşı deneme modunda işler.
`AKTAR_PAKET` verilmezse hedef yerleşik pakettir.

**Biçim.** `format: "tdimport"`, `version: 1`. JSON: `{ "format": "tdimport", "version": 1, "rows": [ … ] }`. CSV: ilk satır
`# tdimport,1`, sonraki `#` satırları açıklama, ardından başlık satırı; ayırıcı virgül, ondalık nokta, çift tırnaklı hücre
desteklenir. İki biçim aynı sütunları taşır:

| Sütun | Zorunlu | Anlam |
|---|---|---|
| `player` | evet | Oyuncu kimliği: kalıcı paket kimliği, kaynak kimliği (`alan:numara`) ya da `wiki:<madde no>`. Ad kabul edilmez. |
| `season` | evet | Sezonun başladığı yıl. |
| `metric` | evet | Ölçüt (aşağıdaki kapalı liste). |
| `value` | evet | Değer (sayı). |
| `unit` | evet | Ölçü birimi (kapalı liste): `total`, `per90`, `percent`, `rating_1_20`, `eur_week`, `eur_year`, `year`. |
| `source` | evet | Kaynak kimliği (paketin kaynak listesindeki kimlik ya da yeni bir kimlik). |
| `kind` | evet | Kaynak türü: `kap`, `club`, `federation`, `provider`, `press`, `estimate`. |
| `date` | evet | Geçerlilik tarihi (`YYYY-AA-GG`). |
| `conf` | evet | Güven düzeyi 1..3. |
| `team` | hayır | Takım (paketteki kulüp adı); tutmazsa uyarı verilir, satır işlenir. |
| `minutes` | istatistikte evet | Değerin dayandığı dakika. |
| `url` | yeni resmî kaynakta evet | Kaynağın https adresi (pakette olmayan `kap`/`club`/`federation`/`provider` kaynağı için). |
| `sourceName` | hayır | Yeni kaynağın görünen adı. |

| Ölçüt | Birim | Pakette yazıldığı alan |
|---|---|---|
| `goals`, `shots`, `keyPasses`, `crosses`, `dribbles`, `tackles`, `interceptions`, `aerialWon`, `aerialLost`, `claims` | `total` ya da `per90` | `stats.<ad>` (toplam sayı) ve `stats.min` |
| `passPct`, `savePct` | `percent` | `stats.<ad>` |
| `attr.<özellik>` (53 özellik, `PACK_ATTRS`) | `rating_1_20` | `attrs.<özellik>` (doğrudan ölçüm) |
| `wage` | `eur_week` ya da `eur_year` | `deal.wage` |
| `contractEnd` | `year` | `deal.until` |

**Birim çevrimi** (açık ve testli): `per90` → toplam = `yuvarla(değer × dakika / 90)` (`toTotal`); yıllık ücret → haftalık =
`yuvarla(değer / 52)`, haftalık → yıllık = `değer × 52` (`convertWage`). Yeni sözleşme kaydı haftalık tutulur; var olan kayıt kendi
dönemini korur. Künyede dosyadaki özgün değer ve birim saklanır.

**Künye.** Her içe aktarılan değer oyuncunun paket kaydında `imp["<alan yolu>"]` altında şunları taşır: kaynak (`src`),
geçerlilik tarihi (`date`), sezon (`season`), güven (`conf`), özgün birim ve değer (`unit`, `value`), dakika (`min`), takım
(`team`). Oyuncu kimliği kaydın kendisidir. `validatePack` bu alanı denetler (bilinmeyen alan yolu, pakette olmayan değer,
listede olmayan kaynak reddedilir); `imp` taşımayan eski paketler geçerli kalır.

**Doğrulama** (`validateImport`; hata alan satır reddedilir, uyarı alan işlenir):

| Kod | Düzey | Durum |
|---|---|---|
| `unknownPlayer`, `playerMissing` | hata | Kimlik pakette yok / boş. Ada göre eşleştirme yapılmaz. |
| `ambiguousPlayer` | hata | Kimlik iki ayrı kayda uyuyor. |
| `namesake` | hata | Adaş (türetilmiş kimliği `~2` ile ayrışan) oyuncu türetilmiş kimlikle verilmiş; kaynak kimliği ister. Adaşlar kendiliğinden birleştirilmez. |
| `unknownMetric`, `badUnit`, `outOfRange`, `badNumber` | hata | Listede olmayan ölçüt, ölçüte uymayan birim, aralık dışı ya da sayı olmayan değer. |
| `sourceMissing`, `badSourceKind`, `sourceKindMismatch`, `sourceUrlMissing`, `badUrl` | hata | Kaynak eksik, türü geçersiz, paketteki türle çelişiyor, yeni resmî kaynağın adresi yok ya da https değil. |
| `dateMissing`, `badDate`, `badConf`, `badSeason` | hata | Tarih, güven ya da sezon eksik/geçersiz. |
| `minutesMissing`, `badMinutes`, `minutesConflict` | hata | İstatistikte dakika yok, geçersiz ya da aynı oyuncu-sezonun satırları farklı dakika toplamı veriyor. |
| `duplicateRow` | hata | Aynı oyuncu + ölçüt + sezon iki farklı değerle verilmiş (ikisi de reddedilir). |
| `dealCurrency`, `dealSeasonWages`, `dealSourceConflict` | hata | Paketteki sözleşme kaydı avro değil, sezon sezon ücretli ya da kaynağının resmîliği satırınkinden farklı. |
| `teamMismatch` | uyarı | Takım, oyuncunun paketteki kulübüyle aynı değil (sezon içinde kulüp değişmiş olabilir). |
| `repeatedRow` | uyarı | Birebir aynı satır iki kez yazılmış. |
| `tie` | uyarı | Aynı tarih ve güvenle farklı değer: paketteki değer kalır. |

**Eski kaynak yenisini ezemez.** Karşılaştırma önce geçerlilik tarihine, eşitse güven düzeyine bakar; tam eşitlikte paketteki
değer kalır. Paketin kendi sözleşme kaydı da kaydın tarihi ve kaynağının güveniyle korunur. İstatistikler sezon ve dakikayla
bir bütündür: başka sezonun ya da başka dakika toplamının satırı sayıları karıştırmaz, daha yeniyse bloğu bütün olarak yeniler.

**Tekrar işleme.** Aynı dosya ikinci kez işlenince paket birebir aynı kalır (rapor: hepsi "değişmedi"); satır sırası sonucu
değiştirmez. Rapor ölçüt başına eklenen / güncellenen / değişmeyen / eski kaynak olduğu için atlanan / reddedilen sayılarını verir.

**Depodaki dosyalar** (`tests/veri/aktar/`): `sablon.csv`, `sablon.json` (boş şablon); `ornek-sentetik.csv`,
`ornek-sentetik.json`, `sentetik-paket.json` (SENTETİK örnek: uydurma kimlikler, uydurma kaynak, `.invalid` adres, uydurma
sayılar). Sentetik örnek gerçek kapsam değildir ve yukarıdaki ölçüme girmez; yerleşik pakete karşı işlendiğinde bütün satırları
reddedilir (test bunu sınar). Ham veri, gerçek ad ve erişim anahtarı depoya eklenmez; doldurulmuş dosyalar depo dışında tutulur.

### 5. Kaynak ve kullanım koşulu değerlendirmesi

Bu oturumun ağı yalnız bir izin listesindeki adreslere açıktır. Listede olan ve erişilebilen kaynaklarda (tff.org, kap.org.tr,
Vikipedi, Wikidata) kullanım koşulu sayfaları 2026-12-14'te arandı, bulunanlar okunup aşağıya özetlendi (KAP'ta bulunamadı); uefa.com listede olduğu hâlde isteğe
yanıt vermedi; kulüp, Avrupa lig/federasyon, istatistik sağlayıcı ve basın siteleri listede olmadığı için koşulları
**okunamadı**. Okunamayan her hücre öyle işaretlidir; koşul uydurulmamıştır. Özetler alıntı değil, kısaltılmış aktarımdır.
"Durum" sütunu yalnızca paketin bugünkü içeriğinden ölçülen olgudur. V3'te bu kaynaklardan (federasyon, KAP, ansiklopedi, bağlı
veri) oyuncu verisi alınmıştı; V4'te yeni veri sorgusu yapılmadı (koordinatör talimatı; ağ engeli değil).

| Aday kaynak | Bölge | Verebileceği alan | Paketteki bugünkü durum | Kullanım / dağıtım koşulu | Karar |
|---|---|---|---|---|---|
| Federasyon kişi kaydı (tff.org) | Türkiye | kimlik, doğum, uyruk, kulüp, sözleşme bitişi | 1.514 resmî alan hücresi; 598 sözleşme kaydının kaynağı | "Kullanım Şartları" ve "Kopya Hakları" (aynı sayfa), https://www.tff.org/Default.aspx?pageID=179, okundu: 2026-12-14. Sitedeki bilgiler kaynak gösterilerek yayımlanabilir, ama **ticari amaçla kullanılamaz**; telif ve diğer bütün haklar federasyona aittir. Sitedeki yazı, makale ve dokümanlar **izin alınmadan ve kaynak gösterilmeden** kullanılamaz, değiştirilemez, kopyalanamaz, çoğaltılamaz, yeniden yayımlanamaz, dağıtılamaz; kişisel ve ticari olmayan kullanım serbesttir. Otomatik erişim için ayrı hüküm yok; sistemin izlendiği ve sisteme dışarıdan müdahalenin yasak olduğu yazıyor (robots.txt yok, HTTP 404). | **Açık kullanıcı kararı.** Paket bu kaynaktan türetilmiş kayıtları uygulamayla birlikte dağıtıyor; bu belgede ve depoda federasyondan alınmış yazılı izin kaydı yok. Koşul, ticari kullanımı ve izinsiz değiştirip dağıtmayı yasaklıyor; ücretsiz oyunun ve mağazada dağıtımın "ticari olmayan kullanım" sayılıp sayılmayacağı, olgu düzeyindeki verinin bu yasağa girip girmediği belirsiz. Seçenekler: federasyondan izin istemek ya da bu kayıtları paketten çıkarmak |
| KAP bildirimleri (kap.org.tr) | Türkiye | sözleşme süresi, ücret, bonservis | 55 kaynak kaydı; 53 sözleşme kaydının kaynağı | **Koşul sayfası bulunamadı.** Ana sayfa (https://www.kap.org.tr/tr, okundu: 2026-12-14) altbilgisinde kullanım koşulu, yasal uyarı ya da telif sayfası bağlantısı yok (yalnız telif satırı). Denenen `/tr/yasal-uyari` ve `/tr/kullanim-kosullari` HTTP 404; `robots.txt` hata sayfası döndü (HTTP 666). Bağlantısı verilen "KAP Yönergesi" (PDF) okundu: üyelik ve bildirim gönderimini düzenler, yeniden kullanım hükmü içermez. "Sıkça Sorulan Sorular" PDF'i görüntüden oluşuyor, metin olarak okunamadı | **Açık kullanıcı kararı.** Yeniden kullanım ve dağıtım için yazılı koşul bulunamadı; bu "serbest" anlamına gelmez. Paketteki KAP kaynaklı kayıtlar için koşulun işletmeciden (Merkezi Kayıt Kuruluşu) sorulup sorulmayacağı kullanıcı kararıdır |
| Kulüp siteleri (kadro sayfaları, duyurular) | Türkiye, Avrupa | kadro, forma no, mevki, sözleşme duyurusu | 5 kaynak; 81 resmî alan hücresi | okunamadı (adres izin listesinde değil); her kulüp için ayrı | Kullanımda; kulüp kulüp koşul kaydı gerekir (kullanıcı kararı) |
| UEFA (uefa.com) | Avrupa | kurallar, maç kayıtları | oyuncu alanı için kullanılmıyor; kural kaynakları arasında | okunamadı: adres izin listesinde, ama `https://www.uefa.com/termsofuse/` isteği 2026-12-14'te üç denemede başarısız (HTTP/2 akış hatası, 0 bayt; HTTP/1.1 ile 30 saniyede zaman aşımı). Vekil sunucu reddi değil, site tarafında yanıt yok | Değerlendirilecek; izin alınmadan oyuncu verisi içe aktarılmaz |
| Lig ve federasyon siteleri (Avrupa, UEFA dışı) | Avrupa | kayıt listeleri, kurallar, maç kayıtları | oyuncu alanı için kullanılmıyor (kurallar için federasyon kaynakları var) | okunamadı (adres izin listesinde değil) | Değerlendirilecek; izin alınmadan oyuncu verisi içe aktarılmaz |
| Çevrimiçi ansiklopedi (Vikipedi, tr ve en) | hepsi | doğum, boy, mevki, kariyer, milli maç | 38.150 basın düzeyi teyit hücresi (bağlı veriyle birlikte) | "Wikipedia:Reusing Wikipedia content" (https://en.wikipedia.org/wiki/Wikipedia:Reusing_Wikipedia_content), "Wikipedia:Copyrights" (https://en.wikipedia.org/wiki/Wikipedia:Copyrights), "Vikipedi:Telif hakları" (https://tr.wikipedia.org/wiki/Vikipedi:Telif_hakları), okundu: 2026-12-14. Metin CC BY-SA (en: 4.0; tr sayfası 3.0 diyor) ve çoğunlukla GFDL ile lisanslı; ticari kullanım dâhil serbest. Metni dağıtan atıf (sayfa bağlantısı), lisans bildirimi ve değişiklik belirtmekle; değiştirilmiş metni aynı lisansla paylaşmakla yükümlü. Türkçe sayfa telif hakkının bilginin kendisini değil yaratıcı ifadesini koruduğunu söyler. Vakfın genel kullanım şartları (foundation.wikimedia.org) okunamadı: adres izin listesinde değil. Okunan sayfalarda otomatik erişim hükmü yok | Kullanımda, "basın" düzeyinde; resmî sayılmaz. Paket ansiklopedi metni değil, olgu (tarih, boy, mevki) taşıyor; metin kopyalanırsa atıf ve aynı lisansla paylaşım gerekir. Koşulla açık bir çatışma görülmedi |
| Bağlı veri öğeleri (Wikidata) | hepsi | doğum, boy, mevki, uyruk | ansiklopedi satırındaki teyit hücreleriyle birlikte sayılır | "Wikidata:Licensing" (https://www.wikidata.org/wiki/Wikidata:Licensing), okundu: 2026-12-14. Yapılandırılmış veri (öğe, özellik vb.) CC0 ile kamu malına bırakılmış; atıf zorunluluğu yok. Diğer ad alanlarındaki metin CC BY-SA 4.0. Otomatik erişim hükmü bu sayfada yok | Kullanımda, "basın" düzeyinde; koşulla çatışma görülmedi |
| İzinli (lisanslı) istatistik sağlayıcı | hepsi | maç istatistikleri (dakika, şut, pas, ikili mücadele) | yok (0 oyuncu) | okunamadı (adres izin listesinde değil); sözleşmeye bağlıdır, ücretli olabilir | Sağlayıcı seçimi ve sözleşme kullanıcı kararıdır; araç hazır (`kind: provider`) |
| Basın haberleri | hepsi | ücret ve sözleşme söylentileri | 14 kaynak; "basın" düzeyi | okunamadı (adres izin listesinde değil) | Yalnızca `press` türüyle; oyunda "Editör tahmini" görünür |
| EA FC ve benzeri oyunların özel veri tabanları | – | özellik puanları | **kullanılmıyor** | özel veri tabanı; kopyalanmaz (kullanıcı kuralı) | İçe aktarılmaz. Yalnızca 1–20 özellik ölçeğinin karşılaştırması için bakılabilir; değer alınmaz |
| Transfermarkt, FBref, sofifa ve benzeri derleme siteleri | – | piyasa değeri, istatistik, puan | **kullanılmıyor** | kullanılmıyor (kullanıcı kuralı); koşul metni okunmadı, sitelere istek yapılmadı | Veri kopyalanmaz; izin belgelenmeden içe aktarılmaz |

Bu tablo bir olgu kaydıdır, hukuki değerlendirme değildir.

Her içe aktarma satırı kaynağını (`source`, `kind`, `url`) taşır; kullanım koşulunun kaydı için şimdilik bu belge ve paketin
kaynak listesi kullanılır (pakette ayrı bir "lisans" alanı yoktur — bkz. kapsam dışı).

### 6. Kapsam dışı ve basitleştirmeler

- **Gerçek veri içe aktarılmadı.** Araç, şablon ve sentetik örnek eklendi; yerleşik paket değişmedi. Ölçülmüş özellik ve
  istatistik kapsamı hâlâ 0'dır. V4'te erişilebilen kaynaklara (federasyon, KAP, ansiklopedi, bağlı veri) yeni veri sorgusu
  yapılmadı; bu koordinatör talimatıdır, ağ engeli değildir. Maç istatistiği sağlayıcıları izin listesinde değildir. Gerçek
  dosyaların derlenmesi kaynak izni (yukarıdaki tablo) ve kullanıcı kararı ister.
- **Kullanım koşulları kısmen okundu** (2026-12-14): federasyon, Vikipedi (tr, en) ve Wikidata sayfaları okundu; KAP'ta koşul
  sayfası bulunamadı; uefa.com yanıt vermedi; Vikimedya Vakfı'nın genel kullanım şartları, kulüp, Avrupa lig/federasyon,
  istatistik sağlayıcı ve basın siteleri izin listesinde olmadığı için okunamadı. Federasyon ve KAP kaynaklı kayıtlar için karar
  kullanıcıdadır. Tablo bir karar listesidir, hukuki değerlendirme değildir.
- basitleştirildi: içe aktarılan ücret yalnızca avrodur (`eur_week`, `eur_year`). Başka para biriminde ya da sezon sezon ücretli
  paket sözleşmesine ücret içe aktarılmaz (`dealCurrency`, `dealSeasonWages`); net/brüt bilgisi, imza parası, bonus ve bonservis
  içe aktarılmaz (elle paket düzenlemesi gerekir).
- basitleştirildi: sözleşme kaydının tek kaynağı vardır (`deal.src`). İçe aktarılan alanın kendi kaynağı `imp` künyesinde durur;
  resmîliği farklı bir kaynak var olan kayda karıştırılmaz (`dealSourceConflict`), aynı düzeydeki yeni kaynak kaydın `src`
  alanını değiştirmez.
- basitleştirildi: istatistiğin toplandığı lig düzeyi (`stats.lvl`) ve rol (`stats.role`) içe aktarılmaz; pakette varsa korunur,
  yoksa varsayılan düzeyle yorumlanır. Penaltı gollerinin ayrılması, topa sahip olma düzeltmesi ve hız ölçümü bu bölümde yoktur.
- basitleştirildi: tam eşitlikte (aynı tarih ve güven, farklı değer) paketteki değer kalır; düzeltme için geçerlilik tarihi
  ilerletilir.
- basitleştirildi: "İstatistikten hesaplandı" etiketi oyunun var olan eşiğini kullanır (dakika ağırlığı ≥ 0,5; mevkiye uymayan
  istatistik ayrıca elenmez). Kariyer içinde gelişen özelliklerde etiket başlangıç değerinin kaynağını anlatır.
- basitleştirildi: kariyerin başladığı paket elde değilse (yerleşik paket sonradan güncellenmişse) doğrulanmamış alanlar
  "Bilinmiyor" görünür ve veri ekranındaki etiket sayıları hesaplanmaz.
- Pakette kaynak başına ayrı "kullanım koşulu / lisans" alanı yoktur; `PackSource` şeması bu bölümde genişletilmedi.
- Haber metinleri ve fiyat açıklamalarındaki olası sızıntılar bu bölümde taranmadı; yalnızca yeni etiket görünümü sınandı.
- Kayıt şeması değişmedi (`SCHEMA_VERSION` 19 kaldı): etiketler ve ölçüm kayıttaki künyeden ve paketten her sorguda hesaplanır.

## A3 — Oyuncu profilleri, arketipler ve üretilen oyuncular

### 1. Ne yapıldı

- 54 özellik, 36 alışkanlık, 12 kişilik boyutu ve en çok dört uyumlu alışkanlık yapısı korundu. Antrenmanla alışkanlık
  kazanma ve kaybetme var olan yoldan sürer (`player/habits.ts`, `trainHabit`).
- **Arketipler** (`src/engine/player/archetypes.ts`): sekiz adlı alışkanlık demeti: koşucu santrfor, bağlantı santrforu, içe
  kat eden kanat, çizgi kanadı, içe giren (oyun kurucu) bek, bindiren bek, süpürücü kaleci, çizgi kalecisi. Her birinin
  karşıtı tanımlı. `profileHabits` kota doldurmaz: kanıtı olmayan alışkanlık eklenmez.
- **Veri paketi profili** (`datapack/schema.ts`, `PackSquadPlayer.prof`): arketip, alışkanlıklar, dayanak (`stats` ya da
  `editor`), kanıt türleri (ayak, mevki, boy, istatistik, stil), güven (2–3), tarih, kaynak. `validatePack` bilinmeyen arketipi,
  mevki uyuşmazlığını, çelişen alışkanlığı ve kaynaksız istatistik iddiasını reddeder. Profil paketten okunduğu için yeni
  kariyerlerde aynı kalır.
- **İstatistikten profil** (`world/statProfile.ts`): 1800 dakikanın altındaki oyuncuya profil yazılmaz; kaleci ve stoper için
  istatistikten profil çıkarılmaz. Topa sahip olma düzeltmesi ve penaltısız gol `world/statAttrs.ts` içindedir. Test:
  `world/profile.test.ts`.
- **Oyuncu ekranı**: alışkanlıkların altında arketip adı ve dayanak etiketi ("editör değerlendirmesi", "istatistikten",
  "model üretimi"). Bilgi sisi alışkanlıklarla aynı kurala bağlıdır.
- **Yeni maç sayaçları** (`match/types.ts`, `CT_COUNT = 25`): arkaya koşu, başarılı arkaya koşu, ceza sahasında top alma,
  kaleci süpürmesi. Süpürme olasılığı savunma hattı yüksekliğine bağlandı (`balance.ts`, `sweepLine`).
- **Dolgu oyuncu kuralı** (`world/worldgen.ts`): adlı kadrosu 11 ve üstü olan kulüpte üretilen dolgu oyuncu ilk 11'e
  yerleşemez ve en iyi 11. adlı oyuncunun tavanını aşamaz. Sabit fiyat tavanı yok; altyapıdan yıldız çıkması engellenmedi.

### 2. Kapsam

Tohum `istanbul`, altı ülke + kıta havuzu; test `tests/veri/kapsamA3.test.ts`; ölçüm dosyası
[`docs/v4-olcum/kapsam-a3.json`](v4-olcum/kapsam-a3.json). İnceleme kümesi: altı üst ligin
her birinde en değerli 30, en güçlü 30 ve en yüksek ücretli 30 oyuncunun birleşimi, Süper Lig'de her takımın muhtemel ilk
11'i ve kıta havuzunun en değerli 50 oyuncusu; tekilleştirilmiş.

| Ölçüm | Sayı |
|---|---|
| İncelenen oyuncu | 463 (446 adlı, 17 üretilmiş) |
| Hat dağılımı | 36 kaleci, 146 savunma, 101 orta saha, 180 hücum |
| Profil yazılan | 173 (incelenenlerin %37,4'ü) |
| – ayak, mevki ya da boy verisiyle desteklenen | 31 |
| – yalnız stil değerlendirmesi | 142 |
| – ölçülmüş istatistikten | 0 |
| Kanıt bulunamayan (model alışkanlığı kaldı) | 273 |
| Kota doldurmak için eklenen alışkanlık | 0 |

Profil yazılan 173 oyuncunun arketip dağılımı: 102 yalnız alışkanlık, 28 içe kat eden kanat, 20 bindiren
bek, 8 süpürücü kaleci, 5 koşucu santrfor, 4 çizgi kalecisi, 4 bağlantı santrforu, 2 içe giren bek, 0 çizgi kanadı.

**Açık uyarı:** 173 profilin tamamı editör değerlendirmesidir, ölçüm değildir. Maç istatistiği sağlayıcıları ağın izin
listesinde değil. İstatistikten profil yolu kodda ve testte çalışır, ama pakette tek satır ölçülmüş istatistik yoktur. Hız ölçümü de
yoktur: hız özelliği her oyuncuda "Model tahmini" etiketi taşır (A2, alan tablosu). "Piyasa değerinden güç üretip o güçle aynı
değeri doğrulamama" koşulu taslaklarda ele alınmadı; bu belge için **doğrulanamadı**.

### 3. Eşleştirilmiş rol deneyi

Kanıt dosyası: [`docs/v4-olcum/rol.json`](v4-olcum/rol.json) (`npm run audit:roles`, `tests/veri/rol.test.ts`; son motorla
yeniden koşuldu, 612 maç). Ayrıntılı tablo `docs/V4-MAC-ETKISI.md` §1'dedir. Özet: aynı takım, aynı rakip, aynı tohum, yalnız profil
değişir; santrfor, kanat ve bek farkları doğrudan hareket sayılarında anlamlıdır, takım golü farkı her karşılaştırmada anlamsızdır.
**Kaleci tipleri son motorda zayıf ayrışıyor:** yüksek hatta süpürme farkı +0,042 ± 0,042 (alt sınır ≈ 0, sınırda), derin hatta
+0,031 ± 0,035 (anlamlı değil); geliştirmenin başında yüksek hatta +0,090 ± 0,047 idi.

### 4. Üretilen oyuncu denetimi

Tohum `istanbul`, altı ülke + havuz, 193 üretilmiş A takım oyuncusu. Test `tests/veri/uretilen.test.ts`; ölçüm dosyası
[`docs/v4-olcum/uretilen.json`](v4-olcum/uretilen.json).

| | V3 kuralı | V4 kuralı |
|---|---|---|
| 5 M€ ve üstü değerli üretilmiş oyuncu | 31 | 19 |
| 10 M€ ve üstü değerli üretilmiş oyuncu | 10 | 4 |
| V3 raporundaki örnek kulübün (Süper Lig) tek dolgu oyuncusu | kadroda 2./26, yıldız rolü, güç 133, 21,0 M€ | kadroda 15./26, rotasyon, güç 118, 9,0 M€ |

Neden (taslağa göre): V3'te dolgu oyuncunun kadrodaki yeri sınırlanmıyordu; örnek kulüpte dolgu oyuncu kadronun en güçlü
ikinci oyuncusu ve yıldız rolünde çıktı. V4 kuralı eksik rolü, kulüp düzeyini ve yedek sırasını kullanır: dolgu oyuncu ilk 11'e
giremez ve 11. adlı oyuncunun tavanını aşamaz.
V4'te en pahalı üretilmiş oyuncu 13,0 M€ (18 yaş, yüksek potansiyelli genç); 10 M€ üstündeki 4 oyuncunun üçü aynı kulüpte
(adlı kadrosu 22 oyuncu). Bunlar sabit tavanla değil kadro kuralıyla sınırlandı.

### 5. Basitleştirilenler (A3)

- basitleştirildi: kişilik veri paketi profiline alınmadı (yalnız alışkanlık ve arketip).
- basitleştirildi: çizgi kanadı arketipine uyan adlı oyuncu bulunamadı (0); arketip motorda var.
- basitleştirildi: profil güveni yalnız 2–3 arasıdır; zayıf kanıtlı (1) profil yazılmaz.

## Hangi alan gerçek, hangisi tahmin

Başlangıç dünyası (yerleşik paket, altı ülke, tohum `istanbul`, 5.585 paket oyuncusu). Kaynak: A2 §3 tablosu
(`tests/veri/kapsamA2.test.ts`). Yüzdeler satır içindedir.

| Alan | Açıklanmış | İstatistikten hesaplandı | Editör tahmini | Model tahmini | Bilinmiyor |
|---|---|---|---|---|---|
| Kulüp | %9,5 | %0 | %90,5 | %0 | %0 |
| Doğum yılı | %10,5 | %0 | %80,9 | %8,7 | %0 |
| Doğum günü | %10,5 | %0 | %76,2 | %13,4 | %0 |
| Uyruk | %4,7 | %0 | %95,3 | %0 | %0 |
| Mevki | %1,1 | %0 | %98,9 | %0 | %0 |
| Boy | %0 | %0 | %91,2 | %8,8 | %0 |
| Kilo | %0 | %0 | %20,2 | %79,8 | %0 |
| Ayak | %0 | %0 | %85,1 | %14,9 | %0 |
| Sözleşme bitişi | %6,5 (362) | %0 | %0 | %93,1 | %0,4 |
| Ücret | %0,6 (33) | %0 | %0 | %99,0 | %0,4 |
| Potansiyel tahmini | %0 | %0 | %84,9 | %15,1 | %0 |
| Özellikler (296.005 hücre) | %0 | %0 | %0 | %100 | %0 |
| Oyun profili (A3, incelenen 463) | – | %0 | %37,4 (173) | %62,6 | – |

Temel alan hücrelerinde (44.680) resmî kaynak payı **%3,2**'dir; basın ve ansiklopedi teyidi %50,5, tahmin %46,2. V3'teki
"%53,9" bu ikisinin toplamıdır ve resmî oran değildir.

Kısaca: kimlik alanlarının çoğu editör tahminidir (basın düzeyinde teyitli olabilir); sözleşmelerin %6,5'i, ücretlerin %0,6'sı
açıklanmıştır; bütün özellik puanları ve potansiyeller tahmindir; istatistikten hesaplanan alan yoktur.

## Erişilemeyen kaynaklar

Bu çalışmada ağ yalnız izin listesindeki adreslere açıktı. Aşağıdaki tablo kaynak türlerini üç duruma ayırır: erişilebilen
(koşulu okunan, ama V4'te yeni veri sorgusu yapılmayan), izin listesinde olup isteğe yanıt vermeyen ve izin listesinde olmayan.
Hiçbirinden V4'te yeni veri alınmadı; erişilebilenlerde bunun nedeni koordinatör talimatıdır (A2 §5 tablosu ayrıntıyı verir):

| Kaynak türü | Erişim | Bu yüzden tahmin kalan alanlar |
|---|---|---|
| Federasyon kişi kayıtları (Türkiye) | erişilebilir, koşul okundu, V4'te yeni veri sorgusu yapılmadı; paketteki V3 kayıtları kullanılıyor (koşul ticari kullanımı ve izinsiz dağıtımı yasaklıyor; karar kullanıcıda) | Paketteki 1.514 resmî hücre dışındaki kimlik, doğum ve uyruk alanları |
| KAP bildirimleri | erişilebilir, koşul sayfası bulunamadı, V4'te yeni veri sorgusu yapılmadı | Pakette olmayan sözleşme süreleri ve ücretler (açıklanmış ücret yalnız 33 oyuncu) |
| Çevrimiçi ansiklopedi ve bağlı veri | erişilebilir, koşul okundu, V4'te yeni veri sorgusu yapılmadı; paketteki basın düzeyi teyitler kullanılıyor | Hiçbir alan "Açıklanmış" sayılmaz; basın teyidi "Editör tahmini" görünür |
| UEFA (uefa.com) | izin listesinde, istek başarısız (zaman aşımı / akış hatası, 0 bayt) | Avrupa kupa kurallarının kaynağı (D9: bütün kupa kural başlıkları "Tahmin") |
| Kulüp siteleri (Türkiye ve Avrupa) | izin listesinde değil | Avrupa kadrolarında resmî kimlik, forma numarası ve sözleşme duyuruları |
| Avrupa lig ve federasyon siteleri (UEFA dışı) | izin listesinde değil | Avrupa'da resmî doğrulama, sözleşme ve ücret; lig ve kupa kurallarının kaynağı |
| İzinli istatistik sağlayıcılar | izin listesinde değil; sözleşme ve ücret kullanıcı kararı | Bütün maç istatistikleri, istatistikten hesaplanan özellikler, istatistiğe dayalı oyun profilleri (0), hız ölçümü |
| Basın siteleri | izin listesinde değil | Pakette olmayan ücret ve sözleşme haberleri |

EA FC ve benzeri oyunların özel veri tabanları ile derleme siteleri kullanılmadı ve kopyalanmadı.

## İçe aktarma örneği

Araç, biçim ve doğrulama kuralları A2 §4'tedir. Kısa örnek (depodaki sentetik dosya, uydurma kimlik ve sayılar):

```csv
# tdimport,1
player,season,metric,value,unit,source,kind,date,conf,team,minutes,url,sourceName
syn:p01,2025,goals,11,total,syn-olcum,provider,2026-06-30,3,Sentetik A,1800,https://sentetik.invalid/kayit,Sentetik ölçüm sağlayıcı
syn:p01,2025,shots,2.5,per90,syn-olcum,provider,2026-06-30,3,Sentetik A,1800,https://sentetik.invalid/kayit,Sentetik ölçüm sağlayıcı
syn:p02,2025,wage,1040000,eur_year,syn-kap,kap,2026-06-30,3,,,,
syn:p02,2025,contractEnd,2028,year,syn-kap,kap,2026-06-30,3,,,,
```

```bash
# Deneme: depodaki sentetik örnek sentetik pakete karşı işlenir, hiçbir dosya yazılmaz.
npm run import:data
# Kendi dosyanla deneme (yerleşik pakete karşı; paket değişmez, rapor yazdırılır):
AKTAR_DOSYA=/depo/disi/veri.csv npm run import:data
# Yazma: sonuç paket ayrı bir dosyaya yazılır; oyuna editör ekranından JSON olarak yüklenir.
AKTAR_DOSYA=/depo/disi/veri.csv AKTAR_YAZ=1 AKTAR_CIKTI=/depo/disi/paket-yeni.json npm run import:data
```

Örnekteki `shots` satırı 90 dakika başına verildiği için toplam `yuvarla(2,5 × 1800 / 90) = 50` şut olarak yazılır; yıllık ücret
`yuvarla(1.040.000 / 52) = 20.000` €/hafta olur. Aynı dosya ikinci kez işlenince paket değişmez. Gerçek veri dosyaları, gerçek
adlar ve erişim anahtarları depoya eklenmez.
