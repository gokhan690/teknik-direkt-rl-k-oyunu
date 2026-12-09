export type EngineErrorCode =
  | 'game.invalidOptions'
  | 'save.badFormat'
  | 'save.tooNew'
  | 'save.corrupt'
  | 'save.migrationMissing';

/** Motor hatası. `code` arayüzde çeviri anahtarına dönüşür; `message` yalnızca geliştirici içindir. */
export class EngineError extends Error {
  readonly code: EngineErrorCode;
  readonly params: Record<string, string | number>;

  constructor(code: EngineErrorCode, params: Record<string, string | number> = {}, detail?: string) {
    super(detail ? `${code}: ${detail}` : code);
    this.name = 'EngineError';
    this.code = code;
    this.params = params;
  }
}
