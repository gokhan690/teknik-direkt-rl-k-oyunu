import { describe, expect, it } from 'vitest';
import { fromYmd, weekdayOf } from '../core/gameDate';
import { EngineError } from '../model/errors';
import { advance, DIGEST_TIP_COUNT, MAX_ADVANCE_DAYS } from './advance';
import { addInboxItem, INBOX_LIMIT, markInboxRead, unreadCount } from './inbox';
import { createGame } from './newGame';
import { hashGame, runQuery } from './queries';
import { compareEvents, popDueEvent, scheduleEvent } from './queue';

const opts = { seed: 'altin', managerName: 'Deneme' };

describe('createGame', () => {
  it('1 Temmuz 2026 Çarşamba günü, hoş geldin mesajıyla başlar', () => {
    const g = createGame(opts);
    expect(g.today).toBe(fromYmd(2026, 7, 1));
    expect(g.inbox).toHaveLength(1);
    expect(g.inbox[0]).toMatchObject({ key: 'inbox.welcome', params: { manager: 'Deneme' }, read: false });
    expect(g.queue).toHaveLength(1);
    expect(weekdayOf(g.queue[0]!.day)).toBe(0);
  });

  it('boşlukları kırpar, geçersiz seçenekleri reddeder', () => {
    expect(createGame({ seed: '  a  ', managerName: ' B ' }).meta).toMatchObject({ seed: 'a', managerName: 'B' });
    expect(() => createGame({ seed: '   ', managerName: 'x' })).toThrow(EngineError);
    expect(() => createGame({ seed: 'x', managerName: '' })).toThrow(EngineError);
    expect(() => createGame({ seed: 'x'.repeat(33), managerName: 'x' })).toThrow(EngineError);
    try {
      createGame({ seed: 'x', managerName: 'y'.repeat(25) });
      expect.unreachable();
    } catch (e) {
      expect(e).toMatchObject({ code: 'game.invalidOptions', params: { field: 'managerName' } });
    }
  });
});

describe('olay kuyruğu', () => {
  it('gün → öncelik → ekleme sırasına göre çıkarır ve günü gelmeyeni vermez', () => {
    const g = createGame(opts);
    g.queue.length = 0;
    scheduleEvent(g, 20, 'weeklyDigest', 5);
    scheduleEvent(g, 10, 'weeklyDigest', 9);
    scheduleEvent(g, 10, 'weeklyDigest', 1);
    scheduleEvent(g, 10, 'weeklyDigest', 1);
    expect(popDueEvent(g, 9)).toBeUndefined();
    const first = popDueEvent(g, 10)!;
    const second = popDueEvent(g, 10)!;
    const third = popDueEvent(g, 10)!;
    expect([first.priority, second.priority, third.priority]).toEqual([1, 1, 9]);
    expect(first.seq).toBeLessThan(second.seq);
    expect(popDueEvent(g, 10)).toBeUndefined();
    expect(popDueEvent(g, 25)!.day).toBe(20);
    expect(compareEvents(first, second)).toBeLessThan(0);
  });
});

describe('advance', () => {
  it('varsayılan olarak bir gün ilerler', () => {
    const g = createGame(opts);
    const r = advance(g);
    expect(r).toEqual({ daysAdvanced: 1, stop: 'maxDays', newInboxItems: 0 });
    expect(g.today).toBe(fromYmd(2026, 7, 2));
  });

  it('haftalık özet Pazartesi gelir, ilerlemeyi durdurur ve kendini yeniden zamanlar', () => {
    const g = createGame(opts);
    const r = advance(g, { maxDays: 30 });
    expect(r).toEqual({ daysAdvanced: 5, stop: 'inbox', newInboxItems: 1 });
    expect(g.today).toBe(fromYmd(2026, 7, 6));
    const item = g.inbox.at(-1)!;
    expect(item.key).toBe('inbox.weeklyDigest');
    expect(item.params.week).toBe(1);
    expect(item.params.tip).toBeGreaterThanOrEqual(0);
    expect(item.params.tip).toBeLessThan(DIGEST_TIP_COUNT);
    expect(g.queue).toHaveLength(1);
    expect(g.queue[0]!.day).toBe(g.today + 7);
    expect(advance(g, { maxDays: 30 })).toMatchObject({ daysAdvanced: 7, stop: 'inbox' });
  });

  it('maxDays sınırlanır', () => {
    const g = createGame(opts);
    expect(advance(g, { maxDays: 0 }).daysAdvanced).toBe(1);
    expect(advance(g, { maxDays: 2.9 }).daysAdvanced).toBe(2);
    expect(MAX_ADVANCE_DAYS).toBe(366);
  });
});

describe('determinizm', () => {
  const play = (seed: string, steps: number[]) => {
    const g = createGame({ seed, managerName: 'Deneme' });
    for (const s of steps) advance(g, { maxDays: s });
    return g;
  };

  it('aynı tohum + aynı komutlar aynı özeti verir', () => {
    const steps = [1, 1, 7, 3, 30, 2, 2, 9];
    expect(hashGame(play('tohum', steps))).toBe(hashGame(play('tohum', steps)));
  });

  it('farklı tohum farklı sonuç verir', () => {
    const steps = Array.from({ length: 40 }, () => 7);
    expect(hashGame(play('tohum-a', steps))).not.toBe(hashGame(play('tohum-b', steps)));
  });

  it('ilerleme adımlarının bölünme şekli sonucu değiştirmez', () => {
    const a = createGame(opts);
    for (let i = 0; i < 70; i++) advance(a);
    const b = createGame(opts);
    while (b.today < a.today) advance(b, { maxDays: a.today - b.today });
    expect(hashGame(b)).toBe(hashGame(a));
  });

  it('dondurulmuş altın özet: motor davranışı fark edilmeden değişmesin', () => {
    const g = createGame(opts);
    advance(g, { maxDays: 100 });
    for (let i = 0; i < 30; i++) advance(g, { maxDays: 7 });
    expect(g.today).toBe(9893);
    expect(g.inbox.slice(-2).map((i) => i.params)).toEqual([{ week: 30, tip: 0 }, { week: 31, tip: 1 }]);
    expect(hashGame(g)).toBe('6459bc9c4ba2a314249cc50401a3812f');
  });
});

describe('gelen kutusu', () => {
  it('okundu işaretleme ve sayım', () => {
    const g = createGame(opts);
    advance(g, { maxDays: 30 });
    expect(unreadCount(g)).toBe(2);
    expect(markInboxRead(g, g.inbox[0]!.id)).toBe(1);
    expect(markInboxRead(g, g.inbox[0]!.id)).toBe(0);
    expect(unreadCount(g)).toBe(1);
    expect(markInboxRead(g, 'all')).toBe(1);
    expect(unreadCount(g)).toBe(0);
  });

  it('sınırı aşınca en eski kayıtları atar', () => {
    const g = createGame(opts);
    for (let i = 0; i < INBOX_LIMIT + 25; i++) addInboxItem(g, 'inbox.test', { i });
    expect(g.inbox).toHaveLength(INBOX_LIMIT);
    expect(g.inbox.at(-1)!.params.i).toBe(INBOX_LIMIT + 24);
    expect(new Set(g.inbox.map((x) => x.id)).size).toBe(INBOX_LIMIT);
  });
});

describe('sorgular', () => {
  it('kabuk görünümü', () => {
    const g = createGame(opts);
    advance(g, { maxDays: 3 });
    expect(runQuery(g, 'shell')).toEqual({
      managerName: 'Deneme',
      seed: 'altin',
      date: { year: 2026, month: 7, day: 4, dayNumber: g.today, weekday: 5 },
      daysPlayed: 3,
      unread: 1,
    });
  });

  it('gelen kutusu yeniden eskiye sıralıdır ve durumdan bağımsız kopyadır', () => {
    const g = createGame(opts);
    advance(g, { maxDays: 30 });
    const view = runQuery(g, 'inbox');
    expect(view.map((v) => v.key)).toEqual(['inbox.weeklyDigest', 'inbox.welcome']);
    view[0]!.params.week = 99;
    expect(g.inbox.at(-1)!.params.week).toBe(1);
  });

  it('tanılama görünümü özet ve sürümleri verir, sorgu durumu değiştirmez', () => {
    const g = createGame(opts);
    const before = hashGame(g);
    const debug = runQuery(g, 'debug');
    runQuery(g, 'shell');
    runQuery(g, 'inbox');
    expect(debug.stateHash).toBe(before);
    expect(hashGame(g)).toBe(before);
    expect(debug.queuedEvents).toBe(1);
    expect(debug.schemaVersion).toBeGreaterThanOrEqual(1);
  });
});
