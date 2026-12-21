/**
 * Gün içi mevki grubu önbelleği (`withGroupMemo`): önbellekli yol önbelleksizle aynı sonucu verir, kapsam dışına sızmaz ve
 * günün transfer işleri sırasında hiçbir oyuncunun grubu eskimez (denetim kipi her önbellek isabetini baştan hesaplananla
 * karşılaştırır).
 */

import { describe, expect, it } from 'vitest';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { newGame, resolveStop } from '../testkit';
import { groupMemoAudit, groupOf, withGroupMemo } from './groups';

describe('gün içi mevki grubu önbelleği', () => {
  it('kapsam içinde ve dışında aynı grup; kapsam bitince önbellek kalmaz', () => {
    const g = newGame('grup-onbellek');
    const plain = g.players.map((p) => groupOf(p));
    const inside = withGroupMemo(g.nextPlayerId, () => [g.players.map((p) => groupOf(p)), g.players.map((p) => groupOf(p))]);
    expect(inside[0]).toEqual(plain);
    expect(inside[1]).toEqual(plain);
    // Kapsam dışında özellik/yatkınlık değişince sonuç hemen değişir (önbellek sızmaz).
    const p = g.players.find((q) => groupOf(q) !== 0)!;
    const before = groupOf(p);
    withGroupMemo(g.nextPlayerId, () => groupOf(p));
    const keeper = p.pos.map(() => 0);
    keeper[0] = 20;
    p.pos = keeper;
    expect(groupOf(p)).toBe(0);
    expect(before).not.toBe(0);
    // Yeni kapsam eski kapsamın değerini taşımaz.
    expect(withGroupMemo(g.nextPlayerId, () => groupOf(p))).toBe(0);
  });

  it('transfer dönemi boyunca (kapsam içindeki her isabet baştan hesaplananla karşılaştırılarak) hiçbir değer eskimez', () => {
    const g = newGame('grup-denetim');
    groupMemoAudit.on = true;
    groupMemoAudit.hits = 0;
    try {
      for (let day = 0; day < 45; day++) resolveStop(g, advance(g, { maxDays: 1 }).stop);
      expect(groupMemoAudit.hits).toBeGreaterThan(1000);
    } finally {
      groupMemoAudit.on = false;
    }
  });

  it('havuzlu çok ülkeli dünyada (dış alım dahil) dönem sonu günleri de eskimez', () => {
    const g = createGame({ seed: 'grup-havuz', managerName: 'Test', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });
    groupMemoAudit.on = true;
    groupMemoAudit.hits = 0;
    try {
      for (let day = 0; day < 30; day++) resolveStop(g, advance(g, { maxDays: 1 }).stop);
      expect(groupMemoAudit.hits).toBeGreaterThan(1000);
    } finally {
      groupMemoAudit.on = false;
    }
  });
});
