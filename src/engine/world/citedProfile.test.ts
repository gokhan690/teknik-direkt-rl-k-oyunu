import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { distributionPack, sourceLicence } from '../datapack/licence';
import { packKeys, packSquadTeams, validatePack, type DataPack, type PackProfile, type PackSquadPlayer } from '../datapack/schema';
import { EngineError } from '../model/errors';
import { HB } from '../model/habits';
import type { GameState } from '../model/state';
import { profileHabits } from '../player/archetypes';
import { deserializeGame, serializeGame } from '../save/save';
import { createGame } from '../sim/newGame';
import { playerView } from '../views/squad';

/**
 * V4.1 V2c: kaynakta yazılı oyun tarzı profili (`basis: 'cited'`). Alışkanlıklar, oyuncu maddelerinin oyun tarzı
 * bölümleri tek tek okunarak yazıldı; her alışkanlığın güveni ve okur sayısı ayrı, dayanılan madde sürümleri
 * `[dil, sürüm]` olarak tutulur. Kaynaksız alan tahmin etiketini korur.
 */

const clone = (): DataPack => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
const squad = (pack: DataPack): PackSquadPlayer[] => pack.nations[0]!.leagues[0]!.teams![0]!.players;
const ok: PackProfile = { habits: ['runsBehind', 'powerShots'], basis: 'cited', ev: ['text'], conf: 3, date: '2026-12-14', src: 'vikipedi-tarz', hc: [3, 2], cite: [['en', 1000]] };

function pathOf(raw: unknown): string {
  try {
    validatePack(raw);
  } catch (e) {
    if (e instanceof EngineError && e.code === 'pack.invalid') return String(e.params.path);
    throw e;
  }
  return '';
}

function entries(pack: DataPack): PackSquadPlayer[] {
  return packSquadTeams(pack.nations).flatMap((t) => t.players);
}

describe('kaynaklı profil şeması', () => {
  const bad = (edit: (st: PackSquadPlayer, gk: PackSquadPlayer) => void): string => {
    const pack = clone();
    const team = squad(pack);
    const st = team.find((p) => p.p === 'ST')!;
    const gk = team.find((p) => p.pos === 'G')!;
    delete st.noStyle;
    delete gk.noStyle;
    edit(st, gk);
    return pathOf(pack);
  };

  it('geçerli kaynaklı profil kabul edilir; çizgi kalecisi açık ifadeyle boş liste taşıyabilir', () => {
    expect(bad((st) => { st.prof = { ...ok }; })).toBe('');
    expect(bad((st) => { st.prof = { ...ok, hr: [2, 1], cite: [['en', 1000], ['it', 7]] }; })).toBe('');
    expect(bad((st) => { st.prof = { ...ok, arch: 'runnerStriker', habits: ['runsBehind', 'attacksAerial'], hc: [3, 3] }; })).toBe('');
    expect(bad((_, gk) => { gk.prof = { ...ok, arch: 'lineKeeper', habits: [], hc: [], conf: 2 }; })).toBe('');
  });

  it('eksik ya da tutarsız kaynaklı profil reddedilir', () => {
    // Atıf, güven listesi, okur listesi, kanıt türü ve kaynak zorunlu ve tutarlı olmalı.
    expect(bad((st) => { st.prof = { ...ok, cite: [] }; })).toMatch(/prof\.cite$/);
    expect(bad((st) => { const { cite: _, ...rest } = ok; st.prof = rest; })).toMatch(/prof\.cite$/);
    expect(bad((st) => { st.prof = { ...ok, cite: [['EN', 1000]] }; })).toMatch(/prof\.cite\[0\]$/);
    expect(bad((st) => { st.prof = { ...ok, cite: [['en', 1000], ['en', 1000]] }; })).toMatch(/prof\.cite$/);
    expect(bad((st) => { st.prof = { ...ok, hc: [3] }; })).toMatch(/prof\.hc$/);
    expect(bad((st) => { st.prof = { ...ok, hc: [3, 1] }; })).toMatch(/prof\.hc\[1\]$/);
    expect(bad((st) => { st.prof = { ...ok, hr: [3, 1] }; })).toMatch(/prof\.hr\[0\]$/);
    expect(bad((st) => { st.prof = { ...ok, conf: 2 }; })).toMatch(/prof\.conf$/);
    expect(bad((st) => { st.prof = { ...ok, ev: ['style'] }; })).toMatch(/prof\.ev$/);
    expect(bad((st) => { const { src: _, ...rest } = ok; st.prof = rest; })).toMatch(/prof\.src$/);
    expect(bad((st) => { st.prof = { ...ok, src: 'yok-boyle-kaynak' }; })).toMatch(/prof$/);
    // Boş liste yalnız açık çizgi kalecisi ifadesiyle; arketipin alışkanlıkları listede açıkça bulunur.
    expect(bad((st) => { st.prof = { ...ok, habits: [], hc: [], conf: 2 }; })).toMatch(/prof\.habits$/);
    expect(bad((st) => { st.prof = { ...ok, arch: 'runnerStriker' }; })).toMatch(/prof\.arch$/);
    // Beşten fazla, çelişen, mevkiye uymayan (kaleci alışkanlığı) liste.
    expect(bad((st) => { st.prof = { ...ok, habits: ['runsBehind', 'dropsDeep'] }; })).toMatch(/prof\.habits$/);
    expect(bad((st) => { st.prof = { ...ok, habits: ['runsBehind', 'sweeperKeeper'] }; })).toMatch(/prof\.habits$/);
    expect(bad((_, gk) => { gk.prof = { ...ok, habits: ['sweeperKeeper', 'tightDribble'], hc: [3, 3] }; })).toMatch(/prof\.habits$/);
    // Başka dayanak kaynaklı profil alanı taşıyamaz; "okundu, kanıt yok" işareti kaynaklı profille birlikte olmaz.
    expect(bad((st) => { st.prof = { arch: 'linkStriker', basis: 'editor', ev: ['style'], conf: 2, date: '2026-12-01', hc: [] }; })).toMatch(/prof\.cite$/);
    expect(bad((st) => { st.prof = { ...ok }; st.noStyle = true; })).toMatch(/noStyle$/);
  });
});

describe('yerleşik paketteki kaynaklı profiller', () => {
  const all = entries(DEFAULT_PACK);
  const cited = all.filter((p) => p.prof?.basis === 'cited');

  it('en az 1.000 oyuncu kaynaklı profil taşır; her biri en az bir sürüm atıflar ve dağıtıma uygun kaynağa dayanır', () => {
    expect(cited.length).toBeGreaterThanOrEqual(1000);
    const src = DEFAULT_PACK.sources!.find((s) => s.id === 'vikipedi-tarz')!;
    expect(sourceLicence(src)).toBe('attribution');
    for (const p of cited) {
      expect(p.prof!.cite!.length).toBeGreaterThan(0);
      expect(p.prof!.src).toBe('vikipedi-tarz');
      expect(p.prof!.hc!.length).toBe(p.prof!.habits!.length);
      expect(p.noStyle).toBeUndefined();
      // Kota yok: yazılan liste aynen uygulanır (hiçbiri atılmaz, hiçbiri eklenmez).
      expect(profileHabits(p.prof!.arch, p.prof!.habits).length).toBe(p.prof!.habits!.length);
    }
    expect(() => validatePack(DEFAULT_PACK)).not.toThrow();
  });

  it('dağıtıma uygun paket kaynaklı profilleri korur', () => {
    const { pack, report } = distributionPack(DEFAULT_PACK);
    const kept = entries(pack).filter((p) => p.prof?.basis === 'cited');
    expect(kept.length).toBe(cited.length);
    expect(report.restricted).not.toContain('vikipedi-tarz');
    expect(entries(pack).filter((p) => p.noStyle).length).toBe(all.filter((p) => p.noStyle).length);
  });
});

describe('kariyer başında kaynaklı alışkanlıklar', () => {
  const keys = packKeys(DEFAULT_PACK);
  const byKey = new Map(entries(DEFAULT_PACK).map((p) => [keys.get(p)!, p]));

  it('kaynaklı oyuncu her tohumda tam olarak yazılan alışkanlıklarla başlar; kanıtsız okunan oyuncuya profil verilmez', () => {
    const seen = new Map<string, string>();
    for (const seed of ['tarz-1', 'tarz-2', 'tarz-3']) {
      const g = createGame({ seed, managerName: 'Test Menajer', clubId: 0, nations: [0, 1, 2, 3, 4, 5], light: true });
      let cited = 0;
      let none = 0;
      for (const p of g.players) {
        const e = p.data ? byKey.get(p.data.key) : undefined;
        if (!e) continue;
        if (e.prof?.basis === 'cited') {
          cited++;
          const want = profileHabits(e.prof.arch, e.prof.habits);
          expect(p.habits).toEqual(want);
          expect(p.data!.prof).toMatchObject({ basis: 'cited', habits: want, conf: e.prof.conf, cites: e.prof.cite!.length });
          const before = seen.get(p.data!.key);
          if (before !== undefined) expect(p.habits.join(',')).toBe(before);
          seen.set(p.data!.key, p.habits.join(','));
        } else if (e.noStyle && !e.prof) {
          // Okundu ama kanıt yok: profil yazılmaz, alışkanlıklar tohumdan üretilen tahmin olarak kalır.
          none++;
          expect(p.data!.prof?.basis).not.toBe('cited');
        }
      }
      expect(cited).toBeGreaterThanOrEqual(1000);
      expect(none).toBeGreaterThan(0);
    }
  });

  it('künyede kaynaklı etiket, güven ve atıf sayısı görünür; editör ve model etiketleri ayrı kalır; kayıttan sonra aynı', () => {
    const g: GameState = createGame({ seed: 'tarz-etiket', managerName: 'Test Menajer', clubId: 0 });
    const own = g.players.filter((p) => p.clubId === 0 && p.data);
    const cited = own.find((p) => p.data!.prof?.basis === 'cited' && p.data!.prof.habits.length > 0)!;
    const view = playerView(g, cited.id).profile!;
    const mark = cited.data!.prof!;
    expect(view).toMatchObject({ label: 'cited', ev: ['text'], conf: mark.conf, total: mark.habits.length, changed: false });
    expect(view.high).toBe(mark.hc!.filter((c) => c === 3).length);
    expect(view.cites).toBeGreaterThan(0);
    expect(playerView(deserializeGame(serializeGame(g)), cited.id).profile).toEqual(view);
    const plain = own.find((p) => !p.data!.prof)!;
    const model = playerView(g, plain.id).profile!;
    expect(model).toMatchObject({ label: 'model', ev: [], conf: null, changed: false });
    expect(model.cites).toBeUndefined();
    // Antrenmanla değişen profil "değişti" görünür ama dayanağı aynı kalır.
    cited.habits = [HB.pressesHard];
    expect(playerView(g, cited.id).profile).toMatchObject({ label: 'cited', changed: true });
  });
});
