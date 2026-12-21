import { describe, expect, it } from 'vitest';
import { createGame } from '../index';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packCoverage, packJoin, packKeys } from '../datapack/schema';
import { toYmd } from '../core/gameDate';
import { startStatus } from './startStatus';
import { worldRoster } from './worldgen';

describe('startStatus — başlangıç dünyasında kim neden var', () => {
  const game = createGame({ seed: 'durum', managerName: 'Test', clubId: 0, nations: [0, 1, 2, 3, 4, 5] });
  const list = startStatus(DEFAULT_PACK, game.meta.startDay);

  it('paketteki her adlı oyuncunun tek bir durumu ve kimliği vardır', () => {
    expect(list).toHaveLength(packCoverage(DEFAULT_PACK).players);
    expect(new Set(list.map((s) => s.key)).size).toBe(list.length);
    expect(list.every((s) => s.key.length > 0)).toBe(true);
  });

  it('altı ülkeli dünyadaki paket oyuncuları tam olarak `league` durumundakilerdir', () => {
    const youth = game.clubs.flatMap((c) => c.u19.filter((p) => p.data).map((p) => [p.data!.key, c.name] as const));
    // Rezerv (kadro dışı) listesindeki gerçek oyuncular da dünyadadır (sözleşmeli, kulübüne bağlı).
    const held = game.clubs.flatMap((c) => c.reserve.filter((p) => p.data).map((p) => [p.data!.key, c.name] as const));
    const inWorld = new Set([...game.players.filter((p) => p.data).map((p) => p.data!.key), ...youth.map(([k]) => k), ...held.map(([k]) => k)]);
    const league = new Set(list.filter((s) => s.world === 'league').map((s) => s.key));
    expect(league.size).toBe(inWorld.size);
    for (const key of inWorld) expect(league.has(key), key).toBe(true);
    // Kulüpte başlayanların kulübü de dünyadakiyle aynıdır.
    const clubOf = new Map([
      ...game.players.filter((p) => p.data).map((p) => [p.data!.key, p.clubId === null ? null : game.clubs[p.clubId]!.name] as const), ...youth, ...held,
    ]);
    expect(list.filter((s) => s.reason === 'youth')).toHaveLength(youth.length);
    expect(youth.length).toBeGreaterThan(0);
    for (const s of list) {
      if (s.world !== 'league') continue;
      expect(clubOf.get(s.key), s.key).toBe(s.reason === 'free' ? null : s.at!.slice(s.at!.indexOf('|') + 1));
    }
  });

  it('kadro planına takılan yalnızca güç tahmini işaretli eklemedir; sayısı worldRoster ile aynı', () => {
    const roster = worldRoster(DEFAULT_PACK, game.meta.startDay);
    const byKey = new Map([...packKeys(DEFAULT_PACK)].map(([e, k]) => [k, e] as const));
    const capped = list.filter((s) => s.reason === 'capped');
    expect(capped).toHaveLength(roster.capped);
    for (const s of capped) expect(byKey.get(s.key)!.est, s.key).toBeDefined();
    // Dünyada olmayan öteki oyuncular kulübüne başlangıçtan sonra katılandır (V4: katılış günü açık geliş kaydından ya
    // da tam tarihli `since` alanından okunur, `packJoin`; geliş kaydı olmadan sonradan katılanın eski kulübü bilinmez).
    const year = toYmd(game.meta.startDay).year;
    for (const s of list.filter((x) => x.world === 'none' && x.reason !== 'capped')) {
      const join = packJoin(byKey.get(s.key)!, year).date;
      expect(join !== null && join > roster.asOf, s.key).toBe(true);
    }
  });

  it('sözleşme ve ücret durumu dünyadaki kayıtla eşleşir', () => {
    // U19'da başlayan adlı gençlerin de sözleşme kaydı olabilir (federasyon kaydı, 2026.12.3).
    const verified = [...game.players, ...game.clubs.flatMap((c) => [...c.u19, ...c.reserve])].filter((p) => p.data?.deal?.verified);
    expect(list.filter((s) => s.deal === 'applied')).toHaveLength(verified.length);
    expect(list.filter((s) => s.wage === 'applied')).toHaveLength(verified.filter((p) => p.data!.deal!.cost !== null).length);
    for (const s of list) if (s.wage !== null) expect(s.deal).not.toBeNull();
  });
});
