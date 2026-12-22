import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { wageBill } from '../finance/finance';
import type { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { deserializeGame, serializeGame } from '../save/save';
import { newGame, playUntilSeason } from '../testkit';
import { findPlayer, squadOf } from '../world/lookup';
import { foreignCount, foreignLimit } from '../transfer/market';
import { demoteUserToReserve, promoteUserReserve, releaseUserReserve, reserveWages } from './reserve';

function reason(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as EngineError).params?.reason;
  }
  return null;
}

/** Rezervi dolu bir kulüp bulunan oyun (yerleşik paket: büyük kulüplerin gerçek listesi kadro planını aşar). */
function loaded(): ReturnType<typeof newGame> {
  const g = newGame();
  expect(g.clubs.some((c) => c.reserve.length > 0)).toBe(true);
  return g;
}

describe('rezerv (kadro dışı) listesi', () => {
  it('başlangıçta: rezerv oyuncular sözleşmeli, kulübe bağlı, kadro ve oyuncu listesinin dışındadır; kadro planı aşılmaz', () => {
    const g = loaded();
    const ids = new Set(g.players.map((p) => p.id));
    const seen = new Set<number>();
    for (const club of g.clubs) {
      for (const p of club.reserve) {
        expect(p.clubId).toBe(club.id);
        expect(p.contract).not.toBeNull();
        expect(p.data).not.toBeNull();
        expect(ids.has(p.id)).toBe(false);
        expect(club.squad.includes(p.id)).toBe(false);
        expect(seen.has(p.id)).toBe(false);
        seen.add(p.id);
      }
      expect(club.squad.length).toBeLessThanOrEqual(BALANCE.world.squadSize + BALANCE.world.startSlack);
    }
    expect(stateProblems(g)).toEqual([]);
  });

  it('maaş yüküne rezervin ücreti girer; maaş bütçesi başlangıçta aşılmaz', () => {
    const g = loaded();
    for (const club of g.clubs) {
      if (club.reserve.length === 0) continue;
      let squadWages = 0;
      for (const id of club.squad) squadWages += findPlayer(g, id)!.contract!.wage;
      expect(reserveWages(club)).toBeGreaterThan(0);
      expect(wageBill(g, club)).toBeGreaterThanOrEqual(squadWages + reserveWages(club));
      expect(wageBill(g, club)).toBeLessThanOrEqual(club.fin.wageBudget);
    }
  });

  it('kayıt gidiş-dönüşte rezerv korunur; alan olmayan kayıt boş rezervle açılır', () => {
    const g = loaded();
    const back = deserializeGame(JSON.parse(JSON.stringify(serializeGame(g))));
    expect(back.clubs.map((c) => c.reserve.map((p) => [p.id, p.data?.key, p.contract?.wage]))).toEqual(g.clubs.map((c) => c.reserve.map((p) => [p.id, p.data?.key, p.contract?.wage])));
    const raw = JSON.parse(JSON.stringify(serializeGame(g)));
    for (const c of raw.chunks.clubs) delete c.reserve;
    expect(deserializeGame(raw).clubs.every((c) => c.reserve.length === 0)).toBe(true);
  });

  it('kullanıcı: rezervden çıkarma kadro yeri ister, yeni kimlik verir, anahtar ve sözleşme korunur; indirme kimliği korur', () => {
    const g = loaded();
    const club = g.clubs[g.user.clubId]!;
    const mine = g.clubs.find((c) => c.id === club.id)!;
    // Kullanıcının kulübünde rezerv yoksa bir oyuncu indirilir (kadro planında 16'nın üstünde olmalı).
    if (mine.reserve.length === 0) {
      const p = findPlayer(g, mine.squad[mine.squad.length - 1]!)!;
      const id = p.id;
      demoteUserToReserve(g, id);
      expect(mine.reserve.map((x) => x.id)).toContain(id);
      expect(findPlayer(g, id)).toBeUndefined();
      expect(mine.squad).not.toContain(id);
      expect(stateProblems(g)).toEqual([]);
    }
    const target = mine.reserve[0]!;
    const key = target.data?.key;
    const wage = target.contract!.wage;
    const full = [...mine.squad];
    while (mine.squad.length < BALANCE.transfer.squadMax) mine.squad.push(-1 - mine.squad.length);
    expect(reason(() => promoteUserReserve(g, target.id))).toBe('squadFull');
    mine.squad = full;
    const newId = promoteUserReserve(g, target.id);
    const player = findPlayer(g, newId)!;
    expect(player.data?.key).toBe(key);
    expect(player.contract!.wage).toBe(wage);
    expect(mine.squad).toContain(newId);
    expect(mine.reserve).not.toContain(player);
    expect(stateProblems(g)).toEqual([]);
    expect(reason(() => demoteUserToReserve(g, 999_999))).toBe('noPlayer');
  });

  it('yabancı sınırı doluyken rezervdeki yabancı A takıma çıkamaz', () => {
    const g = loaded();
    const club = g.clubs.find((c) => c.reserve.length > 0 && foreignLimit(g, c) > 0)!;
    g.user.clubId = club.id;
    const other = club.nation === 0 ? 1 : 0;
    club.squad = club.squad.slice(0, BALANCE.transfer.squadMax - 2);
    squadOf(g, club).forEach((p, i) => (p.nation = i < foreignLimit(g, club) ? other : club.nation));
    club.loanedOut = [];
    expect(foreignCount(g, club)).toBe(foreignLimit(g, club));
    const player = club.reserve[0]!;
    player.nation = other;
    expect(reason(() => promoteUserReserve(g, player.id))).toBe('foreignFull');
    player.nation = club.nation;
    expect(club.squad).not.toContain(player.id);
    const id = promoteUserReserve(g, player.id);
    expect(club.squad).toContain(id);
  });

  it('kullanıcı rezervi serbest bırakınca oyuncu havuzunda serbest oyuncu olur', () => {
    const g = loaded();
    const mine = g.clubs[g.user.clubId]!;
    const p = findPlayer(g, mine.squad[mine.squad.length - 1]!)!;
    demoteUserToReserve(g, p.id);
    releaseUserReserve(g, p.id);
    const free = g.players.find((x) => x.data?.key === p.data?.key);
    expect(free?.clubId).toBeNull();
    expect(free?.contract).toBeNull();
    expect(stateProblems(g)).toEqual([]);
  });

  it('iki sezon: YZ kulüplerinin rezervi erir, bütünlük bozulmaz, kadro sınırı aşılmaz', () => {
    const g = loaded();
    const before = g.clubs.reduce((n, c) => n + c.reserve.length, 0);
    const userBefore = g.clubs[g.user.clubId]!.reserve.length;
    playUntilSeason(g, g.season + 2);
    const after = g.clubs.reduce((n, c) => n + c.reserve.length, 0);
    const userAfter = g.clubs[g.user.clubId]!.reserve.length;
    expect(after - userAfter).toBeLessThan((before - userBefore) / 2);
    for (const club of g.clubs) if (club.id !== g.user.clubId) expect(club.reserve.length).toBeLessThanOrEqual(BALANCE.world.reserveKeep[1]!);
    expect(stateProblems(g)).toEqual([]);
  }, 600_000);
});
