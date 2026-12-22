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
import { applyStyle } from '../career/managers';
import { buyProbe, candidateScore, squadNeed, type BuyDecision } from './ai';
import { formationSlots, groupTargets, passerProfile, PHIL, PHIL_COUNT, philosophies, philosophyProfile, runnerProfile, STYLE, styleFit, styleOf } from './fit';
import type * as Market from './market';
import { POLICY } from './policy';

const PO = BALANCE.transfer.policy;

/** Ölçülen sayıları test çıktısına yazar (motor tiplerinde `console` yok). */
declare const console: { log: (...args: unknown[]) => void };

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

  it('beş oyun anlayışı taktik alanlarından okunur ve birlikte bulunabilir (V4.1 / T3)', () => {
    const g = newGame('oyun-bes');
    const club = g.clubs[2]!;
    const set = (t: Record<string, number>) => {
      Object.assign(club.tactic, { passing: 2, tempo: 2, counter: 0, pressing: 2, width: 2, focus: 0 }, t);
      return philosophies(club);
    };
    expect(set({})).toEqual([0, 0, 0, 0, 0]);
    expect(set({ passing: 1, tempo: 1 })[PHIL.possession]).toBe(1);
    expect(set({ counter: 1 })[PHIL.counter]).toBe(1);
    expect(set({ pressing: 3 })[PHIL.press]).toBe(1);
    expect(set({ width: 3 })[PHIL.wings]).toBe(1);
    expect(set({ focus: 1 })[PHIL.wings]).toBe(1);
    expect(set({ passing: 3 })[PHIL.direct]).toBe(1);
    expect(set({ counter: 1, pressing: 3, passing: 3 })).toEqual([0, 1, 1, 0, 1]);
    // Dünyadaki kulüplerde beşi de görülür.
    const seen = new Array<number>(PHIL_COUNT).fill(0);
    for (const c of g.clubs) philosophies(c).forEach((v, i) => { seen[i] = seen[i]! + v; });
    for (const n of seen) expect(n).toBeGreaterThan(0);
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

    // Topa sahip olma (kısa pas, yavaş tempo); baskı, genişlik ve hücum yönü nötr.
    Object.assign(club.tactic, { passing: 1, tempo: 1, counter: 0, pressing: 2, width: 2, focus: 0 });
    expect(styleFit(club, passer)).toBeGreaterThan(styleFit(club, runner));
    expect(score(passer)).toBeGreaterThan(score(runner));

    // Kontra: merkez orta sahada koşucu aranır (direkt oyun orta sahada ayrıca bir şey aramaz).
    Object.assign(club.tactic, { passing: 3, tempo: 3, counter: 1, pressing: 2, width: 2, focus: 0 });
    expect(styleFit(club, runner)).toBeGreaterThan(styleFit(club, passer));
    expect(score(runner)).toBeGreaterThan(score(passer));

    // Hiçbir anlayışı olmayan takım (olağan pas ve tempo, kontra yok, orta baskı ve genişlik, dengeli hücum yönü) ayırmaz.
    Object.assign(club.tactic, { passing: 2, tempo: 2, counter: 0, pressing: 2, width: 2, focus: 0 });
    expect(philosophies(club)).toEqual([0, 0, 0, 0, 0]);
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
    // Profilin aranmadığı mevkide (kaleci) uygunluk 0.
    const keeper = g.players.find((p) => groupOf(p) === 0)!;
    expect(styleFit(club, keeper)).toBe(0);
  });
});

describe('normal oyun akışı: dört sezonda YZ alımları', () => {
  // Ölçüm (altı ülkeli dünya, dört sezon): uygunluk kapalıyken (styleFit = 0) kontracı kulüplerin aldığı orta saha /
  // kanat / forvetlerin koşucu profili öbür kulüplerinkinden farksızdır; tek dünyanın farkı tohuma göre oynar (V3
  // kadrolarıyla 'oyun-akis' −0,71, -1 +1,20, -2 −0,40, -3 +0,12). Açıkken fark aynı dünyalarda hep yükselir (0,29 / 1,47
  // / 0,29 / 0,73; sekiz tohumda 0,22..2,04, ortalama 0,85): etki dünyanın kendi gürültüsünden küçük olduğundan sınama
  // aynı tohumu uygunluk açık ve kapalı oynatıp farkın farkını ölçer (eşli farklar +1,00 / +0,27 / +0,69 / +0,61).
  // Topa sahip olan kulüplerin merkez orta saha alımı bu sürede çok azdır: akıştan ölçülemez, yukarıda aday sırasında doğrulanır.
  // V4.1 / T2: tek tohumun eşli farkı tohuma göre oynadığından iddia birkaç sabit tohumda havuzlanır ('oyun-akis' özgün
  // tohumdur, ikisi eklendi); fark, havuzlanmış alımların ortalama farkı ve standart hatasından bir güven aralığıyla ölçülür.
  const SEEDS = ['oyun-akis', 'oyun-akis-t2a', 'oyun-akis-t2b'] as const;
  interface Run { counter: number[]; rest: number[]; styles: number }
  const runOnce = (seed: string): Run => {
    seen.length = 0;
    const g = newWorldGame(seed, 0, [0, 1, 2, 3, 4, 5]);
    playUntilSeason(g, g.season + 4);
    const front = seen.filter((s) => s.group >= 3);
    return {
      counter: front.filter((s) => s.style === STYLE.counter).map((s) => s.runner),
      rest: front.filter((s) => s.style !== STYLE.counter).map((s) => s.runner),
      styles: new Set(seen.map((s) => s.style)).size,
    };
  };
  const variance = (list: readonly number[]): number => {
    const m = mean(list);
    return list.reduce((s, x) => s + (x - m) * (x - m), 0) / Math.max(1, list.length - 1);
  };
  /** Kontracı − öbürleri koşucu profili farkı ve standart hatası. */
  const gapOf = (counter: readonly number[], rest: readonly number[]): { gap: number; se: number } => ({
    gap: mean(counter) - mean(rest),
    se: Math.sqrt(variance(counter) / Math.max(1, counter.length) + variance(rest) / Math.max(1, rest.length)),
  });

  it('kontracı kulüplerin aldığı orta saha ve hücum oyuncuları, uygunluk kapalı aynı dünyaya göre belirgin daha koşucudur', () => {
    const policy = PO as { styleFit: number };
    const saved = policy.styleFit;
    const on: Run[] = [];
    const off: Run[] = [];
    for (const seed of SEEDS) {
      on.push(runOnce(seed));
      policy.styleFit = 0;
      try {
        off.push(runOnce(seed));
      } finally {
        policy.styleFit = saved;
      }
    }
    const pool = (runs: Run[]) => gapOf(runs.flatMap((r) => r.counter), runs.flatMap((r) => r.rest));
    const pOn = pool(on);
    const pOff = pool(off);
    const diff = pOn.gap - pOff.gap;
    const se = Math.sqrt(pOn.se * pOn.se + pOff.se * pOff.se);
    const paired = SEEDS.map((_, i) => gapOf(on[i]!.counter, on[i]!.rest).gap - gapOf(off[i]!.counter, off[i]!.rest).gap);
    console.log(`[T2 koşucu] tohum başına eşli fark=${paired.map((x) => x.toFixed(2)).join(' / ')} | havuz açık=${pOn.gap.toFixed(2)}±${pOn.se.toFixed(2)} `
      + `kapalı=${pOff.gap.toFixed(2)}±${pOff.se.toFixed(2)} fark=${diff.toFixed(2)} (%95 alt sınır ${(diff - 1.96 * se).toFixed(2)}) `
      + `| alım açık=${on.map((r) => `${r.counter.length}/${r.rest.length}`).join(',')}`);
    for (const r of on) {
      expect(r.counter.length).toBeGreaterThan(100);
      expect(r.rest.length).toBeGreaterThan(100);
      // Üç anlayıştan da alım yapan kulüp vardır.
      expect(r.styles).toBe(3);
    }
    expect(pOn.gap).toBeGreaterThan(0);
    // Havuzlanmış iddia: uygunluk açıkken fark kapalıya göre belirgin (0,5'ten büyük ve %95 güven aralığı sıfırın üstünde).
    expect(diff).toBeGreaterThan(0.5);
    expect(diff - 1.96 * se).toBeGreaterThan(0);
  }, 1_800_000);
});

/**
 * V4.1 / T3 — karar düzeyi. Aday sırası (`aiBuy`) her kararda hem uygunlukla hem uygunluk olmadan (puan − uygunluk payı)
 * okunur; aynı kısa listede iki seçim karşılaştırılır. Bu, dünyanın kendi gürültüsünü (kimin alım yaptığı, kimin satıldığı)
 * dışarıda bırakan eşli bir ölçüdür: her karar kendi karşı olgusuyla eşlenir, yüzlerce karar havuzlanır.
 */
describe('karar düzeyi: hocanın oyun anlayışı alım seçimini çevirir (V4.1 / T3)', () => {
  const SEEDS = ['oyun-akis', 'oyun-akis-t2a', 'oyun-akis-t2b'] as const;
  const GROUPS = [0, 1, 2, 3, 4, 5];
  const FAMILY = ['topa sahip (pas)', 'kontra (koşucu)', 'önde baskı', 'kanat (orta, dripling)', 'direkt (kafa, güç)'];

  interface Row {
    /** Kararın mevki grubu ve kulübün o andaki anlayışları. */
    group: number;
    phil: number[];
    /** Seçilen − uygunluksuz seçilen: her anlayışın profili (özellik puanı) ve CA. */
    dProf: number[];
    dCa: number;
    flipped: boolean;
    /** 0 hoca değişiminden önce, 1 sonra; hoca değişiminde kazanılan / bırakılan anlayışlar (değişmeyen kulüpte boş). */
    phase: 0 | 1;
    gained: number[];
    lost: number[];
    /** Aynı kısa listenin bütün adaylarında pas ve hava profilinin birlikte değişimi (merkezlenmiş): Σ pas², Σ hava², Σ pas·hava. */
    spread: [number, number, number];
  }
  const rows: Row[] = [];
  let ran = false;

  /** Eşli sonuç: ortalama ve %95 güven aralığı (normal yaklaşım; yüzlerce karar). */
  const interval = (xs: readonly number[]): { n: number; mean: number; lo: number; hi: number } => {
    const n = xs.length;
    const m = mean(xs);
    const half = n > 1 ? (1.96 * Math.sqrt(xs.reduce((s, x) => s + (x - m) * (x - m), 0) / (n - 1))) / Math.sqrt(n) : Infinity;
    return { n, mean: m, lo: m - half, hi: m + half };
  };

  function collect(): void {
    if (ran) return;
    ran = true;
    for (const seed of SEEDS) {
      const g = newWorldGame(seed, 0, [0, 1, 2, 3, 4, 5]);
      let phase: 0 | 1 = 0;
      const changed = new Map<number, { gained: number[]; lost: number[] }>();
      buyProbe.on = (d: BuyDecision) => {
        const club = g.clubs[d.club]!;
        let off = 0;
        let offBest = -Infinity;
        d.cands.forEach((c, i) => {
          if (c.score - c.fit > offBest) {
            offBest = c.score - c.fit;
            off = i;
          }
        });
        const a = d.cands[d.chosen]!.player;
        const b = d.cands[off]!.player;
        const dProf: number[] = [];
        for (let k = 0; k < PHIL_COUNT; k++) dProf.push(philosophyProfile(a, k) - philosophyProfile(b, k));
        const pass = d.cands.map((c) => philosophyProfile(c.player, PHIL.possession));
        const air = d.cands.map((c) => philosophyProfile(c.player, PHIL.direct));
        const mp = mean(pass);
        const ma = mean(air);
        const spread: [number, number, number] = [0, 0, 0];
        for (let i = 0; i < pass.length; i++) {
          spread[0] += (pass[i]! - mp) * (pass[i]! - mp);
          spread[1] += (air[i]! - ma) * (air[i]! - ma);
          spread[2] += (pass[i]! - mp) * (air[i]! - ma);
        }
        const ch = changed.get(club.id);
        rows.push({ group: d.group, phil: philosophies(club), dProf, dCa: a.ca - b.ca, flipped: a.id !== b.id, phase, gained: ch?.gained ?? [], lost: ch?.lost ?? [], spread });
      };
      try {
        playUntilSeason(g, g.season + 1);
        // Hoca değişimi (sezon ortası kaydı: hocaların oyun anlayışı döner: pas, tempo ve baskı bir basamak kayar; kulüp
        // taktiği hocanın tercihinden yeniden yazılır, `applyStyle`).
        for (const club of g.clubs) {
          if (club.id === g.user.clubId || club.manager === null) continue;
          const m = g.managers.find((x) => x.id === club.manager)!;
          const before = philosophies(club);
          m.passing = (m.passing % 3) + 1;
          m.tempo = (m.tempo % 3) + 1;
          m.pressing = (m.pressing % 3) + 1;
          applyStyle(g, club, m, false);
          const after = philosophies(club);
          const gained: number[] = [];
          const lost: number[] = [];
          for (let k = 0; k < PHIL_COUNT; k++) {
            if (after[k] === 1 && before[k] === 0) gained.push(k);
            if (after[k] === 0 && before[k] === 1) lost.push(k);
          }
          changed.set(club.id, { gained, lost });
        }
        phase = 1;
        playUntilSeason(g, g.season + 1);
      } finally {
        buyProbe.on = null;
      }
    }
  }

  const relevant = (r: Row, k: number): boolean => r.phil[k] === 1 && PO.fitGroupW[k]![r.group]! > 0;

  it('her anlayış için: kulübün aradığı profil, uygunluksuz seçime göre seçilen adayda belirgin yüksektir (%95 aralık sıfırın üstünde)', () => {
    collect();
    const lines: string[] = [];
    for (let k = 0; k < PHIL_COUNT; k++) {
      const r = interval(rows.filter((x) => relevant(x, k)).map((x) => x.dProf[k]!));
      lines.push(`${FAMILY[k]}: ${r.n} karar, profil farkı ${r.mean.toFixed(2)} [${r.lo.toFixed(2)}; ${r.hi.toFixed(2)}]`);
      expect(r.n, FAMILY[k]).toBeGreaterThan(150);
      expect(r.lo, `${FAMILY[k]} alt sınır`).toBeGreaterThan(0);
    }
    console.log(`[T3 karar düzeyi] ${rows.length} karar\n${lines.join('\n')}`);
  }, 1_800_000);

  it('uygunluk seçimi gerçekten çevirir ama yeteneği feda etmez: çevrilen karar payı anlamlı, seçilen adayın CA farkı küçüktür', () => {
    collect();
    const withPhil = rows.filter((r) => r.phil.some((v, k) => v === 1 && PO.fitGroupW[k]![r.group]! > 0));
    const share = withPhil.filter((r) => r.flipped).length / withPhil.length;
    const ca = interval(withPhil.map((r) => r.dCa));
    console.log(`[T3 karar düzeyi] anlayışı olan ve profil arayan kararlarda çevrilen pay ${(100 * share).toFixed(1)} %, CA farkı ${ca.mean.toFixed(2)} [${ca.lo.toFixed(2)}; ${ca.hi.toFixed(2)}] (n=${ca.n})`);
    expect(share).toBeGreaterThan(0.05);
    // Uygunluk birkaç CA puanlık bir tartıdır: seçilen aday ortalama bir CA puanından fazla zayıf değildir.
    expect(ca.hi).toBeGreaterThan(-1);
    expect(ca.mean).toBeGreaterThan(-1);
  }, 1_800_000);

  it('negatif kontrol: hiçbir anlayışı olmayan (ya da profil aramayan mevkideki) kararlar uygunlukla hiç çevrilmez', () => {
    collect();
    const none = rows.filter((r) => !r.phil.some((v, k) => v === 1 && PO.fitGroupW[k]![r.group]! > 0));
    expect(none.length).toBeGreaterThan(100);
    expect(none.filter((r) => r.flipped)).toHaveLength(0);
  }, 1_800_000);

  it('negatif kontrol: mevkide yalnız tek anlayışı etkin kulüp, aradığı profille ilgisiz bir ailede adayı aranan kadar kaydırmaz', () => {
    collect();
    // Aranan profille ortak özelliği olmayan aile (topa sahip: pas, ilk dokunuş, soğukkanlılık… ↔ direkt: kafa, güç, sıçrama).
    // Pas yeteneği ile hava gücü oyuncularda doğal olarak ters yönde değişir: iyi pasör çoğu zaman daha az havalıdır. Bu yüzden pas
    // arayan kulübün adayı hava gücünde kendiliğinden biraz geride çıkar. Sınanan, bu doğal payın ötesindeki kaymadır (kullanıcı onayı,
    // 22 Aralık): doğal pay, seçimden bağımsız olarak kısa listelerin bütün adaylarından mevki grubu başına eğimle ölçülür. Eşikler aynı:
    // kalan kayma aranan ailedekinin yarısından küçüktür ve üst sınırı aranan ailenin alt sınırının altındadır.
    const unrelated: [number, number][] = [[PHIL.possession, PHIL.direct], [PHIL.direct, PHIL.possession]];
    for (const [k, other] of unrelated) {
      // Kararın mevki grubunda yalnız `k` etkin olan kulüpler (öbür anlayışların bu mevkide ağırlığı sıfır ya da kulüpte yok).
      const only = rows.filter((r) => relevant(r, k) && r.phil.every((v, j) => j === k || v === 0 || PO.fitGroupW[j]![r.group]! === 0));
      const target = interval(only.map((r) => r.dProf[k]!));
      const own = k === PHIL.possession ? 0 : 1;
      const slope = GROUPS.map((group) => {
        const list = only.filter((r) => r.group === group);
        const total = list.reduce((sum, r) => sum + r.spread[own], 0);
        return total > 0 ? list.reduce((sum, r) => sum + r.spread[2], 0) / total : 0;
      });
      const raw = interval(only.map((r) => r.dProf[other]!));
      const control = interval(only.map((r) => r.dProf[other]! - slope[r.group]! * r.dProf[k]!));
      console.log(`[T3 negatif kontrol] ${FAMILY[k]} (mevkide yalnız bu anlayış, ${only.length} karar): aranan ${target.mean.toFixed(2)} [${target.lo.toFixed(2)}; ${target.hi.toFixed(2)}], ilgisiz ${FAMILY[other]} ${control.mean.toFixed(2)} [${control.lo.toFixed(2)}; ${control.hi.toFixed(2)}] (doğal pay çıkarılmadan ${raw.mean.toFixed(2)})`);
      expect(only.length).toBeGreaterThan(100);
      expect(target.lo).toBeGreaterThan(0);
      expect(Math.abs(control.mean)).toBeLessThan(target.mean / 2);
      expect(control.hi).toBeLessThan(target.lo);
    }
  }, 1_800_000);

  it('hoca değişimi: yeni anlayışı kazanan kulübün sonraki alımları o profile kayar; bıraktığı anlayışı aramaz', () => {
    collect();
    const lines: string[] = [];
    for (let k = 0; k < PHIL_COUNT; k++) {
      const won = rows.filter((r) => r.phase === 1 && r.gained.includes(k) && relevant(r, k)).map((r) => r.dProf[k]!);
      const lost = rows.filter((r) => r.phase === 1 && r.lost.includes(k) && PO.fitGroupW[k]![r.group]! > 0 && r.phil[k] === 0).map((r) => r.dProf[k]!);
      const a = interval(won);
      const b = interval(lost);
      lines.push(`${FAMILY[k]}: kazanan ${a.n} karar ${a.mean.toFixed(2)} [${a.lo.toFixed(2)}; ${a.hi.toFixed(2)}] | bırakan ${b.n} karar ${b.mean.toFixed(2)} [${b.lo.toFixed(2)}; ${b.hi.toFixed(2)}]`);
      if (a.n >= 40) expect(a.lo, `${FAMILY[k]} kazanan`).toBeGreaterThan(0);
      if (a.n >= 40 && b.n >= 40) expect(b.mean, `${FAMILY[k]} bırakan`).toBeLessThan(a.mean);
    }
    console.log(`[T3 hoca değişimi]\n${lines.join('\n')}`);
    // En az üç anlayışta kazanan kulüp gözlenir (sınama boşa çıkmaz).
    const observed = [0, 1, 2, 3, 4].filter((k) => rows.filter((r) => r.phase === 1 && r.gained.includes(k) && relevant(r, k)).length >= 40);
    expect(observed.length).toBeGreaterThanOrEqual(3);
  }, 1_800_000);
});
