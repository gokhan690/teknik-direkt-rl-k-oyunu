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

export interface Tactic {
  /** FORMATIONS indeksi. */
  formation: number;
  /** Dizilişin varyantı (FORMATIONS[formation].variants indeksi; 0 = temel yerleşim). */
  variant: number;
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
  /** Antrenman düzeni: yoğunluk 0 hafif, 1 olağan, 2 yoğun; takım odağı 0 dengeli, 1 teknik, 2 zihinsel, 3 fiziksel. */
  /** Yoğunluk 0..2; odak 0 dengeli, 1 teknik, 2 zihinsel, 3 fiziksel, 4 hücum, 5 savunma, 6 duran top, 7 taktik uyum. */
  regime: { intensity: number; focus: number };
  /** U19 kadrosu. Bu oyuncular `players` dizisinde değildir; A takıma çıkınca oraya taşınır. */
  u19: Player[];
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
   * Sahada gösterilen oyun: tam motorla oynanan son maçlarda herkesin görebildiği [diziliş, pres, pas oyunu]
   * üçlüleri (eskiden yeniye; pas oyunu oynanan uzun top payından sınıflanır: 1 kısa, 2 karışık, 3 uzun).
   * Rakip hocalar maç önü tahminini talimattan değil buradan kurar (career/observe.ts). Hoca değişince sıfırlanır.
   */
  shown: number[];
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
 * kupası, 3 kupa şampiyonluğu, 4 sezon sonu bütçe, 5 basın açıklaması, 6 basında verilen söz, 7 maç önü iddiası.
 * `a`/`b`/`c` türe göre: lig (hedef sıra, gerçek sıra, 0), kıta kupası (beklenen aşama kodu, ulaşılan aşama kodu,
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
/** Personel üyesi. `role`: 0 yardımcı antrenör, 1 antrenör, 2 gözlemci, 3 sağlıkçı. */
export interface Staff {
  id: number;
  first: string;
  last: string;
  nation: NationId;
  birth: Day;
  role: number;
  /** Nitelik 1..20. */
  skill: number;
  /** Haftalık maaş. */
  wage: Money;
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
  /**
   * Eşitlik bozma zinciri (organizasyonun kuralı; `comp/table.ts`): 0 averaj → gol, 1 ikili puan → ikili averaj →
   * averaj → gol, 2 averaj → gol → ikili puan, 3 averaj → ikili puan → ikili averaj → gol. Yoksa `h2h` alanından (1 ya da 0).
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
  /** Sıralı kulüp kimlikleri (şampiyon başta). */
  order: ClubId[];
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
}

/** Takım konuşması: hangi maç için hangi anlarda konuşuldu (bit: 1 maç önü, 2 devre arası, 4 maç sonu). */
export interface TeamTalkState {
  fixture: number;
  used: number;
}

/** Kullanıcıdan beklenen iş; varken gün ilerlemez. */
export type Pending = { kind: 'match'; fixture: number } | { kind: 'seasonEnd'; season: number } | { kind: 'fired' };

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
}

/** Gözlemci görevi: 0 oyuncu, 1 lig, 2 genç yetenekler (21 yaş altı), 3 serbest oyuncular. */
export interface ScoutMission {
  id: number;
  kind: number;
  /** Oyuncu ya da müsabaka kimliği; diğer türlerde -1. */
  target: number;
  start: Day;
  until: Day;
  /** Görev sırasında izlenen oyuncular (en çok 40). */
  found: PlayerId[];
}

export interface ScoutReport {
  id: number;
  day: Day;
  kind: number;
  target: number;
  /** Önerilen oyuncular, en iyisi başta. */
  players: PlayerId[];
}

export interface ScoutingState {
  missions: ScoutMission[];
  reports: ScoutReport[];
  nextId: number;
}
