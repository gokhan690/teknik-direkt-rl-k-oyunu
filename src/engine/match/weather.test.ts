import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { fromYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { fixtureById } from '../model/friendly';
import { labFixtures, labMatch, labWorld, meanCond } from '../planLab';
import { setupMatch } from '../sim/matchday';
import { homeView } from '../views/home';
import { matchView } from '../views/matchView';
import { playToEnd } from './engine';
import { varOn } from './var';
import { climateOf, WEATHER, weatherOf } from './weather';

const world = labWorld('hava', 3);
/** Laboratuvar dünyasında yalnız bir ülkenin kulüpleri vardır: başka ülkenin iklimi, kulübün ülkesi değiştirilerek denenir. */
const inNation = (code: string) => ({ ...world, clubs: world.clubs.map((c) => (c.id === 3 ? { ...c, nation: world.nations.findIndex((n) => n.code === code) } : c)) });
/** Kulübün sahasında verilen ayın bütün günlerinde (on sezon) hava sayıları. */
function tally(code: string, month: number): number[] {
  const out = [0, 0, 0, 0, 0];
  const state = inNation(code);
  for (let year = 2027; year < 2037; year++) for (let day = 1; day <= 28; day++) out[weatherOf(state, { home: 3, day: fromYmd(year, month, day) })]!++;
  return out;
}

describe('hava', () => {
  it('iklim tablosundaki kodlar oyundaki ülkelerdir ve yalnız bir bölgede geçer', () => {
    const codes = BALANCE.climate.regions.flatMap((r) => r.split(' ').filter((c) => c !== ''));
    const known = new Set(DEFAULT_PACK.nations.map((n) => n.code));
    expect(codes.filter((c) => !known.has(c))).toEqual([]);
    expect(new Set(codes).size).toBe(codes.length);
  });

  it('aynı gün aynı sahada hep aynı havadır, tohumla ve günle değişir', () => {
    const home = 3;
    const days = Array.from({ length: 60 }, (_, i) => weatherOf(world, { home, day: 200 + i }));
    expect(Array.from({ length: 60 }, (_, i) => weatherOf(world, { home, day: 200 + i }))).toEqual(days);
    expect(new Set(days).size).toBeGreaterThan(1);
    const other = labWorld('hava-2', 3);
    expect(Array.from({ length: 60 }, (_, i) => weatherOf(other, { home, day: 200 + i }))).not.toEqual(days);
  });

  it('iklime ve mevsime uyar: kışın kar Almanya\'da sık, İspanya\'da nadir; yazın sıcak İspanya\'da', () => {
    const [german, spanish] = [tally('GER', 1), tally('ESP', 1)];
    expect(german[WEATHER.snow]!).toBeGreaterThan(spanish[WEATHER.snow]! * 4);
    expect(german[WEATHER.heat]).toBe(0);
    const summer = tally('ESP', 8);
    expect(summer[WEATHER.snow]).toBe(0);
    expect(summer[WEATHER.heat]!).toBeGreaterThan(tally('ENG', 8)[WEATHER.heat]! * 3);
    expect(tally('ENG', 11)[WEATHER.rain]!).toBeGreaterThan(summer[WEATHER.rain]!);
  });

  it('güney yarımkürede mevsim terstir: Arjantin, Uruguay ve Şili aralıkta sıcak, kar yağmaz; Meksika yaylasında da kar yoktur', () => {
    for (const code of ['ARG', 'URU', 'CHI']) {
      const summer = tally(code, 12);
      expect(summer[WEATHER.snow], code).toBe(0);
      expect(summer[WEATHER.heat]!, code).toBeGreaterThan(tally(code, 7)[WEATHER.heat]! + 30);
    }
    expect(tally('MEX', 2)[WEATHER.snow]).toBe(0);
    expect(tally('MEX', 7)[WEATHER.rain]!).toBeGreaterThan(tally('MEX', 1)[WEATHER.rain]! * 3);
  });

  it('bütün bölgelerin olasılıkları geçerlidir ve açık havaya yer bırakır', () => {
    for (const region of BALANCE.climate.odds) {
      expect(region).toHaveLength(4);
      for (const odds of region) {
        expect(odds).toHaveLength(4);
        expect((odds as readonly number[]).reduce((a, b) => a + b, 0)).toBeLessThan(90);
      }
    }
    // Ligi olan ülkelerin bölgesi tabloda bilinçli seçilmiştir; tablo dışındaki ülke karasal sayılır.
    expect(climateOf('ENG', 1)).not.toEqual(climateOf('GER', 1));
    expect(climateOf('XXX', 1)).toEqual(climateOf('GER', 1));
  });

  it('maç önü ekranı ile maç aynı havayı görür', () => {
    const view = homeView(world);
    const next = fixtureById(world, view.next!.id)!;
    expect(view.weather).toBe(weatherOf(world, next));
    const ms = setupMatch(world, next, true, [false, true]);
    expect(ms.weather ?? 0).toBe(view.weather);
    expect(varOn(ms)).toBe(view.video);
    const state = { ...world, live: ms, pending: { kind: 'match' as const, fixture: next.id } };
    expect(matchView(state)!.weather).toBe(view.weather);
    expect(matchView(state)!.video).toBe(view.video);
  });

  it('sıcakta iki takım da daha çok yorulur, karda iki takımın da pası bozulur', () => {
    const fixtures = labFixtures(world, 12);
    const play = (weather: number) => {
      const out = { cond: [0, 0], ok: [0, 0] };
      fixtures.forEach((f, i) => {
        const { ms } = labMatch(world, f, `hava-${i}`, 0, 0);
        ms.weather = weather;
        playToEnd(ms);
        for (const s of [0, 1]) {
          out.cond[s]! += meanCond(ms, s) / fixtures.length;
          out.ok[s]! += ms.teams[s]!.stats.passOk / ms.teams[s]!.stats.passes / fixtures.length;
        }
      });
      return out;
    };
    const [clear, snow, heat] = [play(WEATHER.clear), play(WEATHER.snow), play(WEATHER.heat)];
    for (const s of [0, 1]) {
      expect(heat.cond[s]!).toBeLessThan(clear.cond[s]! - 0.8);
      expect(snow.ok[s]!).toBeLessThan(clear.ok[s]! - 0.005);
    }
  });
});
