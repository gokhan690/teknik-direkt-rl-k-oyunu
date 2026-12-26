/**
 * Çeviri kapsamı: arayüzün ve motorun kullandığı her anahtar `tr.json` içinde olmalı.
 * Eksik anahtar ekranda ham anahtar olarak görünür; bu test onu derleme aşamasında yakalar.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '../../src/app/i18n/en.json';
import tr from '../../src/app/i18n/tr.json';
import { catalogView } from '../../src/engine/views/tacticView';

type Json = string | number | Json[] | { [key: string]: Json };

function flatten(node: Json, prefix: string, out: Map<string, Json>): void {
  if (prefix) out.set(prefix, node);
  if (Array.isArray(node)) node.forEach((child, i) => flatten(child, `${prefix}.${i}`, out));
  else if (typeof node === 'object') for (const key of Object.keys(node)) flatten(node[key]!, prefix ? `${prefix}.${key}` : key, out);
}

const keys = new Map<string, Json>();
flatten(tr as Json, '', keys);
const namespaces = new Set(Object.keys(tr));

function sources(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...sources(path));
    else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) out.push(path);
  }
  return out;
}

const read = (dir: string) => sources(dir).map((path) => readFileSync(path, 'utf8')).join('\n');
const appCode = read('src/app');
const engineCode = read('src/engine');
const workerCode = read('src/worker');

function matches(code: string, pattern: RegExp): string[] {
  return [...new Set([...code.matchAll(pattern)].map((m) => m[1]!))].sort();
}

const isText = (key: string) => typeof keys.get(key) === 'string' && (keys.get(key) as string).length > 0;
const isVariants = (key: string) => {
  const node = keys.get(key);
  return Array.isArray(node) && node.length > 0 && node.every((v) => typeof v === 'string' && v.length > 0);
};
const missing = (list: string[], ok: (key: string) => boolean = isText) => list.filter((key) => !ok(key));

describe('çeviri kapsamı', () => {
  it('arayüzdeki sabit anahtarların hepsi tanımlı', () => {
    // Tırnak içindeki "ad.alan" biçimli her sabit: ya bir çeviri anahtarı ya da bir hata kodu.
    const literals = matches(appCode, /['"]([a-zA-Z]+(?:\.[a-zA-Z0-9]+)+)['"]/g);
    const used = literals.filter((key) => namespaces.has(key.split('.')[0]!));
    expect(used.length).toBeGreaterThan(300);
    expect(missing(used, (key) => keys.has(key))).toEqual([]);
    const codes = literals.filter((key) => ['game', 'host', 'save', 'client', 'pack'].includes(key.split('.')[0]!));
    expect(missing(codes.map((code) => `error.${code}`))).toEqual([]);
  });

  it('katalogdan gelen adların hepsi tanımlı', () => {
    const catalog = catalogView();
    const wanted = [
      ...catalog.attrs.map((key) => `attr.${key}`),
      ...catalog.attrGroups.map((g) => `attrGroup.${g.group}`),
      ...catalog.positions.flatMap((key) => [`pos.${key}`, `posName.${key}`]),
      ...catalog.roles.map((role) => `role.${role.key}`),
      ...catalog.injuries.map((key) => `injury.${key}`),
      ...catalog.ledger.map((key) => `ledger.${key}`),
      ...catalog.shots.map((key) => `ev.shotKind.${key}`),
      ...catalog.outcomes.map((key) => `diag.outcome.${key}`),
      ...catalog.coach.map((key) => `diag.coachMove.${key}`),
      ...catalog.entries.map((key) => `diag.kind.${key}`),
      ...catalog.weathers.flatMap((key) => ['name', 'short', 'hint'].map((part) => `match.weather.${key}.${part}`)),
      ...catalog.videoCalls.map((key) => `match.varBanner.${key}`),
    ];
    expect(missing(wanted)).toEqual([]);
  });

  it('her maç olayı türünün anlatım metni var', () => {
    const catalog = catalogView();
    const wanted = catalog.events.flatMap((kind) =>
      kind === 'goal'
        ? catalog.shots.map((shot) => `ev.goal.${shot}`)
        : kind === 'entry'
          ? catalog.entries.map((entry) => `ev.entry.${entry}`)
          : kind === 'coach'
            ? catalog.coach.map((move) => `ev.coach.${move}`)
            : kind === 'var'
              ? catalog.videoCalls.map((call) => `ev.var.${call}`)
            : [`ev.${kind}`],
    );
    expect(missing(wanted, isVariants)).toEqual([]);
    expect(isText('ev.assist')).toBe(true);
  });

  it('motorun gelen kutusu anahtarlarının başlığı ve gövdesi var', () => {
    const inbox = matches(engineCode, /addInboxItem\(\w+, '(inbox\.[a-zA-Z]+)'/g);
    expect(inbox.length).toBeGreaterThan(15);
    expect(missing(inbox.flatMap((key) => [`${key}.title`, `${key}.body`]))).toEqual([]);
  });

  it('motorun haber anahtarlarının ve basın konularının metni var', () => {
    const news = matches(engineCode, /addNews\(\w+, '(news\.[a-zA-Z]+)'/g);
    expect(news.length).toBeGreaterThanOrEqual(6);
    expect(missing(news)).toEqual([]);
    const press = [0, 1, 2, 3, 4, 5].map((topic) => `press.topic.${topic}`);
    for (const phase of [0, 1]) for (const tone of [0, 1, 2]) press.push(`press.tone.${phase}.${tone}`, `press.toneHint.${phase}.${tone}`);
    expect(missing(press)).toEqual([]);
  });

  it('hata kodlarının ve reddedilme nedenlerinin metni var', () => {
    const codes = matches(`${engineCode}\n${workerCode}`, /new (?:EngineError|HostError)\('([a-zA-Z.]+)'/g);
    expect(missing(codes.map((code) => `error.${code}`))).toEqual([]);
    const reasons = matches(engineCode, /(?:bad\(|reason: )'([a-zA-Z.]+)'/g);
    expect(reasons.length).toBeGreaterThan(10);
    const reasonKeys = reasons.map((reason) => (reason.startsWith('tactic.') ? `problem.${reason.slice(7)}` : `error.reason.${reason}`));
    // Sözleşme yanıtlarının nedenleri hata değil, form içi metindir.
    const contract = new Set(['wage', 'relCut', 'walkedAway', 'wageBudget', 'rival', 'rivalSigned']);
    expect(missing(reasonKeys.filter((key) => !contract.has(key.slice('error.reason.'.length))))).toEqual([]);
    expect(missing([...contract].map((reason) => `contract.refused.${reason}`))).toEqual([]);
  });

  it('taktik sorunlarının hepsinin metni var', () => {
    const block = /export type TacticProblem =([^;]+);/.exec(engineCode)?.[1] ?? '';
    const problems = matches(block, /'([a-zA-Z]+)'/g);
    expect(problems.length).toBeGreaterThan(5);
    expect(missing(problems.map((p) => `problem.${p}`))).toEqual([]);
  });

  it('İngilizce çeviri: aynı anahtar kümesi, aynı yer tutucular, boş metin yok', () => {
    const enKeys = new Map<string, Json>();
    flatten(en as Json, '', enKeys);
    expect([...enKeys.keys()].sort()).toEqual([...keys.keys()].sort());
    const holes = (text: string) => [...text.matchAll(/\{\{\s*([\w.]+)/g)].map((m) => m[1]!).sort().join(',');
    const bad: string[] = [];
    for (const [key, value] of keys) {
      const other = enKeys.get(key);
      if (typeof value !== 'string') continue;
      if (typeof other !== 'string' || other.trim() === '' || holes(other) !== holes(value)) bad.push(key);
    }
    expect(bad).toEqual([]);
  });
});

