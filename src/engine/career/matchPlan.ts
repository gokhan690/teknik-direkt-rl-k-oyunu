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

import { BALANCE } from '../balance';
import { A, P } from '../model/attrs';
import { returnLegOf } from '../comp/cup';
import type { Club, Duty, Fixture, GameState, Player, Tactic } from '../model/state';
import { ratingAt } from '../player/rating';
import { layoutOf } from '../tactics/formations';
import { applyPlan, PLAN, planOfDials } from '../tactics/plans';
import { cloneTactic } from '../tactics/tactic';
import { findPlayer } from '../world/lookup';
import { COACH } from '../match/types';
import { managerOf } from './managers';
import { estimateStyle, SOURCE, type StyleEstimate } from './observe';

const K = BALANCE.plan;

/** Plan kararı (görünüm ve testler için): hangi ayar, hangi yöne, neden. */
export interface PlanNote {
  /** 'mentality' | 'pressing' | 'defLine' | 'passing' | 'tempo' | 'flank' | 'counter' | 'guard' (kapatılan kanat: 1 sol, 2 sağ) */
  field: string;
  from: number;
  to: number;
  /**
   * 'stronger' | 'weaker' | 'risk' | 'shortPassing' | 'direct' | 'highPress' | 'tired' | 'weakFlank' | 'deep';
   * rövanşta ayrıca 'chase' | 'protect' | 'lessonGuard' | 'lessonAttack'.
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
 * rövanşsa plan ilk maçın skorunu ve dersini de hesaba katar.
 */
export function planMatch(state: GameState, club: Club, opponent: Club, home: boolean, fixture?: Fixture): MatchPlan {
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
  const lean = edge * K.edgeScale * a + r * K.riskLean + (home ? K.homeLean : -K.homeLean);
  const shift = clampInt(lean, -2, 2);
  if (shift !== 0) {
    const why = Math.abs(edge * K.edgeScale * a) >= Math.abs(r * K.riskLean) ? (shift > 0 ? 'stronger' : 'weaker') : 'risk';
    set('mentality', clampInt(tactic.mentality + shift, 1, 5), why);
  }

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
  const plan = planOfDials(tactic);
  const mirror = tactic.flank === 2 ? 1 : tactic.flank === 1 ? 0 : strongSide(state, tactic);
  applyPlan(tactic, plan, { dials: false, mirror, outlet: plan === PLAN.counter ? outletFor(state, tactic) : -1, force: true });
  // Rövanş dersi plandan sonra uygulanır: kapatılan kanadın beki ve kanadı plan ne derse desin geride başlar.
  if (guarded >= 0) guardLane(tactic, guarded);
  // Rakibin planına dair tahmin: yalnızca sahada görülenlerden.
  const guess = guessPlan(seen);
  if (guess >= 0 && seen.source === SOURCE.matches) log.push(COACH.planGuess, Math.max(seen.seen[1]!, seen.seen[2]!), seen.of);
  return { tactic, notes, edge, estimate: seen, read, plan, guess, log };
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
function guessPlan(seen: StyleEstimate): number {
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
