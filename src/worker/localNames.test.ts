import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK, fakeNamePack } from '../engine';
import { EngineHost } from './host';
import { MemoryNameStore } from './nameStore';
import { DexieSaveStore } from './persistence';
import type { Commands, Response } from './protocol';

let dbCounter = 0;
const PACK = fakeNamePack(DEFAULT_PACK);

function setup(names: MemoryNameStore, local: () => Promise<unknown>) {
  const host = new EngineHost({ store: new DexieSaveStore(`lnames-db-${dbCounter++}`), emit: () => undefined, now: () => 1_000_000, names, localNames: local });
  let id = 0;
  const info = async (): Promise<Commands['namesInfo']['result']> => {
    const res: Response = await host.handle({ id: ++id, kind: 'cmd', name: 'namesInfo', args: {} } as Parameters<EngineHost['handle']>[0]);
    if (!res.ok) throw new Error(res.error.code);
    return res.data as Commands['namesInfo']['result'];
  };
  return { info };
}

/** Sayaçlı depo: savePack çağrılarını sayar. */
class CountingStore extends MemoryNameStore {
  saves = 0;
  override async savePack(pack: Parameters<MemoryNameStore['savePack']>[0]): Promise<void> {
    this.saves++;
    await super.savePack(pack);
  }
}

describe('EngineHost — yerel (beta) isim paketi', () => {
  it('cihazda paket yokken gelen ilk paket kaydedilir ve gerçek modda açılır; ikinci açılışta yeniden yazılmaz', async () => {
    const store = new CountingStore();
    expect(await setup(store, async () => PACK).info()).toMatchObject({ present: true, mode: 'real', counts: { players: 9489 } });
    expect(store.saves).toBe(1);
    expect((await store.load()).pack).not.toBeNull();
    expect((await store.load()).mode).toBe('real');
    expect(await setup(store, async () => structuredClone(PACK)).info()).toMatchObject({ present: true, mode: 'real' });
    expect(store.saves).toBe(1);
    // Kullanıcı kurgusala geçerse sonraki açılışta da kurgusal kalır.
    await store.saveMode('fiction');
    expect(await setup(store, async () => structuredClone(PACK)).info()).toMatchObject({ present: true, mode: 'fiction' });
  });

  it('geçersiz, bozuk ya da yok (null/hata) paket yok sayılır; cihazdaki paket korunur', async () => {
    const empty = new MemoryNameStore();
    expect(await setup(empty, async () => ({ surum: 9 })).info()).toMatchObject({ present: false });
    expect(await setup(empty, async () => 'metin').info()).toMatchObject({ present: false });
    expect(await setup(empty, async () => null).info()).toMatchObject({ present: false });
    expect(await setup(empty, async () => { throw new Error('ağ'); }).info()).toMatchObject({ present: false });
    expect((await empty.load()).pack).toBeNull();
    const kept = new MemoryNameStore();
    await kept.savePack(PACK);
    expect(await setup(kept, async () => ({ surum: 9 })).info()).toMatchObject({ present: true });
  });

  it("kullanıcı 'fiction' seçtiyse mod değişmez; 'real' seçtiyse de korunur", async () => {
    const a = new MemoryNameStore();
    await a.savePack(PACK);
    await a.saveMode('fiction');
    expect((await setup(a, async () => PACK).info()).mode).toBe('fiction');
    const b = new MemoryNameStore();
    await b.savePack(PACK);
    await b.saveMode('real');
    const changed = { ...PACK, uretim: `${PACK.uretim}-yeni` };
    expect((await setup(b, async () => changed).info()).mode).toBe('real');
  });

  it('farklı paket cihazdakini günceller', async () => {
    const store = new CountingStore();
    await setup(store, async () => PACK).info();
    const changed = { ...PACK, uretim: `${PACK.uretim}-yeni` };
    const info = await setup(store, async () => changed).info();
    expect(info.stamp).toBe(changed.uretim);
    expect(store.saves).toBe(2);
    expect((await store.load()).pack?.uretim).toBe(changed.uretim);
  });
  it('tek sözcüklü adlar cihazdan yeniden açılışta kaybolmaz (saklama biçimi; eski biçimde saklanmış paket de okunur)', async () => {
    const tek = Object.keys(PACK.oyuncular)[0]!;
    const paket = { ...PACK, oyuncular: { ...PACK.oyuncular, [tek]: { soyad: 'Tekad' } } };
    const store = new MemoryNameStore();
    const once = await setup(store, async () => structuredClone(paket)).info();
    const sonra = await setup(store, async () => null).info();
    expect(sonra.counts).toEqual(once.counts);
    // Eski sürümün sakladığı biçim (`ad: ''`) de aynı sayıyla açılır.
    const eski = new MemoryNameStore();
    await eski.savePack({ ...PACK, oyuncular: { ...PACK.oyuncular, [tek]: { ad: '', soyad: 'Tekad' } } });
    expect((await setup(eski, async () => null).info()).counts).toEqual(once.counts);
  });
});
