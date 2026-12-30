/**
 * Hızlı sonuç modeli: tam motorla oynanmayan liglerin maçları. Olay zinciri yoktur; maç zaman dilimleriyle
 * (0-45, 45-60, 60-75, 75-90, varsa uzatma) sırayla oynanır. Her dilimde o an sahada olanların gücü, skor
 * durumuna göre takımın duruşu (geride: yüklenir, önde: korur), eksik oyuncu ve kaleye geçen saha oyuncusu
 * gol beklentisini belirler; menajer oyuncu değişikliğini skora bakarak yapar (geride erken ve hücumcu, önde
 * geç ve savunmacı). Kart ve sakatlık dakikasıyla düşer: atılan ya da sakatlanan oyuncu sonrasında gol ya da
 * asist yapamaz, kaleci çıkarsa yedek kaleci ya da bir saha oyuncusu kaleye geçer. Gol, asist, şut ve kartlar
 * oynanan mevkiye, beceriye ve sahada kalınan süreye göre dağıtılır (tam motorlu liglerle karşılaştırılabilir
 * istatistik). Tablo, gelir, ceza ve sözleşme primleri tam motorla aynı yoldan işlenir.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { coachOf as coachOf_i } from '../career/managers';
import { matchStyle as matchStyle_i, noteQuickMeeting as noteQuickMeeting_i } from '../career/coachStyle';
import { applyCupResult as applyCupResult_i, applyLeagueResult as applyLeagueResult_i, fixtureRules as fixtureRules_i, isBigMatch as isBigMatch_i, isNeutral as isNeutral_i, playsExtraTime as playsExtraTime_i, tieContext as tieContext_i, wipeYellowsAfter as wipeYellowsAfter_i } from '../comp/cup';
import { applyTravel as applyTravel_i } from '../comp/travel';
import { stakeOutcome as stakeOutcome_i } from '../comp/tie';
import { clamp as clamp_i, exp as exp_i } from '../core/detMath';
import { poisson as poisson_i } from '../core/dist';
import { deriveRng as deriveRng_i, type Rng } from '../core/rng';
import { earn as earn_i, L as L_i, spend as spend_i } from '../finance/ledger';
import { attendance as attendance_i, matchdayIncome as matchdayIncome_i } from '../finance/tickets';
import { penSideOfPlayers as penSideOfPlayers_i } from '../match/shootout';
import { weatherOf } from '../match/weather';
import { A as A_i, H as H_i, P as P_i, POS_LINE as POS_LINE_i } from '../model/attrs';
import { isFriendly } from '../model/friendly';
import type { Club, Fixture, GameState, Player, PlayerStats, Tactic } from '../model/state';
import { injuryDays as injuryDays_i, pickInjuryKind as pickInjuryKind_i, relapseFactor as relapseFactor_i } from '../player/injury';
import { bigMatchForm as bigMatchForm_i } from '../player/personality';
import { bookCards as bookCards_i, cardRulesOf as cardRulesOf_i, fixtureComp as fixtureComp_i, fixtureDisc as fixtureDisc_i, fixtureScope as fixtureScope_i, recordMatch as recordMatch_i, serveBan as serveBan_i, statLine as statLine_i, yellowLimitOf as yellowLimitOf_i } from '../player/stats';
import { physioFactor as physioFactor_i } from '../staff/staff';
import { HB as HB_i } from '../model/habits';
import { layoutOf as layoutOf_i } from '../tactics/formations';
import { meanRun as meanRun_i } from '../tactics/secondShape';
import { condFactor as condFactor_i, staminaFactor as staminaFactor_i } from './planLoad';
import { selectionScore as selectionScore_i } from '../tactics/select';
import { pressFreshness as pressFreshness_i } from '../tactics/shape';
import { noteAppearance as noteAppearance_i } from '../transfer/deal';
import { canPlay as canPlay_i, squadOf as squadOf_i } from '../world/lookup';
import { bump as bump_i, preMatchShapes as preMatchShapes_i } from './matchday';
import { changeFormation as changeFormation_i } from '../tactics/tactic';
import { boostFactor, youthBoosts } from '../youth/aiDevelop';
import { restRisk as restRisk_i } from '../comp/restRisk';
import { recordInjury } from '../player/value';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const preMatchShapes = preMatchShapes_i;
const changeFormation = changeFormation_i;
const coachOf = coachOf_i;
const restRisk = restRisk_i;

/**
 * Kısa dinlenme sakatlık çarpanı (V4.1 / D9.4, `comp/restRisk.ts`): yalnızca `quickMatch` süresince dolu (oyuncu →
 * çarpan); `playQuick` dünyadan bağımsız kaldığı için çarpan buradan okunur. Yoksa 1.
 */
let restOf: Map<Player, number> | null = null;
const matchStyle = matchStyle_i;
const noteQuickMeeting = noteQuickMeeting_i;
const applyCupResult = applyCupResult_i;
const applyLeagueResult = applyLeagueResult_i;
const fixtureRules = fixtureRules_i;
const isBigMatch = isBigMatch_i;
const isNeutral = isNeutral_i;
const tieContext = tieContext_i;
const playsExtraTime = playsExtraTime_i;
const wipeYellowsAfter = wipeYellowsAfter_i;
const applyTravel = applyTravel_i;
const stakeOutcome = stakeOutcome_i;
const clamp = clamp_i;
const exp = exp_i;
const poisson = poisson_i;
const deriveRng = deriveRng_i;
const earn = earn_i;
const L = L_i;
const spend = spend_i;
const attendance = attendance_i;
const matchdayIncome = matchdayIncome_i;
const penSideOfPlayers = penSideOfPlayers_i;
const A = A_i;
const H = H_i;
const P = P_i;
const POS_LINE = POS_LINE_i;
const injuryDays = injuryDays_i;
const pickInjuryKind = pickInjuryKind_i;
const relapseFactor = relapseFactor_i;
const bigMatchForm = bigMatchForm_i;
const bookCards = bookCards_i;
const cardRulesOf = cardRulesOf_i;
const fixtureComp = fixtureComp_i;
const fixtureDisc = fixtureDisc_i;
const fixtureScope = fixtureScope_i;
const recordMatch = recordMatch_i;
const serveBan = serveBan_i;
const statLine = statLine_i;
const yellowLimitOf = yellowLimitOf_i;
const physioFactor = physioFactor_i;
const condFactor = condFactor_i;
const staminaFactor = staminaFactor_i;
const meanRun = meanRun_i;
const layoutOf = layoutOf_i;
const HB = HB_i;
const selectionScore = selectionScore_i;
const pressFreshness = pressFreshness_i;
const noteAppearance = noteAppearance_i;
const canPlay = canPlay_i;
const squadOf = squadOf_i;
const bump = bump_i;

const Q = BALANCE.quick;
const S = BALANCE.sim;
/** Eksik oyuncunun yerine sayılan güç. */
const MISSING_CA = 40;
const FULL_TIME = 90;
/** Hâlâ sahada olan oyuncunun çıkış dakikası (maç bitince gerçek bitiş dakikası yazılır). */
const OPEN = 999;
/** Zaman dilimleri: normal süre ve uzatma. */
const SEGMENTS: readonly number[] = [0, 45, 60, 75, 90];
const EXTRA: readonly number[] = [90, 105, 120];
/** Menajersiz kulüp: ortalama risk ve sabır. */
const NEUTRAL: readonly number[] = [3, 3, 0];
/** Skoru çevirmek için girilen hücum mevkileri ve skoru korumak için girilen savunma mevkileri. */
const ATTACK_POS: readonly number[] = [P.ST, P.AMC, P.AML, P.AMR];
const DEFEND_POS: readonly number[] = [P.DC, P.DM, P.DL, P.DR];
/** Bir mevkiye aday olmak için gereken en düşük yatkınlık (0..20). */
const MIN_FAMILIARITY = 10;

/**
 * Oyun planının hızlı maçtaki karşılığı. Plan adından değil taktiğin kendisinden (takım ayarları ve oyuncu
 * hareketleri) okunur; elle kurulan "Özel" taktik de aynı ölçüyle değerlendirilir. Varsayılan ayarlarda hepsi 0'dır.
 * `open`: öne atılan oyuncu ve alınan risk (−1 kapalı … +1 açık); `pace`: oyunun hızı (−1 rölanti … +1 hızlı);
 * `press`: önde baskı (−1 … +1); `counter`: kontra beklentisi (0/1). `shift`: iki diziliş arasında gidip gelmenin ek koşusu
 * (0 tek diziliş … 1); yalnız yorar, güç ya da gol vermez.
 */
export interface QuickStyle {
  open: number;
  pace: number;
  press: number;
  counter: number;
  shift?: number;
}

const NO_STYLE: QuickStyle = { open: 0, pace: 0, press: 0, counter: 0 };

export function quickStyle(tactic: Tactic): QuickStyle {
  let run = 0;
  let hunt = 0;
  let n = 0;
  for (const slot of tactic.slots) {
    if (slot.pos === P.GK) continue;
    run += slot.mv[0]! - 1;
    hunt += slot.mv[3]! - 1;
    n++;
  }
  if (n > 0) {
    run /= n;
    hunt /= n;
  }
  const W = Q.style.mix;
  const risk = tactic.risk - 2;
  return {
    open: clamp(((tactic.mentality - 3) / 2) * W[0]! + run * W[1]! + risk * W[2]!, -1, 1),
    pace: clamp((tactic.tempo - 2) * W[3]! + (tactic.passing - 2) * W[4]! + risk * W[5]!, -1, 1),
    press: clamp((tactic.pressing - 2) * W[6]! + (tactic.defLine - 2) * W[7]! + hunt * W[8]! + tactic.counterPress * W[9]!, -1, 1),
    counter: tactic.counter ? 1 : 0,
    ...(tactic.defShape ? { shift: Math.min(1, meanRun(tactic, tactic.defShape)) } : {}),
  };
}

/**
 * Planın gol beklentisine etkisi (logaritmik): [kendi golü, rakibin golü]. Açılan takım iki kaleye de gol getirir,
 * rölanti iki kalede de azaltır: kimseye güç ya da galibiyet primi vermez, yalnızca maçın biçimini değiştirir.
 * Önde baskı diriyken kazandırdığı kadar açık verir; yorgun takımda (`fresh` < 1) kazancı düşer, açığı büyür.
 * Kontra bekleyen takım ancak rakip açıldığında (`rival` > 0) kazanır.
 */
function styleEffect(style: QuickStyle, fresh: number, rival: number): [number, number] {
  const T = Q.style;
  const both = T.open * style.open + T.pace * style.pace;
  const press = T.press * style.press;
  return [
    both + (press > 0 ? press * fresh : press) + T.counter * style.counter * Math.max(0, rival),
    both + (press > 0 ? press * (2 - fresh) : press),
  ];
}

/**
 * Dizilişin sahadaki karşılığı. `front`: santrfor sayısı; `attack`: hücumda [sol, merkez, sağ] varlığı; `gap`: savunmada
 * [sol, merkez, sağ] açığı (0 kapalı … 1 boş). İki dizilişli takımın açığı top rakipteki dizilişinden okunur. Mevkisini
 * bilmeyen oyuncu (yedeği kalmamış bek yerine giren orta saha gibi) o yeri kapatmış sayılmaz.
 */
export interface QuickShape {
  front: number;
  attack: readonly [number, number, number];
  gap: readonly [number, number, number];
}

export function quickShape(tactic: Tactic, eleven: readonly Player[], pos: readonly number[]): QuickShape {
  const W = Q.shapeMap;
  const attack: [number, number, number] = [0, 0, 0];
  let front = 0;
  for (const x of pos) {
    if (x === P.ST) front++;
    for (let lane = 0; lane < 3; lane++) attack[lane]! += W.attack[lane]![x]!;
  }
  const def = tactic.defShape;
  const layout = def ? layoutOf(def) : null;
  const cover: [number, number, number] = [0, 0, 0];
  let centre = 0;
  for (let i = 0; i < pos.length; i++) {
    // Tek dizilişte yerin sahibi bellidir; iki dizilişte yalnız dizilişin kendisine bakılır.
    const x = layout ? layout[i]?.pos ?? P.GK : pos[i]!;
    if (!layout && eleven[i]!.pos[x]! < MIN_FAMILIARITY) continue;
    if (x === P.DC) centre++;
    for (let lane = 0; lane < 3; lane++) cover[lane]! += W.cover[lane]![x]!;
  }
  // Üçüncü stoper iki kenarı da biraz kapatır.
  if (centre >= 3) {
    cover[0] += W.third;
    cover[2] += W.third;
  }
  const open = (v: number): number => clamp(1 - v, 0, 1);
  return { front, attack, gap: [open(cover[0]), open(cover[1]), open(cover[2])] };
}

/** Hücum eden takımın gol beklentisine (logaritmik) etkisi: öne yığdığı adam ve bunun rakibin açıklarına denk gelmesi. */
export function shapeEffect(own: QuickShape, rival: QuickShape): number {
  const W = Q.shapeGoal;
  const a = own.attack;
  // Bir takımın solu rakibin sağına oynar.
  const wing = a[0] * rival.gap[2] + a[2] * rival.gap[0];
  return W.front * own.front + W.wing * (a[0] + a[2]) + W.centre * a[1] + W.gapWing * wing + W.gapCentre * a[1] * rival.gap[1] - W.mid;
}

/**
 * Kalecinin rakibin gol beklentisine (logaritmik) etkisi. `power` kaleciyi on birde bir sayar; oysa kaleci yalnız yenen
 * golü belirler: takımının ortalamasından iyi kaleci ek olarak gol önler. Süpürücü kaleci yüksek hattın arkasını kapatır.
 */
function keeperEffect(team: Team): number {
  const K = Q.keeper;
  for (const x of team.parts) {
    if (!onPitch(x) || !inGoal(x)) continue;
    // Kaledeki saha oyuncusunun bedeli ayrıca sayılır (`gloves`).
    if (x.goalFrom >= 0) return 0;
    const sweeper = x.p.habits.includes(HB.sweeperKeeper);
    return -K.skill * (x.p.ca - team.side.strength - K.mid) + (sweeper ? K.sweeper[clamp(team.side.line ?? 2, 1, 3) - 1]! : 0);
  }
  return 0;
}

export interface QuickSide {
  /** İlk 11: [0] kaleci (varsa), sonra dizilişin mevki sırasıyla. */
  eleven: Player[];
  /** `eleven` ile aynı sırada: oyuncunun oynadığı mevki. */
  pos: number[];
  /** Yedek kulübesi: önce (varsa) kaleci, sonra en iyiler. */
  bench: Player[];
  strength: number;
  /** Kulübün taktiğinden okunan plan karşılığı (verilmezse nötr). */
  style?: QuickStyle;
  /** Dizilişin varlığı ve boşlukları (verilmezse etkisi yok) ve savunma hattı (1 derin … 3 önde). */
  shape?: QuickShape;
  line?: number;
  /** Maçın havası (`WEATHER`; iki takımda aynı); verilmezse açık. */
  sky?: number;
}

/**
 * Sahaya çıkacak 11: kulübün dizilişindeki her mevkiye, oynayabilir oyunculardan o mevkide en iyi olan
 * (yorgunlar geriye düşer). Açgözlü atama: her adımda en yüksek puanlı (boş mevki, oyuncu) çifti yerleşir.
 */
export function quickSide(state: GameState, club: Club, benchSize = 9, disc = 0): QuickSide {
  const fit = squadOf(state, club).filter((p) => canPlay(state, club, p, disc));
  // V4.1 / T2 (C8.3): süre hedefinin gerisindeki gence kondisyon payı (`youth/aiDevelop.ts`); kullanıcıda yok.
  const boost = youthBoosts(state, club, fit);
  const slots = club.tactic.slots;
  // Puan tablosu: dizilişteki farklı mevkiler için bir kez hesaplanır (indeks = mevki).
  const scores: (number[] | undefined)[] = [];
  for (const slot of slots) {
    if (scores[slot.pos]) continue;
    const row = new Array<number>(fit.length);
    // Mevkiye hiç yatkın olmayanlar aday değildir (boş kalan yer en sonda güçle dolar): hesap da kısalır.
    for (let j = 0; j < fit.length; j++) {
      row[j] = fit[j]!.pos[slot.pos]! >= MIN_FAMILIARITY ? selectionScore(fit[j]!, slot.pos) * (boost ? boostFactor(fit[j]!.cond, boost[j]!) : 1) : -1;
    }
    scores[slot.pos] = row;
  }
  const taken = new Array<boolean>(fit.length).fill(false);
  const chosen = new Array<number>(slots.length).fill(-1);
  for (let round = 0; round < slots.length; round++) {
    let bestSlot = -1;
    let bestPlayer = -1;
    let bestScore = -1;
    for (let i = 0; i < slots.length; i++) {
      if (chosen[i]! >= 0) continue;
      const pos = slots[i]!.pos;
      const row = scores[pos]!;
      for (let j = 0; j < fit.length; j++) {
        if (taken[j]) continue;
        if (row[j]! > bestScore) {
          bestScore = row[j]!;
          bestSlot = i;
          bestPlayer = j;
        }
      }
    }
    if (bestSlot < 0) break;
    chosen[bestSlot] = bestPlayer;
    taken[bestPlayer] = true;
  }
  // Uygun oyuncu kalmadıysa (ör. kaleci yok) boş mevkiler kalan en güçlülerle dolar.
  const rest = fit.map((_, j) => j).filter((j) => !taken[j]).sort((x, y) => fit[y]!.ca - fit[x]!.ca || fit[x]!.id - fit[y]!.id);
  for (let i = 0; i < slots.length && rest.length > 0; i++) {
    if (chosen[i]! >= 0) continue;
    chosen[i] = rest.shift()!;
    taken[chosen[i]!] = true;
  }
  const eleven: Player[] = [];
  const pos: number[] = [];
  for (let i = 0; i < slots.length; i++) {
    if (chosen[i]! < 0) continue;
    eleven.push(fit[chosen[i]!]!);
    pos.push(slots[i]!.pos);
  }
  const overall = (p: Player) => p.ca * (1 - Q.condWeight + (Q.condWeight * p.cond) / 100);
  const left = rest.map((j) => fit[j]!).sort((x, y) => overall(y) - overall(x) || x.id - y.id);
  const keeper = left.find((p) => p.pos[P.GK]! >= 15);
  const bench = keeper ? [keeper] : [];
  for (const p of left) {
    if (bench.length >= benchSize) break;
    if (p.pos[P.GK]! < 15) bench.push(p);
  }
  let sum = 0;
  for (let i = 0; i < 11; i++) sum += eleven[i]?.ca ?? MISSING_CA;
  return { eleven, pos, bench, strength: sum / 11, style: quickStyle(club.tactic), shape: quickShape(club.tactic, eleven, pos), line: club.tactic.defLine };
}

/** Maçta süre alan oyuncu: oynadığı mevki ve sahada olduğu dakika aralığı [from, to). */
export interface QuickPart {
  p: Player;
  pos: number;
  from: number;
  to: number;
  started: boolean;
  yellow: number;
  red: boolean;
  /** Saha oyuncusu eldiveni giydiyse kaleye geçtiği dakika; yoksa -1. */
  goalFrom: number;
  /** Maçta sakatlandıysa sakatlık türü; yoksa -1. */
  hurt: number;
  /** İkinci sarı kartı göreceği dakika (o dakikada hâlâ sahadaysa); yoksa -1. */
  due: number;
}

/** Maç boyunca bir takımın durumu. */
interface Team {
  side: QuickSide;
  parts: QuickPart[];
  bench: Player[];
  subsLeft: number;
  /** Menajerin maç başında düşündüğü ve o ana kadar yaptığı (zorunlu olmayan) değişiklik sayısı. */
  planned: number;
  made: number;
  /** Menajerin karakteri [risk, sabır, uyum]. */
  coach: readonly number[];
  /** Diziliş kayması: skoru çevirmek için hücumcu değişiklik +1, skoru korumak için savunmacı değişiklik -1. */
  shift: number;
  /** Gol dakikaları. */
  goals: number[];
  /** Büyük maç: oyuncunun gücüne büyük maç karakteri eklenir (V3). */
  big: boolean;
}

/** Hızlı maçın akışı: dünyaya işlenmeden önceki hâli (sınamalar da buradan okur). */
export interface QuickMatch {
  parts: [QuickPart[], QuickPart[]];
  /** Gol dakikaları [ev, deplasman]. */
  goals: [number[], number[]];
  /** Normal sürenin skoru [ev, deplasman]; uzatma oynanmadıysa boş. */
  reg: number[];
  /** Maçın bittiği dakika (90 ya da 120). */
  end: number;
}

const onPitch = (x: QuickPart): boolean => x.to === OPEN;
const inGoal = (x: QuickPart): boolean => x.pos === P.GK || x.goalFrom >= 0;
const isKeeper = (p: Player): boolean => p.pos[P.GK]! >= 15;

function part(p: Player, pos: number, from: number): QuickPart {
  return { p, pos, from, to: OPEN, started: from === 0, yellow: 0, red: false, goalFrom: -1, hurt: -1, due: -1 };
}

/** O an sahada olanların gücü: yeni giren oyuncu diridir (`fresh`); baştan eksik çıkılan yer düşük güçle sayılır. */
function power(team: Team, minute: number): number {
  let sum = 0;
  let n = 0;
  for (const x of team.parts) {
    if (!onPitch(x)) continue;
    // Maça yorgun giren daha az verir (tam motorun kondisyon çarpanı): önceki maçın planı burada hissedilir.
    sum += x.p.ca * condFactor(x.p.cond) * (!x.started && minute - x.from < Q.freshFor ? 1 + Q.fresh : 1) * (team.big ? bigMatchForm(x.p) : 1);
    n++;
  }
  const missing = Math.max(0, 11 - team.side.eleven.length);
  return (sum + MISSING_CA * missing) / Math.max(1, n + missing);
}

/** Sahadakilerin ortalama kondisyonundan presin diriliği (0..1); maç içi yorgunluk dakikayla eklenir. */
function pressFresh(team: Team, minute: number): number {
  let sum = 0;
  let n = 0;
  for (const x of team.parts) {
    if (!onPitch(x)) continue;
    sum += x.p.cond - Q.style.tire * (minute - x.from);
    n++;
  }
  return n > 0 ? pressFreshness(sum / n) : 1;
}

function menOn(team: Team): number {
  let n = 0;
  for (const x of team.parts) if (onPitch(x)) n++;
  return n;
}

/** Kulübeden giren oyuncu: `pos` mevkisinde, `minute` dakikasında. */
function bringOn(team: Team, index: number, pos: number, minute: number): void {
  team.parts.push(part(team.bench[index]!, pos, minute));
  team.bench.splice(index, 1);
  team.subsLeft--;
}

/** Kulübeden `pos` için en iyi oyuncu (kaleciye kaleci, saha oyuncusuna saha oyuncusu); yoksa -1. */
function bestFor(team: Team, pos: number, needFit: boolean): number {
  let best = -1;
  let bestScore = -1;
  for (let j = 0; j < team.bench.length; j++) {
    const b = team.bench[j]!;
    if (isKeeper(b) !== (pos === P.GK)) continue;
    if (needFit && b.pos[pos]! < MIN_FAMILIARITY) continue;
    const score = selectionScore(b, pos);
    if (score > bestScore) {
      bestScore = score;
      best = j;
    }
  }
  return best;
}

/** Kulübeden verilen mevkilerden birine yatkın en iyi saha oyuncusu: [kulübe sırası, mevki]; yoksa null. */
function bestAmong(team: Team, positions: readonly number[]): [number, number] | null {
  let found: [number, number] | null = null;
  let bestScore = -1;
  for (let j = 0; j < team.bench.length; j++) {
    const b = team.bench[j]!;
    if (isKeeper(b)) continue;
    for (const pos of positions) {
      if (b.pos[pos]! < MIN_FAMILIARITY) continue;
      const score = selectionScore(b, pos);
      if (score > bestScore) {
        bestScore = score;
        found = [j, pos];
      }
    }
  }
  return found;
}

/** Çıkan oyuncunun yerine aynı mevkiye en uygun yedek: önce o mevkiye yatkın olan, yoksa aynı hatta yatkın olduğu mevki. */
function likeForLike(team: Team, pos: number): [number, number] | null {
  const fit = bestFor(team, pos, true);
  if (fit >= 0) return [fit, pos];
  if (pos !== P.GK) {
    const line = POS_LINE[pos]!;
    const same: number[] = [];
    for (let q = 1; q < POS_LINE.length; q++) if (POS_LINE[q] === line) same.push(q);
    const near = bestAmong(team, same);
    if (near) return near;
  }
  const any = bestFor(team, pos, false);
  return any >= 0 ? [any, pos] : null;
}

/**
 * Kalede kimse kalmadıysa (kaleci atıldı ya da sakatlanıp değiştirilemedi) kaleye birini geçirir: değişiklik
 * hakkı ve yedek kaleci varsa bir saha oyuncusu çıkar, yedek kaleci girer; yoksa bir saha oyuncusu eldiveni giyer.
 */
function coverGoal(team: Team, minute: number): void {
  let anyone = false;
  for (const x of team.parts) {
    if (!onPitch(x)) continue;
    if (inGoal(x)) return;
    anyone = true;
  }
  if (!anyone) return;
  const keeper = team.bench.findIndex(isKeeper);
  if (keeper >= 0 && team.subsLeft > 0) {
    // Çıkan: en öndeki hattan, oradaki en zayıf oyuncu.
    let out: QuickPart | null = null;
    for (const x of team.parts) {
      if (!onPitch(x)) continue;
      if (!out || POS_LINE[x.pos]! > POS_LINE[out.pos]! || (POS_LINE[x.pos] === POS_LINE[out.pos] && x.p.ca < out.p.ca)) out = x;
    }
    out!.to = Math.max(out!.from + 1, minute);
    bringOn(team, keeper, P.GK, minute);
    return;
  }
  // Eldiveni giyen: kaleciliğe en yatkın, eşitlikte takımın en az kaybedeceği oyuncu.
  let pick: QuickPart | null = null;
  for (const x of team.parts) {
    if (!onPitch(x)) continue;
    if (!pick || x.p.pos[P.GK]! > pick.p.pos[P.GK]! || (x.p.pos[P.GK] === pick.p.pos[P.GK] && x.p.ca < pick.p.ca)) pick = x;
  }
  pick!.goalFrom = minute;
}

/** Oyuncu oyundan çıkar (kart ya da sakatlık); kaledeyse kale doldurulur. */
function leave(team: Team, x: QuickPart, minute: number, replace: boolean): void {
  const keeper = inGoal(x);
  x.to = Math.max(x.from + 1, minute);
  if (replace && team.subsLeft > 0) {
    const sub = likeForLike(team, keeper ? P.GK : x.pos);
    // Sakatlanan kalecinin yerine saha oyuncusu girmez (aşağıda kale ayrıca doldurulur).
    if (sub && (!keeper || isKeeper(team.bench[sub[0]]!))) bringOn(team, sub[0], sub[1], x.to);
  }
  if (keeper) coverGoal(team, x.to);
}

/**
 * Menajerin değişiklikleri, `t0` dakikasındaki skora göre (`diff`: artı önde, eksi geride; çift maçlı turda toplam
 * skor). Geride olan erken değiştirir, savunmadan oyuncu alıp hücuma oyuncu sokar; önde olan geç değiştirir,
 * hücumdan alıp savunmaya sokar; berabereyken yorulan hatlar mevkisine göre yenilenir.
 */
function coachSubs(rng: Rng, team: Team, t0: number, t1: number, diff: number, window: number, last: boolean, maxSubs: number): void {
  if (team.subsLeft <= 0 || team.bench.length === 0) return;
  const mode = diff < 0 ? 1 : diff > 0 ? 2 : 0;
  const late = t0 >= Q.planFrom;
  const risk = team.coach[0]!;
  // Skoru çevirmesi gereken menajer planladığından bir değişiklik fazla yapabilir.
  if (mode === 1 && late && team.planned < maxSubs && rng.chance(Q.chaseExtraSub)) team.planned++;
  const left = Math.min(team.planned - team.made, team.subsLeft, team.bench.length);
  if (left <= 0) return;
  // Hocanın değişiklik eğilimi (C6; `coach[3]`, yoksa nötr) tam motordaki gibi aynı yöne iter.
  const tend = (team.coach[3] ?? 3) - 3;
  const share = last ? 1 : clamp(Q.subPlan[mode]![window]! * (1 + Q.subPatience * (3 - team.coach[1]!)) * (1 + BALANCE.coachStyle.quickSub * tend), 0, 1);
  const weights = new Array<number>(team.parts.length).fill(0);
  for (let i = 0; i < left; i++) {
    if (!last && !rng.chance(share)) continue;
    if (team.subsLeft <= 0 || team.bench.length === 0) break;
    const keeperCover = team.bench.some(isKeeper);
    const outfieldCover = team.bench.some((b) => !isKeeper(b));
    // Çıkan: sahadakiler içinden; yorgunlar, sarı kartlılar ve duruşa göre fazlalık olan hat daha sık değişir.
    let total = 0;
    for (let k = 0; k < weights.length; k++) {
      const x = team.parts[k]!;
      const keeper = x.pos === P.GK;
      const open = onPitch(x) && x.goalFrom < 0 && x.from < t0 && (keeper ? keeperCover : outfieldCover);
      const line = POS_LINE[x.pos]!;
      weights[k] = open
        ? Q.subOffLine[line]! * (1 + (100 - x.p.cond) / 50) * (late ? Q.subOffMode[mode]![line]! : 1) * (x.yellow > 0 ? Q.subOffBooked : 1)
        : 0;
      total += weights[k]!;
    }
    if (!(total > 0)) break;
    const off = team.parts[rng.weightedIndex(weights)]!;
    const line = POS_LINE[off.pos]!;
    let pick: [number, number] | null = null;
    let shift = 0;
    if (late && off.pos !== P.GK) {
      if (mode === 1 && line <= 2 && rng.chance(Q.shape * (0.6 + 0.1 * risk))) {
        pick = bestAmong(team, ATTACK_POS);
        if (pick) shift = 1;
      } else if (mode === 2 && line >= 2 && rng.chance(Q.shape * (0.6 + 0.1 * (6 - risk)))) {
        pick = bestAmong(team, DEFEND_POS);
        if (pick) shift = -1;
      }
    }
    if (!pick) pick = likeForLike(team, off.pos);
    if (!pick) continue;
    const minute = t0 === 45 ? 46 : rng.int(t0 + 1, t1 - 1);
    off.to = Math.max(off.from + 1, minute);
    bringOn(team, pick[0], pick[1], off.to);
    team.made++;
    team.shift += shift;
    weights.push(0);
  }
}

/** Dilim içindeki kartlar ve sakatlıklar; kartlar skora da bakar (geride kalan takım daha sert oynar). */
function incidents(rng: Rng, team: Team, t0: number, t1: number, last: number, diff: number, today: number): void {
  const heat = t0 >= 45 && diff < 0 ? 1 + Q.cardTrail * Math.min(2, -diff) : 1;
  const count = team.parts.length;
  for (let k = 0; k < count; k++) {
    const x = team.parts[k]!;
    if (!onPitch(x)) continue;
    const start = Math.max(t0, x.from);
    if (start >= t1) continue;
    const len = (t1 - start) / FULL_TIME;
    const pos = x.goalFrom >= 0 ? P.GK : x.pos;
    // Kart eğilimi: agresiflik ve sportmenlik (V3; gizli 1..20, ortası 11), tam motordaki gibi.
    const temper = (0.6 + (0.4 * x.p.attrs[A.aggression]!) / 120) * (1 + Q.cardSport * (11 - x.p.hidden[H.sportsmanship]!));
    if (x.yellow === 0) {
      // Dakikası eşit dağılan tek bir sarı kart: o ana kadar görmemiş olana koşullu olasılık.
      const base = Q.yellowPos[pos]! * temper;
      if (rng.chance(((base * len) / Math.max(0.2, 1 - (base * (start - x.from)) / FULL_TIME)) * heat)) {
        x.yellow = 1;
        const minute = rng.int(start, t1 - 1);
        if (rng.chance(Q.secondYellow)) x.due = minute < last - 1 ? rng.int(minute + 1, last - 1) : minute;
      }
    }
    if (x.due >= 0 && x.due < t1) {
      x.yellow = 2;
      x.red = true;
      leave(team, x, x.due, false);
      continue;
    }
    if (rng.chance(Q.red * len * temper)) {
      x.red = true;
      leave(team, x, rng.int(start, t1 - 1), false);
      continue;
    }
    // Sakatlık: yatkınlık, yorgunluk ve sakatlıktan yeni dönmüş olmanın (maç eksiği) riski ayrı ayrı çarpar.
    const tired = x.p.cond < 70 ? 1 + (70 - x.p.cond) / 40 : 1;
    const risk = Q.injury * len * (0.5 + x.p.hidden[H.injuryProne]! / 20) * tired * relapseFactor(x.p.back, x.p.sharp, today) * (restOf?.get(x.p) ?? 1);
    if (rng.float() < risk) {
      x.hurt = pickInjuryKind(rng);
      // Darbe alan oyuna devam eder; diğerleri çıkar (hak varsa yerine yedek girer).
      if (x.hurt !== 0) leave(team, x, rng.int(start, t1 - 1), true);
    }
  }
}

/** Takımın duruşunun gol beklentisine etkisi (logaritmik): [kendi golü, rakibin golü]. */
function posture(team: Team, t0: number, diff: number): [number, number] {
  let own = Q.shiftFor * team.shift;
  let other = Q.shiftAgainst * team.shift;
  if (t0 >= Q.planFrom && diff !== 0) {
    const risk = team.coach[0]!;
    if (diff < 0) {
      const k = Math.min(2, -diff) * (0.7 + 0.1 * risk);
      own += Q.chaseFor * k;
      other += Q.chaseAgainst * k;
    } else {
      const k = 0.7 + 0.1 * (6 - risk);
      own -= Q.holdFor * k;
      other -= Q.holdAgainst * k;
    }
  }
  return [own, other];
}

/**
 * Maçı dilim dilim oynatır; dünyaya dokunmaz. `tie`: turu belirleyen kupa maçında eşleşmenin önceki skoru
 * [ev, deplasman] (tek maçta [0, 0]); verilirse 90 dakika sonunda toplam skor eşitken uzatma oynanır.
 */
export function playQuick(
  rng: Rng, sides: readonly [QuickSide, QuickSide], coaches: readonly [readonly number[] | null, readonly number[] | null],
  maxSubs: number, edge: number, tie: readonly number[] | null, today: number, big = false, extraTime = true,
): QuickMatch {
  const teams = sides.map((side, i): Team => ({
    side,
    parts: side.eleven.map((p, k) => part(p, side.pos[k]!, 0)),
    bench: [...side.bench],
    subsLeft: Math.min(maxSubs, side.bench.length),
    planned: Math.min(rng.weightedIndex(Q.subsUsed), maxSubs, side.bench.length),
    made: 0,
    coach: coaches[i] ?? NEUTRAL,
    shift: 0,
    goals: [],
    big,
  })) as [Team, Team];
  const agg = tie ?? [0, 0];
  const lead = (s: number): number => teams[s]!.goals.length + agg[s]! - teams[1 - s]!.goals.length - agg[1 - s]!;
  const start = [teams[0].parts.length, teams[1].parts.length];
  const segment = (t0: number, t1: number, last: number, window: number, final: boolean): void => {
    const diff = [lead(0), lead(1)];
    if (t0 >= 45) for (let s = 0; s < 2; s++) coachSubs(rng, teams[s]!, t0, t1, diff[s]!, window, final, maxSubs);
    const before = [menOn(teams[0]), menOn(teams[1])];
    const gloves = [0, 0];
    for (let s = 0; s < 2; s++) {
      incidents(rng, teams[s]!, t0, t1, last, diff[s]!, today);
      gloves[s] = teams[s]!.parts.some((x) => onPitch(x) && x.goalFrom >= 0) ? 1 : 0;
    }
    const strength = ((power(teams[0], t0) - power(teams[1], t0)) * Q.strength) / 2;
    const stance = [posture(teams[0], t0, diff[0]!), posture(teams[1], t0, diff[1]!)];
    // Oyun planının karşılığı: skor duruşuna eklenir (nötr taktikte tam 0).
    for (let s = 0; s < 2; s++) {
      const style = teams[s]!.side.style;
      if (!style) continue;
      const plan = styleEffect(style, pressFresh(teams[s]!, t0), teams[1 - s]!.side.style?.open ?? 0);
      stance[s]![0] += plan[0];
      stance[s]![1] += plan[1];
    }
    // Kaleci ve sahadaki boşluklar (tam motorda ölçülmüştür; ortalaması 0).
    const keep = [keeperEffect(teams[0]), keeperEffect(teams[1])];
    const [homeShape, awayShape] = [teams[0].side.shape, teams[1].side.shape];
    const shapes = homeShape && awayShape ? [shapeEffect(homeShape, awayShape), shapeEffect(awayShape, homeShape)] : [0, 0];
    // Kalite düzeyi: iyi kadroların maçında daha çok gol olur (tam motorun ölçülen eğilimi; bkz. balance `level`).
    const half = Q.halfGoals[t0 >= 45 ? 1 : 0]! * exp(Q.level * ((power(teams[0], t0) + power(teams[1], t0)) / 2 - Q.levelMid));
    for (let s = 0; s < 2; s++) {
      const o = 1 - s;
      // Dilim içinde eksilen oyuncu yarım sayılır.
      const lost = start[s]! - (before[s]! + menOn(teams[s]!)) / 2;
      const lostOther = start[o]! - (before[o]! + menOn(teams[o]!)) / 2;
      const log = (s === 0 ? strength + edge : -strength - edge) + stance[s]![0] + stance[o]![1] + keep[o]! + shapes[s]! + Q.weatherGoal[teams[s]!.side.sky ?? 0]!
        - Q.manFor * lost + Q.manAgainst * lostOther + Q.gloves * gloves[o]!;
      const n = poisson(rng, Q.goals * exp(log) * ((t1 - t0) / FULL_TIME) * half);
      for (let g = 0; g < n; g++) teams[s]!.goals.push(rng.int(t0, t1 - 1));
    }
  };
  for (let i = 0; i + 1 < SEGMENTS.length; i++) segment(SEGMENTS[i]!, SEGMENTS[i + 1]!, FULL_TIME, i - 1, i + 2 === SEGMENTS.length);
  let reg: number[] = [];
  let end = FULL_TIME;
  if (tie && extraTime && lead(0) === 0) {
    // Uzatma: bir değişiklik hakkı daha; menajer kalan haklarını burada kullanır.
    reg = [teams[0].goals.length, teams[1].goals.length];
    end = EXTRA[EXTRA.length - 1]!;
    for (const team of teams) {
      const more = Math.min(BALANCE.cup.extraSubs, team.bench.length - team.subsLeft);
      if (more > 0) team.subsLeft += more;
      if (team.planned < team.made + team.subsLeft && rng.chance(Q.subExtra)) team.planned++;
    }
    for (let i = 0; i + 1 < EXTRA.length; i++) segment(EXTRA[i]!, EXTRA[i + 1]!, end, 1, i + 2 === EXTRA.length);
  }
  for (const team of teams) {
    for (const x of team.parts) if (onPitch(x)) x.to = end;
    team.goals.sort((a, b) => a - b);
  }
  return { parts: [teams[0].parts, teams[1].parts], goals: [teams[0].goals, teams[1].goals], reg, end };
}

/** Maçı sahada bitiren oyuncular (kaleci dahil): penaltı atışlarına bunlar çıkar. */
export function quickFinishers(parts: readonly QuickPart[], end: number): Player[] {
  return parts.filter((x) => x.to >= end && !x.red).map((x) => x.p);
}

/** Maç bittiğinde kalede duran oyuncu (yedek kaleci ya da eldiveni giyen saha oyuncusu da olabilir). */
export function quickKeeper(parts: readonly QuickPart[], end: number): Player | null {
  const x = parts.find((q) => q.to >= end && !q.red && inGoal(q));
  return x ? x.p : null;
}

/** Beceri çarpanı: ortalamada 1, üstünde doğrusal artar, altında 1/(1+x) ile azalır (hep pozitif, ucuz). */
const skillFactor = (skill: number, scale: number) => {
  const x = (skill - Q.skillMid) / scale;
  return x >= 0 ? 1 + x : 1 / (1 - x);
};
const scorerSkill = (p: Player) => {
  const a = p.attrs;
  return skillFactor(
    0.4 * a[A.finishing]! + 0.2 * a[A.offTheBall]! + 0.15 * a[A.composure]! + 0.1 * a[A.anticipation]! + 0.1 * a[A.shotPower]! + 0.05 * a[A.technique]!,
    Q.goalSkill,
  );
};
const creatorSkill = (p: Player) => {
  const a = p.attrs;
  return skillFactor(
    0.3 * a[A.passing]! + 0.25 * a[A.vision]! + 0.15 * a[A.crossing]! + 0.15 * a[A.throughBalls]! + 0.1 * a[A.technique]! + 0.05 * a[A.longPassing]!,
    Q.assistSkill,
  );
};

/** Maçın yarışma bilgisi: istatistik satırı ve kart cezası buna göre işlenir. */
interface MatchScope {
  scope: number;
  comp: number;
  disc: number;
  yellowLimit: number;
  /** Yarışmanın o sezonki kırmızı kart cezası [ikinci sarı, doğrudan] ve taşınma kuralı. */
  redBan: readonly number[];
  carryRed: boolean;
}

/**
 * Duran top golünün sahibi: belirlenmiş atıcı o dakikada sahadaysa o, değilse sahadaki en iyi duran topçu (kaleci
 * ve kaleye geçen oyuncu kendiliğinden seçilmez); kimse yoksa -1. Tam motorla aynı kural (bkz. match/engine.ts `bestSlot`).
 */
function setPieceTaker(parts: readonly QuickPart[], minute: number, preferred: number | null, penalty: boolean): number {
  let best = -1;
  let bestSkill = -1;
  for (let i = 0; i < parts.length; i++) {
    const x = parts[i]!;
    if (minute < x.from || minute >= x.to) continue;
    if (preferred !== null && x.p.id === preferred) return i;
    if (x.pos === P.GK || (x.goalFrom >= 0 && minute >= x.goalFrom)) continue;
    const a = x.p.attrs;
    // Tam motorun penaltı ve serbest vuruş becerileriyle aynı karışım (bkz. match/prepare.ts `pen`, `setp`).
    const skill = penalty
      ? a[A.penalties]! * 0.6 + a[A.composure]! * 0.2 + a[A.finishing]! * 0.1 + a[A.shotPower]! * 0.1
      : a[A.setPieces]! * 0.5 + a[A.shotPower]! * 0.15 + a[A.technique]! * 0.15 + a[A.composure]! * 0.2;
    if (skill > bestSkill) {
      bestSkill = skill;
      best = i;
    }
  }
  return best;
}

/**
 * Gollerin sahipleri: her gol, dakikasında sahada olanlar arasından mevki ve beceriye göre dağıtılır. Gollerin
 * `penGoal` payı penaltı, `freeKickGoal` payı doğrudan serbest vuruştur: bunları takımın belirlenmiş atıcısı
 * (`pens` / `freeKicks`; yoksa ya da o an sahada değilse sahadaki en iyi duran topçu) atar ve asist yazılmaz.
 */
export function quickCredits(
  rng: Rng, parts: readonly QuickPart[], minutes: readonly number[], pens: number | null = null, freeKicks: number | null = null,
): { scored: number[]; assisted: number[]; penalties: number; freeKickGoals: number } {
  const scored = new Array<number>(parts.length).fill(0);
  const assisted = new Array<number>(parts.length).fill(0);
  let penalties = 0;
  let freeKickGoals = 0;
  const finish = parts.map((x) => scorerSkill(x.p));
  const create = parts.map((x) => creatorSkill(x.p));
  const weights = new Array<number>(parts.length);
  // O dakikada oynadığı mevki: eldiveni giyen saha oyuncusu o andan sonra kalecidir.
  const posAt = (x: QuickPart, minute: number) => (x.goalFrom >= 0 && minute >= x.goalFrom ? P.GK : x.pos);
  for (const minute of minutes) {
    // Duran top golü: atıcı o dakikada sahada olanlardan seçilir (çıkan penaltıcıya gol yazılmaz).
    const kind = rng.float();
    if (kind < Q.penGoal + Q.freeKickGoal) {
      const penalty = kind < Q.penGoal;
      const taker = setPieceTaker(parts, minute, penalty ? pens : freeKicks, penalty);
      if (taker >= 0) {
        scored[taker]!++;
        if (penalty) penalties++;
        else freeKickGoals++;
        continue;
      }
    }
    // Çıkan, atılan ya da henüz girmemiş oyuncu gol atamaz, asist yapamaz.
    let total = 0;
    for (let i = 0; i < parts.length; i++) {
      const x = parts[i]!;
      weights[i] = minute >= x.from && minute < x.to ? Q.goalPos[posAt(x, minute)]! * finish[i]! : 0;
      total += weights[i]!;
    }
    if (!(total > 0)) continue;
    const scorer = rng.weightedIndex(weights);
    scored[scorer]!++;
    if (!rng.chance(Q.assistRate)) continue;
    total = 0;
    for (let i = 0; i < parts.length; i++) {
      const x = parts[i]!;
      weights[i] = i !== scorer && minute >= x.from && minute < x.to ? Q.assistPos[posAt(x, minute)]! * create[i]! : 0;
      total += weights[i]!;
    }
    if (total > 0) assisted[rng.weightedIndex(weights)]!++;
  }
  return { scored, assisted, penalties, freeKickGoals };
}

/** `from` ≤ dakika < `to` aralığına düşen gol sayısı. */
function goalsBetween(minutes: readonly number[], from: number, to: number): number {
  let n = 0;
  for (const m of minutes) if (m >= from && m < to) n++;
  return n;
}

/**
 * Oyuncunun istatistiğe yazılan dakikası: sahada kaldığı süre + o sırada oynanan uzatma dakikaları (ilk yarının
 * sonunda sahadaysa `added[0]`, normal süreyi sahada bitirdiyse `added[1]`). Tam motor dakikayı duraklamalarla
 * birlikte sayar; iki motorun sezon dakikaları böylece aynı ölçekte kalır.
 */
export function quickMinutes(x: QuickPart): number {
  const clock = Math.max(1, x.to - x.from);
  return clock + (x.from < 45 && x.to > 45 ? Q.added[0]! : 0) + (x.from < FULL_TIME && x.to >= FULL_TIME ? Q.added[1]! : 0);
}

/**
 * `outcome`: 2 kazandı, 1 berabere, 0 kaybetti (turu belirleyen kupa maçında tur atlayan kazanmış sayılır).
 * `against`: rakibin gol dakikaları (oyuncunun puanı ve gol yememe hanesi yalnızca sahada olduğu süreye bakar).
 */
function playSide(
  state: GameState, rng: Rng, club: Club, side: QuickSide, parts: readonly QuickPart[], minutes: readonly number[], against: readonly number[],
  outcome: number, ms: MatchScope,
): void {
  if (parts.length === 0) return;
  const { scored, assisted } = quickCredits(rng, parts, minutes, club.tactic.pens, club.tactic.freeKicks);
  const delta = S.moraleResult[2 - outcome]!;
  // Planın kondisyon bedeli: önde baskı ve açık oyun yorar, rölanti ve kapalı oyun korur (nötr taktikte tam 1).
  const style = side.style ?? NO_STYLE;
  const effort = 1 + Q.style.cond * clamp(Q.style.effort[0]! * style.press + Q.style.effort[1]! * style.open + Q.style.effort[2]! * style.pace, -1, 1) + Q.style.shift * (style.shift ?? 0);
  const load = effort * BALANCE.match.weather.tire[side.sky ?? 0]!;
  let best: Player | null = null;
  let bestLine: PlayerStats | null = null;
  let bestRating = 0;
  for (let i = 0; i < parts.length; i++) {
    const x = parts[i]!;
    const p = x.p;
    const clock = Math.max(1, x.to - x.from);
    const mins = quickMinutes(x);
    const share = clock / FULL_TIME;
    const weight = Math.min(1, share);
    // Oyuncu sahadayken atılan ve yenen goller: çıkan oyuncuyu (kaleci dahil) sonraki goller etkilemez.
    const forOn = goalsBetween(minutes, x.from, x.to);
    const againstOn = goalsBetween(against, x.from, x.to);
    const rating = clamp(
      Math.round(
        rng.normal(Q.rating + (p.ca - side.strength) * Q.ratingPerCa * weight + (forOn - againstOn) * Q.ratingPerGoalDiff, Q.ratingSpread * (0.5 + 0.5 * weight)) +
          scored[i]! * Q.ratingGoal + assisted[i]! * Q.ratingAssist - (x.red ? Q.ratingRed : 0),
      ),
      40, 100,
    );
    // Şut: beklenen sayı rastgele yuvarlanır (ortalama korunur); iyi bitirici biraz daha çok şut çeker.
    const shots = Math.max(scored[i]!, Math.floor(Q.shotPos[x.pos]! * share * (0.75 + 0.25 * scorerSkill(p)) + rng.float()));
    const clean = againstOn === 0 && mins >= 45 && POS_LINE[x.pos]! <= 1;
    // Kısa süre alan oyuncunun puanı sezon ortalamasına ve forma girmez (tam motorla aynı eşik).
    const counted = mins >= BALANCE.rating.minRated;
    // Sezon toplamına ve o gün forması giyilen kulüp + yarışma satırına birlikte yazılır.
    const line = statLine(p, club.id, ms.scope, ms.comp);
    recordMatch(p.stats, x.started, mins, scored[i]!, assisted[i]!, shots, x.yellow, x.red, counted ? rating : 0, clean);
    recordMatch(line, x.started, mins, scored[i]!, assisted[i]!, shots, x.yellow, x.red, counted ? rating : 0, clean);
    if (rating > bestRating) {
      best = p;
      bestLine = line;
      bestRating = rating;
    }
    const deal = p.contract;
    if (deal) {
      const bonus = (x.started ? deal.appFee : 0) + deal.goalBonus * scored[i]!;
      if (bonus > 0) spend(club, L.wages, bonus);
    }
    noteAppearance(state, p);
    // Planın fiziksel maliyeti (oyun planının yükü) ve dayanıklılık: ertesi maça bu kondisyonla girilir.
    p.cond = Math.max(1, p.cond - Math.max(1, Math.round(rng.int(Q.cond[0]!, Q.cond[1]!) * share * load * staminaFactor(p))));
    if (mins >= S.heavyMins) p.played = state.today;
    p.sharp = Math.min(100, p.sharp + Math.round(S.sharpGain * share));
    if (counted) bump(p.form, rating, 5);
    p.morale = clamp(p.morale + delta + (rating >= 75 ? 1 : rating < 60 ? -1 : 0), 0, 100);
    bookCards(p, x.yellow, x.red, ms.disc, ms.yellowLimit, ms.redBan, ms.carryRed);
    if (x.hurt >= 0) {
      const until = state.today + Math.max(1, Math.round(injuryDays(rng, x.hurt) * (p.clubId === null ? 1 : physioFactor(state.clubs[p.clubId]!))));
      if (!p.injury || p.injury.until < until) {
        recordInjury(state, p, x.hurt, until);
        p.injury = { kind: x.hurt, until };
      }
    }
  }
  if (best) best.stats.motm++;
  if (bestLine) bestLine.motm++;
}

/** Fikstürün hızlı maç akışı (dünyaya işlenmeden): kadrolar, menajerler ve eşleşme bilgisi durumdan okunur. */
export function quickMatch(state: GameState, fixture: Fixture, rng: Rng): { match: QuickMatch; sides: [QuickSide, QuickSide] } {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const rules = fixtureRules(state, fixture);
  const disc = fixtureDisc(state, fixture);
  // V4.1 / M1: YZ hocası tam motordaki gibi maç önü dizilişini ve varyantını seçer (kullanıcının taktiğine dokunulmaz).
  // M1b: tam motorla aynı fonksiyon (`preMatchShapes`): iki hoca da maçtan önceki aynı durumdan karar verir.
  const pre = preMatchShapes(state, fixture, disc);
  [home, away].forEach((club, i) => {
    const c = pre[i];
    if (c && (c.formation !== club.tactic.formation || c.variant !== club.tactic.variant)) changeFormation(club.tactic, c.formation, c.variant);
  });
  const h = quickSide(state, home, rules.bench, disc);
  const a = quickSide(state, away, rules.bench, disc);
  h.sky = a.sky = weatherOf(state, fixture);
  const edge = isNeutral(state, fixture) ? 0 : Q.home / 2;
  const tie = fixture.cup >= 0 ? tieContext(state, fixture) : null;
  const big = isBigMatch(state, fixture);
  const coach = (club: Club): number[] | null => {
    const traits = coachOf(state, club);
    return traits ? [...traits, ...(matchStyle(state, club) ?? [])] : null;
  };
  const rest = new Map<Player, number>();
  for (const [side, club] of [[h, home], [a, away]] as const) {
    for (const p of [...side.eleven, ...side.bench]) {
      const k = restRisk(state, club.id, p, state.today) * (isFriendly(fixture) ? BALANCE.friendly.injury : 1);
      if (k !== 1) rest.set(p, k);
    }
  }
  restOf = rest;
  try {
    return { match: playQuick(rng, [h, a], [coach(home), coach(away)], rules.subs, edge, tie, state.today, big, tie === null || playsExtraTime(state.cups[fixture.cup]!, fixture.round)), sides: [h, a] };
  } finally {
    restOf = null;
  }
}

/** Fikstürü hızlı sonuçla oynatır ve sonucu dünyaya işler. */
export function quickFixture(state: GameState, fixture: Fixture, expectedIncome: (club: Club) => number): void {
  const home = state.clubs[fixture.home]!;
  const away = state.clubs[fixture.away]!;
  const rng = deriveRng(state.meta.seed, 'quick', state.season, fixture.id);
  // Maça çıkmayan cezalıların cezası bir maç azalır (kadro seçilmeden önce bakılır: cezalı zaten seçilemez).
  const cards = cardRulesOf(state, fixture);
  const ms: MatchScope = {
    scope: fixtureScope(state, fixture), comp: fixtureComp(fixture), disc: fixtureDisc(state, fixture), yellowLimit: yellowLimitOf(state, fixture),
    redBan: cards.redBan, carryRed: cards.carryRed,
  };
  const disc = ms.disc;
  const banned = [home, away].flatMap((club) => squadOf(state, club).filter((p) => p.susp[disc]! > 0));
  const { match, sides } = quickMatch(state, fixture, rng);
  const [hp, ap] = match.parts;
  const hg = match.goals[0].length;
  const ag = match.goals[1].length;
  fixture.played = true;
  fixture.hg = hg;
  fixture.ag = ag;
  // V4.1 / C6.5: hızlı modelin maçı da hocanın hafızasına geçer (yalnızca sonuç).
  noteQuickMeeting(state, home, away, hg, ag);
  fixture.att = attendance(state, home, away);
  fixture.goals = [];
  applyLeagueResult(state, fixture);
  earn(home, L.tickets, matchdayIncome(state, home, fixture.att, expectedIncome(home)));
  // Penaltılara giderse maçı sahada bitirenler atar, kaleyi o an kalede duran oyuncu korur.
  const pen = (parts: readonly QuickPart[], club: Club) =>
    penSideOfPlayers(quickFinishers(parts, match.end), club.tactic.pens, quickKeeper(parts, match.end));
  applyCupResult(
    state, fixture,
    fixture.cup >= 0 ? [pen(hp, home), pen(ap, away)] : undefined,
    match.reg.length === 2 ? [hg - match.reg[0]!, ag - match.reg[1]!] : undefined,
  );
  // Moral: turu belirleyen maçta tur atlayan kazanmış sayılır (penaltılar ve toplam skor dahil).
  playSide(state, rng, home, sides[0], hp, match.goals[0], match.goals[1], stakeOutcome(state, fixture, home.id), ms);
  playSide(state, rng, away, sides[1], ap, match.goals[1], match.goals[0], stakeOutcome(state, fixture, away.id), ms);
  for (const p of banned) serveBan(p, disc);
  // Deplasman yolculuğu: maç kadrosuna (ilk 11 + kulübe) uzaklığa göre küçük bir kondisyon yükü (tam motorla aynı kural).
  applyTravel(state, fixture, home.id, [...sides[0].eleven, ...sides[0].bench]);
  applyTravel(state, fixture, away.id, [...sides[1].eleven, ...sides[1].bench]);
  // Kartlar işlendikten sonra: bu maç kupanın kuralındaki turu bitirdiyse tek sarılar silinir.
  wipeYellowsAfter(state, fixture);
}
