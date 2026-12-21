/**
 * Kıta kupalarının biçimi ve ödülleri (V4 / D9), kıta havuzlu dünyada tek bir sezon üzerinden:
 *  - Biçim sabitlenir: üç kupada 36 takımlı tek tablo, takım başına 8 / 8 / 6 maç (yarısı içeride), kimse aynı
 *    rakiple iki kez ve kendi ülkesinden bir kulüple oynamaz; ilk 8 doğrudan son 16'ya, 9–24 play-off'a (9–16 seri
 *    başı, rövanşı içeride), 25–36 elenir; play-off'u geçenler son 16'da doğrudan çıkanlarla eşleşir.
 *  - Ödül hak edildiğinde bir kez işlenir: sezon boyunca her kulübün ödül kalemi, sonuçlardan bağımsız hesaplanan
 *    hak edişe eşittir; turnuvanın ortasında kaydedip yüklemek ödülü ikinci kez yazmaz; oynanmayan maç gelir yazmaz.
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { L } from '../finance/ledger';
import { stateProblems } from '../model/integrity';
import type { Cup, GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { resolveStop } from '../testkit';
import { CUP, isContinental } from './cup';

const C = BALANCE.cup;
const continental = (g: GameState): Cup[] => g.cups.filter(isContinental).sort((a, b) => a.kind - b.kind);

function phaseFixtures(g: GameState, cup: Cup) {
  return g.fixtures.filter((f) => f.cup === cup.id && f.round >= 1 && f.round <= cup.groupRounds);
}

/** Koşul sağlanana dek gün gün ilerler; sezon sonu durağına gelirse orada kalır (defter kapanmadan). */
function playUntil(g: GameState, done: () => boolean, maxDays = 420): void {
  for (let day = 0; day < maxDays && !done(); day++) {
    const result = advance(g, { maxDays: 1 });
    if (result.stop === 'seasonEnd') return;
    resolveStop(g, result.stop);
  }
}

/**
 * Hak edilen ödül, kulüp başına, yalnızca sonuçlardan: ön elemeye katılım, lig aşamasına katılım, lig aşamasında
 * oynanmış maçların galibiyet ve beraberlikleri, geçilen her eleme turu ve şampiyonluk.
 */
function earned(g: GameState): Map<number, number> {
  const out = new Map<number, number>();
  const add = (club: number, value: number) => out.set(club, (out.get(club) ?? 0) + value);
  // Ön eleme katılımı kulübün kupadaki ilk eşleşmesinde bir kez yazılır (V4.1 / D9.2: ön turlar dahil; bay geçen
  // oynamadığı tur için almaz). Üst kupanın ön turunda elenip alt kupanın play-off'una düşen ikinci kez almaz.
  const prePlayers = new Set<number>();
  for (const cup of continental(g)) for (const round of cup.pre ?? []) for (const tie of round.ties) prePlayers.add(tie.home).add(tie.away);
  for (const cup of continental(g)) {
    const k = cup.kind - CUP.contA;
    const paid = new Set<number>();
    for (const round of [...(cup.pre ?? []), ...(cup.qual ? [cup.qual] : [])]) {
      for (const tie of round.ties) for (const club of [tie.home, tie.away]) if (!paid.has(club) && (cup.pre || !prePlayers.has(club))) paid.add(club);
    }
    for (const club of paid) add(club, C.moneyQual[k]!);
    for (const club of cup.groups[0]?.clubs ?? []) add(club, C.moneyEntry[k]!);
    for (const f of phaseFixtures(g, cup)) {
      if (!f.played) continue;
      if (f.hg === f.ag) {
        add(f.home, C.moneyDraw[k]!);
        add(f.away, C.moneyDraw[k]!);
      } else add(f.hg > f.ag ? f.home : f.away, C.moneyWin[k]!);
    }
    cup.rounds.forEach((round, index) => {
      const last = index === cup.rounds.length - 1;
      for (const tie of round.ties) if (tie.winner >= 0) add(tie.winner, last ? C.moneyWinner[k]! : C.moneyRound[k]! * (index + 1));
    });
  }
  return out;
}

/** Ödül defteri hak edişle birebir aynı mı (kıta kupasına hiç girmeyen kulüpte ikisi de 0). */
function expectPaidOnce(g: GameState, note: string): void {
  const due = earned(g);
  const wrong: string[] = [];
  for (const club of g.clubs) {
    const want = due.get(club.id) ?? 0;
    // Sezon içinde ödül kalemine yalnızca kıta kupası geliri yazılır (lig sıralama ödülü sezon sonunda eklenir).
    if (club.fin.ledger[L.prize] !== want || club.fin.euro !== want) wrong.push(`${note} kulüp ${club.id}: defter ${club.fin.ledger[L.prize]}, sayaç ${club.fin.euro}, hak ediş ${want}`);
  }
  expect(wrong).toEqual([]);
}

describe('kıta kupaları: 36 takımlı lig aşaması ve ödüller (kıta havuzlu dünya, bir sezon)', () => {
  let g = createGame({ seed: 'd9-bicim', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5], light: true });

  it('lig aşaması: üç kupada 36 takım, takım başına 8 / 8 / 6 maç, yarısı içeride; aynı rakip ve aynı ülke yok', () => {
    // Ön eleme ödülü kura anında yazılmıştır; ön eleme oynanırken ikinci kez yazılmaz.
    expectPaidOnce(g, 'kura');
    playUntil(g, () => continental(g).every((c) => (c.groups[0]?.clubs.length ?? 0) > 0), 60);
    const cups = continental(g);
    expect(cups.map((c) => c.kind)).toEqual([CUP.contA, CUP.contB, CUP.contC]);
    expect(cups.map((c) => c.groupRounds)).toEqual([8, 8, 6]);
    for (const cup of cups) {
      expect(cup.groups).toHaveLength(1);
      const clubs = cup.groups[0]!.clubs;
      expect(clubs).toHaveLength(36);
      expect(new Set(clubs).size).toBe(36);
      const fixtures = phaseFixtures(g, cup);
      expect(fixtures).toHaveLength((36 * cup.groupRounds) / 2);
      for (const club of clubs) {
        const mine = fixtures.filter((f) => f.home === club || f.away === club);
        expect(mine).toHaveLength(cup.groupRounds);
        expect(mine.filter((f) => f.home === club)).toHaveLength(cup.groupRounds / 2);
        // Kimse aynı rakiple iki kez oynamaz; her maç gününde bir maçı vardır; iki maç aynı güne düşmez.
        expect(new Set(mine.map((f) => (f.home === club ? f.away : f.home))).size).toBe(cup.groupRounds);
        expect(new Set(mine.map((f) => f.round)).size).toBe(cup.groupRounds);
        expect(new Set(mine.map((f) => f.day)).size).toBe(cup.groupRounds);
      }
      expect(fixtures.filter((f) => g.clubs[f.home]!.nation === g.clubs[f.away]!.nation)).toEqual([]);
      // Eleme: ilk 8 doğrudan, 16 takım play-off (8 eşleşme), son 16, çeyrek final, yarı final, tek maçlı final.
      expect(cup.direct).toBe(8);
      expect(cup.rounds.map((r) => r.fixtures.length / r.legs)).toEqual([8, 8, 4, 2, 1]);
      expect(cup.rounds.map((r) => r.legs)).toEqual([2, 2, 2, 2, 1]);
    }
    // Bir kulüp iki kupanın lig aşamasında birden yer almaz.
    const all = cups.flatMap((c) => c.groups[0]!.clubs);
    expect(new Set(all).size).toBe(all.length);
    expectPaidOnce(g, 'lig aşaması kurası');
  }, 240_000);

  it('lig aşamasının ortasında kaydet → yükle: ödül ikinci kez yazılmaz, oynanmayan maç gelir yazmaz', () => {
    const top = continental(g)[0]!;
    playUntil(g, () => phaseFixtures(g, top).filter((f) => f.played).length >= (36 * 3) / 2, 200);
    expect(phaseFixtures(g, top).some((f) => !f.played)).toBe(true);
    expectPaidOnce(g, 'lig aşaması ortası');
    const before = g.clubs.map((c) => [c.fin.ledger[L.prize], c.fin.euro, c.fin.balance]);
    g = deserializeGame(serializeGame(g));
    expect(g.clubs.map((c) => [c.fin.ledger[L.prize], c.fin.euro, c.fin.balance])).toEqual(before);
    expectPaidOnce(g, 'yükleme sonrası');
  }, 240_000);

  it('lig aşaması bitti: ilk 8 doğrudan, 9–16 seri başı (rövanş içeride) 17–24 ile eşleşir, 25–36 elenir', () => {
    playUntil(g, () => continental(g).every((c) => c.rounds[0]!.ties.length > 0), 300);
    for (const cup of continental(g)) {
      const order = cup.groups[0]!.table.map((r) => r.club);
      expect(order).toHaveLength(36);
      expect(cup.groups[0]!.table.every((r) => r.p === cup.groupRounds)).toBe(true);
      expect([...cup.byes].sort((a, b) => a - b)).toEqual(order.slice(0, 8).sort((a, b) => a - b));
      const playoff = cup.rounds[0]!;
      expect(playoff.ties).toHaveLength(8);
      const seeded = new Set(order.slice(8, 16));
      const unseeded = new Set(order.slice(16, 24));
      for (const tie of playoff.ties) {
        // İlk maç seri başı olmayanın sahasında, rövanş seri başının sahasındadır.
        expect(unseeded.has(tie.home)).toBe(true);
        expect(seeded.has(tie.away)).toBe(true);
        expect(g.fixtures[tie.fixture]!.home).toBe(tie.home);
        expect(g.fixtures[tie.second]!.home).toBe(tie.away);
      }
      const inPlayoff = playoff.ties.flatMap((t) => [t.home, t.away]);
      expect(new Set(inPlayoff).size).toBe(16);
      // 25–36: ne play-off'ta ne de doğrudan çıkanlar arasında.
      for (const club of order.slice(24)) {
        expect(inPlayoff).not.toContain(club);
        expect(cup.byes).not.toContain(club);
      }
    }
    expectPaidOnce(g, 'lig aşaması sonu');
  }, 480_000);

  it('eleme: play-off ilk maçından sonra kaydet → yükle ödül yazmaz; son 16\'da doğrudan çıkanlar play-off\'u geçenlerle eşleşir', () => {
    const top = continental(g)[0]!;
    playUntil(g, () => g.fixtures[continental(g)[0]!.rounds[0]!.ties[0]!.fixture]!.played, 60);
    expect(top.id).toBe(continental(g)[0]!.id);
    // İlk maç turu belirlemez: tur primi rövanştan önce yazılmaz.
    expect(continental(g)[0]!.rounds[0]!.ties.every((t) => t.winner < 0)).toBe(true);
    expectPaidOnce(g, 'play-off ilk maç');
    g = deserializeGame(serializeGame(g));
    expectPaidOnce(g, 'play-off arası yükleme');
    playUntil(g, () => continental(g).every((c) => c.rounds[1]!.ties.length > 0), 60);
    for (const cup of continental(g)) {
      const winners = new Set(cup.rounds[0]!.ties.map((t) => t.winner));
      const byes = new Set(cup.byes);
      for (const tie of cup.rounds[1]!.ties) {
        // Doğrudan çıkan rövanşı içeride oynar.
        expect(winners.has(tie.home)).toBe(true);
        expect(byes.has(tie.away)).toBe(true);
      }
    }
    expectPaidOnce(g, 'son 16 kurası');
  }, 480_000);

  it('sezonun sonu: üç kupa da biter; her kulübün ödül kalemi hak edişine eşittir ve toplam tutar', () => {
    playUntil(g, () => continental(g).every((c) => c.winner >= 0), 200);
    const cups = continental(g);
    expect(cups.every((c) => c.winner >= 0)).toBe(true);
    expectPaidOnce(g, 'final sonrası');
    const due = earned(g);
    let total = 0;
    for (const value of due.values()) total += value;
    let ledger = 0;
    for (const club of g.clubs) ledger += club.fin.ledger[L.prize]!;
    expect(ledger).toBe(total);
    // Ödül alan kulüp sayısı: üç kupaya (ön eleme dahil) katılan herkes.
    const entrants = new Set(cups.flatMap((c) => [...c.clubs, ...(c.groups[0]?.clubs ?? [])]));
    expect(due.size).toBe(entrants.size);
    // Şampiyonlar: finalin primi tam bir kez.
    for (const cup of cups) {
      const k = cup.kind - CUP.contA;
      const final = cup.rounds[cup.rounds.length - 1]!;
      expect(final.ties).toHaveLength(1);
      expect(final.ties[0]!.winner).toBe(cup.winner);
      expect(due.get(cup.winner)!).toBeGreaterThanOrEqual(C.moneyEntry[k]! + C.moneyWinner[k]!);
    }
    expect(stateProblems(g)).toEqual([]);
    // Bitmiş turnuvada yükleme de ödül yazmaz.
    const loaded = deserializeGame(serializeGame(g));
    expectPaidOnce(loaded, 'sezon sonu yükleme');
  }, 480_000);

  it('sezon devri: biten sezonun ödülü yeni sezona ikinci kez yazılmaz; yeni sezonun sayacı yalnızca yeni kuranın hak edişidir', () => {
    const season = g.season;
    const old = earned(g);
    for (let day = 0; day < 200 && g.season === season; day++) {
      const result = advance(g, { maxDays: 1 });
      resolveStop(g, result.stop);
    }
    expect(g.season).toBe(season + 1);
    const wrong: string[] = [];
    // Yeni sezonun kupaları kurulmuş olabilir (ön eleme kurası ödülü kura anında yazılır): sayaç ona eşit olmalı.
    const fresh = earned(g);
    for (const club of g.clubs) {
      const was = old.get(club.id) ?? 0;
      const now = fresh.get(club.id) ?? 0;
      if (club.fin.prevEuro !== was) wrong.push(`kulüp ${club.id}: geçen sezon sayacı ${club.fin.prevEuro}, hak ediş ${was}`);
      if (club.fin.euro !== now) wrong.push(`kulüp ${club.id}: yeni sezon sayacı ${club.fin.euro}, yeni hak ediş ${now}`);
      // Geçen sezonun defterinde kıta ödülü tam bir kez (lig sıralama ödülü de aynı kalemde olabilir: alt sınır).
      if (club.fin.prev[L.prize]! < was) wrong.push(`kulüp ${club.id}: geçen sezon ödül kalemi ${club.fin.prev[L.prize]} < ${was}`);
    }
    expect(wrong).toEqual([]);
    const loaded = deserializeGame(serializeGame(g));
    expect(loaded.clubs.map((c) => [c.fin.euro, c.fin.prevEuro])).toEqual(g.clubs.map((c) => [c.fin.euro, c.fin.prevEuro]));
  }, 480_000);
});
