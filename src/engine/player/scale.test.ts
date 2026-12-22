import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, validatePack, type DataPack, type PackSquadPlayer } from '../datapack/schema';
import { EngineError } from '../model/errors';
import { A, ATTR_KEYS, P } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { createGame } from '../sim/newGame';
import { clubRoleEstimate, idleEstimate } from '../world/packPlayer';
import { worldRoster } from '../world/worldgen';
import { runQuery } from '../sim/queries';
import { ageOn } from '../core/gameDate';
import { toAttr, toOverall } from '../views/common';
import { bestPosition, computeCa, positionRating, ratingAt } from './rating';
import { caToOvr, overallOfAttr, ovrToCa, shownOverall } from './scale';

const KEYS: readonly string[] = ATTR_KEYS;

/**
 * A3: paket puanı ↔ iç yetenek ↔ görünen genel tek doğrusal dönüşümdür ve ligden bağımsızdır. Önceki sürümde
 * görünen genel iç puanın yarısıydı: paket 88 → iç 158 → ekranda 79 (5.087 kayıtlı oyuncuda ortalama −13,6 puan).
 */

const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
const start = (opts: { seed?: string; nations?: number[]; pack?: unknown; clubId?: number } = {}): GameState =>
  createGame({ seed: 'olcek', managerName: 'Test Menajer', clubId: 0, ...opts });
const shown = (p: Player): number => toOverall(ratingAt(p.attrs, p.pos, bestPosition(p.attrs, p.pos)));

function pathOf(raw: unknown): string {
  try {
    validatePack(raw);
  } catch (e) {
    if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
    throw e;
  }
  return '';
}

const world = start({ nations: [0, 1, 2, 3, 4, 5] });
const entries = new Map<string, PackSquadPlayer>();
for (const [entry, key] of packKeys(DEFAULT_PACK)) entries.set(key, entry);

/**
 * Başlangıç gücü paket puanının ALTINDA kalabilecek tek küme (22 Aralık 2026): gücü kişisel kanıta dayanmayan tahmin olan genç (≤19, yılı
 * bilinen) ya da kulüp yedeği düzeyini aşan tahmin (`packStartCa`). Gücü ölçülmüş ya da elle doğrulanmış hiçbir oyuncu bu kümeye girmez.
 */
const mayStartLower = (p: Player, entry: PackSquadPlayer): boolean =>
  entry.est !== undefined && (clubRoleEstimate(entry) || idleEstimate(entry, world.season, ageOn(p.birth, world.meta.startDay)));

describe('A3 — güç ölçeği', () => {
  it('dönüşüm doğrusal ve tersinirdir; görünen genel 1–99 aralığındadır', () => {
    expect(ovrToCa(88)).toBe(158);
    expect(shownOverall(158)).toBe(88);
    for (let ovr = 1; ovr <= 99; ovr++) {
      expect(caToOvr(ovrToCa(ovr))).toBeCloseTo(ovr, 9);
      expect(shownOverall(ovrToCa(ovr))).toBe(ovr);
    }
    expect(shownOverall(-500)).toBe(1);
    expect(shownOverall(999)).toBe(99);
    // 1–20 ekranıyla bağ: mevkideki ağırlıklı özellik ortalaması v → genel ≈ 4v + 24,8.
    expect(overallOfAttr(10)).toBe(65);
    expect(overallOfAttr(15)).toBe(85);
    expect(overallOfAttr(18)).toBe(97);
    expect(BALANCE.world.ovrSlope).toBe(2.5);
  });

  it('kayıtlı 5.087 oyuncunun hepsinde görünen genel paket puanına eşittir; yalnız kanıtsız tahminin başlangıcı altında olabilir', () => {
    let n = 0;
    let off = 0;
    let caOff = 0;
    let lowered = 0;
    for (const p of world.players) {
      if (!p.data) continue;
      const entry = entries.get(p.data.key)!;
      n++;
      const pack = Math.round(ovrToCa(entry.ovr!));
      if (p.ca < pack && mayStartLower(p, entry)) {
        lowered++;
        expect(shown(p), p.data.key).toBeLessThanOrEqual(entry.ovr!);
      } else {
        if (shown(p) !== entry.ovr) off++;
        if (p.ca !== pack) caOff++;
      }
      expect(p.ca).toBe(Math.round(computeCa(p.attrs, p.pos)));
    }
    // Kulübüne 1 Temmuz 2026'dan sonra gelen ve eski kulübü pakette olmayan oyuncular başlangıçta dünyada değildir (A2);
    // kadro planına sığmayan tahminli eklemeler (V3) ve hafif kıta kulüplerinin oyuncuları da altı ülkeli dünyada yoktur.
    // Sayı paketten türetilir (`worldRoster`; taban pakette 5087 − 8 = 5079).
    const roster = worldRoster(DEFAULT_PACK, world.meta.startDay);
    const leagueNation = (code: string) => DEFAULT_PACK.nations.some((x) => x.code === code && x.leagues.length > 0);
    let inWorld = roster.free.filter((f) => DEFAULT_PACK.nations[f.nation]!.leagues.length > 0).length;
    for (const [club, list] of roster.squads) if (leagueNation(club.slice(0, club.indexOf('|')))) inWorld += list.length;
    expect(entries.size).toBeGreaterThanOrEqual(5087);
    expect(n).toBe(inWorld);
    expect(n).toBeGreaterThan(4900);
    expect(off).toBe(0);
    expect(caOff).toBe(0);
    // Kural dar kalır: dünyanın %3'ünden azı.
    expect(lowered).toBeGreaterThan(0);
    expect(lowered / n).toBeLessThan(0.03);
  });

  it('örnek: paket puanı 88 olan forvet kariyerde 88 görünür (eskiden 79)', () => {
    const p = world.players.find((x) => x.data && x.last === 'Osimhan')!;
    expect(entries.get(p.data!.key)!.ovr).toBe(88);
    expect(p.ca).toBe(158);
    expect(shown(p)).toBe(88);
    // Eski gösterim: iç puanın yarısı.
    expect(Math.round(ratingAt(p.attrs, p.pos, bestPosition(p.attrs, p.pos)) / 2)).toBe(79);
    const g = start({ nations: [0, 1, 2, 3, 4, 5], clubId: p.clubId! });
    const view = runQuery(g, 'player', { id: g.players.find((x) => x.data?.key === p.data!.key)!.id });
    expect(view).toMatchObject({ own: true, ovr: 88, ovrHi: 88 });
    // Doğum günü TFF futbolcu sayfasından girildi (29.12.1998): artık tahmin değildir.
    expect(view.data).toMatchObject({ packOvr: 88, birthdayEstimated: false, measured: [] });
    expect(view.posOvr[view.bestPos]).toBe(88);
  });

  it('ortak ölçek: aynı paket puanı her ülkede ve her ligde aynı iç yeteneği verir', () => {
    const byOvr = new Map<number, Set<number>>();
    const leagues = new Map<number, Set<number>>();
    for (const p of world.players) {
      if (!p.data || p.clubId === null) continue;
      const entry = entries.get(p.data.key)!;
      const ovr = entry.ovr!;
      // Başlangıcı kanıtsızlık yüzünden inen oyuncu bu karşılaştırmaya girmez (üstteki test onları ayrıca sınar).
      if (p.ca < Math.round(ovrToCa(ovr)) && mayStartLower(p, entry)) continue;
      if (!byOvr.has(ovr)) byOvr.set(ovr, new Set());
      byOvr.get(ovr)!.add(p.ca);
      if (!leagues.has(ovr)) leagues.set(ovr, new Set());
      leagues.get(ovr)!.add(world.clubs[p.clubId]!.comp);
    }
    for (const [, cas] of byOvr) expect(cas.size).toBe(1);
    // Karşılaştırma gerçekten ligler arasıdır: aynı puan birçok ligde bulunur.
    expect([...leagues.values()].filter((set) => set.size >= 6).length).toBeGreaterThan(10);
  });

  it('yalnız kulüp ya da lig değişimi oyuncunun tekniğini değiştirmez', () => {
    const pack = clone();
    pack.id = 'test-lig';
    const source = pack.nations[0]!.leagues[0]!.teams![0]!;
    const moved = source.players.splice(0, 1)[0]!;
    const key = packKeys(DEFAULT_PACK).get(DEFAULT_PACK.nations[0]!.leagues[0]!.teams![0]!.players[0]!)!;
    // Alt ligin son takımına gider.
    const lower = pack.nations[0]!.leagues[1]!.teams!;
    const target = lower[lower.length - 1]!;
    target.players[target.players.length - 1] = moved;
    const g = start({ seed: 'baska-tohum', pack });
    const before = world.players.find((p) => p.data?.key === key)!;
    const after = g.players.find((p) => p.data?.key === key)!;
    expect(g.clubs[after.clubId!]!.name).toBe(target.name);
    expect(g.clubs[after.clubId!]!.comp).not.toBe(world.clubs[before.clubId!]!.comp);
    expect(after.attrs).toEqual(before.attrs);
    expect(after.pos).toEqual(before.pos);
    expect(after.ca).toBe(before.ca);
    expect(shown(after)).toBe(shown(before));
  });
});

describe('A3 — pakette oyuncuya özgü özellikler', () => {
  const MEASURED = { acceleration: 17, pace: 18, stamina: 12, strength: 9, heading: 7, finishing: 16, firstTouch: 14, passing: 11, crossing: 8,
    dribbling: 15, marking: 4, positioning: 6, offTheBall: 17, vision: 10, decisions: 12 };
  const KEEPER = { oneOnOnes: 17, reflexes: 15, aerial: 9, distribution: 18 };

  function build(): { pack: DataPack; striker: PackSquadPlayer; keeper: PackSquadPlayer } {
    const pack = clone();
    pack.id = 'test-ozellik';
    const players = pack.nations[0]!.leagues[0]!.teams![0]!.players;
    const striker = players.find((p) => p.p === 'ST')!;
    const keeper = players.find((p) => p.pos === 'G')!;
    striker.attrs = { ...MEASURED };
    keeper.attrs = { ...KEEPER };
    return { pack, striker, keeper };
  }

  it('verilen değerler aynen kullanılır, ölçülmüş olarak işaretlenir; verilmeyenler tahmindir; genel güç paket puanında kalır', () => {
    const { pack, striker, keeper } = build();
    const keys = packKeys(pack);
    const g = start({ pack });
    for (const [entry, given] of [[striker, MEASURED], [keeper, KEEPER]] as const) {
      const p = g.players.find((x) => x.data?.key === keys.get(entry))!;
      const measured = Object.keys(given).map((name) => KEYS.indexOf(name)).sort((a, b) => a - b);
      expect(p.data!.measured).toEqual(measured);
      for (const [name, value] of Object.entries(given)) expect(toAttr(p.attrs[KEYS.indexOf(name)]!)).toBe(value);
      // Genel güç ölçülmemiş (tahminî) özelliklerle paket puanına çekilir; iç yetenek her zaman özelliklerden hesaplanır.
      expect(p.ca).toBe(Math.round(computeCa(p.attrs, p.pos)));
      expect(Math.abs(shown(p) - entry.ovr!)).toBeLessThanOrEqual(1);
      const view = runQuery(g, 'player', { id: p.id });
      expect(view.data!.measured).toEqual(measured);
      expect(view.data!.packOvr).toBe(entry.ovr);
    }
    // Kalecide bire bir, refleks, hava hâkimiyeti ve dağıtım ayrı alanlardır.
    const gk = g.players.find((x) => x.data?.key === keys.get(keeper))!;
    expect([A.oneOnOnes, A.reflexes, A.aerial, A.distribution].map((i) => toAttr(gk.attrs[i]!))).toEqual([17, 15, 9, 18]);
    // Ölçüm verilmeyen oyuncuda işaret yoktur: bütün özellikleri tahmindir.
    const plain = g.players.find((x) => x.data && x.data.key !== keys.get(striker) && x.data.key !== keys.get(keeper))!;
    expect(plain.data!.measured).toEqual([]);
  });

  it('ölçüm paket puanıyla çelişirse ölçüm korunur: genel güç özelliklerden hesaplanır ve paket puanı ayrı gösterilir', () => {
    const pack = clone();
    pack.id = 'test-celiski';
    const striker = pack.nations[0]!.leagues[0]!.teams![0]!.players.find((p) => p.p === 'ST')!;
    const attrs: Record<string, number> = {};
    for (const name of ATTR_KEYS) attrs[name] = 8;
    striker.attrs = attrs;
    const g = start({ pack });
    const p = g.players.find((x) => x.data?.key === packKeys(pack).get(striker))!;
    expect(p.attrs.every((v) => v === 80)).toBe(true);
    expect(shown(p)).toBe(overallOfAttr(8));
    expect(shown(p)).toBeLessThan(striker.ovr!);
    const view = runQuery(g, 'player', { id: p.id });
    expect(view.data!.packOvr).toBe(striker.ovr);
    expect(view.data!.measured.length).toBe(ATTR_KEYS.length);
  });

  it('ölçüm eklemek öbür oyuncuları ve oyuncunun kimlik alanlarını kaydırmaz', () => {
    const { pack, striker } = build();
    const key = packKeys(pack).get(striker)!;
    const g = start({ pack });
    const base = start();
    const a = g.players.find((x) => x.data?.key === key)!;
    const b = base.players.find((x) => x.data?.key === key)!;
    expect([a.birth, a.height, a.foot, a.pos, a.hidden, a.contract!.end]).toEqual([b.birth, b.height, b.foot, b.pos, b.hidden, b.contract!.end]);
    const other = (state: GameState) => state.players.filter((x) => x.data && x.clubId !== null && x.clubId !== a.clubId).map((x) => [x.data!.key, x.attrs.join(','), x.contract!.wage, x.value]);
    expect(other(g)).toEqual(other(base));
  });

  it('aynı genel güçte iki profil: mevki puanı aynı, role uygunluk ayrı gösterilir', () => {
    const pack = clone();
    pack.id = 'test-profil';
    // Başlangıçta kulüpte olan forvetler (1 Temmuz'dan sonra gelenler başlangıçta başka yerdedir).
    // Tahminle eklenen (V3) oyuncu kadro planına sığmayabilir: kaynaklı kayıtlar seçilir.
    const forwards = pack.nations[0]!.leagues[0]!.teams!.flatMap((t) => t.players).filter((p) => p.p === 'ST' && p.move === undefined && !p.est);
    expect(forwards.length).toBeGreaterThanOrEqual(2);
    const [air, run] = forwards as [PackSquadPlayer, PackSquadPlayer];
    air.ovr = 76;
    run.ovr = 76;
    air.pot = 78;
    run.pot = 78;
    air.attrs = { heading: 18, jumping: 18, strength: 17, pace: 9, acceleration: 9 };
    run.attrs = { pace: 18, acceleration: 18, offTheBall: 17, heading: 8, jumping: 8, strength: 9 };
    const keys = packKeys(pack);
    const g = start({ pack });
    const pa = g.players.find((x) => x.data?.key === keys.get(air))!;
    const pr = g.players.find((x) => x.data?.key === keys.get(run))!;
    expect(shown(pa)).toBe(76);
    expect(shown(pr)).toBe(76);
    expect(Math.abs(positionRating(pa.attrs, P.ST) - positionRating(pr.attrs, P.ST))).toBeLessThan(0.7);
    const fit = (p: Player, role: string) => runQuery(g, 'player', { id: p.id }).roleFits.find((r) => r.role === role)!.fit;
    expect(fit(pa, 'targetMan')).toBeGreaterThan(fit(pr, 'targetMan') + 8);
    expect(fit(pr, 'advancedForward')).toBeGreaterThan(fit(pa, 'advancedForward') + 5);
    expect(runQuery(g, 'player', { id: pa.id }).roleFits[0]!.role).toBe('targetMan');
  });

  it('şema: özellik adı ve değeri, doğum günü biçimi denetlenir', () => {
    const at = (edit: (p: PackSquadPlayer) => void): string => {
      const pack = clone();
      edit(pack.nations[0]!.leagues[0]!.teams![0]!.players[0]!);
      return pathOf(pack);
    };
    const base = 'nations[0].leagues[0].teams[0].players[0]';
    expect(at((p) => void (p.attrs = { pace: 14, heading: 1, vision: 20 }))).toBe('');
    expect(at((p) => void (p.attrs = { speed: 14 }))).toBe(`${base}.attrs.speed`);
    expect(at((p) => void (p.attrs = { pace: 21 }))).toBe(`${base}.attrs.pace`);
    expect(at((p) => void (p.attrs = { pace: 0 }))).toBe(`${base}.attrs.pace`);
    expect(at((p) => void (p.attrs = { pace: 12.5 }))).toBe(`${base}.attrs.pace`);
    expect(at((p) => void (p.bd = '02-28'))).toBe('');
    expect(at((p) => void (p.bd = '02-30'))).toBe(`${base}.bd`);
    expect(at((p) => void (p.bd = '2-3'))).toBe(`${base}.bd`);
    expect(at((p) => void (p.bd = '13-01'))).toBe(`${base}.bd`);
  });
});
