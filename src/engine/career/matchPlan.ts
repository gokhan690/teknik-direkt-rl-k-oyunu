/**
 * YZ menajerin maç planı: kulübün (menajerin anlayışını taşıyan) taktiğinden o maça özel bir kopya çıkarır.
 *
 * Plan üç şeye bakar: menajerin kalıcı karakteri (risk iştahı, rakibe uyum), kendi kadrosu (ilk 11'in gücü ve
 * kondisyonu) ve rakip hakkında BİLİNEBİLEN şeyler: açıklanan ilk 11 (gücü, beklerinin durumu) ve rakibin son
 * maçlarda sahada gösterdiği oyun (bkz. observe.ts). Rakibin o maç için verdiği talimat gizlidir ve okunmaz:
 * son anda değiştirilen bir talimat planı etkilemez, hoca onu ancak maç içinde gözleyerek öğrenir
 * (match/engine.ts `aiReadPassing`). Uyumu düşük menajer rakip kim olursa olsun kendi oyununu oynar; uyumu
 * yüksek menajer güçlü rakibe kapanır, kısa pasla oynadığı görülen rakibe basar, uzun oynadığı görülen rakibe
 * karşı hattı geri çeker, rakibin zayıf bekinin kanadına yüklenir.
 *
 * Rövanşta plan ilk maça da bakar: gerideki menajer açılır, rahat öndeki skoru korur; uyumlu menajer ilk maçta
 * tehlike yediği kanadını maça kapalı başlatır, tehlike yarattığı kanada yüklenir (bkz. `returnLegOf`).
 *
 * Kulübün kendi taktiği değişmez; plan yalnızca o maçın durumuna yazılır. Maç içindeki tepkiler (kırmızı kart,
 * sarı kartlı bek, bir kanattan gelen tehlike) motordadır, bkz. match/engine.ts `aiTick`.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { A as A_i, P as P_i } from '../model/attrs';
import { returnLegOf as returnLegOf_i } from '../comp/cup';
import type { Club, Duty, Fixture, GameState, Player, Tactic } from '../model/state';
import { ratingAt as ratingAt_i } from '../player/rating';
import { layoutOf as layoutOf_i } from '../tactics/formations';
import { applyPlan as applyPlan_i, buildPlan as buildPlan_i, PLAN as PLAN_i, PLAN_COUNT as PLAN_COUNT_i, planOfDials as planOfDials_i } from '../tactics/plans';
import { cloneTactic as cloneTactic_i } from '../tactics/tactic';
import { findPlayer as findPlayer_i } from '../world/lookup';
import { COACH as COACH_i } from '../match/types';
import { managerOf as managerOf_i } from './managers';
import { chooseSecond as chooseSecond_i } from './secondChoice';
import { choosePieces as choosePieces_i, chooseWatch as chooseWatch_i } from './setChoice';
import { estimateStyle as estimateStyle_i, SOURCE as SOURCE_i, type StyleEstimate } from './observe';
import { MEMO as MEMO_i, usableMemory as usableMemory_i, type MemoFinding } from './coachStyle';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const A = A_i;
const P = P_i;
const returnLegOf = returnLegOf_i;
const ratingAt = ratingAt_i;
const layoutOf = layoutOf_i;
const applyPlan = applyPlan_i;
const buildPlan = buildPlan_i;
const PLAN = PLAN_i;
const PLAN_COUNT = PLAN_COUNT_i;
const planOfDials = planOfDials_i;
const cloneTactic = cloneTactic_i;
const findPlayer = findPlayer_i;
const COACH = COACH_i;
const managerOf = managerOf_i;
const chooseSecond = chooseSecond_i;
const choosePieces = choosePieces_i;
const chooseWatch = chooseWatch_i;
const estimateStyle = estimateStyle_i;
const SOURCE = SOURCE_i;
const MEMO = MEMO_i;
const usableMemory = usableMemory_i;

const K = BALANCE.plan;
const AI = BALANCE.coachAi;

/** Plan kararı (görünüm ve testler için): hangi ayar, hangi yöne, neden. */
export interface PlanNote {
  /** 'mentality' | 'pressing' | 'defLine' | 'passing' | 'tempo' | 'flank' | 'counter' | 'guard' (kapatılan kanat: 1 sol, 2 sağ) */
  field: string;
  from: number;
  to: number;
  /**
   * 'stronger' | 'weaker' | 'risk' | 'shortPassing' | 'direct' | 'highPress' | 'tired' | 'weakFlank' | 'deep';
   * rövanşta ayrıca 'chase' | 'protect' | 'lessonGuard' | 'lessonAttack'; önceki karşılaşmanın dersi (C6)
   * 'memoGuard' | 'memoAttack' | 'memoPress'; hocanın hat tercihi (C6) 'highLine' | 'deepLine'.
   */
  why: string;
  /** Kararın dayandığı gözlem: bakılan `of` maçın `n` tanesinde görüldü (gözleme dayanmayan kararda yok). */
  n?: number;
  of?: number;
}

export interface MatchPlan {
  tactic: Tactic;
  notes: PlanNote[];
  /** Kadro gücü oranı − 1 (artı: biz güçlüyüz). */
  edge: number;
  /** Rakip hakkındaki maç önü tahmini (menajersiz kulüpte null). */
  estimate: StyleEstimate | null;
  /**
   * Maça taşınan okuma [beklenen pas oyunu, şimdiki kanı, hat kayması, pres kayması] (bkz. MatchTeam.read):
   * hoca maç içinde gördüğüne göre bu plan kararlarını geri alabilir.
   */
  read: number[];
  /**
   * Maça çıkılan oyun planı (bkz. tactics/plans.ts PLAN): menajerin o maç için vardığı takım ayarlarından
   * okunur ve oyuncu görevleriyle hareketlerine aynı plan kurucuyla yazılır. Kullanıcının kulübünde ve
   * menajersiz kulüpte taktikte ne yazıyorsa odur (dokunulmaz).
   */
  plan: number;
  /**
   * Rakibin hangi planla çıkacağına dair tahmin (PLAN; tahmin yoksa -1). Yalnızca rakibin geçmiş maçlarda
   * sahada gösterdiği oyundan (ya da hocasının bilinen anlayışından) çıkarılır; rakibin bu maç için seçtiği
   * plan okunmaz.
   */
  guess: number;
  /** Karar kaydı: gözleme dayanan plan kararları [COACH türü, n, of, …]. */
  log: number[];
}

function xiPlayers(state: GameState, tactic: Tactic): { p: Player; pos: number }[] {
  const out: { p: Player; pos: number }[] = [];
  for (const slot of tactic.slots) {
    const p = slot.player === null ? undefined : findPlayer(state, slot.player);
    if (p) out.push({ p, pos: slot.pos });
  }
  return out;
}

/** İlk 11'in gücü: oyuncuların oynadıkları mevkideki puanı, kondisyonla ağırlıklı. */
export function xiStrength(state: GameState, tactic: Tactic): number {
  const xi = xiPlayers(state, tactic);
  if (xi.length === 0) return 1;
  let sum = 0;
  for (const { p, pos } of xi) sum += ratingAt(p.attrs, p.pos, pos) * (0.7 + 0.3 * (p.cond / 100));
  return sum / xi.length;
}

function xiCondition(state: GameState, tactic: Tactic): number {
  const xi = xiPlayers(state, tactic);
  if (xi.length === 0) return 100;
  let sum = 0;
  for (const { p } of xi) sum += p.cond;
  return sum / xi.length;
}

/** Rakibin bir kanadındaki (0 sol, 2 sağ; rakibin bakışıyla) bekin savunma gücü; o kanatta bek yoksa -1. */
function flankGuard(state: GameState, tactic: Tactic, lane: number): number {
  const a = lane === 0 ? P.DL : P.DR;
  const b = lane === 0 ? P.WBL : P.WBR;
  for (const { p, pos } of xiPlayers(state, tactic)) {
    if (pos !== a && pos !== b) continue;
    const at = p.attrs;
    const skill = at[A.tackling]! * 0.35 + at[A.positioning]! * 0.25 + at[A.pace]! * 0.2 + at[A.marking]! * 0.2;
    return skill * (0.7 + 0.3 * (p.cond / 100)) * (0.6 + 0.4 * (Math.min(p.pos[pos]!, 20) / 20));
  }
  return -1;
}

const clampInt = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, Math.round(v)));

/** Rövanşa özgü plan kararlarının nedenleri (görünüm bunları ayrı gösterir). */
export const LEG_WHYS: readonly string[] = ['chase', 'protect', 'lessonGuard', 'lessonAttack'];

/**
 * Bir kanadı (0 sol, 2 sağ; kendi bakışıyla) maça kapalı başlatır: takım o kanada kayar (`guard`), o kanadın
 * beki savunmada kalır, kanat oyuncusu bir kademe geri çekilir. Bedeli öbür kanadın açık kalmasıdır.
 */
function guardLane(tactic: Tactic, lane: number): void {
  const backs: readonly number[] = lane === 0 ? [P.DL, P.WBL] : [P.DR, P.WBR];
  const wide: readonly number[] = lane === 0 ? [P.ML, P.AML] : [P.MR, P.AMR];
  for (const slot of tactic.slots) {
    if (slot.duty <= 0) continue;
    if (backs.includes(slot.pos)) slot.duty = 0;
    else if (wide.includes(slot.pos)) slot.duty = (slot.duty - 1) as Duty;
  }
}

/** İki kanattan belirgin biçimde öne çıkanı (0 sol, 2 sağ); yoksa -1. */
function standoutLane(byLane: readonly number[] | null): number {
  if (!byLane) return -1;
  const left = byLane[0]!;
  const right = byLane[2]!;
  if (Math.max(left, right) < K.lessonDanger || Math.abs(left - right) < K.lessonMargin) return -1;
  return left > right ? 0 : 2;
}

/**
 * Kulübün `opponent` karşısındaki maç planı. Kullanıcının kulübü ve menajersiz kulüp için taktik olduğu gibi
 * döner. İki kulübün de ilk 11'i seçilmiş olmalıdır (bkz. `prepareLineup`). `fixture` verilirse ve bu bir
 * rövanşsa plan ilk maçın skorunu ve dersini de hesaba katar. `loaded`: kulübü yakında Avrupa maçı bekliyor (V4.1).
 */
export function planMatch(state: GameState, club: Club, opponent: Club, home: boolean, fixture?: Fixture, loaded = false): MatchPlan {
  const tactic = cloneTactic(club.tactic);
  const manager = club.id === state.user.clubId ? undefined : managerOf(state, club);
  const edge = xiStrength(state, club.tactic) / xiStrength(state, opponent.tactic) - 1;
  const notes: PlanNote[] = [];
  if (!manager) return { tactic, notes, edge, estimate: null, read: [0, 0, 0, 0], plan: tactic.plan, guess: -1, log: [] };
  const a = (manager.adapt - 1) / 4;
  const r = (manager.risk - 3) / 2;
  // Rakibin ilk 11'i açıklanmıştır (dizilişteki oyuncular ve mevkileri); talimatları gizlidir.
  const lineup = opponent.tactic;
  const seen = estimateStyle(state, club, opponent);
  const read = [seen.passing, seen.passing, 0, 0];
  const log: number[] = [];
  const set = (field: 'mentality' | 'pressing' | 'defLine' | 'passing' | 'tempo' | 'flank' | 'counter' | 'guard', to: number, why: string): boolean => {
    const from = tactic[field];
    if (from === to) return false;
    tactic[field] = to;
    notes.push({ field, from, to, why });
    return true;
  };
  /** Gözleme dayanan karar: nota ve karar kaydına hangi gözlemin (kaç maçın kaçında) etkili olduğu yazılır. */
  const observed = (kind: number, n: number): void => {
    const note = notes[notes.length - 1]!;
    if (seen.source === SOURCE.matches) {
      note.n = n;
      note.of = seen.of;
    }
    log.push(kind, seen.source === SOURCE.matches ? n : 0, seen.of);
  };

  // Mentalite: uyumlu menajer güç farkına göre açılır ya da kapanır; risk iştahı ve saha her menajeri biraz iter.
  const edgeLean = edge * K.edgeScale * a * (edge > 0 ? K.strongerLean : 1);
  const lean = edgeLean + r * K.riskLean + (home ? K.homeLean : -K.homeLean);
  const shift = clampInt(lean, -2, 2);
  if (shift !== 0) {
    const why = Math.abs(edgeLean) >= Math.abs(r * K.riskLean) ? (shift > 0 ? 'stronger' : 'weaker') : 'risk';
    set('mentality', clampInt(tactic.mentality + shift, 1, 5), why);
  }

  // Hocanın hat tercihi (C6, hocayla kulüpten kulübe taşınır). Kendi oyununu oynayan (uyumu düşük) hoca hattını her
  // maçta tercihine göre kurar; uyumlu hoca önde kurmayı belirgin üstün, geride kurmayı belirgin zayıf olduğu maça
  // saklar. Olağan hatlı hoca kulübün hattına dokunmaz.
  const line = manager.line ?? 2;
  const own = manager.adapt < K.adaptFrom;
  if (line === 3 && (own || edge > K.closeEdge) && tactic.defLine < 3) set('defLine', tactic.defLine + 1, 'highLine');
  else if (line === 1 && (own || edge < -K.closeEdge) && tactic.defLine > 1) set('defLine', tactic.defLine - 1, 'deepLine');

  // Rövanş: toplam skor her menajeri iter. Gerideki açılır (fark büyükse tempoyu da artırır), rahat öndeki
  // skoru korur; temkinli menajer tek farkı da korur.
  const leg = fixture ? returnLegOf(state, fixture, club.id) : null;
  if (leg) {
    if (leg.lead < 0) {
      const push = Math.min(K.legChaseMax, -leg.lead, manager.risk <= 2 ? 1 : K.legChaseMax);
      set('mentality', clampInt(tactic.mentality + push, 1, 5), 'chase');
      if (leg.lead <= -2) set('tempo', Math.min(3, tactic.tempo + 1), 'chase');
    } else if (leg.lead >= K.legProtect || (leg.lead === 1 && manager.risk <= 2)) {
      set('mentality', Math.max(1, tactic.mentality - 1), 'protect');
    }
  }

  if (manager.adapt >= K.adaptFrom) {
    // Rakibin kısa pasla çıktığı görüldüyse ve kadro bunu kaldırırsa üstüne basılır.
    if (seen.passing === 1 && edge > -K.closeEdge && manager.risk >= 2 && set('pressing', Math.min(3, tactic.pressing + 1), 'shortPassing')) {
      read[3] = 1;
      observed(COACH.planPress, seen.seen[2]!);
    }
    // Rakibin uzun oynadığı görüldüyse hat geri çekilir (arkaya atılan toplar).
    const deep = edge < -K.deepEdge && manager.risk <= 3;
    if (seen.passing === 3 && set('defLine', Math.max(1, tactic.defLine - 1), 'direct')) {
      // Hat yalnızca bu gözlem yüzünden gerideyse maç içinde geri alınabilir; güçlü rakibe zaten derindeyse alınmaz.
      read[2] = deep ? 0 : -1;
      observed(COACH.planLine, seen.seen[2]!);
    }
    // Belirgin güçlü rakibe karşı temkinli menajer derine yerleşir.
    if (deep) {
      set('defLine', Math.max(1, tactic.defLine - 1), 'deep');
      if (manager.risk <= 2) set('pressing', Math.max(1, tactic.pressing - 1), 'deep');
    }
  }
  // Rakibin yoğun pres yaptığı görüldüyse çok uyumlu menajer presi uzun topla aşar.
  if (manager.adapt >= K.adaptFrom + 1 && seen.pressing === 3 && set('passing', Math.min(3, tactic.passing + 1), 'highPress')) {
    observed(COACH.planLong, seen.seen[1]!);
  }
  // Kendi kadrosu yorgunsa tempo ve pres düşer.
  if (manager.adapt >= 2 && xiCondition(state, club.tactic) < K.tiredCond) {
    set('tempo', Math.max(1, tactic.tempo - 1), 'tired');
    set('pressing', Math.max(1, tactic.pressing - 1), 'tired');
  }
  // Maç önü analiz (V4.1 / C6.2): yük, rakibin dinlenmesi ve hava topu dengesi.
  if (manager.adapt >= K.adaptFrom) preMatchLoad(state, club, opponent, tactic, loaded, set, log);
  // Kapanan takım kontraya çıkar; hattı en geriye çeken ofsayt tuzağı kurmaz.
  if (tactic.mentality <= 2) set('counter', 1, 'weaker');
  if (tactic.defLine === 1) tactic.offsideTrap = 0;

  // Rövanş dersi (uyumlu menajer): ilk maçta tehlike yediği kanadı maça kapalı başlatır, tehlike yarattığı
  // kanada yüklenir. Ders, kâğıt üstündeki zayıf bek hesabından önce gelir: sahada görülen daha değerlidir.
  let learned = false;
  let guarded = -1;
  if (leg && manager.adapt >= K.adaptFrom) {
    const hurt = standoutLane(leg.conceded);
    if (hurt >= 0) {
      guarded = hurt;
      set('guard', hurt === 0 ? 1 : 2, 'lessonGuard');
    }
    const found = standoutLane(leg.created);
    if (found >= 0) {
      const to = found === 0 ? 1 : 2;
      if (tactic.flank === to) notes.push({ field: 'flank', from: to, to, why: 'lessonAttack' });
      else set('flank', to, 'lessonAttack');
      if (tactic.focus === 2) tactic.focus = 0;
      learned = true;
    }
  }

  // Önceki karşılaşmanın dersi (C6, uyumlu menajer): aynı rakiple son maçta yediği kanadı kapalı başlatır, bulduğu
  // kanada yüklenir, kırılan presini bir basamak indirir. Bulgu zamanla ve rakibin hocası değişince zayıflar
  // (`usableMemory`); rövanş dersi varsa o önce gelir. Rakip oyununu değiştirdiyse bu tahmin yanılabilir.
  if (!leg && manager.adapt >= K.adaptFrom) {
    for (const found of usableMemory(state, manager, opponent)) {
      let used = false;
      if (found.kind === MEMO.guard && guarded < 0) {
        guarded = found.value;
        used = set('guard', found.value === 0 ? 1 : 2, 'memoGuard');
      } else if (found.kind === MEMO.attack && !learned) {
        used = set('flank', found.value === 0 ? 1 : 2, 'memoAttack');
        if (tactic.focus === 2) tactic.focus = 0;
        learned = true;
      } else if (found.kind === MEMO.press && found.value < 0 && tactic.pressing > 1) {
        used = set('pressing', tactic.pressing - 1, 'memoPress');
      }
      if (used) log.push(COACH.planMemo, found.kind, found.weight);
    }
  }

  // Rakibin zayıf beki: rakibin sol beki bizim sağ kanadımızdadır (yüklenilen kanat 2), sağ beki solumuzda (1).
  if (!learned && manager.adapt >= K.adaptFrom) {
    const left = flankGuard(state, lineup, 0);
    const right = flankGuard(state, lineup, 2);
    if (left > 0 && right > 0) {
      const gap = (left - right) / Math.max(left, right);
      const need = K.weakFlank[manager.adapt - 1]!;
      if (gap <= -need) set('flank', 2, 'weakFlank');
      else if (gap >= need) set('flank', 1, 'weakFlank');
      if (tactic.flank !== 0 && tactic.focus === 2) tactic.focus = 0;
    }
  }

  // Oyun planı: menajerin bu maç için vardığı takım ayarları hangi plana denk geliyorsa oyuncu görevleri ve
  // hareketleri o planın kurucusundan yazılır (takım ayarlarına dokunulmaz; kullanıcıyla aynı kurucu). Güçlü
  // kanat yüklenilen kanattır, yoksa kanat oyuncusu daha iyi olan taraf; kontrada ilk hedef santrforun
  // yapısına göre seçilir (güçlü ve hava topuna hâkim: ayağa, hızlı: arkaya).
  // V4.1 / M1: altı plan puanlanır — hocanın vardığı ayarlara uzaklık, kadronun plana yatkınlığı, rakibin görülen
  // oyunu ve hafıza. Ayarlara uzaklık ağır basar; öbür etkenler ancak yakın iki plan arasında seçtirir.
  const plan = manager.adapt >= K.adaptFrom ? choosePlan(state, tactic, seen, edge, manager.adapt, usableMemory(state, manager, opponent)) : planOfDials(tactic);
  const mirror = tactic.flank === 2 ? 1 : tactic.flank === 1 ? 0 : strongSide(state, tactic);
  applyPlan(tactic, plan, { dials: false, mirror, outlet: plan === PLAN.counter ? outletFor(state, tactic) : -1, force: true });
  // Rövanş dersi plandan sonra uygulanır: kapatılan kanadın beki ve kanadı plan ne derse desin geride başlar.
  if (guarded >= 0) guardLane(tactic, guarded);
  // Top rakipteyken ayrı diziliş (kullanıcının alanıyla aynı, bedeli aynı); ihtiyaç yoksa tek dizilişle oynar.
  tactic.defShape = chooseSecond(state, tactic, lineup, edge, manager.adapt, 3 - manager.risk);
  if (tactic.defShape) log.push(COACH.planSecond, tactic.defShape.formation, tactic.defShape.variant);
  // Rakibe özel talimat ve duran top düzeni (şema v23): kullanıcının alanlarıyla aynı, bedeli aynı.
  tactic.watch = chooseWatch(state, lineup, manager.adapt);
  tactic.pieces = choosePieces(state, tactic, lineup, manager.risk, manager.adapt);
  // Rakibin planına dair tahmin: yalnızca sahada görülenlerden.
  const guess = guessPlan(seen);
  if (guess >= 0 && seen.source === SOURCE.matches) log.push(COACH.planGuess, Math.max(seen.seen[1]!, seen.seen[2]!), seen.of);
  return { tactic, notes, edge, estimate: seen, read, plan, guess, log };
}

type Setter = (field: 'mentality' | 'pressing' | 'defLine' | 'passing' | 'tempo' | 'flank' | 'counter' | 'guard', to: number, why: string) => boolean;

/** İlk 11'in hava gücü: saha oyuncularının en iyi üçünün (sıçrama + kafa + güç) / 3 ortalaması. */
function airPower(state: GameState, tactic: Tactic): number {
  const v: number[] = [];
  for (const { p, pos } of xiPlayers(state, tactic)) {
    if (pos === P.GK) continue;
    // Özellikler iç ölçekte (10..200); ekran ölçeğine (1..20) çevrilir: `airMargin` ekran puanıdır (M1b düzeltmesi).
    v.push((p.attrs[A.jumping]! + p.attrs[A.heading]! + p.attrs[A.strength]!) / 30);
  }
  v.sort((a, b) => b - a);
  const top = v.slice(0, 3);
  return top.length > 0 ? top.reduce((a, b) => a + b, 0) / top.length : 0;
}

/** Açıklanan ilk 11'in son maçından bu yana geçen gün (oyuncuların son oynadığı günlerin ortancası; yoksa -1). */
function restOf(state: GameState, tactic: Tactic): number {
  const days: number[] = [];
  for (const { p } of xiPlayers(state, tactic)) if (p.played > 0 && p.played < state.today) days.push(state.today - p.played);
  if (days.length < 6) return -1;
  days.sort((a, b) => a - b);
  return days[Math.floor(days.length / 2)]!;
}

/**
 * Maç önü analiz (V4.1 / C6.2), yalnızca herkese açık bilgiyle: kendi Avrupa yükü (yakında kıta maçı varsa pres bir
 * basamak iner), rakibin dinlenmesi (açıklanan ilk 11 son maçından bu yana en çok `restDays` gün dinlendiyse tempo
 * bir basamak artar) ve duran top / hava topu dengesi (iki ilk 11'in en iyi üç hava oyuncusu; `airMargin` farkla
 * üstünse pas uzar, belirgin altındaysa top yerde oynanır). Her karar karar kaydına yazılır.
 */
function preMatchLoad(state: GameState, club: Club, opponent: Club, tactic: Tactic, loaded: boolean, set: Setter, log: number[]): void {
  if (loaded && tactic.pressing > 1 && set('pressing', tactic.pressing - 1, 'load')) log.push(COACH.planLoad, 0, 1);
  const rest = restOf(state, opponent.tactic);
  if (rest > 0 && rest <= AI.restDays && tactic.tempo < 3 && set('tempo', tactic.tempo + 1, 'oppTired')) log.push(COACH.planLoad, rest, 2);
  const air = airPower(state, club.tactic) - airPower(state, opponent.tactic);
  if (air >= AI.airMargin && tactic.passing < 3 && set('passing', tactic.passing + 1, 'aerial')) log.push(COACH.planAir, Math.round(air), 1);
  else if (air <= -AI.airMargin && tactic.passing > 1 && set('passing', tactic.passing - 1, 'grounded')) log.push(COACH.planAir, Math.round(-air), 2);
}

/** Kadronun plana yatkınlığı (−1..1): santrforun hızı (kontra), ilk 11'in dayanıklılığı (pres), orta sahanın pası (rölanti). */
function squadLean(state: GameState, tactic: Tactic, plan: number): number {
  let sum = 0;
  let n = 0;
  for (const { p, pos } of xiPlayers(state, tactic)) {
    const at = p.attrs;
    if (plan === PLAN.counter && pos === P.ST) sum += (at[A.pace]! + at[A.acceleration]! + at[A.offTheBall]!) / 3;
    else if (plan === PLAN.press && pos !== P.GK) sum += (at[A.stamina]! + at[A.workRate]! + at[A.aggression]!) / 3;
    else if (plan === PLAN.hold && (pos === P.DM || pos === P.MC || pos === P.AMC)) sum += (at[A.passing]! + at[A.composure]! + at[A.firstTouch]!) / 3;
    else continue;
    n++;
  }
  // İç ölçek (10..200) ekran ölçeğine (1..20) çevrilir (M1b düzeltmesi: önceden her kadro sınırda, 1, çıkıyordu).
  return n === 0 ? 0 : Math.max(-1, Math.min(1, (sum / n / 10 - 12) / 4));
}

/**
 * Plan seçimi (V4.1 / M1): her planın kurucusundaki ayarlara uzaklık (`planDist` ağırlığıyla), kadronun yatkınlığı,
 * rakibin sahada görülen oyunu (yoğun pres → kontra; top saklayan rakip → önde baskı; güç farkı → atak / defans) ve
 * hafıza (bu rakipte presi kırıldıysa önde baskıdan kaçınır; son karşılaşmada ağır yenildiyse temkine, rahat
 * kazandıysa atağa döner). Ayarlara en yakın plan eşitlikte önce gelir.
 */
function choosePlan(state: GameState, tactic: Tactic, seen: StyleEstimate, edge: number, adapt: number, memo: readonly MemoFinding[]): number {
  const keys = ['mentality', 'tempo', 'pressing', 'defLine', 'passing', 'counter'] as const;
  const dialPlan = planOfDials(tactic);
  const w = adapt / 5;
  let best = dialPlan;
  let bestScore = -Infinity;
  for (let plan = 0; plan < PLAN_COUNT; plan++) {
    const d = buildPlan(tactic.formation, tactic.variant, plan, tactic.mirror).dials;
    let dist = 0;
    for (const k of keys) dist += Math.abs(d[k] - tactic[k]) * (k === 'counter' ? 2 : 1);
    let score = -AI.planDist[plan]! * dist + AI.planSquad * squadLean(state, tactic, plan);
    let opp = 0;
    if (seen.pressing === 3) opp += plan === PLAN.counter ? 1 : plan === PLAN.hold ? -0.5 : 0;
    if (seen.passing === 1 && seen.pressing === 1) opp += plan === PLAN.press ? 1 : 0;
    // M1c: belirgin favori kontraya da yatmaz (rakip geride kapanır, koşacak alan yoktur): zayıfın atağa −0,5'inin simetriği.
    if (edge > 0.15) opp += plan === PLAN.attack ? 1 : plan === PLAN.defend ? -1 : plan === PLAN.counter ? -0.5 : 0;
    if (edge < -0.15) opp += plan === PLAN.defend || plan === PLAN.counter ? 0.5 : plan === PLAN.attack ? -0.5 : 0;
    score += AI.planOpp * w * opp;
    for (const f of memo) {
      if (f.kind === MEMO.press && f.value < 0 && plan === PLAN.press) score -= AI.planMemo * (f.weight / 100);
      // Son karşılaşmanın sonucu (tam ya da hızlı modelden): ağır yenilgi temkine, rahat galibiyet atağa iter.
      if (f.kind === MEMO.result) {
        const lean = f.value <= -2 ? (plan === PLAN.defend || plan === PLAN.counter ? 1 : plan === PLAN.attack ? -1 : 0)
          : f.value >= 2 ? (plan === PLAN.attack ? 1 : plan === PLAN.defend ? -1 : 0) : 0;
        score += AI.planMemo * (f.weight / 100) * lean;
      }
    }
    if (plan === dialPlan) score += 1e-6;
    if (score > bestScore) {
      bestScore = score;
      best = plan;
    }
  }
  return best;
}

/** İlk 11'de sağ kanat oyuncuları soldakilerden belirgin iyiyse 1 (plan sağa çevrilir), değilse 0. */
function strongSide(state: GameState, tactic: Tactic): number {
  const layout = layoutOf(tactic);
  let left = 0;
  let right = 0;
  for (let i = 1; i < tactic.slots.length; i++) {
    const slot = tactic.slots[i]!;
    const at = layout[i];
    if (!at || slot.player === null || at.x === 0.5) continue;
    const p = findPlayer(state, slot.player);
    if (!p) continue;
    const wide = Math.abs(at.x - 0.5) >= 0.25 ? ratingAt(p.attrs, p.pos, slot.pos) : 0;
    if (at.x < 0.5) left += wide;
    else right += wide;
  }
  return right > left * K.sideMargin ? 1 : 0;
}

/** Kontrada ilk hedef: santrfor güç ve hava topuyla öne çıkıyorsa 2 (ayağa), hızıyla öne çıkıyorsa 1 (arkaya). */
function outletFor(state: GameState, tactic: Tactic): number {
  let best: Player | undefined;
  for (const slot of tactic.slots) {
    if (slot.pos !== P.ST || slot.player === null) continue;
    const p = findPlayer(state, slot.player);
    if (p && (!best || p.ca > best.ca)) best = p;
  }
  if (!best) return 1;
  const hold = best.attrs[A.strength]! + best.attrs[A.jumping]! + best.attrs[A.firstTouch]!;
  const run = best.attrs[A.pace]! + best.attrs[A.acceleration]! + best.attrs[A.offTheBall]!;
  return hold > run ? 2 : 1;
}

/**
 * Rakibin geçmişte gösterdiği oyundan plan tahmini: yoğun pres → önde baskı; kısa pas ve düşük pres → rölanti;
 * uzun pas ve düşük pres → kontra; belirgin bir şey görülmediyse -1.
 */
export function guessPlan(seen: StyleEstimate): number {
  if (seen.pressing === 3) return PLAN.press;
  if (seen.passing === 1 && seen.pressing === 1) return PLAN.hold;
  if (seen.passing === 3 && seen.pressing === 1) return PLAN.counter;
  return -1;
}

/** Rövanş beklentisi: rakibin ne yapmasının beklendiği. `to`: mentalitede yön (+1 açılır, −1 kapanır), kanatta taraf (1 sol, 2 sağ; rakibin bakışıyla). */
export interface LegOutlook {
  field: string;
  to: number;
  why: string;
}

/**
 * `club` hocasının rövanşta ne yapmasının beklendiği; kullanıcıya gösterilen maç önü özeti için. Yalnızca
 * herkesin bildiği şeylere bakar: ilk maçın skoru, ilk maçta kanatlardan gelen tehlike ve hocanın bilinen
 * karakteri. Kulübün taktiğini ya da o maç için kurduğu planı OKUMAZ; bu yüzden bir beklentidir, kesinlik değil
 * (örneğin zaten tam hücum oynayan hoca daha fazla açılamaz, beklenti yine "açılır" der).
 */
export function legOutlook(state: GameState, club: Club, fixture: Fixture): LegOutlook[] {
  const manager = club.id === state.user.clubId ? undefined : managerOf(state, club);
  const leg = returnLegOf(state, fixture, club.id);
  const out: LegOutlook[] = [];
  if (!manager || !leg) return out;
  if (leg.lead < 0) out.push({ field: 'mentality', to: 1, why: 'chase' });
  else if (leg.lead >= K.legProtect || (leg.lead === 1 && manager.risk <= 2)) out.push({ field: 'mentality', to: -1, why: 'protect' });
  if (manager.adapt >= K.adaptFrom) {
    const hurt = standoutLane(leg.conceded);
    if (hurt >= 0) out.push({ field: 'guard', to: hurt === 0 ? 1 : 2, why: 'lessonGuard' });
    const found = standoutLane(leg.created);
    if (found >= 0) out.push({ field: 'flank', to: found === 0 ? 1 : 2, why: 'lessonAttack' });
  }
  return out;
}
