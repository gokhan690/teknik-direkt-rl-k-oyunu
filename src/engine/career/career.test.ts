import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { deriveRng } from '../core/rng';
import { stateProblems } from '../model/integrity';
import { advance } from '../sim/advance';
import { runQuery } from '../sim/queries';
import { setUserSecond } from '../sim/userMatch';
import { newGame, play, playUntilSeason } from '../testkit';
import { canTakeJob, openJobs, takeJob } from './jobs';
import { boardMonth, dismiss, ensureManagers, fillVacancies, isVacant, managerOf, setTargets } from './managers';

const B = BALANCE.board;

describe('YZ menajerler', () => {
  it('oyun başında kullanıcı dışındaki her kulübün menajeri ve boşta bir havuz vardır', () => {
    const state = newGame('menajer', 3);
    for (const club of state.clubs) {
      const manager = managerOf(state, club);
      if (club.id === 3) expect(manager).toBeUndefined();
      else {
        expect(manager?.clubId).toBe(club.id);
        expect(club.tactic.formation).toBe(manager!.formation);
        expect(club.tactic.mentality).toBe(manager!.mentality);
      }
    }
    expect(state.managers.filter((m) => m.clubId === null).length).toBeGreaterThanOrEqual(4);
    expect(new Set(state.managers.map((m) => m.id)).size).toBe(state.managers.length);
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('beklenti ligdeki itibar sırasıdır; son üç sıranın kulüplerinden de bölgenin üstü beklenir', () => {
    const state = newGame('beklenti', 0);
    for (const comp of state.comps) {
      const targets = comp.clubs.map((id) => state.clubs[id]!.board.target).sort((a, b) => a - b);
      expect(targets).toEqual(comp.clubs.map((_, i) => Math.min(i + 1, comp.clubs.length - 3)));
      const best = comp.clubs.reduce((a, b) => (state.clubs[b]!.rep > state.clubs[a]!.rep ? b : a));
      expect(state.clubs[best]!.board.target).toBe(1);
    }
  });

  it('ensureManagers var olan menajerlere dokunmaz (tekrar çağrılabilir)', () => {
    const state = newGame('tekrar', 0);
    const before = JSON.stringify(state.managers);
    ensureManagers(state, deriveRng('x', 'managers', 1));
    setTargets(state);
    expect(JSON.stringify(state.managers)).toBe(before);
  });

  it('güveni düşen YZ menajer kovulur, koltuk süre dolunca dolar', () => {
    const state = newGame('kovulma', 0);
    play(state, 150);
    const club = state.clubs[5]!;
    const old = club.manager;
    club.board.confidence = 5;
    club.board.target = 1;
    state.comps[club.comp]!.table.sort((a, b) => (a.club === club.id ? 1 : b.club === club.id ? -1 : 0));
    managerOf(state, club)!.since = state.today - B.grace;
    boardMonth(state);
    expect(club.manager).toBeNull();
    expect(isVacant(state, club)).toBe(true);
    expect(state.jobs.some((j) => j.club === club.id)).toBe(true);
    expect(state.managers.find((m) => m.id === old)!.clubId).toBeNull();
    expect(fillVacancies(state)).toBe(0);
    state.jobs.find((j) => j.club === club.id)!.day = state.today - B.vacancyDays;
    expect(fillVacancies(state)).toBe(1);
    expect(club.manager).not.toBeNull();
    expect(state.jobs.some((j) => j.club === club.id)).toBe(false);
    expect(club.tactic.formation).toBe(managerOf(state, club)!.formation);
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('üç sezonda menajerler değişir, durum tutarlı kalır', () => {
    const state = newGame('uzun', 0);
    const first = new Map(state.clubs.map((c) => [c.id, c.manager]));
    playUntilSeason(state, state.season + 3);
    const changed = state.clubs.filter((c) => c.id !== state.user.clubId && c.manager !== first.get(c.id)).length;
    expect(changed).toBeGreaterThan(2);
    expect(changed).toBeLessThan(state.clubs.length);
    expect(state.jobs.length).toBeLessThan(8);
    expect(stateProblems(state, 5)).toEqual([]);
  }, 120_000);
});

describe('yönetim ve iş piyasası', () => {
  it('güven uyarı eşiğinin altına inince bir kez uyarılır', () => {
    const state = newGame('uyari', 0);
    play(state, 120);
    const club = state.clubs[0]!;
    club.board.confidence = B.warnAt - 4;
    club.board.warned = false;
    club.board.target = state.comps[club.comp]!.table.findIndex((r) => r.club === 0) + 1;
    const count = () => state.inbox.filter((i) => i.key === 'inbox.boardWarning').length;
    expect(boardMonth(state)).toBe(true);
    expect(count()).toBe(1);
    club.board.confidence = B.warnAt - 4;
    expect(boardMonth(state)).toBe(false);
    expect(count()).toBe(1);
  });

  it('kovulan kullanıcı kulüp seçmeden ilerleyemez; seçince yeni kulübü yönetir', () => {
    const state = newGame('kovuldum', 0);
    play(state, 200);
    const club = state.clubs[0]!;
    const table = state.comps[club.comp]!.table;
    table.sort((a, b) => (a.club === 0 ? 1 : b.club === 0 ? -1 : 0));
    club.board.target = 1;
    club.board.confidence = 3;
    expect(boardMonth(state)).toBe(true);
    expect(state.user.fired).toBe(true);
    expect(state.user.offers.length).toBe(B.firedOffers);
    expect(state.inbox.some((i) => i.key === 'inbox.fired')).toBe(true);

    const today = state.today;
    expect(advance(state, { maxDays: 5 })).toMatchObject({ daysAdvanced: 0, stop: 'fired' });
    expect(state.today).toBe(today);
    expect(runQuery(state, 'shell').pending).toBe('fired');
    const career = runQuery(state, 'career');
    expect(career.fired).toBe(true);
    expect(career.jobs.map((j) => j.club.id).sort()).toEqual([...state.user.offers].sort());
    expect(career.jobs.every((j) => j.open)).toBe(true);
    expect(() => takeJob(state, 0)).toThrow();

    const next = state.user.offers[0]!;
    const former = state.clubs[next]!.manager;
    takeJob(state, next);
    expect(state.user).toMatchObject({ clubId: next, fired: false, offers: [], since: state.today });
    expect(state.pending).toBeNull();
    expect(state.clubs[next]!.manager).toBeNull();
    expect(state.managers.find((m) => m.id === former)!.clubId).toBeNull();
    expect(isVacant(state, club)).toBe(true);
    expect(state.players.filter((p) => p.clubId === next).every((p) => p.known === 100)).toBe(true);
    expect(runQuery(state, 'shell').club.id).toBe(next);
    expect(stateProblems(state, 5)).toEqual([]);
    play(state, 60);
    expect(club.manager).not.toBeNull();
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('boş koltuğa yalnızca itibarı yeten menajer geçebilir', () => {
    const state = newGame('ilan', 20);
    const big = [...state.clubs].sort((a, b) => b.rep - a.rep)[0]!;
    const small = [...state.clubs].filter((c) => c.id !== 20).sort((a, b) => a.rep - b.rep)[0]!;
    expect(canTakeJob(state, small)).toBe(false);
    dismiss(state, big);
    dismiss(state, small);
    expect(openJobs(state).map((c) => c.id)).toEqual([big.id, small.id]);
    state.user.rep = Math.round(big.rep * 0.5);
    expect(canTakeJob(state, big)).toBe(false);
    expect(() => takeJob(state, big.id)).toThrow();
    state.user.rep = small.rep;
    expect(canTakeJob(state, small)).toBe(true);
    setUserSecond(state, state.clubs[20]!.tactic.formation === 0 ? 1 : 0);
    expect(state.clubs[20]!.tactic.defShape).not.toBeNull();
    takeJob(state, small.id);
    expect(state.user.clubId).toBe(small.id);
    // Kullanıcının ikinci dizilişi onunla gider.
    expect(state.clubs[20]!.tactic.defShape).toBeNull();
    expect(state.jobs.map((j) => j.club).sort((a, b) => a - b)).toEqual([20, big.id].sort((a, b) => a - b));
    expect(state.inbox.some((i) => i.key === 'inbox.newJob')).toBe(true);
    expect(stateProblems(state, 5)).toEqual([]);
  });

  it('kulüp görünümü menajeri gösterir', () => {
    const state = newGame('gorunum', 0);
    expect(runQuery(state, 'club', {}).manager).toBeNull();
    const view = runQuery(state, 'club', { id: 4 });
    const manager = managerOf(state, state.clubs[4]!)!;
    expect(view.manager?.name).toBe(`${manager.first} ${manager.last}`);
    expect(runQuery(state, 'career').board.target).toBe(state.clubs[0]!.board.target);
  });

  it('kulüp az önce yolladığı hocayı aynı koltuğa geri getirmez', () => {
    const state = newGame('geri-donmez', 0);
    play(state, 40);
    const club = state.clubs[5]!;
    const old = managerOf(state, club)!;
    // Eski hoca itibarıyla en uygun aday olsun.
    old.rep = Math.round(club.rep * 0.95);
    dismiss(state, club);
    state.today += B.vacancyDays;
    expect(fillVacancies(state)).toBe(1);
    expect(club.manager).not.toBeNull();
    expect(club.manager).not.toBe(old.id);
  });
});
