/**
 * Kıta kupası haftası (V4 / D9): hafta içi kıta maçı gerçek bir bedel getirir (kısa dinlenme + deplasman yolculuğu)
 * ve YZ hocaları bu maçların çevresinde rotasyon yapar. Yolculuk yükü belirlenimcidir ve uzaklık sınıfıyla büyür
 * (aynı ülke < yakın yurt dışı < uzak yurt dışı); katsayılar `BALANCE.travel` ve `BALANCE.rotation` içindedir.
 *
 * Ölçüm (iki tohum, sonbahar, Türkiye birinci liginin YZ kulüpleri; lig maçına çıkan 11'in maç arifesindeki ortalama
 * kondisyonu ve önceki lig maçına göre değişen oyuncu sayısı):
 *   yolculuk ve kıta haftası rotasyonundan önce: dinlenmiş 99,6 / 0,91 · içeride kıta maçından sonra 86,3 / 1,59 ·
 *     dışarıda kıta maçından sonra 86,3 / 1,56 (yolculuğun hiçbir etkisi yoktu);
 *   sonra: dinlenmiş 99,7 / 1,05 · içeride 88,2 / 2,23 · dışarıda 87,0 / 3,13.
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import type { MatchState } from '../match/types';
import { fixtureById } from '../model/friendly';
import type { Fixture, GameState } from '../model/state';
import { advance } from '../sim/advance';
import { nearContinental, prepareLineup, simulateFixture } from '../sim/matchday';
import { createGame } from '../sim/newGame';
import { quickFixture, quickMatch } from '../sim/quick';
import { resolveStop } from '../testkit';
import { briefView } from '../views/brief';
import { squadOf } from '../world/lookup';
import { isContinental } from './cup';
import { nationsNear, TRAVEL, travelClass, travelLoad } from './travel';

const copy = (g: GameState): GameState => JSON.parse(JSON.stringify(g)) as GameState;
const T = BALANCE.travel;

interface Row {
  /** 0 hafta içi kıta maçı yok (en az 6 gün dinlenme), 1 içeride kıta maçından sonra, 2 dışarıda kıta maçından sonra. */
  kind: number;
  cond: number;
  changes: number;
}

interface Measured {
  rows: Row[];
  /** Bir kulübün art arda iki maçı arasındaki en kısa süre (gün). */
  minGap: number;
}

/** Sonbahar (lig aşaması) boyunca Türkiye birinci ligindeki YZ kulüplerinin lig maçlarını ölçer. */
function measure(seed: string): Measured {
  const g: GameState = createGame({ seed, managerName: 'Test Menajer', clubId: 17, background: [1, 2, 3, 4, 5] });
  const league = g.clubs[17]!.comp;
  const rows: Row[] = [];
  const lastXi = new Map<number, number[]>();
  const lastMatch = new Map<number, { day: number; cont: boolean; away: boolean }>();
  let eve = new Map<number, number>();
  let minGap = 99;
  const onMatch = (ms: MatchState, f: Fixture): void => {
    const cup = f.cup >= 0 ? g.cups[f.cup]! : undefined;
    [f.home, f.away].forEach((club, side) => {
      const xi = ms.players.filter((p) => p.side === side && p.onAt === 0).map((p) => p.id);
      const prev = lastMatch.get(club);
      if (prev) minGap = Math.min(minGap, f.day - prev.day);
      if (f.cup < 0 && f.comp === league && club !== g.user.clubId) {
        const before = lastXi.get(club);
        if (prev && before) {
          const gap = f.day - prev.day;
          const kind = prev.cont && gap <= BALANCE.rotation.gapDays ? (prev.away ? 2 : 1) : gap >= 6 ? 0 : -1;
          if (kind >= 0) {
            let cond = 0;
            for (const id of xi) cond += eve.get(id) ?? 0;
            rows.push({ kind, cond: cond / xi.length, changes: xi.filter((id) => !before.includes(id)).length });
          }
        }
        lastXi.set(club, xi);
      }
      lastMatch.set(club, { day: f.day, cont: cup !== undefined && isContinental(cup), away: side === 1 });
    });
  };
  for (let day = 0; day < 150; day++) {
    // Maç arifesi: o günün gece dinlenmesinden önceki kondisyon.
    eve = new Map(g.players.map((p) => [p.id, p.cond]));
    const result = advance(g, { maxDays: 1, onMatch });
    resolveStop(g, result.stop);
  }
  return { rows, minGap };
}

describe('deplasman yolculuğu: uzaklık sınıfı ve yük', () => {
  it('yük uzaklıkla büyür ve küçüktür: aynı ülke < yakın yurt dışı < uzak yurt dışı', () => {
    expect(T.cond[TRAVEL.none]).toBe(0);
    expect(T.cond[TRAVEL.domestic]).toBeLessThan(T.cond[TRAVEL.near]);
    expect(T.cond[TRAVEL.near]).toBeLessThan(T.cond[TRAVEL.far]);
    // Küçük kalır: bir gecelik olağan toparlanmadan (dayanıklılık 100 için 6,8) azdır.
    expect(T.cond[TRAVEL.far]).toBeLessThan(BALANCE.sim.recovery);
  });

  it('yakın / uzak ayrımı başkentler arası uzaklıktan gelir; bilinmeyen ülke yakın sayılır', () => {
    expect(nationsNear('TUR', 'TUR')).toBe(true);
    expect(nationsNear('TUR', 'GRE')).toBe(true);
    expect(nationsNear('TUR', 'BUL')).toBe(true);
    expect(nationsNear('ENG', 'FRA')).toBe(true);
    expect(nationsNear('GER', 'NED')).toBe(true);
    expect(nationsNear('TUR', 'ENG')).toBe(false);
    expect(nationsNear('TUR', 'ESP')).toBe(false);
    expect(nationsNear('POR', 'AZE')).toBe(false);
    expect(nationsNear('ESP', 'GER')).toBe(false);
    // Simetrik.
    expect(nationsNear('ENG', 'TUR')).toBe(nationsNear('TUR', 'ENG'));
    expect(nationsNear('TUR', 'XXX')).toBe(true);
  });

  const base = (() => {
    const g = createGame({ seed: 'd9-yol-sinif', managerName: 'Test Menajer', clubId: 17, background: [1, 2, 3, 4, 5] });
    // Lig aşaması kurası çekilene kadar.
    for (let day = 0; day < 60 && g.cups.filter(isContinental).some((c) => c.groups.length === 0); day++) resolveStop(g, advance(g, { maxDays: 1 }).stop);
    return g;
  })();
  const phase = (g: GameState) => g.fixtures.filter((f) => f.cup >= 0 && isContinental(g.cups[f.cup]!) && f.round >= 1 && f.home >= 0 && !f.played);

  it('sınıf: iç sahada yok, ligde aynı ülke, kıta kupasında ev sahibinin ülkesine göre yakın ya da uzak', () => {
    const g = copy(base);
    const league = g.fixtures.find((f) => f.cup < 0 && !f.played)!;
    expect(travelClass(g, league, league.home)).toBe(TRAVEL.none);
    expect(travelClass(g, league, league.away)).toBe(TRAVEL.domestic);
    expect(travelLoad(g, league, league.away)).toBe(0);
    const seen = new Set<number>();
    for (const f of phase(g)) {
      expect(travelClass(g, f, f.home)).toBe(TRAVEL.none);
      const cls = travelClass(g, f, f.away);
      const near = nationsNear(g.nations[g.clubs[f.home]!.nation]!.code, g.nations[g.clubs[f.away]!.nation]!.code);
      expect(cls).toBe(near ? TRAVEL.near : TRAVEL.far);
      expect(travelLoad(g, f, f.away)).toBe(T.cond[cls]);
      seen.add(cls);
    }
    // Altı ülkeli kupada iki sınıf da görülür.
    expect([...seen].sort()).toEqual([TRAVEL.near, TRAVEL.far]);
  });

  it('maçtan sonra deplasman kadrosu tam yük kadar kondisyon kaybeder, ev sahibi kaybetmez (tam motor ve hızlı sonuç)', () => {
    for (const far of [false, true]) {
      const pick = (g: GameState) => phase(g).find((f) => (travelClass(g, f, f.away) === TRAVEL.far) === far && f.home !== g.user.clubId && f.away !== g.user.clubId)!;
      // Tam motor: sahaya hiç girmeyen yedekler yalnızca yolculuk yükünü taşır.
      const full = copy(base);
      const f1 = full.fixtures[pick(full).id]!;
      const load = travelLoad(full, f1, f1.away);
      expect(load).toBe(far ? T.cond[TRAVEL.far] : T.cond[TRAVEL.near]);
      const before = new Map(full.players.map((p) => [p.id, p.cond]));
      const ms = simulateFixture(full, f1, () => 0);
      const unused = (side: number) => ms.players.filter((p) => p.side === side && p.onAt < 0).map((p) => full.players.find((x) => x.id === p.id)!);
      expect(unused(1).length).toBeGreaterThan(0);
      for (const p of unused(1)) expect(p.cond).toBe(Math.max(1, before.get(p.id)! - load));
      for (const p of unused(0)) expect(p.cond).toBe(before.get(p.id)!);
      // Hızlı sonuç: aynı kural.
      const quick = copy(base);
      const f2 = quick.fixtures[pick(quick).id]!;
      const sides = quickMatch(quick, f2, deriveRng('d9-yol', 0)).sides;
      const eve = new Map(quick.players.map((p) => [p.id, p.cond]));
      quickFixture(quick, f2, () => 0);
      expect(sides[1].bench.length).toBeGreaterThan(0);
      // Deplasman kulübesindeki her oyuncu en az yük kadar kaybetmiştir (oyuna girenler ayrıca maçın yorgunluğunu taşır);
      // ev sahibinin oyuna girmeyen yedekleri hiçbir şey kaybetmez.
      for (const p of sides[1].bench) expect(eve.get(p.id)! - p.cond).toBeGreaterThanOrEqual(Math.min(load, eve.get(p.id)! - 1));
      expect(sides[0].bench.some((p) => p.cond === eve.get(p.id)!)).toBe(true);
    }
  });

  it('kullanıcı yurt dışı deplasmanından önce yükü görür; iç saha ve lig maçında kart yoktur', () => {
    const g = createGame({ seed: 'd9-yol-kart', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5] });
    let shown = 0;
    let hidden = 0;
    for (let day = 0; day < 200 && shown < 2; day++) {
      const result = advance(g, { maxDays: 1 });
      if (result.stop === 'match' && g.pending?.kind === 'match') {
        const f = fixtureById(g, g.pending.fixture)!;
        const view = briefView(g).travel;
        const load = travelLoad(g, f, g.user.clubId);
        if (load > 0) {
          expect(view).toMatchObject({ kind: travelClass(g, f, g.user.clubId), cond: load });
          expect(view!.opponent.id).toBe(f.home);
          shown++;
        } else {
          expect(view).toBeNull();
          hidden++;
        }
      }
      resolveStop(g, result.stop);
    }
    expect(shown).toBe(2);
    expect(hidden).toBeGreaterThan(0);
  }, 120_000);
});

describe('kıta kupası haftası: bedel ve YZ rotasyonu', () => {
  it('YZ hocası kıta maçına yakın lig maçında yorgun asları dinlendirir; kıta maçının kendisinde en güçlü 11 oynar', () => {
    const g = createGame({ seed: 'd9-yol-rot', managerName: 'Test Menajer', clubId: 17, background: [1, 2, 3, 4, 5] });
    for (let day = 0; day < 60 && g.cups.filter(isContinental).some((c) => c.groups.length === 0); day++) resolveStop(g, advance(g, { maxDays: 1 }).stop);
    let clubs = 0;
    let keptPlain = 0;
    let keptCongested = 0;
    for (const club of g.clubs) {
      if (club.nation !== 0 || club.id === g.user.clubId || club.euro.length === 0) continue;
      // Kulübün kıta maçına en çok `gapDays` gün uzaklıktaki lig maçı ve kıta maçının kendisi.
      const mine = g.fixtures.filter((f) => !f.played && (f.home === club.id || f.away === club.id));
      const league = mine.find((f) => f.cup < 0 && nearContinental(g, club, f));
      const cont = mine.find((f) => f.cup >= 0 && isContinental(g.cups[f.cup]!) && f.round >= 1);
      if (!league || !cont) continue;
      expect(nearContinental(g, club, cont)).toBe(false);
      const squad = squadOf(g, club);
      for (const p of squad) {
        p.cond = 100;
        p.injury = null;
        p.susp = [0, 0, 0];
        p.away = 0;
      }
      prepareLineup(g, club, 0);
      const best = club.tactic.slots.map((s) => s.player!);
      // En güçlü 11'in saha oyuncuları yorgun (hafta içi 90 dakika oynamış gibi), kalanlar dinç.
      for (const p of squad) if (best.includes(p.id) && best.indexOf(p.id) > 0) p.cond = 78;
      const kept = () => club.tactic.slots.filter((s) => best.includes(s.player!)).length;
      prepareLineup(g, club, 0);
      keptPlain += kept();
      prepareLineup(g, club, 0, league);
      keptCongested += kept();
      // Kıta maçının kendisinde gözlük yoktur: sıradan seçimle aynı 11.
      prepareLineup(g, club, 0, cont);
      const onContinental = club.tactic.slots.map((s) => s.player);
      prepareLineup(g, club, 0);
      expect(club.tactic.slots.map((s) => s.player)).toEqual(onContinental);
      clubs++;
    }
    expect(clubs).toBeGreaterThanOrEqual(4);
    // Kıta haftasında, yorgun aslardan kulüp başına en az bir oyuncu daha dinlenir.
    expect(keptPlain - keptCongested).toBeGreaterThanOrEqual(clubs);
  });

  it('ölçüm: hafta içi kıta maçından sonraki lig maçında 11 daha yorgundur ve daha çok değişir; iki maç aynı güne düşmez', () => {
    // Dört sezon başı: iki tohumda kıta maçı sonrası yalnız 22 + 26 maç kalıyor, içeri–dışarı farkı gürültüye karışıyordu.
    const runs = [1, 2, 3, 4].map((k) => measure(`d9-yol-${k}`));
    const rows = runs.flatMap((m) => m.rows);
    const stat = (kind: number) => {
      const list = rows.filter((r) => r.kind === kind);
      const avg = (f: (r: Row) => number) => list.reduce((sum, r) => sum + f(r), 0) / Math.max(1, list.length);
      return { n: list.length, cond: avg((r) => r.cond), changes: avg((r) => r.changes) };
    };
    const rested = stat(0);
    const home = stat(1);
    const away = stat(2);
    expect(rested.n).toBeGreaterThan(200);
    expect(home.n).toBeGreaterThan(15);
    expect(away.n).toBeGreaterThan(15);
    // Bedel: kıta maçından üç dört gün sonra sahaya çıkan 11, dinlenmiş haftaya göre belirgin yorgundur.
    expect(rested.cond).toBeGreaterThan(97);
    expect(home.cond).toBeLessThan(rested.cond - 6);
    expect(away.cond).toBeLessThan(rested.cond - 6);
    // Rotasyon: YZ hocaları kıta maçından sonra 11'i dinlenmiş haftadakinden belirgin çok değiştirir; deplasmandan
    // dönüşte (yolculuk yükü) içerideki maçtan sonrakinden az değiştirmez.
    expect(home.changes).toBeGreaterThan(rested.changes + 0.7);
    expect(away.changes).toBeGreaterThan(rested.changes + 1.2);
    expect(away.changes).toBeGreaterThanOrEqual(home.changes);
    // Takvim: bir kulübün iki maçı arasında en az iki gün vardır (aynı gün iki maç yok).
    expect(Math.min(...runs.map((m) => m.minGap))).toBeGreaterThanOrEqual(2);
  }, 240_000);
});
