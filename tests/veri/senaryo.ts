/**
 * Kontrollü senaryo düzeneği (V4.1 / M2): aynı takım, aynı rakip, aynı maç tohumu; yalnızca BİR oyuncunun tek bir
 * özelliği (alışkanlık, rol, özellik ailesi, kaleci tipi) değişir. Her fikstür iki kez oynanır (eşli tasarım); farkın
 * ortalaması ve %95 güven aralığı tohumlar boyunca birleştirilir.
 *
 * Denetim kuralları:
 * - Tohum listesi (`SEEDS`) sabittir ve bütün senaryolarda aynıdır; bir iddia tutmazsa tohum değiştirilmez, raporlanır.
 * - Ölçülen oyuncu maç boyunca sahadadır: ev sahibinin oyuncu değiştirme hakkı sıfırlanır, taktiğine YZ dokunmaz
 *   (`hands`). Sakatlık ya da kırmızı kartla çıkarsa oyuncu sayaçları dakikasına göre 90'a ölçeklenir.
 * - Maç motorunun zar akışı iki kolda aynı başlar; ilk farklı olaydan sonra ayrışır (fark bu yüzden gürültülüdür).
 */
import { playToEnd } from '../../src/engine/match/engine';
import { AX, GKC } from '../../src/engine/match/keeper';
import { invalidateCache } from '../../src/engine/match/prepare';
import { CT, MT, type MatchState } from '../../src/engine/match/types';
import type { GameState, Tactic } from '../../src/engine/model/state';
import { setupMatch } from '../../src/engine/sim/matchday';
import { cloneTactic } from '../../src/engine/tactics/tactic';
import { newGame } from '../../src/engine/testkit';

/** Bütün senaryolarda aynı, sabit tohum listesi (dünya başına bir oyun). */
export const SEEDS = ['senaryo-a', 'senaryo-b', 'senaryo-c'] as const;

const worlds = new Map<string, GameState>();
/** Dünyanın başlangıç taktikleri (kulüp sırasıyla): `playArm` her maçtan önce iki kulübü buna döndürür. */
const starts = new Map<GameState, Tactic[]>();
function world(seed: string): GameState {
  let g = worlds.get(seed);
  if (!g) {
    g = newGame(seed);
    worlds.set(seed, g);
    starts.set(g, g.clubs.map((c) => cloneTactic(c.tactic)));
  }
  return g;
}

/** Ölçülen oyuncuya ya da maça uygulanan değişiklik (`slot`: ev sahibinin ölçülen mevkisi). */
export type Arm = (ms: MatchState, slot: number) => void;
/** Okuma: `pin` ölçülen oyuncunun maç oyuncusu indeksi. */
export type Read = (ms: MatchState, pin: number) => number;

export interface Measure {
  key: string;
  label: string;
  read: Read;
  /** Oyuncu sayacı: oyuncunun sahada kaldığı süreye göre 90 dakikaya ölçeklenir. */
  player?: boolean;
  /** Oran ölçüsü: [pay, payda] okuması; kolda payda 0 ise o çift bu ölçüye girmez. */
  ratio?: [Read, Read];
}

export interface PairStat {
  key: string;
  label: string;
  /** İki kolun ortalaması, farkın (A − B) ortalaması, %95 güven aralığı yarı genişliği, çift sayısı. */
  a: number;
  b: number;
  diff: number;
  ci: number;
  n: number;
}

export interface Scenario {
  /** Ölçülen oyuncunun mevkisi (POS indeksleri; ev sahibinde bunlardan ilkinde oynayan). */
  positions: readonly number[];
  /** İki kolda aynı uygulanan ön hazırlık (ör. savunma hattı). */
  prep?: Arm;
  armA: Arm;
  armB: Arm;
  measures: readonly Measure[];
  /** Tohum başına eşli maç sayısı. */
  perSeed: number;
}

function slotOf(ms: MatchState, positions: readonly number[]): number {
  const t = ms.teams[0]!;
  for (let slot = 0; slot < t.xi.length; slot++) {
    if (t.xi[slot]! >= 0 && positions.includes(t.tactic.slots[slot]!.pos)) return slot;
  }
  return -1;
}

/** Oyuncunun sahada kaldığı dakika (maç sonunda). */
function minutes(ms: MatchState, pin: number): number {
  const p = ms.players[pin]!;
  const end = p.offAt >= 0 ? p.offAt : ms.elapsed;
  return Math.max(1, (end - Math.max(0, p.onAt)) / 60);
}

function playArm(g: GameState, fixture: GameState['fixtures'][number], sc: Scenario, arm: Arm): { ms: MatchState; pin: number } | null {
  // V4.1 / M1b: maç kurulumu YZ hocasının seçtiği dizilişi kulübün kalıcı taktiğine yazar; iki kol da aynı başlangıçtan
  // kurulsun (eşleştirme gerçekten aynı maçı karşılaştırsın) diye iki kulübün taktiği her maçtan önce başlangıca döner.
  const start = starts.get(g)!;
  for (const id of [fixture.home, fixture.away]) g.clubs[id]!.tactic = cloneTactic(start[id]!);
  const ms = setupMatch(g, fixture, false, [true, true]);
  const slot = slotOf(ms, sc.positions);
  if (slot < 0) return null;
  ms.hands = 0;
  ms.teams[0]!.subsLeft = 0;
  sc.prep?.(ms, slot);
  arm(ms, slot);
  invalidateCache(ms);
  const pin = ms.teams[0]!.xi[slot]!;
  playToEnd(ms);
  return { ms, pin };
}

/** Eşli senaryoyu bütün tohumlarda oynar ve ölçü başına farkı döndürür. */
export function runPairs(sc: Scenario): PairStat[] {
  const diffs: number[][] = sc.measures.map(() => []);
  const sa = sc.measures.map(() => 0);
  const sb = sc.measures.map(() => 0);
  for (const seed of SEEDS) {
    const g = world(seed);
    let done = 0;
    for (const fixture of g.fixtures) {
      if (done >= sc.perSeed) break;
      if (fixture.cup >= 0) continue;
      const A = playArm(g, fixture, sc, sc.armA);
      if (!A) continue;
      const B = playArm(g, fixture, sc, sc.armB)!;
      done++;
      sc.measures.forEach((m, i) => {
        let va: number;
        let vb: number;
        if (m.ratio) {
          const da = m.ratio[1](A.ms, A.pin);
          const db = m.ratio[1](B.ms, B.pin);
          if (da <= 0 || db <= 0) return;
          va = m.ratio[0](A.ms, A.pin) / da;
          vb = m.ratio[0](B.ms, B.pin) / db;
        } else {
          va = m.read(A.ms, A.pin) * (m.player ? 90 / minutes(A.ms, A.pin) : 1);
          vb = m.read(B.ms, B.pin) * (m.player ? 90 / minutes(B.ms, B.pin) : 1);
        }
        diffs[i]!.push(va - vb);
        sa[i]! += va;
        sb[i]! += vb;
      });
    }
  }
  return sc.measures.map((m, i) => {
    const d = diffs[i]!;
    const n = d.length;
    const mean = d.reduce((x, y) => x + y, 0) / Math.max(1, n);
    const variance = d.reduce((x, y) => x + (y - mean) * (y - mean), 0) / Math.max(1, n - 1);
    return { key: m.key, label: m.label, a: sa[i]! / Math.max(1, n), b: sb[i]! / Math.max(1, n), diff: mean, ci: 1.96 * Math.sqrt(variance / Math.max(1, n)), n };
  });
}

/** Hüküm: amaçlanan yönde ve güven aralığı sıfırı dışlıyor → çalışıyor; ters yönde ve dışlıyor → ters; yoksa zayıf. */
export type Verdict = 'works' | 'weak' | 'wrong' | 'noHook';
export function verdict(stat: PairStat, sign: number): Verdict {
  if (Math.abs(stat.diff) <= stat.ci || stat.diff === 0) return 'weak';
  return stat.diff * sign > 0 ? 'works' : 'wrong';
}

// ---------------------------------------------------------------------------------------------
// Okumalar

/** Ölçülen oyuncunun sayaçları. */
export const pc = (counter: number): Read => (ms, pin) => ms.players[pin]?.c[counter] ?? 0;
export const px = (k: number): Read => (ms, pin) => ms.players[pin]?.x?.[k] ?? 0;
/** Ev sahibi takımın kaleci / gol sayaçları. */
export const gk = (k: number): Read => (ms) => ms.teams[0]!.gk?.[k] ?? 0;

const P = (key: string, label: string, read: Read): Measure => ({ key, label, read, player: true });
const T = (key: string, label: string, read: Read): Measure => ({ key, label, read });
const R = (key: string, label: string, num: Read, den: Read): Measure => ({ key, label, read: num, ratio: [num, den] });

/** Ölçü kataloğu: anahtar → ölçü (senaryo tabloları anahtarla seçer). */
export const MEASURES: Record<string, Measure> = Object.fromEntries(
  [
    P('touch', 'Topla buluşma', px(AX.touch)),
    P('final', 'Son iki dilimde topla buluşma', px(AX.final)),
    P('deep', 'Kendi yarısında topla buluşma', px(AX.deep)),
    R('centralShare', 'Son üçte birde merkezde topla buluşma payı', px(AX.central), (ms, pin) => px(AX.central)(ms, pin) + px(AX.wide)(ms, pin)),
    P('cross', 'Orta', px(AX.cross)),
    P('byline', 'Çizgiden orta', px(AX.byline)),
    R('crossOkShare', 'Ortanın ceza sahasına ulaşma payı', px(AX.crossOk), px(AX.cross)),
    R('bylineShare', 'Ortaların çizgiden (son dilim) açılan payı', px(AX.byline), px(AX.cross)),
    P('shot', 'Şut', pc(CT.shot)),
    P('longShot', 'Uzak şut', px(AX.longShot)),
    P('boxShot', 'Ceza sahası içi şut', px(AX.boxShot)),
    R('boxShotShare', 'Şutların ceza sahası içi payı', px(AX.boxShot), pc(CT.shot)),
    R('onTargetShare', 'İsabetli şut payı', pc(CT.onTarget), pc(CT.shot)),
    R('conversion', 'Gole çevirme (gol / şut)', pc(CT.goal), pc(CT.shot)),
    P('goal', 'Gol', pc(CT.goal)),
    P('run', 'Arkaya koşu (ara pası hedefi)', pc(CT.run)),
    P('runOk', 'Arkada top alma', pc(CT.runOk)),
    R('runOkShare', 'Arkaya koşuda topa ulaşma payı', pc(CT.runOk), pc(CT.run)),
    P('offside', 'Ofsayt', px(AX.offside)),
    P('boxRecv', 'Ceza sahasında pas alma', pc(CT.boxRecv)),
    P('oneShot', 'Karşı karşıya şut', px(AX.oneShot)),
    P('chip', 'Aşırtma denemesi', px(AX.chip)),
    P('chipGoal', 'Aşırtmayla gol', px(AX.chipGoal)),
    R('chipGoalShare', 'Aşırtmanın gole dönme payı', px(AX.chipGoal), px(AX.chip)),
    R('chipShare', 'Karşı karşıyada aşırtma payı', px(AX.chip), px(AX.oneShot)),
    P('pass', 'Pas', pc(CT.pass)),
    R('passOkShare', 'Pas isabeti', pc(CT.passOk), pc(CT.pass)),
    P('risky', 'Riskli pas (son iki dilime ileri, ara pası, uzun top)', px(AX.risky)),
    R('riskyShare', 'Riskli pas payı', px(AX.risky), pc(CT.pass)),
    P('thru', 'Ara pası', px(AX.thru)),
    P('long', 'Uzun top', px(AX.long)),
    P('longRecv', 'Uzun topun hedefi olma', px(AX.longRecv)),
    P('key', 'Kilit pas', pc(CT.key)),
    P('recv', 'Pas alma', px(AX.recv)),
    R('passShareTeam', 'Takım paslarındaki pay', pc(CT.pass), (ms) => ms.teams[0]!.stats.passes),
    P('drib', 'Topla ilerleme / dripling denemesi', pc(CT.drib)),
    P('dribOk', 'Başarılı dripling', pc(CT.dribOk)),
    R('dribOkShare', 'Dripling başarısı', pc(CT.dribOk), pc(CT.drib)),
    P('lost', 'Top kaybı', pc(CT.lost)),
    R('lostShare', 'Topla buluşma başına top kaybı', pc(CT.lost), px(AX.touch)),
    P('aerial', 'Hava topu mücadelesi', pc(CT.aerial)),
    R('aerialShare', 'Kazanılan hava topu payı', pc(CT.aerialWon), pc(CT.aerial)),
    P('aerialWon', 'Kazanılan hava topu', pc(CT.aerialWon)),
    P('press', 'Rakip yarı sahada baskı', px(AX.press)),
    P('highWin', 'Rakip yarı sahada top kazanma', px(AX.highWin)),
    P('duel', 'Driplinge müdahale denemesi', px(AX.duel)),
    P('tackle', 'Başarılı müdahale', pc(CT.tackle)),
    R('tackleShare', 'Müdahale başarısı (driplinge karşı)', pc(CT.tackle), px(AX.duel)),
    P('intercept', 'Pas kesme', pc(CT.intercept)),
    P('foul', 'Faul', pc(CT.foul)),
    T('cards', 'Kart (sarı + 2 × kırmızı)', (ms, pin) => (ms.players[pin]!.yellow > 0 ? 1 : 0) + (ms.players[pin]!.red ? 2 : 0)),
    R('cardPerFoul', 'Faul başına kart', (ms, pin) => (ms.players[pin]!.yellow > 0 ? 1 : 0) + (ms.players[pin]!.red ? 1 : 0), pc(CT.foul)),
    P('caught', 'Top kaybında açıkta kalma', px(AX.caught)),
    T('cond', 'Maç sonu kondisyon', (ms, pin) => ms.players[pin]!.cond),
    T('teamGoals', 'Takım: atılan gol', (ms) => ms.score[0]!),
    T('teamConceded', 'Takım: yenen gol', (ms) => ms.score[1]!),
    // Rakip kalecinin karşılaştığı (takımımızın) karşı karşıya pozisyon ve aşırtma (M2b).
    T('oppOneFaced', 'Rakip kaleci: karşı karşıya pozisyon', (ms) => ms.teams[1]!.gk?.[GKC.oneFaced] ?? 0),
    T('oppChip', 'Rakip kaleci: aşırtma', (ms) => ms.teams[1]!.gk?.[GKC.chip] ?? 0),
    T('oppChipGoal', 'Rakip kaleci: aşırtmadan yenen gol', (ms) => ms.teams[1]!.gk?.[GKC.chipGoal] ?? 0),
    R('oppChipShare', 'Karşı karşıya pozisyonda aşırtma payı', (ms) => ms.teams[1]!.gk?.[GKC.chip] ?? 0, (ms) => ms.teams[1]!.gk?.[GKC.oneFaced] ?? 0),
    R('oppChipGoalShare', 'Aşırtmanın gole dönme payı', (ms) => ms.teams[1]!.gk?.[GKC.chipGoal] ?? 0, (ms) => ms.teams[1]!.gk?.[GKC.chip] ?? 0),
    T('teamXg', 'Takım: xG', (ms) => ms.teams[0]!.stats.xg),
    // Plan ölçüleri (P1e): üretim (ceza sahası girişi, şut, xG, şut kalitesi) ve savunmada verilen açık (rakibin kontrada
    // ceza sahasına girişi, savunma arkasında top alışı, şutu, xG'si). Takım ölçüleri maç başınadır.
    T('teamBox', 'Takım: ceza sahasına giriş', (ms) => ms.teams[0]!.metric[MT.boxEntry] ?? 0),
    T('teamShots', 'Takım: şut', (ms) => ms.teams[0]!.stats.shots),
    R('xgPerShot', 'Takım: şut başına xG', (ms) => ms.teams[0]!.stats.xg, (ms) => ms.teams[0]!.stats.shots),
    T('oppBreakBox', 'Rakip: kontrada ceza sahasına giriş', (ms) => ms.teams[1]!.metric[MT.breakBox] ?? 0),
    T('oppBehind', 'Rakip: savunma arkasında top alma', (ms) => ms.players.reduce((n, p) => n + (p.side === 1 ? p.c[CT.runOk] ?? 0 : 0), 0)),
    T('oppShots', 'Rakip: şut', (ms) => ms.teams[1]!.stats.shots),
    T('oppXg', 'Rakip: xG', (ms) => ms.teams[1]!.stats.xg),
    // Kaleci (ev sahibinin kalecisi ve takımı)
    T('gkRush', 'Arkaya atılan topa çıkış', gk(GKC.rush)),
    T('gkRushOutside', 'Ceza sahası dışında süpürme', gk(GKC.rushOutside)),
    T('gkRushWon', 'Arkaya atılan topa kalecinin ulaşması', gk(GKC.rushWon)),
    T('gkBehindLost', 'Arkaya atılan topa forvetin ulaşması', gk(GKC.behindLost)),
    T('gkRushBeaten', 'Çıkıp açıkta kalma', gk(GKC.rushBeaten)),
    T('gkRushFoul', 'Kalecinin faulü (çıkışta / karşı karşıya)', gk(GKC.rushFoul)),
    T('gkCards', 'Kalecinin kartı (sarı + 2 × kırmızı)', (ms, pin) => (ms.players[pin]!.yellow > 0 ? 1 : 0) + (ms.players[pin]!.red ? 2 : 0)),
    T('gkClaim', 'Yüksek topa çıkıp tutma denemesi', gk(GKC.airClaim)),
    T('gkClaimOk', 'Başarılı tutma', gk(GKC.airClaimOk)),
    T('gkPunch', 'Yumruk', gk(GKC.airPunch)),
    T('gkPunchOk', 'Başarılı yumruk', gk(GKC.airPunchOk)),
    T('gkStay', 'Yüksek topta çizgide kalma', gk(GKC.airStay)),
    T('gkMiss', 'Yüksek topta ıska', gk(GKC.airMiss)),
    R('gkComeShare', 'Yüksek topa çıkma payı', (ms) => gk(GKC.airClaim)(ms, 0) + gk(GKC.airPunch)(ms, 0), (ms) => gk(GKC.airClaim)(ms, 0) + gk(GKC.airPunch)(ms, 0) + gk(GKC.airStay)(ms, 0)),
    R('gkPunchShare', 'Çıkışta yumruk payı', gk(GKC.airPunch), (ms) => gk(GKC.airClaim)(ms, 0) + gk(GKC.airPunch)(ms, 0)),
    R('gkClaimOkShare', 'Tutma başarısı', gk(GKC.airClaimOk), gk(GKC.airClaim)),
    T('gkOneFaced', 'Karşı karşıya pozisyon', gk(GKC.oneFaced)),
    T('gkOneClose', 'Karşı karşıyada açıyı kapatma', gk(GKC.oneClose)),
    R('gkOneCloseShare', 'Karşı karşıyada açıyı kapatma payı', gk(GKC.oneClose), gk(GKC.oneFaced)),
    T('gkOneRounded', 'Çalımlanma', gk(GKC.oneRounded)),
    T('gkOneGoal', 'Karşı karşıyadan yenen gol', gk(GKC.oneGoal)),
    R('gkOneGoalShare', 'Karşı karşıya pozisyonların gole dönme payı', gk(GKC.oneGoal), gk(GKC.oneFaced)),
    T('gkBackRecv', 'Kalecinin aldığı geri pas', gk(GKC.backRecv)),
    T('gkBuildShort', 'Kalecinin kısa kurma pası', gk(GKC.buildShort)),
    T('gkBuildShortOk', 'İsabetli kısa kurma pası', gk(GKC.buildShortOk)),
    T('gkKickLong', 'Kalecinin uzun vuruşu', gk(GKC.kickLong)),
    R('gkShortShare', 'Kalecinin kısa kurma payı', gk(GKC.buildShort), (ms) => gk(GKC.buildShort)(ms, 0) + gk(GKC.kickLong)(ms, 0)),
    T('gkKeeperPass', 'Kalecinin bütün pasları', gk(GKC.keeperPass)),
    T('ownThirdPass', 'Kendi üçüncü bölgede pas', gk(GKC.ownThirdPass)),
    T('ownThirdPassOk', 'Kendi üçüncü bölgede isabetli pas', gk(GKC.ownThirdPassOk)),
    T('buildLost', 'Kendi üçüncü bölgede top kaybı', gk(GKC.buildLost)),
    T('gkQuick', 'Hızlı oyuna sokma', gk(GKC.quick)),
    T('gkQuickOk', 'İsabetli hızlı oyuna sokma', gk(GKC.quickOk)),
    T('gkQuickBox', 'Hızlı başlatmadan ceza sahasına giriş', gk(GKC.quickBox)),
    T('gkQuickShot', 'Hızlı başlatmadan şut', gk(GKC.quickShot)),
    T('gkSlow', 'Yavaş başlatma', gk(GKC.slow)),
    R('gkQuickShare', 'Hızlı oyuna sokma payı', gk(GKC.quick), (ms) => gk(GKC.quick)(ms, 0) + gk(GKC.slow)(ms, 0)),
    T('gkSaves', 'Kurtarış', (ms, pin) => ms.players[pin]?.c[CT.save] ?? 0),
    R('gkSaveShare', 'Kurtarış payı (kurtarış / isabetli şut)', (ms) => ms.teams[0]!.stats.saves, (ms) => ms.teams[1]!.stats.onTarget),
    T('goalClose', 'Yenen gol: yakın şut', gk(GKC.goalClose)),
    T('goalLong', 'Yenen gol: uzak şut', gk(GKC.goalLong)),
    T('goalHeader', 'Yenen gol: kafa (orta / duran top)', gk(GKC.goalHeader)),
    T('goalOne', 'Yenen gol: karşı karşıya (ara pası)', gk(GKC.goalOne)),
    T('goalFree', 'Yenen gol: serbest vuruş', gk(GKC.goalFree)),
    T('goalPen', 'Yenen gol: penaltı', gk(GKC.goalPen)),
    T('goalBuildErr', 'Yenen gol: kurma hatası (kendi üçüncü bölgede kayıp)', gk(GKC.goalBuildErr)),
    T('goalStranded', 'Yenen gol: kaleci açıkta / aşıldı', gk(GKC.goalStranded)),
  ].map((m) => [m.key, m]),
);

export const pick = (...keys: string[]): Measure[] => keys.map((k) => {
  const m = MEASURES[k];
  if (!m) throw new Error(`ölçü yok: ${k}`);
  return m;
});
