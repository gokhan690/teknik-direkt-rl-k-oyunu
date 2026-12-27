import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { fakeNamePack, OUTER_NATIONS, withOuter, type DebugView, type HomeView, type PressOutcome, type ShellView, type SquadView } from '../engine';
import { EngineHost, NAMED_RESULTS } from './host';
import { DexieNameStore, MemoryNameStore, type NameStore } from './nameStore';
import { DexieSaveStore } from './persistence';
import type { CommandName, Commands, Push, QueryType, Response, SlotInfo } from './protocol';

const MARK = 'Zz';
let dbCounter = 0;
const RAW_PACK = fakeNamePack(withOuter(OUTER_NATIONS)); // ana paket ve Avrupa dışı ligler

function setup(names: NameStore | undefined = new MemoryNameStore(), store = new DexieSaveStore(`names-db-${dbCounter++}`)) {
  const pushes: Push[] = [];
  let clock = 1_000_000;
  let id = 0;
  const host = new EngineHost({ store, emit: (p) => pushes.push(p), now: () => (clock += 1000), ...(names ? { names } : {}) });
  const raw = <K extends CommandName>(name: K, args: Commands[K]['args']): Promise<Response> =>
    host.handle({ id: ++id, kind: 'cmd', name, args } as Parameters<EngineHost['handle']>[0]);
  const cmd = async <K extends CommandName>(name: K, args: Commands[K]['args']): Promise<Commands[K]['result']> => {
    const res = await raw(name, args);
    if (!res.ok) throw new Error(`komut başarısız: ${res.error.code} ${JSON.stringify(res.error.params)}`);
    return res.data as Commands[K]['result'];
  };
  const query = async <T>(type: QueryType, args: object = {}): Promise<T> => {
    const res = await host.handle({ id: ++id, kind: 'query', type, args } as Parameters<EngineHost['handle']>[0]);
    if (!res.ok) throw new Error(`sorgu başarısız: ${res.error.code}`);
    return res.data as T;
  };
  const errorOf = async <K extends CommandName>(name: K, args: Commands[K]['args']) => {
    const res = await raw(name, args);
    return res.ok ? null : res.error;
  };
  return { host, store, names, pushes, cmd, query, errorOf };
}

describe('EngineHost — yerel isim paketi', () => {
  it('paket yokken kurgusal mod; gerçek mod seçilemez', async () => {
    const { cmd, errorOf } = setup();
    expect(await cmd('namesInfo', {})).toEqual({ present: false, builtIn: false, mode: 'fiction', counts: null, stamp: '', world: null, cupNames: {} });
    expect((await errorOf('namesMode', { mode: 'real' }))?.code).toBe('host.namePack');
  });

  it('geçersiz paket reddedilir ve saklanmaz', async () => {
    const { cmd, errorOf } = setup();
    const err = await errorOf('namesLoad', { pack: { surum: 9 } });
    expect(err).toEqual({ code: 'host.namePack', params: { reason: 'version' } });
    expect((await errorOf('namesLoad', { pack: 'metin' }))?.params).toEqual({ reason: 'notObject' });
    expect((await cmd('namesInfo', {})).present).toBe(false);
  });

  it('paket yüklenir, sayılır, gerçek moda alınır; kulüp ve oyuncu adları gerçek adla gelir, kurgusala dönülür', async () => {
    const { cmd, query } = setup();
    await cmd('newGame', { seed: 'isim', managerName: 'Ayşe', clubId: 0 });
    const fictional = await query<SquadView>('squad');
    const shellFict = await query<ShellView>('shell');
    const info = await cmd('namesLoad', { pack: RAW_PACK });
    expect(info).toMatchObject({ present: true, mode: 'fiction', counts: { players: 11585, clubs: 380 }, cupNames: {} });
    expect(info.world?.players.matched).toBeGreaterThan(500);
    expect(info.world?.clubs).toEqual({ matched: 36, present: 36 });
    // Yüklemek modu değiştirmez.
    expect((await query<ShellView>('shell')).club.name).toBe(shellFict.club.name);

    const real = await cmd('namesMode', { mode: 'real' });
    expect(real.mode).toBe('real');
    expect(real.cupNames['0|Türkiye']).toBe(`${MARK} Türkiye Ulusal Kupası`);
    const shell = await query<ShellView>('shell');
    expect(shell.club.name).toBe(`${MARK}${shellFict.club.name}`);
    const squad = await query<SquadView>('squad');
    const named = squad.players.filter((p) => p.first.startsWith(MARK));
    expect(named.length).toBeGreaterThan(10);
    for (const p of named) {
      const f = fictional.players.find((x) => x.id === p.id)!;
      expect(p.first).toBe(`${MARK}${f.first}`);
      expect(p.last).toBe(`${MARK}${f.last}`);
    }

    await cmd('namesMode', { mode: 'fiction' });
    expect((await query<ShellView>('shell')).club.name).toBe(shellFict.club.name);
    expect(await query<SquadView>('squad')).toEqual(fictional);
  });

  it('mod değişimi ve yükleme önbelleği geçersiz kılar (invalidate)', async () => {
    const { cmd, pushes } = setup();
    await cmd('namesLoad', { pack: RAW_PACK });
    const before = pushes.filter((p) => p.kind === 'invalidate').length;
    await cmd('namesMode', { mode: 'real' });
    await cmd('namesMode', { mode: 'fiction' });
    expect(pushes.filter((p) => p.kind === 'invalidate').length).toBe(before + 2);
  });

  it('paket ve mod cihazda kalır: yeni sunucu örneği aynı depodan okur; silinince kurgusala döner', async () => {
    const names = new MemoryNameStore();
    const first = setup(names);
    await first.cmd('namesLoad', { pack: RAW_PACK });
    await first.cmd('namesMode', { mode: 'real' });
    const second = setup(names);
    const info = await second.cmd('namesInfo', {});
    expect(info).toMatchObject({ present: true, mode: 'real', counts: { players: 11585 } });
    const removed = await second.cmd('namesRemove', {});
    expect(removed).toMatchObject({ present: false, mode: 'fiction', counts: null });
    const third = setup(names);
    expect(await third.cmd('namesInfo', {})).toMatchObject({ present: false, mode: 'fiction' });
  });

  it('Dexie deposu: paket kayıt tablolarından ayrı veritabanında saklanır ve geri okunur', async () => {
    const name = `names-only-${dbCounter++}`;
    const dexie = new DexieNameStore(name);
    const a = setup(dexie);
    await a.cmd('namesLoad', { pack: RAW_PACK });
    await a.cmd('namesMode', { mode: 'real' });
    dexie.close();
    const b = setup(new DexieNameStore(name));
    expect(await b.cmd('namesInfo', {})).toMatchObject({ present: true, mode: 'real' });
    // Kayıt veritabanında paket yoktur.
    const dbs = await indexedDB.databases();
    expect(dbs.map((d) => d.name)).toContain(name);
    const save = a.store as DexieSaveStore;
    expect(await save.list()).toEqual([]);
  });

  it('depodaki bozuk paket yok sayılır (içerik yeniden doğrulanır)', async () => {
    const names = new MemoryNameStore();
    await names.savePack({ surum: 5 } as never);
    const { cmd } = setup(names);
    expect(await cmd('namesInfo', {})).toMatchObject({ present: false, mode: 'fiction' });
  });

  it('isim deposu yoksa paket yüklenemez davranışı sorunsuz: oyun kurgusal çalışır', async () => {
    const { cmd, query } = setup(undefined);
    await cmd('newGame', { seed: 'depo-yok', managerName: 'Ayşe', clubId: 0 });
    expect((await cmd('namesInfo', {})).present).toBe(false);
    expect((await query<ShellView>('shell')).managerName).toBe('Ayşe');
  });

  it('durum özeti gerçek modda değişmez ve kayıt dosyası gerçek ad içermez', async () => {
    const plain = setup();
    await plain.cmd('newGame', { seed: 'ozet', managerName: 'Ayşe', clubId: 0 });
    await plain.cmd('advance', { maxDays: 14 });
    const hashPlain = (await plain.query<DebugView>('debug')).stateHash;

    const real = setup();
    await real.cmd('namesLoad', { pack: RAW_PACK });
    await real.cmd('namesMode', { mode: 'real' });
    await real.cmd('newGame', { seed: 'ozet', managerName: 'Ayşe', clubId: 0 });
    await real.query('squad');
    await real.cmd('advance', { maxDays: 14 });
    await real.query('inbox');
    expect((await real.query<DebugView>('debug')).stateHash).toBe(hashPlain);

    const saved = await real.cmd('saveGame', {});
    const envelope = await real.store.read(saved.id);
    expect(JSON.stringify(envelope)).not.toContain(MARK);
    // Yuva listesinde gerçek mod: kulüp etiketi gösterimde çözülür, kayıttaki özet kurgusal kalır.
    const shell = await real.query<ShellView>('shell');
    expect(shell.club.name.startsWith(MARK)).toBe(true);
    expect(saved.club).toBe(shell.club.name);
    expect((await real.store.get(saved.id))!.summary.club).toBe(shell.club.name.slice(MARK.length));
    const slots = await real.cmd('listSlots', {});
    expect(slots.map((s: SlotInfo) => s.club)).toContain(shell.club.name);
    await real.cmd('namesMode', { mode: 'fiction' });
    const slotsFict = await real.cmd('listSlots', {});
    expect(slotsFict.map((s: SlotInfo) => s.club)).toContain(shell.club.name.slice(MARK.length));
  });

  it('yeni oyun kulüp listesi gerçek modda gerçek adlarla gelir; sıra ve kimlik aynı', async () => {
    const { cmd } = setup();
    const plain = await cmd('previewClubs', { seed: 'liste' });
    await cmd('namesLoad', { pack: RAW_PACK });
    await cmd('namesMode', { mode: 'real' });
    const real = await cmd('previewClubs', { seed: 'liste' });
    expect(real.map((c) => c.id)).toEqual(plain.map((c) => c.id));
    expect(real.every((c, i) => c.name === `${MARK}${plain[i]!.name}`)).toBe(true);
    expect(real[0]!.compName).toBe(`${MARK} ${plain[0]!.compName}`);
  });

  it('basın toplantısı sonucu (komut sonucu) gerçek modda gerçek adla gelir; kurgusal modda kurgusal; durum özeti aynı', async () => {
    expect([...NAMED_RESULTS].sort()).toEqual(['answerPress', 'proposeContract', 'renewContract', 'talkToPlayer', 'teamTalk']);
    const run = async (mode: 'real' | 'fiction') => {
      const h = setup();
      if (mode === 'real') {
        await h.cmd('namesLoad', { pack: RAW_PACK });
        await h.cmd('namesMode', { mode: 'real' });
      }
      await h.cmd('newGame', { seed: 'basin-isim', managerName: 'Ayşe', clubId: 5 });
      for (let i = 0; i < 40; i++) {
        const res = await h.cmd('advance', { maxDays: 30 });
        if (res.stop !== 'match') continue;
        // Hazırlık maçından sonra basın toplantısı yoktur: ilk resmî maçta durulur.
        if (!(await h.query<HomeView>('home')).next!.friendly) break;
        await h.cmd('matchFinish', {});
      }
      await h.cmd('matchStart', {});
      for (let k = 0; k < 40; k++) {
        if ((await h.query<{ period: number }>('match')).period === 4) break;
        await h.cmd('matchStep', { seconds: 600 });
      }
      await h.cmd('matchFinish', {});
      const outcome = await h.cmd('answerPress', { tones: (await h.query<{ topics: unknown[] }>('press')).topics.map(() => 2) });
      return { outcome: outcome as PressOutcome, hash: (await h.query<DebugView>('debug')).stateHash };
    };
    const fict = await run('fiction');
    const real = await run('real');
    expect(real.hash).toBe(fict.hash);
    expect(fict.outcome.reactions.length).toBeGreaterThan(0);
    expect(real.outcome.reactions.length).toBe(fict.outcome.reactions.length);
    real.outcome.reactions.forEach((r, i) => {
      const f = fict.outcome.reactions[i]!;
      expect(r.player).toBe(f.player);
      // Eşlenmiş oyuncu gerçek adla, eşlenmemiş kurgusal adla gelir; hiçbir durumda iki ad birden değil.
      expect(r.name === f.name || r.name.includes(MARK)).toBe(true);
    });
    expect(real.outcome.reactions.some((r) => r.name.includes(MARK))).toBe(true);
    expect(fict.outcome.reactions.some((r) => r.name.includes(MARK))).toBe(false);
  }, 120_000);
});

describe('EngineHost — oyunla gelen isim paketi', () => {
  const kur = (names: MemoryNameStore, gomulu: () => Promise<unknown>) => {
    const host = new EngineHost({ store: new DexieSaveStore(`gomulu-db-${dbCounter++}`), emit: () => undefined, now: () => 1_000_000, names, embeddedNames: gomulu });
    let id = 0;
    return async <K extends CommandName>(name: K, args: Commands[K]['args']): Promise<Commands[K]['result']> => {
      const res = await host.handle({ id: ++id, kind: 'cmd', name, args } as Parameters<EngineHost['handle']>[0]);
      if (!res.ok) throw new Error(res.error.code);
      return res.data as Commands[K]['result'];
    };
  };
  const OWN = fakeNamePack(withOuter(OUTER_NATIONS), { mark: 'Qq' });

  it('cihazda paket yokken gerçek adlarla açılır, depoya yazılmaz; kaldırılamaz, seçilen kip sonraki açılışta korunur', async () => {
    const names = new MemoryNameStore();
    const cmd = kur(names, async () => RAW_PACK);
    expect(await cmd('namesInfo', {})).toMatchObject({ present: true, builtIn: true, mode: 'real', counts: { clubs: 380 } });
    expect((await names.load()).pack).toBeNull();
    expect(JSON.stringify(await cmd('previewClubs', { seed: 'gomulu' }))).toContain(MARK);
    expect(await cmd('namesRemove', {})).toMatchObject({ present: true, builtIn: true, mode: 'real' });
    await cmd('namesMode', { mode: 'fiction' });
    expect(await kur(names, async () => RAW_PACK)('namesInfo', {})).toMatchObject({ builtIn: true, mode: 'fiction' });
  });

  it('kullanıcının dosyası onun yerine geçer ve yeniden açılışta gerçek kalır; kaldırılınca oyunla gelen pakete dönülür', async () => {
    const names = new MemoryNameStore();
    const cmd = kur(names, async () => RAW_PACK);
    expect(await cmd('namesLoad', { pack: OWN })).toMatchObject({ present: true, builtIn: false, mode: 'real' });
    const sonra = kur(names, async () => RAW_PACK);
    expect(await sonra('namesInfo', {})).toMatchObject({ builtIn: false, mode: 'real' });
    expect(JSON.stringify(await sonra('previewClubs', { seed: 'gomulu' }))).toContain('Qq');
    expect(await sonra('namesRemove', {})).toMatchObject({ present: true, builtIn: true, mode: 'real' });
    expect((await names.load()).pack).toBeNull();
  });

  it('okunamayan ya da geçersiz gömülü paket oyunu bozmaz: kurgusal adlarla açılır', async () => {
    for (const bozuk of [async () => null, async () => ({ surum: 9 }), async () => { throw new Error('yok'); }]) {
      expect(await kur(new MemoryNameStore(), bozuk)('namesInfo', {})).toMatchObject({ present: false, builtIn: false, mode: 'fiction' });
    }
  });
});
