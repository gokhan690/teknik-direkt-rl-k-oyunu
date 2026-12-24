/**
 * Rövanş (V4 / D9): maçın skoru ile toplam skor ayrı tutulur. İki senaryo, hem kullanıcının hem rakibin bakışıyla ve
 * kullanıcı rövanşı hem içeride hem dışarıda oynarken sınanır:
 *  - İlk maçı 2–0 kazanan takım rövanşta 70'ten sonra 0–1 gerideyken hâlâ turu geçmektedir.
 *  - İlk maçı 0–2 kaybeden takım rövanşta 1–0 öndeyken hâlâ gol aramak zorundadır.
 * Skora bağlı her karar (YZ hocasının zihniyeti ve zaman geçirmesi, zaman geçirme talimatının etkisi, geriden gelme
 * iradesi, devre arası konuşmasının bağlamı, hızlı sonuç motorunun uzatması, canlı ekranın "turu geçen" satırı)
 * maçın skorunu okursa bu testler kırılır.
 */

import { describe, expect, it } from 'vitest';
import { deriveRng } from '../core/rng';
import { teamTalkContext, teamTalkPhase, TALK_PHASE } from '../dynamics/talks';
import { aggLead, aggScore, matchLead } from '../match/lead';
import { cacheOf, invalidateCache } from '../match/prepare';
import type { MatchState } from '../match/types';
import { fixtureById } from '../model/friendly';
import { stateProblems } from '../model/integrity';
import type { Fixture, GameState } from '../model/state';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { quickMatch } from '../sim/quick';
import { finishUserMatch, startUserMatch, stepUserMatch } from '../sim/userMatch';
import { matchView } from '../views/matchView';
import { tieContext, tieOf } from './cup';
import { stakeOutcome, TIE_BY, tieResult } from './tie';

const copy = (g: GameState): GameState => JSON.parse(JSON.stringify(g)) as GameState;
const sideOf = (g: GameState, f: Fixture) => (f.home === g.user.clubId ? 0 : 1);

function toMatch(g: GameState, want: (f: Fixture) => boolean): Fixture {
  for (let guard = 0; guard < 600; guard++) {
    if (g.pending === null) {
      advance(g, { maxDays: 30 });
      continue;
    }
    if (g.pending.kind !== 'match') throw new Error(`beklenmeyen durak: ${g.pending.kind}`);
    const f = fixtureById(g, g.pending.fixture)!;
    if (want(f)) return f;
    finishUserMatch(g);
  }
  throw new Error('aranan maç gelmedi');
}

/** Canlı maçı 5 saniyelik adımlarla oynatır; her adımdan önce skoru (kullanıcı–rakip) dayatır. */
function live(g: GameState, mine: number, theirs: number, stop: (ms: MatchState) => boolean = () => false, each?: (ms: MatchState) => void): MatchState {
  const ms = startUserMatch(g);
  const s = sideOf(g, g.fixtures[ms.fixture]!);
  for (let guard = 0; guard < 4000 && ms.period !== 4 && !stop(ms); guard++) {
    ms.score[s] = mine;
    ms.score[1 - s] = theirs;
    each?.(ms);
    stepUserMatch(g, 5);
  }
  // Son adımda atılan gol da dayatılan skora döner: skor her gözlemde (ve maç bitiminde) tam olarak istenen skordur.
  ms.score[s] = mine;
  ms.score[1 - s] = theirs;
  return ms;
}

const men = (ms: MatchState, side: number) => ms.teams[side]!.xi.filter((i) => i >= 0).length;

/**
 * Kullanıcının (kulüp 3) kıta kupası ön elemesi çift maçlıdır. Kura Türk kulübünü hep ilk maçın ev sahibi yapar;
 * kullanıcının rövanşı içeride oynadığı durumu da sınamak için kuranın tersi (iki maçta ev–deplasman değişmiş hâli)
 * kurulur. İki maç da oynanmadan değiştirildiği için durum tutarlıdır.
 */
function base(homeInSecond: boolean): { g: GameState; first: number } {
  const g = createGame({ seed: 'd9-rovans', managerName: 'Test Menajer', clubId: 3, background: [1, 2, 3, 4, 5] });
  const me = g.user.clubId;
  const cup = g.cups.find((c) => c.qual?.ties.some((t) => t.home === me || t.away === me))!;
  const tie = cup.qual!.ties.find((t) => t.home === me || t.away === me)!;
  if ((tie.away === me) !== homeInSecond) {
    for (const id of [tie.fixture, tie.second]) {
      const f = g.fixtures[id]!;
      [f.home, f.away] = [f.away, f.home];
    }
    [tie.home, tie.away] = [tie.away, tie.home];
  }
  expect(stateProblems(g)).toEqual([]);
  const f1 = toMatch(g, (x) => x.id === tie.fixture);
  return { g, first: f1.id };
}

/** İlk maç `leg1` (kullanıcı–rakip) skoruyla oynanır; rövanş kurulmuş ve başlamamış olarak döner. */
function secondLeg(from: { g: GameState; first: number }, leg1: [number, number]): { g: GameState; f2: Fixture; s: number } {
  const g = copy(from.g);
  live(g, leg1[0], leg1[1]);
  finishUserMatch(g);
  const second = tieOf(g, g.fixtures[from.first]!)!.second;
  const f2 = toMatch(g, (x) => x.id === second);
  return { g, f2, s: sideOf(g, f2) };
}

describe('skor durumu yardımcıları', () => {
  it('rövanşta fark toplam skordur; ilk maçın skoru yoksa maçın kendi farkıdır', () => {
    // İlk maç 2–0 (ev sahibinin bakışıyla ilk maçtan gelen skor [2, 0]); rövanşta 0–1.
    const ms = { score: [0, 1], tieAgg: [2, 0] };
    expect(matchLead(ms, 0)).toBe(-1);
    expect(aggLead(ms, 0)).toBe(1);
    expect(aggLead(ms, 1)).toBe(-1);
    expect(aggScore(ms)).toEqual([2, 1]);
    // Tek maçlı eleme ([0, 0]) ve lig maçı (boş): maçın kendi skoru.
    expect(aggLead({ score: [0, 1], tieAgg: [0, 0] }, 0)).toBe(-1);
    expect(aggLead({ score: [0, 1], tieAgg: [] }, 0)).toBe(-1);
    expect(aggScore({ score: [0, 1], tieAgg: [] })).toEqual([0, 1]);
  });
});

for (const homeInSecond of [false, true]) {
  describe(`rövanş, kullanıcı ${homeInSecond ? 'içeride' : 'dışarıda'}: maçın skoru ile toplam skor ayrı`, () => {
    const from = base(homeInSecond);

    it('kura: kullanıcı rövanşı beklenen sahada oynar ve maç ilk maçın skoruyla kurulur', () => {
      const { g, f2, s } = secondLeg(from, [2, 0]);
      expect(s).toBe(homeInSecond ? 0 : 1);
      const ctx = tieContext(g, f2)!;
      expect(ctx[s]).toBe(2);
      expect(ctx[1 - s]).toBe(0);
      expect(startUserMatch(g).tieAgg).toEqual(ctx);
    });

    it("ilk maçı 2–0 kazanan kullanıcı rövanşta 0–1 gerideyken hâlâ turu geçer; rakip hoca maçı kazanırken bile gol arar", () => {
      const { g, f2, s } = secondLeg(from, [2, 0]);
      const o = 1 - s;
      // Devre arası: maç 0–1, toplam 2–1. Konuşmanın bağlamı "önde"dir (2), "geride" (0) değil.
      const half = live(g, 0, 1, (ms) => ms.period === 2);
      expect(half.period).toBe(2);
      expect(teamTalkPhase(g)).toBe(TALK_PHASE.half);
      expect(teamTalkContext(g)).toBe(2);
      const worst = { waste: 1, mentality: 9 };
      const ms = live(g, 0, 1, (m) => m.sec >= 88 * 60, (m) => {
        if (m.sec < 82 * 60 || men(m, o) < 10) return;
        worst.waste = Math.max(worst.waste, m.teams[o]!.tactic.timeWasting);
        worst.mentality = Math.min(worst.mentality, m.teams[o]!.tactic.mentality - m.teams[o]!.baseMentality);
      });
      const view = matchView(g)!;
      // Ekran: maçın skoru ve toplam skor ayrı; "böyle biterse turu geçen" kullanıcıdır.
      const score = s === 0 ? [0, 1] : [1, 0];
      const agg = s === 0 ? [2, 1] : [1, 2];
      expect(view.score).toEqual(score);
      expect(view.agg).toEqual(agg);
      expect(view.through).toBe(s);
      expect(view.lead).toBe(1);
      expect(view.decider).toBe(true);
      expect(aggLead(ms, s)).toBe(1);
      expect(matchLead(ms, s)).toBe(-1);
      // Rakip hoca maçı 1–0 önde götürüyor ama toplamda geride: zaman geçirmez, geri çekilmez.
      expect(worst.waste).toBe(1);
      expect(worst.mentality).toBeGreaterThanOrEqual(0);
      // Maç böyle biter: uzatma yok, kullanıcı maçı kaybeder ama turu geçer.
      live(g, 0, 1);
      expect(matchView(g)!.toPens).toBe(false);
      const report = finishUserMatch(g);
      expect(report.reg).toEqual([]);
      expect(tieResult(g, f2)).toMatchObject({ leg: 2, final: score, agg, winner: g.user.clubId, by: TIE_BY.normal });
      expect(stakeOutcome(g, f2, g.user.clubId)).toBe(2);
      // Maç sonu konuşması da turun sonucuna bakar: maç kaybedildi ama bağlam "önde / kazandı"dır.
      expect(teamTalkPhase(g)).toBe(TALK_PHASE.post);
      expect(teamTalkContext(g)).toBe(2);
    });

    it("ilk maçı 0–2 kaybeden kullanıcı rövanşta 1–0 öndeyken hâlâ geridedir; rakip hoca maçı kaybederken turu korur", () => {
      const { g, f2, s } = secondLeg(from, [0, 2]);
      const o = 1 - s;
      const half = live(g, 1, 0, (ms) => ms.period === 2);
      expect(half.period).toBe(2);
      // Devre arası: maç 1–0, toplam 1–2. Bağlam "geride"dir (0).
      expect(teamTalkContext(g)).toBe(0);
      const seen = { waste: 0, mentality: -9, ticks: 0 };
      const ms = live(g, 1, 0, (m) => m.sec >= 88 * 60, (m) => {
        if (m.sec < 82 * 60 || men(m, o) < 10) return;
        seen.ticks++;
        seen.waste = Math.max(seen.waste, m.teams[o]!.tactic.timeWasting);
        seen.mentality = Math.max(seen.mentality, m.teams[o]!.tactic.mentality - m.teams[o]!.baseMentality);
      });
      const view = matchView(g)!;
      const score = s === 0 ? [1, 0] : [0, 1];
      const agg = s === 0 ? [1, 2] : [2, 1];
      expect(view.score).toEqual(score);
      expect(view.agg).toEqual(agg);
      expect(view.through).toBe(o);
      expect(view.lead).toBe(-1);
      expect(aggLead(ms, s)).toBe(-1);
      expect(matchLead(ms, s)).toBe(1);
      // Rakip hoca maçı 0–1 geride götürüyor ama toplamda önde: açılmaz, 80'den sonra zaman geçirir.
      expect(seen.ticks).toBeGreaterThan(0);
      expect(seen.waste).toBeGreaterThanOrEqual(2);
      expect(seen.mentality).toBeLessThanOrEqual(0);
      live(g, 1, 0);
      finishUserMatch(g);
      // Maç kazanıldı, tur kaybedildi.
      expect(tieResult(g, f2)).toMatchObject({ leg: 2, final: score, agg, by: TIE_BY.normal });
      expect(tieResult(g, f2)!.winner).not.toBe(g.user.clubId);
      expect(stakeOutcome(g, f2, g.user.clubId)).toBe(0);
      expect(teamTalkContext(g)).toBe(0);
    });

    it('zaman geçirme talimatı toplam skora bakar: maçta gerideyken turu geçen takımda etkilidir, maçta öndeyken elenen takımda etkisizdir', () => {
      // Aynı maç, aynı dayatılan skor; tek fark kullanıcının zaman geçirme talimatı (1 ya da 3).
      const run = (leg1: [number, number], mine: number, theirs: number, level: number): string => {
        const { g, s } = secondLeg(from, leg1);
        const ms = live(g, mine, theirs, undefined, (m) => {
          m.teams[s]!.tactic.timeWasting = level;
        });
        return JSON.stringify([ms.events.length, ms.teams[0].stats, ms.teams[1].stats, ms.rng]);
      };
      // 2–0'dan sonra 0–1: toplamda önde → talimat oyunu yavaşlatır (maç başka akar).
      expect(run([2, 0], 0, 1, 3)).not.toBe(run([2, 0], 0, 1, 1));
      // 0–2'den sonra 1–0: toplamda geride → talimat hiçbir şeyi değiştirmez (maç skoru okunsaydı değiştirirdi).
      expect(run([0, 2], 1, 0, 3)).toBe(run([0, 2], 1, 0, 1));
    });

    it('geriden gelme iradesi (kaptanın liderliği, kararlılık) toplamda gerideki takımda devreye girer', () => {
      const { g, s } = secondLeg(from, [0, 2]);
      const ms = startUserMatch(g);
      const skills = (mine: number, theirs: number, agg: number[]): string => {
        ms.score[s] = mine;
        ms.score[1 - s] = theirs;
        ms.tieAgg = agg;
        invalidateCache(ms);
        return Array.from(cacheOf(ms)[s]!.sk).join(',');
      };
      const first = [...ms.tieAgg];
      const level = skills(0, 0, []);
      // Lig maçı ölçüsü: gerideyken beceriler değişir (etki bu kadroda ölçülebilir olmalı).
      expect(skills(0, 1, [])).not.toBe(level);
      // Rövanşta 1–0 önde ama toplamda 1–2 geride: gerideki takımın becerileri.
      expect(skills(1, 0, first)).toBe(skills(0, 1, []));
      // Tersi: maçta 0–1 geride ama toplamda önde (ilk maç 2–0 kazanılmış olsaydı): geride sayılmaz.
      const won = [0, 0];
      won[s] = 2;
      expect(skills(0, 1, won)).toBe(level);
      ms.score = [0, 0];
      ms.tieAgg = first;
      invalidateCache(ms);
    });

    it('uzatma toplam skor eşitken oynanır: maç 0–1 bitse de (ilk maç 1–0) uzatmaya gidilir; maç 1–1 bitince gidilmez', () => {
      const a = secondLeg(from, [1, 0]);
      const ms = live(a.g, 0, 1, (m) => m.period === 5);
      expect(ms.period).toBe(5);
      expect(ms.reg).toEqual(a.s === 0 ? [0, 1] : [1, 0]);
      const view = matchView(a.g)!;
      expect(view.agg).toEqual([1, 1]);
      expect(view.through).toBe(-1);
      expect(view.lead).toBe(0);
      const b = secondLeg(from, [1, 0]);
      const end = live(b.g, 1, 1);
      expect(end.period).toBe(4);
      expect(end.reg).toEqual([]);
      expect(matchView(b.g)!.toPens).toBe(false);
      expect(matchView(b.g)!.through).toBe(b.s);
    });

    it('hızlı sonuç motoru: uzatma yalnızca 90 dakikada toplam skor eşitse oynanır (maçın skoru eşit olsa da olmasa da)', () => {
      const { g, f2, s } = secondLeg(from, [1, 0]);
      const first = tieContext(g, f2)!;
      let extra = 0;
      let levelMatch = 0;
      for (let i = 0; i < 300; i++) {
        const { match } = quickMatch(g, f2, deriveRng('d9-hizli', i));
        const reg = match.reg.length === 2 ? match.reg : [match.goals[0].length, match.goals[1].length];
        const aggLevel = reg[0]! + first[0]! === reg[1]! + first[1]!;
        expect(match.reg.length === 2).toBe(aggLevel);
        if (aggLevel) extra++;
        if (reg[0] === reg[1]) levelMatch++;
      }
      // İki durum da örneklemde vardır: toplamı eşitleyen (uzatmalı) maçlar ve berabere bitip uzatmaya gitmeyen maçlar.
      expect(extra).toBeGreaterThan(0);
      expect(levelMatch).toBeGreaterThan(0);
      expect(first[s]).toBe(1);
    });
  });
}
