/**
 * Motor sınırının gerçekten zorlandığını kanıtlar: motor klasörüne yasak bir şey yazılırsa
 * ESLint ve DOM'suz TypeScript yapılandırması bunu yakalamalıdır.
 */
import path from 'node:path';
import { ESLint } from 'eslint';
import ts from 'typescript';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const eslint = new ESLint({ cwd: root });

async function lint(code: string, file: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath: path.join(root, file) });
  return (result?.messages ?? []).map((m) => m.ruleId ?? 'parse-error');
}

function engineTypeErrors(code: string): string[] {
  const configPath = path.join(root, 'tsconfig.engine.json');
  const { config } = ts.readConfigFile(configPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root);
  const virtual = path.join(root, 'src/engine/__virtual__.ts');
  const host = ts.createCompilerHost(parsed.options);
  const readFile = host.readFile.bind(host);
  const fileExists = host.fileExists.bind(host);
  const getSourceFile = host.getSourceFile.bind(host);
  host.fileExists = (f) => f === virtual || fileExists(f);
  host.readFile = (f) => (f === virtual ? code : readFile(f));
  host.getSourceFile = (f, languageVersion, ...rest) =>
    f === virtual ? ts.createSourceFile(f, code, languageVersion, true) : getSourceFile(f, languageVersion, ...rest);
  const program = ts.createProgram([virtual], parsed.options, host);
  return ts.getPreEmitDiagnostics(program).map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n'));
}

describe('motor sınırı — ESLint', () => {
  const file = 'src/engine/sim/ihlal.ts';

  it('temiz motor kodu geçer', async () => {
    expect(await lint('export const x = Math.floor(Math.sqrt(16));\n', file)).toEqual([]);
  });

  it('Math.random yasak', async () => {
    expect(await lint('export const x = Math.random();\n', file)).toContain('no-restricted-properties');
  });

  it('platforma bağlı Math fonksiyonları ve üs işleci yasak', async () => {
    expect(await lint('export const x = Math.exp(1);\n', file)).toContain('no-restricted-properties');
    expect(await lint('export const x = Math.pow(2, 0.5);\n', file)).toContain('no-restricted-properties');
    expect(await lint('export const x = 2 ** 0.5;\n', file)).toContain('no-restricted-syntax');
  });

  it('Date, document ve diğer ortam küreselleri yasak', async () => {
    expect(await lint('export const x = Date.now();\n', file)).toContain('no-restricted-globals');
    expect(await lint('export const x = new Date();\n', file)).toContain('no-restricted-globals');
    expect(await lint('export const x = document.title;\n', file)).toContain('no-restricted-globals');
    expect(await lint('export const x = performance.now();\n', file)).toContain('no-restricted-globals');
  });

  it('React, Dexie ve üst katman importları yasak', async () => {
    expect(await lint("import { useState } from 'react';\nexport const x = useState;\n", file)).toContain('no-restricted-imports');
    expect(await lint("import Dexie from 'dexie';\nexport const x = Dexie;\n", file)).toContain('no-restricted-imports');
    expect(await lint("import { a } from '../../app/store/game';\nexport const x = a;\n", file)).toContain('no-restricted-imports');
    expect(await lint("import { a } from '../../worker/host';\nexport const x = a;\n", file)).toContain('no-restricted-imports');
  });
});

describe('arayüz sınırı — ESLint', () => {
  const file = 'src/app/screens/Ihlal.tsx';

  it('arayüz motordan yalnızca tip alabilir', async () => {
    expect(await lint("import type { ShellView } from '../../engine';\nexport type X = ShellView;\n", file)).toEqual([]);
    expect(await lint("import { createGame } from '../../engine';\nexport const x = createGame;\n", file))
      .toContain('@typescript-eslint/no-restricted-imports');
  });

  it('arayüz motorun iç dosyalarına ve Worker iç dosyalarına uzanamaz', async () => {
    expect(await lint("import type { Rng } from '../../engine/core/rng';\nexport type X = Rng;\n", file))
      .toContain('@typescript-eslint/no-restricted-imports');
    expect(await lint("import { EngineHost } from '../../worker/host';\nexport const x = EngineHost;\n", file))
      .toContain('@typescript-eslint/no-restricted-imports');
    expect(await lint("import type { Push } from '../../worker/protocol';\nexport type X = Push;\n", file)).toEqual([]);
  });
});

describe('Worker sınırı — ESLint', () => {
  const file = 'src/worker/ihlal.ts';

  it('Worker motoru yalnızca dış yüzeyinden kullanır, arayüzü göremez', async () => {
    expect(await lint("import { createGame } from '../engine';\nexport const x = createGame;\n", file)).toEqual([]);
    expect(await lint("import { Rng } from '../engine/core/rng';\nexport const x = Rng;\n", file)).toContain('no-restricted-imports');
    expect(await lint("import { a } from '../app/store/game';\nexport const x = a;\n", file)).toContain('no-restricted-imports');
  });
});

describe('motor sınırı — TypeScript (DOM tipleri yok)', () => {
  it('temiz kod derlenir', () => {
    expect(engineTypeErrors('export const x: number = Math.floor(2.5);\n')).toEqual([]);
  });

  it('document, window, indexedDB, setTimeout tanımsızdır', () => {
    for (const name of ['document', 'window', 'indexedDB', 'localStorage']) {
      const errors = engineTypeErrors(`export const x = ${name};\n`);
      expect(errors.join('\n')).toMatch(new RegExp(`Cannot find name '${name}'`));
    }
    expect(engineTypeErrors('setTimeout(() => {}, 1);\nexport {};\n').join('\n')).toMatch(/Cannot find name 'setTimeout'/);
  });
});
