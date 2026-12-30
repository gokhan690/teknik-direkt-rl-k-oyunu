/**
 * Avrupa dışı kıta kupaları (şema v27): katılım yerleri, kura, eleme düzeni, uzatma kuralı, ödül ve ikinci sezon. Üç kupa da kendi liginden bir
 * kulüple, yalnız o lig açıkken oynanır. Ödül denetimi Avrupa kupalarındakiyle aynıdır: hak ediş yalnız sonuçlardan yeniden hesaplanır.
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { L } from '../finance/ledger';
import { stateProblems } from '../model/integrity';
import type { Cup, GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { deriveRng } from '../core/rng';
import { advance } from '../sim/advance';
import { setupMatch } from '../sim/matchday';
import { createGame, previewClubs } from '../sim/newGame';
import { hashGame } from '../sim/queries';
import { quickMatch } from '../sim/quick';
import { resolveStop } from '../testkit';
import { cupRulesView } from '../views/cupRules';
import { CUP, playsExtraTime, regionEntrants, tieContext } from './cup';
import { contIndex, REGION_CUPS, regionOf, type RegionCup } from './regions';

const C = BALANCE.cup;
const cupOf = (g: GameState, region: RegionCup): Cup => g.cups.find((c) => c.nation < 0 && c.kind === region.kind)!;
const codeOf = (g: GameState, id: number): string => g.nations[g.clubs[id]!.nation]!.code;

/** Kupanın ev sahibi ligi açık, kullanıcı o ligden kupaya giren ilk kulübün başında. */
function start(region: RegionCup): GameState {
  const choices = previewClubs('bolge').filter((c) => c.nationCode === region.host);
  const pick = choices[0]!;
  const probe = createGame({ seed: 'bolge', managerName: 'Test', clubId: pick.id, nations: [pick.nation] });
  // Seçim listesindeki kimlik paketin, oyundaki kimlik o dünyanın sırasıdır: kulüp adıyla bulunur.
  const name = probe.clubs[cupOf(probe, region).clubs.find((id) => codeOf(probe, id) === region.host)!]!.name;
  return createGame({ seed: 'bolge', managerName: 'Test', clubId: choices.find((c) => c.name === name)!.id, nations: [pick.nation] });
}

/** Sezon sonu durağına kadar oynar (defter kapanmadan orada kalır). */
function toSeasonEnd(g: GameState, each?: () => void): void {
  for (let guard = 0; guard < 500; guard++) {
    g.clubs[g.user.clubId]!.board.confidence = 70;
    const { stop } = advance(g, { maxDays: 1 });
    each?.();
    if (stop === 'seasonEnd') return;
    resolveStop(g, stop);
  }
  throw new Error('sezon bitmedi');
}

/** Sonuçlardan hesaplanan hak ediş: katılım, grup / tablo maçları, çıkılan her eleme turu ve şampiyonluk. */
function earned(cup: Cup, fixtures: GameState['fixtures']): Map<number, number> {
  const k = contIndex(cup.kind);
  const out = new Map<number, number>();
  const add = (club: number, value: number) => out.set(club, (out.get(club) ?? 0) + value);
  for (const id of cup.clubs) add(id, C.moneyEntry[k]!);
  for (const f of fixtures) {
    if (f.cup !== cup.id || !f.played || f.round < 1 || f.round > cup.groupRounds) continue;
    if (f.hg === f.ag) for (const id of [f.home, f.away]) add(id, C.moneyDraw[k]!);
    else add(f.hg > f.ag ? f.home : f.away, C.moneyWin[k]!);
  }
  cup.rounds.forEach((round, index) => {
    for (const tie of round.ties) for (const id of [tie.home, tie.away]) add(id, C.moneyReach[k - 3]![index]!);
  });
  add(cup.winner, C.moneyWinner[k]!);
  return out;
}

describe.each(REGION_CUPS.map((r) => [r.host, r] as const))('kıta kupası: ev sahibi %s', (_host, region) => {
  const game = start(region);
  const mails: string[] = [];
  const cup = cupOf(game, region);
  const legs = (index: number) => cup.rounds[index]!.legs;
  const opening = [...cup.clubs];
  toSeasonEnd(game, () => {
    for (const item of game.inbox) if (item.key.startsWith('inbox.cup') && !mails.includes(item.key)) mails.push(item.key);
  });

  it('16 kulüp, yerler ülke ülke tabloya uyar; ilk sezon paketteki geçen sezon sırası geçerlidir', () => {
    expect(opening).toHaveLength(16);
    for (const [code, count] of region.slots) expect(opening.filter((id) => codeOf(game, id) === code), code).toHaveLength(count);
    const host = game.nations.findIndex((n) => n.code === region.host);
    const prev = game.world.prev.find((p) => p.nation === host)!.order;
    const mine = opening.filter((id) => codeOf(game, id) === region.host);
    // Son yer(ler) ulusal kupa şampiyonunun olabilir; ondan öncekiler sırayla gelir.
    for (const id of prev.slice(0, mine.length - 1)) expect(mine).toContain(id);
    expect(game.cups.filter((c) => c.nation < 0)).toHaveLength(1);
  });

  it('ilk aşama: takım başına maç sayısı, iç saha dengesi ve rakipler doğru; aynı ülkenin kulüpleri olabildiğince ayrıdır', () => {
    const stage = game.fixtures.filter((f) => f.cup === cup.id && f.round >= 1 && f.round <= region.matches);
    expect(stage.every((f) => f.played)).toBe(true);
    if (region.form === 'knockout') {
      expect(stage).toEqual([]);
      expect(cup.groups).toEqual([]);
      expect(cup.rounds.map((r) => r.ties.length)).toEqual([8, 4, 2, 1]);
      return;
    }
    expect(cup.rounds.map((r) => r.ties.length)).toEqual([4, 2, 1]);
    for (const id of cup.clubs) {
      const own = stage.filter((f) => f.home === id || f.away === id);
      expect(own).toHaveLength(region.matches);
      expect(own.filter((f) => f.home === id)).toHaveLength(region.matches / 2);
      const rivals = new Set(own.map((f) => (f.home === id ? f.away : f.home)));
      expect(rivals.size).toBe(region.form === 'groups' ? 3 : region.matches);
      if (region.form === 'table') for (const r of rivals) expect(codeOf(game, r)).not.toBe(codeOf(game, id));
    }
    if (region.form === 'groups') {
      expect(cup.groups.map((g) => g.clubs.length)).toEqual([4, 4, 4, 4]);
      for (const g of cup.groups) for (const [code] of region.slots) expect(g.clubs.filter((id) => codeOf(game, id) === code).length).toBeLessThanOrEqual(2);
    } else expect(cup.groups.map((g) => g.clubs.length)).toEqual([16]);
  });

  it('eleme: son maçtan öncesi çift maç, final tek maç; üstte bitiren rövanşı içeride oynar, elenen geri dönmez, kupanın sahibi vardır', () => {
    cup.rounds.forEach((_, i) => expect(legs(i), `${i}. tur`).toBe(i === cup.rounds.length - 1 ? 1 : 2));
    let alive = region.form === 'knockout' ? new Set(cup.clubs) : new Set<number>();
    if (region.form === 'table') {
      const order = cup.groups[0]!.table.map((r) => r.club);
      alive = new Set(order.slice(0, 8));
      // Tabloda 1–8, 2–7 …: üstteki rövanşı içeride oynar (ilk maçın deplasman takımıdır).
      for (const tie of cup.rounds[0]!.ties) {
        expect(order.indexOf(tie.home) + order.indexOf(tie.away)).toBe(7);
        expect(order.indexOf(tie.away)).toBeLessThan(order.indexOf(tie.home));
      }
    } else if (region.form === 'groups') {
      alive = new Set(cup.groups.flatMap((g) => g.table.slice(0, 2).map((r) => r.club)));
      for (const tie of cup.rounds[0]!.ties) {
        const at = (id: number) => cup.groups.findIndex((g) => g.clubs.includes(id));
        expect(at(tie.home)).not.toBe(at(tie.away));
        expect(cup.groups[at(tie.away)]!.table[0]!.club).toBe(tie.away);
      }
    }
    for (const round of cup.rounds) {
      const next = new Set<number>();
      for (const tie of round.ties) {
        expect(alive.has(tie.home) && alive.has(tie.away)).toBe(true);
        expect([tie.home, tie.away]).toContain(tie.winner);
        next.add(tie.winner);
      }
      alive = next;
    }
    expect([...alive]).toEqual([cup.winner]);
  });

  it('uzatma: Güney Amerika’da final öncesinde yok (doğrudan penaltılar), ötekilerde her turda var', () => {
    const last = cup.groupRounds + cup.rounds.length;
    for (let round = cup.groupRounds + 1; round <= last; round++) expect(playsExtraTime(cup, round), String(round)).toBe(region.extra === 'all' || round === last);
    const second = game.fixtures[cup.rounds[0]!.ties[0]!.second]!;
    const first = game.fixtures[cup.rounds[0]!.ties[0]!.fixture]!;
    // Uzatma olsun olmasın rövanş ilk maçın skoruyla oynanır: iki takım da turdaki durumu bilir.
    expect(tieContext(game, second)).toEqual([first.ag, first.hg]);
    const final = game.fixtures[cup.rounds[cup.rounds.length - 1]!.ties[0]!.fixture]!;
    expect(tieContext(game, final)).toEqual([0, 0]);
    const ms = setupMatch(game, second, false, [true, true]);
    expect(ms.tieAgg).toEqual([first.ag, first.hg]);
    expect(ms.noExtra ?? false).toBe(region.extra !== 'all');
    expect(setupMatch(game, final, false, [true, true]).noExtra ?? false).toBe(false);
    // Hızlı model de aynı kuralı uygular: toplam skor eşitse uzatma ya oynanır ya da maç 90 dakikada biter.
    let level = 0;
    for (let i = 0; i < 60; i++) {
      const { match } = quickMatch(game, second, deriveRng('uzatma', 'quick', i));
      const early = match.goals.map((list) => list.filter((m) => m < 90).length);
      const even = early[0]! + first.ag === early[1]! + first.hg;
      if (even) level++;
      expect(match.reg.length, String(i)).toBe(even && region.extra === 'all' ? 2 : 0);
      expect(match.end, String(i)).toBe(even && region.extra === 'all' ? 120 : 90);
    }
    expect(level).toBeGreaterThan(0);
  });

  it('kural sayfası: ön elemesi olmayan kupada ön eleme cümlesi yazılmaz', () => {
    const bans = cupRulesView(game, cup).rows.find((row) => row.key === 'bans')!;
    expect(bans.values).toMatchObject({ wipeQual: 0, yellow: C.yellowLimit[region.kind]! });
  });

  it('ödül hak edildiği kadar ve bir kez yazılır; kupaya girmeyen kulüp almaz', () => {
    const due = earned(cup, game.fixtures);
    for (const club of game.clubs) expect(club.fin.euro, club.name).toBe(due.get(club.id) ?? 0);
    expect(game.clubs[cup.winner]!.fin.ledger[L.prize]!).toBeGreaterThanOrEqual(due.get(cup.winner)!);
    expect(due.get(cup.winner)!).toBeGreaterThan(C.moneyWinner[contIndex(cup.kind)]!);
  });

  it('kullanıcı kupadan haberdar olur: kura ve aşama sonu gelen kutusuna düşer', () => {
    expect(mails).toContain(region.form === 'groups' ? 'inbox.cupGroupDraw' : region.form === 'table' ? 'inbox.cupPhaseDraw' : 'inbox.cupDrawLegs');
    if (region.form === 'table') expect(mails.some((key) => key === 'inbox.cupTableThrough' || key === 'inbox.cupTableOut')).toBe(true);
  });

  it('ikinci sezon: yerler oynanan ligin sırasıyla dolar, son şampiyon kupadadır; kayıt açılıp kapanır', () => {
    const winner = cup.winner;
    const season = game.season;
    for (let guard = 0; guard < 30 && game.season === season; guard++) resolveStop(game, advance(game, { maxDays: 7 }).stop);
    expect(game.season).toBe(season + 1);
    const next = cupOf(game, region);
    expect(regionOf(next)).toBe(region);
    const archive = game.archive[game.archive.length - 1]!;
    expect([...next.clubs].sort((a, b) => a - b)).toEqual([...regionEntrants(game, region, archive)].sort((a, b) => a - b));
    expect(next.clubs).toContain(winner);
    const host = game.nations.findIndex((n) => n.code === region.host);
    const league = archive.comps.find((c) => game.comps[c.comp]!.nation === host)!;
    // Ligin şampiyonu (iki konferanslı ligde play-off'u kazanan) ve ulusal kupanın sahibi de kupadadır.
    expect(next.clubs).toContain(league.champ ?? league.order[0]!);
    expect(next.clubs).toContain(archive.cups.find((c) => c.nation === host && c.kind === CUP.national)!.winner);
    for (const [code, count] of region.slots) expect(next.clubs.filter((id) => codeOf(game, id) === code), code).toHaveLength(count);
    // Son yeri ligden alan kupa sahibi, dışarıda kalan öbür kupa sahibine yer açmak için düşmez: ikisi de kupadadır.
    const count = region.slots.find(([code]) => code === region.host)![1];
    const last = league.order[count - 1]!;
    const outside = league.order[league.order.length - 1]!;
    const won = (national: number, holder: number) => ({
      ...archive, comps: archive.comps.map((c) => (c === league ? { ...c, champ: undefined } : c)),
      cups: archive.cups.map((c) => (c.nation === host && c.kind === CUP.national ? { ...c, winner: national } : c.nation < 0 && c.kind === region.kind ? { ...c, winner: holder } : c)),
    }) as typeof archive;
    for (const [national, holder] of [[last, outside], [outside, last]] as const) {
      const picked = regionEntrants(game, region, won(national, holder)).filter((id) => codeOf(game, id) === region.host);
      expect(picked).toHaveLength(count);
      expect(picked).toEqual([...league.order.slice(0, count - 2), outside, last]);
    }
    expect(stateProblems(game)).toEqual([]);
    expect(hashGame(deserializeGame(serializeGame(game)))).toBe(hashGame(game));
  });
}, 120_000);
