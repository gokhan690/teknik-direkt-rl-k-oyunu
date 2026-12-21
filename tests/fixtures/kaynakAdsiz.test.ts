/**
 * K1: eski kayıtlar (v17, v18) kaynak bağlantılarını kişi ya da kulüp adı taşıyan haliyle saklıyordu (kayıtlı paketin
 * kaynakları ve oyuncu künyesindeki bağlantılar). v18 → v19 göçü bunları nötr kayda çevirir: kayıt açılır, oyun birkaç gün
 * oynanır, oyuncu ve veri görünümleri nötr kaydı (tür, tarih, kimlik, parmak izi) gösterir, hiçbir çıktıda adlı bağlantı yoktur.
 * Örnek kayıtlar değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame, encodeSaveFile, hashGame, runQuery, serializeGame, stateProblems } from '../../src/engine';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { sourceLicence } from '../../src/engine/datapack/licence';
import { packNamesIn, packSource, renamePackSources, sourceAlias, type PackSource } from '../../src/engine/datapack/schema';
import { play } from '../../src/engine/testkit';

type Raw = Record<string, unknown>;
const load = (name: string) => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', name), 'utf8'));
const HOSTS = /^https:\/\/(www\.tff\.org|kap\.org\.tr|www\.uefa\.com|documents\.uefa\.com|inside\.fifa\.com|www\.ecb\.europa\.eu|www\.wikidata\.org|(www|[a-z]{2})\.wikipedia\.org)(\/|$)/;

/** Değerin içindeki bütün metinler. */
function strings(value: unknown, out: string[] = []): string[] {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const v of value) strings(v, out);
  else if (value !== null && typeof value === 'object') for (const v of Object.values(value as Raw)) strings(v, out);
  return out;
}

const defaultFp = new Map((DEFAULT_PACK.sources ?? []).filter((s) => s.fp !== undefined).map((s) => [s.fp!, s] as const));

describe.each(['v17.json', 'v18.json'])('K1 eski kayıt (%s): kaynak bağlantıları nötr kayda çevrilir', (name) => {
  it('örnek kayıtta adlı bağlantı vardır; açılan kayıtta kalmaz ve kayıt oynanır', () => {
    const envelope = load(name);
    const old = strings(envelope.chunks).filter((s) => /^https?:\/\//.test(s));
    // Örnekte (değiştirilmeyen dosya) kayıt başına bağlantılar, alan adı listesinde olmayanlarla birlikte gelir.
    expect(old.some((u) => !HOSTS.test(u))).toBe(true);

    const game = deserializeGame(envelope);
    expect(stateProblems(game)).toEqual([]);
    play(game, 6);
    expect(stateProblems(game)).toEqual([]);

    const now = strings(serializeGame(game).chunks);
    const links = now.filter((s) => /^https?:\/\//.test(s));
    expect(links.filter((u) => !HOSTS.test(u)), 'listede olmayan alan adı').toEqual([]);
    // Kaynak ve künye metinleri engel listesindeki adları taşımaz.
    const texts = [
      ...strings((game.pack?.sources ?? [])),
      ...strings(game.players.map((p) => p.data?.facts ?? [])),
      ...strings(game.players.map((p) => p.data?.deal ?? null)),
    ];
    for (const s of texts) expect(packNamesIn(DEFAULT_PACK, s), s).toBe(false);

    // Kayıtlı paketteki kaynaklar: adresi çıkan kaynak parmak izini ve açık sınıfını taşır; sınıf değişmez.
    for (const s of (game.pack?.sources ?? []) as PackSource[]) {
      const fromDefault = s.fp === undefined ? undefined : defaultFp.get(s.fp);
      if (s.fp !== undefined) {
        expect(fromDefault, s.id).toBeDefined();
        expect(s.name).toBe(fromDefault!.name);
        expect(sourceLicence(s)).toBe('unknown');
      }
    }
    // Kaydet → yeniden aç: aynı özet.
    const again = deserializeGame(decodeSaveFile(encodeSaveFile(serializeGame(game))));
    expect(hashGame(again)).toBe(hashGame(game));
  });

  it('oyuncu veri görünümü nötr kaydı gösterir: bağlantı yok, tür + tarih + kimlik + parmak izi var', () => {
    const game = deserializeGame(load(name));
    const withRec = game.players.filter((p) => p.data?.facts.some((f) => f.rec !== undefined));
    expect(withRec.length).toBeGreaterThan(30);
    let shown = 0;
    for (const p of withRec.slice(0, 60)) {
      const view = runQuery(game, 'player', { id: p.id });
      const fact = view.data!.verified.find((f) => f.rec !== undefined)!;
      expect(fact.kind).toBe('club');
      expect(fact.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(fact.fp).toMatch(/^[0-9a-f]{12}$/);
      expect(defaultFp.size).toBeGreaterThan(0);
      expect([...defaultFp.values()].some((s) => s.id === fact.rec)).toBe(true);
      // Bağlantı varsa adsız kimliğe işaret eder (Vikiveri); yoksa hiç yoktur.
      if (fact.url !== undefined) expect(fact.url).toMatch(HOSTS);
      const dv = view.data!;
      for (const text of strings([dv.verified, dv.deal, dv.press, dv.bio?.source, dv.bio?.url])) expect(packNamesIn(DEFAULT_PACK, text), text).toBe(false);
      shown++;
    }
    expect(shown).toBeGreaterThan(0);
  });

  it('görünümlerde (oyuncu, veri) adlı bağlantı çıkmaz', () => {
    const game = deserializeGame(load(name));
    for (const p of game.players.slice(0, 400)) {
      const view = runQuery(game, 'player', { id: p.id });
      const dv = view.data;
      for (const text of strings([dv?.verified, dv?.deal, dv?.press, dv?.bio])) if (/^https?:\/\//.test(text)) expect(text).toMatch(HOSTS);
    }
  });
});

describe('K1 eski kaynak kimlikleri', () => {
  it.each(['v17.json', 'v18.json'])('%s: örnek kayıttaki eski kimlikler özetle nötr kimliğe çözülür ve göçle değişir', (name) => {
    const pack = (load(name).chunks as unknown as { pack: { sources: { id: string }[] } }).pack;
    const olds = pack.sources.map((s) => s.id).filter((id) => sourceAlias(id) !== undefined);
    expect(olds).toHaveLength(9);
    for (const old of olds) {
      const next = sourceAlias(old)!;
      expect(packSource(DEFAULT_PACK, old)).toBe(packSource(DEFAULT_PACK, next));
      expect(packSource(DEFAULT_PACK, next)).not.toBeNull();
    }
    const raw = { sources: [{ id: olds[0], name: 'x' }], nations: [{ leagues: [{ teams: [{ players: [{ move: { date: '2026-07-04', src: olds[0] } }, { move: { date: '2026-07-04', src: 'kap-1' } }] }] }] }] };
    expect(renamePackSources(raw)).toBe(2);
    expect(raw.sources[0]!.id).toBe(sourceAlias(olds[0]!));
    expect(raw.nations[0]!.leagues[0]!.teams[0]!.players.map((p) => p.move.src)).toEqual([sourceAlias(olds[0]!), 'kap-1']);
    expect(renamePackSources(raw)).toBe(0);
  });
});
