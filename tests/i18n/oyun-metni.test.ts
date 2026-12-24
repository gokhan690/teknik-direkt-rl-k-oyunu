/**
 * Oyun metinleri bilginin kökenini ya da kesinliğini anlatmaz, ama oyunun gerçekten farkını söyler (kullanıcı kararı):
 * hesabın iç dayanağı ("motor katsayısı") ve "paketten gelen" ayrımı yazılmaz; kural notlarının her biri bir fark
 * anlatır; gerçeğinden farklı uygulanan her kupa kuralının fark cümlesi vardır.
 */

import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { cupRuleDiff } from '../../src/app/i18n/cup';
import en from '../../src/app/i18n/en.json';
import tr from '../../src/app/i18n/tr.json';
import { createGame } from '../../src/engine/sim/newGame';
import { cupRulesView } from '../../src/engine/views/cupRules';

type Json = string | number | Json[] | { [key: string]: Json };

function texts(node: Json, prefix = ''): [string, string][] {
  if (typeof node === 'string') return [[prefix, node]];
  if (typeof node !== 'object') return [];
  return Object.entries(node).flatMap(([key, child]) => texts(child as Json, prefix ? `${prefix}.${key}` : key));
}

/** Kalıba uyan metinlerin anahtarları; yer tutucu adları (`{{generated}}`) metin sayılmaz. */
const found = (root: Json, pattern: RegExp) => texts(root).filter(([, text]) => pattern.test(text.replace(/\{\{.*?\}\}/g, ''))).map(([key]) => key);

describe('oyun metni', () => {
  it('hesabın iç dayanağı ve ölçüm notu hiçbir metinde yok', () => {
    expect(found(tr as Json, /motor katsay|ölçülmedi/iu)).toEqual([]);
    expect(found(en as Json, /coefficient|not measured/iu)).toEqual([]);
  });

  it('Kulüp → Oyun sayımı ve Hakkında yazısı: paket ayrımı ve "kurgudur" iddiası yok', () => {
    expect(found({ club: tr.club.data, yeni: tr.newGame.census } as Json, /paket|üretil/iu)).toEqual([]);
    expect(found({ club: en.club.data, yeni: en.newGame.census } as Json, /\bpack\b|\bgenerated\b/iu)).toEqual([]);
    expect(tr.settings.aboutText).not.toMatch(/kurgu|tohum/iu);
    expect(en.settings.aboutText).not.toMatch(/fictional|seed/iu);
  });

  it('ücret özetindeki talep "en az" diye sunulmaz (aralığın alt ucu taahhüt değildir)', () => {
    expect(found(tr.wage as Json, /en az/iu)).toEqual([]);
    expect(found(en.wage as Json, /minimum|at least/iu)).toEqual([]);
  });

  it('her lig kural notu hem gerçeği hem oyundaki uygulamayı söyler; çifte uyruk notu durur', () => {
    const notes = texts(tr.competition.rules.note as Json);
    expect(notes.length).toBeGreaterThan(8);
    expect(notes.filter(([, text]) => !/gerçek/iu.test(text) || !/oyun(da|un)/iu.test(text)).map(([key]) => key)).toEqual([]);
    expect(texts(en.competition.rules.note as Json).filter(([, text]) => !/\breal(ity)?\b/iu.test(text) || !/\bgame\b/iu.test(text)).map(([key]) => key)).toEqual([]);
    expect(tr.competition.rules.note.foreign14).toContain('çifte uyruklular');
    expect(en.competition.rules.note.foreign14).toContain('dual nationals');
  });

  it('gerçeğinden farklı uygulanan her kupa kuralının fark cümlesi iki dilde de var', () => {
    const lookup = (root: Json) =>
      ((key: string) => {
        let node: Json | undefined = root;
        for (const part of key.split('.')) node = typeof node === 'object' && !Array.isArray(node) ? node[part] : undefined;
        return typeof node === 'string' ? node : '';
      }) as unknown as TFunction;
    const seen = new Set<string>();
    for (const light of [false, true]) {
      const g = createGame({ seed: 'kural-farki', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5], ...(light ? { light: true } : {}) });
      for (const cup of g.cups) {
        for (const row of cupRulesView(g, cup).rows) {
          const id = `${row.key}.${row.variant}`;
          if (row.game !== 1) expect(cupRuleDiff(lookup(tr as Json), row)).toBeNull();
          else if (id === 'access.ranking') expect(tr.cup.rules.value.access.ranking).toContain('oyunda yoktur');
          else {
            seen.add(id);
            expect(cupRuleDiff(lookup(tr as Json), row), id).toMatch(/gerçekte .*oyunda/u);
            expect(cupRuleDiff(lookup(en as Json), row), id).toMatch(/real.*game/u);
          }
        }
      }
    }
    expect([...seen].sort()).toEqual(['access.rankingPre', 'format.knockout', 'tie.goalDiff']);
  });
});
