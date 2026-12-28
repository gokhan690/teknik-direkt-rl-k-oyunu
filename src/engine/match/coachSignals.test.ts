import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { managerOf } from '../career/managers';
import { canonicalParse, canonicalStringify } from '../core/hash';
import { P, POS_LINE } from '../model/attrs';
import type { GameState } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { newGame } from '../testkit';
import { stepMatch } from './engine';
import { OB, OB_COUNT, OBS, pickReaction, REACT, REACT_COUNT, TALLY, type AiView } from './reading';
import { COACH, EV, MT, type MatchState } from './types';

/**
 * V4.1 / M3b — rakip hoca sahayı okur: kanat hücumu, savunma arkası koşular, merkez üstünlüğü, pres başarısı ve tehlikeli
 * pozisyonlar (şut kalitesi). Her sinyal için elle kurulmuş senaryo: sinyal varken tepki gelir, sinyal yokken (pas sayısı
 * aynı, hatta fazla) gelmez; farklı karakterdeki hocalar aynı sinyale farklı karar verir; hoca kullanıcının gizli talimatını
 * okumaz (iki farklı talimat, aynı saha olayları → aynı tepki).
 */

const AI = BALANCE.coachAi;

// ---------------------------------------------------------------------------------------------
// Saf seçim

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
    pressing: 2,
    midOwn: 3,
    midOpp: 3,
    guard: 0,
    ...over,
  };
}
const withObs = (pairs: [number, number][], over: Partial<AiView> = {}): AiView => {
  const now = new Array<number>(OB_COUNT).fill(0);
  for (const [k, v] of pairs) now[k] = v;
  return view({ now, ...over });
};

describe('beş sinyalin seçimi (saf)', () => {
  it('kanat hücumu: bir kanattan yığılan ortalar kapatma tepkisi doğurur; iki kanattan eşit ortada tepki yok; gözü kara hoca o kanada yüklenir', () => {
    const edge = AI.crossNeed[4]!;
    expect(pickReaction(withObs([[OB.crossR, edge]]))).toMatchObject({ kind: REACT.guard, flavour: 1, lane: 2 });
    expect(pickReaction(withObs([[OB.crossL, edge]]))).toMatchObject({ kind: REACT.guard, flavour: 1, lane: 0 });
    // Aynı toplam orta, iki kanatta eşit: kanat sinyali yok.
    expect(pickReaction(withObs([[OB.crossL, edge], [OB.crossR, edge]]))).toBeNull();
    // Zaten o kanat kapalıysa yeniden kapatılmaz.
    expect(pickReaction(withObs([[OB.crossR, edge]], { guard: 2 }))).toBeNull();
    // Gözü kara hoca kanadı kapatmaz, tehlike yediği kanada yüklenir (üç orta bir giriş sayılır).
    expect(pickReaction(withObs([[OB.crossL, AI.crossPer * AI.pinNeed[4]!]], { coach: [AI.pinRisk, 3, 5] }))).toMatchObject({ kind: REACT.flank, flavour: 1, lane: 1 });
  });

  it('savunma arkası: arkaya atılan ara pasları tepki doğurur; hattı yüksek hoca hattı korur, öbürü geri çeker', () => {
    const n = AI.behindNeed[4]!;
    expect(pickReaction(withObs([[OB.behind, n]], { style: [3, 3, 2, 2] }))).toMatchObject({ kind: REACT.behind, flavour: 1 });
    expect(pickReaction(withObs([[OB.behind, n]], { style: [3, 1, 2, 2] }))).toMatchObject({ kind: REACT.behind, flavour: 0 });
    expect(pickReaction(withObs([[OB.behind, n - 1]]))).toBeNull();
  });

  it('merkez üstünlüğü: orta bölgede rakip orta koridorda bizden çok oynuyorsa tepki; orta sahada sayıca geriysek daha erken', () => {
    const need = AI.edgeNeed[4]!;
    const lead = (edge: number): [number, number][] => [[OB.centreOpp, 100 + edge], [OB.centreOwn, 100]];
    // Rakibin üstünlüğü yoksa (toplam eylem ne olursa olsun) tepki yok.
    expect(pickReaction(withObs([[OB.centreOpp, 400], [OB.centreOwn, 400]]))).toBeNull();
    expect(pickReaction(withObs([[OB.centreOpp, 100], [OB.centreOwn, 140]]))).toBeNull();
    // Sayıca eşit ya da üstünken eşik `edgeNum[1]` katıdır; sayıca geriyken `edgeNum[0]` katıdır.
    const equal = Math.ceil(need * AI.edgeNum[1]!);
    expect(pickReaction(withObs(lead(equal - 1)))).toBeNull();
    expect(pickReaction(withObs(lead(equal)))).toMatchObject({ kind: REACT.centre, flavour: 3 });
    const outnumbered = Math.ceil(need * AI.edgeNum[0]!);
    expect(outnumbered).toBeLessThan(equal);
    expect(pickReaction(withObs(lead(outnumbered), { midOwn: 2, midOpp: 3 }))).toMatchObject({ kind: REACT.centre, flavour: 3 });
    expect(pickReaction(withObs(lead(outnumbered), { midOwn: 3, midOpp: 3 }))).toBeNull();
  });

  it('merkez üstünlüğü: aynı gözleme presçi, gözü kara hoca oyun kurucuya basar; temkinli hoca merkezi sıklaştırır', () => {
    const edge: [number, number][] = [[OB.centreOpp, 160], [OB.centreOwn, 100]];
    const pm = { pmShare: AI.pmShare + 50, pmPasses: AI.pmPasses + 5 };
    expect(pickReaction(withObs(edge, { ...pm, coach: [4, 3, 5], style: [3, 2, 3, 2] }))).toMatchObject({ kind: REACT.playmaker });
    expect(pickReaction(withObs(edge, { ...pm, coach: [1, 3, 5], style: [3, 2, 1, 2] }))).toMatchObject({ kind: REACT.centre, flavour: 3 });
    // Rakibin belirgin bir oyun kurucusu yoksa presçi hoca da merkezi sıklaştırır.
    expect(pickReaction(withObs(edge, { coach: [4, 3, 5], style: [3, 2, 3, 2] }))).toMatchObject({ kind: REACT.centre, flavour: 3 });
  });

  it('pres başarısı: baskı açıkken rakip presi kırıp çıkıyor ve biz top kazanamıyorsak presi gevşetiriz; presimiz top kazandırıyorsa ya da pres açık değilse tepki yok', () => {
    const n = AI.pressFailNeed[4]!;
    expect(pickReaction(withObs([[OB.broken, n]]))).toMatchObject({ kind: REACT.press, flavour: 2 });
    // Aynı sayıda kırılma, ama presimiz rakip yarı sahada o kadar top kazandırdı: pres işe yarıyor.
    expect(pickReaction(withObs([[OB.broken, n], [OB.highWin, n]]))).toBeNull();
    // Baskı zaten en düşükse (yapılacak pres yok) sinyal yok.
    expect(pickReaction(withObs([[OB.broken, n]], { pressing: 1 }))).toBeNull();
    // Uyumu düşük hoca aynı sayıya geç tepki verir.
    expect(pickReaction(withObs([[OB.broken, n]], { coach: [3, 3, 1] }))).toBeNull();
  });

  it('tehlikeli pozisyonlar: rakibin büyük pozisyonları (şut kalitesi) tepki doğurur; hattı yüksek hoca hattı korur, öbürü geri çeker', () => {
    const n = AI.chanceNeed[4]!;
    expect(pickReaction(withObs([[OB.chance, n]], { style: [3, 1, 2, 2] }))).toMatchObject({ kind: REACT.behind, flavour: 2 });
    expect(pickReaction(withObs([[OB.chance, n]], { style: [3, 3, 2, 2] }))).toMatchObject({ kind: REACT.behind, flavour: 3 });
    expect(pickReaction(withObs([[OB.chance, n - 1]]))).toBeNull();
  });
});

// ---------------------------------------------------------------------------------------------
// Motor içinde, elle kurulmuş senaryolar

function aiFixture(g: GameState) {
  return g.fixtures.find((f) => f.comp >= 0 && f.home !== g.user.clubId && f.away !== g.user.clubId)!;
}

/** Ev sahibi hoca uyumu 5 (verilen risk ve hat anlayışı); deplasman hocası tepki vermez. Bütün öbür tepkiler ve kanat kapatma kapalı değildir. */
function reactive(seed: string, risk = 2, auto: [boolean, boolean] = [true, true], line = 2): MatchState {
  const g = newGame(seed);
  const fixture = aiFixture(g);
  const home = managerOf(g, g.clubs[fixture.home]!)!;
  [home.risk, home.patience, home.adapt] = [risk, 3, 5];
  home.line = line;
  const away = managerOf(g, g.clubs[fixture.away]!)!;
  [away.risk, away.patience, away.adapt] = [3, 3, 1];
  const ms = setupMatch(g, fixture, true, auto);
  // Senaryonun başlangıcı: hat yüksek, kanat yükü yok (hamlenin değiştireceği bir şey olsun; "zaten öyle oynuyor" sayılmasın).
  ms.teams[0]!.tactic.defLine = 3;
  ms.teams[0]!.tactic.flank = 0;
  ms.teams[0]!.baseFlank = 0;
  return ms;
}

const fired = (ms: MatchState, kind: number) => ms.teams[0]!.reacts![kind * 4 + TALLY.fired]!;
const firedAny = (ms: MatchState) => {
  let n = 0;
  for (let k = 0; k < REACT_COUNT; k++) n += fired(ms, k);
  return n;
};
/** Hocanın ilk tepkisinin biçimi (karar günlüğünden: tür, biçim, sonuç, dakika). */
const firstFlavour = (ms: MatchState): number => ms.teams[0]!.answers![1]!;
/** Kanat kapatma denemesi başlamasın (bu senaryolar yalnızca yeni sinyallere bakar). */
const noGuard = (ms: MatchState) => (ms.teams[0]!.seen = [9999, 9999, 9999]);
/**
 * Karar anını kurar: 10. dakikaya kadar oynanır, sayaçlar şişirilir (yalnızca gözlem; oyunu değiştirmez), bir sonraki adımda
 * hoca bakar. `passes`: rakibin pas sayısı da şişirilir (pas sayısı hiçbir sinyalin kaynağı değildir).
 */
function decide(ms: MatchState, inflate: (ms: MatchState) => void, passes = 0): void {
  noGuard(ms);
  stepMatch(ms, 600);
  inflate(ms);
  ms.teams[1]!.stats.passes += passes;
  ms.teams[1]!.metric[MT.passTry]! += passes;
  stepMatch(ms, ms.sec + 1);
}
const obs = (ms: MatchState, k: number, n: number) => (ms.teams[0]!.obs![k]! += n);

describe('sahadaki beş sinyal motor içinde tepki doğurur; sinyal yokken (pas sayısı aynı ya da fazla) doğurmaz', () => {
  it('kanat hücumu: sağ kanattan yığılan ortalara karşı temkinli hoca sağ kanadı kapatır; iki kanatta eşit orta ya da yalnız pas sayısı artışı tepki doğurmaz', () => {
    const present = reactive('m3b-kanat');
    decide(present, (ms) => obs(ms, OBS.crossR, 24));
    expect(fired(present, REACT.guard)).toBe(1);
    expect(present.teams[0]!.tactic.guard).toBe(2);
    expect(firstFlavour(present)).toBe(1);
    const moves = present.events.filter((e) => e.t === EV.coach && e.s === 0 && e.x === COACH.guardFlank);
    expect(moves).toHaveLength(1);
    // Karar kaydı: o kanattan gelen orta ve iki kanattan gelen toplam orta (eskiden kanat farkı ve dakika yazılıyordu).
    expect(moves[0]!.n).toBeGreaterThanOrEqual(24);
    expect(moves[0]!.of).toBeGreaterThanOrEqual(moves[0]!.n!);

    const absent = reactive('m3b-kanat');
    decide(absent, (ms) => {
      obs(ms, OBS.crossL, 12);
      obs(ms, OBS.crossR, 12);
    }, 400);
    expect(firedAny(absent)).toBe(0);
    expect(absent.teams[0]!.tactic.guard).toBe(0);
  });

  it('kanat hücumu: gözü kara hoca tehlike yediği kanada yüklenir', () => {
    const ms = reactive('m3b-kanat', 5);
    decide(ms, (m) => obs(m, OBS.crossL, 3 * AI.crossPer * 4));
    expect(fired(ms, REACT.flank)).toBe(1);
    expect(ms.teams[0]!.tactic.flank).toBe(1);
    expect(ms.teams[0]!.tactic.guard).toBe(0);
  });

  it('savunma arkası: arkaya atılan ara pasları geri hat ya da takip tepkisi doğurur; pas sayısı aynıyken ara pası yoksa doğurmaz', () => {
    const present = reactive('m3b-arka');
    decide(present, (ms) => obs(ms, OBS.behind, 14));
    expect(fired(present, REACT.behind)).toBe(1);
    const absent = reactive('m3b-arka');
    decide(absent, () => undefined, 400);
    expect(firedAny(absent)).toBe(0);
  });

  it('merkez üstünlüğü: rakip orta koridorda bizden çok top oynarsa merkez sıklaşır; toplam eylem çok ama üstünlük yoksa tepki yok', () => {
    const present = reactive('m3b-merkez');
    const before = present.teams[0]!.tactic.width;
    decide(present, (ms) => {
      obs(ms, OBS.centreOpp, 70);
      obs(ms, OBS.centreOwn, 20);
    });
    expect(fired(present, REACT.centre) + fired(present, REACT.playmaker)).toBe(1);
    expect(present.teams[0]!.answers![0]! === REACT.centre ? firstFlavour(present) : 1).toBe(present.teams[0]!.answers![0]! === REACT.centre ? 3 : 1);
    expect(present.teams[0]!.tactic.width).toBeLessThanOrEqual(before);

    const absent = reactive('m3b-merkez');
    decide(absent, (ms) => {
      obs(ms, OBS.centreOpp, 90);
      obs(ms, OBS.centreOwn, 90);
    }, 400);
    expect(firedAny(absent)).toBe(0);
  });

  it('pres başarısı: baskımız açıkken rakip presi kırıp çıkıyor ve top kazanamıyorsak pres gevşer; presimiz top kazandırıyorsa ya da baskı kapalıysa gevşemez', () => {
    const present = reactive('m3b-pres');
    present.teams[0]!.tactic.pressing = 3;
    decide(present, (ms) => (ms.teams[0]!.metric[MT.pressBroken]! += 16));
    expect(fired(present, REACT.press)).toBe(1);
    expect(firstFlavour(present)).toBe(2);
    expect(present.teams[0]!.tactic.pressing).toBe(2);

    const works = reactive('m3b-pres');
    works.teams[0]!.tactic.pressing = 3;
    decide(works, (ms) => {
      ms.teams[0]!.metric[MT.pressBroken]! += 16;
      ms.teams[0]!.metric[MT.highWin]! += 16;
    }, 400);
    expect(firedAny(works)).toBe(0);
    expect(works.teams[0]!.tactic.pressing).toBe(3);

    const calm = reactive('m3b-pres');
    calm.teams[0]!.tactic.pressing = 1;
    decide(calm, (ms) => (ms.teams[0]!.metric[MT.pressBroken]! += 16));
    expect(firedAny(calm)).toBe(0);
  });

  it('tehlikeli pozisyonlar: rakibin büyük pozisyonları hattı geri çektirir; çok şut ve pas ama büyük pozisyon yoksa tepki yok', () => {
    const present = reactive('m3b-xg', 2, [true, true], 1);
    const line = present.teams[0]!.tactic.defLine;
    decide(present, (ms) => obs(ms, OBS.chance, 6));
    expect(fired(present, REACT.behind)).toBe(1);
    expect(firstFlavour(present)).toBe(2);
    expect(present.teams[0]!.tactic.defLine).toBeLessThanOrEqual(line);

    // Maçın kendisi 10. dakikaya kadar başka bir tepki doğurabilir (24 Aralık: bu tohumda orta bölge). İddia şutların etkisidir:
    // aynı maç şutlar şişirilmeden de oynanır, iki kolun tepkileri birebir aynıdır. Eski tohum + 24 yazılı tohum (seçme yok).
    let quiet = 0;
    for (const seed of ['m3b-xg', ...Array.from({ length: 24 }, (_, i) => `m3b-xg-${i + 1}`)]) {
      const absent = reactive(seed, 2, [true, true], 1);
      decide(absent, (ms) => {
        ms.teams[1]!.stats.shots += 25;
        ms.teams[1]!.stats.onTarget += 8;
        ms.teams[1]!.stats.xg += 1.2;
      }, 500);
      const control = reactive(seed, 2, [true, true], 1);
      decide(control, () => {});
      for (let k = 0; k < REACT_COUNT; k++) expect(fired(absent, k), `${seed}: tepki ${k}`).toBe(fired(control, k));
      if (firedAny(absent) === 0) quiet++;
    }
    expect(quiet).toBeGreaterThanOrEqual(12);
  });

  it('motor sayaçları sahadaki olaylardan dolar: orta, büyük pozisyon, orta bölgedeki eylem ve kendi presimizin kazandırdığı top', () => {
    const ms = reactive('m3b-sayac');
    stepMatch(ms, 3000);
    for (const team of ms.teams) {
      expect(team.obs![OBS.centreOwn]!).toBeGreaterThan(0);
      expect(team.obs![OBS.crossL]! + team.obs![OBS.crossR]!).toBeGreaterThan(0);
    }
    // Eylem iki takımda simetriktir: birinin eylemi öbürünün "rakip" eylemidir.
    expect(ms.teams[0]!.obs![OBS.centreOwn]).toBe(ms.teams[1]!.obs![OBS.centreOpp]);
    expect(ms.teams[1]!.obs![OBS.centreOwn]).toBe(ms.teams[0]!.obs![OBS.centreOpp]);
    expect(ms.teams[0]!.metric[MT.highWin]! + ms.teams[1]!.metric[MT.highWin]!).toBeGreaterThan(0);
    // Büyük pozisyon sayacı: bu maçta xG ≥ eşik olan en az bir şut kaydedilmiştir (savunan takımın sayacı).
    // Maç sonuna kadar oynanır; sayaç yalnız okunur.
    stepMatch(ms, 6000);
    expect(ms.teams[0]!.obs![OBS.chance]! + ms.teams[1]!.obs![OBS.chance]!).toBeGreaterThan(0);
  });
});

describe('farklı karakterdeki hocalar aynı sinyale farklı karar verir (motor içinde)', () => {
  it('aynı büyük pozisyon sinyaline hattı yüksek hoca hattı korur, derin hoca hattı geri çeker', () => {
    const deep = reactive('m3b-karakter', 2, [true, true], 1);
    const high = reactive('m3b-karakter', 2, [true, true], 3);
    for (const ms of [deep, high]) {
      ms.teams[0]!.tactic.defLine = 3;
      // Bekler hücumda, orta saha geri dönüşte değil: hattı koruyan hamlenin değiştirecek bir şeyi olsun.
      for (const slot of ms.teams[0]!.tactic.slots) {
        if ([P.DL, P.DR, P.WBL, P.WBR].includes(slot.pos as never)) slot.duty = 2;
        else if (POS_LINE[slot.pos] === 2) slot.mv[2] = 0;
      }
      decide(ms, (m) => obs(m, OBS.chance, 6));
    }
    expect(firstFlavour(deep)).toBe(2);
    expect(firstFlavour(high)).toBe(3);
    // Derin hoca hattı geri çeker; yüksek hoca hattı yerinde tutup orta sahayı geriye çağırır.
    expect(deep.teams[0]!.tactic.defLine).toBeLessThan(3);
    expect(high.teams[0]!.tactic.defLine).toBe(3);
  });

  it('aynı kanat sinyaline temkinli hoca kanadı kapatır, gözü kara hoca o kanada yüklenir', () => {
    // Tek tohumun maç akışına bağlı kalmasın diye 60 tohumda sınanır (200+ tohumluk ölçümde temkinli hoca %100, gözü kara
    // hoca ≈ %99 doğru karar verir): iki karar da tohumların en az %95'inde beklenen biçimde çıkar.
    const seeds = 60;
    let guarded = 0;
    let flanked = 0;
    for (let i = 0; i < seeds; i++) {
      const careful = reactive(`m3b-karakter2-${i}`, 2);
      const bold = reactive(`m3b-karakter2-${i}`, 5);
      for (const ms of [careful, bold]) decide(ms, (m) => obs(m, OBS.crossR, 30));
      if (fired(careful, REACT.guard) === 1 && careful.teams[0]!.tactic.guard === 2) guarded++;
      if (fired(bold, REACT.flank) === 1 && bold.teams[0]!.tactic.guard === 0 && bold.teams[0]!.tactic.flank === 2) flanked++;
    }
    expect(guarded / seeds).toBeGreaterThanOrEqual(0.95);
    expect(flanked / seeds).toBeGreaterThanOrEqual(0.95);
  }, 120000);
});

describe('gizli bilgi: hoca kullanıcının talimatını yeni sinyallerde de okumaz', () => {
  const signals: [string, (ms: MatchState) => void][] = [
    ['kanat', (ms) => obs(ms, OBS.crossR, 24)],
    ['arka', (ms) => obs(ms, OBS.behind, 14)],
    ['merkez', (ms) => { obs(ms, OBS.centreOpp, 70); obs(ms, OBS.centreOwn, 20); }],
    ['pres', (ms) => { ms.teams[0]!.tactic.pressing = 3; ms.teams[0]!.metric[MT.pressBroken]! += 16; }],
    ['pozisyon', (ms) => obs(ms, OBS.chance, 6)],
  ];
  for (const [name, inflate] of signals) {
    it(`${name}: talimatı farklı iki maçta saha olayları aynıyken karar aynıdır`, () => {
      // Kullanıcının tarafı 1 (elle), YZ hocası 0.
      const ms = reactive(`m3b-gizli-${name}`, 3, [true, false]);
      noGuard(ms);
      stepMatch(ms, 600);
      expect(ms.nextTick).toBe(600);
      const twin = canonicalParse(canonicalStringify(ms)) as MatchState;
      const t = twin.teams[1]!.tactic;
      Object.assign(t, { pressing: 3, defLine: 3, passing: 1, tempo: 3, width: 1, flank: 2, guard: 1, focus: 2, mentality: 5, risk: 3, outlet: 1 });
      for (const slot of t.slots) {
        slot.duty = 2;
        slot.mv = slot.mv.map(() => 2);
      }
      for (const m of [ms, twin]) inflate(m);
      stepMatch(ms, ms.sec + 1);
      stepMatch(twin, twin.sec + 1);
      const decisions = (m: MatchState) => ({
        react: [...m.teams[0]!.react!],
        reacts: [...m.teams[0]!.reacts!],
        tactic: canonicalStringify(m.teams[0]!.tactic),
        coach: m.events.filter((e) => e.t === EV.coach && e.s === 0).map((e) => [e.m, e.x, e.p]),
      });
      expect(decisions(twin)).toEqual(decisions(ms));
      expect(firedAny(ms)).toBeGreaterThan(0);
    });
  }
});
