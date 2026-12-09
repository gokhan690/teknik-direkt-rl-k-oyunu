import { describe, expect, it } from 'vitest';
import { newGame } from '../testkit';
import { stateProblems } from './integrity';

describe('durum bütünlüğü', () => {
  it('yeni oyun tutarlıdır', () => {
    expect(stateProblems(newGame())).toEqual([]);
  });

  it('kopuk başvuruları yakalar', () => {
    const g = newGame();
    g.clubs[3]!.squad.push(g.clubs[4]!.squad[0]!);
    expect(stateProblems(g).length).toBeGreaterThan(0);

    const h = newGame();
    h.players[10]!.clubId = null;
    expect(stateProblems(h).join()).toContain('sözleşme');

    const k = newGame();
    k.fixtures[5]!.id = 99;
    expect(stateProblems(k).join()).toContain('fikstür');

    const m = newGame();
    m.user.clubId = 999;
    expect(stateProblems(m)).toContain('kullanıcı kulübü');
  });

  it('sorun sayısını sınırlar', () => {
    const g = newGame();
    for (const p of g.players) p.clubId = 0;
    expect(stateProblems(g, 5)).toHaveLength(5);
  });
});
