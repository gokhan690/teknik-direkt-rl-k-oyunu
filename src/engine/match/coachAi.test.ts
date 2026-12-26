import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { managerOf } from '../career/managers';
import { canonicalParse, canonicalStringify } from '../core/hash';
import type { GameState } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { PLAN } from '../tactics/plans';
import { tacticProblems } from '../tactics/tactic';
import { newGame } from '../testkit';
import { isFinished, sendOff, stepMatch } from './engine';
import { judgeMove, OB, OB_COUNT, pickReaction, REACT, REACT_COUNT, TALLY, type AiView } from './reading';
import { COACH, EV, MT, type MatchState } from './types';

/**
 * V4.1 / M1 — rakip hocanın maç içi tepkileri: seçim kuralı (saf), yargı kuralı (saf) ve motor içinde kontrollü
 * senaryolar (tepki, geri alma, kırmızı kart, devre arası, uzatma, gizli bilgi, geçersiz taktik yok).
 */

const AI = BALANCE.coachAi;
const S = BALANCE.coachStyle;

function view(over: Partial<AiView> = {}): AiView {
  return {
    now: new Array<number>(OB_COUNT).fill(0),
    mark: new Array<number>(OB_COUNT + 1).fill(0),
    window: 900,
    minute: 30,
    lead: 0,
    men: 11,
    coach: [3, 3, 5],
    style: [3, 2, 2, 2],
    flank: 0,
    strikers: 1,
    canTwo: true,
    canDefend: true,
    canCentre: true,
    pmShare: 0,
    pmPasses: 0,
    undone: 0,
    done: 0,
    ...over,
  };
}
const withObs = (pairs: [number, number][], over: Partial<AiView> = {}): AiView => {
  const now = new Array<number>(OB_COUNT).fill(0);
  for (const [k, v] of pairs) now[k] = v;
  return view({ now, ...over });
};

describe('tepki seçimi (saf)', () => {
  it('gözlem eşiği aşmadıkça tepki yok; pencere kısaysa hiç bakılmaz', () => {
    expect(pickReaction(view())).toBeNull();
    expect(pickReaction(withObs([[OB.zone14, 30]], { window: AI.minWindow - 1 }))).toBeNull();
    expect(pickReaction(withObs([[OB.zone14, 30]]))?.kind).toBe(REACT.centre);
  });

  it('hoca sıklığa bakar: aynı sayı uzun pencerede eşiği aşmaz', () => {
    const n = AI.centreNeed[4]! + 1;
    expect(pickReaction(withObs([[OB.zone14, n]], { window: AI.refWindow }))?.kind).toBe(REACT.centre);
    expect(pickReaction(withObs([[OB.zone14, n]], { window: AI.refWindow * 3 }))).toBeNull();
  });

  it('aynı gözleme farklı hocalar farklı cevap verir', () => {
    const middle: [number, number][] = [[OB.zone14, 30]];
    const pm = { pmShare: AI.pmShare + 50, pmPasses: AI.pmPasses + 5 };
    // Presçi, gözü kara hoca oyun kurucuya basar; temkinli hoca merkezi kalabalıklaştırır.
    expect(pickReaction(withObs(middle, { ...pm, coach: [4, 3, 5], style: [3, 2, 3, 2] }))?.kind).toBe(REACT.playmaker);
    expect(pickReaction(withObs(middle, { ...pm, coach: [1, 3, 5], style: [3, 2, 1, 2] }))?.kind).toBe(REACT.centre);
    // Savunma arkası: hattı yüksek hoca hattı korur ama bekleri tutar (biçim 1), öbürü hattı çeker (biçim 0).
    const behind: [number, number][] = [[OB.behind, 10]];
    expect(pickReaction(withObs(behind, { style: [3, 3, 2, 2] }))).toMatchObject({ kind: REACT.behind, flavour: 1 });
    expect(pickReaction(withObs(behind, { style: [3, 1, 2, 2] }))).toMatchObject({ kind: REACT.behind, flavour: 0 });
    // Pres altında kayıp: uzun oynayan hoca uzun topla aşar, kısa pasçı sakinleşir.
    const pressed: [number, number][] = [[OB.pressed, 20]];
    expect(pickReaction(withObs(pressed, { style: [3, 2, 2, 3] }))).toMatchObject({ kind: REACT.press, flavour: 0 });
    expect(pickReaction(withObs(pressed, { style: [3, 2, 2, 1] }))).toMatchObject({ kind: REACT.press, flavour: 1 });
    // Uyumu düşük hoca aynı sayıya daha geç tepki verir.
    const edge = AI.behindNeed[4]!;
    expect(pickReaction(withObs([[OB.behind, edge]], { coach: [3, 3, 5] }))?.kind).toBe(REACT.behind);
    expect(pickReaction(withObs([[OB.behind, edge]], { coach: [3, 3, 1] }))).toBeNull();
  });

  it('ikinci toplar ve kanat: kaybedilen ikinci toplarda merkez sıklaşır; girişler bir kanattan geliyorsa oraya yüklenilir', () => {
    expect(pickReaction(withObs([[OB.lobs, 12], [OB.seconds, 2]]))).toMatchObject({ kind: REACT.centre, flavour: 2 });
    expect(pickReaction(withObs([[OB.lobs, 12], [OB.seconds, 11]]))).toBeNull();
    expect(pickReaction(withObs([[OB.createdR, 9], [OB.createdL, 1]]))).toMatchObject({ kind: REACT.flank, lane: 2 });
    expect(pickReaction(withObs([[OB.createdR, 9], [OB.createdL, 1]], { flank: 2 }))).toBeNull();
    // Gözü kara hoca tehlike yediği kanada yüklenir.
    expect(pickReaction(withObs([[OB.dangerL, 9]], { coach: [AI.pinRisk, 3, 5] }))).toMatchObject({ kind: REACT.flank, flavour: 1, lane: 1 });
  });

  it('skor tepkileri: öndeyken skoru korur, gerideyken çift forvete geçer (hocanın riskine göre dakika); bir kez', () => {
    const late = AI.protectFrom[2]!;
    expect(pickReaction(view({ lead: 1, minute: late }))?.kind).toBe(REACT.protect);
    expect(pickReaction(view({ lead: 1, minute: late - 1 }))).toBeNull();
    expect(pickReaction(view({ lead: 1, minute: late, done: 1 << REACT.protect }))).toBeNull();
    expect(pickReaction(view({ lead: 1, minute: late, canDefend: false }))).toBeNull();
    // Gözü kara hoca daha erken çift forvete geçer.
    expect(AI.twoFrom[4]!).toBeLessThan(AI.twoFrom[0]!);
    expect(pickReaction(view({ lead: -1, minute: AI.twoFrom[4]!, coach: [5, 3, 5] }))?.kind).toBe(REACT.strikers);
    expect(pickReaction(view({ lead: -1, minute: AI.twoFrom[4]!, coach: [1, 3, 5] }))).toBeNull();
    // Eksik kalınca ya da zaten iki forvetle oynarken çift forvete geçilmez.
    expect(pickReaction(view({ lead: -1, minute: 89, men: 10 }))).toBeNull();
    expect(pickReaction(view({ lead: -1, minute: 89, strikers: 2 }))).toBeNull();
  });

  it('geri alınmış tür aynı maçta yeniden seçilmez', () => {
    expect(pickReaction(withObs([[OB.zone14, 30]], { undone: 1 << REACT.centre }))).toBeNull();
  });
});

describe('tepkinin yargısı (saf)', () => {
  const base = { secs: 900, beforeSecs: 900, beforeN: 20, afterN: 5, costBeforeN: 2, costAfterN: 2 };
  it('hoca sabrı kadar bekler; hedef sayaç düşerse ve bedel yoksa hamle kalır', () => {
    expect(judgeMove({ ...base, secs: S.settle[4]! - 1 }, -1, 5)).toBe(0);
    expect(judgeMove(base, -1, 3)).toBe(1);
    // Sonuç belli ama henüz `judgeAfter` dolmadı: sürer.
    expect(judgeMove({ ...base, secs: S.settle[2]! }, -1, 3)).toBe(0);
  });
  it('hedef düşmediyse ya da bedel ağırsa geri alınır; artması gereken sayaç artmadıysa da', () => {
    expect(judgeMove({ ...base, afterN: 20 }, -1, 3)).toBe(-1);
    expect(judgeMove({ ...base, costAfterN: 12 }, -1, 3)).toBe(-1);
    expect(judgeMove({ ...base, beforeN: 5, afterN: 4 }, 1, 3)).toBe(-1);
    expect(judgeMove({ ...base, beforeN: 5, afterN: 12 }, 1, 3)).toBe(1);
  });
  it('M1c: eşit pencere, en az olay, uzayan pencere ve "karar verilemedi"', () => {
    // Önceki pencere 15 dk: sonraki 10 dk dolsa da 15 dk olana kadar beklenir (kesin başarısızlık hariç).
    expect(judgeMove({ ...base, secs: 600, afterN: 2 }, -1, 3)).toBe(0);
    expect(judgeMove({ ...base, secs: 600, afterN: 30 }, -1, 3)).toBe(-1);
    // İki pencerede toplam `minN` olaydan az: kanıt değil; pencere `maxAfter`e kadar uzar, sonra karar verilemedi (2).
    const thin = { ...base, beforeN: 1, afterN: 1, costBeforeN: 0, costAfterN: 0 };
    expect(judgeMove(thin, -1, 3)).toBe(0);
    expect(judgeMove({ ...thin, secs: AI.maxAfter }, -1, 3)).toBe(2);
    // Fark arada (hedef yönünde ama gürültü içinde): uzar, sonra karar verilemedi.
    expect(judgeMove({ ...base, afterN: 17 }, -1, 3)).toBe(0);
    expect(judgeMove({ ...base, secs: AI.maxAfter, afterN: 22 }, -1, 3)).toBe(2);
    // Gol ya da devre arası (`now`): kesinse beklemeden karar, değilse 0 (motor pencereyi yeniden başlatır).
    expect(judgeMove({ ...base, secs: 300, afterN: 0 }, -1, 3, true)).toBe(1);
    expect(judgeMove({ ...thin, secs: 300 }, -1, 3, true)).toBe(0);
  });
});

function aiFixture(g: GameState) {
  return g.fixtures.find((f) => f.comp >= 0 && f.home !== g.user.clubId && f.away !== g.user.clubId)!;
}

/** Ev sahibi hoca uyumu 5 (verilen risk / sabır); deplasman hocası tepki vermez. */
function reactive(seed: string, risk = 2, patience = 3, verbose = true, auto: [boolean, boolean] = [true, true]): MatchState {
  const g = newGame(seed);
  const fixture = aiFixture(g);
  const home = managerOf(g, g.clubs[fixture.home]!)!;
  [home.risk, home.patience, home.adapt] = [risk, patience, 5];
  const away = managerOf(g, g.clubs[fixture.away]!)!;
  [away.risk, away.patience, away.adapt] = [3, 3, 1];
  return setupMatch(g, fixture, verbose, auto);
}
const tallyOf = (ms: MatchState, kind: number, what: number) => ms.teams[0]!.reacts![kind * 4 + what]!;
const coachEvents = (ms: MatchState, x: number) => ms.events.filter((e) => e.t === EV.coach && e.s === 0 && e.x === x);
/** Rakibin merkezden ceza sahası önüne gelişini şişirir (yalnızca gözlem sayacı; oyunu değiştirmez). */
const flood = (ms: MatchState, n: number) => (ms.teams[1]!.metric[MT.zone14]! += n);
/** Kanat kapatma denemesi başlamasın (bu senaryolar yalnızca yeni tepkilere bakar). */
const noGuard = (ms: MatchState) => (ms.teams[0]!.seen = [9999, 9999, 9999]);
// Not: `stepMatch(ms, T)` dilim anı T'yi geçince durur ve o dilimin kararı bir sonraki adımın başında verilir; senaryolar
// gözlemi bu arada şişirir.

describe('maç içinde tepki, yargı ve geri alma', () => {
  it('merkezden gelen baskıya tepki verilir; işe yaramazsa hamle geri alınır ve aynı maçta yeniden denenmez', () => {
    const ms = reactive('m1-merkez');
    const team = ms.teams[0]!;
    noGuard(ms);
    stepMatch(ms, 600);
    const before = { formation: team.tactic.formation, variant: team.tactic.variant, width: team.tactic.width };
    flood(ms, 40);
    stepMatch(ms, ms.sec + 1);
    expect(tallyOf(ms, REACT.centre, TALLY.fired)).toBe(1);
    expect(coachEvents(ms, COACH.centre)).toHaveLength(1);
    expect(coachEvents(ms, COACH.centre)[0]!.n).toBeGreaterThanOrEqual(40);
    const changed = team.tactic.formation !== before.formation || team.tactic.variant !== before.variant || team.tactic.width < before.width;
    expect(changed).toBe(true);
    // Hamleden sonra da merkezden gelmeye devam: hoca sabrı kadar bekler, sonra geri alır.
    flood(ms, 60);
    for (let sec = 640; sec <= 2400 && tallyOf(ms, REACT.centre, TALLY.undone) === 0; sec += 60) stepMatch(ms, sec);
    expect(tallyOf(ms, REACT.centre, TALLY.undone)).toBe(1);
    const undo = coachEvents(ms, COACH.undo)[0]!;
    expect(undo.m - coachEvents(ms, COACH.centre)[0]!.m).toBeGreaterThanOrEqual(Math.floor(S.settle[2]! / 60) - 1);
    expect([team.tactic.formation, team.tactic.variant]).toEqual([before.formation, before.variant]);
    expect(team.tactic.width).toBe(before.width);
    // Yeniden aynı gözlem: aynı tür bir daha seçilmez.
    flood(ms, 80);
    stepMatch(ms, ms.sec + 900);
    expect(tallyOf(ms, REACT.centre, TALLY.fired)).toBe(1);
  });

  it('işe yarayan hamle kalır', () => {
    const ms = reactive('m1-kalir');
    noGuard(ms);
    stepMatch(ms, 600);
    flood(ms, 40);
    stepMatch(ms, ms.sec + 1);
    expect(tallyOf(ms, REACT.centre, TALLY.fired)).toBe(1);
    // Sonrasında ceza sahası önüne gelen top olağan sıklıkta: hamle kalır (hiçbir sayaç şişirilmez).
    for (let sec = 640; sec <= 2400 && tallyOf(ms, REACT.centre, TALLY.kept) + tallyOf(ms, REACT.centre, TALLY.undone) === 0; sec += 60) stepMatch(ms, sec);
    expect(tallyOf(ms, REACT.centre, TALLY.kept) + tallyOf(ms, REACT.centre, TALLY.undone)).toBe(1);
    expect(tallyOf(ms, REACT.centre, TALLY.kept)).toBe(1);
  });

  it('kırmızı kart süren denemeyi yarıda keser (değişiklikler kalır, yargılanmaz)', () => {
    const ms = reactive('m1-kirmizi');
    noGuard(ms);
    stepMatch(ms, 600);
    flood(ms, 40);
    stepMatch(ms, ms.sec + 1);
    expect(ms.teams[0]!.react![0]).toBe(REACT.centre);
    const slot = ms.teams[0]!.xi.findIndex((x, s) => s > 0 && x >= 0);
    sendOff(ms, 0, slot, false);
    expect(ms.teams[0]!.react![0]).toBe(-1);
    expect(tallyOf(ms, REACT.centre, TALLY.cut)).toBe(1);
    expect(tallyOf(ms, REACT.centre, TALLY.undone) + tallyOf(ms, REACT.centre, TALLY.kept)).toBe(0);
  });

  it('devre arasında hoca sabrını beklemeden yargılar', () => {
    // Sabırlı hoca (5) 660 sn bekler (`coachStyle.settle`). Hamle 2400'deki karar diliminde yapılır: ilk yarı artık 3-4 dk uzatmayla
    // 2880-3010 sn'de bittiği için bekleme devre arasından sonra dolar (eski 2100 anında 660 sn devre arasından önce doluyordu).
    // Uygulanabilir tohum: flood'dan önce hiçbir tepki yapılmamış (organik bir tepki sayaçları karıştırır; bunlar önceki ölçümde
    // "devre arasından önce yargı" sanılıyordu) ve flood'lu dilimde tam bir tepki yapılmış, maç devre arasında durmuş.
    // Devre arasından önce kırmızı kart gören takım sayılmaz: kart denemeyi kural gereği yarıda keser (üstteki test).
    // Uygulanabilirlerin TAMAMINDA: devre arasından önce yargı ve kesinti yok (gol düşse bile; golde sabır dolmadan yargı yok), devre
    // arasında hamle yargılanıp kapanır (kalır ya da geri alınır).
    let applicable = 0;
    for (let i = 0; i < 40; i++) {
      const ms = reactive(`m1-devre-${i}`, 2, 5);
      noGuard(ms);
      ms.teams[0]!.react![8] = ((1 << REACT_COUNT) - 1) & ~(1 << REACT.centre); // 8 = engine.ts REC.blocked
      stepMatch(ms, 2400);
      const organic = ms.teams[0]!.reacts!.reduce((x, y) => x + y, 0);
      flood(ms, 40);
      stepMatch(ms, ms.sec + 1);
      const fired = tallyOf(ms, REACT.centre, TALLY.fired);
      const judged = () => tallyOf(ms, REACT.centre, TALLY.kept) + tallyOf(ms, REACT.centre, TALLY.undone);
      // İlk çağrı devre arasında durur.
      stepMatch(ms, 2700 + 600);
      if (organic !== 0 || fired !== 1 || ms.period !== 2 || ms.teams[0]!.xi.includes(-1)) continue;
      applicable++;
      expect(judged(), `devre arasından önce yargı yok (${i})`).toBe(0);
      expect(tallyOf(ms, REACT.centre, TALLY.cut), `kesinti yok (${i})`).toBe(0);
      stepMatch(ms, ms.sec + 2701);
      expect(judged(), `devre arasında yargılanır (${i})`).toBe(1);
    }
    expect(applicable).toBeGreaterThanOrEqual(25);
  }, 300000);

  it('uzatmanın başında hoca gördüğüne göre tepki verir', () => {
    let reached = false;
    for (const seed of ['m1-uzatma-a', 'm1-uzatma-b', 'm1-uzatma-c', 'm1-uzatma-d', 'm1-uzatma-e', 'm1-uzatma-f']) {
      const ms = reactive(seed);
      ms.tieAgg = [0, 0];
      noGuard(ms);
      for (let sec = 300; ms.period !== 5 && !isFinished(ms) && sec < 7000; sec += 300) {
        stepMatch(ms, sec);
        // Skor eşitlenir ki uzatma oynansın (kontrollü senaryo).
        if (ms.period === 3 && ms.sec > 5000) ms.score = [ms.score[0]!, ms.score[0]!];
      }
      if (ms.period !== 5) continue;
      reached = true;
      const team = ms.teams[0]!;
      if (team.react![0]! >= 0) continue;
      const fired = () => team.reacts!.filter((_, i) => i % 4 === TALLY.fired).reduce((a, b) => a + b, 0);
      const before = fired();
      team.react![8] = 0;
      flood(ms, 200);
      stepMatch(ms, ms.sec + 1);
      expect(ms.period).toBe(6);
      expect(fired()).toBe(before + 1);
      return;
    }
    expect(reached).toBe(true);
  });
});

describe('gizli bilgi ve geçerlilik', () => {
  it('hoca kullanıcının talimatını okumaz: yalnızca talimatı farklı iki maçta gözlem aynıyken karar aynıdır', () => {
    for (const seed of ['m1-gizli-a', 'm1-gizli-b']) {
      // Kullanıcının tarafı 1 (elle), YZ hocası 0.
      const ms = reactive(seed, 4, 3, true, [true, false]);
      // Dilimin hemen öncesinde durulur (dilim kararı bir sonraki adımın başında verilir).
      stepMatch(ms, 600);
      expect(ms.nextTick).toBe(600);
      const twin = canonicalParse(canonicalStringify(ms)) as MatchState;
      const t = twin.teams[1]!.tactic;
      Object.assign(t, { pressing: 3, defLine: 3, passing: 1, tempo: 3, width: 1, flank: 2, guard: 1, focus: 2, mentality: 5, risk: 3, outlet: 1 });
      for (const slot of t.slots) {
        slot.duty = 2;
        slot.mv = slot.mv.map(() => 2);
      }
      // Aynı gözlem (şişirilmiş, iki maçta eşit): karar anında hocanın gördüğü her şey aynı.
      for (const m of [ms, twin]) flood(m, 40);
      stepMatch(ms, ms.sec + 1);
      stepMatch(twin, twin.sec + 1);
      const decisions = (m: MatchState) => ({
        react: [...m.teams[0]!.react!],
        reacts: [...m.teams[0]!.reacts!],
        tactic: canonicalStringify(m.teams[0]!.tactic),
        coach: m.events.filter((e) => e.t === EV.coach && e.s === 0).map((e) => [e.m, e.x, e.p]),
      });
      expect(decisions(twin)).toEqual(decisions(ms));
      expect(ms.teams[0]!.reacts!.some((v, i) => i % 4 === TALLY.fired && v > 0)).toBe(true);
    }
  });

  it('YZ hocası hiçbir dilimde geçersiz taktik (mevki / rol / ayar) üretmez', () => {
    let fired = 0;
    for (const seed of ['m1-gecerli-a', 'm1-gecerli-b', 'm1-gecerli-c', 'm1-gecerli-d', 'm1-gecerli-e', 'm1-gecerli-f']) {
      for (const risk of [1, 5]) {
        const ms = reactive(seed, risk, 1, false);
        for (let sec = 300; !isFinished(ms); sec += 300) {
          stepMatch(ms, sec);
          for (const team of ms.teams) {
            expect(tacticProblems({ ...team.tactic, bench: [] }).filter((p) => p !== 'empty')).toEqual([]);
            for (const s of team.tactic.slots) expect(s.mv.every((v) => v >= 0 && v <= 2)).toBe(true);
          }
          if (ms.period === 2 || ms.period === 5) stepMatch(ms, ms.sec + 1);
        }
        for (let k = 0; k < REACT_COUNT; k++) fired += ms.teams[0]!.reacts![k * 4]!;
      }
    }
    expect(fired).toBeGreaterThan(0);
  });
});

const APPLICABLE_MIN = 30;
describe('M3a — farkın büyüdüğü maçta hocalar oyunu yönetir', () => {
  const C = BALANCE.match.coach;
  function aiMatch(seed: string, traits: [number, number, number]): MatchState {
    const g = newGame(seed, 0);
    const fixture = g.fixtures.find((f) => f.comp >= 0 && f.home !== 0 && f.away !== 0)!;
    const m = managerOf(g, g.clubs[fixture.home]!)!;
    [m.risk, m.patience, m.adapt] = traits;
    g.clubs[fixture.home]!.tactic.mentality = 3;
    return setupMatch(g, fixture, false, [true, true]);
  }
  /** İkinci yarıda `minute`. dakikaya kadar oynatır, skoru kurar, bir karar dilimi daha oynatır. `quiet`: dilimde gol düşmedi (skor kurulduğu gibi kaldı). */
  function decideQ(seed: string, traits: [number, number, number], score: [number, number], minute: number): { ms: MatchState; quiet: boolean } {
    const ms = aiMatch(seed, traits);
    stepMatch(ms, 5400);
    stepMatch(ms, minute * 60 - 310);
    ms.score = [score[0], score[1]];
    stepMatch(ms, ms.sec + 310);
    return { ms, quiet: ms.score[0] === score[0] && ms.score[1] === score[1] };
  }
  const decide = (seed: string, traits: [number, number, number], score: [number, number], minute: number): MatchState => decideQ(seed, traits, score, minute).ms;

  it('rahat farkla öndeki gözü kara hoca bile atağı bırakır (karakterine göre top saklar, kapanır ya da kontraya çekilir); iki farkta bırakmaz', () => {
    const comfortable = new Set<number>([PLAN.hold, PLAN.defend, PLAN.counter]);
    let defensive = 0;
    let kept = 0;
    for (const seed of ['m3a-rahat-a', 'm3a-rahat-b', 'm3a-rahat-c', 'm3a-rahat-d']) {
      const three = decide(seed, [5, 3, 1], [C.comfortLead, 0], C.comfortFrom + 5);
      const two = decide(seed, [5, 3, 1], [C.comfortLead - 1, 0], C.comfortFrom + 5);
      if (three.teams[0]!.base[0]! < 0) continue;
      if (comfortable.has(three.teams[0]!.tactic.plan)) defensive++;
      if (!comfortable.has(two.teams[0]!.tactic.plan)) kept++;
    }
    expect(defensive).toBeGreaterThanOrEqual(3);
    expect(kept).toBeGreaterThanOrEqual(3);
  });

  it('üç farkla geride kalan hoca son bölümde hepsini ya da hiçbirini oynamaz: iki farkta iki basamak açılır, üç farkta bir basamak', () => {
    // 60 tohum. Kural karar anındaki skora bakar: karar diliminde (310 sn) ev sahibi gol bulursa fark kapanır ve hoca artık o farkın kuralını
    // uygulamaz (m3a-pes-11: 0-2 kurulan skor dilimde 2-2 oldu, hoca eşitlikte zihniyeti oynatmadı; kural çiğnenmedi). Bu yüzden uygulanabilir tohum:
    // iki koşuda da dilimde gol düşmeyen (skor kurulduğu gibi kalan). Uygulanabilirlerin TAMAMINDA basamak kuralı tutar.
    const minute = C.allInFrom[4]! + 2;
    const seeds = 60;
    let noPress = 0;
    let applicable = 0;
    for (let i = 0; i < seeds; i++) {
      const seed = `m3a-pes-${i}`;
      const two = decideQ(seed, [5, 3, 1], [0, C.giveUpLead - 1], minute);
      const three = decideQ(seed, [5, 3, 1], [0, C.giveUpLead], minute);
      // Sıkı baskı planına (hepsi öne) geçmez.
      if (three.ms.teams[0]!.tactic.plan !== PLAN.press) noPress++;
      if (!two.quiet || !three.quiet) continue;
      applicable++;
      const base = two.ms.teams[0]!.baseMentality;
      expect(two.ms.teams[0]!.tactic.mentality, seed).toBe(Math.min(5, base + 2));
      expect(three.ms.teams[0]!.tactic.mentality, seed).toBe(Math.min(5, base + 1));
    }
    expect(applicable).toBeGreaterThanOrEqual(APPLICABLE_MIN);
    // "Hepsini öne atmaz" iddiası tohumların en az %85'inde tutar (ölçüm ≈ %92-94; kalanda risk 5'lik hoca iki golle gerideyken gerçekten
    // sıkı baskıya geçebilir, bu karar mantığının payıdır).
    expect(noPress / seeds).toBeGreaterThanOrEqual(0.85);
  }, 300000);
});
