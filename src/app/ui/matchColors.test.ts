import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../engine/datapack/defaultPack';
import { colorGap, contrast, lift, matchColors } from './matchColors';

const club = (a: string, b: string) => ({ colors: [a, b] as [string, string] });

describe('maç renkleri', () => {
  it('okunur ve ayrı renkler aynen kalır', () => {
    expect(matchColors([club('#e30613', '#ffffff'), club('#1e90ff', '#000000')])).toEqual(['#e30613', '#1e90ff']);
  });

  it('zeminde kaybolan koyu renk yerine ikinci renk gelir', () => {
    expect(matchColors([club('#0a1e4a', '#ffed00'), club('#000000', '#ffffff')])).toEqual(['#ffed00', '#ffffff']);
  });

  it('iki takımın rengi yakınsa biri öbür rengini, o da olmazsa açılmış ya da tarafsız rengi alır', () => {
    expect(matchColors([club('#e30613', '#ffffff'), club('#d00010', '#ffffff')])).toEqual(['#e30613', '#ffffff']);
    // Mor–sarı ile sarı–lacivert: sarı, birinci rengi sarı olanda kalır; öbürünün moru açılır.
    const [purple, yellow] = matchColors([club('#4b1d7a', '#ffd200'), club('#ffed00', '#0a1e4a')]);
    expect(yellow).toBe('#ffed00');
    expect(purple).toBe(lift('#4b1d7a'));
  });

  it('paketteki her kulüp çiftinde iki renk zeminden ve birbirinden ayrılır', () => {
    const clubs = DEFAULT_PACK.nations.flatMap((n) => n.leagues.flatMap((l) => l.teams ?? []));
    let worst = 999;
    let dim = 99;
    for (const a of clubs) {
      for (const b of clubs) {
        const [home, away] = matchColors([a, b]);
        worst = Math.min(worst, colorGap(home, away));
        dim = Math.min(dim, contrast(home, '#1e293a'), contrast(away, '#1e293a'));
      }
    }
    expect(clubs.length).toBeGreaterThan(100);
    expect(worst).toBeGreaterThanOrEqual(90);
    expect(dim).toBeGreaterThanOrEqual(2.2);
  });
});
