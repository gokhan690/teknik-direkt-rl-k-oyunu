/**
 * Rakip analizi (V4 / D11, V4.1'de tamamlandı): kullanıcının sıradaki rakibinin son maçlarından çıkan bulgular, her
 * bulgunun dayandığı gözlem (kaç maçta kaç olay; az örneklem işareti), olası bir önlem (kullanıcının taktik
 * sözlüğünde tek bir ayar ya da yalnızca tavsiye) ve o önlemin bedeli. Bedel motorun bir katsayısına doğrudan
 * bağlanabiliyorsa sayıdır (`BALANCE.match`), bağlanamıyorsa "büyüklüğü ölçülmedi" diye nitel kalır — sayı uydurulmaz.
 * Yardımcı antrenör bulgulardan birini önerir; öneri yalnızca işarettir — bu görünüm hiçbir şeyi değiştirmez, önlemi
 * kullanıcı açıkça "uygula" derse arayüz olağan `setTactic` komutuyla gönderir.
 *
 * Kaynaklar yalnızca herkesin görebildiği maçlardır (views/rivalCoach.ts ile aynı "gösterilen geçmiş" kuralı):
 * - skor ve gol kaydı (`Fixture.goals`: dakika, atan, taraf, penaltı; V4.1'den sonra oynanan tam motorlu maçlarda kafa
 *   ve doğrudan serbest vuruş da — `GOAL_TYPED` bayrağı, bkz. sim/matchday.ts),
 * - sahada gösterilen oyun (`club.shown`: diziliş, pres, pas sınıfı; analiz ekibinin bakabildiği kadar),
 * - rakibin karşılaştığı YZ hocalarının o maç için tuttuğu saha notları (`Manager.memo`, club = rakip): hangi kanattan
 *   tehlike yediler / buldular, presleri tuttu mu, maç içinde neye tepki vermek zorunda kaldılar (arkaya ara pası,
 *   merkez girişi, ikinci top, pres altında kayıp). Bunlar sahada sayılan olaylardır, rakibin ayarı değildir.
 * Rakibin şimdiki taktik nesnesi, sıradaki maç için kuracağı plan, rakip hocanın kendi hafızası ve oyuncuların gizli
 * değerleri okunmaz. Lig tipik değeri rakibin liginde bu sezon oynanmış maçlardan aynı yolla hesaplanır.
 *
 * Kayıtlarda olmayan (gösterilmez, uydurulmaz): orta sayısı, korner sayısı, duran toptan gelen pozisyon (yalnızca gol
 * bilinir; kornerden gelen gol şema v23'ten beri yazılır), savunma hattının yüksekliği, topu
 * sahanın neresinde kazandığı, kalecinin çıkıp çıkmadığı (`UNAVAILABLE`).
 */

import { BALANCE } from '../balance';
import { analysisDepth } from '../career/observe';
import { answerOf, MEMO } from '../career/coachStyle';
import { REACT } from '../match/reading';
import { isContinental } from '../comp/cup';
import { nextMatchOf } from '../model/friendly';
import type { Club, CoachMemo, Fixture, GameState, Tactic } from '../model/state';
import { assistantSkill, SKILL } from '../staff/staff';
import { findPlayer } from '../world/lookup';
import { clubRef, joinName, type ClubRef } from './common';
import { fixtureView, type FixtureView } from './comp';

const K = BALANCE.rivalAnalysis;
const M = BALANCE.match;
const STRIDE = 3;

/** Gol üçlüsünün bayrakları (sim/matchday.ts): 1 deplasman, 2 penaltı, 4 kendi kalesine, 8 türü yazılı, 16 kafa, 32 doğrudan serbest vuruş,
 * 64 kornerden, 128 kornerden olup olmadığı biliniyor (şema v23'ten sonra oynanan maç). */
export const GOAL_FLAG = { away: 1, pen: 2, own: 4, typed: 8, header: 16, freeKick: 32, corner: 64, cornerKnown: 128 } as const;

/** Bulgu türleri (arayüz anahtarı `rivalAnalysis.finding.<key>`). Sıra kayıtla ilgisizdir; yalnızca görünümde kullanılır. */
export const FINDING = {
  scoresMany: 0, concedesMany: 1, lateGoals: 2, lateConcedes: 3, pressHigh: 4, pressLow: 5, longBall: 6, shortPass: 7, topScorer: 8,
  flankAttack: 9, flankWeak: 10, setPieceFor: 11, setPieceAgainst: 12, aerialFor: 13, aerialAgainst: 14, behind: 15, central: 16,
  secondBalls: 17, pressWins: 18, beatsPress: 19, strugglesPress: 20, leadSlips: 21, comeback: 22, cornerFor: 23, cornerAgainst: 24, busy: 25,
} as const;
export const FINDING_KEYS = [
  'scoresMany', 'concedesMany', 'lateGoals', 'lateConcedes', 'pressHigh', 'pressLow', 'longBall', 'shortPass', 'topScorer',
  'flankAttack', 'flankWeak', 'setPieceFor', 'setPieceAgainst', 'aerialFor', 'aerialAgainst', 'behind', 'central',
  'secondBalls', 'pressWins', 'beatsPress', 'strugglesPress', 'leadSlips', 'comeback',
  'cornerFor', 'cornerAgainst', 'busy',
] as const;

/**
 * Bulgunun dayanağı (arayüz `rivalAnalysis.obs.<source>`): `score` herkese açık skorlar (gol), `goals` dakikası ve atanı
 * bilinen goller, `typed` türü yazılı goller, `state` skor durumuna göre maçlar (öndeyken / gerideyken), `shown` sahada
 * gösterilen oyun (izlenen maç), `notes` rakiplerinin hocalarının saha notu olan maçlar, `corners` kornerden olup olmadığı
 * yazılı goller, `calendar` maç takvimi.
 */
export type FindingSource = 'score' | 'goals' | 'typed' | 'state' | 'shown' | 'notes' | 'corners' | 'calendar';

/** Kayıtlarda bulunmayan, bu yüzden bulgu üretilmeyen gözlemler (arayüz `rivalAnalysis.unavailable.<key>`). */
export const UNAVAILABLE = ['crosses', 'corners', 'chances', 'defLine', 'winZone', 'keeper'] as const;

/** Önlemin değiştirdiği taktik ayarı: yalnızca `Tactic` üzerindeki tek bir sayısal talimat (`pieces.` duran top düzeni). */
export type MeasureField = 'mentality' | 'tempo' | 'width' | 'pressing' | 'defLine' | 'passing' | 'flank' | 'timeWasting' | 'guard' | 'pieces.def' | 'pieces.men';

export interface RivalMeasure {
  /** `rivalAnalysis.measure.<key>`. */
  key: string;
  /** Değişecek ayar; null: tek ayara bağlanamayan tavsiye (kadro, mevki talimatı, duran top) — uygulama düğmesi yok. */
  field: MeasureField | null;
  value: number;
  /** Kullanıcının kalıcı taktiğinde bu ayar zaten bu değerde mi (tavsiyede hep false). */
  applied: boolean;
  /** Şimdiki değerden kaç basamak (tavsiyede 0). */
  steps: number;
}

export interface RivalRisk {
  /** `rivalAnalysis.risk.<key>`. */
  key: string;
  /** Sayılar motorun katsayısından (`coef`, BALANCE içindeki yol); nitel bedelde boş. */
  params: Record<string, number>;
  /** true: büyüklük `coef` katsayısından doğrudan; false: büyüklüğü ölçülmedi (arayüz bunu söyler). */
  measured: boolean;
  coef: string;
}

export interface RivalFinding {
  kind: number;
  key: (typeof FINDING_KEYS)[number];
  /** Rakibin değeri ve lig tipik değeri: oranlarda maç başına ×100, paylarda yüzde. */
  value: number;
  typical: number;
  unit: 'rate' | 'share';
  /** Lig tipik değerinden sapma (%; tabanı `floorRate` / `floorShare` ile sınırlı). */
  dev: number;
  /** Dayanak: kaç maça bakıldı, kaçında görüldü / kaç olay (gol), kaynağı. */
  matches: number;
  events: number;
  source: FindingSource;
  /**
   * Az örneklem (maç sonu ekranıyla aynı kural, `BALANCE.postMatch.minEvents`): `thin` maçtan azına dayanıyor ya da
   * olay sayan bulguda olay sayısı `minEvents` altında. Arayüz kesin konuşmaz.
   */
  thin: boolean;
  /** Oyuncuya bağlı bulguda (tek golcü, en iyi kafacı) oyuncu (yoksa -1 / boş) ve kanadı (rakibin bakışıyla 0 sol, 2 sağ; merkez 1). */
  player: number;
  playerName: string;
  lane: number;
  /** Kullanıcının şimdiki taktiğine göre önem (%, 100 nötr) ve sıralama puanı (sapma × kanıt × önem). */
  relevance: number;
  score: number;
  measure: RivalMeasure;
  risk: RivalRisk;
}

/** Yardımcının durumu: 0 yardımcı yok ya da öneri verecek nitelikte değil, 1 öneri var, 2 kanıt zayıf (iyi yardımcı öneri vermez), 3 önerilecek önlem kalmadı. */
export const ADVICE = { none: 0, suggest: 1, thin: 2, nothing: 3 } as const;

export interface RivalAnalysisView {
  fixture: FixtureView;
  opponent: ClubRef;
  /** Rakibin bakılan oynanmış maç sayısı (0: kayıt yok, bulgu da yok). */
  matches: number;
  /** Sahada gösterilen oyundan bakılabilen maç sayısı (analiz ekibine bağlı). */
  shown: number;
  /** Dakikası bilinen (tam motorla oynanmış) maç, türü yazılı gollü maç ve rakip hocanın saha notu olan maç sayısı. */
  detailed: number;
  typed: number;
  notes: number;
  /** En önemli en çok üç bulgu (her biri ayrı bir ayarı değiştirir). */
  findings: RivalFinding[];
  /** Eşiği geçen öbür bulgular (alt sayfada; sıralama aynı). */
  more: RivalFinding[];
  /** Yardımcının önerdiği bulgu (findings indeksi; yoksa -1), durumu (`ADVICE`) ve niteliği (0..20). */
  suggest: number;
  advice: number;
  assistant: number;
  /** Sıradaki maç için ayrı bir plan kurulu: kalıcı taktiğe uygulanan önlem o maçta geçerli olmaz. */
  oneOff: boolean;
  /** "Geç gol" sayılan dakika (metin parametresi). */
  lateFrom: number;
  /** Rakibin takvim yükü (maç takviminden; bulgu eşiğine bakılmaz). */
  load: RivalLoad;
  /** Kayıtlarda olmadığı için bakılamayan gözlemler. */
  unavailable: string[];
}

/** Rakibin yorgunluğu: herkesin bildiği maç takviminden. */
export interface RivalLoad {
  /** Son maçından bu maça kaç gün dinlenmiş olacak (bilinmiyorsa -1). */
  rest: number;
  /** Bu maçtan önceki `loadDays` günde oynadığı (oynayacağı) maç sayısı ve ligindeki ortalama ×10. */
  recent: number;
  typical: number;
  days: number;
  /** En yakın kıta kupası maçı: bu maçtan kaç gün önce (eksi) ya da sonra (artı); yakında yoksa 0. */
  euro: number;
}

interface Candidate {
  kind: number;
  value: number;
  typical: number;
  unit: 'rate' | 'share';
  matches: number;
  events: number;
  source: FindingSource;
  player: number;
  lane: number;
}

function deviation(c: Candidate): number {
  const floor = c.unit === 'rate' ? K.floorRate : K.floorShare;
  return Math.round(((c.value - c.typical) * 100) / Math.max(c.typical, floor));
}

const sideOf = (flags: number): number => flags & GOAL_FLAG.away;
const ownGoal = (flags: number): boolean => (flags & GOAL_FLAG.own) !== 0;
/** Gol listesi skorla tutarlıysa (tam motor) dakika ve golcü bilinir; hızlı sonuçta liste boştur. */
const detailed = (f: Fixture): boolean => f.goals.length / STRIDE === f.hg + f.ag;
/** Bütün golleri türü yazılı maç (V4.1 sonrası tam motor). Golsüz maç tür bakımından bilgi taşımaz. */
const typed = (f: Fixture): boolean => {
  if (!detailed(f) || f.goals.length === 0) return false;
  for (let i = 2; i < f.goals.length; i += STRIDE) if ((f.goals[i]! & GOAL_FLAG.typed) === 0) return false;
  return true;
};

/** Mevkinin kanadı (rakibin bakışıyla): 0 sol, 2 sağ, 1 merkez. POS sırası: GK DL DC DR WBL WBR DM ML MC MR AML AMC AMR ST. */
const LANE_OF_POS = [1, 0, 1, 2, 0, 2, 1, 0, 1, 2, 0, 1, 2, 1];

function laneOf(state: GameState, id: number): number {
  const p = findPlayer(state, id);
  if (!p) return 1;
  let best = 0;
  for (let i = 1; i < p.pos.length; i++) if (p.pos[i]! > p.pos[best]!) best = i;
  return LANE_OF_POS[best] ?? 1;
}

/** Kulübün maçları (eskiden yeniye) ve bakılan son `window` tanesi. */
function recentOf(state: GameState, club: number): Fixture[] {
  const all: Fixture[] = [];
  for (const f of state.fixtures) {
    if (f.played && f.home >= 0 && f.away >= 0 && (f.home === club || f.away === club)) all.push(f);
  }
  return all.slice(Math.max(0, all.length - K.window));
}

/** Kulübün gollerinde en çok gol atan oyuncu [oyuncu, gol, toplam gol (kendi kalesine hariç)]; `mask` verilirse yalnızca o bayraklı goller. */
function topScorer(fixtures: readonly Fixture[], club: number, mask = 0): [number, number, number] {
  const ids: number[] = [];
  const counts: number[] = [];
  let total = 0;
  for (const f of fixtures) {
    if ((f.home !== club && f.away !== club) || !detailed(f)) continue;
    const side = f.home === club ? 0 : 1;
    for (let i = 0; i < f.goals.length; i += STRIDE) {
      const flags = f.goals[i + 2]!;
      if (sideOf(flags) !== side || ownGoal(flags) || (mask !== 0 && (flags & mask) === 0)) continue;
      const id = f.goals[i + 1]!;
      total++;
      const at = ids.indexOf(id);
      if (at < 0) {
        ids.push(id);
        counts.push(1);
      } else counts[at]!++;
    }
  }
  let best = -1;
  for (let i = 0; i < ids.length; i++) {
    if (best < 0 || counts[i]! > counts[best]! || (counts[i] === counts[best] && ids[i]! < ids[best]!)) best = i;
  }
  return best < 0 ? [-1, 0, total] : [ids[best]!, counts[best]!, total];
}

// ---------------------------------------------------------------------------------------------
// Bir kulübün kayıtlardan çıkan sayımları (rakip için ve lig tipik değeri için aynı fonksiyon)

/** Rakibe dair saha notları: `kulüp:gün` → o gün o kulübün rakibinin hocasının yazdıkları. */
type NoteIndex = Map<string, CoachMemo[]>;

function noteIndex(state: GameState): NoteIndex {
  const index: NoteIndex = new Map();
  for (const manager of state.managers) {
    for (const m of manager.memo ?? []) {
      const key = `${m.club}:${m.day}`;
      const list = index.get(key);
      if (list) list.push(m);
      else index.set(key, [m]);
    }
  }
  return index;
}

interface Tally {
  /** Skor: maç, attığı, yediği. */
  n: number;
  gf: number;
  ga: number;
  /** Dakikası bilinen maç; geç gol (attığı / yediği) ve tümü. */
  det: number;
  lateFor: number;
  allFor: number;
  lateAg: number;
  allAg: number;
  /** Skor durumu: `lateFrom` dakikasında önde olduğu maç ve sonra gol yediği; geride olduğu maç ve sonra attığı. */
  led: number;
  slipped: number;
  trailed: number;
  replied: number;
  /** Türü yazılı goller: maç; attığı ve yediği gollerde duran top (penaltı + doğrudan serbest vuruş) ve kafa. */
  typ: number;
  tFor: number;
  tAg: number;
  spFor: number;
  spAg: number;
  hdFor: number;
  hdAg: number;
  /** Kornerden olup olmadığı yazılı goller: maç; attığı ve yediği; bunların kornerden gelenleri. */
  ck: number;
  cFor: number;
  cAg: number;
  ckFor: number;
  ckAg: number;
  /** Saha notlu maç ve notlar: rakibin hangi kanadından tehlike yendi / bulundu (rakibin bakışıyla [sol, orta, sağ]). */
  notes: number;
  hurtL: number[];
  hitL: number[];
  pressHeld: number;
  pressBroken: number;
  behind: number;
  central: number;
  seconds: number;
  pressLoss: number;
}

function tally(state: GameState, club: number, notes: NoteIndex): { t: Tally; recent: Fixture[] } {
  const recent = recentOf(state, club);
  const t: Tally = {
    n: recent.length, gf: 0, ga: 0, det: 0, lateFor: 0, allFor: 0, lateAg: 0, allAg: 0, led: 0, slipped: 0, trailed: 0, replied: 0,
    typ: 0, tFor: 0, tAg: 0, spFor: 0, spAg: 0, hdFor: 0, hdAg: 0, ck: 0, cFor: 0, cAg: 0, ckFor: 0, ckAg: 0, notes: 0, hurtL: [0, 0, 0], hitL: [0, 0, 0],
    pressHeld: 0, pressBroken: 0, behind: 0, central: 0, seconds: 0, pressLoss: 0,
  };
  for (const f of recent) {
    const side = f.home === club ? 0 : 1;
    t.gf += side === 0 ? f.hg : f.ag;
    t.ga += side === 0 ? f.ag : f.hg;
    if (detailed(f)) {
      t.det++;
      const isTyped = typed(f);
      if (isTyped) t.typ++;
      const corners = isTyped && (f.goals[2]! & GOAL_FLAG.cornerKnown) !== 0;
      if (corners) t.ck++;
      let before = 0;
      let lateFor = 0;
      let lateAg = 0;
      for (let i = 0; i < f.goals.length; i += STRIDE) {
        const flags = f.goals[i + 2]!;
        const ours = sideOf(flags) === side;
        const late = f.goals[i]! >= K.lateFrom;
        if (ours) {
          t.allFor++;
          if (late) lateFor++;
        } else {
          t.allAg++;
          if (late) lateAg++;
        }
        if (!late) before += ours ? 1 : -1;
        if (isTyped) {
          const sp = (flags & (GOAL_FLAG.pen | GOAL_FLAG.freeKick)) !== 0;
          const hd = (flags & GOAL_FLAG.header) !== 0;
          if (corners) {
            const ck = (flags & GOAL_FLAG.corner) !== 0 ? 1 : 0;
            if (ours) {
              t.cFor++;
              t.ckFor += ck;
            } else {
              t.cAg++;
              t.ckAg += ck;
            }
          }
          if (ours) {
            t.tFor++;
            if (sp) t.spFor++;
            if (hd) t.hdFor++;
          } else {
            t.tAg++;
            if (sp) t.spAg++;
            if (hd) t.hdAg++;
          }
        }
      }
      t.lateFor += lateFor;
      t.lateAg += lateAg;
      if (before > 0) {
        t.led++;
        if (lateAg > 0) t.slipped++;
      } else if (before < 0) {
        t.trailed++;
        if (lateFor > 0) t.replied++;
      }
      // Rakibinin hocasının bu maç için yazdığı notlar (kulüp = bu kulüp, gün = maç günü).
      const list = notes.get(`${club}:${f.day}`);
      if (list && list.length > 0) {
        t.notes++;
        let behind = false;
        let central = false;
        let seconds = false;
        let loss = false;
        for (const m of list) {
          // Notu tutanın bakışıyla sol (0) bu kulübün sağıdır (2).
          if (m.kind === MEMO.guard && m.value !== 1) t.hurtL[2 - m.value]!++;
          else if (m.kind === MEMO.attack && m.value !== 1) t.hitL[2 - m.value]!++;
          else if (m.kind === MEMO.press) {
            if (m.value > 0) t.pressHeld++;
            else t.pressBroken++;
          } else if (m.kind === MEMO.answer) {
            const a = answerOf(m.value);
            if (a.kind === REACT.behind) behind = true;
            else if (a.kind === REACT.centre && a.flavour === 2) seconds = true;
            else if (a.kind === REACT.centre || a.kind === REACT.playmaker) central = true;
            else if (a.kind === REACT.press) loss = true;
          }
        }
        if (behind) t.behind++;
        if (central) t.central++;
        if (seconds) t.seconds++;
        if (loss) t.pressLoss++;
      }
    }
  }
  return { t, recent };
}

interface LeagueBase {
  /** Takım-maç başına gol ×100; geç gol payı (%); tek golcü payı (%); bilinmiyorsa -1. */
  rate: number;
  late: number;
  top: number;
  /** Sahada gösterilen pres 3 / pres 1 / uzun / kısa payı (%); kayıt yoksa -1. */
  press3: number;
  press1: number;
  long: number;
  short: number;
  /** Önde girilen son dakikalarda gol yeme, geride girilende gol atma payı (%). */
  slip: number;
  reply: number;
  /** Türü yazılı gollerde duran top ve kafa payı (%; atılan ve yenen gol aynı havuz). */
  setPiece: number;
  header: number;
  /** Kornerden gol payı (%). */
  corner: number;
  /** Notlu maçlarda bir kanattan tehlike yeme / bulunma, pres tutma / kırılma, tepki türleri payı (%). */
  hurtLane: number;
  hitLane: number;
  held: number;
  broken: number;
  behind: number;
  central: number;
  seconds: number;
  pressLoss: number;
}

function leagueBase(state: GameState, comp: number, notes: NoteIndex): LeagueBase {
  let goals = 0;
  let teamMatches = 0;
  let known = 0;
  let late = 0;
  const games: Fixture[] = [];
  for (const f of state.fixtures) {
    if (!f.played || f.comp !== comp || f.home < 0 || f.away < 0) continue;
    games.push(f);
    goals += f.hg + f.ag;
    teamMatches += 2;
    if (!detailed(f)) continue;
    for (let i = 0; i < f.goals.length; i += STRIDE) {
      known++;
      if (f.goals[i]! >= K.lateFrom) late++;
    }
  }
  let topSum = 0;
  let topN = 0;
  let press3 = 0;
  let press1 = 0;
  let long = 0;
  let short = 0;
  let shownN = 0;
  const sum: Tally = {
    n: 0, gf: 0, ga: 0, det: 0, lateFor: 0, allFor: 0, lateAg: 0, allAg: 0, led: 0, slipped: 0, trailed: 0, replied: 0,
    typ: 0, tFor: 0, tAg: 0, spFor: 0, spAg: 0, hdFor: 0, hdAg: 0, ck: 0, cFor: 0, cAg: 0, ckFor: 0, ckAg: 0, notes: 0, hurtL: [0, 0, 0], hitL: [0, 0, 0],
    pressHeld: 0, pressBroken: 0, behind: 0, central: 0, seconds: 0, pressLoss: 0,
  };
  for (const club of state.clubs) {
    if (club.comp !== comp) continue;
    const [, top, total] = topScorer(games, club.id);
    if (total >= K.minGoals) {
      topSum += (top * 100) / total;
      topN++;
    }
    for (let i = 0; i + STRIDE <= club.shown.length; i += STRIDE) {
      shownN++;
      if (club.shown[i + 1] === 3) press3++;
      if (club.shown[i + 1] === 1) press1++;
      if (club.shown[i + 2] === 3) long++;
      if (club.shown[i + 2] === 1) short++;
    }
    const { t } = tally(state, club.id, notes);
    sum.led += t.led;
    sum.slipped += t.slipped;
    sum.trailed += t.trailed;
    sum.replied += t.replied;
    sum.tFor += t.tFor;
    sum.spFor += t.spFor;
    sum.hdFor += t.hdFor;
    sum.cFor += t.cFor;
    sum.ckFor += t.ckFor;
    sum.notes += t.notes;
    sum.hurtL[0]! += t.hurtL[0]! + t.hurtL[2]!;
    sum.hitL[0]! += t.hitL[0]! + t.hitL[2]!;
    sum.pressHeld += t.pressHeld;
    sum.pressBroken += t.pressBroken;
    sum.behind += t.behind;
    sum.central += t.central;
    sum.seconds += t.seconds;
    sum.pressLoss += t.pressLoss;
  }
  const pct = (n: number, of: number) => (of > 0 ? Math.round((n * 100) / of) : -1);
  return {
    rate: teamMatches > 0 ? Math.round((goals * 100) / teamMatches) : -1,
    late: pct(late, known),
    top: topN > 0 ? Math.round(topSum / topN) : -1,
    press3: pct(press3, shownN), press1: pct(press1, shownN), long: pct(long, shownN), short: pct(short, shownN),
    slip: pct(sum.slipped, sum.led),
    reply: pct(sum.replied, sum.trailed),
    // Her gol bir takımın attığı, öbürünün yediğidir: atılan goller havuzu yeter.
    setPiece: pct(sum.spFor, sum.tFor),
    header: pct(sum.hdFor, sum.tFor),
    corner: pct(sum.ckFor, sum.cFor),
    // Bir kanat: iki kanadın toplamının yarısı (notlu maç başına).
    hurtLane: sum.notes > 0 ? Math.round((sum.hurtL[0]! * 100) / (2 * sum.notes)) : -1,
    hitLane: sum.notes > 0 ? Math.round((sum.hitL[0]! * 100) / (2 * sum.notes)) : -1,
    held: pct(sum.pressHeld, sum.notes),
    broken: pct(sum.pressBroken, sum.notes),
    behind: pct(sum.behind, sum.notes),
    central: pct(sum.central, sum.notes),
    seconds: pct(sum.seconds, sum.notes),
    pressLoss: pct(sum.pressLoss, sum.notes),
  };
}

// ---------------------------------------------------------------------------------------------
// Önlem ve bedeli

interface MeasureSpec {
  key: string;
  field: MeasureField | null;
  value: number;
  risk: RivalRisk;
}

const measured = (key: string, coef: string, params: Record<string, number>): RivalRisk => ({ key, params, measured: true, coef });
const unmeasured = (key: string): RivalRisk => ({ key, params: {}, measured: false, coef: '' });

/** Rakibin kanadına (rakibin bakışıyla 0 sol, 2 sağ) karşı kendi bakışımızla kanat ayarı: rakibin solu bizim sağımız (2). */
const ourSide = (lane: number): number => (lane === 0 ? 2 : 1);

/**
 * Bulgu türünün önlemi ve önlemin bedeli. Sayısal bedeller maç motorunun doğrudan katsayılarıdır (yüzde ya da puan,
 * basamak başına); katsayısı olmayan bedel nitel kalır ve "ölçülmedi" diye işaretlenir.
 */
function measureFor(kind: number, lane: number): MeasureSpec {
  const pct = (x: number) => Math.round(x * 100);
  const permille = (x: number) => Math.round(x * 1000);
  switch (kind) {
    case FINDING.scoresMany:
      return { key: 'cautious', field: 'mentality', value: 2, risk: measured('fewerForward', 'match.mentalityForward', { pct: pct(M.mentalityForward) }) };
    case FINDING.concedesMany:
    case FINDING.leadSlips:
      // Oyun anlayışı basamağı başına rakibin kontrada ileri pas başarısına eklenen pay (counterLine × 0,5).
      return { key: 'bolder', field: 'mentality', value: 4, risk: measured('caughtForward', 'match.counterLine', { permille: permille(M.counterLine * 0.5) }) };
    case FINDING.lateGoals:
    case FINDING.comeback:
      return { key: 'waste', field: 'timeWasting', value: 3, risk: measured('wasteForward', 'match.wasteForward', { pct: pct(M.wasteForward) }) };
    case FINDING.lateConcedes:
      return { key: 'tempoUp', field: 'tempo', value: 3, risk: measured('tempoRisk', 'match.tempoRisk', { permille: permille(M.tempoRisk) }) };
    case FINDING.pressHigh:
    case FINDING.pressWins:
      return { key: 'direct', field: 'passing', value: 3, risk: measured('possession', 'match.longBase', { pct: pct(M.longBase) }) };
    case FINDING.pressLow:
      return { key: 'short', field: 'passing', value: 1, risk: unmeasured('slowBuild') };
    case FINDING.longBall:
    case FINDING.behind:
      return { key: 'deepLine', field: 'defLine', value: 1, risk: measured('deepLine', 'match.tact.lineGap', { permille: permille(M.tact.lineGap) }) };
    case FINDING.shortPass:
    case FINDING.strugglesPress:
      return { key: 'pressUp', field: 'pressing', value: 3, risk: measured('pressCost', 'match.fatiguePress', { pct: pct(M.fatiguePress) }) };
    case FINDING.beatsPress:
      return { key: 'pressDown', field: 'pressing', value: 1, risk: measured('pressLess', 'match.pressWeight', { pct: pct(M.pressWeight) }) };
    case FINDING.topScorer:
    case FINDING.flankAttack:
      if (lane !== 1) {
        const key = kind === FINDING.topScorer ? 'guard' : 'guardFlank';
        return { key, field: 'guard', value: ourSide(lane), risk: measured('openFlank', 'match.guardFlank', { pct: pct(M.guardFlank[1]) }) };
      }
      return { key: 'deepLine', field: 'defLine', value: 1, risk: measured('deepLine', 'match.tact.lineGap', { permille: permille(M.tact.lineGap) }) };
    case FINDING.flankWeak:
      return { key: 'flank', field: 'flank', value: ourSide(lane), risk: unmeasured('predictable') };
    case FINDING.central:
      // Dar savunma merkezi kapatır, kanadı bırakır: kanat pasının başarısı basamak başına widthDefence kadar artar.
      return { key: 'narrow', field: 'width', value: 1, risk: measured('wideOpen', 'match.widthDefence', { permille: permille(M.widthDefence) }) };
    case FINDING.aerialAgainst:
      // Geniş oyun orta ağırlığını artırır; bedeli savunurken merkezin açılması (aynı katsayı, ters yön).
      return { key: 'wide', field: 'width', value: 3, risk: measured('centreOpen', 'match.widthDefence', { permille: permille(M.widthDefence) }) };
    case FINDING.aerialFor:
      return { key: 'aerialXI', field: null, value: 0, risk: unmeasured('aerialXI') };
    case FINDING.setPieceFor:
      return { key: 'fouls', field: null, value: 0, risk: unmeasured('fouls') };
    case FINDING.setPieceAgainst:
      return { key: 'takers', field: null, value: 0, risk: unmeasured('takers') };
    case FINDING.cornerFor:
      return { key: 'cornerMan', field: 'pieces.def', value: 1, risk: measured('nearPost', 'match.pieces.edge', { pct: pct(M.pieces.edge[1]![1]!) }) };
    case FINDING.cornerAgainst:
      return { key: 'cornerMany', field: 'pieces.men', value: 2, risk: measured('breakOut', 'match.pieces.breakOut', { pct: pct(M.pieces.breakOut) }) };
    case FINDING.busy:
      return { key: 'tempoTire', field: 'tempo', value: 3, risk: measured('tempoRisk', 'match.tempoRisk', { permille: permille(M.tempoRisk) }) };
    case FINDING.secondBalls:
      return { key: 'tracking', field: null, value: 0, risk: unmeasured('tracking') };
    default:
      throw new Error(`rivalAnalysis: bilinmeyen bulgu ${kind}`);
  }
}

/**
 * Bulgunun kullanıcının şimdiki taktiğine göre önemi (%, 100 nötr): önlemin hedef aldığı açık kullanıcının taktiğinde
 * zaten varsa (ör. önde hat + arkaya ara pası oynayan rakip) yükselir; önlem zaten uygulanmışsa düşer.
 */
function relevanceOf(kind: number, lane: number, t: Tactic, applied: boolean): number {
  if (applied) return 50;
  const F = FINDING;
  switch (kind) {
    case F.scoresMany: return t.mentality >= 4 ? 150 : 100;
    case F.concedesMany: case F.leadSlips: return t.mentality <= 2 ? 150 : 100;
    case F.lateGoals: case F.comeback: return t.timeWasting === 1 ? 130 : 100;
    case F.cornerFor: return t.pieces.def === 2 ? 130 : 100;
    case F.cornerAgainst: return t.pieces.att === 3 || t.pieces.men === 1 ? 70 : 100;
    case F.lateConcedes: case F.busy: return t.tempo <= 2 ? 120 : 100;
    case F.pressHigh: case F.pressWins: return t.passing === 1 ? 150 : 100;
    case F.pressLow: return t.passing === 3 ? 130 : 100;
    case F.longBall: case F.behind: case F.secondBalls: return t.defLine === 3 || t.offsideTrap === 1 ? 150 : 100;
    case F.shortPass: case F.strugglesPress: return t.pressing === 1 ? 130 : 100;
    case F.beatsPress: return t.pressing === 3 ? 150 : 100;
    case F.topScorer: case F.flankAttack: return lane !== 1 && t.flank === ourSide(lane) ? 130 : 100;
    case F.central: return t.width === 3 ? 150 : 100;
    case F.aerialAgainst: return t.width === 1 ? 130 : 100;
    default: return 100;
  }
}

/** Kanıtın gücü (%): bakılan maçın pencereye oranı; az örneklem yarıya iner. */
function evidenceOf(matches: number, thin: boolean): number {
  const base = Math.round((Math.min(matches, K.window) * 100) / K.window);
  return thin ? Math.round(base / 2) : base;
}

/** Olay (gol) sayan dayanaklar: az örneklemde olay sayısına da bakılır (maç sonu ekranının kuralı). */
const EVENT_SOURCES: readonly FindingSource[] = ['score', 'goals', 'typed', 'corners'];

/** Kulübün `day` gününden önceki `K.loadDays` gündeki maç sayısı (oynanmış ya da takvimde). */
function gamesBefore(state: GameState, club: number, day: number): number {
  let n = 0;
  for (const f of state.fixtures) if ((f.home === club || f.away === club) && f.day < day && f.day >= day - K.loadDays) n++;
  return n;
}

function loadOf(state: GameState, opp: Club, fixture: Fixture): RivalLoad {
  let last = -1;
  let euro = 0;
  const near = BALANCE.rotation.gapDays;
  for (const f of state.fixtures) {
    if (f.id === fixture.id || (f.home !== opp.id && f.away !== opp.id)) continue;
    const gap = f.day - fixture.day;
    if (gap < 0 && f.day > last) last = f.day;
    if (gap === 0 || Math.abs(gap) > near || f.cup < 0 || !isContinental(state.cups[f.cup]!)) continue;
    if (euro === 0 || Math.abs(gap) < Math.abs(euro)) euro = gap;
  }
  const league = state.clubs.filter((c) => c.comp === opp.comp);
  const sum = league.reduce((n, c) => n + gamesBefore(state, c.id, fixture.day), 0);
  return {
    rest: last < 0 ? -1 : fixture.day - last,
    recent: gamesBefore(state, opp.id, fixture.day),
    typical: Math.round((sum * 10) / Math.max(1, league.length)),
    days: K.loadDays,
    euro,
  };
}

function candidates(state: GameState, user: Club, opp: Club, load: RivalLoad): { list: Candidate[]; matches: number; shown: number; det: number; typ: number; notes: number } {
  const notes = noteIndex(state);
  const { t, recent } = tally(state, opp.id, notes);
  const n = recent.length;
  const base = leagueBase(state, opp.comp, notes);
  const list: Candidate[] = [];
  const none = { player: -1, lane: 1 };
  const share = (x: number, of: number) => Math.round((x * 100) / of);

  // Gol oranları: herkese açık skorlar.
  if (n > 0 && base.rate >= 0) {
    list.push({ kind: FINDING.scoresMany, value: Math.round((t.gf * 100) / n), typical: base.rate, unit: 'rate', matches: n, events: t.gf, source: 'score', ...none });
    list.push({ kind: FINDING.concedesMany, value: Math.round((t.ga * 100) / n), typical: base.rate, unit: 'rate', matches: n, events: t.ga, source: 'score', ...none });
  }

  // Geç goller, skor durumuna göre son dakikalar ve tek golcü: dakikası ve atanı bilinen goller.
  if (base.late >= 0 && t.allFor >= K.minGoals) {
    list.push({ kind: FINDING.lateGoals, value: share(t.lateFor, t.allFor), typical: base.late, unit: 'share', matches: t.det, events: t.lateFor, source: 'goals', ...none });
  }
  if (base.late >= 0 && t.allAg >= K.minGoals) {
    list.push({ kind: FINDING.lateConcedes, value: share(t.lateAg, t.allAg), typical: base.late, unit: 'share', matches: t.det, events: t.lateAg, source: 'goals', ...none });
  }
  if (base.slip >= 0 && t.led >= K.minGoals && t.slipped > 0) {
    list.push({ kind: FINDING.leadSlips, value: share(t.slipped, t.led), typical: base.slip, unit: 'share', matches: t.led, events: t.slipped, source: 'state', ...none });
  }
  if (base.reply >= 0 && t.trailed >= K.minGoals && t.replied > 0) {
    list.push({ kind: FINDING.comeback, value: share(t.replied, t.trailed), typical: base.reply, unit: 'share', matches: t.trailed, events: t.replied, source: 'state', ...none });
  }
  const known = recent.filter(detailed);
  const [scorer, top, total] = topScorer(known, opp.id);
  if (base.top >= 0 && scorer >= 0 && top >= K.minGoals) {
    const s = share(top, total);
    if (s >= K.topShare) {
      list.push({ kind: FINDING.topScorer, value: s, typical: base.top, unit: 'share', matches: known.length, events: top, source: 'goals', player: scorer, lane: laneOf(state, scorer) });
    }
  }

  // Türü yazılı goller: duran top (penaltı + doğrudan serbest vuruş) ve kafa; en iyi kafacı.
  if (base.setPiece >= 0) {
    if (t.tFor >= K.minGoals && t.spFor > 0) list.push({ kind: FINDING.setPieceFor, value: share(t.spFor, t.tFor), typical: base.setPiece, unit: 'share', matches: t.typ, events: t.spFor, source: 'typed', ...none });
    if (t.tAg >= K.minGoals && t.spAg > 0) list.push({ kind: FINDING.setPieceAgainst, value: share(t.spAg, t.tAg), typical: base.setPiece, unit: 'share', matches: t.typ, events: t.spAg, source: 'typed', ...none });
  }
  if (base.header >= 0) {
    if (t.tFor >= K.minGoals && t.hdFor > 0) {
      const [head] = topScorer(recent.filter(typed), opp.id, GOAL_FLAG.header);
      list.push({ kind: FINDING.aerialFor, value: share(t.hdFor, t.tFor), typical: base.header, unit: 'share', matches: t.typ, events: t.hdFor, source: 'typed', player: head, lane: head >= 0 ? laneOf(state, head) : 1 });
    }
    if (t.tAg >= K.minGoals && t.hdAg > 0) list.push({ kind: FINDING.aerialAgainst, value: share(t.hdAg, t.tAg), typical: base.header, unit: 'share', matches: t.typ, events: t.hdAg, source: 'typed', ...none });
  }

  // Kornerden goller (şema v23'ten sonra oynanan maçlar).
  if (base.corner >= 0) {
    if (t.cFor >= K.minGoals && t.ckFor > 0) list.push({ kind: FINDING.cornerFor, value: share(t.ckFor, t.cFor), typical: base.corner, unit: 'share', matches: t.ck, events: t.ckFor, source: 'corners', ...none });
    if (t.cAg >= K.minGoals && t.ckAg > 0) list.push({ kind: FINDING.cornerAgainst, value: share(t.ckAg, t.cAg), typical: base.corner, unit: 'share', matches: t.ck, events: t.ckAg, source: 'corners', ...none });
  }

  // Yoğun takvim: bu maçtan önceki günlerde ligindeki takımlardan çok maç oynayan rakip yorgundur.
  if (load.recent >= 2) {
    list.push({ kind: FINDING.busy, value: load.recent * 100, typical: load.typical * 10, unit: 'rate', matches: K.window, events: load.recent, source: 'calendar', ...none });
  }

  // Rakiplerinin hocalarının saha notları: kanat, pres, maç içi tepki gerektiren oyun.
  if (t.notes > 0) {
    const notesOf = (kind: number, count: number, typical: number, lane = 1) => {
      if (count > 0 && typical >= 0) list.push({ kind, value: share(count, t.notes), typical, unit: 'share', matches: t.notes, events: count, source: 'notes', player: -1, lane });
    };
    const hurt = t.hurtL[0]! >= t.hurtL[2]! ? 0 : 2;
    const hit = t.hitL[0]! >= t.hitL[2]! ? 0 : 2;
    notesOf(FINDING.flankAttack, t.hurtL[hurt]!, base.hurtLane, hurt);
    notesOf(FINDING.flankWeak, t.hitL[hit]!, base.hitLane, hit);
    notesOf(FINDING.strugglesPress, t.pressHeld, base.held);
    notesOf(FINDING.beatsPress, t.pressBroken, base.broken);
    notesOf(FINDING.behind, t.behind, base.behind);
    notesOf(FINDING.central, t.central, base.central);
    notesOf(FINDING.secondBalls, t.seconds, base.seconds);
    notesOf(FINDING.pressWins, t.pressLoss, base.pressLoss);
  }

  // Sahada gösterilen oyun (pres, pas): analiz ekibinin bakabildiği son maçlar (career/observe.ts ile aynı derinlik).
  const shownMatches = Math.floor(opp.shown.length / STRIDE);
  const of = Math.min(shownMatches, analysisDepth(user));
  if (of > 0) {
    let p3 = 0;
    let p1 = 0;
    let lg = 0;
    let sh = 0;
    for (let i = shownMatches - of; i < shownMatches; i++) {
      const press = opp.shown[i * STRIDE + 1]!;
      const pass = opp.shown[i * STRIDE + 2]!;
      if (press === 3) p3++;
      if (press === 1) p1++;
      if (pass === 3) lg++;
      if (pass === 1) sh++;
    }
    const push = (kind: number, count: number, typical: number) => {
      if (count > 0 && typical >= 0) list.push({ kind, value: share(count, of), typical, unit: 'share', matches: of, events: count, source: 'shown', ...none });
    };
    push(FINDING.pressHigh, p3, base.press3);
    push(FINDING.pressLow, p1, base.press1);
    push(FINDING.longBall, lg, base.long);
    push(FINDING.shortPass, sh, base.short);
  }
  return { list, matches: n, shown: of, det: t.det, typ: t.typ, notes: t.notes };
}

/** Kullanıcının sıradaki maçının rakip analizi; sıradaki maç yoksa ya da rakip belli değilse null. Durumu değiştirmez. */
export function rivalAnalysisView(state: GameState): RivalAnalysisView | null {
  const id = state.user.clubId;
  const fixture = nextMatchOf(state, id);
  if (!fixture || fixture.home < 0 || fixture.away < 0) return null;
  const user = state.clubs[id]!;
  const opp = state.clubs[fixture.home === id ? fixture.away : fixture.home]!;
  const tactic: Tactic = user.tactic;
  const load = loadOf(state, opp, fixture);
  const { list, matches, shown, det, typ, notes } = candidates(state, user, opp, load);
  const minEvents = BALANCE.postMatch.minEvents;

  const all: RivalFinding[] = [];
  for (const c of list) {
    const dev = deviation(c);
    if (dev < K.minDev) continue;
    const m = measureFor(c.kind, c.lane);
    const current = m.field === null ? 0 : m.field === 'pieces.def' ? tactic.pieces.def : m.field === 'pieces.men' ? tactic.pieces.men : tactic[m.field];
    const applied = m.field !== null && current === m.value;
    const thin = c.matches < K.thin || (EVENT_SOURCES.includes(c.source) && c.events < minEvents);
    const relevance = relevanceOf(c.kind, c.lane, tactic, applied);
    const p = c.player >= 0 ? findPlayer(state, c.player) : undefined;
    all.push({
      kind: c.kind,
      key: FINDING_KEYS[c.kind]!,
      value: c.value,
      typical: c.typical,
      unit: c.unit,
      dev,
      matches: c.matches,
      events: c.events,
      source: c.source,
      thin,
      player: c.player,
      playerName: p ? joinName(p.first, p.last) : '',
      lane: c.lane,
      relevance,
      // Sapma × kanıt × önem; sapma tavanı aşırı küçük paydalı tek bir bulgunun her şeyi ezmesini önler.
      score: Math.round((Math.min(dev, K.devCap) * evidenceOf(c.matches, thin) * relevance) / 10000),
      measure: { key: m.key, field: m.field, value: m.value, applied, steps: m.field === null ? 0 : Math.abs(m.value - current) },
      risk: m.risk,
    });
  }
  all.sort((a, b) => b.score - a.score || b.dev - a.dev || a.kind - b.kind);

  // İlk üç: her bulgunun kendi "uygula" düğmesi ayrı bir ayarı değiştirir; aynı ayara ikinci (çelişebilen) önlem yazılmaz.
  const findings: RivalFinding[] = [];
  const more: RivalFinding[] = [];
  const used: string[] = [];
  for (const f of all) {
    const slot = f.measure.field ?? `info:${f.measure.key}`;
    if (findings.length < K.maxFindings && !used.includes(slot)) {
      used.push(slot);
      findings.push(f);
    } else more.push(f);
  }

  // Yardımcının önerisi: vasat yardımcı en önemli açık önlemi (zayıf kanıt olsa da) önerir; iyi yardımcı zayıf kanıta
  // dayanan bulguyu önermez. Uygulanmış önlem ve tek ayara bağlanmayan tavsiye önerilmez. Öneri yalnızca işarettir.
  const skill = assistantSkill(user, SKILL.assistant.rivals);
  let suggest = -1;
  let advice: number = ADVICE.none;
  if (skill >= BALANCE.staff.adviceMin && findings.length > 0) {
    const open = findings.map((f, i) => ({ f, i })).filter((x) => !x.f.measure.applied && x.f.measure.field !== null);
    if (open.length === 0) advice = ADVICE.nothing;
    else if (skill >= BALANCE.staff.adviceSharp) {
      const solid = open.find((x) => !x.f.thin);
      if (solid) {
        suggest = solid.i;
        advice = ADVICE.suggest;
      } else advice = ADVICE.thin;
    } else {
      suggest = open[0]!.i;
      advice = ADVICE.suggest;
    }
  } else if (skill >= BALANCE.staff.adviceMin) advice = ADVICE.nothing;

  return {
    fixture: fixtureView(state, fixture),
    opponent: clubRef(opp),
    matches,
    shown,
    detailed: det,
    typed: typ,
    load,
    notes,
    findings,
    more,
    suggest,
    advice,
    assistant: Math.round(skill),
    oneOff: state.user.oneOff !== null,
    lateFrom: K.lateFrom,
    unavailable: [...UNAVAILABLE],
  };
}
