import type { WorkerMessage } from '../../worker/protocol';
import { EngineClient, type WorkerPort } from './engineClient';

let client: EngineClient | null = null;

/** Uygulama boyunca tek motor Worker'ı ve tek istemci kullanılır; ilk çağrıda başlatılır. */
export function getEngine(): EngineClient {
  if (!client) {
    const worker = new Worker(new URL('../../worker/engine.worker.ts', import.meta.url), {
      type: 'module',
      name: 'engine',
    });
    const port: WorkerPort = {
      postMessage: (message, transfer) => worker.postMessage(message, transfer ?? []),
      addEventListener: (type: 'message' | 'error', listener: (event: never) => void) => {
        if (type === 'message') {
          worker.addEventListener('message', (event: MessageEvent<WorkerMessage>) =>
            (listener as (event: { data: WorkerMessage }) => void)(event),
          );
        } else {
          worker.addEventListener('error', listener as (event: unknown) => void);
        }
      },
    };
    client = new EngineClient(port);
  }
  return client;
}
