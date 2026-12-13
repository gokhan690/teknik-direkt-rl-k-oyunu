import { describe, expect, it, vi } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { deriveRng } from '../core/rng';
import { A } from '../model/attrs';
import type { Club, ContractTerms, DealTerms, GameState, Player } from '../model/state';
import { GROUP_MIN, GROUP_TARGET, groupOf } from '../player/groups';
import { FORMATIONS } from '../tactics/formations';
import { newGame, newWorldGame, playUntilSeason } from '../testkit';
import { squadOf } from '../world/lookup';
import { candidateScore, squadNeed } from './ai';
import { formationSlots, groupTargets, passerProfile, runnerProfile, STYLE, styleFit, styleOf } from './fit';
import type * as Market from './market';
import { POLICY } from './policy';

const PO = BALANCE.transfer.policy;

// Gerçekleşen her YZ alımında alıcının oyun anlayışı ve oyuncunun profili yakalanır (normal oyun akışı).
interface Seen {
  style: number;
  group: number;
  passer: number;
  runner: number;
}
const seen: Seen[] = [];

vi.mock('./market', async (importOriginal) => {
  const real = await importOriginal<typeof Market>();
  return {
    ...real,
    executeTransfer: (state: GameState, player: Player, to: Club, deal: DealTerms, terms: ContractTerms) => {
      if (to.id !== state.user.clubId) seen.push({ style: styleOf(to), group: groupOf(player), passer: passerProfile(player), runner: runnerProfile(player) });
      real.executeTransfer(state, player, to, deal, terms);
    },
  };
});

const formation = (key: string): number => FORMATIONS.findIndex((f) => f.key === key);
const mean = (list: readonly number[]): number => list.reduce((s, x) => s + x, 0) / Math.max(1, list.length);

describe('hocanın dizilişi: mevki grubu hedefleri', () => {
  it('olağan diziliş olağan hedefleri verir; üçlü savunma bir stoper fazla ister, kanatsız diziliş kanat hedefini düşürür', () => {
    const g = newGame('dizilis');
    const club = g.clubs[2]!;
    club.tactic.formation = formation('4-3-3');
    expect(formationSlots(club.tactic.formation)).toEqual([1, 2, 2, 3, 2, 1]);
    expect(groupTargets(club)).toEqual([...GROUP_TARGET]);
    club.tactic.formation = formation('3-5-2');
    expect(formationSlots(club.tactic.formation)).toEqual([1, 3, 2, 3, 0, 2]);
    const targets = groupTargets(club);
    expect(targets[1]).toBe(GROUP_TARGET[1]! + 1);
    expect(targets[4]).toBe(GROUP_MIN[4]);
    expect(targets[5]).toBe(GROUP_TARGET[5]! + 1);
    for (let i = 0; i < FORMATIONS.length; i++) {
      club.tactic.formation = i;
      groupTargets(club).forEach((t, group) => expect(t).toBeGreaterThanOrEqual(GROUP_MIN[group]!));
    }
  });

  it('aynı kadro: dörtlü savunmada eksiği olmayan kulüp, üçlü savunmaya geçince stoper arar', () => {
    const g = newGame('dizilis');
    const club = g.clubs[2]!;
    const squad = squadOf(g, club).filter((p) => p.loan === null);
    // Her gruptan tam olağan hedef kadar oyuncu.
    const picked: Player[] = [];
    for (let group = 0; group < GROUP_TARGET.length; group++) {
      const pool = g.players.filter((p) => groupOf(p) === group).slice(0, GROUP_TARGET[group]!);
      expect(pool).toHaveLength(GROUP_TARGET[group]!);
      picked.push(...pool);
    }
    expect(squad.length).toBeGreaterThan(0);
    club.tactic.formation = formation('4-3-3');
    for (let i = 0; i < 20; i++) expect(squadNeed(deriveRng('dizilis', i), picked, groupTargets(club)).shortage).toBe(false);
    club.tactic.formation = formation('3-5-2');
    for (let i = 0; i < 20; i++) {
      const need = squadNeed(deriveRng('dizilis', i), picked, groupTargets(club));
      expect(need.shortage).toBe(true);
      expect([1, 5]).toContain(need.group);
    }
  });
});

describe('hocanın oyunu: aday sırası', () => {
  /** Aynı yetenekte iki merkez orta saha: biri baskı altında pas yapan, öbürü koşucu. */
  function pair(g: GameState): { passer: Player; runner: Player } {
    const base = g.players.find((p) => groupOf(p) === 3 && p.clubId !== null && p.clubId !== 2 && ageOn(p.birth, g.today) >= 24 && ageOn(p.birth, g.today) <= 28)!;
    const make = (up: readonly number[], down: readonly number[]): Player => {
      const p = JSON.parse(JSON.stringify(base)) as Player;
      for (const k of up) p.attrs[k] = Math.min(200, p.attrs[k]! + 30);
      for (const k of down) p.attrs[k] = Math.max(10, p.attrs[k]! - 30);
      return p;
    };
    const pass = [A.passing, A.firstTouch, A.composure, A.decisions, A.vision];
    const run = [A.pace, A.acceleration, A.stamina, A.offTheBall, A.workRate];
    const passer = make(pass, run);
    const runner = make(run, pass);
    expect(groupOf(passer)).toBe(3);
    expect(groupOf(runner)).toBe(3);
    return { passer, runner };
  }

  it('oyun anlayışı kulübün taktiğinden okunur', () => {
    const g = newGame('oyun');
    const club = g.clubs[2]!;
    Object.assign(club.tactic, { passing: 1, tempo: 1, counter: 0 });
    expect(styleOf(club)).toBe(STYLE.possession);
    Object.assign(club.tactic, { passing: 3, tempo: 3, counter: 1 });
    expect(styleOf(club)).toBe(STYLE.counter);
    Object.assign(club.tactic, { passing: 2, tempo: 2, counter: 0 });
    expect(styleOf(club)).toBe(STYLE.balanced);
    // Dünyada üç anlayış da vardır.
    const styles = new Set(g.clubs.map((c) => styleOf(c)));
    expect(styles.size).toBe(3);
  });

  it('rölanti oynayan takım pres altında pas yapabilen orta sahayı, kontracı takım koşucuyu öne alır; dengeli takım ayırmaz', () => {
    const g = newGame('oyun');
    const club = g.clubs[2]!;
    const { passer, runner } = pair(g);
    expect(passerProfile(passer)).toBeGreaterThan(passerProfile(runner));
    expect(runnerProfile(runner)).toBeGreaterThan(runnerProfile(passer));
    const score = (p: Player): number =>
      candidateScore(g, club, POLICY.steady, p, ageOn(p.birth, g.today), 1_000_000, 10_000_000, 10_000, 100_000, {
        know: 100, best: 0, shortage: true, fit: styleFit(club, p),
      });

    Object.assign(club.tactic, { passing: 1, tempo: 1, counter: 0 });
    expect(styleFit(club, passer)).toBeGreaterThan(0);
    expect(styleFit(club, runner)).toBeLessThan(0);
    expect(score(passer)).toBeGreaterThan(score(runner));

    Object.assign(club.tactic, { passing: 3, tempo: 3, counter: 1 });
    expect(styleFit(club, runner)).toBeGreaterThan(0);
    expect(score(runner)).toBeGreaterThan(score(passer));

    Object.assign(club.tactic, { passing: 2, tempo: 2, counter: 0 });
    expect(styleFit(club, passer)).toBe(0);
    expect(score(passer)).toBe(score(runner));
  });

  it('uygunluk yeteneğin yerini tutmaz: en çok birkaç CA puanı; belirgin iyi oyuncu profili uymasa da öndedir', () => {
    const g = newGame('oyun');
    const club = g.clubs[2]!;
    Object.assign(club.tactic, { passing: 1, tempo: 1, counter: 0 });
    const { passer, runner } = pair(g);
    expect(Math.abs(styleFit(club, passer))).toBeLessThanOrEqual(PO.styleCap);
    expect(Math.abs(styleFit(club, runner))).toBeLessThanOrEqual(PO.styleCap);
    runner.ca = passer.ca + 2 * PO.styleCap + 2;
    const score = (p: Player): number =>
      candidateScore(g, club, POLICY.steady, p, ageOn(p.birth, g.today), 1_000_000, 10_000_000, 10_000, 100_000, {
        know: 100, best: 0, shortage: true, fit: styleFit(club, p),
      });
    expect(score(runner)).toBeGreaterThan(score(passer));
    // Profilin aranmadığı mevkide (stoper) uygunluk 0.
    const back = g.players.find((p) => groupOf(p) === 1)!;
    expect(styleFit(club, back)).toBe(0);
  });
});

describe('normal oyun akışı: dört sezonda YZ alımları', () => {
  // Ölçüm (altı ülkeli dünya, dört sezon): uygunluk kapalıyken (styleFit = 0) kontracı kulüplerin aldığı orta saha /
  // kanat / forvetlerin koşucu profili öbür kulüplerinkinden farksızdır; tek dünyanın farkı tohuma göre oynar (V3
  // kadrolarıyla 'oyun-akis' −0,71, -1 +1,20, -2 −0,40, -3 +0,12). Açıkken fark aynı dünyalarda hep yükselir (0,29 / 1,47
  // / 0,29 / 0,73; sekiz tohumda 0,22..2,04, ortalama 0,85): etki dünyanın kendi gürültüsünden küçük olduğundan sınama
  // aynı tohumu uygunluk açık ve kapalı oynatıp farkın farkını ölçer (eşli farklar +1,00 / +0,27 / +0,69 / +0,61).
  // Topa sahip olan kulüplerin merkez orta saha alımı bu sürede çok azdır: akıştan ölçülemez, yukarıda aday sırasında doğrulanır.
  const runnerGap = (): { gap: number; counter: number; rest: number; styles: number } => {
    seen.length = 0;
    const g = newWorldGame('oyun-akis', 0, [0, 1, 2, 3, 4, 5]);
    playUntilSeason(g, g.season + 4);
    const front = seen.filter((s) => s.group >= 3);
    const counter = front.filter((s) => s.style === STYLE.counter);
    const rest = front.filter((s) => s.style !== STYLE.counter);
    const gap = mean(counter.map((s) => s.runner)) - mean(rest.map((s) => s.runner));
    return { gap, counter: counter.length, rest: rest.length, styles: new Set(seen.map((s) => s.style)).size };
  };

  it('kontracı kulüplerin aldığı orta saha ve hücum oyuncuları, uygunluk kapalı aynı dünyaya göre belirgin daha koşucudur', () => {
    const on = runnerGap();
    expect(on.counter).toBeGreaterThan(100);
    expect(on.rest).toBeGreaterThan(100);
    expect(on.gap).toBeGreaterThan(0);
    // Üç anlayıştan da alım yapan kulüp vardır.
    expect(on.styles).toBe(3);
    const policy = PO as { styleFit: number };
    const saved = policy.styleFit;
    policy.styleFit = 0;
    let off: ReturnType<typeof runnerGap>;
    try {
      off = runnerGap();
    } finally {
      policy.styleFit = saved;
    }
    expect(on.gap - off.gap).toBeGreaterThan(0.5);
  }, 480_000);
});
