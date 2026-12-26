/**
 * v23 → v24: personelin üç niteliği ve sözleşmesi, personele gelen teklifler, süzgeçli gözlem, borcun ödeme planı ve mali ceza.
 * Eski kayıtta herkesin etkisi, borcun ödemesi ve puan durumu bıraktığı gibi kalır. Örnek dosyalar değiştirilmez.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame, hashGame, serializeGame, stateProblems, type GameState } from '../../src/engine';
import { longDebtDue } from '../../src/engine/finance/longDebt';
import { restructureDebt } from '../../src/engine/finance/restructure';
import { MIGRATIONS, MIN_SUPPORTED_VERSION } from '../../src/engine/save/save';
import { runQuery } from '../../src/engine/sim/queries';

type Raw = Record<string, unknown>;
const sample = (version: number) => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', `v${version}.json`), 'utf8'));
const mine = (game: GameState) => game.clubs[game.user.clubId]!;

describe('v23 → v24 (personel, gözlem, borç planı, mali ceza)', () => {
  it('göç yalnız yeni alanları ekler, girdiyi değiştirmez', () => {
    const envelope = sample(23);
    expect(envelope.schemaVersion).toBe(23);
    const before = JSON.stringify(envelope.chunks);
    const out = MIGRATIONS[23 - MIN_SUPPORTED_VERSION]!(envelope.chunks);
    expect(JSON.stringify(envelope.chunks)).toBe(before);
    const old = envelope.chunks as unknown as { clubs: Raw[]; sim: Raw; scouting: Raw };
    const now = out as unknown as { clubs: Raw[]; sim: Raw; scouting: Raw };
    const season = old.sim.season as number;
    const person = (was: Raw, is: Raw, hired: boolean) => {
      const { attrs, until, leaving, since, ...rest } = is;
      expect(since).toBe(0);
      expect(rest).toEqual(was);
      const list = attrs as number[];
      expect(list).toHaveLength(3);
      expect(list.every((v) => Number.isInteger(v) && v >= 1 && v <= 20)).toBe(true);
      expect(list.reduce((a, b) => a + b, 0)).toBe(3 * (was.skill as number));
      if (hired) expect(until as number).toBeGreaterThan(season);
      else expect(until).toBe(0);
      expect(leaving).toBe(false);
    };
    let people = 0;
    now.clubs.forEach((club, i) => {
      const was = old.clubs[i]!;
      expect(club.fin).toEqual({ ...(was.fin as Raw), longPlan: 0, planSeason: 0, breach: (was.fin as Raw).warned === true ? 1 : 0, ban: 0, points: 0 });
      (club.staff as Raw[]).forEach((s, k) => person((was.staff as Raw[])[k]!, s, true));
      people += (club.staff as Raw[]).length;
      expect({ ...club, staff: null, fin: null }).toEqual({ ...was, staff: null, fin: null });
    });
    expect(people).toBeGreaterThan(0);
    (now.sim.staffPool as Raw[]).forEach((s, k) => person((old.sim.staffPool as Raw[])[k]!, s, false));
    expect(now.sim.staffBids).toEqual([]);
    for (const key of ['missions', 'reports'] as const) {
      expect((old.scouting[key] as Raw[]).length).toBeGreaterThan(0);
      expect(now.scouting[key]).toEqual((old.scouting[key] as Raw[]).map((r) => ({ ...r, filter: null })));
    }
    for (const key of Object.keys(envelope.chunks)) {
      if (key !== 'clubs' && key !== 'sim' && key !== 'scouting') expect((out as unknown as Raw)[key]).toBe((envelope.chunks as unknown as Raw)[key]);
    }
  });

  it('v23 kaydı açılır: ceza kutusu boş, puan durumu aynı; borç yapılandırması eski kariyerde de yapılabilir', () => {
    const game = deserializeGame(sample(23));
    expect(stateProblems(game)).toEqual([]);
    expect(runQuery(game, 'finance').penalty).toMatchObject({ breach: 0, ban: 0, points: 0 });
    const club = mine(game);
    club.fin.longDebt = 5_000_000;
    club.fin.balance = 5_000_000;
    club.fin.stress = 0;
    const due = longDebtDue(club.fin.longDebt, 50_000_000, club.fin.longPlan);
    expect(due).toEqual(longDebtDue(club.fin.longDebt, 50_000_000));
    restructureDebt(game, 1);
    expect(club.fin.longPlan).toBe(1);
    expect(stateProblems(game)).toEqual([]);
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
    expect(mine(again).fin).toEqual(club.fin);
  });

  it('geçen sezon maaş kuralını aşan kulüp birinci basamaktan sürer: uyarısı görünür, bir aşım daha yasak getirir', () => {
    const envelope = sample(23);
    const user = ((envelope.chunks.sim as Raw).user as { clubId: number }).clubId;
    ((envelope.chunks.clubs as Raw[])[user]!.fin as Raw).warned = true;
    const out = MIGRATIONS[23 - MIN_SUPPORTED_VERSION]!(envelope.chunks) as unknown as { clubs: Raw[] };
    expect(out.clubs.map((c) => (c.fin as Raw).breach)).toEqual((envelope.chunks.clubs as Raw[]).map((c) => ((c.fin as Raw).warned === true ? 1 : 0)));
    expect((out.clubs[user]!.fin as Raw).breach).toBe(1);
  });

  it('v24 örneği yeni alanları taşır: süzgeçli görev, plan, aşım, ayrılacak personel ve gelen teklif', () => {
    const game = deserializeGame(sample(24));
    expect(stateProblems(game)).toEqual([]);
    expect(game.scouting.missions.some((m) => m.filter !== null)).toBe(true);
    expect(game.scouting.reports.some((r) => r.filter !== null)).toBe(true);
    expect(game.clubs[2]!.fin).toMatchObject({ longPlan: 1, planSeason: game.season, breach: 1 });
    expect(mine(game).staff.some((s) => s.leaving)).toBe(true);
    expect(game.staffBids.length).toBeGreaterThan(0);
  });
});
