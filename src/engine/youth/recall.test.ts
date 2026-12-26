import { describe, expect, it } from 'vitest';
import { advance } from '../sim/advance';
import type { GameState, Player } from '../model/state';
import { groupOf } from '../player/groups';
import { newGame, resolveStop } from '../testkit';
import { startLoan } from '../transfer/market';
import { findPlayer, squadOf } from '../world/lookup';
import { recallLoan, recallState } from './recall';

/** Kullanıcının bir oyuncusunu ligdeki başka bir kulübe kiralar. */
function lend(g: GameState, fee = 0): Player {
  const club = g.clubs[g.user.clubId]!;
  const squad = squadOf(g, club);
  const count = (p: Player) => squad.filter((q) => groupOf(q) === groupOf(p)).length;
  const p = [...squad].filter((q) => groupOf(q) > 0 && q.loan === null && q.contract !== null).sort((a, b) => count(b) - count(a) || a.ca - b.ca || a.id - b.id)[0]!;
  const to = g.clubs.find((c) => c.id !== club.id && c.comp === club.comp)!;
  startLoan(g, p, to, { fee, later: 0, months: 0, sellOn: 0, bonus: 0, share: 100, option: 0 });
  return findPlayer(g, p.id)!;
}

function toWinter(g: GameState): void {
  for (let guard = 0; guard < 80 && g.transfers.window !== 2; guard++) resolveStop(g, advance(g, { maxDays: 7 }).stop);
  expect(g.transfers.window).toBe(2);
}

describe('Kiralığı geri çağırma', () => {
  it('yaz döneminde olmaz; kışın az oynayan oyuncu döner, gelen kutusuna yazılır', () => {
    const g = newGame('geri-cagir');
    const p = lend(g);
    expect(recallState(g, p)!.block).toBe('recallWindow');
    expect(() => recallLoan(g, p.id)).toThrow();
    toWinter(g);
    const now = findPlayer(g, p.id)!;
    const borrower = now.clubId!;
    // Oyuncu orada hiç oynamamış olsun: kural rakip kulüplerinkiyle aynıdır (beklenen sürenin %35'inin altı).
    for (const line of now.lines) if (line.club === borrower) line.stats.mins = 0;
    now.stats.mins = 0;
    const state = recallState(g, now)!;
    expect(state).toEqual({ reason: expect.any(String), block: null, refund: 0 });
    const inbox = g.inbox.length;
    recallLoan(g, now.id);
    const back = findPlayer(g, now.id)!;
    expect(back.clubId).toBe(g.user.clubId);
    expect(back.loan).toBeNull();
    expect(g.clubs[borrower]!.squad).not.toContain(back.id);
    expect(g.clubs[g.user.clubId]!.loanedOut).not.toContain(back.id);
    expect(g.inbox.length).toBeGreaterThan(inbox);
    expect(recallState(g, back)).toBeNull();
  });

  it('kiralandığı kulüpte düzenli oynayan ve kadroda eksiği olmayan oyuncu erken dönemez', () => {
    const g = newGame('geri-cagir-2');
    const p = lend(g);
    toWinter(g);
    const now = findPlayer(g, p.id)!;
    for (const q of squadOf(g, g.clubs[g.user.clubId]!)) q.injury = null;
    // Borçlu kulübün bütün maçlarında tam süre.
    const mins = Math.max(...squadOf(g, g.clubs[now.clubId!]!).map((q) => q.stats.mins), 1800);
    now.stats.mins = mins;
    for (const line of now.lines) if (line.club === now.clubId) line.stats.mins = mins;
    if (!now.lines.some((l) => l.club === now.clubId)) return;
    const state = recallState(g, now)!;
    expect(state.block).toBe('recallPlaying');
    expect(() => recallLoan(g, now.id)).toThrow();
  });

  it('aynı kış kiraya verilen oyuncu az oynuyor diye çağrılamaz; yalnız kadroda eksik varsa döner ve kira bedeli geri ödenir', () => {
    const g = newGame('geri-cagir-4');
    toWinter(g);
    const club = g.clubs[g.user.clubId]!;
    for (const q of squadOf(g, club)) q.injury = null;
    const p = lend(g, 400_000);
    const borrower = g.clubs[p.clubId!]!;
    // Yeni kulübünün sonbahar maçları süresine sayılmaz.
    expect(recallState(g, p)).toEqual({ reason: null, block: 'recallNew', refund: 400_000 });
    expect(() => recallLoan(g, p.id)).toThrow();
    for (const q of squadOf(g, club)) if (groupOf(q) === groupOf(p)) q.injury = { kind: 1, until: g.today + 30 };
    expect(recallState(g, p)).toEqual({ reason: 'crisis', block: null, refund: 400_000 });
    const cash = [club.fin.balance, borrower.fin.balance, borrower.fin.transferBudget];
    recallLoan(g, p.id);
    expect(p.clubId).toBe(club.id);
    expect([club.fin.balance, borrower.fin.balance, borrower.fin.transferBudget]).toEqual([cash[0]! - 400_000, cash[1]! + 400_000, cash[2]! + 400_000]);
  });

  it('başka kulübün oyuncusu ya da kiralık olmayan oyuncu çağrılamaz', () => {
    const g = newGame('geri-cagir-3');
    const own = squadOf(g, g.clubs[g.user.clubId]!)[0]!;
    expect(recallState(g, own)).toBeNull();
    expect(() => recallLoan(g, own.id)).toThrow();
  });
});
