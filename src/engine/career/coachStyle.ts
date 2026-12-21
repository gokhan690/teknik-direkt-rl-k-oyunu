/**
 * Hocanın kulüpten kulübe taşıdığı anlayış ve rakip hafızası (V4 / C6).
 *
 * - Anlayış (`Manager.alt`, `line`, `youth`, `rotation`, `subs`; üretimi `coach.ts coachStyle`): ikinci diziliş ailesi,
 *   savunma hattı, gençlere güven, rotasyon ve oyuncu değiştirme eğilimi. Risk, sabır ve uyumla birlikte hocayla taşınır;
 *   kulübün transfer ve altyapı kimliği (`Club.ident`) kulüpte kalır.
 * - Kadro seçimi gözlüğü (`coachLens`): YZ hocası ilk 11'i seçerken genç oyuncuyu güvenine göre biraz daha dinç, yorgun
 *   oyuncuyu rotasyon eğilimine göre biraz daha yorgun sayar (oyuncunun kendisi değişmez).
 * - Rakip hafızası (`noteMeeting`, `memoryFor`): tam motorla oynanan maçtan sonra YZ hocası rakibe karşı öğrendiği en
 *   önemli bir iki bulguyu (yediği kanat, bulduğu kanat, presinin tutup tutmadığı) tarih ve güvenle saklar; maç içindeki
 *   ilk plan değişikliği de "geçen sefer nasıl tepki verdi" olarak yazılır. Bulgunun etkisi zamanla, rakibin hocası
 *   değişince azalır. Kaynak yalnızca sahada olandır: rakibin talimatı ya da gizli değerleri okunmaz.
 * - Maç içi tepkilerin hafızası (V4.1 / M1b, `MEMO.answer`): hoca o rakibe karşı yaptığı en çok `answerMax` tepkiyi
 *   (tür, biçim, işe yarayıp kaldı mı yoksa geri mi aldı, dakika) saklar. Kullanıcının rakip kartı "geçen sefer bizim X'imize
 *   Y ile cevap verdi" der; hoca geri aldığı (işe yaramayan) tepkiyi aynı rakibe karşı bir sonraki maçta denemez
 *   (`avoidMask`). Kayıt mevcut hafıza dizisindedir (yeni alan yok), hoca başına `memoMax` ile sınırlıdır.
 */

import { BALANCE as BALANCE_i } from '../balance';
import { ageOn as ageOn_i } from '../core/gameDate';
import { EV as EV_i, type MatchState } from '../match/types';
import type { Club, CoachMemo, GameState, Manager, Player } from '../model/state';
import { DIAL_KEYS as DIAL_KEYS_i } from '../tactics/plans';
import { managerOf as managerOf_i } from './managers';
import { squadOf as squadOf_i } from '../world/lookup';

// İçe aktarılan adlar Vitest'in modül dönüşümünde her okumada modül nesnesinin erişimcisinden geçer; sıcak döngülerde
// bu ölçülebilir bir maliyettir. Yerel sabitler bir kez okunur (davranış ve üretim paketi aynı).
const BALANCE = BALANCE_i;
const ageOn = ageOn_i;
const EV = EV_i;
const DIAL_KEYS = DIAL_KEYS_i;
const managerOf = managerOf_i;
const squadOf = squadOf_i;

const C = BALANCE.coachStyle;

/** Hafıza kaydının türü (`CoachMemo.kind`). guard: yenen kanat (değer 0 sol, 2 sağ; kendi bakışıyla); attack: bulunan
 * kanat (aynı ölçek); press: pres tuttu (+1) / kırıldı (−1); react: maç içinde ilk plan değişikliği (değer plan, güven dakika). */
export const MEMO = { guard: 1, attack: 2, press: 3, react: 4, result: 5, answer: 6 } as const;

/**
 * Tepki hafızasının değeri (M1b): tür × 100 + biçim × 10 + sonuç (0 kaldı ya da maç sonunda sürüyordu, 1 geri alındı,
 * 2 yarıda kaldı). Güven alanı tepkinin dakikasıdır.
 */
export function answerValue(kind: number, flavour: number, outcome: number): number {
  return kind * 100 + flavour * 10 + outcome;
}
export function answerOf(value: number): { kind: number; flavour: number; outcome: number } {
  return { kind: Math.floor(value / 100), flavour: Math.floor((value % 100) / 10), outcome: value % 10 };
}

/** Maç sonundaki tepki günlüğünden saklanacaklar: önce geri alınanlar (ders), sonra ilk yapılanlar; en çok `answerMax`. */
function answersToKeep(log: readonly number[]): Omit<CoachMemo, 'club' | 'coach' | 'day'>[] {
  const all: { kind: number; flavour: number; outcome: number; minute: number }[] = [];
  for (let i = 0; i + 3 < log.length; i += 4) {
    const what = log[i + 2]!;
    // TALLY: 1 kaldı, 2 geri alındı, 3 yarıda kaldı, 4 karar verilemedi (M1c, yarıda kaldı sayılır); -1 maç sonunda
    // sürüyordu (kalmış sayılır).
    const outcome = what === 2 ? 1 : what === 3 || what === 4 ? 2 : 0;
    all.push({ kind: log[i]!, flavour: log[i + 1]!, outcome, minute: log[i + 3]! });
  }
  const order = all.map((a, i) => ({ a, i })).sort((x, y) => (x.a.outcome === 1 ? 0 : 1) - (y.a.outcome === 1 ? 0 : 1) || x.i - y.i);
  return order.slice(0, C.answerMax).map(({ a }) => ({ kind: MEMO.answer, value: answerValue(a.kind, a.flavour, a.outcome), conf: a.minute }));
}

/** Rakibin o maçtaki hocasının anahtarı: menajer kimliği, kullanıcının kulübü -2, menajersiz -1. */
export function coachKey(state: GameState, club: Club): number {
  if (club.id === state.user.clubId) return -2;
  return club.manager ?? -1;
}

/**
 * Maça taşınan maç içi eğilimler [oyuncu değiştirme eğilimi, hat tercihi, pres, pas] (V4.1: son üçü maç içi tepkinin
 * biçimini seçer, bkz. reading.ts `pickReaction`); menajeri yoksa null (motor nötr sayar).
 */
export function matchStyle(state: GameState, club: Club): number[] | null {
  if (club.id === state.user.clubId) return null;
  const manager = managerOf(state, club);
  return manager ? [manager.subs ?? 3, manager.line ?? 2, manager.pressing ?? 2, manager.passing ?? 2] : null;
}

/**
 * YZ hocasının kadro seçimi gözlüğü. Genç oyuncu (`youthAge` ve altı) hocanın gençlere güveni ve kulübün altyapı
 * güveni oranında daha dinç sayılır; `rotation.tiredAt` altındaki oyuncunun kondisyon eksiği rotasyon eğilimiyle büyür
 * (eğilimi düşük hoca yorgun asını oynatır). Değişen oyuncu kopyalanır; kullanıcının kulübünde ve nötr değerlerde
 * kadro olduğu gibi döner.
 */
export function coachLens(state: GameState, club: Club, squad: readonly Player[]): readonly Player[] {
  if (club.id === state.user.clubId) return squad;
  const manager = managerOf(state, club);
  const youthShift = (manager ? ((manager.youth ?? 3) - 3) * C.youthCond : 0) + ((club.ident?.youth ?? 3) - 3) * BALANCE.clubIdent.youthCond;
  const rotation = manager ? (manager.rotation ?? 3) - 3 : 0;
  if (youthShift === 0 && rotation === 0) return squad;
  const tiredAt = BALANCE.rotation.tiredAt;
  return squad.map((p) => {
    let cond = p.cond;
    if (youthShift !== 0 && ageOn(p.birth, state.today) <= C.youthAge) cond += youthShift;
    if (rotation !== 0 && p.cond < tiredAt) cond -= rotation * C.rotationRest * (tiredAt - p.cond);
    cond = Math.max(1, Math.round(cond));
    return cond === p.cond ? p : { ...p, cond };
  });
}

/** İki kanattan belirgin biçimde öne çıkanı (0 sol, 2 sağ) ve farkı; yoksa [-1, 0]. */
function standout(lanes: readonly number[]): [number, number] {
  const left = lanes[0]!;
  const right = lanes[2]!;
  const diff = Math.abs(left - right);
  if (Math.max(left, right) < C.memoDanger || diff < C.memoMargin) return [-1, 0];
  return [left > right ? 0 : 2, diff];
}

const confOf = (margin: number): number => Math.max(0, Math.min(100, 30 + 10 * margin));

/**
 * Maç bitince iki taraftaki YZ hocası rakibe dair bulgularını yazar (tam motorlu maç). Aynı rakibin eski kayıtları
 * silinir: hoca en son karşılaşmayı hatırlar. Kullanıcının ve menajersiz kulübün hafızası tutulmaz. İlk oyuncu
 * değişikliği dakikası da (herkesin gördüğü) hocanın geçmişine yazılır.
 */
export function noteMeeting(state: GameState, ms: MatchState): void {
  for (let side = 0; side < 2; side++) {
    const club = state.clubs[ms.clubs[side]!]!;
    const opp = state.clubs[ms.clubs[1 - side]!]!;
    const manager = club.id === state.user.clubId ? undefined : managerOf(state, club);
    if (!manager) continue;
    const team = ms.teams[side]!;
    const other = ms.teams[1 - side]!;
    const sub = ms.events.find((e) => e.t === EV.sub && e.s === side);
    manager.subMins = [...(manager.subMins ?? []), sub ? sub.m : 0].slice(-C.subMinsMax);
    const found: Omit<CoachMemo, 'club' | 'coach' | 'day'>[] = [];
    const [hurt, hurtBy] = standout(team.danger);
    if (hurt >= 0) found.push({ kind: MEMO.guard, value: hurt, conf: confOf(hurtBy) });
    // Rakibin sağ koridoru bizim sol kanadımızdır.
    const created = [other.danger[2]!, other.danger[1]!, other.danger[0]!];
    const [hit, hitBy] = standout(created);
    if (hit >= 0) found.push({ kind: MEMO.attack, value: hit, conf: confOf(hitBy) });
    // Başlama vuruşundaki pres (`base`: plan, ardından DIAL_KEYS sırası) ya da maç sonundaki pres.
    if (team.tactic.pressing >= 3 || team.base[1 + DIAL_KEYS.indexOf('pressing')]! >= 3) {
      const net = team.metric[5]! - team.metric[11]!;
      if (Math.abs(net) >= C.memoPress) found.push({ kind: MEMO.press, value: net > 0 ? 1 : -1, conf: confOf(Math.abs(net) - C.memoPress + 1) });
    }
    // V4.1: sonuç (hızlı modelin de yazabildiği tek bulgu; plan seçimini iter, bkz. matchPlan `choosePlan`). Öbür
    // bulgularla iki yer için yarışır.
    const diff = ms.score[side]! - ms.score[1 - side]!;
    if (Math.abs(diff) >= 2) found.push({ kind: MEMO.result, value: diff, conf: confOf(Math.abs(diff) * 2) });
    found.sort((a, b) => b.conf - a.conf || a.kind - b.kind);
    const keep = found.slice(0, 2);
    if (team.changes.length >= 4) keep.push({ kind: MEMO.react, value: team.changes[1]!, conf: team.changes[0]! });
    if (team.answers) keep.push(...answersToKeep(team.answers));
    const memo = (manager.memo ?? []).filter((m) => m.club !== opp.id);
    const key = coachKey(state, opp);
    for (const f of keep) memo.push({ club: opp.id, coach: key, day: state.today, ...f });
    manager.memo = memo.slice(-C.memoMax);
  }
}

/** Hafızadaki bulgu ve etkili güveni (zamanla ve rakibin hocası değiştiyse azalır). */
export interface MemoFinding {
  kind: number;
  value: number;
  /** Kayıttaki güven (react için dakika) ve bugünkü etkili güven 0..100. */
  conf: number;
  weight: number;
  day: number;
  /** Rakibin hocası o maçtan beri değişti mi. */
  coachChanged: boolean;
  /** Rakibin çekirdek kadrosundan o maçtan sonra gelenlerin payı (0..1; hafıza bu kadar zayıflar). */
  turnover: number;
}

/**
 * Hızlı modelle oynanan maçın hafızası (V4.1 / C6.5): hızlı model koridor ve pres göremez; yalnızca sonuç (iki ve
 * daha çok fark) yazılır. Tam motordaki gibi hoca o rakiple en son karşılaşmayı hatırlar.
 */
export function noteQuickMeeting(state: GameState, home: Club, away: Club, hg: number, ag: number): void {
  for (const [club, opp, diff] of [[home, away, hg - ag], [away, home, ag - hg]] as const) {
    const manager = club.id === state.user.clubId ? undefined : managerOf(state, club);
    if (!manager) continue;
    const memo = (manager.memo ?? []).filter((m) => m.club !== opp.id);
    if (Math.abs(diff) >= 2) memo.push({ club: opp.id, coach: coachKey(state, opp), day: state.today, kind: MEMO.result, value: diff, conf: confOf(Math.abs(diff) * 2) });
    manager.memo = memo.slice(-C.memoMax);
  }
}

/**
 * Rakibin kadrosu o maçtan beri ne kadar değişti (C6.5): rakibin en iyi `squadCore` oyuncusundan (güce göre) o günden
 * sonra kulübe katılanların payı (0..1). Hafıza bu payla zayıflar.
 */
function squadTurnover(state: GameState, opp: Club, day: number): number {
  const core = squadOf(state, opp).sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, CORE);
  if (core.length === 0) return 0;
  // Oyunun başında bütün kadro aynı gün "katılmış" sayılır: başlangıç günü katılım sayılmaz.
  const start = state.meta.startDay;
  return core.filter((p) => p.joined > day && p.joined > start).length / core.length;
}
const CORE = 14;

/** `manager` hocasının `opp` kulübüne dair hatırladıkları (en güçlüsü başta). */
export function memoryFor(state: GameState, manager: Manager | undefined, opp: Club): MemoFinding[] {
  if (!manager) return [];
  const key = coachKey(state, opp);
  const out: MemoFinding[] = [];
  let turnover = -1;
  let turnoverDay = -1;
  for (const m of manager.memo ?? []) {
    if (m.club !== opp.id) continue;
    const age = Math.max(0, state.today - m.day);
    const fade = Math.max(0, 1 - age / C.memoDays);
    const coachChanged = m.coach !== key;
    // Kadro değişimi (C6.5): o maçtan sonra gelen oyuncuların payı kadar zayıflar (aynı günün kayıtları bir kez hesaplanır).
    if (turnoverDay !== m.day) {
      turnover = squadTurnover(state, opp, m.day);
      turnoverDay = m.day;
    }
    const base = m.kind === MEMO.react || m.kind === MEMO.answer ? 100 : m.conf;
    const weight = Math.round(base * fade * (coachChanged ? C.memoCoach : 1) * (1 - turnover));
    out.push({ kind: m.kind, value: m.value, conf: m.conf, weight, day: m.day, coachChanged, turnover });
  }
  return out.sort((a, b) => b.weight - a.weight || a.kind - b.kind);
}

/** Maç önü planında kullanılabilecek bulgular (react hariç, etkili güveni eşiği geçen). */
export function usableMemory(state: GameState, manager: Manager | undefined, opp: Club): MemoFinding[] {
  return memoryFor(state, manager, opp).filter((f) => f.kind !== MEMO.react && f.kind !== MEMO.answer && f.weight >= C.memoUse);
}

/**
 * Bu rakibe karşı geçen sefer işe yaramayıp geri alınan tepki türleri (bit maskesi, `REACT` sırası; M1b): hoca onları
 * bir sonraki maçta denemez. Hafıza zayıfladıysa (`memoUse` altı) ya da hoca yoksa 0.
 */
export function avoidMask(state: GameState, manager: Manager | undefined, opp: Club): number {
  let mask = 0;
  for (const f of memoryFor(state, manager, opp)) {
    if (f.kind !== MEMO.answer || f.weight < C.memoUse) continue;
    const a = answerOf(f.value);
    if (a.outcome === 1) mask |= 1 << a.kind;
  }
  return mask;
}
