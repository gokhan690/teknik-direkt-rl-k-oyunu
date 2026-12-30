import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK, fakeNamePack } from '../../engine';
import { AHEAD_DAYS, EngineHost } from '../../worker/host';
import { MemoryNameStore } from '../../worker/nameStore';
import { DexieSaveStore } from '../../worker/persistence';
import type { Request, WorkerMessage } from '../../worker/protocol';
import { EngineClient, type WorkerPort } from '../bridge/engineClient';
import { CONTINUE_MAX_DAYS, createGameStore, queryKey } from './game';
import { keep, keepScroll, keptScroll, keptStore } from './kept';

let dbCounter = 0;

/** Gerçek EngineHost'a bağlı, mesajları structured clone ile taşıyan bellek içi "Worker". */
function inProcessWorker(embedded?: unknown): WorkerPort {
  let onMessage: ((event: { data: WorkerMessage }) => void) | null = null;
  const deliver = (message: WorkerMessage) => queueMicrotask(() => onMessage?.({ data: structuredClone(message) }));
  const host = new EngineHost({
    store: new DexieSaveStore(`store-db-${dbCounter++}`),
    emit: (push) => deliver({ t: 'push', push }),
    now: () => 5_000 + dbCounter++,
    ...(embedded === undefined ? {} : { names: new MemoryNameStore(), embeddedNames: () => Promise.resolve(embedded) }),
  });
  return {
    postMessage(message: Request) {
      void host.handle(structuredClone(message)).then((res) => deliver({ t: 'res', res }));
    },
    addEventListener(type: 'message' | 'error', listener: never) {
      if (type === 'message') onMessage = listener;
    },
  };
}

function setup(embedded?: unknown) {
  const client = new EngineClient(inProcessWorker(embedded));
  return createGameStore(() => client);
}

it('Worker önden, "Devam et"in istediği kadar gün hazırlar', () => {
  expect(AHEAD_DAYS).toBe(CONTINUE_MAX_DAYS);
});

describe('oyun deposu (arayüz ↔ köprü ↔ motor sunucusu uçtan uca)', () => {
  it('yeni oyun kabuğu doldurur; görünümler istenince önbelleğe girer', async () => {
    const store = setup();
    expect(await store.getState().newGame('depo', 'Ece', 4)).toBe(true);
    const s = store.getState();
    expect(s.shell).toMatchObject({ managerName: 'Ece', daysPlayed: 0, unread: 1, club: { id: 4 } });
    expect(s.busy).toBe(false);
    expect(s.error).toBeNull();
    const inbox = await s.fetch('inbox');
    expect(inbox?.map((i) => i.key)).toEqual(['inbox.welcome']);
    expect(store.getState().cache[queryKey('inbox')]?.data).toBe(inbox);
    // Aynı sürümde ikinci istek önbellekten döner.
    expect(await store.getState().fetch('inbox')).toBe(inbox);
  });

  it('geçersiz seçenekte hata depoya yazılır, oyun açılmaz', async () => {
    const store = setup();
    expect(await store.getState().newGame('', 'Ece', 0)).toBe(false);
    expect(store.getState().error).toEqual({ code: 'game.invalidOptions', params: { field: 'seed' } });
    expect(store.getState().shell).toBeNull();
  });

  it('komut sürümü artırır, bayat görünüm yeniden istenir', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece', 0);
    const before = store.getState().version;
    const first = await store.getState().fetch('inbox');
    await store.getState().cmd('markInboxRead', { id: 'all' });
    expect(store.getState().version).toBeGreaterThan(before);
    expect(store.getState().shell?.unread).toBe(0);
    const second = await store.getState().fetch('inbox');
    expect(second).not.toBe(first);
    expect(second?.every((i) => i.read)).toBe(true);
  });

  it('devam et maç gününde durur; maç bitince otomatik kayıt yuvası listeye düşer', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece', 0);
    let stop = '';
    for (let i = 0; i < 40 && stop !== 'match'; i++) stop = (await store.getState().advance())?.stop ?? '';
    expect(stop).toBe('match');
    expect(store.getState().shell?.pending).toBe('match');
    expect(store.getState().progress).toBeNull();
    // Maçsız haftalarda da haftalık otomatik kayıt alınmıştır.
    await new Promise((r) => setTimeout(r, 20));
    const weekly = store.getState().autosaveTick;
    expect(weekly).toBeGreaterThan(0);
    await store.getState().cmd('autoPick', {});
    await store.getState().cmd('matchFinish', {});
    expect(store.getState().shell?.pending).toBeNull();
    expect((await store.getState().fetch('report'))?.score).toHaveLength(2);
    await new Promise((r) => setTimeout(r, 20));
    expect(store.getState().autosaveTick).toBe(weekly + 1);
    expect(store.getState().slots.map((s) => s.kind)).toEqual(['auto']);
  });

  it('komut sürerken gizlenen uygulama: kayıt komutun hemen arkasından yazılır', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece', 0);
    const ticks = store.getState().autosaveTick;
    const running = store.getState().advance();
    expect(store.getState().busy).toBe(true);
    await Promise.all([running, store.getState().autosave()]);
    await new Promise((r) => setTimeout(r, 20));
    expect(store.getState().autosaveTick).toBeGreaterThan(ticks);
    expect(store.getState().error).toBeNull();
  });

  it('motorun reddettiği komut hatayı depoya yazar ve undefined döner', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece', 0);
    expect(await store.getState().cmd('matchStart', {})).toBeUndefined();
    expect(store.getState().error?.code).toBe('game.badCommand');
    // Başarılı komutun sonucu null olabilir; hata ile karışmaz.
    expect(await store.getState().cmd('markInboxRead', { id: 'all' })).toBeNull();
    expect(store.getState().error).toBeNull();
  });

  it('kaydet → menüye dön → yükle aynı durumu geri getirir', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece', 0);
    await store.getState().advance();
    const hash = (await store.getState().fetch('debug'))?.stateHash;
    expect(hash).toMatch(/^[0-9a-f]{32}$/);
    const slot = await store.getState().saveGame();
    expect(slot?.kind).toBe('manual');

    await store.getState().closeGame();
    expect(store.getState().shell).toBeNull();
    expect(store.getState().cache).toEqual({});

    expect(await store.getState().loadGame(slot!.id)).toBe(true);
    expect((await store.getState().fetch('debug'))?.stateHash).toBe(hash);
  });

  it('isim kipi değişince önbellek boşalır; eski kipten geç gelen yanıt yazılmaz', async () => {
    const store = setup(fakeNamePack(DEFAULT_PACK, { mark: 'Zq' }));
    await store.getState().refreshNames();
    await store.getState().newGame('depo', 'Ece', 0);
    const key = queryKey('squad');
    await store.getState().fetch('squad');
    expect(JSON.stringify(store.getState().cache[key]!.data)).toContain('Zq');
    await store.getState().setNameMode('fiction');
    expect(store.getState().cache[key]).toBeUndefined();
    // Yanıt yoldayken kip değişir: gerçek adlı yanıt kurgusal kipin önbelleğine girmez.
    await store.getState().setNameMode('real');
    const late = store.getState().fetch('squad');
    store.setState({ names: { ...store.getState().names!, mode: 'fiction' }, cache: {}, version: store.getState().version + 1 });
    await late;
    expect(store.getState().cache[key]).toBeUndefined();
  });

  it('menüye dönerken otomatik kayıt alınır', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece', 0);
    await store.getState().closeGame();
    await store.getState().refreshSlots();
    expect(store.getState().slots.map((s) => s.kind)).toEqual(['auto']);
  });

  it('ekranların hatırladıkları kariyer boyunca durur; yeni kariyer, kayıt yükleme ve menüye dönüş boşaltır', async () => {
    const store = setup();
    const fill = () => {
      keep('search/text', 'ab');
      keepScroll('/game/transfers', 300);
    };
    const empty = () => Object.keys(keptStore.getState().values).length === 0 && keptScroll('/game/transfers') === 0;
    fill();
    await store.getState().newGame('depo', 'Ece', 0);
    expect(empty()).toBe(true);
    fill();
    const slot = (await store.getState().saveGame())!;
    await store.getState().advance();
    expect(empty()).toBe(false);
    // Yüklenemeyen kayıt açık kariyerin süzgecine dokunmaz.
    expect(await store.getState().loadGame('yok')).toBe(false);
    expect(empty()).toBe(false);
    expect(await store.getState().loadGame(slot.id)).toBe(true);
    expect(empty()).toBe(true);
    fill();
    await store.getState().closeGame();
    expect(empty()).toBe(true);
  });

  it('dışa aktar → sil → içe aktar', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece', 0);
    const slot = (await store.getState().saveGame())!;
    const file = (await store.getState().exportSlot(slot.id))!;
    expect(file.fileName).toMatch(/^teknik-direktor-ece-2026-07-01\.tdsave$/);
    await store.getState().deleteSlot(slot.id);
    await store.getState().refreshSlots();
    expect(store.getState().slots).toEqual([]);
    const imported = await store.getState().importSave(file.bytes);
    expect(imported).toMatchObject({ managerName: 'Ece', kind: 'manual' });
    expect(await store.getState().importSave(new Uint8Array([9, 9, 9]))).toBeUndefined();
    expect(store.getState().error?.code).toBe('save.badFormat');
  });
});
