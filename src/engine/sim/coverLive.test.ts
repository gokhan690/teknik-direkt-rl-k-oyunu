import { describe, expect, it } from 'vitest';
import { P } from '../model/attrs';
import { sendOff, stepMatch } from '../match/engine';
import { newGame, playToFirstMatch } from '../testkit';
import { matchView } from '../views/matchView';
import { startUserMatch, userMatchCover, userSide } from './userMatch';

describe('canlı maç: eksik kalınca "yardımcıya bırak"', () => {
  it('bekleyen boşluk yardımcıya bırakılınca hemen kapanır; seçim beklemez', () => {
    const g = newGame('bosluk-yardimci');
    playToFirstMatch(g);
    const ms = startUserMatch(g);
    const side = userSide(g, g.fixtures[ms.fixture]!);
    stepMatch(ms, 600);
    const team = ms.teams[side]!;
    // Savunmadan biri atılır: boşluk kapatılmayı bekler (kullanıcı canlı oynuyor, yardımcı kendiliğinden dokunmaz).
    const back = team.tactic.slots.findIndex((s, i) => i > 0 && s.pos === P.DC && team.xi[i]! >= 0);
    sendOff(ms, side, back, false);
    expect(matchView(g)!.cover).toMatchObject({ men: 10, pending: true });
    stepMatch(ms, 660);
    expect(matchView(g)!.cover.pending).toBe(true);
    userMatchCover(g, 0);
    const view = matchView(g)!;
    expect(view.cover).toMatchObject({ men: 10, mode: 0, pending: false });
    // Boşalan stoper yeri doldu (öne çekilen ya da kulübeden gelen biri).
    expect(team.xi[back]).toBeGreaterThanOrEqual(0);
  });
});
