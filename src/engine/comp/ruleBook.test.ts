/**
 * Kural künyeleri (V4.1 / D9.1): her kural kaynak, okuma günü ve sezon taşır; kaynaksız kural tahmindir; oyunun
 * uyguladığı değerler kaynaklı kuralla tutarlıdır (biçim, liste, kota, ön eleme takvimi).
 */
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { PACK_SOURCE_KINDS, RULE_GUESS as PACK_GUESS, RULE_SOURCED as PACK_SOURCED } from '../datapack/schema';
import { fromYmd } from '../core/gameDate';
import {
  contListRule, leagueListRule, RULE_FACTS, RULE_FAMILIES, RULE_GUESS, RULE_SAME, RULE_SEASON, RULE_SIMPLIFIED, RULE_SOURCED,
  RULE_SOURCES, RULE_UNKNOWN, ruleFact, ruleSource,
} from './ruleBook';
import { CONT_PRE_WEEKS, europeShape } from './cup';

describe('kural künyeleri', () => {
  it('durum kodları veri paketindekilerle aynı', () => {
    expect(RULE_SOURCED).toBe(PACK_SOURCED);
    expect(RULE_GUESS).toBe(PACK_GUESS);
  });

  it('her satır: bilinen aile, sezon, kaynaklıysa okunmuş kaynak; kaynaksızsa tahmin ve "bilinmiyor"', () => {
    const keys = new Set<string>();
    for (const f of RULE_FACTS) {
      expect(RULE_FAMILIES).toContain(f.family);
      expect(f.season).toBe(RULE_SEASON);
      const key = `${f.target}/${f.family}`;
      expect(keys.has(key)).toBe(false);
      keys.add(key);
      if (f.src === null) {
        expect(f.status).toBe(RULE_GUESS);
        expect(f.game).toBe(RULE_UNKNOWN);
        expect(Object.keys(f.real)).toEqual([]);
      } else {
        expect(f.status).toBe(RULE_SOURCED);
        expect([RULE_SAME, RULE_SIMPLIFIED]).toContain(f.game);
        expect(ruleSource(f.src)).not.toBeNull();
      }
      for (const v of Object.values(f.real)) expect(Number.isInteger(v)).toBe(true);
    }
    for (const s of RULE_SOURCES) {
      expect(s.id).toMatch(/^ans-[a-z0-9-]+$/);
      expect(PACK_SOURCE_KINDS).toContain(s.kind);
      expect(s.read).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // Kullanılmayan kaynak yok.
      expect(RULE_FACTS.some((f) => f.src === s.id)).toBe(true);
    }
    // Üç kıta kupasının dokuz ailesi de tabloda (kaynaklı ya da tahmin).
    for (const t of ['contA', 'contB', 'contC']) for (const fam of RULE_FAMILIES) expect(ruleFact(t, fam)).not.toBeNull();
  });

  it('biçim ailesi: oyunun havuzlu kupa biçimi kaynaklı değerlerle aynı (36 takım, 8 / 8 / 6 maç)', () => {
    const pack = DEFAULT_PACK;
    const ranked = pack.nations.map((n, i) => ({ i, rank: n.coefRank })).filter((x) => x.rank !== undefined).sort((a, b) => a.rank! - b.rank!);
    const counts = ranked.map(({ i }) => pack.nations[i]!.leagues[0]?.clubs ?? pack.nations[i]!.light!.teams.length);
    const shape = europeShape(counts, true);
    expect(shape.map((s) => s.teams)).toEqual([36, 36, 36]);
    expect(shape.map((s) => s.matches)).toEqual([ruleFact('contA', 'format')!.real.matches, 8, 6]);
    // Erişim: üst kupada play-off kazananı sayısı kaynaktaki gibi 7 (ön turlardan 6 kulüp play-off'a çıkar).
    expect(shape[0]!.ties).toBe(ruleFact('contA', 'access')!.real.poWinners);
    expect(ruleFact('contA', 'format')!.real).toMatchObject({ teams: 36, matches: 8, top: 8, playoff: 16 });
    expect(ruleFact('contB', 'format')!.real).toMatchObject({ teams: 36 });
    expect(ruleFact('contC', 'format')!.real).toMatchObject({ teams: 36 });
  });

  it('liste ve kota ailesi: kıta listesi 25 / 8 / 4; lig listesi yalnızca kaynaklı ligde (İngiltere 1. lig)', () => {
    expect(contListRule()).toMatchObject({ max: 25, local: 8, club: 4, status: RULE_SOURCED });
    expect(leagueListRule('ENG', 1)).toMatchObject({ max: 25, local: 8, club: 0 });
    expect(leagueListRule('ENG', 2)).toBeNull();
    expect(leagueListRule('TUR', 1)).toBeNull();
    const q = ruleFact('contA', 'quota')!;
    expect(q.real).toMatchObject({ local: 8, club: 4, years: 3, from: 15, to: 21 });
    // Kariyer öncesi geçmiş bilinmediği için basitleştirildi.
    expect(q.game).toBe(RULE_SIMPLIFIED);
  });

  it('takvim ailesi: oyunun iki ön turunun ilk maçları kaynaktaki 1. ve 2. ön eleme günlerine denk', () => {
    const c = ruleFact('contA', 'calendar')!.real;
    expect(CONT_PRE_WEEKS).toHaveLength(2);
    // Ön tur haftaları play-off haftasına göre sayılır; gerçek günler kaynakta (7 ve 21 Temmuz).
    expect(fromYmd(RULE_SEASON, c.q2m!, c.q2d!) - fromYmd(RULE_SEASON, c.q1m!, c.q1d!)).toBe(14);
    expect((CONT_PRE_WEEKS[1]![0]! - CONT_PRE_WEEKS[0]![0]!) * 7).toBe(14);
  });
});
