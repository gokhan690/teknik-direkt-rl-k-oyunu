import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { A, ATTR_COUNT, ATTR_MAX, ATTR_MIN, HIDDEN_COUNT, P, POS_COUNT, POS_NATURAL } from '../model/attrs';
import { developPlayer, focusGroup, retirementChance, retrainPlayer, teamFocusHits } from './develop';
import { retrainable, setPlayerFocus, setPlayerRetrain, setTraining, TEAM_FOCUS_COUNT } from './training';
import { runQuery } from '../sim/queries';
import { newGame } from '../testkit';
import { createPlayer, generateAttrs } from './generate';
import { INJURIES, injuryDays, pickInjuryKind } from './injury';
import { bestPosition, computeCa, familiarity, naturalPositions, positionRating, ratingAt } from './rating';
import { payFactor } from '../finance/income';
import { marketValue, roundMoney, wageDemand } from './value';

const TODAY = fromYmd(2026, 7, 1);
const rngOf = (text: string) => deriveRng(text, 'test');

function make(pos: number, age: number, ca: number, pa = ca, seed = 'p') {
  return createPlayer(rngOf(`${seed}-${pos}-${age}-${ca}`), { id: 1, first: 'A', last: 'B', nation: 0, pos, age, ca, pa, today: TODAY });
}

describe('mevki puanı', () => {
  it('bütün özellikler aynıysa puan o değerdir', () => {
    const attrs = new Array<number>(ATTR_COUNT).fill(120);
    for (let pos = 0; pos < POS_COUNT; pos++) expect(positionRating(attrs, pos)).toBeCloseTo(120, 6);
  });

  it('yatkınlık düştükçe etkin puan düşer, doğal mevkide tamdır', () => {
    expect(familiarity(POS_NATURAL)).toBeGreaterThan(0.95);
    expect(familiarity(20)).toBe(1);
    expect(familiarity(0)).toBeCloseTo(BALANCE.player.familiarityFloor, 6);
    expect(familiarity(10)).toBeGreaterThan(familiarity(5));
    const p = make(P.ST, 25, 120);
    expect(ratingAt(p.attrs, p.pos, P.ST)).toBeGreaterThan(ratingAt(p.attrs, p.pos, P.DC));
  });

  it('üretilen oyuncunun en iyi mevkisi doğal mevkisidir ve CA hedefe yakındır', () => {
    for (let pos = 0; pos < POS_COUNT; pos++) {
      const p = make(pos, 25, 110);
      expect(naturalPositions(p.pos)).toContain(pos);
      expect(p.pos[bestPosition(p.attrs, p.pos)]!).toBeGreaterThanOrEqual(POS_NATURAL);
      expect(Math.abs(p.ca - 110)).toBeLessThanOrEqual(3);
      expect(p.ca).toBe(computeCa(p.attrs, p.pos));
    }
  });
});

describe('oyuncu üretimi', () => {
  it('özellikler sınırlar içinde ve tam sayıdır; aynı tohum aynı oyuncuyu verir', () => {
    const a = make(P.MC, 22, 95, 130);
    const b = make(P.MC, 22, 95, 130);
    expect(a).toEqual(b);
    for (const v of a.attrs) {
      expect(Number.isInteger(v)).toBe(true);
      expect(v).toBeGreaterThanOrEqual(ATTR_MIN);
      expect(v).toBeLessThanOrEqual(ATTR_MAX);
    }
    expect(a.pa).toBeGreaterThanOrEqual(a.ca);
    expect(a.hidden).toHaveLength(HIDDEN_COUNT);
    expect(a.attrs).toHaveLength(ATTR_COUNT);
  });

  it('yaş, doğum gününden bağımsız olarak istenen değerdir', () => {
    for (let age = 16; age <= 36; age += 4) {
      const p = make(P.DC, age, 100, 100, `yas${age}`);
      const born = p.birth;
      expect(TODAY - born).toBeGreaterThanOrEqual(age * 365);
      expect(TODAY - born).toBeLessThan((age + 1) * 366);
    }
  });

  it('kaleci kaleci özelliklerinde, forvet bitiricilikte güçlüdür', () => {
    const gk = generateAttrs(rngOf('gk'), P.GK, 120);
    const st = generateAttrs(rngOf('st'), P.ST, 120);
    expect(gk[A.reflexes]!).toBeGreaterThan(st[A.reflexes]!);
    expect(st[A.finishing]!).toBeGreaterThan(gk[A.finishing]!);
  });
});

describe('gerçekçilik bilgileri (paketteki adlı oyuncular)', () => {
  const spec = { id: 1, first: 'A', last: 'B', nation: 0, pos: P.ST, age: 27, ca: 130, pa: 130, today: TODAY };

  it('ayak, boy ve yan mevki verilirse üretilen değerlerin yerini alır; verilmezse üretim değişmez', () => {
    const plain = createPlayer(rngOf('g'), spec);
    const real = createPlayer(rngOf('g'), { ...spec, foot: 1, height: 191, alt: [P.AMR, P.ST] });
    expect(real.foot).toBe(1);
    expect(real.height).toBe(191);
    expect(real.pos[P.AMR]!).toBeGreaterThanOrEqual(POS_NATURAL);
    expect(real.pos[P.ST]).toBe(plain.pos[P.ST]);
    // Aynı RNG tüketimi: özellikler ve gizli değerler aynıdır.
    expect(real.attrs).toEqual(plain.attrs);
    expect(real.hidden).toEqual(plain.hidden);
    expect(createPlayer(rngOf('g'), { ...spec })).toEqual(plain);
  });

  it('güçlü yön özelliği yükseltir, zayıf yön düşürür; mevki puanı hedefte kalır', () => {
    const plain = createPlayer(rngOf('t'), spec);
    const shaped = createPlayer(rngOf('t'), { ...spec, plus: [A.pace, A.acceleration], minus: [A.passing] });
    expect(shaped.attrs[A.pace]!).toBeGreaterThan(plain.attrs[A.pace]! + 8);
    expect(shaped.attrs[A.acceleration]!).toBeGreaterThan(plain.attrs[A.acceleration]! + 8);
    expect(shaped.attrs[A.passing]!).toBeLessThan(plain.attrs[A.passing]! - 8);
    expect(Math.abs(positionRating(shaped.attrs, P.ST) - 130)).toBeLessThan(4);
    expect(Math.abs(shaped.ca - plain.ca)).toBeLessThan(6);
  });
});

describe('değer ve maaş', () => {
  it('roundMoney iki anlamlı basamağa yuvarlar', () => {
    expect(roundMoney(0)).toBe(0);
    expect(roundMoney(1234)).toBe(1250);
    expect(roundMoney(987654)).toBe(990000);
    expect(roundMoney(43)).toBe(43);
  });

  it('değer ve maaş yetenekle artar', () => {
    let lastValue = 0;
    let lastWage = 0;
    for (const ca of [70, 90, 110, 130, 150]) {
      const p = make(P.MC, 26, ca, ca, 'deger');
      const value = marketValue(p, TODAY);
      const wage = wageDemand(p, TODAY);
      expect(value).toBeGreaterThan(lastValue);
      expect(wage).toBeGreaterThan(lastWage);
      lastValue = value;
      lastWage = wage;
    }
  });

  it('yaşlı oyuncu daha ucuz, genç daha pahalıdır; gizli potansiyel fiyata yansımaz', () => {
    expect(marketValue(make(P.ST, 33, 120), TODAY)).toBeLessThan(marketValue(make(P.ST, 26, 120), TODAY));
    expect(marketValue(make(P.ST, 19, 100, 100, 'genc'), TODAY)).toBeGreaterThan(marketValue(make(P.ST, 28, 100, 100, 'genc'), TODAY));
    const flat = make(P.ST, 19, 100, 100, 'genc');
    const talent = { ...flat, pa: 150 };
    expect(marketValue(talent, TODAY)).toBe(marketValue(flat, TODAY));
    expect(wageDemand(talent, TODAY)).toBe(wageDemand(flat, TODAY));
  });
});

describe('değer ve maaş çapaları (gerçeğe kalibrasyon)', () => {
  // Paket gücü → yetenek eşlemesi (`world.ovrBase/ovrSlope`) ile 26 yaşında orta saha.
  const ofOvr = (ovr: number, age = 26, pos: number = P.MC) =>
    make(pos, age, Math.round(BALANCE.world.ovrBase + ovr * BALANCE.world.ovrSlope), undefined, `capa-${ovr}`);
  const within = (value: number, target: number) => value >= target * 0.65 && value <= target * 1.35;

  it('piyasa değeri: güç 60 → ≈0,5 mn, 70 → ≈5 mn, 80 → ≈35 mn, 90 → ≈150 mn (±%35)', () => {
    const anchors: [number, number][] = [[60, 500_000], [65, 1_500_000], [70, 5_000_000], [75, 15_000_000], [80, 35_000_000], [85, 70_000_000], [90, 150_000_000]];
    for (const [ovr, target] of anchors) {
      const value = marketValue({ ...ofOvr(ovr), contract: null }, TODAY);
      expect(within(value, target), `güç ${ovr}: ${value}`).toBe(true);
    }
  });

  it('maaş: kulübün ödeme gücüyle çarpılır; dev kulüpte yıldız, küçük kulüpte sıradan oyuncu gerçek düzeyde', () => {
    // [güç, kulübün yıllık geliri, haftalık maaş alt, üst]
    const anchors: [number, number, number, number][] = [
      [90, 800_000_000, 350_000, 900_000],
      [80, 250_000_000, 70_000, 160_000],
      [70, 30_000_000, 8_000, 25_000],
      [60, 5_000_000, 1_000, 4_000],
    ];
    for (const [ovr, income, lo, hi] of anchors) {
      const wage = wageDemand(ofOvr(ovr), TODAY) * payFactor(income);
      expect(wage, `güç ${ovr}`).toBeGreaterThanOrEqual(lo);
      expect(wage, `güç ${ovr}`).toBeLessThanOrEqual(hi);
    }
    expect(payFactor(BALANCE.finance.payRefIncome)).toBeCloseTo(1, 6);
    expect(payFactor(1)).toBe(BALANCE.finance.payMin);
    expect(payFactor(1e12)).toBe(BALANCE.finance.payMax);
  });

  it('32 yaş üstü hızla ucuzlar, kaleci indirimlidir', () => {
    const prime = marketValue({ ...ofOvr(80), contract: null }, TODAY);
    expect(marketValue({ ...ofOvr(80, 33), contract: null }, TODAY)).toBeLessThan(prime * 0.5);
    expect(marketValue({ ...ofOvr(80, 26, P.GK), contract: null }, TODAY)).toBeLessThan(prime * 0.85);
  });
});

describe('gelişim', () => {
  it('genç oyuncu potansiyeline doğru gelişir, potansiyeli aşmaz', () => {
    const p = make(P.MC, 18, 80, 140, 'gelis');
    const rng = rngOf('gelisim');
    for (let week = 0; week < 52 * 4; week++) developPlayer(rng, p, TODAY + week * 7, 6);
    expect(p.ca).toBeGreaterThan(95);
    expect(p.ca).toBeLessThanOrEqual(p.pa);
    expect(p.ca).toBe(computeCa(p.attrs, p.pos));
  });

  it('antrenman düzeni: ağır yoğunluk daha hızlı geliştirir, odak seçilen grubu öne çeker', () => {
    const grow = (rate: number, own: number) => {
      let ca = 0;
      let physical = 0;
      for (let n = 0; n < 12; n++) {
        const p = make(P.MC, 18, 80, 150, `duzen${n}`);
        const before = [...p.attrs];
        const rng = rngOf(`duzen${n}`);
        for (let week = 0; week < 104; week++) developPlayer(rng, p, TODAY + week * 7, 6, { rate, team: 0, own });
        ca += p.ca;
        for (let i = A.pace; i <= A.agility; i++) physical += p.attrs[i]! - before[i]!;
      }
      return { ca, physical };
    };
    const T = BALANCE.training;
    const light = grow(T.growth[0]!, 0);
    const normal = grow(T.growth[1]!, 0);
    const heavy = grow(T.growth[2]!, 0);
    expect(light.ca).toBeLessThan(normal.ca);
    expect(normal.ca).toBeLessThan(heavy.ca);
    expect(grow(1, 3).physical).toBeGreaterThan(normal.physical * 1.2);
    expect(focusGroup(A.pace)).toBe(3);
    expect(focusGroup(A.decisions)).toBe(2);
    expect(focusGroup(0)).toBe(1);
  });

  it('antrenman komutları: düzen ve bireysel odak; geçersiz değer reddedilir', () => {
    const g = newGame();
    const club = g.clubs[g.user.clubId]!;
    setTraining(g, 2, 3);
    // Haftalık düzen: gün gün program açılmadıkça boştur (şema v22).
    expect(club.regime).toEqual({ intensity: 2, focus: 3, week: [], assist: false, done: [] });
    expect(() => setTraining(g, 3, 0)).toThrow(/badCommand/);
    setTraining(g, 1, TEAM_FOCUS_COUNT - 1);
    expect(club.regime.focus).toBe(7);
    expect(() => setTraining(g, 1, TEAM_FOCUS_COUNT)).toThrow(/badCommand/);
    setTraining(g, 2, 3);
    const own = g.players.find((p) => p.clubId === club.id)!;
    setPlayerFocus(g, own.id, 2);
    expect(own.focus).toBe(2);
    setPlayerFocus(g, club.u19[0]!.id, 1);
    expect(club.u19[0]!.focus).toBe(1);
    const other = g.players.find((p) => p.clubId !== club.id)!;
    expect(() => setPlayerFocus(g, other.id, 1)).toThrow(/badCommand/);
    expect(() => setPlayerFocus(g, own.id, 7)).toThrow(/badCommand/);
    const view = runQuery(g, 'training');
    expect(view).toMatchObject({ intensity: 2, focus: 3 });
    expect(view.effects.growth).toBeGreaterThan(100);
    expect(view.effects.injury).toBeGreaterThan(100);
    expect(view.players.find((p) => p.id === own.id)!.focus).toBe(2);
    expect(runQuery(g, 'youth').players.find((p) => p.id === club.u19[0]!.id)!.focus).toBe(1);
  });

  it('konu odakları: hücum bitiriciliği, savunma top kapmayı, duran top duran topu öne çeker', () => {
    const gain = (team: number, attr: number) => {
      let sum = 0;
      for (let n = 0; n < 16; n++) {
        const p = make(P.MC, 18, 80, 150, `konu${n}`);
        const before = p.attrs[attr]!;
        const rng = rngOf(`konu${n}`);
        for (let week = 0; week < 104; week++) developPlayer(rng, p, TODAY + week * 7, 6, { rate: 1, team, own: 0 });
        sum += p.attrs[attr]! - before;
      }
      return sum;
    };
    expect(gain(4, A.finishing)).toBeGreaterThan(gain(0, A.finishing));
    expect(gain(5, A.tackling)).toBeGreaterThan(gain(0, A.tackling));
    expect(gain(6, A.setPieces)).toBeGreaterThan(gain(0, A.setPieces));
    expect(gain(7, A.teamwork)).toBeGreaterThan(gain(0, A.teamwork));
    expect(teamFocusHits(4, A.finishing)).toBe(true);
    expect(teamFocusHits(4, A.tackling)).toBe(false);
    expect(teamFocusHits(3, A.pace)).toBe(true);
    expect(teamFocusHits(0, A.pace)).toBe(false);
  });

  it('mevki öğrenme: yatkınlık haftalar içinde doğal düzeye çıkar; genç ve aynı hat daha hızlıdır', () => {
    const weeks = (age: number, target: number) => {
      let sum = 0;
      for (let n = 0; n < 20; n++) {
        const p = make(P.MC, age, 110, 110, `mevki${n}`);
        p.pos[target] = 8;
        p.retrain = target;
        const rng = rngOf(`mevki${n}-${age}-${target}`);
        let week = 0;
        while (p.retrain >= 0 && week < 400) {
          retrainPlayer(rng, p, TODAY + week * 7);
          week++;
        }
        expect(p.pos[target]).toBe(POS_NATURAL);
        expect(naturalPositions(p.pos)).toContain(target);
        sum += week;
      }
      return sum / 20;
    };
    const young = weeks(20, P.DM);
    expect(young).toBeGreaterThan(8);
    expect(young).toBeLessThan(40);
    expect(weeks(31, P.DM)).toBeGreaterThan(young);
    expect(weeks(20, P.ST)).toBeGreaterThan(young);
    const idle = make(P.MC, 20, 110);
    expect(retrainPlayer(rngOf('bos'), idle, TODAY)).toBe(false);
  });

  it('mevki öğrenme komutu: kaleci öğrenemez, doğal mevki seçilemez, başkasının oyuncusu reddedilir; özet görünümde', () => {
    const g = newGame();
    const club = g.clubs[g.user.clubId]!;
    const squad = g.players.filter((p) => p.clubId === club.id);
    const keeper = squad.find((p) => p.pos[P.GK]! >= POS_NATURAL)!;
    const outfield = squad.find((p) => p.pos[P.GK]! < POS_NATURAL)!;
    expect(retrainable(keeper)).toEqual([]);
    const options = retrainable(outfield);
    expect(options).not.toContain(P.GK);
    for (const pos of naturalPositions(outfield.pos)) expect(options).not.toContain(pos);
    expect(() => setPlayerRetrain(g, keeper.id, P.DC)).toThrow(/badCommand/);
    expect(() => setPlayerRetrain(g, outfield.id, naturalPositions(outfield.pos)[0]!)).toThrow(/badCommand/);
    expect(() => setPlayerRetrain(g, g.players.find((p) => p.clubId !== club.id)!.id, P.DC)).toThrow(/badCommand/);
    setPlayerRetrain(g, outfield.id, options[0]!);
    g.user.trainLog = [{ id: outfield.id, d: 3 }, { id: keeper.id, d: -1 }];
    const view = runQuery(g, 'training');
    const row = view.players.find((p) => p.id === outfield.id)!;
    expect(row).toMatchObject({ retrain: options[0], retrainFam: outfield.pos[options[0]!], canLearn: options });
    expect([0, 1, 2]).toContain(row.load);
    expect(view.summary.map((s) => s.delta)).toEqual([3, -1]);
    outfield.cond = 40;
    expect(runQuery(g, 'training').players.find((p) => p.id === outfield.id)!.load).toBe(2);
    setPlayerRetrain(g, outfield.id, -1);
    expect(outfield.retrain).toBe(-1);
  });

  it('yaşlı oyuncu geriler; önce fiziksel özellikler düşer', () => {
    const p = make(P.MC, 34, 120, 120, 'yasli');
    const before = [...p.attrs];
    const rng = rngOf('dusus');
    for (let week = 0; week < 52 * 2; week++) developPlayer(rng, p, TODAY + week * 7, 6);
    expect(p.ca).toBeLessThan(120);
    const drop = (from: number, to: number) => {
      let sum = 0;
      for (let i = from; i <= to; i++) sum += before[i]! - p.attrs[i]!;
      return sum / (to - from + 1);
    };
    expect(drop(A.pace, A.agility)).toBeGreaterThan(drop(A.decisions, A.aggression));
  });

  it('emeklilik olasılığı yaşla artar; kaleci daha geç bırakır', () => {
    expect(retirementChance(30, false)).toBe(0);
    expect(retirementChance(35, false)).toBeGreaterThan(retirementChance(33, false));
    expect(retirementChance(34, true)).toBeLessThan(retirementChance(34, false));
    expect(retirementChance(45, false)).toBe(1);
  });
});

describe('sakatlık', () => {
  it('tür ve süre tablo sınırları içindedir', () => {
    const rng = rngOf('sakat');
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) {
      const kind = pickInjuryKind(rng);
      seen.add(kind);
      const days = injuryDays(rng, kind);
      expect(days).toBeGreaterThanOrEqual(INJURIES[kind]!.min);
      expect(days).toBeLessThanOrEqual(INJURIES[kind]!.max);
    }
    expect(seen.size).toBeGreaterThan(5);
  });
});
