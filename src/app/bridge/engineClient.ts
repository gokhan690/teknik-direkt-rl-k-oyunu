/**
 * Arayüzün motora açılan tek kapısı: Worker ile Promise tabanlı, tipli RPC.
 * Arayüz motor fonksiyonlarını doğrudan çağırmaz; her şey buradan mesaj olarak gider.
 */

import type {
  CommandName, Commands, ErrorCode, ErrorInfo, Push, QueryArgs, QueryResult, QueryType, Request, WorkerMessage,
} from '../../worker/protocol';

/** `Worker` arayüzünün kullanılan alt kümesi; testlerde sahte uygulama verilebilir. */
export interface WorkerPort {
  postMessage(message: Request, transfer?: Transferable[]): void;
  addEventListener(type: 'message', listener: (event: { data: WorkerMessage }) => void): void;
  addEventListener(type: 'error', listener: (event: unknown) => void): void;
}

export class EngineRequestError extends Error {
  readonly code: ErrorCode | 'client.workerCrashed';
  readonly params: Record<string, string | number>;

  constructor(info: { code: ErrorCode | 'client.workerCrashed'; params: Record<string, string | number> }) {
    super(info.code);
    this.name = 'EngineRequestError';
    this.code = info.code;
    this.params = info.params;
  }
}

/** Kimliği istemcinin atadığı istek gövdesi (birleşim tipinin her üyesinden `id` çıkarılır). */
type RequestBody = Request extends infer R ? (R extends unknown ? Omit<R, 'id'> : never) : never;

interface Pending {
  resolve: (data: unknown) => void;
  reject: (error: EngineRequestError) => void;
}

export type PushListener = (push: Push) => void;

export class EngineClient {
  private nextId = 1;
  private readonly pending = new Map<number, Pending>();
  private readonly listeners = new Set<PushListener>();
  private readonly port: WorkerPort;

  constructor(port: WorkerPort) {
    this.port = port;
    port.addEventListener('message', (event) => this.onMessage(event.data));
    port.addEventListener('error', () => this.failAll());
  }

  /** Durumu değiştiren veya kalıcılığa dokunan komut gönderir. */
  command<K extends CommandName>(name: K, args: Commands[K]['args'], transfer?: Transferable[]): Promise<Commands[K]['result']> {
    return this.send<Commands[K]['result']>({ kind: 'cmd', name, args } as RequestBody, transfer);
  }

  /** Salt okunur görünüm modeli ister. */
  query<K extends QueryType>(type: K, args?: QueryArgs<K>): Promise<QueryResult<K>> {
    return this.send<QueryResult<K>>({ kind: 'query', type, args: args ?? {} } as RequestBody);
  }

  /** Worker bildirimlerine abone olur; dönen fonksiyon aboneliği kaldırır. */
  subscribe(listener: PushListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private send<T>(body: RequestBody, transfer?: Transferable[]): Promise<T> {
    const id = this.nextId++;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, { resolve: resolve as (data: unknown) => void, reject });
      this.port.postMessage({ ...body, id } as Request, transfer);
    });
  }

  private onMessage(message: WorkerMessage): void {
    if (message.t === 'push') {
      for (const listener of [...this.listeners]) listener(message.push);
      return;
    }
    const { res } = message;
    const entry = this.pending.get(res.id);
    if (!entry) return;
    this.pending.delete(res.id);
    if (res.ok) entry.resolve(res.data);
    else entry.reject(new EngineRequestError(res.error satisfies ErrorInfo));
  }

  private failAll(): void {
    const entries = [...this.pending.values()];
    this.pending.clear();
    for (const entry of entries) entry.reject(new EngineRequestError({ code: 'client.workerCrashed', params: {} }));
  }
}
