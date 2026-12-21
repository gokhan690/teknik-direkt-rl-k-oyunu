/**
 * Rakibin pas oyununu sahada okuma. Hoca rakibin gizli talimatını göremez; yalnızca sahada olanı sayar: rakibin
 * oynadığı uzun toplar ve toplam pası. Yeterli gözlem birikince kanısını (1 kısa, 2 karışık, 3 uzun) günceller.
 * Saf fonksiyonlardır; kararın taktiğe uygulanması motordadır (`aiReadPassing`).
 */

import { BALANCE } from '../balance';

const R = BALANCE.match.read;

/** Uzun top payına göre sınıf: 1 kısa, 2 karışık, 3 uzun. */
export function passingClass(longs: number, passes: number): number {
  const share = passes > 0 ? longs / passes : 0;
  return share >= R.long ? 3 : share <= R.short ? 1 : 2;
}

/**
 * Hocanın yeni kanısı. `belief` şimdiki kanıdır (0 = henüz yok; maç önü tahmini de buradan başlar). Gözlem
 * yetmiyorsa kanı değişmez. "Uzun" kanısı için yeterince uzun top görülmeli; ondan dönmek için pay belirgin
 * düşmeli (iki tik arasında gidip gelmesin).
 */
export function readPassing(longs: number, passes: number, adapt: number, belief: number): number {
  if (adapt < R.adapt) return belief;
  const share = passes > 0 ? longs / passes : 0;
  if (longs >= R.longs[adapt - 1]! && share >= R.long) return 3;
  if (passes < R.passes[adapt - 1]!) return belief;
  if (belief === 3 && share >= R.back) return 3;
  return share <= R.short ? 1 : 2;
}

const S = BALANCE.coachStyle;

/** Henüz deneme yokken maç içi deneme kaydı (bkz. MatchTeam `trial`). */
export const EMPTY_TRIAL: readonly number[] = [-1, 0, 0, 0, 0, 0, -1, 0, -1, 0, -1, 0, 0];

/**
 * Bir tepkiden sonra yeterince beklendi mi (C6): hoca bir pozisyonda sürekli taktik değiştirmez. Bekleme süresi
 * sabrına bağlıdır; henüz tepki yoksa (`lastSec` -1) beklenmez. Kırmızı kart ve sakatlık bu beklemeye tabi değildir.
 */
export function settled(lastSec: number, nowSec: number, patience: number): boolean {
  return lastSec < 0 || nowSec - lastSec >= S.settle[Math.max(1, Math.min(5, patience)) - 1]!;
}

/**
 * Kanat kapatma denemesinin yargısı: 0 sürüyor (henüz yeterince beklenmedi), 1 kapandı (deneme bitti), −1 işe
 * yaramadı (geri alınır). `guarded`: değişiklikten sonra kapatılan kanattan, `other`: öbür kanattan yenen tehlikeli
 * giriş. Hoca önce sabrı kadar bekler. Kapatmanın bedeli öbür kanattadır: oradan en az `revertDanger` giriş gelmiş ve
 * kapatılan kanattan gelenden fazlaysa hamle işe yaramamıştır, geri dönülür. `judgeAfter` saniye içinde böyle bir şey
 * olmadıysa deneme kapanır (hamle kalır).
 */
export function judgeGuard(sinceSec: number, nowSec: number, guarded: number, other: number, patience: number): number {
  if (!settled(sinceSec, nowSec, patience)) return 0;
  if (other >= S.revertDanger && other > guarded) return -1;
  return nowSec - sinceSec >= S.judgeAfter ? 1 : 0;
}

// ---------------------------------------------------------------------------------------------
// V4.1 / M1: maç içi gözlem, tepki seçimi ve hamlenin yargısı

const AI = BALANCE.coachAi;

/**
 * Motorun takım başına tuttuğu yeni gözlem sayaçları (`MatchTeam.obs`; hepsi sahada görülendir, sonucu değiştirmez):
 * - `behind`: rakibin bu takımın savunma arkasına koşan oyuncuya attığı ara pası (ofsayt ve kesilen dahil),
 * - `lobs`: rakibin uzun topunda ilk topu (havayı) rakibin kazanması,
 * - `seconds`: o uzun toplardan hemen sonra (`second.window` eylem içinde) topu bu takımın kazanması (ikinci top),
 * - `lobAt`: bu takımın en son ilk topu kazandığı eylemin sırası + 1 (0 yok; ikinci topun sahibini bulmak için),
 * - `midPass` (M1b): rakibin merkez orta sahacılarının (ön libero, merkez, 10 numara) attığı pas (oyun kurucuya baskının hedefi).
 */
export const OBS = {
  behind: 0, lobs: 1, seconds: 2, lobAt: 3, midPass: 4,
  /**
   * M3b: rakibin bu takımın sol / sağ kanadından denediği orta (sahada görülen kanat hücumu; kendi bakışıyla), rakibin
   * bu takıma yarattığı büyük pozisyon (şut kalitesi `coachAi.bigXg` ve üstü: pas sayısı değil, pozisyonun kendisi),
   * orta bölgede orta koridordaki eylem sayısı (bu takımın / rakibin).
   */
  crossL: 5, crossR: 6, chance: 7, centreOwn: 8, centreOpp: 9,
} as const;
export const OBS_COUNT = 10;

/**
 * Hocanın maç içinde okuduğu gözlem vektörü (`AiView.now` / `mark` indeksleri). Hepsi sahada olan sayımlardır;
 * rakibin talimatı, planı ya da gizli değeri değildir. Kanatlar hocanın kendi bakışıyladır (0 sol, 2 sağ).
 */
export const OB = {
  /** Rakibin bize sol / merkez / sağ koridordan tehlikeli girişi. */
  dangerL: 0, dangerC: 1, dangerR: 2,
  /** Bizim sol / merkez / sağ koridordan tehlikeli girişimiz. */
  createdL: 3, createdC: 4, createdR: 5,
  /** Rakibin topu ceza sahamızın önüne (orta koridor) getirmesi. */
  zone14: 6,
  /** Savunmamızın arkasına koşan oyuncuya atılan ara pası. */
  behind: 7,
  /** Kendi yarı alanımızda kaybettiğimiz top (rakibin yüksek top kazanması: pres altında kayıp). */
  pressed: 8,
  /** Kendi presimizin kırılması. */
  broken: 9,
  /** Rakibin uzun topunda ilk topu onların kazanması ve ardından ikinci topu bizim kazanmamız. */
  lobs: 10, seconds: 11,
  /** Bizim ceza sahasına girişimiz (motor ölçümü). */
  boxEntry: 12,
  /** Rakibin merkez orta sahacılarının attığı pas (M1b). */
  midPass: 13,
  /** M3b: rakibin sol / sağ kanadımızdan denediği orta (kendi bakışıyla; yalnız başarılı olanlar değil). */
  crossL: 14, crossR: 15,
  /** M3b: rakibin bize yarattığı büyük pozisyon (şut kalitesi `coachAi.bigXg` ve üstü). */
  chance: 16,
  /** M3b: orta bölgede orta koridordaki eylem sayısı: bizim / rakibin. */
  centreOwn: 17, centreOpp: 18,
  /** M3b: kendi presimizin rakip yarı sahada kazandırdığı top. */
  highWin: 19,
} as const;
export const OB_COUNT = 20;

/** Maç içi tepki türleri (`MatchTeam.reacts` sırası; olay türü `REACT_COACH`). */
export const REACT = { guard: 0, centre: 1, playmaker: 2, behind: 3, press: 4, strikers: 5, protect: 6, flank: 7 } as const;
export const REACT_COUNT = 8;
export const REACT_KEYS: readonly string[] = ['guard', 'centre', 'playmaker', 'behind', 'press', 'strikers', 'protect', 'flank'];
/** Tepki sayaçlarının sırası (tür başına): yapıldı, beklemeden sonra kaldı, geri alındı, yarıda kaldı (skor, kırmızı kart, plan). */
export const TALLY = { fired: 0, kept: 1, undone: 2, cut: 3 } as const;

/** Tepkinin hedefi: gözlem sayacı azalmalı mı (−1) artmalı mı (+1). */
export const REACT_DIR: readonly number[] = [-1, -1, -1, -1, -1, 1, -1, 1];

/** Tepki seçimi için hocanın gördükleri (motor `aiView` kurar; rakibin taktik nesnesine bakılmaz). */
export interface AiView {
  now: readonly number[];
  mark: readonly number[];
  /** İşaretten (son tepki ya da yargı) bu yana oynanan süre (sn). */
  window: number;
  minute: number;
  /** Skor farkı (çift maçlı eşleşmede toplam skor; kendi bakışıyla). */
  lead: number;
  /** Sahadaki oyuncu sayısı (kendi). */
  men: number;
  /** [risk, sabır, uyum] 1..5. */
  coach: readonly number[];
  /** Hocanın anlayışı: [değişiklik eğilimi 1..5, hat 1..3, pres 1..3, pas 1..3] (eski maçta yoksa ortalar). */
  style: readonly number[];
  /** Kendi yüklenilen kanadımız (0 yok, 1 sol, 2 sağ). */
  flank: number;
  /** Kendi yerleşimimiz: forvet sayısı, çift forvet / savunma / merkez hedefi var mı. */
  strikers: number;
  canTwo: boolean;
  canDefend: boolean;
  canCentre: boolean;
  /** Rakibin en çok pas yapan merkez oyuncusunun pas payı (binde) ve pas sayısı (yoksa 0). */
  pmShare: number;
  pmPasses: number;
  /** M3b: kendi baskı ayarımız (1..3) ve sahadaki merkez orta saha sayısı: bizim / rakibin (ilan edilen yerleşimden görülür). */
  pressing?: number;
  midOwn?: number;
  midOpp?: number;
  /** M3b: kendi kanat kapatma ayarımız (0 yok, 1 sol, 2 sağ). */
  guard?: number;
  /** Maçta geri alınmış tepki türleri (bit maskesi): aynı hamle aynı maçta yeniden denenmez. */
  undone: number;
  /** Bu maçta yapılmış tepki türleri (bit maskesi; skor tepkileri bir kez yapılır). */
  done: number;
}

/** Seçilen tepki: tür, biçim (hocanın anlayışına göre aynı gözleme verilen farklı cevap) ve (varsa) kanat. */
export interface ReactPick {
  kind: number;
  flavour: number;
  lane: number;
  /** Tetikleyen gözlem: sayı ve pencerede geçen dakika (karar kaydı). */
  n: number;
  of: number;
}

const fresh = (v: AiView, k: number): number => v.now[k]! - v.mark[k]!;
const need = (list: readonly number[], adapt: number): number => list[Math.max(1, Math.min(5, adapt)) - 1]!;

/**
 * Hocanın maç içi tepki kararı (saf). Önce skor tepkileri (öndeyken skoru koruma, gerideyken çift forvet), sonra
 * gözleme dayanan tepkiler: her gözlemin taze sayısı uyumuna göre eşiğine bölünür, en çok aşan seçilir. Aynı gözleme
 * hocanın anlayışı farklı cevap verdirir:
 * - merkezden gelen tehlike / ceza sahası önüne gelen top: gözü kara ve presçi hoca oyun kurucuya basar (bulduysa),
 *   öbürü merkezi kalabalıklaştırır;
 * - oyun kurucunun pas payı: presçi hoca ona basar, temkinli hoca merkezi kapatır;
 * - savunma arkasına koşu: hattı yüksek hoca hattı korur ama bekleri ve ön liberoyu geride tutar (biçim 1), öbürü
 *   hattı geri çeker (biçim 0);
 * - pres altında top kaybı: pas anlayışı uzun ya da karışık olan hoca uzun topla ve hedef forvetle aşar (biçim 0),
 *   kısa pasçı hoca tempoyu düşürüp güvenli pasla sakinleşir (biçim 1);
 * - ikinci topları kaybetmek: merkezi sıklaştırır (merkez tepkisi, biçim 2);
 * - bir kanattan girişlerimiz çıkıyor öbüründen çıkmıyor: hücumu çalışan kanada yükler; gözü kara hoca tehlike
 *   yediği kanada yüklenerek rakibin kanat oyuncusunu geri iter (biçim 1).
 * Uyumu `reactAdapt` altındaki hoca tepki vermez. Geri alınmış tür aynı maçta yeniden denenmez.
 */
export function pickReaction(v: AiView): ReactPick | null {
  const [risk, , adapt] = v.coach as [number, number, number];
  const line = v.style[1] ?? 2;
  const press = v.style[2] ?? 2;
  const pass = v.style[3] ?? 2;
  const minutes = Math.max(1, Math.round(v.window / 60));
  const open = (kind: number): boolean => (v.undone & (1 << kind)) === 0;
  // Skor tepkileri: bir kez (geri alınmadıysa), eksik kalınca çift forvete dönülmez.
  if (v.lead > 0 && v.minute >= need(AI.protectFrom, risk) && v.canDefend && open(REACT.protect) && (v.done & (1 << REACT.protect)) === 0) {
    return { kind: REACT.protect, flavour: 0, lane: -1, n: fresh(v, OB.dangerL) + fresh(v, OB.dangerC) + fresh(v, OB.dangerR), of: minutes };
  }
  if (v.lead < 0 && v.men >= 11 && v.minute >= need(AI.twoFrom, risk) && v.strikers < 2 && v.canTwo && open(REACT.strikers) &&
      (v.done & (1 << REACT.strikers)) === 0) {
    return { kind: REACT.strikers, flavour: 0, lane: -1, n: fresh(v, OB.boxEntry), of: minutes };
  }
  if (v.window < AI.minWindow) return null;
  let best: ReactPick | null = null;
  // Eşiğe eşit sayım da tepki doğurur; eşit oranlarda önce bakılan tür seçilir.
  let bestRatio = 1 - 1e-9;
  // Hoca sıklığa bakar: pencere `refWindow`dan uzunsa eşik orantılı büyür (oran eşiği değil, pay payda büyür).
  const scale = Math.max(1, v.window / AI.refWindow);
  const consider = (kind: number, flavour: number, lane: number, count: number, threshold: number, rate = true): void => {
    if (!open(kind) || threshold <= 0) return;
    const ratio = count / (rate ? threshold * scale : threshold);
    if (ratio > bestRatio) {
      bestRatio = ratio;
      best = { kind, flavour, lane, n: count, of: minutes };
    }
  };
  // Merkez: merkezden tehlikeli giriş ve ceza sahası önüne gelen top.
  const middle = fresh(v, OB.dangerC) * 2 + fresh(v, OB.zone14);
  const playmaker = v.pmShare >= AI.pmShare && v.pmPasses >= AI.pmPasses;
  const presser = risk >= 3 && press >= 2;
  if (presser && playmaker) consider(REACT.playmaker, 0, -1, middle, need(AI.centreNeed, adapt));
  else consider(REACT.centre, 0, -1, middle, need(AI.centreNeed, adapt));
  // Oyun kurucunun pas payı (binde): payın eşiği aşan kısmı.
  if (playmaker) {
    const over = Math.round((v.pmShare - AI.pmShare) / 10) + 1;
    consider(presser ? REACT.playmaker : REACT.centre, presser ? 0 : 1, -1, over, need(AI.pmNeed, adapt), false);
  }
  // M3b — merkez üstünlüğü: rakip orta bölgede orta koridorda bizden çok oynuyor (top üstünlüğü); orta sahada sayıca da
  // geriysek hoca daha erken tepki verir, sayıca geri değilsek daha geç. Presçi hoca oyun kurucuya basar, öbürü merkezi sıklaştırır.
  const edge = fresh(v, OB.centreOpp) - fresh(v, OB.centreOwn);
  if (edge > 0) {
    const outnumbered = (v.midOpp ?? 0) > (v.midOwn ?? 0);
    const need2 = need(AI.edgeNeed, adapt) * (outnumbered ? AI.edgeNum[0]! : AI.edgeNum[1]!);
    if (presser && playmaker) consider(REACT.playmaker, 1, -1, edge, need2);
    else consider(REACT.centre, 3, -1, edge, need2);
  }
  // M3b — tehlikeli pozisyonlar: rakibin bize yarattığı büyük pozisyonlar (şut kalitesi; pas sayısı değil). Hattı yüksek hoca
  // hattı koruyup orta sahayı geri çağırır (biçim 3), öbürü hattı geri çeker (biçim 2).
  consider(REACT.behind, line >= 3 ? 3 : 2, -1, fresh(v, OB.chance), need(AI.chanceNeed, adapt));
  // Savunma arkası.
  consider(REACT.behind, line >= 3 ? 1 : 0, -1, fresh(v, OB.behind), need(AI.behindNeed, adapt));
  // Pres altında kayıp.
  consider(REACT.press, pass >= 2 ? 0 : 1, -1, fresh(v, OB.pressed), need(AI.pressedNeed, adapt));
  // M3b — kendi presimizin başarısı: baskı ayarımız açıkken rakip presi kırıp çıkıyor ve biz rakip yarı sahada top kazanamıyoruz
  // (kırılma, kazanılan toptan fazla): presi gevşetip blok geri çekilir (biçim 2).
  if ((v.pressing ?? 1) >= 2) {
    const fail = fresh(v, OB.broken) - fresh(v, OB.highWin);
    if (fail > 0) consider(REACT.press, 2, -1, fail, need(AI.pressFailNeed, adapt));
  }
  // İkinci toplar: rakip ilk topu çok kazanıyor ve ikinci topu da biz alamıyoruz.
  const lobs = fresh(v, OB.lobs);
  if (lobs >= AI.secondLobs * scale) {
    const lost = lobs - fresh(v, OB.seconds);
    consider(REACT.centre, 2, -1, lost, need(AI.secondNeed, adapt));
  }
  // Kanat: girişlerimiz bir kanattan çıkıyor; yüklendiğimiz kanat çalışmıyorsa çalışana dön.
  const left = fresh(v, OB.createdL);
  const right = fresh(v, OB.createdR);
  const working = left > right ? 1 : 2;
  const gap = Math.abs(left - right);
  if (v.flank !== working && Math.max(left, right) >= AI.flankMin * scale) consider(REACT.flank, 0, working, gap, need(AI.flankNeed, adapt));
  // M3b — kanat hücumları: rakip ortalarını bir kanattan yığıyor (başarılı olmayanlar dahil; giriş sayısına bakan `aiGuardFlank`
  // yalnızca tamamlananı görürdü). Temkinli hoca o kanadı kapatır (kanada kay, bek savunmada), öbür kanatla farkı sayar.
  if (risk < AI.pinRisk) {
    const crossL = fresh(v, OB.crossL);
    const crossR = fresh(v, OB.crossR);
    const lane = crossL >= crossR ? 0 : 2;
    if ((v.guard ?? 0) !== (lane === 0 ? 1 : 2)) consider(REACT.guard, 1, lane, Math.abs(crossL - crossR), need(AI.crossNeed, adapt));
  }
  // Gözü kara hoca tehlike yediği kanada yüklenir (kanat kapatma yerine; motor `aiGuardFlank` bu hocada kanadı kapatmaz).
  // Tehlike: tamamlanan giriş ve (`crossPer` ortada bir giriş sayılacak biçimde) denenen ortalar.
  if (risk >= AI.pinRisk) {
    const hurtL = fresh(v, OB.dangerL) + Math.floor(fresh(v, OB.crossL) / AI.crossPer);
    const hurtR = fresh(v, OB.dangerR) + Math.floor(fresh(v, OB.crossR) / AI.crossPer);
    const lane = hurtL >= hurtR ? 1 : 2;
    if (v.flank !== lane) consider(REACT.flank, 1, lane, Math.max(hurtL, hurtR) - Math.min(hurtL, hurtR), need(AI.pinNeed, adapt));
  }
  return best;
}

/** Hamlenin yargısına giren sayımlar: hedef gözlemin ve bedelin hamleden önceki ve sonraki sayısı ile süreleri (sn). */
export interface MoveCounts {
  /** Hamleden bu yana geçen süre ve hamleden önceki gözlem penceresi (sn). */
  secs: number;
  beforeSecs: number;
  beforeN: number;
  afterN: number;
  costBeforeN: number;
  costAfterN: number;
}

/** Yargının dördüncü sonucu (M1c): kanıt yetmedi; hamle kalır, sayaçta "yarıda kaldı", günlükte bu değerle yazılır. */
export const UNDECIDED = 4;

/**
 * Hamlenin yargısı (her tepki için aynı kural): 0 sürüyor, 1 işe yaradı (kalır), −1 işe yaramadı (geri alınır),
 * 2 karar verilemedi (kalır; günlükte `UNDECIDED`). Hoca önce sabrı kadar bekler.
 *
 * M1c: önceki pencerenin sıklığıyla beklenen sayı (`beklenen = önceki × sonraki süre / önceki süre`) gözlenenle
 * karşılaştırılır; fark iki pencerenin örnekleme gürültüsüne bölünür (Poisson: `√(beklenen × (1 + sonraki / önceki))`).
 * Hedef yönündeki fark `zKeep`i aşarsa hamle kalır, yön tersse (ya da hiç değişmediyse) geri alınır. Yargı, sonraki
 * pencere öncekiyle aynı uzunluğa gelince (en az `judgeAfter`, en çok `maxAfter`) verilir; iki pencerede toplam `minN`
 * olay yoksa ya da fark arada kalıyorsa pencere `maxAfter`e kadar uzar, sonra "karar verilemedi". Azalması gereken
 * sayaç `zFail` kadar artmışsa ya da bedel 10 dakikada `cost` kadar artmışsa (en az `minN` olay) beklemeden geri alınır.
 * `now`: devre arası ya da gol (maç durumu değişti); sabır ve eşit pencere beklenmeden eldeki kanıta bakılır, kesin
 * değilse 0 (motor golde sonraki pencereyi yeniden başlatır; kesin ama sabır dolmamışsa deneme sürer).
 */
export function judgeMove(c: MoveCounts, dir: number, patience: number, now = false): number {
  if (!now && !settled(0, c.secs, patience)) return 0;
  const span = Math.max(c.beforeSecs, AI.minWindow);
  const expected = (c.beforeN * c.secs) / span;
  const z = (dir * (c.afterN - expected)) / Math.sqrt(Math.max(1, expected * (1 + c.secs / span)));
  const enough = c.beforeN + c.afterN >= AI.minN;
  const costly = c.costAfterN >= AI.minN && (c.costAfterN / Math.max(1, c.secs) - c.costBeforeN / span) * 600 >= AI.cost;
  if (costly || (dir < 0 && enough && z <= -AI.zFail)) return -1;
  const due = Math.max(S.judgeAfter, Math.min(span, AI.maxAfter));
  if (c.secs < due && !now) return 0;
  if (enough && z >= AI.zKeep) return 1;
  if (enough && z <= 0) return -1;
  return !now && c.secs >= AI.maxAfter ? 2 : 0;
}
