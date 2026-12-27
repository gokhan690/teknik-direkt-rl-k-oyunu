import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { leagueTie, PACK_RULE_KEYS, RULE_GUESS, RULE_SOURCED, validatePack, type DataPack } from '../datapack/schema';
import type { Fixture, LeagueRules, TableRow } from '../model/state';
import { runQuery } from '../sim/queries';
import { createGame } from '../sim/newGame';
import { newWorldGame, stripSourced } from '../testkit';
import { leagueRules } from './rules';
import { applyHeadToHead, applyResult, createTable, tieMode } from './table';

const base: LeagueRules = { pointsWin: 3, pointsDraw: 1, promoted: 0, relegated: 0, subs: 5, bench: 9, yellowLimit: 4, h2h: false, playoff: 0, cards: { redBan: [1, 2], carryRed: true, wipeAfterTies: 0, wipeAfterQual: false } };

type Result = [home: number, away: number, hg: number, ag: number];

/** Dört kulüplü çift devreli ligi oynatır; her maçtan sonra ligin zinciri uygulanır. Bitiş sırasını döndürür. */
function finish(results: Result[], rules: LeagueRules): number[] {
  const table: TableRow[] = createTable([1, 2, 3, 4]);
  const fixtures: Fixture[] = [];
  results.forEach(([home, away, hg, ag], i) => {
    fixtures.push({ id: i, comp: 0, cup: -1, round: 1, day: i, home, away, played: true, hg, ag, att: 0, goals: [] });
    applyResult(table, rules, home, away, hg, ag);
    applyHeadToHead(table, rules, fixtures, 0);
  });
  return table.map((r) => r.club);
}

// A: 1 ve 2 onar puanda; genel averajda 1 önde (+9'a karşı −1), aralarındaki maçlarda 2 önde (4 puana 1).
const A: Result[] = [
  [1, 2, 0, 1], [3, 4, 0, 0], [1, 3, 5, 0], [2, 4, 1, 0], [1, 4, 3, 0], [2, 3, 1, 0],
  [2, 1, 1, 1], [4, 3, 0, 0], [3, 1, 0, 2], [4, 2, 2, 0], [4, 1, 1, 0], [3, 2, 1, 0],
];
// B: 1 ve 2 onar puanda, averajları eşit (+1); 1 daha çok gol atmış (10'a 8), aralarındaki iki maçı da 2 kazanmış.
const B: Result[] = [
  [1, 2, 1, 3], [1, 3, 3, 0], [1, 4, 3, 2], [2, 1, 2, 0], [2, 3, 0, 3], [2, 4, 0, 0],
  [3, 1, 1, 2], [3, 2, 0, 1], [3, 4, 3, 2], [4, 1, 1, 1], [4, 2, 3, 2], [4, 3, 1, 3],
];
// C: 1 ve 2 yedişer puanda, averajları ve attıkları gol eşit (7–9); 1'in galibiyeti çok, aralarındaki maçlarda 2 önde.
const C: Result[] = [
  [1, 2, 0, 1], [1, 3, 1, 2], [1, 4, 3, 2], [2, 1, 1, 1], [2, 3, 3, 3], [2, 4, 2, 2],
  [3, 1, 2, 0], [3, 2, 3, 0], [3, 4, 2, 0], [4, 1, 1, 2], [4, 2, 0, 0], [4, 3, 2, 3],
];

/** 1 ve 2'nin bitiş sırası: önde biten başta. */
const pair = (results: Result[], tie: number) => finish(results, { ...base, tie }).filter((club) => club <= 2);

describe('eşitlik bozma zinciri', () => {
  it('zincir 1 (Türkiye, İspanya, İtalya): puan eşitse önce aralarındaki maçlar', () => {
    expect(pair(A, 1)).toEqual([2, 1]);
    expect(pair(B, 1)).toEqual([2, 1]);
    expect(pair(C, 1)).toEqual([2, 1]);
  });

  it('zincir 2 (İngiltere, Almanya): önce averaj, sonra atılan gol; ikisi de eşitse aralarındaki maçlar', () => {
    expect(pair(A, 2)).toEqual([1, 2]);
    expect(pair(B, 2)).toEqual([1, 2]);
    expect(pair(C, 2)).toEqual([2, 1]);
  });

  it('zincir 3 (Fransa): önce averaj; averaj eşitse atılan golden önce aralarındaki maçlar', () => {
    expect(pair(A, 3)).toEqual([1, 2]);
    expect(pair(B, 3)).toEqual([2, 1]);
    expect(pair(C, 3)).toEqual([2, 1]);
  });

  it('zincir 0: ikili averaj yoktur; averaj, atılan gol, galibiyet', () => {
    expect(pair(A, 0)).toEqual([1, 2]);
    expect(pair(B, 0)).toEqual([1, 2]);
    expect(pair(C, 0)).toEqual([1, 2]);
  });

  it('zincir 4 (Brezilya, ABD): önce galibiyet, sonra averaj ve atılan gol; üçü de eşitse aralarındaki maçlar', () => {
    // 1: bir galibiyet, iki yenilgi (3 puan, +4); 2: üç beraberlik (3 puan, 0). Averajı kötü olsa da galibiyeti çok olan öndedir.
    const wins: Result[] = [[1, 3, 1, 0], [1, 4, 0, 4], [3, 1, 2, 0], [2, 3, 1, 1], [2, 4, 0, 0], [4, 2, 2, 2]];
    expect(pair(wins, 4)).toEqual([1, 2]);
    expect(pair(wins, 0)).toEqual([2, 1]);
    // Puan (6), galibiyet (1), averaj (−1) ve atılan gol (2) eşit: aralarındaki maçları 2 önde bitirdi.
    const level: Result[] = [
      [2, 1, 1, 0], [1, 2, 0, 0], [1, 3, 1, 0], [3, 1, 0, 0], [1, 4, 1, 1], [4, 1, 1, 0], [2, 3, 0, 0], [3, 2, 0, 0], [2, 4, 0, 1], [4, 2, 2, 1],
    ];
    expect(pair(level, 4)).toEqual([2, 1]);
    expect(pair(level, 0)).toEqual([1, 2]);
  });

  it('zincir alanı olmayan eski kural `h2h` alanından okunur', () => {
    expect(tieMode({ ...base, h2h: true })).toBe(1);
    expect(tieMode({ ...base, h2h: false })).toBe(0);
    expect(finish(A, { ...base, h2h: true }).filter((club) => club <= 2)).toEqual([2, 1]);
    expect(finish(A, { ...base, h2h: false }).filter((club) => club <= 2)).toEqual([1, 2]);
  });

  it('üç kulüp eşitse aralarındaki maçlardan küçük bir puan durumu kurulur (zincir 1)', () => {
    // 1, 2, 3 sekizer puanda. Aralarındaki maçlar: 1 → 8 puan, 2 → 5 puan, 3 → 2 puan.
    // Genel averaj tersidir: 3 → +9, 2 → 0, 1 → −2.
    const three: Result[] = [
      [1, 2, 1, 0], [2, 1, 1, 1], [1, 3, 1, 0], [3, 1, 0, 0], [2, 3, 1, 0], [3, 2, 1, 1],
      [4, 1, 3, 0], [1, 4, 0, 1], [2, 4, 1, 0], [4, 2, 1, 0], [3, 4, 6, 0], [4, 3, 0, 5],
    ];
    expect(finish(three, { ...base, tie: 1 }).filter((club) => club <= 3)).toEqual([1, 2, 3]);
    // Önce averaja bakan zincirlerde aynı lig averaj sırasıyla biter.
    expect(finish(three, { ...base, tie: 2 }).filter((club) => club <= 3)).toEqual([3, 2, 1]);
    expect(finish(three, { ...base, tie: 3 }).filter((club) => club <= 3)).toEqual([3, 2, 1]);
    expect(finish(three, { ...base, tie: 0 }).filter((club) => club <= 3)).toEqual([3, 2, 1]);
  });
});

describe('paketteki lig kuralları ve kaynakları', () => {
  const top = (code: string) => DEFAULT_PACK.nations.find((n) => n.code === code)!.leagues[0]!;
  const CODES = ['TUR', 'ENG', 'GER', 'ESP', 'ITA', 'FRA'];

  it('altı birinci ligin zinciri 2026/27 kurallarından gelir ve o sezonun kuralına yazılır', () => {
    expect(CODES.map((c) => leagueTie(top(c)))).toEqual([1, 2, 2, 1, 1, 3]);
    expect(CODES.map((c) => leagueRules(top(c), 2026).tie)).toEqual([1, 2, 2, 1, 1, 3]);
    // Sezon değişikliği ikili averajı açıp kapatırsa zincir o değişikliğe uyar.
    const changing = { ...top('ENG'), changes: [{ from: 2028, h2h: true }] };
    expect([leagueRules(changing, 2027).tie, leagueRules(changing, 2028).tie]).toEqual([2, 1]);
  });

  it('her başlığın durumu yazılıdır: kaynaklı ya da tahmin; kaynak paketin kaynak listesindedir', () => {
    const sources = new Set((DEFAULT_PACK.sources ?? []).map((s) => s.id));
    for (const code of CODES) {
      const official = top(code).official!;
      expect(sources.has(official.src), code).toBe(true);
      expect(official.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      // Eşitlik zinciri ve düşme sayısı kaynaktan doğrulandı; değişiklik, kayıt listesi ve kart cezası tahmindir.
      expect([official.status.tie, official.status.down]).toEqual([RULE_SOURCED, RULE_SOURCED]);
      expect([official.status.subs, official.status.list, official.status.bans]).toEqual([RULE_GUESS, RULE_GUESS, RULE_GUESS]);
      for (const key of Object.keys(official.status)) expect(PACK_RULE_KEYS).toContain(key);
    }
    // Yabancı sınırı hiçbir ligde kaynaktaki haliyle uygulanmaz. Türkiye'de gerçek sınır 14'tür (kaynaklı), ama
    // paketteki kadrolarda çifte vatandaşlar yabancı sayıldığından dokuz kulüp 15–16 yabancıyla başlar: oyundaki
    // sınır 16 kalır, başlık "tahmin" görünür ve fark not olarak yazılır.
    expect(CODES.map((c) => top(c).official!.status.foreign)).toEqual(Array(6).fill(RULE_GUESS));
    expect(DEFAULT_PACK.nations[0]!.foreignLimit).toBe(16);
    expect(top('TUR').official!.notes).toEqual(['foreign14']);
    // Gerçek kulüp sayısı oyun ölçeğinden farklıysa not düşülür.
    for (const code of CODES) {
      const official = top(code).official!;
      expect((official.notes ?? []).includes('clubs20'), code).toBe(official.clubs !== top(code).clubs);
    }
    // İkinci liglerin kaynağı yoktur: bütün başlıklar tahmin sayılır.
    expect(DEFAULT_PACK.nations.slice(0, 6).every((n) => n.leagues[1]!.official === undefined)).toBe(true);
  });

  it('önceki sezon kaydı: her ülkenin sırası ve kupa şampiyonu paketteki kulüp adlarıyla tutar; ülke sırası 1–6', () => {
    const sources = new Set((DEFAULT_PACK.sources ?? []).map((s) => s.id));
    const nations = DEFAULT_PACK.nations.slice(0, 6);
    for (const nation of nations) {
      const prev = nation.prev!;
      const teams = nation.leagues.flatMap((l) => (l.teams ?? []).map((t) => t.name));
      expect(prev.season, nation.code).toBe(2025);
      expect(sources.has(prev.src), nation.code).toBe(true);
      expect(new Set(prev.order).size, nation.code).toBe(prev.order.length);
      for (const name of [...prev.order, prev.cup]) expect(teams, `${nation.code}: ${name}`).toContain(name);
      // Kıta kupası yerlerini dolduracak kadar kulüp birinci ligdedir (erişim satırı en çok sekiz yer verir).
      const top = (nation.leagues[0]!.teams ?? []).map((t) => t.name);
      expect(prev.order.filter((name) => top.includes(name)).length, nation.code).toBeGreaterThanOrEqual(8);
    }
    // Ligler: Türkiye'nin sırası gerçek 2026/27 erişim listesindeki yerine (10) çekildi; 6–9 kıta havuzundaki ülkelerdir.
    expect(nations.map((n) => n.coefRank!).sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5, 10]);
    expect(Object.fromEntries(nations.map((n) => [n.code, n.coefRank]))).toEqual({ ENG: 1, ITA: 2, ESP: 3, GER: 4, FRA: 5, TUR: 10 });
  });

  it('geçersiz kural alanı reddedilir; kaynağı bilinmeyen kayıt kabul edilmez', () => {
    const edit = (change: (pack: DataPack) => void) => {
      const pack = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
      change(pack);
      return () => validatePack(pack);
    };
    expect(edit(() => undefined)).not.toThrow();
    expect(edit((p) => (p.nations[0]!.leagues[0]!.tie = 5))).toThrow();
    expect(edit((p) => (p.nations[0]!.leagues[0]!.official!.status.tie = 3))).toThrow();
    expect(edit((p) => (p.nations[0]!.leagues[0]!.official!.notes = ['yok' as never]))).toThrow();
    expect(edit((p) => (p.nations[0]!.leagues[0]!.official!.date = '11 Aralık'))).toThrow();
    expect(edit((p) => (p.nations[0]!.prev!.season = 0))).toThrow();
    // Kaynağı listede olmayan kayıt paketi bozmaz (kaynak listesi değiştirilmiş paketler açılır); kaynaksız sayılır.
    expect(edit((p) => (p.nations[0]!.leagues[0]!.official!.src = 'yok'))).not.toThrow();
    expect(edit((p) => (p.nations[0]!.prev!.src = 'yok'))).not.toThrow();
    expect(edit((p) => (p.nations[0]!.coefRank = 0))).toThrow();
    // Editörde adı değişen kulüp, önceki sezon kaydını bozmaz: satırı yok sayılır.
    expect(edit((p) => (p.nations[0]!.leagues[0]!.teams![0]!.name = 'Deneme Kulübü'))).not.toThrow();
  });

  it('puan durumu görünümü zinciri ve kuralların durumunu verir', () => {
    const g = newWorldGame('kural-gorunum', 0, [0, 1, 2, 3, 4, 5]);
    const view = (code: string, tier: number) => {
      const nation = g.nations.find((n) => n.code === code)!.id;
      return runQuery(g, 'table', { comp: g.comps.find((c) => c.nation === nation && c.tier === tier)!.id });
    };
    expect(CODES.map((c) => view(c, 1).tie)).toEqual([1, 2, 2, 1, 1, 3]);
    const tur = view('TUR', 1).rules;
    expect(tur).toMatchObject({ foreign: 16, subs: 5, bench: 9, realClubs: 18, notes: ['foreign14'] });
    expect(tur.status).toEqual([0, 0, 1, 1, 1, 1, 1, 1]);
    expect(tur.source.length).toBeGreaterThan(0);
    expect(view('ENG', 1).rules).toMatchObject({ foreign: 0, realClubs: 20 });
    // Ligler: düşme play-off'u artık oynanıyor; "oyunda yok" notu kalktı, sıra görünümde ayrı.
    expect(view('GER', 1).rules.notes).not.toContain('relPlayoff');
    expect(view('GER', 1)).toMatchObject({ relegated: 2, relPlayoff: 1 });
    expect(view('FRA', 1).rules.notes).toContain('relPlayoffPath');
    // Kaynağı olmayan lig: her başlık tahmin, kaynak boş.
    const second = view('TUR', 2).rules;
    expect(second.status).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(second.source).toBe('');
  });

  it('kaynak listesi değiştirilmiş pakette kayıtlar kaynaksız sayılır: kurallar tahmin, önceki sezon kaydı kullanılmaz', () => {
    const pack = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
    pack.id = 'test-kaynaksiz';
    pack.sources = [{ id: 'baska', name: 'Başka kaynak', kind: 'press' }];
    // Oyuncu ve kadro kayıtları bilinmeyen kaynağa bağlanamaz (paket reddedilir): kaynaklı kayıtları çıkarılır.
    stripSourced(pack);
    const g = createGame({ seed: 'kaynaksiz', managerName: 'Test Menajer', clubId: 0, nations: [0, 1, 2, 3, 4, 5], pack });
    expect(g.world.prev).toEqual([]);
    const view = runQuery(g, 'table', { comp: 0 });
    // Zincir paketteki kural alanıdır, oynanır; ama kaynağı gösterilemediği için başlıkların hepsi tahmindir.
    expect(view.tie).toBe(1);
    expect(view.rules.status).toEqual([1, 1, 1, 1, 1, 1, 1, 1]);
    expect(view.rules.source).toBe('');
    // Kıta kupaları yine kurulur: katılımcılar itibar sırasından gelir.
    expect(g.cups.filter((c) => c.nation < 0)).toHaveLength(3);
  });
});
