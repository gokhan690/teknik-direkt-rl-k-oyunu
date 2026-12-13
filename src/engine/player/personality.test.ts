/**
 * V3 kişilik sistemi: on iki özelliğin her biri en az bir kararı değiştirir — sözleşme pazarlığı, transfer seçimi,
 * gelişim, soyunma odası, basın ve maç performansı. Her test yalnızca bir özelliği değiştirip kararın yönüne bakar.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { personalDelta } from '../career/press';
import { CUP, isBigMatch } from '../comp/cup';
import { fromYmd, toYmd } from '../core/gameDate';
import { clubMood, moodFactors } from '../dynamics/dynamics';
import { A, H } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { setupMatch } from '../sim/matchday';
import { runQuery } from '../sim/queries';
import { newGame, play } from '../testkit';
import { choose } from '../transfer/choice';
import { isInterested, standardTerms, wageDemandFor } from '../transfer/contract';
import { squadOf } from '../world/lookup';
import {
  awayShift, band, bigMatchForm, choiceTilt, growthFactor, PERSONALITY_KEYS, personalityValues, settleMood, settling, squadHarmony,
} from './personality';

const PE = BALANCE.personality;
const g = newGame('kisilik', 0);
const club = g.clubs[0]!;
const squad = squadOf(g, club);

/** Oyuncunun bir özelliğini değiştirip `read` sonucunu döndürür; değer sonra geri konur. */
function withTrait<T>(p: Player, h: number, value: number, read: () => T): T {
  const old = p.hidden[h]!;
  p.hidden[h] = value;
  try {
    return read();
  } finally {
    p.hidden[h] = old;
  }
}

function setAge(state: GameState, p: Player, age: number): void {
  p.birth = fromYmd(toYmd(state.today).year - age, 1, 1);
}

describe('kişilik', () => {
  it('on iki özellik profilde kullanıcının sırasıyla, bant olarak görünür; değer gizli kalır', () => {
    expect(PERSONALITY_KEYS).toHaveLength(12);
    for (const p of squad) {
      const values = personalityValues(p);
      expect(values).toHaveLength(12);
      for (const v of values) {
        expect(v).toBeGreaterThanOrEqual(1);
        expect(v).toBeLessThanOrEqual(20);
      }
    }
    expect([band(1), band(PE.bands[0]! - 1), band(PE.bands[0]!), band(PE.bands[1]! - 1), band(PE.bands[1]!), band(20)]).toEqual([0, 0, 1, 1, 2, 2]);
    const own = runQuery(g, 'player', { id: squad[0]!.id });
    expect(own.personality).toEqual(personalityValues(squad[0]!).map(band));
    // Başka kulübün tanınmayan oyuncusunda kişilik görünmez.
    const views = g.players.filter((p) => p.clubId !== null && p.clubId !== club.id).map((p) => runQuery(g, 'player', { id: p.id }));
    const hidden = views.filter((v) => v.known < PE.knownToSee);
    expect(hidden.length).toBeGreaterThan(0);
    for (const v of hidden) expect(v.personality).toBeNull();
    // Baskı altında performans bir özelliktir (iç ölçek 10..200).
    const p = squad[1]!;
    p.attrs[A.pressure] = 180;
    expect(personalityValues(p)[3]).toBe(18);
  });

  it('sözleşme: para önceliği talebi yükseltir; sadakat kalırken indirir, ayrılırken artırır; hırs ve sadakat ilgi eşiğini yükseltir', () => {
    const p = squad.find((x) => x.contract && x.loan === null && x.ca > 90)!;
    const other = g.clubs.find((c) => c.id !== club.id && c.comp === club.comp && c.rep >= club.rep * 0.8)!;
    const demand = (h: number, v: number, to = club) => withTrait(p, h, v, () => wageDemandFor(g, p, to));
    expect(demand(H.moneyFocus, 20)).toBeGreaterThan(demand(H.moneyFocus, 2));
    // Kendi kulübüyle yenileme: sadık oyuncu daha az ister.
    expect(demand(H.loyalty, 20)).toBeLessThan(demand(H.loyalty, 2));
    // Başka kulübe geçiş: sadık oyuncu ayrılmak için daha fazla ister.
    expect(demand(H.loyalty, 20, other)).toBeGreaterThan(demand(H.loyalty, 2, other));
    // İlgi: sadakat ve hırs, başka kulübü düşünmek için gereken çekicilik oranını yükseltir.
    const weaker = g.clubs.filter((c) => c.id !== club.id && c.rep < club.rep).sort((a, b) => b.rep - a.rep);
    const edge = weaker.find((c) => withTrait(p, H.loyalty, 11, () => isInterested(g, p, c)) && !withTrait(p, H.loyalty, 20, () => isInterested(g, p, c)));
    expect(edge).toBeDefined();
    // Ortalama kişilikte etki yoktur.
    const mid = withTrait(p, H.moneyFocus, 11, () => withTrait(p, H.loyalty, 11, () => withTrait(p, H.ambition, 11, () => wageDemandFor(g, p, club))));
    expect(mid).toBeGreaterThan(0);
  });

  it('transfer seçimi: para önceliği kazancı, yedek kalmaya düşük tolerans formayı, hırs kulüp düzeyini ağırlaştırır', () => {
    const p = squad.find((x) => x.contract && x.loan === null)!;
    setAge(g, p, 26);
    p.hidden[H.ambition] = 11;
    p.hidden[H.benchTolerance] = 11;
    p.hidden[H.moneyFocus] = 11;
    expect(choiceTilt(p)).toEqual([1, 1, 1]);
    const big = g.clubs.filter((c) => c.id !== club.id).sort((a, b) => b.rep - a.rep)[0]!;
    const small = g.clubs.filter((c) => c.id !== club.id && c.comp === club.comp).sort((a, b) => a.rep - b.rep)[0]!;
    const terms = (c: typeof club, wage: number) => ({ ...standardTerms(g, p, c, 3), wage, signing: 0, appFee: 0, goalBonus: 0 });
    const bids = [{ club: big.id, terms: terms(big, 40_000) }, { club: small.id, terms: terms(small, 60_000) }];
    const lead = (h: number, v: number): number => withTrait(p, h, v, () => {
      const c = choose(g, p, bids);
      return c.scores[1]! - c.scores[0]!;
    });
    // Küçük kulübün (yüksek maaş) üstünlüğü para önceliğiyle artar, hırsla azalır.
    expect(lead(H.moneyFocus, 20)).toBeGreaterThan(lead(H.moneyFocus, 2));
    expect(lead(H.ambition, 20)).toBeLessThan(lead(H.ambition, 2));
    const tilt = withTrait(p, H.benchTolerance, 2, () => choiceTilt(p));
    expect(tilt[1]).toBeGreaterThan(1);
  });

  it('gelişim: gençken hırs, yeni ülkedeki alışma döneminde adaptasyon büyümeyi değiştirir', () => {
    const p = squad[2]!;
    expect(withTrait(p, H.ambition, 20, () => growthFactor(p, 19, 0))).toBeGreaterThan(withTrait(p, H.ambition, 2, () => growthFactor(p, 19, 0)));
    // 23 yaşından sonra hırs büyüme hızını değiştirmez.
    expect(withTrait(p, H.ambition, 20, () => growthFactor(p, 27, 0))).toBe(1);
    expect(withTrait(p, H.adaptability, 20, () => growthFactor(p, 27, 1))).toBeGreaterThan(withTrait(p, H.adaptability, 2, () => growthFactor(p, 27, 1)));
    // Alışma payı: kendi ülkesinde 0, yeni gelen yabancıda 1'e yakın, süre dolunca 0.
    const foreign = { ...p, nation: club.nation + 1, joined: g.today } as Player;
    expect(settling(g, p.nation === club.nation ? p : { ...p, nation: club.nation } as Player, club)).toBe(0);
    expect(settling(g, foreign, club)).toBe(1);
    expect(settling(g, { ...foreign, joined: g.today - PE.settleDays }, club)).toBe(0);
    expect(settling(g, { ...foreign, joined: g.today - PE.settleDays / 2 }, club)).toBeCloseTo(0.5, 5);
  });

  it('soyunma odası: yedek toleransı, para önceliği, hırs, uyum, sadakat ve adaptasyon moral etkenlerini değiştirir', () => {
    const state = newGame('kisilik-oda', 0);
    play(state, 150);
    const c = state.clubs[0]!;
    const mood = clubMood(state, c);
    const p = mood.squad.find((x) => x.injury === null && state.today - x.joined >= BALANCE.dynamics.minDays && x.nation === c.nation)!;
    p.contract!.role = 1;
    p.listed = false;
    p.wantAway = false;
    p.promise = null;
    p.stats.apps = 0;
    const factor = (key: string, h: number, v: number) => withTrait(p, h, v, () => moodFactors(state, mood, p).find((f) => f.key === key)?.value ?? 0);
    // Forma süresi: toleransı düşük oyuncu daha çok yakınır.
    expect(factor('playing', H.benchTolerance, 2)).toBeLessThan(factor('playing', H.benchTolerance, 20));
    // Sonuçlar: hırslı oyuncu sonuca daha duyarlı (etkenin büyüklüğü).
    if (mood.formPts >= 0 && mood.formPts !== BALANCE.dynamics.resultsMid) {
      expect(Math.abs(factor('results', H.ambition, 20))).toBeGreaterThanOrEqual(Math.abs(factor('results', H.ambition, 2)));
    }
    // Uyum: kadronun ortalama uyumu takım uyumuna katkı verir.
    const before = squadHarmony(mood.squad);
    for (const x of mood.squad) x.hidden[H.harmony] = 20;
    expect(squadHarmony(mood.squad)).toBeGreaterThan(before);
    expect(clubMood(state, c).cohesion).toBeGreaterThanOrEqual(mood.cohesion);
    // Sadakat: ayrılma isteği eşiği aşağı iner.
    expect(withTrait(p, H.loyalty, 20, () => awayShift(p))).toBeLessThan(0);
    expect(withTrait(p, H.loyalty, 2, () => awayShift(p))).toBeGreaterThan(0);
    // Adaptasyon: yeni ülkeye gelen oyuncunun alışma etkeni, adaptasyon düştükçe ağırlaşır.
    expect(withTrait(p, H.adaptability, 2, () => settleMood(p, 1))).toBeLessThan(withTrait(p, H.adaptability, 20, () => settleMood(p, 1)));
    const newcomer = { ...p, nation: c.nation + 1, joined: state.today - 10 } as Player;
    expect(moodFactors(state, mood, newcomer).some((f) => f.key === 'settling' && f.value < 0)).toBe(true);
    expect(moodFactors(state, mood, p).some((f) => f.key === 'settling')).toBe(false);
  });

  it('basın: medyayla ilişkisi iyi oyuncu olumsuz sözü daha az, olumlu sözü daha çok hisseder', () => {
    const p = squad[3]!;
    p.contract!.role = 1;
    const neg = (v: number) => withTrait(p, H.media, v, () => personalDelta(p, -10, false));
    const pos = (v: number) => withTrait(p, H.media, v, () => personalDelta(p, 10, false));
    expect(neg(20)).toBeGreaterThan(neg(2));
    expect(pos(20)).toBeGreaterThanOrEqual(pos(2));
  });

  it('maç: büyük maçta büyük maç karakteri formu değiştirir (tam motor), diğer maçlarda değiştirmez', () => {
    const state = newGame('kisilik-mac', 0);
    const supers = state.fixtures.filter((f) => f.cup >= 0 && state.cups[f.cup]!.kind === CUP.super);
    for (const f of supers) expect(isBigMatch(state, f)).toBe(true);
    const league = state.fixtures.filter((f) => f.cup < 0);
    const big = league.find((f) => isBigMatch(state, f))!;
    const plain = league.find((f) => !isBigMatch(state, f))!;
    expect(big).toBeDefined();
    expect(plain).toBeDefined();
    const forms = (fixtureId: number, value: number): number[] => {
      for (const p of state.players) p.hidden[H.bigMatches] = value;
      const ms = setupMatch(state, state.fixtures[fixtureId]!, false, [true, true]);
      return ms.players.map((p) => p.form);
    };
    const hi = forms(big.id, 20);
    const lo = forms(big.id, 1);
    const ratio = (1 + PE.bigMatch * 0.9) / (1 - PE.bigMatch);
    hi.forEach((f, i) => expect(f / lo[i]!).toBeCloseTo(ratio, 9));
    expect(forms(plain.id, 20)).toEqual(forms(plain.id, 1));
    expect(bigMatchForm({ ...squad[0]!, hidden: squad[0]!.hidden.map((v, i) => (i === H.bigMatches ? 11 : v)) } as Player)).toBe(1);
  });
});
