import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import type { GameState, Offer, Player } from '../model/state';
import { groupOf } from '../player/groups';
import { newGame, play } from '../testkit';
import { squadOf } from '../world/lookup';
import {
  checkRolePromises, contractEnd, deservedRole, fairRole, makeContract, negotiate, openingAsk, reservationFor, splitDemand,
  clubPay, standardTerms, validTerms, wageDemandFor, weeklyEquivalent,
} from './contract';
import { cashDeal } from './deal';
import { simpleTerms } from './offers';

const C = BALANCE.contract;

function setup(seed = 'sozlesme'): { g: GameState; player: Player; offer: Offer } {
  // Kullanıcı en itibarsız kulüpte: en iyi serbest oyuncu kadronun üst sıralarına girer.
  const probe = newGame(seed, 0);
  const small = [...probe.clubs].sort((a, b) => a.rep - b.rep)[0]!;
  const g = newGame(seed, small.id);
  const player = g.players.filter((p) => p.clubId === null).sort((a, b) => b.ca - a.ca)[0]!;
  const offer: Offer = {
    id: g.transfers.nextOfferId++, kind: 'transfer', player: player.id, from: small.id, to: null, terms: cashDeal(0), counter: null,
    rounds: 0, contract: null, talks: null, rivals: [], day: g.today, status: 'agreed',
  };
  g.transfers.offers.push(offer);
  return { g, player, offer };
}

describe('paketin haftalık karşılığı', () => {
  it('standart paket (maaş + maç ücreti + gol primi) beklentiye denktir', () => {
    const g = newGame('paket');
    for (const p of squadOf(g, g.clubs[1]!)) {
      for (const role of [0, 1, 2, 3] as const) {
        const split = splitDemand(20_000, role, groupOf(p));
        const eq = weeklyEquivalent(p, { ...simpleTerms(split.wage, 3, role), appFee: split.appFee, goalBonus: split.goalBonus });
        expect(eq).toBeGreaterThan(20_000 * 0.93);
        expect(eq).toBeLessThan(20_000 * 1.07);
        if (role === 3) expect(split.appFee).toBe(0);
      }
    }
  });

  it('imza parası süreye yayılır; primler karşılığı artırır', () => {
    const { player } = setup();
    const base = simpleTerms(10_000, 2, 1);
    expect(weeklyEquivalent(player, base)).toBe(10_000);
    expect(weeklyEquivalent(player, { ...base, signing: 104_000 })).toBe(11_000);
    expect(weeklyEquivalent(player, { ...base, appFee: 520 })).toBe(10_000 + (520 * C.expectedApps[1]) / 52);
  });

  it('şartlar doğrulanır', () => {
    expect(validTerms(simpleTerms(1000, 3))).toBe(true);
    expect(validTerms(simpleTerms(0, 3))).toBe(false);
    expect(validTerms(simpleTerms(1000, 6))).toBe(false);
    expect(validTerms({ ...simpleTerms(1000, 3), signing: -1 })).toBe(false);
    expect(validTerms({ ...simpleTerms(1000, 3), role: 7 as never })).toBe(false);
  });
});

describe('oyuncunun beklentisi', () => {
  it('zengin kulüp aynı oyuncuya daha çok öder (ödeme gücü çarpanı)', () => {
    const g = newGame('odeme');
    const byRep = [...g.clubs].sort((x, y) => y.rep - x.rep);
    const rich = byRep[0]!;
    const poor = byRep[byRep.length - 1]!;
    expect(clubPay(g, rich)).toBeGreaterThan(clubPay(g, poor) * 2);
    const free = g.players.find((p) => p.clubId === null)!;
    expect(wageDemandFor(g, free, rich)).toBeGreaterThan(wageDemandFor(g, free, poor));
  });

  it('kötü rol pahalıya, iyi rol ve düşük serbest kalma bedeli ucuza gelir', () => {
    const { g, player } = setup();
    const club = g.clubs[g.user.clubId]!;
    const role = deservedRole(squadOf(g, club), player, g.today);
    expect(role).toBeLessThanOrEqual(2);
    const fair = reservationFor(g, player, club, simpleTerms(1, 3, role));
    expect(reservationFor(g, player, club, simpleTerms(1, 3, 3))).toBeGreaterThan(fair);
    if (role > 0) expect(reservationFor(g, player, club, simpleTerms(1, 3, 0))).toBeLessThan(fair);
    expect(reservationFor(g, player, club, { ...simpleTerms(1, 3, role), clause: player.value })).toBeLessThan(fair);
    expect(reservationFor(g, player, club, { ...simpleTerms(1, 3, role), clause: player.value * 10 })).toBe(fair);
  });

  it('yaşlı oyuncu kısa sözleşmeye daha çok ister', () => {
    const { g, player } = setup();
    const club = g.clubs[g.user.clubId]!;
    player.birth = g.today - 31 * 366;
    const role = deservedRole(squadOf(g, club), player, g.today);
    expect(reservationFor(g, player, club, simpleTerms(1, 1, role))).toBeGreaterThan(reservationFor(g, player, club, simpleTerms(1, 2, role)));
  });

  it('standart ve açılış şartları: açılış talebi beklentinin üstündedir', () => {
    const { g, player } = setup();
    const club = g.clubs[g.user.clubId]!;
    const standard = standardTerms(g, player, club, 3);
    const ask = openingAsk(g, player, club, 3);
    expect(weeklyEquivalent(player, ask)).toBeGreaterThan(weeklyEquivalent(player, standard));
    expect(ask.role).toBe(standard.role);
  });
});

describe('sözleşme görüşmesi', () => {
  it('talebi karşılayan öneri kabul edilir', () => {
    const { g, player, offer } = setup();
    const club = g.clubs[g.user.clubId]!;
    const need = reservationFor(g, player, club, simpleTerms(1, 3, 1));
    const answer = negotiate(g, offer, player, club, simpleTerms(need * 2, 3, 1));
    expect(answer).toMatchObject({ accepted: true, reason: '', ask: null });
    expect(offer.talks!.ask.wage).toBe(need * 2);
  });

  it('rakip talip beklentiyi yükseltir (V4.1, B5.2): masada başka kulübün paketi varken aynı öneriye daha yüksek talep gelir', () => {
    const alone = setup();
    const contested = setup();
    const club = alone.g.clubs[alone.g.user.clubId]!;
    const other = alone.g.clubs.find((c) => c.id !== club.id)!;
    const low = simpleTerms(1000, 3, 1);
    contested.offer.rivals = [{ club: other.id, terms: simpleTerms(1000, 3, 1) }];
    const a = negotiate(alone.g, alone.offer, alone.player, club, low);
    const b = negotiate(contested.g, contested.offer, contested.player, contested.g.clubs[club.id]!, low);
    expect(b.demand).toBeGreaterThan(a.demand);
    expect(b.demand / a.demand).toBeCloseTo(1 + C.rivalDemand, 1);
    // Yenilemede rakip sayılmaz.
    const renew = setup();
    renew.offer.kind = 'renew';
    renew.offer.rivals = [{ club: other.id, terms: simpleTerms(1000, 3, 1) }];
    const r = negotiate(renew.g, renew.offer, renew.player, renew.g.clubs[club.id]!, low);
    const plain = setup();
    plain.offer.kind = 'renew';
    expect(r.demand).toBe(negotiate(plain.g, plain.offer, plain.player, plain.g.clubs[club.id]!, low).demand);
  });

  it('düşük öneride oyuncu karşı talep bildirir; talep her turda beklentiye yaklaşır', () => {
    const { g, player, offer } = setup();
    const club = g.clubs[g.user.clubId]!;
    const terms = simpleTerms(1, 3, 1);
    const need = reservationFor(g, player, club, terms);
    const low = simpleTerms(Math.round(need * 0.8), 3, 1);
    const first = negotiate(g, offer, player, club, low);
    expect(first).toMatchObject({ accepted: false, reason: 'wage', rounds: 1 });
    expect(first.ask!.wage).toBeGreaterThan(need);
    const second = negotiate(g, offer, player, club, low);
    expect(second.accepted).toBe(false);
    expect(second.ask!.wage).toBeLessThanOrEqual(first.ask!.wage);
    expect(second.patience).toBe(first.patience - 1);
    // Oyuncunun son talebini aynen önermek anlaşmayı getirir.
    const done = negotiate(g, offer, player, club, second.ask!);
    expect(done.accepted).toBe(true);
  });

  it('tur sayısı sınırlıdır: sabrı biten oyuncu masadan kalkar; hakaret sayılan öneri sabrı iki azaltır', () => {
    const { g, player, offer } = setup();
    const club = g.clubs[g.user.clubId]!;
    const need = reservationFor(g, player, club, simpleTerms(1, 3, 1));
    const first = negotiate(g, offer, player, club, simpleTerms(Math.round(need * 0.9), 3, 1));
    const insult = negotiate(g, offer, player, club, simpleTerms(Math.round(need * 0.3), 3, 1));
    expect(insult.patience).toBe(Math.max(0, first.patience - 2));
    let rounds = 2;
    let last = insult;
    while (offer.status === 'agreed' && rounds < 20) {
      last = negotiate(g, offer, player, club, simpleTerms(Math.round(need * 0.9), 3, 1));
      rounds++;
    }
    expect(rounds).toBeLessThanOrEqual(C.patience[1]);
    expect(last).toMatchObject({ accepted: false, reason: 'walkedAway', patience: 0, ask: null });
    expect(offer.status).toBe('rejected');
  });
});

describe('sözleşme kaydı ve rol vaadi', () => {
  it('süre sezon sonuna göre hesaplanır; serbest kalma bedeli 0 ise yoktur', () => {
    const g = newGame('kayit');
    const c = makeContract(g, { ...simpleTerms(5000, 2, 3), clause: 0 });
    expect(c.end).toBe(fromYmd(g.season + 2, 6, 30));
    expect(c.clause).toBeNull();
    expect(makeContract(g, simpleTerms(5000, 2), 1).end).toBe(contractEnd(g, 3));
  });

  it('yıldız rolü vaat edilip oynatılmayan oyuncunun morali düşer', () => {
    const g = newGame('vaat', 0);
    play(g, 120);
    const club = g.clubs[7]!;
    const row = g.comps[club.comp]!.table.find((r) => r.club === club.id)!;
    expect(row.p).toBeGreaterThanOrEqual(C.promiseAfter);
    const squad = squadOf(g, club);
    const benched = squad.find((p) => p.stats.apps === 0 && p.injury === null)!;
    const regular = squad.find((p) => p.stats.apps / row.p > 0.8)!;
    benched.contract!.role = 0;
    regular.contract!.role = 0;
    benched.joined = g.meta.startDay;
    const before = [benched.morale, regular.morale];
    checkRolePromises(g);
    expect(benched.morale).toBe(Math.max(0, before[0]! - C.promiseMorale));
    expect(regular.morale).toBe(before[1]);
  }, 30000);
});

describe('V8 / MAAS8: hak edilen rol sürekli', () => {
  it('sınırdan uzakta tam sayı rolün kendisi; sınırı geçerken basamaksız', () => {
    const { g } = setup();
    const club = g.clubs[g.user.clubId]!;
    const squad = squadOf(g, club);
    for (const p of squad) {
      const hard = deservedRole(squad, p, g.today);
      const soft = fairRole(squad, p);
      if (hard === 4) continue;
      expect(Math.abs(soft - hard)).toBeLessThanOrEqual(1.5);
    }
    // Aynı oyuncunun CA'sı birer birer artırılırken hak edilen rol tekdüze azalır ve adım başına en çok 3/7'den fazla oynamaz
    // (tek takım arkadaşının geçilmesi ±roleSpan penceresinde tek örneği oynatır).
    const probe = squad[8]!;
    let prev = Infinity;
    for (let d = -20; d <= 20; d++) {
      const r = fairRole(squad, { ...probe, ca: probe.ca + d });
      expect(r).toBeLessThanOrEqual(prev + 1e-9);
      if (prev !== Infinity) expect(prev - r).toBeLessThanOrEqual(3 / (2 * C.roleSpan + 1) + 1e-9);
      prev = r;
    }
  });

  it('rol bedeli CA ile sıçramaz: aynı şartlarda talep, CA başına en çok %4 oynar (rol farkı kendisi %8)', () => {
    const { g } = setup();
    const club = g.clubs[g.user.clubId]!;
    const squad = squadOf(g, club);
    const p = { ...squad[8]!, id: -5 } as Player;
    let prevNeed = 0;
    let worst = 0;
    for (let d = -12; d <= 12; d++) {
      const q = { ...p, ca: p.ca + d };
      // Rol bedeli ayrı ölçülür: aynı oyuncunun iki rol teklifi arasındaki oran.
      const ratio = reservationFor(g, q, club, simpleTerms(1, 3, 3)) / reservationFor(g, q, club, simpleTerms(1, 3, 1));
      if (prevNeed > 0) worst = Math.max(worst, Math.abs(ratio / prevNeed - 1));
      prevNeed = ratio;
    }
    expect(worst).toBeLessThan(0.04);
  });
});
