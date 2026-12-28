/**
 * Kapanma ve açılma bedeli (`match.closing`): bedel takımın O AN oynadığı duruştan, dizilişin dengeli duruşuna göre hesaplanır ve göreli
 * güçle ölçeklenir. Dengeli duruşta 0'dır. Duruşa ne zaman geçildiği fark etmez: maça öyle çıkmak ile ilk düdükte öyle istemek aynı maçtır
 * (Paket 6 öncesinde maç içinde geri çekilen takım, aynı duruşla başlayandan 2,5 kat ağır bedel öderdi).
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { setupMatch } from '../sim/matchday';
import { newGame } from '../testkit';
import type { Tactic } from '../model/state';
import { DIAL_KEYS } from '../tactics/plans';
import { applyMatchTactic, playToEnd } from './engine';
import type { MatchState } from './types';

const g = newGame('kapanma-bedeli');
const league = g.fixtures.filter((f) => f.comp === g.clubs[0]!.comp);

/** Maç özeti: olay akışı ve istatistikler (aynı akış = aynı özet). */
function digest(ms: MatchState): string {
  return JSON.stringify([ms.events.map((e) => [e.m, e.s, e.t, e.x]), ms.teams.map((t) => t.stats)]);
}

type Closing = { -readonly [K in keyof typeof BALANCE.match.closing]: (typeof BALANCE.match.closing)[K] extends number ? number : readonly number[] };
const CL = BALANCE.match.closing as unknown as Closing;

function playWith(fixture: number, values: Partial<Closing>, hold: boolean, deep = false): string {
  const saved = { ...CL };
  Object.assign(CL, values);
  try {
    // Duruşu değiştiren her yol kapalı (maç içi YZ kararı yok): dengeli duruşta (zihniyet 3, tempo 2, pres 2, hat 2) kurulan takım derinlik 0'da kalır.
    const ms = setupMatch(g, league[fixture]!, true, hold ? [false, false] : [false, true]);
    if (hold) {
      for (const t of ms.teams) {
        t.base[0] = 0;
        t.base[1] = 3;
        t.base[2] = 2; // yavaş tempo (tempoDepth) ve az pres (pressDepth) de bedel öder; dengeli duruşta ikisi de 0 olmalı
        t.base[4] = 2;
        t.base[5] = 2;
        t.tactic.tempo = 2;
        t.tactic.pressing = 2;
        t.tactic.defLine = 2;
        t.baseMentality = 3;
        t.tactic.mentality = 3;
      }
      if (deep) {
        // Baştan kapanan ev sahibi: duruş (zihniyet 2, hat 1) maça kurulduğu hâliyle derindir, sonradan eklenen derinlik yoktur.
        const h = ms.teams[0]!;
        h.base[1] = 2;
        h.base[5] = 1;
        h.tactic.defLine = 1;
        h.baseMentality = 2;
        h.tactic.mentality = 2;
      }
    }
    playToEnd(ms);
    return digest(ms);
  } finally {
    Object.assign(CL, saved);
  }
}

const ZERO = { lineDepth: 0, mentDepth: [0, 0], tempoDepth: 0, pressDepth: 0, cede: 0, stretch: 0, stretchBreak: 0, overreach: 0 };

describe('kapanma bedeli', () => {
  // setupMatch ilk çağrıda oyun durumuna yerleşim yazar (ilk koşu ile sonrakiler farklı çıkar); önce ısıtılır.
  it('dengeli planda başlayan ve plan değiştirmeyen takımda bedel anahtarları 0 iken ve varsayılanken aynı maç özeti çıkar', () => {
    for (let f = 0; f < 12; f++) {
      playWith(f, {}, true); // ısınma
      expect(playWith(f, {}, true), `maç ${f}`).toBe(playWith(f, ZERO, true));
    }
  }, 120000);

  it('bedel anahtarları gerçekten etki eder: kapanan hoca varken (dengeli, plan değişimine açık) özet en az bir maçta ayrışır', () => {
    let differs = 0;
    for (let f = 0; f < 40; f++) playWith(f, {}, false); // ısınma
    for (let f = 0; f < 40; f++) if (playWith(f, {}, false) !== playWith(f, ZERO, false)) differs++;
    expect(differs).toBeGreaterThan(0);
  }, 240000);

  it('baştan kapanan takımın duruşu da bedel öder: özet en az bir maçta ayrışır', () => {
    let differs = 0;
    for (let f = 0; f < 12; f++) playWith(f, {}, true, true); // ısınma
    for (let f = 0; f < 12; f++) if (playWith(f, {}, true, true) !== playWith(f, ZERO, true, true)) differs++;
    expect(differs).toBeGreaterThan(8);
  }, 120000);

  it('duruşa ne zaman geçildiği fark etmez: maça öyle çıkan ile ilk düdükten önce öyle isteyen takım aynı maçı oynar', () => {
    const play = (f: number, dials: Partial<Tactic>, inMatch: boolean): string => {
      const ms = setupMatch(g, league[f]!, false, [false, false]);
      const team = ms.teams[0]!;
      const next: Tactic = { ...team.tactic, ...dials };
      if (inMatch) expect(applyMatchTactic(ms, 0, next)).toBe(true);
      else {
        team.tactic = next;
        team.baseMentality = next.mentality;
        team.base = [next.plan, ...DIAL_KEYS.map((k) => (next as unknown as Record<string, number>)[k]!), next.formation, next.variant];
      }
      playToEnd(ms);
      return JSON.stringify([ms.score, ms.teams.map((t) => t.stats)]);
    };
    const dials: Partial<Tactic>[] = [{ defLine: 1 }, { mentality: 2 }, { mentality: 5 }, { tempo: 1 }, { defLine: 1, counter: 1, outlet: 1 }];
    for (let f = 0; f < 6; f++) {
      play(f, {}, false); // ısınma
      for (const d of dials) expect(play(f, d, true), `maç ${f} ${JSON.stringify(d)}`).toBe(play(f, d, false));
    }
  }, 120000);
});
