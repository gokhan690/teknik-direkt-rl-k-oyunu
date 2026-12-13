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


---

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
