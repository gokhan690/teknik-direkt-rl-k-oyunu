/**
 * Oyun durumunun tipleri. Durum düz veridir (sınıf yok, Map/Set yok) ve olduğu gibi serileştirilir.
 * Kimlikler tam sayıdır: kulüp, ülke ve müsabaka kimliği dizideki indekstir; oyuncu kimliği artan sayıdır
 * (emekli olanlar diziden çıkar, bkz. world/lookup.ts).
 */

import type { Day } from '../core/gameDate';
import type { DataPack, PackRules } from '../datapack/schema';
import type { MatchReport, MatchState } from '../match/types';

export const ENGINE_VERSION = '0.13.0';

export const DEFAULT_PACK_ID = 'default';

export type PlayerId = number;
export type ClubId = number;
export type CompId = number;
export type NationId = number;
export type Money = number;

export interface GameMeta {
  /** Dünyanın ve bütün rastgeleliğin türediği tohum. */
  seed: string;
  packId: string;
  managerName: string;
  startDay: Day;
  /**
   * Gerçek takvimi izle (şema 19): veri paketindeki, kariyer başlangıcından sonraki tarihli geçişler kendi gününde
   * planlı geçiş olarak gerçekleşir. Kapalıyken (varsayılan) başlangıçtan sonra alınmış gerçek kararlar kariyere
   * dayatılmaz: dünya 1 Temmuz görüntüsünden kendi yoluna gider. Kullanıcının kulübünü ilgilendiren geçiş iki
   * durumda da dayatılmaz (satışta teklif olarak gelir, alımda yalnızca bilgi notu düşer).
   */
  realCalendar: boolean;
  /**
   * Kariyerin başladığı veri paketinin sürümü ve tarihi. Paket sonradan güncellense de değişmez: yeni veri
   * yalnızca yeni kariyerlere uygulanır, süren kariyerin kadroları ve transfer geçmişi olduğu gibi kalır.
   */
  data: {
    version: string;
    date: string;
    /**
     * Adlı oyuncuların tahminî alanlarının (doğum günü, özellik profili, gizli özellikler, sözleşme süresi) üretim
     * sürümü (`PACK_GEN`). Bu alanlar kariyer tohumundan değil, bu sürümden ve oyuncunun kalıcı kimliğinden üretilir;
     * 0 = bu ayrımdan önce başlamış kariyer (tahminler kariyer tohumundan üretilmişti).
     */
    gen: number;
    /** Yerleşik paketle başlayan kariyerin ülke kuralları (lig düzeni, ekonomi ölçeği, yabancı sınırı); özel pakette null. */
    rules: PackRules[] | null;
  };
  /**
   * Kariyer yerel kalibrasyon katmanıyla kurulduysa: katmanın kipi ve içerik özeti (`datapack/localCalibration.ts`). Yalnız
   * yeni oyun kurulurken yazılır; açılan kayıtta hiçbir şey yeniden uygulanmaz. Katmansız kariyerde alan yoktur.
   */
  calib?: { kip: string; digest: string };
}

/** Bir oyuncu alanının dayandığı doğrulanmış kaynak. */
export interface PlayerFact {
  /** `PACK_FACTS` sözcüğü (name, born, nat, pos, height, weight, foot, club). */
  field: string;
  source: string;
  /** Verinin tarihi (YYYY-AA-GG). */
  date: string;
  /** Kaynağın bağlantısı (kayıt başına sayfa varsa oyuncunun sayfası) ve türü (güven düzeyi: `PACK_SOURCE_KINDS`). v17 öncesi kayıtta yoktur. */
  url?: string;
  kind?: string;
  /** Adresi paketlenmeyen kaynakta (K1): kaynağın nötr kimliği ve parmak izinin ilk 12 hanesi (`PackSource.fp`). */
  rec?: string;
  fp?: string;
}

/** Açıklanan sözleşme (KAP / kulüp duyurusu), paketteki haliyle: açıklanmayan kalem null. */
export interface DisclosedDeal {
  /** Yıllık ücret, imza parası, yıllık azami bonus — açıklandığı para biriminde. */
  wage: number | null;
  signing: number | null;
  bonus: number | null;
  cur: string;
  /** Tutarlar net mi (true), brüt mü (false); null = kaynakta belirtilmemiş. */
  net: boolean | null;
  /** Bitiş yılı ve uzatma opsiyonu (yıl). */
  until: number | null;
  option: number | null;
  source: string;
  date: string;
  /** Kaynağın bağlantısı ve türü (güven düzeyi); v17 öncesi kayıtta yoktur. */
  url?: string;
  kind?: string;
  /** Adresi paketlenmeyen kaynakta (K1): kaynağın nötr kimliği ve parmak izinin ilk 12 hanesi. */
  rec?: string;
  fp?: string;
  /** Kaynak resmî açıklama ya da lisanslı sağlayıcı mı? Değilse kayıt oyunda tahmin olarak görünür. */
  verified: boolean;
  /** Sezon sezon açıklanan ücretler (sezonun başladığı yıl), ücretin dönemi ve garanti olup olmadığı (null = açıklanmamış). */
  wages: { season: number; wage: number }[];
  per: 'year' | 'week';
  guaranteed: boolean | null;
  /** Maç başı ücret, gol bonusu, menajer ücreti (brüt ücretin %'si), bonservis ve para birimi. */
  appFee: number | null;
  goalBonus: number | null;
  agentPct: number | null;
  fee: number | null;
  feeCur: string | null;
  /** Başlangıç sezonunun tahminî haftalık bütçe maliyeti (oyun parası, brüt) ve hesap yöntemi (`world/dealCost.ts`). */
  cost: number | null;
  costMethod: string;
  /**
   * Maliyet hesabında kullanılan kur (1 avro kaç `cur`; avroda 1) ve kurun tarihi (YYYY-AA-GG). Kur pakette yoksa ya da
   * kayıt bu alanlardan önce başlamışsa null. Kur kariyer boyunca sabittir: sözleşme sezonları aynı kurla çevrilir.
   */
  rate: number | null;
  rateDate: string | null;
}

/** Oyuncunun veri paketindeki kaydı. Üretilen (pakette olmayan) oyuncuda yoktur. */
export interface PlayerData {
  /** Paket sürümleri arasında değişmeyen kimlik. */
  key: string;
  /** Kaynak kimliği (dış kayıttaki kişi numarası, ör. "tff:1427164"); görünen addan ayrıdır. Eşleşmemiş oyuncuda yoktur. */
  sid?: string;
  /** Doğrulanmış alanlar; burada olmayan her alan tahmindir. */
  facts: PlayerFact[];
  deal: DisclosedDeal | null;
  /** Doğum ayı ve günü pakette yok: doğum yılı içinde bir kez üretilmiş tahmindir (yıl paketten gelir). */
  bdEst: boolean;
  /** Pakette ölçülmüş gelen özelliklerin indeksleri (`ATTR_KEYS` sırası); kalan özellikler profil tahminidir. */
  measured: number[];
  /**
   * Başlangıç alışkanlıklarının dayanağı (V4 A3). Yoksa alışkanlıklar tohumdan üretilmiş model tahminidir.
   * `basis`: 'stats' istatistikten hesap, 'editor' editör değerlendirmesi, 'cited' kaynakta yazılı oyun tarzı;
   * `arch` yazılan arketip (yoksa null); `ev` kanıt türleri; `conf` güven (2 orta, 3 yüksek).
   */
  prof?: PlayerProfileMark;
  // Kariyer başlangıcından önceki son sezonun lig satırı kayda yazılmaz (V4.1 V3): paket verisidir, kariyer boyunca
  // değişmez; görünüm sorgu anında paketten okur (`views/data.ts` `packPrevSeason`).
}

export interface PlayerProfileMark {
  basis: 'stats' | 'editor' | 'cited';
  arch: string | null;
  ev: string[];
  conf: number;
  /** Kariyer başındaki alışkanlıklar (`HABIT_KEYS` indeksleri); antrenmanla değişip değişmediği buna bakılarak görülür. */
  habits: number[];
  /** Yalnız 'cited': `habits` sırasıyla her alışkanlığın güveni (2 orta, 3 yüksek). */
  hc?: number[];
  /** Yalnız 'cited': atıflanan madde sürümü sayısı. */
  cites?: number;
}

// ---------------------------------------------------------------------------------------------
// Oyuncu

/** Kadro rolü: 0 yıldız, 1 ilk 11, 2 rotasyon, 3 yedek, 4 genç. */
export type SquadRole = 0 | 1 | 2 | 3 | 4;

/** Sezona göre değişen ücretin bir basamağı: `season` (sezonun başladığı yıl) ve o sezonun haftalık brüt ücreti. */
export interface WageStep {
  season: number;
  wage: Money;
}

export interface Contract {
  /** Yürürlükteki sezonun haftalık brüt ücreti (kulübün haftalık maaş maliyeti). Her ekran ve hesap bunu okur. */
  wage: Money;
  start: Day;
  /** Sözleşmenin son günü (dahil). */
  end: Day;
  /** Vaat edilen kadro rolü. */
  role: SquadRole;
  /** Serbest kalma bedeli; yoksa null. */
  clause: Money | null;
  /** İmzada ödenen para (kayıt amaçlı; ödeme imza günü bir kez yapılır, sezon devrinde yeniden ödenmez). */
  signing: Money;
  /** Maç başı ücret (ilk 11'de başladığı her maç). */
  appFee: Money;
  /** Gol başı prim. */
  goalBonus: Money;
  /**
   * Sezona göre ücret tarifesi (sezon artan sırada); boş = sabit ücret. Sezon devrinde sözleşme hâlâ yürürlükteyse
   * yeni sezonun basamağı `wage` alanına bir kez yazılır (`transfer/contract.ts` `applySeasonWages`). Yeni imzalanan
   * sözleşme kendi tarifesiyle (çoğunlukla boş) başlar: eski tarife geri gelmez.
   */
  steps: WageStep[];
  /** `wage` alanının ait olduğu sezon (başladığı yıl). */
  wageSeason: number;
  /** Menajer ücreti: brüt ücretin on binde payı (480 = %4,8); 0 = yok. Maaştan ayrı gider kalemidir. */
  agentBp: number;
  /** Kulübün tek taraflı uzatma opsiyonu (yıl); 0 = yok. Kullanılınca sıfırlanır. */
  option: number;
  /**
   * Bu sözleşme veri paketindeki açıklanan (doğrulanmış) sözleşmenin kendisi mi: kariyer başında uygulandı ve hâlâ
   * yürürlükte. Ücretin açıklamadan gelip gelmediğini ayrıca söylemez (tutar çevrilememişse ücret oyunun tahminidir;
   * künyedeki `deal.cost` null olur). Transferde ya da yenilemede imzalanan her sözleşmede false: açıklanan kayıt
   * geçmiş bilgisi olarak kalır.
   */
  disclosed: boolean;
  /**
   * Küme düşme maddesi (V4.1 / EKONOMI-2): kulüp alt lige düşerse ücretin (basamaklar, maç başı ücret ve gol primi dahil)
   * bu yüzde kadar inmesi; tam sayı, 0 = madde yok. Yalnız imza anında belirlenir (yeni sözleşme, transfer, yenileme):
   * sonradan tek taraflı eklenemez. Kaynaklı (`disclosed`) başlangıç sözleşmelerinde madde yoktur (kaynakta bilgi yok).
   */
  relCut: number;
}

/** Pazarlıkta konuşulan sözleşme şartları (süre yıl olarak). */
export interface ContractTerms {
  wage: Money;
  years: number;
  role: SquadRole;
  signing: Money;
  appFee: Money;
  goalBonus: Money;
  /** Serbest kalma bedeli; 0 = yok. */
  clause: Money;
  /** Küme düşme maddesi: düşmede ücret indirimi yüzdesi (bkz. `Contract.relCut`); yok ya da 0 = madde yok. */
  relCut?: number;
}

/** Sahibi bu kariyerde yüklü olmayan (yurt dışındaki ya da açılmamış ligdeki) kulüp: `Loan.from` değeri. */
export const EXTERNAL_OWNER = -1;

/** Kiralık oyuncunun kiralama bilgisi (oyuncu kiralayan kulübün kadrosundadır, sözleşmesi sahibindedir). */
export interface Loan {
  /**
   * Oyuncunun sahibi kulüp. `EXTERNAL_OWNER` ise sahibi dünyada yoktur: oyuncunun bonservisi kiralayan kulübe geçmez,
   * kiralama bitince oyuncu dünyadan ayrılır (sahibine döner); satın alma opsiyonu kullanılırsa bedel dünyadan çıkar.
   */
  from: ClubId;
  /** Dünyada olmayan sahibin paketteki adı (bilinmiyorsa null); sahibi dünyadaysa null. */
  owner: string | null;
  /** Kiralamanın son günü (dahil). */
  until: Day;
  /** Maaşın kiralayan kulübün ödediği yüzdesi. */
  share: number;
  /** Satın alma opsiyonu bedeli; 0 = yok. */
  option: Money;
}

/** Sözleşmesi biten oyuncunun gelecek sezon için imzaladığı ön anlaşma. */
export interface PreContract {
  club: ClubId;
  terms: ContractTerms;
}

export interface PlayerStats {
  apps: number;
  subs: number;
  mins: number;
  goals: number;
  assists: number;
  yellows: number;
  reds: number;
  /** Maç puanlarının toplamı ×10 (tam sayı). */
  ratingSum: number;
  rated: number;
  motm: number;
  cleanSheets: number;
  shots: number;
}

/** Oyuncunun bu sezon bir kulüpte ve bir yarışmada topladığı istatistik. */
export interface PlayerCompLine {
  /** Maç günü forması giyilen kulüp. */
  club: ClubId;
  /** Yarışma kapsamı: 0 lig; kupalarda kupa türü + 1 (bkz. player/stats.ts). */
  scope: number;
  /** Ligde müsabaka kimliği, kupada o sezonun kupa kimliği. */
  comp: number;
  stats: PlayerStats;
}

export interface PlayerSeasonLine {
  season: number;
  clubId: ClubId | null;
  /** Yarışma kapsamı (PlayerCompLine.scope); eski kayıtlardaki tek satırlık sezon özetlerinde -1 (hepsi). */
  scope: number;
  apps: number;
  goals: number;
  assists: number;
  /** Ortalama puan ×10; hiç oynamadıysa 0. */
  avg: number;
  /** Yarışma kimliği (PlayerCompLine.comp: ligde müsabaka, kupada o sezonun kupa kimliği); bilinmiyorsa -1. */
  comp: number;
  /** O kulüp + yarışmada oynanan dakika ve ilk 11 sayısı; v16 öncesi kayıtlardan gelen satırlarda -1 (bilinmiyor). */
  mins: number;
  starts: number;
}

/**
 * Bir sezonda oyuncunun oynayabileceği maç sayısı (lig ve kupalar dahil bütün yarışmalar) ile puanlanan maç sayısı ve
 * puan toplamı (×10): değerleme yeni sezona sezon sonundaki payla ve performansla, yuvarlamasız geçer.
 */
export interface SeasonAvail {
  season: number;
  league: number;
  all: number;
  rated: number;
  ratingSum: number;
}

/** Oyuncuya verilen söz. `kind`: 0 forma şansı, 1 yeni sözleşme, 2 ayrılmasına izin. */
export interface PlayerPromise {
  kind: number;
  /** Sözün tutulmuş olması gereken gün. */
  due: Day;
  /** Söz verildiği andaki ölçü: maç sayısı (0) ya da sözleşme bitişi (1); 2'de uzatma sayısı. */
  base: number;
}

export interface Injury {
  kind: number;
  /** İyileşeceği gün (o gün oynayabilir). */
  until: Day;
}

export interface Player {
  id: PlayerId;
  first: string;
  last: string;
  nation: NationId;
  birth: Day;
  /** 0 sağ, 1 sol, 2 iki ayak. */
  foot: 0 | 1 | 2;
  height: number;
  /** Kilo (kg; şema 18). */
  weight: number;
  /** ATTR sırasıyla 10..200. */
  attrs: number[];
  /** POS sırasıyla mevki yatkınlığı 0..20. */
  pos: number[];
  /** HIDDEN sırasıyla 1..20. */
  hidden: number[];
  /** Mevcut / potansiyel yetenek 1..200. */
  ca: number;
  pa: number;
  /**
   * Gizli gelişim profili (V8, `player/devProfile.ts`): olgunlaşma zamanı, ulaşma eğilimi ve sıçrama tuzu tek tam sayıda.
   * Yoksa (eski kayıt) ilk gelişimde kimlikten sabit olarak türetilir. Değer, aday ve YZ kararına girmez.
   */
  dev?: number;
  /**
   * Gözlenebilir gelişim eğilimi (V8): son bir yılda kazanılan CA'nın ×10 kayan toplamı (haftalık sönümlü). Gerçekleşmiş
   * gelişimin kaydıdır; gerçek PA'yı ya da profili açığa vurmaz. Yoksa 0.
   */
  trend?: number;
  /** Kondisyon 0..100. */
  cond: number;
  /** Maç hazırlığı 0..100. */
  sharp: number;
  /**
   * Son ağır maçının günü (en az `BALANCE.sim.heavyMins` dakika oynadığı maç; hiç yoksa 0). Ondan sonraki
   * `slowNights` gece toparlanma yavaştır: haftada iki maç oynayan yorgunluk biriktirir.
   */
  played: Day;
  /** Milli takım izni: kulübüne döneceği gün (0 = izinde değil). O güne kadar kulüp maçında oynayamaz. */
  away: Day;
  /**
   * Maçta oynama hakkının başladığı gün (şema 19): kulübe katılmış ama tescili henüz geçerli olmayan oyuncu o güne
   * kadar maçta oynayamaz, antrenmana çıkar. Kısıt yoksa alan yoktur (günü geçince silinir).
   */
  eligible?: Day;
  /**
   * Son sakatlığından döndüğü gün (hiç yoksa 0). Dönüşten sonraki `BALANCE.sim.backDays` gün içinde maç eksiği
   * (düşük `sharp`) olan oyuncunun tekrar sakatlanma riski yüksektir (bkz. player/injury.ts `relapseFactor`).
   */
  back: Day;
  /**
   * Son hastalığından döndüğü gün (hiç yoksa 0). Hastalık sakatlık değildir: dönüşte tekrar sakatlanma riski artmaz
   * (`back` yazılmaz); oyuncu zayıf düşmüş (kondisyon) ve maç eksiğiyle (`sharp`) döner.
   */
  ill: Day;
  morale: number;
  /** Son maç puanları ×10 (en fazla 5; en yeni sonda). */
  form: number[];
  injury: Injury | null;
  /** Kalan ceza (maç), ceza kapsamına göre: [lig, ulusal kupalar, kıta kupaları]. */
  susp: number[];
  /** Cezaya sayılan sarı kart birikimi, aynı kapsam sırasıyla. */
  yellowAcc: number[];
  /**
   * `susp`in yeni sezona taşınacak payı, aynı kapsam sırasıyla: kırmızı karttan gelen ve kartın görüldüğü yarışmanın
   * o sezonki kuralı (`CardRules.carryRed`) taşınmasına izin veren ceza. Sezon devrinde yalnızca bu taşınır.
   */
  suspRed: number[];
  clubId: ClubId | null;
  contract: Contract | null;
  /** Kulübe katıldığı gün. */
  joined: Day;
  /** Piyasa değeri (önbellek; haftalık güncellenir). */
  value: Money;
  /** Satış listesinde mi. */
  listed: boolean;
  /** Kiralık listesinde mi. */
  forLoan: boolean;
  /**
   * Şema 20: kullanıcı oyuncusuna "satılık değil" dedi (yalnız değerinin belirgin üstünde bonservis teklifi gelir). Satış listesiyle birlikte
   * olmaz; işaret yoksa alan yoktur.
   */
  keep?: boolean;
  loan: Loan | null;
  pre: PreContract | null;
  /** Bireysel antrenman odağı: 0 yok, 1 teknik, 2 zihinsel, 3 fiziksel. */
  focus: number;
  /** Öğrenmeye çalıştığı mevki (POS indeksi); yoksa -1. */
  retrain: number;
  /** Kullanıcının bu oyuncu hakkındaki bilgisi 0..100 (bilgi sisi; 100 = özellikler tam bilinir). */
  known: number;
  /** Menajerin verdiği ve henüz sonuçlanmamış söz (yalnızca kullanıcının oyuncularında). */
  promise: PlayerPromise | null;
  /** Son birebir görüşmenin günü (0 = hiç). */
  talked: Day;
  /** Ayrılmak istiyor mu (mutsuzluk ya da tutulmayan söz sonucu). */
  wantAway: boolean;
  /** Milli maç ve milli gol sayısı. */
  caps: number;
  intGoals: number;
  /** Bu sezonun toplamı (bütün yarışmalar, bütün kulüpler). */
  stats: PlayerStats;
  /** Aynı sezonun kulüp + yarışma kırılımı; toplamı `stats` eder. */
  lines: PlayerCompLine[];
  history: PlayerSeasonLine[];
  /**
   * Geçen sezon oynayabileceği maç sayısı (kulüplerinde bulunduğu günlerde oynanan lig maçı ve kupalar dahil bütün
   * maçlar; süre payının paydası) ve puanlanan maçları. Geçmiş satırlarındaki dakikayla birlikte değerlemeye girer;
   * bilinmiyorsa (eski kayıt, sezonu olmayan oyuncu) null.
   */
  seasonAvail: SeasonAvail | null;
  /** Kariyer boyunca gerçekleşen kulüp değişiklikleri (en yeni sonda, en çok `MAX_PLAYER_DEALS`). */
  deals: PlayerDeal[];
  /** Veri paketindeki kaydı (kalıcı kimlik, doğrulanmış alanlar, açıklanan sözleşme); üretilen oyuncuda null. */
  data: PlayerData | null;
  /** Alışkanlıkları (`HABIT_KEYS` indeksleri, artan sırada; en çok `HABIT_MAX`). */
  habits: number[];
  /** Süren alışkanlık antrenmanı (yalnızca kullanıcının oyuncularında); yoksa null. */
  habitTrain: HabitTraining | null;
  /**
   * V4.1 (B4.2): sakatlık geçmişi, sıkıştırılmış: [bu sezonun hücresi, bir önceki sezonun, …] (sezonlar
   * `transfers.injSeason`e bağlı); hücre = sakatlık sayısı × 1000 + kaybedilen gün (en çok `valueModel.injSeasons`
   * hücre, sondaki boşlar yazılmaz; hastalık sayılmaz). Penceresi geçen ya da hiç sakatlanmamış oyuncuda alan yoktur.
   */
  inj?: number[];
  /**
   * V4.1: sezon başı değer kaydı (tek kayıt, sezon devrinde yenilenir): [değer kodu, sözleşme, milli takım, süren
   * sakatlık] (`player/value.ts markValues`; "değer neden değişti?"; pazar payı `transfers.vhHeat`ten ve doyumdan,
   * sakatlık geçmişinin payı `inj`den türetilir).
   * Sezon içinde gelen oyuncuda ve eski kayıtta yoktur.
   */
  vh?: number[];
  /**
   * V8: oyun öncesi (kaynak paketten gelen) sezonların süre kaydı, düz üçlüler [sezon, dakika, maç] (en yeni sezon önce,
   * en çok `valueModel.confidence.seasons`). `dakika` / `maç` −1 = bilinmiyor (sıfır DEĞİL). Yalnız kariyer başında paket
   * oyuncusuna yazılır; oyun içi sezonlar `history`dedir. Piyasa değeri bu kaydı son üç sezonun doğrulanmış süresi olarak okur
   * (`player/priorRecord.ts`). Kaydı olmayan oyuncuda alan yoktur: veri yok = bilinmiyor.
   */
  rec?: number[];
  /**
   * V8: yetenek (CA) geçmişi: her sezon başı kaydında (`markValues`) o günkü CA, en yeni önce, en çok 3. Piyasa değeri bundan
   * GÖZLENEN gelişim hızını okur (gizli potansiyeli değil). Kariyer başında tek öğedir (geçmiş bilinmiyor).
   */
  caLog?: number[];
  /**
   * Oyuncunun kendi piyasa payı: [1000 × ln(gerçek değer / formül), payın yazıldığı günkü CA]. Yalnız kariyer başında, güncel piyasa
   * değeri bilinen oyuncuya yazılır; değer hesabına çarpan olarak girer (`player/value.ts ownShare`). Alanı olmayan oyuncuda pay 1'dir.
   */
  worth?: number[];
}

/** Alışkanlık antrenmanı: kazandırılmak (`learn`) ya da bıraktırılmak istenen alışkanlık ve ilerlemesi (0..100). */
export interface HabitTraining {
  habit: number;
  learn: boolean;
  progress: number;
}

export const MAX_PLAYER_DEALS = 12;

/** Gerçekleşen işlem: piyasa tahmininden ve istenen bedelden ayrı tutulur. */
export interface PlayerDeal {
  day: Day;
  from: ClubId | null;
  to: ClubId | null;
  /** Ödenen toplam bonservis (bedelsiz ve kiralıkta kiralama ücreti; yoksa 0). */
  fee: Money;
  kind: TransferKind;
  /** İşlem günündeki piyasa tahmini. */
  value: Money;
  /**
   * Anlaşmanın kalemleri (bonservisli transferde): `fee` içindeki taksitli tutar ve taksit sayısı; `fee` dışındaki
   * koşullu ödemeler: maç sayısı bonusu ve sonraki satış payı (%). Koşullu kalemler gerçekleşirse ayrıca ödenir.
   */
  later: Money;
  months: number;
  bonus: Money;
  sellOn: number;
}

// ---------------------------------------------------------------------------------------------
// Taktik

export type Duty = 0 | 1 | 2; // savunma, destek, hücum

export interface TacticSlot {
  /** POS indeksi. */
  pos: number;
  /** ROLES indeksi. */
  role: number;
  duty: Duty;
  player: PlayerId | null;
  /** Oyuncu talimatları [şut, dripling, riskli pas]: 0 az, 1 dengeli, 2 çok. */
  ins: number[];
  /**
   * Hareket talimatları [ileri koşu, genişlik, geri dönüş, pres]: 0 az, 1 dengeli, 2 çok. Koşu oyuncuyu hücumda
   * öne ve ceza sahasına taşır (top kaybında yeri boş kalır); genişlik 0 içe girer, 2 çizgide kalır; geri dönüş
   * top rakipteyken hattına iner; pres rakip yarı sahada topa basar. Hepsinin kondisyon bedeli vardır.
   */
  mv: number[];
  /** Kullanıcı bu mevkinin rol, görev ve talimatlarını kilitledi mi (plan uygulanırken korunur): 0 hayır, 1 evet. */
  lock: number;
}

/**
 * İkinci diziliş: top rakipteyken alınan yerleşim (şema v22). Hücum yeri asıl dizilişten, savunma yeri buradan okunur.
 * `map[i]`: asıl dizilişin i. yerindeki oyuncunun bu yerleşimdeki yeri (0..10 permütasyonu; kaleci hep 0).
 */
export interface DefShape {
  formation: number;
  variant: number;
  map: number[];
}

/** Rakip oyuncuya özel emir (şema v23): 1 yakın markaj, 2 üstüne bas (bkz. `match/watch.ts`). */
export interface WatchOrder {
  id: PlayerId;
  mode: number;
}

/**
 * Duran top düzeni (şema v23; hepsi 0 = karışık, eski davranış; bkz. `BALANCE.match.pieces`). `att`: hücum korneri 1 ön direk,
 * 2 arka direk, 3 kısa; `def`: korner savunması 1 adam adama, 2 alan; `men`: kornerde öne giden 1 az, 2 çok; `fk`: ceza sahası
 * önündeki serbest vuruş 1 orta, 2 şut.
 */
export interface SetPieces {
  att: number;
  def: number;
  men: number;
  fk: number;
}

export interface Tactic {
  /** FORMATIONS indeksi. */
  formation: number;
  /** Dizilişin varyantı (FORMATIONS[formation].variants indeksi; 0 = temel yerleşim). */
  variant: number;
  /** Top rakipteyken alınan ikinci diziliş; null: tek diziliş (savunma yeri asıl dizilişin kendi yeridir). */
  defShape: DefShape | null;
  /**
   * Oyun planı: -1 özel (eski kayıt ya da plansız kurulmuş), 0 dengeli, 1 atak, 2 defans, 3 rölanti, 4 kontra,
   * 5 önde baskı. Plan yalnızca bir başlangıç noktasıdır: motor plan adına bakmaz, planın yazdığı görev,
   * talimat ve hareketleri okur. Taktik planın çıktısından ayrıldıysa görünüm "Özel" der (bkz. tactics/plans.ts).
   */
  plan: number;
  /** Planın yüklenen (güçlü) kanadı: 0 sol, 1 sağ (ayna). */
  mirror: number;
  /** 11 mevki; ilk eleman kalecidir. */
  slots: TacticSlot[];
  bench: PlayerId[];
  /** 1 çok savunmacı … 5 çok hücumcu. */
  mentality: number;
  /** 1 yavaş … 3 hızlı. */
  tempo: number;
  /** 1 dar … 3 geniş. */
  width: number;
  /** 1 az … 3 yoğun. */
  pressing: number;
  /** 1 geride … 3 önde. */
  defLine: number;
  /** 1 kısa … 3 uzun/direkt. */
  passing: number;
  /** Hücum yönü: 0 dengeli, 1 kanatlar, 2 merkez. */
  focus: number;
  /** Yüklenilen kanat (kendi bakışıyla): 0 yok, 1 sol, 2 sağ. Kanada açılan toplar o yana gider. */
  flank: number;
  /**
   * Kapatılan kanat (kendi bakışıyla): 0 yok, 1 sol, 2 sağ. Takım o kanada kayar: orada savunma varlığı artar,
   * öbür kanat açık kalır (bkz. BALANCE.match.guardFlank).
   */
  guard: number;
  /** Kontra atak: top kazanınca ilk hamlelerde dikine oyun (0 kapalı, 1 açık). */
  counter: number;
  /** Karşı baskı: top kaybından hemen sonra yoğun baskı (0 kapalı, 1 açık). */
  counterPress: number;
  /** Öndeyken zaman geçirme: 1 yok, 2 biraz, 3 çok. */
  timeWasting: number;
  /** Ofsayt tuzağı (0 kapalı, 1 açık). */
  offsideTrap: number;
  /** Pas riski: 1 güvenli (top saklama), 2 dengeli, 3 riskli (dikine ve ara pası). */
  risk: number;
  /** Top kazanınca ilk hedef: 0 belirtilmemiş, 1 arkaya (hızlı oyuncu boşluğa koşar), 2 ayağa (sırtı dönük forvet topu tutar). */
  outlet: number;
  pens: PlayerId | null;
  freeKicks: PlayerId | null;
  corners: PlayerId | null;
  captain: PlayerId | null;
  /** Rakibin oyuncularına özel emirler (en çok `WATCH_MAX`); o oyuncu karşıda sahada değilse emir işlemez. */
  watch: WatchOrder[];
  pieces: SetPieces;
}

// ---------------------------------------------------------------------------------------------
// Kulüp

/** Sezonluk gelir/gider kalemleri (LEDGER sırası, finance/finance.ts). */
export type Ledger = number[];

export interface ClubFinance {
  balance: Money;
  transferBudget: Money;
  /** Haftalık maaş bütçesi. */
  wageBudget: Money;
  /** Bu sezon transfer bütçesinden maaş bütçesine kaydırılmış haftalık tutar (`wageBudget`'ın içindedir; bkz. `finance/budgetShift.ts`). */
  wageShift: Money;
  /** `wageShift`'in, kaydırma anında zaten var olan maaş bütçesi aşımını kapatan kısmı: yönetimin sezon sonu ölçüsünde sayılmaz. */
  shiftCovered: Money;
  /** Bu sezonun kalemleri. */
  ledger: Ledger;
  /** Geçen sezonun kalemleri. */
  prev: Ledger;
  /** Defterin başladığı gün (sezon devri); aylık kapanışlar bundan sonrasını sayar. */
  ledgerFrom: Day;
  /** Bilet fiyat düzeyi 0..4 (2 = olağan). */
  ticket: number;
  /** Bu sezon satılan kombine sayısı. */
  seasonTickets: number;
  sponsor: Sponsor;
  /** Gelecek sezon için bekleyen sponsor teklifleri (seçilmezse sezon başında ikincisi imzalanır). */
  sponsorOffers: Sponsor[];
  /** Banka kredisi anaparası. */
  debt: Money;
  /** Uzun vadeli (yapılandırılmış) borç: kariyer başında paketten gelir, yoksa 0 (bkz. `finance/longDebt.ts`). */
  longDebt: Money;
  /** Uzun vadeli borcun ödeme planı: 0 olağan, 1 uzun, 2 kısa vade; ve son yapılandırmanın sezonu, yoksa 0 (bkz. `finance/restructure.ts`). */
  longPlan: number;
  planSeason: number;
  /**
   * Mali ceza (`finance/penalty.ts`): maaş/gelir kuralını üst üste aşan sezon sayısı, transfer yasağının kalan dönem sayısı (bonservisli ve
   * kiralık alım kapalı) ve bu sezona eksi başlanan puan.
   */
  breach: number;
  ban: number;
  points: number;
  /** Aylık kapanışlar, eskiden yeniye (en çok 24). */
  months: MonthLine[];
  /** Maaş/gelir kuralını geçen sezon aştı: bu sezon transfer bütçesi kısılır. */
  warned: boolean;
  /** Kulüp sahibinin tutumu: 0 temkinli, 1 dengeli, 2 yatırımcı (bkz. `BALANCE.finance.ownerTake`). */
  owner: number;
  /** Bu sezonun kıta kupası geliri (ödül kalemine de yazılır) ve geçen sezonunki. */
  euro: Money;
  prevEuro: Money;
  /** Geçen sezonun satışından kasada bırakılan net kazanç: bu sezonun transfer bütçesine eklenir. */
  reinvest: Money;
  /** Mali durum: 0 sağlam, 1 baskı altında, 2 kriz (satış zorunlu). */
  stress: number;
  /** Krizde bu sezon satıştan toplanması gereken tutar (sezonun satış geliri bunu karşılayınca biter); yoksa 0. */
  mustSell: Money;
  /** Son sezon sonunda sahibin kararı ve gerekçeleri; henüz yoksa null. */
  ownerNote: OwnerNote | null;
}

/**
 * Sezon sonunda kulüp sahibinin kasaya müdahalesi. `take`: tavanın üstünden çekilen, `kept`: satış kazancı
 * olarak kasada bırakılan, `give`: sahibin açığa koyduğu, `loan`: açığın krediye çevrilen kısmı. `reasons`:
 * gerekçe kodları (finance.ts `OWNER_REASON`).
 */
export interface OwnerNote {
  /** Kararın verildiği devirde başlayan sezon. */
  season: number;
  /** Müdahaleden önceki kasa, tavan ve taban. */
  before: Money;
  cap: Money;
  floor: Money;
  take: Money;
  kept: Money;
  /** Tavanın üstündeki paradan sahibin çekmeyip kulübün uzun vadeli borcuna yatırdığı kısım. */
  repaid: Money;
  give: Money;
  loan: Money;
  /** Sezonun satış ve alım toplamı, kıta kupası geliri. */
  sales: Money;
  purchases: Money;
  euro: Money;
  /** Maaş / işletme geliri oranı (%). */
  wageRatio: number;
  reasons: number[];
  /**
   * Karar günü gelecek sezonlara kalan transfer taksitleri: kulübün ödeyeceği ve alacağı. Sahip fazlayı ödenecek
   * taksit düşülmüş nakitten, açığı net konumdan (kasa − ödenecek + alınacak) hesaplar.
   */
  owed: Money;
  due: Money;
}

/** Ana sponsor anlaşması. */
export interface Sponsor {
  /** Yıllık tutar (aylık ödenir). */
  amount: Money;
  /** Geçerli olduğu son sezon. */
  until: number;
  /** Ligi üst yarıda bitirince sezon sonunda ödenen prim. */
  bonus: Money;
}

/** Ay kapanışı: o ayın geliri, gideri ve ay sonu kasası. */
export interface MonthLine {
  day: Day;
  balance: Money;
  income: Money;
  expense: Money;
}

/** Süren tesis yatırımı: 0 antrenman, 1 altyapı, 2 stadyum. */
export interface Project {
  kind: number;
  done: Day;
}

export interface ClubSeasonLine {
  season: number;
  comp: CompId;
  pos: number;
  pts: number;
}

export interface Club {
  id: ClubId;
  name: string;
  short: string;
  /** Skor tabelası için 3 harfli kısaltma. */
  code: string;
  nation: NationId;
  city: string;
  /** Ana ve ikinci renk (#rrggbb). */
  colors: [string, string];
  stadium: number;
  /** İtibar 1..10000. */
  rep: number;
  fin: ClubFinance;
  /** Tesis seviyeleri 1..10. */
  training: number;
  youth: number;
  comp: CompId;
  squad: PlayerId[];
  /** Başka kulübe kiralanmış oyuncular (sahibi bu kulüp). */
  loanedOut: PlayerId[];
  projects: Project[];
  /**
   * Antrenman düzeni. Yoğunluk 0..2; odak 0 dengeli, 1 teknik, 2 zihinsel, 3 fiziksel, 4 hücum, 5 savunma, 6 duran top, 7 taktik
   * uyum. `week` (v22): pazartesiden pazara yedi günün işi (`DAY_JOB`; boşsa haftalık düzen geçerlidir); `assist`: programı yardımcı
   * hoca maç takvimine göre kurar; `done`: son pazartesiden beri yapılan işler (haftalık hesapta okunur ve silinir).
   */
  regime: { intensity: number; focus: number; week: number[]; assist: boolean; done: number[] };
  /** U19 kadrosu. Bu oyuncular `players` dizisinde değildir; A takıma çıkınca oraya taşınır. */
  u19: Player[];
  /**
   * Rezerv (kadro dışı) listesi (V4.1): 1 Temmuz'da pakete göre kulüpte olan ama kadro planına (squadSize) sığmayan gerçek oyuncular.
   * `players` dizisinde ve `squad` içinde değildir (U19 gibi); sözleşmeli ve maaşlıdır (`wageBill` sayar), `clubId` = bu kulüp. Kadro
   * sınırına, maça, kayda sayılmaz. A takıma `youth/reserve.ts promoteReserve` ile çıkar (yeni kimlik), YZ kulübü fazlasını
   * sezon devrinde erit (`reserveNewSeason`).
   */
  reserve: Player[];
  tactic: Tactic;
  history: ClubSeasonLine[];
  /** Menajerin kimliği (`managers`); koltuk boşsa ya da kulübü kullanıcı yönetiyorsa null. */
  manager: number | null;
  board: Board;
  /** Kulübün personeli. */
  staff: Staff[];
  /**
   * İzleme listesi (YZ kulüpleri): gözlemcilerin takip ettiği oyuncular ve izledikçe artan bilgi (0..100).
   * Kulübün oyuncunun gizli potansiyelini ne kadar doğru kestirdiğini belirler. Kullanıcının kulübünde boştur
   * (kullanıcının bilgisi `player.known` ile tutulur).
   */
  watch: WatchEntry[];
  /**
   * Kıta kupası listesi: lig aşamasından itibaren kıta maçlarında yalnızca bu oyuncular ve genç oyuncular
   * oynayabilir. Boşsa (kulüp kupada değil ya da lig aşaması kurası çekilmedi) kısıt yoktur.
   */
  euro: PlayerId[];
  /**
   * Lig kayıt listesi (V4.1 / A1.2, şema 19, isteğe bağlı): ligin kuralında yetişmiş oyuncu kotalı liste varsa (ör. 25
   * kişi, en az 8 yetişmiş) ligde yalnızca bu oyuncular ve liste dışı gençler oynar. Yoksa ya da boşsa kısıt yoktur.
   */
  lg?: PlayerId[];
  /**
   * Sahada gösterilen oyun: tam motorla oynanan son maçlarda herkesin görebildiği [diziliş, pres, pas oyunu]
   * üçlüleri (eskiden yeniye; pas oyunu oynanan uzun top payından sınıflanır: 1 kısa, 2 karışık, 3 uzun).
   * Rakip hocalar maç önü tahminini talimattan değil buradan kurar (career/observe.ts). Hoca değişince sıfırlanır.
   */
  shown: number[];
  /** Kulübün kalıcı transfer ve altyapı kimliği (şema 19, C8): hoca değişse de kulüpte kalır. */
  ident: ClubIdent;
  /**
   * V4.1 (T1): tamamlanmış son üç sezonun bonservis satış ve alım toplamı, en yeni başta [satış, alım, satış, alım,
   * satış, alım] (`transfer/economy.ts`); YZ harcama tavanı ve kimlik kayması okur. Eski kayıtta boş.
   */
  trade?: number[];
}

/**
 * Kulüp kimliği (`transfer/identity.ts`). `transfer`: 0 genç alıp geliştirip satar, 1 hazır yıldız alır (şampiyonluk
 * ister), 2 yerli çekirdeği korur, 3 düşük bütçeyle ligde kalmaya çalışır. `youth`: altyapıya güven 1..5.
 * `profile`: altyapının ürettiği oyuncu: 0 dengeli, 1 savunma, 2 oyun kurucu, 3 hücum.
 */
export interface ClubIdent {
  transfer: number;
  youth: number;
  profile: number;
}

/**
 * Hocanın bir rakipten öğrendiği (C6): türü `MEMO` (career/coachStyle.ts), değeri, öğrendiği gün ve güveni (0..100).
 * `coach`: o maçta rakibi yöneten (menajer kimliği; kullanıcı -2, menajersiz -1); rakibin hocası değişince bulgu zayıflar.
 */
export interface CoachMemo {
  club: ClubId;
  coach: number;
  day: Day;
  kind: number;
  value: number;
  conf: number;
}

export interface WatchEntry {
  player: PlayerId;
  know: number;
}

/** Aynı oyuncuya talip olan başka bir kulübün oyuncuya önerdiği sözleşme. */
export interface RivalBid {
  club: ClubId;
  terms: ContractTerms;
}

/** Yönetimin sezon beklentisi ve menajere güveni. */
export interface Board {
  /** Beklenen lig sırası (1 tabanlı); henüz belirlenmediyse 0. */
  target: number;
  /** Güven 0..100. */
  confidence: number;
  /** Bu sezon uyarı verildi mi (kullanıcının kulübü için). */
  warned: boolean;
  /** Sezon başında oynanan kıta kupasının türü (`Cup.kind`); kıta kupası yoksa -1. */
  euroCup: number;
  /** O kupada beklenen aşama (career/board.ts ölçeği: 0 ön eleme, 1 lig aşaması, 2+i eleme turu i, en üstü şampiyonluk); kıta kupası yoksa -1. */
  euroGoal: number;
  /** Sezon başında tanınan haftalık maaş bütçesi: sezon sonunda bütçe buna göre değerlendirilir (bilinmiyorsa 0). */
  wageGoal: Money;
  /** Güven değişimlerinin gerekçeleri, eskiden yeniye (yalnızca kullanıcının kulübünde dolar; en çok `MAX_BOARD_NOTES`). */
  notes: BoardNote[];
}

export const MAX_BOARD_NOTES = 30;

/**
 * Yönetimin güven değişimi gerekçesi. `kind`: 0 aylık lig değerlendirmesi, 1 sezon sonu lig, 2 sezon sonu kıta
 * kupası, 3 kupa şampiyonluğu, 4 sezon sonu bütçe, 5 basın açıklaması, 6 basında verilen söz, 7 maç önü iddiası,
 * 8 ulusal kupada erken tur sürprizi (a: 0 alt ligden takıma elenildi, 1 üst ligden takım elendi).
 * `a`/`b`/`c` türe göre: lig (hedef sıra, gerçek sıra, tehlike kodu `ZONE`), kıta kupası (beklenen aşama kodu, ulaşılan aşama kodu,
 * başlanan kupa türü × 10 + bitirilen kupa türü), kupa (kupa türü, 0, 0), bütçe (durum kodu, yüzde, 0), basın
 * (0, 0, 0), söz (1 tutuldu / 2 tutulmadı, 0, 0), iddia (1 kazanıldı / 0, 0, 0). Aşama kodları `cup.ts` tur
 * kodlarıdır; kupayı kazanmak `STAGE_WINNER`.
 */
export interface BoardNote {
  day: Day;
  kind: number;
  delta: number;
  a: number;
  b: number;
  c: number;
}

/** YZ menajer: taktik tercihleri kulübünün oyununu belirler; başarıya göre işini kaybeder ya da büyük kulübe geçer. */
/** Personel üyesi. `role`: 0 yardımcı antrenör, 1 antrenör, 2 gözlemci, 3 sağlıkçı, 4 sportif direktör. */
export interface Staff {
  id: number;
  first: string;
  last: string;
  nation: NationId;
  birth: Day;
  role: number;
  /** Genel nitelik 1..20: göreve özgü üç niteliğin ortalaması. */
  skill: number;
  /** Göreve özgü üç nitelik 1..20 (sıra ve etki: `staff/staff.ts SKILL`). */
  attrs: [number, number, number];
  /** Haftalık maaş. */
  wage: Money;
  /** Sözleşmenin bittiği yıl (30 Haziran); boştaki kişide 0, kullanıcıya dargın olanda dargınlığın bittiği sezon. */
  until: number;
  /** Başka kulübün teklifi geri çevrildi: sözleşmesini yenilemez, bitince ayrılır. Boştaki kişide: kullanıcıya dargın, ona dönmez. */
  leaving: boolean;
  /** Bugünkü kulübüne katıldığı gün (maaşı artınca aynı oranda öne kayar, bkz. `staffDeals.ts raiseWage`); dünya kurulurken oradaysa ya da boştaysa 0. */
  since: Day;
}

/** Başka bir kulübün kullanıcının çalışanı için teklifi (bkz. `staff/staffDeals.ts`). */
export interface StaffBid {
  staff: number;
  club: ClubId;
  /** Kulübe ödenecek tazminat ve çalışana önerilen haftalık maaş. */
  fee: Money;
  wage: Money;
  /** Yanıt için son gün; geçerse teklif geri çevrilmiş sayılır. */
  until: Day;
}

export interface Manager {
  id: number;
  first: string;
  last: string;
  nation: NationId;
  birth: Day;
  /** İtibar 1..10000 (kulüp itibarıyla aynı ölçek). */
  rep: number;
  /** Tercih ettiği diziliş ve oyun anlayışı (Tactic alanlarıyla aynı ölçekler). */
  formation: number;
  mentality: number;
  tempo: number;
  pressing: number;
  passing: number;
  /**
   * Kalıcı karakter (1..5); menajer kulüp değiştirse de aynı kalır.
   * risk: risk iştahı (1 temkinli … 5 gözü kara). patience: değişiklik sabrı (1 erken … 5 geç).
   * adapt: rakibe ve maçın gidişine uyum (1 kendi oyununu oynar … 5 her şeyi rakibe göre kurar).
   */
  risk: number;
  patience: number;
  adapt: number;
  /**
   * Hocanın kulüpten kulübe taşıdığı anlayış (şema 19, C6; `career/coachStyle.ts`): ikinci tercih diziliş ailesi
   * (FORMATIONS indeksi), savunma hattı 1..3, gençlere güven 1..5, rotasyon eğilimi 1..5 ve oyuncu değiştirme eğilimi
   * (1 geç ve az … 5 erken ve çok).
   */
  alt: number;
  line: number;
  youth: number;
  rotation: number;
  subs: number;
  /** Rakiplerden öğrendikleri (en yeni sonda; rakip başına en çok iki bulgu ve bir tepki). */
  memo: CoachMemo[];
  /** Tam motorla yönettiği son maçlardaki ilk oyuncu değişikliği dakikaları (herkesin gördüğü; değişiklik yoksa 0). */
  subMins: number[];
  clubId: ClubId | null;
  /** Şimdiki görevine (ya da boşta kalmaya) başladığı gün. */
  since: Day;
}

/** Menajeri olmayan kulüp: bir süre sonra YZ doldurur; kullanıcı başvurabilir. */
export interface Vacancy {
  club: ClubId;
  day: Day;
}

export interface Nation {
  id: NationId;
  code: string;
  name: string;
  /** Kıta katsayısı: son sezonların puanı (×100, en yeni sonda; en çok 5 sezon). */
  coef: number[];
}

// ---------------------------------------------------------------------------------------------
// Müsabaka

export interface TableRow {
  club: ClubId;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
  /** Son 5 maç: 3 galibiyet, 1 beraberlik, 0 mağlubiyet (en yeni sonda). */
  form: number[];
}

/**
 * Kart ve ceza kuralları: organizasyonun o sezonki kuralıdır (lig kuralıyla ya da kupayla birlikte her sezon yeniden
 * yazılır). Kart görüldüğü anda geçerli kural uygulanır; sonraki sezon kural değişse de önceki ceza kendi kuralıyla sürer.
 */
export interface CardRules {
  /** Kırmızı kartın getirdiği ceza (maç): [ikinci sarıdan, doğrudan kırmızıdan]. */
  redBan: number[];
  /** Kırmızı karttan kalan, çekilmemiş ceza aynı kapsamda yeni sezona taşınır mı (sarı birikimi hiçbir zaman taşınmaz). */
  carryRed: boolean;
  /** Bu kadar eşleşmeli eleme turu (4 = çeyrek final) bitince tek sarılar silinir; 0: sezon içinde silinmez. */
  wipeAfterTies: number;
  /** Ön eleme bitince tek sarılar silinir mi. */
  wipeAfterQual: boolean;
}

export interface LeagueRules {
  pointsWin: number;
  pointsDraw: number;
  promoted: number;
  relegated: number;
  subs: number;
  bench: number;
  /** Kaç sarı kartın bir maç ceza getirdiği (o sezonun kuralı). */
  yellowLimit: number;
  /** Kırmızı kart cezası, taşınma ve sıfırlanma kuralları (o sezonun kuralı). */
  cards: CardRules;
  /** Puan eşitliğinde önce ikili averaj (aralarındaki maçlar) mı, yoksa genel averaj mı bakılır. */
  h2h: boolean;
  /** Yükselme play-off'una giren kulüp sayısı (0: yok). Son yükselme yeri play-off'un galibine verilir. */
  playoff: number;
  /** Düşme play-off'u (1: var; yoksa alan bulunmaz): son düşme yerindeki kulüp alt ligin son yükselme yerindekiyle çift maç oynar. */
  relPlayoff?: number;
  /** İki konferanslı ligde şampiyonluk play-off'una konferans başına giren kulüp sayısı (yoksa alan bulunmaz: şampiyon ligin birincisidir). */
  title?: number;
  /**
   * Eşitlik bozma zinciri (organizasyonun kuralı; `comp/table.ts`): 0 averaj → gol, 1 ikili puan → ikili averaj →
   * averaj → gol, 2 averaj → gol → ikili puan, 3 averaj → ikili puan → ikili averaj → gol, 4 galibiyet → averaj → gol → ikili puan. Yoksa `h2h` alanından (1 ya da 0).
   */
  tie?: number;
}

export interface Competition {
  id: CompId;
  nation: NationId;
  kind: 'league';
  tier: number;
  name: string;
  short: string;
  clubs: ClubId[];
  rules: LeagueRules;
  /** Sıralı puan durumu (lider başta). */
  table: TableRow[];
  rounds: number;
  /** Maç günü: 0 pazartesi … 6 pazar. */
  weekday: number;
  /** İki konferanslı ligin kulüpleri, konferans başına (`rules.title`); tek tablolu ligde alan bulunmaz. */
  conf?: ClubId[][];
  /** Bu ligin kulüplerinin U19 ligi (hızlı sonuç): puan durumu ve oynanan tur sayısı. */
  u19: { table: TableRow[]; round: number };
}

/** Kupa türü: 0 ulusal kupa, 1 süper kupa, 2–4 kıta kupaları (üst, orta, alt), 5 yükselme play-off'u. */
export type CupKind = number;

/** Eleme turunda bir eşleşme. Kura çekilene kadar fikstürde iki taraf da -1'dir. */
export interface CupTie {
  /** Tek maçlı turda maçın, çift maçlı turda ilk maçın fikstürü (`home` ilk maçın ev sahibidir). */
  fixture: number;
  /** Çift maçlı turda rövanşın fikstürü (ev sahibi `away`); tek maçlı turda -1. */
  second: number;
  home: ClubId;
  away: ClubId;
  /** Tur atlayan kulüp; eşleşme bitene kadar -1. */
  winner: ClubId;
  /** Penaltı atışları, atışların yapıldığı maçın [ev, deplasman] sırasıyla; penaltıya gitmediyse boş. */
  pens: number[];
  /**
   * Uzatmada atılan goller, turu belirleyen maçın [ev, deplasman] sırasıyla; uzatma oynanmadıysa boş. O maçın
   * fikstüründeki skor uzatmayı içerir: normal süre skoru = fikstür skoru − uzatma golleri.
   */
  extra: number[];
  /**
   * Çift maçlı eşleşmede ilk maçtan çıkan ders (rövanş planı için): [ilk maçın ev sahibinin kendi sol, orta,
   * sağ koridorundan yediği tehlikeli giriş, sonra deplasman takımının aynı üçlüsü]. İlk maç oynanmadıysa,
   * tek maçlıysa ya da maç ayrıntısız (hızlı) oynandıysa boş.
   */
  memo: number[];
}

export interface CupRound {
  day: Day;
  /** Eşleşme başına maç sayısı: 1 tek maç, 2 ilk maç + rövanş (toplam skora bakılır). */
  legs: number;
  /** Bu turun fikstür kimlikleri (kura çekilmeden önce yer tutucu); çift maçlı turda önce ilk maçlar, sonra rövanşlar. */
  fixtures: number[];
  /** Kura çekildiyse eşleşmeler (fikstürlerle aynı sırada); çekilmediyse boş. */
  ties: CupTie[];
}

/**
 * Kıta kupasında play-off turundan önceki ön tur (V4.1 / D9.2): fikstürlerinin `round` değeri −1, −2 … (oynanış
 * sırasıyla). Kura, önceki ön tur ve bu tura kulüp düşüren üst kupa turları bitince çekilir (`comp/cup.ts drawEurope`).
 */
export interface PreRound extends CupRound {
  /** Bu turda kuraya ilk kez giren kulüpler; üst kupadan düşenler de elendikleri gün buraya yazılır. */
  enter: ClubId[];
  /** Turda oynanacak eşleşme sayısı (kuradan önce bilinir; fikstür yer tutucuları bu kadardır). */
  size: number;
  /**
   * Elenen nereye düşer (şema 25): [kupa türü, aşama] şampiyonlar yolu, ardından lig yolu. Aşama: 1 lig aşaması, 0 play-off,
   * −n o kupanın n'inci ön turu; tür −1 ise elenir. Alan yoksa kupa eski düzendedir (elenen alt kupaya, `Cup.late`).
   */
  to?: number[];
  /** İki yollu turda şampiyonlar yolunun eşleşme sayısı: turun ilk eşleşmeleridir. Tek yollu turda alan yok. */
  path?: number;
}

export interface CupGroup {
  clubs: ClubId[];
  table: TableRow[];
}

/**
 * Kupa: isteğe bağlı ön eleme + grup ya da lig aşaması + eleme turları. Her sezon yeniden kurulur.
 *
 * Kıta kupalarında lig aşaması tek tablodur (`groups` tek gruptur): ilk `direct` takım doğrudan ikinci eleme
 * turuna çıkar, sonraki takımlar ilk eleme turunda (play-off) oynar, kalanlar elenir.
 */
export interface Cup {
  id: number;
  kind: CupKind;
  /** Ulusal kupalarda ülke; kıta kupalarında -1. */
  nation: NationId;
  clubs: ClubId[];
  /** İlk eleme turunu oynamadan ikinci tura katılan kulüpler (lig aşamalı kupada ilk `direct` takım). */
  byes: ClubId[];
  groups: CupGroup[];
  /** Grup aşamasının maç haftası sayısı (grup yoksa 0). Eleme turlarının `round` değeri bundan sonra başlar. */
  groupRounds: number;
  /** Lig aşamasından doğrudan ikinci eleme turuna çıkan takım sayısı; lig aşaması yoksa 0. */
  direct: number;
  /** Lig aşamasından önceki çift maçlı ön eleme turu (fikstürlerinin `round` değeri 0); yoksa null. */
  qual: CupRound | null;
  rounds: CupRound[];
  /**
   * Play-off turundan önceki ön turlar (V4.1 / D9.2, kıta havuzlu dünyada), oynanış sırasıyla; yoksa alan yok. Ön tur
   * varken (ya da üst kupadan kulüp beklenirken) play-off kurası onlar bitince çekilir: `wait` play-off'a doğrudan girenler ve
   * düşenler, `champs` şampiyonlar yolu.
   */
  pre?: PreRound[];
  wait?: ClubId[];
  champs?: ClubId[];
  /**
   * Yalnız şema 24 ve öncesinde kurulmuş kupada: üst kupanın ön turlarında elenip bu kupaya düşecek kulüp sayısı; `wait`
   * varsa play-off'a, yoksa doğrudan lig aşamasına girerler. Yeni kupada düşme yeri `PreRound.to` içindedir.
   */
  late?: number;
  /** Kupayı kazanan; final oynanana kadar -1. */
  winner: ClubId;
  /** Bu kupada kaç sarı kartın bir maç ceza getirdiği (o sezonun kuralı). */
  yellowLimit: number;
  /** Bu kupanın kırmızı kart cezası, taşınma ve sıfırlanma kuralları (o sezonun kuralı). */
  cards: CardRules;
}

export interface Fixture {
  /** Sezon içi kimlik = `fixtures` dizisindeki indeks. */
  id: number;
  /** Lig maçında müsabaka kimliği; kupa maçında -1. */
  comp: CompId;
  /** Kupa maçında kupa kimliği; lig maçında -1. */
  cup: number;
  round: number;
  day: Day;
  home: ClubId;
  away: ClubId;
  played: boolean;
  hg: number;
  ag: number;
  att: number;
  /** Goller, düz üçlüler hâlinde: dakika, oyuncu, taraf (0 ev, 1 deplasman; +2 penaltı, +4 kendi kalesine). */
  goals: number[];
  /**
   * Ertelenen lig maçının asıl günü (V4.1 / D9.4, şema 19, isteğe bağlı): kulüplerden birinin kupa maçı en kısa dinlenme
   * süresini bozduğu için maç `day` gününe alındı. Ertelenmemiş maçta yoktur.
   */
  orig?: Day;
}

// ---------------------------------------------------------------------------------------------
// Transfer

export type OfferStatus = 'pending' | 'countered' | 'agreed' | 'rejected' | 'done' | 'withdrawn';

/** transfer: bonservisli satış; loan: kiralama; renew: sözleşme yenileme; pre: sezon sonu için ön anlaşma. */
export type OfferKind = 'transfer' | 'loan' | 'renew' | 'pre';

/** Kulüpler arası anlaşmanın şartları. */
export interface DealTerms {
  /** Peşin ödenen bedel (kiralamada kiralama bedeli). */
  fee: Money;
  /** Taksitle ödenecek toplam tutar ve taksit sayısı (aylık). */
  later: Money;
  months: number;
  /** Oyuncunun sonraki satışından satıcıya kalacak pay (%). */
  sellOn: number;
  /** Oyuncu yeni kulübünde belirli sayıda maça çıkınca ödenecek bonus. */
  bonus: Money;
  /** Kiralama: maaşın alıcının ödediği yüzdesi ve satın alma opsiyonu (0 = yok). */
  share: number;
  option: Money;
}

/** Oyuncuyla sözleşme görüşmesinin durumu. */
export interface Talks {
  /** Yapılan öneri sayısı. */
  rounds: number;
  /** Kalan sabır; sıfıra inerse oyuncu masadan kalkar. */
  patience: number;
  /** Oyuncunun şu anki talebi. */
  ask: ContractTerms;
}

export interface Offer {
  id: number;
  kind: OfferKind;
  player: PlayerId;
  /** Alıcı kulüp. */
  from: ClubId;
  /** Satıcı kulüp; serbest oyuncuda null. */
  to: ClubId | null;
  terms: DealTerms;
  /** Satıcının karşı teklifi (status = countered). */
  counter: DealTerms | null;
  /** Bedel pazarlığında geçen tur sayısı. */
  rounds: number;
  /** Alıcının oyuncuya önerdiği / anlaşılan sözleşme. */
  contract: ContractTerms | null;
  talks: Talks | null;
  /** Kullanıcının teklifinde bedelde anlaşılınca ortaya çıkan diğer talipler; oyuncu paketler arasında seçer. */
  rivals: RivalBid[];
  day: Day;
  status: OfferStatus;
  /**
   * V4: satıcının açılış talebi (gizli kabul sınırı değil): kullanıcının bonservis teklifinde teklif anında yazılır ve o teklif için
   * verilmiş fiyat sözüdür (`transfer/pricing.ts quotedAsk`); yanıtta güncellenir.
   */
  ask?: Money;
  /** `ask` verildiğinde belgelenmiş talip sayısı: söz, yalnız sonradan çıkan talipler kadar yükselebilir. */
  bids?: number;
  /** V4: satıcının yanıt gerekçeleri (`PRICE_REASONS` indeksleri, transfer/pricing.ts). */
  why?: number[];
  /**
   * V4.1 (T2, D10.2): kullanıcının alımında oyuncuyla anlaşıldıktan sonraki sağlık kontrolü raporu [bulgu (1 hafif, 2 ciddi,
   * 3 kaldı), bulgu bitleri (`MED_FLAG`), yeniden yapılandırma denendi mi (0/1)]. Rapor açıkken imza kullanıcının kararını
   * bekler (imzala, yeniden yapılandır, vazgeç); para imzadan önce el değiştirmez. Temiz raporda alan yazılmaz.
   */
  med?: number[];
}

export type TransferKind = 'transfer' | 'free' | 'release' | 'youth' | 'retire' | 'loan' | 'loanEnd';

export interface TransferRecord {
  day: Day;
  player: PlayerId;
  name: string;
  from: ClubId | null;
  to: ClubId | null;
  fee: Money;
  kind: TransferKind;
}

/** Taksitli ödeme: her ay başında `amount` ödenir. */
export interface Installment {
  from: ClubId;
  to: ClubId;
  amount: Money;
  /** Kalan taksit sayısı. */
  left: number;
  /** Taksitin bağlı olduğu oyuncu (V4 ödeme defteri için; eski kayıtlarda yok). */
  player?: PlayerId;
}

/**
 * Ödeme defterinin kalemi (V4): kulüpler arası her bonservis ödemesi tek satırdır; ödeyenin gideri ile alacaklının
 * geliri aynı gün, aynı tutarla yazılır. `kind`: 0 peşinat, 1 taksit, 2 başarı (maç sayısı) bonusu, 3 sonraki satış
 * payı, 4 kiralama bedeli, 5 satın alma opsiyonu, 6 dünya dışına ödenen bedel. Dünya dışı taraf −1.
 */
export interface TransferPayment {
  day: Day;
  payer: number;
  payee: number;
  player: PlayerId;
  kind: number;
  amount: Money;
}

/** Koşullu madde: 0 sonraki satış payı (value = %), 1 maç sayısı bonusu (value = tutar, left = kalan maç). */
export interface DealClause {
  kind: number;
  player: PlayerId;
  /** Ödeyecek kulüp (oyuncunun şimdiki kulübü) ve alacaklı kulüp. */
  payer: ClubId;
  to: ClubId;
  value: number;
  left: number;
}

/**
 * Planlı geçiş (şema 19): bugün anlaşılmış, ileri bir günde gerçekleşecek transfer ya da kiralama. Üç tarih ayrıdır:
 * `agreed` anlaşma günü, `join` oyuncunun kulübe katıldığı gün (para ve sözleşme o gün işler), `eligible` maçta
 * oynama hakkının başladığı gün (`join` ya da sonrası). Geçiş `join` günü sabahı, o günün maçlarından önce ve tam
 * bir kez gerçekleşir; koşulları tutmuyorsa (oyuncu artık satıcıda değil, yabancı sınırı dolu) düşer.
 * `origin`: 0 oyun içi anlaşma (transfer dönemi kapalıyken), 1 veri paketindeki gerçek takvim (yalnız "gerçek
 * takvimi izle" seçeneğiyle). `est`: gün ya da bedel kaynakta yok, tahmin.
 */
export interface PlannedMove {
  id: number;
  player: PlayerId;
  /** Anlaşma günündeki sahibi kulüp; serbest oyuncuda null. */
  from: ClubId | null;
  to: ClubId;
  kind: 'transfer' | 'loan';
  agreed: Day;
  join: Day;
  eligible: Day;
  deal: DealTerms;
  /** Oyuncunun yeni sözleşmesi (kiralamada null); null ise geçiş günü olağan şartlar üretilir. */
  terms: ContractTerms | null;
  /** Anlaşma günü alıcının transfer bütçesinden ayrılan tutar (geçişte ya da düşüşte geri yazılır). */
  reserved: Money;
  /** Bedel geçiş günü oyuncunun piyasa değerinden hesaplanır (gerçek takvimde bedeli açıklanmamış geçiş). */
  feeAtJoin: boolean;
  /** Kiralamanın son günü (kiralama değilse 0). */
  until: Day;
  origin: number;
  est: boolean;
  /**
   * Tarihli katman işlemi (V8): `return` kiralık oyuncu `join` gününde sahibine döner (`to` = sahibi), `exit` oyuncu satılıp oyun dünyasından
   * ayrılır (`to` = `from`; bedel satan kulübe yazılır), `release` sözleşmesi bitip serbest kalır (`to` = `from`). Yoksa olağan transfer/kiralama.
   * Eski kayıtlarda alan yoktur (tolere edilir).
   */
  act?: 'return' | 'exit' | 'release';
}

export interface TransferState {
  /** 0 kapalı, 1 yaz dönemi, 2 kış dönemi. */
  window: number;
  offers: Offer[];
  nextOfferId: number;
  /** Bu sezonun işlemleri. */
  history: TransferRecord[];
  /** Kullanıcının kısa listesi. */
  shortlist: PlayerId[];
  installments: Installment[];
  clauses: DealClause[];
  /** Emsal bedellerden doğan mevki grubu çarpanları (GROUP sırasıyla; 1 = nötr). */
  heat: number[];
  /** V4: mevki grubu başına emsal sayısı (haftalık sönümlenir); yoksa 0 sayılır. */
  heatN?: number[];
  /**
   * V4.1 (B4.2): emsal kapsamları, müsabaka × mevki grubu ve ülke × mevki grubu düz dizileri (satıcının ligi ve ülkesi;
   * `player/value.ts scopedHeat`) ve söndürülmüş emsal sayıları. Eski kayıtta yoktur (kapsamda emsal yok sayılır).
   */
  heatComp?: number[];
  heatCompN?: number[];
  heatNat?: number[];
  heatNatN?: number[];
  /**
   * 1: değerlemede liglerin piyasa payı uygulanır (`player/value.ts leagueShare`; şema 21 ve sonrası kariyerler). 2: aynısı, güçleri düzey
   * adımından geçmiş dünyada (`player/levelStep.ts`; güncel kadroyla açılan kariyer): lig payı o güçlerin tablosundan okunur, ligi oynanmayan
   * ülkenin kulübünün hedef düzeyi liginin payı kadar kayar. Daha eski kariyerde alan yoktur: süren oyunda değerler bir haftada sıçramaz.
   */
  leagues?: number;
  /** V4.1: oyuncuların değer kaydının (`Player.vh`) yazıldığı gün; yoksa kayıt açıklanmaz. */
  vhDay?: Day;
  /** V4.1: oyuncu sakatlık kayıtlarının (`Player.inj`) bağlı olduğu sezon; yoksa kayıt yok sayılır, ilk sakatlıkta yazılır. */
  injSeason?: number;
  /**
   * V4.1 / P1c-3: dünyanın kulüplü oyuncularının CA dağılımı (×100; `valueModel.anchorKnots` binde-yüzdelik düğümleri):
   * kariyer başında (`caQBase`) ve bu hafta (`caQNow`). Değerlemenin para ölçeği çapası (`player/value.ts caShiftTable`).
   * Eski kayıtta yoktur: ilk haftalık ölçümde o günün dağılımı başlangıç sayılır.
   */
  caQBase?: number[];
  caQNow?: number[];
  /**
   * V8: mevki kıtlığı çarpanı (mevki grubu sırasıyla, ×1000 tam sayı): grubun nitelikli oyuncu arzının kulüplerin kadro ihtiyacına
   * oranı, gruplar arası ağırlıklı ortalamaya göre (haftalık, `player/value.ts updateCaAnchor`). Yoksa 1 (nötr).
   */
  scarcity?: number[];
  /** V4.1: o günün emsal çarpanları ([dünya, lig, lig sayısı, ülke, ülke sayısı]; 4 basamak), değer kaydının pazar payı için. */
  vhHeat?: number[][];
  /** V4: bu sezonun kulüpler arası bonservis ödemeleri (bkz. `TransferPayment`); yoksa boş. */
  book?: TransferPayment[];
  /** Planlı geçişler (şema 19), katılma gününe göre değil anlaşma sırasına göre. */
  moves: PlannedMove[];
  nextMoveId: number;
  /**
   * Hafif kıta kulüplerinin yetişkin takviyesi (şema 19, C8): sezon başına bir satır, `LIGHT_STRIDE` sayılık
   * [sezon, takviye sayısı, CA toplamı, yaş toplamı, haftalık maaş toplamı, değer toplamı, (CA − kulüp düzeyi)
   * toplamı, dünya içinden gelen]. Takviyeler dünya dışı pazardan gelir (bonservis ödenmez); `transfers/identity.ts`.
   */
  light: number[];
  /**
   * V4.1 (T1): hafif kulüp takviyesinin bedelleri, sezon başına bir satır [sezon, dünya dışına ödenen bonservis toplamı,
   * dünya içinden bonservisle gelen oyuncu sayısı, onların bonservis toplamı] (`transfer/identity.ts`). Eski kayıtta boş.
   */
  lightFee?: number[];
  /**
   * V4.1 (T2, C8.2): YZ transfer kararlarının gerekçesi, satır başına `WHY_STRIDE` sayı [oyuncu, paketlenmiş kod: alan
   * kulüp, alım/satış gerekçesi, parametre] (`transfer/squadPlan.ts`; yalnız kulübünde duran son bir yılın gelişleri, en çok `WHY_MAX`).
   * Eski kayıtta boş.
   */
  why?: number[];
}

// ---------------------------------------------------------------------------------------------
// Sezon arşivi

export interface SeasonAward {
  /** 'topScorer' | 'topAssist' | 'bestPlayer' */
  kind: string;
  comp: CompId;
  player: PlayerId;
  name: string;
  club: ClubId | null;
  /**
   * Oyuncu ödüllerinde: o ligde o sezon forma giydiği kulüpler, ilk maç sırasıyla (`club` bunların sonuncusudur:
   * ödül oyuncunun bugünkü kulübüne değil o ligde oynadığı döneme bağlıdır). Menajer ödülünde tek kulüp.
   */
  clubs: ClubId[];
  value: number;
}

export interface SeasonCompSummary {
  comp: CompId;
  /** Sıralı kulüp kimlikleri (lider başta). */
  order: ClubId[];
  /** Şampiyonluk play-off'u oynanan ligin şampiyonu; alan yoksa şampiyon sıralamanın ilkidir (`championOf`). */
  champ?: ClubId;
  pts: number[];
  promoted: ClubId[];
  relegated: ClubId[];
}

export interface SeasonCupSummary {
  kind: CupKind;
  nation: NationId;
  winner: ClubId;
  runnerUp: ClubId;
}

export interface SeasonArchive {
  season: number;
  comps: SeasonCompSummary[];
  awards: SeasonAward[];
  /** Sezonun kupa sonuçları. */
  cups: SeasonCupSummary[];
  /** Kullanıcının kulübü, sırası ve müsabakası. */
  userClub: ClubId | null;
  userPos: number;
  userComp: CompId;
}

// ---------------------------------------------------------------------------------------------
// Zaman, gelen kutusu

export type ScheduledEventType = 'week' | 'month' | 'windowOpen' | 'windowClose' | 'seasonEnd' | 'newSeason';

/** Olay kuyruğu kaydı. Sıra: gün → öncelik → seq (eşitlik kalmaz, sıra kararlıdır). */
export interface ScheduledEvent {
  day: Day;
  priority: number;
  seq: number;
  type: ScheduledEventType;
  arg: number;
}

export type InboxParams = Record<string, string | number>;

export interface InboxRef {
  /** 'player' | 'club' | 'match' | 'offer' | 'season' | 'finance' | 'youth' | 'scout' | 'cup' | 'board' | 'staff' | 'intl' */
  t: string;
  id: number;
}

/** Gelen kutusu kaydı: metin değil, çeviri anahtarı + parametre taşır. */
export interface InboxItem {
  id: number;
  day: Day;
  key: string;
  params: InboxParams;
  read: boolean;
  ref: InboxRef | null;
}

/** Haber akışı kaydı: gelen kutusu gibi anahtar + parametre taşır, okunma durumu yoktur. */
export interface NewsItem {
  id: number;
  day: Day;
  key: string;
  params: InboxParams;
  ref: InboxRef | null;
}

/** Kullanıcının maçına bağlı basın toplantısı. */
export interface Press {
  fixture: number;
  /** 0 maç önü, 1 maç sonu. */
  phase: 0 | 1;
  /** Sorulacak konular; yanıtlanınca boşalır. */
  topics: number[];
  /** Maç önünde verilen iddialı yanıt sayısı (maç sonunda hesaplaşır). */
  promised: number;
  /** Her sorunun kim tarafından, kim hakkında sorulduğu (`topics` ile aynı sırada). */
  asks: PressAsk[];
  /** Maç sabahı oynayabilir durumda olan izlenen oyuncular (kaptan ve söz verilenler); maç sonunda hesaplaşır. */
  fit: PlayerId[];
}

/** Sorunun bağlamı: soran gazeteci, ilgili oyuncu ve olayın ölçüsü (maç sayısı vb.). */
export interface PressAsk {
  /** Gazeteci kimliği; eski kayıttan gelen toplantıda -1. */
  journalist: number;
  /** İlgili oyuncu; yoksa -1. */
  player: number;
  n: number;
}

/** Gazeteci: menajerin sözlerini hatırlar; güveni tutulan sözle artar, tutulmayanla düşer. */
export interface Journalist {
  id: number;
  first: string;
  last: string;
  /** 0 yerel gazete, 1 ulusal gazete, 2 televizyon. */
  outlet: number;
  /** Yerel muhabirin izlediği kulüp; ulusal muhabirlerde -1. */
  club: number;
  /** Menajere güveni 0..100. */
  trust: number;
  /** Uzmanlık (şema 19; career/pressDesk.ts `BEAT`): 0 kulüp muhabiri, 1 transfer takipçisi, 2 taktik yorumcu, 3 ulusal gazeteci. */
  beat: number;
  /** Kaynaklarının olduğu (yakın olduğu) kulüp; yoksa -1. O kulüple ilgili haberi tahmin değil, doğrulanmış haberdir. */
  near: number;
  /** Sonucu belli olan iddialarının sayısı ve bunlardan doğru çıkanlar. */
  claims: number;
  hits: number;
}

/**
 * Transfer haberi (şema 19): bir oyuncu için kullanıcının kulübünü ilgilendiren, motorun gerçek transfer durumundan
 * (teklifler, planlı geçişler, kısa liste) türetilen öykü. Aşamalar `career/pressDesk.ts` `STAGE` sırasıyladır.
 */
export interface TransferStory {
  id: number;
  player: PlayerId;
  /** 0 kullanıcı alıyor, 1 kullanıcı satıyor. */
  dir: number;
  /** Karşı kulüp; serbest oyuncuda -1. */
  club: number;
  /** Bağlı teklif (`Offer.id`); söylenti aşamasında -1. */
  offer: number;
  /** Kiralama mı (bonservisli transfer değil). */
  loan: boolean;
  stage: number;
  /** Bir önceki aşama; yoksa -1. */
  was: number;
  /** Geçilen aşamalar (bit maskesi: 1 << aşama). */
  path: number;
  /** Öykünün başladığı ve son aşama değişikliğinin günü. */
  day: Day;
  at: Day;
  /** Haberi izleyen gazeteci. */
  journalist: number;
  /** Haber doğrulanmış mı (yoksa gazetecinin iddiasıdır). */
  sure: boolean;
  /** Bu öykünün haber akışındaki kaydı (`NewsItem.id`); yoksa -1. */
  news: number;
  /** Menajerin basındaki son tutumu: -1 sorulmadı, 0 yalanladı, 1 yorum yok, 2 doğruladı; hangi aşamada soruldu (-1 sorulmadı). */
  said: number;
  asked: number;
  /** Gazetecinin tahmini: -1 yok, 0 "olmaz", 1 "olur". Söylentinin iddia durumu: 0 iddia değil, 1 sonucu bekliyor, 2 sonuçlandı. */
  guess: number;
  rumour: number;
  /** Gerçekleşmediyse nedeni (`COLLAPSE`); değilse -1. */
  why: number;
  /** Kapandığı gün; açıksa -1. */
  closed: Day;
}

/**
 * Basın önünde verilen açık söz / hedef (şema 19; `career/pressDesk.ts` `VOW`): 0 oyuncuya süre, 1 transfer, 2 lig sırası.
 * Sonucu gerçek olaylardan okunur; tutulmazsa sözü alan gazeteci sorar, soru geçiştirilirse bedel büyür.
 */
export interface PressVow {
  id: number;
  kind: number;
  journalist: number;
  /** İlgili oyuncu; yoksa -1. */
  player: number;
  made: Day;
  /** Son gün (transfer, lig); oyuncuya süre sözünde kalan maç sayısı `left` belirleyicidir. */
  due: Day;
  /** Hedef: lig sırası ya da söz verilen maç sayısı. */
  target: number;
  /** Söz anındaki ölçü (oyuncunun o sezonki dakikası). */
  base: number;
  /** Oyuncunun oynayabilir durumda olduğu maçlardan kalan hak. */
  left: number;
  /** 0 bekliyor, 1 tutuldu, 2 tutulmadı, 3 düştü, 4 tutulmadı ve soru geçiştirildi (kapandı). */
  state: number;
  /** Oynayamama gerekçesi (0 sakatlık, 1 ceza, 2 milli takım); yoksa -1. */
  excuse: number;
  /** Takip sorusunun kaç kez sorulduğu ve kaç kez geçiştirildiği. */
  asked: number;
  dodged: number;
  /** Takip sorusuna verilen son yanıt (ton); yoksa -1. */
  reply: number;
  /** Sonuçlandığı gün; açıksa -1. Zincir kapandı mı (takip sorusu yanıtlandı ya da süresi doldu). */
  settled: Day;
  done: boolean;
}

/** Basın önünde verilen söz: oyuncu `due` gününe kadar bir maça ilk 11'de çıkacak. */
export interface PressPledge {
  player: PlayerId;
  journalist: number;
  made: Day;
  due: Day;
  /** Oyuncunun oynayabilir durumda olup ilk 11'e alınmadığı maç sayısı. */
  missed: number;
  /** Söz günü maçına çıkamadığı için söz ertelendiyse nedeni: 0 sakatlık, 1 ceza, 2 milli takım; ertelenmediyse -1. */
  excuse: number;
}

/** Basın hafızası: bir yanıtın kaydı. */
export interface PressMemory {
  day: Day;
  journalist: number;
  topic: number;
  /** İlgili oyuncu; yoksa -1. */
  player: number;
  tone: number;
  /** Söz: -1 yok, 0 bekliyor, 1 tutuldu, 2 tutulmadı, 3 düştü (oyuncu oynayacak durumda değildi ya da ayrıldı). */
  pledge: number;
  /** Bağlı olduğu maç (o sezonun fikstür kimliği); maça bağlı değilse -1. */
  fixture: number;
  /** İlgili öteki kulüp (maçta rakip, transferde karşı kulüp); yoksa -1. Takip sorusunda olayın ölçüsü (`n`). */
  ref: number;
  /** Kaydın son işlem günü: sözün sonuçlandığı ya da takip sorusunun sıraya girdiği gün (yoksa `day`). */
  at: Day;
}

export const MAX_PRESS_MEMORY = 40;

export interface Media {
  journalists: Journalist[];
  pledges: PressPledge[];
  /** En yeni sonda, en çok `MAX_PRESS_MEMORY`. */
  log: PressMemory[];
  /**
   * Gazetecinin soracağı takip soruları (`log` indeksi değil, kayıt kopyası): `topic` sorulacak konudur. Soru
   * yanıtlanana ya da süresi dolana kadar sırada kalır; toplantıya çıkılmazsa aynı gazeteci sonraki toplantıda sorar.
   */
  follow: PressMemory[];
  /** Kaptanın ilk 11 takibi: oynayabilir durumdayken üst üste kaç maç ilk 11'e alınmadı, en son ne zaman başladı. */
  bench: { player: number; missed: number; since: Day; asked: number };
  /** Transfer haberleri (şema 19): açık olanlar ve son kapananlar (en çok `MAX_PRESS_STORIES`). */
  stories: TransferStory[];
  /** Açık sözler ve hedefler (şema 19): bekleyenler ve son sonuçlananlar (en çok `MAX_PRESS_VOWS`). */
  vows: PressVow[];
  /** Haber ve söz kimlikleri için sayaç. */
  nextDeskId: number;
}

export const MAX_PRESS_STORIES = 24;
export const MAX_PRESS_VOWS = 16;

/** Takım konuşması: hangi maç için hangi anlarda konuşuldu (bit: 1 maç önü, 2 devre arası, 4 maç sonu). */
export interface TeamTalkState {
  fixture: number;
  used: number;
}

/** Kullanıcıdan beklenen iş; varken gün ilerlemez. */
export type Pending =
  | { kind: 'match'; fixture: number }
  /** Kullanıcının yönettiği milli takımın maçı (`fixture`: `INTL_ID` + milli maç kimliği). */
  | { kind: 'intl'; fixture: number }
  | { kind: 'seasonEnd'; season: number }
  | { kind: 'fired' };

export interface UserState {
  clubId: ClubId;
  /** Menajer itibarı 1..10000: hangi kulüplerin kapısının açılacağını belirler. */
  rep: number;
  /** Şimdiki kulübündeki ilk günü. */
  since: Day;
  /** Kovuldu; yeni kulüp seçilene kadar oyun ilerlemez. */
  fired: boolean;
  /** Kovulduktan sonra kapısı açık kulüpler. */
  offers: ClubId[];
  /** Kayıtlı taktik düzenleri (en çok 3; boş yuva null). */
  presets: (Tactic | null)[];
  /** Geri alma yığını: plan, varyant ya da elle yapılan son taktik değişikliklerinden önceki hâller (en çok 5; sonuncusu en yeni). */
  undo: Tactic[];
  /**
   * Yalnızca sıradaki maç için seçilen düzen (plan, varyant, talimatlar; oyuncular kulübün taktiğinden alınır).
   * Maç kurulurken kullanılır, maç bitince silinir; kulübün kalıcı taktiği değişmez. Yoksa null.
   */
  oneOff: Tactic | null;
  /** Kariyer geçmişi: sezon sonunda (ya da sezon içinde kulüp değişince) bir satır. */
  history: CareerLine[];
  /** Son haftanın antrenman özeti: özellik puanı değişen oyuncular (kullanıcının kulübü). */
  trainLog: { id: PlayerId; d: number }[];
  /**
   * Rotasyon kararlarının kaydı (bkz. career/rotationNote.ts): en çok iki kayıt, eskisi önce — karşılığı görülmüş
   * son karar ve (varsa) karşılığı bekleyen karar. Pazar–perşembe–pazar dizisinde ikisi aynı anda bulunur.
   */
  rotation: RotationNote[];
}

/** Rotasyon kararının izlenen oyuncusu: en güçlü 11'in bir üyesi. */
export interface RotationMark {
  id: PlayerId;
  /** İlk maçta 11'de başladı mı (false = dinlendirildi). */
  started: boolean;
  /** İlk maçta oynadığı dakika. */
  mins: number;
  /** Karar anındaki tahmin: sonraki maça oynarsa / dinlenirse gireceği kondisyon. */
  ifPlays: number;
  ifRests: number;
  /** Sonraki maçın başındaki gerçek kondisyon (maç başlamadıysa -1), o maçtaki dakikası ve puanı ×10 (0 = puansız). */
  cond: number;
  nextMins: number;
  rating: number;
}

export interface RotationNote {
  /** Kararın verildiği maç ve karşılığının görüleceği sonraki maç (fikstür kimliği) ile sonraki maçın günü. */
  match: number;
  following: number;
  day: Day;
  /** Sonraki maç oynandı: `marks` içindeki gerçekleşen değerler dolu. */
  done: boolean;
  /** Sonraki maçın skoru, kullanıcının bakışıyla [attığı, yediği] (oynanmadıysa boş). */
  score: number[];
  marks: RotationMark[];
}

export interface CareerLine {
  season: number;
  club: ClubId;
  clubName: string;
  compName: string;
  pos: number;
  pts: number;
  /** Yönetimin beklediği sıra. */
  target: number;
  /** O sezon kazanılan kupa sayısı (lig şampiyonluğu dahil). */
  titles: number;
}

/** Dünya rekoru. `key`: 'seasonGoals' | 'seasonAssists' | 'seasonPoints' | 'fee' | 'caps' | 'intGoals'. */
export interface RecordEntry {
  key: string;
  value: number;
  name: string;
  club: string;
  season: number;
}

/** Ayın oyuncusu (kullanıcının liginde). */
export interface MonthAward {
  season: number;
  month: number;
  comp: CompId;
  player: PlayerId;
  name: string;
  club: ClubId;
  /** Son maçların puan ortalaması ×10. */
  value: number;
}

export interface IntlRow {
  nation: NationId;
  p: number;
  w: number;
  d: number;
  l: number;
  gf: number;
  ga: number;
  pts: number;
}

/** Milli maç. `stage`: 0 grup, 1 yarı final, 2 final. Takımlar belli değilken -1. `pens`: penaltıları kazanan taraf (0/1), yoksa -1. */
export interface IntlFixture {
  id: number;
  day: Day;
  stage: number;
  home: NationId;
  away: NationId;
  hg: number;
  ag: number;
  pens: number;
  played: boolean;
}

export interface IntlState {
  season: number;
  /** Süren eleme döngüsünün başladığı sezon; puan tablosu döngü boyunca birikir, turnuva son yazda oynanır. */
  cycle: number;
  table: IntlRow[];
  fixtures: IntlFixture[];
  /** Ülke başına son aday kadro (oyuncu kimlikleri). */
  squads: PlayerId[][];
  history: { season: number; winner: NationId; runnerUp: NationId }[];
  /** Bu sezon çağrı bildirimi gönderildi mi. */
  called: boolean;
  /** Kullanıcının milli takım görevi (şema 25); görevi yoksa null. */
  job: NationalJob | null;
  /** Yanıt bekleyen milli takım teklifi: `until` gününün sonunda düşer. */
  offer: NationalOffer | null;
  /** Bu günden önce yeni teklif gelmez (ret, ayrılık ya da düşen teklif sonrası bekleme). */
  quiet: Day;
  /** Biten milli takım görevleri, en eskisi başta. */
  past: NationalPast[];
  /** Yönetilen milli takımın son maçının raporu (`fixture`: `INTL_ID` + milli maç kimliği). */
  report: MatchReport | null;
}

export interface NationalOffer {
  nation: NationId;
  until: Day;
}

/** Federasyonun güven kaydı: `kind` ve `a`/`b` için bkz. `intl/job.ts` `NATIONAL_NOTE`. */
export interface NationalNote {
  day: Day;
  kind: number;
  delta: number;
  a: number;
  b: number;
}

/** Kulüp işinin yanında yürüyen milli takım görevi. */
export interface NationalJob {
  nation: NationId;
  since: Day;
  /** Federasyonun güveni 0..100. */
  confidence: number;
  warned: boolean;
  /** Eleme grubunda beklenen sıra (kadro gücüne göre; döngü başında ve göreve gelince belirlenir). */
  target: number;
  /** Kadroyu yardımcı mı kuruyor (her maçtan önce baştan); kullanıcı kadroya ya da ilk 11'e dokununca false olur. */
  auto: boolean;
  /** Aday kadro: her zaman `BALANCE.intl.squad` oyuncu (ülkenin oyuncusu yetmezse `intl/filler.ts` geçici oyuncuları). */
  squad: PlayerId[];
  /** Kullanıcının kadrosundan sakatlık yüzünden çıkan oyuncular ve yerlerine gelenler: iyileşen geri döner (`refreshNational`). */
  cover: { out: PlayerId; into: PlayerId }[];
  tactic: Tactic;
  undo: Tactic[];
  p: number;
  w: number;
  d: number;
  l: number;
  titles: number;
  notes: NationalNote[];
}

/** Biten milli takım görevi. `reason`: 0 kendi ayrıldı, 1 görevden alındı, 2 döngü sonunda sözleşmesi yenilenmedi. */
export interface NationalPast {
  nation: NationId;
  from: Day;
  to: Day;
  p: number;
  w: number;
  d: number;
  l: number;
  titles: number;
  reason: number;
}

export interface GameState {
  meta: GameMeta;
  /** Yerleşik olmayan veri paketi kayıtla birlikte taşınır; yerleşik pakette null. */
  pack: DataPack | null;
  today: Day;
  /** Sezonun başladığı yıl (2026 → 2026/27). */
  season: number;
  nextSeq: number;
  nextInboxId: number;
  nextPlayerId: number;
  /** Min-yığın düzeninde saklanır (core/heap). */
  queue: ScheduledEvent[];
  inbox: InboxItem[];
  nations: Nation[];
  clubs: Club[];
  /** Kimliğe göre artan sırada. */
  players: Player[];
  comps: Competition[];
  /** Bu sezonun maçları; güne, sonra kimliğe göre sıralı. */
  fixtures: Fixture[];
  /**
   * Bu sezonun hazırlık maçları (şema 20), güne göre sıralı; resmî fikstürden ayrı durur (bkz. `model/friendly.ts`). Kimlik
   * `FRIENDLY_ID` + sıra, `comp` ve `cup` -1, `round` hazırlık turu. Sezon başında kurulur; eski kayıtta sonraki sezona dek boştur.
   */
  friendlies: Fixture[];
  transfers: TransferState;
  user: UserState;
  pending: Pending | null;
  /** Kullanıcının oynanmakta olan maçı. */
  live: MatchState | null;
  /** Kullanıcının son maçının raporu. */
  lastMatch: MatchReport | null;
  archive: SeasonArchive[];
  scouting: ScoutingState;
  world: WorldSetup;
  cups: Cup[];
  managers: Manager[];
  nextManagerId: number;
  jobs: Vacancy[];
  news: NewsItem[];
  nextNewsId: number;
  press: Press | null;
  media: Media;
  talk: TeamTalkState;
  /** Boştaki personel (kulüptekiler `Club.staff` içinde). */
  staffPool: Staff[];
  /** Kullanıcının çalışanlarına gelen, yanıt bekleyen teklifler. */
  staffBids: StaffBid[];
  nextStaffId: number;
  intl: IntlState;
  records: RecordEntry[];
  monthAwards: MonthAward[];
}

/** Dünyanın kuruluşu: maçları tam motorla oynanan ülkeler (ötekilerin ligleri hızlı sonuçla ilerler). */
export interface WorldSetup {
  active: NationId[];
  /**
   * Arka plan ülkeleri: yalnızca kıta kupası rakibi olarak, birinci liglerinin üst sıra kulüpleriyle (hafif model)
   * dünyada bulunurlar. Kısa ligleri hızlı sonuçla oynanır; ulusal kupaları, alt ligleri ve iş teklifleri yoktur.
   */
  background: NationId[];
  /**
   * Hafif kıta ülkeleri (kıta havuzu; `background` içindedirler): pakette ligi olmayan, yalnızca kıta kupalarına
   * katılan kulüpleriyle dünyada bulunan ülkeler. Kısa ligleri birkaç devre oynanır; kulüp sayısı tek olabilir.
   */
  light: NationId[];
  /**
   * İlk sezonun katılımcıları için önceki sezonun (paketteki, kaynağı gösterilen) sonuçları: ülke başına birinci
   * ligin bitiş sırası ve kupa şampiyonu (-1: bilinmiyor). Sonraki sezonlarda arşiv (kariyer sonuçları) kullanılır.
   */
  prev: { nation: NationId; order: ClubId[]; cup: ClubId }[];
  /** Açık Avrupa dışı ülkeler (`datapack/outer.ts`): ligler (şema v26) ve onların kıta kupasını dolduran havuz ülkeleri (şema v27; `light` içinde de durur). */
  outer: NationId[];
}

/** Süzgeçli aramanın ölçütleri; "sınır yok" değerleri: ülke -1, mevki listesi boş, yaş ve değer 0. */
export interface ScoutFilter {
  /** Oyuncunun oynadığı ülke. */
  nation: number;
  /** Asıl mevkisi (POS indeksleri, küçükten büyüğe). */
  positions: number[];
  maxAge: number;
  maxValue: Money;
}

/** Gözlemci görevi: 0 oyuncu, 1 lig, 2 genç yetenekler (21 yaş altı), 3 serbest oyuncular, 4 süzgeçli arama. */
export interface ScoutMission {
  id: number;
  kind: number;
  /** Oyuncu ya da müsabaka kimliği; diğer türlerde -1. */
  target: number;
  start: Day;
  until: Day;
  /** Görev sırasında izlenen oyuncular (en çok 40). */
  found: PlayerId[];
  /** Süzgeçli aramanın ölçütleri; diğer türlerde null. */
  filter: ScoutFilter | null;
}

export interface ScoutReport {
  id: number;
  day: Day;
  kind: number;
  target: number;
  /** Önerilen oyuncular, en iyisi başta. */
  players: PlayerId[];
  filter: ScoutFilter | null;
}

export interface ScoutingState {
  missions: ScoutMission[];
  reports: ScoutReport[];
  nextId: number;
}
