/**
 * V4.1 V3 — kariyer tablosu sezon kayıtları (`sl`) ve kaynakta yazılı güçlü/zayıf yönler (`ct`) yerleşik pakette.
 * Paket geneli: doğrulama, dondurulmuş sayımlar, kısa yazımın tek biçimliliği, dağıtım paketinde korunma ve geçen
 * sezon satırı. Dünya üretimi (üç tohum): kaynaklı yönlü oyuncunun üretilen özellikleri yazılı yönle uyumlu (ölçülen
 * havuz oranı ~%98; alt sınır paylı) ve yönler genel gücü değiştirmez (kaynaklı yön çıkarılmış paketle aynı oyuncu).
 */
import { describe, expect, it } from 'vitest';
import { citedAttrs, decodeCited, encodeCited, packCited } from '../../src/engine/datapack/citedTraits';
import { fromYmd } from '../../src/engine/core/gameDate';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { distributionPack, licenceDistributable, sourceLicence } from '../../src/engine/datapack/licence';
import { PACK_POSITIONS, packKeys, packSquadTeams, validatePack, type DataPack, type PackSquadPlayer } from '../../src/engine/datapack/schema';
import { decodeSeasonLines, encodeSeasonLines, onlyCountLines, packSeasons } from '../../src/engine/datapack/seasonStats';
import type { GameState, Player } from '../../src/engine/model/state';
import { bestPosition, positionRating } from '../../src/engine/player/rating';
import { createGame, START_YEAR } from '../../src/engine/sim/newGame';
import { packPrevSeason } from '../../src/engine/views/data';
import { measuredAttrs, prevSeasonOf } from '../../src/engine/world/packData';
import { createNamedPlayer } from '../../src/engine/world/packPlayer';

const entries = (pack: DataPack): { key: string; p: PackSquadPlayer }[] => {
  const keys = packKeys(pack);
  const out: { key: string; p: PackSquadPlayer }[] = [];
  for (const t of packSquadTeams(pack.nations)) for (const p of t.players) out.push({ key: keys.get(p)!, p });
  return out;
};
const ALL = entries(DEFAULT_PACK);
const headSrc = (text: string): string => text.slice(0, text.indexOf(' '));

describe('yerleşik paket: sezon satırları ve kaynaklı yönler', () => {
  it('paket doğrulanır; sayımlar uygulama raporuyla aynı (dondurulmuş)', () => {
    expect(() => validatePack(DEFAULT_PACK)).not.toThrow();
    const sl = ALL.filter((e) => e.p.sl !== undefined);
    const ct = ALL.filter((e) => e.p.ct !== undefined);
    expect(sl.length).toBe(4984);
    expect(sl.reduce((s, e) => s + e.p.sl!.split(';').length - 1, 0)).toBe(19997);
    expect(ct.length).toBe(2017);
    expect(ct.filter((e) => packCited(e.p)!.readers === 2).length).toBe(633);
    // Kariyer tablosundan yalnız lig satırları (2023–2026) alınır.
    for (const { p } of sl) for (const r of packSeasons(p)) if (r.src === headSrc(p.sl!)) {
      expect(r.season).toBeGreaterThanOrEqual(2023);
      expect(r.season).toBeLessThanOrEqual(2026);
      expect(r.comp).toMatch(/^lig\d*$/);
    }
  });

  it('kısa yazım tek biçimlidir: açılıp yeniden yazılınca aynı metin çıkar', () => {
    for (const { key, p } of ALL) {
      if (p.sl !== undefined) {
        const { sl, rest } = encodeSeasonLines(packSeasons(p));
        expect(sl, key).toBe(p.sl);
        expect(rest.length, key).toBe(p.seasons?.length ?? 0);
      }
      if (p.ct !== undefined) expect(encodeCited(packCited(p)!), key).toBe(p.ct);
    }
  });

  it('hızlı okuma ve kısa yollar tam yolla aynı sonucu verir (açma, ölçülen özellik, oyuncu üretimi)', () => {
    const spec = { id: 1, nation: 0, today: fromYmd(START_YEAR, 7, 1), startYear: START_YEAR, levelCa: 120 };
    let idle = 0;
    for (const { key, p } of ALL) {
      if (p.ct !== undefined) expect(packCited(p), key).toEqual(decodeCited(p.ct, p.pos === 'G', 'ct', (q) => { throw new Error(q); }));
      if (p.sl === undefined) continue;
      expect(packSeasons(p), key).toEqual(decodeSeasonLines(p.sl, 'sl', PACK_POSITIONS, (q) => { throw new Error(q); }));
      if (!onlyCountLines(p)) continue;
      idle++;
      // Satır açık biçimde verilince kısa yol devreye girmez: aynı oyuncu ve aynı ölçülen özellikler çıkmalı.
      const open = { ...p, sl: undefined, seasons: [...packSeasons(p)] };
      expect(measuredAttrs(p), key).toEqual(measuredAttrs(open));
      expect(createNamedPlayer(p, key, spec), key).toEqual(createNamedPlayer(open, key, spec));
    }
    expect(idle).toBe(4984);
  }, 120_000);

  it('kaynakları paketteki atıf lisanslı kaynaklardır; dağıtım paketi hiçbir satırı ve yönü düşürmez', () => {
    const sources = new Map((DEFAULT_PACK.sources ?? []).map((s) => [s.id, s]));
    for (const { p } of ALL) for (const text of [p.sl, p.ct]) {
      if (text === undefined) continue;
      const src = sources.get(headSrc(text));
      expect(src, headSrc(text)).toBeDefined();
      expect(licenceDistributable(sourceLicence(src!)), src!.id).toBe(true);
    }
    const { pack, report } = distributionPack(DEFAULT_PACK);
    expect(report.removed.seasons).toBe(0);
    expect(report.removed.cited).toBe(0);
    const kept = entries(pack);
    expect(kept.filter((e) => e.p.sl !== undefined).length).toBe(4984);
    expect(kept.filter((e) => e.p.ct !== undefined).length).toBe(2017);
  });

  it('geçen sezon lig satırı olan her oyuncunun geçen sezon özeti vardır', () => {
    let n = 0;
    for (const { key, p } of ALL) {
      const has = packSeasons(p).some((r) => r.season === START_YEAR - 1 && /^lig\d*$/.test(r.comp));
      const prev = prevSeasonOf(DEFAULT_PACK, p, START_YEAR - 1);
      expect(prev !== null, key).toBe(has);
      if (has) n++;
    }
    expect(n).toBeGreaterThan(3500);
  });
});

/** Kaynaklı yönlü oyuncunun yönü: aynı en iyi mevki ve ±10 iç puan güçteki akranların ortancasına göre. */
function agreement(g: GameState, ctByKey: Map<string, PackSquadPlayer>): { total: number; agree: number; prev: number; prevWanted: number } {
  const best = new Map<number, number>();
  const peers = new Map<number, Player[]>();
  for (const p of g.players) {
    const k = bestPosition(p.attrs, p.pos);
    best.set(p.id, k);
    (peers.get(k) ?? peers.set(k, []).get(k)!).push(p);
  }
  const score = (p: Player, attrs: number[]): number => attrs.reduce((s, a) => s + p.attrs[a]!, 0) / attrs.length;
  let total = 0;
  let agree = 0;
  let prev = 0;
  let prevWanted = 0;
  for (const p of g.players) {
    if (!p.data) continue;
    const e = ctByKey.get(p.data.key);
    if (e && prevSeasonOf(DEFAULT_PACK, e, START_YEAR - 1)) {
      prevWanted++;
      if (packPrevSeason(g, p, START_YEAR - 1)) prev++;
    }
    const ct = e ? packCited(e) : null;
    if (!e || !ct) continue;
    const keeper = e.pos === 'G';
    const group = peers.get(best.get(p.id)!)!.filter((q) => Math.abs(q.ca - p.ca) <= 10);
    for (const dir of ['plus', 'minus'] as const) for (const word of ct[dir]) {
      const attrs = citedAttrs({ ...ct, plus: dir === 'plus' ? [word] : [], minus: dir === 'minus' ? [word] : [] }, keeper)[dir];
      if (attrs.length === 0) continue;
      const xs = group.map((q) => score(q, attrs)).sort((a, b) => a - b);
      const d = score(p, attrs) - xs[Math.floor(xs.length / 2)]!;
      total++;
      if (dir === 'plus' ? d > 0 : d < 0) agree++;
    }
  }
  return { total, agree, prev, prevWanted };
}

describe('dünya üretimi: kaynaklı yönler (üç tohum)', () => {
  const byKey = new Map(ALL.map((e) => [e.key, e.p]));
  const spec = { managerName: 'Denetim', clubId: 0, nations: [0, 1, 2, 3, 4, 5], light: true };

  it('üretilen özellikler yazılı yönle uyumlu; geçen sezon satırı oyuncuya taşınır', () => {
    let total = 0;
    let agree = 0;
    for (const seed of ['istanbul', 'ankara', 'izmir']) {
      const r = agreement(createGame({ ...spec, seed }), byKey);
      total += r.total;
      agree += r.agree;
      expect(r.prev, seed).toBe(r.prevWanted);
      expect(r.prevWanted, seed).toBeGreaterThan(2500);
    }
    expect(total).toBeGreaterThan(9000);
    // Ölçülen havuz oranı ~%98 (V3 raporu); yön zorlanmaz, bu yüzden %100 beklenmez.
    expect(agree / total).toBeGreaterThan(0.95);
  }, 120_000);

  it('kaynaklı yön genel gücü korur: en iyi mevki puanı en çok 1,5 iç puan (0,15 ekran puanı) oynar', () => {
    const stripped = JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
    for (const { p } of entries(stripped)) delete p.ct;
    const a = createGame({ ...spec, seed: 'istanbul', pack: stripped });
    const b = createGame({ ...spec, seed: 'istanbul' });
    const before = new Map<string, Player>();
    // Kaynaklı oyuncuların bir kısmı A takımda değil, kulübün rezerv (ve U19) listesindedir: üçü de sayılır.
    const everyone = (g: GameState): Player[] => [...g.players, ...g.clubs.flatMap((c) => [...c.reserve, ...c.u19])];
    for (const p of everyone(a)) if (p.data) before.set(p.data.key, p);
    let n = 0;
    let moved = 0;
    for (const p of everyone(b)) {
      if (!p.data || byKey.get(p.data.key)?.ct === undefined) continue;
      const q = before.get(p.data.key)!;
      const d = positionRating(p.attrs, bestPosition(p.attrs, p.pos)) - positionRating(q.attrs, bestPosition(q.attrs, q.pos));
      n++;
      expect(Math.abs(d), p.data.key).toBeLessThanOrEqual(1.5);
      if (Math.abs(d) >= 0.5) moved++;
    }
    expect(n).toBeGreaterThan(1800);
    // Ölçülen: A takımda 1878 oyuncunun 192'sinde (%10); rezerv ve U19 dahil 1974 oyuncunun 204'ünde (%10,3) yarım iç puan ya da daha çok oynama.
    expect(moved / n).toBeLessThan(0.15);
  }, 120_000);
});
