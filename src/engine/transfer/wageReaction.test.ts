import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { H } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { newGame } from '../testkit';
import { squadOf } from '../world/lookup';
import { simpleTerms } from './offers';
import { cashDeal } from './deal';
import { executeTransfer } from './market';
import { applyWageReaction, reactionLevel, reactionScore, wageReactions } from './wageReaction';

const W = BALANCE.wage;

function setTraits(p: Player, value: 'hot' | 'calm'): void {
  const hi = value === 'hot' ? 20 : 2;
  const lo = value === 'hot' ? 2 : 20;
  p.hidden[H.moneyFocus] = hi;
  p.hidden[H.ambition] = hi;
  p.hidden[H.professionalism] = lo;
  p.hidden[H.harmony] = lo;
  p.hidden[H.temperament] = lo;
}

/** Kulüp: kaptan ve en yüksek ücretliler belirli, yeni gelen kadroya eklenmiş (sözleşmesi verilen ücretle). */
function setup(seed: string, newWage: number): { g: GameState; captain: Player; second: Player; newcomer: Player } {
  const g = newGame(seed, 0);
  const club = g.clubs[0]!;
  const squad = squadOf(g, club).filter((p) => p.contract && p.loan === null);
  for (const p of squad) p.contract!.wage = 5_000;
  const captain = squad[0]!;
  const second = squad[1]!;
  captain.contract!.wage = 20_000;
  second.contract!.wage = 18_000;
  club.tactic.captain = captain.id;
  const newcomer = g.players.find((p) => p.clubId === null)!;
  newcomer.clubId = club.id;
  club.squad.push(newcomer.id);
  newcomer.contract = { ...captain.contract!, wage: newWage, steps: [] };
  return { g, captain, second, newcomer };
}

describe('soyunma odası: kaptanın iki katı ücret', () => {
  it('eşiğin altında kimse tartmaz', () => {
    const { g, newcomer } = setup('tepki-1', 39_000);
    expect(wageReactions(g, g.clubs[0]!, newcomer)).toEqual([]);
  });

  it('her oyuncu aynı tepkiyi vermez: paracı ve hırslı kaptan sert, profesyonel ve uyumlu oyuncu sakin kalır', () => {
    const { g, captain, second, newcomer } = setup('tepki-2', 60_000);
    setTraits(captain, 'hot');
    setTraits(second, 'calm');
    const reactions = wageReactions(g, g.clubs[0]!, newcomer);
    const of = (p: Player) => reactions.find((r) => r.player === p.id)!;
    expect(of(captain).level).toBe(2);
    expect(of(second).level).toBe(0);
    // Kişilik değişince aynı oyuncunun tepkisi değişir.
    setTraits(captain, 'calm');
    expect(wageReactions(g, g.clubs[0]!, newcomer).find((r) => r.player === captain.id)!.level).toBe(0);
  });

  it('skor kişilikten, kaptanlıktan ve oranın büyüklüğünden doğar', () => {
    const { captain } = setup('tepki-3', 60_000);
    for (const k of [H.moneyFocus, H.ambition, H.professionalism, H.harmony, H.temperament]) captain.hidden[k] = 11;
    expect(reactionScore(captain, false, W.reactRatio)).toBeCloseTo(0, 6);
    expect(reactionScore(captain, true, W.reactRatio)).toBeCloseTo(W.reactCaptain, 6);
    expect(reactionScore(captain, false, W.reactRatio + 2)).toBeGreaterThan(reactionScore(captain, false, W.reactRatio));
    expect(reactionLevel(W.reactAt[1]!)).toBe(2);
    expect(reactionLevel(W.reactAt[0]!)).toBe(1);
    expect(reactionLevel(W.reactAt[0]! - 0.01)).toBe(0);
  });

  it('tepki morali düşürür ve kullanıcının kulübünde gelen kutusuna yazılır; belirlenimcidir', () => {
    const a = setup('tepki-4', 60_000);
    const b = setup('tepki-4', 60_000);
    setTraits(a.captain, 'hot');
    setTraits(b.captain, 'hot');
    const morale = a.captain.morale;
    const na = applyWageReaction(a.g, a.g.clubs[0]!, a.newcomer);
    const nb = applyWageReaction(b.g, b.g.clubs[0]!, b.newcomer);
    expect(na).toBeGreaterThan(0);
    expect(nb).toBe(na);
    expect(b.second.morale).toBe(a.second.morale);
    expect(a.captain.morale).toBe(Math.max(0, morale + W.reactMorale[1]!));
    expect(a.g.inbox.some((i) => i.key === 'inbox.wageReactionStrong' && String(i.params.names).includes(a.captain.last))).toBe(true);
  });

  it('transferde kendiliğinden işler (executeTransfer)', () => {
    const g = newGame('tepki-5', 0);
    const club = g.clubs[0]!;
    const squad = squadOf(g, club).filter((p) => p.contract && p.loan === null);
    for (const p of squad) {
      p.contract!.wage = 5_000;
      setTraits(p, 'hot');
    }
    club.tactic.captain = squad[0]!.id;
    const target = g.players.find((p) => p.clubId === null)!;
    executeTransfer(g, target, club, cashDeal(0), simpleTerms(50_000, 3, 0));
    expect(g.inbox.some((i) => i.key === 'inbox.wageReactionStrong' || i.key === 'inbox.wageReaction')).toBe(true);
    expect(squad[0]!.morale).toBeLessThan(100);
  });
});
