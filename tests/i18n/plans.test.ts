/**
 * Oyun planı ekranlarının okuduğu her motor kodu (plan, varyant, risk, çakışma, kilit oyuncu) için iki dilde de
 * metin vardır.
 */

import { describe, expect, it } from 'vitest';
import en from '../../src/app/i18n/en.json';
import tr from '../../src/app/i18n/tr.json';
import { FORMATIONS, variantCount } from '../../src/engine/tactics/formations';
import { buildPlan, PLAN_COUNT, PLAN_KEYS } from '../../src/engine/tactics/plans';

type Json = string | number | Json[] | { [key: string]: Json };

function has(root: Json, key: string): boolean {
  let node: Json | undefined = root;
  for (const part of key.split('.')) {
    if (node === undefined || typeof node !== 'object' || Array.isArray(node)) return false;
    node = node[part];
  }
  return typeof node === 'string' && node.length > 0;
}

function needed(): string[] {
  const out = new Set<string>();
  for (const k of PLAN_KEYS) {
    out.add(`tactic.plan.name.${k}`);
    out.add(`tactic.plan.desc.${k}`);
  }
  for (let f = 0; f < FORMATIONS.length; f++) {
    for (let v = 0; v < variantCount(f); v++) {
      const key = FORMATIONS[f]!.variants[v]!.key;
      out.add(`tactic.plan.variantName.${key}`);
      out.add(`tactic.plan.variantDesc.${key}`);
      for (let p = 0; p < PLAN_COUNT; p++) out.add(`tactic.plan.risk.${buildPlan(f, v, p).risk}`);
    }
  }
  for (const kind of ['lock', 'backs', 'rest', 'width', 'outlet']) out.add(`tactic.plan.conflict.${kind}`);
  for (const actor of ['presser', 'target', 'runner', 'width', 'rest']) out.add(`tactic.plan.actor.${actor}`);
  for (const mode of [0, 1, 2, 3]) out.add(`tactic.plan.cover.${mode}`);
  for (const o of [0, 1, 2]) out.add(`tactic.plan.outlet.${o}`);
  return [...out];
}

describe('oyun planı metinleri', () => {
  it('her plan, varyant, risk, çakışma ve kilit oyuncu kodunun tr ve en metni var', () => {
    const keys = needed();
    expect(keys.length).toBeGreaterThan(30);
    expect(keys.filter((k) => !has(tr as Json, k))).toEqual([]);
    expect(keys.filter((k) => !has(en as Json, k))).toEqual([]);
  });
});
