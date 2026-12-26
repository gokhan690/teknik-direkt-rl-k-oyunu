/**
 * V4 A1.1 — rapor ve iki ekran aynı sayımı verir. Denetim raporu (`npm run audit:data`, `sayim.ts`), yeni oyun ekranı
 * (Worker komutu `previewCensus`) ve Kulüp → Oyun ekranı (Worker sorgusu `dataInfo`, `census` alanı) üç dünyanın her
 * birinde birebir aynı sayıları verir; üçü de `worldCensus`'u çağırır (kaynak taraması aşağıda).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { CensusView, DataInfoView } from '../../src/engine';
import { CENSUS_MISSING } from '../../src/engine/views/census';
import { START_REASONS, startStatus } from '../../src/engine/world/startStatus';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { EngineHost } from '../../src/worker/host';
import { fetchLocalLayer } from '../../src/worker/localLayer';
import type { SaveStore } from '../../src/worker/persistence';
import type { Commands } from '../../src/worker/protocol';
import { CENSUS_WORLDS, censusGame, censusOptions, censusSection, v3Census } from './sayim';
import { worldCensus } from '../../src/engine/views/census';
import { fromYmd } from '../../src/engine/core/gameDate';

function host() {
  let id = 0;
  // Yeni oyun ve sayım kayıt deposuna dokunmaz.
  const h = new EngineHost({ store: {} as SaveStore, emit: () => undefined, now: () => 0, layer: fetchLocalLayer });
  const cmd = async <K extends 'previewCensus' | 'newGame'>(name: K, args: Commands[K]['args']): Promise<Commands[K]['result']> => {
    const res = await h.handle({ id: ++id, kind: 'cmd', name, args } as Parameters<EngineHost['handle']>[0]);
    if (!res.ok) throw new Error(`komut başarısız: ${res.error.code}`);
    return res.data as Commands[K]['result'];
  };
  const dataInfo = async (): Promise<DataInfoView> => {
    const res = await h.handle({ id: ++id, kind: 'query', type: 'dataInfo', args: {} } as Parameters<EngineHost['handle']>[0]);
    if (!res.ok) throw new Error(`sorgu başarısız: ${res.error.code}`);
    return res.data as DataInfoView;
  };
  return { cmd, dataInfo };
}

describe('dünya sayımı: rapor, yeni oyun ekranı ve Kulüp ekranı aynı fonksiyon, aynı sayılar (V4 A1.1)', () => {
  const report = censusSection();
  const status = startStatus(DEFAULT_PACK, fromYmd(2026, 7, 1));

  for (const w of CENSUS_WORLDS) {
    it(`${w.name}: rapor = yeni oyun ön izlemesi = oyundaki veri ekranı`, async () => {
      const { cmd, dataInfo } = host();
      const preview: CensusView = await cmd('previewCensus', censusOptions(w.id));
      await cmd('newGame', { ...censusOptions(w.id), managerName: 'Sayım' });
      const screen = (await dataInfo()).census;
      expect(report.json[w.id]).toEqual(preview);
      expect(screen).toEqual(preview);
      // Raporun yazdığı satır gerçekten bu sayıdan: dünyaya giren adlı oyuncu ve toplam tabloda.
      const text = report.lines.join('\n');
      expect(text).toContain(`| Dünyaya giren adlı futbolcu | ${v3Census()[w.id].inWorld.toLocaleString('tr-TR')} | ${preview.inWorld.toLocaleString('tr-TR')} |`);
      // Paket = dünyaya giren + girmeyen; başlangıçta "sonradan ayrılan" yoktur.
      expect(preview.inWorld + preview.missing.reduce((a, b) => a + b, 0)).toBe(preview.pack);
      expect(preview.missing[CENSUS_MISSING.indexOf('left')]).toBe(0);
      // Kadro planına sığmayan ve eski kulübü pakette olmayan kayıtlar hiçbir dünyada yoktur: her dünyada aynı sayı.
      for (const reason of ['capped', 'abroad'] as const) {
        expect(preview.missing[CENSUS_MISSING.indexOf(reason)]).toBe(status.filter((s) => s.reason === reason).length);
      }
    });
  }

  it('güncel kadro başlangıcı: ön izleme de o kadroyu sayar (oyundakiyle aynı, 1 Temmuz sayımından farklı)', async () => {
    const { cmd, dataInfo } = host();
    const options = censusOptions('tek');
    const preview: CensusView = await cmd('previewCensus', { ...options, start: 'guncel' });
    await cmd('newGame', { ...options, managerName: 'Sayım', start: 'guncel' });
    expect((await dataInfo()).census).toEqual(preview);
    expect(preview).not.toEqual(await cmd('previewCensus', options));
  });

  it('kaynak taraması: rapor, ekran sorgusu ve yeni oyun komutu worldCensus dışında sayım yapmaz', () => {
    const src = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
    expect(src('./sayim.ts')).toMatch(/worldCensus\(censusGame\(id\)\)/);
    expect(src('../../src/engine/views/data.ts')).toMatch(/census: worldCensus\(state\)/);
    expect(src('../../src/engine/views/census.ts')).toMatch(/const world = createGame\([^;]+;[^;]+;\s+return worldCensus\(world\);/);
    expect(src('../../src/worker/host.ts')).toMatch(/case 'previewCensus': \{[\s\S]{0,250}?return censusPreview\(/);
    // İki ekran aynı kutuyu gösterir.
    expect(src('../../src/app/screens/Club.tsx')).toMatch(/<CensusBox census=\{data\.census\} \/>/);
    expect(src('../../src/app/screens/NewGame.tsx')).toMatch(/cmd\('previewCensus'/);
    expect(src('../../src/app/screens/NewGame.tsx')).toMatch(/<CensusBox census=\{census\} \/>/);
    expect(START_REASONS).toContain('capped');
  });

  it('kayıttan bağımsız: aynı dünyayı doğrudan kuran sayım da aynıdır', () => {
    expect(worldCensus(censusGame('tek'))).toEqual(report.json.tek);
  });
});
