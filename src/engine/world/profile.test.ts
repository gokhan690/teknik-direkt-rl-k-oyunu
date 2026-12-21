import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, validatePack, type DataPack, type PackPlayerStats, type PackSquadPlayer } from '../datapack/schema';
import { A, P } from '../model/attrs';
import { EngineError } from '../model/errors';
import { HB, HABIT_MAX } from '../model/habits';
import type { GameState, Player } from '../model/state';
import { archetype, archetypeOf, ARCHETYPES, profileHabits } from '../player/archetypes';
import { canTrainHabit } from '../player/habits';
import { deserializeGame, serializeGame } from '../save/save';
import { createGame } from '../sim/newGame';
import { playerView } from '../views/squad';
import { statAttrs } from './statAttrs';
import { STAT_PROFILE_MINUTES, statProfile } from './statProfile';

/**
 * V4 A3: oyuncu bazında profil. Paketteki profil her kariyerde aynı alışkanlıkları verir, kota doldurmaz, künyede
 * dayanağıyla görünür; istatistikten profil yalnızca yeterli dakikada ve belirgin kanıtta çıkar.
 */

const clone = () => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
const start = (pack: unknown, seed = 'profil'): GameState => createGame({ seed, managerName: 'Test Menajer', clubId: 0, pack });

function pathOf(raw: unknown): string {
  try {
    validatePack(raw);
  } catch (e) {
    if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
    throw e;
  }
  return '';
}

function squad(pack: DataPack): PackSquadPlayer[] {
  return pack.nations[0]!.leagues[0]!.teams![0]!.players;
}

function playerOf(g: GameState, pack: DataPack, e: PackSquadPlayer): Player {
  const key = packKeys(pack).get(e);
  return g.players.find((p) => p.data?.key === key)!;
}

describe('rol arketipleri', () => {
  it('her arketip geçerli, çelişkisiz ve karşıtıyla aynı mevkide', () => {
    for (const a of ARCHETYPES) {
      expect(a.habits.length).toBeLessThanOrEqual(HABIT_MAX);
      expect(profileHabits(a.key, undefined)).toEqual([...a.habits].sort((x, y) => x - y));
      const rival = archetype(a.rival)!;
      expect(rival.rival).toBe(a.key);
      expect(rival.pos.some((p) => a.pos.includes(p))).toBe(true);
    }
  });

  it('alışkanlıklardan arketip okunur; süpürme alışkanlığı olmayan kaleci çizgi kalecisidir', () => {
    expect(archetypeOf([HB.runsBehind, HB.attacksAerial, HB.powerShots], P.ST)).toBe('runnerStriker');
    expect(archetypeOf([HB.dropsDeep, HB.oneTouch], P.ST)).toBe('linkStriker');
    expect(archetypeOf([HB.cutsInside, HB.tightDribble], P.AMR)).toBe('invertedWinger');
    expect(archetypeOf([HB.cutsInside, HB.switchesPlay], P.DL)).toBe('invertedFullback');
    expect(archetypeOf([HB.cutsInside], P.AMR)).toBeNull();
    expect(archetypeOf([], P.GK)).toBe('lineKeeper');
    expect(archetypeOf([HB.sweeperKeeper, HB.buildsFromBack], P.GK)).toBe('sweeperKeeper');
    expect(archetypeOf([HB.runsBehind, HB.attacksAerial], P.DC)).toBeNull();
  });
});

describe('paket profili', () => {
  it('yazılan alışkanlıklar aynen uygulanır, kota doldurulmaz ve her tohumda aynıdır', () => {
    const pack = clone();
    const st = squad(pack).find((p) => p.p === 'ST')!;
    const gk = squad(pack).find((p) => p.pos === 'G')!;
    st.prof = { arch: 'linkStriker', basis: 'editor', ev: ['style'], conf: 2, date: '2026-12-01' };
    gk.prof = { arch: 'lineKeeper', basis: 'editor', ev: ['style'], conf: 3, date: '2026-12-01' };
    expect(pathOf(pack)).toBe('');
    const seen = new Set<string>();
    for (const seed of ['profil-1', 'profil-2', 'profil-3']) {
      const g = start(pack, seed);
      const striker = playerOf(g, pack, st);
      const keeper = playerOf(g, pack, gk);
      // Arketipin iki alışkanlığı; dörde tamamlanmaz.
      expect(striker.habits).toEqual([HB.oneTouch, HB.dropsDeep]);
      expect(keeper.habits).toEqual([]);
      expect(striker.data!.prof).toEqual({ basis: 'editor', arch: 'linkStriker', ev: ['style'], conf: 2, habits: [HB.oneTouch, HB.dropsDeep] });
      seen.add(striker.habits.join(','));
    }
    expect(seen.size).toBe(1);
  });

  it('profili olmayan oyuncunun alışkanlıkları ve öteki oyuncuların üretimi değişmez', () => {
    const base = start(clone());
    const pack = clone();
    const st = squad(pack).find((p) => p.p === 'ST')!;
    st.prof = { habits: ['runsBehind'], basis: 'editor', ev: ['style'], conf: 2, date: '2026-12-01' };
    const g = start(pack);
    const key = packKeys(pack).get(st);
    const twins = new Map(base.players.map((x) => [x.id, x]));
    expect(g.players.length).toBe(base.players.length);
    for (const p of g.players) {
      const twin = twins.get(p.id)!;
      if (p.data?.key === key) {
        expect(p.habits).toEqual([HB.runsBehind]);
        // Yalnızca alışkanlıklar değişir: özellikler, beden ve sözleşme aynı akışlardan gelir.
        expect(p.attrs).toEqual(twin.attrs);
        expect(p.contract).toEqual(twin.contract);
      } else {
        expect(p.habits).toEqual(twin.habits);
        expect(p.data?.prof).toEqual(twin.data?.prof);
      }
    }
  });

  it('künyede rol tipi, dayanak etiketi ve kanıt görünür; kayıttan sonra aynı kalır; antrenmanla değişebilir', () => {
    const pack = clone();
    const wing = squad(pack).find((p) => p.p === 'AMR' || p.p === 'AML' || p.p === 'MR' || p.p === 'ML')!;
    wing.prof = { arch: 'invertedWinger', basis: 'editor', ev: ['foot', 'pos'], conf: 3, date: '2026-12-01' };
    const g = start(pack);
    const p = playerOf(g, pack, wing);
    const view = playerView(g, p.id).profile!;
    expect(view).toEqual({ arch: 'invertedWinger', label: 'editor', ev: ['foot', 'pos'], conf: 3, changed: false });
    const back = deserializeGame(serializeGame(g));
    expect(playerView(back, p.id).profile).toEqual(view);
    // Profil kilit değildir: yeni alışkanlık çalışılabilir, bırakılan alışkanlık "değişti" olarak görünür.
    expect(canTrainHabit(p, HB.shootsFromDistance, true)).toBe(true);
    expect(canTrainHabit(p, HB.cutsInside, false)).toBe(true);
    p.habits = [HB.tightDribble];
    expect(playerView(g, p.id).profile).toMatchObject({ arch: null, label: 'editor', changed: true });
    // Profili olmayan oyuncu: model tahmini.
    const other = g.players.find((x) => x.clubId === 0 && x.data && !x.data.prof)!;
    expect(playerView(g, other.id).profile).toMatchObject({ label: 'model', ev: [], conf: null, changed: false });
  });

  it('geçersiz profil reddedilir', () => {
    const bad = (edit: (st: PackSquadPlayer, gk: PackSquadPlayer) => void): string => {
      const pack = clone();
      edit(squad(pack).find((p) => p.p === 'ST')!, squad(pack).find((p) => p.pos === 'G')!);
      return pathOf(pack);
    };
    const ok = { basis: 'editor' as const, ev: ['style' as const], conf: 2, date: '2026-12-01' };
    // Bilinmeyen arketip, mevkiye uymayan arketip.
    expect(bad((st) => { st.prof = { ...ok, arch: 'poacher' }; })).toMatch(/prof\.arch$/);
    expect(bad((st) => { st.prof = { ...ok, arch: 'sweeperKeeper' }; })).toMatch(/prof\.arch$/);
    // Çelişen alışkanlık (arkaya koşar ↔ geriye gelir) ve dördü aşan liste.
    expect(bad((st) => { st.prof = { ...ok, arch: 'runnerStriker', habits: ['dropsDeep'] }; })).toMatch(/prof\.habits$/);
    expect(bad((st) => { st.prof = { ...ok, arch: 'runnerStriker', habits: ['powerShots', 'shootsEarly', 'pressesHard'] }; })).toMatch(/prof\.habits$/);
    // Dayanak: boş kanıt, düşük güven, kaynaksız istatistik, editörün istatistik kanıtı öne sürmesi, boş profil.
    expect(bad((st) => { st.prof = { ...ok, arch: 'linkStriker', ev: [] }; })).toMatch(/prof\.ev$/);
    expect(bad((st) => { st.prof = { ...ok, arch: 'linkStriker', conf: 1 }; })).toMatch(/prof\.conf$/);
    expect(bad((st) => { st.prof = { arch: 'linkStriker', basis: 'stats', ev: ['stats'], conf: 2, date: '2026-12-01' }; })).toMatch(/prof\.src$/);
    expect(bad((st) => { st.prof = { ...ok, arch: 'linkStriker', ev: ['stats'] }; })).toMatch(/prof\.ev$/);
    expect(bad((st) => { st.prof = { ...ok }; })).toMatch(/prof$/);
    expect(bad((st) => { st.prof = { arch: 'linkStriker', basis: 'stats', ev: ['stats'], conf: 2, date: '2026-12-01', src: 'yok-boyle-kaynak' }; })).toMatch(/prof$/);
  });
});

describe('istatistikten profil', () => {
  const striker = (over: Partial<PackPlayerStats>): PackPlayerStats => ({ min: 3000, shots: 130, aerialWon: 100, aerialLost: 60, keyPasses: 12, ...over });

  it('az dakikalı oyuncudan arketip çıkmaz; yeterli dakikada belirgin kanıt gerekir', () => {
    // 3000 dakikada 90 dakikaya 3,9 şut, 3 hava topu, 0,36 kilit pas: arkaya koşan/hava topu santrforu.
    expect(statProfile(striker({}), P.ST)).toEqual({ arch: 'runnerStriker', conf: 2 });
    // Aynı oranlar 400 dakikada: birkaç başarılı hareket oyuncuyu tanımlamaz.
    expect(statProfile({ min: 400, shots: 18, aerialWon: 14, aerialLost: 8, keyPasses: 2 }, P.ST)).toBeNull();
    expect(statProfile(striker({ min: STAT_PROFILE_MINUTES - 1 }), P.ST)).toBeNull();
    // Belirsiz: şutu da kilit pası da olağan düzeyde.
    expect(statProfile({ min: 3000, shots: 87, aerialWon: 60, aerialLost: 60, keyPasses: 30 }, P.ST)).toBeNull();
    // Geriye gelen santrfor: kilit pas yüksek, hava topu az.
    expect(statProfile({ min: 3000, shots: 80, aerialWon: 20, aerialLost: 40, keyPasses: 60 }, P.ST)?.arch).toBe('linkStriker');
    // Kanat ve bek.
    expect(statProfile({ min: 3000, dribbles: 110, shots: 110, crosses: 15 }, P.AMR)?.arch).toBe('invertedWinger');
    expect(statProfile({ min: 3000, dribbles: 40, shots: 30, crosses: 60 }, P.AML)?.arch).toBe('touchlineWinger');
    expect(statProfile({ min: 3000, crosses: 50, keyPasses: 15 }, P.DL)?.arch).toBe('overlappingFullback');
    expect(statProfile({ min: 3000, crosses: 10, keyPasses: 50 }, P.DR)?.arch).toBe('invertedFullback');
    // Kalecide süpürücülüğü gösteren istatistik yok: sonuç çıkmaz.
    expect(statProfile({ min: 3000, savePct: 75, claims: 60 }, P.GK)).toBeNull();
    // Stoperde arketip tanımlı değil.
    expect(statProfile({ min: 3000, tackles: 90 }, P.DC)).toBeNull();
  });

  it('topa sahip olma oranı sayıyı düzeltir: aynı sayı, topa az sahip olan takımda daha çok şey söyler', () => {
    const base = { min: 3000, crosses: 32, keyPasses: 18 };
    // Sınırda bek: %50 topla arketip çıkmaz, %38 topla (az fırsatla aynı orta) çıkar, %65 topla çıkmaz.
    expect(statProfile({ ...base, poss: 50 }, P.DL)).toBeNull();
    expect(statProfile({ ...base, poss: 38 }, P.DL)?.arch).toBe('overlappingFullback');
    expect(statProfile({ ...base, poss: 65 }, P.DL)).toBeNull();
    // Özellik tahmininde de: topa çok sahip olan takımda aynı top kapma daha değerlidir (fırsat az).
    const tackle = (poss?: number): number => statAttrs({ min: 3000, tackles: 70, poss }, P.DC).find((x) => x.attr === A.tackling)!.value;
    expect(tackle(65)).toBeGreaterThan(tackle(50));
    expect(tackle(35)).toBeLessThan(tackle(50));
    expect(tackle(undefined)).toBe(tackle(50));
  });

  it('penaltı golleri bitiricilikten ayrılır; hız hiçbir istatistikten çıkmaz', () => {
    const fin = (stats: PackPlayerStats): number => statAttrs(stats, P.ST).find((x) => x.attr === A.finishing)!.value;
    expect(fin({ min: 3000, goals: 20, pens: 8 })).toBe(fin({ min: 3000, goals: 12 }));
    expect(fin({ min: 3000, goals: 20, pens: 8 })).toBeLessThan(fin({ min: 3000, goals: 20 }));
    const all = statAttrs({ min: 3000, goals: 20, shots: 90, keyPasses: 40, crosses: 20, dribbles: 50, tackles: 20, interceptions: 10, aerialWon: 40, aerialLost: 40, passPct: 80 }, P.ST);
    for (const pace of [A.pace, A.acceleration]) expect(all.some((x) => x.attr === pace)).toBe(false);
    // Penaltı, toplam golü aşamaz.
    const pack = clone();
    squad(pack).find((p) => p.p === 'ST')!.stats = { min: 900, goals: 2, pens: 3 };
    expect(pathOf(pack)).toMatch(/stats\.pens$/);
  });

  it('yeterli istatistiği olan oyuncu kariyere hesaplanan arketiple başlar ve "istatistikten hesaplandı" görünür', () => {
    const pack = clone();
    const st = squad(pack).find((p) => p.p === 'ST')!;
    // Yerleşik pakette bu oyuncunun editör profili olabilir: istatistik yolu, profil yazılmamış oyuncuda sınanır.
    delete st.prof;
    st.stats = striker({ min: 4000, shots: 180, aerialWon: 150, aerialLost: 60, keyPasses: 10 });
    const g = start(pack);
    const p = playerOf(g, pack, st);
    expect(p.habits).toEqual([HB.runsBehind, HB.attacksAerial]);
    expect(playerView(g, p.id).profile).toMatchObject({ arch: 'runnerStriker', label: 'computed', ev: ['stats'] });
    // Pakette yazılı profil istatistikten önce gelir.
    st.prof = { arch: 'linkStriker', basis: 'editor', ev: ['style'], conf: 2, date: '2026-12-01' };
    expect(playerOf(start(pack), pack, st).habits).toEqual([HB.oneTouch, HB.dropsDeep]);
  });
});
