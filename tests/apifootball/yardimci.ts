import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';

export function atomikYazTest(yol: string, veri: unknown): void {
  mkdirSync(dirname(yol), { recursive: true });
  writeFileSync(yol, JSON.stringify(veri));
}
