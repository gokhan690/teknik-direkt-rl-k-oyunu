/**
 * Kupa kuralları görünümü (V4 / D9, V4.1 / D9.1): her başlık oyunda uygulanan değeri taşır ve kaynak durumu dürüsttür.
 * Künyesi `comp/ruleBook.ts` içinde olan başlık kaynaklıdır (nötr kaynak kimliği, okunma günü, sezon); olmayan başlık
 * "tahmin" görünür ve kaynak adı boştur. Ligin kuralları paketin `official` kaydındaki durumu taşımayı sürdürür.
 */

import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { CUP, isContinental } from '../comp/cup';
import { PACK_RULE_KEYS, RULE_GUESS, RULE_SOURCED } from '../datapack/schema';
import { RULE_SEASON, ruleFact, ruleSource } from '../comp/ruleBook';
import type { GameState } from '../model/state';
import { advance } from '../sim/advance';
import { createGame } from '../sim/newGame';
import { resolveStop } from '../testkit';
import { cupView } from './cup';
import { CONT_ASSOCIATIONS, CUP_RULE_KEYS, cupRulesView, europeCoverage } from './cupRules';

const C = BALANCE.cup;

function world(light: boolean): GameState {
  return createGame({ seed: 'd9-kural', managerName: 'Test Menajer', clubId: 0, background: [1, 2, 3, 4, 5], ...(light ? { light: true } : {}) });
}

describe('kupa kuralları ve kaynak durumu', () => {
  it('play-off kurası çekilmeden de katılacak kulüp sayısı bellidir: yükselmede 4, iki konferanslı ligin şampiyonluğunda 16, düşmede 2', () => {
    const g = createGame({ seed: 'd9-kural', managerName: 'Test Menajer', clubId: 0, nations: [0, 1, 2, 3, 4, 5, 19] });
    const sizes = g.cups.filter((c) => c.kind === CUP.playoff).map((cup) => {
      expect(cup.clubs).toEqual([]);
      const row = cupRulesView(g, cup).rows.find((r) => r.key === 'format')!;
      expect(row.values.clubs).toBe([1, 2, 4, 8, 16][cup.rounds.length]);
      expect(row.variant).toBe(cup.rounds.length === 1 ? 'single' : 'knockout');
      return row.values.clubs;
    });
    expect(new Set(sizes)).toEqual(new Set([2, 4, 16]));
  });

  it('künyesi olan başlık kaynaklı (kimlik, okunma günü, sezon), olmayan tahmin; kaynak uydurulmaz; değerler uygulanan kuralla aynıdır', () => {
    const g = world(false);
    expect(g.cups.length).toBeGreaterThan(0);
    const family: Record<string, string> = { format: 'format', access: 'access', tie: 'tie', list: 'list', bans: 'cards' };
    let sourced = 0;
    for (const cup of g.cups) {
      const rules = cupRulesView(g, cup);
      const target = isContinental(cup) ? ['contA', 'contB', 'contC'][cup.kind - CUP.contA]! : cup.kind === CUP.national ? `cup:${g.nations[cup.nation]!.code}` : '';
      const keys = rules.rows.map((r) => r.key);
      expect(new Set(keys).size).toBe(keys.length);
      for (const row of rules.rows) {
        expect(CUP_RULE_KEYS).toContain(row.key);
        const fact = family[row.key] && target ? ruleFact(target, family[row.key] as never) : null;
        if (fact && fact.src) {
          sourced++;
          expect(row.status).toBe(RULE_SOURCED);
          expect(row.source).toBe(fact.src);
          expect(row.read).toBe(ruleSource(fact.src)!.read);
          expect(row.season).toBe(RULE_SEASON);
          expect(row.game).toBe(fact.game);
        } else {
          expect(row.status).toBe(RULE_GUESS);
          expect(row.source).toBe('');
          expect(row.read).toBe('');
        }
        for (const value of Object.values(row.values)) expect(Number.isInteger(value)).toBe(true);
      }
      // Kupanın ana kaynağı biçim başlığının kaynağıdır; künyesi yoksa boş.
      const format = rules.rows.find((r) => r.key === 'format')!;
      expect(rules.source).toBe(format.source);
      expect(rules.date).toBe(format.read);
      // Görünüm sorgusu aynı kuralları taşır (ekran buradan okur).
      expect(cupView(g, cup.id)?.rules).toEqual(rules);
      const row = (key: string) => rules.rows.find((r) => r.key === key);
      expect(row('format')).toBeDefined();
      expect(row('decider')).toBeDefined();
      expect(row('bans')!.values.yellow).toBe(cup.yellowLimit);
      if (isContinental(cup)) {
        const k = cup.kind - CUP.contA;
        expect(keys).toEqual(expect.arrayContaining(['access', 'subs', 'list', 'prize']));
        expect(row('subs')!.values).toMatchObject({ subs: C.contSubs, bench: C.contBench });
        expect(row('list')!.values).toEqual({ max: C.listSize, year: g.season - C.listYouthAge });
        expect(row('prize')!.values).toEqual({
          qual: C.moneyQual[k], entry: C.moneyEntry[k], win: C.moneyWin[k], draw: C.moneyDraw[k], round: C.moneyRound[k], winner: C.moneyWinner[k],
        });
      } else {
        // Ulusal kupalarda liste ve ödül başlığı yoktur: oyun bunları uygulamaz, ekranda da görünmez.
        expect(row('list')).toBeUndefined();
        expect(row('prize')).toBeUndefined();
      }
      if (cup.kind === CUP.super) expect(row('format')!.variant).toBe('single');
    }
    expect(sourced).toBeGreaterThan(0);
  });

  it('kıta havuzlu dünyada lig aşaması başlığı 36 takım, 8 doğrudan, 16 play-off, 12 elenen gösterir', () => {
    const g = world(true);
    const top = g.cups.find((c) => c.kind === CUP.contA)!;
    for (let day = 0; day < 120 && top.groups.length === 0; day++) resolveStop(g, advance(g, { maxDays: 1 }).stop);
    expect(top.groups.length).toBe(1);
    for (const cup of g.cups.filter(isContinental)) {
      const format = cupRulesView(g, cup).rows.find((r) => r.key === 'format')!;
      expect(format.variant).toBe('phase');
      expect(format.values).toMatchObject({ teams: 36, matches: cup.groupRounds, direct: 8, playoff: 16, out: 12, rounds: 5, legs: 2 });
      expect(cupRulesView(g, cup).rows.find((r) => r.key === 'decider')).toMatchObject({ variant: 'extra', values: { legs: 2 }, status: RULE_GUESS });
    }
  });

  it('kıta kapsamı raporu: oynanan turlar ve erişim listesinin istediğinden az kulüple temsil edilen ülkeler açıkça görünür', () => {
    const g = world(true);
    const report = europeCoverage(g)!;
    expect(report).not.toBeNull();
    // Ulusal kupada kapsam yoktur; kıta kupalarının hepsi aynı raporu taşır.
    for (const cup of g.cups) expect(cupRulesView(g, cup).coverage).toEqual(isContinental(cup) ? report : null);
    expect(report.cups.map((c) => c.kind)).toEqual([CUP.contA, CUP.contB, CUP.contC]);
    // Oynanan turlar: play-off (kuradan önce yer tutucularından), üst ve orta kupada play-off'tan önceki üç ön tur, 36 takımlı
    // lig aşaması, beş eleme turu; hızlı benzetimle oynanan maç sayısı kurası çekilmiş maçlardan büyük olamaz.
    for (const row of report.cups) {
      const cup = g.cups.find((c) => c.kind === row.kind)!;
      expect(row.qualTies).toBe(cup.qual ? cup.qual.fixtures.length / cup.qual.legs : 0);
      expect(row.pre).toEqual((cup.pre ?? []).map((r) => r.size));
      expect(row.teams).toBe(36);
      expect(row.rounds).toBe(5);
      expect(row.quick).toBeLessThanOrEqual(row.drawn);
    }
    expect(report.cups.map((c) => c.pre)).toEqual([[2, 6, 10], [2, 5, 13], []]);
    // Kurası çekilmiş ilk ön turun maçlarının hepsi hafif ülke kulüpleri arasındadır: hızlı benzetimle oynanır.
    expect(report.cups.find((c) => c.kind === CUP.contA)!.quick).toBeGreaterThan(0);
    expect(report.cups.some((c) => c.qualTies > 0)).toBe(true);
    // Ülke sayımı katılımcılardan bağımsız yeniden hesaplanır: rapor ile kupaların katılımcıları tutarlıdır.
    const entrants = new Set<number>();
    for (const cup of g.cups.filter(isContinental)) {
      for (const id of [...cup.clubs, ...(cup.groups[0]?.clubs ?? [])]) entrants.add(id);
      for (const round of [...(cup.pre ?? []), ...(cup.qual ? [cup.qual] : [])]) {
        for (const tie of round.ties) {
          entrants.add(tie.home);
          entrants.add(tie.away);
        }
      }
    }
    const byNation = new Map<number, number>();
    for (const id of entrants) byNation.set(g.clubs[id]!.nation, (byNation.get(g.clubs[id]!.nation) ?? 0) + 1);
    expect(report.present).toBe(byNation.size);
    expect(report.present).toBeLessThanOrEqual(report.nations);
    expect(report.nations).toBeGreaterThanOrEqual(20);
    // Gerçek erişim listesindeki ülkelerden oyunda olmayanlar ayrıca sayılır.
    expect(report.absent).toBe(Math.max(0, CONT_ASSOCIATIONS - report.nations));
    expect(report.absent).toBeGreaterThan(0);
    for (const row of report.short) {
      expect(row.got).toBeLessThan(row.want);
      expect(row.got).toBe(byNation.get(row.nation) ?? 0);
      expect(row.name.length).toBeGreaterThan(0);
    }
    expect(report.short.map((r) => r.rank)).toEqual([...report.short.map((r) => r.rank)].sort((a, b) => a - b));
    // Değerler tam sayıdır (para, sayı ve sıra).
    for (const row of report.cups) for (const v of Object.values(row).flat()) expect(Number.isInteger(v)).toBe(true);
  });

  it('lig kuralları paketteki kaynak durumunu taşır: başlık kümesi paketle aynıdır', () => {
    const g = world(false);
    expect(PACK_RULE_KEYS.length).toBe(8);
    // Paket kural kaydı taşıyorsa her lig kaydı yalnızca bilinen lig başlıklarına durum verir (kupa başlığı yoktur).
    for (const nation of g.meta.data.rules ?? []) {
      for (const league of nation.leagues) {
        for (const key of Object.keys(league.official?.status ?? {})) expect(PACK_RULE_KEYS).toContain(key);
      }
    }
  });
});
