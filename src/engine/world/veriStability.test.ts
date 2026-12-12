/**
 * Bölüm 6 — kararlılık: aynı paket ve başlangıç tarihiyle beş tohum (istanbul, ankara, izmir, bursa, antalya) ve farklı
 * lig yükleme sıraları, kayıtlı oyuncunun kaynak kimliğini, doğum gününü, temel yeteneğini, sözleşmesini, ücretini,
 * açılış değerini, kiralık durumunu ve künyesindeki kaynak bilgisini değiştirmez. Kariyerin sonrası (gelişim) maçlara
 * göre ayrışabilir; paket güncellemesi süren kariyerdeki gelişimi ve sözleşmeyi geri almaz.
 * (Sabit alanların tam listesi ve yükleme sıraları için ayrıca `packIdentity.test.ts`.)
 */

import { describe, expect, it } from 'vitest';
import { fromYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, type PackSquadPlayer } from '../datapack/schema';
import { stateProblems } from '../model/integrity';
import type { GameState, Player } from '../model/state';
import { deserializeGame, serializeGame } from '../save/save';
import { createGame } from '../sim/newGame';
import { hashGame } from '../sim/queries';
import { play } from '../testkit';
import { playerDataView } from '../views/data';

const SEEDS = ['istanbul', 'ankara', 'izmir', 'bursa', 'antalya'];
type Raw = Record<string, unknown>;

const start = (seed: string, nations?: number[]): GameState => createGame({ seed, managerName: 'Test Menajer', clubId: 0, nations });

/** Kalıcı kimlik → başlangıçta sabit kalması gereken alanların metni. */
function fixed(g: GameState): Map<string, string> {
  const out = new Map<string, string>();
  for (const p of g.players) {
    if (!p.data || p.clubId === null || g.clubs[p.clubId]!.comp !== 0) continue;
    const c = p.contract!;
    const view = playerDataView(p, g)!;
    out.set(p.data.key, JSON.stringify({
      sid: p.data.sid ?? null, club: g.clubs[p.clubId]!.name, birth: p.birth, bdEst: p.data.bdEst, ca: p.ca, pa: p.pa, attrs: p.attrs,
      end: c.end, wage: c.wage, role: c.role, value: p.value,
      loan: p.loan ? { owner: p.loan.owner, from: p.loan.from < 0 ? null : g.clubs[p.loan.from]!.name, until: p.loan.until, share: p.loan.share, option: p.loan.option } : null,
      facts: p.data.facts, deal: p.data.deal, terms: view.terms,
    }));
  }
  return out;
}

describe('bölüm 6 — beş tohumda kayıtlı oyuncu kararlıdır', () => {
  const games = SEEDS.map((seed) => start(seed));
  const maps = games.map(fixed);

  it('kaynak kimliği, doğum günü, temel yetenek, sözleşme, ücret, açılış değeri ve künye beş tohumda aynıdır', () => {
    // Üst ligde 1 Temmuz 2026'da kulübünde olan kayıtlı oyuncu (sonradan gelenler başlangıçta yoktur).
    expect(maps[0]!.size).toBeGreaterThan(280);
    let differing = 0;
    for (const [key, value] of maps[0]!) {
      for (const other of maps.slice(1)) {
        expect(other.has(key)).toBe(true);
        if (other.get(key) !== value) differing++;
      }
    }
    expect(differing).toBe(0);
    for (const m of maps) expect(m.size).toBe(maps[0]!.size);
  });

  it('farklı lig yükleme sıralarında da aynıdır', () => {
    const orders = [[0, 1, 2, 3, 4, 5], [5, 4, 3, 2, 1, 0], [3, 0, 5], [0, 2]];
    for (const [i, nations] of orders.entries()) {
      const other = fixed(start(SEEDS[(i + 1) % SEEDS.length]!, nations));
      expect(other.size).toBe(maps[0]!.size);
      for (const [key, value] of maps[0]!) expect(other.get(key)).toBe(value);
    }
  }, 60000);

  it('doğrulanmış her alanın kaynağı, tarihi, bağlantısı ve türü künyede taşınır; kaynak kimliği görünen addan ayrıdır', () => {
    const keys = packKeys(DEFAULT_PACK);
    const entries = new Map<string, PackSquadPlayer>();
    for (const [entry, key] of keys) entries.set(key, entry);
    let withId = 0;
    for (const p of games[0]!.players) {
      if (!p.data) continue;
      const entry = entries.get(p.data.key)!;
      expect(p.data.sid).toBe(entry.sid);
      const view = playerDataView(p, games[0])!;
      for (const f of view.verified) {
        expect(f.source.length).toBeGreaterThan(0);
        expect(f.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(f.url).toMatch(/^https:\/\//);
        expect(['kap', 'club', 'federation', 'provider']).toContain(f.kind);
      }
      if (entry.sid === undefined) continue;
      withId++;
      // Kimlik adın içinde değildir, ad da kimliğin içinde.
      expect(`${p.first} ${p.last}`).not.toContain(entry.sid.split(':')[1]!);
      // Kişi numaralı kaynağın bağlantısı oyuncunun kendi kaydına gider.
      const born = view.verified.find((f) => f.field === 'born');
      if (born && entry.facts?.born?.src === 'tff-oyuncu') expect(born.url!.endsWith(`kisiId=${entry.sid.split(':')[1]!}`)).toBe(true);
      // Kulübü doğrulanmış olmak ücreti doğrulamaz: ücret yalnızca ücreti açıklanan sözleşmede doğrulanmıştır.
      if (view.terms?.wage === 'verified') expect(p.data.deal?.wage ?? p.data.deal?.wages.length).toBeTruthy();
    }
    expect(withId).toBe([...entries.values()].filter((e) => e.sid !== undefined && games[0]!.players.some((p) => p.data?.key === keys.get(e))).length);
  });
});

describe('bölüm 6 — kariyerin sonrası ayrışabilir, paket güncellemesi geri almaz', () => {
  const day = (g: GameState): Map<string, Player> => new Map(g.players.filter((p) => p.data).map((p) => [p.data!.key, p]));

  it('iki tohumda oynanan kariyerde gelişim ayrışır; doğum günü ve kimlik aynı kalır', () => {
    const a = start('istanbul');
    const b = start('ankara');
    play(a, 75);
    play(b, 75);
    const pa = day(a);
    const pb = day(b);
    let moved = 0;
    for (const [key, p] of pa) {
      const q = pb.get(key);
      if (!q) continue;
      expect(q.birth).toBe(p.birth);
      expect(q.data!.sid).toBe(p.data!.sid);
      if (q.attrs.join() !== p.attrs.join() || q.sharp !== p.sharp) moved++;
    }
    expect(moved).toBeGreaterThan(50);
  }, 120000);

  it('paket güncellenince süren kariyerdeki gelişim, sözleşme ve değer olduğu gibi yüklenir', () => {
    const g = start('izmir');
    expect(g.today).toBe(fromYmd(2026, 7, 1));
    play(g, 75);
    const hash = hashGame(g);
    const envelope = JSON.parse(JSON.stringify(serializeGame(g))) as ReturnType<typeof serializeGame>;
    const sample = g.players.filter((p) => p.data && p.clubId !== null).slice(0, 40);
    const snap = (p: Player): unknown => JSON.parse(JSON.stringify([p.attrs, p.ca, p.pa, p.contract, p.value, p.clubId, p.data]));
    const before = sample.map(snap);
    // Yeni uygulama sürümü: yerleşik paket aynı oyuncuları başka puan, doğum günü, sözleşme ve kaynak kimliğiyle listeler.
    const live = DEFAULT_PACK as unknown as Raw;
    const saved = JSON.stringify(DEFAULT_PACK);
    try {
      live.dataVersion = '2027.07';
      live.dataDate = '2027-07-01';
      for (const team of DEFAULT_PACK.nations[0]!.leagues[0]!.teams!) {
        for (const entry of team.players) {
          entry.ovr = Math.max(40, (entry.ovr ?? 60) - 7);
          entry.bd = '01-02';
          delete entry.deal;
          delete entry.sid;
        }
      }
      const loaded = deserializeGame(envelope);
      expect(hashGame(loaded)).toBe(hash);
      const after = sample.map((p) => loaded.players.find((x) => x.id === p.id)!).map(snap);
      expect(after).toEqual(before);
      play(loaded, 10);
      expect(stateProblems(loaded)).toEqual([]);
    } finally {
      const fresh = JSON.parse(saved) as Raw;
      for (const key of Object.keys(live)) delete live[key];
      Object.assign(live, fresh);
    }
    expect(JSON.stringify(DEFAULT_PACK)).toBe(saved);
  }, 120000);
});
