import { describe, expect, it } from 'vitest';
import { fromYmd } from '../core/gameDate';
import type { GameState, Player } from '../model/state';
import { clubKey, playerKey } from '../datapack/localCalibration';
import { createGame, START_YEAR } from '../sim/newGame';
import { newGame } from '../testkit';
import { playerDataView } from './data';

const since = (state: GameState, p: Player): string | null | undefined => playerDataView(p, state)?.bio?.since;

describe('oyuncu biyografisi: kulübe katılış', () => {
  const state = newGame('katilis', 0);
  const dated = state.players.find((p) => p.clubId !== null && p.loan === null && (since(state, p) ?? '').length === 10)!;

  it('kariyerde kulüp değiştirmemiş oyuncuda paketteki gün, kariyerin başlangıcından sonraya düşmez', () => {
    expect(dated).toBeDefined();
    const start = state.meta.startDay;
    for (const p of state.players) {
      const day = since(state, p);
      if (day?.length !== 10) continue;
      const [y, m, d] = day.split('-').map(Number) as [number, number, number];
      expect(fromYmd(y, m, d), `${p.first} ${p.last}`).toBeLessThanOrEqual(start);
    }
  });

  it('kariyerde kulüp değiştirince oyundaki gün yazılır; kiralık ve kulüpsüz oyuncuda satır yoktur', () => {
    const p = JSON.parse(JSON.stringify(dated)) as Player;
    p.joined = fromYmd(2027, 1, 15);
    expect(since(state, p)).toBe('2027-01-15');
    p.loan = { from: 1, owner: null, until: p.joined + 100, share: 50, option: 0 };
    expect(since(state, p)).toBeNull();
    p.loan = null;
    p.clubId = null;
    expect(since(state, p)).toBeNull();
  });
});

describe('oyuncu biyografisi: güncel kadronun taşıdığı oyuncu', () => {
  it('yeni kulübünde eski kulübüne katıldığı gün yazılmaz; kulübünde kalanda yazılır', () => {
    const base = newGame('katilis-kadro', 0);
    const mover = base.players.find((p) => p.clubId === 3 && p.loan === null && (since(base, p) ?? '') !== '')!;
    const stayer = base.players.find((p) => p.clubId === 3 && p.id !== mover.id && p.loan === null && (since(base, p) ?? '') !== '')!;
    const target = base.clubs[5]!;
    const row = (key: string, club: number) => [playerKey(key), { kulup: clubKey(base.nations[base.clubs[club]!.nation]!.code, base.clubs[club]!.name) }];
    const state = createGame({
      seed: 'katilis-kadro', managerName: 'Test Menajer', clubId: 0,
      calibration: {
        surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: START_YEAR, kip: 'guncel-2026-27', oyuncular: {},
        kadro: Object.fromEntries([row(mover.data!.key, 5), row(stayer.data!.key, 3)].sort((a, b) => ((a[0] as string) < (b[0] as string) ? -1 : 1))),
      },
    });
    const find = (key: string): Player => state.players.find((p) => p.data?.key === key)!;
    expect(find(mover.data!.key).clubId).toBe(target.id);
    expect(since(state, find(mover.data!.key))).toBeNull();
    expect(since(state, find(stayer.data!.key))).toBe(since(base, stayer));
  });
});
