import { describe, expect, it } from 'vitest';
import { canTakeJob, openJobs } from '../career/jobs';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { stateProblems } from '../model/integrity';
import type { Cup, GameState } from '../model/state';
import { encodeSaveFile, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { acknowledgeSeasonEnd } from '../sim/userMatch';
import { newWorldGame, resolveStop } from '../testkit';
import { CUP, isContinental, nationRanking } from './cup';

const ALL = [0, 1, 2, 3, 4, 5];
const OTHERS = [1, 2, 3, 4, 5];

/** Yalnızca Türkiye yüklü, öbür beş ülke kıta kupası rakibi olarak arka planda. */
function backgroundGame(seed: string): GameState {
  return createGame({ seed, managerName: 'Test Menajer', clubId: 0, background: OTHERS });
}

const continental = (g: GameState): Cup[] => g.cups.filter(isContinental).sort((a, b) => a.kind - b.kind);
const nationOf = (g: GameState, club: number) => g.clubs[club]!.nation;
const names = (g: GameState, clubs: readonly number[]) => clubs.map((id) => g.clubs[id]!.name).sort();

/** Kupanın lig aşaması maçları (ön eleme ve eleme turları dışındaki maçlar). */
function phaseFixtures(g: GameState, cup: Cup) {
  const knockout = new Set<number>([...(cup.qual?.fixtures ?? []), ...cup.rounds.flatMap((r) => r.fixtures)]);
  return g.fixtures.filter((f) => f.cup === cup.id && !knockout.has(f.id));
}

/**
 * Sezon sonu denetimi (talimat B9: fikstür çakışması, boş tur, aynı turnuvaya iki kez katılım). Sorunları metin
 * olarak döndürür; temiz sezonda liste boştur.
 */
function seasonProblems(g: GameState): string[] {
  const out: string[] = [];
  // 1) Fikstür çakışması: bir kulübün aynı gün iki maçı olamaz. Yer tutucu ya da oynanmamış maç kalamaz.
  const days = new Map<number, number[]>();
  for (const f of g.fixtures) {
    if (f.home < 0 || f.away < 0) out.push(`yer tutucu maç ${f.id}`);
    else if (!f.played) out.push(`oynanmamış maç ${f.id}`);
    for (const club of [f.home, f.away]) if (club >= 0) days.set(club, [...(days.get(club) ?? []), f.day]);
  }
  for (const [club, list] of days) if (new Set(list).size !== list.length) out.push(`aynı gün iki maç: kulüp ${club}`);
  // 2) Boş tur: her lig turunda bütün kulüpler birer maç oynar; her kulüp çift devreyi tamamlar.
  for (const comp of g.comps) {
    const rounds = new Map<number, number>();
    const played = new Map<number, number>();
    for (const f of g.fixtures) {
      if (f.comp !== comp.id || f.cup >= 0) continue;
      rounds.set(f.round, (rounds.get(f.round) ?? 0) + 1);
      for (const club of [f.home, f.away]) played.set(club, (played.get(club) ?? 0) + 1);
    }
    const size = comp.clubs.length;
    if (rounds.size !== (size - 1) * 2) out.push(`lig ${comp.id}: ${rounds.size} tur`);
    for (const [round, count] of rounds) if (count !== size / 2) out.push(`lig ${comp.id} tur ${round}: ${count} maç`);
    for (const club of comp.clubs) if (played.get(club) !== (size - 1) * 2) out.push(`lig ${comp.id} kulüp ${club}: ${played.get(club)} maç`);
  }
  // Kupalarda da kurası çekilmemiş ya da maçsız tur kalmaz.
  for (const cup of g.cups) {
    if (cup.winner < 0) out.push(`kupa ${cup.id}: şampiyon yok`);
    for (const round of [...(cup.qual ? [cup.qual] : []), ...cup.rounds]) {
      if (round.ties.length === 0 || round.fixtures.length !== round.ties.length * round.legs) out.push(`kupa ${cup.id}: boş tur`);
    }
  }
  // 3) Aynı turnuvaya iki kez katılım: kupada kulüp yinelenmez; iki kıta kupasında birden yalnızca üst kupanın
  // ön elemesinde elenip alt kupaya inen kulüp bulunur.
  const cont = continental(g);
  const seen = new Set<number>();
  let dropped = new Set<number>();
  for (const cup of cont) {
    if (new Set(cup.clubs).size !== cup.clubs.length) out.push(`kupa ${cup.kind}: yinelenen kulüp`);
    for (const club of cup.clubs) if (seen.has(club) && !dropped.has(club)) out.push(`iki kıta kupasında: kulüp ${club}`);
    for (const club of cup.clubs) seen.add(club);
    dropped = new Set((cup.qual?.ties ?? []).map((t) => (t.winner === t.home ? t.away : t.home)));
    // Lig aşaması: herkes aynı sayıda maç oynar, yarısı evinde; aynı ülkenin kulüpleri eşleşmez.
    const count = new Map<number, [number, number]>();
    for (const f of phaseFixtures(g, cup)) {
      if (nationOf(g, f.home) === nationOf(g, f.away)) out.push(`kupa ${cup.kind}: lig aşamasında aynı ülke ${f.home}-${f.away}`);
      count.set(f.home, [(count.get(f.home)?.[0] ?? 0) + 1, count.get(f.home)?.[1] ?? 0]);
      count.set(f.away, [count.get(f.away)?.[0] ?? 0, (count.get(f.away)?.[1] ?? 0) + 1]);
    }
    for (const [club, [home, away]] of count) {
      if (home + away !== cup.groupRounds || home !== away) out.push(`kupa ${cup.kind} kulüp ${club}: ${home} ev ${away} deplasman`);
    }
    for (const tie of cup.qual?.ties ?? []) if (nationOf(g, tie.home) === nationOf(g, tie.away)) out.push(`kupa ${cup.kind}: ön elemede aynı ülke`);
  }
  return out;
}

/** `seasons` sezon oynar; her sezon sonunda denetler, yeni sezonun kıta kupası katılımını kariyer sonuçlarıyla karşılaştırır. */
function playSeasons(g: GameState, seasons: number): { problems: string[]; shapes: string[]; career: string[] } {
  const problems: string[] = [];
  const shapes: string[] = [];
  const career: string[] = [];
  for (let done = 0, guard = 0; done < seasons && guard < 4000; guard++) {
    const result = advance(g, { maxDays: 7 });
    if (result.stop !== 'seasonEnd') {
      resolveStop(g, result.stop);
      continue;
    }
    for (const p of seasonProblems(g)) problems.push(`${g.season}: ${p}`);
    shapes.push(continental(g).map((c) => `${c.groups[0]?.clubs.length ?? 0}x${c.groupRounds}`).join(' '));
    const ended = g.season;
    acknowledgeSeasonEnd(g);
    while (g.season === ended) resolveStop(g, advance(g, { maxDays: 7 }).stop);
    // Yeni sezon: her ülkenin son sezondaki şampiyonu üst kupadadır ve ülke sırası güncel katsayıdan gelir.
    const archive = g.archive[g.archive.length - 1]!;
    const top = continental(g)[0]!;
    for (const comp of g.comps.filter((c) => c.tier === 1)) {
      const champion = archive.comps.find((s) => s.comp === comp.id)!.order[0]!;
      if (!top.clubs.includes(champion)) career.push(`${g.season}: ${comp.nation} şampiyonu üst kupada değil`);
    }
    done++;
  }
  return { problems, shapes, career };
}

describe('kıta kupalarına giriş (2026/27 erişim listesi)', () => {
  it('altı ülkeli dünyada büyük liglerin ilk dördü doğrudan lig aşamasındadır; ön elemede aynı ülke eşleşmez', () => {
    const g = newWorldGame('E2E-KUPA', 0, ALL);
    // Başlangıç ülke sırası paketteki 2026/27 sıralamasından gelir.
    expect(nationRanking(g).map((n) => g.nations[n]!.code)).toEqual(['ENG', 'ITA', 'ESP', 'GER', 'FRA', 'TUR']);
    const [top, middle, lower] = continental(g);
    const qualClubs = (cup: Cup) => cup.qual!.ties.flatMap((t) => [t.home, t.away]);
    // Üst kupa: ilk dört ülkenin önceki sezondaki ilk dört kulübü doğrudan; ön elemede yalnızca 5. ve 6. ülke.
    for (const code of ['ENG', 'ITA', 'ESP', 'GER']) {
      const nation = g.nations.find((n) => n.code === code)!.id;
      const order = g.world.prev.find((p) => p.nation === nation)!.order.slice(0, 4);
      expect(order).toHaveLength(4);
      for (const club of order) {
        expect(top!.clubs, code).toContain(club);
        expect(qualClubs(top!), code).not.toContain(club);
      }
    }
    expect(qualClubs(top!).map((c) => g.nations[nationOf(g, c)]!.code).sort()).toEqual(['FRA', 'TUR']);
    // Eski kurada dört ön eleme eşleşmesi vardı ve biri aynı ülkedendi; yenisinde hiçbir kupada aynı ülke eşleşmez.
    expect([top!, middle!, lower!].map((c) => c.qual!.ties.length)).toEqual([1, 1, 3]);
    for (const cup of [top!, middle!, lower!]) {
      for (const tie of cup.qual!.ties) expect(nationOf(g, tie.home)).not.toBe(nationOf(g, tie.away));
    }
    // Lig aşaması maç sayıları: 8 / 8 / 6 (2026/27 düzeni).
    expect([top!.groupRounds, middle!.groupRounds, lower!.groupRounds]).toEqual([8, 8, 6]);
  });

  it('ilk sezonda önceki sezonun kaynaklı sonuçları kullanılır: pakette her ülkenin sırası ve kupa şampiyonu vardır', () => {
    const g = newWorldGame('onceki-sezon', 0, ALL);
    expect(g.world.prev.map((p) => p.nation)).toEqual(ALL);
    for (const prev of g.world.prev) {
      const pack = DEFAULT_PACK.nations[prev.nation]!;
      // Paketteki adların hepsi birinci ya da ikinci ligdeki bir kulübe karşılık gelir (düşen kulüpler ikinci ligdedir).
      expect(prev.order.length, pack.code).toBeGreaterThanOrEqual(8);
      expect(new Set(prev.order).size).toBe(prev.order.length);
      for (const club of prev.order) expect(nationOf(g, club)).toBe(prev.nation);
      expect(nationOf(g, prev.cup)).toBe(prev.nation);
      // Sıra, paketteki ad sırasıyla aynıdır (birinci ligde olmayan adlar atlanır).
      const top = g.comps.find((c) => c.nation === prev.nation && c.tier === 1)!;
      const expected = pack.prev!.order.filter((name) => top.clubs.some((id) => g.clubs[id]!.name === name));
      expect(prev.order.map((id) => g.clubs[id]!.name)).toEqual(expected);
      // Önceki sezonun şampiyonu üst kupadadır.
      expect(continental(g)[0]!.clubs).toContain(prev.order[0]);
    }
  });
});

describe('yalnız Türkiye + arka planda Avrupa rakipleri', () => {
  it('hafif model: beş ülkeden sekizer kulüp, yalnızca kıta kupası için; kulüp ve oyuncu yinelenmez', () => {
    const g = backgroundGame('E2E-KUPA');
    expect(g.world).toMatchObject({ active: [0], background: OTHERS });
    expect(g.clubs).toHaveLength(36 + 5 * 8);
    // Arka plan ülkesinin tek ligi vardır; düşme, çıkma, play-off, ulusal kupa ve süper kupa yoktur.
    for (const nation of OTHERS) {
      const comps = g.comps.filter((c) => c.nation === nation);
      expect(comps).toHaveLength(1);
      expect(comps[0]!.clubs).toHaveLength(8);
      expect(comps[0]!.rules).toMatchObject({ promoted: 0, relegated: 0, playoff: 0 });
      expect(g.cups.filter((c) => c.nation === nation && !isContinental(c))).toHaveLength(0);
    }
    expect(g.cups.filter((c) => c.kind === CUP.national || c.kind === CUP.super).map((c) => c.nation)).toEqual([0, 0]);
    // Aynı kulüp ya da oyuncu iki kez üretilmez.
    expect(new Set(g.clubs.map((c) => c.name)).size).toBe(g.clubs.length);
    expect(new Set(g.players.map((p) => p.id)).size).toBe(g.players.length);
    const squads = g.clubs.flatMap((c) => c.squad);
    expect(new Set(squads).size).toBe(squads.length);
    expect(stateProblems(g)).toEqual([]);
    // Arka plan kulübü yönetilemez, iş listesine girmez.
    for (const club of g.clubs.filter((c) => c.nation !== 0)) expect(canTakeJob(g, club)).toBe(false);
    expect(openJobs(g).every((c) => c.nation === 0)).toBe(true);
    expect(() => createGame({ seed: 'x', managerName: 'x', clubId: 40 + 36, background: OTHERS })).toThrow();
  });

  it('üç kıta kupası altı ülkeli tam dünyadakiyle aynı kulüplerle kurulur', () => {
    const light = backgroundGame('E2E-KUPA');
    const full = newWorldGame('E2E-KUPA', 0, ALL);
    const shape = (g: GameState) => continental(g).map((c) => ({
      kind: c.kind, clubs: names(g, c.clubs), qual: names(g, c.qual!.ties.flatMap((t) => [t.home, t.away])), rounds: c.groupRounds, direct: c.direct,
    }));
    expect(continental(light).map((c) => c.kind)).toEqual([CUP.contA, CUP.contB, CUP.contC]);
    expect(shape(light)).toEqual(shape(full));
    // Hafif dünya tam dünyanın üçte biri kadardır (mobilde hız ve kayıt boyutu).
    expect(light.clubs.length * 2).toBeLessThan(full.clubs.length);
    expect(light.players.length * 2).toBeLessThan(full.players.length);
  });

  it('geçersiz arka plan seçimi reddedilir', () => {
    const make = (options: { nations?: number[]; background: number[] }) => () => createGame({ seed: 'x', managerName: 'x', clubId: 0, ...options });
    expect(make({ background: [0] })).toThrow(); // kendi ülkesi zaten yüklü
    expect(make({ nations: [0, 1], background: [1] })).toThrow(); // hem yüklü hem arka planda olamaz
    expect(make({ background: [99] })).toThrow();
    expect(make({ background: [1.5] })).toThrow();
    expect(make({ background: [1, 1, 2] })).not.toThrow(); // yinelenen seçim tek sayılır
  });

  it('dört sezon: fikstür çakışması, boş tur ve çift katılım yok; sonraki sezonlarda kariyer sonuçları belirler', () => {
    const g = backgroundGame('E2E-KUPA');
    const result = playSeasons(g, 4);
    expect(result.problems).toEqual([]);
    expect(result.career).toEqual([]);
    // Her sezon üç kupa da aynı düzende oynanır: 22 kulüp × 8 maç, 12 × 8, 10 × 6.
    expect(result.shapes).toEqual(Array(4).fill('22x8 12x8 10x6'));
    expect(g.season).toBe(2030);
    expect(stateProblems(g)).toEqual([]);
    // Arka plan ülkeleri küme düşürmez, kulüp sayıları değişmez.
    expect(g.clubs).toHaveLength(76);
    for (const nation of OTHERS) expect(g.comps.filter((c) => c.nation === nation).map((c) => c.clubs.length)).toEqual([8]);
    // Ülke katsayısı korunur ve işler: beş sezonluk pencere dolmuştur, sıra kupa sonuçlarından gelir.
    for (const n of nationRanking(g)) expect(g.nations[n]!.coef).toHaveLength(5);
    // Kayıt boyutu mobil bütçenin (20 MB) çok altındadır.
    expect(encodeSaveFile(serializeGame(g)).length).toBeLessThan(8_000_000);
  }, 240000);

  it('dört sezon, altı ülke yüklü (Türkiye tam, diğerleri hızlı): aynı denetimler temiz', () => {
    const g = newWorldGame('E2E-KUPA', 0, ALL, [0]);
    const result = playSeasons(g, 4);
    expect(result.problems).toEqual([]);
    expect(result.career).toEqual([]);
    expect(result.shapes).toEqual(Array(4).fill('22x8 12x8 10x6'));
    expect(stateProblems(g)).toEqual([]);
  }, 360000);
});
