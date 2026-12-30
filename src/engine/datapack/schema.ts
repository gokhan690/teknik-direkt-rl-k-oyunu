/**
 * Veri paketi: dünyanın tohumdan üretildiği ham veri (ülkeler, ad havuzları, şehirler, kulüp adı
 * kalıpları, lig şablonları). Paket düz JSON'dur; içe/dışa aktarılabilir ve burada doğrulanır.
 */

import { daysInMonth } from '../core/gameDate';
import { sha256Hex } from '../core/sha256';
import { ATTR_KEYS } from '../model/attrs';
import { HABIT_KEYS, HB, KEEPER_HABITS } from '../model/habits';
import { archetype, ARCHETYPE_KEYS, profileHabits } from '../player/archetypes';
import { EngineError } from '../model/errors';
import { ROLES } from '../tactics/roles';
import { checkSeasons, decodeSeasonLines, type PackSeasonStats } from './seasonStats';
import { decodeCited } from './citedTraits';

export const PACK_FORMAT = 'tdpack';
/** Paket biçimi sürümü. 2: veri sürümü, veri tarihi, kaynaklar, kalıcı oyuncu kimliği ve alan bazında doğrulama. */
export const PACK_VERSION = 2;

/**
 * Kaynak türü. Resmî açıklama (KAP bildirimi, kulüp duyurusu, federasyon kaydı) ve lisanslı veri sağlayıcı
 * doğrulanmış sayılır; basın haberi ve elle tahmin doğrulanmış sayılmaz (oyunda "tahmini" görünür).
 * `unreached`: kaynak belli ama okunamadı (ör. site açılmadı); bu kaynağa dayanan alan "ulaşılamadı" görünür.
 */
export const PACK_SOURCE_KINDS = ['kap', 'club', 'federation', 'provider', 'press', 'estimate', 'unreached'] as const;
export type PackSourceKind = (typeof PACK_SOURCE_KINDS)[number];
const VERIFIED_KINDS: readonly PackSourceKind[] = ['kap', 'club', 'federation', 'provider'];

export interface PackSource {
  id: string;
  name: string;
  kind: PackSourceKind;
  /**
   * Kaynağın bağlantısı (https). Doğrulanmış türdeki (resmî, lisanslı) kaynakta bağlantı ya da parmak izi (`fp`)
   * zorunludur: ikisi de olmayan kaynak "doğrulandı" etiketi veremez. Adında kişi ya da kulüp adı geçen bağlantı
   * paketlenmez (`validatePack` reddeder); onun yerine `fp` tutulur.
   */
  url?: string;
  /** Kaynağın tarihi: bildirim tarihi ya da (tarihsiz belgede) okunduğu gün (YYYY-AA-GG). */
  date?: string;
  /** Kaynağın dış kimliği (ör. "KAP 1657686"); gerçek kişi adı içermez. */
  ref?: string;
  /**
   * Kayıt başına bağlantı eki (ör. "&kisiId="): kaynağın her oyuncu için ayrı sayfası varsa oyuncunun bağlantısı
   * `url + item + kaynak kimliğinin numarası` olur (bkz. `PackSquadPlayer.sid`, `packRecordUrl`).
   */
  item?: string;
  /**
   * Kayıt numarası hangi alandan okunur: verilmezse `sid` (kaynak kimliği), `wiki` ise oyuncunun ansiklopedi madde
   * numarası (`PackSquadPlayer.wiki`). Böylece aynı oyuncunun federasyon ve ansiklopedi kaydı ayrı bağlantı verir.
   */
  key?: 'wiki';
  /** Kaynağın son kontrol edildiği gün (YYYY-AA-GG): verinin kendi tarihinden (`date`, alanın `date`'i) ayrıdır. */
  checked?: string;
  /** Kaynağın güven düzeyi: 1 düşük, 2 orta, 3 yüksek. Verilmezse türünden çıkar (resmî 3, basın 2, tahmin 1). */
  conf?: number;
  /**
   * Parmak izi (K1): özgün bağlantının (adresinde kişi ya da kulüp adı geçebilen haber, kulüp duyurusu) UTF-8 SHA-256
   * özeti, 64 küçük harfli onaltılık hane. Bağlantı paketten çıkarıldığında kaynağı yine de doğrulanabilir kılar: özgün
   * bağlantıyı elinde tutan biri özetini alıp eşleştirir (`scripts/verify-sources.mjs`). Bağlantı (`url`) bu durumda ya
   * hiç yoktur ya da adsız kalıcı bir kimliğe (ör. Vikiveri Q numarası) işaret eder; `fp` her iki durumda da özgün
   * bağlantınındır. Eşleme (kimlik → özgün bağlantı) depoda tutulmaz.
   */
  fp?: string;
  /**
   * Kullanım koşulu sınıfı (V4.1, `datapack/licence.ts`): `open` serbest (CC0, kamu malı), `attribution` atıfla serbest
   * (ticari dâhil), `nonCommercial` ticari kullanım ya da yeniden dağıtım yasak, `unknown` koşul bulunamadı/okunmadı.
   * Verilmezse adresin alan adından okunan koşul tablosundan çıkar; orada da yoksa `unknown`.
   */
  lic?: PackLicence;
}

/** Kaynak kullanım koşulu sınıfları; dağıtıma uygun paket yalnız ilk ikisini taşır. */
export const PACK_LICENCES = ['open', 'attribution', 'nonCommercial', 'unknown'] as const;
export type PackLicence = (typeof PACK_LICENCES)[number];

/** Alanın doğrulama durumu: resmî kaynak, basın, tahmin, kaynağa ulaşılamadı. */
export const PACK_STATUSES = ['official', 'press', 'estimate', 'unreached'] as const;
export type PackStatus = (typeof PACK_STATUSES)[number];

/**
 * Kaynağı ve tarihi ayrı ayrı tutulabilen oyuncu alanları. Sözleşme bitişi ve ücret burada değil, kendi kaynağıyla
 * `deal` kaydındadır: kulübü doğrulanmış oyuncunun sözleşmesi ya da ücreti kendiliğinden doğrulanmış sayılmaz.
 */
export const PACK_FACTS = ['name', 'born', 'nat', 'pos', 'height', 'weight', 'foot', 'club'] as const;
export type PackFactField = (typeof PACK_FACTS)[number];

/** Bir alanın dayandığı kaynak (paketin `sources` listesindeki kimlik) ve verinin tarihi (YYYY-AA-GG). */
export interface PackFact {
  src: string;
  date: string;
}

export const PACK_CURRENCIES = ['EUR', 'TRY', 'USD', 'GBP'] as const;
export type PackCurrency = (typeof PACK_CURRENCIES)[number];

/**
 * Açıklanan sözleşme (KAP bildirimi ya da kulüp duyurusu). Kalemler ayrı ayrı girilir; açıklanmayan kalem
 * boş bırakılır. Tutarlar açıklandığı para biriminde ve açıklandığı gibi (net, brüt ya da belirtilmemiş)
 * yazılır; açıklanan tutar hiçbir zaman değiştirilmez. Oyunun bütçe maliyeti ayrıca hesaplanır
 * (`world/dealCost.ts`): kur ve net/brüt eksikse yöntemi işaretli tahmindir.
 */
export interface PackDeal {
  /** Garanti ücret (`per` dönemi başına; verilmezse yıllık). Sezon sezon açıklanmışsa `wages` önceliklidir. */
  wage?: number;
  /** Sezon sezon açıklanan ücret: `season` sezonun başladığı yıl (2026 = 2026/27). */
  wages?: PackSeasonWage[];
  /** Ücretin dönemi; verilmezse yıllık. */
  per?: 'year' | 'week';
  /** Ücret garanti mi (true), şarta bağlı mı (false); verilmezse açıklanmamış. */
  guaranteed?: boolean;
  /** İmza parası (tek seferlik). */
  signing?: number;
  /** Yıllık azami bonus (maç başı, başarı primi vb. toplamı). */
  bonus?: number;
  /** Maç başı ücret ve gol bonusu (tek maç / tek gol). */
  appFee?: number;
  goalBonus?: number;
  /** Menajer ücreti: brüt ücretin yüzdesi. */
  agentPct?: number;
  /** Bonservis bedeli ve para birimi (verilmezse `cur`). */
  fee?: number;
  feeCur?: PackCurrency;
  cur: PackCurrency;
  /** Tutarlar net mi (true) brüt mü (false); verilmezse kaynakta belirtilmemiş. */
  net?: boolean;
  /** Sözleşmenin bittiği sezonun yılı (30 Haziran). */
  until?: number;
  /** Uzatma opsiyonu (yıl). */
  option?: number;
  src: string;
  date: string;
}

export interface PackSeasonWage {
  season: number;
  wage: number;
}

/**
 * Kiralık oyuncu: oyuncu kaydı kiralayan (oynadığı) kulübün kadrosunda durur; sahibi kulüp paketteki adıyla
 * verilir (pakette yoksa verilmez: sahibi yurt dışındadır).
 */
export interface PackLoan {
  owner?: string;
  /** Kiralamanın bittiği sezonun yılı (30 Haziran). */
  until: number;
  /** Maaşın kiralayan kulübün ödediği yüzdesi (0..100); verilmezse açıklanmamış. */
  share?: number;
  /** Kiralama bedeli, satın alma opsiyonu ve para birimi; zorunlu satın alma mı. */
  fee?: number;
  buy?: number;
  cur?: PackCurrency;
  must?: boolean;
  src: string;
  date: string;
}

/**
 * Oyuncunun pakette durduğu kulübe geliş kaydı. Geliş günü kariyerin başlangıcından sonraysa oyuncu
 * başlangıçta bu kulüpte gösterilmez: `from` (paketteki kulüp adı) verilmişse orada, `free` ise serbest
 * oyuncu olarak başlar; ikisi de yoksa (eski kulübü pakette değil) başlangıç dünyasında yer almaz.
 */
export interface PackMove {
  date: string;
  from?: string;
  free?: boolean;
  src: string;
}

/**
 * Kulübün kadro kaynağı ve kaynakla paketin karşılaştırması (sayılar; gerçek ad içermez). `date` kaynağın
 * geçerlilik ya da okunma günüdür; kariyer başlangıcından sonraysa liste başlangıç günü görüntüsü değildir.
 */
export interface PackSquadSource {
  src: string;
  date: string;
  /** Kaynaktaki oyuncu sayısı. */
  listed: number;
  /** Kaynakta olup pakette karşılığı bulunmayan oyuncu sayısı ve hat dağılımı (G, D, M, F; bilinmeyen ayrı). */
  missing: number;
  missingByLine?: Partial<Record<PackLine | 'X', number>>;
  /** Pakette olup kaynak listesinde bulunmayan oyuncu sayısı. */
  notInSource: number;
  /** Kaynakta pakete benzeyen adayı olup eşleştirme ölçütünü karşılamadığı için bağlanmayan satır sayısı. */
  unlinked?: number;
}

/**
 * Kulübün kariyer başındaki gerçek (uzun vadeli) borcu: tam sayı avro, kaynak kimliği ve mali tablonun dönem tarihi (`date`).
 * Oyunda banka kredisinden ayrı tutulur (`finance/longDebt.ts`). Üretici: `scripts/borc-isle.mjs`.
 */
export interface PackClubDebt extends PackFact {
  amount: number;
}

export interface PackCity {
  name: string;
  /** Nüfus (bin kişi); kulüp sayısı ve itibar dağılımını etkiler. */
  pop: number;
}

/** Oyuncunun hattı: kaleci, savunma, orta saha, hücum. */
export type PackLine = 'G' | 'D' | 'M' | 'F';

/** Hazır kadro oyuncusu: adı pakette verilir, yetenekleri kulübün gücüne göre üretilir. */
export interface PackSquadPlayer {
  first: string;
  last: string;
  pos: PackLine;
  /** Uyruk (ülke kodu); pakette olmayan ülke ise kadronun yabancı kontenjanından biri sayılır. */
  nat?: string;
  /** Asıl mevki (GK, DL, DC, DR, WBL, WBR, DM, ML, MC, MR, AML, AMC, AMR, ST); verilmezse hattan seçilir. */
  p?: string;
  /** Doğum yılı; verilmezse yaş üretilir. */
  born?: number;
  /** Kadro içi sıralama için güç (1..99) ve potansiyel; yetenek kulübün gücüne göre ölçeklenir. */
  ovr?: number;
  pot?: number;
  /** Oynayabildiği başka mevkiler (en çok 2). */
  alt?: string[];
  /** Boy (cm) ve ayak: R sağ, L sol, B iki ayak. */
  h?: number;
  /** Kilo (kg). Verilmezse boydan ve mevkiden üretilir ve oyunda tahmin olarak işaretlenir. */
  w?: number;
  foot?: string;
  /** Öne çıkan güçlü ve zayıf yönler (`PACK_TRAITS` sözcükleri). */
  plus?: string[];
  minus?: string[];
  /** Paket sürümleri arasında değişmeyen kimlik. Verilmezse uyruk, ad ve doğum yılından türetilir. */
  id?: string;
  /**
   * Kaynak kimliği: oyuncunun dış kayıttaki kişi numarası, `alan:numara` biçiminde (ör. federasyon kişi kaydı
   * "tff:1427164"). Görünen (benzetilmiş) addan ayrı tutulur ve gerçek ad içermez; eşleştirme ada değil bu kayda
   * dayanır. Pakette tekildir.
   */
  sid?: string;
  /**
   * Avrupa dışı lig oyuncusu (`outerLeagues.ts`): aynı kişinin ana paketteki kaydının kimliği. 1 Temmuz başlangıcında oyuncu henüz eski kulübündeyse
   * yalnız oradaki kaydı başlar (`worldgen.ts worldRoster`); güncel kadroyla başlayan dünyada ana kaydı zaten yoktur.
   */
  twin?: string;
  /** Doğum ayı ve günü ("AA-GG"). Verilmezse doğum yılı içinde bir kez üretilir ve oyunda tahmin olarak işaretlenir. */
  bd?: string;
  /**
   * Oyuncuya özgü ölçülmüş özellikler (1..20; anahtarlar `PACK_ATTRS`). Verilen değer aynen kullanılır;
   * verilmeyen özellikler güçten ve mevkiden üretilen profil tahminidir ve oyunda tahmin olarak işaretlenir.
   * Genel güç (`ovr`) yalnızca tahminî özellikler oynatılarak tutturulur; ölçümler `ovr` ile çelişiyorsa ölçüm
   * korunur ve oyundaki genel güç özelliklerden hesaplanır (paket puanı künyede ayrıca görünür).
   */
  attrs?: Partial<Record<string, number>>;
  /**
   * Oyuncunun maç istatistikleri. Doğrudan özellik verilmemiş alanlar bunlardan tahmin edilir; istatistik dakikaya,
   * mevkiye, role ve rakip düzeyine göre yorumlanır (bkz. `world/statAttrs.ts`). Yeterli dakikası olan sonuç
   * oyunda ölçülmüş, az dakikalı sonuç tahmin olarak işaretlenir.
   */
  stats?: PackPlayerStats;
  /**
   * Sezon sezon, yarışma yarışma maç istatistikleri (V4.1, `datapack/seasonStats.ts`). Verilirse özellik hesabı aile
   * yöntemleriyle bunlardan yapılır (`datapack/statMethods.ts`) ve eski tek bloklu `stats` yerine geçer.
   */
  seasons?: PackSeasonStats[];
  /**
   * Yalnız maç/gol taşıyan sezon kayıtlarının kısa yazımı (V4.1 V3, `seasonStats.ts` `encodeSeasonLines`); `seasons` ile
   * birlikte bulunabilir, aynı sezon + yarışma ikisinde birden geçemez. Okuma her zaman `packSeasons` ile yapılır.
   */
  sl?: string;
  /**
   * Kaynakta yazılı güçlü/zayıf yönler (V4.1 V3, `datapack/citedTraits.ts` kısa yazımı): kaynak, tarih, okur sayısı,
   * yönler ve okunan madde sürümleri. Üretimde özellik ipucudur (`plus`/`minus` ile çelişirse kaynaklı yön geçerlidir);
   * değer yine tahmindir, oyunda "yönü kaynakta yazılı" etiketi alır.
   */
  ct?: string;
  /** Kaynağı gösterilen alanlar; burada olmayan her alan tahmindir. */
  facts?: Partial<Record<PackFactField, PackFact>>;
  /** Açıklanan sözleşme. */
  deal?: PackDeal;
  /** Kiralık geliş koşulları. */
  loan?: PackLoan;
  /** Bu kulübe geliş kaydı (kariyer başlangıcından sonraki gelişler için). */
  move?: PackMove;
  /** Dış kaynak kaydıyla eşleştirmenin dayanağı (kadro listesi satırı); yoksa oyuncu hiçbir kaynakla eşleşmemiştir. */
  link?: PackLink;
  /**
   * Ansiklopedi madde numarası (en.wikipedia sayfa kimliği). Gerçek ad içermez; görünen addan bağımsız kalıcı eşleştirme
   * anahtarıdır. Pakette tekildir. Federasyon kaydı (`sid`) varsa ikisi birlikte tutulur.
   */
  wiki?: number;
  /** Forma numarası (kaynağın okunduğu gün). */
  no?: number;
  /** İkinci uyruk (ülke kodu): başka bir ülkenin genç ya da A milli takımında oynamış olması (kaynağa göre). */
  nat2?: string;
  /** Kulübe katıldığı gün ya da yıl ("YYYY-AA-GG" ya da "YYYY"). */
  since?: string;
  /** A takım kariyeri (kaynağın bilgi kutusu), eskiden yeniye. */
  car?: PackSpell[];
  /** Milli takım geçmişi. */
  intl?: PackIntl;
  /**
   * Biyografi alanlarının (`no`, `since`, `car`, `intl`, `nat2`) kaynağı ve tarihi. Verilmezse madde numarası (`wiki`)
   * gerekir: kaynak, paketin ansiklopedi kaynağıdır (`PackSource.key === 'wiki'`), tarihi o kaynağın tarihi.
   */
  bio?: PackFact;
  /**
   * Ansiklopedinin de doğruladığı temel alanlar: paketteki değer oyuncunun maddesinde ya da maddeye bağlı Vikiveri öğesinde
   * (`wiki`; doğum, mevki, boy, kilo, ayak, kulüp) ya da kulübünün maddesindeki kadro listesinde (uyruk) aynen geçer. Basın düzeyidir: oyunda doğrulanmış
   * sayılmaz, künyede kaynağıyla "basın" olarak görünür. Resmî kaynaklı alan (`facts`) burada tekrar edilmez.
   */
  press?: PackFactField[];
  /** Güç, potansiyel ve özellik tahmininin dayanağı ve güven düzeyi. Verilmezse elle derlenmiş tahmindir (güven 1). */
  est?: PackEstimate;
  /**
   * Kariyer başlangıcından sonra gerçekte bu kulüpten ayrıldığı gün. 1 Temmuz kipinde bilgidir: oyuncu başlangıç günü bu
   * kulüptedir, oyun ayrılışı zorlamaz. Güncel kadro kipinde kadro tablosunda satırı olmayan oyuncu bu kayda göre kulübünde
   * değildir (`world/localRoster.ts`). Denetim raporunda "başlangıçta kadroda, sonra ayrıldı" görünür.
   */
  left?: PackFact;
  /**
   * İçe aktarılan değerlerin künyesi (V4 A2, `datapack/importData.ts`): alan yolu (`PACK_IMPORT_FIELDS`; ör. "stats.goals",
   * "attrs.pace", "deal.wage") → değerin kaynağı, geçerlilik tarihi, sezonu, güven düzeyi, dakikası ve dosyadaki
   * özgün birimi. Burada kaydı olmayan alan içe aktarılmamıştır (paketin kendi değeridir).
   */
  imp?: Partial<Record<string, PackImported>>;
  /**
   * Oyun kimliği profili (V4 A3): rol arketipi ve alışkanlıklar. Verilirse oyuncunun başlangıç alışkanlıkları tohumdan
   * üretilmez, aynen buradan gelir: her kariyerde aynıdır ve yalnızca antrenmanla değişir. Kota doldurulmaz; yalnızca
   * dayanağı olan alışkanlık yazılır (boş liste de geçerlidir: çizgi kalecisi).
   */
  prof?: PackProfile;
  /**
   * Oyun tarzı kaynağı tek tek okundu ama metin hiçbir alışkanlığı desteklemedi (V4.1): profil yazılmaz, alışkanlıklar
   * tahmin olarak kalır (editör profili varsa o, yoksa tohumdan). Yalnızca sayım içindir; oyunu değiştirmez. Kaynaklı
   * profil (`prof.basis: 'cited'`) ile birlikte bulunmaz.
   */
  noStyle?: true;
}

/**
 * Profilin dayanağı: yeterli dakikalı maç istatistiğinden hesap, editörün değerlendirmesi ya da kaynakta yazılı oyun
 * tarzı (`cited`: açık ansiklopedinin oyuncu maddesindeki oyun tarzı bölümü, sürüm numarasıyla; her alışkanlık ayrı
 * okunmuş ve güveni ayrı tutulur).
 */
export const PACK_PROFILE_BASES = ['stats', 'editor', 'cited'] as const;
export type PackProfileBasis = (typeof PACK_PROFILE_BASES)[number];
/**
 * Profili destekleyen kanıt türleri. `foot`, `pos`, `height`: paketteki kaynaklı künye alanı (ör. sol ayaklı sağ kanat);
 * `stats`: maç istatistiği; `style`: yalnızca editörün oyun tarzı değerlendirmesi (kaynaklı alan yok); `text`: kaynakta
 * yazılı oyun tarzı metni (`basis: 'cited'` için zorunlu).
 */
export const PACK_PROFILE_EVIDENCE = ['foot', 'pos', 'height', 'stats', 'style', 'text'] as const;
export type PackProfileEvidence = (typeof PACK_PROFILE_EVIDENCE)[number];

export interface PackProfile {
  /** Rol arketipi (`ARCHETYPE_KEYS`). */
  arch?: string;
  /** Arketipin dışında yazılan alışkanlıklar (`HABIT_KEYS`). Arketiple birlikte en çok dört, çelişkisiz. */
  habits?: string[];
  basis: PackProfileBasis;
  /** Dayanak kanıtlar (en az bir tane). */
  ev: PackProfileEvidence[];
  /** Güven: 2 orta, 3 yüksek. Düşük güvenli değerlendirme pakete yazılmaz. */
  conf: number;
  /** Değerlendirmenin tarihi (YYYY-AA-GG). */
  date: string;
  /** Dayanağın kaynağı (`PackSource.id`); `basis: 'stats'` ve `basis: 'cited'` için zorunlu. */
  src?: string;
  /**
   * Yalnız `cited`: `habits` sırasıyla her alışkanlığın güveni (2 orta, 3 yüksek). Profilin `conf` değeri bunların en
   * yükseğidir ("en az bir alışkanlık yüksek güvenli").
   */
  hc?: number[];
  /** Yalnız `cited`, isteğe bağlı: her alışkanlığı destekleyen bağımsız okur sayısı (1 ya da 2). Yoksa hepsi 1. */
  hr?: number[];
  /**
   * Yalnız `cited`: dayanılan madde sürümleri, `[dil kodu, sürüm numarası]` (ör. `["en", 1391360938]`). Adres
   * `https://<dil>.wikipedia.org/w/index.php?oldid=<sürüm>` olur; pakette ad ya da başlık tutulmaz.
   */
  cite?: [string, number][];
}

/** İçe aktarma dosyasındaki ölçü birimleri (kapalı liste). */
export const PACK_IMPORT_UNITS = ['total', 'per90', 'percent', 'rating_1_20', 'eur_week', 'eur_year', 'year'] as const;
export type PackImportUnit = (typeof PACK_IMPORT_UNITS)[number];

/** İçe aktarılan bir değerin künyesi. `value` ve `unit` dosyadaki özgün değerdir; pakete yazılan değer çevrilmiş olabilir. */
export interface PackImported {
  src: string;
  /** Geçerlilik tarihi (YYYY-AA-GG): eski tarihli kaynak yenisini ezemez. */
  date: string;
  /** Sezonun başladığı yıl. */
  season: number;
  /** Güven düzeyi: 1 düşük, 2 orta, 3 yüksek. */
  conf: number;
  unit: PackImportUnit;
  value: number;
  /** Değerin dayandığı dakika (istatistiklerde zorunlu). */
  min?: number;
  /** Dosyada yazan takım (paketteki kulüp adıyla); verilmemişse yoktur. */
  team?: string;
}

/**
 * A takım kariyerinin bir dönemi: başlangıç yılı, bitiş yılı (yoksa sürüyor), kulüp (paketteki adıyla; pakette olmayan
 * kulüpte verilmez: gerçek kulüp adı yazılmaz), lig maçı ve golü, kiralık dönem.
 */
export interface PackSpell {
  y: number;
  to?: number;
  c?: string;
  a?: number;
  g?: number;
  l?: 1;
}

/** Milli takım: A milli maç ve gol, genç milli takımlarda toplam maç. */
export interface PackIntl {
  a: number;
  g: number;
  y?: number;
}

/**
 * Tahmin dayanakları: elle derleme, kulübün kadro düzeyi, yaş, kulüpteki maç sayısı, milli maç, kariyer basamağı
 * (oynadığı liglerin düzeyi), boy, maç istatistiği, kadrodaki rolü (forma no, A takım/genç).
 */
export const PACK_EST_BASES = ['manual', 'club', 'age', 'apps', 'caps', 'career', 'height', 'stats', 'role'] as const;
export type PackEstBasis = (typeof PACK_EST_BASES)[number];

export interface PackEstimate {
  by: PackEstBasis[];
  /** Güven düzeyi: 1 düşük, 2 orta, 3 yüksek. */
  conf: number;
}

/** Eşleştirme ölçütleri: kulüp, mevki grubu (hat), ad, doğum yılı, kaynak kimliği (kişi kaydı numarası). */
export const PACK_LINK_BASES = ['club', 'line', 'name', 'born', 'id'] as const;
export type PackLinkBasis = (typeof PACK_LINK_BASES)[number];

/**
 * Paket oyuncusunun bir kaynak satırıyla eşleştiği ölçütler. Bağlantı yalnızca kulüp ve adla birlikte hat ya da
 * doğum yılı da tuttuğunda (kaynakta ikisi de varsa ikisi de tuttuğunda) ve aynı kulüpte başka aday yokken kurulur;
 * tek ad ya da kulüp + ad benzerliği bağlantı sayılmaz. `id`: bağlantı bir kişi kaydına (`sid`) dayanır.
 */
export interface PackLink {
  by: PackLinkBasis[];
  src: string;
}

/** İstatistiğin toplandığı dönemin sayıları. Sayılar toplamdır (90 dakikaya oyun çevirir); oranlar yüzdedir. */
export interface PackPlayerStats {
  /** Oynanan dakika. */
  min: number;
  /** Rakip düzeyi: istatistiğin toplandığı ligin ortalama genel gücü (1..99). Verilmezse orta düzey lig sayılır. */
  lvl?: number;
  /** İstatistiğin toplandığı dönemde oynadığı rol (`PACK_ROLES`). Verilmezse rol etkisi uygulanmaz. */
  role?: string;
  /** Sezon (başladığı yıl). */
  season?: number;
  /** Takımının o dönemdeki topa sahip olma oranı (20..80). Verilirse hücum ve savunma sayıları buna göre düzeltilir. */
  poss?: number;
  /** `goals` içindeki penaltı golleri; bitiricilik tahmini penaltısız gole bakar. */
  pens?: number;
  goals?: number;
  shots?: number;
  keyPasses?: number;
  /** İsabetli orta. */
  crosses?: number;
  /** Başarılı çalım. */
  dribbles?: number;
  tackles?: number;
  interceptions?: number;
  aerialWon?: number;
  aerialLost?: number;
  /** Pas isabeti (0..100). */
  passPct?: number;
  /** Kaleci: kurtarış yüzdesi (0..100) ve kontrol edilen yüksek top. */
  savePct?: number;
  claims?: number;
}

const STAT_COUNTS = ['goals', 'shots', 'keyPasses', 'crosses', 'dribbles', 'tackles', 'interceptions', 'aerialWon', 'aerialLost', 'claims'] as const;
const STAT_PCTS = ['passPct', 'savePct'] as const;

/** İstatistikle birlikte verilebilen roller (motorun rol anahtarları). */
export const PACK_ROLES: readonly string[] = ROLES.map((r) => r.key);

export const PACK_TRAITS: readonly string[] = [
  'pace', 'finishing', 'longshots', 'passing', 'crossing', 'dribbling', 'technique', 'tackling', 'heading', 'setpieces',
  'vision', 'workrate', 'strength', 'positioning', 'aggression', 'reflexes', 'handling', 'oneonones', 'aerial', 'distribution',
];

/** Pakette oyuncuya özgü verilebilen özellikler: motorun özellik anahtarları (sırası `ATTR_KEYS` ile aynıdır). */
export const PACK_ATTRS: readonly string[] = ATTR_KEYS;

/** İçe aktarılan değerin yazılabildiği alan yolları (`PackSquadPlayer.imp` anahtarları). */
export const PACK_IMPORT_FIELDS: readonly string[] = [
  'stats.min', ...STAT_COUNTS.map((k) => `stats.${k}`), ...STAT_PCTS.map((k) => `stats.${k}`), ...ATTR_KEYS.map((k) => `attrs.${k}`),
  'deal.wage', 'deal.until',
];
/** İstatistik adları: sayım (toplam) ve yüzde. */
export const PACK_STAT_COUNTS: readonly string[] = STAT_COUNTS;
export const PACK_STAT_PCTS: readonly string[] = STAT_PCTS;

export const PACK_POSITIONS: readonly string[] = ['GK', 'DL', 'DC', 'DR', 'WBL', 'WBR', 'DM', 'ML', 'MC', 'MR', 'AML', 'AMC', 'AMR', 'ST'];

/** Hazır kulüp: adı, şehri ve renkleri pakette verilir (kalıptan üretilmez). */
export interface PackTeam {
  name: string;
  short: string;
  city: string;
  colors: [string, string];
  /** En önemliden başlayarak; kadronun kalanı üretilir. */
  players: PackSquadPlayer[];
  /** Stadyum adı, kapasitesi ve kulüp başkanı (isteğe bağlı). */
  ground?: string;
  cap?: number;
  president?: string;
  /** Kulübün itibarı (1..10000). Verilmezse lig sırasından türetilir. Gelir ve bütçeler bundan doğar. */
  rep?: number;
  /** Kariyer başındaki gerçek borcu. Verilmezse borçsuz başlar. */
  debt?: PackClubDebt;
  /** Kadro kaynağı ve kapsamı. */
  squad?: PackSquadSource;
  /** İki konferanslı ligde kulübün konferansı (0 ya da 1; `PackLeague.title`). */
  conf?: number;
}

export interface PackLeague {
  name: string;
  short: string;
  clubs: number;
  promoted: number;
  relegated: number;
  /** Maç günü: 0 pazartesi … 6 pazar. */
  weekday: number;
  /** En güçlü ve en zayıf kulübün başlangıç itibarı (1..10000). */
  repTop: number;
  repBottom: number;
  /** Puan eşitliğinde ikili averaj (aralarındaki maçlar) genel averajdan önce gelir. Verilmezse genel averaj. */
  h2h?: boolean;
  /** Yükselme play-off'u: son yükselme yeri için oynayan kulüp sayısı (0 ya da 4). Verilmezse play-off yoktur. */
  playoff?: number;
  // --- ligler başlangıç ---
  /**
   * Düşme play-off'u (0 ya da 1): son düşme yerindeki kulüp (düşenlerin en üstteki), alt ligin son yükselme
   * yerindeki kulüple çift maç oynar; kazanan ertesi sezon bu ligde yer alır. Alt ligde yükselme play-off'u varsa
   * kullanılamaz. Verilmezse yoktur.
   */
  relPlayoff?: number;
  // --- ligler son ---
  /**
   * İki konferanslı lig: şampiyonluk play-off'una konferans başına giren kulüp sayısı (2, 4 ya da 8). Kulüplerin konferansı
   * `PackTeam.conf` alanındadır; konferanslar eşit ve tek sayıda kulüptür. Düşme ve yükselmeyle birlikte olmaz.
   */
  title?: number;
  /**
   * Puan eşitliğini bozma zinciri (organizasyonun kuralı). 0: averaj → atılan gol → galibiyet; 1: ikili puan →
   * ikili averaj → averaj → atılan gol; 2: averaj → atılan gol → ikili puan; 3: averaj → ikili puan → ikili
   * averaj → atılan gol; 4: galibiyet → averaj → atılan gol → ikili puan. Verilmezse `h2h` alanına göre 1 ya da 0.
   */
  tie?: number;
  /** Kuralların kaynağı ve kural başına doğrulama durumu (bilgi; oyunun akışını değiştirmez). */
  official?: PackOfficial;
  /** Sezona göre değişen kurallar: `from` sezonundan (başlangıç yılı) itibaren geçerlidir. */
  changes?: PackLeagueChange[];
  /** Hazır kulüpler, güçlüden zayıfa; `clubs` sayısından azsa kalan kulüpler kalıptan üretilir. */
  teams?: PackTeam[];
}

/** Kaynağı izlenen kural başlıkları: eşitlik bozma, düşme, yükselme, play-off, yabancı sınırı, değişiklik, kayıt listesi, kart cezası. */
export const PACK_RULE_KEYS = ['tie', 'down', 'up', 'playoff', 'foreign', 'subs', 'list', 'bans'] as const;
export type PackRuleKey = (typeof PACK_RULE_KEYS)[number];
/** Kuralın doğrulama durumu: 0 kaynaktan doğrulandı, 1 tahmin (kaynak gösterilemedi), 2 kaynağa ulaşılamadı. */
export const RULE_SOURCED = 0;
export const RULE_GUESS = 1;
export const RULE_UNREACHED = 2;
/** Resmî kuralın oyunda uygulanmayan ya da ölçeklenen yanları (kod olarak; metni arayüz verir). */
export const PACK_RULE_NOTES = ['clubs20', 'relPlayoff', 'tiePlayoff', 'tieFairPlay', 'tieAway', 'nonEu', 'homegrown', 'foreign14', 'bansSeries', 'relPlayoffPath',
  'noDown', 'matchForeign', 'foreignU21', 'slots', 'titleShort', 'calendar', 'noCont'] as const;
export type PackRuleNote = (typeof PACK_RULE_NOTES)[number];

/** Bir ligin kurallarının dayandığı kaynak (paketin `sources` listesindeki kimlik), tarihi ve başlık başına durumu. */
export interface PackOfficial {
  src: string;
  date: string;
  /** Hedef sezonda gerçek ligdeki kulüp sayısı (oyun ölçeğiyle karşılaştırmak için). */
  clubs?: number;
  /** Başlık başına doğrulama durumu; verilmeyen başlık tahmin sayılır. */
  status: Partial<Record<PackRuleKey, number>>;
  notes?: PackRuleNote[];
}

/** Önceki sezonun doğrulanabilen sonuçları: ilk sezonun kıta kupası ve süper kupa katılımcıları buradan gelir. */
export interface PackPrev {
  /** Sezonun başlangıç yılı (2025 = 2025/26). */
  season: number;
  /** Birinci ligin bitiş sırası (bu paketteki kulüp adlarıyla; ligden düşenler yer almaz, listede olmayanlar itibar sırasıyla sona eklenir). */
  order: string[];
  /** Ulusal kupayı kazanan kulüp (bu paketteki adıyla); bilinmiyorsa verilmez. */
  cup?: string;
  src: string;
  date: string;
}

/** Ligin kural zinciri kodu: paketteki `tie`, yoksa `h2h` alanından. */
export function leagueTie(league: Pick<PackLeague, 'tie' | 'h2h'>, h2h = league.h2h === true): number {
  return league.tie ?? (h2h ? 1 : 0);
}

/** Bir ligin belli bir sezondan itibaren değişen kuralları (verilmeyen alan önceki değerini korur). */
export interface PackLeagueChange {
  from: number;
  promoted?: number;
  relegated?: number;
  h2h?: boolean;
  playoff?: number;
  relPlayoff?: number;
  yellowLimit?: number;
  /** Kırmızı kart cezası (maç): [ikinci sarıdan, doğrudan]. */
  redBan?: number[];
  /** Kırmızı karttan kalan ceza yeni sezona taşınır mı. */
  carryRed?: boolean;
  subs?: number;
  bench?: number;
}

/** Ligin bir sezonda geçerli kuralları (paketten çözülür; puanlama ve varsayılanlar motorda eklenir). */
export interface PackSeasonRules {
  promoted: number;
  relegated: number;
  h2h: boolean;
  playoff: number;
  /** Düşme play-off'u (0 ya da 1). */
  relPlayoff: number;
  yellowLimit?: number;
  redBan?: number[];
  carryRed?: boolean;
  subs?: number;
  bench?: number;
}

/** Ligin `season` sezonundaki kuralları: temel değerlerin üstüne, o sezona kadar başlamış değişiklikler sırayla işlenir. */
export function leagueSeasonRules(league: Omit<PackLeague, 'teams'>, season: number): PackSeasonRules {
  const out: PackSeasonRules = { promoted: league.promoted, relegated: league.relegated, h2h: league.h2h === true, playoff: league.playoff ?? 0, relPlayoff: league.relPlayoff ?? 0 };
  for (const change of league.changes ?? []) {
    if (change.from > season) continue;
    if (change.promoted !== undefined) out.promoted = change.promoted;
    if (change.relegated !== undefined) out.relegated = change.relegated;
    if (change.h2h !== undefined) out.h2h = change.h2h;
    if (change.playoff !== undefined) out.playoff = change.playoff;
    if (change.relPlayoff !== undefined) out.relPlayoff = change.relPlayoff;
    if (change.yellowLimit !== undefined) out.yellowLimit = change.yellowLimit;
    if (change.redBan !== undefined) out.redBan = [...change.redBan];
    if (change.carryRed !== undefined) out.carryRed = change.carryRed;
    if (change.subs !== undefined) out.subs = change.subs;
    if (change.bench !== undefined) out.bench = change.bench;
  }
  return out;
}

// --- ligler başlangıç ---
/** Hafif kıta ülkesinin kulübü: künye, itibar ve (varsa) adlı kadro; kadronun kalanı üretilir. */
export interface PackLightTeam {
  name: string;
  short: string;
  city: string;
  colors: [string, string];
  /** Kulübün itibarı (1..10000). */
  rep: number;
  /** Kariyer başındaki gerçek borcu. Verilmezse borçsuz başlar. */
  debt?: PackClubDebt;
  /** Adlı kadro (kaynağın okunduğu gün). Verilmezse kadro tamamen üretilir. */
  players?: PackSquadPlayer[];
  /** Kadro kaynağı ve kapsamı. */
  squad?: PackSquadSource;
}

/**
 * Hafif kıta ülkesi: ligi oynanmayan (pakette `leagues` boş) ülkenin kıta kupalarına katılan kulüpleri. Dünyaya
 * arka plan ülkesi olarak girer: kısa ligi hızlı sonuçla oynanır, ulusal kupası, alt ligi ve iş teklifi yoktur.
 * `teams` önceki sezonun sırasıyladır (ilk sezonun kıta kupası yerleri bu sıraya göre dağıtılır).
 */
export interface PackLight {
  /** Ligin (harfi değiştirilmiş) adı ve kısaltması. */
  name: string;
  short: string;
  teams: PackLightTeam[];
  /** Katılım listesinin kaynağı (`sources` içindeki kimlik) ve bakıldığı gün. */
  src: string;
  date: string;
}

/** Hafif ülkenin kulüp sayısı sınırları. */
export const LIGHT_TEAMS_MIN = 2;
export const LIGHT_TEAMS_MAX = 8;
// --- ligler son ---

export interface PackNation {
  code: string;
  name: string;
  firstNames: string[];
  lastNames: string[];
  /** Üretilmemesi gereken ad-soyad birleşimleri (tanınmış gerçek kişiler). */
  blockedNames: string[];
  cities: PackCity[];
  /** Kulüp adı kalıpları: `{city}` ve `{word}` yer tutucuları. */
  clubPatterns: string[];
  clubWords: string[];
  /** Üretilmemesi gereken kulüp adları (gerçek kulüpler). */
  blockedClubs: string[];
  colors: [string, string][];
  /** Üst kademeden alta doğru; boşsa ülke yalnızca oyuncu milliyeti olarak kullanılır. */
  leagues: PackLeague[];
  /** Ekonomi ölçeği (1 = taban). */
  wealth: number;
  /** Bir kulübün kadrosundaki en fazla yabancı oyuncu (0 = sınır yok). */
  foreignLimit: number;
  /** Başlangıçtaki kıta sıralaması (1 en iyi; hedef sezonun erişim listesindeki ülke sırası). Verilmezse lig itibarından. */
  coefRank?: number;
  prev?: PackPrev;
  /** Avrupa dışı ülke: ligi ya da hafif kaydı vardır ama Avrupa kupalarına ve milli eleme grubuna girmez (`datapack/outer.ts`). */
  outside?: boolean;
  /** Lig şampiyonu ile kupa şampiyonunun oynadığı süper kupa yok. */
  noSuper?: boolean;
  /** Hafif kıta ülkesi kaydı (yalnızca ligi olmayan ülkede; `coefRank` ya da `outside` ile birlikte verilir). */
  light?: PackLight;
}

export interface DataPack {
  format: typeof PACK_FORMAT;
  version: number;
  id: string;
  name: string;
  nations: PackNation[];
  /** Verinin sürümü (ör. "2026.12") ve derlendiği gün (YYYY-AA-GG). Kariyer başlarken kayda yazılır. */
  dataVersion?: string;
  dataDate?: string;
  sources?: PackSource[];
  /** Veri tarihindeki kurlar: 1 avro kaç birim (TRY, USD, GBP). Oyunun para birimi avrodur. */
  rates?: Partial<Record<PackCurrency, number>>;
  /** Kurların tarihi (YYYY-AA-GG). Açıklanan sözleşmelerin maliyet hesabında "kur tarihi" olarak gösterilir. */
  ratesDate?: string;
}

function fail(path: string): never {
  throw new EngineError('pack.invalid', { path });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function str(value: unknown, path: string, max = 60): string {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > max) fail(path);
  return value;
}

function int(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) fail(path);
  return value;
}

function num(value: unknown, path: string, min: number, max: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max) fail(path);
  return value;
}

function list<T>(value: unknown, path: string, min: number, max: number, item: (v: unknown, p: string) => T): T[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) fail(path);
  return value.map((v, i) => item(v, `${path}[${i}]`));
}

const COLOR = /^#[0-9a-f]{6}$/;

function color(value: unknown, path: string): string {
  if (typeof value !== 'string' || !COLOR.test(value)) fail(path);
  return value;
}

function unique(values: string[], path: string): void {
  const seen = new Set<string>();
  for (const v of values) {
    if (seen.has(v)) fail(path);
    seen.add(v);
  }
}

const LINES: readonly string[] = ['G', 'D', 'M', 'F'];
/**
 * Bir kulübün paketteki en fazla adlı oyuncusu: gerçek A takım kadroları 25–34 kişi arasındadır (kiralıkla gelenler
 * dahil); kadro dışında kalanlar, kirada olanlar ve altyapıdan çıkanlarla birkaç kulüp 40'ı geçer. Kadro bundan büyükse
 * kalanı oyunda yoktur; küçükse eksik kısmı üretilir.
 */
export const PACK_SQUAD_MAX = 45;
const KEY = /^[a-z0-9][a-z0-9:._-]*$/;
/** Kaynak kimliği: `alan:numara` (alan küçük harf, numara harf/rakam). */
const SID = /^[a-z][a-z0-9]*:[A-Za-z0-9][A-Za-z0-9._-]*$/;
const ITEM = /^[?&][A-Za-z][A-Za-z0-9]*=$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_DAY = /^\d{2}-\d{2}$/;
/** 29 Şubat yalnızca doğum yılı verilmiş ve artık yıl olan oyuncuda kabul edilir (oyun takvimi 29 Şubat'ı tanır). */
const MONTH_DAYS: readonly number[] = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function isoDate(value: unknown, path: string): string {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) fail(path);
  return value;
}

function currency(value: unknown, path: string): PackCurrency {
  if (typeof value !== 'string' || !(PACK_CURRENCIES as readonly string[]).includes(value)) fail(path);
  return value as PackCurrency;
}

function fact(raw: unknown, path: string): PackFact {
  if (!isRecord(raw)) fail(path);
  return { src: str(raw.src, `${path}.src`, 24), date: isoDate(raw.date, `${path}.date`) };
}

function validatePlayer(v: unknown, p: string): PackSquadPlayer {
  if (!isRecord(v)) fail(p);
  if (typeof v.pos !== 'string' || !LINES.includes(v.pos)) fail(`${p}.pos`);
  const player: PackSquadPlayer = { first: str(v.first, `${p}.first`, 24), last: str(v.last, `${p}.last`, 24), pos: v.pos as PackLine };
  if (v.nat !== undefined) player.nat = str(v.nat, `${p}.nat`, 3);
  if (v.p !== undefined) {
    if (typeof v.p !== 'string' || !PACK_POSITIONS.includes(v.p)) fail(`${p}.p`);
    if ((v.p === 'GK') !== (player.pos === 'G')) fail(`${p}.p`);
    player.p = v.p;
  }
  if (v.born !== undefined) player.born = int(v.born, `${p}.born`, 1900, 2100);
  if (v.ovr !== undefined) player.ovr = int(v.ovr, `${p}.ovr`, 1, 99);
  if (v.pot !== undefined) player.pot = int(v.pot, `${p}.pot`, 1, 99);
  if (v.alt !== undefined) {
    player.alt = list(v.alt, `${p}.alt`, 0, 2, (x, xp) => {
      if (typeof x !== 'string' || !PACK_POSITIONS.includes(x) || (x === 'GK') !== (player.pos === 'G')) fail(xp);
      return x;
    });
  }
  if (v.h !== undefined) player.h = int(v.h, `${p}.h`, 140, 220);
  if (v.w !== undefined) player.w = int(v.w, `${p}.w`, 40, 130);
  if (v.foot !== undefined) {
    if (v.foot !== 'R' && v.foot !== 'L' && v.foot !== 'B') fail(`${p}.foot`);
    player.foot = v.foot;
  }
  const traits = (value: unknown, tp: string) => list(value, tp, 0, 3, (x, xp) => {
    if (typeof x !== 'string' || !PACK_TRAITS.includes(x)) fail(xp);
    return x;
  });
  if (v.plus !== undefined) player.plus = traits(v.plus, `${p}.plus`);
  if (v.minus !== undefined) player.minus = traits(v.minus, `${p}.minus`);
  if (v.id !== undefined) {
    player.id = str(v.id, `${p}.id`, 48);
    if (!KEY.test(player.id)) fail(`${p}.id`);
  }
  if (v.twin !== undefined) player.twin = str(v.twin, `${p}.twin`, 80);
  if (v.sid !== undefined) {
    player.sid = str(v.sid, `${p}.sid`, 32);
    if (!SID.test(player.sid)) fail(`${p}.sid`);
  }
  if (v.wiki !== undefined) player.wiki = int(v.wiki, `${p}.wiki`, 1, 2e9);
  if (v.bd !== undefined) {
    if (typeof v.bd !== 'string' || !MONTH_DAY.test(v.bd)) fail(`${p}.bd`);
    const month = Number(v.bd.slice(0, 2));
    const day = Number(v.bd.slice(3, 5));
    if (month < 1 || month > 12 || day < 1 || day > MONTH_DAYS[month - 1]!) fail(`${p}.bd`);
    if (month === 2 && day === 29 && (player.born === undefined || daysInMonth(player.born, 2) !== 29)) fail(`${p}.bd`);
    player.bd = v.bd;
  }
  if (v.attrs !== undefined) {
    if (!isRecord(v.attrs)) fail(`${p}.attrs`);
    const attrs: Partial<Record<string, number>> = {};
    for (const name of Object.keys(v.attrs)) {
      if (!PACK_ATTRS.includes(name)) fail(`${p}.attrs.${name}`);
      attrs[name] = int(v.attrs[name], `${p}.attrs.${name}`, 1, 20);
    }
    player.attrs = attrs;
  }
  if (v.stats !== undefined) {
    const raw = v.stats;
    if (!isRecord(raw)) fail(`${p}.stats`);
    const known: readonly string[] = ['min', 'lvl', 'role', 'season', 'poss', 'pens', ...STAT_COUNTS, ...STAT_PCTS];
    for (const name of Object.keys(raw)) if (!known.includes(name)) fail(`${p}.stats.${name}`);
    const stats: PackPlayerStats = { min: int(raw.min, `${p}.stats.min`, 1, 50000) };
    if (raw.lvl !== undefined) stats.lvl = int(raw.lvl, `${p}.stats.lvl`, 1, 99);
    if (raw.role !== undefined) {
      if (typeof raw.role !== 'string' || !PACK_ROLES.includes(raw.role)) fail(`${p}.stats.role`);
      stats.role = raw.role;
    }
    for (const name of STAT_COUNTS) if (raw[name] !== undefined) stats[name] = int(raw[name], `${p}.stats.${name}`, 0, 5000);
    for (const name of STAT_PCTS) if (raw[name] !== undefined) stats[name] = num(raw[name], `${p}.stats.${name}`, 0, 100);
    if (raw.season !== undefined) stats.season = int(raw.season, `${p}.stats.season`, 1900, 2100);
    if (raw.poss !== undefined) stats.poss = num(raw.poss, `${p}.stats.poss`, 20, 80);
    if (raw.pens !== undefined) {
      stats.pens = int(raw.pens, `${p}.stats.pens`, 0, 500);
      // Penaltı golü, toplam golün parçasıdır.
      if (stats.goals === undefined || stats.pens > stats.goals) fail(`${p}.stats.pens`);
    }
    player.stats = stats;
  }
  if (v.seasons !== undefined) player.seasons = checkSeasons(v.seasons, `${p}.seasons`, PACK_POSITIONS, fail);
  if (v.sl !== undefined) {
    const lines = decodeSeasonLines(v.sl, `${p}.sl`, PACK_POSITIONS, fail);
    const seen = new Set((player.seasons ?? []).map((r) => `${r.season}|${r.comp}`));
    for (const r of lines) if (seen.has(`${r.season}|${r.comp}`)) fail(`${p}.sl`);
    player.sl = v.sl as string;
  }
  if (v.ct !== undefined) {
    decodeCited(v.ct, player.pos === 'G', `${p}.ct`, fail);
    player.ct = v.ct as string;
  }
  if (v.facts !== undefined) {
    if (!isRecord(v.facts)) fail(`${p}.facts`);
    const facts: Partial<Record<PackFactField, PackFact>> = {};
    for (const field of Object.keys(v.facts)) {
      if (!(PACK_FACTS as readonly string[]).includes(field)) fail(`${p}.facts.${field}`);
      facts[field as PackFactField] = fact(v.facts[field], `${p}.facts.${field}`);
    }
    player.facts = facts;
  }
  if (v.deal !== undefined) {
    const d = v.deal;
    if (!isRecord(d)) fail(`${p}.deal`);
    const deal: PackDeal = { cur: currency(d.cur, `${p}.deal.cur`), ...fact(d, `${p}.deal`) };
    if (d.net !== undefined) {
      if (typeof d.net !== 'boolean') fail(`${p}.deal.net`);
      deal.net = d.net;
    }
    if (d.wage !== undefined) deal.wage = num(d.wage, `${p}.deal.wage`, 0, 1e12);
    if (d.wages !== undefined) {
      deal.wages = list(d.wages, `${p}.deal.wages`, 1, 12, (w, wp): PackSeasonWage => {
        if (!isRecord(w)) fail(wp);
        return { season: int(w.season, `${wp}.season`, 1900, 2100), wage: num(w.wage, `${wp}.wage`, 0, 1e12) };
      });
      unique(deal.wages.map((w) => String(w.season)), `${p}.deal.wages`);
    }
    if (d.per !== undefined) {
      if (d.per !== 'year' && d.per !== 'week') fail(`${p}.deal.per`);
      deal.per = d.per;
    }
    if (d.guaranteed !== undefined) {
      if (typeof d.guaranteed !== 'boolean') fail(`${p}.deal.guaranteed`);
      deal.guaranteed = d.guaranteed;
    }
    if (d.signing !== undefined) deal.signing = num(d.signing, `${p}.deal.signing`, 0, 1e12);
    if (d.bonus !== undefined) deal.bonus = num(d.bonus, `${p}.deal.bonus`, 0, 1e12);
    if (d.appFee !== undefined) deal.appFee = num(d.appFee, `${p}.deal.appFee`, 0, 1e10);
    if (d.goalBonus !== undefined) deal.goalBonus = num(d.goalBonus, `${p}.deal.goalBonus`, 0, 1e10);
    if (d.agentPct !== undefined) deal.agentPct = num(d.agentPct, `${p}.deal.agentPct`, 0, 100);
    if (d.fee !== undefined) deal.fee = num(d.fee, `${p}.deal.fee`, 0, 1e12);
    if (d.feeCur !== undefined) deal.feeCur = currency(d.feeCur, `${p}.deal.feeCur`);
    if (d.until !== undefined) deal.until = int(d.until, `${p}.deal.until`, 1900, 2100);
    if (d.option !== undefined) deal.option = int(d.option, `${p}.deal.option`, 1, 5);
    player.deal = deal;
  }
  if (v.loan !== undefined) {
    const l = v.loan;
    if (!isRecord(l)) fail(`${p}.loan`);
    const loan: PackLoan = { until: int(l.until, `${p}.loan.until`, 1900, 2100), ...fact(l, `${p}.loan`) };
    if (l.owner !== undefined) loan.owner = str(l.owner, `${p}.loan.owner`, 28);
    if (l.share !== undefined) loan.share = num(l.share, `${p}.loan.share`, 0, 100);
    if (l.fee !== undefined) loan.fee = num(l.fee, `${p}.loan.fee`, 0, 1e12);
    if (l.buy !== undefined) loan.buy = num(l.buy, `${p}.loan.buy`, 0, 1e12);
    if (l.cur !== undefined) loan.cur = currency(l.cur, `${p}.loan.cur`);
    if (l.must !== undefined) {
      if (typeof l.must !== 'boolean') fail(`${p}.loan.must`);
      loan.must = l.must;
    }
    player.loan = loan;
  }
  if (v.move !== undefined) {
    const m = v.move;
    if (!isRecord(m)) fail(`${p}.move`);
    const move: PackMove = { date: isoDate(m.date, `${p}.move.date`), src: str(m.src, `${p}.move.src`, 24) };
    if (m.from !== undefined) move.from = str(m.from, `${p}.move.from`, 28);
    if (m.free !== undefined) {
      if (m.free !== true || move.from !== undefined) fail(`${p}.move.free`);
      move.free = true;
    }
    player.move = move;
  }
  if (v.link !== undefined) {
    const l = v.link;
    if (!isRecord(l)) fail(`${p}.link`);
    const by = list(l.by, `${p}.link.by`, 3, 5, (x, xp) => {
      if (typeof x !== 'string' || !(PACK_LINK_BASES as readonly string[]).includes(x)) fail(xp);
      return x as PackLinkBasis;
    });
    unique(by, `${p}.link.by`);
    // Kulüp ve adla birlikte hat ya da doğum yılı tutmadan bağlantı kurulmaz; kişi kaydına dayanan bağlantı kimlik ister.
    for (const need of ['club', 'name'] as const) if (!by.includes(need)) fail(`${p}.link.by`);
    if (!by.includes('line') && !by.includes('born')) fail(`${p}.link.by`);
    if (by.includes('id') && player.sid === undefined && player.wiki === undefined) fail(`${p}.link.by`);
    player.link = { by, src: str(l.src, `${p}.link.src`, 24) };
  }
  if (v.no !== undefined) player.no = int(v.no, `${p}.no`, 1, 99);
  if (v.nat2 !== undefined) {
    player.nat2 = str(v.nat2, `${p}.nat2`, 3);
    if (player.nat2 === player.nat) fail(`${p}.nat2`);
  }
  if (v.since !== undefined) {
    if (typeof v.since !== 'string' || !(ISO_DATE.test(v.since) || /^\d{4}$/.test(v.since))) fail(`${p}.since`);
    player.since = v.since;
  }
  if (v.car !== undefined) {
    player.car = list(v.car, `${p}.car`, 1, 40, (x, xp): PackSpell => {
      if (!isRecord(x)) fail(xp);
      const spell: PackSpell = { y: int(x.y, `${xp}.y`, 1950, 2100) };
      if (x.to !== undefined) spell.to = int(x.to, `${xp}.to`, spell.y, 2100);
      if (x.c !== undefined) spell.c = str(x.c, `${xp}.c`, 28);
      if (x.a !== undefined) spell.a = int(x.a, `${xp}.a`, 0, 1500);
      if (x.g !== undefined) spell.g = int(x.g, `${xp}.g`, 0, 1500);
      if (x.l !== undefined) {
        if (x.l !== 1) fail(`${xp}.l`);
        spell.l = 1;
      }
      return spell;
    });
    for (let i = 1; i < player.car.length; i++) if (player.car[i]!.y < player.car[i - 1]!.y) fail(`${p}.car[${i}].y`);
  }
  if (v.intl !== undefined) {
    const x = v.intl;
    if (!isRecord(x)) fail(`${p}.intl`);
    const intl: PackIntl = { a: int(x.a, `${p}.intl.a`, 0, 300), g: int(x.g, `${p}.intl.g`, 0, 300) };
    if (x.y !== undefined) intl.y = int(x.y, `${p}.intl.y`, 0, 300);
    player.intl = intl;
  }
  if (v.bio !== undefined) player.bio = fact(v.bio, `${p}.bio`);
  if (v.press !== undefined) {
    const press = list(v.press, `${p}.press`, 1, PACK_FACTS.length, (f, fp) => {
      if (typeof f !== 'string' || !(PACK_FACTS as readonly string[]).includes(f)) fail(fp);
      // Resmî kaynaklı alan basın listesinde tekrar edilmez.
      if (player.facts?.[f as PackFactField] !== undefined) fail(fp);
      return f as PackFactField;
    });
    unique(press, `${p}.press`);
    player.press = press;
  }
  // Biyografi alanlarının kaynağı: verilmezse oyuncunun ansiklopedi maddesi (madde numarası gerekir).
  if (player.bio === undefined && player.wiki === undefined && (player.no !== undefined || player.since !== undefined || player.car !== undefined
    || player.intl !== undefined || player.nat2 !== undefined || player.press !== undefined)) fail(`${p}.bio`);
  if (v.est !== undefined) {
    const x = v.est;
    if (!isRecord(x)) fail(`${p}.est`);
    const by = list(x.by, `${p}.est.by`, 1, PACK_EST_BASES.length, (b, bp) => {
      if (typeof b !== 'string' || !(PACK_EST_BASES as readonly string[]).includes(b)) fail(bp);
      return b as PackEstBasis;
    });
    unique(by, `${p}.est.by`);
    player.est = { by, conf: int(x.conf, `${p}.est.conf`, 1, 3) };
  }
  if (v.left !== undefined) player.left = fact(v.left, `${p}.left`);
  if (v.imp !== undefined) {
    if (!isRecord(v.imp)) fail(`${p}.imp`);
    const imp: Partial<Record<string, PackImported>> = {};
    for (const field of Object.keys(v.imp)) {
      const ip = `${p}.imp.${field}`;
      const x = v.imp[field];
      if (!PACK_IMPORT_FIELDS.includes(field) || !isRecord(x)) fail(ip);
      if (typeof x.unit !== 'string' || !(PACK_IMPORT_UNITS as readonly string[]).includes(x.unit)) fail(`${ip}.unit`);
      const item: PackImported = {
        ...fact(x, ip), season: int(x.season, `${ip}.season`, 1900, 2100), conf: int(x.conf, `${ip}.conf`, 1, 3),
        unit: x.unit as PackImportUnit, value: num(x.value, `${ip}.value`, 0, 1e12),
      };
      if (x.min !== undefined) item.min = int(x.min, `${ip}.min`, 1, 50000);
      if (x.team !== undefined) item.team = str(x.team, `${ip}.team`, 28);
      // Künye, pakette gerçekten bulunan bir değeri anlatır.
      const dot = field.indexOf('.');
      const holder = (player as unknown as Record<string, Record<string, unknown> | undefined>)[field.slice(0, dot)];
      if (holder === undefined || holder[field.slice(dot + 1)] === undefined) fail(ip);
      imp[field] = item;
    }
    player.imp = imp;
  }
  if (v.prof !== undefined) {
    const x = v.prof;
    const pp = `${p}.prof`;
    if (!isRecord(x)) fail(pp);
    for (const name of Object.keys(x)) if (!['arch', 'habits', 'basis', 'ev', 'conf', 'date', 'src', 'hc', 'hr', 'cite'].includes(name)) fail(`${pp}.${name}`);
    if (typeof x.basis !== 'string' || !(PACK_PROFILE_BASES as readonly string[]).includes(x.basis)) fail(`${pp}.basis`);
    const ev = list(x.ev, `${pp}.ev`, 1, PACK_PROFILE_EVIDENCE.length, (e, ep) => {
      if (typeof e !== 'string' || !(PACK_PROFILE_EVIDENCE as readonly string[]).includes(e)) fail(ep);
      return e as PackProfileEvidence;
    });
    unique(ev, `${pp}.ev`);
    const prof: PackProfile = { basis: x.basis as PackProfileBasis, ev, conf: int(x.conf, `${pp}.conf`, 2, 3), date: isoDate(x.date, `${pp}.date`) };
    if (x.arch !== undefined) {
      if (typeof x.arch !== 'string' || !ARCHETYPE_KEYS.includes(x.arch)) fail(`${pp}.arch`);
      // Arketip oyuncunun asıl mevkisine uymalı (mevki yazılmışsa).
      if (player.p !== undefined && !archetype(x.arch)!.pos.includes(PACK_POSITIONS.indexOf(player.p))) fail(`${pp}.arch`);
      prof.arch = x.arch;
    }
    if (x.habits !== undefined) {
      const habits = list(x.habits, `${pp}.habits`, 0, 4, (h, hp) => {
        if (typeof h !== 'string' || !(HABIT_KEYS as readonly string[]).includes(h)) fail(hp);
        return h;
      });
      unique(habits, `${pp}.habits`);
      prof.habits = habits;
    }
    if (prof.arch === undefined && prof.habits === undefined) fail(pp);
    // Kota ve çelişki: uygulanan liste, yazılanların tamamı olmalı (hiçbiri atılmamalı).
    const wanted = new Set<string>([...(prof.arch ? archetype(prof.arch)!.habits.map((h) => HABIT_KEYS[h]!) : []), ...(prof.habits ?? [])]);
    if (profileHabits(prof.arch, prof.habits).length !== wanted.size) fail(`${pp}.habits`);
    // Kaleci yalnız kaleci alışkanlığı taşır; oyun içi kaleci alışkanlıkları (süpürme, hızlı oyun açma, yumrukla
    // uzaklaştırma) kaleci dışında yazılmaz (`player/habits.ts` ile aynı kural).
    for (const h of wanted) {
      const i = (HABIT_KEYS as readonly string[]).indexOf(h);
      const keeperOnly = KEEPER_HABITS.includes(i) && i !== HB.buildsFromBack && i !== HB.arguesWithReferee;
      if (player.pos === 'G' ? !KEEPER_HABITS.includes(i) : keeperOnly) fail(`${pp}.habits`);
    }
    // İstatistik dayanağı kaynağıyla ve istatistik kanıtıyla gelir; editör değerlendirmesi istatistik kanıtı öne süremez.
    if (prof.basis === 'stats') {
      if (!ev.includes('stats')) fail(`${pp}.ev`);
      prof.src = str(x.src, `${pp}.src`, 24);
    } else if (prof.basis === 'cited') {
      validateCited(x, prof, pp);
    } else {
      if (ev.includes('stats') || x.src !== undefined) fail(`${pp}.ev`);
    }
    if (prof.basis !== 'cited' && (x.hc !== undefined || x.hr !== undefined || x.cite !== undefined)) fail(`${pp}.cite`);
    player.prof = prof;
  }
  if (v.noStyle !== undefined) {
    if (v.noStyle !== true || player.prof?.basis === 'cited') fail(`${p}.noStyle`);
    player.noStyle = true;
  }
  return player;
}

/**
 * Kaynaklı profil (`basis: 'cited'`): alışkanlık listesi açıkça yazılır (arketipin tanımlayıcı alışkanlıkları dahil),
 * her alışkanlığın güveni ve okur sayısı listeyle aynı sıradadır, en az bir madde sürümü atıflanır. Boş liste yalnız
 * kaynağın açıkça "çizgisinde kalan kaleci" dediği durumda (`arch: 'lineKeeper'`) geçerlidir.
 */
function validateCited(x: Record<string, unknown>, prof: PackProfile, pp: string): void {
  if (!prof.ev.includes('text') || prof.ev.includes('stats')) fail(`${pp}.ev`);
  prof.src = str(x.src, `${pp}.src`, 24);
  const habits = prof.habits;
  if (habits === undefined || (habits.length === 0 && prof.arch !== 'lineKeeper')) fail(`${pp}.habits`);
  // Arketip yazılmışsa tanımlayıcı alışkanlıkları listede açıkça bulunur (arketip alışkanlıklardan okunur, eklemez).
  if (prof.arch !== undefined && !archetype(prof.arch)!.habits.every((h) => habits.includes(HABIT_KEYS[h]!))) fail(`${pp}.arch`);
  const perHabit = (v: unknown, path: string, lo: number, hi: number): number[] =>
    list(v, path, habits.length, habits.length, (n, np) => int(n, np, lo, hi));
  prof.hc = perHabit(x.hc, `${pp}.hc`, 2, 3);
  if (prof.conf !== Math.max(2, ...prof.hc)) fail(`${pp}.conf`);
  if (x.hr !== undefined) prof.hr = perHabit(x.hr, `${pp}.hr`, 1, 2);
  prof.cite = list(x.cite, `${pp}.cite`, 1, 16, (c, cp) => {
    if (!Array.isArray(c) || c.length !== 2 || typeof c[0] !== 'string' || !/^[a-z]{2,3}$/.test(c[0])) fail(cp);
    return [c[0], int(c[1], cp, 1, 1e10)] as [string, number];
  });
  unique(prof.cite.map((c) => c.join(':')), `${pp}.cite`);
}

function validateSquadSource(q: unknown, path: string): PackSquadSource {
  if (!isRecord(q)) fail(path);
  const squad: PackSquadSource = {
    ...fact(q, path), listed: int(q.listed, `${path}.listed`, 0, 200), missing: int(q.missing, `${path}.missing`, 0, 200),
    notInSource: int(q.notInSource, `${path}.notInSource`, 0, 200),
  };
  if (q.missingByLine !== undefined) {
    if (!isRecord(q.missingByLine)) fail(`${path}.missingByLine`);
    const by: Partial<Record<PackLine | 'X', number>> = {};
    let sum = 0;
    for (const line of Object.keys(q.missingByLine)) {
      if (!['G', 'D', 'M', 'F', 'X'].includes(line)) fail(`${path}.missingByLine.${line}`);
      sum += by[line as PackLine | 'X'] = int(q.missingByLine[line], `${path}.missingByLine.${line}`, 0, 200);
    }
    if (sum !== squad.missing) fail(`${path}.missingByLine`);
    squad.missingByLine = by;
  }
  if (q.unlinked !== undefined) squad.unlinked = int(q.unlinked, `${path}.unlinked`, 0, 200);
  if (squad.missing > squad.listed) fail(`${path}.missing`);
  return squad;
}

function validateDebt(raw: unknown, path: string): PackClubDebt {
  if (!isRecord(raw)) fail(path);
  return { amount: int(raw.amount, `${path}.amount`, 1, 5_000_000_000), ...fact(raw, path) };
}

function validateTeam(raw: unknown, path: string): PackTeam {
  if (!isRecord(raw)) fail(path);
  if (!Array.isArray(raw.colors) || raw.colors.length !== 2) fail(`${path}.colors`);
  const team: PackTeam = {
    name: str(raw.name, `${path}.name`, 28),
    short: str(raw.short, `${path}.short`, 12),
    city: str(raw.city, `${path}.city`, 24),
    colors: [color(raw.colors[0], `${path}.colors[0]`), color(raw.colors[1], `${path}.colors[1]`)],
    players: raw.players === undefined ? [] : list(raw.players, `${path}.players`, 0, PACK_SQUAD_MAX, validatePlayer),
  };
  if (raw.ground !== undefined) team.ground = str(raw.ground, `${path}.ground`, 28);
  if (raw.cap !== undefined) team.cap = int(raw.cap, `${path}.cap`, 500, 150000);
  if (raw.president !== undefined) team.president = str(raw.president, `${path}.president`, 40);
  if (raw.rep !== undefined) team.rep = int(raw.rep, `${path}.rep`, 1, 10000);
  if (raw.debt !== undefined) team.debt = validateDebt(raw.debt, `${path}.debt`);
  if (raw.squad !== undefined) team.squad = validateSquadSource(raw.squad, `${path}.squad`);
  if (raw.conf !== undefined) team.conf = int(raw.conf, `${path}.conf`, 0, 1);
  return team;
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const FINGERPRINT = /^[0-9a-f]{64}$/;
const HTTPS = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i;

function isVerifiedIn(pack: Pick<DataPack, 'sources'>, id: string): boolean {
  const source = pack.sources?.find((x) => x.id === id);
  return source !== undefined && VERIFIED_KINDS.includes(source.kind) && (source.url !== undefined || source.fp !== undefined);
}

/** `nation|team` konumundaki, `person` anahtarlı paket oyuncuları. */
function findPlayers(nations: readonly PackNation[], at: string, person: string): PackSquadPlayer[] {
  const out: PackSquadPlayer[] = [];
  for (const { nation, name, players } of packSquadTeams(nations)) {
    if (`${nation.code}|${name}` !== at) continue;
    for (const p of players) if (`${p.nat ?? nation.code}|${p.first}|${p.last}|${p.born ?? 0}` === person) out.push(p);
  }
  return out;
}

/** Adlı kadrosu olabilen bir paket kulübü: ligdeki hazır kulüp ya da hafif kıta ülkesinin kulübü. */
export interface PackSquadTeam {
  nation: PackNation;
  name: string;
  players: PackSquadPlayer[];
  squad?: PackSquadSource;
  /** Hafif kıta ülkesinin kulübü mü? */
  light: boolean;
}

/** Paketin adlı kadro taşıyabilen bütün kulüpleri, paket sırasıyla (ligi olan ülkeler önce gelir). */
export function packSquadTeams(nations: readonly PackNation[]): PackSquadTeam[] {
  const out: PackSquadTeam[] = [];
  for (const nation of nations) {
    for (const league of nation.leagues) {
      for (const team of league.teams ?? []) out.push({ nation, name: team.name, players: team.players, ...(team.squad ? { squad: team.squad } : {}), light: false });
    }
    for (const team of nation.light?.teams ?? []) {
      out.push({ nation, name: team.name, players: team.players ?? [], ...(team.squad ? { squad: team.squad } : {}), light: true });
    }
  }
  return out;
}

/** Kaydın kaynağı paketin kaynak listesinde mi? Listede yoksa kural "tahmin" görünür, önceki sezon kaydı kullanılmaz. */
export function isSourced(pack: Pick<DataPack, 'sources'>, src: string | undefined): boolean {
  return src !== undefined && (pack.sources ?? []).some((s) => s.id === src);
}

function validateOfficial(raw: unknown, path: string): PackOfficial {
  if (!isRecord(raw) || !isRecord(raw.status)) fail(path);
  const out: PackOfficial = { src: str(raw.src, `${path}.src`, 40), date: str(raw.date, `${path}.date`, 10), status: {} };
  if (!DATE.test(out.date)) fail(`${path}.date`);
  if (raw.clubs !== undefined) out.clubs = int(raw.clubs, `${path}.clubs`, 4, 30);
  for (const key of Object.keys(raw.status)) {
    if (!(PACK_RULE_KEYS as readonly string[]).includes(key)) fail(`${path}.status.${key}`);
    out.status[key as PackRuleKey] = int(raw.status[key], `${path}.status.${key}`, 0, 2);
  }
  if (raw.notes !== undefined) {
    out.notes = list(raw.notes, `${path}.notes`, 0, 12, (v, p) => {
      if (typeof v !== 'string' || !(PACK_RULE_NOTES as readonly string[]).includes(v)) fail(p);
      return v as PackRuleNote;
    });
  }
  return out;
}

function validatePrev(raw: unknown, path: string): PackPrev {
  if (!isRecord(raw)) fail(path);
  const out: PackPrev = {
    season: int(raw.season, `${path}.season`, 1900, 2200),
    order: list(raw.order, `${path}.order`, 1, 30, (v, p) => str(v, p)),
    src: str(raw.src, `${path}.src`, 40),
    date: str(raw.date, `${path}.date`, 10),
  };
  if (!DATE.test(out.date)) fail(`${path}.date`);
  unique(out.order, `${path}.order`);
  // Adlar birinci ligin hazır kulüpleriyle eşleşir; editörde adı değişen ya da silinen kulübün satırı yok sayılır
  // (yerleşik paketin adlarının tutması `comp/tiebreak.test.ts` ile denetlenir).
  if (raw.cup !== undefined) out.cup = str(raw.cup, `${path}.cup`);
  return out;
}

function validateNation(raw: unknown, path: string): PackNation {
  if (!isRecord(raw)) fail(path);
  const leagues = list(raw.leagues, `${path}.leagues`, 0, 6, (v, p): PackLeague => {
    if (!isRecord(v)) fail(p);
    const league: PackLeague = {
      name: str(v.name, `${p}.name`),
      short: str(v.short, `${p}.short`, 8),
      clubs: int(v.clubs, `${p}.clubs`, 4, 30),
      promoted: int(v.promoted, `${p}.promoted`, 0, 6),
      relegated: int(v.relegated, `${p}.relegated`, 0, 6),
      weekday: int(v.weekday, `${p}.weekday`, 0, 6),
      repTop: int(v.repTop, `${p}.repTop`, 1, 10000),
      repBottom: int(v.repBottom, `${p}.repBottom`, 1, 10000),
    };
    if (league.clubs % 2 !== 0) fail(`${p}.clubs`);
    if (league.repBottom > league.repTop) fail(`${p}.repBottom`);
    if (v.h2h !== undefined) {
      if (typeof v.h2h !== 'boolean') fail(`${p}.h2h`);
      league.h2h = v.h2h;
    }
    if (v.playoff !== undefined) league.playoff = int(v.playoff, `${p}.playoff`, 0, 4);
    if (v.relPlayoff !== undefined) league.relPlayoff = int(v.relPlayoff, `${p}.relPlayoff`, 0, 1);
    if (v.tie !== undefined) league.tie = int(v.tie, `${p}.tie`, 0, 4);
    if (v.official !== undefined) league.official = validateOfficial(v.official, `${p}.official`);
    if (v.changes !== undefined) {
      league.changes = list(v.changes, `${p}.changes`, 0, 20, (c, cp): PackLeagueChange => {
        if (!isRecord(c)) fail(cp);
        const change: PackLeagueChange = { from: int(c.from, `${cp}.from`, 1900, 2200) };
        if (c.promoted !== undefined) change.promoted = int(c.promoted, `${cp}.promoted`, 0, 6);
        if (c.relegated !== undefined) change.relegated = int(c.relegated, `${cp}.relegated`, 0, 6);
        if (c.h2h !== undefined) {
          if (typeof c.h2h !== 'boolean') fail(`${cp}.h2h`);
          change.h2h = c.h2h;
        }
        if (c.playoff !== undefined) change.playoff = int(c.playoff, `${cp}.playoff`, 0, 4);
        if (c.relPlayoff !== undefined) change.relPlayoff = int(c.relPlayoff, `${cp}.relPlayoff`, 0, 1);
        if (c.yellowLimit !== undefined) change.yellowLimit = int(c.yellowLimit, `${cp}.yellowLimit`, 2, 10);
        if (c.redBan !== undefined) {
          if (!Array.isArray(c.redBan) || c.redBan.length !== 2) fail(`${cp}.redBan`);
          change.redBan = [int(c.redBan[0], `${cp}.redBan[0]`, 1, 6), int(c.redBan[1], `${cp}.redBan[1]`, 1, 6)];
        }
        if (c.carryRed !== undefined) {
          if (typeof c.carryRed !== 'boolean') fail(`${cp}.carryRed`);
          change.carryRed = c.carryRed;
        }
        if (c.subs !== undefined) change.subs = int(c.subs, `${cp}.subs`, 3, 5);
        if (c.bench !== undefined) change.bench = int(c.bench, `${cp}.bench`, 7, 12);
        return change;
      });
      // Değişiklikler sezon sırasıyla okunur.
      for (let c = 1; c < league.changes.length; c++) if (league.changes[c]!.from <= league.changes[c - 1]!.from) fail(`${p}.changes[${c}].from`);
    }
    if (v.teams !== undefined) league.teams = list(v.teams, `${p}.teams`, 0, 30, validateTeam);
    if (v.title !== undefined) {
      league.title = int(v.title, `${p}.title`, 2, 8);
      const half = league.clubs / 2;
      const teams = league.teams ?? [];
      // Konferanslar hazır kulüplerden kurulur: ikisi eşit ve tek sayıda olmalı (`comp/schedule.ts conferenceRounds`).
      if (![2, 4, 8].includes(league.title) || half % 2 === 0 || half < 7 || league.title > half) fail(`${p}.title`);
      if (teams.length !== league.clubs || teams.filter((t) => t.conf === 0).length !== half || teams.filter((t) => t.conf === 1).length !== half) fail(`${p}.teams`);
      if (league.promoted + league.relegated > 0 || (league.playoff ?? 0) > 0) fail(`${p}.title`);
    }
    return league;
  });
  // Kurallar her sezon için ayrı ayrı tutarlı olmalı: temel düzen ve her değişikliğin başladığı sezon denetlenir.
  const seasons = new Set<number>([0]);
  for (const league of leagues) for (const change of league.changes ?? []) seasons.add(change.from);
  for (const season of seasons) {
    const rules = leagues.map((l) => leagueSeasonRules(l, season));
    for (let i = 0; i < leagues.length; i++) {
      const p = `${path}.leagues[${i}]`;
      const r = rules[i]!;
      const below = rules[i + 1];
      // Komşu kademelerde düşen ve çıkan sayısı eşleşmeli; en alt kademeden düşme, en üstten çıkma olmaz.
      if (i === 0 && r.promoted !== 0) fail(`${p}.promoted`);
      if (below ? r.relegated !== below.promoted : r.relegated !== 0) fail(`${p}.relegated`);
      if (r.promoted + r.relegated >= leagues[i]!.clubs) fail(`${p}.relegated`);
      // Play-off dört kulüple oynanır: son yükselme yeri onundur; play-off sıraları düşme hattıyla çakışamaz.
      if (r.playoff !== 0 && r.playoff !== 4) fail(`${p}.playoff`);
      if (r.playoff > 0 && (r.promoted < 1 || r.promoted - 1 + r.playoff + r.relegated > leagues[i]!.clubs)) fail(`${p}.playoff`);
      // Düşme play-off'u: düşen yer ve alt lig olmalı; alt ligin yükselme play-off'uyla ya da ligin kendi play-off'uyla birlikte olmaz.
      if (r.relPlayoff > 0 && (!below || r.relegated < 1 || below.playoff > 0 || r.playoff > 0)) fail(`${p}.relPlayoff`);
    }
  }
  const clubCount = leagues.reduce((n, l) => n + l.clubs, 0);
  const nation: PackNation = {
    code: str(raw.code, `${path}.code`, 3),
    name: str(raw.name, `${path}.name`),
    firstNames: list(raw.firstNames, `${path}.firstNames`, 20, 2000, (v, p) => str(v, p, 24)),
    lastNames: list(raw.lastNames, `${path}.lastNames`, 20, 2000, (v, p) => str(v, p, 24)),
    blockedNames: list(raw.blockedNames, `${path}.blockedNames`, 0, 2000, (v, p) => str(v, p)),
    cities: list(raw.cities, `${path}.cities`, leagues.length > 0 ? 4 : 0, 500, (v, p): PackCity => {
      if (!isRecord(v)) fail(p);
      return { name: str(v.name, `${p}.name`, 24), pop: num(v.pop, `${p}.pop`, 1, 100000) };
    }),
    clubPatterns: list(raw.clubPatterns, `${path}.clubPatterns`, leagues.length > 0 ? 1 : 0, 50, (v, p) => {
      const pattern = str(v, p);
      if (!pattern.includes('{city}')) fail(p);
      return pattern;
    }),
    clubWords: list(raw.clubWords, `${path}.clubWords`, 0, 500, (v, p) => str(v, p, 20)),
    blockedClubs: list(raw.blockedClubs, `${path}.blockedClubs`, 0, 2000, (v, p) => str(v, p)),
    colors: list(raw.colors, `${path}.colors`, leagues.length > 0 ? 2 : 0, 200, (v, p): [string, string] => {
      if (!Array.isArray(v) || v.length !== 2) fail(p);
      return [color(v[0], `${p}[0]`), color(v[1], `${p}[1]`)];
    }),
    leagues,
    wealth: num(raw.wealth, `${path}.wealth`, 0.05, 20),
    foreignLimit: raw.foreignLimit === undefined ? 0 : int(raw.foreignLimit, `${path}.foreignLimit`, 0, 40),
  };
  if (raw.coefRank !== undefined) nation.coefRank = int(raw.coefRank, `${path}.coefRank`, 1, 99);
  if (raw.prev !== undefined) nation.prev = validatePrev(raw.prev, `${path}.prev`);
  if (raw.outside !== undefined) {
    if (raw.outside !== true || (leagues.length === 0 && raw.light === undefined) || nation.coefRank !== undefined) fail(`${path}.outside`);
    nation.outside = true;
  }
  if (raw.noSuper !== undefined) {
    if (raw.noSuper !== true) fail(`${path}.noSuper`);
    nation.noSuper = true;
  }
  // --- ligler başlangıç ---
  if (raw.light !== undefined) {
    const v = raw.light;
    // Hafif kayıt yalnızca ligi olmayan ülkede anlamlıdır: Avrupa'da kıta sırası verilmiş, dışında `outside` işaretli.
    if (!isRecord(v) || leagues.length > 0 || (nation.coefRank === undefined && !nation.outside)) fail(`${path}.light`);
    const light: PackLight = {
      name: str(v.name, `${path}.light.name`),
      short: str(v.short, `${path}.light.short`, 8),
      teams: list(v.teams, `${path}.light.teams`, LIGHT_TEAMS_MIN, LIGHT_TEAMS_MAX, (t, p): PackLightTeam => {
        if (!isRecord(t) || !Array.isArray(t.colors) || t.colors.length !== 2) fail(p);
        const team: PackLightTeam = {
          name: str(t.name, `${p}.name`, 28), short: str(t.short, `${p}.short`, 12), city: str(t.city, `${p}.city`, 24),
          colors: [color(t.colors[0], `${p}.colors[0]`), color(t.colors[1], `${p}.colors[1]`)],
          rep: int(t.rep, `${p}.rep`, 1, 10000),
        };
        if (t.players !== undefined) team.players = list(t.players, `${p}.players`, 0, PACK_SQUAD_MAX, validatePlayer);
        if (t.debt !== undefined) team.debt = validateDebt(t.debt, `${p}.debt`);
        if (t.squad !== undefined) team.squad = validateSquadSource(t.squad, `${p}.squad`);
        return team;
      }),
      src: str(v.src, `${path}.light.src`, 40),
      date: str(v.date, `${path}.light.date`, 10),
    };
    if (!DATE.test(light.date)) fail(`${path}.light.date`);
    unique(light.teams.map((t) => t.name), `${path}.light.teams`);
    if (light.teams.some((t) => nation.blockedClubs.includes(t.name))) fail(`${path}.light.teams`);
    nation.light = light;
  }
  // --- ligler son ---
  unique(nation.firstNames, `${path}.firstNames`);
  unique(nation.lastNames, `${path}.lastNames`);
  unique(nation.cities.map((c) => c.name), `${path}.cities`);
  unique(nation.clubWords, `${path}.clubWords`);
  // Hazır kulüp adları ülke içinde tekil olmalı ve engel listesindeki (gerçek) adlarla birebir aynı olamaz.
  const teamNames = leagues.flatMap((l) => (l.teams ?? []).map((t) => t.name));
  unique(teamNames, `${path}.leagues.teams`);
  if (teamNames.some((name) => nation.blockedClubs.includes(name))) fail(`${path}.leagues.teams`);
  // Yeterince farklı kulüp adı üretilebilmeli.
  if (clubCount > 0 && nation.clubPatterns.some((p) => p.includes('{word}')) && nation.clubWords.length < clubCount) {
    fail(`${path}.clubWords`);
  }
  return nation;
}

/** Bilinmeyen bir değeri veri paketi olarak doğrular; geçersizse `pack.invalid` hatası fırlatır. */
export function validatePack(raw: unknown): DataPack {
  if (!isRecord(raw) || raw.format !== PACK_FORMAT) fail('format');
  const version = int(raw.version, 'version', 1, PACK_VERSION);
  const nations = list(raw.nations, 'nations', 1, 300, validateNation);
  unique(nations.map((n) => n.code), 'nations');
  if (!nations.some((n) => n.leagues.length > 0)) fail('nations');
  // Ligi olan ülkeler başta durur (milli turnuvaya yalnızca onlar katılır); ligsizler yalnızca uyruktur. Avrupa dışı ülke bu sayıya girmez.
  const seated = (n: PackNation) => n.leagues.length > 0 && !n.outside;
  for (let i = 1; i < nations.length; i++) {
    if (seated(nations[i]!) && !seated(nations[i - 1]!)) fail(`nations[${i}]`);
  }
  // Hazır oyuncu adları hiçbir ülkenin engel listesindeki (gerçek) ad-soyadla birebir aynı olamaz.
  const blocked = new Set<string>();
  const codes = new Set<string>(nations.map((n) => n.code));
  for (const nation of nations) for (const name of nation.blockedNames) blocked.add(name);
  const squads = packSquadTeams(nations);
  for (const { nation, name, players } of squads) {
    if (players.some((p) => blocked.has(`${p.first} ${p.last}`))) fail(`nations.${nation.code}.teams.${name}`);
    // Uyruk kodu paketteki bir ülkeyi göstermeli: bilinmeyen kod sessizce başka ülkeye çevrilmez.
    if (players.some((p) => (p.nat !== undefined && !codes.has(p.nat)) || (p.nat2 !== undefined && !codes.has(p.nat2)))) {
      fail(`nations.${nation.code}.teams.${name}.nat`);
    }
  }
  const pack: DataPack = { format: PACK_FORMAT, version, id: str(raw.id, 'id', 40), name: str(raw.name, 'name'), nations };
  if (raw.dataVersion !== undefined) pack.dataVersion = str(raw.dataVersion, 'dataVersion', 24);
  if (raw.dataDate !== undefined) pack.dataDate = isoDate(raw.dataDate, 'dataDate');
  if (raw.sources !== undefined) {
    const blockedNames = blockedTokens(nations);
    pack.sources = list(raw.sources, 'sources', 0, 512, (v, p): PackSource => {
      if (!isRecord(v)) fail(p);
      if (typeof v.kind !== 'string' || !(PACK_SOURCE_KINDS as readonly string[]).includes(v.kind)) fail(`${p}.kind`);
      const id = str(v.id, `${p}.id`, 24);
      if (!KEY.test(id)) fail(`${p}.id`);
      const source: PackSource = { id, name: str(v.name, `${p}.name`, 80), kind: v.kind as PackSourceKind };
      if (v.url !== undefined) {
        source.url = str(v.url, `${p}.url`, 300);
        if (!HTTPS.test(source.url)) fail(`${p}.url`);
      }
      if (v.date !== undefined) source.date = isoDate(v.date, `${p}.date`);
      if (v.ref !== undefined) source.ref = str(v.ref, `${p}.ref`, 40);
      if (v.item !== undefined) {
        source.item = str(v.item, `${p}.item`, 24);
        if (!ITEM.test(source.item) || source.url === undefined) fail(`${p}.item`);
      }
      if (v.key !== undefined) {
        if (v.key !== 'wiki' || source.item === undefined) fail(`${p}.key`);
        source.key = 'wiki';
      }
      if (v.fp !== undefined) {
        source.fp = str(v.fp, `${p}.fp`, 64);
        if (!FINGERPRINT.test(source.fp)) fail(`${p}.fp`);
      }
      // Kaynağın hiçbir alanı (kimlik, ad, bağlantı, dış kimlik, ek) engel listesindeki gerçek kişi ya da kulüp adını
      // (büyük/küçük harf ve aksan fark etmeksiz, bağlantının alan adı ve yolu dâhil) içeremez.
      for (const key of Object.keys(v)) {
        const field = v[key];
        if (typeof field === 'string' && namesIn(blockedNames, field)) fail(`${p}.${key}`);
      }
      if (v.checked !== undefined) source.checked = isoDate(v.checked, `${p}.checked`);
      if (v.conf !== undefined) source.conf = int(v.conf, `${p}.conf`, 1, 3);
      if (v.lic !== undefined) {
        if (typeof v.lic !== 'string' || !(PACK_LICENCES as readonly string[]).includes(v.lic)) fail(`${p}.lic`);
        source.lic = v.lic as PackLicence;
      }
      // Gerçek kaynağı (bağlantısı ya da parmak izi) olmayan kayıt "doğrulandı" etiketi taşıyamaz.
      if (VERIFIED_KINDS.includes(source.kind) && source.url === undefined && source.fp === undefined) fail(`${p}.url`);
      return source;
    });
    unique(pack.sources.map((x) => x.id), 'sources');
  }
  if (raw.rates !== undefined) {
    if (!isRecord(raw.rates)) fail('rates');
    const rates: Partial<Record<PackCurrency, number>> = {};
    for (const cur of Object.keys(raw.rates)) {
      if (cur === 'EUR' || !(PACK_CURRENCIES as readonly string[]).includes(cur)) fail(`rates.${cur}`);
      rates[cur as PackCurrency] = num(raw.rates[cur], `rates.${cur}`, 0.0001, 1e6);
    }
    pack.rates = rates;
  }
  if (raw.ratesDate !== undefined) pack.ratesDate = isoDate(raw.ratesDate, 'ratesDate');
  // Her kaynak göstergesi paketin kaynak listesinde olmalı; verilen kalıcı kimlikler tekil olmalı.
  const known = new Set<string>((pack.sources ?? []).map((x) => x.id));
  const ids = new Set<string>();
  const sids = new Set<string>();
  // Bir oyuncu iki kulüpte olamaz: kulübü doğrulanmış kayıt (ad + doğum yılı + uyruk) pakette ikinci kez geçemez;
  // kiralık oyuncunun sahibi oynadığı kulüp olamaz, gelişin eski kulübü yeni kulübü olamaz.
  const placed = new Map<string, string>();
  for (const { nation, name, players, squad } of squads) {
    for (const p of players) {
      const person = `${p.nat ?? nation.code}|${p.first}|${p.last}|${p.born ?? 0}`;
      const other = placed.get(person);
      const at = `${nation.code}|${name}`;
      if (other !== undefined && other !== at) {
        const proven = [p, ...findPlayers(nations, other, person)].some((x) => x.facts?.club !== undefined && isVerifiedIn(pack, x.facts.club.src));
        if (proven) fail(`nations.${nation.code}.teams.${name}.${p.first} ${p.last}.club`);
      }
      placed.set(person, at);
      if (p.loan?.owner === name) fail(`nations.${nation.code}.teams.${name}.${p.first} ${p.last}.loan`);
      if (p.move?.from === name) fail(`nations.${nation.code}.teams.${name}.${p.first} ${p.last}.move`);
    }
    if (squad && !known.has(squad.src)) fail(`nations.${nation.code}.teams.${name}.squad`);
  }
  for (const nation of nations) {
    for (const team of [...nation.leagues.flatMap((l) => l.teams ?? []), ...(nation.light?.teams ?? [])]) {
      if (team.debt && !known.has(team.debt.src)) fail(`nations.${nation.code}.teams.${team.name}.debt`);
    }
  }
  // Ansiklopedi madde numarası bir kişiyi gösterir: aynı numara iki kayıtta geçemez (bir oyuncu iki kulüpte olamaz).
  const wikis = new Set<number>();
  // Kural ve önceki sezon kayıtlarının kaynağı listede yoksa paket reddedilmez (kaynak listesi değiştirilmiş
  // paketler açılabilmeli): kayıt kaynaksız sayılır, bkz. `isSourced`.
  for (const { nation, name, players } of squads) {
    for (const p of players) {
      const where = `nations.${nation.code}.teams.${name}.${p.first} ${p.last}`;
      if (p.id !== undefined) {
        if (ids.has(p.id)) fail(`${where}.id`);
        ids.add(p.id);
      }
      if (p.sid !== undefined) {
        if (sids.has(p.sid)) fail(`${where}.sid`);
        sids.add(p.sid);
      }
      if (p.wiki !== undefined) {
        if (wikis.has(p.wiki)) fail(`${where}.wiki`);
        wikis.add(p.wiki);
      }
      for (const f of Object.values(p.facts ?? {})) if (!known.has(f.src)) fail(`${where}.facts`);
      if (p.deal && !known.has(p.deal.src)) fail(`${where}.deal`);
      if (p.loan && !known.has(p.loan.src)) fail(`${where}.loan`);
      if (p.move && !known.has(p.move.src)) fail(`${where}.move`);
      if (p.link && !known.has(p.link.src)) fail(`${where}.link`);
      if (p.bio && !known.has(p.bio.src)) fail(`${where}.bio`);
      if (p.left && !known.has(p.left.src)) fail(`${where}.left`);
      for (const x of Object.values(p.imp ?? {})) if (x && !known.has(x.src)) fail(`${where}.imp`);
      if (p.prof?.src !== undefined && !known.has(p.prof.src)) fail(`${where}.prof`);
      for (const x of p.seasons ?? []) if (!known.has(x.src)) fail(`${where}.seasons`);
      if (p.sl !== undefined && !known.has(p.sl.slice(0, p.sl.indexOf(' ')))) fail(`${where}.sl`);
      if (p.ct !== undefined && !known.has(p.ct.slice(0, p.ct.indexOf(' ')))) fail(`${where}.ct`);
    }
  }
  return pack;
}

// ---------------------------------------------------------------------------------------------
// Veri kimliği, doğrulama durumu ve kapsam
// ---------------------------------------------------------------------------------------------

export interface PackDataInfo {
  version: string;
  date: string;
}

/**
 * Kariyer boyunca sabit kalması gereken ülke kuralları: ekonomi ölçeği, yabancı sınırı ve lig düzeni
 * (takım sayısı, çıkan/düşen, maç günü). Yerleşik paketle başlayan kariyer bunları kayda yazar; paket sonradan
 * güncellense de süren kariyer başladığı kurallarla oynanır.
 */
export interface PackRules {
  code: string;
  wealth: number;
  foreignLimit: number;
  leagues: Omit<PackLeague, 'teams'>[];
}

export function packRules(pack: DataPack): PackRules[] {
  return pack.nations.map((n) => ({
    code: n.code, wealth: n.wealth, foreignLimit: n.foreignLimit,
    leagues: n.leagues.map((l) => {
      const out: Omit<PackLeague, 'teams'> = {
        name: l.name, short: l.short, clubs: l.clubs, promoted: l.promoted, relegated: l.relegated, weekday: l.weekday, repTop: l.repTop,
        repBottom: l.repBottom,
      };
      if (l.h2h !== undefined) out.h2h = l.h2h;
      if (l.playoff !== undefined) out.playoff = l.playoff;
      if (l.relPlayoff !== undefined) out.relPlayoff = l.relPlayoff;
      if (l.tie !== undefined) out.tie = l.tie;
      if (l.title !== undefined) out.title = l.title;
      if (l.official !== undefined) out.official = { ...l.official, status: { ...l.official.status }, ...(l.official.notes ? { notes: [...l.official.notes] } : {}) };
      if (l.changes !== undefined) out.changes = l.changes.map((c) => ({ ...c }));
      return out;
    }),
  }));
}

const frozenCache = new WeakMap<DataPack, WeakMap<PackRules[], DataPack>>();

/**
 * Güncel paketin, kayıttaki kurallarla okunan hali: ülke sırası ve kurallar kayıttan, ad havuzları ve hazır
 * kulüp künyeleri güncel paketten gelir. Güncel pakette artık olmayan ülke, ilk ülkenin ad havuzunu kullanır.
 */
export function withRules(live: DataPack, rules: PackRules[]): DataPack {
  let perLive = frozenCache.get(live);
  if (!perLive) frozenCache.set(live, (perLive = new WeakMap()));
  const cached = perLive.get(rules);
  if (cached) return cached;
  const byCode = new Map(live.nations.map((n) => [n.code, n] as const));
  const nations = rules.map((r) => {
    const base = byCode.get(r.code);
    const from = base ?? live.nations[0]!;
    return {
      ...from, code: r.code, name: base ? base.name : r.code, wealth: r.wealth, foreignLimit: r.foreignLimit,
      leagues: r.leagues.map((l) => {
        const teams = base?.leagues.find((x) => x.name === l.name)?.teams;
        return teams ? { ...l, teams } : { ...l };
      }),
    };
  });
  const frozen: DataPack = { ...live, nations };
  perLive.set(rules, frozen);
  return frozen;
}

/** Paketin veri sürümü ve tarihi; verilmemişse biçim sürümü ve boş tarih. */
export function packDataInfo(pack: DataPack): PackDataInfo {
  return { version: pack.dataVersion ?? `v${pack.version}`, date: pack.dataDate ?? '' };
}

/**
 * V2'den kalan, kişi ya da kulüp adı taşıyan kaynak kimliklerinin nötr karşılıkları (V4). Yerleşik pakette yalnız nötr
 * kimlik bulunur; eski kimlik bir kayıtta (kendi paketini taşıyan eski kariyer) ya da dış bir pakette görülürse bu
 * eşlemeyle çözülür (`packSource`) ve kayıt göçünde yenisiyle değiştirilir (`renamePackSources`). Kimlik kararlıdır:
 * sıra numarası kaynağın pakete ilk girdiği sıradır, sonradan değişmez.
 */
export const PACK_SOURCE_ALIASES: Readonly<Record<string, string>> = {
  '63ad4dc227f8e4ed': 'basin-001', '1a152961bf00d624': 'basin-002', 'f216875084e8a797': 'basin-003', '8e294bc7076584f6': 'basin-004',
  '71e90d7222a9e23d': 'basin-005', '7393406a4e3e9da2': 'basin-006', '7ff4938db845749d': 'basin-007', '1542f1ddfb988bd6': 'kulup-duyuru-001',
  'd2595fa47b30a815': 'kulup-duyuru-002',
};

const aliasCache = new Map<string, string | undefined>();

/**
 * Eski kaynak kimliğinin nötr karşılığı (yoksa undefined). Eşleme anahtarı eski kimliğin SHA-256 özetinin ilk 16
 * hanesidir: eski kimlikler kişi adı taşıdığı için kendileri depoda yazılmaz; yine de eski kayıttaki kimlik çözülür.
 */
export function sourceAlias(oldId: string): string | undefined {
  if (aliasCache.has(oldId)) return aliasCache.get(oldId);
  const next = PACK_SOURCE_ALIASES[sha256Hex(oldId).slice(0, 16)];
  aliasCache.set(oldId, next);
  return next;
}

export function packSource(pack: DataPack, id: string): PackSource | null {
  const sources = pack.sources;
  if (!sources) return null;
  return sources.find((x) => x.id === id) ?? sources.find((x) => x.id === sourceAlias(id)) ?? null;
}

/**
 * Ham paket verisindeki (doğrulanmamış JSON) eski kaynak kimliklerini nötr karşılıklarıyla değiştirir: kaynak listesi ve
 * kayıtlardaki bütün `src` alanları. Paketin başka hiçbir alanına dokunmaz; değişen kimlik sayısını döndürür.
 */
export function renamePackSources(raw: unknown): number {
  let changed = 0;
  const visit = (value: unknown, inSources: boolean): void => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item, inSources);
      return;
    }
    if (typeof value !== 'object' || value === null) return;
    const rec = value as Record<string, unknown>;
    const field = inSources ? 'id' : 'src';
    const old = rec[field];
    const next = typeof old === 'string' ? sourceAlias(old) : undefined;
    if (next !== undefined) {
      rec[field] = next;
      changed++;
    }
    for (const key of Object.keys(rec)) visit(rec[key], key === 'sources');
  };
  visit(raw, false);
  return changed;
}

/**
 * Adresi paketlenmeyen (yalnızca parmak izi taşıyan ya da adresi adsız kimliğe işaret eden) kaynağın kayıt künyesi:
 * kaynak kimliği ve parmak izi (ilk 12 hane). Parmak izi yoksa null.
 */
export function packRecordRef(pack: DataPack, src: string): { id: string; fp: string } | null {
  const source = packSource(pack, src);
  if (!source || source.fp === undefined) return null;
  return { id: source.id, fp: source.fp.slice(0, 12) };
}

/**
 * Kaydın bu kulübe katıldığı gün (V4). Açık geliş kaydı (`move`) varsa odur; yoksa tam tarihli `since`. İkisi de yoksa
 * ya da `since` yalnızca yılsa gün bilinmez (`date` null). `est`: katılış yılı kariyerin başladığı yıl ama günü
 * bilinmiyor — oyuncu başlangıçta kulübünde sayılır, bu bir tahmindir ve öyle işaretlenir.
 */
export function packJoin(entry: Pick<PackSquadPlayer, 'move' | 'since'>, startYear: number): { date: string | null; est: boolean } {
  if (entry.move) return { date: entry.move.date, est: false };
  const since = entry.since;
  if (since === undefined) return { date: null, est: false };
  if (since.length === 10) return { date: since, est: false };
  return { date: null, est: Number(since.slice(0, 4)) === startYear };
}

/**
 * Bir kaydın kaynağındaki bağlantısı: kaynağın kayıt başına sayfası (`item`) ve oyuncunun kaynak kimliği varsa o
 * oyuncunun sayfası, yoksa kaynağın genel bağlantısı; kaynağın bağlantısı yoksa null.
 */
export function packRecordUrl(pack: DataPack, src: string, entry: Pick<PackSquadPlayer, 'sid' | 'wiki'> | undefined): string | null {
  const source = packSource(pack, src);
  if (!source || source.url === undefined) return null;
  const record = source.key === 'wiki' ? (entry?.wiki === undefined ? undefined : String(entry.wiki)) : entry?.sid?.slice(entry.sid.indexOf(':') + 1);
  if (source.item === undefined || record === undefined) return source.url;
  return `${source.url}${source.item}${record}`;
}

/** Kaynak doğrulanmış sayılır mı? (Bağlantısı verilmiş resmî açıklama ya da lisanslı sağlayıcı.) */
export function isVerifiedSource(pack: DataPack, id: string): boolean {
  return isVerifiedIn(pack, id);
}

/** Kaynağın doğrulama durumu; kaynak listede yoksa tahmin. */
export function sourceStatus(pack: DataPack, id: string | undefined): PackStatus {
  const source = id === undefined ? null : packSource(pack, id);
  if (!source) return 'estimate';
  if (source.kind === 'unreached') return 'unreached';
  if (source.kind === 'press') return 'press';
  return isVerifiedIn(pack, source.id) ? 'official' : 'estimate';
}

const FOLD: Record<string, string> = {
  ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u', é: 'e', è: 'e', ê: 'e', ë: 'e', á: 'a', à: 'a', ä: 'a',
  ã: 'a', å: 'a', í: 'i', ì: 'i', ï: 'i', ó: 'o', ò: 'o', ô: 'o', õ: 'o', ø: 'o', ú: 'u', ù: 'u', ñ: 'n', ß: 'ss', ć: 'c', č: 'c',
  š: 's', ž: 'z', ł: 'l', đ: 'd', ý: 'y', ř: 'r', ě: 'e', ń: 'n', ś: 's', ź: 'z', ż: 'z', ă: 'a', ș: 's', ț: 't', æ: 'ae', œ: 'oe',
};

function slug(text: string): string {
  let out = '';
  // "İ" küçültülünce birleşik nokta bırakır; önce düz "i" yapılır.
  for (const ch of text.replace(/İ/g, 'i').replace(/I/g, 'i').toLowerCase()) {
    const c = FOLD[ch] ?? ch;
    if (/^[a-z0-9]+$/.test(c)) out += c;
    else if (out.length > 0 && !out.endsWith('-')) out += '-';
  }
  return out.replace(/-+$/, '') || 'x';
}

/** Aksansız, küçük harfli, yalnızca harf ve rakamdan oluşan biçim ("Beşiktaş-JK" → "besiktasjk"). */
function foldCompact(text: string): string {
  return slug(text).replace(/-/g, '');
}

/** Kaynak alanlarında aranan engel parçaları: tam sözcük eşleşmesi ve (uzun parçalar için) metin içinde geçme. */
interface BlockedTokens {
  words: ReadonlySet<string>;
  inside: readonly string[];
}

/**
 * Paketin bütün ülkelerinin engel listelerindeki (gerçek kişi ve kulüp adları) sınama parçaları (aksansız, küçük
 * harf): her adın birleşik biçimi ve her sözcüğü. 5 harften uzun parça sözcük olarak aranır; 6 harf ve üstü parça
 * metnin içinde de aranır (kulüp adının alan adına bitişik yazıldığı durumlar için). Daha kısa parça aranmaz: kısa parçalar
 * ("inter", "nice") sıradan sözcüklerin içinde geçip yanlış eşleşme verir.
 */
function blockedTokens(nations: readonly PackNation[]): BlockedTokens {
  const words = new Set<string>();
  const inside = new Set<string>();
  const add = (token: string): void => {
    if (token.length >= 5) words.add(token);
    if (token.length >= 6) inside.add(token);
  };
  for (const nation of nations) {
    for (const name of [...nation.blockedNames, ...nation.blockedClubs]) {
      add(foldCompact(name));
      for (const part of slug(name).split('-')) add(part);
    }
  }
  return { words, inside: [...inside] };
}

/** Metin (bağlantı dâhil) engel parçalarından birini, harf ve aksan fark etmeksizin içeriyor mu? */
export function namesIn(tokens: BlockedTokens, text: string): boolean {
  for (const word of slug(text.replace(/[./:?&=_]+/g, '-')).split('-')) if (tokens.words.has(word)) return true;
  const folded = foldCompact(text);
  for (const token of tokens.inside) if (folded.includes(token)) return true;
  return false;
}

/** Paketin engel listelerine göre, metin gerçek kişi ya da kulüp adı içeriyor mu? (Kaynak alanları için sınama.) */
export function packNamesIn(pack: Pick<DataPack, 'nations'>, text: string): boolean {
  return namesIn(blockedTokens(pack.nations), text);
}

const keyCache = new WeakMap<DataPack, Map<PackSquadPlayer, string>>();
const viewBase = new WeakMap<DataPack, DataPack>();

/**
 * Paket görünümü: aynı kayıt nesneleriyle, bazı ülkeleri kısaltılmış (ör. arka plan ülkesinin yalnız üst ligi) bir
 * paket. Kalıcı kimlikler (`packKeys`) ve başlangıç kadroları (`worldRoster`) her zaman tam paketten hesaplanır:
 * kayıtlı oyuncu hangi ülkeler yüklenirse yüklensin aynı kimliği ve aynı başlangıç kulübünü taşır.
 */
export function packView(base: DataPack, nations: PackNation[]): DataPack {
  const view: DataPack = { ...base, nations };
  viewBase.set(view, packBase(base));
  return view;
}

/** Görünümün tam paketi (görünüm değilse paketin kendisi). */
export function packBase(pack: DataPack): DataPack {
  return viewBase.get(pack) ?? pack;
}

/**
 * Paketteki her hazır oyuncunun kalıcı kimliği. Pakette `id` verilmişse odur; verilmemişse uyruk, ad-soyad ve
 * doğum yılından türetilir (kulüp kimliğe girmez: oyuncu sonraki veri sürümünde kulüp değiştirse de aynı kalır).
 * Aynı adlı, aynı yıl doğmuş iki oyuncu birleştirilmez: türetilen kimlik çakışırsa çakışanlar kişisel alanlarına
 * (hat, mevki, boy, ayak, doğum günü) göre sıralanır ve ikinciden itibaren "~2", "~3" eklenir. Sıra paketteki
 * yerlerine (kulübe, kadro sırasına) bağlı değildir; bütün kişisel alanları da aynı olan kayıtlar için paket
 * sırası son çaredir — böyle kayıtlara pakette açık `id` verilmelidir.
 */
export function packKeys(view: DataPack): Map<PackSquadPlayer, string> {
  const pack = packBase(view);
  const cached = keyCache.get(pack);
  if (cached) return cached;
  const keys = new Map<PackSquadPlayer, string>();
  const taken = new Set<string>();
  // Hafif kıta kulüplerinin oyuncuları (V3) ikinci turda adlanır: ligdeki oyuncuların kimlikleri onlardan etkilenmez.
  const teams = packSquadTeams(pack.nations);
  const each = (visit: (nation: PackNation, p: PackSquadPlayer) => void, light = false) => {
    for (const team of teams) if (team.light === light) for (const p of team.players) visit(team.nation, p);
  };
  for (const light of [false, true]) {
    each((_, p) => {
      if (p.id !== undefined) {
        keys.set(p, p.id);
        taken.add(p.id);
      }
    }, light);
  }
  for (const light of [false, true]) {
    const groups = new Map<string, { p: PackSquadPlayer; rank: string; order: number }[]>();
    let order = 0;
    each((nation, p) => {
      if (p.id !== undefined) return;
      const base = `${(p.nat ?? nation.code).toLowerCase()}:${slug(p.first)}-${slug(p.last)}:${p.born ?? 0}`;
      const rank = `${p.pos}|${p.p ?? ''}|${String(p.h ?? 0).padStart(3, '0')}|${p.foot ?? ''}|${p.bd ?? ''}|${(p.alt ?? []).join(',')}`;
      const group = groups.get(base);
      const item = { p, rank, order: order++ };
      if (group) group.push(item);
      else groups.set(base, [item]);
    }, light);
    // Tabanlar sıralı işlenir: bir tabanın eki başka bir tabanla çakışsa bile sonuç paket sırasından bağımsız kalır.
    const bases = [...groups.keys()].sort();
    for (const base of bases) {
      const group = groups.get(base)!;
      group.sort((a, b) => (a.rank < b.rank ? -1 : a.rank > b.rank ? 1 : a.order - b.order));
      for (const item of group) {
        let key = base;
        for (let n = 2; taken.has(key); n++) key = `${base}~${n}`;
        keys.set(item.p, key);
        taken.add(key);
      }
    }
  }
  keyCache.set(pack, keys);
  return keys;
}

export interface PackCoverage {
  version: string;
  date: string;
  sources: number;
  /** Hazır (adlı) oyuncu sayısı. */
  players: number;
  /** Pakette açık kimliği olanlar (kalanların kimliği türetilir). */
  withId: number;
  /** Alan bazında doğrulanmış kayıt sayısı (`PACK_FACTS` sırasıyla). */
  verified: number[];
  /** Kaynak gösterilmiş ama doğrulanmış sayılmayan (basın, tahmin) kayıt sayısı, aynı sırayla. */
  sourced: number[];
  /** Açıklanan sözleşmesi olan oyuncular: doğrulanmış ve doğrulanmamış. */
  deals: number;
  dealsUnverified: number;
  /** Doğrulanmış alanların, tüm oyuncu × alan hücrelerine oranı (%). */
  verifiedPct: number;
  /** Ansiklopedi maddesine bağlı (madde numarası olan) oyuncular; gücü tahmin işaretli (`est`) oyuncular. */
  withWiki: number;
  estimated: number;
  /** Hafif kıta kulüplerindeki adlı oyuncular (`players` bunları da sayar). */
  light: number;
}

/** Paketin veri kapsamı: hangi alanın kaç oyuncuda doğrulandığı. Teslim raporu ve paket ekranı bunu gösterir. */
export function packCoverage(pack: DataPack): PackCoverage {
  const info = packDataInfo(pack);
  const verified = PACK_FACTS.map(() => 0);
  const sourced = PACK_FACTS.map(() => 0);
  let players = 0;
  let withId = 0;
  let deals = 0;
  let dealsUnverified = 0;
  let withWiki = 0;
  let estimated = 0;
  let light = 0;
  for (const team of packSquadTeams(pack.nations)) {
    for (const p of team.players) {
      players++;
      if (team.light) light++;
      if (p.id !== undefined) withId++;
      if (p.wiki !== undefined) withWiki++;
      if (p.est !== undefined) estimated++;
      PACK_FACTS.forEach((field, index) => {
        const f = p.facts?.[field];
        if (!f) {
          if (p.press?.includes(field)) sourced[index]!++;
          return;
        }
        if (isVerifiedSource(pack, f.src)) verified[index]!++;
        else sourced[index]!++;
      });
      if (p.deal) {
        if (isVerifiedSource(pack, p.deal.src)) deals++;
        else dealsUnverified++;
      }
    }
  }
  const cells = players * PACK_FACTS.length;
  const hit = verified.reduce((a, b) => a + b, 0);
  return {
    version: info.version, date: info.date, sources: pack.sources?.length ?? 0, players, withId, verified, sourced, deals,
    dealsUnverified, verifiedPct: cells > 0 ? Math.round((hit / cells) * 1000) / 10 : 0, withWiki, estimated, light,
  };
}

export interface PackStats {
  nations: number;
  /** Ligi olan (oynanabilir) ülke sayısı. */
  playable: number;
  leagues: number;
  clubs: number;
}

/** Paketi doğrular ve özetini verir (editörün "kaydet" denetimi). */
export function packStats(raw: unknown): PackStats {
  const pack = validatePack(raw);
  let leagues = 0;
  let clubs = 0;
  let playable = 0;
  for (const nation of pack.nations) {
    if (nation.leagues.length > 0) playable++;
    leagues += nation.leagues.length;
    for (const league of nation.leagues) clubs += league.clubs;
  }
  return { nations: pack.nations.length, playable, leagues, clubs };
}
