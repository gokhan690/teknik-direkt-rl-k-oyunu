import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { L } from '../finance/ledger';
import type { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import type { GameState, Staff } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { runQuery } from '../sim/queries';
import { newGame, play, playUntilSeason } from '../testkit';
import { aiSlots, refreshPool, ROLE, ROLE_COUNT, staffLevel, staffOf, staffWage } from './staff';
import {
  answerStaffBid, BID, buyoutOf, expiringStaff, fireStaff, hireStaff, lapseStaffBids, poachStaff, poachWage, renewStaff, severanceOf, staffBidMonth, staffNewSeason, termYear, wageFor,
  weeksLeft, wouldJoin,
} from './staffDeals';

const ST = BALANCE.staff;
const user = (g: GameState) => g.clubs[g.user.clubId]!;
const cash = (g: GameState) => g.clubs.reduce((n, c) => n + c.fin.balance, 0);
const reason = (fn: () => unknown): unknown => {
  try { fn(); } catch (error) { return (error as EngineError).params?.reason; }
  return null;
};
const everyone = (g: GameState) => [...g.clubs.flatMap((c) => c.staff), ...g.staffPool].map((s) => s.id).sort((a, b) => a - b);

/** Kullanıcının kulübü en itibarsız kulüp olan dünya. */
function smallest(seed: string): { g: GameState; star: Staff } {
  const g = newGame(seed, 0);
  user(g).rep = Math.min(...g.clubs.map((c) => c.rep)) - 100;
  const level = Math.floor(staffLevel(user(g).rep));
  for (const s of user(g).staff) { s.skill = level; s.attrs = [level, level, level]; }
  const star = staffOf(user(g), ROLE.coach)[0]!;
  star.skill = 18;
  star.attrs = [18, 18, 18];
  star.until = g.season + 3;
  return { g, star };
}

describe('personel sözleşmeleri', () => {
  it('yeni oyunda herkesin 1-3 sezonluk sözleşmesi vardır, boştakinin yoktur', () => {
    const g = newGame('sozlesme', 0);
    const terms = new Set<number>();
    for (const c of g.clubs) for (const s of c.staff) terms.add(s.until - g.season);
    expect([...terms].sort()).toEqual([1, 2, 3]);
    for (const s of g.staffPool) expect(s).toMatchObject({ until: 0, leaving: false });
    expect(stateProblems(g)).toEqual([]);
  });

  it('işe alma, yenileme ve tazminat: maaş süreye göre istenir, tazminat kalan süreyle artar', () => {
    const g = newGame('yenile', 0);
    const club = user(g);
    const coach = g.staffPool.find((s) => s.role === ROLE.coach)!;
    expect(wageFor(coach, 1)).toBeGreaterThan(wageFor(coach, 3));
    expect(() => hireStaff(g, coach.id, 0)).toThrow();
    expect(() => hireStaff(g, coach.id, ST.yearsMax + 1)).toThrow();
    hireStaff(g, coach.id, 2);
    expect(coach.until).toBe(g.season + 2);
    expect(coach.wage).toBe(wageFor(coach, 2));
    expect(severanceOf(g, coach)).toBe(coach.wage * 2 * ST.severanceWeeks);
    expect(() => renewStaff(g, coach.id, 2)).toThrow();
    const old = coach.wage;
    renewStaff(g, coach.id, 3);
    expect(coach.until).toBe(g.season + 3);
    expect(coach.wage).toBeGreaterThanOrEqual(old);
    // Sözleşmesi bitmek üzere olana tazminat kalan süreyi aşmaz.
    coach.until = g.season + 1;
    g.today += 7 * (weeksLeft(g, coach) - 3);
    expect(severanceOf(g, coach)).toBe(coach.wage * 3);
    const before = club.fin.balance;
    fireStaff(g, coach.id);
    expect(club.fin.balance).toBe(before - 3 * wageFor({ ...coach, wage: old }, 3, old));
    expect(g.staffPool.find((s) => s.id === coach.id)).toMatchObject({ leaving: true, since: 0, wage: staffWage(ROLE.coach, coach.skill) });
  });

  it('işine son verilen kişi bu sezon ve gelecek sezon geri dönmez, adaylarda görünmez; havuza yeni aday gelir, sonra dargınlık biter', () => {
    const g = newGame('dargin', 0);
    const club = user(g);
    const coach = staffOf(club, ROLE.coach)[0]!;
    fireStaff(g, coach.id);
    expect(g.staffPool).toContain(coach);
    expect(reason(() => hireStaff(g, coach.id, 1))).toBe('staffRefuses');
    expect(runQuery(g, 'personnel').market.some((s) => s.id === coach.id)).toBe(false);
    expect(stateProblems(g)).toEqual([]);
    expect(deserializeGame(serializeGame(g)).staffPool.find((s) => s.id === coach.id)).toEqual(coach);
    // Görevde yalnız dargın kişi kaldıysa havuza yeni aday gelir.
    g.staffPool = g.staffPool.filter((s) => s.role !== ROLE.coach || s === coach);
    refreshPool(g);
    expect(g.staffPool.filter((s) => s.role === ROLE.coach && !s.leaving)).toHaveLength(ST.pool);
    coach.birth = g.today - 40 * 365;
    // Dargınken hiçbir kulüp onu alıp süreyi kısaltamaz: en iyi aday olsa da havuzda kalır.
    coach.skill = 20;
    coach.attrs = [20, 20, 20];
    const rival = g.clubs.find((c) => c.id !== club.id)!;
    rival.staff = rival.staff.filter((s) => s.role !== ROLE.coach);
    g.season += 1;
    g.today += 365;
    staffNewSeason(g);
    expect(staffOf(rival, ROLE.coach)).toHaveLength(aiSlots(rival, ROLE.coach));
    expect(g.staffPool).toContain(coach);
    expect(coach.leaving).toBe(true);
    expect(reason(() => hireStaff(g, coach.id, 1))).toBe('staffRefuses');
    g.season += 1;
    g.today += 365;
    staffNewSeason(g);
    expect(coach.leaving).toBe(false);
  });

  it('teklifi geri çevrildiği için ayrılan çalışan da hemen geri alınamaz', () => {
    const g = newGame('dargin-biter', 0);
    const club = user(g);
    const coach = staffOf(club, ROLE.coach)[0]!;
    Object.assign(coach, { leaving: true, until: g.season + 1, birth: g.today - 40 * 365 });
    g.season += 1;
    g.today += 365;
    staffNewSeason(g);
    expect(club.staff).not.toContain(coach);
    expect(g.staffPool).toContain(coach);
    expect(reason(() => hireStaff(g, coach.id, 1))).toBe('staffRefuses');
  });

  it('sezonun son haftalarında imzalanan sözleşme gelecek sezondan sayılır; seçimde bitiş yılı yazar', () => {
    const g = newGame('gec-imza', 0);
    const coach = g.staffPool.find((s) => s.role === ROLE.coach)!;
    expect([1, 2, 3].map((y) => termYear(g, y) - g.season)).toEqual([1, 2, 3]);
    g.today = fromYmd(g.season + 1, 6, 5);
    expect([1, 2, 3].map((y) => termYear(g, y) - g.season)).toEqual([2, 3, 4]);
    expect(runQuery(g, 'personnel').terms).toEqual([g.season + 2, g.season + 3, g.season + 4]);
    hireStaff(g, coach.id, 1);
    expect(coach.until).toBe(g.season + 2);
    coach.birth = g.today - 40 * 365;
    g.season += 1;
    g.today = fromYmd(g.season, 7, 1);
    staffNewSeason(g);
    expect(user(g).staff).toContain(coach);
  });

  it('kullanıcının biten sözleşmesi kendiliğinden yenilenmez; YZ kulüplerinin kadrosu dolu kalır ve kimse kaybolmaz', () => {
    const g = newGame('bitis', 0);
    const club = user(g);
    for (const s of club.staff) s.until = g.season + (s.role === ROLE.physio ? 1 : 3);
    const physio = staffOf(club, ROLE.physio)[0]!;
    physio.birth = g.today - 40 * 365;
    expect(expiringStaff(g)).toBe(1);
    const people = everyone(g);
    playUntilSeason(g, g.season + 1);
    expect(staffOf(club, ROLE.physio)).toHaveLength(0);
    expect(g.inbox.some((i) => i.key === 'inbox.staffLeft' && i.params.name === `${physio.first} ${physio.last}`)).toBe(true);
    expect(g.inbox.some((i) => i.key === 'inbox.staffExpiring')).toBe(true);
    for (const c of g.clubs) {
      for (const s of c.staff) expect(s.until, `kulüp ${c.id}`).toBeGreaterThan(g.season);
      if (c.id !== club.id) for (let role = 0; role < ROLE_COUNT; role++) expect(staffOf(c, role).length).toBeGreaterThanOrEqual(aiSlots(c, role));
    }
    expect(stateProblems(g)).toEqual([]);
    // Ayrılan herkes ya başka kulüpte ya havuzdadır (emekliler dışında yok olan yoktur).
    const now = new Set(everyone(g));
    const lost = people.filter((id) => !now.has(id));
    expect(lost.length).toBeLessThan(people.length * 0.12);
  }, 120000);

  it('YZ kulüpleri: iyi personel büyük kulüpte toplanır ama nitelik toplamı kendiliğinden artmaz', () => {
    const g = newGame('yz-personel', 0);
    const mean = () => {
      const list = g.clubs.flatMap((c) => c.staff);
      return list.reduce((n, s) => n + s.skill, 0) / list.length;
    };
    const start = mean();
    const money = cash(g);
    for (let i = 0; i < 6; i++) {
      g.season += 1;
      g.today += 365;
      staffNewSeason(g);
      expect(stateProblems(g).filter((p) => p.includes('personel'))).toEqual([]);
    }
    expect(Math.abs(mean() - start)).toBeLessThan(2);
    // Tazminatlar kulüpler arasında el değiştirir: toplam para aynıdır.
    expect(cash(g)).toBe(money);
    const sorted = g.clubs.filter((c) => c.id !== g.user.clubId).sort((a, b) => b.rep - a.rep);
    const avg = (list: typeof sorted) => list.flatMap((c) => c.staff).reduce((n, s) => n + s.skill, 0) / list.flatMap((c) => c.staff).length;
    expect(avg(sorted.slice(0, 8))).toBeGreaterThan(avg(sorted.slice(-8)));
  });
});

describe('kulüpler arası geçiş', () => {
  it('başka kulüpten alma: tazminat ödenir, itibarı çok yüksek kulüpten gelen olmaz, bırakan kulüp yerini doldurur', () => {
    const g = newGame('al', 0);
    const club = user(g);
    club.staff = club.staff.filter((s) => s.role !== ROLE.physio);
    club.fin.balance = 50_000_000;
    const from = g.clubs.find((c) => c.id !== club.id && wouldJoin(c, club))!;
    const target = staffOf(from, ROLE.physio)[0]!;
    const fee = buyoutOf(g, target);
    const wage = poachWage(target);
    const [mine, theirs, total] = [club.fin.balance, from.fin.balance, cash(g)];
    poachStaff(g, target.id, 3);
    expect(target).toMatchObject({ until: g.season + 3, wage });
    expect(club.fin.balance).toBe(mine - fee);
    expect(from.fin.balance).toBe(theirs + fee);
    expect(cash(g)).toBe(total);
    expect(staffOf(from, ROLE.physio)).toHaveLength(ST.initial[ROLE.physio]!);
    expect(stateProblems(g)).toEqual([]);

    // Yeni gelen çalışan (bırakan kulübün yeni kişisi) hemen yerinden oynamaz.
    club.staff = club.staff.filter((s) => s.role !== ROLE.physio);
    const fresh = staffOf(from, ROLE.physio).find((s) => s.since === g.today)!;
    expect(reason(() => poachStaff(g, fresh.id, 2))).toBe('staffRefuses');
    expect(runQuery(g, 'personnel').market.some((s) => s.id === fresh.id)).toBe(false);
    g.today += 7 * ST.settleWeeks;
    expect(reason(() => poachStaff(g, fresh.id, 2))).toBe(null);
    expect(fresh.since).toBe(g.today);

    const giant = g.clubs.find((c) => c.id !== club.id)!;
    giant.rep = club.rep * 3;
    club.staff = club.staff.filter((s) => s.role !== ROLE.physio);
    expect(() => poachStaff(g, staffOf(giant, ROLE.physio)[0]!.id, 2)).toThrow();
    giant.rep = club.rep;
    club.fin.balance = 0;
    expect(() => poachStaff(g, staffOf(giant, ROLE.physio)[0]!.id, 2)).toThrow();
  });

  it('iyi çalışana daha itibarlı kulüpten teklif gelir; en büyük kulübe gelmez', () => {
    const { g, star } = smallest('teklif');
    for (let m = 0; m < 60 && g.staffBids.length === 0; m++) {
      g.today += 30;
      star.until = g.season + 3;
      staffBidMonth(g);
    }
    const bid = g.staffBids[0]!;
    expect(bid.staff).toBe(star.id);
    expect(g.clubs[bid.club]!.rep).toBeGreaterThan(user(g).rep);
    expect(g.inbox.some((i) => i.key === 'inbox.staffBid')).toBe(true);
    expect(stateProblems(g)).toEqual([]);
    const loaded = deserializeGame(serializeGame(g));
    expect(loaded.staffBids).toEqual(g.staffBids);

    const top = smallest('teklif').g;
    user(top).rep = Math.max(...top.clubs.map((c) => c.rep)) + 100;
    for (const s of user(top).staff) { s.skill = 20; s.attrs = [20, 20, 20]; }
    for (let m = 0; m < 60; m++) { top.today += 30; staffBidMonth(top); }
    expect(top.staffBids).toEqual([]);
    // Kulübün düzeyindeki çalışana teklif gelmez.
    const plain = smallest('teklif').g;
    for (const s of user(plain).staff) { s.skill = Math.floor(staffLevel(user(plain).rep)); }
    for (let m = 0; m < 60; m++) { plain.today += 30; staffBidMonth(plain); }
    expect(plain.staffBids).toEqual([]);
  });

  it('bedelsiz alınan çalışan satılarak para kazanılmaz: yarım sezon teklif gelmez, tazminat ona ödenen maaşı aşmaz; tazminatı ödeyemeyen kulüp teklif vermez', () => {
    const { g, star } = smallest('teklif');
    const day = g.today;
    for (let week = ST.settleWeeks; week <= 100; week += 7) {
      g.today = day + week * 7;
      star.since = day;
      star.until = g.season + 3;
      expect(buyoutOf(g, star)).toBeLessThanOrEqual(star.wage * week);
    }
    // Yeni gelen: yıllarca denense de teklif gelmez.
    for (let m = 0; m < 60; m++) {
      g.today += 30;
      star.since = g.today - 30;
      staffBidMonth(g);
    }
    expect(g.staffBids).toEqual([]);
    star.since = 0;
    for (const c of g.clubs) if (c.id !== g.user.clubId) c.fin.balance = 0;
    for (let m = 0; m < 60; m++) { g.today += 30; staffBidMonth(g); }
    expect(g.staffBids).toEqual([]);
  });

  it('maaşı artırılan çalışanın tazminatı da ona ödenmiş maaşı aşmaz (teklifi karşıla ya da yenile, sonra sat)', () => {
    for (const how of ['match', 'renew'] as const) {
      const g = newGame('zam', 0);
      const club = user(g);
      club.staff = club.staff.filter((s) => s.role !== ROLE.coach);
      const coach = g.staffPool.find((s) => s.role === ROLE.coach)!;
      hireStaff(g, coach.id, 3);
      const first = coach.wage;
      g.today += 7 * 40;
      if (how === 'match') {
        g.staffBids.push({ staff: coach.id, club: club.id === 0 ? 1 : 0, fee: buyoutOf(g, coach), wage: poachWage(coach), until: g.today + ST.bidDays });
        answerStaffBid(g, coach.id, BID.match);
      } else {
        g.season += 1;
        renewStaff(g, coach.id, 3);
        g.season -= 1;
      }
      const next = coach.wage;
      if (how === 'match') expect(next).toBeGreaterThan(first);
      coach.until = g.season + 4;
      for (const more of [0, 5, 30]) {
        g.today += more * 7;
        expect(buyoutOf(g, coach), `${how} ${more}`).toBeLessThanOrEqual(first * 40 + next * (more === 30 ? 35 : more));
      }
      expect(stateProblems(g)).toEqual([]);
    }
  });

  it('sportif direktör: önerilerin hazır olduğu iki transfer döneminde de bildirilir; direktör yoksa ileti gelmez', () => {
    for (const has of [true, false]) {
      const g = newGame('direktor-ileti', 0);
      if (has) {
        refreshPool(g);
        hireStaff(g, g.staffPool.find((s) => s.role === ROLE.director)!.id, 3);
        staffOf(user(g), ROLE.director)[0]!.birth = g.today - 45 * 365;
      }
      const seen: number[] = [];
      let last = 0;
      while (g.season === 2026 || g.today < fromYmd(2027, 7, 3)) {
        play(g, 1);
        for (const i of g.inbox) if (i.id > last && i.key === 'inbox.directorReport') seen.push(i.params.window as number);
        last = Math.max(last, ...g.inbox.map((i) => i.id));
      }
      expect(seen).toEqual(has ? [2, 1] : []);
    }
  }, 120000);

  it('teklifin üç yanıtı ve süresi: bırakınca tazminat gelir, tutunca maaş artar, geri çevirince (ya da susunca) yenilemez', () => {
    const offer = () => {
      const { g, star } = smallest('yanit');
      const to = g.clubs.find((c) => c.id !== g.user.clubId)!;
      g.staffBids.push({ staff: star.id, club: to.id, fee: buyoutOf(g, star), wage: poachWage(star), until: g.today + ST.bidDays });
      return { g, star, to };
    };
    const a = offer();
    const [money, total, fee] = [user(a.g).fin.balance, cash(a.g), a.g.staffBids[0]!.fee];
    const size = a.to.staff.length;
    answerStaffBid(a.g, a.star.id, BID.release);
    expect(user(a.g).fin.balance).toBe(money + fee);
    expect(user(a.g).fin.ledger[L.otherIn]).toBeGreaterThanOrEqual(fee);
    expect(cash(a.g)).toBe(total);
    expect(a.to.staff.some((s) => s.id === a.star.id)).toBe(true);
    expect(a.to.staff).toHaveLength(size);
    expect(stateProblems(a.g)).toEqual([]);

    const b = offer();
    const ask = b.g.staffBids[0]!.wage;
    expect(() => renewStaff(b.g, b.star.id, 3)).toThrow();
    answerStaffBid(b.g, b.star.id, BID.match);
    expect(b.star).toMatchObject({ wage: ask, leaving: false });
    expect(b.g.staffBids).toEqual([]);

    for (const quiet of [false, true]) {
      const c = offer();
      if (quiet) {
        lapseStaffBids(c.g);
        expect(c.star.leaving).toBe(false);
        c.g.today += ST.bidDays + 1;
        lapseStaffBids(c.g);
        expect(c.g.inbox.some((i) => i.key === 'inbox.staffBidLapsed')).toBe(true);
      } else answerStaffBid(c.g, c.star.id, BID.refuse);
      expect(c.star.leaving).toBe(true);
      expect(user(c.g).staff).toContain(c.star);
      expect(() => renewStaff(c.g, c.star.id, 3)).toThrow();
    }
    expect(() => answerStaffBid(b.g, b.star.id, BID.match)).toThrow();
  });
});
