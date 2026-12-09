import { describe, expect, it } from 'vitest';
import type { Request, WorkerMessage } from '../../worker/protocol';
import { EngineClient, EngineRequestError, type WorkerPort } from './engineClient';

/** Mesajları kaydeden ve elle yanıt verilebilen sahte Worker. */
class FakeWorker implements WorkerPort {
  readonly sent: Request[] = [];
  readonly transfers: (Transferable[] | undefined)[] = [];
  private onMessage: ((event: { data: WorkerMessage }) => void) | null = null;
  private onError: ((event: unknown) => void) | null = null;

  postMessage(message: Request, transfer?: Transferable[]): void {
    // Gerçek Worker gibi: mesaj structured clone ile kopyalanır.
    this.sent.push(structuredClone(message));
    this.transfers.push(transfer);
  }

  addEventListener(type: 'message' | 'error', listener: never): void {
    if (type === 'message') this.onMessage = listener;
    else this.onError = listener;
  }

  deliver(message: WorkerMessage): void {
    this.onMessage?.({ data: structuredClone(message) });
  }

  crash(): void {
    this.onError?.(new Error('worker öldü'));
  }
}

describe('EngineClient', () => {
  it('komutları artan kimlikle gönderir ve yanıtı doğru isteğe bağlar', async () => {
    const worker = new FakeWorker();
    const client = new EngineClient(worker);
    const first = client.command('advance', { maxDays: 3 });
    const second = client.query('shell');
    expect(worker.sent).toEqual([
      { id: 1, kind: 'cmd', name: 'advance', args: { maxDays: 3 } },
      { id: 2, kind: 'query', type: 'shell' },
    ]);
    // Yanıtlar ters sırada gelse de doğru Promise çözülür.
    worker.deliver({ t: 'res', res: { id: 2, ok: true, data: { managerName: 'A' } } });
    worker.deliver({ t: 'res', res: { id: 1, ok: true, data: { daysAdvanced: 3, stop: 'maxDays', newInboxItems: 0 } } });
    expect(await second).toEqual({ managerName: 'A' });
    expect(await first).toEqual({ daysAdvanced: 3, stop: 'maxDays', newInboxItems: 0 });
  });

  it('hata yanıtını kod ve parametreli hataya çevirir', async () => {
    const worker = new FakeWorker();
    const client = new EngineClient(worker);
    const promise = client.command('loadGame', { slotId: 'yok' });
    worker.deliver({ t: 'res', res: { id: 1, ok: false, error: { code: 'host.unknownSlot', params: { slotId: 'yok' } } } });
    const error = await promise.catch((e: unknown) => e);
    expect(error).toBeInstanceOf(EngineRequestError);
    expect(error).toMatchObject({ code: 'host.unknownSlot', params: { slotId: 'yok' } });
  });

  it('bildirimleri abonelere iletir; abonelik kaldırılabilir', () => {
    const worker = new FakeWorker();
    const client = new EngineClient(worker);
    const seen: string[] = [];
    const off = client.subscribe((push) => seen.push(push.kind));
    client.subscribe((push) => seen.push(`2:${push.kind}`));
    worker.deliver({ t: 'push', push: { kind: 'invalidate', views: ['shell'] } });
    off();
    worker.deliver({ t: 'push', push: { kind: 'progress', done: 1, total: 2 } });
    expect(seen).toEqual(['invalidate', '2:invalidate', '2:progress']);
  });

  it('bilinmeyen kimlikli yanıtı yok sayar', () => {
    const worker = new FakeWorker();
    new EngineClient(worker);
    expect(() => worker.deliver({ t: 'res', res: { id: 99, ok: true, data: null } })).not.toThrow();
  });

  it('Worker çökerse bekleyen bütün istekler reddedilir', async () => {
    const worker = new FakeWorker();
    const client = new EngineClient(worker);
    const a = client.query('shell').catch((e: unknown) => e);
    const b = client.command('advance', {}).catch((e: unknown) => e);
    worker.crash();
    expect(await a).toMatchObject({ code: 'client.workerCrashed' });
    expect(await b).toMatchObject({ code: 'client.workerCrashed' });
  });

  it('ikili veriyi devrederek gönderir', () => {
    const worker = new FakeWorker();
    const client = new EngineClient(worker);
    const bytes = new Uint8Array([1, 2, 3]);
    void client.command('importSave', { bytes }, [bytes.buffer]);
    expect(worker.transfers[0]).toEqual([bytes.buffer]);
    expect((worker.sent[0] as { args: { bytes: Uint8Array } }).args.bytes).toEqual(new Uint8Array([1, 2, 3]));
  });
});
