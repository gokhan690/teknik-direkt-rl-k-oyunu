/**
 * Kıta havuzu (ligler): ligi oyunda olmayan Avrupa ülkelerinin kupa kulüpleri arka planda hafif modelle yer alır.
 * Havuzlu dünyada üç kıta kupası 2026/27 düzeniyle kurulur: 36 takımlı lig aşaması, torbalı kura, beş turlu eleme.
 */
import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { stateProblems } from '../model/integrity';
import type { Cup, GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { createGame, lightNations, previewWorld } from '../sim/newGame';
import { acknowledgeSeasonEnd } from '../sim/userMatch';
import { resolveStop } from '../testkit';
import { CUP, europeShape, isContinental, phasePotList } from './cup';
import { lightRoundRobin, pottedPhase } from './schedule';
import { deriveRng } from '../core/rng';
import { fromYmd } from '../core/gameDate';
import { isListYouth } from '../world/lookup';

const OTHERS = [1, 2, 3, 4, 5];
const continental = (g: GameState): Cup[] => g.cups.filter(isContinental).sort((a, b) => a.kind - b.kind);
const shape = (g: GameState) =>
  continental(g).map((c) => ({ teams: c.groups[0]?.clubs.length ?? 0, matches: c.groupRounds, ties: c.qual?.ties.length ?? 0, pre: (c.pre ?? []).map((r) => r.size) }));

function phaseFixtures(g: GameState, cup: Cup) {
  const knockout = new Set<number>([...(cup.pre ?? []).flatMap((r) => r.fixtures), ...(cup.qual?.fixtures ?? []), ...cup.rounds.flatMap((r) => r.fixtures)]);
  return g.fixtures.filter((f) => f.cup === cup.id && !knockout.has(f.id));
}

function playUntil(g: GameState, done: () => boolean, maxWeeks = 60): void {
  // Kullanıcı maçı gibi duraklar ilerlemeyi böler: süre gün olarak sayılır.
  const deadline = g.today + maxWeeks * 7;
  while (g.today < deadline && !done()) {
    const result = advance(g, { maxDays: 7 });
    if (result.stop === 'seasonEnd') acknowledgeSeasonEnd(g);
    else resolveStop(g, result.stop);
  }
}

describe('kıta havuzu: paket', () => {
  it('27 hafif ülke, 90 kulüp; adlar benzersiz, sıralama gerçek ülke sırasından', () => {
    const light = lightNations(DEFAULT_PACK);
    expect(light).toHaveLength(27);
    const teams = light.flatMap((n) => DEFAULT_PACK.nations[n]!.light!.teams);
    expect(teams).toHaveLength(90);
    expect(new Set(teams.map((t) => t.name)).size).toBe(90);
    const leagueNames = new Set(DEFAULT_PACK.nations.flatMap((n) => n.leagues.flatMap((l) => (l.teams ?? []).map((t) => t.name))));
    expect(teams.filter((t) => leagueNames.has(t.name))).toEqual([]);
    // Altı ligli ülke ve havuz aynı sıralamayı paylaşır; sıra numaraları tekrar etmez.
    const ranks = DEFAULT_PACK.nations.filter((n) => n.coefRank !== undefined).map((n) => n.coefRank!);
    expect(ranks).toHaveLength(33);
    expect(new Set(ranks).size).toBe(33);
    expect(DEFAULT_PACK.nations.slice(0, 6).map((n) => n.coefRank)).toEqual([10, 1, 4, 3, 2, 5]);
    // Kaynak kaydı: hafif ülkelerin listesi kaynak ve tarih taşır.
    for (const n of light) {
      const record = DEFAULT_PACK.nations[n]!.light!;
      expect(DEFAULT_PACK.sources!.some((s) => s.id === record.src)).toBe(true);
      expect(record.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('katılım tablosu 2026/27 düzenini verir: 29 + 7, 13 + 12 + 11, 24 + 12; üst ve orta kupada üç ön eleme turu', () => {
    const pack = DEFAULT_PACK;
    const ranked = pack.nations.map((n, i) => ({ i, rank: n.coefRank })).filter((x) => x.rank !== undefined).sort((a, b) => a.rank! - b.rank!);
    const counts = ranked.map(({ i }) => (pack.nations[i]!.leagues[0]?.clubs ?? pack.nations[i]!.light!.teams.length));
    expect(europeShape(counts, true)).toEqual([
      // Paket 4: üst kupada üçüncü turda gerçekteki gibi 10 eşleşme (6 şampiyonlar, 4 lig yolu), orta kupada 13.
      { teams: 36, matches: 8, ties: 7, pre: [2, 6, 10] },
      { teams: 36, matches: 8, ties: 12, pre: [2, 5, 13] },
      { teams: 36, matches: 6, ties: 24, pre: [] },
    ]);
  });
});

describe('kıta havuzu: kura araçları', () => {
  it('torbalı lig aşaması: 4 × 9 torbada 8 maç (torba başına iki rakip, 4 iç 4 dış); 6 × 6 torbada 6 maç (3 iç 3 dış)', () => {
    for (const [potCount, potSize, matches] of [[4, 9, 8], [6, 6, 6]] as const) {
      for (let seed = 0; seed < 6; seed++) {
        const pots = Array.from({ length: potCount }, (_, p) => Array.from({ length: potSize }, (_, i) => p * potSize + i));
        const groupOf = (club: number) => club % 12;
        const pairings = pottedPhase(pots, matches, deriveRng('torba', seed, potCount), groupOf)!;
        expect(pairings).not.toBeNull();
        expect(pairings).toHaveLength((potCount * potSize * matches) / 2);
        const potOf = (club: number) => Math.floor(club / potSize);
        for (let club = 0; club < potCount * potSize; club++) {
          const mine = pairings.filter((p) => p.home === club || p.away === club);
          expect(mine).toHaveLength(matches);
          expect(new Set(mine.map((p) => p.round)).size).toBe(matches);
          expect(mine.filter((p) => p.home === club)).toHaveLength(matches / 2);
          const perPot = new Array<number>(potCount).fill(0);
          for (const p of mine) perPot[potOf(p.home === club ? p.away : p.home)]!++;
          expect(perPot).toEqual(new Array<number>(potCount).fill(matches / potCount));
          expect(new Set(mine.map((p) => (p.home === club ? p.away : p.home))).size).toBe(matches);
        }
        // Aynı gruptan (ülkeden) iki takım eşleşmez.
        expect(pairings.filter((p) => groupOf(p.home) === groupOf(p.away))).toEqual([]);
      }
    }
  });

  it('kıta listesi (UEFA B listesi): 2026/27 için 1 Ocak 2005 ve sonrası doğanlar listesiz oynar; sınır sezon boyunca aynıdır', () => {
    const at = (season: number) => ({ season }) as GameState;
    expect(isListYouth(at(2026), { birth: fromYmd(2005, 1, 1) })).toBe(true);
    expect(isListYouth(at(2026), { birth: fromYmd(2004, 12, 31) })).toBe(false);
    expect(isListYouth(at(2027), { birth: fromYmd(2005, 6, 1) })).toBe(false);
    expect(isListYouth(at(2027), { birth: fromYmd(2006, 1, 1) })).toBe(true);
  });

  it('hafif lig: tek sayıda takımla da herkes en az on maç oynar, iç saha sayıları eşittir', () => {
    for (let n = 2; n <= 8; n++) {
      const teams = Array.from({ length: n }, (_, i) => 100 + i);
      const { pairings, rounds } = lightRoundRobin(teams, deriveRng('hafif', n), BALANCE.cup.lightMatches);
      expect(rounds).toBeLessThanOrEqual(34);
      for (const team of teams) {
        const mine = pairings.filter((p) => p.home === team || p.away === team);
        expect(mine.length).toBeGreaterThanOrEqual(BALANCE.cup.lightMatches);
        expect(mine.filter((p) => p.home === team)).toHaveLength(mine.length / 2);
        expect(new Set(mine.map((p) => p.round)).size).toBe(mine.length);
      }
    }
  });
});

describe('kıta havuzu: yeni oyun ekranının önizlemesi dünyayla aynı sonucu verir', () => {
  const cases: [string, number[], number[], boolean][] = [
    ['yalnız benim ligim, diğerleri kupa rakibi + havuz', [0], OTHERS, true],
    ['diğerleri tamamen kapalı, havuz açık', [0], [], true],
    ['diğerleri kupa rakibi, havuz kapalı (eski düzen)', [0], OTHERS, false],
    ['diğerleri tamamen kapalı, havuz kapalı', [0], [], false],
  ];
  for (const [name, nations, background, light] of cases) {
    it(name, () => {
      const g = createGame({ seed: 'onizleme', managerName: 'Test Menajer', clubId: 0, nations, background, light });
      const preview = previewWorld(undefined, nations, background, light);
      expect(preview.clubs).toBe(g.clubs.length);
      expect(preview.poolNations).toBe(27);
      expect(preview.poolClubs).toBe(90);
      expect(g.world.light).toHaveLength(light ? 27 : 0);
      // Lig aşaması ön elemeden sonra çekilir: kura gününe kadar oynanır.
      playUntil(g, () => continental(g).every((c) => (c.groups[0]?.clubs.length ?? 0) > 0), 16);
      expect(shape(g)).toEqual(preview.cups);
      expect(stateProblems(g)).toEqual([]);
    }, 240000);
  }

  it('beklenen biçimler: havuzla 36 × 8, 36 × 8, 36 × 6; havuzsuz kupa kipi 22 × 8, 12 × 8, 10 × 6; ikisi de kapalıyken kupa yok', () => {
    const cups = (nations: number[], background: number[], light: boolean) =>
      previewWorld(undefined, nations, background, light).cups.map((c) => `${c.teams}x${c.matches}`);
    expect(cups([0], OTHERS, true)).toEqual(['36x8', '36x8', '36x6']);
    expect(cups([0, 1, 2, 3, 4, 5], [], true)).toEqual(['36x8', '36x8', '36x6']);
    expect(cups([0], OTHERS, false)).toEqual(['22x8', '12x8', '10x6']);
    expect(cups([0], [], false)).toEqual([]);
    // Büyük beş ülke kapalıyken de katılım sürer: üst iki kupa dolar, alt kupa eldeki kulüplerle kurulur.
    expect(cups([0], [], true)).toEqual(['36x8', '36x8', '24x6']);
  });
});

describe('kıta havuzu: bir sezon, kendi ligim + kupa rakipleri', () => {
  it('lig aşaması torbalarla çekilir, eleme beş turdur; ertesi sezonun katılımı sahada biten sezona bağlanır', () => {
    const g = createGame({ seed: 'E2E-KUPA', managerName: 'Test Menajer', clubId: 0, background: OTHERS, light: true });
    expect(g.clubs).toHaveLength(36 + 5 * 8 + 90);
    expect(g.world.background).toHaveLength(5 + 27);
    // Hafif ülkelerin kısa ligi: düşme, çıkma, kupa ve iş teklifi yoktur.
    for (const n of g.world.light) {
      const comps = g.comps.filter((c) => c.nation === n);
      expect(comps).toHaveLength(1);
      expect(comps[0]!.rules).toMatchObject({ promoted: 0, relegated: 0, playoff: 0 });
      expect(g.cups.some((c) => c.nation === n)).toBe(false);
    }
    playUntil(g, () => continental(g).every((c) => (c.groups[0]?.clubs.length ?? 0) > 0), 16);
    const first = continental(g);
    expect(shape(g)).toEqual([
      { teams: 36, matches: 8, ties: 7, pre: [2, 6, 10] },
      { teams: 36, matches: 8, ties: 12, pre: [2, 5, 13] },
      { teams: 36, matches: 6, ties: 24, pre: [] },
    ]);
    for (const cup of first) {
      const clubs = cup.groups[0]!.clubs;
      const fixtures = phaseFixtures(g, cup);
      const pots = phasePotList(g, cup, clubs);
      expect(pots.map((p) => p.length)).toEqual(cup.kind === CUP.contC ? [6, 6, 6, 6, 6, 6] : [9, 9, 9, 9]);
      const potOf = new Map<number, number>();
      pots.forEach((pot, i) => pot.forEach((club) => potOf.set(club, i)));
      let sameNation = 0;
      for (const club of clubs) {
        const mine = fixtures.filter((f) => f.home === club || f.away === club);
        expect(mine).toHaveLength(cup.groupRounds);
        expect(mine.filter((f) => f.home === club)).toHaveLength(cup.groupRounds / 2);
        const perPot = new Array<number>(pots.length).fill(0);
        for (const f of mine) perPot[potOf.get(f.home === club ? f.away : f.home)!]!++;
        expect(perPot).toEqual(new Array<number>(pots.length).fill(cup.groupRounds / pots.length));
        sameNation += mine.filter((f) => g.clubs[f.home]!.nation === g.clubs[f.away]!.nation).length;
      }
      expect(sameNation).toBe(0);
      // İlk sekiz doğrudan son 16'ya, 9–24 play-off turuna: beş eleme turu, final tek maç.
      expect(cup.direct).toBe(8);
      expect(cup.rounds.map((r) => r.legs)).toEqual([2, 2, 2, 2, 1]);
    }
    const season = g.season;
    playUntil(g, () => g.season > season, 60);
    expect(stateProblems(g)).toEqual([]);
    const archive = g.archive[g.archive.length - 1]!;
    const next = continental(g);
    const winners = [CUP.contA, CUP.contB, CUP.contC].map((kind) => archive.cups.find((c) => c.kind === kind)!.winner);
    expect(winners.every((id) => id >= 0)).toBe(true);
    // Unvan sahipleri: üst ve orta kupanın şampiyonu üst kupada, alt kupanın şampiyonu en az orta kupadadır.
    expect(next[0]!.clubs).toContain(winners[0]);
    expect(next[0]!.clubs).toContain(winners[1]);
    expect([...next[0]!.clubs, ...next[1]!.clubs]).toContain(winners[2]);
    // Ülkenin şampiyonu sahadaki sıralamayla gelir: Türkiye'nin lig birincisi üst kupadadır.
    const turkey = archive.comps.find((c) => g.comps[c.comp]!.nation === 0 && g.comps[c.comp]!.tier === 1)!;
    expect(next[0]!.clubs).toContain(turkey.order[0]);
    // Hafif ülkenin katılımcıları da kendi kısa liginin sırasından çıkar.
    const lightComp = g.comps.find((c) => c.nation === g.world.light[0])!;
    const lightOrder = archive.comps.find((c) => c.comp === lightComp.id)!.order;
    expect(next.flatMap((c) => c.clubs)).toContain(lightOrder[0]);
    // Kimse iki kupaya birden yazılmaz; ikinci sezonun ön elemesi de çift sayıyla kurulur.
    const all = next.flatMap((c) => c.clubs);
    expect(new Set(all).size).toBe(all.length);
    // Ülke katsayısı: her ülkenin beş sezonluk geçmişi vardır ve son sezon sahadan yazılmıştır.
    for (const n of [0, ...g.world.light]) expect(g.nations[n]!.coef.length).toBeGreaterThanOrEqual(5);
    const loaded = deserializeGame(serializeGame(g));
    expect(loaded.world).toEqual(g.world);
  }, 480000);
});
