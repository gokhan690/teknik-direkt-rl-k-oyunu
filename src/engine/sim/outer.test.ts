/** Avrupa dışı liglerle kariyer: kendi liginde, ulusal kupasında (şema v26) ve kendi kıtasının kupasında (şema v27) oynar; Avrupa kupalarına ve milli eleme grubuna girmez. */

import { describe, expect, it } from 'vitest';
import { canTakeJob, takeJob } from '../career/jobs';
import { dismiss } from '../career/managers';
import { CUP } from '../comp/cup';
import { isEuropean, REGION_CUPS } from '../comp/regions';
import { OUTER_ALL, OUTER_NATIONS, poolNations } from '../datapack/outer';
import { P, POS_NATURAL } from '../model/attrs';
import { intlNationCount } from '../world/pack';
import { stateProblems } from '../model/integrity';
import type { GameState } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { resolveStop } from '../testkit';
import { advance } from './advance';
import { createGame, previewClubs, previewWorld } from './newGame';
import { hashGame, runQuery } from './queries';

const [BRA, USA, KSA] = OUTER_NATIONS as [number, number, number];
const choices = previewClubs('dis');
const first = (nation: number) => choices.find((c) => c.nation === nation)!.id;

function season(game: GameState): void {
  const from = game.season;
  for (let guard = 0; guard < 500 && game.season === from; guard++) {
    game.clubs[game.user.clubId]!.board.confidence = 70;
    resolveStop(game, advance(game, { maxDays: 7 }).stop);
  }
  expect(game.season).toBe(from + 1);
}

describe('Avrupa dışı liglerle kariyer', () => {
  it('yalnız seçilince gelir: açılmayan dünyada kulüp, oyuncu ve ülke listesi eskisidir; açılan lig yalnız kendi kupasının rakiplerini getirir', () => {
    const plain = createGame({ seed: 'dis', managerName: 'T', clubId: 0 });
    expect(plain.world.outer).toEqual([]);
    expect(plain.clubs.every((c) => !OUTER_ALL.includes(c.nation))).toBe(true);
    expect(plain.cups.filter((c) => c.nation < 0)).toEqual([]);
    const open = createGame({ seed: 'dis', managerName: 'T', clubId: 0, nations: [0, KSA] });
    const pools = poolNations([KSA]);
    expect(pools).toHaveLength(4);
    expect(open.world.outer).toEqual([...pools, KSA].sort((a, b) => a - b));
    expect(open.world.light).toEqual(pools);
    expect(open.world.background).toEqual(pools);
    expect(open.clubs.filter((c) => c.nation === KSA)).toHaveLength(18);
    expect(open.clubs.filter((c) => pools.includes(c.nation))).toHaveLength(11);
    // Kulüpler seçilebilir listeye girmez, yönetilemez.
    expect(choices.some((c) => pools.includes(c.nation))).toBe(false);
    // Türk kulüpleri iki dünyada da aynı kulüplerdir.
    expect(open.clubs.filter((c) => c.nation === 0).map((c) => `${c.name}:${c.rep}`)).toEqual(plain.clubs.map((c) => `${c.name}:${c.rep}`));
    expect(stateProblems(open)).toEqual([]);
  });

  it('hafif kıta ligi olamaz ve Avrupa kupaları için sayılmaz; önizleme açılan liglerin kupalarını ve getirdikleri kulüpleri sayar', () => {
    expect(() => createGame({ seed: 'dis', managerName: 'T', clubId: 0, nations: [0], background: [KSA] })).toThrow();
    const all = previewWorld(undefined, [0, BRA, USA, KSA], [], false);
    expect(all.cups).toEqual([]);
    expect(all.regions).toEqual([{ kind: 7, teams: 16, pool: 11 }, { kind: 8, teams: 16, pool: 12 }, { kind: 9, teams: 16, pool: 9 }]);
    const none = previewWorld(undefined, [0], [], false);
    expect(none.regions).toEqual([]);
    expect(all.clubs - none.clubs).toBe(18 + 20 + 30 + 11 + 12 + 9);
    const open = createGame({ seed: 'dis', managerName: 'T', clubId: 0, nations: [0, BRA, USA, KSA] });
    expect(open.clubs).toHaveLength(all.clubs);
    // Havuz kulüplerinin kadrosu oynanabilir: kayıtlı oyuncular yetmezse (ikinci kalecisi bilinmeyen kulüp) yedekler üretilir.
    const keepers = new Map<number, number>();
    for (const p of open.players) if (p.clubId !== null && p.pos[P.GK]! >= POS_NATURAL) keepers.set(p.clubId, (keepers.get(p.clubId) ?? 0) + 1);
    for (const c of open.clubs.filter((x) => open.world.background.includes(x.nation))) {
      expect(keepers.get(c.id) ?? 0, c.name).toBeGreaterThanOrEqual(2);
      expect(c.squad.length, c.name).toBeGreaterThanOrEqual(20);
    }
  });

  for (const [name, nation, clubs, rounds] of [['Suudi', KSA, 18, 34], ['Brezilya', BRA, 20, 38], ['ABD', USA, 30, 34]] as const) {
    it(`${name} kulübüyle bir sezon: ${rounds} hafta, küme düşme yok, ulusal kupa ve kıta kupası sahibini bulur, kayıt açılıp kapanır`, () => {
      const game = createGame({ seed: 'dis', managerName: 'T', clubId: first(nation), nations: [nation], light: false });
      const comp = game.comps[0]!;
      expect(game.comps).toHaveLength(1 + poolNations([nation]).length);
      expect(comp.clubs).toHaveLength(clubs);
      expect(game.clubs[game.user.clubId]!.nation).toBe(nation);
      expect(stateProblems(game)).toEqual([]);
      for (const view of ['shell', 'home', 'inbox', 'tactic', 'career', 'press', 'brief', 'national', 'records', 'news', 'finance', 'scouting', 'youth'] as const) expect(() => runQuery(game, view), view).not.toThrow();
      const members = [...comp.clubs].sort((a, b) => a - b);
      season(game);
      expect(stateProblems(game)).toEqual([]);
      const league = game.comps[0]!;
      expect([...league.clubs].sort((a, b) => a - b)).toEqual(members);
      const archive = game.archive[game.archive.length - 1]!;
      expect(archive.comps[0]!.order).toHaveLength(clubs);
      expect(archive.comps[0]!.relegated).toEqual([]);
      expect(league.rounds).toBe(rounds);
      expect(archive.cups.every((c) => c.winner >= 0)).toBe(true);
      const kind = REGION_CUPS.find((r) => r.host === game.nations[nation]!.code)!.kind;
      expect(archive.cups.filter((c) => c.nation !== nation).map((c) => [c.nation, c.kind])).toEqual([[-1, kind]]);
      expect(archive.cups.some((c) => c.kind === CUP.national)).toBe(true);
      expect(archive.cups.some((c) => c.kind === CUP.playoff)).toBe(nation === USA);
      expect(archive.comps[0]!.champ !== undefined).toBe(nation === USA);
      // Sezon sonu ekranı play-off şampiyonunu ayrıca gösterir; ana ekranda konferans sırası ile genel sıra ayrıdır.
      const summary = runQuery(game, 'seasonSummary', {})!;
      expect(summary.comps[0]!.playoff).toBe(nation === USA);
      expect(summary.comps[0]!.champion.id).toBe(archive.comps[0]!.champ ?? archive.comps[0]!.order[0]);
      const home = runQuery(game, 'home');
      const mine = league.table.findIndex((r) => r.club === game.user.clubId) + 1;
      expect(home.pos).toBe(mine);
      expect(runQuery(game, 'career').board).toMatchObject({ pos: mine, overall: nation === USA });
      if (nation === USA) {
        const own = league.conf!.findIndex((list) => list.includes(game.user.clubId));
        expect(home.conf).toEqual({ side: own, pos: league.table.filter((r) => league.conf![own]!.includes(r.club)).findIndex((r) => r.club === game.user.clubId) + 1 });
      } else expect(home.conf).toBeNull();
      const again = deserializeGame(serializeGame(game));
      expect(hashGame(again)).toBe(hashGame(game));
    }, 120_000);
  }

  it('altı Avrupa ülkesinin yanında: Avrupa kupalarında, ülke sıralamasında ve milli eleme grubunda yoktur', () => {
    const game = createGame({ seed: 'dis', managerName: 'T', clubId: first(KSA), nations: [0, 1, 2, 3, 4, 5, KSA], active: [KSA], light: false });
    expect(intlNationCount(game)).toBeLessThanOrEqual(6);
    const outside = new Set(game.clubs.filter((c) => c.nation === KSA).map((c) => c.id));
    const europe = game.cups.filter(isEuropean);
    expect(europe).toHaveLength(3);
    for (const cup of europe) for (const id of cup.clubs) expect(game.world.outer.includes(game.clubs[id]!.nation)).toBe(false);
    const asia = game.cups.filter((c) => c.nation < 0 && !isEuropean(c));
    expect(asia.map((c) => c.kind)).toEqual([7]);
    expect(asia[0]!.clubs.filter((id) => outside.has(id))).toHaveLength(5);
    expect(runQuery(game, 'cup', { id: europe[0]!.id }).ranking.every((r) => !game.world.outer.includes(r.nation))).toBe(true);
    expect(runQuery(game, 'home')).toMatchObject({ club: { id: game.user.clubId } });
    // Milli takım ekranı, eleme grubunda olmayan ülkenin menajerine grubun ilk ülkesini açar.
    const intl = runQuery(game, 'intl', {});
    expect(intl.nations.some((n) => n.id === intl.nation)).toBe(true);
    expect(stateProblems(game)).toEqual([]);
  });

  it('Türkiye’den Suudi kulübüne, oradan ABD kulübüne ve geri geçilir: lig ayrıntılı oynanır, hedef ve durum sağlamdır', () => {
    const game = createGame({ seed: 'dis', managerName: 'T', clubId: 0, nations: [0, USA, KSA], active: [0], light: true });
    const weeks = (n: number) => {
      const until = game.today + n * 7;
      for (let guard = 0; guard < 200 && game.today < until; guard++) {
        game.clubs[game.user.clubId]!.board.confidence = 70;
        resolveStop(game, advance(game, { maxDays: 7 }).stop);
      }
    };
    weeks(5);
    for (const nation of [KSA, USA, 0]) {
      const target = game.clubs.find((c) => c.nation === nation && c.id !== game.user.clubId)!;
      dismiss(game, target); // koltuk boşalır
      game.user.rep = 10_000;
      expect(canTakeJob(game, target), target.name).toBe(true);
      const old = game.user.clubId;
      takeJob(game, target.id);
      expect(game.user.clubId).toBe(target.id);
      expect(stateProblems(game)).toEqual([]);
      for (const view of ['shell', 'home', 'inbox', 'tactic', 'career', 'press', 'brief', 'national', 'records', 'news', 'finance', 'scouting', 'youth'] as const) expect(() => runQuery(game, view), `${target.name} ${view}`).not.toThrow();
      const before = game.fixtures.filter((f) => f.played && (f.home === target.id || f.away === target.id)).length;
      weeks(4);
      expect(game.fixtures.filter((f) => f.played && (f.home === target.id || f.away === target.id)).length, target.name).toBeGreaterThan(before);
      expect(game.clubs[old]!.manager).not.toBeUndefined();
      expect(stateProblems(game)).toEqual([]);
    }
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  }, 120_000);
});
