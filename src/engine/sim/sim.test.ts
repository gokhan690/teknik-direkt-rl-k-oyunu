import { describe, expect, it } from 'vitest';
import { fromYmd, weekdayOf } from '../core/gameDate';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { deserializeGame, serializeGame } from '../save/save';
import { newGame, play, playToFirstMatch } from '../testkit';
import { cloneTactic } from '../tactics/tactic';
import { squadOf } from '../world/lookup';
import { advance, MAX_ADVANCE_DAYS } from './advance';
import { addInboxItem, INBOX_LIMIT, markInboxRead, unreadCount } from './inbox';
import { applyMatchResult, fixturesOn, prepareLineup, setupMatch, simulateFixture } from './matchday';
import { createGame, MAX_NAME_LENGTH, MAX_SEED_LENGTH, previewClubs } from './newGame';
import { FORMATIONS } from '../tactics/formations';
import { hashGame, runQuery } from './queries';
import { popDueEvent, PRIORITY, scheduleEvent } from './queue';
import {
  acknowledgeSeasonEnd, autoPickUserLineup, finishUserMatch, loadPreset, savePreset, setUserFormation, setUserTactic, startUserMatch, stepUserMatch, userMatchTactic, userSubstitute,
} from './userMatch';

const codeOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof EngineError) return `${e.code}:${String(e.params.field ?? e.params.reason ?? '')}`;
    throw e;
  }
  return '';
};

describe('yeni oyun', () => {
  it('1 Temmuz 2026 çarşamba günü, seçilen kulüple başlar', () => {
    const g = newGame('baslangic', 7);
    expect(g.today).toBe(fromYmd(2026, 7, 1));
    expect(weekdayOf(g.today)).toBe(2);
    expect(g.season).toBe(2026);
    expect(g.user.clubId).toBe(7);
    expect(g.transfers.window).toBe(1);
    expect(g.inbox).toHaveLength(1);
    expect(g.inbox[0]).toMatchObject({ key: 'inbox.welcome', read: false });
    expect(g.inbox[0]!.params.club).toBe(g.clubs[7]!.name);
    expect(stateProblems(g)).toEqual([]);
  });

  it('geçersiz seçenekleri reddeder', () => {
    expect(codeOf(() => createGame({ seed: ' ', managerName: 'A', clubId: 0 }))).toBe('game.invalidOptions:seed');
    expect(codeOf(() => createGame({ seed: 'x'.repeat(MAX_SEED_LENGTH + 1), managerName: 'A', clubId: 0 }))).toBe('game.invalidOptions:seed');
    expect(codeOf(() => createGame({ seed: 's', managerName: '', clubId: 0 }))).toBe('game.invalidOptions:managerName');
    expect(codeOf(() => createGame({ seed: 's', managerName: 'x'.repeat(MAX_NAME_LENGTH + 1), clubId: 0 }))).toBe('game.invalidOptions:managerName');
    expect(codeOf(() => createGame({ seed: 's', managerName: 'A', clubId: 9999 }))).toBe('game.invalidOptions:clubId');
    expect(codeOf(() => createGame({ seed: 's', managerName: 'A', clubId: 0, pack: { format: 'x' } }))).toBe('pack.invalid:');
  });

  it('kulüp önizlemesi oluşan oyunla aynı kulüpleri verir', () => {
    const choices = previewClubs('onizleme');
    const g = newGame('onizleme', 3);
    expect(choices.filter((c) => !c.outside)).toHaveLength(222);
    expect(new Set(choices.filter((c) => !c.outside).map((c) => c.nationCode))).toEqual(new Set(['TUR', 'ENG', 'GER', 'ESP', 'ITA', 'FRA']));
    // Avrupa dışı ligler (şema v26) işaretlidir: 18 + 20 + 30 kulüp.
    expect(choices.filter((c) => c.outside)).toHaveLength(68);
    expect(new Set(choices.filter((c) => c.outside).map((c) => c.nationCode))).toEqual(new Set(['KSA', 'BRA', 'USA']));
    // Varsayılan oyun yalnızca kulübün ülkesini yükler; o ülkenin kulüpleri önizlemeyle aynıdır.
    expect(choices.filter((c) => c.nation === 0).map((c) => c.name)).toEqual(g.clubs.map((c) => c.name));
    expect(choices[3]).toMatchObject({ id: 3, comp: g.clubs[3]!.comp, rep: g.clubs[3]!.rep });
  });

  it('çok ülkeli oyun: kulüp kimliği önizlemedeki kulübe denk gelir; ülke seçimi doğrulanır', () => {
    const choices = previewClubs('ulkeler');
    const pick = choices.find((c) => c.nationCode === 'ESP' && c.tier === 2)!;
    const solo = createGame({ seed: 'ulkeler', managerName: 'A', clubId: pick.id });
    expect(solo.clubs).toHaveLength(38); // 20 + 18
    expect(solo.clubs[solo.user.clubId]!.name).toBe(pick.name);
    expect(solo.world.active).toEqual([pick.nation]);
    const wide = createGame({ seed: 'ulkeler', managerName: 'A', clubId: pick.id, nations: [5, 0, pick.nation], active: [pick.nation, 0] });
    expect(wide.clubs).toHaveLength(110);
    expect(wide.clubs[wide.user.clubId]!.name).toBe(pick.name);
    expect(wide.world.active).toEqual([0, pick.nation]);
    expect(wide.comps.map((c) => c.nation)).toEqual([0, 0, pick.nation, pick.nation, 5, 5]);
    // Bir ülkenin kulüpleri, başka hangi ülkelerin yüklendiğinden bağımsızdır.
    const names = (g: typeof solo, nation: number) => g.clubs.filter((c) => c.nation === nation).map((c) => `${c.name}:${c.rep}`);
    expect(names(wide, pick.nation)).toEqual(names(solo, pick.nation));
    expect(stateProblems(wide)).toEqual([]);
    expect(codeOf(() => createGame({ seed: 's', managerName: 'A', clubId: pick.id, nations: [0] }))).toBe('game.invalidOptions:nations');
    expect(codeOf(() => createGame({ seed: 's', managerName: 'A', clubId: pick.id, nations: [pick.nation, 99] }))).toBe('game.invalidOptions:nations');
    expect(codeOf(() => createGame({ seed: 's', managerName: 'A', clubId: pick.id, active: [0, pick.nation] }))).toBe('game.invalidOptions:active');
  });

  it('aynı tohum aynı durumu üretir (dondurulmuş özet)', () => {
    const a = newGame('altin', 0);
    const b = newGame('altin', 0);
    expect(hashGame(a)).toBe(hashGame(b));
    expect(hashGame(newGame('altin', 1))).not.toBe(hashGame(a));
    // Dondurulmuş altın değer: dünya üretimi değişirse kırılır (bilerek).
    expect(hashGame(a)).toMatchInlineSnapshot(`"c4e62378ff35151c83c15c241d863854"`);
  });
});

describe('gün ilerletme', () => {
  it('kullanıcının maç gününde durur ve maç bitene kadar ilerlemez', () => {
    const g = newGame('ilerleme', 2);
    const first = g.fixtures.find((f) => f.home === 2 || f.away === 2)!;
    let result = advance(g, { maxDays: MAX_ADVANCE_DAYS });
    // Önce hazırlık maçlarının günlerinde durur.
    for (const friendly of g.friendlies.filter((f) => f.home === 2 || f.away === 2)) {
      while (result.stop === 'inbox') result = advance(g, { maxDays: MAX_ADVANCE_DAYS });
      expect(g.today).toBe(friendly.day);
      expect(g.pending).toEqual({ kind: 'match', fixture: friendly.id });
      expect(advance(g, { maxDays: 5 })).toEqual({ daysAdvanced: 0, stop: 'match', newInboxItems: 0 });
      finishUserMatch(g);
      result = advance(g, { maxDays: MAX_ADVANCE_DAYS });
    }
    while (result.stop === 'inbox') result = advance(g, { maxDays: MAX_ADVANCE_DAYS });
    expect(result.stop).toBe('match');
    expect(g.today).toBe(first.day);
    expect(g.pending).toEqual({ kind: 'match', fixture: first.id });
    expect(advance(g, { maxDays: 5 })).toEqual({ daysAdvanced: 0, stop: 'match', newInboxItems: 0 });
    // Aynı günün diğer maçları oynanmıştır.
    const [from, to] = fixturesOn(g, g.today);
    for (let i = from; i < to; i++) expect(g.fixtures[i]!.played).toBe(i !== first.id);
  });

  it('maxDays sınırlanır ve ilerleme bildirilir', () => {
    const g = newGame('ilerleme', 2);
    const seen: number[] = [];
    const result = advance(g, { maxDays: 3, onDay: (done) => seen.push(done) });
    expect(result).toMatchObject({ daysAdvanced: 3, stop: 'maxDays' });
    expect(seen).toEqual([1, 2, 3]);
    expect(advance(g, { maxDays: -4 }).daysAdvanced).toBe(1);
  });

  it('determinizm: aynı tohum + aynı komutlar = aynı özet', () => {
    const run = () => {
      const g = newGame('determinizm', 12);
      play(g, 120);
      return hashGame(g);
    };
    const first = run();
    expect(run()).toBe(first);
    // Paket 6: değer iki bilinçli değişiklikle yenilendi (maçtaki kapanma bedeli; hastalıktan dönen oyuncunun iletisi artık ayrı anahtar taşır).
    expect(first).toMatchInlineSnapshot(`"ae50c53bd2e22387c5b239dce96cc2be"`);
  });

  it('adım büyüklüğü sonucu değiştirmez', () => {
    const a = newGame('adim', 5);
    const b = newGame('adim', 5);
    play(a, 70);
    for (let i = 0; i < 70; i++) play(b, 1);
    expect(hashGame(b)).toBe(hashGame(a));
  });

  it('kaydet → yükle → ilerle, kesintisiz ilerlemeyle aynı özeti verir', () => {
    const straight = newGame('kayit-ilerle', 9);
    play(straight, 80);
    let resumed = newGame('kayit-ilerle', 9);
    for (let i = 0; i < 8; i++) {
      resumed = deserializeGame(serializeGame(resumed));
      play(resumed, 10);
    }
    expect(hashGame(resumed)).toBe(hashGame(straight));
  });

  it('haftalık ve aylık işler çalışır: maaş ödenir, kondisyon toparlanır, kuyruk sızmaz', () => {
    const g = newGame('haftalik', 3);
    const club = g.clubs[3]!;
    const balance = club.fin.balance;
    for (const p of squadOf(g, club)) p.cond = 60;
    play(g, 40);
    expect(club.fin.balance).not.toBe(balance);
    expect(club.fin.ledger[6]!).toBeGreaterThan(0);
    // Bir maçın yorgunluğu ancak bir haftada atılır (BALANCE.sim.recovery): son yedi gecede maç oynayan hariç herkes tam kondisyonda.
    const rested = squadOf(g, club).filter((p) => !(p.played > 0 && g.today - p.played < 7));
    expect(rested.length).toBeGreaterThan(5);
    for (const p of rested) expect(p.cond).toBe(100);
    for (const p of squadOf(g, club)) expect(p.cond).toBeGreaterThan(60);
    expect(g.queue.length).toBeLessThanOrEqual(8);
    expect(stateProblems(g)).toEqual([]);
  });

  it('transfer dönemi 1 Eylül sabahı kapanır, 1 Ocak sabahı açılır', () => {
    const g = newGame('donem', 3);
    play(g, fromYmd(2026, 8, 31) - g.today);
    expect(g.transfers.window).toBe(1);
    play(g, 1);
    expect(g.transfers.window).toBe(0);
    play(g, fromYmd(2027, 1, 1) - g.today);
    expect(g.transfers.window).toBe(2);
    play(g, 31);
    expect(g.transfers.window).toBe(0);
  });
});

describe('maç günü', () => {
  it('arka plan maçı sonucu tabloya, istatistiğe ve kasaya işler', () => {
    const g = newGame('macgunu', 0);
    const fixture = g.fixtures.find((f) => f.home !== 0 && f.away !== 0)!;
    g.today = fixture.day;
    const home = g.clubs[fixture.home]!;
    const balance = home.fin.balance;
    const ms = simulateFixture(g, fixture, () => 20_000_000);
    expect(fixture.played).toBe(true);
    expect([fixture.hg, fixture.ag]).toEqual(ms.score);
    expect(fixture.att).toBeGreaterThan(0);
    expect(fixture.goals.length).toBe((fixture.hg + fixture.ag) * 3);
    const table = g.comps[fixture.comp]!.table;
    const row = table.find((r) => r.club === home.id)!;
    expect(row.p).toBe(1);
    expect(row.gf).toBe(fixture.hg);
    expect(home.fin.balance).toBeGreaterThan(balance);
    const squad = squadOf(g, home);
    expect(squad.filter((p) => p.stats.apps === 1)).toHaveLength(11);
    expect(squad.reduce((n, p) => n + p.stats.goals, 0)).toBeLessThanOrEqual(fixture.hg);
    expect(squad.some((p) => p.cond < 100)).toBe(true);
    expect(g.lastMatch).toBeNull();
  });

  it('sakat ve cezalı oyuncu kadroya alınmaz; ceza maç geçince azalır', () => {
    const g = newGame('ceza', 0);
    const fixture = g.fixtures.find((f) => f.home !== 0 && f.away !== 0)!;
    g.today = fixture.day;
    const club = g.clubs[fixture.home]!;
    const banned = squadOf(g, club).find((p) => p.id === club.tactic.slots[5]!.player)!;
    const injured = squadOf(g, club).find((p) => p.id === club.tactic.slots[6]!.player)!;
    banned.susp[0] = 2;
    injured.injury = { kind: 3, until: g.today + 20 };
    prepareLineup(g, club);
    const picked = [...club.tactic.slots.map((s) => s.player), ...club.tactic.bench];
    expect(picked).not.toContain(banned.id);
    expect(picked).not.toContain(injured.id);
    simulateFixture(g, fixture, () => 1);
    expect(banned.susp[0]).toBe(1);
  });

  it('kırmızı kart ceza, dördüncü sarı kart bir maç ceza getirir', () => {
    const g = newGame('kart', 0);
    const fixture = g.fixtures.find((f) => f.home !== 0 && f.away !== 0)!;
    g.today = fixture.day;
    const ms = setupMatch(g, fixture, false, [true, true]);
    const a = ms.players[1]!;
    const b = ms.players[2]!;
    const pa = squadOf(g, g.clubs[fixture.home]!).find((p) => p.id === a.id)!;
    const pb = squadOf(g, g.clubs[fixture.home]!).find((p) => p.id === b.id)!;
    pb.yellowAcc[0] = 3;
    ms.period = 4;
    ms.elapsed = 5400;
    a.red = true;
    b.yellow = 1;
    applyMatchResult(g, fixture, ms, () => 1);
    expect(pa.susp).toEqual([2, 0, 0]);
    expect(pa.stats.reds).toBe(1);
    expect(pb.susp).toEqual([1, 0, 0]);
    expect(pb.yellowAcc[0]).toBe(0);
  });
});

describe('kullanıcının maçı', () => {
  it('hızlı sonuç: maç oynanır, rapor oluşur, ilerleme serbest kalır', () => {
    const g = newGame('hizli', 4);
    playToFirstMatch(g);
    const fixture = g.fixtures[(g.pending as { fixture: number }).fixture]!;
    const report = finishUserMatch(g);
    expect(fixture.played).toBe(true);
    expect(report.score).toEqual([fixture.hg, fixture.ag]);
    expect(report.players.length).toBeGreaterThanOrEqual(22);
    expect(report.events.length).toBeGreaterThan(20);
    expect(g.lastMatch).toBe(report);
    expect(g.pending).toBeNull();
    expect(g.live).toBeNull();
    expect(advance(g).daysAdvanced).toBe(1);
    expect(codeOf(() => finishUserMatch(g))).toBe('game.badCommand:noMatch');
  });

  it('adım adım oynatma devre arasında durur; maç ortasında kayıt alınıp devam edilebilir', () => {
    const straight = newGame('canli', 4);
    playToFirstMatch(straight);
    startUserMatch(straight);
    while (straight.live!.period !== 4) stepUserMatch(straight, 300);
    const direct = finishUserMatch(straight);

    let g = newGame('canli', 4);
    playToFirstMatch(g);
    startUserMatch(g);
    stepUserMatch(g, 100000);
    expect(g.live!.period).toBe(2);
    for (let guard = 0; guard < 100 && g.live!.period !== 4; guard++) {
      g = deserializeGame(serializeGame(g));
      stepUserMatch(g, 300);
    }
    const resumed = finishUserMatch(g);
    expect(resumed.score).toEqual(direct.score);
    expect(hashGame(g)).toBe(hashGame(straight));
  });

  it('kullanıcı oyuncu değiştirir ve taktik verir; YZ kullanıcının yerine değişiklik yapmaz', () => {
    const g = newGame('mudahale', 4);
    playToFirstMatch(g);
    const ms = startUserMatch(g);
    const side = g.fixtures[ms.fixture]!.home === 4 ? 0 : 1;
    expect(ms.auto[side]).toBe(false);
    expect(ms.auto[1 - side]).toBe(true);
    stepUserMatch(g, 1200);
    const bench = ms.players.find((p) => p.side === side && p.slot === -1)!;
    userSubstitute(g, 10, bench.id);
    expect(ms.teams[side]!.subsLeft).toBe(4);
    expect(codeOf(() => userSubstitute(g, 10, 999999))).toBe('game.badCommand:substitution');
    const tactic = cloneTactic(ms.teams[side]!.tactic);
    tactic.mentality = 5;
    userMatchTactic(g, tactic);
    expect(ms.teams[side]!.tactic.mentality).toBe(5);
    stepUserMatch(g, 100000);
    stepUserMatch(g, 100000);
    expect(ms.period).toBe(4);
    expect(ms.teams[side]!.subsLeft).toBe(4);
    finishUserMatch(g);
    expect(stateProblems(g)).toEqual([]);
  });

  it('maç dışı taktik: geçerli taktik kaydedilir, geçersiz reddedilir, otomatik seçim çalışır', () => {
    const g = newGame('taktik', 4);
    const club = g.clubs[4]!;
    const next = cloneTactic(club.tactic);
    next.mentality = 4;
    next.pressing = 3;
    next.captain = next.slots[3]!.player;
    setUserTactic(g, next);
    expect(club.tactic.mentality).toBe(4);
    expect(club.tactic.captain).toBe(next.slots[3]!.player);
    expect(club.tactic).not.toBe(next);

    const bad = cloneTactic(club.tactic);
    bad.slots[2]!.player = g.clubs[9]!.squad[0]!;
    expect(codeOf(() => setUserTactic(g, bad))).toBe('game.badCommand:tactic.notInSquad');
    const dup = cloneTactic(club.tactic);
    dup.slots[2]!.player = dup.slots[3]!.player;
    expect(codeOf(() => setUserTactic(g, dup))).toBe('game.badCommand:tactic.duplicate');

    const empty = cloneTactic(club.tactic);
    empty.slots[4]!.player = null;
    setUserTactic(g, empty);
    autoPickUserLineup(g);
    expect(club.tactic.slots.every((s) => s.player !== null)).toBe(true);
    expect(club.tactic.mentality).toBe(4);
  });

  it('sezon sonu onayı yalnızca sezon sonunda geçerlidir', () => {
    const g = newGame('onay', 4);
    expect(codeOf(() => acknowledgeSeasonEnd(g))).toBe('game.badCommand:noSeasonEnd');
    g.pending = { kind: 'seasonEnd', season: 2026 };
    acknowledgeSeasonEnd(g);
    expect(g.pending).toBeNull();
  });
});

describe('gelen kutusu ve kuyruk', () => {
  it('okundu işaretleme ve sayım', () => {
    const g = newGame('kutu');
    const base = unreadCount(g);
    addInboxItem(g, 'inbox.windowOpen', { window: 1 });
    addInboxItem(g, 'inbox.injury', { player: 'A B', kind: 2, days: 9 }, { t: 'player', id: 5 });
    expect(unreadCount(g)).toBe(base + 2);
    expect(markInboxRead(g, g.inbox[0]!.id)).toBe(1);
    expect(markInboxRead(g, g.inbox[0]!.id)).toBe(0);
    expect(markInboxRead(g, 'all')).toBe(base + 1);
    expect(unreadCount(g)).toBe(0);
    expect(g.inbox[g.inbox.length - 1]!.ref).toEqual({ t: 'player', id: 5 });
  });

  it('gelen kutusu sınırlıdır; eski kayıtlar atılır, kimlikler artmaya devam eder', () => {
    const g = newGame('kutu');
    const base = g.nextInboxId;
    for (let i = 0; i < INBOX_LIMIT + 50; i++) addInboxItem(g, 'inbox.windowOpen', { window: 1 });
    expect(g.inbox).toHaveLength(INBOX_LIMIT);
    expect(g.inbox[g.inbox.length - 1]!.id).toBe(base + INBOX_LIMIT + 49);
  });

  it('olaylar gün, öncelik ve eklenme sırasıyla çıkar', () => {
    const g = newGame('kuyruk');
    g.queue = [];
    scheduleEvent(g, 20, 'week', PRIORITY.weekly);
    scheduleEvent(g, 10, 'month', PRIORITY.monthly);
    scheduleEvent(g, 10, 'windowOpen', PRIORITY.calendar, 2);
    scheduleEvent(g, 10, 'seasonEnd', PRIORITY.season);
    scheduleEvent(g, 10, 'windowClose', PRIORITY.calendar);
    expect(popDueEvent(g, 9)).toBeUndefined();
    const order: string[] = [];
    for (let e = popDueEvent(g, 10); e; e = popDueEvent(g, 10)) order.push(e.type);
    expect(order).toEqual(['seasonEnd', 'windowOpen', 'windowClose', 'month']);
    expect(g.queue).toHaveLength(1);
    expect(popDueEvent(g, 25)).toMatchObject({ type: 'week', arg: 0 });
  });
});

describe('kayıtlı taktik düzenleri', () => {
  it('kaydedilen düzen yüklenir; kadrodan ayrılan oyuncunun yeri dolar', () => {
    const state = newGame('duzen', 0);
    const club = state.clubs[0]!;
    expect(() => loadPreset(state, 0)).toThrow();
    expect(() => savePreset(state, 3)).toThrow();
    const tactic = cloneTactic(club.tactic);
    tactic.mentality = 5;
    tactic.focus = 1;
    tactic.slots[5]!.ins = [2, 0, 2];
    setUserTactic(state, tactic);
    savePreset(state, 1);
    expect(runQuery(state, 'tactic').presets).toEqual([null, FORMATIONS[tactic.formation]!.key, null]);

    setUserFormation(state, (tactic.formation + 1) % FORMATIONS.length);
    const gone = tactic.slots[3]!.player!;
    club.squad = club.squad.filter((id) => id !== gone);
    state.players.find((p) => p.id === gone)!.clubId = null;
    for (const slot of club.tactic.slots) if (slot.player === gone) slot.player = null;
    club.tactic.bench = club.tactic.bench.filter((id) => id !== gone);

    loadPreset(state, 1);
    expect(club.tactic).toMatchObject({ formation: tactic.formation, mentality: 5, focus: 1 });
    expect(club.tactic.slots[5]!.ins).toEqual([2, 0, 2]);
    const eleven = club.tactic.slots.map((s) => s.player);
    expect(eleven).not.toContain(gone);
    expect(eleven.every((id) => id !== null && club.squad.includes(id))).toBe(true);
    expect(new Set(eleven).size).toBe(11);
    // Yuvadaki kopya bağımsızdır: yüklenen taktik değişince düzen değişmez.
    club.tactic.mentality = 1;
    expect(state.user.presets[1]!.mentality).toBe(5);
  });
});
