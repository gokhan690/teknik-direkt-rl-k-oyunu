/**
 * Oyun durumunun tipleri. Durum düz veridir (sınıf yok, Map/Set yok) ve olduğu gibi serileştirilir.
 * Kimlikler tam sayıdır: kulüp, ülke ve müsabaka kimliği dizideki indekstir; oyuncu kimliği artan sayıdır
 * (emekli olanlar diziden çıkar, bkz. world/lookup.ts).
 */

import type { Day } from '../core/gameDate';
import type { DataPack } from '../datapack/schema';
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
}

// ---------------------------------------------------------------------------------------------
// Oyuncu

/** Kadro rolü: 0 yıldız, 1 ilk 11, 2 rotasyon, 3 yedek, 4 genç. */
export type SquadRole = 0 | 1 | 2 | 3 | 4;

export interface Contract {
  /** Haftalık maaş. */
  wage: Money;
  start: Day;
  /** Sözleşmenin son günü (dahil). */
  end: Day;
  /** Vaat edilen kadro rolü. */
  role: SquadRole;
  /** Serbest kalma bedeli; yoksa null. */
  clause: Money | null;
  /** İmzada ödenen para (kayıt amaçlı; ödeme imza günü yapılır). */
  signing: Money;
  /** Maç başı ücret (ilk 11'de başladığı her maç). */
  appFee: Money;
  /** Gol başı prim. */
  goalBonus: Money;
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

/** Kiralık oyuncunun kiralama bilgisi (oyuncu kiralayan kulübün kadrosundadır, sözleşmesi sahibindedir). */
export interface Loan {
  /** Oyuncunun sahibi kulüp. */
  from: ClubId;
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

export interface PlayerSeasonLine {
  season: number;
  clubId: ClubId | null;
  apps: number;
  goals: number;
  assists: number;
  /** Ortalama puan ×10; hiç oynamadıysa 0. */
  avg: number;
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
  morale: number;
  /** Son maç puanları ×10 (en fazla 5; en yeni sonda). */
  form: number[];
  injury: Injury | null;
  /** Kalan ceza (maç). */
  susp: number;
  /** Cezaya sayılan sarı kart birikimi. */
  yellowAcc: number;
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
  stats: PlayerStats;
  history: PlayerSeasonLine[];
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
}

export interface Tactic {
  /** FORMATIONS indeksi. */
  formation: number;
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
  /** Kontra atak: top kazanınca ilk hamlelerde dikine oyun (0 kapalı, 1 açık). */
  counter: number;
  /** Karşı baskı: top kaybından hemen sonra yoğun baskı (0 kapalı, 1 açık). */
  counterPress: number;
  /** Öndeyken zaman geçirme: 1 yok, 2 biraz, 3 çok. */
  timeWasting: number;
  /** Ofsayt tuzağı (0 kapalı, 1 açık). */
  offsideTrap: number;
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
}

/** Yönetimin sezon beklentisi ve menajere güveni. */
export interface Board {
  /** Beklenen lig sırası (1 tabanlı); henüz belirlenmediyse 0. */
  target: number;
  /** Güven 0..100. */
  confidence: number;
  /** Bu sezon uyarı verildi mi (kullanıcının kulübü için). */
  warned: boolean;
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

export interface LeagueRules {
  pointsWin: number;
  pointsDraw: number;
  promoted: number;
  relegated: number;
  subs: number;
  bench: number;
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

/** Kupa türü: 0 ulusal kupa, 1 süper kupa, 2 kıta kupası (üst), 3 kıta kupası (alt). */
export type CupKind = number;

/** Eleme turunda bir eşleşme. Kura çekilene kadar fikstürde iki taraf da -1'dir. */
export interface CupTie {
  fixture: number;
  home: ClubId;
  away: ClubId;
  /** Tur atlayan kulüp; maç oynanana kadar -1. */
  winner: ClubId;
  /** Penaltı atışları [ev, deplasman]; penaltıya gitmediyse boş. */
  pens: number[];
}

export interface CupRound {
  day: Day;
  /** Bu turun fikstür kimlikleri (kura çekilmeden önce yer tutucu). */
  fixtures: number[];
  /** Kura çekildiyse eşleşmeler (fikstürlerle aynı sırada); çekilmediyse boş. */
  ties: CupTie[];
}

export interface CupGroup {
  clubs: ClubId[];
  table: TableRow[];
}

/** Kupa: isteğe bağlı grup aşaması + tek maçlı eleme turları. Her sezon yeniden kurulur. */
export interface Cup {
  id: number;
  kind: CupKind;
  /** Ulusal kupalarda ülke; kıta kupalarında -1. */
  nation: NationId;
  clubs: ClubId[];
  /** İlk eleme turunu oynamadan ikinci tura katılan kulüpler. */
  byes: ClubId[];
  groups: CupGroup[];
  /** Grup aşamasının maç haftası sayısı (grup yoksa 0). Eleme turlarının `round` değeri bundan sonra başlar. */
  groupRounds: number;
  rounds: CupRound[];
  /** Kupayı kazanan; final oynanana kadar -1. */
  winner: ClubId;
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
  /** Kariyer geçmişi: sezon sonunda (ya da sezon içinde kulüp değişince) bir satır. */
  history: CareerLine[];
  /** Son haftanın antrenman özeti: özellik puanı değişen oyuncular (kullanıcının kulübü). */
  trainLog: { id: PlayerId; d: number }[];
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
