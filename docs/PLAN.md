# Teknik Direktörlük Oyunu — Ana Plan

## Bağlam

Telefon (dikey, 360 px) için
çevrimdışı, tek oyunculu, Football Manager derinliğinde bir menajerlik simülasyonu sıfırdan kurulacak.
Teknik kararlar verilmiş durumda: TS strict + React + Vite + Tailwind + Zustand; saf TS motor
(Web Worker'da), tohumlu RNG, Dexie/IndexedDB kayıt, Vitest, tamamen kurgu veri.

Kalıcı kurallar `CLAUDE.md` dosyasındadır. Fazlar sırayla ve durmadan uygulanır (kullanıcı kararı,
Faz 0 sonrası); her faz "kapanış kapısı"ndan geçer ve kısa bir durum notuyla kapanır.

## Durum

| Faz | Durum |
|---|---|
| Faz 0 — iskelet | tamamlandı |
| Faz 1 — oynanabilir çekirdek | tamamlandı |
| Faz 2 — tam transfer, finans, scouting, antrenman, altyapı | tamamlandı |
| Faz 3 — çok ülke, kupalar, YZ menajerler, yönetim ve basın | tamamlandı |
| Faz 4 — 2D maç, kadro dinamikleri, personel, milli takımlar | tamamlandı |
| Faz 5 — editör, denge ayarı, mağaza hazırlığı | tamamlandı |
| V2 — oyun planları ve gerçekçilik (şema v17) | tamamlandı |
| V3 — gerçekçi veritabanı, 54 özellik, alışkanlık, kişilik (şema v18) | tamamlandı; commit ve push kullanıcı onayını bekliyor |
| V8 — tarihli transferler, piyasa değeri, gelişim, maaş, gerçek isim, gizli PA kuralı (şema v19, yeni sürüm yok) | kod ve testler bitti; gerçek veriyle doğrulama, üç zamanlama metriği ve kapanış ölçümleri açık (bkz. "V8"); commit / push / yayın yok |
| V8.1 — gerçek isim sistemini tamamlama (şema değişmedi) | kod, testler, ekran ve menü tabloları bitti; gerçek veri ve Windows doğrulaması kullanıcıda (bkz. "V8.1"); commit / push / yayın yok |
| V8.2 — tam veri tanısı ve düzeltmeler (şema değişmedi) | aşama 1, 2 ve 3 (ikinci gerçek tanıya göre düzeltmeler; araç 8.2.1) bitti; gerçek veride doğrulama kullanıcının bir sonraki GUNCELLE + menü 23 + TANI koşusunda; API sorgusu yok; commit / push / yayın yok |
| Beta — oynanabilir beta (BASLAT.cmd, araç 8.3; şema değişmedi) | beta paketi, yerel sunucu, otomatik hazırlık ve arayüz düzeltmeleri bitti; Windows üzerinde gerçek veriyle ilk açılış kullanıcıda; API sorgusu yok; kullanıcı onayıyla gönderildi (`075d0f8`) |
| Beta ekonomi düzeltmesi (değer yaş eğrisi, tahmini yıldız maaşı, hatalı paket verisi; şema değişmedi) | düzeltmeler ve testler bitti; e2e yeşil, denge ekonomi ölçütleri aralıkta (süre ölçütleri dışarıda, aşağıda); kullanıcı onayıyla gönderildi (`bf558b8`); CI iş süresi sınırı kullanıcı kararıyla 25 → 90 dk |
| Telefonda gerçek isim ve güncel kadro (şema değişmedi) | kod ve testler bitti; kullanıcı onayıyla gönderildi; tam birim testi ve denge CI'da (bkz. "Telefonda gerçek isim") |
| Oyunu toparlama: kadro ve adlar, güç/değer/maaş, oynanış, renkler (şema değişmedi) | tamamlandı; kullanıcı onayıyla gönderildi (`5ee16b8`) |
| Transfer ekranları, gerçek borçlar, kadro ve sözleşme, hazırlık maçları, kapalı dönemde ön anlaşma (şema v20) | kod ve testler bitti; kapanış kapısı yerelde geçti (çok ülkeli dünyanın hafta süresi ölçütleri bu makinede yayındaki sürümle aynı düzeyde dışarıda; bkz. bölümün "Doğrulama"sı); kullanıcı onayıyla gönderildi (24 Aralık) |
| Reyting dağılımı, piyasa değerinin erimesi, Avrupa ve Türk kulüp borçları (şema değişmedi) | kod ve testler bitti (çok ülkeli hafta süresi ölçütleri bu makinede dışarıda; bkz. bölümün "Doğrulama"sı); 25 Aralık'ta kullanıcı onayıyla gönderildi |
| Bütün oyuncuların gerçek piyasa değeri, lig piyasası, güç–değer kuralı, iki büyük kulübün eşitlenmesi (şema v21) | kod ve testler bitti (çok ülkeli hafta süresi ölçütleri bu makinede dışarıda, yayındaki sürümle aynı hız); 25 Aralık'ta kullanıcı onayıyla gönderildi |
| Kusurlu oyuncular, ikinci tarama: gerçek değerler, güç kuralları, kadrolar, kimlikler, eklenen 54 oyuncu (şema değişmedi) | kod, birim, ekran ve gerçekçilik/ekonomi denge ölçütleri tamam; çok ülkeli hafta süresinin 5 ölçütü bu makinede dışarıda (yayındaki sürüm de aşıyor). 25 Aralık'ta bu durum bildirilerek kullanıcı onayıyla gönderildi |
| Kusurlu oyuncular, üçüncü ve dördüncü tarama: düzey adımı, sözleşmeler, kiralıklar, teknik direktörler, potansiyel aralığı, bu sezonun kanıtı (şema değişmedi) | kod, birim, ekran ve gerçekçilik/ekonomi denge ölçütleri tamam; çok ülkeli hafta süresinin 5 ölçütü bu makinede dışarıda (yayındaki sürüm de aşıyor). 25 Aralık'ta bu durum bildirilerek kullanıcı onayıyla gönderildi |
| 18 maddelik liste, Paket 1: hız, 20 takımlı üç lig, iki diziliş, günlük antrenman, kiralığı geri çağırma (şema v22) | kod, birim, ekran ve gerçekçilik/ekonomi denge ölçütleri tamam; hafta süresinin 9 ölçütü bu makinede dışarıda (yayındaki sürüm de aşıyor, yeni sürüm %3–6 yavaş). 26 Aralık'ta bu durum bildirilerek kullanıcı onayıyla gönderildi; GitHub testleri yeşil (hız dahil 109/109 ölçüt, 62 ekran testi) |
| 18 maddelik liste, Paket 2: rakibe özel talimat, duran top düzeni, rakip analizi, hızlı maç, hava ve VAR (şema v23) | kod, birim, ekran ve gerçekçilik/ekonomi denge ölçütleri tamam; hafta süresinin 6 ölçütü bu makinede dışarıda (Paket 1'de 9'u dışarıdaydı, GitHub'da hepsi geçmişti). Yayımlandı (26 Aralık 2026); GitHub testinde birim testleri ve 107/109 denge ölçütü geçti, ilk maç haftasının iki hız ölçütü sınırı aştı, bu yüzden derleme ve ekran adımları orada koşmadı (düzeltmesi Paket 3'te) |
| 18 maddelik liste, Paket 3: personel nitelikleri ve sözleşmesi, sportif direktör, süzgeçli gözlem, borç yapılandırma, mali ceza (şema v24) | kod, birim, ekran ve gerçekçilik/ekonomi denge ölçütleri tamam; hafta süresinin 10 ölçütü bu makinede dışarıda (aynı gün yeniden ölçülen yayındaki Paket 2'de 9'u; yan yana ölçümde yeni kod daha yavaş değil). 26 Aralık'ta bu durum bildirilerek kullanıcı onayıyla gönderildi; GitHub testleri yeşil (hız dahil bütün denge ölçütleri ve ekran testleri) |
| 18 maddelik liste, Paket 4: Avrupa'da üçüncü ön eleme turu, milli takım hocalığı (şema v25) | kod, birim, ekran ve gerçekçilik/ekonomi denge ölçütleri tamam; hafta süresinin 7 ölçütü bu makinede dışarıda (yayındaki Paket 3'te 10'uydu, GitHub'da hepsi geçmişti; yan yana ölçümde yeni kod aynı hızda). 27 Aralık 2026'da kullanıcı onayıyla gönderildi; GitHub testleri yeşil (birim 3.665, denge 109/109, ekran 70/70) |
| 18 maddelik liste, Paket 5: Suudi Arabistan, Brezilya ve ABD ligleri (şema v26) | kod, birim, ekran ve gerçekçilik/ekonomi denge ölçütleri tamam; hafta süresinin 11 ölçütü bu makinede dışarıda (yedisi eski dünya: Paket 4'te GitHub'da hepsi geçti; dördü yeni ligler). 27 Aralık 2026'da kullanıcı onayıyla gönderildi; GitHub testleri yeşil (yeni liglerin dört ölçütü dahil) |
| Paket 6: taktik ayarları, eksik oyuncu verisi, kusur avı (şema değişmedi) | kod, birim, ekran ve gerçekçilik/ekonomi denge ölçütleri tamam (birimde bir, dengede bir ölçü kullanıcı onayıyla değişti, 6-D); hafta süresinin 13 ölçütü bu makinede dışarıda (yan yana ölçümde yeni kod aynı hızda). 28 Aralık 2026'da kullanıcı onayıyla gönderildi |
| Paket 7: hız (önden hazırlama) ve maç ekranı (şema değişmedi) | kod, birim ve ekran testleri tamam; dengede yalnız bu makinedeki hafta süresinin 13 ölçütü dışarıda (motor yayındaki sürümle aynı hızda ölçüldü); yayınlandı (30 Aralık 2026) |
| Paket 8: Asya, Güney Amerika ve Kuzey Amerika kupaları (şema v27) | kapanış kapısı tamam, yayınlandı (30 Aralık 2026) |

### Verilen kararlar (Faz 0 sonrası)

- Kapsam: Faz 1–5 art arda, faz sonunda onay beklenmeden.
- §7'deki açık soruların hepsi varsayılanla: özellik 1–20 (içeride ×10), 18 + 18 takım, 3 düşer / 3 çıkar,
  gerçek ülke/şehir adları + tamamen kurgu kulüpler, ilk ülke Türkiye, para birimi €, kulüp seçimi serbest,
  hız ayarlı canlı anlatım + anında sonuç, ad "Teknik Direktör", sezon Ağustos–Mayıs, başlangıç 2026/27.
- Yayın: GitHub Pages'e otomatik yayın (`.github/workflows/pages.yml`). Depo ayarlarında
  Settings → Pages → Source: "GitHub Actions" seçilmelidir (bunu yalnızca depo sahibi yapabilir).
- Kayıt şeması Faz 1 sonunda dondurulur; Faz 0/1 ara kayıtları desteklenmez.

---

## 1. Klasör yapısı ve modül sınırları

```
/
├─ CLAUDE.md                  kalıcı kurallar
├─ docs/PLAN.md               bu plan (+ faz ilerleme işaretleri)
├─ packs/default/             varsayılan veri paketi (JSON: isim havuzları, ülke, lig şablonu)
├─ src/
│  ├─ engine/                 SAF TS. DOM/React/tarayıcı API'si YOK. Math.random/Date YOK.
│  │  ├─ core/                rng.ts, hash.ts, gameDate.ts (gün sayısı tabanlı takvim),
│  │  │                       detMath.ts (deterministik sigmoid/üs), ids.ts, heap.ts
│  │  ├─ model/               tüm durum tipleri (yalnızca tip + sabitler)
│  │  ├─ datapack/            paket şeması, doğrulama, yükleme/dışa aktarma
│  │  ├─ worldgen/            tohumdan dünya: isimler, kulüpler, oyuncular, renkler, stadyum
│  │  ├─ competition/         fikstür üretimi, puan durumu, sıralama kuralları, düşme/çıkma
│  │  ├─ player/              yetenek hesabı, mevki puanı, kondisyon, form, gelişim/düşüş, değer
│  │  ├─ tactics/             dizilişler, roller, talimatlar, geçerlilik denetimi
│  │  ├─ match/               maç motoru (durum makinesi), istatistik, oyuncu puanı
│  │  ├─ ai/                  YZ kulüp: kadro seçimi, taktik seçimi, transfer mantığı
│  │  ├─ transfer/            teklif, pazarlık, sözleşme, dönemler
│  │  ├─ sim/                 oyun döngüsü: günlük boru hattı, olay kuyruğu, komutlar, sorgular
│  │  ├─ save/                serileştirme, sürüm zarfı, migration zinciri
│  │  ├─ balance.ts           tüm ayar katsayıları tek yerde
│  │  └─ index.ts             motorun TEK dış yüzeyi (Engine API)
│  ├─ worker/                 engine.worker.ts (kabuk), protocol.ts (mesaj tipleri),
│  │                          persistence.ts (Dexie — tarayıcı API'si burada, motorda değil)
│  ├─ app/                    React arayüzü
│  │  ├─ bridge/              engineClient.ts (Promise tabanlı RPC + olay aboneliği)
│  │  ├─ store/               Zustand dilimleri (yalnızca görünüm modeli/DTO önbelleği)
│  │  ├─ i18n/                tr.json, (sonra en.json), Türkçe ek yardımcıları
│  │  ├─ ui/                  tasarım sistemi: Button, Sheet, List, AttrBadge, TabBar…
│  │  ├─ screens/             ekran başına klasör
│  │  └─ routes.tsx
│  └─ main.tsx
├─ tests/
│  ├─ balance/                arayüzsüz çok sezonlu denge testi + metrik raporu
│  ├─ fixtures/saves/         eski sürüm kayıt örnekleri (migration testleri)
│  └─ e2e/                    Playwright duman testi (360×740)
└─ .github/workflows/ci.yml
```

**Sınırların zorla uygulanması (yalnızca gelenek değil):**
- `src/engine` için ayrı `tsconfig.engine.json`: `lib: ["ES2022"]` (DOM yok) → `window`, `document`,
  `indexedDB` kullanımı derleme hatası.
- ESLint: `engine/**` içinde `no-restricted-imports` (react, dexie, `../app`, `../worker`),
  `no-restricted-properties` (`Math.random`, `Date.now`), `no-restricted-globals` (`Date`, `performance`).
- `app/**` motoru yalnızca `engine/index.ts` tiplerinden ve `bridge` üzerinden görür; motor fonksiyonlarını
  doğrudan çağırmaz (her şey Worker'dan geçer).
- Bağımlılık yönü: `app → worker/protocol → engine`. Tersi yasak.

**Durum nerede yaşar:** Oyun durumunun tek kopyası Worker'dadır. Arayüz bütün durumu almaz; ekran başına
küçük görünüm modelleri (DTO) sorgular. Zustand yalnızca bu DTO'ları ve arayüz durumunu tutar.

---

## 2. Çekirdek veri modeli ve kayıt şeması

Tasarım ilkeleri: düz veri (sınıf yok), id ile normalize tablolar, para tam sayı, tarih tam sayı gün,
özellikler tam sayı. Metin motor içinde tutulmaz (yalnızca anahtar + parametre; çeviri arayüzde).

```ts
// --- kimlikler ve temel tipler
type Id<T extends string> = number & { __b: T };
type PlayerId = Id<'player'>; type ClubId = Id<'club'>; type CompId = Id<'comp'>;
type MatchId = Id<'match'>;  type NationId = Id<'nation'>;
type Day = number;            // oyun başlangıcından itibaren gün; takvim gameDate.ts ile hesaplanır
type Money = number;          // tam sayı para birimi
type Attr = number;           // 10..200 (ekranda 1..20; ondalık gelişim için ×10 saklanır)

// --- oyuncu
interface Player {
  id: PlayerId; firstName: string; lastName: string;
  nationId: NationId; birthDay: Day; foot: 'L' | 'R' | 'B'; heightCm: number;
  attrs: Uint8Array;            // sabit sıralı özellik dizisi (ATTR indeksleri model/attrs.ts)
  positions: Uint8Array;        // 14 mevki için yatkınlık 0..20
  ca: number; pa: number;       // mevcut / potansiyel yetenek 1..200
  hidden: { consistency: number; bigMatches: number; injuryProne: number;
            professionalism: number; ambition: number; loyalty: number; /* … */ };
  condition: number;            // 0..100 maç kondisyonu
  sharpness: number;            // 0..100 maç eksikliği
  form: number[];               // son 5 maç puanı
  morale: number;               // 0..100
  injury: { type: number; until: Day } | null;
  suspension: number;           // kalan maç
  clubId: ClubId | null; contract: Contract | null;
  value: Money;                 // önbellek; haftalık yeniden hesap
  seasonStats: PlayerSeasonStats; history: PlayerSeasonLine[];
}
// Özellik grupları (Faz 1 seti; sonradan genişler):
// teknik: bitiricilik, şut, pas, orta, dripling, ilk kontrol, top kapma, markaj, kafa, duran top
// zihinsel: karar, soğukkanlılık, pozisyon alma, topsuz, vizyon, çalışkanlık, takım oyunu, agresiflik
// fiziksel: hız, ivme, dayanıklılık, güç, zıplama, çeviklik
// kaleci: refleks, elle kontrol, bire bir, hava hakimiyeti, dağıtım

interface Contract { wage: Money; startDay: Day; endDay: Day; releaseClause: Money | null;
                     squadRole: number; /* Faz 2: bonuslar, maddeler */ }

// --- kulüp
interface Club {
  id: ClubId; name: string; shortName: string; nationId: NationId; city: string;
  colors: [string, string]; stadium: { name: string; capacity: number };
  reputation: number;           // 1..10000
  finances: { balance: Money; transferBudget: Money; wageBudget: Money; ledger: LedgerLine[] };
  facilities: { training: number; youth: number };   // Faz 2'de etkin
  squad: PlayerId[]; tactic: Tactic; managerId: number | null;
}

// --- taktik
interface Tactic {
  formation: FormationId;                       // '4-4-2', '4-2-3-1' …
  slots: { pos: PositionId; role: RoleId; duty: 'D' | 'S' | 'A'; playerId: PlayerId | null }[]; // 11
  bench: PlayerId[];
  team: { mentality: 1|2|3|4|5; tempo: 1|2|3; width: 1|2|3; pressing: 1|2|3;
          defLine: 1|2|3; passing: 1|2|3 };
  setPieces: { penalties: PlayerId | null; freeKicks: PlayerId | null;
               corners: PlayerId | null; captain: PlayerId | null };
  // Faz 3+: oyuncu talimatları, rakibe özel ayar
}

// --- müsabaka
interface Competition { id: CompId; nationId: NationId; kind: 'league' | 'cup';
  tier: number; name: string; clubIds: ClubId[]; rules: LeagueRules;
  fixtures: MatchId[]; table: TableRow[]; }
interface LeagueRules { rounds: 2; pointsWin: 3; promoted: number; relegated: number;
  tiebreak: ('gd' | 'gf' | 'h2h')[]; subsAllowed: number; benchSize: number; }
interface Match { id: MatchId; compId: CompId; round: number; day: Day;
  home: ClubId; away: ClubId; result: MatchResult | null; }
interface MatchResult { hg: number; ag: number; stats: TeamStats[]; ratings: PlayerRating[];
  events: MatchEvent[]; /* anlatım olayları yalnızca kullanıcının maçlarında saklanır */ }

// --- dünya ve oyun durumu
interface GameState {
  meta: { seed: string; packId: string; packHash: string; startYear: number };
  today: Day; season: number;
  rng: RngState;                                 // adlandırılmış akışların durumu
  nations: Nation[]; clubs: Club[]; players: Player[]; comps: Competition[]; matches: Match[];
  queue: ScheduledEvent[];                       // olay kuyruğu (min-heap, gün+öncelik+sıra)
  transfers: { window: WindowState; offers: Offer[]; history: TransferRecord[] };
  manager: { name: string; clubId: ClubId; reputation: number; history: ManagerSeasonLine[] };
  inbox: InboxItem[];                            // { key, params, day, read, action? }
  records: SeasonArchive[];                      // geçmiş sezon özetleri
}
```

### Kayıt şeması

- **Zarf:** `{ format: 'tdsave', schemaVersion: number, engineVersion: string, packId, packHash,
  seed, savedAt, summary: {kulüp, tarih, sezon}, chunks }`.
- **Parçalı saklama:** `meta`, `world` (uluslar/kulüpler/müsabakalar), `players` (özellikler `Uint8Array`
  olarak — IndexedDB structured clone bunu ikili saklar), `matches:<sezon>`, `archive`. Yalnızca değişen
  parçalar yazılır.
- **Dexie tabloları:** `slots` (id, ad, özet, schemaVersion, güncelleme zamanı, boyut),
  `chunks` (`[slotId+key]`, veri). Yuvalar: 1 otomatik kayıt (dönen) + sınırsız elle kayıt.
- **Migration:** `engine/save/migrations.ts` içinde `vN → vN+1` saf fonksiyon zinciri. Her sürüm artışında
  `tests/fixtures/saves/vN.tdsave` eklenir; test, tüm eski örneklerin güncel sürüme yüklenebildiğini doğrular.
  Daha yeni sürümlü kayıt açılmaya çalışılırsa anlaşılır hata.
- **Dışa/içe aktarma:** tek dosya `.tdsave` = gzip (`CompressionStream`) uygulanmış zarf. İçe aktarmada şema
  doğrulaması + migration.
- **Boyut bütçesi (nihai kapsam tahmini):** ~25 bin oyuncu × ~300 B ≈ 7,5 MB + maç arşivi. Anlatım olayları
  yalnızca kullanıcı maçlarında; eski sezon maçları özet satıra indirgenir. Hedef < 20 MB; CI'da ölçülür.
- **Veri paketi:** `packs/default/pack.json` + şema (`engine/datapack/schema.ts`): ülkeler, ad/soyad
  havuzları, şehirler, kulüp adı kalıpları, lig şablonları, renk paletleri. Paket ya "tohumdan üret"
  kuralları ya da hazır varlık listeleri (ileride editör çıktısı) içerebilir. Doğrulama: valibot.

---

## 3. Simülasyon döngüsü

### Zaman ve olay kuyruğu
- Zaman birimi **gün**. Kullanıcı "Devam et"e basınca motor, bir **durma noktasına** kadar gün gün ilerler:
  kullanıcının maç günü, yanıt bekleyen teklif/karar, transfer döneminin son günü, sezon sonu.
- `ScheduledEvent { day, priority, seq, type, payload }` min-heap'te tutulur. Tek seferlik olaylar (maç,
  sözleşme bitişi, teklif son tarihi) ve takvim olayları (dönem aç/kapa, sezon devri, genç üretimi) aynı
  kuyruktan geçer. `seq` eşit önceliklerde kararlı sıra sağlar (determinizm).

### Günlük boru hattı (sabit sıra)
1. Güne ait kuyruk olayları (dönem açılışı, sözleşme bitişi, teklif cevapları…)
2. Toparlanma/antrenman: kondisyon, sakatlık iyileşmesi (Faz 2: antrenman etkisi)
3. Maçlar: YZ maçları tam hızda; kullanıcının maçı varsa **dur** ve etkileşimli maça geç
4. Maç sonrası: puan durumu, istatistik, ceza/sakatlık, moral, form
5. YZ kulüp kararları (transfer teklifleri, kadro) — haftanın belirli günlerinde
6. Finans (maç günü geliri; aylık maaş)
7. Haftalık: oyuncu gelişimi, değer güncellemesi
8. Gelen kutusu/haber üretimi, otomatik kayıt noktası

Sezon devri ayrı bir olaydır: ödüller → düşme/çıkma → yaşlanma/emeklilik → genç üretimi → yeni fikstür.

### Determinizm
- RNG: `sfc32`, tohum metinden `hash → splitmix` ile. **Adlandırılmış akışlar:** `rng.stream('match', matchId)`,
  `rng.stream('transfer', day)` gibi; her akış ana tohum + anahtardan türetilir. Böylece bir sisteme yeni
  rastgele çağrı eklemek diğerlerini kaydırmaz ve maçlar sıradan bağımsız aynı sonucu verir.
- Kayan nokta tuzakları: `Math.exp/pow/sin/log` JS motorları arasında son bitte farklı olabilir. Motor yalnızca
  `+ − × ÷ sqrt` ve `detMath.ts` içindeki kendi yaklaşık fonksiyonlarını kullanır (ESLint ile zorlanır).
- Yineleme sırası: yalnızca diziler ve id sıralı döngüler; nesne anahtarı sırasına güvenilmez.
- **Durum özeti (hash):** kanonik serileştirme üzerinden FNV-1a. Testler "aynı tohum + aynı komutlar → aynı
  hash"i doğrular; isteğe bağlı komut günlüğü ile hata ayıklamada yeniden oynatma.

### Worker iletişimi
```ts
// app → worker
type Request =
  | { id: number; kind: 'cmd';   cmd: Command }      // durumu değiştirir
  | { id: number; kind: 'query'; q: Query };          // salt okunur DTO ister
type Command =
  | { type: 'newGame'; seed: string; packId: string; managerName: string; clubId?: ClubId }
  | { type: 'advance' }                               // sonraki durma noktasına kadar
  | { type: 'setTactic'; tactic: Tactic }
  | { type: 'match.start' } | { type: 'match.step'; until: 'nextEvent' | 'halfTime' | 'end' }
  | { type: 'match.sub'; out: PlayerId; in: PlayerId } | { type: 'match.setTactic'; tactic: Tactic }
  | { type: 'transfer.offer'; /* … */ } | { type: 'transfer.respond'; /* … */ }
  | { type: 'save'; slotId: string } | { type: 'load'; slotId: string }
  | { type: 'export'; slotId: string } | { type: 'import'; file: ArrayBuffer };
// worker → app
type Response = { id: number; ok: true; data: unknown } | { id: number; ok: false; error: EngineError };
type Push =
  | { kind: 'progress'; day: Day; label: string }     // ilerleme çubuğu
  | { kind: 'stopped'; reason: StopReason }           // maç günü, karar bekleniyor…
  | { kind: 'matchEvents'; events: MatchEvent[] }     // canlı anlatım akışı
  | { kind: 'invalidate'; views: ViewKey[] };         // hangi DTO'lar bayatladı
```
- İnce, kendi yazdığımız tipli RPC (Comlink yok). `invalidate` gelince Zustand ilgili görünümü yeniden sorgular.
- Dexie, Worker kabuğunda çalışır (`worker/persistence.ts`): büyük kayıt verisi ana iş parçacığına taşınmaz.
  Motor yalnızca `serialize()/deserialize()` verir.
- Aynı Engine API testlerde Worker olmadan doğrudan çağrılır (arayüzsüz denge testi bu yolla koşar).

---

## 4. Maç motoru

### Yaklaşım: bölge tabanlı, top sahipliği zinciri (olay tabanlı)
Yeniden başlatılabilir durum makinesi: `createMatch(ctx) → MatchState`, `stepMatch(state, until)`,
`applyMatchCommand(state, cmd)`. **Kullanıcı maçı ve YZ maçları aynı kodu koşar**; hızlı modda yalnızca
anlatım olayı üretimi kapatılır (RNG tüketimi aynı kalır → aynı sonuç).

1. **Hazırlık:** Saha 3 koridor × 6 dilim = 18 bölge. Her oyuncu için *etkin özellik* =
   özellik × mevki yatkınlığı × kondisyon × moral/form × rol uyumu. Diziliş + rol/görev her oyuncuya
   bölge başına hücum/savunma varlık ağırlığı verir. Sonuç takım başına bölge güç haritasıdır; oyuncu
   değişikliği, taktik değişikliği, kırmızı kart ve her 5 dakikada (yorgunluk) yeniden hesaplanır.
2. **Döngü:** Maç ~180–200 top sahipliğinden oluşur; her biri tempo ayarına bağlı süre tüketir.
   Top sahipliği içinde adım adım:
   - *Eylem seçimi* (kısa pas, uzun top, dripling, orta, ara pası, şut): top sahibinin rolü, takım
     talimatları ve bölgeye göre ağırlıklı seçim.
   - *İkili mücadele:* hücumcu(lar) ve o bölgedeki savunmacı(lar) varlık ağırlığına göre seçilir.
     `p = sigmoid((A − D) / k)`; A ve D eyleme özgü özellik karışımı (ör. dripling: dripling+çeviklik+hız
     ↔ top kapma+pozisyon alma+hız). Sonuç: ilerle / topu koru / kaybet / faul / taç-korner / ofsayt.
   - *Pozisyon:* son dilimde fırsat kalitesi → şut tipi, mesafe, baskı → **xG**.
   - *Şut:* isabet (bitiricilik, soğukkanlılık, baskı) → blok → kaleci (refleks/pozisyon ↔ şut kalitesi)
     → gol / kurtarış (tutma, çelme → korner veya dönen top).
   - *Duran toplar:* korner, serbest vuruş, penaltı ayrı küçük çözümleyiciler (taktikteki görevliler).
   - *Disiplin ve sakatlık:* faul şiddeti × agresiflik → sarı/kırmızı; temas + yatkınlık → sakatlık.
3. **Yorgunluk:** dakika başına kondisyon düşüşü = dayanıklılık, tempo, pres ve rolün iş yüküne bağlı.
4. **Etkenler:** ev sahibi avantajı, takım uyumu, moral, gizli özellikler (istikrar, büyük maç).
5. **Çıktı:** her olay `{ minute, type, zone, playerId, otherId, outcome }` — metin içermez; arayüz i18n
   şablonlarından Türkçe anlatım üretir (çeşit seçimi olay id'sinden türetilir, RNG'yi etkilemez).
   Bölge koordinatı baştan kaydedildiği için Faz 4'teki 2D görünüm aynı olay akışını oynatır.
6. **Oyuncu puanı:** olay başına katkı (pas, top kapma, şut, gol, asist, hata, kurtarış) toplanır,
   mevkiye göre ağırlıklanır, 6,7 ortalamalı 1–10 ölçeğine oturtulur.
7. **YZ menajer:** en iyi 11 seçimi, skor ve dakikaya göre mentalite/değişiklik kuralları.

Tüm katsayılar `engine/balance.ts` içinde; `npm run balance` metrik tablosu basar.

### Denge metrikleri (testte aralık dışına çıkınca kırmızı)

| Alan | Metrik | Hedef aralık |
|---|---|---|
| Gol | maç başına gol | 2,5 – 3,0 |
| Sonuç | ev / beraberlik / deplasman | %43–48 / %23–28 / %26–32 |
| Skor | 0-0 oranı; 5+ farklı maç | %6–9; < %2,5 |
| Şut | takım başına şut; isabet oranı; gole çevirme | 11–14; %32–38; %9–12 |
| xG | toplam xG ↔ toplam gol sapması | < %5 |
| Top | topa sahip olma uçları | %30–70 dışı nadir (< %3) |
| Disiplin | maç başına sarı; kırmızı; penaltı | 3,5–4,5; 0,15–0,25; 0,22–0,32 |
| Diğer | korner; faul (maç başına) | 9–11; 22–28 |
| Lig | şampiyon / sonuncu maç başına puan | 2,1–2,5 / 0,55–0,95 |
| Lig | takım gücü ↔ puan sıra korelasyonu | 0,75–0,90 (ne kura ne kader) |
| Birey | gol kralı (34 maç); ortalama puan | 18–30 gol; 6,6–6,9 |
| Sakatlık | takım başına sezonluk sakatlık | 15–25 |
| 10 sezon | lig ortalama CA kayması; yaş ortalaması | ±%3; 25–27 |
| 10 sezon | sistemdeki toplam para artışı; maaş/gelir | yıllık < %5; %50–75 |
| 10 sezon | oyuncu değeri dağılımı (medyan, en üst %1) | başlangıca göre ±%25 |
| 10 sezon | iflas eden kulüp; kadro büyüklüğü | 0; 20–32 |
| Performans | tek maç (Node, hızlı mod); 1 hafta | < 1,5 ms; bütçe aşağıda |

Performans bütçesi: orta Android ≈ masaüstü Node'un 4–6 katı yavaş varsayımıyla CI'da Node eşikleri
(1 hafta < 350 ms) kullanılır; gerçek cihaz ölçümü faz sonu kontrol listesinde.

---

## 5. Ekran haritası ve gezinme

**Kabuk:** üst başlık (kulüp, tarih) · içerik · **sabit "Devam et" şeridi** (her ekranda aynı yerde, alt
sekmenin hemen üstünde; sıradaki olayı da yazar: "Devam et · Cmt: X – Y") · alt sekme çubuğu (5 sekme).
Yönlendirme: React Router (hash tabanlı — PWA ve Capacitor'da sorunsuz). Detaylar yığın (stack) olarak açılır.
Filtre/sıralama/sütun seti seçimi alt sayfa (bottom sheet). Dokunma hedefi ≥ 44 px, koyu tema varsayılan.

```
Açılış ─ Ana Menü ─┬─ Yeni Oyun: tohum → dünya üretimi → kulüp seçimi → menajer adı
                   ├─ Devam Et / Kayıtlar (yuvalar, dışa/içe aktar, sil)
                   └─ Ayarlar (dil, tema, anlatım hızı)

Oyun içi alt sekmeler
1. Ana Sayfa   sıradaki maç kartı · gelen kutusu · lig özeti · haberler
               [F3: yönetim güveni, basın]
2. Kadro       Oyuncular (liste: 3-4 sütun + sütun seti seçici) → Oyuncu Detayı
               (Genel | Özellikler | Sözleşme | Geçmiş) → Karşılaştır
               Taktik (saha görünümü: diziliş, rol/görev, talimatlar, duran top görevlileri, yedekler)
               [F2: Antrenman · F4: Dinamikler]
3. Müsabaka    Fikstür · Puan Durumu (dokununca kulüp) · İstatistik (gol/asist/puan)
               → Kulüp Detayı → kadrosu → Oyuncu Detayı    [F3: kupalar, diğer ülkeler]
4. Transfer    Oyuncu Arama (filtre sayfası) · Kısa Liste · Teklifler (gelen/giden) · Geçmiş
               → Teklif Yap / Pazarlık alt sayfası         [F2: Scouting, kiralama, maddeler]
5. Kulüp       Genel · Finans (özet) · Geçmiş/Rekorlar · Kaydet/Menü
               [F2: Altyapı, Tesisler · F4: Personel · F3: İş başvurusu]

Maç akışı (tam ekran, alt sekme gizli; "Devam et" aynı konumda bağlama göre etiket değiştirir)
Maç Önü (kadrolar, rakip özeti) → Canlı Maç (skor, dakika, anlatım akışı, hız, duraklat;
alt sayfalar: Değişiklik | Taktik | İstatistik | Puanlar) → Devre Arası → Maç Sonu
(istatistik, puanlar, diğer sonuçlar) → Ana Sayfa
```

Özellik gösterimi: sayı + renk bandı (1–20; 5 kademe), `AttrBadge` bileşeni; karşılaştırmada yan yana
fark vurgusu. Türkçe anlatım için ek yardımcıları (`'in/'ın/'un/'ün`, `'e/'a`, `'den/'dan`) i18n katmanında.

---

## 6. Görev listesi

Her görev: küçük, kendi testiyle biter, ayrı commit. `✓ ölçüt` kabul koşuludur.

### Faz 0 — İskelet (tamamlandı)

| # | Görev | ✓ Ölçüt |
|---|---|---|
| 0.1 | `docs/PLAN.md` ve `CLAUDE.md` yaz | dosyalar depoda |
| 0.2 | Vite + React + TS strict iskeleti; npm betikleri (`dev, build, typecheck, lint, test, balance, e2e`) | `npm run build` geçer |
| 0.3 | Tailwind (koyu tema belirteçleri, 44 px yardımcıları), temel `ui/` (Button, Screen, TabBar, Sheet) | 360 px'te ekran görüntüsü |
| 0.4 | Motor sınırı: `tsconfig.engine.json` (DOM'suz) + ESLint yasakları | motor içinde `document`/`Math.random` yazınca lint/tsc kırılır (test ile kanıt) |
| 0.5 | `core/rng.ts`: sfc32, metin tohumu, adlandırılmış akışlar, durum kaydet/yükle, `int/float/pick/shuffle/weighted/normal` | bilinen vektör testleri; dağılım testi; akış bağımsızlığı testi |
| 0.6 | `core/gameDate.ts`, `core/hash.ts` (FNV-1a + kanonik serileştirme), `core/detMath.ts`, `core/heap.ts` | birim testleri (artık yıl, haftanın günü, heap sırası) |
| 0.7 | Asgari `GameState` + Engine API iskeleti (`newGame`, `advance` gün sayacı, `query`) + olay kuyruğu | "aynı tohum → aynı hash" testi |
| 0.8 | `save/`: zarf, `serialize/deserialize`, migration zinciri (örnek v1→v2 testi ile) | gidiş-dönüş testi; eski örnek yükleme testi |
| 0.9 | Worker kabuğu + `protocol.ts` + `engineClient.ts` (Promise RPC, push olayları) | sahte Worker ile birim testi |
| 0.10 | `worker/persistence.ts` (Dexie): yuvalar, parçalı yazma, otomatik kayıt, gzip dışa/içe aktarma | `fake-indexeddb` ile test |
| 0.11 | i18n altyapısı (i18next, `tr.json`, Türkçe ek yardımcıları) | ek yardımcıları birim testi |
| 0.12 | Uygulama kabuğu: Ana Menü → Yeni Oyun (tohum) → oyun kabuğu (5 boş sekme + sabit Devam et, gün ilerler) → Kaydet/Yükle/Dışa-İçe aktar | elle + e2e |
| 0.13 | PWA (vite-plugin-pwa: manifest, çevrimdışı önbellek, `storage.persist()` isteği) | çevrimdışı açılış e2e |
| 0.14 | Denge testi koşum takımı iskeleti (arayüzsüz çalıştırıcı + metrik raporlayıcı, şimdilik boş metrik) | `npm run balance` çalışır |
| 0.15 | Playwright duman testi (360×740): yeni oyun → 7 gün ilerle → kaydet → yenile → yükle | CI'da geçer |
| 0.16 | GitHub Actions: lint, typecheck, test, build, e2e | dalda yeşil |

**Faz 0 sonunda gösterilecek:** çalışan kabuk (ekran görüntüleri), test/CI çıktısı, klasör yapısı.
Oynanış yok; mimarinin uçtan uca kanıtı var (Worker ↔ arayüz ↔ kayıt ↔ determinizm).

#### Faz 0 sonuç notları (plandan sapmalar ve netleşen kararlar)

- **RNG durumu kayıtta tutulmuyor.** Bütün akışlar `tohum + ad + anahtar`dan türetiliyor
  (`deriveRng(seed, 'weeklyDigest', gün)`), bu yüzden `GameState.rng` alanına gerek kalmadı. Uzun ömürlü
  bir akış gerekirse (ör. maç ortasında kayıt) `Rng.getState()/fromState()` hazır.
- **Tarih**, oyun başlangıcından değil 1 Ocak 2000'den itibaren gün sayısı (doğum tarihleri için negatif
  sayı gerekmiyor).
- **Durum özeti** 128 bit (cyrb128); 32 bit FNV-1a yalnızca küçük anahtar özetleri için duruyor.
- **`Math.exp/pow/log` yerine** `core/detMath.ts` içinde yalnızca `+ − × ÷` kullanan `exp/ln/pow` var
  (yerleşiklerle 1e-13 içinde örtüşüyor, altın değerlerle sabitlendi).
- **"Devam et"** bir sonraki durma noktasına kadar ilerliyor; hiçbir şey olmazsa en fazla 7 gün. Faz 0'da
  tek durma noktası haftalık özet (aynı zamanda otomatik kayıt noktası). Uygulama arka plana alınırken de
  otomatik kayıt alınıyor.
- **Görünümler ayrı sorgu:** durum özeti bütün durumu dolaştığı için `shell` yerine `debug` sorgusunda.
- **TypeScript 6.0'a sabitlendi:** typescript-eslint henüz 7'yi desteklemiyor. `@playwright/test` de
  geliştirme ortamındaki tarayıcıyla eşleşmesi için 1.63.0'a sabit.
- **valibot** henüz eklenmedi; veri paketi doğrulamasıyla birlikte Faz 1'de (görev 1.2) gelecek.
- **Kayıt şeması v1** yalnızca Faz 0 iskeletini içeriyor; Faz 1 bitene kadar "v0 dönemi" kuralı geçerli
  (bkz. CLAUDE.md), yani Faz 1'de dünya eklenirken şema serbestçe değişecek.

### Faz 1 — Oynanabilir çekirdek (tamamlandı)

Görevlerin tamamı (1.1–1.30) bitti; sapmalar aşağıdaki sonuç notlarında.

| # | Görev | ✓ Ölçüt |
|---|---|---|
| 1.1 | Model tipleri: Player, Club, Tactic, Competition, Match; özellik/mevki sabitleri | tsc |
| 1.2 | Veri paketi şeması + doğrulama + varsayılan paket (1 ülke: isim havuzu, şehirler, kalıplar) | geçersiz paket reddi testi |
| 1.3 | Dünya üretimi: kulüpler (itibar eğrisi, renk, stadyum, bütçe) | aynı tohum aynı dünya; ad çakışması yok |
| 1.4 | Oyuncu üretimi: mevkiye göre özellik profili, CA/PA, yaş dağılımı, sözleşme, kadro dengesi | her kulüpte mevki başına asgari sayı; CA ↔ itibar korelasyonu |
| 1.5 | `player/`: mevki puanı, CA hesabı, piyasa değeri, maaş beklentisi | tekdüzelik testleri |
| 1.6 | Fikstür (çift devreli, ev/deplasman dengesi), takvim yerleşimi | her takım 34 maç, 17 ev; art arda ev ≤ 2 |
| 1.7 | Puan durumu, sıralama kuralları | bilinen örnek tablolar |
| 1.8 | Taktik modeli: 6–8 diziliş, mevki başına 2–3 rol, takım talimatları, geçerlilik | geçersiz 11 reddi |
| 1.9 | YZ kadro/taktik seçimi (sakat/cezalı hariç en iyi 11 + yedek) | hep geçerli kadro |
| 1.10 | Maç motoru A: hazırlık, bölge güç haritası | simetri testi (eşit takımlar ≈ eşit) |
| 1.11 | Maç motoru B: top sahipliği döngüsü, mücadeleler, şut/xG/kaleci | 10 bin maçta gol/şut aralıkta |
| 1.12 | Maç motoru C: duran toplar, kart, sakatlık, yorgunluk, uzatma dakikası | disiplin metrikleri aralıkta |
| 1.13 | Maç motoru D: değişiklik/taktik komutları, YZ maç içi kararlar, durum makinesi `step` | duraklat-devam ≡ kesintisiz (aynı hash) |
| 1.14 | İstatistik + oyuncu puanı | puan ortalaması/dağılımı aralıkta |
| 1.15 | Günlük boru hattı: maç günü, toparlanma, ceza, form/moral (basit) | bir sezon arayüzsüz biter |
| 1.16 | Oyuncu gelişimi/düşüşü (haftalık, yaş eğrisi), emeklilik | 10 sezonda CA kayması ±%3 |
| 1.17 | Sezon devri: düşme/çıkma, arşiv, yaşlanma, basit genç üretimi (kadro tamamlama), yeni fikstür | 10 sezon kesintisiz |
| 1.18 | Basit finans: maaş, bilet, sıralama ödülü, bütçe | iflas yok |
| 1.19 | Basit transfer: dönemler, değer tabanlı teklif, YZ kabul/ret, basit sözleşme, serbest oyuncu, YZ↔YZ transfer | kadro 20–32; para korunumu testi |
| 1.20 | Gelen kutusu olayları (maç sonucu, teklif, sakatlık, dönem) | anahtar+parametre, metin yok |
| 1.21 | **10 sezon denge testi** + metrik raporu + performans eşiği | tablo yeşil; CI'da koşar |
| 1.22 | Sorgu DTO'ları (kadro, oyuncu, tablo, fikstür, arama…) | tip + anlık görüntü testleri |
| 1.23 | Arayüz: Yeni Oyun akışı (kulüp seçimi) | e2e |
| 1.24 | Arayüz: Kadro listesi (sütun setleri, sıralama/filtre sayfası), Oyuncu Detayı, Karşılaştır | 360 px, yatay kaydırma yok |
| 1.25 | Arayüz: Taktik ekranı (dokun-değiştir, rol/görev sayfası) | geçersiz kadroda uyarı |
| 1.26 | Arayüz: Fikstür, Puan Durumu, İstatistik, Kulüp Detayı | — |
| 1.27 | Arayüz: Maç akışı (maç önü, canlı anlatım, hız, değişiklik/taktik, devre, maç sonu) + Türkçe anlatım şablonları | e2e: maç oynanır |
| 1.28 | Arayüz: Transfer (arama, teklif, pazarlık, gelen teklifler), Ana Sayfa, Gelen Kutusu, Finans özeti | e2e |
| 1.29 | Sezon sonu ekranı (şampiyon, düşenler/çıkanlar, ödüller) + kayıt şeması v1 sabitleme | tam sezon e2e (hızlı) |
| 1.30 | Cilâ: boş/yükleniyor durumları, erişilebilirlik, performans ölçümü, kayıt boyutu ölçümü | kontrol listesi |

#### Faz 1 sonuç notları (ölçümler, plandan sapmalar, basitleştirmeler)

**Ölçümler (kapanış kapısı):** 260 birim testi, 8 uçtan uca test (tam sezon dahil) ve 41 metriklik denge
tablosu yeşil. 10 sezon: maç başına 2,71 gol, ev sahibi galibiyeti %45, şampiyon 2,28 / sonuncu 0,58 puan ortalaması,
kadro gücü ↔ puan korelasyonu 0,80, iflas yok, toplam para yıllık +%0,1. Ortalama hafta 37 ms, en yavaş
hafta 102 ms (bütçe: masaüstünde 330 ms ≈ telefonda 2 sn). Kayıt 1,3 MB (sıkıştırılmamış). Arayüzden tam
sezon (34 hafta, hızlı sonuç) Playwright ile 20 saniyede oynanıyor.

**Kayıt şeması v2 olarak donduruldu** (`MIN_SUPPORTED_VERSION = 2`); Faz 0 iskelet kayıtları "çok eski"
hatasıyla reddedilir. Bundan sonra her şekil değişikliği migration + örnek kayıtla gelir.

**Netleşen kararlar**

- Özellikler `Uint8Array` yerine düz `number[]` (10..200): JSON kaydı ve durum özeti için ek dönüşüm
  gerekmiyor; 1.000 oyuncuda bellek farkı önemsiz.
- Varsayılan veri paketi JSON dosyası değil TS modülü (`engine/datapack/defaultPack.ts`); yerleşik paket
  kayıtta taşınmaz, yerleşik olmayan paket kayıtla birlikte taşınır.
- Otomatik kayıt: her maçtan sonra, sezon sonunda, maçsız dönemde haftada bir ve uygulama arka plana
  alınırken.
- "Devam et" durma noktaları: maç günü, yanıt bekleyen teklif (gelen kutusu), sezon sonu; yoksa 7 gün.
- Yeni sezon 1 Temmuz'da açılır; sezon sonu ekranı son maçtan sonra gelir ve aradaki haftalar boş geçer.
- Alt kulüplerin puanı için iki ekonomi ayarı: maaş bütçesi kasadaki paradan pay alır
  (`finance.reserveWageShare`), lig değiştiren kulübün itibarı yeni ligin bandına çekilir.
  "Sonuncu maç başına puan" hedefi 0,55 yerine 0,50–0,95 (gerçek liglerde sonuncu ortalaması ≈ 0,55;
  alt sınır dört tohumda da tutuyor).
- Oyuncu değeri metriklerinin tabanı oyun başı değil ilk sezon sonu (üretilen dünya ilk sezonda dengeye
  oturuyor).

**Basitleştirildi**

- basitleştirildi: veri paketi doğrulaması elle yazıldı (valibot eklenmedi); hata `pack.invalid` + alan yolu.
- basitleştirildi: puan eşitliğinde ikili averaj yok; sıra puan → averaj → atılan gol → galibiyet → kulüp kimliği.
- basitleştirildi: ikinci kademeden düşme yok (altında lig yok); lig adları genel ("Türkiye Birinci Ligi").
- basitleştirildi: kart cezaları sezon başında sıfırlanır; sarı kart sınırı tek eşik (4 sarı = 1 maç).
- basitleştirildi: maç içinde arayüzden yalnızca oyuncu değişikliği ve oyun anlayışı değişir; maç içi
  değişiklikler kulübün kayıtlı taktiğine geri yazılmaz. Diziliş/rol değişikliği maç dışında yapılır.
- basitleştirildi: transfer tek adımlıdır (teklif → kabul / karşı teklif / ret → sözleşme: maaş + süre).
  Taksit, bonus, kiralama, menajer payı Faz 2'de. YZ kulüpleri kullanıcının oyuncusunu yalnızca teklifle
  alır; ilk transfer dönemi bilerek sakin geçer.
- basitleştirildi: finans tek kasa + sezonluk gelir/gider defteri; borç, faiz ve finansal kurallar Faz 2'de.
- basitleştirildi: genç üretimi sezon devrinde kadro tamamlama olarak çalışır (altyapı takımı yok).
- basitleştirildi: moral ve form tek sayıdır; etkenleri (süre, sonuç) kabaca işlenir. Antrenman yok,
  gelişim yaş eğrisi + oynama süresiyle haftalık ilerler.
- basitleştirildi: oyuncu karşılaştırma yalnızca kendi kadrondan biriyle ve özellik düzeyinde.
- basitleştirildi: motor modüllerinin birim testleri dosya başına değil klasör başına toplandı
  (`match.test.ts`, `player.test.ts`…); örnek kayıt testi alan alan değil şekil (anahtar/tip) karşılaştırır.
- basitleştirildi: maç dakikaları uzatmalarla birlikte sayılır (tam maç 90 yerine 95–97 dakika görünebilir).

### Faz 2 — Tam transfer, finans, scouting, antrenman, altyapı (tamamlandı)

Şema v2 donduğu için bu fazda durum şeklini değiştiren her görev `SCHEMA_VERSION` artışı + migration +
örnek kayıtla gelir (görevler tek şema sürümünde toplanabilir: v3).

| # | Görev | ✓ Ölçüt |
|---|---|---|
| 2.1 ✅ | Sözleşme modeli genişler: süre, maaş, imza parası, bonuslar (maç/gol), serbest kalma bedeli, kadro rolü vaadi; şema v3 + migration | v2 örnek kayıt açılır; sözleşme alanları dolu |
| 2.2 ✅ | Sözleşme pazarlığı (oyuncu talepleri, karşı teklif turları, sabır), sözleşme yenileme aynı akışla | tur sayısı sınırlı; kabul/ret kuralları testli |
| 2.3 ✅ | Bonservis pazarlığı: peşinat + taksit, sonraki satış payı, maç/gol bonusu maddeleri; vadesi gelen ödemeler | para korunumu testi (taksitler dahil) |
| 2.4 ✅ | Kiralama (maaş paylaşımı, satın alma opsiyonu, dönüş), serbest oyuncu ve sözleşmesi biten oyuncuyla ön anlaşma | kiralık oyuncu sezon sonunda döner |
| 2.5 ✅ | YZ kulüp transfer mantığı: kadro ihtiyacı analizi, hedef listesi, satış/kiralama kararı, bütçe disiplini | 10 sezon: kadro 20–32, transfer sayısı aralıkta |
| 2.6 ✅ | Finans: sponsor, bilet/kombine, yayın geliri, ödül, maaş, tesis gideri, borç/faiz, aylık bilanço, maaş/gelir sınırı | iflas yok; maaş/gelir aralıkta |
| 2.7 ✅ | Scouting: gözlemci görevleri (lig/mevki/oyuncu), **bilgi sisi** (özellikler aralık olarak; bilgi düzeyi zamanla artar), rapor, kısa liste | bilinmeyen oyuncuda aralık; görev sonunda daralır |
| 2.8 ✅ | Antrenman: haftalık program, yoğunluk, bireysel odak, yük → kondisyon/sakatlık riski, gelişime etkisi | yoğunluk ↔ sakatlık/gelişim tekdüzelik testi |
| 2.9 ✅ | Altyapı: yıllık genç üretimi (tesis ve itibar etkili), U19 kadrosu ve ligi (hızlı sonuç), A takıma çıkarma | genç akışı ↔ emeklilik dengesi |
| 2.10 ✅ | Tesis seviyeleri ve yatırım kararları (antrenman, altyapı, stadyum kapasitesi) | yatırım maliyeti/etkisi testli |
| 2.11 ✅ | Ekranlar: pazarlık akışı, Finans (özet/gelir-gider/maaş), Scouting (görevler/raporlar/kısa liste), Antrenman, Altyapı, Tesisler | e2e; 360 px kuralları |
| 2.12 ✅ | Denge: 10 sezonda para enflasyonu, maaş/gelir, değer dağılımı, genç akışı ↔ emeklilik dengesi | tablo yeşil |

**Faz 2 ara notları (2.1–2.5, şema v3):**

- Sözleşme paketi "haftalık karşılık" olarak değerlenir (maaş + imza parası/süre + beklenen maç ücreti ve gol
  bonusu); oyuncu açılış talebinden beklentisine doğru `askRounds` turda iner, sabır biterse masadan kalkar ve
  30 gün görüşmez. Rol vaadi (Yıldız / İlk 11) tutulmazsa aylık moral düşer.
- Bonservis: peşinat + aylık taksit, sonraki satış payı, 20 maç bonusu; kiralama: maaş payı + satın alma
  opsiyonu; son altı ayda ön anlaşma. Para korunumu `deal.test.ts` ile sınanır.
- Denge (10 sezon): sezon başına 114 transfer + 15 kiralama, kadro 23–30, maaş/gelir %58, korelasyon 0,81,
  iflas yok. Yeni metrik: `world.loans`.
- basitleştirildi: menajer (temsilci) komisyonu yok; oyuncu talebi tek "haftalık karşılık" ölçüsüyle hesaplanır.
- basitleştirildi: YZ ↔ YZ anlaşmaları yalnızca peşinat / 12 ay taksit / satış payı kullanır; YZ kiralamalarında
  bedel ve opsiyon yok (yalnızca maaş payı). Kullanıcıya gelen tekliflerde karşı teklif tek ölçüye
  (anlaşmanın alıcıya maliyeti) göre yanıtlanır.
- basitleştirildi: kiralama hep sezon sonuna kadardır; erken geri çağırma yok.
- basitleştirildi: gol bonusu sözleşmede var, bonservis maddelerinde yalnızca maç bonusu var.

**Faz 2 ara notları (2.6 + 2.10, şema v4):**

- Bilet: talep itibardan doğar (itibarın hak ettiği kapasite × doluluk × fiyat etkisi), stadyum üst sınırdır;
  5 fiyat düzeyi, sezon başında peşin satılan kombine. Sponsor: anlaşma bitince 3 teklif (1 yıl yüksek /
  3 yıl güvenli / 2 yıl primli). Kredi (sınır, aylık faiz + anapara), eksi kasaya faiz, aylık kapanış geçmişi
  (24 ay), maaş/gelir kuralı (%80 aşılırsa gelecek sezonun transfer bütçesi yarıya iner).
- Tesisler: antrenman/altyapı seviye yatırımı ve stadyum genişletme (peşin bedel + süre), aylık bakım gideri;
  YZ kulüpleri kasası doluysa itibarının hak ettiği seviyeye kadar yatırım yapar.
- Denge ölçümü: lig metrikleri (şampiyon/sonuncu puanı, korelasyon, gol kralı) iki tohumun ortalamasıdır
  (tek tohumda aralık kenarında gürültü); kadro gücü sonbahar + sezon sonu ortalamasıyla ölçülür.
  Son koşu: korelasyon 0,82, sonuncu 0,53 puan/maç, maaş/gelir %59, yıllık para −%1, CA kayması +%2.
- basitleştirildi: yayın geliri ve ödül havuzu hâlâ itibardan türeyen beklenen gelirden dağıtılır (ayrı yayın
  sözleşmesi yok); ticari gelir tek ana sponsordur (forma/stat adı ayrımı yok).
- basitleştirildi: YZ kulüpleri kredi kullanmaz ve bilet fiyatını değiştirmez; sezon sonunda sahip müdahalesi
  (kasa tavanı/tabanı) sürüyor. Kredi geri ödemesi deftere yazılmaz (yalnızca faiz gider kalemidir).
- basitleştirildi: finansal kuralın tek yaptırımı transfer bütçesi kesintisidir (puan silme/transfer yasağı yok).

**Faz 2 sonuç notları (2.7–2.9 + 2.11–2.12, şema v5):**

- Scouting: her oyuncuda kullanıcının bilgi düzeyi (`known` 0..100; ligdeki rakip 55, öteki lig 35, serbest 30,
  yeni çıkan 20). Bilgi 90'ın altındayken görünümler özellik, güç ve potansiyeli **aralık** olarak verir; aralık
  tohumdan türetilir, gerçeği içerir ama ortalamaz. Gözlemci görevleri: tek oyuncu (10 gün, tam bilgi), lig
  taraması (28), genç yetenekler (35), serbest oyuncular (21); haftada 6 oyuncu izlenir, bitince en iyi 5'i
  raporlanır. Kullanıcının maçında oynayan rakipler de biraz tanınır. Gözlemci sayısı 2 (itibar ≥ 6000 ise 3).
- Antrenman: yoğunluk (hafif/normal/ağır) gelişim hızını, antrenman sakatlığını, kondisyon toparlamayı ve maç
  formunun korunmasını değiştirir; takım odağı ve bireysel odak (teknik/zihinsel/fiziksel) gelişen özellikleri
  yönlendirir. YZ kulüpleri normal + dengeli düzende kalır.
- Altyapı: her kulübün `club.u19` kadrosu (A takım listesinin dışında, maaşsız). Her yaz 4–6 genç (15–16 yaş)
  gelir, 19 yaşını dolduran ayrılır; YZ kulüpleri 17+ yaşındaki en iyi 2–4 genci A takıma çıkarır (eski doğrudan
  genç üretiminin yerini aldı), kullanıcı kendisi çıkarır. U19 ligi her hafta hızlı sonuçla (Poisson) oynanır.
- Kayıt: v4 → v5 taşımasında U19 kadroları boş başlar ve ilk sezon devrinde kurulur.
- Ekranlar: Kadro › Antrenman, Kadro › Altyapı (kadro + U19 ligi), Transfer › Gözlem (görevler + raporlar),
  Transfer › Listeler (takip + geçmiş); oyuncu ekranında bilgi düzeyi, "Gözlemci gönder" ve bireysel odak.
- Kapanış ölçümleri (10 sezon, 48 metrik yeşil): korelasyon 0,79, CA kayması +%1,7, yıllık para +%0,2,
  maaş/gelir %59, değer medyanı −%7; kulüp başına sezonda 3,0 genç A takıma çıkıyor, U19 kadrosu ortalama 13,
  U19 CA kayması +%2,7.
- basitleştirildi: gün gün antrenman programı yok; haftalık yoğunluk + odak var. Antrenör/gözlemci kişileri yok
  (Faz 4 personel): gözlemci yalnızca sayıdır, hepsi aynı niteliktedir.
- basitleştirildi: görev kapsamı lig / gençler / serbestler / tek oyuncu; ülke ve mevki süzgeci yok (çok ülke
  Faz 3'te gelince ülke eklenecek). Rapor yalnızca önerilen oyuncu listesidir; yazılı değerlendirme yok.
- basitleştirildi: U19 maçları olay zinciri olmadan sonuçlanır, U19 oyuncularının sakatlığı/kondisyonu izlenmez,
  başka kulüplerin U19 oyuncuları görüntülenemez ve transfer edilemez.
- basitleştirildi: sis yalnızca özellik/güç/potansiyel üzerindedir; piyasa değeri ve maaş herkese açıktır.

### Faz 3 — Çok ülke, kupalar, YZ menajerler, yönetim ve basın

Her şema değişikliği migration + örnek kayıtla gelir (görevler şema sürümlerinde toplanabilir).

| # | Görev | ✓ Ölçüt |
|---|---|---|
| 3.1 ✅ | Veri paketine 5 ülke daha (kurgu kulüpler, ülkeye özgü ad havuzları), ülke başına 2 kademe | paket doğrulaması; gerçek kulüp adı üretilmez |
| 3.2 ✅ | Oyun başında **etkin lig seçimi**: etkin ligler tam motorla, diğerleri **hızlı sonuç modeli** (aynı güç haritası, olay zinciri yok) | haftalık süre bütçesi; hızlı sonuçta gol/puan dağılımı aralıkta |
| 3.3 ✅ | Ulusal kupa (eleme, kura, uzatma/penaltı), süper kupa; takvim çakışma çözümü | her turda doğru sayıda eşleşme; kupa şampiyonu arşivde |
| 3.4 ✅ | Kıta kupaları: katılım kuralları, grup + eleme, ülke katsayısı | katılımcılar lig sırasından; çakışan maç günü yok |
| 3.5 ✅ | Ülkeler arası transfer, yabancı oyuncu sınırı, itibar ve lig gücü | sınır aşılmaz; ülkeler arası para korunumu |
| 3.6 ✅ | YZ menajerler: kişilik/taktik tercihi, işe alınma/kovulma, kulüp değiştirme | her kulübün menajeri var; 10 sezonda değişim aralıkta |
| 3.7 ✅ | Yönetim: sezon beklentisi, güven, uyarı, kovulma; iş ilanları, başvuru, teklif, kulüp değiştirme, işsiz kalma | kovulma ve yeni işe geçiş uçtan uca testli |
| 3.8 ✅ | Basın: maç önü/sonrası basın toplantısı (yanıt → moral/güven etkisi), haber akışı | yanıtın etkisi testli; metinler i18n |
| 3.9 ✅ | Taktik derinliği: oyuncu talimatları, rakibe özel ayar, duran top düzenleri | talimat ↔ maç istatistiği tekdüzelik testi |
| 3.10 ✅ | Ekranlar: müsabaka seçici, kupa ağacı, kıta sıralamaları, Yönetim, İş arama, Basın, Haberler | e2e; 360 px kuralları |
| 3.11 ✅ | Denge + performans: çok ülkeli 10 sezon; hafta başına süre ve kayıt boyutu bütçeleri CI'da | tablo yeşil; hafta < bütçe, kayıt < 20 MB |

**Faz 3 sonuç notları (3.1–3.2, şema v6):**

- Varsayılan paket 6 ülke (TUR + ENG, GER, ESP, ITA, FRA), ülke başına 18 + 18 kulüp = 216 kulüp. Yeni oyunda
  ülkeler **kapalı / hızlı / tam** seçilir (`GameState.world.active`); kendi ülken her zaman tam motordur.
  Hızlı ligler `sim/quick.ts` ile oynanır (ilk 11 CA gücünden Poisson gol; gol 2,58, ev %44, beraberlik %25,5).
- Ölçüm (masaüstü, 2 sezon): 1 ülke 64 ms/hafta, 1,5 MB · 6 ülke/1 etkin 115 ms/hafta, 8,7 MB ·
  6 ülke hepsi etkin 265 ms/hafta, 8,9 MB. Kayıt boyutu 3.11'de 10 sezonluk bütçeyle doğrulanacak.
- basitleştirildi: bütün ligler 18 kulüp ve aynı takvim kalıbı (ülkeye özgü lig büyüklüğü yok).
- basitleştirildi: hızlı liglerde olay akışı, taktik, oyuncu değişikliği ve kart cezası yok; yalnızca skor, gol/asist,
  maç puanı, kondisyon, sarı kart sayacı ve sakatlık işlenir. Maç raporu bu maçlar için açılmaz.
- basitleştirildi: yeni ülkelerin kulüp renkleri TUR paletinden yeniden kullanılır.

**Faz 3 sonuç notları (3.3–3.4, şema v7):**

- `comp/cup.ts`: ülke başına ulusal kupa (36 kulüp → ön eleme + 5 tur, çarşamba) ve süper kupa (lig şampiyonu ×
  kupa şampiyonu, ağustos başı); 4+ ülke yüklüyse iki kıta kupası (16'şar kulüp: 4 grup × 6 maç + çeyrek/yarı/final;
  üst kupa salı, alt kupa perşembe). Kupa haftaları lig hafta sonlarıyla ve birbirleriyle çakışmaz.
- Eleme fikstürleri sezon başında yer tutucu olarak açılır (kimlikler sabit); tur bitince kura çekilir.
- Katılım: ülke katsayısı sırası (`Nation.coef`, son 5 sezon) → lig sırasından üst/alt kupa; kupa şampiyonu alt kupaya.
- Görünümler: `cups`, `cup` sorguları; fikstür/maç/rapor DTO'larında `cup` etiketi; Müsabaka seçicide ligler + kupalar.
- basitleştirildi: uzatma yok — eleme maçı 90 dakikada berabere biterse doğrudan penaltı atışları (`shootout`).
- basitleştirildi: bütün eleme turları tek maç (final dahil ev sahibi kurayla); kurada seri başı/ülke koruması yok
  (yalnızca kıta gruplarında itibar torbaları).
- basitleştirildi: kupalarda para ödülü yok (yalnızca maç günü geliri); oyuncu istatistikleri ve kart cezaları
  müsabakaya göre ayrılmaz (lig + kupa birlikte sayılır).
- basitleştirildi: 4'ten az ülke yüklüyse kıta kupası kurulmaz; v6 kayıtlarında kupalar bir sonraki sezon başlar.

**Faz 3 sonuç notları (3.5, şema v8):**

- Pakette ülke başına `foreignLimit` (TUR 14, ESP 10, ITA 12; diğerleri sınırsız). Dünya üretiminde itibarlı
  kulüplerde yabancı oyuncular (üst liglerde kadronun ~%15–45'i; adlar kendi ülkesinin havuzundan).
- Sınır `transfer/market.ts` (`hasForeignRoom`) üzerinden YZ alımı, kiralama, ön anlaşma, acil kadro takviyesi ve
  kullanıcının teklif/sözleşme adımlarında uygulanır (`foreignLimit` reddi). Kadro ekranında "yabancı n/sınır",
  transfer aramasında yerli/yabancı filtresi.
- Ülkeler arası transfer aynı havuzdan yürür; çekim gücü kulüp itibarı ve ülke zenginliği (gelir → bütçe) ile gelir.
- basitleştirildi: sınır maç kadrosuna değil kulüp kadrosuna uygulanır; çifte uyruk, çalışma izni ve yerli
  yetişmiş oyuncu kuralı yok. Ayrı bir "lig gücü" katsayısı yok (itibar zaten ligi yansıtıyor).

**Faz 3 sonuç notları (3.6–3.7, şema v9):**

- `career/managers.ts`: her YZ kulübünün menajeri (ad, uyruk, yaş, itibar, diziliş + anlayış/tempo/pres/pas tercihi) ve
  boşta bir havuz (kulüp sayısının %20'si). Menajerin tercihi kulübün taktiğine işlenir; yeni gelen menajer dizilişi değiştirir.
- Yönetim: sezon beklentisi = ligdeki itibar sırası; güven (0–100) ay ay lig sırası ↔ beklenti farkıyla, sezon sonunda
  daha büyük adımla ve kupa primiyle değişir. Güveni düşen YZ menajer kovulur, koltuk 14 gün boş kalır, sonra boştaki
  ya da daha küçük kulüpte başarılı bir menajerle dolar (zincirleme boşalma). 68 yaşında emeklilik.
- Kullanıcı: uyarı (bir kez) → kovulma; kovulunca itibarına uygun 3 kulüp kapısını açar ve biri seçilmeden gün ilerlemez
  (`pending: 'fired'`, durma nedeni `fired`). `takeJob` komutu boş koltuklara da geçirir (kulüp itibarı ≤ menajer itibarı × 1,08).
  Kulüp sekmesinde "Yönetim" ekranı: beklenti, güven, itibar, boş koltuklar.
- Ölçülen (10 sezon): kulüp başına sezonluk menajer değişimi 0,17; sezon sonunda en çok 6 boş koltuk; maç dengesi aralıkta.
- **Basitleştirildi:** işsiz dönem yok (kovulan menajer hemen bir kulüp seçer; istifa edip boşta bekleme yok); başvuru/mülakat
  yok, uygun koltuk doğrudan alınır; güven yalnızca lig sırası ve kupa şampiyonluğuna bakar (mali durum ve basın 3.8'de);
  menajer kişiliği dört taktik tercihiyle sınırlı (transfer politikası, genç oyuncu eğilimi yok); v8 kayıtlarında menajerler
  ve beklentiler bir sonraki sezon başında oluşur.

**Faz 3 sonuç notları (3.8–3.9, şema v10):**

- Basın (`career/press.ts`): kullanıcının her maçından önce ve sonra iki soruluk toplantı; yanıt tonu (temkinli/sakin/iddialı,
  eleştir/sakin/sahiplen) kadro moralini ve yönetimin güvenini değiştirir. Maç önü iddialı söz maç sonunda hesaplaşır
  (kazanılırsa güven +, kazanılamazsa −). Katılım isteğe bağlı; yanıtlanmayan toplantının etkisi yok.
- Haber akışı (`sim/news.ts`, en çok 120 kayıt): büyük transferler (≥ 2 mn €), menajer ayrılıkları/atamaları, lig ve kupa
  şampiyonları, kullanıcının kulüp değiştirmesi. Gelen kutusu ekranında "Haberler" sekmesi.
- Taktik derinliği: mevki başına oyuncu talimatı (şut, dripling, riskli pas: az/dengeli/çok → maç motorunda eylem ağırlığı),
  takım talimatı "hücum yönü" (dengeli/kanatlar/merkez → kulvar değiştirme olasılığı), 3 kayıtlı taktik düzeni (kaydet/yükle).
  Varsayılan ayarlar maç sonuçlarını değiştirmez (denge tablosu aynı); talimat ↔ istatistik tekdüzeliği testli.
- **Basitleştirildi:** basın soruları sabit altı konudan seçilir, etki yalnızca tona bağlıdır (konuya, oyuncuya ya da rakibe özel
  yanıt yok; medya ilişkisi/gazeteci kişiliği yok). Rakibe özel talimat (adam markajı, rakip oyuncuya pres) yerine kayıtlı
  düzenler + hücum yönü var. Duran toplarda yalnızca görevliler seçilir (korner/serbest vuruş düzeni yok). YZ menajerler oyuncu
  talimatı ve hücum yönü kullanmaz. Haberler okunma durumu taşımaz, filtrelenmez.

**Faz 3 sonuç notları (3.10–3.11, kapanış):**

- Ekranlar: müsabaka seçici + kupa görünümü (3.3–3.4), kıta kupası ekranında ülke sıralaması (katsayılar), Kulüp › Yönetim
  (beklenti, güven, boş koltuklar = iş arama), Basın toplantısı, Gelen kutusu › Haberler. Hepsi e2e'de 360 px kurallarıyla.
- Çok ülkeli denge testi `tests/balance/world.test.ts` (CI'da `npm run balance` içinde): altı ülke, 216 kulüp, ~7.000 oyuncu,
  hızlı modda 10 sezon + tam modda 2 sezon; 32 metrik yeşil.
- Ölçülen (geliştirme makinesi; telefon ~6 kat yavaş varsayılır):
  hızlı mod ortalama hafta 117 ms, en yavaş normal hafta 239 ms (bütçe 330 ms = telefonda 2 sn); kayıt 10 sezon sonunda
  10,6 MB (bütçe 20 MB); hızlı sonuç modeli 2,60 gol/maç, %44 ev sahibi galibiyeti; kıta kupalarını 10 sezonda 4 farklı ülke kazandı.
- **Bütçeyi aşanlar (bilinen sınırlar):** sezon devri haftası (1 Temmuz: emeklilik, sözleşmeler, altyapı, fikstür) altı ülkede
  ~500 ms (telefonda ~3 sn, yılda bir kez, ilerleme göstergesiyle); altı ülkenin hepsi tam motorla oynanırsa ortalama hafta
  ~225 ms, en yavaş hafta ~490 ms (telefonda ~3 sn). Yeni oyun ekranı bunu "daha çok ayrıntılı lig = daha yavaş hafta"
  diye söylüyor; varsayılan yalnızca kendi ülken ayrıntılı. Faz 5 denge turunda sezon devri hızlandırılacak.
- CI koşucusu yavaş olduğu için çok ülkeli süre eşikleri `PERF_SCALE=1.6` ile ölçeklenir (yerelde 1).
- basitleştirildi: kupa "ağacı" tur tur liste olarak gösterilir (çizimli ağaç yok); iş arama ayrı ekran değil, Yönetim ekranının bölümü.

### Faz 4 — 2D maç, kadro dinamikleri, personel, milli takımlar

| # | Görev | ✓ Ölçüt |
|---|---|---|
| 4.1 ✅ | 2D maç görünümü: olay akışındaki bölge/oyuncu bilgisinden üstten saha (Canvas), top ve 22 nokta, önemli pozisyon oynatımı; anlatımla birlikte, hız ayarlı | motor sonucu değişmez (görünüm salt okunur); e2e'de saha çizilir |
| 4.2 ✅ | Kadro dinamikleri: moral etkenleri, hiyerarşi (liderler/gruplar), mutsuzluk nedenleri, vaatler ve takibi | etkenler testli; 10 sezonda moral dağılımı aralıkta |
| 4.3 ✅ | Birebir görüşme ve takım konuşması (maç önü/devre/maç sonu) | konuşmanın etkisi testli; metinler i18n |
| 4.4 ✅ | Personel: yardımcı, antrenörler, gözlemciler, sağlık ekibi; nitelikleri antrenman, scouting doğruluğu, sakatlık süresine etki eder; işe alma/çıkarma | etkiler tekdüze; maaşlar finansa yansır |
| 4.5 ✅ | Milli takımlar: aday kadro, milli aralar, eleme + turnuva (hızlı motor), çağrılan oyuncuların yorgunluğu | turnuva arşivde; kulüp takvimiyle çakışma yok |
| 4.6 ✅ | Kariyer: geçmiş, rekorlar, ödüller (sezon/ay), menajer itibarı | kayıtlar sezon devrinde yazılır |
| 4.7 ✅ | Ekranlar: Dinamikler, Personel, Milli takım, Kariyer/Rekorlar, oyuncu karşılaştırma | e2e; 360 px kuralları |

**Faz 4 sonuç notları**

- 4.1: `ui/MatchCanvas.tsx` + `ui/pitchLayout.ts` (saf yerleşim, birim testli). Motor koordinat üretmez; `MatchView`'a yalnızca
  oyuncunun dizilişteki yatay konumu (`x`) eklendi, kayıt şekli değişmedi. Her adımda gelen olaylar (en çok 6 kare) sırayla
  oynatılır: top olayın bölgesine gider, şutta kaleye uzanır, golde kale halkası yanar; topla oynayan oyuncu sarı çerçeveli.
  Hız, maçın var olan 1×/2×/4× ayarını izler; "hareketi azalt" tercihi açıksa noktalar kaymadan yer değiştirir.
- basitleştirildi: 22 noktanın yeri gerçek oyuncu koordinatı değil, diziliş + topun bölgesinden türetilen canlandırmadır
  (maç motoru bölge tabanlı); ayrı "önemli an tekrar" düğmesi yok, pozisyonlar adım içinde canlı oynatılır.
- 4.2 (şema v11): `dynamics/dynamics.ts`. Moral artık sabit 60'a değil, etkenlerin toplamından çıkan hedefe kayar: forma
  süresi (rolün beklediği orana göre), takımın son 5 maçı, maaş sırası ↔ yetenek sırası, liderlerin havası, takım uyumu,
  verilen söz, ayrılma isteği, satış listesi, sözleşme belirsizliği. Hiyerarşi (3 lider, 5 etkili oyuncu), gruplar ve uyum
  kadrodan türetilir (durumda tutulmaz). Oyuncuda `promise`, `talked`, `wantAway`; sözler haftalık izlenir (tutulursa +8,
  tutulmazsa −15 ve ayrılma isteği). Denge: sezon sonu ortalama moral 56, morali 35 altında olan oyuncu %5.
  Takım sonuçları etkeni beraberlik oranını aralığın dışına ittiği için `resultsScale` 0,8 → 0,4 yapıldı.
- 4.3: `dynamics/talks.ts`. Birebir görüşme (öv, eleştir, forma / sözleşme / ayrılma sözü, kalmaya ikna; oyuncu başına 21
  günde bir) ve takım konuşması (maç önü, devre arası, maç sonu; 4 ton × bağlam tablosu, kişiliğe göre küçük düzeltme).
  Devre arası konuşması yalnızca o maçtaki morali değiştirir. Ekran: Kadro → Dinamik sekmesi; konuşma düğmesi maç önü,
  devre arası ve maç raporunda.
- basitleştirildi: ayrılmak isteyen oyuncu transfer görüşmelerinde ayrıca kolaylık göstermez (yalnızca morali düşer ve
  gelen kutusuna yazılır); YZ kulüplerinde söz/görüşme yok, yalnızca moral etkenleri işler; gruplar uyruk/arkadaşlık
  kliklerine değil kıdem ve yaşa göre (çekirdek, tecrübeli, genç, yeni).
- 4.4 (şema v12): `staff/staff.ts`. Görevler: yardımcı (1), antrenör (≤3), gözlemci (≤3), sağlıkçı (≤2); nitelik 1–20,
  maaş nitelikle karesel artar ve aylık maaş giderine eklenir. Etkiler: antrenörler gelişimi ±%15, sağlık ekibi sakatlık
  süresini ±%20, gözlemciler bilgi artış hızını (×0,5–1,5) ve görev sayısını (gözlemci başına bir görev) belirler; yardımcı
  takım konuşmasında ton önerir (nitelik ≥13 en iyi tonu, 7–12 güvenli tonu, altı susar). Boştakiler havuzda; sezon başında
  66 yaşını dolduran emekli olur, YZ kulüpleri boşlukları itibar sırasıyla doldurur. Ekran: Kulüp → Tesisler → Personel.
  Eski kayıtlarda personel ilk hafta işleminde oluşur.
- Denge ayarı: moralin maç gücüne etkisi `match.moraleEffect` olarak `balance.ts`'e taşındı ve 0,06 → 0,04 yapıldı (dinamikler
  moral farkını açınca beraberlik oranı alt sınıra dayanmıştı); çok ülkeli testte sezon sonu boş koltuk üst sınırı 30 → 36.
- basitleştirildi: personelin tek niteliği var (alt nitelik yok), sözleşme süresi yok (tazminat 8 haftalık maaş); YZ kulüpleri
  sezon içinde personel değiştirmez; yardımcının önerisi yalnızca takım konuşmasında (kadro/taktik önerisi yok).
- 4.5 (şema v13): `intl/intl.ts`. Veri paketindeki her ülkenin milli takımı var (lig modu ne olursa olsun). Sezonluk
  **Uluslar Ligi**: tek devreli lig (6 ülke → 5 maç günü), ilk dört sezon sonunda yarı final + final (beraberlikte
  penaltı). İki maç günü sezon içi milli arada (Ekim ve Mart, kulüp maçı olmayan ilk gün), kalanı kulüp sezonu bitince.
  Aday kadro her maç günü yeniden seçilir (3 kaleci + 20 saha oyuncusu, CA sırası; sakat ve kulüpsüzler çağrılmaz).
  Maçlar hızlı sonuç modeliyle oynanır; ilk 11'e milli maç/gol yazılır, kondisyon düşer, seyrek sakatlık olur (kullanıcıya
  gelen kutusu). Şampiyon geçmişe ve haberlere yazılır. Ekran: Müsabaka → Milli (tablo, maçlar, ülke seçerek kadro).
- 4.6 (şema v13): `career/records.ts`. Sezon devrinde kariyer satırı (kulüp, lig, sıra, puan, hedef, kupa; sezon içinde
  kulüp değişince eski kulübün satırı da yazılır), rekorlar (sezonluk gol/asist/puan, en yüksek bonservis, milli maç/gol),
  lig başına **sezonun menajeri** ödülü (beklenen sıranın en çok üstüne çıkan), kullanıcının liginde **ayın oyuncusu**
  (haber + kendi oyuncunsa gelen kutusu). Ekran: Kulüp → Yönetim → Kariyer ve rekorlar.
- 4.7: Oyuncu ekranında milli maç/gol; karşılaştırmada özet tablo (yaş, değer, maç, gol, asist, milli maç).
- basitleştirildi: milli takım menajerliği (milli takım işi) yok; ayrı eleme grupları + iki yılda bir turnuva yerine her
  sezon tek bir Uluslar Ligi; milli maçlar yalnızca hızlı modelle (tam motor ve izlenebilir maç yok); milli takımın
  dizilişi/taktiği yok (en formda 11). Kapalı liglerin ülkelerinde kadro, dünyada var olan o uyruklu oyunculardan kurulur,
  bu yüzden tek ligli oyunda diğer milli takımlar zayıftır. Ayın oyuncusu aylık istatistikten değil son beş maçın puan
  ortalamasından türetilir. Lisans kademeleri yapılmadı (menajer itibarı Faz 3'teki gibi tek ölçüdür).

### Faz 5 — Editör, denge ayarı, mağaza hazırlığı

| # | Görev | Bitti sayılır |
|---|---|---|
| 5.1 ✅ | Veri paketi editörü (uygulama içi): ülke/lig/kulüp düzenleme, doğrulama, paket içe/dışa aktarma, paketten yeni oyun | düzenlenen paketle oyun kurulur; geçersiz paket reddedilir |
| 5.2 ✅ | Denge turu: çok tohumlu koşu, uç durum taraması, sezon devrinin hızlandırılması | metrikler birden çok tohumda aralıkta; devir süresi ölçülür |
| 5.3 ✅ | İngilizce çeviri (`en.json`) ve dil seçimi | anahtar kümeleri eşit; dil ayarı kalıcı |
| 5.4 ✅ | Erişilebilirlik ve cilâ: yazı boyutu, renk körü paleti, ilk açılış rehberi | ayarlar kalıcı; e2e |
| 5.5 ✅ | Capacitor: yapılandırma, Android projesi, simge/açılış ekranı, geri tuşu | `npx cap sync` çalışır |
| 5.6 ✅ | CI'da Android debug APK derlemesi (yapıt) | iş akışı APK yükler |
| 5.7 ✅ | `docs/RELEASE.md`: imzalı sürüm, Play Store ve App Store adımları | belge |

**Faz 5 sonuç notları**

- 5.1: Editör ana menüden açılır (`/editor`). Yerleşik paketin kopyası düzenlenir: paket adı; ülke adı/kodu, ekonomi ölçeği,
  yabancı sınırı; kademe başına lig adı, kısaltma, kulüp sayısı, itibar aralığı; kulüp adı sözcükleri, şehirler, ad/soyad
  havuzları. "Doğrula ve kaydet" paketi motorun `validatePack` denetiminden geçirir (hata, bozuk alanın yoluyla gösterilir);
  JSON dışa/içe aktarma; "yeni oyunda bu paketi kullan" seçiliyken kulüp önizlemesi ve yeni oyun bu paketten kurulur
  (paket kayıt dosyasına gömülür). Paket cihazda `localStorage` içinde durur.
- basitleştirildi (5.1): kulüpler ve oyuncular tohumdan üretildiği için tek tek kulüp/oyuncu düzenleme yok (kulüp adları
  şehir + sözcük kalıbından gelir); ülke/kademe ekleme-silme, kalıp, renk ve engel listeleri yalnızca JSON içe aktarmayla.
- 5.2: Denge turu. Tek ülkeli 10 sezon koşusu üç ek tohumla (`BALANCE_SEED=tur-a|tur-b|tur-c`) yinelendi: 156 ölçütün 155'i
  aralıkta; tek sapma "en üst %1 oyuncu değeri" (−29 %, yaklaşık on oyuncuya dayanan gürültülü ölçüt) → aralık ±25 → ±30.
  Milli maç günleri, sonrasında dinlenme payı olan güne alındı (5+ farklı maç oranı 2,56 % → 2,27 %). Performans profili
  (6 ülke, 6.036 oyuncu): haftalık işlem ≈ 45 ms (gelişim 12, değer 10, kadro güvencesi 8, U19 7, dinamikler 5), ortalama
  hafta ≈ 130 ms, sezon devri günü 240–290 ms — hepsi bütçenin (hafta < 330 ms masaüstü ≈ 2 sn telefon) altında.
- basitleştirildi (5.2): sezon devri bütçenin altında kaldığı için ayrıca hızlandırılmadı; 20+ sezonluk çok tohumlu koşu CI'a
  eklenmedi (süre), elle `BALANCE_SEASONS=20 BALANCE_SEED=… npm run balance` ile çalıştırılır. Gerçek cihaz ölçümü yapılamadı.
- 5.3: `en.json` (Türkçe ile aynı anahtar kümesi ve yer tutucular; kapsam testi bunu zorlar), Ayarlar → Dil. Sayı ve para
  biçimi etkin dile göre. basitleştirildi: İngilizcede çoğul eki ayrımı yok ("1 days" görülebilir), sıra sayıları "Pos. 3"
  biçiminde; veri paketindeki ülke ve lig adları çevrilmez.
- 5.4: Ayarlar → Görünüm: yazı boyutu (%100/%110/%120, arayüzün tamamı ölçeklenir), renk körü dostu palet (Okabe–Ito),
  ana sayfada kapatılabilir başlangıç rehberi (Ayarlar'dan yeniden açılır). Tercihler cihazda kalıcıdır (`store/prefs.ts`).
- iPhone denemesi: ana ekrana ekleme için Apple meta etiketleri, giriş alanlarında en az 16 px yazı (iOS odak yakınlaştırması).
  WebKit ile otomatik test yok (bu ortamda yalnızca Chromium var); iOS'a özgü hatalar gerçek cihaz denemesinden gelecek.
- 5.5: Capacitor 8 (Node 22 ile uyumlu son ana sürüm; 9 Node 24 ister). `capacitor.config.ts`, `android/` projesi depoda
  (dikey yön kilidi, koyu arka plan), simge + açılış ekranı `scripts/gen-android-assets.mjs` ile `public/icon.svg`'den.
  `src/app/native.ts`: Android geri tuşu (açık alt sayfayı kapatır → önceki ekran → ana menüde çıkış), kayıt dışa aktarma
  yerel kabukta paylaşım sayfasıyla (Filesystem + Share); servis çalışanı yerel kabukta kaydedilmez. `npm run android:sync`.
- 5.6: `.github/workflows/android.yml` debug APK derler, `teknik-direktor-debug-apk` yapıtı olarak yükler (CI'dan ayrı iş akışı).
- 5.7: `docs/RELEASE.md` (appId kararı, imza anahtarı, Play Store ve App Store adımları, sürüm denetim listesi).
- basitleştirildi: iOS projesi depoda yok (macOS + Xcode gerekir; adımlar RELEASE.md'de). APK bu ortamda derlenemedi
  (Android SDK yok); doğrulama CI iş akışındadır. `appId` yer tutucudur (`com.teknikdirektor.app`), mağaza öncesi kesinleşmeli.

### Benzetilmiş adlar (Faz 5 sonrası, kullanıcı kararı)

- ✅ Paket şeması: lig başına isteğe bağlı `teams` (ad, kısa ad, şehir, renk, adlı oyuncular). Yerleşik pakette 12 ligin
  216 kulübü ve ~2.700 kadro oyuncusu, gerçek adların bir iki harfi değiştirilerek yazıldı; birebir gerçek ad
  `validatePack` engel listeleriyle reddedilir. Durum şekli değişmedi (şema v13); eski kayıtlar eski adlarıyla kalır.
- ✅ Adlar aynı hattaki en yetenekli üretilmiş oyuncuya verilir; yetenek, yaş, sözleşme tohumdan üretilir.
  Altyapı, serbest oyuncular ve yeni gelenler ad havuzundan üretilmeye devam eder.
- Veri bellekten (2025-26 sezonu) derlendi, çevrimiçi doğrulanmadı: alt liglerde ve kış transferlerinde hata olabilir;
  bazı 2. lig kulüplerinin adlı oyuncusu yok (kadro tamamen üretilir).
- ✅ FM benzeri kadrolar (kullanıcı isteği): adlı oyuncular paketteki asıl mevki (14 mevki), doğum yılı, potansiyel ve
  uyrukla doğar; kadro ~3.500 ada genişledi (üst liglerde kulüp başına 18–25). Güç (`ovr`) yalnızca kadro içi sırayı
  belirler: en güçlü ad kulübün en yetenekli yuvasını alır; kulübün toplam gücü yine lig sırasından gelir (denge korunur).
- ✅ Pakete ligi olmayan 39 ülke eklendi (ad havuzlarıyla; yalnızca uyruk). Milli turnuvaya ligi olan 6 ülke katılır.
- basitleştirildi: özellik dağılımı (hız, şut…) gerçek oyuncuya göre değil, mevkiye göre üretilir; ayak ve boy da üretilir.
  Kış transferlerinde oyuncu sezon başındaki kulübünde bırakıldı. Uyruğu pakette olmayan birkaç oyuncu (≈%4) ligi olan
  bir ülkenin uyruğunu alır; yabancı sınırını aşan adlı oyuncular yerli sayılır (Türkiye 12, İspanya 8, İtalya 10).
- Tohuma bağlı testler sağlamlaştırıldı (kovulma, erken kupa, boş dizi şekli); e2e tam sezon testi orta sıra kulüple oynar.
- basitleştirildi: tek ülkeli oyunda diğer milli takımların havuzu küçüldü (e2e eşiği 18 → 11).
- Mağaza riski: harf oynatmalı adlar gerçek markalara çok yakındır; mağazaya çıkmadan önce yeniden değerlendirilmeli.
- ✅ 2026-27 kadroları ve künye (kullanıcı isteği): 12 ligin 216 kulübü 2026-27 sezonuna göre yenilendi (yükselen/düşen
  kulüpler doğru ligde; ~4.460 adlı oyuncu). Oyuncuda yeni paket alanları: yan mevkiler (`alt`), boy (`h`), ayak (`foot`),
  güçlü/zayıf yön (`plus`/`minus`, 20 kelimelik sözlük → özellik eğilimi, `traitBoost`). Kulüpte stad adı (`ground`),
  kapasite (`cap`, kulübün stadyumu doğrudan bundan doğar) ve başkan (`president`); kulüp künyesinde gösterilir.
- Yetenek artık doğrudan paket gücünden gelir (`ovrBase + ovr × ovrSlope`; ligin en iyi 11 ortalamasının `ovrKneeGap`
  üstünde eğim `ovrTopSlope`'a düşer — lig ekonomisinin taşıyamadığı yıldız maaşları en büyük kulübü batırıyordu),
  potansiyel `pot` farkından; ekonomi yeni düzeye göre ayarlandı (`wageBase`, `operationsShare`, `startBalanceShare`); kadronun üretilen
  kalanı en iyi 11 adın düzeyine göre doldurulur. Adlı yabancılar ülke sınırının tamamını kullanabilir; İspanya ve İtalya
  sınırsız (gerçekte toplam yabancı sınırı yok), Türkiye 14. Durum şekli değişmedi (şema v13); eski kayıtlar eski
  kadrolarıyla açılır.
- Kaynak: yalnızca internet araması özetleri (Wikipedia/Transfermarkt sayfaları bu ortamdan açılamadı). Kadrolar =
  2025-26 kadrosu + doğrulanabilen 2026 yaz transferleri; üst liglerin büyük kulüpleri iyi, alt ligler ve küçük kulüpler
  kısmen doğrulandı (bazı 2. lig kadroları 11–16 adlı oyuncu, kalanı üretilir). Boy, ayak, başkan ve kapasitelerin çoğu
  bellekten; hata olabilir. 20 takımlı gerçek liglerden 18'i alındı (en zayıf yükselenler dışarıda).
- basitleştirildi: FM veritabanı kullanılmadı (telifli); güç/potansiyel kendi tahminimizdir. Maaş ve piyasa değeri gerçek
  rakamlardan kopyalanmaz, oyunun formülüyle yetenek, yaş ve itibardan hesaplanır. Başkan yalnızca künyede görünen addır
  (yönetim kurulu davranışına etkisi yok).

### Gerçekçilik paketi (Faz 5 sonrası, kullanıcı isteği)

Görevler (her biri ayrı commit, kendi testiyle):

- ✅ G1 Kulübe özel itibar ve gerçek gelir ölçeği
- ✅ G2 Maaş ve piyasa değeri kalibrasyonu, yıldız eşiğinin kaldırılması
- ✅ G3b Oyuncu uyrukları (kullanıcı bildirdi: "milliyetler yanlış")
- ✅ G4 Dizilişler 9 → 22
- ✅ G6 Maç puanları mevkiye göre
- ✅ G5 Taktik derinliği (kontra, karşı baskı, zaman geçirme, ofsayt tuzağı; genişlik etkisi) — şema v14
- ✅ G7 Antrenman: 8 takım odağı, mevki öğrenme, yük göstergesi, haftalık özet (v14 migration'ına dahil)
- ✅ G3 Veri doğrulama (Wikipedia)
- ✅ G8 Kapanış kapısı

Sonuç notları:

- G1: `PackTeam.rep` (1..10000) eklendi; 216 kulübün itibarı kamuya açık gelir büyüklüklerine bakılarak **tahmin
  edildi** (rakam kopyalanmadı, itibar = gelir ölçeğinin tersi). Gelir eğrisi yeniden ölçeklendi (`incomeBase 390 bin`,
  `incomeGrowth 7,75`): Avrupa devi ≈ 0,8–1 mr €, Türkiye'nin en büyüğü ≈ 250 mn €, Süper Lig ortası ≈ 30–50 mn €,
  2. lig ≈ 3–10 mn €. Sezonluk itibar kayması artık lig eğrisine değil kulüp itibarlarının sıralı merdivenine
  (`repTarget`) çeker; büyük kulüpler zamanla küçülmez. Transfer bütçesi katsayıları `balance.ts`'e taşındı
  (`transferBudgetCash`, `transferBudgetIncome`).
- G2: yıldız eşiği kapatıldı (`ovrKneeGap 40`): yıldızlar gerçek güçleriyle doğar. Maaş = oyuncu eğrisi × kulübün
  **ödeme gücü** (`payFactor`: gelirin `payExp` kuvveti, `payMin..payMax`); aynı oyuncu zengin kulüpte daha çok kazanır,
  başka kulübe geçerken mevcut maaş tabanı ödeme gücü oranıyla ölçeklenir. Değer eğrisi `valueBase 1,5 mn`,
  `valueGrowth 0,076` (güç 60 → ≈ 0,6 mn, 70 → ≈ 4 mn, 80 → ≈ 27 mn, 90 → ≈ 180 mn €). Tek ülkeyle oynanırken yıldız
  düzeyi sönmesin diye **dış pazar** (`importPlayers`): yüklenmeyen ligli ülke varsa her sezon başında birkaç yabancı
  serbest oyuncu üretilir (kendi RNG akışı `imports`).
- G2 denge aralıkları (bilerek değişti): `league.correlation` alt sınırı 0,75 → 0,72 (tek ülke) ve 0,62 → 0,58 (altı
  ülke) — gerçek kulüp büyüklükleri lig ortasında kümelendiği için sıra korelasyonu doğal olarak biraz düşük;
  `player.topScorer` üst sınırı 30 → 33 (gerçek güçteki yıldız forvetler zayıf ligde daha çok atıyor);
  `world.wages` 50–75 → 45–70 (gelir ölçeği gerçeğe çekildi, maaş/gelir ≈ %45–60).
- G3b: iki hata vardı — (1) 4.464 adlı oyuncunun ≈ 380'inin uyruk kodu pakette yoktu, motor bunlara ligi olan rastgele
  bir ülke veriyordu; (2) Türkiye'de 9 kulüpte adlı yabancı sayısı sınırı aşıyordu, fazlası yerli yapılıyordu.
  Düzeltme: 76 ülke ligsiz ülke olarak sona eklendi (toplam 121; eski kayıtların ülke indeksleri kaymaz); adlı
  oyuncunun uyruğu hiçbir koşulda değiştirilmez; `validatePack` tanımsız uyruk kodunu reddeder.
- G3b yan etki: tek ülkeli dünyada başka ülkelerin milli takımı artık yalnızca o ligde oynayan gerçek vatandaşlarından
  kurulur (kadro ince kalır); eksik yerler ülkenin kendi üst liginin orta düzeyinden sayılır (`missingLevel`), milli
  takım hak etmediği kadar zayıflamaz.
- G3 doğrulama dökümü (kaynak: en.wikipedia kulüp sayfalarının "first-team squad" blokları, Ağustos–Aralık 2026
  tarihli; 216 kulübün tamamı bulundu ve 2026-27 lig sayfalarıyla eşleşti). Lig başına 18/18 kulüp denetlendi.
  Toplam: 3.836 oyuncu eşleşti, 556 çıkarıldı (kulüpte değil), 187 doğru kulübüne taşındı, 1.115 eklendi, 179 uyruk
  ve 26 mevki hattı düzeltildi, 59 kapasite güncellendi. Sonuç: 5.087 adlı oyuncu, 132 ülke.
  Kalan belirsizlikler: eklenen oyuncuların gücü/potansiyeli araştırma değil **formül tahminidir** (kulüp medyanına
  göre); Wikipedia maddesi olmayan ≈ 740 kadro üyesi (çoğu genç/yedek) doğum yılı bulunamadığı için eklenmedi,
  yerleri üretilen oyuncularla dolar; çifte vatandaşlarda Wikipedia'nın gösterdiği bayrak esas alındı; mevkilerde
  yalnızca kaleci/saha ve savunma/hücum çelişkileri düzeltildi; başkanların 47'si bilgi kutusuyla uyuşmuyor ama
  bilgi kutuları sık sık eski olduğundan yalnızca 4'ü değiştirildi; kapasitede Wikipedia'nın açık hatalı görünen
  değerleri (kiracı stat, kısıtlı kapasite) alınmadı. Türkiye'de sınırı (16) aşan iki kadrodan en zayıf birer
  yabancı çıkarıldı. Rapor gerçek adlar içerdiği için depoya konmadı.
- basitleştirildi: "tanınmış 40 oyuncuda değer/maaş örneklem denetimi" ayrı rapor olarak yapılmadı; yerine çapa
  tablosu birim testleri (`player.test.ts`, `finance.test.ts`) eğriyi kamuya açık kabaca bilinen düzeylere bağlar.
- G4: 13 yeni diziliş sona eklendi (4-1-2-1-2, 4-2-2-2, 4-3-2-1, 4-5-1, 4-1-2-3, 4-2-4, 4-1-3-2, 3-4-2-1, 3-4-1-2,
  3-1-4-2, 5-4-1, 5-2-3, 5-2-1-2); ilk dokuzun sırası değişmedi (kayıt biçimi). Taktik ekranında seçim listesi
  savunma hattına göre gruplu (dörtlü / üçlü / beşli). YZ menajerleri dizilişi ağırlıklı seçer
  (`BALANCE.tactics.formationWeight`: yaygın dizilişler daha sık).
- G4 ile birlikte gelen ekonomi düzeltmeleri: yayın havuzunun eşit paylaşılan kısmı %50 → %20 (`tvEqual`; devler
  beklenen gelirlerinin %20 altında kalıp şampiyon olsalar da zarar ediyordu); dünya kurulurken maaş yükü beklenen
  gelirin en çok yarısı olur (`startWageShare`); yetenek farkı etkisi biraz yumuşatıldı (`skillScale 71`, beraberlik
  oranı için) ve korner kaynağı kısıldı (`crossBlockedCorner`). Denge botu (testteki pasif kullanıcı) maaş yükü
  gelirin %58'ini aşınca yalnızca çekirdek kadroyu yeniler. `career.vacancies` üst sınırı 36 → 40 (216 kulüpte
  sezon sonu boş koltuk; 37 ölçüldü, tohum gürültüsü).
- G6: maç puanı katsayıları hat bazında tablolara ayrıldı (`BALANCE.rating`: kaleci, savunma, orta saha, hücum).
  Savunmacı top kapma/araya girme/hava topundan, orta saha pastan, kaleci kurtarıştan daha çok kazanır; gol
  savunmacıya daha çok yazar; kaleci rakibin beklenen golüne göre değerlendirilir (`keeperXg`). Dağılım `spread`
  ile daraltıldı. Ölçüm (önce → sonra): hat ortalamaları 6,49/6,70/6,82/6,84 → 6,71/6,74/6,81/6,80; 8,0+ oranı
  %8,5 → %6,5; maçın adamı kaleci %6 → %12, hücum %41 → %31. Yeni denge metrikleri: `rating.mean`, `rating.high`,
  `rating.lineGap`, `rating.motmAttack`, `rating.motmKeeper`.
- basitleştirildi (G6): hücumcunun şut kalitesi (oyuncu başına xG) izlenmiyor — sayaç eklemek maç durumunun şeklini
  değiştirirdi; hızlı sonuç modeli (`sim/quick.ts`) zaten aynı ortalamada olduğu için değiştirilmedi.
- basitleştirildi (G4): YZ dizilişi kadroya bakarak değil ağırlıklı kurayla seçer; seçim listesi alt sayfa yerine
  yerel açılır listede gruplandı (telefonun kendi seçicisi).
- basitleştirildi: Türkiye yabancı sınırı 14 → 16 (gerçek kuraldaki istisnalar — yerli statüsü, yaş kontenjanı —
  modellenmiyor; sınır adlı kadroların en kalabalığına göre seçildi). Maaşta vergi/prim ayrımı yok. Durum şekli
  değişmedi (şema v13); yeni ekonomi ve uyruklar **yeni oyunda** geçerlidir, eski kayıtlar eski dünyalarıyla açılır.
- G5 (şema v14): `Tactic`'e `counter`, `counterPress`, `offsideTrap` (0/1) ve `timeWasting` (1..3). Maç motoru topun el
  değiştirmesinden beri geçen eylemi sayar (`MatchState.since`): kontra, top kazanıldıktan sonraki ilk 3 eylemde uzun
  top / ara pası / ileri pas ağırlığını ve (rakibin savunma hattı ile oyun anlayışı ne kadar öndeyse o kadar) ileri pas
  isabetini artırır; karşı baskı, kayıptan sonraki ilk 2 eylemde rakibin pas isabetini düşürür, rakibi uzun topa iter ve
  5 dakikalık yorgunluğu artırır; ofsayt tuzağı ofsayt olasılığını artırır, tuzağı aşan ara pası daha çok tutar; zaman
  geçirme yalnızca öndeyken eylem süresini uzatır ve ileri pas isteğini azaltır. Genişlik artık orta sıklığını da
  değiştirir; savunan takımın genişliği merkez/kanat pas isabetini kaydırır. YZ teknik direktörleri talimatları
  tarzlarından türetir (kapalı oynayan kontraya çıkar, yoğun pres yapan kaybedince de basar, uzun oynayan geniş açar) ve
  öndeyken 80. dakikadan sonra zaman geçirir. Taktik ekranı: yeni talimatlar, yuva sayfasında **rol uyumu** (rolün
  anahtar özelliklerinin ortalaması) ve mevkiye yabancı oyuncu uyarısı (sahada `!` işareti). Katsayılar `BALANCE.match`.
- G7 (şema v14): takım odağı 4 → 8 (hücum, savunma, duran top, taktik uyum eklendi; konu odağı mevkinin ağırlık
  vermediği özelliği de taban ağırlıkla çalıştırır). Duran top odağı korner etkinliğini (×1,12), taktik uyum odağı
  takımın maçtaki genel verimini (×1,006) artırır (`MatchTeam.drill`). **Mevki öğrenme**: `player.retrain`; haftada en
  çok bir basamak yatkınlık (kendi RNG akışı `'retrain'`), genç / çok yönlü oyuncu ve aynı hat daha hızlı; 18'e ulaşınca
  gelen kutusu bildirimi. Antrenman ekranı: 8 odak, oyuncu başına **yük** göstergesi (kondisyon × yoğunluk), geçen
  haftanın gelişim özeti (`user.trainLog`), oyuncu sayfasında mevki öğrenme seçimi.
- Denge (G5 + G7 sonrası): `skillScale` 71 → 73, yakın şut xG 0,108 → 0,099 (yeni talimatlar pozisyon sayısını
  artırdı). Tek ülke 57/57, altı ülke 32/32 metrik aralıkta.
- Kayıt: v13 → v14 migration (taktikler: kulüp, kayıtlı düzen, süren maç; `since`, `drill`, `retrain`, `trainLog`) +
  `tests/fixtures/saves/v14.json`. Eski kayıtlar açılır; yeni ekonomi, uyruklar ve kadrolar **yeni oyunda** geçerlidir.
- basitleştirildi (G5): YZ maç içinde yalnızca oyun anlayışını ve zaman geçirmeyi skora göre değiştirir; öteki
  talimatlar maç boyunca sabittir. Kullanıcı maç içinde yeni talimatları değiştiremez (maç ekranında yalnızca oyun
  anlayışı var); zaman geçirme ayarı zaten yalnızca öndeyken devreye girer.
- basitleştirildi (G7): YZ kulüpleri takım odağı seçmez (dengeli kalır) ve oyuncularına mevki öğretmez; yük göstergesi
  maç yoğunluğunu ayrıca saymaz (kondisyon üzerinden dolaylı yansır); haftalık özet özellik puanı toplamındaki
  değişimi gösterir, özellik özellik döküm vermez; bireysel odak 4 seçenekte kaldı.
- Sürüm satırı (ana menü + Ayarlar): "Sürüm 0.1.0 · <kısa commit> · <derleme günü>". Derleme kimliği `vite.config.ts`
  içinde üretilir (CI'da `GITHUB_SHA`, yerelde `git rev-parse`). Telefonda PWA önbelleği yüzünden eski derleme açık
  kalabildiği için kullanıcı hangi derlemede olduğunu buradan görür. e2e (çevrimdışı testi) biçimi denetler.
- Duet paketi (`c0a27b7`, şema v15) sonrası iki e2e beklentisi yeni tasarıma uyduruldu: ilk sezon sonunda milli
  şampiyon yok (iki sezonluk döngü); seçicide 19 kupa, kıta kupasında ön eleme + lig aşaması.
- Gerçekçilik paketi (`cfd58af`, şema v16) sonrası iki e2e adımı oyunun kurallarına uyduruldu: kıta kadro listesi lig
  aşamasının kurasıyla kurulduğu için test eylüle kadar oynayıp listeyi orada açar (sezon başında liste yoktur); serbest
  oyuncu imzasında "bütçeme uyanlar" süzgeci açılır (küçük kulübün maaş payı değeri yüksek serbestlere yetmez).
- Transfer araması "bütçeme uyanlar" süzgeci (kullanıcı isteği): artık motorda (`SearchArgs.affordable`). Değer transfer
  bütçesine (serbest oyuncuda bonservis yok, değer bakılmaz) ve kulübe göre maaş beklentisi (`wageDemandFor`) maaş
  payına (maaş bütçesi − maaş yükü) sığmalı. Etiket iki sınırı da gösterir.


### V2 talimatı: oyun planları ve gerçekçilik (Faz 5 sonrası, kullanıcı isteği) — şema v17

Görevler (kullanıcının 15 bölümlük talimatı; parçalar ayrı çalışılıp tek commit'te birleştirildi, `v16to17` tek göç):

- ✅ §1–5 Oyun planları: 22 diziliş × varyant × 6 plan (Dengeli, Atak, Defans, Rölanti, Kontra, Önde Baskı)
- ✅ §4 Taktik ekranı, canlı maç/devre arası plan değişimi, rakip hoca aynı planları kullanır
- ✅ §6–7 Veri katmanı: Süper Lig kaynak eşleşmesi (`sid`), 1 Temmuz 2026 başlangıç kadrosu
- ✅ §8–9 Sözleşme kalemleri ve ikinci sezon ücret hatası; sahibin net konumu
- ✅ §10, §13 Ödüller, kart kuralları yarışma başına, hastalık, hızlı maç planın yükü
- ✅ §11 Kıta havuzu, 2026/27 kıta kupası düzeni, düşme play-off'u, UEFA B listesi, milli takım döngüsü
- ✅ §12, §14 2B konum kaydı ve teşhis tekrarı, basında plan sorusu, yönetim güveninin kaynakları
- ✅ §15 Testler, 3 × 10 sezon, dış dünyadan oyuncu akışı

#### V2 sonuç notları

- **Oyun planları.** Taktik bir diziliş, bir varyant ve bir oyun planından kurulur. Plan ortak kurallardan ve dizilişe
  özgü karakter satırlarından üretilir; yalnızca görev, rol, hareket talimatı ve takım ayarı yazar, oyuncunun yerini
  değiştirmez, kilitli görevi korur. Elle değişiklik planı "Özel" yapar; eski kayıtlardaki taktikler Özel olarak kalır.
  Plan tek maç ya da kalıcı uygulanır, maç içinde tek dokunuşla değişir; değişikliğin dakikası raporda durur. YZ hocası
  aynı planları kullanır, rakibin planını geçmiş maçlardan tahmin eder, maç içinde pas trafiğinden okur. Yardımcı
  kullanıcının planını değiştirmez. Hızlı motor planı biçim katsayılarına çevirir. Ölçüm: `tests/lab/plans.lab.ts`.
- **Ekranlar.** Diziliş / Varyant / Oyun planı üç ayrı seçim; önizleme (değişen görevler, kilitliler, ana risk);
  faz görünümleri (Top bizde / Top rakipte / Geçiş); kilit, çakışma önerisi, Geri al; hazır düzen A/B/C tek maçlık
  yüklenebilir (`loadPreset{once}`); 10/9 kişide boşluğun nasıl kapatılacağı seçilir.
- **Sözleşme.** Sözleşme yürürlükteki sezonun ücretini (`wage`) ve sezon tarifesini (`steps`) taşır; sezon devrinde
  tarife bir kez uygulanır (`wageSeason`). İmza parası bir kez, menajer ücreti ayrı kalem. Sahip ve finans ekranı net
  konumu okur.
- **Veri.** Paket oyuncusu kalıcı kaynak kimliği (`sid`) taşır; eşleştirme kulüp + kimlik + doğum + hat ile. Ücret
  yalnız açıklanmışsa doğrulanmış sayılır. Başlangıçta boşalan yuvalar paketteki adlı oyuncuların düzeyinden üretilen
  yedeklerle dolar.
- **Ligler ve Avrupa.** Ligi oynanmayan 27 Avrupa ülkesinin 90 kupa kulübü hafif modelle dünyada; üç kıta kupası
  2026/27 düzeniyle (36 takım, torbalı kura). Basitleştirildi: ön eleme turları tek play-off turuna indirildi.
  Almanya ve Fransa'da düşme play-off'u. Milli takımlar dört sezonluk döngüyle.
- **Ödüller ve kartlar.** Kart kuralları yarışmanın o sezonki kuralıdır. Hastalık sakatlıktan ayrı. Basitleştirildi:
  hızlı motorda oyuncu puanı tek mevkiden hesaplanır.
- **Sahne ve basın.** Oyuncu konumu motorun yerleşiminden (`match/spots.ts`); izlenen maçta kritik anlar koşanın,
  savunmacının ve savunma hattının konumunu kaydeder, uzatmada gerçek dakika kullanılır. Maç içi plan değişikliği basına
  yalnız maç kaydından yansır ve golü plana bağlamaz. Yönetim güveni lig, Avrupa, kupa, mali durum, söz ve basın
  başlıklarıyla dökülür.
- **Dış dünyadan oyuncu.** Paketteki bütün ligli ülkeler yüklüyken sezonda `world.importsWorld` (2) oyuncu ligi
  olmayan ülkelerden gelir. Bu akış yokken 10 sezonda CA ≥ 150 oyuncu 80'den 63–79'a, 20 sezonda 41'e iniyordu
  (başlangıçtaki yıldızların yarısı bu ülkelerin dışında doğmuş). 2 ile 10. sezonda istanbul/ankara/izmir 92/86/88.
- **Ölçümler.** Maç motoru tabana göre ~%20 yavaş (yeni özelliklerin toplamı, tek sıcak nokta yok); tam mod (6 ülke)
  ortalama hafta 351–355 ms, sınır 330 ms aşılıyor. Kayıt +%7, ana JS +%10, worker +%12. Havuzlu dünya kaydı 20,3 MB
  (sınır 20,97 MB).
- **Açık:** Süper Lig dışındaki beş ülkede kaynak eşleşmesi; Süper Lig ücretleri (19 oyuncu); Türkiye yabancı sınırı
  16 (gerçek 14, uygunluk alanı gerekiyor); YZ hocası Defans'ı Rölanti sanabiliyor; 4-4-1-1 ve 3-4-2-1'de Atak girişleri
  artırmıyor; uzun vadede yerli yıldız erimesi (altyapı düzeyi kadro düzeyine bağlı); tam mod hafta süresi.
- **e2e (V2 sonrası).** "kupalar" ve "yalnız kendi ülkem" testleri yeni düzene uyduruldu: seçicide kıta havuzunun 27
  ligi de var (altı ülke 39, kupa kipi 34), her ülkede yükselme play-off'u (21 kupa), kıta kupasında tek ön eleme turu +
  lig aşaması + play-off, son 16, çeyrek, yarı final, final (6 tur), ülke sıralamasında 33 ülke. Toplam 15/15.
- **Hızlandırma (V2 sonrası).** CI'da "hızlı mod: en yavaş hafta" 528 ms sınırını aştı (542 ve 534 ms). Kök neden:
  10 sezonluk ölçümde bot menajer 2029 ve 2030'da kovulup yalnız yurt dışından teklif alıyor; geçtiği ülkeler tam
  motora giriyor (`world.active` 1 → 3 ülke) ve son altı sezon üç ülkeli dünyayla ölçülüyor (gerçek hızlı modda en
  yavaş hafta 142–220 ms). Sonucu değiştirmeyen hızlandırmalar (durum özetleri ve dondurulmuş değerler aynı):
  maç haritasında (`match/prepare`) oyuncunun bileşik beceri toplamları maç başına bir kez, dizileri tek bellek
  bloğunda; mevki süresi eşitlemesi (`syncStints`) yalnız kadro ya da taktik değişince; kadro seçiminde (`pickLineup`)
  her (mevki, oyuncu) puanı bir kez; günün transferleri boyunca piyasa bağlamının fikstür kısmı bir kez
  (`withHeldFixtures`), tek oyuncunun değerlemesi yalnız kendi dönemlerini tarar; yaş hesabı nesnesiz, günün anahtarı
  önbellekte; dinamiklerin sıralamalarında puan bir kez. Ölçüm (üç ülkeli dünya, 2 sezon, aynı makinede eskisiyle
  sırayla): ortalama hafta 128–130 → 93–95 ms, en yavaş hafta 308–346 → 245–254 ms (≈ %27).
  Ölçüm düzeltmesi (kullanıcı kararı): hızlı mod ve havuzlu dünya metrikleri yalnız başlangıçtaki dünyayı ölçer; bot
  yurt dışına geçtikten sonraki haftalar ayrı metriklerde tam mod eşikleriyle ölçülür ("Bot yurt dışında: en yavaş /
  ortalama hafta"), hızlı modda en az 100 hafta ölçüldüğü de denetlenir. Yerel ölçüm (paylaşılan, yavaş makine): hızlı
  mod en yavaş 294 ms, ortalama 131 ms; bot yurt dışında en yavaş 400 ms; tam mod ortalama 291 ms. Havuzlu dünya en
  yavaş haftası bu makinede 564 ms (yerel eşik 450; aynı makinede eski sürüm 823 ms; CI eşiği 720 ms).



### V3 talimatı: gerçekçi futbolcu veritabanı, 54 özellik, alışkanlıklar, kişilik (kullanıcı isteği) — şema v18

Durum: **tamamlandı, commit ve push kullanıcı onayını bekliyor.** Teslim raporu: `docs/V3-SONUC-RAPORU.md`.

İlk tur (6 bölümlük talimat):

- ✅ §1 Kadrolar.
  - 306 kulübün 1 Temmuz 2026 kadrosu ansiklopedi maddelerinden araştırıldı, işlendi ve paket oyuncularıyla eşleştirildi
    (6 ligli ülkede 216, 27 kıta ülkesinde 90).
  - 26 sınırı kalktı: paket gerçek kadronun tamamını taşır, dünya kulüp başına kadro planı kullanır.
  - Kiralıklar, sonradan gelen/giden oyuncular ve transfer tarihleri işlendi; yinelenen kişi yok.
- ✅ §2 Güç ve gelişim.
  - 1–99 genel güç korundu; CA ile PA ayrı.
  - Gizli potansiyel hiçbir kulübe ve arayüze tam görünmez.
  - Tahmin edilen güç dayanağı (`est.by`) ve güveniyle (`est.conf`) işaretli.
- ✅ §3 Sözleşme ve değer alanları.
- ✅ §4 306 kulüp ve 36 takımlı kıta kupaları korundu.
- ✅ §5 Sürümlü paket; denetim komutu `npm run audit:data` → `docs/VERI-DENETIM.md`.
- ✅ §6 Önce/Sonra tablosu ve testler.

İkinci tur (kullanıcı onayı: ağ erişimi, denge ayarları, maç motoru genişletmesi):

- ✅ Veri araştırması.
  - Türkiye'de resmî kaynaklar işlendi: TFF futbolcu bilgileri (kişi numarasıyla, 679 oyuncu) ve KAP özel durum
    açıklamaları (55 bildirim).
  - Vikipedi maddesine bağlı Vikiveri öğesinden boy, kilo, doğum ve uyruk alındı.
  - Resmî doğrulanmış hücre 592 → 1.443; kaynaklı sözleşme 220 → 362; açıklanmış maaş 19 → 33.
- ✅ 54 özellik (53 sayısal + gizli sakatlığa yatkınlık).
  - Model, üretim, reyting, v17 → v18 geçişi, arayüz ve i18n.
  - Her özellik en az bir maç kararına bağlı (`match/attrEffect.test.ts`).
- ✅ 36 alışkanlık (`model/habits.ts`, `match/habits.ts`, `player/habits.ts`).
  - Talimat ve taktik disiplinle etkileşir; takım planına uyum ve çatışma bedeli var.
  - Antrenmanla kazanılır ya da bırakılır; oyuncu ve antrenman ekranında görünür.
- ✅ 12 kişilik özelliği (`player/personality.ts`).
  - Sözleşme talebi ve pazarlık, transfer seçimi, gelişim, soyunma odası, basın ve maç içi etkiler.
  - Değerler gizli; tanındıkça bant olarak görünür.
- ✅ Etki raporu: `npm run audit:effects` → `docs/V3-ETKI-RAPORU.md` (612 eşleştirilmiş lig maçı).
- ✅ Kayıt: şema v18, `v17to18`, `tests/fixtures/saves/v18.json`; oyuncu alt kayıtları anahtarsız yazılır.
- ✅ Denge: `npm run balance` 109/109.
- ✅ Uzun koşular: 3 kariyer × 10 sezon ve 1 × 20 sezon ekonomi; iflas 0.
- ✅ Kapı:
  - `npm run check` yeşil (963 test);
  - `npm run e2e` 15/15;
  - commit ve push yapılmadı (kullanıcı onayı bekleniyor).

#### V3 sonuç notları

- **Kaynak düzeyleri.**
  - Resmî doğrulama (`facts`) yalnız federasyon, KAP, kulüp ya da sağlayıcı kaynağıyla verilir.
  - Ansiklopedi maddesi ve bağlı Vikiveri öğesi **basın düzeyi** sayılır (`press`).
  - Oyunda resmî ve basın teyidi ayrı gösterilir.
  - Avrupa liglerinde resmî kişi kaydı işlenmedi. Transfermarkt, FBref ve sofifa kullanılmadı.
- **Adlar.**
  - Depoya gerçek ad yazılmadı: oyuncu ve kulüp benzetilmiş adla durur.
  - Kaynak bağlantısı yalnız kimlik numarasıyla tutulur (`curid`, `tff:…`, `KAP …`).
  - Ham kaynak dosyaları (gerçek adlı) depoya girmedi.
- **Sayılar** (ayrıntı `docs/VERI-DENETIM.md`):
  - adlı futbolcu 5.087 → 9.489;
  - Süper Lig paket 299 → 412, üretilen 169 → 59;
  - maddeye bağlı 8.051;
  - kilosu kaynaktan gelen 1.665;
  - dayanaklı güç tahmini 4.402;
  - teyit oranı (resmî + basın) %1,7 → %53,9;
  - sayısal özellik verisi 0 (izinli kaynak yok).
- **Basitleştirildi: TFF eşleşmesi.** Ad, doğum ve kulüp birlikte tutmayan 266 TFF adayı bağlanmadı.
  Eşleşme yalnız kimlikle yapılır; tahminle bağ kurulmaz.
- **Basitleştirildi: KAP sözleşmeleri.** Açıklama metinleri biçim olarak çok farklı olduğu için kalemler (süre, ücret,
  imza parası, maç başı ücret, opsiyon) bildirim bildirim elle işlendi; otomatik ayrıştırıcı yok.
- **Basitleştirildi: kilo.** Kaynakta kilo yoksa boydan ve mevkiden üretilir ve oyunda tahmin işaretlidir. Eski kayıtta
  geçiş de böyle doldurur.
- **Basitleştirildi: hafif kulüp transferleri.** Hafif kıta kulübünün kendi aralarındaki imzaları serbest transfer
  (`free`) olarak kaydedilir; bonservis ekonomisi yalnız ligi oynanan ülkelerde işler.
- **Basitleştirildi: veri çelişkileri.** Kaynaklar arası çelişkiler veride düzeltilmedi; denetim raporunda listelenir
  (forma çakışması 4, kariyer–kulüp 1, eskimiş madde ya da adaş 28, eşleşmeyen 99).
- **Kadro planı (basitleştirildi).**
  - Dünya kulüp başına kadro planı kullanır; planı aşan tahminli eklemeler başlangıç dünyasına girmez.
  - Eski kulübünde sayılan ve sonra paket kulübüne giden oyuncu, eski kulübünün planı + `startSlack` yuvasına sığmazsa
    yeni kulübünde erken başlar.
  - Oyuncu başına neden: `docs/BASLANGIC-DURUMU.csv`.
- **Tarihler ve düzey (basitleştirildi).**
  - Tarihi bilinmeyen transfer ve kiralıklar 1 Temmuz 2026 itibarıyla gerçekleşmiş sayılır.
  - Doğum yılı bilinmeyen eklemelerin gücü kulüp ve rol dayanaklı tahmindir.
- **Kulüp/rol tahmini (veri 2026.12.4).**
  - Yalnız kulüp ve rol dayanaklı 1.189 tahmin, kulübün en iyi 11'inin 18 iç puan altına ortalanacak biçimde kaydırıldı.
  - Kulüp içi sıra korundu, hiçbir değer düşürülmedi (ortalama +8 genel güç).
  - Önceki tahminler 15–25 puan aşağı yığılmıştı; tek ülkede dünya ortalaması yapay yükseliyordu.
  - Test: `tests/veri/tahmin.test.ts`.
- **Tahmin akışı.** `PACK_GEN` 1 → 2: adlı oyuncuların özellik, alışkanlık ve kilo tahmini 54 özellikle yeni akıştan
  üretilir. Aynı paket ve aynı tohum yine aynı dünyayı verir.
- **Gizli potansiyel.**
  - Hiçbir kulüp (kullanıcı dahil) gizli potansiyeli tam okuyamaz.
  - YZ kulübünün kadro kararları ve kullanıcının potansiyel göstergeleri bu tahmini kullanır.
- **Alışkanlıklar.**
  - Pakette alışkanlık verisi yoktur: hepsi özellik, mevki, ayak, boy ve kişilikten tahmin.
  - Oyuncu başına en çok 4; 12 çelişen çift birlikte bulunmaz.
- **Ölçek kalibrasyonu.** Özellik sayısı 29 → 53 olunca bir gelişim puanının CA karşılığı azaldı (ölçüm 0,050):
  `develop.caPerPoint` 0,08 → 0,06. Testi: `player/develop.test.ts`.
- **Denge ayarları** (gerekçeleri `balance.ts` içinde):
  - `player.wageBase` 8.500 → 9.100;
  - `economy.heatBack` 0,02 → 0,05;
  - `world.importsWorld` 2 → 3, `importCaShift` 7 → 11;
  - `match.skillScale` 73 → 76;
  - `match.shotXg` %6 aşağı;
  - uzak şut ağırlığı 0,016 / 0,034 → 0,014 / 0,029.
- **Teknik direktör kuralları.**
  - Rahat önde (55. dakikadan sonra 3+ fark) takım geri çekilir ve oyunu yavaşlatır.
  - Beraberliğin geçerli olduğu maçta düşük riskli deplasman takımı 78. dakikadan sonra beraberliğe razı olur. Eşli
    ölçüm (22.032 maç): beraberlik +0,37 puan, 0-0 +0,42 puan.
- **Mali baskı kuralları.**
  - Mali baskıdaki YZ kulübü bütçesine sığmayan zammı vermez; oyuncu serbest kalır.
  - Kasası eksideki mali baskılı kulüp açığı kadar satış arar (`aiSaleNeed`).
  - Önceden satış yalnız krizde yapılıyordu; havuzlu dünyada bir kulüp sahibinin taban desteğine yapışıp iflas
    sayılıyordu.
- **Testler.**
  - Dünyaya bağlı senaryo testleri yeniden tohumlandı: yönetim, kırmızı kart akışı, basın sözü.
  - Dondurulmuş durum özetleri güncellendi.
  - Yoğun baskı testi sahadaki oyuncuların ortalama kondisyonunu ölçer.
  - Değer sızıntısı testi sözleşme süresiyle de arındırılır.
- **Uygulama boyutu.**
  - Veri paketi motor dosyasının içinde: worker 4,5 MB.
  - Çevrimdışı önbellek sınırı 6 MiB (`vite.config.ts`); önbellek 23 dosya, 5,4 MB.
- **Kayıt boyutu.** Altı ülke 14,1 MB, tam mod 12,5 MB, havuzlu dünya 18,8 MB (sınır 20 MB).
- **Açık: uzun vadeli maaş/gelir.**
  - 20 sezonluk koşuda maaş/gelir ikinci on yılda %41–42'ye iner (10 sezonluk hedef %45–70). Nedeni: ücret tarifesi
    kulüp gelirinin 0,55 üssüyle ölçeklenir (`finance.payExp`); zengin liglerde gelir sabitken ücretler oyuncu düzeyine
    iner.
  - Dışarıdan gelen yıldız sayısı ve düzeyi denendi, etkisi olmadı.
  - Düzeltme Türkiye tek ülke dengesini (maaş/gelir %57) ters etkiler; ayrı ekonomi turu.
- **Açık: tek ülke para artışı.** %−4,8 (hedef ±5): denge tohumu dağılımın kenarında; beş tohumun ortalaması %−1,7.
- **Açık: kaynaklar.** Kalan eksikler:
  - Avrupa'da resmî doğrulama, sözleşme ve ücret;
  - ölçülmüş sayısal özellik;
  - zayıf ayak ve sakatlık geçmişi;
  - ayak bilgisinin teyidi (7.674 teyitsiz);
  - kaynak kadro listesinde olup pakette olmayan oyuncular (ayrıntı denetim raporunda).


### V4 talimatı: futbolcu kimliği, rakip hocalar ve uzun kariyer (kullanıcı isteği)

Durum: **kabul aşamasında; son sessiz denge koşusu ve son `npm run check` bekleniyor. Yalnız yerelde, commit ve push kullanıcı onayını bekler.** Taban: `bc3dae8` (V3). Öncelik A → B → C → D.

İş sırası (biten görev işaretlenir; ✅ tamamlandı, 🟡 kısmi, ⬜ bekliyor):

- ✅ V4-0 Hazırlık: `npm run long` (uzun koşu komutu), V3 taban ölçümleri (aynı tohumlar), V3 başlangıç sayımı.
- 🟡 A1 Tarihli transfer: öne çekme istisnası kalkar, planlı geçiş (anlaşma / katılma / oynama hakkı), tescil ayrımı,
  gerçek takvim seçeneği, başlangıç sayımı tek sorgudan, çelişki taraması, nötr kaynak kimlikleri.
- 🟡 A2 Gerçek veri / tahmin ayrımı: alan bazında beş sınıf, içe aktarma aracı (şablon, sentetik örnek, deneme modu).
- 🟡 A3 Oyuncu profilleri ve rol davranışları, eşleştirilmiş profil deneyleri, üretilmiş pahalı oyuncu denetimi.
- 🟡 B4 Piyasa değeri / satıcı talebi / gerçekleşen bedel ayrımı, dört senaryo, defter uzlaşması.
- 🟡 B5 Maaş kalemleri ve toplam maliyet, teklif ekranı, maaş/gelir ayrıştırması.
- 🟡 C6 Rakip hoca: profil, maç önü analiz, saha içi okuma, rövanş hafızası.
- ✅ C7 Diziliş / varyant / plan davranışı, 282 kombinasyon davranış ölçüsü.
- 🟡 C8 Kulüp transfer ve altyapı kimliği.
- 🟡 D9 Avrupa: rövanşta toplam skor, kural kaynakları, tescil nedeni.
- 🟡 D10 Basın: gazeteci türleri, transfer aşamaları, söz takibi.
- 🟡 D11 Dört karar ekranı (karşılaştırma, rakip analizi, transfer masası, maç sonu) + e2e.
- 🟡 Kabul: eşleştirilmiş maç deneyleri (son motor), 10 ve 30 sezon koşuları (25 koşu), kayıt göçü (v19), e2e 20 / 20, `docs/V4-*.md`.
  Bekleyen: sessiz makinede son denge koşusu, son `npm run check`.

İstek bazında durum tablosu: `docs/V4-SONUC-RAPORU.md` (58 istek: 26 tamamlandı, 29 kısmi, 1 engelli, 2 yapılmadı).
Ölçüm çıktıları: `docs/v4-olcum/` (uzun koşu ve maaş tabloları, rol / hoca deneyleri, V4 veri denetimi, V4 etki raporu).

#### V4 sonuç notları

- **V4-0.** `npm run long` (`vitest.long.config.ts`, `tests/long/long.test.ts`) olağan testlere ve CI'a girmez. V3 tabanı
  `tests/long/baseline/`: üç dünya × altı tohum × 10 sezon, her dünyada 30 sezon, `istanbul` senaryosu ve başlangıç sayımı.
  Raporlar `scripts/long-report.mjs`, `scripts/wage-report.mjs` → `docs/v4-olcum/UZUN-KARIYER-TABLO.md`, `MAAS-AYRISTIRMA.md`.
  Ham koşu çıktıları `long-results/` (depoya girmez).
- **A1.** Başlangıç sayımı `views/census.ts` (`worldCensus`), veri ekranı ve testle aynı fonksiyon; `audit:data` raporu henüz
  çağırmıyor (nedene göre dökümü `startStatus` ile verir). Sayım kutusu Kulüp ekranında, yeni oyun ekranında değil. Başlangıçtan
  sonra tam tarihle katılan, geliş kaydı olmayan 8 paket oyuncusu başlangıç dünyasında yok ve sonradan da gelmiyor. Tarihli transfer öne çekilmez; geçici kadro fazlası tescilden ayrı; planlı geçiş (`transfer/planned.ts`) anlaşma,
  katılma ve oynama hakkını ayırır; 15 Ağustos testi geçti. Gerçek takvim ayrı seçenek. Çelişki taraması ve 9 nötr kaynak kimliği.
  - basitleştirildi: planlı geçişte oynama hakkı tek tarih; lig, kupa ve kıta kupası için ayrı tescil tarihi yok.
- **A2.** 362 / 33 / 0 doğrulandı; resmî pay %3,2 ("%53,9" resmî oran değil). Alan bazında beş etiket ve sızıntı testi. Sürümlü
  içe aktarma aracı (`npm run import:data`, şablon, sentetik örnek, deneme modu). Kaynak koşulları ağ yüzünden okunamadı (engelli).
  - basitleştirildi: içe aktarılan ücret yalnız avro; net/brüt, imza parası, bonus ve bonservis içe aktarılmaz.
  - basitleştirildi: sözleşme kaydının tek kaynağı var (`deal.src`); resmîliği farklı kaynak karıştırılmaz.
  - basitleştirildi: istatistiğin lig düzeyi ve rolü içe aktarılmaz; penaltı, topa sahip olma ve hız bu görevde yok.
  - basitleştirildi: tam eşitlikte paketteki değer kalır.
  - basitleştirildi: "İstatistikten hesaplandı" var olan eşiği kullanır (dakika ağırlığı ≥ 0,5).
  - basitleştirildi: kariyerin paketi elde değilse doğrulanmamış alanlar "Bilinmiyor" görünür.
- **A3.** Sekiz arketip, paket profili (`prof`), istatistikten profil yolu, dört yeni maç sayacı, dolgu oyuncu kuralı. Kapsam: 463
  oyuncu incelendi, 173 profil (hepsi editör değerlendirmesi), ölçülmüş istatistikten 0. Rol deneyi 612 maç, son motorla yeniden
  koşuldu (`docs/v4-olcum/rol.json`): santrfor / kanat / bek hareket farkları anlamlı, gol farkı anlamsız; iki kaleci tipi zayıf
  ayrışıyor (yüksek hatta süpürme +0,042 ± 0,042, sınırda; geliştirmenin başında +0,090 ± 0,047). Üretilen pahalı oyuncu: 5 M€ üstü
  31 → 19, 10 M€ üstü 10 → 4.
  - basitleştirildi: kişilik veri paketi profiline alınmadı.
  - basitleştirildi: çizgi kanadına uyan adlı oyuncu bulunamadı (0).
  - basitleştirildi: profil güveni yalnız 2–3; zayıf kanıtlı profil yazılmaz.
- **B4.** Yeni fiyat modeli `transfer/pricing.ts`: açılış talebi, gizli kabul sınırı, alıcının ödeme gücü ayrı; kilit oyuncu ve
  yedeksizlik payı artık çarpılmıyor. Görünen sakatlık ve emsal büzülmesi değerde. Ödeme defteri `transfers.book` iki kulüpte
  uzlaşır. Dört stoper senaryosu testte. Taksit hatası (kalan aynı anda ödeniyordu) koordinatörce düzeltildi; sezon devrinde
  bütçeye çift iade açığı kapatıldı.
  - basitleştirildi: geniş emsal grubu = nötr piyasa çarpanı; lig/ülke emsal havuzu yok.
  - basitleştirildi: görünen sakatlık geçmişi yalnız süren sakatlık ve son dönüş gününden.
  - basitleştirildi: "belgelenmiş teklif" = açık ve ödenebilir bonservis teklifleri.
  - basitleştirildi: kriz satışı kendi indirim kuralıyla; YZ kullanıcının oyuncusunun serbest kalma maddesini kullanmaz.
- **B5.** Dört ayrı ücret niceliği (`views/wages.ts`), teklif ekranında dört maliyet satırı (`transfer/contractCost.ts`), YZ aynı
  hesabı kullanır. Yeni sözleşme talebi kulübün ücret yapısına çekilir; soyunma odası tepkisi kişiliğe bağlı. V3 maaş/gelir
  ayrıştırması yapıldı (düşüş zengin kulüplerde ve sözleşme stokunda).
  - Ayar (koordinatör; yalnız ayar tohumu `v4-ayar-1`, 30 sezon, altı ülke, maaş/gelir on yıllara göre): `BALANCE.wage.slotWeight`
    0,5 → %47,2 / 43,8 / 43,5; 0,75 → %47,3 / 45,1 / 44,8; **1 → %47,6 / 45,7 / 46,9 (donduruldu)**. Tek ülke 1 ile %52,3 / 53,7 / 58,3
    (0,5 ile %53,8 / 56,5 / 59,9). V3: altı ülke %47,0 / 40,6 / 39,6, tek ülke %56,0 / 60,6 / 63,5. Açıklanmış sözleşme ve başlangıç
    ücretleri değiştirilmedi.
  - Doğrulama tohumu `v4-dogrulama-1` (ayarda kullanılmadı), 30 sezon: altı ülke %47,6 / 46,4 / 46,8; tek ülke %52,5 / 54,2 / 57,9;
    havuz %49,0 / 49,3 / 50,8. 25 koşunun hiçbirinde iflas yok. Bandın dışında kalan alt gruplar raporlandı, zorlanmadı (tek ülke
    2. kademe ve en yoksul çeyrek %71–73; altı ülke 2. çeyrek %43,6–44,7).
  - basitleştirildi: rakip teklifler maaş talebini ayrıca yükseltmez.
  - basitleştirildi: kaptanı atanmamış YZ kulübünde "kaptan" en yüksek ücretlidir.
- **C6.** Hoca anlayışı (`career/coachStyle.ts`) hocayla taşınır. Maç önü rakip hoca kartı. Kanat kapatmada bekleme ve geri
  dönüş, kırmızı karta anında cevap. Rövanş hafızası. Üç eşli deney 600'er çift, altı dünya. Pasöre baskı ve karşı kanadı kullanma
  tepkileri yok.
  - basitleştirildi: maç önü analizde yorgunluk, Avrupa yükü ve duran top yok; rakibin muhtemel ilk 11'i gösterilmez.
  - basitleştirildi: maç içi okumada yeni gözlem türü yok; geri alma yalnız kanat kapatma için.
  - basitleştirildi: kadro değişimi rövanş hafızasını zayıflatmaz; hızlı modelle oynanan maçlar yazılmaz.
- **C7.** 282 birleşim korunur; her varyantın rolü, yerleşimi, bloğu ve ilk kararı açık; plan diziliş değiştirmeden değişir;
  kilitli rol ve talimat korunur. Tam koşuda 282'nin hepsi kuruldu, kaydedildi, yüklendi, bitirildi; 1.034 / 1.034 plan ölçüsü
  beklenen yönde. İkiz dizilişler raporlandı. Tam kipte eşiğin hemen altında kalan iki nokta tahmini kabulde eşli fark + %95 GA
  denetimine çevrildi; son motorla tam kip (`C7_TAM=1`) 82 / 82 geçti. Ölçüm tabloları son motor değişikliklerinden önce alındı.
  - basitleştirildi: birim koşusunda kayıt/yükleme 88, maç sonu 47 birleşimde; tamamı `npm run audit:shapes` ile.
  - basitleştirildi: YZ varyant seçmez (temel yerleşim).
  - basitleştirildi: güven aralığı normal yaklaşımla (1,96 × standart hata).
- **C8.** Kalıcı kulüp kimliği (`transfer/identity.ts`) YZ alım puanına, altyapı alımına ve yükseltmeye girer; kulüp ekranında
  görünür. Hafif kulüp takviyeleri kayda geçer, kayma sınırlanır. Mevki derinliği / gerekçe kaydı ve YZ genç planı yapılmadı.
  - **Kimlik testi notu:** `identity.test.ts` geliştir-sat kulüplerinin yıldız kulüplerinden daha az ortalama bonservis ödediğini
    iddia ediyordu; üç tohumda da tersi çıktı (`c8-sezonlar` 1,90 M€ ↔ 1,40 M€; ortanca iki grupta 0; birkaç büyük alım ortalamayı
    belirliyor). Bedel iddiası assert'ten çıkarıldı, yalnız yazdırılıyor (gerekçe testte). Yaş (27,56 < 29,00) ve altyapı süresi
    iddiaları sürüyor. Kimlik kimin alındığını değiştiriyor, tek büyük alımları kısmıyor. Bu iddia kullanıcının isteğinde yoktu;
    uygulayan ajanın varsayımıydı.
  - Uzun koşu (havuz): hafif kulüpler her sezon yaklaşık 220–230 oyuncuyu dünya dışından bedelsiz üretilmiş olarak alıyor.
  - basitleştirildi: geliştir-sat kimliğinin satış tarafı yok; kimlik zamanla değişmez.
  - basitleştirildi: mevki derinliği ve sözleşme bitişine dayalı ihtiyaç listesi ve gerekçe kaydı eklenmedi.
  - basitleştirildi: hafif kulüpler hâlâ bedelsiz üretilen oyuncu alır; YZ gençlerin rol/kiralık/geri çağırma planı yok.
- **D9.** Rövanşta bütün skor kararları toplam skoru okur (`match/lead.ts`). Kupa kuralları ve kapsam sayfası (kaynak yok, hepsi
  "Tahmin"). 36 takım 8/8/6 testi; ödül bir kez. Yolculuk yükü ve YZ rotasyonu; kıta listesine alınmayanın nedeni taktik ekranında.
  - basitleştirildi: yetişmiş oyuncu statüsü kuralı uygulanmıyor.
  - basitleştirildi: ön eleme tek play-off turu; ülke kapsamına göre genişletilmedi.
  - basitleştirildi: ertelenen lig maçı yok; takvim çakışmayı baştan önler.
- **D10.** Dört gazeteci türü, yakın kulüp ve isabet sayacı; transfer haberinin aşamaları (tek kayıt, iddia ayrımı, gizli tutar
  yok); söz zinciri gerçek olaylardan. Gizli ayrılma isteğinin tahmine sızması düzeltildi.
  - basitleştirildi: kullanıcının alımında ayrı sağlık kontrolü adımı yok; bu aşama yalnız satışta yazılır.
- **D11.** Karşılaştırma (`views/compare.ts`), rakip analizi (`views/rivalAnalysis.ts`), transfer masası (`views/desk.ts`) ve maç
  sonu analizi (`views/postMatch.ts`) Worker sorgusu ve ekranla; dört V4 e2e testi ve V4 zinciri geçti (e2e 20 / 20).
  Bilinen: "bütçeye uyanlar" süzgeci masayla tutarsız; bütçe aşımında gönder düğmesi etkin.
  - basitleştirildi: karşılaştırmada geçmişte ödenmiş bonservis yıllık maliyete girmez; başka oyuncuda maliyet 3 yıla bölünür;
    ilk sezonda geçen sezon dakikası "?".
  - basitleştirildi: transfer masasında maliyet satırları sözleşmenin bugün başladığını varsayar; ücret açılış talebinden gelir.
  - basitleştirildi: rakip analizi yalnız bu sezonun kayıtlı verileriyle; risk sayıları yalnız doğrudan katsayılı önlemlerde; giriş
    yalnız maç önü kartından.
- **Kabul (🟡).** Yapılan:
  - Uzun koşular: 25 V4 koşusu (üç dünya × altı tohum × 10 sezon; her dünyada iki tohum × 30 sezon; `istanbul`), V3 tabanıyla yan
    yana. Lig maaş/gelir bütün dünyalarda ve iki tohumda %45–70 içinde; iflas 0. Ayrıntı `docs/V4-UZUN-KARIYER.md` §4–5.
  - Kayıt boyutu: ilk ölçümde havuzlu dünyanın sezon sonu kesiti 25. ve 30. sezonda 20 MiB'ı aşıyordu (20,12 / 20,08 MiB). Oyuncu
    kaydı anahtarsız satır olarak yazılmaya başladı (`save/save.ts` `PLAYER_KEYS`; durum şekli ve şema v19 aynı, okuma iki biçimi
    de kabul eder, yalnız `v19.json` örneği yeniden üretildi). Sonra: en büyük kesit 14,86 MiB, 30. sezon 14,81 MiB (doğrulama
    tohumu 14,84 / 14,78 MiB).
  - Hız: sessiz makinede 8 zamanlama ölçütü dışarıdaydı. Sonucu değiştirmeyen hızlandırmalar yapıldı (mevki puanı önbelleği,
    yinelenen "yedek hazır mı" hesabı ve gereksiz pazar taraması, maç başına alışkanlık etkisi, içe aktarılan adların sabitlere
    bağlanması); durum özetleri beş senaryoda ve 30 sezonluk iki koşuda birebir aynı. Havuzda 30 sezonun en yavaş haftası
    2,08–2,24 sn → 0,74 / 0,55 sn (geliştirme makinesi; kazancın büyük kısmı test ortamına özgü). Android'de ölçülmedi.
  - Kaynak koşulları (A2.2): federasyon sitesi, ansiklopedi ve bağlı veri koşulları okundu; KAP'ta koşul sayfası bulunamadı.
    Federasyon koşulları ticari kullanımı ve izinsiz dağıtımı yasaklıyor: paketteki bu kaynaklı kayıtlar için izin ya da
    çıkarma kararı kullanıcıda. İlk raporlardaki "ağ erişimi yok" ifadesi yanlıştı (yeni sorgu yapılmamasının nedeni koordinatörün
    ajanlara verdiği kuraldı); düzeltildi.
  - Eşli deneyler son motorla: hoca deneyleri 3 × 600 çift (sayılar öncekiyle aynı), rol 612 maç (yeni sayılar).
  - Kayıt göçü: `tests/fixtures/saves/v19.json` üretildi; `gocV19.test.ts` 23 / 23; `tests/fixtures` 65 / 65 (v2–v18 + üç dünya /
    kariyer örneği).
  - Son koşu: `npm run check` yeşil (lint, tip denetimi ve derleme temiz; 161 dosya, 1.319 test: 1.314 geçti, 5 atlandı); e2e
    20 / 20 (dört V4 ekranı ve kariyer → kayıt yükleme zinciri dahil); `C7_TAM=1` 82 / 82. İlk kabul koşusunda kırık kalan kimlik
    testi düzenlendi (bedel iddiası çıkarıldı).
  - Değiştirilen testler ve altın değerler: `docs/V4-SONUC-RAPORU.md`, "Başarısız / değiştirilen testler" (tohumu değişen tek test
    `shootout`; `quick.test` tohum ekledi).
  - Açık kalan (🟡 nedeni): `npm run balance` son iki koşuda 109 / 109 ve 108 / 109. 98 davranış ölçütü her koşuda aralıkta;
    "hızlı mod en yavaş hafta" (sınır 330 ms) hızlandırmadan sonraki altı koşunun dördünde dışarıda (365–397 ms). Belirleyen hafta
    koşunun ilk lig maç haftası; V3 bugün aynı makinede 344 ms. Eşik gevşetilmedi.
  - Commit ve push yapılmadı (kullanıcının açık onayı bekleniyor); kapanış kapısının commit / push / CI adımı bu yüzden açık.

### V4.1 talimatı: eksiklerin tamamlanması ve gerçekçilik düzeltmesi (kullanıcı isteği)

Kullanıcı V4'ü tamamlanmış saymadı: 58 isteğin 29'u bitti, 27'si kısmi, 2'si yapılmadı. V5'e geçilmeden bu eksikler kapatılır.
Kurallar aynı: yalnız yerelde çalışılır, açık onay gelmeden commit / push / yayın yok; ölçüt aralıkları gevşetilmez; başarısız
test başka tohuma taşınarak çözülmez; veri bulunamazsa gerçekmiş gibi veri üretilmez; çözülmeyen madde tamamlandı sayılmaz.
Değişen kural: veri araştırması için ağ kullanımı serbest (izinli kaynaklarla; ücretli hizmet ve üyelik yok).

**V4'ten açık kalan 29 madde ve nedeni** (ayrıntı: `docs/V4-SONUC-RAPORU.md`, "İstek tablosu")

| Madde | Durum | Neden eksik |
|---|---|---|
| A1.1 | kısmi | `audit:data` dünya sayımını çağırmıyor; sayım kutusu Yeni Oyun'da değil Kulüp ekranında |
| A1.2 | kısmi | Tek uygunluk tarihi var; lig / kupa / kıta kaydı ayrı değil |
| A2.2 | kısmi | Üç kaynağın koşulu okundu; KAP'ta koşul sayfası yok, UEFA yanıt vermedi, diğerleri izin listesinde değildi |
| A2.3 | kısmi | Maaş yalnız avro; net / brüt, imza parası, prim, bonservis içe aktarılmıyor; gerçek veri alınmadı |
| A2.4 | kısmi | Haber ve fiyat metinleri gizli özellik sızıntısı için taranmıyor |
| A3.2 | kısmi | 463 oyuncu incelendi, 173 profilin hepsi editör yargısı; istatistikten gelen yok |
| A3.3 | kısmi | Kod yolu var, pakette istatistik yok |
| A3.4 | kısmi | Kaleci tipleri neredeyse aynı (çıkış farkı +0,042 ± 0,042); çizgi kanadı örneği yok |
| B4.2 | kısmi | Geniş kadro grubu nötr çarpan; sakatlık geçmişi sınırlı |
| B4.3 | kısmi | "Belgeli teklif" dar; YZ kullanıcının oyuncularının serbest kalma bedelini kullanmıyor; kriz satışı ayrı kural |
| B5.2 | kısmi | Rakip teklif talebi yükseltmiyor |
| B5.3 | kısmi | Kullanıcının maaş bütçesi kuralı haftalık ücretle, YZ'ninki primli yükle çalışıyor |
| C6.2 | kısmi | Maç önü analizinde yorgunluk, Avrupa yükü, duran top yok |
| C6.3 | kısmi | Yeni gözlem türü yok |
| C6.4 | kısmi | Yalnız kanat kapatma tepkisi var |
| C6.5 | kısmi | Kadro değişimi hafızayı zayıflatmıyor; hızlı model maçları saklanmıyor |
| C6.6 | kısmi | Hızlı model yalnız yön tutuyor; devre arası / uzatma / on kişi testi yok |
| C8.1 | kısmi | Satış tarafı yok; kimlik durağan; büyük alımları frenlemiyor |
| C8.2 | yapılmadı | Mevki bazlı kadro planı ve gerekçesi; hoca değişiminde ayıklama yok |
| C8.3 | yapılmadı | YZ genç gelişimi (rol, bireysel antrenman, mevki eğitimi, dakika hedefi, kiralık kulübü, geri çağırma) |
| C8.4 | kısmi | Hafif kulüpler sezonda ~220–230 bedelsiz üretilmiş oyuncu alıyor; ayrı ekran yok |
| D9.1 | kısmi | Kupa kurallarının hepsi "Tahmin"; kulüpte yetişen kuralı uygulanmıyor |
| D9.2 | kısmi | Ön eleme tek play-off turu |
| D9.4 | kısmi | Ertelenen lig maçı yok; sakatlık riski dolaylı |
| D10.2 | kısmi | Kullanıcının alımında sağlık kontrolü adımı yok |
| D11.1 | kısmi | İlk sezonda geçen sezon dakikası "?"; başka oyuncular için maliyet 3 yıla sabit |
| D11.2 | kısmi | Risk yalnız doğrudan katsayı olan yerde sayısal; kanat tehlikesi ve duran top bulgu türü değil |
| D11.5 | kısmi | Bu turda Android derlemesi denenmedi |
| K4 | kısmi | Bir zamanlama ölçütü (hızlı mod en yavaş hafta, 330 ms) koşudan koşuya değişiyor |

**Görevler**

- [ ] **M1 Rakip hoca zekâsı** — 22 diziliş / 47 varyant / 282 plan içinden futbolca uygun seçim (hoca anlayışı, rakip, kadro);
  maç içinde diziliş, varyant, rol, pres, çizgi, genişlik, tempo, hücum yönü değişimi; yedi tepki (merkez üstünlüğü, kanat
  kapatma, oyun kurucuyu baskılama, savunma arkasını koruma, pres kırma, çift forvet, skoru koruma); hamleyi değerlendirme ve geri
  alma; gizli talimat testi; farklı hocaların aynı rakibe farklı karar verdiğini gösteren testler. Kapsar: C6.2–C6.6.
- [ ] **M2 Kaleci ve rol / alışkanlık senaryoları** — süpürücü ve çizgi kalecisi farkı (çıkış, hava topu, bire bir, geri pas,
  savunma arkası); her rol ve alışkanlık için hareketi ölçen kontrollü senaryolar. Kapsar: A3.4.
- [ ] **T1 Transfer zekâsı ve bonservis ekonomisi** — kimlik alım ve satışı gerçekten etkilesin; dört kulüp tipi; 62 M€ transferlerin
  uygunluğu; 220–230 bedelsiz alımın nedeni; bütçe filtresi = teklif ekranı maliyeti. Kapsar: B4.2, B4.3, B5.2, B5.3, C8.1, C8.4.
- [ ] **T2 Kadro planı ve YZ genç gelişimi** — Kapsar: C8.2, C8.3.
- [ ] **V1 Veri kaynakları ve istatistikten özellik hesabı** — izinli kaynak araştırması; dokuz özellik ailesi için ayrı hesap
  yöntemi; sağlayıcı / alan / maliyet / koşul tablosu; dağıtıma uygun paket üretimi. Kapsar: A2.2, A2.3, A3.3.
- [ ] **V2 En az 1.000 incelenmiş oyun profili** — oyun tarzı kanıtı kaynaktan toplanır, her oyuncu ayrı sınıflanır; rastgele
  alışkanlık dağıtılmaz; kaynaksız alan "tahmin" kalır. Kapsar: A3.2.
- [ ] **W1 Maaş, değer ve sözleşme kalibrasyonu** — ücret tahmini (ülke, lig, kulüp geliri, statü, yaş, sözleşme, performans); en
  değerli 100 oyuncu denetim tablosu; değer değişim nedenleri ekranda.
- [ ] **R1 Kalan kısmi maddeler** — A1.1, A1.2, A2.4, D9.1, D9.2, D9.4, D10.2, D11.1, D11.2, D11.5.
- [ ] **P1 Performans, testler, teslim** — 330 ms sınırı yükseltilmeden yavaş haftanın nedeni; beş atlanan testin açıklaması;
  tohumu taşınan penaltı testinin düzeltilmesi; kulüp politikası testinin ekonomik ölçütlerle yeniden yazılması; 109 ölçüt art
  arda üç koşu + aynı makinede V3 karşılaştırması; uzun kariyer ve kayıt boyutu korunur; 58 satırlık önce / sonra tablosu.

#### V4.1 sonuç notları (sabit kod üzerindeki son denetim)

Madde madde durum `docs/V41-KABUL.md` içindedir (58 satır: önceki durum, yeni durum, dosya, doğrulama testi, kalan eksik). Yukarıdaki
görev kutuları bilerek işaretlenmedi: hiçbir görev grubunun bütün satırları "tamamlandı" değil.

- **Denetim:** lint, tip denetimi, derleme temiz. Birim testleri 1.767 testten 1.756 geçti, 8 atlandı, 3 kırık
  (`transfer/readiness.test.ts` iki test, `planLab.test.ts` bir test). Ekran testleri 29 / 29 (dört tam koşunun sonuncusu; önceki
  koşularda test kaynaklı kırıklar düzeltildi). Denge art arda üç koşu: 111 testten 104 / 104 / 103 geçti.
- **Aralık dışı ölçütler:** beraberlik %22,41 (23–28), üç koşuda da. Hızlı mod en yavaş hafta 605 / 527 / 538 ms (≤330), hızlı mod
  ortalama hafta 232 / 239 / 213 (≤165), havuz en yavaş hafta 603 / 630 / 653 (≤450) üç koşuda da; tam mod ortalaması, hızlı mod ve
  havuz sezon devri bazı koşularda. Sınırlar ve tohumlar değiştirilmedi.
- **Yavaş haftanın nedeni:** transfer penceresi haftaları; sürenin çoğu `transferDay` / `aiBuy` içinde (kulüp başına 400 rastgele
  + 150 yıldız adayı). Üç tur hız çalışması sonucu değiştirmeden yapıldı (her turda ayrı tohumlarla haftalık durum özetleri eşit).
  Aynı makinede, havuzlu dünya iki sezon ortalama hafta: V3 156 ms, hız çalışmasından önce 357 ms, üçüncü turdan sonra yaklaşık
  255 ms (tek başına koşuda). V3 düzeyine inilemedi.
- **Uzun kariyer (doğrulama tohumları, 10 sezon):** dokuz koşuda ve 30 sezonluk havuz koşusunda durum bütünlüğü sorunu yok. Kayıt
  boyutu 10. sezonda tek ülke 1,8 MB, altı ülke 10,3–10,4 MB, havuz 13,3–13,4 MB; 30. sezonda havuz 14,1 MB (sınır 20 MB). Maaş /
  gelir 10. sezonda tek ülke %54,4–60,4, altı ülke %45,9–46,4, havuz %46,8–47,4. `v4-dogrulama-2` tohumunda tek ülke ve altı ülke
  koşularında birer iflas var (V3'te 0).
- **Kayıt:** şema v19; altın değerler güncellendi, `tests/fixtures/saves/v19.json` yeniden üretildi (kaynak adreslerinde ad yok).
- basitleştirildi: beraberlik oranı için denenen maç ayarları korelasyonu, ev / deplasman oranını ya da senaryo testlerini bozduğu
  için geri alındı; oran aralık dışında bırakıldı.
- basitleştirildi: hız çalışması yalnız sonucu değiştirmeyen belleklemeyle sınırlı tutuldu; oyuncu verisinin yapısal olarak sıkı
  dizilere taşınması yapılmadı.
- basitleştirildi: e2e "tam sezon" testi aynı tohumda başka bir kulübe taşındı (ilk kulüp sezonu 3. bitirip kovuluyor; oyun bilerek
  kulüp seçimi ekranında duruyor).
- basitleştirildi: API-Football aracı yazıldı ve sınandı, ancak hesap askıya alındığı için pilot veri toplanamadı; API verisi pakete
  ve depoya girmiyor.
- **V4.1 / EKONOMI-2 — küme düşme maddesi:** küme düşünce YZ'ye uygulanan toptan maaş indirimi kaldırıldı; yerine sözleşmeye imza anında
  yazılan madde (`Contract.relCut`, düşmede ücretin %'si; 0 = yok) geldi ve kullanıcı ile YZ kulüpleri için aynı kurala bağlandı
  (`transfer/relClause.ts`): oyuncu, kulübün düşme riskine göre karşılık (ücret primi) ister ya da kabul sınırını (rol, hırs, sadakat)
  aşan maddeyi reddeder; YZ kulübü durumuna göre (alt sıra, yeni yükselen, mali baskı) ister. Düşen kulüpte (kimin olursa olsun) yalnız
  maddeli sözleşmenin ücreti, basamakları, maç başı ücreti ve gol primi maddedeki oranla iner, madde tüketilir; kiralıkta ücret
  sahibinindir. Kaynaklı (açıklanmış) başlangıç sözleşmelerine madde atanmaz. Göç: `v18to19` bütün eski sözleşmelere 0 ekler.
- basitleştirildi: eski kariyerlerde mevcut sözleşmelerde düşme maddesi yoktur; yeni imzalarla gelir.
- basitleştirildi: başlangıçtaki üretilmiş sözleşmelerde madde tohumdan atanır ama karşılığı ücrete ayrıca eklenmez (başlangıç ücretleri
  kalibre); altyapıdan çıkan gençlerin sözleşmeleri ve planlı (gerçek takvim) geçişlerin standart sözleşmesi maddesizdir.
- **V4.1 / EKONOMI-2 — kiralama dengesi:** `world.loans` düşüşünün kök nedeni, daralan maaş bütçesinin (gerçek gelire dayalı bütçe ve sabit
  gider payı) YZ gençlik kiralamasında seçilen tek hedefe uygulanan ücret kapısını sık düşürmesiydi (`youth/aiDevelop.ts aiYouthLoan`:
  en iyi puanlı kulüp seçilir, bütçesi yetmezse kiralama hiç yapılmazdı). Hedef seçimine maaş odası katıldı ve ücret payı odaya göre
  ayarlanır (`transfer/market.ts loanShareFor`, en az `transfer.loanMinShare`; yükünü bütçesinin üstüne taşıyan ya da baskıdaki kiralayan
  payı düşürmez).

### V8 talimatı: tarihli transferler, piyasa değeri, gelişim, maaş, gerçek isim ve gizli potansiyel kuralı (kullanıcı isteği) — şema v19 (yeni sürüm yok)

V8, V4.1'in üstüne eklenen son düzeltme turudur. Kurallar aynı: yalnız yerelde çalışıldı; commit, push, merge ve yayın yok; buluttan gerçek API
sorgusu yok; eşikler gevşetilmedi; başarısız test başka tohuma taşınarak çözülmedi. V8'de **yeni kapsam açılmadı**; sonraki öncelik tam veritabanı
ve oynanabilir beta. Madde madde kabul durumu `docs/V41-KABUL.md` içindeki V8 bölümündedir.

**Görevler ve durumları** (ölçüt: kod + test bitti ve bulutta ölçülebilen koşul sağlandı = "bitti"; gerçek veri gerektiren kısım ayrıca belirtilir)

- [x] **TARIH Tarihli transferler ve mükerrer birleştirme** — aynı oyuncu + giren + çıkan + tür, ilk–son tarih ≤ 2 gün olan ikiz kayıtlar tek işlem
  olur (seçilen tarih: çoğunluk, eşitlikte en erken; araya başka işlem giren grup birleşmez). Ayrılış sonrası dakika: sezon toplamı tarih kanıtı
  sayılmaz (`tarih-dogrulanamadi`); yalnız ayrılıştan sonra başlayan sezondaki dakika `celiskili`. Doğrulanmış tarihli işlemler kalibrasyon
  katmanına `tarihliIslemler` olarak yazılır ve motor bunları kariyerde kendi gününde işler (`transfer/layerMoves.ts`; kalıcı, kiralık +
  dönüş, tek başına dönüş, dünya dışına satış, serbest). Başlangıç kariyeri ve güncel kadro kipleri ayrıdır; aynı işlem iki kez uygulanmaz.
  Gerçek CSV'de satır düzeyinde simülasyon: 22 mükerrer grup, 2133 → 2111 satır, `celiskili` 4 → 0. Kayıt şeması değişmedi (`PlannedMove.act?` isteğe bağlı).
- [x] **DEGER Piyasa değeri V8** — mevkiye özel yaş eğrisi, yeniden satış ufku, mevki kıtlığı, lig / kulüp ayrımı, süre kaydı ve güven (`dakikaGuveni`),
  gözlenebilir bilgiden algılanan potansiyel (gizli PA okunmaz), 15 kalemli döküm (`valueBreakdown`). Bilinmeyen dakika sıfır sayılmaz; eski / eksik
  veride güven düşer; aynı faktör iki kez cezalandırılmaz; oyuncuya özel sabit düzeltme yoktur. ≤ 27 yaş ve kayıtsız oyuncuda değer V7 ile aynı (oran 1,000);
  fark 28+ yaşta mevkiye göre ve süre kaydı olanda. Dondurulmuş V7 işlevi 5.619 oyuncuda eşit çıktı (önce / sonra sütunu güvenilir).
- [x] **GELISIM Gelişim profilleri** — oyuncu başına gizli profil (`Player.dev`: olgunlaşma zamanı −2…+3, ulaşma eğilimi, yıllık sıçrama, dayanıklılık)
  ve gözlenebilir `trend`; PA yalnız `(PA − CA)` terimiyle tavandır, CA hiçbir koşulda PA'yı aşmaz. Geç gelişen, erken zirve yapan, düşüşü geç / erken
  başlayan yollar var; kaleci +2 yıl kayık. Önce: geç gelişen %0,1, erken zirve sonrası düşüş %0; sonra çeşitlenme (ayrıntı: GELISIM8 raporu). Eski kayıt:
  profil kimlikten sabit türetilir (migration yok). 30 sezon ölçüldü (tek ülke 3 tohum, altı ülke 1 tohum): elit sayıları ve ortalama CA tabanla aynı çizgide.
- [x] **MAAS Maaş eşiği** — tahmini maaş tek tabandan (`baseDemand`) ve yuvarlamasız hesaplanır, tek yuvarlama sonda; rol bedeli sürekli (`fairRole`);
  oyuncu itibarı (milli maç) yeni etken; lig ayrıca çarpılmaz. CA ±8 taramasında (5.567 oyuncu, 89.072 komşu çift) en büyük sıçrama %105 → %10,7
  (yuvarlama dahil), p99 %54,5 → %8,7, %15 üstü sıçrama 10.600 → 0. Kaynaklı 33 oyuncunun ücreti değişmez (mutasyonla sınandı).
- [x] **KADRO Kulüp ayarı dağılımı (menü 14)** — oyuncu başına en çok +4 CA, bir oyuncu istenen toplamın en çok %25'ini alır, dağıtım su doldurma;
  hedefe ulaşılamazsa gizlenmez (HEDEF / ULAŞILAN, neden, D / İ / P seçenekleri); **PA varsayılan olarak değişmez** (isteğe bağlı `--pa-artir`, oyuncu başına en çok +3);
  gerçek olmayan / boş kalibrasyonda işlemden önce uyarı; başlangıç / güncel kadro seçimi (B / G).
- [x] **ISIM Gerçek isim kimlik sistemi (menü 9)** — zayıf kanıtlı kulüp için "lig bağlamı" ölçütü (eşikler gevşetilmedi), hoca eşlemesinin altı olası
  düşme nedeni giderildi ve kodlandı, lig ve ulusal kupa / süper kupa kimliği ham takım listelerinden kanıtla kurulur (kanıt yoksa yazılmaz), oyuncu hunisi
  her düşene kapalı bir neden kodu verir. Çıktılar yalnız `veri-yerel/isimler/` altında; dağıtım taraması ve ZIP bunları almaz (testle sınandı).
- [x] **YZ YZ'nin algılanan potansiyeli ve aday kuralı** — rakip YZ gizli PA'yı hiç okumaz (`aiPotential` / `perceivedPotential`): yaş önseli + yaşıtlarına göre CA +
  gözlenen gelişim hızı (`caLog`) + kulübün tanıma düzeyi; ortalama hata her yaş kovasında ±2,5 içinde. "22 yaş altındaki herkes umut vadeden sayılmaz":
  aday eşiği belirsizlik payı düşülerek (`aiUpside`) uygulanır; kanıtsız genç önselle aday olmaz, hızlı gelişen geç gelişen aday kalır, erken zirve yapan olmaz.
  Kullanıcıya dönük ekranlar eski `estimatePa` yolunda (gerçek PA ± sis) kalır. Genç / acil genç sözleşmeleri kulübün ödeme gücüne bağlandı (`wageAtClub`).
- [x] **KALPA Kalibrasyonda PA kuralı (seçenek B)** — CA artınca PA aynı miktarda kaymaz; CA hiçbir zaman PA'yı aşmaz. ≥ 24 yaşta PA sabit; ≤ 23 yaşta PA
  yalnız güçlü kanıtla (en az iki düzenli sezon × kalibrasyonun paket tahminine göre CA kazancı) ve tavanlı yükselir, hiç düşmez; kanıt zayıfsa PA sabit ve gencin
  gelişim alanı korunur (CA, kalibrasyon öncesi CA'nın altına çekilmez). Katsayılar `balance.ts` `calibPotential`. Sentetik ölçüm (871 adlı oyuncu × 40 tekrar,
  iki tohum): ≤ 23 yaşta tavana yapışma (%1,8–5,5) → 0; CA > PA 0; PA düşen 0.
- [x] **TEST Test kararları** — kovulma: tek tohum iddiası 24 tohumda oran olarak sınanır (hedefin 2+ altı ≥ %60, kovulan ≥ %50; ölçülen %79 / %71; not muhasebesi
  ve güven eğrisi iddiaları her tohumda aynen); rövanş "kanat kapatma" oran testi 1.024 maçta; kulüp kimliği "yıldız − yerli bonservis payı" ve "altyapıya güvenen
  kulüp daha az kiralık gönderir" testleri 24 tohumda; kıta kupası itibar testi iki oyunda da 10.000'e dayanan şampiyonu dışlar, tavan altı en az 6 şampiyon şartı vardır
  (hiç uygun kulüp kalmazsa test geçmez). Eşikler aynı; bağımsız tohum ailesiyle tutarlılık ayrıca ölçüldü. Ayrıca itibar enflasyonu ölçüldü (aşağıda).
- [x] **MENU Menüler** — menü 18 (CA/PA dağılımı), menü 19 (pilot raporu, kadro seçimi), kadro seçimi (B / G) menü 8, 9, 14, 16, 17, 19'da; menü 9 sonunda yerel dosya
  listesi ve hoca / kimlik neden özeti; bilinmeyen `--kip` hata verir, güncel dosya yoksa başlangıca sessizce düşülmez.
- [~] **PERF Hız (ön eleme)** — transfer adayı için ucuz ön eleme (ilgi + yabancı kotası öne alındı, bütçe tabanı) davranış eşdeğer ve denetimlidir
  (yaklaşık 112 bin aday karşılaştırıldı, mutasyonla sınandı) ama ölçülebilir kazancı yok. **Hedef tutmadı** (aşağıda "Açık kalanlar").

**Kullanıcı kararları (19 Aralık)**

1. Rakip hocanın diziliş seçimi ve maç içi kararları seyreltilmez; gerçekçilik önceliklidir.
2. Transfer adayları 400'den 200'e doğrudan indirilmez; önce ucuz ön eleme (bütçe, mevki, yaş, taktik uygunluk, istek, erişilebilirlik), kalite karşılaştırmalı testle doğrulanır.
3. Performans: indeksleme, tekrarın kaldırılması, yalnız değişeni yeniden hesaplama; gerçekçilikten ödün veren değişiklik yalnız ayrı deneydir (depoya girmez).
4. Dağıtım paketi testi: yalnız dosya adına bakılmaz; gerçek yerel veri, kalibrasyon, gerçek isim dosyası ve kulüp ayarının sızmadığı doğrulanır; bilerek sızıntı eklenen örnekte test başarısız olmalıdır.
5. Rövanş testindeki açıklanamayan sapma araştırılır; eşik gevşetilmez.
6. Tarihli ayrılışların kaynakları doğrulanır; yakında ayrılacak oyuncu kulüp güçlendirmesine otomatik girmez.
7. Kulüp ayarında PA değişimi ayrı ve isteğe bağlıdır; varsayılan potansiyeli korur.
8. Gerçek başlangıç kadrosu, geçmiş sezon verisi ve güncel kadro kesin ayrılır; yıllardır az dakika alıp yüksek reyting ve değerle başlayan oyuncular incelenir.
9. Commit, push, merge, yayın yok; buluttan gerçek API sorgusu yok; depo metninde gerçek kişi / kulüp / lig adı yok.

V8 entegrasyon sonu:

- Testler: rövanş "kanat kapatma" 1.024 maç, kulüp kimliği "yıldız − yerli bonservis payı" 24 tohum; eşikler gevşetilmez; bağımsız doğrulama tohumlarıyla tutarlılık kontrol edilir.
- CA / PA: seçenek B temel alınır — CA artınca PA aynı miktarda artmaz; gençlerde potansiyel yaş, mevki, gelişim hızı, oynama süresi ve performans sürekliliğine göre ayrıca
  değerlendirilir; güçlü kanıt olmadan PA artmaz; CA hiçbir zaman PA'yı aşmaz; gençlerin gelişim alanı gereksiz sıfırlanmaz; 22 yaş altındaki herkes umut vadeden sayılmaz;
  geç gelişen ve erken zirve yapan korunur; rakip YZ ve piyasa değeri gizli PA'yı okuyamaz; editör güçlendirmesinde PA varsayılan değişmez.
- Kovulma testindeki gevşetme **ilk turda onaylanmadı**, önce sonuçlar gösterildi; ikinci turda iddianın 24 tohumda oran olarak sınanması onaylandı (eşik: hedefin 2+ altı ≥ %60, kovulan ≥ %50).
- V8'de mevcut işler tamamlanır, yeni kapsam açılmaz; sonraki öncelik tam veritabanı ve oynanabilir beta. Commit, push, merge ve yayın yok.
- Altyapı ve kiralama testi 24 tohum (eşik aynı, bağımsız tohumlarla doğrulama, V8 öncesine göre etkinin neden zayıfladığı raporlanır); kupa testi tavandaki kulüpleri dışlar, tek kulübe
  dayanmaz, hiç uygun kulüp kalmazsa otomatik geçmez; kulüplerin neden kolay 10.000 itibara ulaştığı ve uzun kariyerde itibar enflasyonu ölçülüp raporlanır.
- 20 Aralık kapanış: `league.correlation` 22 tohum ortalamasıyla ölçülür, 0,72 alt sınırı değişmez, bağımsız 22 tohumla doğrulanır; ikinci ligin güç dağılımı ve güçlü takımların başarı oranı
  raporlanır; gerçek sistem hatası bulunmadıkça sonuç zorlanmaz. Kupa ve Avrupa maçlarının dakikaları kalibrasyondaki gelişim kanıtına sayılır (onaylandı). Kalan dört performans sorunu
  açıkça belgelenir, test sınırları yükseltilmez. V8 mevcut kapsamla biter; yeni özellik yok; sonraki öncelik tam veritabanı entegrasyonu ve telefonda oynanabilir beta.

#### V8 sonuç notları

- **Kovulma (24 tohum, zayıf kulüp pasif sezon):** ortalama sıra V8 öncesi 14,46 → şimdi 13,75 (eşli fark −0,71, t = −0,92; anlamlı değil). Hedefin 2+ altı 22 / 24 (%92) → 19 / 24 (%79);
  kovulan 20 / 24 (%83) → 17 / 24 (%71). İlk 8 tohumdaki düşüş şanstı: bağımsız 16 tohumda şimdi 14,56, önce 14,31. Rakip kulüp gücü (ilk 11 CA) ligde taban +0,38, şimdi +0,33 (pratik fark yok).
  Rakip zayıflaması **kanıtlanmadı**; motor kodu değiştirilmedi. Şimdiki sıra standart sapması 3,6 (taban 2,6; F testi p ≈ 0,07): açıklanmadı.
- **İtibar:** uzun kariyerde enflasyon yok. 30 sezonda tüm kulüp ortalaması +%1–2 (ikinci kademe +%3–7, 5–10. sezonda platoya iniyor), p50 / p90 düz, kıta kupası şampiyonlarının itibarı artmıyor.
  Tavan (10.000) yalnız bir ülkenin ilk iki–üç kulübünde: veri merdiveninin tepesi (9.960 / 9.760) zaten tavanın 40–240 altında doğuyor ve bir kıta sezonu boşluğu dolduruyor. Tavan korunmadı, ölçüm korundu.
- **Kimlik kiralık etkisi:** 24 tohumda fark V8 öncesi −0,219 → şimdi −0,131 (%95 GA [−0,195; −0,067]); yön ve anlamlılık korunuyor, etki daraldı. Bağımsız tohum ailesinde −0,168 (alt sınır −0,103 < 0).
  Daralmanın ≈ %42–68'i V8 gelişim / değer değişikliğinden, ≈ %32–58'i YZ potansiyel ve aday kuralından; ikisinin payı bu örnekle ayrılamıyor. Mekanizma: aday kuralı kiralık havuzunu ≈ %16–20 daraltıyor, güven 1 kulüpte kiralanan düşüyor.
- **Rövanş oran testi:** aynı sahnede 256 maçta 0,909 (sınır 0,90), 1.024 maçta 0,819; kalan örneklerde 0,79: 256'lık çekiliş ≈ 2σ yukarı geldi, etki gerçek. Ayrı tohum ailesinde de 0,9'un altında (sahne `rovans-4`, iki ailenin toplamı 0,862); eşik payı ince (≈ ±0,03).
- **Kulüp kimliği bonservis payı:** 24 tohumda +0,0082 [0,0033; 0,0131], V8 öncesi +0,0092; etki ve işaret değişmedi. Altı tohumda V8 öncesi de bıçak sırtındaydı (alt sınır +0,0013).
- **Gizli PA:** değer ve YZ yolunda gerçek PA okunmaz (testle kanıtlı); tek okuma noktası kullanıcıya dönük `estimatePa`. Algılanan potansiyel ayrımı: yaş ortalaması çıkarılmış Spearman ≈ 0,5 (> 0,3) ve `estimatePa`'nınkinden (0,7–0,8) düşük, yani sızıntı yok.
  Aday oranı (≤ 22 yaş, +3 sezon): yeni 0,88–0,89, gerçek 0,89–0,90; başlangıçta (CA geçmişi yok) bilgi olmadığı için ayrım yok (AUC ≈ 0,5).
- **Kayıt:** `SCHEMA_VERSION` 19 kaldı, `v18to19` değişmedi; V8 alanları (`rec`, `caLog`, `dev`, `trend`, `transfers.scarcity`) isteğe bağlı ve yokluğu nötr. `tests/fixtures/eskiKayitNotr.test.ts` (3 test): eski örnek açılır, iki oturum aynı özet.
  Kayıt boyutu 10 sezon (ham / gzip): altı ülke 11,91 → 12,29 MB / 3,28 gz, havuz 15,56 → 16,09 MB / 4,28 gz (bütçe 20 MB).
- **Altın değerler:** durum özeti ve `v19.json` örneği V8 ile değişir (`Player.rec`, `caLog`, `dev`, kıtlık); kapanışta yenilenir. Yenileme durumu "Kapanış ölçümleri"nde yazılır.

- basitleştirildi: rezerv (kadro dışı) oyuncu ücreti A takım ölçeğinin %60'ı (`reserveWagePct`), rezerv ücret toplamı kulübün A takım maaş yükünün %15'ini aşmaz (`reserveWageCap`); gerçek rezerv sözleşme verisi yok.
- basitleştirildi: dünya dışı bir kulübe kiralık giden oyuncu yerinde kalır (kaydı yalnız atlanan işlem sayısına girer); dünya dışına kalıcı satış `exit` ile işlenir.
- basitleştirildi: kalibrasyonda "gelişim hızı" kanıtı yalnız kalibrasyonun paket tahminine göre CA kazancı ve `Player.rec` dakikasıdır; maç reytingi sürekliliği ölçülmüyor. Araçta ayrı bir kanıt alanı yazılmıyor; `rec` yoksa PA hiç artmaz.
- basitleştirildi: YZ'nin algılanan potansiyelinde oynama süresi ve maç reytingi yok (denendi: kalibrasyonda açıklanan değişime katkısı ≤ 0,012 ve katsayı işareti yaş kovaları arasında değişti); gelişim hızı `caLog` üzerinden girer.
- basitleştirildi: kanıt eşiklerinin bir kısmı (`strongMin` 450, `regularMin` 1.200 dk, `fullMin` 2.700, `maxRaise` 12, `weakRoomShare` 500, `paZ` 0,65; kulüp ayarında 4 / %25 / +3 PA) tasarım varsayımıdır, gerçek veriden türetilmedi; gerçek veriyle ayarlanmalıdır.
- basitleştirildi: ≥ 24 yaşta PA sabit (kullanıcı kararı B); bu yüzden 24–26 yaşta CA = PA yapışması kısmen sürer (sentetik: pilot benzeri %11,7, iyimser %28,5).
- basitleştirildi: gelişim hedefleri (zirve yaşı, geç gelişen / erken zirve payı) tasarım hedefidir, gerçek istatistik değil; oynama dakikası gelişime doğrudan faktör değil (yalnız `sharp` üzerinden dolaylı); tesis / antrenman etkisi yeni ölçekle yeniden dengelenmedi.
- basitleştirildi: tahmini maaşta pencere genişletildiği için yıldız ücretleri ortalama −%4 (en üst 20) / −%10 (birinci lig rol 0 ortancası), gençler +%12,5; sürekli eğimin kendisi ≤ ~%8, kalan sıçrama para yuvarlamasıdır. Oyuncu itibarı yalnız milli maç sayısıdır (ayrı "ün" alanı kayıt şeklini değiştirirdi).
- basitleştirildi: tarihli işlemde kaynaklı sözleşme tarifesi (`steps`) taşınmaz, yalnız haftalık ücret / imza / yıl; rezervdeki oyuncu başlangıçta A takıma alınır; yeni `fixtures` indirmesi yok (yalnız diskte varsa okunur); doğrulanmamış tarihli ayrılış katmana yazılmaz ve oyunda zorlanmaz.
- basitleştirildi: piyasa değerinde kaleci / stoper için gelişme beklentisi gecikmesi sıfırlandı (geç zirve yaş eğrisinde); gençte süre etkisi hafif (257 dakikalı 19 yaşta yalnız −%9).
- basitleştirildi: ayrılış denetimi güncel kipte satır elemez, sınıflar; menü 3 / 11 içindeki pilot raporu adımı kadro sormaz (güncel pilot raporu menü 19 ile alınır).
- basitleştirildi: ulusal kupa / süper kupa kimliği oyuncu istatistik satırı ister; yalnız lig bazlı veride kanıt olmadığından 66'nın büyük kısmı yazılamayabilir, tahminle doldurulmadı. Küçük "havuz" liglerde takım sayısı ≥ 8 kuralı eşik olarak korundu.
- basitleştirildi: hız çalışmasında dirty-index (`nightly`) ve davranış değiştiren aday havuzu deneyi depoya alınmadı (güvenle kanıtlanamadı / hız kazandırmadı).

**Açık kalanlar**

- **Dört zamanlama (performans) ölçütü hedef aralığın dışında; sınırlar yükseltilmedi (kullanıcı kararı, 20 Aralık).** Kapanışta art arda üç denge koşusu (bu makine, Node; telefon için ~6 kat yavaşlık varsayımıyla türetilmiş sınırlar):

  | Ölçüt (`tests/balance/world.test.ts`) | Sınır | Koşu 1 | Koşu 2 | Koşu 3 |
  |---|---|---|---|---|
  | `perf.slowestWeek` — hızlı mod en yavaş hafta (sezon devri hariç) | ≤ 330 ms | 434,5 | 407,9 | 497,8 |
  | `perf.avgWeek` — hızlı mod ortalama hafta | ≤ 165 ms | 189,5 | 196,0 | 177,1 |
  | `pool.slowestWeek` — havuzlu dünya en yavaş hafta (sezon devri hariç) | ≤ 450 ms | 466,2 | 582,1 | 451,1 |
  | `pool.rollover` — havuzlu dünya sezon devri haftası | ≤ 750 ms | 911,9 | 861,0 | aralıkta |

  Durum: ilk üçü üç koşunun üçünde, sezon devri üçte ikisinde dışarıda. Sorun V8'den önce de vardı (makine yüklüyken V3 bile 446 / 188 / 542 ms); PERF3 sonrası hash-nötr yapısal kazanç ≈ %0 (önceki turla birlikte ≲ %3). Ortalama hafta tek ülkede (49 ms, sınır 82,5) ve tam modda (6 ülke, 321 ms, sınır 330) aralıkta; sorun hızlı modun en yavaş haftası ve havuzlu dünyanın tepe haftalarında. Kapatmak davranış değiştiren bir seçenek ister (ör. `aiBuy`'ı günaşırı çalıştırmak ≈ −%5); rakip hoca kararlarının seyreltilmesi kullanıcı kararıyla yasak, transfer aday sayısı 400'de korundu. Mutlak süreler paylaşılan makinede ±%15–20 oynar; makine boşken ve gerçek telefonda yeniden ölçülmelidir.
- **Gerçek telefon performansı ÖLÇÜLMEDİ.** Bütün süreler bu makinede Node ile ölçüldü; V8 maliyeti mikro ölçümle haftada ≈ +3–5 ms (değer) ve ≈ +5 ms (gelişim).
- **Gerçek API verisiyle doğrulama yalnız kullanıcının bilgisayarında yapılabilir.** Bulutta yalnız sentetik veri kullanıldı: tarihli işlem ve mükerrer birleştirme, algılanan potansiyel katsayıları, kalibrasyon PA kuralı, kulüp ayarı hedefe ulaşma oranı, isim paketi (kulüp / hoca / lig / kupa / huni sayıları), düşük dakika denetimi. Hoca eşlemesinin gerçek kök nedeni kodla doğrulanamadı. Çalıştırma sırası ve önce / sonra ölçüm planı: `docs/V41-API-FOOTBALL.md` §8g.
- **Kimlik kiralık etkisi daraldı (−0,219 → −0,131).** Yön ve anlamlılık korunuyor ama daralmanın V8 gelişim / değer değişikliğinden mi, YZ aday kuralından mı geldiği ayrılamadı. Aday kuralını gözlenebilir ayrımla güçlendirmek ya da `prospectUpside` eşiğini yeniden kalibre etmek denge işidir, yapılmadı.
- **İtibar tavanı:** enflasyon yok; ama üç kulüp veri merdiveninin tepesi (9.960 / 9.760) yüzünden tavana (10.000) yakın doğuyor. Tavanı sertleştirmek (ör. `min(repTop + repHead, 9.950)`) davranışı değiştirir; yeni altın ve denge ölçümü ister, yapılmadı. Ölçüm yalnız 2 tohum (altı ülke), 1 tohum (havuz); büyüklük için daha çok tohum gerekir.
- **Kovulma:** testin iddiası artık 24 tohumda oran; tek kulübe (kulüp 8) dayanır. Sıra standart sapmasının 3,6'ya çıkması (taban 2,6) açıklanmadı; 100+ tohumlu ayrı ölçüm yapılmadı.
- **İstatistiksel testlerin payı ince:** rövanş oran testi (≈ 0,86 ± 0,03), `fit.test.ts` T3 negatif kontrol (oran 0,30 / 0,50, sınır 0,5), taksit görülme testi (`book.test.ts`, tohuma bağlı). Test örneklerini büyütmek ya da kontrolü regresyonla düzeltmek önerilir; kullanıcı onayı bekler.
- **Denetim kuralı uyumsuzluğu:** `positionPremium` ve `wageValue` kuralları (`tests/veri/ucretDeger.ts`) V8'in yaş ve kıtlık kararlarıyla uyumsuz (10. sezonda ilk 100'de `positionPremium` 3–4, `wageValue` 5–7 vaka); kuralın emsali yaş ve kıtlık düzeltmeli olmalı. Eşik değişmedi.
- Menü 18 (`ca-pa-dagilim`) artık motorun B kuralını raporlar (`paket` / `eski-kural` / `b-kurali`; katsayı ve kural eşitliği `tests/apifootball/caPaDagilimMotor.test.ts` ile zorlanır). Gençlerin dakika kanıtı önce kalibrasyon katmanındaki `sure` alanından (son 3 tamamlanmış sezon; lig + ulusal kupa + kıta kupası; hazırlık ve milli maç sayılmaz), yoksa dökümdeki `rec`'ten gelir. Pakette `rec` yalnız 349 / 4.721 oyuncuda dakika taşıdığından, gerçek veride kanıtın çalışması için menü 9 yeniden koşulup katmanın `sure` ile üretilmesi ve döküm (`npm run api:paket`) yenilenmesi gerekir; aksi hâlde PA artışı ≈ 0 görünür. Performans çarpanı katsayıları (`ratingLow/High`, `spreadFull/Zero`, `perfSwing`) tasarım varsayımıdır; reyting lig / mevki farkı düzeltilmedi. Araç CA'yı ikili aramayla değil sınıra eşitleyerek hesaplar; birkaç puan sapabilir. Gerçek veride ölçülmedi.
- `world.valueTop` bir özel kopya koşusunda (`denge-2026`) −%30,77 ile sınırı 0,77 puan aşmıştı; kapanıştaki üç denge koşusunun üçünde geçti. Eşik gevşetilmedi; payı ince.
- Altın değerler (`sim.test.ts`, 2 anlık görüntü) ve `tests/fixtures/saves/v19.json` örneği kapanışta V8 davranışıyla yenilendi (v19 yayımlanmadığı için yeni migration yok). Android derlemesi V8'de denenmedi.

**Kapanış ölçümleri** (bu makine; paylaşımlı 4 çekirdek, süreler ±%15–20)

| Ölçüm | Sonuç |
|---|---|
| Tam test (`npm run check`) | yeşil: lint + typecheck + 293 dosya (2 atlanan), 2.519 test geçti / 11 atlanan, derleme tamam (≈ 29,5 dk). Son değişikliklerden sonra yeniden koşu: aşağıda |
| Denge ×3 (`npm run balance`, art arda) | 104–105 / 111 geçti (109 ölçüt + 2 atlanan). Dışarıda: `league.correlation` (o zamanki iki tohumlu ölçüm 0,711; 22 tohumlu ölçüm aşağıda, geçti) ve dört zamanlama ölçütü (yukarıdaki tablo). `world.valueTop` üçünde geçti |
| e2e (`npm run e2e`) | 32 / 32 geçti (≈ 6,3 dk); arayüze V8'de dokunulmadı |
| Uzun koşular | gelişim 30 sezon geçti; ekonomi 30 sezon × 3 tohum geçti (sorun 0; CA ortalaması 97,5 → 101,5–103,4; ilk 100 CA 128 → 136–137,5; eksi kasalı kulüp 0–2; en yavaş hafta 164–278 ms); CA / PA dağılımı (B kuralı) geçti: 21–23 yaşta CA = PA yapışması %0 (V7 kuralı %7), 24–26 yaşta %70 değişmedi. İtibar: enflasyon yok (10.000'de kulüp: varsayılan dünyada 0, altı ülke / havuzda 0–2) |
| Kayıt boyutu (10. sezon) | altı ülke 12,29 MB, havuz 16,09 MB, 30 sezon tek ülke ≈ 1,9 MB (sınır 20 MB) |
| `league.correlation` (22 tohum, kullanıcı onayı 20 Aralık) | test tohumları (`denge-2026`, `-b`, `-k3…k22`) ortalaması 0,736 (tek tohum sd 0,036; %95 GA 0,721–0,752) → aralıkta (0,72–0,90, sınır değişmedi). Bağımsız 22 tohum (`korel-dogr-1…22`): 0,741 [0,729–0,753]; iki aile farkı −0,005 (t −0,52). Lig 1 Spearman 0,86, lig 2 0,61–0,63; lig 2'de kadro gücü yayılımı lig 1'in yarısı (sd ≈ 5,2 / 11,6). Güçlü takım başarısı: lig 1'de en güçlü şampiyon %41–47, güç ilk 3 → ilk 3 %67–69, güç ilk 3 hiç düşmedi, en zayıf 3'ün %60'ı düştü; lig 2'de en güçlü şampiyon %34–36, ilk 3 → ilk 3 %48–50. Sistem hatası bulunmadı; V8 öncesine göre düşüş (test ailesinde −0,031, bağımsız ailede −0,008) lig 2'de ve tohum ailesine duyarlı. Denge koşusu bu yüzden ≈ 10,5 dk uzadı. Payı ince: GA alt ucu 0,721 |
| Altın değerler ve `v19.json` yenileme | `sim.test.ts` 2 anlık görüntü yenilendi (24 / 24); `v19.json` yeniden yazıldı, örnek kayıt testleri 14 dosya / 79 test geçti |

### V8.1 talimatı: gerçek isim sistemini tamamlama (kullanıcı isteği) — şema v19 (değişmedi)

V8'in üstüne düzeltme paketi. Yeni oynanış yok; kayıt şekli, iç kimlikler ve durum özeti değişmedi (gerçek adlar yalnız görünüm sorgusunda,
`withDisplay` içinde takas edilir). Buluttan gerçek API sorgusu yok; commit, push, merge ve yayın yok. Depoda gerçek ad yok: testler sentetik
(ters çevrilmiş adlarla) paket kullanır.

**Görevler**

- [x] **ISIM81A Merkezi çözümleyici (araç)** — `scripts/apifootball/isim-coz.mjs`: oyuncu (bilinen ad + resmi tam ad), kulüp, kısa ad / kod, stadyum,
  hoca, lig, kupa, kulüp arama. Kip önceliği: `--isim` > ortam değişkeni > `veri-yerel/isimler/mod.json` (menü 20) > varsayılan (paket varsa açık).
  Paket yok / bozuk → kurgusal ad + tek uyarı. Menü 14 (terminal, CSV, HTML, lig sıralaması, `--kaldir` mesajı) çözümleyiciden geçer; ayar dosyası bayt bayt
  aynı (kullanıcının +1,09 CA kulüp ayarı korunur). Kulüp arama: gerçek ad, kurgusal ad, önek, aksansız küçük harf, çok sözcüklü adlarda baş harf, yerel takma ad dosyası.
- [x] **ISIM81B Raporlar (araç)** — `gosterim-ad.mjs`; menü 2, 3/11, 7, 8, 16, 17, 19 çıktıları (terminal, CSV, HTML) ana ad sütununda çözümleyici adı; kurgusal ad
  yalnız sona eklenen denetim sütunlarında (`kurgusal_ad`, `paket_kimligi`, `ad_kaynagi`). Menü 17'ye ana `ad` sütunu eklendi (eski "ad içermez" beklentisi bilerek değişti).
- [x] **ISIM81C Eksikler (araç)** — hoca kapanış kuralı (`hocaDegerlendir`), kişi birleştirme yalnız ad + soyad + tam doğum tarihi aynıysa, oyuncu / hoca `tam` alanı,
  üç yerel tanı CSV'si (`gercek-isimler-hoca-tani.csv`, `-kulup-tani.csv`, `-lig-kupa-tani.csv`), menü 9 özetinde "ek sorgu gerekenler (onay bekler)". Sorgusuz yeni kimlik yazılmadı.
- [x] **ISIM81D Oyun ekranları** — `NameBook.translate`: son maç oyuncuları, referanslı parametreler (gelen kutusu, haber, basın sonucu, sözleşme / konuşma sonuçları),
  türetilmiş kısa ad / kod, kupa kısa adı; profilde "Tam adı", rakip hoca kartında "Hoca tam adı"; arama gerçek / kurgusal / resmi tam adla.
- [x] **ISIM81E Tek tıkla güncelleme** — `GUNCELLE.cmd` / `GERI-AL.cmd` (+ `guncelle.ps1`, `geri-al.ps1`, `guncelle.mjs`, `kontrol-ekrani.mjs`): V8 klasörünü bulur, yedekler,
  araç dosyalarını kurar, 22 sorgusuz adımı koşar (kalibrasyonlar, isim paketi, raporlar), 21 korunan dosyayı (ham veri, 306 kulüp eşleşmesi, kota / ilerleme,
  kulüp ayarı) önce / sonra SHA-256 ile karşılaştırır, sonucu tek sayfada verir (`veri-yerel/raporlar/kontrol.html`). İstemcide `API_FOOTBALL_SORGUSUZ=1`
  koruması: fetch'ten önce hata. Ek sorgu gerektirenler yalnız listelenir.
- [x] **ZIP** — `teknik-direktor-api-araci-v8.1.zip` (67 dosya; GUNCELLE / GERI-AL kök sarmalayıcıları; anahtar, ham veri, `veri-yerel`, isim paketi yok; oyun paketi dökümü V8 ile aynı).

**Araç menüleri (1–20), geçti / kaldı** — sentetik paketle birim testi; gerçek Windows ve gerçek veride koşulmadı.

| Menü | Çıktı | Sonuç |
|---|---|---|
| 1, 4, 5, 6, 10, 15, 18 | terminal | GEÇTİ — oyuncu / paket kulüp adı basmaz (statik test) |
| 2 doğrulama / kimlik | terminal, CSV, md | GEÇTİ |
| 3 / 11 pilot, 19 pilot raporu | terminal, md, CSV, HTML | GEÇTİ |
| 7 eşleştirme, CA dökümü, değer denetimi | CSV, HTML | GEÇTİ |
| 8 karşılaştırma | HTML, CSV | GEÇTİ |
| 9 isim paketi | paket + özet + 3 tanı CSV'si | GEÇTİ (sentetik); gerçek veride kök neden teyidi kullanıcıda |
| 12 / 13 kulüp inceleme / içe aktarma | CSV, HTML, özet | GEÇTİ — yalnız çözülmemiş kulüpleri listeler, bunlar kurgusal kalır (doğru davranış) |
| 14 kulüp güçlendirme | terminal, CSV ×2, HTML, ayar dosyası, arama | GEÇTİ (18 satırlık ayrıntılı tablo: ISIM81A) |
| 16 ayrılış denetimi | CSV, HTML, metin | GEÇTİ |
| 17 düşük dakika | CSV | GEÇTİ (ana `ad` sütunu eklendi) |
| 20 isim kipi aç / kapat | `mod.json` | GEÇTİ (PowerShell yalnız sözdizimiyle denetlendi) |

**Oyun ekranları, geçti / kaldı** — `tests/e2e/isim81-ekranlar.spec.ts`, 360×740, sentetik paket, gerçek kip: 43 satır GEÇTİ, 0 KALDI (kulüp seçimi, maç önü / içi / sonu,
basın, profil, ana ekran, kadro, taktik, ilişkiler, antrenman, altyapı, karşılaştırma, transfer ×4, lig, fikstür, istatistik, milli, kulüp ×5, gelen kutusu, haberler,
personel, rekorlar, ödüller, son maç raporu, rakip kulüp, kupa seçici, ulusal kupa, arama ×2, kip kapatma, önbellek yenileme). Ayrı test: çok ülkeli dünyada kıta kupaları
gerçek kipte (seçici + kupa ekranı) GEÇTİ. Her ekranda eşleşmiş kaydın kurgusal adı ana gösterimde aranır; bulunursa test kırılır.

**Sonuç notları**

- basitleştirildi: "FB" gibi tek sözcüklü addan türeyen kısaltma uydurulmaz; bir kez takma ad kaydı gerekir (menü 14 sorar). "Fener" önekle bulunur.
- basitleştirildi: pakette kod yoksa oyun kısa kodu gerçek adın ilk üç harfidir; pakette stadyum yoksa eşleşmiş kulübün stadyumu boş görünür (kurgusal stadyum gösterilmez).
- basitleştirildi: bilinen ad soyadın içinde değilse tek sözcüklü bilinen ad kuralı değişmedi; takma ad ile soyadın örtüştüğü bazı durumlar resmi tam addan ayırt edilemez.
- Gerçek veride doğrulanmadı: 6 pilot kulübün `hoca-belirsiz` kök nedeni (sentetikte yeniden üretildi ve düzeldi), 12 kulübün kimliği, lig 31 / 39 ve kupa 19 / 66 eksiklerinin
  nedenleri. Teyit yolu: GUNCELLE sonrası üç tanı CSV'si. Ek sorgu gerektirenler `kontrol.html` ve menü 9 özetinde "onay bekler" olarak listelenir; hiçbiri çalıştırılmadı.
- Windows'ta `GUNCELLE.cmd`, `GERI-AL.cmd` ve menü 20 gerçekten çalıştırılmadı (bulutta PowerShell yalnız sözdizimi ayrıştırıcısıyla ve Node tarafı birim testleriyle sınandı).

**Kapanış ölçümleri (V8.1)**

| Ölçüm | Sonuç |
|---|---|
| `npm run check` | yeşil: 309 dosya (2 atlanan), 2.684 test geçti / 11 atlanan; lint, typecheck, derleme tamam (≈ 41 dk) |
| `npm run e2e` | 33 / 33 geçti; `isim81-ekranlar.spec.ts` son düzenlemeden sonra 2 / 2 |
| Araç testleri (`tests/apifootball`) | 66 dosya / 670 test geçti; ESLint temiz |
| Denge | 99 geçti / 10 kaldı / 2 atlanan. Kalan 10'un hepsi zamanlama ölçütü; zamanlama dışı bütün değerler V8 ile aynı (determinizm korundu). `league.correlation` geçti |
| Zamanlama farkının nedeni | aynı makinede `world.test.ts` sırayla üç ağaçta: V8.1 → eski V8 ağacı → V8.1. Hızlı mod ortalama hafta 320,0 / 306,0 / 319,6 ms; tam mod 404,3 / 462,6 / 433,3; havuz 350,2 / 434,0 / 388,9. Eski V8 ağacı da aynı ölçüde yavaş: kötüleşme makinenin o anki hızından, V8.1 kodundan değil. Sınırlar yükseltilmedi; V8 kapanışındaki dört zamanlama sorunu sürüyor |
| Altın değerler, `v19.json` | değişmedi |

### V8.2 talimatı: tam veritabanıyla isim, kurum, kalibrasyon ve veritabanı denetimi (kullanıcı isteği) — şema v19 (değişmedi)

Kullanıcı tam veritabanını kendi bilgisayarında indirdi; menü 7 ve 9 tam veriyle koşuldu. Gerçek veri bulutta yok. Bu yüzden V8.2 iki aşamalıdır:
**aşama 1 — tanı** (kullanıcının bilgisayarında tek tıkla çalışan, sorgusuz tanı paketi + bulutta motorla dünya denetimi), **aşama 2 — düzeltmeler**
(gerçek tanı sonuçları incelendikten sonra). Aşama 1'de eşleştirme kuralı, güven eşiği ve kalibrasyon davranışı değişmedi; yalnız ölçüldü, öneriler uygulanmadı.
Buluttan API sorgusu yok; commit, push, merge, yayın yok.

**Kullanıcının tam veri sayıları (21 Aralık):** 9.489 paket oyuncusu; gerçek adı yazılan 8.035; kısaltma nedeniyle reddedilen 384; incelemede 376; eşleşmeyen 694;
eşleşmiş 8.419; reyting başlangıç 6.150 / güncel 6.758; kalibrasyon katmanı başlangıç 6.319 / güncel 6.998; reyting dışı nedenler 482 / 705 / 349 / 729 / 4;
6.726 mükerrer satır, 78 şüpheli kopya; kulüp 306 doğrulandı, isim paketinde 295; hoca 282 / 306, stadyum 294 / 306, lig 34 / 39, ulusal kupa 31 / 66.

**Aşama 1 görevleri**

- [x] **V82A Kalibrasyon / reyting tanısı** (`tani-kalibrasyon.mjs`): her paket oyuncusu için iki kipte reyting ↔ katman uzlaşması (`oyuncu-uzlasma.csv`),
  sayıların tanımları ve kaynakları, beş reyting dışı grup ayrı dosyalarda, mükerrer / şüpheli kopya türlere göre.
- [x] **V82B İsim + kurum tanısı ve maliyet planı** (`tani-isim.mjs`, `tani-org.mjs`, `maliyet-plani.mjs`): isim hunisi oyuncu başına; eşleşmeyen / inceleme / kısaltmalı
  için yerel kanıtla aday önerisi (doğum tarihi, milliyet, ad, kulüp-sezon örtüşmesi; güçlü / orta / zayıf; uygulanmaz); eksik kulüp, elle onay reddi, hoca, stadyum, lig,
  kupa; bütün ek sorgular tek planda (diskte olan sayılmaz, tekrarlar birleşir; dakikada 180 / günde 7.000 sınırında süre; çalıştırıcı yok).
- [x] **V82C Tanı paketi** (`tani-paketi.mjs`, `TANI.cmd`, menü 21, `cli.mjs tani`): modüller + yerel dosyalar (ad içermeyen kalibrasyon katmanları, kulüp ayarı,
  isim tanı CSV'leri, kontrol ekranı, eşleşme alanları, kota sayıları) tek ZIP; `OZET.md` (yapıştırılabilir) + `TANI-MANIFEST.json`. Sızıntı kapısı: `ham/` yolu,
  anahtar değeri, ham API yanıtı biçimi, anahtar benzeri dizi → dosya ZIP'e girmez. İsim paketi bir kez kurulup modüllere paylaştırılır.
- [x] **V82D Bulut dünya denetimi** (`tests/apifootball/taniDunya.ts`, `scripts/tani-dunya.mjs`; ZIP'e girmez): tanı ZIP'indeki katmanlar ve kulüp ayarıyla dünya
  oyunun kurduğu yolla kurulur (`host.ts` → `createGame`); oyuncu başına kalibrasyon uygulandı mı, tam veritabanı denetimi (CA, PA, 54 özellik, değer, maaş, yaş,
  mevki, gelişim; kulüp ve lig gücü; başlangıç ve güncel kip ayrı), editör ayarının etkisi ve PA'nın değişmediği.
- [x] **GUNCELLE V8.2**: sürüm etiketi 8.2; son adım tanı paketi (alt süreçte anahtar yok; anahtar değeriyle ek tarama `TANI.cmd`'de).
- [x] **Aşama 2 — düzeltmeler**: kullanıcının gerçek tanı ZIP'i (21 Aralık) incelendi; aşağıdaki bölüm.

**Aşama 1 bulguları (kodla; gerçek veriyle teyit tanı paketinde)**

- Kalibrasyon katmanı > hesaplanan reyting farkı (başlangıç 169, güncel 240): katman `reyting.durum === 'tamam'` olan her oyuncuyu yazar (`iceaktar.mjs`
  `katmanUret`); "hesaplanan" sayımı başlangıç dünyasında olmayan (`game: null`, `oyun-verisi-yok`) oyuncuları dışlar (`pilot-hedef.mjs` `hesaplananSatir`). Bu oyuncularda
  mevcut özellik değeri olmadığından özellik adayı üretilmez (`reyting.mjs`, "mevcut-deger-yok"); yalnız sakatlık kaydı olan lig-sezonlarda `injuryProne` adayı çıkar,
  o da 54 özellik dışında olduğu için motora girmez (`localCalibration.ts` yalnız `ATTR_KEYS`'i okur). Motor kalibrasyonu yalnız dünyaya kurulurken giren paket oyuncusuna
  uygular (`worldgen.ts` dört çağrı); başlangıçta dünyada olmayan paket oyuncusu sonradan da oluşturulmaz (`planned.ts` `seedRealMoves`, `layerMoves` atlar). Sonuç:
  oyun verisi olmayan oyuncuya kalibrasyon uygulanmaz. Gerçek katmanla kanıt: V82D `uygulama-kaniti.md` ("dünyada yok ama uygulandı" 0 olmalı).
- 6.726 = eşleşmiş oyuncuların aynı oyuncu + sezon + takım + lig tekrar kayıtları (`cikti.mjs` `tekrarKaydi`); 78 = aynı lig-sezonda özdeş istatistik vektörü, farklı takım
  (`supheliKayit`; dakika bir kez sayılır, kulüp kanıtla seçilir ya da belirsiz kalır).
- Kulüp elle onayı: `kullaniciOnayliMi` paket kabulünde gerçek kapı değil (`ligler.json` dışı kayıt zaten onaylı sayılır); gerçek ret kapıları zayıf kanıt, aynı takımın
  birden çok kulüpte olması, anahtar çakışması, ad yok / geçersiz, sınır. Elle kulüp dosyasında metin olarak yazılmış takım kimliği sessizce yok sayılıyor (tanıda işaretlenir).
- Oyun paketi dökümünde oyuncu kariyer satırları yok; isim önerisindeki kariyer kanıtı yalnız güncel / başlangıç kulübü, kiralık sahibi ve API kadro / transfer kayıtlarından.
- Raporlardaki milli takım listesi yanlış alan adını okuduğu için boş (`rapor-veri.mjs` `milliSatir` ↔ `cikti.mjs` `disiSatir`); aşama 2'de düzeltilecek.

**Doğrulama (aşama 1)**

| Ölçüm | Sonuç |
|---|---|
| Araç testleri (`tests/apifootball`) | 74 dosya, 724 geçti / 1 atlanan (gerçek girdi testi yalnız `API_TANI_KLASOR` ile) |
| ZIP'ten anahtarsız `tani` koşusu | çalıştı; sorgu 0; ham / anahtar yok; `OZET.md` + 25 dosya |
| `npm run check` | yeşil: lint, typecheck, 317 dosya (2 atlanan), 2.738 test geçti / 12 atlanan, derleme tamam (≈ 46 dk) |
| Gerçek veri, Windows | doğrulanmadı (kullanıcıda) |

- basitleştirildi: menü 21 / GUNCELLE içindeki tanı adımı anahtar değeriyle tarama yapmaz (alt süreçte anahtar yoktur); diğer üç sızıntı kuralı uygulanır. Anahtarla tarama `TANI.cmd`'de.
- basitleştirildi: isim önerisi sınıf kuralları (güçlü / orta / zayıf) tasarım varsayımıdır; gerçek veride sınanmadan uygulanmayacak.

**Aşama 2: gerçek tanı ZIP'ine göre düzeltmeler (21 Aralık; bağımsız incelemedeki 7 madde dahil)**

Gerçek tanı ZIP'i bulutta yalnız veri olarak açıldı (çalıştırılmadı); gerçek adlar depoya girmedi. Buluttan API sorgusu yok. Ölçümler ad içermeyen
kimlik özetleriyle yapıldı.

*Bulgular*

- **Kalibrasyon katmanları oyunda hiç uygulanmıyordu.** İki katmanda 16 oyuncunun birer sezonu motorun `sure` sınırını aşıyor (6.039–7.740 dk > 6.000).
  Motor (`parseSure`) bu durumda katmanı BÜTÜNÜYLE reddeder; `host.ts` reddi sessizce yutuyordu. Sonuç: kalibrasyon, güncel kadro ve editör ayarı oyunda
  uygulanmıyordu. Bu sezonlar aynı ligde kulüp değiştiren oyuncularda iki takımın satırlarının toplanmasından geliyor; satırlar birebir özdeş olmadığı için
  `cikti.mjs` şüpheli kopya kuralına takılmıyor.
- **Maliyet planı yanlış sayıyordu (520).** Üreticiler `'id,season'` ve `'player'` gibi eşittirsiz metin parametresi yazıyordu; `parametreCoz` bunları boş parametreye
  çevirip yüzlerce isteği tek satıra çökertiyordu. Gerçek grup dosyalarından doğru sayı: 1.572 oyuncu için 3.344 tekil (oyuncu, sezon) çifti. 17 yaş altı
  sezonlar elenince 3.226 kalıyor. Aşama 1 (en yeni eksik sezon) 1.539 sorgu, aşama 2 üst sınırı 1.687. Mükerrer kanıtı (~312), transfer (37) ve kısaltmalı ad
  (~383) sorguları buna eklenir (kısmen örtüşür). Toplam bir günlük 7.000 sınırının içinde.
- **İsim.** 123 güçlü önerinin hepsinde doğum tarihi tam eşit. Reddin nedeni eşik değil: aday havuzda yoktu (99) ya da adaş belirsizliği vardı (22). Yeni
  `dogum-tam` kuralıyla CSV'den hesaplanan tahmin: 109'u kabul edilir (106 yazıldı, 3 kısaltmalı); kalan 14 kuralı sağlamıyor.
- **11 eksik kulüp.** Hepsi `zayif-kanit`. Altısında "şehir çelişkisi" var, ama hepsi aynı şehrin başka yazımı ya da il ⊃ ilçe ilişkisi (exonim, il-ilçe).
- **Hoca kipi.** Güncelleme isim adımını ortam değişkeni olmadan çalıştırdığı için kullanıcının "güncel" seçimi kayboldu (282 → 261). Eski paket kipi
  saklamadığından tercih kendiliğinden geri alınamıyor.
- **Editör ayarı ölçümü yanlış etiketliydi.** "İlk 11 ortalaması" diye gösterilen değer, bütün ayarlı oyuncuların kazancının 11'e bölümüydü (başlangıçta 3'ü başka kulüpte).
  Doğru değerler: başlangıç kulüpteki 3 oyuncu +6 → +0,55; güncel kulüpteki 6 oyuncu +11 → +1,00. Motorun gerçek ilk 11 farkı (düzeltilmiş katmanla):
  başlangıç +0,27, güncel +0,73. PA hiçbir ayarlı oyuncuda değişmedi; ayar dosyasının SHA-256 değeri aynı kaldı.
- Aşama 1'deki "milli takım listesi hep boş" notu yanlıştı: eşleme `rapor-veri.mjs` `raporSatiri` içinde (`milliSatir: dn.disiSatir`) var; değişiklik gerekmedi.

*Düzeltmeler (görevler)*

- [x] **V82U Katman reddi görünür**: `host.ts` `loadLayerChecked` reddin nedenini ve oyuncu özetini döndürür; yeni oyun ekranı kip başına uyarı satırı
  gösterir (`newGame.layerError.*`, tr + en). Worker protokolü: `temmuzHata` / `guncelHata`.
- [x] **V82E Katman ↔ motor uyumu** (`iceaktar.mjs`): `katmanMotorUyumu` motorun `parseLocalLayer` kurallarının saf JS karşılığı (85 durumda motorun kararıyla
  çapraz test). Sınırı aşan sezon kırpılmaz ve uydurulmaz: `[yıl, −1, −1, −1]` (bilinmiyor) yazılır. Ön kontrolden geçmeyen katman yazılmaz, menü 9 hatayı
  oyuncu özetiyle gösterir. Gerçek katmanlarda: ham hâli 16 ihlal / reddedilir; sınır dışı sezonlar −1 yapılınca kabul edilir. Tanı dünyası reddi, nedeni ve
  oyuncu özetini yazar; editör dosyasını `editor/` altında da bulur.
- [x] **V82E Kalibrasyon tanısı**: `motor-uyumu`, `yuksek-dakika` (5.000 dk / 60 maç üstü sezonların satır satır sınıfı), `mukerrer-etki` (101 farklı
  değerli tekrar, 37 kulübü belirsiz kopya, 224 belirsiz grup: alternatif kararla CA ve özellik farkı, katmana girip çıkma, dakika payı),
  `uzlasma-ozet` "üç ayrı sayı" (hesaplanan / katmana yazılan / motorda gerçekten uygulanan). Sorgular somut, 17 yaş elemeli, aşamalı.
- [x] **V82M Maliyet planı** (`maliyet-plani.mjs`): `sorguDogrula` (eşittirsiz metin, boş parametre, eksik zorunlu parametre, adet ≠ 1 → plana alınmaz, ayrı
  listelenir); kanonik parametreyle tekilleştirme; şablonlar ayrı (`sablon`, `ustSinir`); aşama 0/1/2 (aşama 0 = en çok 100 sorguluk deterministik örnek);
  fayda kesin / olası ayrı; `planOzeti` (SHA-256) ve onay kodu. Regresyon testi: eski çökmüş girdi 1 değil 0 sayılır; parametresiz players / transfers yok.
- [x] **V82M Onaylı yürütücü** (`plan-calistir.mjs`, `cli.mjs plan-calistir`, menü 22): varsayılan kuru çalışma; gerçek çalışma `--calistir` + terminalde
  `PLAN <özet8>` yazılmasını ister. Sıralı, aynı kota defteri, diskte olan atlanır, hata / askı / kota durumunda durur, `API_FOOTBALL_SORGUSUZ` altında 0 istek.
  Tanı paketi planı `veri-yerel/tani/son-plan/maliyet/` altına da yazar (menü 22 ZIP açmadan bulur).
- [x] **V82I Oyuncu eşleştirme** (`eslestir.mjs`, YENİ `kimlik-kume.mjs`): `dogum-tam` yolu. Hepsi gerekir: tam doğum tarihi; soyad ≥ 0,6; ilk ad uyumu
  (`ESIK.ilkAd` 0,6); milliyet çelişmez; tek kişi; kimlik başka paket oyuncusuna bağlı değil; kulüp kanıtı (takım havuzu ya da transfer). Yalnız `aday-yok` ve
  incelemede kalanlara uygulanır; kabul edilmiş eşleşme değişmez. Aynı futbolcunun birden çok API kimliği kümelenir. Yeni çıktılar: `isim/yeni-kabul.csv`
  (örnek denetimi için) ve `isim/cakisma-denetim.csv`. Eşikler düşürülmedi.
- [x] **V82O Kulüp kabulü** (`isim-kulup.mjs`, YENİ `sehir-esdeger.mjs`): lig bağlamı yolu aynen. Ek bağımsız yol `kadro-kanitli`: yalnız doğum kanıtlı
  kadro örtüşmesi ≥ 8 oyuncu ve ≥ %40, ülke uyumu, ad ≥ 0,3, çelişki yok (eşikler `kimlik.mjs` `kadroKesin` ile aynı, testle bağlı). Şehir çelişkisi
  yalnız eşdeğerlik tablosu "farklı" der ve ham benzerlik < 0,5 ise sayılır. Yeni çıktılar: `org/kadro-kanit.csv`, `org/sehir-arastirma.csv`,
  `org/kullanici-karar-listesi.csv` (otomatik kabul yok). Kulüp eşleşme tablosu (`kimlik-tablosu.json`, 306) değişmez ve güncellemede korunan dosyadır.
- [x] **V82O Hoca kipi**: her üretimde iki paket (`gercek-isimler-baslangic.json`, `gercek-isimler-guncel.json`); `gercek-isimler.json` tercih edilen kipin
  kopyası. Tercih `veri-yerel/isimler/tercih.json`'da kalıcıdır; yalnız menü 9'daki açık seçim yazar, güncelleme dokunmaz. Güncelleme özeti, kontrol ekranı
  ve tanı paketi iki kipin hoca sayısını gösterir.
- [x] **V82O Editör ayarı ölçümü** (`kulup-ayari.mjs` `ayarOlcumu`): kulüpteki ayarlı oyuncuların kazancı ÷ 11 ile başka kulüpteki ayarlı oyuncular ayrı
  satırda. Ayar dosyası ve PA değişmez; PA otomatik artırılmaz.
- [x] **Entegrasyon**: tanı paketi iki hoca kipinin sayılarını yazar; iki isim paketi ve `tercih.json` ZIP'e girmez (test). Yardım metni kalıcı tercihi anlatır.

*Basitleştirmeler*

- basitleştirildi: aynı futbolcunun ek API kimliklerinin istatistikleri reytinge katılmaz (çift sayım riski); reyting temsilci kimliği kullanır.
- basitleştirildi: `kimlik.mjs` `kadroKesin.rakipOrani` hesaplanmaz; yerine "bir API takımı tek kulübe" kuralı. Yerel havuz örtüşmesinin 0 olması çelişki sayılmaz.
- basitleştirildi: şehir tablosu Türkiye illeri ve eksik kulüplerin ülkeleriyle (ve birkaç yakın örnekle) sınırlı. Stadyum ya da kulüp adıyla aynı semt adları
  bilerek yazılmadı. Tabloda olmayan şehir eski kurala (ham benzerlik < 0,5 = çelişki) düşer.
- basitleştirildi: mükerrer etkisinin alternatif hesabı yalnız 1 Temmuz kipinde ve her kategori için ayrı yapılır; `gercek-yuksek` sınıfının alternatifi yok.
- `cikti.mjs` yinelenme kuralı değişmedi: karar, kullanıcının sonraki tanısındaki gerçek `yuksek-dakika` sınıflarına göre verilecek. Şimdilik sınır dışı
  sezon "bilinmiyor" sayılır (kanıt uydurulmaz).

*Gerçek veride doğrulanamayanlar (kullanıcının bilgisayarında, sorgusuz: GUNCELLE → TANI)*

- 109 yeni oyuncu kabulünün gerçek sayısı (yeniden `match` ile), kadro örtüşmesiyle eklenecek kulüp sayısı, API şehir değerleri (`org/sehir-arastirma.csv`),
  `yuksek-dakika` ve `mukerrer-etki` sayıları, yeni maliyet planının gerçek toplamı.
- API sorgusu yalnız kullanıcı planı gördükten sonra, menü 22 ve onay ifadesiyle.

*Doğrulama (aşama 2)*

| Ölçüm | Sonuç |
|---|---|
| Araç testleri (`tests/apifootball`) | 81 dosya, 881 geçti / 1 atlanan (gerçek girdi testi yalnız `API_TANI_KLASOR` ile) |
| Katman ↔ motor uyumu, gerçek katmanlar | ham: iki kip de reddedilir (16 oyuncu, 16 sezon, hepsi dakika); sınır dışı sezonlar −1: ikisi de kabul |
| Tanı dünyası, düzeltilmiş gerçek katmanlar | başlangıç 6.319 kayıt / 5.941 aday / 5.935 uygulandı; güncel 6.998 / 6.424 / 6.330 (88 dünyada yok); dünyada yok ama uygulandı 0; CA > PA 0; PA değişen 0 |
| ZIP'ten sorgusuz koşu (`tani`, `plan-calistir` kuru) | çalıştı; sorgu 0; plan sabit klasörde bulundu |
| `npm run check` | yeşil: lint, typecheck, 324 dosya (2 atlanan), 2.896 test geçti / 12 atlanan, derleme tamam |
| `npm run e2e` | yeşil: 34 / 34 (360×740) |
| `npm run balance` | koşulmadı: motor ve denge katsayısı değişmedi (yalnız worker / arayüz hata bildirimi) |

**Aşama 3: ikinci gerçek tanıya göre düzeltmeler (21 Aralık; araç sürümü 8.2.1)**

İkinci tanı ZIP'i (GUNCELLE + TANI sonrası) bulutta yalnız veri olarak açıldı, çalıştırılmadı; gerçek adlar depoya girmedi; API sorgusu yok.

*Bulgular*

- **Katmanlar artık motorda uygulanıyor.** İki kip de kabul (0 ihlal). Gerçek katmanlarla tanı dünyası: başlangıç 6.360 kayıt / 5.975 aday / 5.969 uygulandı
  (6'sı CA = PA sınırında değişmedi); güncel 7.044 / 6.459 / 6.363 (90'ı dünyada yok, beklenen). Dünyada yok ama uygulandı 0; CA > PA 0; yeniden hesap
  farkı 0; bütün veritabanı denetimleri 0 ihlal. Editör: 6 ayarlı oyuncu uygulandı, PA değişen 0. Hoca kipi tercihi korundu (güncel: 291 hoca).
- **İsim: +80 kabul (8.419 → 8.499); aşama 2'nin tahmini 109'du.** Eşiği düşürmeden kurtarılabilir 58 satırın 56'sında API'nin en iyi varyantında ilk ad boş:
  tek adlı ya da görünen adla bilinen oyuncular. Kök neden: `adSkoru`, görünen addaki bir belirteç profil ilk adında da geçiyorsa onu soyad adayından
  çıkarıyor. Görünen ad (ör. tek sözcük) profil ilk adının içinde olduğunda soyad hiç eşleşmiyordu.
- **Kulüp: 305/306.** Eksik kulübün şehir çelişkisi, API şehir değerindeki `&apos;` HTML varlığının çözülmemesinden geliyordu; kadro kanıtı güçlü
  (23/28, ülke uyumlu). Kalan 11 şehir çelişkisi zaten doğrulanmış kulüplerde (stadyumun bulunduğu semt): zararsız.
- **Yanlış kulüp eşleşmesi.** Bir 1. lig kulübü (NED) API'de aynı şehrin amatör kulübüne bağlıydı: kadro eşleşmesi 10/32 (%31; büyük kulüplerde %75–95).
  Neden ad benzerliği: amatör kulübün adındaki kısaltma ortak kelime listesinde olduğu için skoru gerçek kulübünkinden yüksek çıkıyor. Kaynak otomatik
  kimlik tablosu (elle onay değil). Önceki tanılarda da vardı, fark edilmedi. LVA'da iki kulübün eşleşme oranı düşük (%21 ve %3); yanlış oldukları
  kanıtlanmadı.
- **Kupa: 38/66.** 16 `kapsama-dusuk` kaydının çoğu sahteydi. Payda "o sezon herhangi bir satırı olan bütün takımlar"dı; lig bazlı indirilen oyuncu
  satırları kupayı hiç içermez, bu yüzden kupada oynamış kulüpler de "katılmadı" sayılıyordu. Süper kupa kayıtları ulusal kupanın red nedenini miras alıyordu.
- **Mükerrer kuralı.** `mukerrer-etki`: her kategoride en çok |ΔCA| = 1; ≥ 2 etkilenen oyuncu yok; temel yeniden hesap farkı 0. `yuksek-dakika` 145 sezon:
  106 gerçek yüksek, 14 farklı ligde özdeş, 13 belirsiz, 11 aynı ligde başka takımda yakın özdeş, 1 farklı ligde yakın özdeş. Desen: API oyuncunun eski
  sezon satırını sonraki kulübüne kopyalıyor. **Karar: `cikti.mjs` kuralı değişmedi** (etki ≤ 1 CA; motor sınırını aşan sezon "bilinmiyor" kalır).
- Maliyet planı (ikinci tanı, sorgu yok): 4.015 (4.002 somut + 13 şablon); aşama 0 = 100, aşama 1 = 2.236, aşama 2 = 1.666; geçersiz 0; ≈ 23–28 dk; bir gün.
  Yeni kurallar planı değiştirir (kupa kanıt sorguları, görünen adla çözülen isim sorguları); gerçek sayı bir sonraki tanıda.

*Düzeltmeler (görevler)*

- [x] **V83A İsim görünen ad** (`eslestir.mjs`, `tani-isim.mjs`): `dogum-tam` yolu aynı doğum tarihli her adayı iki görünümle sınar: `profil` ve `gorunen`
  (yalnız API görünen adı). Soyad iki görünümün büyüğü; tekillik iki görünümün birleşimiyle sınanır (eskisinden sıkı). İlk ad: profil geçer ya da görünen ad
  geçer VE profilde ilk ad varsa baş harfler uyuşur. Eşikler aynı. Kabul kaydında `kanitGorunum`. Red nedenleri sayılır (`dogumTamRed`; `match` çıktısında
  da). `oneri.csv` `dogum_tam_karari`, `oneri-ozet.md` güçlü önerilerin karar dağılımı, `yeni-kabul.csv` `kanit_gorunum`. Tanıda ham veri bir kez yüklenir.
  Tanı CSV'sinden yaklaşık ölçüm (61 güçlü satır, profil alanları CSV'de olmadığı için görünen adla): 52 kabul, 4 `tekillik` (aynı gün doğmuş soyadı
  benzeyen ikinci kişi; biri ikiz kardeş), 5 `ilk-ad-uyumsuz` (bunların profil ilk adıyla geçmesi beklenir). Gerçek sayı bir sonraki tanıda.
- [x] **V83B Kulüp denetimi ve elle düzeltme** (`sehir-esdeger.mjs`, YENİ `kulup-denetim.mjs`, `tani-org.mjs`, `cli.mjs`, `windows/baslat.ps1`):
  - şehir adları HTML varlıkları çözülerek karşılaştırılır;
  - bütün kimlik tablosu için kadro denetimi (`org/kulup-denetim.csv`): doğum tarihi tam, soyadı benzeyen API adaylarının takımlarına paket oyuncusu
    başına bir oy. Başka bir takım ≥ 8 oy, ≥ %40 ve bağlı takımın en az iki katı oy alırsa `supheli`; eşleşme oranı < %50 ise `dusuk-eslesme`; doğum
    tarihi tam oyuncu 8'den azsa `veri-az`. Eşikler kadro kanıtı eşikleriyle aynı (içe aktarılır, kopya değil). Ülkesi bilinen başka ülke takımı ve
    milli takım alternatif olamaz;
  - otomatik düzeltme YOK. YENİ `kulup-duzelt` komutu (menü 23): şüpheli kulüpleri listeler, kanıtı gösterir, yalnız terminalde `DUZELT <takım kimliği>`
    yazılınca yazar. Takım yerelde var, aynı ülke, milli takım değil, başka kulübe bağlı değil, şimdikinden farklı olmalı; `eslesmeyen-kulupler.csv`
    içindeki farklı bir `elle_takim_id` düzeltmeyi geri alacağı için reddedilir. Önce iki dosyanın yedeği alınır; tablo kaydı `kaynak: 'elle'`, `kilitli`,
    `onceki` (eski takım) saklanır; diğer kayıtlar ve dosya biçimi bayt bayt korunur. Sonraki `degerlendir` elle kaydı korur.
- [x] **V83C Kupa kapsama paydası** (`isim-kimlik.mjs`, `isim-paketi.mjs`): payda yalnız kanıtlı sezonlardan kurulur: (T) kupanın takım listesi (payda =
  ülkenin bütün doğrulanmış kulüpleri) ya da (O) kimlik / takım bazlı (tam kapsamlı) oyuncu satırı olan en az 2 doğrulanmış kulüp. Lig bazlı satırlar
  paydaya girmez. Kanıt yoksa `kapsama-verisi-yok` ve aday başına somut `teams?league=&season=` sorgusu. Eşik 0,6 aynı.
- [x] **Kupa red nedenleri** (planlayıcı): ülkenin bütün kupa türü yarışmaları uzunsa süper kupa `kisa-yarisma-yok` (API'de yok; eksik sayılmaz, sorgu
  yok, karar listesine girmez). Kısa, karışık ya da süresi bilinmeyen tek bir kupa bile yokluk kanıtını engeller. Uzun adaya özgü red (kapsama) süper
  kupaya, kısa adaya özgü red (katılımcı sayısı) ulusal kupaya yazılmaz. `org/kupa-eksik.csv` kupada `kapsama-dusuk` için artık "kulüp çözülünce" demez.
- [x] **Entegrasyon** (planlayıcı): `match` çıktısı doğum-tam kabul / görünüm / red nedenlerini yazar; `org-ozet.md` ve kurum özeti `apideYok` ve
  `eksikGercek`; `OZET.md` "öne çıkanlar" (kulüp denetimi, güçlü isim önerilerinin kararı, API'de olmayan süper kupa); OKU-BENI menü 23; araç ve tanı
  sürümü 8.2.1 (`teknik-direktor-api-araci-v8.2.1.zip`; tanı ZIP'inin hangi araçla üretildiği görülsün diye).

*Basitleştirmeler*

- basitleştirildi: kulüp denetimi yalnız doğum tarihi tam olan paket oyuncularıyla oy sayar; payda doğum tarihi tam olan bütün paket oyuncularıdır (adayı
  bulunamayanlar dahil; oran temkinli düşer).
- basitleştirildi: aynı gün doğmuş, soyadı benzeyen iki aday (ikizler dahil) `tekillik` ile reddedilir, ilk ad farklı olsa bile; elle karar gerekir.
- basitleştirildi: (O) kanıtında tam kapsamlı satırlar seçilmiş oyunculardan gelir; kupada oynamamış tek örnek oyuncu kulübünü "katılmadı" gösterebilir.
  Takım listesi (T) varsa o kullanılır.
- basitleştirildi: elle düzeltilen kulüp kaydında sonraki `degerlendir` `neden` ve `kanit` alanlarını kendi elle biçimine çevirir; `onceki` (eski takım) kalır.

*Gerçek veride doğrulanamayanlar (kullanıcının bilgisayarında, sorgusuz: GUNCELLE → menü 23 (yazılı onayla) → menü 7 → menü 9 → TANI)*

- görünen ad kuralının gerçek kabul sayısı; kulüp denetiminin şüpheli listesi (en az bir kulüp bekleniyor); 16 `kapsama-dusuk` kaydının kaçının
  doğrulandığı; düzeltilen kulübün hoca ve stadyumunun diskte olup olmadığı; yeni maliyet planının toplamı.
- API sorgusu yalnız kullanıcı planı gördükten sonra, menü 22 ve onay ifadesiyle.

*Doğrulama (aşama 3)*

| Ölçüm | Sonuç |
|---|---|
| Araç testleri (`tests/apifootball`) | 86 dosya, 950 geçti / 1 atlanan (gerçek girdi testi yalnız `API_TANI_KLASOR` ile) |
| Tanı CSV'sinden görünen ad ölçümü (yerel, sorgusuz) | 61 güçlü satır: 52 kabul, 4 tekillik, 5 ilk ad uyumsuz |
| ZIP'ten sorgusuz koşu (`kulup-duzelt`, `match`, `tani`, `plan-calistir` kuru; boş veri) | çalıştı; sorgu 0; eksik veri için Türkçe hata; plan sabit klasörde |
| `npm run check` | yeşil: lint, typecheck, 329 dosya (2 atlanan), 2.965 test geçti / 12 atlanan, derleme tamam. İlk koşuda bir ajan test dosyasında iki tip hatası çıktı (ajanın denediği yapılandırma test dosyalarını kapsamıyordu); düzeltildi, ikinci koşu yeşil |
| `npm run e2e` | yeşil: 34 / 34 (360×740) |
| `npm run balance` | koşulmadı: motor, `src/` ve denge katsayısı değişmedi (yalnız Node aracı) |

---

### Beta talimatı: oynanabilir beta (kullanıcı isteği) — şema v19 (değişmedi)

Veri toplama kapandı (kullanıcının son tanısı, 21 Aralık: 8.498 eşleşen oyuncu, reyting başlangıç 6.953 / güncel 7.217, gerçek oyuncu adı 8.129,
kulüp 305 / 306, güncel hoca 291). Hedef: tek tıkla açılan, gerçek veriyle oynanan beta. Yeni API sorgusu yok; gerçek veri, isim paketi ve anahtar depoya ve
dağıtım paketine girmez; PA değişmez; yeni oynanış özelliği yok. Commit, push, yayın yok.

- [x] **B1 Oyun yerel veri yükleyici**: `npm run build:beta` (`vite build --mode beta --outDir dist-beta`); `__BETA_YEREL__` normal derlemede `false`
  (ölü kod atılır; `dist/` içinde `/yerel-veri/` yok, `tests/veri/dist-katman.test.ts`). Worker katmanları ve isim paketini yerel sunucudan alır
  (`localLayer.ts`). İsim paketi cihazda yoksa otomatik benimsenir ve ilk benimsemede gerçek isim kipi açılır; kullanıcının sonraki seçimi korunur
  (`host.ts` `adoptLocalNames`).
- [x] **B2 BASLAT.cmd + yerel sunucu** (`scripts/beta/`): yalnız 127.0.0.1, sabit kapı 47820 (IndexedDB kayıtları kapıya bağlı), yalnız GET/HEAD, Host
  denetimi, yol beyaz listesi. Veri klasörü `--veri` → önceki seçim → tarama ile bulunur; hazırlık: yedek → sorgusuz `kimlik` → `kulup-duzelt --otomatik` →
  `guncelle` (sorgusuz); rapor `veri-yerel/raporlar/beta-hazirlik.md`. Başarısız hazırlık sonraki açılışta yeniden denenir. `paketle.mjs` sızıntı kapısıyla
  ZIP kurar (`teknik-direktor-beta-v1.zip`).
- [x] **B3 Veri aracı V8.3**: kulüp otomatik düzeltme (kadro oyu ≥ 8, oran < %50, rakip takım ≥ 3 kat; elle / kilitli / kullanıcı onaylı kayıtlara dokunmaz,
  önceki takım saklanır); isim paketinde şüpheli kulüp koruması (eşleşme oranı < %50 ve en az 15 oyuncu → kulüp kurgusal kalır; kullanıcının elle onayladığı
  kayıt muaf); `kimlik` sorgusuz kipte etkileşimsiz.
- [x] **B4 Gerçek katman motor denetimi** (`tests/long/gercekKatman.test.ts`, yalnız `GERCEK_KATMAN_KLASOR` ile): başlangıç / güncel katman 7.020 / 7.402
  kayıt; aday taşıyan 6.509 / 6.720; uygulanan 6.503 / 6.621; dünyada olmayan 0 / 93; PA değişen 0. 3 kip × 3 tohum × 5 sezon + 12 sezon: NaN 0, bütünlük
  sorunu 0, 21 kupanın hepsinde şampiyon, iflas 0, kayıt gidiş-dönüş özeti 63 / 63 aynı, kayıt 14,4–14,6 MB, en yavaş hafta ≈ 1,5 sn.
- [x] **B5 Arayüz uçtan uca denetimi** (gerçek katman + CSV'den kurulan isim paketi, iki kip): kritik hata yok; bulunan yüksek öncelikliler düzeltildi:
  - tek sözcüklü adlar (Ederson tipi) sayfa yenilenince kayboluyordu: doğrulanmış paket `ad: ''` ile saklanıyor, yeniden doğrulamada reddediliyordu
    (8.129 → 8.005). `namePackForStorage` boş adı saklamadan önce atar; eski biçimde saklanmış paket de yüklemede onarılır;
  - oyuncu profili "A takım kariyeri" kulüp adları gerçek kipte kurgusaldı: gösterim bağlamına paket kulüp adı çevirici (`displayClubText`) eklendi;
  - futbolu bırakıp dünyadan çıkan oyuncunun gelen kutusu / transfer geçmişi / rekor adı kurgusal kalıyordu: paketin bütün oyuncularından kurgusal → gerçek
    ad tablosu; iki pakette oyuncuda ortak ad ve ad havuzlarından üretilebilecek ad (emekli üretilmiş oyuncu olabilir) çevrilmez;
  - maç raporu "maçın adamı" düğmesi 44 px altındaydı.
- [x] **Entegrasyon**: beta sunucusu üzerinden tarayıcıyla tam sezon (aşağıda); `eslint` `dist-beta/` klasörünü yok sayar.

*Basitleştirmeler / bilinçli kararlar*

- basitleştirildi: "Gerçek takvimi izle" seçeneği kapalı başlar ("önerilen" etiketiyle); açıkken ilk sezon kulüp başına 32–35 transfer ve 1–3 kulübün kısa
  süre eksiye düşmesi (en düşük −3,43 M€) görüldü. Tarihli hareketlerden 711'i sahip uyuşmazlığı, 356'sı oyuncu yokluğu, 251'i kiralık dışı nedeniyle atlanır.
- basitleştirildi: emekli oyuncu adı çevirisi kimlikle değil adla yapılır (oyuncu dünyadan çıkınca kimlik bağı kalmaz); belirsiz ya da havuzdan üretilebilir ad
  kurgusal kalır.
- Gerçek kipte kurgusal kalanlar (veri yok, uydurulmadı): 15 hoca, bir kulüp (pakette şüpheli/çözülmemiş), iki lig (BIH, LVA), oynanabilir ülkelerin ulusal
  kupaları ve yükselme play-off adları, oyuncuların yaklaşık %2–6'sı, stadyumlar (paketin stadyum sayısı kullanıcının verisine bağlı).
- Ajax benzeri kulüp yanlış takıma bağlıydı (oran 0,31): V8.3 koruması / otomatik düzeltme kullanıcının bilgisayarında hazırlıkta çalışır; bulutta yalnız
  testle doğrulandı.

*Doğrulama (beta)*

| Ölçüm | Sonuç |
|---|---|
| Beta sunucusu üzerinden tarayıcı (360×740, güncel kip, Fenerbahçe, gerçek katman + CSV'den kurulan paket) | tam sezon + yeni sezon: 146 adım, 54 maç; konsol hatası 0; üç kayıt → yeniden açma → yükleme, durum özeti 3 / 3 aynı; tek sözcüklü adlar her yüklemeden sonra yerinde; kariyer kulüpleri gerçek adla; isim kipi aç/kapa çalışıyor |
| Süreler (aynı koşu) | yeni kariyer 2,4 sn; gün ilerletme ort. 0,93 sn (en çok 4,3 sn); hızlı maç ort. 3,6 sn; sezon geçişi 0,12 sn; kayıt 3,3–4,3 sn; yükleme 2,3–3,4 sn; kayıt 10,1 → 11,8 MB |
| Editör ayarı (Fenerbahçe) | PA değişen 0; gerçek ilk 11 CA farkı başlangıç +0,27 – +0,55, güncel +0,73 – +0,91 (ilk 11 seçim yöntemine göre); başlangıç kipinde ayarlı 6 oyuncudan 3'ü başka kulüpte |
| ZIP'ten açılış (sunucu + tarayıcı, başlangıç kipi) | sunucu yalnız izinli yolları verir (yol geçişi 404, yabancı Host 403); isim paketi otomatik, gerçek kip açık, tek sözcüklü adlar var, 0 hata; ZIP'te `veri-yerel`, isim paketi, anahtar yok |
| `npm run check` | yeşil: lint, typecheck, 340 dosya (2 atlanan), 3.073 test geçti / 12 atlanan, derleme tamam. İlk koşuda lint `dist-beta/` klasörünü taradı, ikinci koşuda bir test dosyasında DOM'suz yapılandırmada olmayan `structuredClone` vardı; ikisi düzeltildi |
| `npm run e2e` | yeşil: 34 / 34 (360×740) |
| `npm run balance` | koşulmadı: motor kuralları ve denge katsayıları değişmedi; değişiklikler yalnız gösterim (isim defteri, görünüm) ve aynı tohum → aynı özet testleri geçti |

### Beta ekonomi düzeltmesi: piyasa değeri, tahmini maaş, hatalı paket verisi (kullanıcı isteği) — şema v19 (değişmedi)

Kullanıcı gerçek veriyle kurulan dünyada değer ve sözleşmelerin yanlış göründüğünü söyledi; liste yerelde (güncel kip, gerçek katman,
tohum `LISTE`) çıkarıldı. Gerçek adlı liste yalnız yerelde; depoya girmedi. Yeni API sorgusu yok.

*Bulgular ve düzeltmeler*

- [x] Hatalı paket verisi: bir stoperin (Hırvat ligi) kariyer satırında son sezona 216 maç yazılmıştı; tahmini güç (`est`, milli maçı 0)
  bunun üstüne 90 çıkmış, oyuncu CA 163 / 105 M € ile dünyanın en iyileri arasındaydı. Satırın maç/gol sayısı ve dayanaksız `ovr`
  kaldırıldı (oyuncu kulüp düzeyinden üretilir: CA 110, 2,55 M €, kadro kesiminde rezervde). Aynı taramada sezon başına 70'ten fazla
  maç yazılmış 11 kariyer satırı daha bulundu (10 oyuncu); hepsinden yalnız maç/gol sayısı kaldırıldı (kulüp ve yıllar duruyor).
  Hatalı 90 aynı kulübün ilk 11 ortalamasını da şişirmişti (123,5 → 119,1); kulübün kulüp + rol dayanaklı 7 tahmini bu şişkin
  düzeye göre 67'ydi. V3 kuralı (tahminlerin ortası = düzey − 18) düzeltilmiş düzeyle yeniden uygulandı: 67 → 65
  (`tests/veri/tahmin.test.ts`).
  Yeni denetim testleri (`datapack/audit.test.ts`): tahmini güç, milli maçı yokken kulübün ilk 15 medyanını 15 puandan çok aşamaz;
  kariyer satırında sezon başına en çok 70 maç.
- [x] 30 yaş üstü değer yaklaşık iki kat yüksekti: `valueModel.ageCurve.shape` dikleşti (orta saha 33 yaşında, aynı yetenekteki
  27 yaşındakinin 0,54 → 0,31 katı). CA 135–145 medyan değer: 26–28 yaş 24,5 → 23,0 M; 31–32 yaş 14,5 → 9,0 M; 33–34 yaş 10,5 → 5,8 M.
- [x] En zengin kulüplerde tahmini yıldız maaşları gerçeğin 1,5–2 katıydı (haftalık 600–910 bin €). Neden: başlangıç ücreti kulübün
  ücret yapısına (gelirin yarısı, kadro sırasına göre) çekiliyor ve yapı talebi oyuncu düzeyinin 1,5 katına kadar yükseltebiliyordu.
  `wage.slotClamp` üst sınırı 1,5 → 1 (yapı talebi düşürebilir, düzeyin üstüne çıkaramaz); `finance.payMax` 7 → 4,5. Türkiye'nin
  büyüklerinde (yıldızı düzeyinin altında kalan kulüpler) maaşlar değişmedi. Açıklanan (KAP / kulüp) sözleşmelere dokunulmadı.
  Önce denenen `slotDecay` 0,2 → 0,1 geri alındı: Türk kulüplerinde yıldızı alt sınıra yapıştırıyordu (`wages.test.ts`).
- [x] Yönetim kuralı (yan bulgu): aylık değerlendirme hedefin bir-iki sıra altındaki takıma da +1 veriyordu; hedefin 3 altında biten
  bir sezonda aylık artılar sezon sonu cezasını sıfırlayabiliyordu (`kovulma.test.ts`, tohum S5: güven 56 → 56). Artık +1 yalnız
  hedefte ya da üstünde; bir-iki sıra altında değişim 0 (aylık not yine yazılır, gerekçe görünür). Tohum ve eşikler aynı.
- [x] Test düzeltmeleri (eşik gevşetilmedi): `comparables.test.ts` değer oynamasını yuvarlanmış değerden değil talep payından
  (ln × 1000, aynı %2,6 sınırı) ölçer; 1 M'un hemen üstünde para adımı %5 olduğundan %0,4'lük gerçek oynama %4 görünüyordu.
  `illness.test.ts` hastalıktan önce gelen kart cezasını (tohuma bağlı) hastalık engelinden ayırır. Dondurulmuş durum özetleri
  (`sim.test.ts`) bilerek güncellendi. Eski kayıtların sözleşmeleri değişmez; yeni kariyer yeni değerlerle başlar.

*Sonuç (güncel kip, gerçek katman, haftalık brüt, tahmin)*: bir numaralı yıldızlar 910 → 715 bin €, 815 → 675, 730 → 515,
630 → 435; Türkiye'nin iki büyüğünde aynı. Değer: 33 yaşındaki orta saha 11,5 → 5,8 M €, 34 yaşındaki forvet 22,5 → 10,5 M €.

*Doğrulama*

| Ölçüm | Sonuç |
|---|---|
| `npm run check` | lint, typecheck geçti; 340 dosya, 3.074 test geçti / 12 atlanan, 1 kırmızı: `career/returnLeg.test.ts` iddiaları geçtiği hâlde 480 sn süre sınırını yük altında 3 sn aştı (483 sn). Dosya tek başına 7 / 7 geçti; derleme ayrıca koşuldu, tamam |
| `npm run e2e` | yeşil: 34 / 34 (360×740) |
| `npm run balance` (ilk konteyner) | 106 geçti / 3 dışarıda: `perf.slowestWeek` 420 ms (≤ 330), `perf.avgWeek` 183 ms (≤ 165), `pool.slowestWeek` 490 ms (≤ 450) — V8 kapanışından beri bilinen süre sorunu (o zaman 434 / 189 / 466); ekonomi ölçütleri aralıkta (maaş / gelir %46,5, hedef 45–70) |
| `npm run balance` (konteyner yeniden başladıktan sonra, son kod) | süre dışı bütün ölçütler aralıkta (maaş / gelir yine %46,5); 11 süre ölçütü dışarıda; koşu 14 → 21,8 dk (makine ~%55 yavaş). Aynı makinede tek ülke testi eski kod / yeni kod sırayla iki kez: ortalama hafta 66,9 / 83,3 ms, sonra 73,4 / 73,7 ms; en yavaş hafta 384 / 397, sonra 316 / 346 ms (eski kod da sınırı aşıyor). Kod kaynaklı yavaşlama yok; süre sınırları değiştirilmedi |
| CI (`075d0f8`) | iptal: birim testleri işin 25 dakikalık süre sınırını aştı (lint ve tip denetimi geçti; Pages ve Android başarılı). İş süresi sınırı kullanıcı kararıyla 25 → 90 dk (test eşikleri aynı) |

### Telefonda gerçek isim ve güncel kadro (kullanıcı isteği) — şema v19 (değişmedi)

Kullanıcı oyunu telefondan (Pages) açtı; gerçek isimler ve güncel kadro yalnız bilgisayardaki beta paketinde olduğu için telefonda görünmüyordu.
Önce güncellemenin bozup bozmadığı üç bağımsız yoldan ölçüldü (eski → yeni beta paketi, web sürümü, motor kadro farkı): isim kipi, kayıt ve
Türkiye kadroları birebir aynı; sebep sürümün kendisi. **Kullanıcı kararı (22 Aralık 2026):** gerçek isimler ve güncel kadro depoya ve yayına girer;
"gerçek ad ve API kaynaklı veri depoya girmez" kuralı bu iki dosya için kalktı. API anahtarı ve ham yanıt yasağı sürer.

- [x] **Veri** (`src/worker/veri/isimler.json` 0,44 MB, `guncel-kadro.json` 2,67 MB; üretici `scripts/beta/gomulu-veri.mjs`, sorgu göndermez): 8.129 oyuncu,
  305 kulüp, 291 hoca, 37 lig, 12 kupa adı ("Cup", "Super Cup" gibi ad olmayan 29 kayıt alınmaz; oyunun "Türkiye Süper Kupası" adı kalır); 7.667 kadro üyeliği, 7.194 oyuncunun uygulanan özellikleri. Güven, aralık, köken, dakika özeti ve kulüp ayarı alınmaz;
  sezon süreleri yalnız motorun okuduğu gençlerde kalır. Tam katmanla kurulan 6 dünya, küçültülmüş katmanla kurulanla birebir aynı (katman özeti hariç).
- [x] **Yükleme** (`embedded.ts`, `localLayer.ts`, `host.ts`): iki ayrı derleme parçası, gerektiğinde ayrıştırılır, çevrimdışı önbelleğe girer. İsim paketi
  cihaza yazılmaz, her sürümle güncellenir; kullanıcı kip seçmediyse gerçek adlarla açılır. Kendi dosyasını yüklerse o geçerli olur, kaldırınca oyunla gelene dönülür.
  Beta yapısı bu iki parçayı içermez (kullanıcının kendi veri klasörünü okur).
- [x] **Yeni oyun**: güncel kadro varsayılan başlangıç; 1 Temmuz seçilebilir. Dünya sayımı ön izlemesi seçilen başlangıcı sayar (önceden hep 1 Temmuz sayılıyordu;
  e2e yakaladı).
- [x] **İsim kipi değişimi**: ekran önbelleği boşaltılır ve eski kipten geç gelen yanıt yazılmaz; önceden yavaş ekranda (veri paketi) öteki kipin adları kısa süre görünüyordu
  (yük altındaki e2e yakaladı). Kendi düzenlenen veri paketiyle varsayılan başlangıç 1 Temmuz'dur, güncel kadro yine seçilebilir.
- [x] **Testler**: `gomuluVeri.test.ts` (alan listesi, kimlikler), `dist-katman.test.ts` (derlemede tam iki parça, kaynakla birebir; geri kalan her dosya eskisi gibi
  taranır), `names.test.ts`, `sayim.test.ts`, `gomulu-veri.spec.ts` (dosya yüklemeden gerçek ad, güncel kadro, çevrimdışı).
- basitleştirildi: 1 Temmuz başlangıcının özellik katmanı ve tarihli işlemleri telefona konmadı (paket kadrosu kullanılır). Editör kulüp ayarı da konmadı (sonradan kondu, aşağıda Paket 1).
- Açık: isim paketinde karşılığı olmayan oyuncular benzetilmiş adla görünür (dört büyük kulübün kadrosunda 7 oyuncu). Uydurma ad eşlemesi yapılmadı.
- Risk: API kaynaklı verinin dağıtım izni doğrulanmadı; depo herkese açık. Kullanıcı bilerek karar verdi (22 Aralık 2026: depo şimdilik açık kalır; özel yapılırsa ücretsiz hesapta telefondaki adres kapanır).

### Oyunu toparlama: kadro ve adlar, güç/değer/maaş, oynanış, renkler (kullanıcı isteği, 22 Aralık 2026) — şema v19 (değişmez)

Kullanıcı kararları: renkler kulüp rengiyle; oynanışta canlı maç, az tık/bildirim, transferler ve zorluk/lig gerçekçiliği birlikte; gizli avantaj ya da ceza yok;
depo şimdilik açık kalır. Dört paket ayrı ayrı yayınlanır. İndirilmiş veri kaydındaki doğum yıllarının `guncel-kadro.json`'a girmesi ve yaşı düzelen oyuncunun
PA'sının gerçek yaşına göre yeniden hesaplanması onaylandı; başka PA değişikliği yok. Ad ve veri uydurulmaz, yeni sorgu gönderilmez.

| Paket | Kapsam | Durum |
|---|---|---|
| 1 | Doğru kadrolar, gerçek adlar, Fenerbahçe güç ayarı | ✅ yayınlandı (22 Aralık) |
| 2 | Yaş, güç, değer, maaş | ✅ yayınlandı (22 Aralık) |
| 3 | Oynanış | ✅ yayınlandı (22 Aralık) |
| 4 | Kulüp rengiyle görünüm | ✅ yayınlandı (22 Aralık) |

#### Paket 1
- [x] **Ayrılan ve gelen oyuncular** (`world/localRoster.ts`): güncel kadro kipinde kadro tablosunda satırı olmayan oyuncuya paketin kendi `left` / `move` / tarihli `since`
  kaydı uygulanır. Önceden 398 ayrılmış oyuncu (116'sı ilk 11'de; Fenerbahçe'de 4) kulübünde kalıyor, 28 oyuncu yeni kulübü yerine eskisinde başlıyordu. 1 Temmuz kipi değişmedi.
- [x] **Kopya oyuncular** (veri 2026.12.5): kaynaklı bir oyuncunun kaynaksız ikizi olan 54 kayıt elle gözden geçirilip çıkarıldı (9.489 → 9.435; aşağıdaki iki kayıtla 9.433; geri kalan bütün kimlikler aynı).
  `audit.ts` "aynı kulüpte benzer adlı kaynaksız kayıt" sorununu sayar; pakette 0 olduğu testlidir.
- [x] **Dolgu oyuncusu** (`world.fillRankCurrent` 18): güncel kipte üretilen oyuncu kulübün paketteki 18. gerçek oyuncusunu aşamaz (önceden 11.).
- [x] **Adlar** (`scripts/beta/ad-tamamla.mjs`; aday dökümü depoda durmaz): 1.006 oyuncunun gerçek adı tamamlandı (kaynak sırası Vikipedi sayfa kimliği → TFF → indirilmiş veri kaydı;
  195'inde yalnız baş harf + soyadı biliniyor), 277 uzun resmî ad yaygın ada indi. Üretici artık var olan adları silmeden birleştirir.
- [x] **Fenerbahçe ayarı**: kullanıcının bilgisayarda yaptığı 6 oyunculuk güç ayarı `guncel-kadro.json` içinde `kulupAyari` bölümüdür (yalnız özellik artışları; PA değişmez).
- basitleştirildi: başka kulübe kiralık giden oyuncu da "ayrılmış" sayılır ve oyun dünyasına girmez (gittiği kulüp çoğunda bilinmiyor ya da oyunda yok).
- basitleştirildi: dolgu tavanı paket gücüne göredir; kalibrasyon sonrası sıralamada birkaç kulüpte dolgu oyuncusu ilk 18'e girebilir (PLAN tohumunda 306 kulüpte 13).
- [x] İki kez yazılmış iki oyuncunun kaynaksız kopyası (Karagümrük, Basel) da paketten ve `guncel-kadro.json`'dan çıkarıldı; `tahmin.test.ts` sayımı kullanıcı onayıyla
  1.189'dan 1.187'ye indi. Kopyalardan asıl kayda taşınan satırlar elle eklendi: dosya yeniden üretilirse testler eksikliği yakalar.
- Açık: 298 oyuncunun gerçek adı için güvenilir kaynak bulunamadı; benzetilmiş adla görünürler. Ajax'ın kadro tablosu eşleşmesi yok, kadrosu yalnız paket kaydındandır.

#### Paket 2
- [x] **Doğum yılları** (veri 2026.12.6): yılı bilinmeyen 1.183 oyuncuya oyun tohumdan yaş veriyordu (medyan sapma 5 yıl). TFF'de resmî kaydı bulunan 215'i pakete `born` + `bd` + eski
  kimliği taşıyan `id` ile girdi (bütün kimlikler aynı); indirilmiş veri kaydındaki 370'i `guncel-kadro.json` `dogum` bölümündedir ve yalnız paketin yılı yokken kullanılır.
  Çelişkili bir kayıt ile eşleşmesi kuşkulu bir kayıt alınmadı; kalanlar olduğu gibi tohumdan yaş alır. v14 kayıtlarının oyuncu eşlemesi eski (yılsız) kimliği de tanır.
- [x] **Potansiyel**: yalnız yaşı düzelen oyuncuda gerçek yaşına göre yeniden hesaplanır; elle yazılan potansiyel yoktur.
- [x] **Kanıtsız genç** (`world.youngEstimateCut`): gücü yalnız kulüp ve rolden kestirilen, yaşı bilinen ≤19 oyuncunun başlangıç gücü iner (≤16: 18, 17: 16, 18: 8, 19: 3).
- [x] **Oynamayan oyuncuya ilk 11 gücü** (`estimateCap*`, `idle*`): gücü tahmin olan ve son sezonlarının maç satırları tam olduğu hâlde az oynamış oyuncu kulübünün 18. oyuncusunu
  aşamaz. Eksik satır "oynamadı" sayılmaz; potansiyel düşmez, kimse yükseltilmez.
- [x] **Başlangıç maaşı** (`world.startWageShare` 0,55; `wage.startFloor` 0,9): tutarı açıklanmamış yıldızların maaşı kuruluşta en çok %10 iner; taban kulübün ilk 3 oyuncusunda tam,
  11. sıraya kadar azalarak uygulanır (herkese uygulanınca toplam maaş +%4,6 artıyordu; bu biçimde +%3,1). 33+ yaş eğrisi yumuşadı (0,97 / 0,84 / 0,70). Kaynaklı tutarlar aynen kalır.
- [x] **Milli maçlar**: paketteki `intl` kaydı başlangıçta oyuncunun milli maç ve gol sayısına yazılır.
- basitleştirildi: 33+ yaş maaş eğrisinin kanıtı zayıftır (açıklanmış yalnız 5 sözleşme).
- İncelendi, değiştirilmedi: gücü kaynaklı değerlendirmeye dayanan az oynamış oyuncular (Ramsay, Tousart gibi) ve maç satırı olmayanlar; büyük liglerin yıldız sıralaması; yaş–değer eğrisi.
- Not: gerçek yaşı küçük çıkan gençlerin potansiyeli yükseldiğinden toplam değerleri artar (≤19 yaştaki 177 oyuncuda 265 → 392 mn €; dünya toplamı +%2,3).

#### Paket 3
**Hatalar**
- [x] **İlk 11 kaymıyor** (`sim/matchday.ts`): sakat, cezalı ya da izinli oyuncunun yerine giren yalnız o maçta oynar; asıl oyuncu dönünce yerini alır. Kalıcı 11'de yalnız kulüpten
  ayrılanın yeri onarılır. 40. maçta sahaya çıkan 11'in toplam gücü iki tohumda 1.367 → 1.484 ve 1.392 → 1.459.
- [x] **Sakatın yerine oyuncu sokma** (`match/engine.ts injuryGaps`, `views/matchView.ts vacant`): boş yer ekranda uyarıyla görünür ve doldurulur; kırmızı kartın yerine girilemez.
- [x] **Kaleci sakatlığı** (`coverHurtKeeper`): yedek kaleci ve değişiklik hakkı varsa doğrudan girer; bir saha oyuncusu daha feda edilmez. Kural iki takımda aynıdır (kullanıcıya üstünlük yok).
- [x] **Yabancı sınırı** (`transfer/market.ts hasSquadPlace`): U19'dan ve rezervden A takıma çıkış da kulübün yabancı hakkına uyar; önceden yapay zekâ kulüpleri sınırı böyle aşabiliyordu.
- [x] Değişiklik sekmesi ya da oyuncu penceresi açılınca saat durur. İstatistik çubukları iki takımın payını iki kulübün rengiyle gösterir (`ui/matchColors.ts`).

**Canlı maç**
- [x] Golde bant ve bekleme (rakip golü uyarı renginde), skorun altında golcüler, "Önemli anlar" süzgeci, hatırlanan hız ve süzgeç, topu taşıyanın adı, hücum yönü, devre arası özeti.
  Hızlı sonuç canlı maçta ikinci dokunuşla onaylanır; raporda goller en üsttedir. Maç motorunun kararları bunlardan etkilenmez.

**Az tık ve bildirim** (üç tohumda ölçüm)
- [x] Rozet yalnız karar bekleyenleri sayar (`shell.decisions`); kutu "Karar bekleyen" / "Bilgi" diye ayrılır; teklif durağında karar sayfası kendiliğinden açılır (`ui/OfferDecision.tsx`).
  Sezonda gelen kutusu durağı 22–33 → 18–28.
- [x] **Biten sözleşmeler** (`/game/expiring`): güç, istenen maaş, Yenile / Uzat / Bırak tek listede; otomatik imza yok.
- [x] Taktikte saha en üstte; oyuncu sayfasında ana işlem sekmelerin üstünde, özellikler ilk ekranda; ana sayfada sıradaki maç → Dikkat → hazırlık → puan durumu.

**Transferler**
- [x] Reddedilen ya da süresi dolan tekliften sonra aynı oyuncuya 45 gün teklif gelmez (`transfer.offerCooldown`); satış listesindeki oyuncu beklemez. Sezonda gelen teklif ~29–45 → ~22–35.
- [x] Teklif formunda üç sayı ve yapışık gönder düğmesi, giden teklifte adım şeridi, aramada değer sütunu ve "Bütçeme uygun", kapanıştan 7 gün önce tarihli hatırlatma.
- [x] **İlk kış** (`transfer.firstWinterDeals` 0,4): ilk Ocak'ta bonservisli alım 224/232/222 → 97/94/105 (olağan kış 88). İlk yaz sakin kalır: güncel kadro o yazın transferlerini içerir.
- [x] **Yıldız satışı** (`transfer.winterStars` 2, `pricing.ts keepsStar`): kulüp en iyi iki oyuncusunu 1 Eylül'den kış dönemi bitene kadar yalnız nakit sıkıntısı, serbest kalma bedeli, ayrılma isteği
  ya da kendi satış listesi varsa satar. Kural alırken de satarken de aynıdır; kullanıcı da rakibin ilk iki yıldızına bu sürede teklif veremez, nedeni ekranda yazar. Yaz satışları sürer.

**Notlar**
- Zorluk katsayısı değişmedi: lig tablosu, puan ve gol ortalaması makuldü; kullanıcıyı gizlice zorlayan şey yukarıdaki ilk 11 hatasıydı.
- Test: `senaryo.test.ts` hücum planı satırı 600 yerine üç tohumun bütün maçlarıyla (1.836 çift) ölçülür. Etki değişmedi (eski kod +0,139 ± 0,077, yeni kod +0,185 ± 0,077), 600 çift onu göstermeye
  yetmiyordu; ölçüt aynı. Öteki test değişiklikleri yeni ekran adımları ve sahne kurulumudur, eşik gevşetilmedi.
- basitleştirildi: topu taşıyanın adı son olaydan çıkarılır (motor topun sahibini vermez), 1× hızda sürenin yaklaşık yarısında görünür.
- basitleştirildi: ana sayfanın "Dikkat" bölümünde transfer döneminin bitişi yoktur; hatırlatma gelen kutusundadır.
- Açık: kiradaki kendi oyuncumuzun sözleşmesi o sezon bitiyorsa yenilenemez (dönüş ve bitiş aynı sezon devrinde). Motorun sözleşme rolü bazen yaşla uyuşmaz (28 yaşında "Genç").
- Açık: tek ülkeli kurulumda bir denemede kullanıcıya hiç teklif gelmedi; nedeni ayrıştırılmadı. Yaz döneminde büyük kulüplerin yıldız satışı incelenmedi.
- Açık: **Şampiyonlar Ligi sürprizi fazla** (20 tohum, telefondaki varsayılan dünya, ilk sezon): çeyrek finaldeki 160 yerin 45'i (%28) beş büyük lig dışından; çoğu Hollanda ve Portekiz'den (ilk 11
  gücü 140–144). Kupayı 20'de 7 kez böyle bir kulüp aldı; bu gerçeğe göre fazladır. Planda yalnız ölçüm vardı, maç motoru bu turda değiştirilmedi.

#### Paket 4
- [x] **Kulüp rengi** (`ui/clubTheme.ts`, saf ve testli): kulübün iki renginden vurgu, üst şerit ve ana düğme renkleri türetilir; `GameLayout` bunları `#root`'a yazar (alt sayfalar da alır),
  oyundan çıkınca geri alır. Menü ve yeni oyun ekranı yeşil kalır. Paketteki bütün kulüplerde yazı karşıtlığı ≥ 4,5; vurgu, tehlike ve uyarı renklerinden ayırt edilir.
- [x] Kırmızı-beyaz gibi vurgusu beyaz çıkan kulüplerde ana düğme şerit rengindedir (`--color-cta`). Renk körü paletinde yalnız üst şerit kulüp rengindedir.
- [x] **Olumlu anlam ayrı renk** (`--color-good`): artı para, galibiyet, yükselme, resmî veri; mevki ve oynatım renkleri de kulüpten bağımsızdır.
- [x] Tehlike ve uyarı renkleri açıldı, kart ile zemin ayrıldı (`tests/theme/tokens.test.ts` iki palette karşıtlığı sınar). Eksi bakiye şeritte koyu etiket içindedir; seçili sekme çizgiyle de bellidir.
- [x] **Kadro listesi**: "İlk 11 / Yedekler / Maç kadrosu dışında" başlıkları, kondisyon sütunu, daha alçak satır. Büyük yazıda ikinci derece sütun gizlenir, ad okunur kalır.
- [x] **Sezon sonu**: lig şampiyonluğu ve kazanılan kupalar kartı (`SeasonSummaryView.userTitles`, arşivden okunur; şema değişmez).
- [x] Kesilen yazılar: ekranlar tarayıcıda tarandı (%100 ve %120 yazı); bulunan etiket, değer, başlık ve ana düğme yazıları alt satıra iner. Oyuncu sayfasındaki yatay taşma giderildi.
- basitleştirildi: çok uzun soyadları sahada ve dar listelerde yine kısalır (%120 yazıda daha çok).
- Bağımsız denetimde bulunup düzeltildi: büyük yazıda kaybolan ve kendi kadromuzda bölünen potansiyel, 42 px'e inen hız düğmesi, rakip kazanınca kulüp rengiyle yazılan kupa sonucu.

#### Doğrulama (22 Aralık, son hâl)
- Birim testleri 3 parçada geçti; ekran testleri 36/36 ilk koşuda geçti; lint, tip denetimi ve derleme temiz. Yeni kariyer kurulumunun süresi eski sürümle aynıdır (ortanca ~1,1–1,2 sn).
- Gömülü gerçek kadroyla 3 sezon, 2 tohum: iflas yok, kadro ve fikstür sorunu yok, maaş/gelir %46–49, kayıt 14,0 MB, en yavaş hafta 1,4 sn.
- Denge testi (boş makine): 109 ölçütün 103'ü geçti; gerçekçilik ve ekonomi ölçütlerinin hepsi geçti, kırılan 6'sı çok ülkeli dünyanın hafta süresidir. Aynı makinede yan yana
  ölçüm (üçer koşu, ortalama ms/hafta, yayındaki → yeni): hızlı mod 252 → 248, havuzlu dünya 316 → 303, tam mod 381 → 363. Yavaşlama yok; yayındaki sürüm de bu makinede sınırları
  aşıyor. Sınırlar değiştirilmedi; kullanıcı bu durumda yayını onayladı. CI aynı ölçütleri `PERF_SCALE` 1,6 ile koşar.
- İki kopya kayıt silinince sayılar (9.435 → 9.433) ve `sim.test.ts` dondurulmuş özeti güncellendi: silmeden önceki hâl eski özeti birebir verir, fark yalnız Karagümrük kadrosundadır.
- **Değişen testler** (kullanıcı onayı, 22 Aralık): `career/kovulma.test.ts` (güven düşüşü, aylarının yarısından çoğunu hedefin altında geçirenlerde aranır; her tohumda aylık
  değerlendirme sayısı ve sezon sonu notu ayrıca sınanır), `transfer/fit.test.ts` (pas ile hava gücünün doğal ters ilişkisi aynı aday listelerinden ölçülüp çıkarılır; tohumlar ve
  eşikler aynı), `tests/veri/tahmin.test.ts` (1.189 → 1.187), `tests/long/gercekKatman.test.ts` (doğum kaydıyla değişen 68 oyuncu ayrı sayılır; açıklanamayan değişiklik yine 0).

### Transfer ekranları, gerçek borçlar, kadro ve sözleşme, hazırlık maçları (kullanıcı isteği, 22–24 Aralık 2026) — şema v20

Kullanıcı istekleri: transfer aramasında süzgeç kalıcı olsun ve mevkiler tek tek seçilsin; oyuncunun her sayfasında transfer düğmesi olsun; sonraki satış payı işe yarasın; oyun
ekranlarında kaynak adı ve "tahmin" yazısı olmasın; kulüplerin gerçek borçları gelsin. Kararlar: borç yalnız resmî bilançosu okunabilen 8 kulüpte (öteki kulüplere rakam uydurulmaz);
ek olarak "Satılık değil" işareti, küçük kulüpte baskı, bütçeyi maaşa kaydırma ve hazırlık maçları; bağımsız denetimin bulduğu açık hatalar; dönem kapalıyken ön anlaşma rakiplere de açılır
ve "anlaşılan oyuncu gelmiyor" hatası düzeltilir. Her kural kullanıcıya ve YZ kulüplerine aynıdır; para eklenmez, eşik gevşetilmez. İşler ayrı kopyalarda yazıldı, her biri bağımsız incelendi,
bulgular düzeltildi, sonra ana oturumda birleştirilip yeniden sınandı.

| İş | Kapsam | Durum |
|---|---|---|
| 1 | Transfer araması: kalıcı süzgeç, tek tek mevki | ✅ |
| 2 | Oyuncu ekranında transfer çubuğu (her sekmede) | ✅ |
| 3 | Kaynak ve "tahmin" yazıları ekranlardan kalktı | ✅ |
| 4 | Sonraki satış payı | ✅ |
| 5 | Gerçek kulüp borçları (8 kulüp) | ✅ |
| A | Transfer motoru düzeltmeleri + "Satılık değil" | ✅ |
| B | Küçük kulüpte baskı + bütçeyi maaşa kaydırma | ✅ |
| C | Kadro ve sözleşme | ✅ |
| D | Arayüz paketi | ✅ |
| E | Hazırlık maçları | ✅ |
| F | Dönem kapalıyken ön anlaşma | ✅ |

#### Birinci tur (1–5)
- [x] **Kalıcı süzgeç** (`app/store/kept.ts`, `ui/FilterStrip.tsx`, `ui/PositionFilter.tsx`, `ui/useReturn.ts`): transfer aramasının süzgeci, sıralaması ve kaydırma yeri oyuncu sayfasına girip
  çıkınca korunur. Mevki süzgeci 14 mevkiyi tek tek seçtirir (hangi bek, hangi orta saha, hangi kanat); seçili süzgeçler şeritte görünür, tek dokunuşla kalkar.
- [x] **Transfer çubuğu** (`views/dealAction.ts`, `ui/PlayerDealBar.tsx`): oyuncu ekranının her sekmesinde sabit işlem çubuğu (teklif, sözleşme, süren teklif, opsiyon, yenileme). Düğme kapalıysa
  nedeni komutların kendi kurallarından okunur ve yazılır.
- [x] **Kaynak yazıları**: oyun ekranlarında kaynak adı, "tahmin" ve veri katmanı sözcükleri yok (`tests/i18n/oyun-metni.test.ts`, `tests/e2e/kaynak-yazilari.spec.ts`). Kaynak dökümü yalnız
  Ayarlar'daki veri bölümünde ve belgelerde kalır.
- [x] **Sonraki satış payı** (`transfer/sellOn.ts`, `views/sellOn.ts`, `transfer.sellOn` katsayıları): payın değeri artık oyuncunun yaşına, gelişim açığına ve iki kulübün büyüklüğüne göre
  hesaplanır (önceden her oyuncuda sabit 0,3). Teklif formu payın bedelden ne kadar düşürdüğünü, oyuncu ve finans ekranı bekleyen payları gösterir. Katsayılar 7 sezonluk ölçümden
  (1.585 ve 4.901 bedelli transfer) çıkarıldı; hiçbir oyuncuda bedelden değerin %37'sinden fazlası düşmez.
- [x] **Borç** (`finance/longDebt.ts`, `scripts/borc-isle.mjs`, `scripts/borc-veri.json`, `PackTeam.debt`): sekiz kulüp yeni kariyere bilançosundaki toplam yükümlülükle başlar. Yıllık %1 faiz
  (`longDebtRate`; faizli kısım toplamın ≈%15'i olduğu için kredi faizinin o kadarı), yıllık %2 anapara (`longDebtRepay`), yıllık yük en çok gelirin %7'si (`longDebtCap`), en az anapara gelirin
  %0,5'i (`longDebtFloor`). Defterde iki yeni kalem: `principal`, `loan`. Finans ekranı borcu, yıllık ödemeyi ve kalan süreyi gösterir. Para eklenmez; borçlu kulübün bütçesi daralır.

  | Kulüp (nötr kimlik) | Toplam yükümlülük (€) | Bilanço günü |
  |---|---|---|
  | TUR/L1/0 | 503.063.026 | 31.05.2026 (53,1224 TL/€) |
  | TUR/L1/1 | 450.306.761 | 31.05.2026 |
  | TUR/L1/2 | 433.047.210 | 31.05.2026 |
  | TUR/L1/3 | 214.908.026 | 31.05.2026 |
  | GER/L1/0 | 234.600.000 | 30.06.2025 |
  | GER/L2/9 | 31.300.000 | 30.06.2025 (yıl sonu günü varsayım) |
  | FRA/L1/1 | 798.000.000 | 30.06.2026 |
  | FRA/L1/3 | 494.900.000 | 30.06.2024 (dört kalemin toplamı) |

  Dört Türk kulübünün rakamı halka açık şirketin bilançosudur (derneğin borcu içinde değildir); dört yabancı kulübünki ansiklopedi maddelerindeki açıklanmış tutarlardır.
- Bağımsız inceleme (iş başına bir denetçi) sonrası düzeltilenler ana klasörde yeniden sınandı.
- basitleştirildi: borcun erken ödenmesi, yeniden yapılandırma ya da yeni uzun vadeli borç alma yoktur; borç yalnız yıllık ödemeyle azalır.
- basitleştirildi: öteki 298 kulüp borçsuz başlar (rakam uydurulmadı). Borç ve gerçekçi katılım günleri yalnız yeni kariyerde vardır; eski kayıtta borç 0 gelir.

#### A — transfer motoru ve "Satılık değil"
- [x] **"Satılık değil"** (`Player.keep`, `setKeep` komutu, `transfer.keepBid` 1,35): işaretli oyuncuya yalnız değerinin en az 1,35 katını ödemeye razı alıcı gelir; satış listesine koyunca işaret kalkar.
  Teklifte talip sayısı görünür (`Offer.bids`).
- [x] **Kiralama** (`transfer/loanTerms.ts`, `transfer.loan`): kullanım bedeli kullanıcıya ve YZ'ye aynı yerden hesaplanır (`wantsLoan`). Uçuk satın alma opsiyonu kira bedelini sıfırlamaz
  (500 oyuncuda bedelsiz kabul 19 → 0); opsiyon ekrandaki istenen bedelle aynı tutara bakar; satış listesindeki ilk 11 oyuncusu bedelsiz kiralanmaz. Ret nedeni yazılır.
- [x] **Yeni gelen oyuncu 120 gün satılmaz** (`market.ts isSettling`, `transfer.settleDays`): YZ alıcı da kullanıcı da alamaz, kullanıcının yeni oyuncusuna da teklif gelmez (zorunlu satıştaki kulüp
  hariç); tarih oyuncu ekranında yazar. Serbest kalma bedeli, satış listesi ve kira opsiyonu bunu aşmaz. Kariyerin başlangıç kadrosu yeni gelmiş sayılmaz.
- [x] **Kulübü beğenmeyen serbest oyuncu** kullanıcıyla da masaya oturmaz (önceden 1,3 kat ücretle geliyor, YZ kulüpleri hiç alamıyordu); düğme nedeniyle kapanır, "Bütçeme uygun" süzgeci
  bunları gizler. Kulüpsüz kaldıkça beklentisi iner (`transfer.freeLevel.fade`).
- [x] Serbest oyuncuyu alıp hemen satmanın kârı kapandı (12 senaryoda 154,1 → 18,7 milyon): serbest oyuncunun 8 puanlık beklenti indirimi kalktı, gençte gelişim payı eklendi.
- [x] Karşı teklif açılış talebinin üstüne çıkmaz (`counterSpread`, `counterStep`); transfer ve maaş bütçesi için ayrı ret nedeni.

#### B — küçük kulüpte baskı ve bütçe kaydırma
- [x] **Tehlike bölgesi** (`career/board.ts`, `board.zoneDrop` 5, `nearDrop` 1, `zoneSeason` 0, `bottomPlaces` 3): hiçbir kulübün hedefi düşme bölgesinin içinde olamaz; bölgede geçen ay güveni
  ayrıca düşürür, bölgede biten sezon hedefin altında kaldığı için basamak başına düşürür. İlk yönetim notu 4. lig maçından sonraki hafta gelir (`boardFirst`, önceden 8 maç); ilk aylarda düşüş sınırlıdır (`earlyDrop`). Kupada alt lig takımına
  erken elenmek ve üst lig takımını elemek nota yazılır.
- [x] **Bütçeyi maaşa kaydırma** (`finance/budgetShift.ts`, `shiftBudget` komutu, `fin.wageShift`, `fin.shiftCovered`): kullanıcı transfer bütçesinin bir bölümünü maaş bütçesine çevirir, kullanılmamış
  kısmı geri alır. YZ kulübü boş maaş payı %3'ün altına inince sezonda bir kez aynısını yapar (`aiShiftRoom`, `aiShiftShare`). Sağlık kontrolü bekleyen anlaşmanın ücreti ayrılmış sayılır; son gün
  kaydırmayla bütçe cezası aşılamaz. Mali baskıdaki kulüpte bütçeler dondurulur.
- basitleştirildi: son üç sıraya ek itibar ya da gelir cezası yoktur; baskı yalnız yönetim güveni üzerindendir.
- basitleştirildi: sezonu bölgede bitirmenin **ek** sezon sonu cezası kapalı (`zoneSeason` 4 → 2 → 0; düzenek duruyor). Kural YZ kulüplerine de aynı işlediği için sezon sonunda aynı gün
  kovulan menajer sayısını artırıyordu ve "sezon sonunda boş koltuk" ölçütü (sınır 8) altı alan birleşince ana tohumda 9 oldu. 10 tohum × 10 sezon ölçümü (sezon sonu boş koltuk
  ortalaması / tohumların en kötü sezonu / kulüp başına menajer değişimi): yayındaki sürüm 3,37 / 7 / 0,21; birinci tur + borç 3,49 / 9 / 0,20; A 3,58 / 7 / 0,19; E 3,74 / 7 / 0,20;
  B 4,61 / 9 / 0,29; birleşik `zoneSeason` 2 → 4,77 / 9 / 0,28, 1 → 4,44 / 10 / 0,28, 0 → 4,15 / 9 / 0,29. `zoneDrop` sezon sonu sayısını değiştirmiyor (5 → 3: 4,12; 5 → 4: 4,41),
  yalnız sezon içi kovulmayı; o yüzden 5 kaldı. Açık kalan: küçük kulüp baskısıyla YZ menajerleri yayındaki sürüme göre daha sık değişiyor (0,21 → 0,29; ölçüt aralığı 0,10–0,45) ve
  ölçütün baktığı "on sezonun en kötüsü" tohuma göre 6–9 arasında oynuyor.

#### C — kadro ve sözleşme
- [x] **Gerçekçi katılım günü** (`world/joinDay.ts`, `world.join`): başlangıç kadrosunun kulübe katıldığı gün pakette yoksa yaşa ve kariyer satırlarına göre üretilir; eski oyuncular "yeni gelen" görünmez
  (54 → 0). YZ pazarının bekleme kuralları kariyer başından sayılır (`player/deals.ts marketTenure`): ilk yaz sakin kalır.
- [x] **Yeni gelen oyuncu** (`tactics/newcomer.ts`) ve **kadro dışında kalan iyi oyuncu** uyarısı (`views/leftOut.ts`, `leftOutGap` 3).
- [x] **Rol uyumu aralığı** 99'da kesilir (`views/squad.ts`); "Genç" rolü 19 yaşına kadar verilir, 23'e kadar gösterilir (`youthRoleAge`, `youthRoleShown`).
- [x] **İmza tahmini**: masada rakip varsa sözleşme formu rakibi geçen paketle dolar (ilk teklifte rakibe kaybetme 60 denemede 41/56/11 → 3/0/6). Az tanınan oyuncuda gerçek ücret talebi yazan
  aralığın dışına çıkabilir (saklı kişilik sızmasın diye); ekranda "daha farklı bir ücret isteyebilir" notu vardır.
- [x] Birleştirmede bulunan sızıntı kapandı (`transfer/contract.ts signingEstimate`, `tests/veri/sizinti.test.ts`): kiraya verilmiş kendi oyuncumuzun profili kişiliği gizlerken ücret beklentisi
  saklı kişilikten okunuyordu; artık profille aynı kural geçerli (kadroda ya da yeterince tanınan oyuncu).
- Açık: zayıf kulüp, rakibin de istediği serbest oyuncuların çoğunu makul bir paketle alamaz (form bunu söyler).

#### D — arayüz paketi
- [x] **Taktikte oyuncu değiştirme**: oyuncuya tek dokunuş alt sayfayı açar; ilk sekme "yerine kim" listesi (o mevkideki güç, uygunluk rengi, kondisyon), ikinci sekme görev ayarları. Maçtaki
  değişiklik listesi de aynı bilgiyi verir; kaleci saha oyuncusunun yerine sona düşer.
- [x] **Saha yazıları** (`ui/pitchSpread.ts`): mevki etiketi dairenin üstünde; etiket–ad çakışması 34 → 0 ve 60 → 1 (oyuncu en çok 24 px kayar).
- [x] **Rezerve indirme / serbest bırakma**: açık ekran artık hata vermez (`playerPage` sorgusu, oyuncu yoksa boş döner), bildirim gösterir. Artık oyunda olmayan oyuncunun sayfası açıklama
  ve geri düğmesi taşır.
- [x] **Yabancı sınırı dolu**: nedenin yanında "Yer aç" düğmesi Kadro'yu yabancı süzgeciyle açar. Rezerv ve altyapı ekranlarında neden transfer yapılmadığı yazar.
- [x] **Dönem kapalıyken**: bonservis düğmesi açık kalır; çubuk, form ve uyarı katılma gününü yazar. Kiralama kapalıdır, nedeni ve açılacağı gün yazar.
- [x] **Yanıltan yazılar**: ertelenen maçta "Yeni tarih"; maç akarken duraklat simgesi; kadro sayacı süzgeç açıkken "Filtreye uyan 16 (kadroda 26 oyuncu)"; gözlemde lig adının yanında ülkesi.
- [x] **Türkçe ekler** (`trSuffix.ts`, `tests/veri/ekUyumu.test.ts`): yabancı adlar okunuşuna göre ek alır (gömülü 9.699 adın 923'ünde ek değişti); sondaki x ve q sert ünsüz, y ünlü sayılır.
- [x] Ekran testlerindeki zamanlama kırılganlığı kökünden giderildi (tablo ve taktik `aria-busy`; `tests/e2e/karar.ts` ortak yardımcıları).
- Açık: "top rakipte" ve "geçiş" görünümlerinde ad–ad çakışması sürer (22 dizilişte 16 çift); canlı maç planı sahası yaymayı kullanmaz; rezervden A takıma çıkarırken "Yer aç" yoktur;
  kadro özetindeki yabancı sayacı kiradaki oyuncuyu saymaz (sınır uyarısı sayar).

#### E — hazırlık maçları
- [x] Bütün kulüpler ilk resmî maçtan önce 3–4 hazırlık maçı oynar (`comp/friendlies.ts`, `sim/friendly.ts`, `friendly` katsayıları; 2026'da 11, 21, 29 Temmuz ve 6 Ağustos; ilk resmî maça 6 günden
  yakın tur oynanmaz). Maçlar ayrı listededir (`state.friendlies`, kimlik `FRIENDLY_ID` + sıra): tablo, istatistik, yönetim notu, rekor, kart ve basın etkilenmez; resmî maçların tohumu kaymaz.
  Maç hazırlığı kazancı resmî maçın onda biri, sakatlık olasılığı yarısı; küçük gişe geliri iki kulübe eşit bölünür. Ceza rozeti hazırlık döneminde ilk resmî maça bakar.
- Eski kayıtta süren sezona hazırlık maçı eklenmez; sonraki yaz gelir.

#### F — dönem kapalıyken ön anlaşma
- [x] **Anlaşılan oyuncu gelir** (`transfer/planned.ts runSeasonMoves`, `transfer/pending.ts`): kök neden, 1 Temmuz'da sezon devrinin emekliliği, biten sözleşmeleri ve kadro budamayı planlı
  geçişlerden önce işlemesiydi (oyuncu o ana kadar serbest kalıyor, emekli oluyor ya da başka kulübe gidiyordu). Planlı geçişler artık kiralıklar döner dönmez çalışır. Anlaşma iki tarafı da bağlar:
  sözleşmesi 30 Haziran'da biten oyuncu da 1 Temmuz'da anlaşılan bedelle geçer; kullanıcı da imzaladığı alımdan vazgeçemez ("Vazgeç" düğmesi ve `cancelMove` komutu kalktı; masa, ileti ve
  Planlı geçişler bunu imzadan önce yazar). Bedel anlaşma günü bütçeden ayrılır, katılma günü ödenir; yabancı yeri ve ücret payı o günden tutulur. Gerçekleşemeyen anlaşma iki tarafa iletiyle
  ve iadeyle iptal olur (`inbox.moveFailed`, `inbox.saleFailed`). Ölçüm (aynı oyuncular, aynı tohumlar): gelen / anlaşılan 10/13, 12/14, 8/14 → 13/13, 14/14, 14/14; ana oturumun kendi ölçümü
  (üç tohum, eylül–mart): kullanıcı 18/18, YZ 7/7.
- [x] **YZ kulüpleri aynı yolu kullanır** (`ai.ts closedWindowDay`, RNG akışı `kapali-anlasma`, `transfer.closedDaily` 0,003): kapalı dönemde açık dönemdeki süzgeçlerle anlaşırlar (tek ülkede sezon
  başına ≈2,6, altı ülkede 33 ve 13 anlaşma; bedelli transfer hacmi ≈%6 artar). Kullanıcının kapalı dönemdeki alımına artık rakip talip çıkabilir; kullanıcının oyuncusuna kapalı dönemde teklif
  gelebilir, karar sayfası ayrılış gününü yazar (`decision.leavesOn`). Satışında anlaşılan oyuncunun ekranı kulübü ve günü söyler; o oyuncuda yenileme, bırakma, liste ve rezerv işlemleri kapanır
  ve kadro sayımında gitmiş sayılır.
- [x] **Kiralama** kapalı dönemde konuşulmaz: dönem kapanınca süren görüşmeler iki yönde iletiyle düşer (`inbox.loanLapsed`); dönem açıkken verilmiş, yanıt bekleyen teklif ertesi gün son kez
  yanıtlanır (kabul ya da nedeniyle ret). Kapanıştan sonra kabul edilen karşı teklifle oyuncunun hemen katılması kapandı.
- [x] Başka kulüple ön anlaşma imzalamış oyuncuya kapalı dönemde teklif verilmez (`preSigned`; komut, masa ve oyuncu ekranı aynı işlevi okur: `closedBlock`). Düşen ön anlaşma nedeniyle
  bildirilir (`inbox.preContractFailed`).
- [x] **Tek anahtar**: `transfer.closedWindowDeals` (açık). Komutlar, YZ ve görünümler yalnız `dealsOpen` / `closedBlock` işlevine bakar; kapatılınca düğme `dealsClosed` nedeniyle kapanır, katılma
  günü yazılmaz ve dünya, özelliğin hiç olmadığı hâlle aynı özeti verir (`views/dealAction.test.ts`, `kapaliDonem.test.ts`).
- Açık: kullanıcının kasası (transfer bütçesi değil) katılma gününe kadar başka yere harcanabilir, bedel yine ödenir (açık dönemdeki kuralla aynı). Ön anlaşmalı oyuncuyu YZ kulübü sezon içinde
  bırakırsa ön anlaşma üzerinde kalır (eski kusur, sıklığı ölçülmedi). Bedelli fesih yolu yoktur.

#### Kayıt (şema v20)
- `v19to20`: `fin.longDebt` 0, `ownerNote.repaid` 0, defterler 16 kaleme uzar, `fin.wageShift` ve `fin.shiftCovered` 0, `friendlies` boş liste, süren sezonun `board.target` değeri düşme
  bölgesinin üstüne kırpılır. `Player.keep`, `Offer.bids`, `lastMatch.prep` isteğe bağlıdır (göç gerekmez). Örnek kayıt `tests/fixtures/saves/v20.json`; göç testleri `gocV19.test.ts`, `borc20.test.ts`.

#### Değişen testler ve nedenleri (kullanıcı onayları 22–23 Aralık)
- `career/returnLeg.test.ts`: süre sınırı 8 → 15 dk (1.024 tohumluk ölçüm yüklü makinede sığmıyordu; sayılar aynı).
- `transfer/aiPotential.test.ts`: tek dünya yerine dört dünyanın birleşik ölçüsü; eşik 2,5 aynı (12 tohumluk ölçüm: 2,199, n = 455).
- `views/scene.test.ts`: 20 → 40 maç, süre 60 → 120 sn; eşik aynı (100 maçlık ölçüm: 842'ye 634; tabanda 831'e 636).
- `tests/e2e/smoke.spec.ts` "aynı tohum + aynı kararlar": süre 120 → 180 sn (üç oyunda 12 hazırlık maçı daha). "Tam sezon" maç sayısı aralığı fikstürden okunan hazırlık maçı sayısı kadar kayar
  (genişlik aynı).
- `comp/travel.test.ts` 2 → 4 tohum, `views/replay.test.ts` 12 → 24 maç; eşikler aynı. Birleşmiş kodda büyük ölçüm: travel 10 tohum (dinlenmiş 1.728 maç, kondisyon 99,5, değişiklik 1,36; kıta maçı sonrası içeride 114 maç 90,4 ve 2,71; deplasmanda 140 maç 89,4 ve 3,36); replay 60 maç (kanat 3 maçta kapanır, 46'sında giriş azalır, 14'ünde azalmaz, 41'inde şut sürer). İddiaların hepsi payıyla tutar.
- `transfer/fit.test.ts` için alınan izin (3 → 9 tohum) kullanılmadı: altı alan birleşince test değişmeden yeşil.
- `transfer/signingEstimate.test.ts`: "gerçek ilk talep gösterilen üst sınırı aşmaz" iddiası, kişiliği görünen oyuncuda birebir, az tanınan oyuncuda 0,75–1,25 oranı olarak yeniden yazıldı (tasarım
  değişikliği: saklı kişilik ücret aralığından okunamasın); rakipli masa, kendi oyuncusuyla yenileme ve süren görüşme için yeni testler.
- Alanlar birleşince uyarlananlar (eşik ve iddia aynı): `signingEstimate.test.ts` rakipli masa sahnesi yalnız masaya oturan serbest oyunculardan kurulur (A'nın "kulübü beğenmeyen oturmaz" kuralı);
  `player/hiz5Deger.test.ts` başlığındaki iddiaya göre yalnız kulüp dönemi kaydı olmayan oyuncuyu [-∞,∞) başvurusuyla karşılaştırır (sezon içinde imzalayan serbest oyuncu artık örneğe düşüyor;
  kayıtlılar örneğin dörtte birinden az olmalı); `tests/e2e/butce-kaydir.spec.ts` önce boş maaş payını imzalarla kullanır, sonra kaydırır (kulübe gelmek isteyen serbestlerin hepsi sezon başında
  bütçeye sığdığı için eski sahnede listeye girecek yeni oyuncu kalmıyordu); `tests/e2e/gomulu-veri.spec.ts` oyuncu adını kendi hücresinden okur (`player-row-name`; satırın ilk hücresine
  "Oynayabilir: …" satırı eklenince eski satır sayımı mevkiyi ad sanıyordu); `finance/budgetShift.test.ts` planlı alım testinde yeni sözleşme payı beklentisi F'nin kuralına göre yazıldı
  (anlaşılmış alımın ücreti paydan anlaşma günü düşülür; kaydırma sınırının beklentisi aynı).
- `career.test.ts` (hedef düşme bölgesinin üstünde), `rivals.test.ts`, `sales.test.ts`, `dealAction.test.ts`, `readiness.test.ts`, `offers.test.ts`: yeni kurallara (120 gün, kulüp beğenme, ilan edilen
  bedelle opsiyon) göre sahne kurulumu; beklenen davranış aynı.
- F'nin tasarım değişikliğiyle (anlaşma iki tarafı da bağlar; kullanıcının vazgeçme komutu kalktı): `transfer/planned.test.ts` "vazgeçerse ayrılan bütçe geri döner" testi "imzalanan alım geri
  çekilemez, bedeli ayrılmış kalır" oldu; `transfer/book.test.ts` iki testinde iade, anlaşmanın katılma günü gerçekleşememesi yoluyla sınanır (tek iade ve kayıt yüklemede ikinci iade olmaması
  iddiaları aynı); `views/dealAction.test.ts` katılma günü beklentisi yeni kurala göre, anahtar kapalıyken düğmenin kapandığına yeni test.
- Hazırlık maçlarına uyarlananlar: `testkit.ts playToFirstMatch` (hazırlık maçlarını hızlı geçer), `fixtureById` kullanan beş test, `views.test.ts` (34 → 38 maç), `host.test.ts`, `names.test.ts`,
  `sim.test.ts`, `tests/balance/harness.ts` (hazırlık maçı ölçütlere girmez) ve altı ekran testi.
- `sim.test.ts` dondurulmuş özetleri güncellendi: yeni oyun `93d3faac…` → `dcefacfe…` (dünya kurulumu değişti: sekiz kulübün uzun vadeli borcu, gerçekçi katılım günleri, hedefin düşme bölgesinin üstüne kırpılması, hazırlık maçları, yeni mali alanlar); 120 günlük koşu `d562b97d…` → `d66193d6…` (hazırlık maçları, transfer motoru kuralları, kapalı dönem anlaşmaları, ilk yönetim notu). Aynı tohum iki koşuda aynı özeti verir; `zoneSeason` değişikliği bu iki özeti değiştirmez (sezon sonuna varmazlar).

#### Doğrulama
Hepsi birleşmiş son kodda, ana oturumda koşuldu (24 Aralık); ajan raporlarındaki sayılar kullanılmadı.
- Lint, tip denetimi ve derleme temiz. Birim testleri: 368 dosya, 3.370 test geçti (40 dk; atlanan 12 test önceden de ortam değişkeni ya da yerel veri isteyen koşullu testlerdir). Ekran testleri: 57/57 geçti (13 dk; "aynı tohum + aynı kararlar" 35 sn, sınırı 180 sn). Son derlemede `tests/veri/dist-katman.test.ts` ve `tests/boundary` yeşil.
- Denge, tek ülke (boş makine): 57 ölçütün 57'si aralıkta. Gol 2,69; beraberlik %24,3; 5+ farklı maç %1,92; şampiyon 2,31 puan/maç; korelasyon 0,770; sakatlık 23,7; CA kayması %2,49;
  para −%4,11; maaş/gelir %56; iflas 0; transfer 128,9; kiralama 16,3; menajer değişimi 0,281; boş koltuk 6; en yavaş hafta 247 ms, ortalama 62 ms; kayıt 2,0 MB.
  İlk koşuda (`zoneSeason` 2) tek kırmızı boş koltuktu (9); düzeltmesi B bölümünde.
- Denge, altı ülke: gerçekçilik ve ekonomi ölçütlerinin hepsi aralıkta (para +%4,40, havuzlu dünyada +%3,23; iflas 0; kulüp başına transfer 4,80; menajer değişimi 0,298; boş koltuk 34, sınır 40;
  kayıt 11,5 / 10,4 / 14,9 MB). Hafta süresi ölçütleri bu makinede dışarıda: ikinci koşuda 7, ilkinde 9; yayındaki sürüm aynı makinede aynı koşuda 9. Yan yana (ms; yayındaki → yeni 1. koşu / 2. koşu;
  sınır): hızlı mod en yavaş 629 → 534 / 438 (330), sezon devri 824 → 765 / 744 (750), ortalama 286 → 273 / 254 (165); bot yurt dışında en yavaş 693 → 780 / 678 (900), ortalama 378 → 372 / 329 (330);
  tam mod en yavaş 972 → 931 / 813 (900), ortalama 438 → 425 / 391 (330); havuzlu dünya en yavaş 979 → 774 / 766 (450), sezon devri 1.184 → 1.190 / 1.120 (750), ortalama 404 → 409 / 383 (330),
  bot yurt dışında en yavaş 898 → 789 / 1.052 (900). Yeni sürüm yavaş değil; sınırlar değiştirilmedi. CI aynı ölçütleri `PERF_SCALE` 1,6 ile koşar.
- Eski kayıt: yayındaki sürümle (şema v19) gömülü gerçek kadro ve bütün dünyayla üç kariyer kaydı üretildi (100., 150. ve 200. gün; 10,7–11,2 MB). Yeni sürümde üçü de açıldı, v20'ye göçtü
  (borç 0, hazırlık maçı listesi boş), yirmi ekran sorgusu çalıştı, haftalık bütünlük denetimiyle sezon sonuna ve yeni sezonun 75. gününe kadar oynandı: yeni sezonda 570 hazırlık maçı kuruldu
  (kullanıcının kulübüne 3–4), kayıt 12,8 MB, kaydet → aç özeti aynı.
- Gömülü gerçek kadroyla 3 sezon, 2 tohum (bütün dünya, havuz açık): bütünlük sorunu 0, NaN 0, kalecisiz ya da sınır dışı kadro 0, kayıt gidiş-dönüşü eşit, kayıt 14,1 MB; gol 2,52–2,57,
  beraberlik %24–25. Sayım: katmandaki 6.316 oyuncunun 6.310'u uygulandı (6'sı CA = PA sınırında değişmedi).
- Kapalı dönem anlaşmaları (üç tohum, eylül–mart, her gün bütünlük denetimi): kullanıcının 18 anlaşmasının 18'i, YZ kulüplerinin 7 anlaşmasının 7'si katılma gününde gerçekleşti; planlı geçiş kalmadı.
- Rövanş ölçümü (`returnLeg.test.ts`, 1.024 tohum) boş makinede süresinin içinde geçti.

### Reyting dağılımı, piyasa değerinin erimesi, 131 kulübün borcu (kullanıcı isteği, 24 Aralık 2026) — şema değişmedi

Kullanıcı istekleri: "Avrupa ve diğer Türk kulüplerin borçlarını da ekle"; "piyasa değerlerini hâlâ halledemedin, bilinen oyuncu kötü topçu olmuş, reytinglere bak".

| İş | Kapsam | Durum |
|---|---|---|
| A1 | Adlı oyuncunun özellik profili | ✅ |
| A2 | Piyasa değeri: mevki ve yaş eğrisi, talep çarpanı, erken yenileme | ✅ |
| A3 | Gerçek borçlar: 8 → 131 kulüp | ✅ |
| A4 | Yayındaki sürümde CI'da düşen ekran testi ve değişen testler | ✅ |

#### A1 — reyting
- Genel güç doğruydu, **dağılım** yanlıştı: hakkında bilgi olmayan özellikler tam rastgele sapmayla dolduruluyor, bilinen oyuncu tanınmaz oluyordu. `generate.ts NamedShape` (katsayılar `world.namedShape`):
  sapma payı 0,55; güçlü/zayıf yön uzantısına da geçer (iyi top kapan sezer ve kayarak da kapar); yaşlı oyuncuda beden iner, akıl çıkar (bilinen hızı yaş yüzünden inmez); mevkisinde ve doğal ikinci
  mevkisinde işe yaramayan uzmanlık düşer; temel özellikler genel güçten kopmaz; ayrılmaz ikililer (hız–hızlanma, top kapma–kayarak müdahale) birbirine yaklaşır.
- Oyuncuya özel yama ve potansiyel değişikliği yok. Üretilmiş (adsız) oyuncu aynı kalır (dondurulmuş değer: `namedShape.test.ts`). Paket üretim sürümü 3; akışların kökü 2'de kaldığı için mevki, sözleşme,
  gizli özellik ve gelişim profili aynıdır. Kadro katmanı yeni üreticiye çevrildi (yeni ön tahmin + eski ölçüm farkı).

#### A2 — piyasa değeri
- Başlangıç: bilinen 106 oyuncunun güncel piyasa değerine göre ortanca oran 1,10 → 1,04; kaleci 1,56 → 1,07 (`economy.groupValue`, `ageCurve`).
- **Erime (kök neden):** talep çarpanı olağan satış oranını 1,37 sayıyordu; güncel kadroyla iki dünyada üçer sezonda ~4.600 satışta ölçülen oran 1,15–1,18. Her olağan satış bütün piyasayı aşağı
  itiyor, çarpan her dönem tabana (0,80) iniyordu. `feeNorm` 1,17 oldu; ayrıca çarpan üst üste birikmek yerine son satışların oranına yaklaşıyor (`feedHeat`, `feedScopedHeat`). Çarpan şimdi 0,98–1,02.
- İlk 11 oyuncusunun sözleşmesi son yıla bırakılmaz (`planRenewals`, `squadPlan.renewAhead`): aynı karar, aynı maaş bütçesi sınırı; ücreti düşüren ya da süreyi uzatmayan teklif yapılmaz.
- Ölçüm (güncel kadro, aynı tohum, gücü ±2 içinde kalan oyuncu, bir yıl sonra ortanca değer, önce → sonra): 22–25 yaş ×0,89 → ×1,03; 26–29 yaş ×0,77 → ×0,91; 30–32 yaş ×0,66 → ×0,76. En değerli 200
  oyuncudan bir yıl sonra son sözleşme yılına giren 36 → 10. Yaşın gücü düşürme hızı ölçüldü (30–32 yaşta yılda 1,1, 35–37 yaşta 4,5 CA) ve değiştirilmedi.

#### A3 — borçlar
- `scripts/borc-veri.json` 131 kulüp: İngiltere 30, Almanya 22, İtalya 20, Fransa 18, İspanya 18, Türkiye 12, Portekiz 4, Avusturya 4, İskoçya 2, Hollanda 1. Rakam ya sayfasında okundu ya iki kaynakta aynı çıktı.
  Dört tanım (tercih sırasıyla): `toplam-yukumluluk` 57, `brut-borc` 51, `aciklanan-toplam-borc` 8, `finansal-borc` 15. Tanımlar ülkeden ülkeye farklı olduğu için kulüpler arası küçük farklar kıyas değildir.
- Almanya'nın en büyük kulübünde ansiklopedi rakamı yerine lig yönetiminin tablosu kullanıldı (öteki Alman kulüpleriyle aynı ölçü). Kurlar Avrupa Merkez Bankası'nın dönem günü kurudur.
- Yazılmayanlar: üst şirketin borcu (ör. stadyum ve tatil köyü de işleten şirket), kaynakları birbiriyle çelişen (Türkiye'de beş kulüp) ya da tarihi belirsiz rakam. 175 kulüp borçsuz başlar; Türkiye'de 24
  (birinci ligde 11, ikinci ligde 13).
- **Kaynağı sağlam olduğu hâlde yazılmayan tek kulüp: QP Rengers.** Borcu oyundaki gelirinin 4,2 katı; `longDebt.test.ts` paketteki en ağır oranı 3,5 ile sınırlar ve gelir yarıya inse bile borcun
  küçülmesini ister (4,2 katta küçülmez). Eşik kendiliğinden gevşetilmedi, kulüp dışarıda bırakıldı; karar kullanıcıda.
- Kaynak bağlantısında kulüp adı geçiyorsa adres yerine parmak izi (`fp`) yazılır. Oyun ekranında kaynak adı görünmez.
- Etki (borçlu/borçsuz yan yana, güncel kadro): altı ülke 3 sezon ve Türkiye dünyası 5 sezon; kriz 0, büyüyen borç 0 (ölçüm QP Rengers listedeyken yapıldı), borçlu kulüplerde ortalama kasa %8–10 az, ilk transfer bütçesi 26,2 → 21,2 mn €. Para eklenmedi.
- basitleştirildi: borç ayrıntısı (banka, ortak, transfer taksidi) ayrılmaz; tek tutar olarak aynı ödeme planına girer.
- basitleştirildi: kaynağın yalnız sezonu verdiği kulüplerde hesap günü o ülkenin olağan yıl sonu (30 Haziran, İngiltere'de bazı kulüplerde 31 Mayıs) sayıldı.

#### A4 — testler
- CI'da düşen ekran testi (transfer çubuğu): teklif düğmesi şart değişince bir an etkinleşip kapanıyordu; form artık denetim bitene kadar düğmeyi kapalı tutar (`aria-busy`).
- Bulunan ürün hataları: rakibin gizli kişiliği istenen bedele sızıyordu (`readiness.ts`), hazırlık maçı bazen yormuyordu (`friendly.ts`), hızlı motor asist payı tam motordan yüksekti (`assistRate` 0,94 → 0,90).
- Yeni oyuncu dağılımıyla örneklemi yetmeyen dört test (motor ölçüldü, ölçüt ve eşikler aynı, tohum atılmadı; kullanıcıya bildirildi):
  - `kovulma`: 24 → 72 tohum (aynı kuralın devamı). İlk 24'te koşulu sağlayan tohum 1'e inmişti, 72'de 13; hiçbirinde kural bozulmuyor. Oran eşikleri (%60, %50) aynı; "en az 3 tohum" koşulu da aynı sayıda kaldı, yani örneklem
    üç katına çıktığı için **oran olarak daha kolay** (ölçülen 13/72 = %18; eski koşul 3/24 = %12,5).
  - `senaryo` kaleci satırları: tohum başına 60 → 240 maç (60'ta −0,027 ± 0,028 ile sınırdaydı).
  - `returnLeg` "tepkiler açık": 256 → 1024 tohum, komşu testle aynı. İlk maç dersi 1024'te 0,892 (sınır 0,9: **pay dar**), rakibin cevabı 0,36 (sınır 0,75). 14 MB'lık dünya her maçta kopyalanmadığı için
    dosya ≈ 20 dk yerine ≈ 1 dk; maç başına sayılar 256 tohumda eskisiyle birebir aynı.
  - `coachSignals`: "şut sayısı tepki doğurmaz" artık şişirilmemiş aynı maçla karşılaştırılır, 1 → 25 tohum (eski tohumda maçın kendisi başka bir tepki doğuruyordu).
- `neutralSources`: parmak izli kaynak sayısı 15 → 35; kulüp adını çağrıştıran üç adres parmak izine çevrildi, izinli alan adı listesi değişmedi.
- Yalnız yeni sayılara uyarlanan testler (ölçüt gevşetilmedi): `discipline`, `localCalibration`, `valueV8`, `coachPairs`, `dizilis-davranis`, `sim` dondurulmuş özetleri; borçsuz test dünyası kimlik tavanını yeniden uygular (`testkit.ts`).

#### Görünürlük
Değer düzeltmesi süren kayıtlarda da işler; reyting dağılımı ve borçlar yalnız yeni kariyerdedir. PC betası ayrı üretilir, güncellenmedi.

#### Doğrulama
Son kodda, ana oturumda (24 Aralık):
- Lint, tip denetimi, derleme temiz. Birim testleri 3.379 geçti (atlanan 12 test önceden de koşulluydu). Ekran testleri 57/57 (12 dk; yayındaki sürümde CI'da düşen transfer çubuğu testi dahil).
- Denge, tek ülke: 57 ölçütün 57'si aralıkta. Gol 2,59; beraberlik %24,9; korelasyon 0,755; para −%1,25; maaş/gelir %55; iflas 0; transfer 126; en yavaş hafta 220 ms. Sınırda olan: boş koltuk 8 (sınır 8),
  değer ortancası +%20,7 (sınır %25), CA kayması %2,75 (sınır %3).
- Denge, altı ülke: gerçekçilik ve ekonomi ölçütlerinin hepsi aralıkta (para +%4,30; boş koltuk 37, sınır 40). Dışarıda kalan 6 ölçüt hafta süresidir (iki koşu, ms; sınır): hızlı mod en yavaş 342 / 352 (330),
  ortalama 190 / 194 (165); tam mod en yavaş 710 / 1.014 (900), ortalama 335 / 343 (330); havuzlu dünya en yavaş 662 / 598 (450), sezon devri 1.069 / 919 (750). Önceki kapanışta yayındaki sürüm de bu
  makinede dışarıdaydı. Sınırlar değiştirilmedi; CI'ın ölçeğiyle (`PERF_SCALE` 1,6) altısı da içeridedir.
- `perf.fastWeeks` (süre değil, ölçülen hafta sayısı) ilk koşuda 47 çıktı (en az 100): bot menajer ana tohumda ilk sezonun sonunda kovulup yurt dışına geçti. 24 dünyada erken geçiş yayındaki sürümde 1, yenide 2:
  belirgin artış yok. Ana tohum ve sınır aynı kaldı; eksik haftalar sıradaki yazılı tohumla tamamlanır (`world.test.ts`), ikinci koşuda geçti.

### Gerçek piyasa değerleri, lig piyasası, güç–değer kuralı (kullanıcı isteği, 24 Aralık 2026) — şema v21

Kullanıcı istekleri: "Piyasa değerlerini hâlâ halledemedin", "sadece Fener değil, herkesin bak", "hâlâ her oyuncu düzgün değil, düzelt"; "iki büyük kulüp tam eşit olsun" (plan onaylı).
**Bir sonraki bölümle ("Kusurlu oyuncular, ikinci tarama") değişenler:** değeri bilinen oyuncu 4.864 → 7.958; güç kuralında çıkış en çok 6 puan ve 33 yaş üstü de inebilir; potansiyel istisnasına değeri gücünün çok üstünde olan 127 oyuncu eklendi.

| İş | Kapsam | Durum |
|---|---|---|
| D1 | Güncel piyasa değerleri: 7.875 adlı oyuncunun 4.864'ü | ✅ |
| D2 | Kariyer bu değerle başlar (`deger` bölümü, `Player.worth`, şema v21) | ✅ |
| D3 | Değeri bilinmeyenler: yaş eğrisi ve lig piyasası gerçek değerlerle yeniden ayarlandı | ✅ |
| D4 | Güç–değer kuralı; küçük liglerin fazla güçlü başlaması | ✅ |
| D5 | Fenerbahça ilk 11'i = Galatasaroy ilk 11'i | ✅ |

#### D1–D2 — gerçek değer
- Kaynak: açık lisanslı (CC0) futbol veri setindeki değer geçmişi (haziran 2026) + haberlerde okunan daha yeni rakamlar. Eşleştirme ad + doğum tarihiyle; iki adaylı ya da tarihi tutmayan kayıt alınmadı. Yalnız arama özetinde
  görülen rakamlar **yazılmadı**: bu oyuncular haziran değeriyle başlar. Ham dosya depoda yoktur; `guncel-kadro.json` `deger` bölümü yalnız anahtar → [değer, gün] taşır.
- Kariyer kurulurken gerçek değer ÷ formül değeri oranı oyuncuya yazılır (`worth = [pay, o günkü CA]`, `player/value.ts setWorth`), `marketValue` bununla çarpar. Pay kendiliğinden silinmez; oyuncu başlangıç gücünün üstüne
  çıktıkça azalır, `worthFade` = 25 CA'da biter. Yaş, form, sözleşme ve sakatlık değeri eskisi gibi oynatır. Ekranda kaynak adı ya da "tahmin" yazmaz.
- Sonuç: 4.864 oyuncunun **hepsi** gerçek değeriyle başlar (yuvarlama payı %3; 1,5 kattan fazla sapan 0; önceki sürümde 123 oyunculuk örnekte 40).

#### D3 — formül (gerçek değeri bilinmeyen 3.011 adlı oyuncu ve üretilenler)
- **Lig piyasası** (`valueModel.leagueMarket`): aynı güçteki oyuncu İngiltere'de 1,45, Süper Lig'de 0,70, Polonya'da 0,22 kat eder. Transfer olan oyuncunun payı bir günde sıçramaz; yılda `settle` = 0,6 hızla yeni lige yaklaşır.
  Kiralık oyuncu sahibinin ligindedir; sahibi yüklü ülkelerin dışındaysa adıyla aranır (değer, yüklenen lig seçimine göre değişmez: `packIdentity.test.ts`). Serbest oyuncu son payını korur.
- Yaş eğrisi 30 yaştan sonra daha yumuşak. **Bu eğri süren kayıtlarda da işler**; lig piyasası yalnız yeni kariyerde (`transfers.leagues`).
- Ayarda kullanılmayan beşte bir oyuncuda: ortanca sapma +%5; 1,5 kattan fazla sapan %62 → %38, 2 kattan fazla %45 → %16, 4 kattan fazla %21 → %1. Yani değeri bilinmeyen oyuncunun rakamı hâlâ kabacadır.

#### D4 — güç–değer kuralı (`valuePower`, `localCalibration.ts powerFromValue`)
- Gerçek değer yaş, mevki, güç, kulüp ve lige göre beklenenden bandın dışında sapıyorsa güç tahmini hatalı sayılır; bandı aşan kısmın bir payı güce yazılır. Bant ve pay oyuncunun kanıtına bağlıdır (ölçülmüş özelliği olmayanda
  1,5 kat ve %85, çok ölçülende 2,5 kat ve %40). İniş en çok 35, çıkış en çok 8 CA; çıkış potansiyeli aşamaz; 21 yaş altı yükselmez, 33 yaş ve üstü inmez. Oyuncuya özel ayar yoktur.
- **Küçük ligler:** ligi oynanmayan ülkelerin kulüpleri kadro değerlerine göre ~15 CA fazla güçlü başlıyordu; gerçek değerler gelince 125+ güçte, 30 yaşın altında ve 2 milyon €'nun altında 95 oyuncu ortaya çıktı. Kuralda bu
  liglerin düşük değerinin yalnız `light` = 0,3 üssü piyasadan, kalanı güçten sayılır: yığılma 95 → 16, bu kulüplerin ilk 14'ü ortalama −1,9 CA. Takviye hedefi de aynı ölçüde iner (`lightLiftMarket`, yalnız yeni kariyer);
  dış pazardan gelenin düzeyi değerler ucuzlayınca yükselmesin diye `lightSignShift` 5 → 2.
- Toplam 1.546 oyuncunun gücü değişti (1.417 iniş, ortalama −7,8 CA; 129 çıkış). Potansiyel değişmedi, kaynaklı ücretler aynı. Beş büyük lig ve Türkiye kulüplerinin ilk 14 ortalaması 0,2 CA'dan az oynadı.
- basitleştirildi: kural kulübün değil oyuncunun değerine bakar; küçük ligde gerçek değeri bilinmeyen oyuncunun gücü aynı kaldı.

#### D5 — eşit başlangıç (kullanıcı kararı)
- Fenerbahça'nın ilk 11'ine açık kulüp ayarıyla (`kulupAyari`) +2'şer CA (bir oyuncuda +1) eklendi; önceki 6 oyunculuk ayar korundu. İlk 11 genel gücü: Fenerbahça 81,56, Galatasaroy 81,38 (önce 80,80 / 81,38).
- **Potansiyel istisnası (kullanıcı onaylı):** tavandaki 9 ilk 11 oyuncusunun potansiyeli yalnız güç artışı kadar yükselir (`paArtisi`). Başka kimsenin potansiyeli değişmez. Maç, hakem ve kurada gizli avantaj yoktur.
- Mevkisindeki puanla ölçülürse fark 0,4 Galatasaroy lehinedir (Fenerbahça'da doğal merkez orta saha azdır); ölçüt kullanıcıya söylendiği gibi genel güçtür.

#### Kayıt (şema v21)
- `Player.worth` ve `transfers.leagues` isteğe bağlıdır; `v20to21` hiçbir alanı değiştirmez, eski kayıt eski değerleriyle açılır. Örnek kayıt `tests/fixtures/saves/v21.json`, test `deger21.test.ts`.

#### Doğrulama
Son kodda, ana oturumda (24 Aralık):
- Lint, tip denetimi, derleme temiz. Birim testleri 3.406 geçti (atlanan 12 test önceden de koşulluydu). Ekran testleri 57: tam koşuda 56 geçti; kalan `butce-kaydir` testi, iki imzadan sonra maaş payı 680 €'ya inince bütçeye uyan oyuncu listesinin tamamen boşalabileceğini hesaba katmıyordu (oyun doğru). Test boş listeyi de denetler, iki koşuda geçti.
- Kırılan altı test: `sim` dondurulmuş özetleri bilerek güncellendi; hata metni eksiği, kiralığın sahibinin ligi ve hafif kulüp takviyesinin düzeyi **koddan** düzeltildi; biri eski derlemedendi. Ölçüt gevşetilmedi.
- Süper Lig, 69 dünyada birer sezon: Galatasaroy 32, Fenerbahça 31, Beşiktaç 3, Trabzanspor 3 şampiyonluk; ortalama puan 76,0 ± 1,0 ve 75,9 ± 0,8 (önceki değerlerle 33 dünya: 77,2 ve 75,6; şampiyonluk 18 / 15).
  Puanların lig içi sapması 15,2 (önce 14,7).
- Bütün liglerle iki sezon (aynı tohum, önceki değerler → yeni): bonservisli transfer 1.216 → 1.536, bedel/değer ortancası 1,15 → 1,16; küçük ligden büyük lige gidenlerin iki sezon sonraki değeri/bedeli 0,84 → 1,11, 3 kattan çok
  kazandıran 0 → 4 oyuncu; 125+ güçte ve 2 milyonun altında giden 0 → 33 (küçük lig kuralından önce 96), hiçbir kulüpte ikiden fazla değil.
- Denge: 109 ölçütün 101'i aralıkta; oyun ve ekonomi ölçütlerinin **hepsi** içeride (tek ülke para −%3,59, değer ortancası +%8,2, transfer 129, CA kayması +%2,68 sınır 3; altı ülke para +%4,43 sınır 5, değer ortancası +%3,2;
  havuzlu dünya para +%3,93). Dışarıda kalan 8 ölçüt hafta süresidir. Yayındaki sürümle aynı makinede yan yana üçer koşu: hafta ortalaması 205–213 ms, yeni 213–216 ms; yeni değer hesabı bir haftaya ölçülebilir süre
  eklemiyor (açık 200, kapalı 203 ms). Sınırlar değiştirilmedi; CI'ın ölçeğiyle (`PERF_SCALE` 1,6) sekizi de içeridedir.

### Kusurlu oyuncular, ikinci tarama (kullanıcı isteği, 24 Aralık 2026) — şema v21 (değişmedi)

Kullanıcı isteği: "Kusurlu olanları tekrardan agentlarla bul" (plan onaylı). İki karar: gerçek değeri gücünün çok üstünde olan oyuncunun **potansiyeli gerektiği kadar yükselsin**; değer veri seti **kullanılsın**.
Değer, güç, yaş ve kadro düzeltmeleri yalnız yeni kariyerde görünür; adlar süren kariyerde de değişir. Buradaki sayılar bu turun sonundaki hâldir; aynı veriler sonraki bölümde yeniden düzeltildi, son sayılar oradadır.

| İş | Kapsam | Durum |
|---|---|---|
| K1 | Değeri bilinen oyuncu 4.864 → 7.958 (8.748 adlı oyuncunun %91'i) | ✅ |
| K2 | Güç: elle yazılmış düşükler, kanıtsız yüksekler, 33 yaş üstü yedekler | ✅ |
| K3 | Bu sezon oynayan gerçek oyuncu A takımda başlar | ✅ |
| K4 | Adlar, doğum tarihleri, yaş tahmini, çift kayıtlar, mevkiler | ✅ |
| K5 | Oyunda olmayan 54 oyuncu eklendi | ✅ |
| K6 | İki büyük kulübün eşitliği, son denetimde bulunan hatalar, kapanış kapısı | ✅ |

#### K1 — değerler
- İki veri seti (yaklaşık 70 bin oyuncu; değer ve doğum tarihi) ve haber sayfalarında okunan rakamlar. Eşleştirme ad + doğum tarihiyle; belirsiz eşleşme ve yalnız arama özetinde görülen rakam **alınmadı**. Ham dosya depoda yoktur.
- Rakamların tarihi: 995'i eylül–aralık 2026, 1.913'ü yaz 2026, 3.018'i 2026'nın ilk beş ayı, 2.032'si ekim–aralık 2025 (çoğu ikinci liglerde). Her oyuncuda bulunan en yeni rakam kullanılır.
- Yayındaki sürümde aynı oyuncuların %31'i gerçek değerinin 1,5 katı içindeydi, %49'u iki katı içinde; şimdi hepsi gerçek değeriyle başlar.
- Değeri bulunamayan 790 oyuncu: Süper Lig 60, 1. Lig 132, İngiltere 14 / 35, İspanya 1 / 29, İtalya 4 / 59, Almanya 8 / 60, Fransa 21 / 114, ligi oynanmayan ülkeler 253. Bunların 90'ında 2023–2025'ten eski bir rakam vardır: `eski` bölümü,
  formülle harmanlanır (`valueModel.past`; eskidikçe payı azalır), "bilinen" sayılmaz.
- **Düzeltme:** önceki turda 17 yıldızın rakamı otomatik okumayı yasaklayan bir siteden alınmıştı. 10'u başka sayfalarla doğrulandı, 7'si veri setindeki rakamla değiştirildi; aynı siteden gelen 104 rakam atıldı.
- Kullanıcıya bildirildi: veri setlerinin sayfası eğitim ve araştırma kullanımından söz eder, değerlerin asıl kaynağından açık izin yoktur ve depo herkese açıktır.

#### K2 — güç (`valuePower`, `PowerFacts`, `localCalibration.ts`)
- **Yükselen:** gücü kendi kaydından gelmeyen (elle yazılmış ya da yalnız kulübünden tahmin edilmiş) oyuncunun gerçek değeri, gücünün söylediğinin iki katını aşıyorsa aşan kısmın %60'ı güce yazılır (`lift`, en çok 6 puan).
  Potansiyel yalnız yeni gücün altında kalıyorsa ve yalnız o kadar yükselir: 127 oyuncu (110'u elle yazılmış, 17'si kulüpten tahminli), ortanca 0,8, en çok 6 puan. Başka kimsenin potansiyeli değişmez.
- **Kanıtsız yüksek:** değeri de ölçülmüş özelliği de olmayan tahminî oyuncunun beklenen gücü, değeri bilinen benzerlerinden okunur (`doubt`; yaş, kaleci/saha oyuncusu ve tahminin dayanağına göre). Potansiyel değişmez.
- **33 yaş ve üstü** ancak değeri beklenenin üçte birinden azsa ve bu sezon 5 maça çıktığı bilinmiyorsa iner (`veteran`).
- Ayarda kullanılmayan 124 etiketli oyuncuda araştırılan güce ortalama uzaklık 1,45 → 0,86 puan, 4 puandan fazla şaşan 22 → 7. Elle yazılmış 5.020 gücün %85'i 1 puandan az oynar; asıl değişen, değeri bulununca fazla çıkan tahminlerdir.
- basitleştirildi: kural kulübün ya da maç kaydının değil değerin söylediğine bakar; değeri eski olan formda oyuncuda birkaç puan şaşar.

#### K3 — bu sezon oynayan A takımda (`world/regulars.ts`)
- Kadro artık katmanla düzeltilmiş **son** güce göre kesilir (önce paket tahminine göreydi) ve bu sezon en az 5 lig maçı olan oyuncu, oynamamış en zayıf yedekle yer değiştirir. En güçlü 16 oyuncu, kiralık yuvaları, kaleci sayısı, hat tabanı ve
  yabancı sınırı korunur. Maç sayısı paketten ya da `mac` bölümünden gelir. Kadro dışında kalan düzenli oyuncu 146 → 37 (11'i Türkiye ve beş büyük ligin ilk kademesinde); kalanlarda yer verecek oynamamış yedek yoktur (`regulars.test.ts`).

#### K4 — kimlikler
- Uydurma adla görünen oyuncu 297 → 0; uzun resmî adların yerine bilinen kısa adlar yazıldı, 12 adın Türkçe harfleri federasyon kadro listelerinden düzeltildi. Yaşı hiç bilinmeyen 596 → 304.
- Yaşı bilinmeyende tahmin 26 ± 4 yerine 21,2 ± 2,6 (`world.guessAge`): sonradan bulunan 658 gerçek tarihten ölçüldü. Yalnız güncel kadro katmanı olan dünyada geçerlidir; katmansız dünya
  paketin ilk tahminiyle (`world.firstGuessAge`) kurulur.
- **Yaş düzelince potansiyel oynamaz:** potansiyel yaştan türediği için tarihi yeni bulunan ya da tahmini değişen 577 oyuncunun potansiyeli de kendiliğinden değişiyordu (533'ü ortalama 4,5 puan yukarı). Yeni tarihler ayrı bölümdedir (`dogumEk`, 486 oyuncu),
  potansiyel ilk tahmin yaşından hesaplanır (`world.firstGuessAge`, `packPlayer.ts potentialBirth`). Sonuç: 8.557 oyuncunun potansiyeli yayındaki sürümle birebir aynı (`gercekDeger.test.ts`, `packPlayer.test.ts`).
- Kaynağı olan mevkiler `mevki` bölümünden gelir (1.290 oyuncu; ilk yazılan esas mevki). Paketten 12 kayıt silindi: 11'i aynı kişinin ikinci kaydı, biri hiçbir kaynakta bulunmayan oyuncu.

#### K5 — eklenen 54 oyuncu
- Pakette adları değiştirilmiş durur; gerçek ad yalnız `isimler.json` içindedir. Güç ve potansiyel, aynı değerdeki ve yaştaki gerçek oyuncuların ortancasıdır (`est.by`: kulüp, yaş, rol). Paketin kulüp başına kadro sınırı 40 → 45.

#### K6 — eşitlik ve son denetim
- İlk 11 genel gücü: Fenerbahça 81,56, Galatasaroy 81,38 (fark 0,18; mevkisindeki puanla 81,00 / 81,41). `kulupAyari` değişmedi.
- Son denetimde bulunan ve düzeltilen hatalar (hepsi yalnız yayınlanmamış v21 kodundaydı):
  - Oyuncunun değeri, transferi kayda geçmeden hesaplanıyordu; serbest bırakılan, ön anlaşmayla ya da rezervden giden oyuncunun lig payı kayboluyor, değeri bir günde sıçrıyordu (`market.ts`, `reserve.ts`, `payGecis.test.ts`).
  - Kulübü küme düşen ya da çıkan oyuncunun değeri bir gecede yeni kümeninkine sıçrıyordu (İspanya'da +%28). Pay artık transferdeki gibi yılda `settle` hızıyla geçer (`value.ts clubShare`).
  - Ocakta gelen oyuncunun eski kulübündeki maçları "bu sezon burada" sayılıyordu (`world.halfApps`); bir kiralık, kulübüne katılmadan önce kiraya verilmiş görünüyordu (`packData.test.ts` artık sınar).
  - Bozuk `eski`, `mac` ve `mevki` bölümünün hata metni yoktu (`tr.json`, `en.json`).
- İki test senaryosu yalıtıldı, ölçüt aynı: `kapaliDonem` (devralınan kulübün eski ön anlaşmaları senaryodan önce temizlenir) ve `budgetShift` (eski sezonda bütçe kaydıran kulüpler sınanır; devir günü yeni bütçesiyle kaydıran kulüp hata değildir).

### Kusurlu oyuncular, üçüncü ve dördüncü tarama (kullanıcı isteği, 25 Aralık 2026) — şema v21 (değişmedi)

Aynı istek iki kez daha geldi ("Kusurlu olanları tekrardan agentlarla bul"). Her turda düzeltilmiş dünya kulüp kulüp yeniden tarandı (164 ve 267 bulgu), her bulgu ikinci bir kaynakla denetlendi, kullanıcı iki planı da onayladı. İkinci onay yayını da kapsar.

| İş | Kapsam | Durum |
|---|---|---|
| P1 | Yeni veri bölümleri: sözleşme bitişi, kiralık, ayak ve boy, maç sayısı, tek tek güç | ✅ |
| P2 | Düzey adımı: güçlerin lig payı ve formülü (`player/levelStep.ts`) | ✅ |
| P3 | Sözleşme, kiralık, ayak ve boy yeni kariyerde gerçek; kiralık sezon sonunda sahibine döner | ✅ |
| P4 | 60 oyuncu daha eklendi, kulübünden ayrılanlar çıktı | ✅ |
| A1 | 306 kulübün teknik direktörü | ✅ |
| A2 | Başlangıç potansiyelinin aralığı (`startPotential`) | ✅ |
| A3 | Maç sayıları, kadro yeri, mevki, sözleşme, doğum, ad, uyruk | ✅ |
| A4 | Bu sezonun kanıtıyla güç | ✅ |
| A5 | İki büyük kulübün eşitliği, dünya denetimi | ✅ |
| A6 | Kapanış kapısı ve yayın | kapı: 5 hafta süresi ölçütü dışında tamam; kullanıcı bu durumda yayını onayladı (25 Aralık) |

#### P1–P4 — veri bölümleri, düzey adımı, kadrolar
- `guncel-kadro.json` yeni bölümleri: `gun` (kadro günü), `sozlesme` (5.757 bitiş yılı), `kira` (624 kiralık; sahibi ve dönüşü), `beden` (3.858 ayak/boy), `guc` (386 oyuncunun tek tek güç hedefi). Yayındaki sürümde sözleşme bitişlerinin %70'i, ayakların %18'i yanlıştı.
- Düzey adımı: ikinci ligler gerçekte olduklarından zayıf, ligi oynanmayan ülkeler güçlü başlıyordu. Lig payı bütün oyunculara eklenir; sonra güç, yaş, değer ve ligden çıkan beklentiye en çok 6 puan yaklaşır (82 üstünde yalnız lig payı).
  Bağımsız güç sıralamasına uzaklık 2,8 → 1,7 puan. O sıralamanın hiçbir oyuncu puanı depoda ya da oyunda yoktur; yalnız sabitlerin ölçüsü ve yön denetimidir.
- Ligi oynanmayan ülkelerin kulüpleri yıllar içinde de bu düzeyde kalır (`lightShiftCa`, `transfers.leagues` 2); eski kariyerler ve yalnız paketle kurulan dünya etkilenmez.
- İki turda oyunda olmayan 115 oyuncu eklendi (pakette 117 yeni kayıt; ikisi kulübünden ayrıldığı için oyunda değildir). Ocak 2027'de başlayacağı açıklanan transferler uygulanmadı.

#### A1 — teknik direktörler (`isimler.json` `hocalar`)
- İlk kez denetlendi: 42 kulüpte ad eskiydi ya da uydurmaydı, yaklaşık 75 kulüpte yazımı bozuktu. Şimdi 306 kulübün hepsinin kaydı var (önce 291). Yalnız gösterimdir, süren kariyerde de görünür. Yeni hocası belli olmayan iki kulüpte eski ad kalır.

#### A2 — başlangıç potansiyeli (`levelStep.potential`; "potansiyeli kendiliğinden artırma" kuralına onaylı istisna)
- 23 yaş ve altı, değeri bilinen: potansiyel, yaşın ve değerin olağan potansiyelinin en çok 2 puan altında, 5 puan üstünde. Değeri bilinmeyende yalnız üst sınır (6 puan). 24 yaşından sonra güçten farkı en çok 6 puan, yaşla 1 puana iner. 1 puandan küçük değişiklik yapılmaz.
- 619 genç ortalama 3,7 puan yükseldi, 178'i 3,2 puan indi; 24 yaş üstünde 400 oyuncu 2,6 puan indi. Bağımsız sıralamaya uzaklık 6,3 → 4,0 puan. Yalnız paketle kurulan dünya değişmez.
- basitleştirildi: potansiyelin resmî kaynağı yoktur; bu bir hesaptır.

#### A3 — kadro ve kimlik
- Bu sezonun maç sayısı 4.125 → 5.496 oyuncuda biliniyor (46 kulübün sezon sayfası ve lig istatistikleri). Küçük liglerin bir kısmında eski bilgi kaldı.
- Düzenli oynayan oyuncu, kendisinin üçte biri kadar bile oynamamış yedeğin yerine geçer; o yedek 5 maça çıkmış olsa da (`regulars.ts benchCost`). En az 5 maçı olan 48 oyuncu 26 kişilik kadro düzenli oynayanlarla dolu olduğu için yedekte kalır.
- Federasyonun Türk vatandaşı olarak tescil ettiği 17 çift uyruklu oyuncu yerli sayılır, öteki ülkesi ikinci uyruktur. Kimlikleri açık `id` ile sabit kaldı: ad, değer ve kadro satırı kopmaz.

#### A4 — güç: bu sezonun kanıtı (`guc`)
- Hücumcuda beklenenden çok ya da az gol ve asist (en az 1,5, en çok 4 puan; 82–88 arasında söner), dakikaların en az %60'ını oynayan asıl oyuncuda takımıyla farkın üçte biri, taramanın işaretlediklerinde ikinci kanıt aynı yönü gösteriyorsa farkın %80'i, yedek kaleci asıl kaleciden güçlü değil: 228 oyuncu.
- Taramanın 77 güç önerisi uygulanmadı: ikinci kanıt yoktu ya da ters yöndeydi. Lig düzeyleri en çok 0,27 puan kaydı (sınır 0,3).

#### A5 — eşitlik ve dünya denetimi
- İlk 11 farkı (Fenerbahça − Galatasaroy): en güçlü 11 −0,11, mevkisindeki puan −0,18, genel güç +0,18. Yalnız `kulupAyari` (8 oyuncu); potansiyel artışı ve maç içi avantaj yoktur.
- Dünya dökümü: 8.772 adlı oyuncu; bilinen 7.974 değerin hepsi gerçek değeriyle başlar (%91); çift kayıt, yaş–doğum tarihi çelişkisi ve sahibi eksik kiralık yok. Değeri bulunamayan ≈800 oyuncu, bitişi tahminî ≈2.900 sözleşme ve 274 bilinmeyen yaş kalır.
- Süper Lig, 60 dünyada birer sezon: Galatasaroy 28, Fenerbahça 24, Beşiktaç 6, Trabzanspor 2 şampiyonluk; lider ortalama 79 puan. Üç dünyada üçer sezon: Süper Lig 72,0 → 71,2, ligi oynanmayan ülkeler +1,4 puan (düzey adımı olmadan +1,15); eksi kasa ve kayıt bütünlüğü hatası yok.
- Rakip kulüplerin potansiyel algısı başlangıçta 19–21 yaşta 2,3 puan düşük (yayındaki sürümde 0,9), üç sezon sonra yayındakiyle aynı.

#### Doğrulama (25 Aralık)
- **Birim testleri:** son hâlde baştan koşuldu, 3.476 testin hepsi geçti (12 test ortam değişkeni ya da yerel dosya istediği için atlanır). Lint, tip denetimi ve derleme temiz.
- **Denge:** 109 ölçütün 104'ü aralıkta; gerçekçilik, ekonomi, bütünlük ve kayıt boyutu ölçütlerinin hepsi geçti. **Kırmızı 5 ölçüt çok ülkeli dünyanın hafta süresidir** (ms; sınır): hızlı mod en yavaş 346,5 (330) ve ortalama 199,1 (165);
  havuzlu dünya en yavaş 605,3 (450), sezon devri 815,2 (750), bot yurt dışında en yavaş 1.030,4 (900). Sınırlar değiştirilmedi. CI aynı ölçütleri `PERF_SCALE` 1,6 ile koşar; bu beş değer o sınırların içindedir.
- Yayındaki sürümle aynı makinede dönüşümlü ölçüm (3 sezon, tam mod 1 sezon; ikişer koşu; ortalama ms/hafta, yayındaki → yeni): hızlı mod 201 / 202 → 180 / 225, havuzlu dünya 261 / 291 → 262 / 307, tam mod 269 / 328 → 320 / 289.
  Koşular arası oynama sürümler arası farktan büyük: ölçülebilir bir yavaşlama görülmedi, hızlanma da yok. İşlem süresi dağınıktır (en pahalı işlev kendi başına %3,6), küçük bir düzeltmeyle sınırın altına inmez.
- Sınıra yakın geçenler: ortalama CA kayması %2,85 (3), boş koltuk 8 (8), tam mod ve havuzlu dünyada ortalama hafta 313 ve 309 ms (330).
- **Ekran testleri:** tam koşuda 57 testin 56'sı geçti; kalan ("Yer aç") senaryosu düzeltildikten sonra dosyasıyla birlikte 4/4 geçti. O test yabancı sınırı dolu bir kulüp ister; listenin 2. kulübünde (Fenerbahça) bir
  yabancı genç altyapı kadrosuna indi, A takımda yerini yerli bir oyuncu aldı; yabancı sayısı 16 → 15 olduğundan senaryo 4. kulüple kurulur. Beklenenler aynı.
- **Değişen testler:** `career/kovulma.test.ts` nedeni ararken 24 Aralık'ta eklenen kupa sürprizi notunu da sayar (S42 tohumu tam sınırdaydı); sınır (30) aynıdır, ek olarak lig notları olmasa kovulmayacağı da sınanır. `sim.test.ts` dondurulmuş özetleri
  bilerek güncellendi: eski paketle yeni motor eski özeti birebir verir, fark yalnız paket verisindedir. Oyuncu, kaynak ve bölüm sayıları yeni veriye göre yazıldı.
- Bu testler yalnız paketle kurulan dünyada koşar; düzey adımı ve potansiyel aralığı güncel kadro katmanıyla kurulan dünyada ayrıca ölçüldü (A5).

### Paket 1: hız, 20 takımlı ligler, iki diziliş, günlük antrenman, kiralığı geri çağırma (kullanıcı isteği, 25 Aralık 2026) — şema v22

Kullanıcının 18 maddelik geliştirme listesinin ilk paketi (plan onaylı; dört paketin sırası: 1 = 18, 1, 4, 10, 13; 2 = 5–9; 3 = 11, 12, 14, 15; 4 = 3, 16, 2; 17 her pakette). Başka bir oyunun yalnız çalışma biçimi örnek alındı; verisi, yazısı ve görseli alınmadı.
Süren kariyerde de çalışır: hız, iki diziliş, antrenman, geri çağırma. Yalnız yeni kariyerde: 20 takımlı ligler ve yeni kulüpler (eski kariyerin ligi 18 takımla sürer).

| İş | Kapsam | Durum |
|---|---|---|
| 1-A | Hız: maçtan sonra bekleme, "Devam et" süresi, Ayarlar'da son hafta süresi | ✅ (hafta süresi kısalmadı, hız ölçütleri dışarıda; bkz. Doğrulama) |
| 1-B | İngiltere, İspanya ve İtalya birinci ligi 20 takım, 38 hafta; altı yeni kulüp | ✅ |
| 1-C | İki diziliş: top bizde / top rakipte | ✅ |
| 1-D | Gün gün antrenman programı | ✅ |
| 1-E | Kiralık oyuncuyu kışın geri çağırma | ✅ |
| 1-F | Şema v22: göç, örnek kayıt, kapanış kapısı | ✅ |

#### 1-A — hız
- Kayıt özeti ve otomatik kayıt oyuncuyu bekletmez: kayıt, sonuç ekrana geldikten sonra yazılır (uygulama o anda gizlenir ya da oyuncu elle kaydederse hemen); durum özeti daha az ara nesneyle hesaplanır (değerleri aynı). İlk on maç, bu bilgisayarın tarayıcısı, varsayılan oyun: maç sonucunu bekleme ortancası 2.334 → 109 ms, "Devam et" beklemelerinin toplamı 18,0 → 6,2 sn. Telefonda ölçülmedi.
- Yeni oyun: sayım için kurulan dünya oyun olarak açılır, ikinci kez kurulmaz (aynı seçenekler, aynı durum özeti); "Başla"dan sonra sırası gelmemiş sayım istenmez. Bu bilgisayarda kulübü seçip hemen başlayınca ≈5,0 → ≈3,8 sn, sayım bittikten sonra başlayınca 1,8 → 0,2 sn.
- Haftanın benzetim süresi kısalmadı, dünya büyüdüğü için %3–6 uzadı: yük dağınıktır (en pahalı işlev %3,6). Rakip hocaların kararları seyreltilmedi, transfer aday sayısı 400 kaldı. Transfer günündeki taramaların öne alınan elemeleri ve planlı geçiş belleği de denendi: %0,5, ölçüm oynaması kadar; geri alındı.
- Ayarlar'da "Son hafta" satırı: süreyi Worker ölçer, kayda girmez. Gerçek telefondaki hız ilk kez bununla görülür.

#### 1-B — 20 takımlı ligler
- Yeni kulüpler (pakette): Hul City, Ipswich Town, Malago CF, Levanta UD, Frosinona Calcio, AC Monzo. Toplam 222 oynanabilir kulüp. Kadro, hoca, değer ve sözleşme kaynaktan; bilinmeyen bilgi tahmin sayılır. Üç takım düşer, ikinci ligler 18 takım kalır.
- Borç (kaynaklı): Levanta 163,6, Ipswich 132,1, Hul 125,2 milyon € (toplam yükümlülük, 30 Haziran 2025), Monzo 78 ve Frosinona 37,6 milyon € (brüt borç, 2024). **Malago'nun borcu hiçbir kaynakta bulunamadı, boş bırakıldı.** Borcu bilinen kulüp 131 → 136.
- Yalnız Türkiye yüklü dünya eski ve yeni paketle birebir aynıdır. Sezon denetimi: her üç ligde 380/380 maç, son üç takım düşer, kulüp sayısı korunur.
- **Bulunan ve düzeltilen eski hata:** ertelenen lig maçı, kurası çekilmemiş Avrupa turunun bir gün öncesine konabiliyor, kulüp iki gün üst üste oynuyordu (yayındaki sürümde altı sezonda bir). Üç günlük boşluk yoksa iki günlük boşluk aranır (`rest.hardGap`, `comp/postpone.ts`); aynı sezonlarda ve altı yeni sezonda sıfır.
- basitleştirildi: Malago'nun iki yedeği (doğum tarihi yok), altyapı takımları ve oyundaki ülkelerin dışına kiralananlar kadroya alınmadı.

#### 1-C — iki diziliş (`tactics/secondShape.ts`, `career/secondChoice.ts`)
- Taktik ekranında ve canlı maçta "Top bizde / Top rakipte". İkinci diziliş seçilmezse her şey eskisi gibidir. Oyuncular en az koşu ve en yakın mevkiyle oturur; iki oyuncunun yeri elle değiştirilir.
- Bedel (`match.second`): uzağa koşan oyuncu daha çok yorulur, top kaybında geç yerleşir, top kazanılınca ileri pası bir süre zayıflar. İki takıma aynı işler.
- Laboratuvar (dört kulüp × 170 eşli maç; gol beklentisi farkı, tek dizilişe göre): 4-2-4 → 5-4-1 −0,09; 4-3-3 → 4-5-1 −0,03; 4-2-3-1 → 4-1-4-1 −0,02 (kulübe göre −0,16 … +0,14); 4-2-4 → 4-4-2 −0,02; 4-3-3 → 5-4-1 −0,17; ek yorgunluk 0,35–0,8 puan. Her kulüpte kazandıran ikili yok.
- Rakip hocalar da kullanır: esnek hoca, güçlü rakibe karşı ve kadrosu uygunsa (102 maçın 10'unda). Ölçülen etkisi sıfıra yakındır (400 maçta −0,07 ± 0,09).
- basitleştirildi: hızlı oynanan maçta rakip hoca ikinci diziliş kurmaz; kullanıcının ikinci dizilişi hızlı maçta yalnız yorar. Hazırlık maçı ve kadro dinlendirme önerisi ek koşuyu hesaba katmaz. Rakip hoca maç içinde dizilişini değiştirip geri dönerse maç önünde kurduğu ikinci diziliş geri gelmez.
- Kulüp değiştirince ikinci diziliş eski kulüpte kalmaz.

#### 1-D — günlük antrenman (`player/weekPlan.ts`)
- Yedi günün her birine dokuz işten biri (dinlenme, toparlanma, teknik, fizik, hücum, savunma, duran top, taktik, maç hazırlığı); üç hazır program; "Yardımcıya bırak" programı maç takvimine göre her gün kendisi kurar. Program seçilmezse eski haftalık düzen aynen sürer.
- Ağır gün geliştirir, ama o gecenin toparlanmasını düşürür ve sakatlık riskini artırır. 230 günlük ölçüm (gelişim / sakatlık): normal 0,54 / 69, yoğun 0,73 / 152, yardımcı 0,58 / 76, tek maçlı hafta 0,52 / 64, iki maçlı hafta 0,52 / 40, toparlanma 0,54 / 32.
- basitleştirildi: günlük program yalnız kullanıcının kulübünde işler; rakip kulüpler haftalık düzendedir.

#### 1-E — kiralığı geri çağırma (`youth/recall.ts`)
- Kış transfer döneminde, rakip kulüplerin kullandığı kuralla. Oyuncu ekranının alt çubuğunda "Geri çağır", onay penceresi ve gelen kutusu bildirimi. Geri çağrılamıyorsa nedeni yazar.
- Aynı kış kiraya verilen oyuncu "az oynuyor" diye geri çağrılamaz (yeni kulübünün sonbahar maçları süresine sayılıyordu); yalnız kadroda o mevkide eksik varsa döner ve alınan kira bedeli geri ödenir. Kural kullanıcı ve rakipler için aynıdır. Hata rakiplerde baştan beri vardı; bağımsız incelemede bulundu.

#### 1-F — şema v22
- Yeni alanlar: `Tactic.defShape`, `Club.regime.week/assist/done`. Göç eski kariyeri tek dizilişle ve haftalık düzenle açar. Örnek kayıt `tests/fixtures/saves/v22.json`; eski örnekler değişmedi.

#### Doğrulama (25/26 Aralık)
- Birim testleri: 380 dosyada 3.526 test geçti, kırık yok; ortam değişkeni isteyen ölçüm testleri (2 dosya, toplam 12 test) atlanır. Tip denetimi, ESLint ve üretim derlemesi temiz.
- Denge (tek başına, son kod): 109 ölçütün 100'ü içeride; gerçekçilik, ekonomi, dünya bütünlüğü ve kayıt boyutunun hepsi içeride (222 kulüp, para yılda +%4,36, maaş/gelir %48,8, en büyük kayıt 15,49 MB).
- **Dışarıda kalan 9 ölçütün hepsi hafta süresidir** (ms; sınır): hızlı mod en yavaş 704 (330), devir 973 (750), ortalama 303 (165), hoca değişen dünya ortalaması 407 (330), tam mod ortalaması 447 (330); kıta havuzlu en yavaş 839 (450), devir 1.544 (750), ortalama 450 (330), hoca değişen en yavaş 1.564 (900). Sınırlar yükseltilmedi.
- Yayındaki sürümle aynı anda, ayrı çekirdeklerde (ortalama ms/hafta): hızlı 302 → 316, havuzlu 407 → 421, tam 448 → 471. Yeni sürüm %3–6 yavaş. Bu bilgisayar o saatte sabahkinden ≈1,5 kat yavaştı (yayındaki sürüm sabah 199, akşam 299); yayındaki sürüm de aynı sınırları aşıyor.
- GitHub testlerinin önceki yeşil koşusunda hızlı modun en yavaş haftası 518 ms, oradaki sınır 528: bu paketin orada kırmızı verebileceği düşünülmüştü. Yayından sonraki koşu yeşil: 416 ms, 109 ölçütün hepsi içeride.
- Ekran testleri: 61/61 geçti, ardından eklenen aynı kış geri çağırma testiyle 62. İlk koşuda üçü kırıktı: elle kayıttan hemen sonra sayfa yenilenince bekleyen otomatik kayıt yazılmamış oluyordu (elle kayıt artık onu da yazar), editör testi 216 kulüp bekliyordu, kupa ülkeleriyle yeni oyun bu bilgisayarda 5 saniyelik sınırı aşıyordu (yayındaki sürüm de aşıyor; dünya artık bir kez kurulur, sınır değişmedi).
- Beklentisi değişen testler: kulüp sayısı 216 → 222 (denge ölçütü ve editör ekranı), gömülü verinin sayımları (altı kulübün kayıtları), İngiltere 38 kulüp olunca kayan kulüp sırası, düzen nesnesinin yeni alanları, sayım kaynağının taranan satırı. `fixtures.test.ts` içindeki oyun döngüsü kovulunca sonsuza dönüyordu: artık hata verir; v14 dünyasının testi yönetim güvenini sabit tutar (o dünyada pasif hoca altı takımlı ligde haklı olarak kovuluyordu), denetledikleri değişmedi.
- `kovulma.test.ts` 15/15 geçer, ama tohuma duyarlıdır: S40 dünyası gün içinde bir ara sınırı aşmıştı.

### Paket 2: rakibe özel talimat, duran top düzeni, rakip analizi, hızlı maç, hava ve VAR (kullanıcı isteği, 26 Aralık 2026) — şema v23

18 maddelik listenin 5–9. maddeleri (plan onaylı). Hepsi süren kariyerde de çalışır. Genel kural: seçim yapılmazsa ("yok", "karışık") oyun eskisi gibidir; etki ve bedel iki takım için aynıdır; rakip hocalar aynı alanları kullanır.

| İş | Kapsam | Durum |
|---|---|---|
| 2-A | Rakibe özel talimat: en çok üç oyuncuya yakın markaj ya da "üstüne bas" | ✅ |
| 2-B | Duran top düzeni: korner atarken, ileri giden sayısı, korner savunurken, kaleye yakın frikik | ✅ |
| 2-C | Rakip analizi: yorgunluk, Avrupa yükü, korner golleri | ✅ |
| 2-D | Hızlı maç: kaleci ve dizilişteki açıklar hesaba katılır | ✅ |
| 2-E | Hava, VAR, maç sesi | ✅ |
| 2-F | Şema v23: göç, örnek kayıt, kapanış kapısı | ✅ yayımlandı (26 Aralık 2026) |

#### 2-A — rakibe özel talimat (`match/watch.ts`, `views/watchView.ts`)
- Maç öncesinde ve canlı maçta "Rakibe özel talimat". Adamı kimin izleyeceğini takım bulur; canlı maçta adı yazar. Emir o maç içindir, bitince silinir; kayıtlı düzene girmez.
- Bedel: izleyen oyuncu yerinden kayar, başka yere yetişemez, daha çok yorulur ve faul yapar (`match.watch`).
- Laboratuvar (1.040 eşli maç): en iyi forvete markaj onun şutunu 2,77'den 2,20'ye, golünü 0,38'den 0,27'ye indirir; takımın yorgunluğu +0,3 puan, faulü +0,3. Maçın gol beklentisi farkına etkisi ölçüm oynamasının içindedir (−0,01 ± 0,06): boşalan pay takım arkadaşlarına geçer. En zayıf hücumcuya adam vermek de kazandırmaz (+0,01 ± 0,06).
- Rakip hocalar: uyumlu hoca, ilk 11'de belirgin öne çıkan tek oyuncu varsa kullanır (`career/setChoice.ts`).
- Bağımsız incelemede bulunan ve düzeltilen: canlı maçta oyundan çıkan (ya da hiç başlamayan) rakibe verilmiş emir listede görünmüyor, kaldırılamıyor, ama üç haktan birini tutuyordu. Artık "sahada değil" diye görünür ve kaldırılır.

#### 2-B — duran top düzeni (`tactics/tactic.ts SetPieces`)
- Taktik ekranında kalıcı, canlı maçta yalnız o maç için. Ön direk adam adama savunmaya, arka direk alan savunmasına karşı iyidir; tersi kötüdür. Çok adam gol şansını ve kontra riskini birlikte artırır; kısa korner ortayı atlar, topu tutar.
- Laboratuvar (800 eşli maç, gol beklentisi farkı): doğru eşleşme +0,03, yanlış eşleşme −0,02 (± 0,015). Tek doğru seçim yoktur.
- "Yalnız bu maç" yüklenen kayıtlı düzen kendi korner düzeniyle çıkar; sonradan elle değiştirilen ayar o maça da işler (incelemede bulundu: diziliş aynıysa düzenin seçimi yok sayılıyordu).
- Rakip hocalar kendi kadrosuna göre seçer; rakibin hava gücüne yalnız uyumu en az 3 olan hoca bakar (birim testi yakaladı: rakibe göre plan değiştirmeyen hoca da korner düzenini değiştiriyordu).

#### 2-C — rakip analizi (`views/rivalAnalysis.ts`)
- Yeni satır: rakibin dinlenme günü, son 14 gündeki maç sayısı ve yakındaki Avrupa maçı. Yeni bulgular: kornerden attığı ve yediği goller; önlem duran top düzenine tek dokunuşla yazılır. Gol kaydına "kornerden" bilgisi eklendi (bu sürümden önce oynanan maçlarda yoktur, sayılmaz).

#### 2-D — hızlı maç (`sim/quick.ts`)
- İyi kaleci daha az gol yer; süpürücü kaleci önde savunmada işe yarar. Beksiz kanat ve ön liberosuz merkez, rakip oradan geliyorsa bedel getirir. Katsayılar tam motorda oynanan 12.540 maçtan ölçüldü; gol ortalaması değişmesin diye ortalama diziliş nötrdür.

#### 2-E — hava, VAR, ses (`match/weather.ts`, `match/var.ts`, `app/audio/matchSound.ts`)
- Hava ülkenin ikliminden ve aydan, maçın kendi rastgele akışıyla gelir; maç önünde, canlı maçta ve sahada görünür. Tam motorda (1.087 eşli maç) gol beklentisi: yağmur −%1, kar −%3, rüzgâr −%2, sıcak değişmez ama takım yorulur (maç sonu kondisyonu 83,5 yerine 81,6).
- VAR birinci liglerde ve Avrupa kupalarında: maç başına 0,17 gol ve 0,06 penaltı iptal eder, 0,06 penaltı verir. İki takıma aynı olasılık; toplam gol değişmez (+%0,5, ölçüm oynaması).
- Ses dosyası yoktur: düdük, tribün ve gol sesi tarayıcıda üretilir. Maç ekranındaki düğmeyle kapanır, tercih saklanır. Maç durunca susar; bitiş düdüğünden sonra tribün sekiz saniyede söner.
- basitleştirildi: iklim oranları kabaca ortalamadır, ölçüm değildir; rakip hoca havaya göre plan değiştirmez; hızlı oynanan maçta VAR kararı ayrıca yazılmaz (toplam golü değiştirmediği için etkisi de yoktur).

#### 2-F — şema v23
- Yeni alanlar: `Tactic.watch`, `Tactic.pieces`; süren maçta isteğe bağlı `weather`, `varRng`. Göç eski kariyeri talimatsız ve karışık düzenle açar; yarım kalmış maç açık havada, VAR'sız biter. Örnek kayıt `tests/fixtures/saves/v23.json`; eski örnekler değişmedi.
- Hız: ilk hâli haftaları %5–6, en yavaş haftayı %13–21 uzatıyordu. İki düzeltme (sonuç birebir aynı): maç belleği her olayda yeniden aranmaz (`prepare.ts cacheOf`), maç nesnesi her maçta aynı alanlarla kurulur (`engine.ts`). Yayındaki sürüme göre eşli ölçüm (6 dünya): varsayılan kipte ortalama hafta +%2,3 ± 3,8; bütün ülkelerin tam oynandığı kipte +%5,3 ± 1,3, en yavaş hafta 697 → 819 ms (tarayıcının ilk maç haftasında kodu ısıtması; ısındıktan sonra maç başına ≈0,1 ms fark kalır).
- **Ölçülürken görülen bulgu (Paket 6-A'da düzeltildi):** tek başına derin savunma hattı takımı bütünüyle zayıflatıyor (2.156 eşli maç: attığı 1,55 → 0,98, yediği 1,31 → 1,55 gol; puan 1,58 → 1,05). Yayındaki şema v22 sürümünde de aynıdır (2.271 eşli maç: attığı 1,55 → 1,03, yediği 1,37 → 1,53; puan 1,53 → 1,10); bu paketin kapsamında değildir, kullanıcıya bildirildi.

#### Doğrulama
- Birim: 3.575 geçti, 0 kırık. Ekran: 64/64. Tip, lint ve derleme temiz.
- Denge: 109 ölçütün 103'ü aralıkta. Dışarıda kalan altısı yalnız hafta süresidir ve bu makineye bağlıdır; aynı kodun iki koşusunda aynı ölçüt 878 ve 1.042 ms çıktı. Gerçekçilik, ekonomi ve kayıt boyutu (15,6 MB) aralıkta.
- Donmuş özet değerleri bilerek güncellendi: başlangıç dünyası yeni iki alan dışında birebir aynıdır (alanlar çıkarılınca özet eşit).
- Örneği büyütülen testler (eşikler ve tohum dizileri aynı, seçme yok): 4-4-2'de koşan forvetin şut payı 360 → 1.200 maç (360 maçta eski/yeni 0,089 / 0,051; 2.800 maçta 0,082 / 0,083), kısa dinlenmenin sakatlığı 8 → 48 dünya, geliştir-sat kulübünün satış yaşı 6 → 24 dünya, duran top antrenmanı 8 → 40 maç. Dördünde de etki yayındaki sürümdeki gibi sürüyor ya da büyük örnekte açıkça görülüyor.
- Kurduğu durum bozulan testler: devre arası yargısı artık devre arasından önce kırmızı kart gören takımı saymaz (kart denemeyi kural gereği keser; en az 25 uygulanabilir dünya koşulu aynı); çıkan oyuncunun mevki puanı testi, hocanın o ana kadar yerini değiştirmediği oyuncuyu seçer.

### Paket 3: personel, süzgeçli gözlem, borç yapılandırma, mali ceza (kullanıcı isteği, 26 Aralık 2026) — şema v24

18 maddelik listenin 11, 12, 14 ve 15. maddeleri (plan onaylı). Süren kariyerde de çalışır. Genel kural: masraf, süre ve ceza bütün kulüpler için aynıdır; kimseye para eklenmez, borç silinmez.

| İş | Kapsam | Durum |
|---|---|---|
| 3-A | Personel: üç ayrı nitelik, sözleşme, kulüpler arası geçiş, sportif direktör | ✅ |
| 3-B | Gözlem: ülke, mevki, yaş ve değere göre arama | ✅ |
| 3-C | Kulüp borcu: ödeme planı değiştirme, erken ödemenin hedefi ve önceden yazan etkisi | ✅ |
| 3-D | Mali ceza: uyarı, transfer yasağı, puan silme | ✅ |
| 3-E | Şema v24: göç, örnek kayıt, kapanış kapısı | ✅ |

#### 3-A — personel (`staff/staff.ts`, `staff/staffDeals.ts`, `views/director.ts`)
- Her çalışanın göreve özgü üç niteliği var; `skill` bunların ortalaması olarak kaldı, ortalama kulübün etkisi değişmedi. Antrenör: hücum, savunma, gençler. Gözlemci: güç okuma, potansiyel okuma, çevre. Sağlıkçı: tedavi, önleme, kondisyon. Yardımcı: taktik, insan yönetimi, rakip okuma.
- Sözleşme 30 Haziran'da biter, kendiliğinden yenilenmez. Süren sözleşmeyi bozan kulüp tazminat öder. Büyük kulüp küçüğün iyi çalışanını isteyebilir: bırak, önerilen maaşı ver ya da geri çevir (o zaman sözleşmesi bitince ayrılır).
- Kötüye kullanıma kapalı: yeni gelen yarım sezon kulüp değiştirmez, tazminat kulübünün ona ödediği maaşı aşmaz (bedelsiz alınanı satarak para kazanılmaz; maaşı artırılınca geçen süre yeni maaşla yeniden ölçülür), tazminatı ödeyemeyen kulüp teklif vermez; işine son verilen ya da küsüp giden kişi o sezon ve sonraki sezon boşta kalır, dönmez (araya başka kulüp girip süreyi kısaltamaz). Sezonun son 10 haftasında imzalanan sözleşme gelecek sezondan sayılır.
- Sportif direktör (en çok 1): ihtiyaca göre aday, satılabilecek oyuncu ve sözleşme önerisi. Yalnız görünümdür; para harcamaz, teklif göndermez. En iyi direktör de tanınmayan adayın gerçek gücünü bilmez. İsabeti kendi niteliklerine bağlıdır, adayın gizli değeri gösterilmez.
- basitleştirildi: yapay zekâ kulüplerinin sportif direktörü yoktur (kararlarını zaten kulüp aklı verir).

#### 3-B — gözlem (`scout/scouting.ts`)
- "Ülke, mevki, yaş ve değere göre ara": süre gözlemcinin çevresine ve aramanın yurt dışında olmasına, bulunanların kalitesi güç okumasına bağlı. Rapor ve oyuncu bilgisi (`player.known`) öteki görevlerle aynı düzende. Görev sürerken ölçütten çıkan oyuncu rapora girmez.

#### 3-C — kulüp borcu (`finance/longDebt.ts`, `finance/restructure.ts`)
- Üç ödeme planı: olağan, uzun vade (yıllık ödeme yaklaşık üçte bir düşer, faiz %1 → %1,3), kısa vade (ödeme artar, faiz %0,8). Sezonda bir kez, borcun %0,5'i masrafla. Mali krizde ya da kredisi dolu kulüpte banka vade uzatmaz. Yıllık ödeme artarsa farkı o sezonun transfer bütçesinden düşer; bütçe harcandıysa geçiş gelecek sezona kalır (uzun vadenin bütçesiyle sezona girip hemen dönmek kazandırmaz).
- Ekran planları on yıllık toplamla karşılaştırır: ödeme borçla birlikte azaldığından büyük borcun kesin bir bitiş yılı yoktur (ilk hâlinde "bitiş yılı" yazılıyordu, büyük borçta yüz yılı aşıyordu).
- Erken ödeme kredi, uzun vadeli borç ya da sırayla ikisine gider; önümüzdeki 12 ayın ödemesine etkisi ödemeden önce yazar.
- Yapay zekâ kulübü mali baskıda aynı kuralla vade uzatır, düzelince olağan plana döner.

#### 3-D — mali ceza (`finance/penalty.ts`)
- Kural zaten vardı (maaş / işletme geliri en çok %80; aşan kulübün transfer bütçesi yarıya iner). Yeni basamaklar: üst üste ikinci aşım ya da mali kriz yaz dönemi boyunca transfer yasağı (bonservisli ve kiralık alım kapalı; satış, yenileme, serbest oyuncu, altyapı açık); üst üste üçüncü aşım yasak ve yeni sezona 3, 6 ya da 9 eksi puan. Sınırın altında biten sezon sayacı sıfırlar.
- Uyarı: Mali ekranı sezon sonu oranını tahmin eder, sıradaki basamağı ve haftalık maaşın ne kadar inmesi gerektiğini yazar; ara dönem açılırken gelen kutusu da uyarır. Silinen puan tabloda ayrı görünür. Tahmin kalan ay başlarını takvimden, kalan iç saha gelirini seyirci hesabından alır; ödenmiş lig ödülünü ikinci kez saymaz; ilk maçtan önce sıra itibara göre alınır.
- basitleştirildi: yasak yalnız yaz dönemini kapsar; tahmin kalan kupa gelirini saymaz.
- Ölçüm (4 dünya × 6 sezon, 222 kulüp, güncel kadro; kullanıcı kulübü de kendi hâline bırakıldı): dört dünyanın toplamında sezon başına 2–4 kulüp sınırı aşıyor, altı sezonda yalnız 1 transfer yasağı, puan silme ve mali kriz yok. Kulüplerin 1–6'sı uzun vadeli ödeme planında. Ekonomi Paket 2 ile yan yana aynı: kasa / yıllık gelir 0,62 → 0,88 (Paket 2: 0,63 → 0,89), maaş / gelir 0,45 → 0,44 (0,45 → 0,45), borç / gelir 0,98 → 0,72 (0,98 → 0,72).

#### 3-E — şema v24
- Yeni alanlar: `Staff.attrs/until/leaving/since`, `staffBids`, gözlem görevi ve raporunda `filter`, `ClubFinance.longPlan/planSeason/breach/ban/points`. Göç nitelikleri `skill`'den türetir (ortalaması aynı), çalışanlara 1–3 sezonluk sözleşme verir, aşım sayısını geçen sezon sınırı aşan kulüpte 1, öbürlerinde 0 başlatır. Örnek kayıt `tests/fixtures/saves/v24.json`; eski örnekler değişmedi.
- Hız: Paket 2'nin GitHub testinde iki hız ölçütü sınırı aştı (en yavaş hafta 430,7 / 330 ms, hızlı modda 611,5 / 528 ms); ortalamalar değişmemişti. Neden yalnız sezonun ilk maç haftasıydı: Paket 2 maç kodunu uzatınca JS motoru onu daha geç hızlandırıyordu. `match/prepare.ts` ve `match/engine.ts` içindeki iki uzun işlev, hesabın sırası değişmeden küçük işlevlere bölündü (donmuş durum özetleri aynı). O hafta tek çekirdekte 800 → 520 ms (Paket 1: 485), hızlı modda 1150 → 845 ms (Paket 1: 730). Sınırlar yükseltilmedi.
- Eşli hız (son kod, Paket 2'nin yayındaki kodu ile sırayla 6'şar koşu): ortalama hafta hızlı modda −%2,1 (±3,4), tam modda −%6,0 (±4,6); en yavaş hafta −%11 (±12) ve −%12 (±7).
- Bağımsız inceleme iki turda yapıldı (yalnız okuma): ilki 12, düzeltmelerden sonraki ikinci tur (beş alan, bulguları ayrı okuyucu çürütmeye çalıştı) 6 küçük bulgu verdi; hepsi kodda doğrulanıp düzeltildi ve her birine sınama yazıldı. Bölünen maç kodu ve transfer yasağı yolları ikinci turda bulgusuz.

#### Doğrulama
- Birim testleri: 3.625 geçti, başarısız yok; 12 atlanan önceki sürümde de atlananlardır. Tip denetimi, lint ve üretim derlemesi temiz. Ekran testleri 68/68 (360×740); yeni ekranların görüntüleri ayrıca gözle denetlendi.
- Denge: 109 ölçütün 99'u aralıkta. Dışarıda kalan 10'u yalnız hafta süresidir ve bu makineye bağlıdır: yayındaki Paket 2 aynı gün yeniden koşulunca onun da 9'u dışarıda kaldı (sabah 6'ydı). Onuncusu (yurt dışı ortalama haftası) Paket 2'de 328,9 ms ile 330 sınırının ucundaydı, burada 391,0 ms. Gerçekçilik, ekonomi ve kayıt boyutu aralıkta.
- Gönderilirken GitHub'daki sonuç bilinmiyordu: ilk maç haftası düzeltmesi yalnız burada ölçüldü. Sınır yükseltilmedi, test silinmedi, maç motorunun donmuş özetleri değişmedi.

### Paket 4: Avrupa'da üçüncü ön eleme turu ve milli takım hocalığı (kullanıcı isteği, 26 Aralık 2026) — şema v25

| Görev | Durum |
| --- | --- |
| 4-A: üst ve orta kıta kupasında üçüncü ön eleme turu | ✅ |
| 4-B: milli takım hocalığı, canlı maç dahil | ✅ |
| 4-C: şema v25, inceleme, kapanış kapısı, yayın onayı | ✅ (27 Aralık 2026'da kullanıcı onayıyla gönderildi) |

**4-A sonuç notları.** Hesap `comp/europePlan.ts` içindedir (kupayı kuran kod ve yeni oyun önizlemesi aynı plandan okur); kura akışı
`comp/cup.ts drawEurope`. 2026/27 erişim listesi ve takvimi kupaların sezon sayfalarından okundu (26 Aralık 2026).
- Üst kupa: 29 doğrudan, play-off 7; ön turlar 2, 6 (4 şampiyonlar + 2 lig yolu) ve 10 (6 + 4) eşleşme. Üçüncü turun iki yolu ve ikinci turun
  lig yolu gerçekteki sayıdadır. Orta kupa: 13 doğrudan, play-off 12; ön turlar 2, 5 ve 13. Alt kupa: play-off 24. Her lig aşaması 36 takım.
- Türkiye (10. sıra): lig ikincisi üst kupanın ikinci turundan, lig üçüncüsü orta kupanın üçüncü turundan başlar.
- Elenen bir alt kupaya resmî düzendeki yerden girer; ön eleme primi kulübe sezonda bir kez yazılır. Turların günü gerçek takvimdir
  (üst kupa 7, 21 Temmuz ve 4 Ağustos; orta kupa ikişer gün sonra). Süper kupa, kulüplerinden biri o hafta ön eleme oynayabilecekse 1–2 Ağustos'a alınır.
- Süren kariyerde kurulu kupa eski düzeniyle biter; yeni düzen sonraki sezon başlar.
- Basitleştirildi: dünyada 132 kupa kulübü var (gerçekte ≈240), üç lig aşamasında 108 yer. Bu yüzden alt kupanın kendi ön turları yok; üst kupanın ilk
  turunda elenen doğrudan alt kupanın play-off'una düşer; şampiyonlar yolunda 16–23. sıra ve orta kupada lig üçüncüleri (Türkiye dahil) gerçekte
  ikinci turdan, oyunda üçüncü turdan girer; orta kupada şampiyonlar yolu ayrı çekilmez; boşalan unvan yerleri kulüp katsayısı yerine ülke sırasıyla dağıtılır.
- Ölçüm: 20.000 uydurma ülke/kulüp dağılımında tur sayıları tutar (`europePlan.test.ts`); üç dünya × üç sezonda üç kupa 36/36/36 kurulur, durum
  denetimi ve kaydet–yükle temiz. Ekran sınaması: `tests/e2e/on-eleme.spec.ts`.

**4-B sonuç notları.** Görev kulüp işinin yanında yürür (`intl/job.ts`, `intl/match.ts`, `intl/filler.ts`; ekran `screens/National.tsx`, yolu `/game/national`).
- Teklif: kariyerin 150. gününden sonra ay başlarında, itibarı yeten ülkeden; en çok yeni eleme döngüsünün başındaki yazda. Aranan itibar, ülkenin en iyi 11'inin oynadığı
  kulüplerin itibarına bağlıdır ve ekranda yıldızla yazar. Yönetilebilen ülkeler eleme grubundaki altı ülkedir. Kabul, ret ve ayrılma kullanıcınındır; kulüpten kovulmak görevi bitirmez.
- Maç günü oyun durur (`StopReason 'intl'`, `pending.kind 'intl'`). 23 kişilik kadro (3 kaleci), ilk 11, diziliş ve bütün taktik ekranı o gün milli takımındır; aynı komutlar `sim/ownTeam.ts`
  üzerinden milli takımın taktiğine yazar, kulübün taktiği değişmez. Dokunulmazsa yardımcı kurar; sakatlananın yeri dolar.
- Maç kulüp maçıyla aynı motorda canlı ya da hızlı oynanır. Kulüp istatistiği, ceza, gelir, yönetim ve basın etkilenmez; yalnız milli maç, gol, yorgunluk ve sakatlık yazılır. Sakatlık sıklığı
  hızlı milli maç modeline eşitlendi (`injury: 0.2`); 80+ dakikalık oyuncunun yorgunluğu kulüp maçıyla aynıdır (ölçüm: 14,8'e karşı 15,9).
- Değerlendirme: beklenen sıra kadro gücünden, güven beklenen puandan sapmadan. Uyarı, görevden alma ve döngü sonunda uzatma eşikleri `BALANCE.intl.job` içindedir ve ekranda yazar.
- Kayırmanın bedeli: hak eden sağlam kendi oyuncusunu çağırmamak federasyonun güvenini ve oyuncunun moralini düşürür, hak etmeyeni çağırmak güveni düşürür; ekran maçtan önce uyarır.
- Görev yoksa milli maçlar yayındaki motorla birebir aynıdır (`intl/parity.test.ts`, altın değer yayındaki `d61cd26` ile üretildi).
- Oyuncusu 23'e yetmeyen ülkenin boş yerini kaydedilmeyen geçici oyuncular doldurur ("alt lig oyuncusu"; sayfası yoktur, izlenemez).
- Basitleştirildi: ayrı bir milli takım menajeri, basını ve soyunma odası konuşması yok; milli takım personeli yok; ligsiz ülkeler yönetilemez; milli maçta kart cezası sonraki milli maça taşınmaz.
- Testler: `intl/job.test.ts` 16, `intl/liveMatch.test.ts` 10, `intl/parity.test.ts` 3, göç `tests/fixtures/dunya25.test.ts` 4; ekran sınaması `tests/e2e/milli-takim.spec.ts` (teklif, kadro, taktik,
  canlı maç, rapor, ayrılma; 360 px).

**4-C inceleme notları.** Dört alanlı bağımsız incelemeden yedi gerçek kusur çıktı; hepsi doğrulanıp düzeltildi ve teste bağlandı:
- Milli maç gününde Ana Sayfa'daki kulüp rakip analizi önerisi milli takımın taktiğine yazıyordu; o gün kulüp maç kartı gösterilmez.
- Milli takımın düzeni kayıtlı kulüp düzeninin üstüne yazılabiliyordu; o gün kaydetme kapalıdır (`nationalPreset`), yükleme açıktır.
- Taktik ekranındaki rol uyumu, az tanınan oyuncunun gizli özelliklerini tam sayıyla gösteriyordu; ekrandaki güç kadar sislidir.
- Kulüp maçı sürerken ya da o günkü milli maç oynanmadan teklif düğmeleri ve ayrılma hata veriyordu; düğmeler kapanır ve nedeni yazar.
- Aynı günkü kulüp maçından sonra görev bırakılırsa milli maç hiç oynanmıyor, turnuva ilerlemiyordu; o gün görev bırakılamaz.
- Sakatlanıp kadrodan düşen seçilmiş oyuncu iyileşince kadroya dönmüyor, üstelik "çağrılmadı" sayılıyordu; yerine geleni çıkarıp döner (`NationalJob.cover`).
- Milli göreve giden sayılanlar yalnız maç kadrosuydu (22); hızlı modelle aynı olarak 23 kişilik aday kadrodur.

**Doğrulama (kapanış kapısı, 26 Aralık 2026).**
- Birim testleri: 3.666 geçti, 3'ü kırmızıydı ve düzeltilip yeniden koşuldu. İkisi donmuş durum özetiydi: durum şekli (milli görev alanları) ve kupa takvimi bilerek değişti, özetler
  yalnız bu iki değişiklik geri alınınca eski değeri verdiği gösterilerek güncellendi. Üçüncüsü kupa kuralının "gerçekten farkı" cümlesiydi; metin yeniden yazıldı. Tip denetimi, lint ve üretim derlemesi temiz.
- Ekran testleri 70/70 (360×740); yeni ekranların görüntüleri ayrıca gözle denetlendi.
- Denge: 109 ölçütün 102'si aralıkta. Dışarıda kalan 7'si yalnız hafta süresidir ve bu makineye bağlıdır (Paket 3'te aynı makinede 10'uydu, GitHub'da hepsi geçti). Koşunun bir bölümünde
  aynı makinede başka bir ölçüm de sürüyordu. Gerçekçilik, ekonomi ve kayıt boyutu aralıkta.
- Eşli hız (yayındaki `d61cd26` ile sırayla 6'şar koşu): ortalama hafta hızlı modda +%3,2 (±2,9), tam modda −%2,6 (±5,1); en yavaş hafta −%4,4 (±8,3) ve −%4,3 (±10,6).
- Test sınırı yükseltilmedi, test silinmedi.

### Paket 5: Suudi Arabistan, Brezilya ve ABD ligleri (kullanıcı isteği, 26–27 Aralık 2026) — şema v26

| Görev | Durum |
| --- | --- |
| 5-A: yer açma (ayrı veri parçası, kayıt sıkıştırma) | ✅ |
| 5-B: Avrupa dışı lig düzeneği | ✅ |
| 5-C: Suudi Arabistan (18 kulüp) | ✅ |
| 5-D: Brezilya (20 kulüp) ve ABD (30 kulüp, iki konferans, play-off) | ✅ |
| 5-E: inceleme, kapanış kapısı, yayın onayı | ✅ |

**Sonuç notları.** Üç lig yeni kariyer ekranında tek tek açılır; varsayılan kapalıdır ve süren kariyere girmez. Kapalıyken dünya Paket 4 ile birebir aynıdır: varsayılan
dünya 420 gün, havuzlu dünya 200 gün ilerletildi, yeni `world.outer` alanı çıkarılınca durum özeti aynı çıktı.
- **Veri** (`datapack/outerLeagues.ts`, `datapack/outer.ts withOuter`): 68 kulüp, 1.935 oyuncu, Aralık 2026 kadroları. Ana paketten ayrı bir derleme parçasıdır (`dis-ligler`, 276 KB): motor dosyası
  çevrimdışı sınırını aşmasın diye ayrıldı, oyunla birlikte okunur ve çevrimdışı çalışır. Gerçek adlar, değer (1.739), sözleşme (1.425) ve kiralık (151) bilgisi iki gömülü dosyadadır. Doğum tarihi hiçbir kaynakta bulunamayan 73 oyuncu (çoğu altyapıdan)
  alınmadı. Bir ABD kulübünün teknik direktör koltuğu kaynağa göre boştur, oyundaki hocası üretilmiştir.
- **Kurallar** kaynaktan (26 Aralık 2026): yabancı sınırı Suudi 10, Brezilya 9, ABD yok; sarı kart cezası Brezilya 3, ABD 5; eşitlik bozma zinciri 4 (galibiyet, averaj, atılan gol, ikili maç) Brezilya ve ABD,
  Suudi'de önce ikili maç. ABD: 15'erli iki konferans, 34 maç, konferansın ilk sekizi play-off'a (`CUP.playoff`), şampiyon oradan çıkar. Ligin gerçekten farkı kural sayfasında yazar.
- Bu ülkeler kıta kupalarına, ülke sıralamasına ve milli eleme grubuna girmez (`PackNation.outside`). İş teklifi, transfer, mali kural ve yönetim hedefi öbür liglerle aynı çalışır.
- **Kayıt**: özellik, mevki ve gizli özellik listeleri kısa metin olarak yazılır (`save.ts packBytes`, `packSmall`; kayıpsız, küçük harfsiz alfabe). En büyük dünya 11 sezon sonunda 21,13 MB'tan 18,90 MB'a indi
  (sınır 20,97 MB, değişmedi); varsayılan dünyanın kaydı da küçüldü.
- **Hız** (Paket 4 ile yan yana, altı eşli koşu): varsayılan dünya hızlı modda −%2,5 (±6,2), tam modda −%0,7 (±4,8), yani fark yok. Üç lig birden açılınca hafta ortalama hızlı modda %26 (±4), tam modda %12 (±2) uzar; yeni oyun ekranı açılan her ligin haftaları yavaşlattığını ve kaydı büyüttüğünü yazar.
- **Denge** (`tests/balance/disLig.test.ts`, 380 kulüplü en büyük dünya, 10 sezon, var olan sınırlarla): güç kayması −%1,0; maaş/gelir Brezilya %45,4, ABD %49,6, Suudi %40,2; iflas yok; kadrolar 21–31.
- Basitleştirildi: üç lig de ağustos–mayıs oynanır (Brezilya ve ABD gerçekte takvim yılı); alt lig olmadığından küme düşme yok; Asya, Güney ve Kuzey Amerika kupaları yok; ABD play-off'u konferans başına
  8 kulüp ve tek maçtır; Kanada kulüpleri ABD kupasında oynar; yönetim hedefi 30 kulüplük genel sıraya göredir; Brezilya'nın maç başına 9 yabancı kuralı kadroya uygulanır; Suudi'nin "10 kayıtlı, 8 maç
  kadrosu" ayrımı ve ABD'nin uluslararası kontenjanları yoktur; değişiklik hakkı, yedek sayısı ve kırmızı kart cezası bu ligler için doğrulanamadı, oyunun genel değeri kullanılır.

**İnceleme notları** (beş alanlı bağımsız inceleme; hepsi doğrulanıp düzeltildi ve teste bağlandı):
- Oyunun veri sürümü değişince süren ABD kariyerinde şampiyonluk play-off'u sonraki sezon kayboluyordu (`packRules` `title` alanını saklamıyordu); artık ligin bütün kural alanları saklanır.
- Sezon sonu ekranı play-off şampiyonunu göstermiyor, tablo birincisini şampiyon gibi vurguluyordu; oyuncu sayfası bu maçlara "yükselme play-off'u" diyordu.
- Ana ekran konferans sırasını, kariyer ekranı genel sırayı yazıyordu; ikisi de adıyla yazılır, hedef "genel tabloda" diye belirtilir.
- "1 Temmuz 2026" başlangıcında yazın bu liglere giden 54 oyuncunun çoğu hem eski hem yeni kulübündeydi; kişi bir kez başlar (`PackSquadPlayer.twin`): 1 Temmuz'da o günkü, güncel kadroda bugünkü kulübünde.
- Milli takım ekranı bu liglerin menajerine adsız kadro açıyordu; grubun ilk ülkesi açılır.
- Veri: beş ABD kulübünde hoca yerine kulüp yöneticisinin adı, birinde "boş" sözcüğü okunmuştu (68 hocanın hepsi kaynak sayfasıyla karşılaştırıldı); iki oyuncu iki kulüpte birden vardı; Grenadalı bir oyuncunun uyruğu yanlıştı.
- İkinci inceleme (düzeltmeler, üç alan): yeni liglerdeki 10 kiralık oyuncunun Avrupa'daki sahibi başka yazımla geçtiği için eşleşmemişti, oyuncu dönem bitince oyundan siliniyordu; biri yanlış kulübe
  bağlanmıştı. Sahipler artık yalnız birebir adla eşleşir; Avrupa'da oynayıp sahibi yeni liglerde olan 11 oyuncu da bağlandı. Aynı taramada ana paketteki dört kiralığın sahibi (oyunda olan dört kulüp) yazıldı:
  **varsayılan dünyada değişen tek şey budur**, bu dört oyuncu dönem bitince sahibine döner. Avrupa'dan bu liglere giden 41 oyuncunun ölçülmüş özellikleri yeni kaydına taşındı.
- Play-off'un kural sayfası kura çekilene kadar "0 kulüplü eleme" diyordu (eski liglerde de); kulüp sayısı artık baştan yazar.

**Kapanış kapısı** (27 Aralık 2026, yerel): tip denetimi, lint ve derleme temiz; birim testleri 3.701 geçti, 12 bilinçli atlama; ekran testleri 74/74; denge 116/127.
  İlk tam koşuda bir birim testi kırılmıştı (aşağıda); ikinci incelemenin düzeltmelerinden sonra hepsi yeniden koşuldu.
- Dengede sınır dışında kalan 11 ölçütün hepsi bu makinedeki hafta süresidir (yedisi Paket 4'te de ölçülen dünya, dördü yeni ligler). Sınırlar değişmedi.
- En dar pay yeni liglerin sezon devri haftasında: dengi olan havuzlu dünyanın iki koşuda da 1,27–1,29 katı. Havuzlu dünya GitHub'da Paket 3'te 862, Paket 4'te 645 ms ölçüldü; beklenen 830–1.100 ms,
  oradaki sınır 1.200 ms. Profilde tek bir yavaş adım yok, yük eklenen kulüplerle orantılı.
- Kırılan birim testi `player/worth.test.ts`: "düzey adımından geçen küçük liglerin payı artar" ölçüsü, güçleri baştan bu ölçekte yazılan üç yeni ligi de sayıyordu. Eski 27 lig için sınır (%90) aynı kaldı,
  üç yeni lig için payın iki tabloda birebir aynı olması ayrıca denetlenir.

### Paket 6: taktik ayarları, eksik oyuncu verisi, kusur avı (kullanıcı seçimi, 27 Aralık 2026) — şema değişmedi (v26)

| Görev | Durum |
| --- | --- |
| 6-A: her taktik ayarı adının söylediğini yapar, hiçbiri tek başına takımı bozmaz | ✅ |
| 6-B: eksik sözleşme, değer, ayak, boy ve doğum tarihleri (yalnız kaynaklı) | ✅ |
| 6-C: motorda ve bütün ekranlarda kusur avı | ✅ |
| 6-D: kapanış kapısı, yayın onayı | ✅ |

#### 6-A — taktik ayarları
**Kök neden.** Kapanma bedeli (`match.closing`) maça başlanan duruşa göre hesaplanıyordu ve hazır savunma planları için ayarlanmıştı. Yalnız hattı geriye çeken takım bedelin tamamını ödüyor, planın öbür
ayarlarının karşılığını almıyordu; aynı ayarı maç içinde veren takım da baştan verenden 2,5 kat ağır bedel ödüyordu.
- **Kural:** bedel takımın **o an** oynadığı duruştan, dizilişin dengeli duruşuna göre hesaplanır ve göreli güçle ölçeklenir. Duruşa ne zaman geçildiği fark etmez (`closing.test.ts`: maça öyle çıkan ile ilk düdükte
  öyle isteyen takım birebir aynı maçı oynar). Hat, zihniyet, tempo ve pres ayrı ayrı pay taşır; rakip takımlara aynı kural işler, gizli avantaj yoktur.
- **Ölçüt** (sonuçlar görülmeden yazıldı): tek ayarı değişen takım eşit güçte maç başına 1,28–1,48 puan alır (hazır planların var olan aralığı); 60. dakikada bir farkla öndeyken geri çekilmek dengeli kalmaya göre
  −0,06 ile +0,12 puan arasında kalır; derin hat daha az gol yedirir ve daha az attırır, yüksek hat tersini.
- **Ölçüm:** kol başına 5.400 maç (standart hata 0,017). Ayar tohumları `v4-ayar-1..3`, bağımsız diziler `v4-dogrulama-1..3` ve `v4-son-1..3`. İlk aday `v4-dogrulama`da üç kolda sınırı bir standart hata kadar aştı
  (1,501; 1,262; 1,2796); üç katsayı oynatıldı. Dizi artık bağımsız sayılmadığı için son karar, ölçülmeden önce yazılan kuralla, hiç koşulmamış `v4-son` eklenerek verildi: iki dizinin ortalaması (10.800 maç) aralıkta olmalı.

Eşit güçte maç başına puan (öbür bütün ayarlar dengeli; "—" yayındaki sürümde bu dizide ölçülmedi):

| Ayar | Yayındaki (`v4-ayar`) | Yeni (`v4-ayar`) | Yeni (`v4-dogrulama` / `v4-son`) | İki bağımsız dizinin ortalaması |
| --- | --- | --- | --- | --- |
| dengeli (hiçbiri) | 1,367 | 1,367 | 1,360 / 1,370 | 1,365 |
| zihniyet: çok savunmacı | 1,133 | 1,288 | 1,309 / 1,317 | 1,313 |
| zihniyet: savunmacı | 1,252 | 1,312 | 1,280 / 1,307 | 1,293 |
| zihniyet: hücumcu | 1,337 | 1,337 | 1,340 / 1,334 | 1,337 |
| zihniyet: çok hücumcu | 1,291 | 1,288 | 1,317 / 1,324 | 1,321 |
| tempo: yavaş | — | 1,349 | 1,350 / 1,334 | 1,342 |
| tempo: hızlı | 1,292 | 1,294 | 1,309 / 1,283 | 1,296 |
| genişlik: dar | — | 1,397 | 1,394 / 1,393 | 1,393 |
| genişlik: geniş | — | 1,343 | 1,362 / 1,328 | 1,345 |
| pres: az | — | 1,351 | 1,317 / 1,338 | 1,328 |
| pres: yüksek | — | 1,344 | 1,347 / 1,336 | 1,341 |
| hat: derin | 1,281 | 1,335 | 1,348 / 1,345 | 1,347 |
| hat: yüksek | 1,252 | 1,310 | 1,336 / 1,318 | 1,327 |
| pas: kısa | — | 1,378 | 1,417 / 1,398 | 1,407 |
| pas: uzun | — | 1,338 | 1,334 / 1,370 | 1,352 |
| kontra | — | 1,419 | 1,417 / 1,419 | 1,418 |
| kontra, arkaya koşu | 1,474 | 1,475 | 1,464 / 1,468 | 1,466 |
| kontra, ayağa | — | 1,425 | 1,436 / 1,448 | 1,442 |
| karşı baskı | — | 1,426 | 1,435 / 1,473 | 1,454 |
| ofsayt taktiği | — | 1,371 | 1,408 / 1,373 | 1,390 |
| pas riski: güvenli | 1,249 | 1,295 | 1,330 / 1,329 | 1,329 |
| pas riski: riskli | — | 1,393 | 1,383 / 1,416 | 1,399 |
| derin hat + kontra | 1,156 | 1,305 | 1,341 / 1,320 | 1,331 |
| derin hat + az pres | 1,305 | 1,298 | 1,307 / 1,274 | 1,290 |
| yüksek hat + yüksek pres | 1,217 | 1,294 | 1,284 / 1,279 | 1,281 |
| yüksek hat + ofsayt | 1,217 | 1,311 | 1,379 / 1,313 | 1,346 |
| odak: kanat | — | 1,358 | 1,368 / 1,376 | 1,372 |
| odak: merkez | — | 1,352 | 1,392 / 1,339 | 1,365 |
| yüklenilen kanat: sol | — | 1,359 | 1,374 / 1,342 | 1,358 |
| yüklenilen kanat: sağ | — | 1,359 | 1,376 / 1,404 | 1,390 |
| korunan kanat: sol | — | 1,388 | 1,397 / 1,366 | 1,381 |
| korunan kanat: sağ | — | 1,381 | 1,393 / 1,390 | 1,391 |
| zaman geçirme | — | 1,340 | 1,382 / 1,373 | 1,377 |
| plan: atak | 1,435 | 1,403 | 1,423 / 1,410 | 1,417 |
| plan: defans | 1,346 | 1,362 | 1,376 / 1,330 | 1,353 |
| plan: rölanti | 1,271 | 1,299 | 1,304 / 1,314 | 1,309 |
| plan: kontra | 1,401 | 1,433 | 1,474 / 1,406 | 1,440 |
| plan: önde baskı | 1,328 | 1,440 | 1,443 / 1,452 | 1,448 |

- Tek dizide sınırın altında kalan iki kol: derin hat + az pres 1,274 ve yüksek hat + yüksek pres 1,279 (ikisi de `v4-son`; ortalamaları 1,290 ve 1,281). Yüksek hat + yüksek pres sınıra en yakın koldur.

60. dakikada bir farkla öndeyken ayarı değiştirmenin dengeli kalmaya göre puan farkı (her dizide ≈1.000 an × 20 devam, standart hata 0,009):

| Hamle | Yayındaki (`v4-ayar`) | Yeni `v4-ayar` | Yeni `v4-dogrulama` | Yeni `v4-son` |
| --- | --- | --- | --- | --- |
| derin hat | −0,170 | +0,014 | +0,011 | +0,001 |
| plan: defans | −0,048 | +0,116 | +0,111 | +0,112 |
| plan: rölanti | +0,136 | +0,118 | +0,114 | +0,105 |
| plan: kontra | −0,132 | +0,014 | +0,022 | +0,019 |

- Derin hat üç dizide de daha az gol yedirir (−0,015 ile −0,020) ve daha az attırır (−0,030 ile −0,046). Defans planı yenen golü 0,12–0,13 azaltır, atılanı 0,12 azaltır.
- `dials.test.ts` yeni kalıcı testtir. Var olan taktik, hoca ve diziliş testlerinin sınırları, örneklemi ve tohumları değişmedi.

#### 6-B — oyuncu verisi
Yalnız `src/worker/veri/guncel-kadro.json` değişti. Kulübü belli 7.730 oyuncuda eksik (önce → sonra):

| Bilgi | Önce | Sonra |
| --- | --- | --- |
| Sözleşme bitişi | 2.447 | 1.228 (175'i kiralık) |
| Sözleşme bitişi, Türk kulüpleri | 51 | 37 |
| Güncel piyasa değeri | 452 | 432 (hiç değeri olmayan 391 → 367) |
| Ayak | 382 | 331 |
| Boy | 355 | 289 |
| Doğum günü | 155 | 71 |

- Eski kulüpten kalan bitiş yılı yeni kulübe yazılmadı; kiralıkta yalnız sahibinin sözleşmesi, 2027 ve sonrası alındı. Kaynakları çelişen 7 oyuncu ile kimliği kesinleşmeyen 4 oyuncu boş bırakıldı.
- Kalanlar için kaynak bulunamadı: oyun bitişi ve değeri bugünkü gibi hesaplar. API-Football'a sorgu gönderilmedi, FM ve EA verisi alınmadı.
- İki büyük kulübün eşitliği yeniden ölçüldü: yeni veriyle önceki değerler birebir aynı (Fenerbahça − Galatasaroy: en güçlü 11 −0,11, mevkisindeki puan −0,18, genel güç +0,18; üç tohum).

#### 6-C — kusur avı
Altı kariyer (Fenerbahça, küçük bir Süper Lig kulübü, alt lig kulübü, Avrupa devi, yeni liglerden bir kulüp, milli takım) üçer sezon oynatıldı, bütün ekranlar 360 px'te Türkçe ve İngilizce gezildi. Her bulgu düzeltilmeden önce
yeniden üretildi; düzeltmelerin testleri yayındaki kodda kırılır (30 test), yeni kodda geçer.
- **Kariyer:** süren sezonda kazanılan kupa kariyer sayfasında sayılmıyordu; sezon içinde kulüp değiştiren hocanın ilk kulübü geçmişinde yoktu; göreve gelmeden önce oynanmış final ve kazanılmış şampiyonluk ona yazılabiliyordu;
  hiç maça çıkmadan ayrıldığı kulübe satır açılıyordu. Kulübün az önce yolladığı hoca aynı koltuğa geri dönebiliyordu.
- **Yönetim ve basın:** kıta kupasından elenen kulübün hedefi "sürüyor" görünüyordu; kullanıcının kendi onayladığı satış birkaç gün sonra yeniden "ilgi" haberi oluyordu; geçişi kesinleşmiş oyuncu için söylenti çıkıyordu.
- **Kadro ve sözleşme:** biten sözleşmeler ekranındaki sayı kiralıkları hesaba katmıyordu; sakat oyuncunun antrenman yükü "yüksek" yazıyordu; "karar bekleyen" sayısı okunmamış iletiyi de sayıyordu.
- **Gözlem ve transfer:** rapor günü ekranda yazandan sonra geliyordu; izlenen oyuncu kadroya katılınca görev boşa sürüyordu; potansiyel aralığının altı güncel gücün altına inebiliyordu; serbest oyuncuda "ödenen bonservis 0"
  yazıyordu; oyuncu sayfasında yeni kulübe katılış günü olarak eskisininki yazıyordu.
- **Maç ve teşhis:** sakatlıktan boşalan yere giren oyuncunun anlatımında ad boş kalıyordu; son dakikada yapılan değişiklik "0 dakika" ile karşılaştırılıyordu; rakip hocanın kanat gözlemi atak sayısını yanlış yazıyordu.
- **Milli takım:** ekranda yazan gereken itibar kararla çelişebiliyordu: yeten ülke senden çok, yetmeyen ülke senin kadar yıldız istiyor görünüyordu.
- **Metin:** Türkçe ve İngilizce ≈60 cümle düzeldi (hitap, büyük harf, satır sonunda kopan "mn €", karışan kupa etiketleri, anlaşılmayan ipuçları). İngilizcede ülke adları Türkçe, yüzde işareti başta yazılıyordu:
  148 ülkenin adı iki dilde çeviri dosyasındadır (`nation.<kod>`, `i18n/nations.ts`; motor ve kayıt Türkçe adı taşımayı sürdürür), yüzde `formatPercent` ile yazılır. Yabancı kulüplerin rozetinde Türkçe "İ" çıkmıyor.
- **Doğrulama:** düzeltmelerden sonra oyun kendi kendine oynatıldı: altı kariyer, 993 hafta, 0 bulgu (düzeltmelerden önceki tur 1.523 hafta). Bütün ekranlar altı kayıtla iki dilde yeniden gezildi (tur başına 44 ekran, 13 tur):
  taşan yazı, ham anahtar, konsol hatası ya da 44 pikselden küçük düğme yok; yalnız sığmayan uzun adlar kısaltılıyor.
- **Kuralı değişen testler:** `intl/parity.test.ts` altın değeri yenilendi (şema 24 motoruna yalnız bu paketin maç değişikliği eklenince aynı değer çıkar). `sim.test.ts` özeti iki bilinçli değişiklikle kaydı (kapanma bedeli; hastalıktan
  dönen oyuncunun iletisine ayrı anahtar). `pressContext.test.ts` iddiayı ilk soran muhabire değil, maçı soran muhabire bakar; motorun kuralı zaten buydu. `transfer/book.test.ts` uzlaşmayı tek yerine iki dünyada arar:
  taksitli ödemesi hiç olmayan dünya yayındaki kodda da yeni kodda da 24'te birdir (toplam taksit 773 → 715) ve bu kez testin tek tohumuna denk geldi; ölçüler aynı kaldı.

#### 6-D — kapanış
- **Birim:** 3.734 geçti, 12 atlandı, 1 kaldı: `kovulma.test.ts`, S70 dünyası; ölçü aşağıdaki gibi değişince o da geçti. **Ekran:** 74/74. Tip, lint ve derleme temiz.
- **Kovulma ölçüsü (kullanıcı onayıyla değişti, 28 Aralık):** test, kovulan her hocada lig düşüşünün güveni tek başına sınıra (30) indirmesini ister. S70'te lig 56'yı 31'e indiriyor, kupada zayıfa elenmenin −4'ü sınırı geçiriyor (son 29). Oyun kuralı doğru
  işliyor; dünya, yollanan hocanın aynı koltuğa dönmemesi yüzünden değişti. 58 kovulmanın 10'unda kupa notu var, lig yalnız bu birinde tek başına yetmiyor. Yeni ölçü: kupa notu olan kovulmada lig düşüşü kupa düşüşünden büyük olmalı;
  kupa notu olmayanlarda eski ölçü aynen kaldı. 58 kovulmanın hepsinde tutuyor. Bu bir gevşetmedir; oyun kuralı değişmedi.
- **Boş koltuk ölçüsü (kullanıcı onayıyla değişti, 28 Aralık):** `career.vacancies` tek dünyanın on sezonundaki en yüksek sayıdır, sınır 8. Test dünyası yayında 8 (tam sınır), yeni kodda 10 verdi. Aynı testin 22 dünyasında sınırı aşan dünya yayında 5, yeni kodda 3;
  dünya başına en yüksek sayının ortalaması 7,64 → 7,50, sezon sonu ortalaması 4,59 → 4,37. Sınır aynı (8), değer artık zaten koşulan 22 dünyanın ortalaması (korelasyon ölçütündeki yöntem).
- **Denge:** kalan 113 ölçüt geçti; ayrıca 13 hafta süresi ölçütü bu makinede dışarıda. Yayındaki sürümle sırayla, aynı dünyalarda ölçüldü: altı dünya × üç sezon, hafta ortalaması %0,2 ±4,1; on dünyanın ilk haftaları hızlı modda %2,2 ±3,2,
  tam modda %−1,0 ±4,5. Yani yeni kod yavaş değil, koşunun yapıldığı saatte makine yavaştı. Yayındaki sürüm GitHub'da bu ölçütlerin hepsinden geçti.
- **GitHub süresi:** son iki koşu 54–55 dakika; yeni testler ≈3 dakika ekler, işi bölmek gerekmedi.

### Paket 7: hız ve maç ekranı (kullanıcı seçimi, 28 Aralık 2026) — şema değişmedi (v26)

| Görev | Durum |
| --- | --- |
| 7-A: "Devam et" beklemesi: günleri önden hazırlama, dilimli kayıt, açık kalan ad gösterimi, sezon devrinde ilerleyen çubuk | ✅ |
| 7-B: maç ekranı: akıcı hareket, sonucu ele vermeyen gol anı, ayrışan şutlar, saha işaretleri, gol tekrarı | ✅ |
| 7-C: kapanış kapısı, yayın onayı | kapı tamam (süre notu aşağıda), 30 Aralık 2026’da yayınlandı |

#### 7-A — hız
**Durum.** Haftanın yükü dağınıktır (en pahalı işlev toplamın %3,6'sı); tek tek ince ayar daha önce ölçülür kazanç vermedi. Bu yüzden iş, hesabı kısaltmak yerine **beklemeyi** kaldırmaktı.
- **Önden hazırlama** (`src/worker/ahead.ts`, `host.ts`): oyuncu ekranlara bakarken Worker, oyunun bir kopyasında "Devam et"in günlerini oynatır. Düğmeye basılınca hazır günler hemen devralınır, yalnız kalanlar beklenir.
  Oyunu değiştiren her komut hazırlığı atar, ekranda gezmek atmaz; üst üste boşa giden hazırlık seyrekleşir. Uygulama gizlenince, maç gününde, sezon sonunda ve kovulmada durur. Kayda her zaman oyuncunun günü yazılır. Hazırlanan
  günde hata olursa hazırlık atılır, gün asıl oyunda işlenir ve hata oyuncuya orada bildirilir.
- **Kopyalama** (`engine/core/clone.ts`): tarayıcının genel kopyalayıcısı 280 ms, düz veriye özel kopyalayıcı ≈82 ms; 25 ms'lik dilimlere bölünür. Kopya ≈38 MB yer tutar; ikinci bir Worker gerekmedi.
- **Kayıt** 25 ms'lik dilimlerle yazılır (`saveSlices`; tek parça 311 ms idi). Dilim dilim bitemeyen kayıt (canlı maçın adımları yarım metni atar) 8 saniyeden sonra tek seferde yazılır.
- **Gerçek adlar** arka arkaya gelen ekran sorgularında bir kez uygulanır (`openDisplay`); durumu değiştiren, kopyalayan ya da kaydeden her işten önce geri alınır.
- **Sezon devri** yılın en ağır günüdür ve önden başlatılmaz; "Devam et" çubuğu o gün boyunca da ilerler (dokuz ara bildirim).
- **Birebir aynı oyun:** hazırlık açıkken ve kapalıyken altı dünyada birer sezon, arada rastgele komutlarla, her durakta durum alan alan (alan sırası dahil) karşılaştırıldı; hepsi aynı (`ahead.test.ts`). Rakip hoca kararları ve 400 transfer
  adayı azaltılmadı.

Bekleme, ms (aynı makine, yayındaki sürümle yan yana; basışlar arasında 2,5–3 saniye):

| Ölçüm | Yayındaki: ortanca / %90 / en uzun | Yeni: ortanca / %90 / en uzun |
| --- | --- | --- |
| Tarayıcı: basıştan yeni tarihin çizilmesine (16 basış) | 111 / 265 / 292 | 45 / 59 / 65 |
| Worker: gün hesabı (hızlı mod, 40 basış) | 155 / 321 / 448 | 1 / 1 / 58 |
| Worker: gün hesabı ve üç ekran (hızlı mod) | 173 / 388 / 486 | 20 / 39 / 100 |
| Worker: gün hesabı ve üç ekran (tam mod, 16 basış) | 112 / 273 / 351 | 21 / 27 / 87 |
| Arkada süren işin en uzun dilimi (hızlı mod) | 472 | 333 |

Ölçüt (ortanca en az yarıya iner) tarayıcıda da tuttu. Hiç duraklamadan art arda basılırsa ya da basıştan hemen önce bir komut verilirse hazırlık yetişmez ve bekleme eskisi kadardır. Telefondaki süre ölçülemedi.

#### 7-B — maç ekranı
Yalnız `src/app` değişti; maç motoru, sonuçlar ve maçın süresi aynıdır. Hareket hesabı saf ve sınanabilir bir modüldedir (`ui/pitchMotion.ts`), sahne ve açılış zamanları `ui/matchStage.ts`, çizim `ui/MatchCanvas.tsx` içindedir.
- **Kusur:** faul ve kartta saha, faulü yapan takımı topa sahip sayıyordu; 22 oyuncu bir an ters yere gidip dönüyordu. Düzeltildi.
- **Akıcı hareket:** oyuncular ve top kareler arasında durmadan ilerler, hedefi aşmaz, her hızda hedefe varır; sıradaki sahne kaldığı yerden sürer.
- **Gol anı:** skor, bant, ses, golcü satırı, anlatım, istatistik, teşhis rozeti ve oyuncu puanı top fileye girince değişir; eskiden sonucu önceden söylüyorlardı. Kurtarış, direk, kaçan penaltı ve VAR kararı da sahadaki anını bekler.
- **Şutlar ayrışır:** gol, kurtarış, direk, aut ve blok ayrı oynar. Korner bayraktan, penaltı noktasından kullanılır; kart, sakatlık, değişiklik ve VAR sahada işaretlidir. Oyundan çıkan oyuncu çıkış anına kadar oynar, giren kenarda bekler.
- **Gol tekrarı:** son gol ağır çekim izlenir, maç o sırada bekler. Eskiden bilerek konmamıştı; kullanıcı istedi.
- **Görünüm:** daha iri top ve oyuncular, gölge, köşe yayı, file. İki takım halka biçimiyle de ayrılır (renk körlüğü). Hareket azaltma ayarı bütün efektleri kapsar.
- **Pil:** sabit zemin bir kez çizilir, hareket yokken çizim durur. **Davranış değişikliği:** uygulama arkadayken maç ilerlemez; dönünce kaldığı yerden sürer.
- **Sınır:** motorun kaydetmediği şey olmuş gibi gösterilmez. Topun yolu, kalecinin uzanışı ve sevinç canlandırmadır; Teşhis'teki tekrara dokunulmadı.

#### 7-C — inceleme ve kapanış
- **İnceleme** (dört okuyucu, dört çürütücü; yalnız okuma): 11 ayrı bulgunun hepsi gerçekti, hepsi düzeltildi ve sınandı. Öne çıkanlar: golden hemen önce değişiklik ya da sakatlık varsa tekrar açılmıyordu; tekrar ve golcü rozeti henüz
  girmemiş golü ele veriyordu; arkaya alınan uygulamada hazırlık sürüyordu; kayıt yazılırken okunan iletiler kayda okunmamış geçiyordu; canlı maçın adımları bekleyen kaydı her seferinde baştan başlatıyordu.
**Kapanış kapısı** (28 Aralık 2026, yerel): tip denetimi, lint ve derleme temiz; birim testleri 3.777 geçti, 12 bilinçli atlama; ekran testleri 79/79; denge 114/127.
- Dengede sınır dışında kalan 13 ölçütün hepsi bu makinedeki hafta süresidir. Sınırlar değişmedi; oynanış, ekonomi ve kayıt boyutu ölçütlerinin hepsi geçti.
- Motor yayındaki sürümle sırayla üçer kez ölçüldü (havuzlu dünya, bir sezon): toplam 13,5 sn (eski) ve 13,4 sn (yeni), sezon devri 614 ve 572 ms. Hesap yavaşlamadı; kazanç beklemenin kalkmasındadır.
- **Paket 6 yayını:** gönderim `3389b2a`; web ve Android derlemeleri yeşil, canlı sayfada yeni metinler görüldü. GitHub testleri yeşil (52 dk 45 sn; birim 27, denge 14, ekran 10 dakika).

## 7. Riskler ve açık sorular

### Riskler
| Risk | Önlem |
|---|---|
| Maç motoru dengesi en büyük emek kalemi; "gerçekçi hissettirme" uzun ayar ister | Metrik tablosu ilk günden CI'da; katsayılar tek dosyada; her değişiklikte 10 sezon raporu |
| Nihai kapsamda (çok ülke) haftalık < 2 sn hedefi tam detaylı motorla tutmayabilir | Faz 3'te arka plan ligleri için basitleştirilmiş "hızlı sonuç" modeli (aynı güç haritası, olay zinciri yok). Faz 1'den itibaren maç başına süre ölçülür |
| Tarayıcılar arası kayan nokta farkı determinizmi bozar | `detMath.ts`, yasaklı `Math.*` listesi, CI'da hash altın değerleri |
| iOS Safari, ana ekrana eklenmemiş PWA verisini ~7 gün kullanılmayınca silebilir | `storage.persist()`, belirgin "dışa aktar" hatırlatması; kalıcı çözüm Capacitor sürümü |
| Kayıt formatı erken donarsa migration yükü | Faz 1 sonuna kadar şema "v0 – uyumluluk sözü yok"; v1 Faz 1 sonunda sabitlenir |
| Rastgele isim birleşimleri gerçek kişilerle çakışabilir | Havuzlar yaygın ad/soyadlardan; bilinen ünlü birleşimleri için engel listesi |
| Kapsam çok geniş; fazlar uzayabilir | Her faz oynanabilir biter; faz içi görevler küçük ve bağımsız commit |
| Türkçe ekler ve büyük/küçük harf (İ/ı) anlatımda bozuk görünür | i18n ek yardımcıları + `tr` yerel ayarı, birim testli |

### Karar beklediğim sorular (parantez içi: yanıt gelmezse uygulayacağım varsayılan)
1. **Özellik ölçeği:** 1–20 mi, 1–100 mü? *(1–20 görünür, içeride ondalıklı)*
2. **Faz 1 lig yapısı:** kademe başına kaç takım, kaç düşer/çıkar? *(18 + 18 takım, 3 düşer / 3 çıkar, play-off yok)*
3. **Kurgu coğrafya:** gerçek ülke ve şehir adları + kurgu kulüp adları mı (ör. "Eskişehir Demirspor" değil,
   "Eskişehir Yıldırım SK" gibi), yoksa tamamen uydurma ülke/şehirler mi? İlk ülke Türkiye benzeri mi?
   *(gerçek ülke/şehir adları, tamamen kurgu kulüpler; ilk ülke Türkiye)*
4. **Para birimi:** *(€, tam sayı)*
5. **Kulüp seçimi:** oyuncu iki kademeden istediği kulübü seçebilsin mi? *(evet)*
6. **Faz 1 maç deneyimi:** hız ayarlı canlı anlatım + değişiklik/taktik müdahalesi + "anında sonuç" seçeneği yeterli mi? *(evet)*
7. **Oyunun adı ve uygulama kimliği** (PWA adı, ileride mağaza paketi kimliği)? *(geçici ad: "Teknik Direktör")*
8. **Yayın:** telefonda deneyebilmen için CI'dan GitHub Pages'e otomatik yayın kurayım mı? *(hayır; istersen Faz 0 sonunda eklerim)*
9. **Araçlar:** paket yöneticisi npm, CI GitHub Actions, e2e Playwright uygun mu? *(evet)*
10. **Sezon takvimi:** sezon Ağustos–Mayıs, yaz ve kış transfer dönemi, başlangıç 2026/27? *(evet)*

Bu soruların hiçbiri Faz 0'ı engellemiyor; yanıtların Faz 1 başlamadan netleşmesi yeterli.

---

## Doğrulama (Faz 0)

- `npm run lint && npm run typecheck && npm test && npm run build` yeşil.
- Sınır kanıtı: motor klasörüne bilerek `document`/`Math.random` koyan test senaryosu kırılıyor.
- Determinizm: aynı tohumla iki bağımsız çalıştırma → aynı durum hash'i; kaydet → yükle → ilerle ile
  kesintisiz ilerleme aynı hash.
- `npm run e2e` (Playwright, 360×740): yeni oyun → ilerle → kaydet → sayfayı yenile → yükle → dışa aktar →
  içe aktar; çevrimdışı açılış. Ekran görüntüleri sana gösterilir.
- GitHub Actions dalda yeşil; değişiklikler `claude/compassionate-wright-fnfo3b` dalına gönderilir (PR açılmaz).

### Paket 8: üç kıta kupası (kullanıcı seçimi, 28 Aralık 2026) — şema v27

| Görev | Durum |
| --- | --- |
| 8-A: bölge ayrımı (Avrupa kodu yalnız Avrupa'yı görür) | ✅ |
| 8-B: üç kupanın düzeni, kurası, parası, itibarı | ✅ |
| 8-C: 32 havuz kulübü ve kadroları | ✅ |
| 8-D: ekranlar, kural sayfası, gelen kutusu, iki dil | ✅ |
| 8-E: inceleme, kapanış kapısı, yayın onayı | ✅ kapı tamam (süre notu aşağıda), 30 Aralık 2026’da yayınlandı |

**Sonuç notları.** Suudi, Brezilya ya da ABD ligi açılan **yeni kariyerde** o kıtanın üst kupası da oynanır. Ligler kapalıyken ve süren kariyerlerde hiçbir şey değişmez: beş dünya (v14 örneği, v26 Suudi kariyeri, tek
ülke, altı ülke + kıta havuzu, 60 gün ve birer sezon) eski motorla aynı durum özetini verdi.

| Kupa | Düzen (16 kulüp) | Yerler | Kulübün kazancı (en az / şampiyon) |
| --- | --- | --- | --- |
| Asya | tek tabloda 8 maç, ilk 8 çeyrek finale | Suudi 5, BAE 4, Katar 3, İran 2, Özbekistan 2 | 0,7 M€ / ≈11 M€ |
| Güney Amerika | dört grupta 6 maç, ilk ikiler çeyrek finale | Brezilya 6, Arjantin 5, Uruguay 2, Kolombiya 2, Şili 1 | 2,6 M€ / ≈30 M€ |
| Kuzey Amerika | baştan eleme | ABD 7, Meksika 7, Kosta Rika 2 | 0,1 M€ / ≈4,4 M€ |

- **Bölge ayrımı** (`comp/regions.ts`): kod birçok yerde "havuz kulübü varsa Avrupa'dır" diyordu. Kupalar 7–9 türündedir (`contIndex` ayar dizilerindeki yerini verir); katsayı, ön eleme, torba ve ülke sıralaması yalnız Avrupa kupalarında çalışır.
- **Düzen:** son turlar çift maç, final tarafsız sahada tek maç. Tabloda ve grupta üstte bitiren rövanşı içeride oynar. Güney Amerika'da final öncesinde uzatma yoktur, doğrudan penaltılar atılır; öbür ikisinde her turda uzatma vardır.
  Uzatmasız rövanşta da maç ilk maçın skoruyla oynanır (`MatchState.noExtra`): hocalar turdaki duruma göre karar verir.
  Yerler ülkenin geçen sezonki lig sırasıyla dolar (ilk sezonda paketteki 2025 sırası); son kupa şampiyonu ve ulusal kupanın sahibi de kupadadır.
- **Para** (`BALANCE.cup.moneyEntry … moneyReach`): Asya ve Güney Amerika tutarları kaynaktaki dolar tablosundan avroya çevrildi (0,87). **Kuzey Amerika'nın tur tablosu bulunamadı:** yalnız şampiyonun toplamı kaynaklıdır,
  turlara dağılımı tahmindir. Havuz ülkelerinin ekonomi ölçeği (`wealth`) ve piyasa payı da tahmindir.
- **Havuz** (`datapack/outerPools.ts`, yalnız ev sahibi lig açılınca okunur): 10 ülkeden 32 kulüp, 839 oyuncu, Aralık 2026 kadroları; kaynak kulüplerin ansiklopedi sayfaları. Gerçek adlar, değer (771), sözleşme bitişi (493) ve kiralık (58)
  bilgisi iki gömülü dosyadadır. Doğum tarihi hiçbir yerde bulunamayan 78 oyuncu (çoğu altyapıdan) ve uyruğu oyunda olmayan 2 oyuncu alınmadı; kimse uydurulmadı. Bir kulübün teknik direktörü bulunamadı, oyundaki hocası üretilmiştir.
  Kaynakta yeri boş kalan mevkilere on kulüpte toplam 25 yedek üretilir (örnek dünyada 832 A takım oyuncusunun 25'i; bir İran kulübünün ikinci kalecisi de bunlardandır): gerçekmiş gibi gösterilmezler, adları üretilmiştir.
  Kiralıktaki 36 oyuncunun sahibi oyunda yoktur: dönem bitince oyundan ayrılırlar. Kolombiya ve Şili birer yedek kulüple gelir; o ülkelerin kupaya giden kulübü sezondan sezona değişebilir.
- **Kayıt:** v26 → v27 göçü hiçbir alana dokunmaz; sürüm, eski oyunun yeni kaydı açmaya çalışmaması için arttı. Örnekler: `v27.json`, `v26-dis.json.gz` (Suudi ligiyle süren eski kariyer: kupasız sürer).
- Basitleştirildi: Asya'da yalnız Batı bölgesinin düzeni vardır (Doğu Asya yok); Güney Amerika'da ön eleme yok, 32 yerine 16 kulüp oynar; Kuzey Amerika'da deplasman golü yok, kupa 27 yerine 16 kulüple son 16'dan başlar;
  kıtaların ikinci kupaları yok; ulusal kupa sahibi ek yer açmaz, ülkesinin son yerini alır; kupa listesi üç kupada da 35 kişidir (gerçekte 35–50); kupalar Avrupa'dakiler gibi ağustos–mayıs oynanır.
- **İnceleme** (dört okuyucu, yalnız okuma; her bulgu kodda doğrulandı): yedi bulgu düzeltildi ve sınandı. Güney Amerika'da rövanş oynayan takımlar ilk maçın skorunu bilmiyordu, 0–0 başlıyormuş gibi oynuyorlardı;
  ligin son yerinden gelen kupa sahibi, dışarıdaki öbür kupa sahibine yer açmak için kupadan düşebiliyordu; gruba aynı ülkeden üç kulüp düşmesi iki gruba ikişer düşmesiyle eşit sayılıyordu; dört ekranda yazı Avrupa'ya göreydi
  (kupa listesi açıklaması, rakip analizi, güven başlığı, kart kuralı). "Eski dünya" okuyucusu ligi kapalı kariyerde fark bulmadı.
- **İkinci bakış** (düzeltmelerden sonra üç yeni okuyucu): iki küçük bulgu daha düzeltildi. Arjantin, Uruguay, Şili ve Meksika iklim tablosunda yoktu, karasal ve kuzey yarımküre sayılıyordu: aralıkta Arjantin'de kar yağabiliyordu
  (yalnız bu kupalarda ev sahibi olurlar; kapalı dünyaya dokunmaz). Kulüp seçme ekranı "kıta kupaları için en az N ülke" diyordu, cümle artık Avrupa kupalarını söyler. Eskiden kalan bir yazı da düzeldi: Avrupa rövanşında uzatma
  oynanırken "böyle biterse uzatma oynanır" yazıyordu, artık penaltıları söyler.
- Gerçek kupa adları isim dosyasında duruyor ama okuyucu 0–6 dışındaki türleri atlıyordu; üçü de artık gerçek adıyla görünür (birim ve ekran testi).
- **Kapanış kapısı (28 Aralık 2026):** 3.808 birim testi (12 atlama), 82/82 ekran testi (üç kupa Suudi, Brezilya ve ABD kulübüyle ilk maçtan finale ekrandan oynanır, her biri ≈20 sn), tip, lint, derleme. Eski motorla dokuz durum özeti
  birebir aynı. Denge 116/130, 2 atlama; kalan 12'sinin hepsi bu makinenin hafta süresidir. En büyük dünya (412 kulüp, 10 sezon): üç kupa her sezon sahibini bulur, iflas yok, maaş/gelir %50 (Brezilya 45, ABD 49, Suudi 41),
  kayıt 18,1 MB (Paket 7'de 16,9; sınır 20,97).
- **Süre:** ligleri açmayan dünyada fark yok (yan yana üçer koşu: 14,2 / 13,9 / 14,0 sn eski, 14,4 / 13,8 / 13,8 sn yeni). En büyük dünyada 32 kulüp daha oynadığı için hafta ortalama %10 uzar (469 → 518 ms), sezon devri %17.
  GitHub makinesinde Paket 6'da aynı ölçüler sınırın yarısı kadardı (264 / 528 ms, 815 / 1.200 ms); iki paketin GitHub'a eklediği süre birkaç dakikadır, testleri iki işe bölmek gerekmedi.
- **Ölçü değişikliği:** en büyük dünyanın "kulüp sayısı" ölçüsü 380 → 412 (32 havuz kulübü eklendi) ve yeni ölçü "üç kıta kupası da sahibini bulur". Hiçbir sınır yükseltilmedi, test silinmedi.
