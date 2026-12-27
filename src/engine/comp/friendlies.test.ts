import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd, toYmd } from '../core/gameDate';
import { clubMatches, FRIENDLY_ID, fixtureById, isFriendly, nextMatchOf } from '../model/friendly';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { createGame } from '../sim/newGame';
import { newGame, play } from '../testkit';
import { firstOfficialDays, friendlyDays, scheduleFriendlies } from './friendlies';

const gamesOf = (g: GameState, club: number) => g.friendlies.filter((f) => f.home === club || f.away === club);

/** Takvim kuralı: çakışma yok, resmî maçtan önce yeterli dinlenme, hazırlık maçları arasında da en az dinlenme. */
function checkCalendar(g: GameState): void {
  const first = firstOfficialDays(g);
  for (const club of g.clubs) {
    const mine = gamesOf(g, club.id);
    mine.forEach((f, i) => {
      expect(f.day).toBeGreaterThan(g.today);
      expect(first[club.id]! - f.day).toBeGreaterThanOrEqual(BALANCE.friendly.before);
      if (i > 0) expect(f.day - mine[i - 1]!.day).toBeGreaterThanOrEqual(BALANCE.rest.minGap);
    });
    expect(new Set(mine.map((f) => (f.home === club.id ? f.away : f.home))).size, `aynı rakip ${club.id}`).toBe(mine.length);
    const homes = mine.filter((f) => f.home === club.id).length;
    if (mine.length === BALANCE.friendly.days.length) expect([1, 2, 3], `ev sahipliği ${club.id}`).toContain(homes);
  }
}

describe('hazırlık maçı takvimi', () => {
  it('turlar temmuz ve ağustos başındadır; dört turun arası dinlenme kuralına uyar', () => {
    expect(friendlyDays(2026).map((d) => toYmd(d))).toEqual([
      { year: 2026, month: 7, day: 11 }, { year: 2026, month: 7, day: 21 }, { year: 2026, month: 7, day: 29 }, { year: 2026, month: 8, day: 6 },
    ]);
    for (let y = 2026; y < 2046; y++) {
      const days = friendlyDays(y);
      expect(days[0]!).toBeGreaterThan(fromYmd(y, 7, 1));
      expect(days[3]!).toBeLessThan(fromYmd(y, 8, 14));
    }
  });

  it('tek ülkede her kulüp 3 ya da 4 maç oynar; takvim çakışmasızdır', () => {
    for (const seed of ['hazirlik-1', 'hazirlik-2']) {
      const g = newGame(seed, 9);
      expect(stateProblems(g)).toEqual([]);
      checkCalendar(g);
      for (const club of g.clubs) expect([3, 4]).toContain(gamesOf(g, club.id).length);
    }
  });

  it('çok ülkede kıta ön elemesi ve süper kupa oynayan kulüpler de çakışmaz; ilk resmî maçı ağustosta olan etkin lig kulüpleri 3–4 maç oynar', () => {
    const g = createGame({ seed: 'hazirlik-1', managerName: 'Test Menajer', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });
    checkCalendar(g);
    const active = g.clubs.filter((c) => g.world.active.includes(c.nation));
    expect(active.length).toBeGreaterThan(30);
    // Temmuzda ön eleme oynayan ya da süper kupası bu yüzden öne alınan kulübün hazırlığı kısalır (Paket 4): ilk resmî maçına
    // en az `before` gün kalan turların hepsini oynar (tek kalan kulüp bir tur boş geçebilir).
    const first = firstOfficialDays(g);
    const early = active.filter((c) => first[c.id]! < fromYmd(g.season, 8, 5));
    expect(early.length).toBeLessThanOrEqual(2);
    for (const club of early) {
      const open = friendlyDays(g.season).filter((day) => day + BALANCE.friendly.before <= first[club.id]!).length;
      expect(open, club.name).toBeGreaterThanOrEqual(1);
      expect([open - 1, open], club.name).toContain(gamesOf(g, club.id).length);
    }
    for (const club of active) if (!early.includes(club)) expect([3, 4], club.name).toContain(gamesOf(g, club.id).length);
    // Kullanıcı ile aynı ligdeki kulüpler aynı sayıda ya da bir eksik oynar: kimseye fazladan maç yoktur.
    for (const club of g.clubs) expect(gamesOf(g, club.id).length).toBeLessThanOrEqual(BALANCE.friendly.days.length);
  });

  it('kurası sonra çekilen kıta ön eleme maçlarıyla da çakışmaz (oynanmış takvimde ölçülür)', () => {
    const g = createGame({ seed: 'hazirlik-1', managerName: 'Test Menajer', clubId: 9, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });
    const friendlies = [...g.friendlies];
    play(g, 50);
    expect(friendlies.every((f) => f.played)).toBe(true);
    const first = firstOfficialDays(g);
    for (const f of friendlies) for (const id of [f.home, f.away]) expect(first[id]! - f.day, g.clubs[id]!.name).toBeGreaterThanOrEqual(BALANCE.friendly.before);
  }, 120_000);

  it('aynı tohum aynı takvimi verir, tohum değişince eşleşmeler değişir; resmî fikstür değişmez', () => {
    const a = newGame('hazirlik-3', 0);
    const b = newGame('hazirlik-3', 0);
    expect(b.friendlies).toEqual(a.friendlies);
    expect(newGame('hazirlik-4', 0).friendlies).not.toEqual(a.friendlies);
    // Yeniden kurmak başka hiçbir şeyi oynatmaz (kendi RNG akışı).
    const before = JSON.stringify({ ...a, friendlies: [] });
    scheduleFriendlies(a);
    expect(a.friendlies).toEqual(b.friendlies);
    expect(JSON.stringify({ ...a, friendlies: [] })).toBe(before);
  });

  it('kullanıcının kulübü eşleşmede ayrıcalıklı değildir: takvim kullanıcının kulübünden bağımsızdır', () => {
    expect(newGame('hazirlik-5', 3).friendlies).toEqual(newGame('hazirlik-5', 30).friendlies);
  });

  it('kimlikler ayrı aralıktadır; ortak okumalar iki listeyi gün sırasıyla verir', () => {
    const g = newGame('hazirlik-1', 9);
    g.friendlies.forEach((f, i) => expect(f.id).toBe(FRIENDLY_ID + i));
    expect(g.fixtures.some((f) => isFriendly(f))).toBe(false);
    expect(fixtureById(g, FRIENDLY_ID)).toBe(g.friendlies[0]);
    expect(fixtureById(g, 0)).toBe(g.fixtures[0]);
    const mine = clubMatches(g, 9);
    expect(isFriendly(mine[0]!)).toBe(true);
    for (let i = 1; i < mine.length; i++) expect(mine[i]!.day).toBeGreaterThan(mine[i - 1]!.day);
    expect(nextMatchOf(g, 9)).toBe(mine[0]);
    play(g, 80);
    expect(isFriendly(nextMatchOf(g, 9)!)).toBe(false);
  });
});
