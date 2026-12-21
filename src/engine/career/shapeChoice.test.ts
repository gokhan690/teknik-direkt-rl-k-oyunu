import { describe, expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { deriveRng } from '../core/rng';
import { prepareLineup, setupMatch } from '../sim/matchday';
import { quickMatch } from '../sim/quick';
import { tacticProblems } from '../tactics/tactic';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { managerOf } from './managers';
import { xiStrength } from './matchPlan';
import { BALANCE } from '../balance';
import { FORMATIONS, layoutOf } from '../tactics/formations';
import { P } from '../model/attrs';
import { profile } from '../tactics/shapeProfile';
import { chooseShape, SHAPE_WHY, shapeMisfit, twinOf } from './shapeChoice';

const AI = BALANCE.coachAi;
/** Ölçülen sayıları test çıktısına yazar (motor tiplerinde `console` yok). */
declare const console: { log: (...args: unknown[]) => void };

/** Kullanıcı dışındaki, hocası olan kulüpler. */
const aiClubs = (g: GameState) => g.clubs.filter((c) => c.id !== g.user.clubId && managerOf(g, c) && squadOf(g, c).length >= 16);

describe('maç önü diziliş ve varyant seçimi (V4.1 / M1)', () => {
  it('seçim bütün alandan (22 diziliş × varyant); tek sert eleme kadronun kuramadığı yerleşim; sonuç geçerli bir ilk 11 verir', () => {
    const g = newGame('m1-secim');
    let n = 0;
    let outside = 0;
    for (const club of aiClubs(g).slice(0, 40)) {
      const m = managerOf(g, club)!;
      const opp = g.clubs.find((c) => c.comp === club.comp && c.id !== club.id)!;
      const before = { formation: club.tactic.formation, variant: club.tactic.variant };
      const squad = squadOf(g, club);
      const c = chooseShape(g, club, opp, squad, false);
      // Aday kümesi hocanın aileleriyle sınırlı değil: sert elemeyi geçen her yerleşim adaydır.
      let open = 0;
      FORMATIONS.forEach((f, fi) => f.variants.forEach((_, v) => {
        if (shapeMisfit(squad, fi, v) <= AI.misfit || (fi === before.formation && v === before.variant)) open++;
      }));
      expect(c.candidates).toBe(open);
      expect(c.candidates).toBeGreaterThan(10);
      // Seçilen yerleşimi kadro kurabilir (ya da şu anki yerleşimdir).
      const isNow = c.formation === before.formation && c.variant === before.variant;
      expect(isNow || shapeMisfit(squad, c.formation, c.variant) <= AI.misfit).toBe(true);
      if (![m.formation, m.alt, twinOf(m.formation), twinOf(m.alt ?? m.formation)].includes(c.formation)) outside++;
      const fixture = g.fixtures.find((f) => f.home === club.id || f.away === club.id);
      if (!fixture) continue;
      prepareLineup(g, club, 0, fixture);
      expect(tacticProblems(club.tactic).filter((p) => p !== 'empty')).toEqual([]);
      n++;
    }
    expect(n).toBeGreaterThan(10);
    // Anlayış duvar değil ağırlıktır: hocaların bir kısmı kendi ailesi dışındaki bir yerleşimi seçer.
    console.log(`M1b: 40 kulüpten ${outside} hoca kendi ailesi dışından seçti`);
    expect(outside).toBeGreaterThan(0);
  });

  it('aynı kadro ve rakibe farklı hocalar farklı yerleşim seçer; aynı hoca farklı rakibe göre uyarlar', () => {
    const g = newGame('m1-hoca');
    let byCoach = 0;
    let byOpponent = 0;
    let n = 0;
    for (const club of aiClubs(g).slice(0, 60)) {
      const m = managerOf(g, club)!;
      const league = g.clubs.filter((c) => c.comp === club.comp && c.id !== club.id && c.id !== g.user.clubId)
        .sort((a, b) => xiStrength(g, b.tactic) - xiStrength(g, a.tactic) || a.id - b.id);
      if (league.length < 4) continue;
      const squad = squadOf(g, club);
      const saved = { ...m };
      const pick = (o: typeof club) => {
        const c = chooseShape(g, club, o, squad, false);
        return `${c.formation}/${c.variant}`;
      };
      Object.assign(m, { mentality: 1, risk: 1, passing: 3, adapt: 3 });
      const careful = pick(league[0]!);
      Object.assign(m, { mentality: 5, risk: 5, passing: 1, adapt: 3 });
      const bold = pick(league[0]!);
      Object.assign(m, { ...saved, adapt: 5 });
      const strong = pick(league[0]!);
      const weak = pick(league[league.length - 1]!);
      Object.assign(m, saved);
      if (careful !== bold) byCoach++;
      if (strong !== weak) byOpponent++;
      n++;
    }
    expect(n).toBeGreaterThan(20);
    // Her kulüpte değil (kadro çoğu zaman belirleyicidir) ama belirgin bir payda seçim değişir.
    expect(byCoach).toBeGreaterThan(n / 10);
    expect(byOpponent).toBeGreaterThan(0);
  });

  it('ikiz dizilişler: temkinli hoca 5-2-1-2, gözü kara hoca 3-4-1-2 tercih eder', () => {
    const g = newGame('m1-ikiz');
    const club = aiClubs(g)[0]!;
    const m = managerOf(g, club)!;
    Object.assign(m, { formation: 17, alt: 17, adapt: 3 });
    const squad = squadOf(g, club);
    const run = (risk: number) => {
      m.risk = risk;
      return chooseShape(g, club, undefined, squad, false);
    };
    const careful = run(1);
    const bold = run(5);
    expect([17, 21]).toContain(careful.formation);
    expect([17, 21]).toContain(bold.formation);
    // İkiz payı yönü: temkinliye 5-2-1-2, gözü karaya 3-4-1-2 (kadro uyumu eşitse).
    if (careful.formation !== bold.formation) {
      expect(careful.formation).toBe(21);
      expect(bold.formation).toBe(17);
      expect(careful.why === SHAPE_WHY.twin || careful.why === SHAPE_WHY.squad || careful.why === SHAPE_WHY.style).toBe(true);
    }
  });

  it('kullanıcının gizli talimatları seçimi değiştirmez (yalnızca görülen diziliş ve açıklanan ilk 11)', () => {
    const g = newGame('m1-gizli-secim', 3);
    const user = g.clubs[3]!;
    const fixture = g.fixtures.find((f) => f.comp >= 0 && (f.home === 3 || f.away === 3))!;
    const opp = g.clubs[fixture.home === 3 ? fixture.away : fixture.home]!;
    const squad = squadOf(g, opp);
    // M1b: yeni girdiler (ev / deplasman, kazanmak zorunda, yük) de yalnızca açık bilgidir; her bağlamda aynı sonuç.
    const contexts = [false, true, { home: false, mustWin: false, loaded: false }, { home: true, mustWin: true, loaded: false }, { home: false, mustWin: true, loaded: true }];
    const first = contexts.map((c) => chooseShape(g, opp, user, squad, c));
    Object.assign(user.tactic, { pressing: 3, passing: 3, mentality: 5, flank: 2, guard: 1, defLine: 3, tempo: 3, width: 1, offsideTrap: 1 });
    for (const slot of user.tactic.slots) slot.duty = 2;
    expect(contexts.map((c) => chooseShape(g, opp, user, squad, c))).toEqual(first);
  });
});

describe('maç önü seçim rakibe uyar (V4.1 / M1b)', () => {
  /** Rakibin sahada görülen oyunu (son maçlar; diziliş, pres, pas) herkese açık bilgidir: `Club.shown`. */
  const show = (club: { shown: number[] }, formation: number, pressing: number, passing: number) => {
    club.shown = [];
    for (let i = 0; i < 6; i++) club.shown.push(formation, pressing, passing);
  };
  /** Wilson %95 aralığı (oran). */
  const wilson = (k: number, n: number): [number, number] => {
    const z = 1.96;
    const p = k / n;
    const d = 1 + (z * z) / n;
    const c = (p + (z * z) / (2 * n)) / d;
    const h = (z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))) / d;
    return [Math.round((c - h) * 1000) / 1000, Math.round((c + h) * 1000) / 1000];
  };

  it('aynı hoca açıkça farklı rakiplere farklı ve futbolca gerekçeli yerleşim seçer', () => {
    const scenes: Record<string, { n: number; differ: number; toward: number; away: number; why: number }> = {};
    const note = (key: string, differ: boolean, a: number, b: number, why: boolean) => {
      const s = (scenes[key] ??= { n: 0, differ: 0, toward: 0, away: 0, why: 0 });
      s.n++;
      if (differ) s.differ++;
      if (a > b) s.toward++;
      if (a < b) s.away++;
      if (differ && why) s.why++;
    };
    for (const seed of ['m1b-uyum-a', 'm1b-uyum-b']) {
      const g = newGame(seed);
      for (const club of aiClubs(g)) {
        const m = managerOf(g, club)!;
        const rivals = g.clubs.filter((c) => c.comp === club.comp && c.id !== club.id && c.id !== g.user.clubId)
          .sort((a, b) => xiStrength(g, b.tactic) - xiStrength(g, a.tactic) || a.id - b.id);
        if (rivals.length < 4) continue;
        const [strong, weak] = [rivals[0]!, rivals[rivals.length - 1]!];
        const saved = { ...m };
        const shown = [strong.shown, weak.shown];
        m.adapt = 5;
        const squad = squadOf(g, club);
        const pick = (o: typeof club) => chooseShape(g, club, o, squad, false);
        const pr = (c: { formation: number; variant: number }) => profile(c.formation, c.variant);
        const isOpp = (c: { why: number }) => c.why === SHAPE_WHY.opponent;
        // İki forvet (4-4-2) / tek forvet (4-1-4-1): iki forvete karşı stoper sayısı artmalı.
        show(weak, 0, 2, 2);
        const two = pick(weak);
        show(weak, 3, 2, 2);
        const one = pick(weak);
        note('ikiForvet', two.formation * 100 + two.variant !== one.formation * 100 + one.variant, pr(two).centreBacks, pr(one).centreBacks, isOpp(two));
        // Kanat oyunlu (4-1-4-1) / dar (4-3-2-1): kanat oyunluya karşı kanadı kapatan savunma (beşli ya da 3 kanat oyuncusu).
        const flankMids = (c: { formation: number; variant: number }) => layoutOf(c).filter((x) => x.pos === P.ML || x.pos === P.MR || ((x.pos === P.AML || x.pos === P.AMR) && Math.abs(x.x - 0.5) >= 0.3)).length;
        // Kanadı kapatmanın üç yolu: beşli savunma, üç kanat oyuncusu, bek + kanat orta sahası ikilisi (kanat beki yoksa).
        const wideCover = (c: { formation: number; variant: number }) => (pr(c).defenders >= 5 || pr(c).wide >= 3 || flankMids(c) >= 2 ? 1 : 0);
        show(weak, 11, 2, 2);
        const narrow = pick(weak);
        note('kanat', one.formation * 100 + one.variant !== narrow.formation * 100 + narrow.variant, wideCover(one), wideCover(narrow), isOpp(one));
        // Yoğun pres / geride bekleyen: prese karşı ön libero (top çıkışı).
        show(weak, 3, 3, 2);
        const press = pick(weak);
        show(weak, 3, 1, 2);
        const deep = pick(weak);
        note('pres', press.formation * 100 + press.variant !== deep.formation * 100 + deep.variant, pr(press).dm, pr(deep).dm, isOpp(press));
        // Güçlü / zayıf rakip (görülen oyun aynı): güçlüye karşı savunma ağırlığı artar.
        show(strong, 3, 2, 2);
        show(weak, 3, 2, 2);
        const vsStrong = pick(strong);
        const vsWeak = pick(weak);
        note('guc', vsStrong.formation * 100 + vsStrong.variant !== vsWeak.formation * 100 + vsWeak.variant, pr(vsStrong).defIndex, pr(vsWeak).defIndex, isOpp(vsStrong));
        strong.shown = shown[0]!;
        weak.shown = shown[1]!;
        Object.assign(m, saved);
      }
    }
    const report = Object.fromEntries(Object.entries(scenes).map(([k, s]) => [k, { ...s, differShare: Math.round((s.differ / s.n) * 1000) / 1000, ci95: wilson(s.differ, s.n) }]));
    console.log('M1b uyum (uyum 5 hoca, aynı kadro):', JSON.stringify(report));
    for (const s of Object.values(scenes)) {
      expect(s.n).toBeGreaterThan(30);
      // Değişen seçimlerin yönü futbolca beklenen yöndedir (ters yöne gidenlerden belirgin fazla).
      expect(s.differ).toBeGreaterThan(0);
      expect(s.toward).toBeGreaterThan(s.away * 2);
    }
    // Senaryoda değişen tek şey rakibin görülen oyunu olduğundan değişimin nedeni rakiptir; `why` (seçilenin puanındaki
    // en büyük etken) çoğu zaman yine kadro uyumudur, bilgi için raporlanır. Forvet ve pres senaryolarında rakip etkeni
    // seçimin baş nedeni olarak da görünür.
    expect(scenes.ikiForvet!.why).toBeGreaterThan(0);
    expect(scenes.pres!.why).toBeGreaterThan(0);
  });
});

describe('tam ve hızlı model aynı maç önü kararı verir (V4.1 / M1b)', () => {
  it('aynı durumda tam motorun maç kurulumu (setupMatch) ile hızlı maç aynı diziliş ve varyantı seçer', () => {
    const g = newGame('m1b-model');
    const fixtures = g.fixtures.filter((f) => f.comp >= 0 && f.home >= 0 && f.away >= 0 && f.home !== g.user.clubId && f.away !== g.user.clubId).slice(0, 40);
    let checked = 0;
    for (const f of fixtures) {
      const full = JSON.parse(JSON.stringify(g)) as GameState;
      const quick = JSON.parse(JSON.stringify(g)) as GameState;
      setupMatch(full, f, false, [true, true]);
      quickMatch(quick, f, deriveRng(quick.meta.seed, 'm1b-model', f.id));
      for (const id of [f.home, f.away]) {
        const a = full.clubs[id]!.tactic;
        const b = quick.clubs[id]!.tactic;
        expect([b.formation, b.variant]).toEqual([a.formation, a.variant]);
        checked++;
      }
    }
    expect(checked).toBe(fixtures.length * 2);
  });
});
