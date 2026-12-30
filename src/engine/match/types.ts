/**
 * Maç durumunun tipleri. Durum düz veridir: maç yarıda kaydedilip yüklenebilir ve kaldığı yerden
 * aynı sonuca varır. Türetilmiş değerler (bölge güç haritası) durumda tutulmaz, bkz. prepare.ts.
 */

import type { ClubId, PlayerId, Tactic } from '../model/state';

/** Olay türleri. Sayılar kayıt formatının parçasıdır. */
export const EV = {
  kickoff: 0,
  goal: 1,
  shotSaved: 2,
  shotOff: 3,
  shotBlocked: 4,
  post: 5,
  corner: 6,
  foul: 7,
  yellow: 8,
  red: 9,
  secondYellow: 10,
  penalty: 11,
  penaltyMissed: 12,
  offside: 13,
  injury: 14,
  sub: 15,
  halfTime: 16,
  fullTime: 17,
  attack: 18,
  tackle: 19,
  freeKick: 20,
  secondHalf: 21,
  tactic: 22,
  ownGoal: 23,
  /** Tehlikeli giriş: top ceza sahasına ya da savunmanın arkasına ulaştı (`x` = ENTRY türü, p koşan, q pası veren). */
  entry: 24,
  /** YZ menajerin maç içi hamlesi (`x` = COACH türü; p ilgili oyuncu). */
  coach: 25,
  /** Normal süre bitti, uzatmaya gidiliyor (90. dakika). */
  normalEnd: 26,
  /** Uzatmanın ilk yarısı başladı / bitti, ikinci yarısı başladı. */
  extraStart: 27,
  extraHalf: 28,
  extraSecond: 29,
  /** Kademe: savunmanın arkasına atılan ara pasını kademeye giren savunmacı kesti (taraf savunan; p kesen, q koşan). */
  cover: 30,
  /** Kaleci çıkışı: kaleci ceza sahasına gelen yüksek topu havada aldı (taraf savunan; p kaleci, q topu gönderen). */
  claim: 31,
  /** Video hakem kararı (`x` = `VAR` türü, bkz. match/var.ts; taraf hücum eden; p ofsaytta kalan ya da faul yapılan, q faul yapan). */
  var: 32,
} as const;

/** Tehlikeli girişin türü (olayın `x` alanında). */
export const ENTRY = { pass: 0, through: 1, dribble: 2, cross: 3 } as const;

/**
 * YZ menajerin hamlesi (olayın `x` alanında): kırmızı karttan sonra boşalan yeri kapatma (p kaydırılan ya da
 * giren oyuncu), rakibin sarı kartlı bekinin üstüne oynama (p o bek), tehlike gelen kanadı kapatma
 * (p o kanattaki savunmacı), rakibin zayıf kanadına yüklenme (maç planı; p o kanattaki rakip).
 */
export const COACH = {
  cover: 0, targetBooked: 1, guardFlank: 2, targetWeak: 3,
  /**
   * Gözleme dayanan kararlar (olayın `n` / `of` alanları kararı doğuran gözlemi taşır). Maç içi: rakibin uzun
   * toplarını görüp hattı geri çekme, uzun top beklerken kısa pas görüp hattı yeniden öne alma, kısa pas
   * beklerken uzun top görüp presi gevşetme (n uzun top, of toplam pas). Maç önü planı: rakibin son maçlarında
   * görülen kısa pasa pres, uzun topa geri hat, yoğun prese uzun top (n görülen maç, of bakılan maç; of 0 ise
   * gözlem yok, hocanın bilinen anlayışına bakılmıştır).
   */
  dropLine: 4, pushLine: 5, easePress: 6, planPress: 7, planLine: 8, planLong: 9,
  /**
   * Oyun planı kararları. `planSwitch`: skor ve dakikaya göre plan değişikliği (olayın `n` alanı yeni plan,
   * `of` dakika). `holdPress` / `holdWait`: rakibin top sakladığını pas trafiğinden okuyup önde basma ya da
   * geride bekleme (n güvenli kısa pas, of toplam pas). `planGuess`: maç önünde rakibin son maçlarında sahada
   * gösterdiği oyuna göre plan seçimi (n görülen maç, of bakılan maç).
   */
  planSwitch: 10, holdPress: 11, holdWait: 12, planGuess: 13,
  /**
   * C6: `revert`: işe yaramayan kanat kapatmayı geri alma (n açık bırakılan kanattan değişiklikten sonra yenen giriş,
   * of geçen süre, dk). `planMemo`: maç önünde aynı rakiple önceki maçtan öğrenileni uygulama (n bulgu türü `MEMO`, of güven).
   */
  revert: 14, planMemo: 15,
  /**
   * V4.1 / M1 maç içi tepkiler (bkz. match/reading.ts `pickReaction`; olayın `n` / `of` alanları tetikleyen gözlem ve
   * penceresi, dk): merkezde üstünlük kurma, oyun kurucuya basma (p o oyuncu), savunma arkasını koruma, presi kırma,
   * çift forvete dönme, skoru koruma (n fark, of dakika), hücumu öbür kanada taşıma. `undo`: işe yaramayan ya da pahalı
   * çıkan son hamlenin geri alınması (n hamleden sonra, of önce; hedef gözlemin 10 dakikadaki sıklığı).
   */
  centre: 16, pressPlaymaker: 17, protectBehind: 18, breakPress: 19, twoStrikers: 20, protectScore: 21, switchFlank: 22,
  undo: 23,
  /**
   * V4.1 / M1 maç önü: `planShape` diziliş ve varyant seçimi (n görülen maç, of bakılan maç), `planLoad` kendi ya da
   * rakibin yorgunluğu ve Avrupa yükü (n dinlenme günü), `planAir` hava topu ve duran top dengesi. `planSecond`: top
   * rakipteyken ayrı diziliş (n o dizilişin sırası, of varyantı). `watchMark` / `watchPress`: rakibe özel talimat (şema v23; p izlenen oyuncu).
   */
  planShape: 24, planLoad: 25, planAir: 26, planSecond: 27, watchMark: 28, watchPress: 29,
} as const;

/**
 * Plan ölçümleri (takım başına `MatchTeam.metric` indeksleri). `TeamStats`'tan ayrıdır: maç raporuna ve lig
 * istatistiklerine girmez, yalnızca oyun planlarının sahadaki etkisini ölçmek içindir.
 */
export const MT = {
  /** Topun ceza sahasına (dilim 5) taşınması. */
  boxEntry: 0,
  /** Ceza sahasına koşan oyuncuya oynanan top (ara pası, orta, kesme pas hedefi). */
  boxRun: 1,
  /** Merkezden tehlikeli giriş: topun ceza sahasına orta koridordan taşınması. */
  centralEntry: 2,
  /** Top kazanılan yerlerin (kendi bakışıyla dilim) toplamı ve sayısı: savunma yüksekliği = toplam / sayı. */
  winBand: 3,
  wins: 4,
  /** Rakip yarı sahada kazanılan top. */
  highWin: 5,
  /** Riskli pas (ara pası, uzun top, son iki dilime ileri pas) ve bütün pas denemeleri. */
  riskyPass: 6,
  passTry: 7,
  /** Güvenli kısa pas (yan ve geri). */
  safePass: 8,
  /** Top kazanıldıktan sonraki ilk `counterWindow` eylemde kat edilen dilim ve ölçülen top kazanma sayısı. */
  breakGain: 9,
  breakN: 10,
  /** Kendi presinin kırılma sayısı; presi kırılmışken yenen şut ve o şutların beklenen gol toplamı. */
  pressBroken: 11,
  brokenShots: 12,
  brokenXg: 13,
  /** İleride yakalanma: top kaybı anında açıkta kalan oyuncu paylarının (mevki başına 0..1) toplamı. */
  caught: 14,
  /** Kontra penceresinde ceza sahasına giriş. */
  breakBox: 15,
  /** Topun ceza sahası önüne (dilim 4, orta koridor) gelişi; geri pasla dönüp yeniden gelmek yeniden sayılır. */
  zone14: 16,
  /** Karşı pres: top kaybından sonra rakibin ilk `counterPressWindow` eyleminde geri kazanılan top. */
  regain: 17,
} as const;
export const MT_COUNT = 18;

/**
 * Pozisyonun sonucu (giriş, korner, serbest vuruş ve penaltı olaylarının `o` alanında). Motor sonucu yazana dek
 * alan yoktur: sonucu bilinmeyen pozisyon için kesin hüküm kurulmaz.
 */
export const OUTCOME = {
  /** Kaydedilmedi (olayda `o` alanı yoktur; yalnızca görünüm adları için). */
  open: 0,
  goal: 1, saved: 2, off: 3, blocked: 4,
  /** Top kaybı: `w` topu kazanan savunmacı. */
  lost: 5,
  /** Kaleci çıkıp topu aldı. */
  claimed: 6,
  /** Faulle durduruldu. */
  foul: 7,
  /** Top kornere çıktı. */
  corner: 8,
  /** Sonuç alınamadan düdük çaldı. */
  whistle: 9,
} as const;

/** Şut türleri (olayın `x` alanında taşınır). */
export const SHOT = { close: 0, long: 1, header: 2, oneOnOne: 3, freeKick: 4, penalty: 5 } as const;

/**
 * Maç olayı. Metin içermez; arayüz türden ve oyunculardan anlatım üretir.
 * `z` sahadaki mutlak bölgedir: dilim × 3 + koridor, ev sahibinin kalesinden (dilim 0) bakışla.
 */
export interface MatchEvent {
  /** Dakika (1..45, 46..90). */
  m: number;
  /** Uzatma dakikası (45+2 → m 45, a 2); normal sürede 0. */
  a: number;
  t: number;
  /** Olayın tarafı: 0 ev sahibi, 1 deplasman. */
  s: number;
  /** Birincil oyuncu (yoksa -1). */
  p: PlayerId;
  /** İkincil oyuncu: asist, faul yapılan, giren oyuncu (yoksa -1). */
  q: PlayerId;
  z: number;
  /** Türe özgü ek bilgi (şut türü, sakatlık türü…). */
  x: number;
  // --- Aşağıdaki alanlar yalnızca izlenen maçta ve motor o değeri gerçekten hesapladıysa yazılır (bkz. trace.ts).
  // Alanın yokluğu "bilinmiyor" demektir: görünüm, eksik alan için teşhis üretmez. Eski kayıtlarda hiçbiri yoktur.
  /** Pozisyonun başladığı mutlak bölge (pasın, koşunun, ortanın çıktığı yer). */
  f?: number;
  /** Topun ulaştığı mutlak bölge. */
  e?: number;
  /** Motorun bu pozisyonda hücum oyuncusuyla eşleştirdiği savunmacı (pası kesmeye, koşuyu kapatmaya, ortayı engellemeye çalışan). */
  d?: PlayerId;
  /** Koşan / ortalayan oyuncunun o andaki mevkisi (POS indeksi; bek bindirmesi buradan anlaşılır). */
  r?: number;
  /** Ceza sahasındaki hava topunun hedefi ve onu tutan savunmacı (orta, korner, serbest vuruş). */
  h?: PlayerId;
  hm?: PlayerId;
  /** Pozisyonun sonucu (OUTCOME), sonucu getiren oyuncu (şutu atan, topu kazanan, kaleci) ve sonucun dakikası. */
  o?: number;
  w?: PlayerId;
  om?: number;
  /** Sonucun uzatma dakikası (45+2'de biten pozisyonda 2); normal sürede yazılmaz. */
  oa?: number;
  /**
   * Kritik anın oyuncu konumları (binde bir mutlak [x, y], bkz. match/spots.ts): koşan / ortalayan oyuncunun ve
   * eşleşen savunmacının pozisyon başındaki konumu. Motorun o oyuncu için hesapladığı yerleşimdir (koşan için
   * hücum, savunmacı için savunma konumu); bitiş konumu topun ulaştığı bölgedir (`e`). Hesaplanmadıysa alan yoktur.
   */
  rp?: number[];
  dp?: number[];
  /** Savunan takımın savunma hattı (ofsayt çizgisi; mutlak x, binde bir) pozisyon anında. */
  l?: number;
  /** Şutun beklenen golü × 1000 (şut olaylarında ve şutla biten pozisyonlarda). */
  g?: number;
  /** Menajer kararını doğuran gözlem: `of` içinde `n` (ör. 31 pasın 9'u uzun; son 5 maçın 4'ü). */
  n?: number;
  of?: number;
  /**
   * Maç içi taktik değişikliğinin özeti (D11; yalnızca izlenen maçta `tactic` olayında): dörtlüler hâlinde
   * [TC türü, a, b, c]. Neyin değiştiğini maç sonu analizi okur; sonucu etkilemez. Eski kayıtlarda yoktur.
   */
  tc?: number[];
  /** Olay kullanıcının kendi komutu (D11; oyuncu değişikliğinde yardımcının zorunlu değişikliğinden ayırmak için). */
  u?: number;
  /** Gol kornerden geldi (yalnız `EV.goal`; şema v23). */
  ck?: number;
}

/**
 * Taktik değişikliği özetinin türleri (`MatchEvent.tc`): plan (a yeni plan, b eski plan), diziliş (a diziliş,
 * b varyant), mevki görevi (a mevki POS, b değişen alanlar: 1 rol, 2 görev, 4 oyuncu talimatı, 8 hareket; c yön:
 * −1 geri çekildi, +1 ileri gönderildi, 0 belirsiz), takım ayarı (a `TC_DIALS` sırası, b eski, c yeni değer).
 */
export const TC = { plan: 0, shape: 1, slot: 2, dial: 3 } as const;
/** Özetteki takım ayarlarının sırası (taktik alan adları). */
export const TC_DIALS = [
  'mentality', 'tempo', 'width', 'pressing', 'defLine', 'passing', 'focus', 'flank', 'guard', 'counter', 'counterPress',
  'offsideTrap', 'risk', 'outlet', 'timeWasting',
] as const;

export interface TeamStats {
  /** Topa sahip olunan süre (sn). */
  poss: number;
  shots: number;
  onTarget: number;
  xg: number;
  corners: number;
  fouls: number;
  yellows: number;
  reds: number;
  offsides: number;
  passes: number;
  passOk: number;
  tackles: number;
  saves: number;
  pens: number;
}

/** Oyuncu sayaçları (puan hesabı için). */
export const CT = {
  pass: 0, passOk: 1, key: 2, drib: 3, dribOk: 4, tackle: 5, intercept: 6, shot: 7, onTarget: 8, goal: 9,
  assist: 10, save: 11, foul: 12, fouled: 13, aerial: 14, aerialWon: 15, lost: 16, conceded: 17, scoredOn: 18,
  ownGoal: 19,
  /** Kalede durduğu sürede karşılaştığı beklenen gol (kaleci puanı yalnızca kendi dönemine bakar). */
  xgFaced: 20,
  /** Savunma arkasına koşu: ara pasının hedefi olduğu an (ofsayt dahil) ve topu arkada aldığı an (V4). */
  run: 21, runOk: 22,
  /** Ceza sahasında pas alma (ara pası ve içeri verilen pas; orta ve kendi dripliği sayılmaz). */
  boxRecv: 23,
  /** Kalecinin arkaya atılan topa çıkıp kestiği ara pası. */
  sweep: 24,
} as const;
export const CT_COUNT = 25;

export interface MatchPlayer {
  id: PlayerId;
  side: number;
  /** Maç başındaki özelliklerin kopyası (ATTR sırası). */
  attrs: number[];
  /** Mevki yatkınlıkları (POS sırası). */
  fam: number[];
  /** Günlük form çarpanı (istikrar özelliğinden, maç başında belirlenir). */
  form: number;
  morale: number;
  injuryProne: number;
  /** Sakatlıktan yeni dönmüş, maç eksiği olan oyuncunun tekrar sakatlanma çarpanı (1 = fazladan risk yok). */
  relapse: number;
  temperament: number;
  /** Sportmenlik (gizli, 1..20): düşükse hakeme itiraz ve kart riski artar. */
  sport: number;
  /** Alışkanlıkları (maç başındaki kopya). */
  habits: number[];
  /** Kondisyon 0..100; maç içinde düşer. */
  cond: number;
  /** Sahadaki yeri: 0..10 ilk 11 mevkisi, -1 yedek, -2 oyundan çıktı. */
  slot: number;
  /** Oyuna girdiği ve çıktığı an (`elapsed` cinsinden; -1 = yok). */
  onAt: number;
  offAt: number;
  /** Oyundan çıkarken oynadığı mevki (POS indeksi); sahadaysa ya da hiç oynamadıysa -1. */
  playedPos: number;
  /**
   * Mevkiye göre sahada kalınan süre (sn; indeks = POS). Maç puanı oyuncunun gerçekten oynadığı mevkilere
   * ve sürelere göre hesaplanır (bkz. match/stints.ts). `stintPos`: o an oynadığı mevki (sahada değilse -1),
   * `stintAt`: o mevkiye geçtiği an (`elapsed`).
   */
  posSec: number[];
  stintPos: number;
  stintAt: number;
  yellow: number;
  red: boolean;
  /** Maçta aldığı sakatlığın türü (-1 = yok). */
  injury: number;
  c: number[];
  /**
   * Eylem sayaçları (V4.1 / M2; `match/keeper.ts` `AX`): orta, uzak şut, ofsayt, baskı, riskli pas… Alışkanlık ve rol
   * senaryoları okur; sonucu değiştirmez. Eski kayıttaki süren maçta yoksa sayılmaz.
   */
  x?: number[];
}

export interface MatchTeam {
  club: ClubId;
  tactic: Tactic;
  /** Mevki başına oyuncu indeksi (`players` dizisine); boşsa -1. */
  xi: number[];
  subsLeft: number;
  /** Sakatlık nedeniyle boşalan ve değişiklikle doldurulabilecek mevki (-1 = yok). */
  vacant: number;
  /** YZ'nin skora göre oynattığı mentalitenin tabanı. */
  baseMentality: number;
  /** Maç planındaki yüklenilen kanat (sarı kartlı bek hedefi kalkınca buna dönülür). */
  baseFlank: number;
  /** Kulübün haftalık antrenman odağı (6 duran top, 7 taktik uyum maça küçük katkı verir). */
  drill: number;
  /** Maçı yöneten menajerin karakteri [risk, sabır, uyum] (1..5; kullanıcı ve menajersiz takımda 3). */
  coach: number[];
  /** Kendi kanatlarından yenen tehlikeli girişler [sol, merkez, sağ] (kendi bakışıyla). */
  danger: number[];
  /** YZ'nin en son tepki verdiği andaki `danger` (aynı girişlere iki kez tepki vermemek için). */
  seen: number[];
  /** Kırmızı kartla boşalıp henüz ele alınmamış mevki (-1 = yok). */
  hole: number;
  /** Oynadığı uzun top sayısı (rakip hoca sahada bunu görür; toplam pas `stats.passes`). */
  longs: number;
  /**
   * Hocanın rakibin pas oyununa dair okuması: [maç önü tahmini, şimdiki kanı, hat kayması, pres kayması].
   * Tahmin ve kanı 1 kısa, 2 karışık, 3 uzun; 0 bilinmiyor. Kaymalar bu okumaya dayanarak taktiğe eklenen
   * adımlardır (hat -1 = geri çekildi, pres +1 = artırıldı); okuma değişince geri alınabilsin diye tutulur.
   */
  read: number[];
  /** Maç önü planının gözleme dayanan kararları, üçlüler hâlinde [COACH türü, n, of, …] (başlama vuruşunda karar kaydına yazılır). */
  log: number[];
  stats: TeamStats;
  /** Plan ölçümleri (MT indeksleri). */
  metric: number[];
  /**
   * Maç içindeki plan ve yerleşim değişiklikleri, dörtlüler hâlinde [dakika, plan, diziliş, varyant]. İzlenmeyen
   * maçta da tutulur; maç raporuna geçer.
   */
  changes: number[];
  /**
   * Eksik kalınca boşalan bölgenin nasıl kapatılacağı (kullanıcının seçimi): 0 hoca karar verir (en ilerideki
   * hattan çeker), 1 hücumdan çek, 2 orta sahadan çek, 3 boş bırak.
   */
  cover: number;
  /** Bu takımın presi kırıldıysa rakibin kalan eylem sayısı (0 = pres yerinde). */
  broken: number;
  /** Son top kazanmanın dilimi (kontra ilerlemesi ölçümü sürüyorsa; -1 = ölçülmüyor) ve oyun saniyesi. */
  win: number;
  winAt: number;
  /**
   * Başlama vuruşundaki plan ve takım ayarları: [plan, zihniyet, tempo, genişlik, pres, hat, pas, yön, kanat,
   * kontra, karşı baskı, ofsayt tuzağı, risk, çıkış, diziliş, varyant]. YZ hocası maç içinde plan değiştirip
   * geri dönerken okur; maç raporunun başlangıç satırı da buradan yazılır.
   */
  base: number[];
  /**
   * Hocanın rakibin top saklamasına dair okuması: [bakılan pas, bakılan güvenli pas, kanı (0 yok, 1 top
   * saklıyor), verilen tepki (0 yok, 1 önde bastı, 2 bekledi)].
   */
  hold: number[];
  /**
   * Hocanın kulüpten kulübe taşıdığı maç içi eğilimleri (C6; `career/coachStyle.ts` `matchStyle`): [oyuncu değiştirme
   * eğilimi 1..5]. Kullanıcı ve menajersiz takımda [3]. Eski kayıtlardaki süren maçta yoksa [3] sayılır.
   */
  style?: number[];
  /**
   * Maç içi denemenin kaydı (C6; `match/reading.ts`): [son tepkinin saniyesi (-1 yok), deneme türü (0 yok, 1 kanat
   * kapatma), kanat, o andaki tehlike sayacı, eski kanat kapatma, eski genişlik, bek sırası, bekin eski görevi,
   * kanat oyuncusu sırası, eski görevi, ikinci kanat oyuncusu sırası, eski görevi, öbür kanadın o andaki tehlike
   * sayacı]. Eski kayıtlarda yoksa boş sayılır.
   */
  trial?: number[];
  /**
   * V4.1 / M1 gözlem sayaçları (`match/reading.ts` `OBS`): savunma arkasına yenen ara pası, rakibin kazandığı ilk
   * top, bizim kazandığımız ikinci top, ikinci top penceresi. Sonucu değiştirmez. Eski kayıttaki süren maçta yoksa sayılmaz.
   */
  obs?: number[];
  /** Son tepkideki ya da yargıdaki gözlem vektörü (`OB`) ve sonuna o anın oyun süresi (`elapsed`). */
  mark?: number[];
  /**
   * Süren tepki denemesi (V4.1; `REC` düzeni engine.ts içinde): tür, başlangıç, önceki pencere, hedef ve bedel
   * sayaçları, eski diziliş / varyant, eski ayarlar, değişen mevki görevleri. Tür -1 ise deneme yok.
   */
  react?: number[];
  /** Tepki sayaçları: tür başına (`REACT`) [yapıldı, kaldı, geri alındı, yarıda kaldı]. */
  reacts?: number[];
  /**
   * V4.1 / M1b: bu maçta yapılan tepkiler sırasıyla, dörtlü [tür, biçim, sonuç (`TALLY`; -1 sürüyor), dakika]. Maç sonunda
   * hocanın hafızasına (`MEMO.answer`) yazılır. Eski kayıttaki süren maçta yoksa tutulmaz.
   */
  answers?: number[];
  /**
   * Kaleci kararlarının ve yenen gol türlerinin sayaçları (V4.1 / M2; `match/keeper.ts` `GKC`). Sonucu değiştirmez;
   * eski kayıttaki süren maçta yoksa sayılmaz.
   */
  gk?: number[];
}

export interface MatchState {
  fixture: number;
  clubs: [ClubId, ClubId];
  /** Tarafsız saha (kıta kupası finali): ev sahibi avantajı uygulanmaz. Yoksa olağan maç. */
  neutral?: boolean;
  /** Maçın RNG durumu (4 × uint32). */
  rng: number[];
  /** 0 başlamadı, 1 ilk yarı, 2 devre arası, 3 ikinci yarı, 4 bitti. */
  period: number;
  /** Maç saati (sn). İkinci yarı 2700'den başlar. */
  sec: number;
  /** Oynanan gerçek süre (sn): uzatmalar dahil, devre arası sıçraması hariç. */
  elapsed: number;
  /** Bu yarının biteceği saniye; uzatma belirlenene kadar 0. */
  periodEnd: number;
  /** Bu yarıda biriken duraklama (sn); uzatma süresini belirler. */
  stop: number;
  added: [number, number];
  /**
   * Turu belirleyen kupa maçında eşleşmenin bu maçtan önceki skoru [ev, deplasman] (tek maçta [0, 0]); 90 dakika
   * sonunda toplam skor eşitse uzatma oynanır. Tur belirlemeyen maçta (lig, grup, ilk maç) ve süper kupada boş.
   */
  tieAgg: number[];
  /** Uzatmasız tur (Güney Amerika kupası, final öncesi): toplam skor eşitse maç 90 dakikada biter, penaltılar atılır. Yoksa alan yok. */
  noExtra?: true;
  /** Uzatmaya gidildiyse normal sürenin skoru [ev, deplasman]; aksi halde boş. */
  reg: number[];
  nextTick: number;
  score: [number, number];
  /** Topa sahip taraf ve topun yeri (hücum eden tarafın bakışıyla dilim 0..5, koridor 0..2). */
  side: number;
  band: number;
  lane: number;
  /** Top sahibinin mevki indeksi (0..10). */
  carrier: number;
  /** Son pası veren mevki indeksi (asist için; -1 = yok). */
  assist: number;
  /** Top ceza sahasına nasıl geldi: 0 belirsiz, 1 pas, 2 dripling, 3 kesme pas (fırsat kalitesi için). */
  via: number;
  /** Santrayı yapacak taraf (golden sonra); bekleyen santra yoksa -1. */
  restart: number;
  teams: [MatchTeam, MatchTeam];
  players: MatchPlayer[];
  events: MatchEvent[];
  /** Anlatım olayları da üretilsin mi (yalnızca izlenen maçta). Sonucu etkilemez. */
  verbose: boolean;
  /** Tarafı YZ mi yönetiyor. */
  auto: [boolean, boolean];
  /** İşlenen eylem sayısı (anlatım seyreltmesi için). */
  steps: number;
  /** Topun son el değiştirmesinden beri oynanan eylem sayısı (kontra atak ve karşı baskı penceresi için). */
  since: number;
  subsAllowed: number;
  /**
   * Taktiğine YZ'nin dokunamayacağı taraf (kullanıcının takımı; -1 = yok). Maç otomatik tamamlanırken bile o
   * tarafın planı, yerleşimi ve takım ayarları değişmez; yardımcı yalnızca oyuncu değişikliği yapar.
   */
  hands: number;
  /**
   * Kaleci kararlarının adlandırılmış RNG akışları (V4.1 / M2; `match/keeper.ts` `GK_STREAMS` sırasıyla, akış başına
   * 4 sayı). Eski kayıttaki süren maçta yoksa maçın kimliğinden türetilir.
   */
  gkRng?: number[];
  /** Hava (`WEATHER`; şema v23): iki takıma da aynı işler. Yoksa açık hava. */
  weather?: number;
  /** Video hakemin kendi RNG akışı (4 sayı; şema v23). VAR olmayan maçta boştur; eski kayıttan süren maçta yoktur (`varOn`). */
  varRng?: number[];
}

export interface ReportPlayer {
  id: PlayerId;
  name: string;
  side: number;
  /** Oynadığı mevki (POS indeksi); hiç oynamadıysa -1. */
  pos: number;
  started: boolean;
  mins: number;
  /** Maç puanı ×10; oynamadıysa 0. */
  rating: number;
  goals: number;
  assists: number;
  yellow: number;
  red: boolean;
  shots: number;
  passes: number;
  passOk: number;
  tackles: number;
  saves: number;
}

/** Penaltı atışlarında tek vuruş: taraf, atan oyuncu, kaledeki oyuncu (yoksa -1) ve sonuç. */
export interface PenKick {
  s: number;
  p: PlayerId;
  k: PlayerId;
  ok: boolean;
}

/** Penaltı atışları: sonuç [ev, deplasman] ve atış sırasıyla vuruşlar. Maçın normal skoruna eklenmez. */
export interface Shootout {
  score: [number, number];
  kicks: PenKick[];
}

export interface MatchReport {
  fixture: number;
  comp: number;
  round: number;
  day: number;
  clubs: [ClubId, ClubId];
  score: [number, number];
  stats: [TeamStats, TeamStats];
  players: ReportPlayer[];
  events: MatchEvent[];
  motm: PlayerId;
  att: number;
  /** Kupa maçı penaltılara gittiyse atışlar; gitmediyse null. Normal skor `score` içinde ayrı durur. */
  shootout: Shootout | null;
  /** Uzatma oynandıysa normal sürenin (90 dk) skoru [ev, deplasman]; aksi halde boş. `score` uzatmayı da içerir. */
  reg: number[];
  /**
   * Oyun planları, beşliler hâlinde [dakika, taraf, plan, diziliş, varyant]: dakika 0 maça çıkılan plan,
   * sonrakiler maç içindeki değişikliklerdir (plan -1 = özel).
   */
  plans: number[];
  /**
   * Kaleci hareketleri [ev, deplasman] (V4.1 M2b; `match/keeper.ts` `GK_LINE` sırasıyla 10 tam sayı). Yalnızca
   * kullanıcının maçında yazılır; eski kayıtta ve sayaçsız süren maçta alan yoktur.
   */
  keeper?: [number[], number[]];
  /**
   * Yalnızca hazırlık maçında: kullanıcının oynayan oyuncuları, beşliler hâlinde [oyuncu, maç hazırlığı önce, sonra,
   * kondisyon önce, sonra]. Resmî maçta alan yoktur.
   */
  prep?: number[];
  /** Yalnızca yönetilen milli takımın maçında: aşama, turnuva (`INTL_KIND`) ve kullanıcının tarafı. */
  intl?: { stage: number; kind: number; side: number };
}
