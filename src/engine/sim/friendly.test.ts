import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { rotationOf } from '../career/rotation';
import { teamTalkPhase } from '../dynamics/talks';
import { L } from '../finance/ledger';
import { EV } from '../match/types';
import { DISC_FRIENDLY, fixtureById, isFriendly, nextMatchOf } from '../model/friendly';
import { stateProblems } from '../model/integrity';
import type { Club, GameState, Player } from '../model/state';
import { activeBan } from '../player/stats';
import { deserializeGame, serializeGame } from '../save/save';
import { newGame, playUntilSeason } from '../testkit';
import { fixturesView, tableView } from '../views/comp';
import { blockReasons } from '../views/eligibility';
import { homeView } from '../views/home';
import { matchView, reportView } from '../views/matchView';
import { playerView, squadView } from '../views/squad';
import { tacticView } from '../views/tacticView';
import { canPlay, findPlayer, squadOf } from '../world/lookup';
import { advance } from './advance';
import { playFriendlies } from './friendly';
import { hashGame } from './queries';
import { finishUserMatch, startUserMatch, stepUserMatch, userSubstitute } from './userMatch';

/** Kullanıcının sıradaki maçına (hazırlık maçı dahil) kadar ilerler. */
function toMatch(g: GameState): void {
  while (g.pending === null) advance(g, { maxDays: 30 });
}

const pendingOf = (g: GameState) => fixtureById(g, (g.pending as { fixture: number }).fixture)!;

/**
 * Oyun durumunun, hazırlık maçının değiştirebileceği alanlar dışındaki HER ŞEYİ. Tablo, kupalar, resmî fikstür, istatistik,
 * form, moral, kart ve ceza, menajerler, yönetim, basın, rekorlar, kulüp taktikleri… hepsi karşılaştırmada kalır.
 */
function rest(g: GameState): unknown {
  const copy = JSON.parse(JSON.stringify(g)) as Record<string, unknown> & { players: Player[]; clubs: Club[] };
  for (const key of ['friendlies', 'pending', 'live', 'lastMatch', 'inbox', 'nextInboxId']) delete copy[key];
  for (const p of copy.players as unknown as Record<string, unknown>[]) for (const key of ['cond', 'sharp', 'played', 'injury', 'inj']) delete p[key];
  for (const c of copy.clubs) {
    c.fin.balance = 0;
    c.fin.ledger[L.tickets] = 0;
  }
  delete (copy.transfers as { injSeason?: number }).injSeason;
  return copy;
}

describe('kullanıcının hazırlık maçı', () => {
  it('sayılmaz: etki alanları dışında oyun durumunda hiçbir şey değişmez (dört maç, kartlar dahil)', () => {
    const g = newGame('hazirlik-mac', 9);
    let yellows = 0;
    for (let n = 0; n < 4; n++) {
      toMatch(g);
      const fixture = pendingOf(g);
      expect(isFriendly(fixture)).toBe(true);
      // Kart sınırında ve cezalı oyuncular: kart ceza doğurmaz, ceza erimez.
      const squad = squadOf(g, g.clubs[9]!);
      squad.forEach((p, i) => {
        p.yellowAcc[0] = 3;
        if (i % 3 === 0) p.susp[0] = 2;
      });
      const before = rest(g);
      const report = finishUserMatch(g);
      yellows += report.players.reduce((s, p) => s + p.yellow, 0);
      expect(rest(g)).toEqual(before);
      expect(g.pending).toBeNull();
      expect(g.live).toBeNull();
      expect(fixture.played).toBe(true);
      expect(stateProblems(g)).toEqual([]);
    }
    expect(yellows).toBeGreaterThan(0);
  });

  it('YZ kulüplerinin hazırlık maçları da aynı alanlar dışında hiçbir şeyi değiştirmez', () => {
    const g = newGame('hazirlik-mac', 9);
    while (g.today < g.friendlies[0]!.day) {
      if (advance(g, { maxDays: 1 }).stop === 'match') break;
      if (g.today === g.friendlies[0]!.day - 1) break;
    }
    // Günü elle kur: yalnızca hazırlık maçları oynanır.
    g.today = g.friendlies[0]!.day;
    const before = rest(g);
    expect(playFriendlies(g)).toBe(true);
    expect(rest(g)).toEqual(before);
    const today = g.friendlies.filter((f) => f.day === g.today);
    expect(today.filter((f) => f.played).length).toBe(today.length - 1);
  });

  it('etki: oynayan yorulur, maç hazırlığı artar ama kampın tavanını geçmez; oynamayana dokunulmaz', () => {
    const g = newGame('hazirlik-mac', 9);
    toMatch(g);
    const squad = squadOf(g, g.clubs[9]!);
    squad[0]!.sharp = 95;
    const before = new Map(squad.map((p) => [p.id, [p.cond, p.sharp] as const]));
    const report = finishUserMatch(g);
    const mins = new Map(report.players.map((p) => [p.id, p.mins]));
    for (const p of squad) {
      const [cond, sharp] = before.get(p.id)!;
      if ((mins.get(p.id) ?? 0) === 0) expect([p.cond, p.sharp]).toEqual([cond, sharp]);
      else {
        expect(p.cond).toBeLessThan(cond);
        expect(p.sharp).toBeGreaterThanOrEqual(sharp);
        expect(p.sharp).toBeLessThanOrEqual(Math.max(sharp, BALANCE.sim.prepCap));
      }
    }
    // Rapor her oyuncunun önce ve sonrasını taşır.
    const view = reportView(g)!;
    expect(view.friendly).toBe(true);
    expect(view.prep.length).toBe(squad.filter((p) => (mins.get(p.id) ?? 0) > 0).length);
    for (const row of view.prep) {
      expect([row.sharp[0], row.cond[0]]).toEqual([before.get(row.id)![1], before.get(row.id)![0]]);
      expect([row.sharp[1], row.cond[1]]).toEqual([findPlayer(g, row.id)!.sharp, findPlayer(g, row.id)!.cond]);
    }
  });

  it('canlı oynanır: taktik ve değişiklik çalışır, maçın ortasında kaydedilip sürdürülür', () => {
    const g = newGame('hazirlik-mac', 9);
    toMatch(g);
    const side = pendingOf(g).home === 9 ? 0 : 1;
    startUserMatch(g);
    stepUserMatch(g, 3000);
    const sub = g.live!.players.find((p) => p.side === side && p.slot === -1)!;
    userSubstitute(g, 5, sub.id);
    expect(g.live!.events.some((e) => e.t === EV.sub && e.p === sub.id || e.q === sub.id)).toBe(true);
    expect(matchView(g)!.friendly).toBe(true);
    const copy = deserializeGame(serializeGame(g));
    finishUserMatch(g);
    finishUserMatch(copy);
    expect(hashGame(copy)).toBe(hashGame(g));
  });

  it('takım konuşması, basın ve iki maçlık rotasyon hesabı yoktur', () => {
    const g = newGame('hazirlik-mac', 9);
    toMatch(g);
    expect(teamTalkPhase(g)).toBe(0);
    expect(g.press).toBeNull();
    expect(rotationOf(g)).toBeNull();
    finishUserMatch(g);
    expect(teamTalkPhase(g)).toBe(0);
    expect(g.press).toBeNull();
    expect(g.media.log).toEqual([]);
  });

  it('cezalı ve lig listesi dışındaki oyuncu oynayabilir; sakat oyuncu oynayamaz', () => {
    const g = newGame('hazirlik-mac', 9);
    const club = g.clubs[9]!;
    const [banned, hurt] = squadOf(g, club) as [Player, Player];
    banned.susp[0] = 3;
    hurt.injury = { kind: 0, until: g.today + 90 };
    expect(canPlay(g, club, banned, DISC_FRIENDLY)).toBe(true);
    expect(blockReasons(g, club, banned, DISC_FRIENDLY)).toEqual([]);
    expect(canPlay(g, club, banned, 0)).toBe(false);
    expect(blockReasons(g, club, hurt, DISC_FRIENDLY)).toEqual(['injured']);
  });

  it('hazırlık döneminde ceza gizlenmez: listelerde, oyuncu sayfasında ve ana ekranda ilk resmî maça göre görünür', () => {
    const g = newGame('hazirlik-mac', 9);
    const other = g.friendlies.find((f) => f.home === 12 || f.away === 12)!;
    expect(isFriendly(other)).toBe(true);
    const mine = squadOf(g, g.clubs[9]!)[2]!;
    const theirs = squadOf(g, g.clubs[12]!)[2]!;
    const cupBan = squadOf(g, g.clubs[9]!)[3]!;
    mine.susp[0] = 2;
    theirs.susp[0] = 2;
    // Yalnız kupada cezalı: ilk resmî maç lig maçı olduğundan rozet çıkmaz (hazırlık maçı bunu değiştirmez).
    cupBan.susp[1] = 1;
    const shown = (): number[] => [
      activeBan(g, mine), activeBan(g, theirs), activeBan(g, cupBan), homeView(g).suspended,
      squadView(g, 9).players.find((r) => r.id === mine.id)!.susp, squadView(g, 12).players.find((r) => r.id === theirs.id)!.susp,
      playerView(g, theirs.id)!.susp,
    ];
    expect(isFriendly(nextMatchOf(g, 9)!)).toBe(true);
    expect(shown()).toEqual([2, 2, 0, 1, 2, 2, 2]);
    // Aynı anda taktik ekranı sıradaki (hazırlık) maça göre okur: oyuncu seçilebilir, kadro sorunu sayılmaz.
    const row = tacticView(g).players.find((r) => r.id === mine.id)!;
    expect([row.susp, row.available]).toEqual([0, true]);
    // Hazırlık maçı oynanır, ceza erimez ve hâlâ görünür.
    toMatch(g);
    finishUserMatch(g);
    expect(shown()).toEqual([2, 2, 0, 1, 2, 2, 2]);
  });

  it('bilet geliri iki kulübe eşittir ve resmî maçın gelirinden küçüktür', () => {
    const g = newGame('hazirlik-mac', 9);
    toMatch(g);
    const f = pendingOf(g);
    const [home, away] = [g.clubs[f.home]!, g.clubs[f.away]!];
    const before = [home.fin.ledger[L.tickets]!, away.fin.ledger[L.tickets]!];
    finishUserMatch(g);
    const got = [home.fin.ledger[L.tickets]! - before[0]!, away.fin.ledger[L.tickets]! - before[1]!];
    expect(got[0]).toBe(got[1]);
    expect(got[0]).toBeGreaterThan(0);
    expect(Number.isInteger(got[0])).toBe(true);
    // Dört hazırlık maçının geliri bir resmî iç saha maçının gelirini geçmez.
    while (g.fixtures.every((x) => !x.played || x.cup >= 0 || x.home !== home.id)) {
      if (advance(g, { maxDays: 1 }).stop === 'match') finishUserMatch(g);
    }
    expect(4 * got[0]!).toBeLessThan(home.fin.ledger[L.tickets]! - before[0]!);
  });

  it('görünümler: ana ekranda ve kulüp fikstüründe görünür, lig tablosu boş kalır', () => {
    const g = newGame('hazirlik-mac', 9);
    expect(homeView(g).next).toMatchObject({ friendly: true, comp: '', cup: null });
    const list = fixturesView(g, {}).list;
    expect(list.filter((f) => f.friendly).length).toBe(4);
    expect(list.slice(0, 4).every((f) => f.friendly)).toBe(true);
    expect(fixturesView(g, { comp: g.clubs[9]!.comp }).list.some((f) => f.friendly)).toBe(false);
    toMatch(g);
    finishUserMatch(g);
    expect(homeView(g).last).toMatchObject({ friendly: true, played: true });
    expect(tableView(g).rows.every((r) => r.p === 0 && r.pts === 0)).toBe(true);
  });

  it('eski kayıt (hazırlık maçı yok) sezonunu sürdürür; sonraki sezonun başında hazırlık maçları kurulur', () => {
    const g = newGame('hazirlik-eski', 9);
    g.friendlies = [];
    toMatch(g);
    expect(isFriendly(pendingOf(g))).toBe(false);
    playUntilSeason(g, g.season + 1);
    expect(g.friendlies.filter((f) => f.home === g.user.clubId || f.away === g.user.clubId).length).toBeGreaterThanOrEqual(3);
    expect(g.friendlies.every((f) => !f.played && f.day > g.today)).toBe(true);
    expect(stateProblems(g)).toEqual([]);
  }, 300_000);
});

describe('hazırlık maçı adaleti', () => {
  /** İlk lig maçından önceki gün: kullanıcının ve aynı ligdeki YZ kulüplerinin ilk 14 oyuncusunun ortalamaları. */
  function atOpening(seed: string, clubId: number, friendlies = true) {
    const g = newGame(seed, clubId);
    if (!friendlies) g.friendlies = [];
    const comp = g.clubs[clubId]!.comp;
    const opening = g.fixtures.find((f) => f.comp >= 0 && (f.home === clubId || f.away === clubId))!.day;
    const after: number[] = [];
    const rivals: number[] = [];
    const mean = (id: number, key: 'cond' | 'sharp') => {
      const top = [...squadOf(g, g.clubs[id]!)].sort((a, b) => b.ca - a.ca || a.id - b.id).slice(0, 14);
      return top.reduce((s, p) => s + p[key], 0) / top.length;
    };
    const others = g.clubs.filter((c) => c.comp === comp && c.id !== clubId).map((c) => c.id);
    const avg = (key: 'cond' | 'sharp') => others.reduce((s, id) => s + mean(id, key), 0) / others.length;
    while (g.today < opening - 1) {
      if (advance(g, { maxDays: 1 }).stop === 'match') {
        const friendly = isFriendly(pendingOf(g));
        finishUserMatch(g);
        if (friendly) {
          after.push(mean(clubId, 'cond'));
          rivals.push(avg('cond'));
        }
      }
    }
    const m = (l: number[]) => l.reduce((a, b) => a + b, 0) / Math.max(1, l.length);
    return { cond: mean(clubId, 'cond'), sharp: mean(clubId, 'sharp'), aiCond: avg('cond'), aiSharp: avg('sharp'), after: m(after), aiAfter: m(rivals) };
  }

  it('ilk lig maçına kullanıcı ve YZ kulüpleri aynı kondisyon ve maç hazırlığıyla çıkar; eski düzenle de aynıdır', () => {
    const runs = [['adil-1', 9], ['adil-2', 14], ['adil-3', 25]] as const;
    const sum = { cond: 0, sharp: 0, after: 0, oldSharp: 0, oldCond: 0 };
    for (const [seed, club] of runs) {
      const now = atOpening(seed, club);
      const old = atOpening(seed, club, false);
      sum.cond += (now.cond - now.aiCond) / runs.length;
      sum.sharp += (now.sharp - now.aiSharp) / runs.length;
      sum.after += (now.after - now.aiAfter) / runs.length;
      sum.oldCond += (now.aiCond - old.aiCond) / runs.length;
      sum.oldSharp += (now.aiSharp - old.aiSharp) / runs.length;
    }
    // Ölçülen (3 tohum): kondisyon farkı < 0,5, maç hazırlığı farkı < 1 puan.
    expect(Math.abs(sum.cond), 'lig açılışında kondisyon farkı').toBeLessThan(1.5);
    expect(Math.abs(sum.sharp), 'lig açılışında maç hazırlığı farkı').toBeLessThan(2);
    expect(Math.abs(sum.oldCond), 'önceki düzene göre kondisyon').toBeLessThan(1.5);
    expect(Math.abs(sum.oldSharp), 'önceki düzene göre maç hazırlığı').toBeLessThan(2);
    // İki model (tam motor ve hızlı) maç gününde de aynı yorgunluğu bırakır.
    expect(Math.abs(sum.after), 'maç günü kondisyon farkı').toBeLessThan(3);
  }, 300_000);
});
