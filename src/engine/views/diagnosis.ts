/**
 * Taktik teşhis: maçın olay kayıtlarından (motorun yazdığı `entry`, `cover`, `claim`, duran top ve `coach`
 * olayları) kanat kanat tehlikeli giriş dökümü. Anlatım, devre arası raporu, maç raporu ve 2B canlandırma da
 * aynı kayıtları okur; burada ayrı bir sayım ya da tahmin tutulmaz.
 *
 * Bilgi sınırı: motorun bir pozisyon için hesaplamadığı (olay kaydına yazmadığı) konum, eşleşme ya da sonuç
 * burada da yoktur; alan boş kalır ve arayüz "kaydedilmedi" der. Bir savunmacının adı ancak motor o hamlede
 * onu eşleştirdiyse geçer; kanatta oynuyor olması tek başına hata teşhisi değildir.
 */

import { COACH, ENTRY, EV, OUTCOME, type MatchEvent } from '../match/types';
import { P } from '../model/attrs';

export interface EntryView {
  m: number;
  a: number;
  /** 0 ilk yarı, 1 ikinci yarı, 2 uzatma devreleri (dakika 91–120). */
  half: number;
  /** Yenen giriş kullanıcının son maç içi değişikliğinden sonra geldiyse true (öncesi / sonrası karşılaştırması); yoksa alan yok. */
  afterChange?: boolean;
  /** ENTRY türü: 0 pas, 1 ara pası, 2 dripling, 3 orta. */
  kind: number;
  /** Ceza sahasına giren / topu oraya gönderen oyuncu ve (varsa) pası veren. */
  runner: number;
  passer: number;
  /** Kanat: yenen girişlerde savunanın, yapılanlarda hücum edenin bakışıyla (0 sol, 1 merkez, 2 sağ). */
  lane: number;
  /** Mutlak bölge (2B saha için). */
  zone: number;
  /**
   * Motorun bu pozisyon için kaydettikleri. Kaydedilmediyse alan YOKTUR (eski kayıt, izlenmeyen maç):
   * `from`/`to` pozisyonun çıktığı ve bittiği mutlak bölge (2B saha için), `fromBand` çıkış bandı hücum edenin
   * bakışıyla (0 kendi kalesi … 5 rakip ceza sahası), `fromLane`/`toLane` kanat (`lane` ile aynı bakış);
   * `defender` hamleyi karşılayan savunmacı; `overlap`
   * koşan oyuncu bek ya da kanat bekse (bindirme) true; `target`/`marker` ceza sahasındaki hava topu eşleşmesi;
   * `outcome` (OUTCOME) pozisyonun nasıl bittiği, `who` sonucu üreten oyuncu, `outcomeAt` dakikası; `xg`
   * pozisyon şutla bittiyse şutun beklenen golü.
   */
  from?: number;
  to?: number;
  fromBand?: number;
  fromLane?: number;
  toLane?: number;
  defender?: number;
  overlap?: boolean;
  target?: number;
  marker?: number;
  outcome?: number;
  who?: number;
  outcomeAt?: number;
  /** Sonucun uzatma dakikası (45+2 → 2; yoksa alan yok). */
  outcomeAdded?: number;
  /**
   * Pozisyon başında koşanın (`runFrom`) ve eşleşen savunmacının (`defFrom`) motorun hesapladığı konumu (binde bir
   * mutlak [x, y]; bkz. match/spots.ts) ve savunan takımın savunma hattı (`line`, mutlak x). Hesaplanmadıysa yok:
   * görünüm o oyuncuyu çizmez, onun için hata teşhisi kurmaz.
   */
  runFrom?: number[];
  defFrom?: number[];
  line?: number;
  xg?: number;
}

export interface FlankView {
  /** İlk ve ikinci yarıdaki giriş sayısı (uzatma devreleri `extra`). */
  halves: [number, number];
  /** Uzatma devrelerindeki (91–120) giriş sayısı. */
  extra: number;
  entries: EntryView[];
  /** Bu kanattan gelen girişlerin şutla bitenleri ve toplam beklenen golü (yalnızca kaydı olanlar). */
  shots: number;
  xg: number;
}

/** Değişikliğin bir kanattaki öncesi / sonrası. */
export interface SpanView {
  lane: number;
  before: number;
  after: number;
  /** Şutla biten girişler ve toplam beklenen gol. */
  shotsBefore: number;
  shotsAfter: number;
  xgBefore: number;
  xgAfter: number;
}

export interface ChangeView extends SpanView {
  m: number;
  beforeMin: number;
  afterMin: number;
  /** Karşı kanadın aynı karşılaştırması (izlenen kanat merkezse null). */
  other: SpanView | null;
  /**
   * Değişiklikten sonra rakibin girişleri öbür kanada kaydı: dakika başına giriş orada arttı, burada azaldı ve
   * öbür kanat artık daha çok giriş veriyor. Bu bir sayımdır, neden-sonuç hükmü değildir.
   */
  shifted: boolean;
}

/** Kademe, kaleci çıkışı ve duran top kayıtları (iki takım için; `own` kullanıcının takımıysa true). */
export interface CoverMoveView {
  m: number;
  a: number;
  own: boolean;
  /** Araya giren savunmacı ve arkaya koşan oyuncu. */
  defender: number;
  runner: number;
  lane: number;
  /** Motorun kaydettiği konumlar (bkz. EntryView): koşanın ve kesen savunmacının konumu, hat, pasın hedefi. */
  runFrom?: number[];
  defFrom?: number[];
  line?: number;
  to?: number;
}

export interface ClaimView {
  m: number;
  a: number;
  own: boolean;
  keeper: number;
  /** Topu ceza sahasına gönderen oyuncu. */
  from: number;
  /** Kalecinin yerleşimdeki konumu ve topu aldığı bölge (kaydedildiyse). */
  keeperFrom?: number[];
  to?: number;
}

/** Ofsayt: koşan, kaydedildiyse koşanın konumu ve savunan takımın hattı. `own` kullanıcının oyuncusu ofsayta düştüyse true. */
export interface OffsideView {
  m: number;
  a: number;
  own: boolean;
  runner: number;
  zone: number;
  runFrom?: number[];
  line?: number;
}

export interface SetPieceView {
  m: number;
  a: number;
  /** Duran topu kullanıcı kullandıysa true. */
  own: boolean;
  /** EV türü: korner ya da serbest vuruş. */
  kind: number;
  taker: number;
  /** Motorun seçtiği hava topu eşleşmesi (seçilmediyse yok: kısa kullanım, direkt şut, kalecinin aldığı top). */
  target?: number;
  marker?: number;
  outcome?: number;
  xg?: number;
}

export interface DiagnosisView {
  /** Kullanıcının yediği girişler, kendi kanadına göre [sol, merkez, sağ]. */
  against: FlankView[];
  /** Kullanıcının yaptığı girişler, hücum kanadına göre [sol, merkez, sağ]. */
  created: FlankView[];
  /**
   * En çok giriş yenen yer (en az 3 giriş). `defender` o kanatta oynayan savunmacı (yoksa -1): bu bir kadro
   * bilgisidir. `matched`, girişlerin kaçında motorun hamleyi gerçekten o oyuncuyla eşleştirdiğidir (`known`
   * eşleşmesi kaydedilen giriş sayısı); `behind` savunma arkasına atılan ara paslarının sayısıdır.
   */
  alert: { lane: number; count: number; defender: number; minutes: number[]; behind: number; matched: number; known: number } | null;
  /**
   * Kullanıcının maç içindeki son taktik / rol değişikliği: o ana kadar en çok giriş yenen kanattan değişiklikten
   * önce ve sonra yenen girişler, şut kalitesi ve geçen dakikalar; rakibin öbür kanada yönelip yönelmediği.
   */
  change: ChangeView | null;
  /**
   * Rakip menajerin karar kaydı (COACH türü `x`, ilgili oyuncu `p`). Gözleme dayanan kararlarda `n` ve `of`
   * kararı doğuran gözlemdir (maç içinde: `of` pasın `n` tanesi uzundu; maç önünde: `of` maçın `n` tanesinde).
   */
  coach: { m: number; a: number; x: number; p: number; n?: number; of?: number }[];
  covers: CoverMoveView[];
  claims: ClaimView[];
  setPieces: SetPieceView[];
  offsides: OffsideView[];
}

const ALERT_AT = 3;
/** "Öbür kanada yöneldi" demek için: değişiklikten sonra öbür kanattan en az bu kadar giriş ve dakika başına bu kat artış. */
const SHIFT_MIN = 2;
const SHIFT_RATIO = 1.5;

function emptyFlanks(): FlankView[] {
  return [0, 1, 2].map(() => ({ halves: [0, 0], extra: 0, entries: [], shots: 0, xg: 0 }));
}

function worst(counts: readonly number[]): number {
  // Eşitlikte kanatlar merkezden önce gelir (bek değişikliğiyle çözülebilir olan).
  let lane = -1;
  let best = 0;
  for (const l of [0, 2, 1]) {
    if (counts[l]! > best) {
      best = counts[l]!;
      lane = l;
    }
  }
  return lane;
}

const WIDE_BACKS: readonly number[] = [P.DL, P.DR, P.WBL, P.WBR];

/** Olay kaydındaki pozisyon izini görünüme taşır; kayıtta olmayan alan görünümde de olmaz. */
function trace(view: EntryView, e: MatchEvent, laneOf: (zone: number) => number): void {
  if (e.f !== undefined) {
    view.from = e.f;
    view.fromBand = e.s === 0 ? Math.floor(e.f / 3) : 5 - Math.floor(e.f / 3);
    view.fromLane = laneOf(e.f);
  }
  if (e.e !== undefined) {
    view.to = e.e;
    view.toLane = laneOf(e.e);
  }
  if (e.d !== undefined) view.defender = e.d;
  if (e.r !== undefined) view.overlap = WIDE_BACKS.includes(e.r);
  if (e.h !== undefined) view.target = e.h;
  if (e.hm !== undefined) view.marker = e.hm;
  if (e.o !== undefined) view.outcome = e.o;
  if (e.w !== undefined) view.who = e.w;
  if (e.om !== undefined) view.outcomeAt = e.om;
  if (e.oa !== undefined) view.outcomeAdded = e.oa;
  if (e.rp !== undefined) view.runFrom = [...e.rp];
  if (e.dp !== undefined) view.defFrom = [...e.dp];
  if (e.l !== undefined) view.line = e.l;
  if (e.g !== undefined) view.xg = e.g / 1000;
}

function span(lane: number, before: readonly EntryView[], after: readonly EntryView[]): SpanView {
  const shots = (list: readonly EntryView[]): number => list.filter((v) => v.xg !== undefined).length;
  const xg = (list: readonly EntryView[]): number => list.reduce((sum, v) => sum + (v.xg ?? 0), 0);
  return {
    lane, before: before.length, after: after.length,
    shotsBefore: shots(before), shotsAfter: shots(after), xgBefore: xg(before), xgAfter: xg(after),
  };
}

/**
 * @param minuteNow maçın şu anki dakikası (biten maçta 90)
 * @param defenders kullanıcının kanat savunmacıları [sol, -1, sağ] (oyuncu kimliği; yoksa -1)
 */
export function diagnose(
  events: readonly MatchEvent[], userSide: number, minuteNow: number, defenders: readonly number[],
): DiagnosisView {
  const against = emptyFlanks();
  const created = emptyFlanks();
  const coach: DiagnosisView['coach'] = [];
  const covers: CoverMoveView[] = [];
  const claims: ClaimView[] = [];
  const setPieces: SetPieceView[] = [];
  const offsides: OffsideView[] = [];
  let half = 0;
  let changed = false;
  let changeMinute = 0;
  /** Son değişiklikten önce / sonra yenen girişler, kanat kanat. */
  let before: EntryView[][] = [[], [], []];
  let after: EntryView[][] = [[], [], []];
  const laneOf = (z: number): number => (userSide === 0 ? z % 3 : 2 - (z % 3));
  for (const e of events) {
    if (e.t === EV.halfTime) half = Math.max(half, 1);
    else if (e.t === EV.normalEnd) half = 2;
    else if (e.t === EV.tactic && e.s === userSide) {
      changed = true;
      changeMinute = e.m;
      before = before.map((list, l) => [...list, ...after[l]!]);
      after = [[], [], []];
    } else if (e.t === EV.coach && e.s !== userSide) {
      const move: DiagnosisView['coach'][number] = { m: e.m, a: e.a, x: e.x, p: e.p };
      if (e.n !== undefined && e.of !== undefined) {
        move.n = e.n;
        move.of = e.of;
      }
      coach.push(move);
    } else if (e.t === EV.entry) {
      // Mutlak koridor ev sahibinin solundan sayılır; kullanıcının bakışına çevrilir.
      const lane = laneOf(e.z);
      const view: EntryView = { m: e.m, a: e.a, half, kind: e.x, runner: e.p, passer: e.q, lane, zone: e.z };
      trace(view, e, laneOf);
      const flank = (e.s === userSide ? created : against)[lane]!;
      if (half < 2) flank.halves[half]!++;
      else flank.extra++;
      flank.entries.push(view);
      if (view.xg !== undefined) {
        flank.shots++;
        flank.xg += view.xg;
      }
      if (e.s !== userSide) after[lane]!.push(view);
    } else if (e.t === EV.cover) {
      const cover: CoverMoveView = { m: e.m, a: e.a, own: e.s === userSide, defender: e.p, runner: e.q, lane: laneOf(e.z) };
      if (e.rp !== undefined) cover.runFrom = [...e.rp];
      if (e.dp !== undefined) cover.defFrom = [...e.dp];
      if (e.l !== undefined) cover.line = e.l;
      if (e.e !== undefined) cover.to = e.e;
      covers.push(cover);
    } else if (e.t === EV.claim) {
      const claim: ClaimView = { m: e.m, a: e.a, own: e.s === userSide, keeper: e.p, from: e.q };
      if (e.dp !== undefined) claim.keeperFrom = [...e.dp];
      if (e.e !== undefined) claim.to = e.e;
      claims.push(claim);
    } else if (e.t === EV.offside) {
      const off: OffsideView = { m: e.m, a: e.a, own: e.s === userSide, runner: e.p, zone: e.z };
      if (e.rp !== undefined) off.runFrom = [...e.rp];
      if (e.l !== undefined) off.line = e.l;
      offsides.push(off);
    } else if (e.t === EV.corner || e.t === EV.freeKick) {
      const piece: SetPieceView = { m: e.m, a: e.a, own: e.s === userSide, kind: e.t, taker: e.p };
      if (e.h !== undefined) piece.target = e.h;
      if (e.hm !== undefined) piece.marker = e.hm;
      if (e.o !== undefined) piece.outcome = e.o;
      if (e.g !== undefined) piece.xg = e.g / 1000;
      setPieces.push(piece);
    }
  }
  if (changed && minuteNow > changeMinute) for (const list of after) for (const view of list) view.afterChange = true;
  const totals = against.map((f) => f.halves[0] + f.halves[1] + f.extra);
  const lane = worst(totals);
  let alert: DiagnosisView['alert'] = null;
  if (lane >= 0 && totals[lane]! >= ALERT_AT) {
    const list = against[lane]!.entries;
    const defender = defenders[lane] ?? -1;
    alert = {
      lane, count: totals[lane]!, defender,
      minutes: list.map((v) => v.m),
      behind: list.filter((v) => v.kind === ENTRY.through).length,
      matched: defender >= 0 ? list.filter((v) => v.defender === defender).length : 0,
      known: list.filter((v) => v.defender !== undefined).length,
    };
  }
  let change: ChangeView | null = null;
  // Değişiklikten sonra hiç oyun kalmadıysa (son dakika, uzatma) karşılaştırılacak bir şey yoktur.
  if (changed && minuteNow > changeMinute) {
    // Karşılaştırma, değişiklik anında en çok giriş yenen kanat üzerindendir.
    const was = worst(before.map((list) => list.length));
    const l = was >= 0 ? was : lane >= 0 ? lane : 0;
    const beforeMin = changeMinute;
    const afterMin = Math.max(0, minuteNow - changeMinute);
    const here = span(l, before[l]!, after[l]!);
    const other = l === 1 ? null : span(2 - l, before[2 - l]!, after[2 - l]!);
    const rate = (n: number, minutes: number): number => n / Math.max(1, minutes);
    const shifted = other !== null && other.after >= SHIFT_MIN && other.after > here.after
      && rate(other.after, afterMin) >= rate(other.before, beforeMin) * SHIFT_RATIO
      && rate(other.after, afterMin) > rate(other.before, beforeMin)
      && rate(here.after, afterMin) < rate(here.before, beforeMin);
    change = { ...here, m: changeMinute, beforeMin, afterMin, other, shifted };
  }
  return { against, created, alert, change, coach, covers, claims, setPieces, offsides };
}

/** Görünüm sabitleri (testler ve arayüz için). */
export const DIAG = { alertAt: ALERT_AT, outcome: OUTCOME, coach: COACH } as const;
