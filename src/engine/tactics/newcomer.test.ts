import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import type { GameState, Player } from '../model/state';
import { newGame } from '../testkit';
import { cashDeal } from '../transfer/deal';
import { standardTerms } from '../transfer/contract';
import { executeTransfer, startLoan } from '../transfer/market';
import { homeView } from '../views/home';
import { strongestLeftOut } from '../views/leftOut';
import { benchFor, squadOf } from '../world/lookup';

const user = (g: GameState) => g.clubs[g.user.clubId]!;

/** Kullanıcının kulübesinde boş yer açar. */
function open(g: GameState, empty: number): void {
  const club = user(g);
  club.tactic.bench.length = Math.min(club.tactic.bench.length, benchFor(g, club) - empty);
}

/** Başka kulüpten, kulübe girebilecek (müsait) saha oyuncusu. */
function outsider(g: GameState, skip = 0): Player {
  return g.clubs.filter((c) => c.id !== g.user.clubId).flatMap((c) => squadOf(g, c)).filter((p) => p.injury === null && p.loan === null)
    .sort((a, b) => b.ca - a.ca || a.id - b.id)[skip]!;
}

const sign = (g: GameState, p: Player) => executeTransfer(g, p, user(g), cashDeal(0), standardTerms(g, p, user(g), 3));

describe('yeni gelen oyuncu ve maç kadrosu', () => {
  it('bonservisle, kirayla ve serbest gelen oyuncu boş yedek yerine girer; ilk 11 değişmez', () => {
    const g = newGame('yeni-gelen');
    open(g, 3);
    const xi = JSON.stringify(user(g).tactic.slots);
    const before = [...user(g).tactic.bench];
    const bought = outsider(g);
    sign(g, bought);
    const loaned = outsider(g);
    startLoan(g, loaned, user(g), cashDeal(0));
    const free = g.players.find((p) => p.clubId === null)!;
    sign(g, free);
    expect(user(g).tactic.bench).toEqual([...before, bought.id, loaned.id, free.id]);
    expect(JSON.stringify(user(g).tactic.slots)).toBe(xi);
  });

  it('dolu kulübeye dokunulmaz; başka kulübe giden oyuncu kullanıcının kadrosuna girmez', () => {
    const g = newGame('yeni-gelen-dolu');
    const club = user(g);
    const ids = squadOf(g, club).map((p) => p.id).filter((id) => !club.tactic.bench.includes(id) && !club.tactic.slots.some((s) => s.player === id));
    while (club.tactic.bench.length < benchFor(g, club)) club.tactic.bench.push(ids.shift()!);
    const before = [...club.tactic.bench];
    sign(g, outsider(g));
    expect(club.tactic.bench).toEqual(before);
    open(g, 2);
    const kept = [...club.tactic.bench];
    const p = outsider(g);
    executeTransfer(g, p, g.clubs.find((c) => c.id !== club.id && c.id !== p.clubId)!, cashDeal(0), standardTerms(g, p, club, 3));
    expect(club.tactic.bench).toEqual(kept);
  });

  it('ana ekran: maç kadrosu dışındaki belirgin iyi oyuncu haber verilir, kadroya girince ya da oynayamayınca uyarı kalkar', () => {
    const g = newGame('disarida');
    const club = user(g);
    const star = outsider(g);
    sign(g, star);
    club.tactic.bench = club.tactic.bench.filter((id) => id !== star.id);
    const left = homeView(g).leftOut!;
    expect(left.id).toBe(star.id);
    expect(left.ovr - left.xiOvr).toBeGreaterThanOrEqual(BALANCE.tactics.leftOutGap);
    expect(club.tactic.slots.some((s) => s.player === star.id)).toBe(false);

    club.tactic.bench.push(star.id);
    expect(homeView(g).leftOut?.id ?? -1).not.toBe(star.id);
    club.tactic.bench.pop();
    star.injury = { kind: 0, until: g.today + 20 } as Player['injury'];
    expect(strongestLeftOut(g, club)?.out.id ?? -1).not.toBe(star.id);
  });

  it('kariyerin başındaki otomatik kadroda uyarı yoktur', () => {
    for (const seed of ['a', 'b', 'c', 'd']) expect(homeView(newGame(`uyari-${seed}`)).leftOut).toBeNull();
  });
});
