/** "Genç" kadro rolü (4) yalnız gerçekten genç oyuncuya verilir ve sözleşmesini gençken yapmış oyuncuda yenilemede kalkar. */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { newGame, newWorldGame } from '../testkit';
import { expiringView } from '../views/expiring';
import { playerView } from '../views/squad';
import { squadOf } from '../world/lookup';
import { deservedRole, renewalRole } from './contract';
import { aiRenewal } from './renewal';

const C = BALANCE.contract;

describe('"Genç" kadro rolü', () => {
  it('yeni oyunda A takımda ve rezervde yaşı geçmiş oyuncu "Genç" rolü taşımaz; gençler taşır', () => {
    let youths = 0;
    for (const g of [newWorldGame('genc-rol', 0, [0, 1], [0]), newGame('genc-rol')]) {
      for (const club of g.clubs) {
        for (const p of [...squadOf(g, club), ...club.reserve]) {
          if (p.contract?.role !== 4) continue;
          youths++;
          expect(ageOn(p.birth, g.today), `oyuncu ${p.id}`).toBeLessThanOrEqual(C.youthRoleAge);
        }
      }
    }
    expect(youths).toBeGreaterThan(0);
  });

  it('gençken "Genç" rolüyle imzalayan oyuncu yenilemede kadrodaki yerinin rolünü alır (YZ ve kullanıcı aynı)', () => {
    const g = newGame('genc-yenile');
    const club = g.clubs[g.user.clubId]!;
    const squad = squadOf(g, club);
    const p = squad.find((x) => ageOn(x.birth, g.today) >= 27 && x.loan === null && x.contract!.role === 1)!;
    expect(renewalRole(g, p, club)).toBe(1);
    p.contract!.role = 4;
    const want = deservedRole(squad, p, g.today);
    expect(want).not.toBe(4);
    expect(renewalRole(g, p, club)).toBe(want);
    club.fin.wageBudget = 1e9;
    const made = aiRenewal(g, club, p, { wanted: true, years: 2, budgetAlways: false, level: 0, allowOption: false });
    if (made.terms) expect(made.terms.role).toBe(want);
    expect(playerView(g, p.id).renewal!.ask.role).toBe(want);

    const kid = squad.find((x) => x.id !== p.id)!;
    kid.birth = g.today - 18 * 366;
    kid.contract!.role = 4;
    expect(renewalRole(g, kid, club)).toBe(4);
  });

  it('eski kayıttan kalan yaşı geçmiş "Genç" sözleşmesi ekranda "Yedek" görünür', () => {
    const g = newGame('genc-eski');
    const p = squadOf(g, g.clubs[g.user.clubId]!).find((x) => ageOn(x.birth, g.today) > C.youthRoleShown && x.loan === null)!;
    p.contract!.role = 4;
    p.contract!.end = g.today + 300;
    expect(playerView(g, p.id).contract!.role).toBe(3);
    expect(expiringView(g).rows.find((r) => r.player.id === p.id)!.role).toBe(3);
  });
});
