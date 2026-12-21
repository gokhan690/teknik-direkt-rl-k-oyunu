/**
 * Maç önü rakip hoca analizi (V4 / C6): kullanıcının sıradaki rakibinin hocası genelde ne yapar.
 *
 * Kaynaklar yalnızca herkesin bilebildikleridir: rakibin tam motorla oynadığı son maçlarda sahada gösterdiği oyun
 * (`club.shown`, kullanıcının analiz ekibinin bakabildiği kadar; career/observe.ts), hocanın bilinen anlayışı (hocalar
 * tarzını kulüpten kulübe taşır), son maçlarındaki ilk oyuncu değişikliği dakikası ve aynı rakiple geçen karşılaşmada
 * sahada görülen (kanatlardan gelen tehlike, ilk plan değişikliği). Rakibin bu maç için verdiği talimat, kuracağı plan
 * ve oyuncuların gizli değerleri okunmaz; kullanıcının açıklanmamış ilk 11'i de bu görünüme girmez.
 */

import { answerOf, MEMO, memoryFor } from '../career/coachStyle';
import { managerOf } from '../career/managers';
import { guessPlan } from '../career/matchPlan';
import { estimateStyle, SOURCE } from '../career/observe';
import type { GameState } from '../model/state';
import { findPlayer } from '../world/lookup';
import { displayManagerFull } from '../names/active';
import { clubRef, joinName, type ClubRef } from './common';
import { fixtureView, type FixtureView } from './comp';

/** Rakip hocanın bilinen profili (karakteri ve kulüpten kulübe taşıdığı anlayış). */
export interface RivalCoachProfile {
  name: string;
  /** Resmi tam ad: yalnız gerçek isim modunda ve paket verdiyse. */
  fullName?: string;
  /** [risk, sabır, uyum] 1..5. */
  traits: number[];
  /** Tercih ettiği iki diziliş ailesi (FORMATIONS indeksi; birincisi asıl tercih). */
  families: number[];
  /** Bilinen anlayışı: pres 1..3, pas 1 kısa … 3 uzun, savunma hattı 1..3. */
  pressing: number;
  passing: number;
  line: number;
  /** Gençlere güven, rotasyon ve oyuncu değiştirme eğilimi (1..5). */
  youth: number;
  rotation: number;
  subs: number;
  /** Bu kulüpteki görev süresi (gün). */
  days: number;
}

/** Hocanın aynı rakiple geçen karşılaşmadan hatırlayabileceği (MEMO türü, değer, bugünkü ağırlık 0..100). */
export interface RivalMemoryView {
  kind: number;
  value: number;
  /** Etkili güven (react türünde 100 ölçeğinde tazelik); `conf`: kayıttaki güven ya da (react) dakika. */
  weight: number;
  conf: number;
  /** Karşılaşmadan bu yana geçen gün ve o maçtan beri senin tarafında hoca değişti mi. */
  ago: number;
  coachChanged: boolean;
  /** Rakibin (senin) çekirdek kadrondan o maçtan sonra gelenlerin yüzdesi (hafıza bu kadar zayıflar; V4.1 / C6.5). */
  turnover: number;
  /**
   * V4.1 / M1b (`MEMO.answer`): hocanın geçen karşılaşmada senin oyununa verdiği maç içi cevap — tepki türü (`REACT`),
   * biçimi, sonucu (0 kaldı, 1 işe yaramadı ve geri aldı, 2 yarıda kaldı) ve dakikası (`conf`). Başka türlerde yok.
   */
  answer?: { react: number; flavour: number; outcome: number };
}

export interface RivalCoachView {
  fixture: FixtureView;
  opponent: ClubRef;
  /** Rakip hoca; menajersiz kulüpte null. */
  coach: RivalCoachProfile | null;
  /** Tahminin kaynağı (`observe.ts SOURCE`: 0 yok, 1 son maçlar, 2 hocanın bilinen anlayışı) ve bakılan maç sayısı. */
  source: number;
  of: number;
  /** Beklenen diziliş ailesi (FORMATIONS indeksi; -1 bilinmiyor), pres ve pas (1..3; 0 belirgin değil) ve kaç maçta görüldükleri. */
  formation: number;
  pressing: number;
  passing: number;
  seen: number[];
  /** Beklenen oyun planı (PLAN; -1 tahmin yok). */
  plan: number;
  /** Son tam motorlu maçlarında ilk oyuncu değişikliğinin ortalama dakikası (kayıt yoksa -1) ve kayıt sayısı. */
  firstSub: number;
  subSamples: number;
  /**
   * Aynı rakiple geçen karşılaşmanın izleri (en güçlüsü başta; türler `MEMO`: 1 yediği kanat, 2 bulduğu kanat, 3 pres
   * tuttu/kırıldı, 4 maç içindeki ilk plan değişikliği). Kanat değerleri rakibin kendi bakışıyladır (0 sol, 2 sağ).
   */
  memory: RivalMemoryView[];
  /** Gözlem az (iki maçtan az): hocanın temel planı ağır basar. */
  thin: boolean;
  /** V4.1: rakibin son maçta sahaya çıktığı yerleşim [diziliş, varyant] (herkesin gördüğü; maç önü seçimin izi). */
  lastShape: [number, number] | null;
  /** V4.1 / C6.2: açıklanan ilk 11'in son maçından bu yana dinlendiği gün (ortanca; bilinmiyorsa -1). */
  rest: number;
}

/** Kullanıcının sıradaki maçının rakip hoca analizi; sıradaki maç yoksa ya da rakip belli değilse null. */
export function rivalCoachView(state: GameState): RivalCoachView | null {
  const id = state.user.clubId;
  const fixture = state.fixtures.find((f) => !f.played && (f.home === id || f.away === id));
  if (!fixture || fixture.home < 0 || fixture.away < 0) return null;
  const user = state.clubs[id]!;
  const opp = state.clubs[fixture.home === id ? fixture.away : fixture.home]!;
  const manager = managerOf(state, opp);
  const seen = estimateStyle(state, user, opp);
  const coach: RivalCoachProfile | null = manager
    ? {
        name: joinName(manager.first, manager.last),
        ...(displayManagerFull(manager.id) !== undefined ? { fullName: displayManagerFull(manager.id)! } : {}),
        traits: [manager.risk, manager.patience, manager.adapt],
        families: [manager.formation, manager.alt ?? manager.formation],
        pressing: manager.pressing, passing: manager.passing, line: manager.line ?? 2,
        youth: manager.youth ?? 3, rotation: manager.rotation ?? 3, subs: manager.subs ?? 3,
        days: Math.max(0, state.today - manager.since),
      }
    : null;
  const mins = (manager?.subMins ?? []).filter((m) => m > 0);
  const firstSub = mins.length > 0 ? Math.round(mins.reduce((a, b) => a + b, 0) / mins.length) : -1;
  const memory = memoryFor(state, manager, user)
    .filter((f) => f.weight > 0)
    .map((f) => ({
      kind: f.kind, value: f.value, weight: f.weight, conf: f.conf, ago: Math.max(0, state.today - f.day), coachChanged: f.coachChanged,
      turnover: Math.round(f.turnover * 100),
      ...(f.kind === MEMO.answer ? { answer: (({ kind, flavour, outcome }) => ({ react: kind, flavour, outcome }))(answerOf(f.value)) } : {}),
    }));
  // Son oynadığı günlerin ortancası (rakibin şu anki ilk 11'i; oynamış oyuncu azsa bilinmiyor).
  const days: number[] = [];
  for (const slot of opp.tactic.slots) {
    const p = slot.player === null ? undefined : findPlayer(state, slot.player);
    if (p && p.played > 0 && p.played < state.today) days.push(state.today - p.played);
  }
  days.sort((a, b) => a - b);
  const played = state.fixtures.some((f) => f.played && (f.home === opp.id || f.away === opp.id));
  return {
    fixture: fixtureView(state, fixture),
    opponent: clubRef(opp),
    coach,
    source: seen.source,
    of: seen.of,
    formation: seen.formation,
    pressing: seen.pressing,
    passing: seen.passing,
    seen: [...seen.seen],
    plan: guessPlan(seen),
    firstSub,
    subSamples: mins.length,
    memory,
    thin: seen.source !== SOURCE.matches || seen.of < 2,
    lastShape: manager && played ? [opp.tactic.formation, opp.tactic.variant] : null,
    rest: days.length >= 6 ? days[Math.floor(days.length / 2)]! : -1,
  };
}
