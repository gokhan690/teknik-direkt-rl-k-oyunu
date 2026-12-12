/**
 * Oyun planları ve varyantlar: v16 kaydı güncel şemaya taşınır. Depodaki v16 örneği değiştirilmez; okunur ve
 * göçten geçirilir. Eski taktik hiçbir hazır plana zorlanmaz: "Özel" (plan -1) olur ve sahada eskisi gibi oynar.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { decodeSaveFile, deserializeGame, hashGame, runQuery, serializeGame, stateProblems } from '../../src/engine';
import { MIGRATIONS, MIN_SUPPORTED_VERSION, SCHEMA_VERSION } from '../../src/engine/save/save';
import { MT_COUNT } from '../../src/engine/match/types';
import { PLAN, planStatus } from '../../src/engine/tactics/plans';
import { tacticProblems } from '../../src/engine/tactics/tactic';

type Raw = Record<string, unknown>;
const v16 = () => decodeSaveFile(readFileSync(path.resolve(__dirname, 'saves', 'v16.json'), 'utf8'));
const v16to17 = MIGRATIONS[16 - MIN_SUPPORTED_VERSION]!;

const NEW_TACTIC = ['variant', 'plan', 'mirror', 'risk', 'outlet'];

describe('v16 → v17 (oyun planları, varyantlar, hareket talimatları)', () => {
  it('eski kayıtta plan alanları yoktur; göç hepsini etkisiz değerle doldurur, eski taktik "Özel" olur', () => {
    const envelope = v16();
    expect(envelope.schemaVersion).toBe(16);
    expect(SCHEMA_VERSION).toBeGreaterThanOrEqual(17);
    const chunks = envelope.chunks as unknown as Raw;
    const before = chunks.clubs as Raw[];
    for (const c of before) {
      const t = c.tactic as Raw;
      for (const key of NEW_TACTIC) expect(t[key]).toBeUndefined();
      for (const slot of t.slots as Raw[]) expect(slot.mv).toBeUndefined();
    }
    const out = v16to17(envelope.chunks as never) as unknown as Raw;
    const after = out.clubs as Raw[];
    expect(after).toHaveLength(before.length);
    after.forEach((c, i) => {
      const t = c.tactic as Raw;
      const old = before[i]!.tactic as Raw;
      expect(t).toMatchObject({ variant: 0, plan: -1, mirror: 0, risk: 2, outlet: 0 });
      // Diziliş numarası, takım ayarları, kaptan, duran top oyuncuları ve yedekler aynen kalır.
      for (const key of Object.keys(old)) if (key !== 'slots') expect(t[key]).toEqual(old[key]);
      (t.slots as Raw[]).forEach((slot, s) => {
        const was = (old.slots as Raw[])[s]!;
        expect(slot).toMatchObject({ mv: [1, 1, 1, 1], lock: 0 });
        for (const key of Object.keys(was)) expect(slot[key]).toEqual(was[key]);
      });
    });
    const user = (out.sim as Raw).user as Raw;
    expect(user.undo).toEqual([]);
    expect(user.oneOff).toBeNull();
    for (const preset of user.presets as (Raw | null)[]) if (preset) expect(preset).toMatchObject({ variant: 0, plan: -1 });
    // Göç saftır: girdi değişmez.
    for (const c of before) expect((c.tactic as Raw).plan).toBeUndefined();
  });

  it('süren maç ve son maç raporu: plan ölçümleri sıfırdan başlar, yardımcının dokunamayacağı taraf kullanıcıdır', () => {
    const envelope = v16();
    const chunks = envelope.chunks as unknown as Raw;
    const clubs = chunks.clubs as Raw[];
    const user = ((chunks.sim as Raw).user as Raw).clubId as number;
    const rival = clubs.findIndex((_, i) => i !== user);
    // Eski şekliyle süren bir maç: yalnızca göçün dokunduğu alanlar.
    const live = {
      clubs: [rival, user],
      teams: [{ tactic: clubs[rival]!.tactic, xi: [] }, { tactic: clubs[user]!.tactic, xi: [] }],
    };
    const lastMatch = { score: [1, 0] };
    const out = v16to17({ ...envelope.chunks, live, lastMatch } as never) as unknown as Raw;
    const moved = out.live as Raw;
    expect(moved.hands).toBe(1);
    for (const team of moved.teams as Raw[]) {
      const t = team.tactic as Raw;
      expect(t.plan).toBe(-1);
      expect(team.metric).toHaveLength(MT_COUNT);
      expect((team.metric as number[]).every((n) => n === 0)).toBe(true);
      expect(team).toMatchObject({ changes: [], cover: 0, broken: 0, win: -1, winAt: 0, hold: [0, 0, 0, 0] });
      const base = team.base as number[];
      expect(base).toHaveLength(16);
      // Başlangıç kaydı: plan yok (-1), takım ayarları ve diziliş eski taktiğinki, pas riski ve kontra hedefi etkisiz.
      expect(base[0]).toBe(-1);
      expect(base[1]).toBe(t.mentality);
      expect(base.slice(12)).toEqual([2, 0, t.formation, 0]);
    }
    expect((out.lastMatch as Raw).plans).toEqual([]);
    // Süren maç yoksa alan boş kalır.
    expect((v16to17(envelope.chunks as never) as unknown as Raw).live).toEqual(chunks.live);
  });

  it('taşınan kayıt geçerlidir: kullanıcının taktiği aynı, durumu "Özel", ekranda plan paneli gelir', () => {
    const envelope = v16();
    const raw = envelope.chunks as unknown as Raw;
    const user = ((raw.sim as Raw).user as Raw).clubId as number;
    const old = (raw.clubs as Raw[])[user]!.tactic as Raw;
    const game = deserializeGame(v16());
    expect(stateProblems(game)).toEqual([]);
    const tactic = game.clubs[game.user.clubId]!.tactic;
    expect(tactic.formation).toBe(old.formation);
    expect(tactic.slots.map((s) => [s.pos, s.role, s.duty, s.player])).toEqual((old.slots as Raw[]).map((s) => [s.pos, s.role, s.duty, s.player]));
    expect(tacticProblems(tactic)).toEqual([]);
    expect(planStatus(tactic)).toEqual({ plan: PLAN.custom, custom: true });
    const view = runQuery(game, 'tactic', {});
    expect(view.plan.plan).toBe(-1);
    expect(view.plan.custom).toBe(true);
    expect(view.plan.canUndo).toBe(false);
    expect(view.plan.oneOff).toBeNull();
    // Kaydet → yükle aynı durumu verir.
    const again = deserializeGame(serializeGame(game));
    expect(hashGame(again)).toBe(hashGame(game));
  });
});
