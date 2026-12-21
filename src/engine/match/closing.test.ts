/**
 * Kapanma bedeli (`match.closing`): DENGE-2'de maça başlanan duruşa GÖRE sonradan eklenen derinlik bedel öder; DENGE-3'te
 * duruşun kendisi de (maça savunma / kontra gibi derin kurulan takım) göreli güçle ölçeklenen `abs` payıyla bedel öder.
 * Dengeli planda başlayan ve duruşunu değiştirmeyen takımda (derinlik 0) yeni bedelin hiçbir etkisi yoktur.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { setupMatch } from '../sim/matchday';
import { newGame } from '../testkit';
import { playToEnd } from './engine';
import type { MatchState } from './types';

const g = newGame('kapanma-bedeli');
const league = g.fixtures.filter((f) => f.comp === g.clubs[0]!.comp);

/** Maç özeti: olay akışı ve istatistikler (aynı akış = aynı özet). */
function digest(ms: MatchState): string {
  return JSON.stringify([ms.events.map((e) => [e.m, e.s, e.t, e.x]), ms.teams.map((t) => t.stats)]);
}

type Closing = { -readonly [K in keyof typeof BALANCE.match.closing]: number };
const CL = BALANCE.match.closing as unknown as Closing;

function playWith(fixture: number, values: Partial<Closing>, hold: boolean, deep = false): string {
  const saved = { ...CL };
  Object.assign(CL, values);
  try {
    // Duruşu değiştiren her yol kapalı (maç içi YZ kararı yok): dengeli duruşta (zihniyet 3, hat 2) kurulan takım derinlik 0'da kalır.
    const ms = setupMatch(g, league[fixture]!, true, hold ? [false, false] : [false, true]);
    if (hold) {
      for (const t of ms.teams) {
        t.base[0] = 0;
        t.base[1] = 3;
        t.base[2] = 2; // dengeli tempo: yavaş tempo da (tempoDepth) baştan verilen bir plan bedelidir, dengeli duruşta 0 olmalı
        t.base[5] = 2;
        t.tactic.tempo = 2;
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

const ZERO = { mentDepth: 0, abs: 0, relScale: 30, relMin: 0, relMax: 1.12, shift: 0, cede: 0, crossLure: 0, shotLure: 0, stretch: 0, stretchBreak: 0, planCede: 0, planStretch: 0, planBreak: 0, planOverreach: 0, tempoDepth: 0 };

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

  it('baştan kapanan takımın duruşu da bedel öder (abs): özet en az bir maçta ayrışır', () => {
    let differs = 0;
    for (let f = 0; f < 12; f++) playWith(f, {}, true, true); // ısınma
    for (let f = 0; f < 12; f++) if (playWith(f, {}, true, true) !== playWith(f, ZERO, true, true)) differs++;
    expect(differs).toBeGreaterThan(8);
  }, 120000);
});
