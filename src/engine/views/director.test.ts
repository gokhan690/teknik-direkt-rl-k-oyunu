import { beforeAll, describe, expect, it } from 'vitest';
import type { GameState } from '../model/state';
import { hashGame, runQuery } from '../sim/queries';
import { ROLE } from '../staff/staff';
import { hireStaff } from '../staff/staffDeals';
import { newGame } from '../testkit';
import { userAcquisition } from '../transfer/acquisition';
import { ownerOf } from '../transfer/owner';
import { seenLevel } from './director';

function withDirector(seed: string, skill: number): GameState {
  const g = newGame(seed, 0);
  const d = g.staffPool.find((s) => s.role === ROLE.director)!;
  d.skill = skill;
  d.attrs = [skill, skill, skill];
  hireStaff(g, d.id, 2);
  return g;
}

describe('sportif direktör', () => {
  let good: GameState;
  beforeAll(() => {
    good = withDirector('direktor', 18);
    good.clubs[good.user.clubId]!.fin.transferBudget = 20_000_000;
    good.clubs[good.user.clubId]!.fin.wageBudget *= 2;
  });

  it('direktör yokken öneri yoktur; YZ kulüplerinde bu görev yoktur', () => {
    const g = newGame('direktor-yok', 0);
    expect(runQuery(g, 'director')).toMatchObject({ director: null, sales: [], renewals: [], needs: [] });
    for (const c of g.clubs) expect(c.staff.some((s) => s.role === ROLE.director)).toBe(false);
  });

  it('öneriler yalnız görünümdür: durum, para ve teklifler değişmez; aynı gün aynı liste', () => {
    const before = hashGame(good);
    const first = runQuery(good, 'director');
    expect(runQuery(good, 'director')).toEqual(first);
    expect(hashGame(good)).toBe(before);
    expect(good.transfers.offers).toEqual([]);
  });

  it('adaylar ihtiyaç duyulan mevkidendir, bütçeye ve maaş payına sığar, kulübün oyuncusu değildir ve gizli güç göstermez', () => {
    const view = runQuery(good, 'director');
    const targets = view.needs.flatMap((n) => n.targets);
    expect(targets.length).toBeGreaterThan(0);
    expect(new Set(targets.map((x) => x.player.id)).size).toBe(targets.length);
    for (const x of targets) {
      const p = good.players.find((q) => q.id === x.player.id)!;
      expect(ownerOf(p)).not.toBe(good.user.clubId);
      expect(userAcquisition(good, p)).toMatchObject({ refuse: null, fitsBudget: true, fitsWage: true });
      expect(x.player.known).toBe(p.known);
      // Az tanınan aday öteki listelerdeki gibi aralıkla görünür.
      if (p.known < 40) expect(x.player.ovrHi).toBeGreaterThan(x.player.ovr);
    }
  });

  it('satış ve sözleşme önerileri kulübün oyuncularındandır; "satılık değil" denen önerilmez', () => {
    const view = runQuery(good, 'director');
    for (const x of [...view.sales, ...view.renewals]) expect(good.players.find((p) => p.id === x.player.id)!.clubId).toBe(good.user.clubId);
    expect(view.renewals.length).toBeGreaterThan(0);
    for (const x of view.sales) {
      expect(x.low).toBeLessThan(x.high);
      const p = good.players.find((q) => q.id === x.player.id)!;
      p.keep = true;
      expect(runQuery(good, 'director').sales.some((y) => y.player.id === p.id)).toBe(false);
      delete p.keep;
    }
  });

  it('planı en iyi direktör de tanınmayan adayın gerçek gücünü bilmez; kendi oyuncusunu daha az yanılarak tartar', () => {
    const club = good.clubs[good.user.clubId]!;
    const d = club.staff.find((s) => s.role === ROLE.director)!;
    const off = (known: number, planning: number) => {
      const x = { ...d, attrs: [20, planning, 20] as [number, number, number] };
      const list = good.players.filter((p) => p.clubId !== null && p.clubId !== club.id).slice(0, 400);
      return list.reduce((n, p) => n + Math.abs(seenLevel(good, club, x, { ...p, known }) - p.ca), 0) / list.length;
    };
    expect(off(10, 20)).toBeGreaterThan(0.3);
    expect(off(10, 20)).toBeGreaterThan(off(100, 20));
    expect(off(10, 5)).toBeGreaterThan(off(10, 20) * 2);
  });

  it('iyi direktör daha çok ülke tanır ve daha dar bedel aralığı verir', () => {
    const weak = withDirector('direktor', 4);
    // Deneme dünyası tek ülkelidir: kulüpler ülkelere dağıtılınca direktörün tanıdığı ülke sayısı okunur.
    const lands = Math.min(good.nations.length, good.clubs.length);
    for (const g of [good, weak]) for (const c of g.clubs) if (c.id !== g.user.clubId) c.nation = c.id % lands;
    const [a, b] = [runQuery(good, 'director'), runQuery(weak, 'director')];
    expect(a.director!.lands).toBeGreaterThan(b.director!.lands);
    const width = (v: typeof a) => v.sales.map((x) => (x.high - x.low) / Math.max(1, x.high + x.low));
    if (a.sales.length > 0 && b.sales.length > 0) expect(width(a)[0]!).toBeLessThan(width(b)[0]!);
    expect(a.renewals.length).toBeGreaterThanOrEqual(b.renewals.length);
  });
});
