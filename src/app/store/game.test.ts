import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { EngineHost } from '../../worker/host';
import { DexieSaveStore } from '../../worker/persistence';
import type { Request, WorkerMessage } from '../../worker/protocol';
import { EngineClient, type WorkerPort } from '../bridge/engineClient';
import { createGameStore } from './game';

let dbCounter = 0;

/** Gerçek EngineHost'a bağlı, mesajları structured clone ile taşıyan bellek içi "Worker". */
function inProcessWorker(): WorkerPort {
  let onMessage: ((event: { data: WorkerMessage }) => void) | null = null;
  const deliver = (message: WorkerMessage) => queueMicrotask(() => onMessage?.({ data: structuredClone(message) }));
  const host = new EngineHost({
    store: new DexieSaveStore(`store-db-${dbCounter++}`),
    emit: (push) => deliver({ t: 'push', push }),
    now: () => 5_000 + dbCounter++,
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

function setup() {
  const client = new EngineClient(inProcessWorker());
  return createGameStore(() => client);
}

describe('oyun deposu (arayüz ↔ köprü ↔ motor sunucusu uçtan uca)', () => {
  it('yeni oyun görünümleri doldurur', async () => {
    const store = setup();
    expect(await store.getState().newGame('depo', 'Ece')).toBe(true);
    const s = store.getState();
    expect(s.shell).toMatchObject({ managerName: 'Ece', daysPlayed: 0, unread: 1 });
    expect(s.inbox.map((i) => i.key)).toEqual(['inbox.welcome']);
    expect(s.busy).toBe(false);
    expect(s.error).toBeNull();
  });

  it('geçersiz seçenekte hata depoya yazılır, oyun açılmaz', async () => {
    const store = setup();
    expect(await store.getState().newGame('', 'Ece')).toBe(false);
    expect(store.getState().error).toEqual({ code: 'game.invalidOptions', params: { field: 'seed' } });
    expect(store.getState().shell).toBeNull();
  });

  it('devam et haftalık durma noktasına ilerler, otomatik kayıt yuvası listeye düşer', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece');
    const result = await store.getState().advance();
    expect(result).toMatchObject({ daysAdvanced: 5, stop: 'inbox' });
    expect(store.getState().shell).toMatchObject({ daysPlayed: 5, unread: 2 });
    expect(store.getState().progress).toBeNull();
    await new Promise((r) => setTimeout(r, 20));
    expect(store.getState().autosaveTick).toBe(1);
    expect(store.getState().slots.map((s) => s.kind)).toEqual(['auto']);
  });

  it('okundu işaretleme sayacı günceller', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece');
    await store.getState().markInboxRead('all');
    expect(store.getState().shell?.unread).toBe(0);
    expect(store.getState().inbox.every((i) => i.read)).toBe(true);
  });

  it('kaydet → menüye dön → yükle aynı durumu geri getirir', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece');
    await store.getState().advance();
    await store.getState().wantDebug();
    const hash = store.getState().debug?.stateHash;
    expect(hash).toMatch(/^[0-9a-f]{32}$/);
    const slot = await store.getState().saveGame();
    expect(slot?.kind).toBe('manual');

    await store.getState().closeGame();
    expect(store.getState().shell).toBeNull();
    expect(store.getState().debug).toBeNull();

    expect(await store.getState().loadGame(slot!.id)).toBe(true);
    await store.getState().wantDebug();
    expect(store.getState().debug?.stateHash).toBe(hash);
  });

  it('menüye dönerken otomatik kayıt alınır', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece');
    await store.getState().closeGame();
    await store.getState().refreshSlots();
    expect(store.getState().slots.map((s) => s.kind)).toEqual(['auto']);
  });

  it('dışa aktar → sil → içe aktar', async () => {
    const store = setup();
    await store.getState().newGame('depo', 'Ece');
    const slot = (await store.getState().saveGame())!;
    const file = (await store.getState().exportSlot(slot.id))!;
    expect(file.fileName).toMatch(/^teknik-direktor-ece-2026-07-01\.tdsave$/);
    await store.getState().deleteSlot(slot.id);
    await store.getState().refreshSlots();
    expect(store.getState().slots).toEqual([]);
    const imported = await store.getState().importSave(file.bytes);
    expect(imported).toMatchObject({ managerName: 'Ece', kind: 'manual' });
    expect(await store.getState().importSave(new Uint8Array([9, 9, 9]))).toBeNull();
    expect(store.getState().error?.code).toBe('save.badFormat');
  });
});
