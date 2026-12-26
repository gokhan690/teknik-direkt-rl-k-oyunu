import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import type { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { newGame, play, playUntilSeason } from '../testkit';
import { deriveRng } from '../core/rng';
import { createGame } from '../sim/newGame';
import { wageBill } from '../finance/finance';
import { lightImport } from '../transfer/economy';
import { foreignCount, foreignLimit, releasePlayer } from '../transfer/market';
import { squadOf } from '../world/lookup';
import { youthView } from '../views/staff';
import type { Club, GameState } from '../model/state';
import { lightIntake } from '../transfer/identity';
import { wageAtClub } from '../transfer/wages';
import { developU19 } from './u19';
import { ROLE } from '../staff/staff';
import { agingOut, playU19Round, promoteUserYouth, releaseUserYouth, u19NewSeason, u19Pairings, u19Strength } from './u19';

const Y = BALANCE.youth;

function reason(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as EngineError).params?.reason;
  }
  return null;
}

describe('altyapı (U19)', () => {
  it('yeni oyunda her kulübün U19 kadrosu vardır; gençler A takım listesinde değildir', () => {
    const g = newGame();
    const ids = new Set(g.players.map((p) => p.id));
    for (const club of g.clubs) {
      expect(club.u19).toHaveLength(Y.u19Start);
      for (const p of club.u19) {
        expect(ids.has(p.id)).toBe(false);
        expect(p.clubId).toBe(club.id);
        expect(p.contract).toBeNull();
        const age = ageOn(p.birth, g.today);
        expect(age).toBeGreaterThanOrEqual(15);
        expect(age).toBeLessThan(Y.u19MaxAge);
      }
    }
    expect(stateProblems(g)).toEqual([]);
  });

  it('fikstür: her turda her takım bir kez oynar, iki devrede herkes herkesle ev ve deplasmanda karşılaşır', () => {
    const clubs = [0, 1, 2, 3, 4, 5];
    const seen = new Set<string>();
    for (let round = 0; round < 10; round++) {
      const pairs = u19Pairings(clubs, round);
      expect(pairs).toHaveLength(3);
      expect(new Set(pairs.flat()).size).toBe(6);
      for (const [h, a] of pairs) seen.add(`${h}-${a}`);
    }
    expect(seen.size).toBe(30);
    expect(u19Pairings([0, 1, 2], 0)).toHaveLength(1);
  });

  it('U19 ligi oynanır: puan durumu dolar, güçlü altyapı daha çok puan toplar', () => {
    const g = newGame();
    const comp = g.comps[0]!;
    const total = 2 * (comp.clubs.length - 1);
    for (let i = 0; i < total + 3; i++) playU19Round(g);
    expect(comp.u19.round).toBe(total);
    expect(comp.u19.table.every((r) => r.p === total)).toBe(true);
    const byStrength = [...comp.clubs].sort((a, b) => u19Strength(g.clubs[b]!) - u19Strength(g.clubs[a]!));
    const pts = (ids: number[]) => ids.reduce((s, id) => s + comp.u19.table.find((r) => r.club === id)!.pts, 0);
    expect(pts(byStrength.slice(0, 6))).toBeGreaterThan(pts(byStrength.slice(-6)));
    expect(g.clubs[comp.clubs[0]!]!.u19.some((p) => p.stats.apps > 0)).toBe(true);
  });

  it('kullanıcı genci A takıma çıkarır: yeni kimlik, sözleşme, kadro; küçük yaş ve dolu kadro reddedilir', () => {
    const g = newGame();
    const club = g.clubs[g.user.clubId]!;
    const young = club.u19.find((p) => ageOn(p.birth, g.today) < Y.promoteAge);
    if (young) expect(reason(() => promoteUserYouth(g, young.id))).toBe('tooYoung');
    const ready = club.u19.find((p) => ageOn(p.birth, g.today) >= Y.promoteAge)!;
    const oldId = ready.id;
    const squad = club.squad.length;
    const id = promoteUserYouth(g, oldId);
    expect(id).not.toBe(oldId);
    expect(club.squad).toContain(id);
    expect(club.squad).toHaveLength(squad + 1);
    expect(club.u19.some((p) => p.id === oldId || p.id === id)).toBe(false);
    const p = g.players[g.players.length - 1]!;
    expect(p.id).toBe(id);
    expect(p.contract).not.toBeNull();
    expect(p.known).toBe(100);
    expect(g.transfers.history.at(-1)).toMatchObject({ player: id, kind: 'youth', to: club.id });
    expect(stateProblems(g)).toEqual([]);
    expect(reason(() => promoteUserYouth(g, 999999))).toBe('noPlayer');

    const other = club.u19.find((y) => ageOn(y.birth, g.today) >= Y.promoteAge)!;
    const keep = club.squad;
    club.squad = Array.from({ length: BALANCE.transfer.squadMax }, (_, i) => keep[i % keep.length]!);
    expect(reason(() => promoteUserYouth(g, other.id))).toBe('squadFull');
    club.squad = keep;

    const count = club.u19.length;
    releaseUserYouth(g, other.id);
    expect(club.u19).toHaveLength(count - 1);
  });

  /** Kulübün A takımındaki yabancı sayısını tam sınıra getirir ve U19'daki bir genci yabancı yapar. */
  function fullOfForeigners(g: GameState, club: Club): number {
    const limit = foreignLimit(g, club);
    expect(limit).toBeGreaterThan(0);
    const other = club.nation === 0 ? 1 : 0;
    squadOf(g, club).forEach((p, i) => (p.nation = i < limit ? other : club.nation));
    club.loanedOut = [];
    expect(foreignCount(g, club)).toBe(limit);
    const youth = club.u19.filter((p) => ageOn(p.birth, g.today) >= Y.aiPromoteAge).sort((a, b) => b.ca - a.ca)[0]!;
    youth.nation = other;
    Object.assign(youth, { ca: 150, pa: 180 });
    return youth.id;
  }

  it('yabancı sınırı doluyken yabancı genç A takıma çıkamaz: kural kullanıcıda da YZ kulübünde de aynıdır', () => {
    const g = newGame();
    const user = g.clubs[g.user.clubId]!;
    const id = fullOfForeigners(g, user);
    expect(youthView(g).players.find((p) => p.id === id)!.foreignFull).toBe(true);
    expect(youthView(g).players.filter((p) => p.foreignFull)).toHaveLength(user.u19.filter((p) => p.nation !== user.nation).length);
    expect(reason(() => promoteUserYouth(g, id))).toBe('foreignFull');
    // Bir yabancı ayrılınca yer açılır.
    squadOf(g, user).find((p) => p.nation !== user.nation)!.nation = user.nation;
    expect(youthView(g).players.find((p) => p.id === id)!.foreignFull).toBe(false);
    promoteUserYouth(g, id);
    expect(foreignCount(g, user)).toBe(foreignLimit(g, user));

    const h = newGame();
    const club = h.clubs.find((c) => c.id !== h.user.clubId && c.nation === user.nation)!;
    const best = fullOfForeigners(h, club);
    const before = club.squad.length;
    u19NewSeason(h, deriveRng('yabanci-genc', 'youth', 1));
    // En yetenekli genç yabancıdır ama sırası yerliye geçer: çıkan genç sayısı değişmez, sınır aşılmaz.
    expect(foreignCount(h, club)).toBe(foreignLimit(h, club));
    expect(club.squad.length - before).toBeGreaterThanOrEqual(Y.intake[0]!);
    expect(squadOf(h, club).some((p) => p.id === best)).toBe(false);
  });

  it('V8: terfi eden gencin sözleşme ücreti kulübün ücret yapısına göredir (`wageAtClub`), ham talebe değil', () => {
    const g = newGame('u19-ucret');
    const club = g.clubs[g.user.clubId]!;
    const ready = club.u19.find((p) => ageOn(p.birth, g.today) >= Y.promoteAge)!;
    const expected = wageAtClub(g, club, ready);
    const id = promoteUserYouth(g, ready.id);
    const promoted = g.players.find((p) => p.id === id)!;
    expect(promoted.contract!.wage).toBe(expected);
    expect(expected).toBeGreaterThan(0);
  });

  it('sezon devri: YZ kulüpleri genç çıkarır, yaşı dolanlar ayrılır, yeni kuşak gelir; kullanıcıya haber verilir', () => {
    const g = newGame();
    const user = g.clubs[g.user.clubId]!;
    const start = g.today;
    expect(agingOut(user, start + 365)).toBeGreaterThanOrEqual(0);
    playUntilSeason(g, g.season + 1);
    expect(stateProblems(g)).toEqual([]);
    const youthMoves = g.transfers.history.filter((t) => t.kind === 'youth');
    expect(youthMoves.length).toBeGreaterThanOrEqual((g.clubs.length - 1) * Y.intake[0]!);
    // Kullanıcının kulübüne altyapıdan otomatik oyuncu çıkmaz; yalnızca sözleşmeler bitince kadro güvencesinin birkaç acil oyuncusu gelebilir.
    expect(youthMoves.filter((t) => t.to === user.id).length).toBeLessThanOrEqual(4);
    for (const club of g.clubs) {
      expect(club.u19.length).toBeGreaterThanOrEqual(Y.u19Intake[0]!);
      expect(club.u19.length).toBeLessThanOrEqual(Y.u19Max);
      expect(club.u19.every((p) => ageOn(p.birth, g.today) < Y.u19MaxAge)).toBe(true);
    }
    expect(g.inbox.some((m) => m.key === 'inbox.youthIntake')).toBe(true);
    expect(g.comps.every((c) => c.u19.round === 0)).toBe(true);
  }, 60000);

  it('gençler sezon içinde gelişir', () => {
    const g = newGame();
    const club = g.clubs[3]!;
    const before = club.u19.reduce((s, p) => s + p.ca, 0);
    play(g, 120);
    const ids = new Set(club.u19.map((p) => p.id));
    expect(ids.size).toBe(Y.u19Start);
    expect(club.u19.reduce((s, p) => s + p.ca, 0)).toBeGreaterThan(before);
    expect(g.comps[club.comp]!.u19.round).toBeGreaterThan(5);
  }, 60000);
});

/** Ölçülen sayıları test çıktısına yazar (motor tiplerinde `console` yok). */
declare const console: { log: (...args: unknown[]) => void };

describe('hafif kıta kulübünün yurt içi takviyesi', () => {
  // Davranış değişikliği bilerek yapıldı (V4.1, kullanıcının isteği): eskiden sezon başında her hafif kulübe 2–3 yetişkin
  // BEDELSİZ üretiliyordu (dünyada sezonda ~220–230 bedelsiz oyuncu); bunlar kalktı. Hafif kulüp artık önce dünya içinden
  // bonservisle alır, yaz döneminin son günlerinde hâlâ eksikse dünya dışı pazardan bedelini ödeyerek tamamlar
  // (`transfer/economy.ts lightImport`). Eski iki test ("2–3 yetişkin gelir", "takviyenin düzeyi") bu doğrulara göre yazıldı.
  const make = () => createGame({ seed: 'hafif-takviye', managerName: 'Test', clubId: 0, nations: [0, 1, 2, 3, 4, 5], active: [0], light: true });

  it('sezon başında bedelsiz yetişkin gelmez; dış pazardan alım bedelli, kayıtlı (geliş, bedel, maaş) ve itibar düzeyine yakındır', () => {
    const g = make();
    const light = new Set(g.world.light);
    expect(light.size).toBeGreaterThan(0);
    const firstId = g.nextPlayerId;
    u19NewSeason(g, deriveRng(g.meta.seed, 'u19', 'test'));
    // Bedelsiz yetişkin girişi yok.
    const free = g.transfers.history.filter((t) => t.kind === 'free' && t.player >= firstId);
    expect(free).toEqual([]);
    for (const p of g.players) if (p.id >= firstId) expect(ageOn(p.birth, g.today)).toBeLessThan(BALANCE.youth.lightSignAge[0]!);

    // Dış pazardan alım: kadrosu hedefin altına inmiş hafif kulüp, bütçesi yetiyorsa bedelini ödeyerek tamamlar.
    const W = BALANCE.world;
    const gaps: number[] = [];
    let checked = 0;
    for (const club of g.clubs.filter((c) => light.has(c.nation)).slice(0, 12)) {
      while (club.squad.length > BALANCE.clubIdent.lightTarget - 2) {
        releasePlayer(g, g.players.find((x) => x.id === club.squad[club.squad.length - 1])!);
      }
      club.fin.transferBudget = 20_000_000;
      club.fin.balance = Math.max(club.fin.balance, 20_000_000);
      club.fin.wageBudget = wageBill(g, club) + 200_000;
      const from = g.transfers.history.length;
      const before = club.fin.balance;
      const n = lightImport(g, club);
      const rows = g.transfers.history.slice(from);
      expect(rows.length).toBe(n);
      let paid = 0;
      for (const t of rows) {
        const p = g.players.find((x) => x.id === t.player)!;
        expect(t).toMatchObject({ from: null, to: club.id, kind: 'transfer' });
        expect(t.fee).toBeGreaterThan(0);
        expect(p.clubId).toBe(club.id);
        expect(p.contract!.wage).toBeGreaterThan(0);
        expect(p.deals[p.deals.length - 1]).toMatchObject({ from: null, to: club.id, kind: 'transfer', fee: t.fee });
        gaps.push(p.ca - (W.caBase + club.rep * W.caPerRep));
        paid += t.fee;
        checked++;
      }
      expect(club.fin.balance).toBe(before - paid);
    }
    expect(checked).toBeGreaterThan(0);
    const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
    expect(mean).toBeGreaterThan(-8);
    expect(mean).toBeLessThan(8);
    const fees = lightIntake(g).reduce((a, l) => a + l.outsideFee, 0);
    expect(fees).toBeGreaterThan(0);
    expect(stateProblems(g)).toEqual([]);
  });

  it('bir sezonda dış pazardan alım yalnız hafif kulübe olur ve hacmi ölçülen aralıktadır', () => {
    const g = make();
    const light = new Set(g.world.light);
    const lightClubs = g.clubs.filter((c) => light.has(c.nation)).length;
    const from = g.transfers.history.length;
    playUntilSeason(g, g.season + 1);
    const outside = g.transfers.history.slice(from).filter((t) => t.from === null && t.kind === 'transfer');
    for (const t of outside) expect(light.has(g.clubs[t.to!]!.nation)).toBe(true);
    const free = g.transfers.history.slice(from).filter((t) => t.kind === 'free' && t.to !== null && light.has(g.clubs[t.to]!.nation));
    // Ölçülen hacim: bu tohumun ilk sezonunda 0 dış alım (hafif kulübe dünya içinden 21 serbest); uzun koşuda (havuz,
    // ayar tohumları v4-ayar-1/-2, 90 hafif kulüp) sezonda 4–121 bedelli dış alım, ilk sezon 4, 5.–10. sezon 66–121.
    // Eskiden sezonda ~220–230 BEDELSİZ oyuncu geliyordu. Sınır: sezonda hafif kulüp sayısından fazla dış alım olmaz.
    console.log(`[T2 hafif] hafif kulüp=${lightClubs} dış alım=${outside.length} hafif kulübe serbest=${free.length}`);
    expect(outside.length).toBeLessThanOrEqual(lightClubs);
    expect(stateProblems(g)).toEqual([]);
  }, 300_000);

  it('V8: altyapı gelişimi antrenör becerisinden ve gencin bireysel odağından etkilenir', () => {
    const grow = (coachSkill: number, focus: number): number => {
      const g = newGame('u19-antrenor', 0);
      const club = g.clubs[1]!;
      for (const s of club.staff) if (s.role === ROLE.coach) { s.skill = coachSkill; s.attrs = [coachSkill, coachSkill, coachSkill]; }
      club.regime.focus = 0;
      for (const p of club.u19) { p.focus = focus; p.pa = Math.min(200, p.ca + 60); }
      const before = club.u19.reduce((s, p) => s + p.ca, 0);
      const rng = deriveRng('u19-antrenor', 'hafta', 1);
      for (let w = 0; w < 52 * 2; w++) { developU19(g, rng); g.today += 7; }
      return club.u19.reduce((s, p) => s + p.ca, 0) - before;
    };
    expect(grow(20, 0)).toBeGreaterThan(grow(1, 0));
  }, 120_000);
});
