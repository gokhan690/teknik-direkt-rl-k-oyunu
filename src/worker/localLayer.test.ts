import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import type { DebugView } from '../engine';
import { EngineHost } from './host';
import { fetchLocalLayer, fetchLocalNames, loadLayerFrom } from './localLayer';
import { DexieSaveStore } from './persistence';
import type { CommandName, Commands, QueryType, Response, StartVariant } from './protocol';

let dbCounter = 0;

// Katman UYDURMA ve boş (oyuncu kaydı yok): bağlantıyı sınar; içerik testleri motor tarafındadır (datapack/localCalibration.test.ts).
const layerOf = (kip: string): Record<string, unknown> => ({ surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: 2026, kip, oyuncular: {} });

function setup(layers: Partial<Record<StartVariant, unknown>> | null) {
  const store = new DexieSaveStore(`layer-db-${dbCounter++}`);
  let id = 0;
  const host = new EngineHost({ store, emit: () => undefined, now: () => 1_000_000, ...(layers === null ? {} : { layer: async (v) => layers[v] ?? null }) });
  const raw = <K extends CommandName>(name: K, args: Commands[K]['args']): Promise<Response> =>
    host.handle({ id: ++id, kind: 'cmd', name, args } as Parameters<EngineHost['handle']>[0]);
  const cmd = async <K extends CommandName>(name: K, args: Commands[K]['args']): Promise<Commands[K]['result']> => {
    const res = await raw(name, args);
    if (!res.ok) throw new Error(`komut başarısız: ${res.error.code}`);
    return res.data as Commands[K]['result'];
  };
  const hash = async (): Promise<string> => {
    const res = await host.handle({ id: ++id, kind: 'query', type: 'debug' as QueryType, args: {} } as Parameters<EngineHost['handle']>[0]);
    if (!res.ok) throw new Error('sorgu başarısız');
    return (res.data as DebugView).stateHash;
  };
  return { raw, cmd, hash };
}

const start = { seed: 'katman-host', managerName: 'Test', clubId: 2 };

describe('yerel katman: worker bağlantısı', () => {
  it('normal derleme: yerel kaynağa (ağ) hiç çıkmaz; 1 Temmuz katmansız, güncel kadro oyunla gelen katmandır', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('ağ kullanılmamalı'));
    expect(await fetchLocalLayer('temmuz')).toBeNull();
    expect(await fetchLocalLayer('guncel')).toMatchObject({ tur: 'kalibrasyon-katmani', kip: 'guncel-2026-27' });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('katman kaynağı yokken: localLayers ikisi de false, 1 Temmuz katmansız kurulur, güncel kadro reddedilir', async () => {
    const { cmd, raw, hash } = setup(null);
    expect(await cmd('localLayers', {})).toEqual({ temmuz: false, guncel: false });
    await cmd('newGame', start);
    const plain = await hash();
    const again = setup(null);
    await again.cmd('newGame', { ...start, start: 'temmuz' });
    expect(await again.hash()).toBe(plain);
    const res = await raw('newGame', { ...start, start: 'guncel' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toEqual({ code: 'game.invalidOptions', params: { field: 'start' } });
  });

  it('yalnız kipi uyan geçerli katman sayılır; katmanla kurulan oyun katmansızdan farklı, aynı katmanla aynıdır', async () => {
    const a = setup({ temmuz: layerOf('temmuz-2026'), guncel: layerOf('temmuz-2026') });
    expect(await a.cmd('localLayers', {})).toEqual({ temmuz: true, guncel: false, guncelHata: { neden: 'kip-uyusmuyor' } });
    const b = setup({ temmuz: { surum: 99 } });
    expect(await b.cmd('localLayers', {})).toEqual({ temmuz: false, guncel: false, temmuzHata: { neden: expect.any(String) } });

    await a.cmd('newGame', start);
    const withLayer = await a.hash();
    await b.cmd('newGame', start);
    const without = await b.hash();
    expect(withLayer).not.toBe(without);
    const c = setup({ temmuz: layerOf('temmuz-2026') });
    await c.cmd('newGame', start);
    expect(await c.hash()).toBe(withLayer);

    const g = setup({ guncel: layerOf('guncel-2026-27') });
    expect(await g.cmd('localLayers', {})).toEqual({ temmuz: false, guncel: true });
    await g.cmd('newGame', { ...start, start: 'guncel' });
    expect(await g.hash()).not.toBe(without);
  });

  it('geçersiz katman: ret nedeni ve oyuncu özeti döner, oyun yine katmansız kurulur; geçerli katmanda hata alanı yok', async () => {
    const bad = layerOf('temmuz-2026');
    bad.oyuncular = { hdeadbeef00000001: { durum: 'tamam', ozellikler: {}, sure: [2025, 7000, 30, 6900] } };
    const x = setup({ temmuz: bad });
    const info = await x.cmd('localLayers', {});
    expect(info).toEqual({ temmuz: false, guncel: false, temmuzHata: { neden: 'sure', oyuncu: expect.any(String) } });
    expect(info.guncelHata).toBeUndefined();
    await x.cmd('newGame', start);
    const plain = setup(null);
    await plain.cmd('newGame', start);
    expect(await x.hash()).toBe(await plain.hash());

    const wrongKip = setup({ guncel: layerOf('temmuz-2026') });
    expect(await wrongKip.cmd('localLayers', {})).toEqual({ temmuz: false, guncel: false, guncelHata: { neden: 'kip-uyusmuyor' } });

    const ok = await setup({ temmuz: layerOf('temmuz-2026') }).cmd('localLayers', {});
    expect(ok).toEqual({ temmuz: true, guncel: false });
    expect('temmuzHata' in ok || 'guncelHata' in ok).toBe(false);
  });
});

describe('loadLayerFrom: önek parametreli getirici', () => {
  const ok = (body: unknown) => ({ ok: true, json: async () => body });
  const make = (files: Record<string, unknown>) => {
    const urls: string[] = [];
    const fetcher = async (url: string) => {
      urls.push(url);
      const name = url.split('/').pop() ?? '';
      return name in files ? ok(files[name]) : { ok: false, json: async () => null };
    };
    return { urls, fetcher };
  };
  const LAYER = { surum: 1, tur: 'kalibrasyon-katmani', kip: 'temmuz-2026', oyuncular: {} };

  it('verilen öneki kullanır; güncel kip güncel dosyayı, temmuz temmuz dosyasını ister', async () => {
    const a = make({ 'kalibrasyon-katmani.json': LAYER });
    await loadLayerFrom('/yerel-veri/', 'temmuz', a.fetcher);
    expect(a.urls).toEqual(['/yerel-veri/kalibrasyon-katmani.json', '/yerel-veri/kulup-ayari.json']);
    const b = make({});
    await loadLayerFrom('/__yerel-katman/', 'guncel', b.fetcher);
    expect(b.urls[0]).toBe('/__yerel-katman/kalibrasyon-katmani-guncel.json');
  });

  it('404, ağ hatası ve bozuk JSON → null', async () => {
    expect(await loadLayerFrom('/x/', 'temmuz', make({}).fetcher)).toBeNull();
    expect(await loadLayerFrom('/x/', 'temmuz', async () => { throw new Error('ağ'); })).toBeNull();
    expect(await loadLayerFrom('/x/', 'temmuz', async () => ({ ok: true, json: async () => { throw new SyntaxError('bozuk'); } }))).toBeNull();
    expect(await loadLayerFrom('/x/', 'temmuz', make({ 'kalibrasyon-katmani.json': [1, 2] }).fetcher)).toBeNull();
  });

  it('ayar katmana kulupAyari olarak eklenir; katman yokken yalnız temmuz kipinde ayar tek başına etkin', async () => {
    const adjust = { tur: 'kulup-ayari', kulupler: {} };
    const withLayer = await loadLayerFrom('/x/', 'temmuz', make({ 'kalibrasyon-katmani.json': LAYER, 'kulup-ayari.json': adjust }).fetcher);
    expect(withLayer).toEqual({ ...LAYER, kulupAyari: adjust });
    const only = make({ 'kulup-ayari.json': adjust });
    expect(await loadLayerFrom('/x/', 'temmuz', only.fetcher)).toEqual({ surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip: 'temmuz-2026', kulupAyari: adjust });
    expect(await loadLayerFrom('/x/', 'guncel', only.fetcher)).toBeNull();
    expect(await loadLayerFrom('/x/', 'temmuz', make({ 'kalibrasyon-katmani.json': LAYER }).fetcher)).toEqual(LAYER);
  });

  it('fetchLocalLayer/fetchLocalNames: beta bayrağıyla /yerel-veri/ okur, bayraksız ağa çıkmaz', async () => {
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ surum: 1 }), { status: 200 }));
    expect(await fetchLocalNames()).toBeNull();
    expect(spy).not.toHaveBeenCalled();
    vi.stubGlobal('__BETA_YEREL__', true);
    try {
      expect(await fetchLocalNames()).toEqual({ surum: 1 });
      await fetchLocalLayer('temmuz');
      expect(spy.mock.calls.map((c) => c[0])).toEqual(['/yerel-veri/isim-paketi.json', '/yerel-veri/kalibrasyon-katmani.json', '/yerel-veri/kulup-ayari.json']);
      spy.mockResolvedValue(new Response('yok', { status: 404 }));
      expect(await fetchLocalNames()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
      spy.mockRestore();
    }
  });
});
