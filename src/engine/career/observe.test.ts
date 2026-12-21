/**
 * C10: rakip hoca bilgi sınırı. Hoca kullanıcının açıklanmamış talimatını okuyamaz; maç önünde sahada görülen
 * geçmişe, açıklanan kadroya ve analiz ekibine bakar, maç içinde gördüğüne göre kanısını günceller ve karar
 * kaydına hangi gözlemin etkili olduğunu yazar.
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { playToEnd, stepMatch } from '../match/engine';
import { readPassing } from '../match/reading';
import { COACH, EV, type MatchState } from '../match/types';
import type { GameState } from '../model/state';
import { prepareLineup, setupMatch } from '../sim/matchday';
import { finishUserMatch, startUserMatch } from '../sim/userMatch';
import { ROLE } from '../staff/staff';
import { cloneTactic } from '../tactics/tactic';
import { newGame, play, playToFirstMatch } from '../testkit';
import { briefView } from '../views/brief';
import { takeJob } from './jobs';
import { dismiss, fillVacancies, managerOf } from './managers';
import { planMatch } from './matchPlan';
import { analysisDepth, estimateStyle, SOURCE } from './observe';

/** Ölçülen sayıları test çıktısına yazar (motor tiplerinde `console` yok). */
declare const console: { log: (...args: unknown[]) => void };

const R = BALANCE.match.read;
const USER = 3;

/** Olağan akışla birkaç hafta oynanmış oyun; sıradaki kullanıcı maçı bekliyor. */
function played(seed: string, days = 24): GameState {
  const g = newGame(seed, USER);
  playToFirstMatch(g);
  play(g, days);
  playToFirstMatch(g);
  return g;
}

function nextOpponent(g: GameState) {
  const fixture = g.fixtures[(g.pending as { fixture: number }).fixture]!;
  const userSide = fixture.home === USER ? 0 : 1;
  return { fixture, userSide, opp: g.clubs[userSide === 0 ? fixture.away : fixture.home]! };
}

const coachMoves = (ms: MatchState, side: number, kind: number) => ms.events.filter((e) => e.t === EV.coach && e.s === side && e.x === kind);

describe('C10 — maç önü: hoca yalnızca görüneni bilir', () => {
  it('olağan akışta oynanan maçlar kulübün sahada gösterdiği oyunu kaydeder; kayıtla taşınır', () => {
    const g = played('c10-gecmis');
    const me = g.clubs[USER]!;
    expect(me.shown.length).toBeGreaterThanOrEqual(6);
    expect(me.shown.length % 3).toBe(0);
    expect(me.shown.length).toBeLessThanOrEqual(BALANCE.plan.seenMax * 3);
    for (let i = 0; i < me.shown.length; i += 3) {
      expect(me.shown[i + 1]).toBeGreaterThanOrEqual(1);
      expect(me.shown[i + 1]).toBeLessThanOrEqual(3);
      expect([1, 2, 3]).toContain(me.shown[i + 2]);
    }
  });

  it('kabul: görünen geçmiş ve kadro aynıyken son anda gizlice kısa pastan uzun pasa geçmek rakibin başlangıç planını değiştirmez', () => {
    const g = played('c10-gizli');
    const me = g.clubs[USER]!;
    let checked = 0;
    for (const opp of g.clubs) {
      const m = opp.id === USER ? undefined : managerOf(g, opp);
      if (!m) continue;
      prepareLineup(g, opp);
      const plans = [1, 3].map((passing) => {
        const keep = cloneTactic(me.tactic);
        // Son anda, gizlice: pas, pres, tempo, hat talimatları değişir; açıklanan ilk 11 aynı kalır.
        Object.assign(me.tactic, { passing, pressing: passing, tempo: passing, defLine: passing, counter: passing === 3 ? 1 : 0 });
        const p = planMatch(g, opp, me, true);
        me.tactic = keep;
        return p;
      });
      expect(plans[1]!.tactic).toEqual(plans[0]!.tactic);
      expect(plans[1]!.notes).toEqual(plans[0]!.notes);
      expect(plans[1]!.read).toEqual(plans[0]!.read);
      checked++;
    }
    expect(checked).toBeGreaterThan(20);

    // Aynı şey gerçek maç kurulumunda: rakibin sahaya çıktığı taktik aynıdır.
    const { fixture, userSide } = nextOpponent(g);
    const setups = [1, 3].map((passing) => {
      const keep = cloneTactic(me.tactic);
      me.tactic.passing = passing;
      const ms = setupMatch(g, fixture, false, [userSide !== 0, userSide !== 1]);
      me.tactic = keep;
      return ms;
    });
    expect(setups[1]!.teams[1 - userSide]!.tactic).toEqual(setups[0]!.teams[1 - userSide]!.tactic);
    expect(setups[1]!.teams[userSide]!.tactic.passing).toBe(3);
  });

  it('plan görünen geçmişe bakar: aynı talimatla, sahada uzun oynadığı görülen takıma karşı hat geri çekilir', () => {
    const g = played('c10-gecmis-etki');
    const me = g.clubs[USER]!;
    const { opp } = nextOpponent(g);
    const m = managerOf(g, opp)!;
    Object.assign(m, { adapt: 5, risk: 3 });
    Object.assign(opp.tactic, { defLine: 3, pressing: 2 });
    prepareLineup(g, opp);
    me.tactic.passing = 2;
    me.shown = [0, 2, 3, 0, 2, 3, 0, 2, 3];
    const vsLong = planMatch(g, opp, me, true);
    me.shown = [0, 2, 2, 0, 2, 2, 0, 2, 2];
    const vsMixed = planMatch(g, opp, me, true);
    expect(vsLong.tactic.defLine).toBe(vsMixed.tactic.defLine - 1);
    const note = vsLong.notes.find((n) => n.why === 'direct')!;
    expect(note).toMatchObject({ field: 'defLine', n: 3, of: 3 });
    expect(vsLong.log.slice(0, 3)).toEqual([COACH.planLine, 3, 3]);
    expect(vsLong.estimate).toMatchObject({ source: SOURCE.matches, passing: 3, of: 3 });
  });

  it('analiz ekibi kaç maç geriye bakıldığını belirler; ekip zayıfsa tek maçla hüküm verilir', () => {
    const g = newGame('c10-analiz', USER);
    const observer = g.clubs.find((c) => c.id !== USER && managerOf(g, c))!;
    const target = g.clubs[USER]!;
    // Son maç uzun, önceki dördü kısa.
    target.shown = [0, 2, 1, 0, 2, 1, 0, 2, 1, 0, 2, 1, 0, 2, 3];
    observer.staff = observer.staff.filter((s) => s.role !== ROLE.scout);
    expect(analysisDepth(observer)).toBe(BALANCE.plan.seenDepth[0]);
    expect(estimateStyle(g, observer, target)).toMatchObject({ of: 1, passing: 3, seen: [1, 1, 1] });
    observer.staff.push({ ...g.clubs[USER]!.staff[0]!, role: ROLE.scout, skill: 18 });
    expect(analysisDepth(observer)).toBe(BALANCE.plan.seenDepth[3]);
    expect(estimateStyle(g, observer, target)).toMatchObject({ of: 5, passing: 1, seen: [5, 5, 4] });
  });

  it('kayıt yoksa: YZ hocası bilinen anlayışıyla tanınır, kullanıcı hakkında tahmin yapılmaz', () => {
    const g = newGame('c10-kayit-yok', USER);
    const [a, b] = g.clubs.filter((c) => c.id !== USER && managerOf(g, c));
    const mb = managerOf(g, b!)!;
    expect(estimateStyle(g, a!, b!)).toMatchObject({ source: SOURCE.profile, of: 0, pressing: mb.pressing, passing: mb.passing });
    // Hocanın bilinen anlayışı talimat değildir: kulübün taktiği gizlice değişse de tahmin aynıdır.
    b!.tactic.passing = mb.passing === 3 ? 1 : 3;
    expect(estimateStyle(g, a!, b!).passing).toBe(mb.passing);
    expect(estimateStyle(g, a!, g.clubs[USER]!)).toMatchObject({ source: SOURCE.none, pressing: 0, passing: 0, formation: -1 });
  });

  it('hoca değişince kulübün geçmişi sıfırlanır; kullanıcının geçmişi yeni kulübüne taşınır', () => {
    const g = played('c10-tasinir');
    const mine = [...g.clubs[USER]!.shown];
    expect(mine.length).toBeGreaterThan(0);
    const club = g.clubs.find((c) => c.id !== USER && c.shown.length > 0 && managerOf(g, c))!;
    dismiss(g, club);
    for (const job of g.jobs) job.day = g.today - 30;
    fillVacancies(g);
    expect(club.manager).not.toBeNull();
    expect(club.shown).toEqual([]);

    // İtibarı kullanıcıya açık en küçük kulübün koltuğu boşalır; kullanıcı oraya geçer.
    const target = g.clubs.filter((c) => c.id !== USER && c.id !== club.id && managerOf(g, c)).sort((a, b) => a.rep - b.rep)[0]!;
    dismiss(g, target);
    finishUserMatch(g);
    const before = [...g.clubs[USER]!.shown];
    takeJob(g, target.id);
    expect(g.clubs[target.id]!.shown).toEqual(before);
    expect(g.clubs[USER]!.shown).toEqual([]);
  });

  it('hocanın pres, tempo ve pas anlayışı da kulüp değiştirince onunla gelir', () => {
    const g = newGame('c10-profil', USER);
    const clubs = g.clubs.filter((c) => c.id !== USER && c.manager !== null).slice(0, 8);
    const before = new Map(g.managers.map((m) => [m.id, [m.risk, m.patience, m.adapt, m.pressing, m.tempo, m.passing, m.mentality]]));
    const was = new Map(clubs.map((c) => [c.id, c.manager]));
    for (const club of clubs) dismiss(g, club);
    for (const job of g.jobs) job.day = g.today - 30;
    fillVacancies(g);
    let moved = 0;
    for (const club of clubs) {
      const m = managerOf(g, club);
      if (!m) continue;
      const old = before.get(m.id);
      if (old) expect([m.risk, m.patience, m.adapt, m.pressing, m.tempo, m.passing, m.mentality]).toEqual(old);
      // Yeni kulübün taktiği gelen hocanın anlayışını taşır.
      expect([club.tactic.pressing, club.tactic.tempo, club.tactic.passing]).toEqual([m.pressing, m.tempo, m.passing]);
      if (old && was.get(club.id) !== m.id) moved++;
    }
    expect(moved).toBeGreaterThan(0);
  });

  it('rövanş özeti rakibin planını ya da talimatını okumaz: gizli talimat değişince beklenti değişmez', () => {
    const g = played('c10-ozet');
    const first = JSON.stringify(briefView(g));
    for (const club of g.clubs) {
      if (club.id === USER) continue;
      Object.assign(club.tactic, { mentality: 5, passing: 3, pressing: 3, flank: 2, guard: 1 });
    }
    expect(JSON.stringify(briefView(g))).toBe(first);
  });
});

describe('C10 — maç içi: gözlem kanıyı günceller', () => {
  it('okuma kuralı: yeterli gözlem yoksa kanı değişmez; uyumlu hoca daha az gözlemle karar verir; uyumsuz hiç okumaz', () => {
    expect(readPassing(30, 150, 1, 1)).toBe(1);
    expect(readPassing(30, 150, 2, 1)).toBe(1);
    expect(readPassing(R.longs[4]! - 1, 40, 5, 1)).toBe(1);
    expect(readPassing(R.longs[4]!, 50, 5, 1)).toBe(3);
    expect(readPassing(R.longs[4]!, 50, 3, 1)).toBe(1);
    expect(readPassing(R.longs[2]!, 100, 3, 1)).toBe(3);
    // Uzun top sayısı çok ama pay düşük (çok paslı oyun): uzun sayılmaz.
    expect(readPassing(20, 300, 5, 0)).toBe(1);
    // "Uzun" kanısından dönmek için pay belirgin düşmeli.
    expect(readPassing(24, 200, 5, 3)).toBe(3);
    expect(readPassing(12, 200, 5, 3)).toBe(1);
    expect(readPassing(20, 200, 5, 2)).toBe(2);
  });

  /** Kullanıcı geçmişte kısa oynamış görünür, bu maçta gizlice uzun oynar; rakip hoca `adapt` uyumludur. */
  function secretLong(seed: string, adapt: number) {
    const g = newGame(seed, USER);
    playToFirstMatch(g);
    const { userSide, opp } = nextOpponent(g);
    const me = g.clubs[USER]!;
    Object.assign(managerOf(g, opp)!, { adapt, risk: 3, patience: 3 });
    // Hat en geride başlamasın diye rakibin kulüp taktiği yüksek hatla kurulur.
    Object.assign(opp.tactic, { defLine: 3, pressing: 2 });
    me.shown = [me.tactic.formation, 2, 1, me.tactic.formation, 2, 1, me.tactic.formation, 2, 1];
    me.tactic.passing = 3;
    const ms = startUserMatch(g);
    return { g, ms, side: 1 - userSide, userSide };
  }

  it('kabul: uzun topları yeterince gözleyen uyumlu hoca savunma hattını geri çeker; karar kaydı gözlemi gösterir', () => {
    let seen = 0;
    for (let i = 0; i < 8; i++) {
      const { ms, side, userSide } = secretLong(`c10-uzun-${i}`, 5);
      const start = ms.teams[side]!.tactic.defLine;
      // Başlangıç planı kısa pas beklentisiyle kurulmuştur (uzun top bilinmiyor).
      expect(ms.teams[side]!.read[1]).toBe(1);
      playToEnd(ms);
      const drops = coachMoves(ms, side, COACH.dropLine);
      if (drops.length === 0) {
        // Karar yoksa nedeni gözlemdir: uzun top payı eşiğe hiç ulaşmamıştır (ya da hat zaten en geridedir).
        expect(start <= 1 || ms.teams[side]!.read[1] !== 3).toBe(true);
        continue;
      }
      expect(drops).toHaveLength(1);
      const d = drops[0]!;
      // Karar kaydı: kaç pasın kaçı uzundu. Eşiklerin altında karar verilmez.
      expect(d.n).toBeGreaterThanOrEqual(R.longs[4]!);
      expect(d.n! / d.of!).toBeGreaterThanOrEqual(R.long);
      expect(d.n).toBeLessThanOrEqual(ms.teams[userSide]!.longs);
      expect(d.m).toBeGreaterThanOrEqual(5);
      seen++;
    }
    expect(seen).toBeGreaterThanOrEqual(4);
  });

  it('hat kararı gerçekten uygulanır: karar dakikasından önce plan hattı, sonra bir basamak gerisi', () => {
    const { ms, side } = secretLong('c10-uzun-0', 5);
    const start = ms.teams[side]!.tactic.defLine;
    expect(start).toBeGreaterThan(1);
    let moved = -1;
    for (let t = 300; t <= 5400 && moved < 0; t += 300) {
      stepMatch(ms, t);
      if (ms.teams[side]!.tactic.defLine < start) moved = t;
    }
    expect(moved).toBeGreaterThan(300);
    expect(ms.teams[side]!.tactic.defLine).toBe(start - 1);
    expect(coachMoves(ms, side, COACH.dropLine)).toHaveLength(1);
  });

  it('uyumu düşük hoca aynı maçta uzun topları okumaz; kısa oynayan takıma karşı kimse hattı çekmez', () => {
    for (let i = 0; i < 3; i++) {
      const low = secretLong(`c10-uzun-${i}`, 2);
      playToEnd(low.ms);
      expect(coachMoves(low.ms, low.side, COACH.dropLine)).toHaveLength(0);
      expect(low.ms.teams[low.side]!.read[1]).toBe(1);

      const g = newGame(`c10-uzun-${i}`, USER);
      playToFirstMatch(g);
      const { opp, userSide } = nextOpponent(g);
      Object.assign(managerOf(g, opp)!, { adapt: 5, risk: 3 });
      Object.assign(opp.tactic, { defLine: 3, pressing: 2 });
      g.clubs[USER]!.tactic.passing = 1;
      const ms = startUserMatch(g);
      playToEnd(ms);
      expect(coachMoves(ms, 1 - userSide, COACH.dropLine)).toHaveLength(0);
    }
  });

  it('yanlış beklenti maçta düzelir: uzun top bekleyip hattı geri çeken hoca, rakip kısa oynayınca hattı öne alır', () => {
    // Tohum: hocanın "top saklıyorlar" okumasıyla (holdPress) hattı daha önce öne almadığı bir maç (şema 18'de alışkanlıklar
    // pas trafiğini değiştirdiği için yeniden seçildi).
    const g = newGame('c10-duzelt-3', USER);
    playToFirstMatch(g);
    const { opp, userSide } = nextOpponent(g);
    const me = g.clubs[USER]!;
    Object.assign(managerOf(g, opp)!, { adapt: 4, risk: 5 });
    Object.assign(opp.tactic, { defLine: 3, pressing: 2 });
    me.shown = [me.tactic.formation, 2, 3, me.tactic.formation, 2, 3, me.tactic.formation, 2, 3];
    me.tactic.passing = 1;
    const ms = startUserMatch(g);
    const side = 1 - userSide;
    expect(ms.teams[side]!.tactic.defLine).toBe(2);
    expect(ms.teams[side]!.read).toEqual([3, 3, -1, 0]);
    stepMatch(ms, 30);
    // Maçın başında plan kararı kayda geçer: üç maçın üçünde uzun oynadığı görüldü.
    expect(coachMoves(ms, side, COACH.planLine)[0]).toMatchObject({ n: 3, of: 3 });
    // Karar anında hat öne alınır (maçın sonundaki skor planı hattı yeniden değiştirebilir: o ayrı bir karardır).
    while (ms.period !== 4 && coachMoves(ms, side, COACH.pushLine).length === 0) stepMatch(ms, ms.sec + 30);
    expect(ms.teams[side]!.tactic.defLine).toBe(3);
    playToEnd(ms);
    const push = coachMoves(ms, side, COACH.pushLine);
    expect(push).toHaveLength(1);
    expect(push[0]!.n! / push[0]!.of!).toBeLessThan(R.back);
    expect(push[0]!.of).toBeGreaterThanOrEqual(R.passes[3]!);
  });

  it('gözlem kaydı sonucu değiştirmez: anlatım kapalıyken de aynı kararlar ve aynı skor', () => {
    const a = secretLong('c10-uzun-1', 5);
    const g = newGame('c10-uzun-1', USER);
    playToFirstMatch(g);
    const { fixture, userSide, opp } = nextOpponent(g);
    Object.assign(managerOf(g, opp)!, { adapt: 5, risk: 3, patience: 3 });
    Object.assign(opp.tactic, { defLine: 3, pressing: 2 });
    const me = g.clubs[USER]!;
    me.shown = [me.tactic.formation, 2, 1, me.tactic.formation, 2, 1, me.tactic.formation, 2, 1];
    me.tactic.passing = 3;
    const quiet = setupMatch(g, fixture, false, [userSide !== 0, userSide !== 1]);
    playToEnd(a.ms);
    playToEnd(quiet);
    expect(quiet.score).toEqual(a.ms.score);
    expect(quiet.teams.map((t) => t.stats)).toEqual(a.ms.teams.map((t) => t.stats));
    expect(quiet.teams[a.side]!.tactic.defLine).toBe(a.ms.teams[a.side]!.tactic.defLine);
  });
});

describe('C10 — maç içi: skor ve yorgunluk da değişiklikleri etkiler', () => {
  function aiMatch(seed: string, traits: [number, number, number]) {
    const g = newGame(seed, USER);
    const fixture = g.fixtures.find((f) => f.comp >= 0 && f.home !== USER && f.away !== USER)!;
    const m = managerOf(g, g.clubs[fixture.home]!)!;
    [m.risk, m.patience, m.adapt] = traits;
    g.clubs[fixture.home]!.tactic.mentality = 3;
    return setupMatch(g, fixture, false, [true, true]);
  }
  const C = BALANCE.match.coach;
  /** İkinci yarının `sec` saniyesine kadar oynatır (ilk yarı uzatmasıyla devre arasına kadar sürer). */
  const until = (ms: MatchState, sec: number): void => {
    if (ms.period < 2) stepMatch(ms, 5400);
    stepMatch(ms, sec);
  };

  it('skor: gözü kara hoca gerideyken erken açılır, temkinli hoca aynı dakikada bekler', () => {
    const bold = aiMatch('c10-skor', [5, 3, 1]);
    const careful = aiMatch('c10-skor', [1, 3, 1]);
    for (const ms of [bold, careful]) {
      until(ms, C.chaseFrom[4]! * 60 - 290);
      ms.score = [0, 2];
      // Karar 5 dakikalık dilimlerdedir; ilk yarının uzatması dilimleri kaydırır (dünyaya bağlı). Açılma dakikasından
      // sonra en az bir dilim oynatılır.
      until(ms, Math.max(ms.sec, C.chaseFrom[4]! * 60) + 310);
    }
    expect(bold.teams[0]!.tactic.mentality).toBe(Math.min(5, bold.teams[0]!.baseMentality + 1));
    expect(careful.teams[0]!.tactic.mentality).toBe(careful.teams[0]!.baseMentality);
  });

  it('skor: öndeyken temkinli hoca gözü kara hocadan önce kapanır (davranışın kendisi; dakika dilimine bağlı değil)', () => {
    // V4.1 / M1b: eski sınama kapanmayı mutlak bir 5 dakikalık pencerede arıyordu; ilk yarının uzatması karar dilimlerini
    // kaydırınca (dünyaya bağlı) pencere kaçıyordu. Burada iki hoca aynı tohumla öne geçirilir (gol yenirse fark yeniden
    // kurulur) ve kapanma dakikası dakika dakika izlenir: temkinli hoca her tohumda kendi eşiğinden (holdFrom[0]) önce
    // kapanmaz, gözü kara hocadan önce kapanır ve maç bitmeden kapanır. Tohumlar toplanır.
    const closeMinute = (seed: string, traits: [number, number, number]): number => {
      const ms = aiMatch(seed, traits);
      until(ms, 50 * 60);
      for (let sec = 50 * 60; sec <= 5400; sec += 60) {
        // Fark her dakika tam bir gol (M1c): iki farka çıkınca karakterden bağımsız "rahat fark" kuralı (`comfortLead`)
        // devreye girip iki hocayı da 55'ten sonra kapatıyordu; sınanan şey tek farkı koruma eşiği (`holdFrom`).
        ms.score = [ms.score[1]! + 1, ms.score[1]!];
        until(ms, sec);
        if (ms.teams[0]!.tactic.mentality < ms.teams[0]!.baseMentality) return Math.floor(ms.sec / 60);
      }
      return 99;
    };
    // Gürültülü bir davranış tek tek tohumda kesin eşitsizlikle sınanmaz (M1c): sabit 30 tohumda eşleştirilmiş iddia —
    // temkinli hoca açıkça yarıdan fazlasında önce kapanır, ortalama farkın %95 aralığı sıfırı dışarıda bırakır; tohum
    // başına akıl sağlığı sınırları sürer. İlk beş tohum eski listedir.
    const seeds = ['c10-skor', ...Array.from({ length: 29 }, (_, i) => `c10-skor-${i + 2}`)];
    const diffs: number[] = [];
    let earlier = 0;
    for (const seed of seeds) {
      const careful = closeMinute(seed, [1, 3, 1]);
      const bold = closeMinute(seed, [5, 3, 1]);
      expect(careful).toBeGreaterThanOrEqual(C.holdFrom[0]!);
      expect(careful).toBeLessThan(90);
      if (careful < bold) earlier++;
      diffs.push(bold - careful);
    }
    const mean = diffs.reduce((a, b) => a + b, 0) / diffs.length;
    const sd = Math.sqrt(diffs.reduce((a, b) => a + (b - mean) * (b - mean), 0) / (diffs.length - 1));
    const half = (1.96 * sd) / Math.sqrt(diffs.length);
    console.log(`C10 skor: ${earlier}/${seeds.length} tohumda temkinli önce kapanır; fark (gözü kara − temkinli) ${mean.toFixed(1)} dk [${(mean - half).toFixed(1)}; ${(mean + half).toFixed(1)}]`);
    expect(earlier).toBeGreaterThanOrEqual(20);
    expect(mean - half).toBeGreaterThan(0);
  });

  it('yorgunluk: sabırsız hoca tükenen oyuncuyu erken değiştirir, sabırlı hoca aynı dakikada bekler', () => {
    const hasty = aiMatch('c10-yorgun', [3, 1, 1]);
    const patient = aiMatch('c10-yorgun', [3, 5, 1]);
    for (const ms of [hasty, patient]) {
      until(ms, C.subFrom[0]! * 60 - 290);
      const before = ms.teams[0]!.subsLeft;
      // Sahadaki herkes dinç, bir orta saha oyuncusu tükenmiş.
      // Tam kondisyon: dilim sonuna kadar düşen kondisyon eşiğin (97) altına inip ikinci değişikliğe yol açmasın.
      for (const index of ms.teams[0]!.xi) if (index >= 0) ms.players[index]!.cond = 100;
      const tired = ms.players[ms.teams[0]!.xi[5]!]!;
      tired.cond = 35;
      until(ms, C.subFrom[0]! * 60 + 330);
      if (ms === hasty) {
        expect(ms.teams[0]!.subsLeft).toBe(before - 1);
        expect(tired.offAt).toBeGreaterThanOrEqual(0);
      } else {
        expect(ms.teams[0]!.subsLeft).toBe(before);
        expect(tired.offAt).toBeLessThan(0);
      }
    }
  });
});
