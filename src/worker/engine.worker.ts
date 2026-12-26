/**
 * Web Worker giriş noktası: mesajları EngineHost'a bağlayan ince kabuk.
 * Simülasyon burada çalıştığı için arayüz iş parçacığı donmaz.
 */

import { EngineHost } from './host';
import { fetchEmbeddedNames, fetchLocalLayer, fetchLocalNames } from './localLayer';
import { DexieNameStore } from './nameStore';
import { DexieSaveStore } from './persistence';
import type { Request, WorkerMessage } from './protocol';

const scope = self as unknown as DedicatedWorkerGlobalScope;

const post = (message: WorkerMessage, transfer: Transferable[] = []): void => {
  scope.postMessage(message, transfer);
};

const host = new EngineHost({
  store: new DexieSaveStore(),
  emit: (push) => post({ t: 'push', push }),
  now: () => Date.now(),
  clock: () => performance.now(),
  later: (run, ms) => void setTimeout(run, ms),
  layer: fetchLocalLayer,
  names: new DexieNameStore(),
  localNames: fetchLocalNames,
  embeddedNames: fetchEmbeddedNames,
});

scope.addEventListener('message', (event: MessageEvent<Request>) => {
  void host.handle(event.data).then((res) => {
    // Dışa aktarılan dosya kopyalanmadan devredilir.
    const data = res.ok ? (res.data as { bytes?: unknown } | null) : null;
    const transfer = data && data.bytes instanceof Uint8Array ? [data.bytes.buffer] : [];
    post({ t: 'res', res }, transfer);
  });
});
