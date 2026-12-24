import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import type { AdvanceResult, CareerView, DebugView, FacilitiesView, ScoutingView, TrainingView, YouthView, FinanceView, InboxItemView, MatchView, PlayerView, ReportView, SearchView, ShellView, SquadView, TacticView } from '../engine';
import { AUTOSAVE_SLOT_ID, EngineHost } from './host';
import { DexieSaveStore, packSaveFile } from './persistence';
import type { CommandName, Commands, ExportedSave, Push, QueryType, Response, SlotInfo } from './protocol';

let dbCounter = 0;

function setup() {
  const store = new DexieSaveStore(`host-db-${dbCounter++}`);
  const pushes: Push[] = [];
  let clock = 1_000_000;
  let id = 0;
  const host = new EngineHost({ store, emit: (p) => pushes.push(p), now: () => (clock += 1000) });

  const raw = <K extends CommandName>(name: K, args: Commands[K]['args']): Promise<Response> =>
    host.handle({ id: ++id, kind: 'cmd', name, args } as Parameters<EngineHost['handle']>[0]);
  const cmd = async <K extends CommandName>(name: K, args: Commands[K]['args']): Promise<Commands[K]['result']> => {
    const res = await raw(name, args);
    if (!res.ok) throw new Error(`komut başarısız: ${res.error.code}`);
    return res.data as Commands[K]['result'];
  };
  const query = async <T>(type: QueryType, args: object = {}): Promise<T> => {
    const res = await host.handle({ id: ++id, kind: 'query', type, args } as Parameters<EngineHost['handle']>[0]);
    if (!res.ok) throw new Error(`sorgu başarısız: ${res.error.code}`);
    return res.data as T;
  };
  const errorOf = async <K extends CommandName>(name: K, args: Commands[K]['args']) => {
    const res = await raw(name, args);
    return res.ok ? null : res.error;
  };
  return { host, store, pushes, cmd, query, errorOf };
}

describe('EngineHost — oyun', () => {
  it('oyun yokken sorgu ve ilerleme hata döner', async () => {
    const { host, errorOf } = setup();
    const res = await host.handle({ id: 7, kind: 'query', type: 'shell' });
    expect(res).toEqual({ id: 7, ok: false, error: { code: 'host.noGame', params: {} } });
    expect((await errorOf('advance', {}))?.code).toBe('host.noGame');
    expect((await errorOf('saveGame', {}))?.code).toBe('host.noGame');
  });

  it('yeni oyun, ilerleme ve sorgular', async () => {
    const { cmd, query, pushes } = setup();
    const clubs = await cmd('previewClubs', { seed: 'host' });
    expect(clubs).toHaveLength(216);
    expect(clubs.filter((c) => c.nationCode === 'TUR')).toHaveLength(36);
    await cmd('newGame', { seed: 'host', managerName: 'Ayşe', clubId: clubs[3]!.id });
    expect(pushes.at(-1)).toEqual({ kind: 'invalidate' });
    const result: AdvanceResult = await cmd('advance', { maxDays: 3 });
    expect(result).toMatchObject({ daysAdvanced: 3, stop: 'maxDays' });
    const shell = await query<ShellView>('shell');
    // Okunmamış iki kayıt: karşılama ve süper kupa kurası (dördüncü sıradaki kulüp, paketteki önceki sezon kaydına
    // göre kupa şampiyonudur ve ilk sezonun süper kupasını oynar).
    expect(shell).toMatchObject({ managerName: 'Ayşe', daysPlayed: 3, unread: 2, club: { id: clubs[3]!.id, name: clubs[3]!.name } });
    expect(pushes.filter((p) => p.kind === 'progress')).toEqual([
      { kind: 'progress', done: 1, total: 3 },
      { kind: 'progress', done: 2, total: 3 },
      { kind: 'progress', done: 3, total: 3 },
    ]);
    const squad = await query<SquadView>('squad');
    const player = await query<PlayerView>('player', { id: squad.players[0]!.id });
    expect(player.id).toBe(squad.players[0]!.id);
  });

  it('kullanıcının maçı: başlat, adım adım oyna, bitir; maç sonunda otomatik kayıt', async () => {
    const { cmd, query, errorOf } = setup();
    await cmd('newGame', { seed: 'mac', managerName: 'Ayşe', clubId: 0 });
    expect((await errorOf('matchStart', {}))?.code).toBe('game.badCommand');
    let stop = '';
    for (let i = 0; i < 40 && stop !== 'match'; i++) stop = (await cmd('advance', { maxDays: 30 })).stop;
    expect(stop).toBe('match');
    expect((await query<ShellView>('shell')).pending).toBe('match');
    // Maç oynanmadan gün ilerlemez.
    expect(await cmd('advance', { maxDays: 5 })).toMatchObject({ daysAdvanced: 0, stop: 'match' });

    await cmd('autoPick', {});
    await cmd('matchStart', {});
    await cmd('matchStep', { seconds: 600 });
    const live = (await query<MatchView | null>('match'))!;
    expect(live.minute).toBeGreaterThanOrEqual(9);
    expect(live.period).toBe(1);
    await cmd('matchFinish', {});
    expect(await query<MatchView | null>('match')).toBeNull();
    const report = (await query<ReportView | null>('report'))!;
    expect(report.score).toHaveLength(2);
    expect((await query<ShellView>('shell')).pending).toBeNull();
    expect((await cmd('listSlots', {})).map((s) => s.id)).toEqual([AUTOSAVE_SLOT_ID]);
    expect((await cmd('advance', { maxDays: 1 })).daysAdvanced).toBe(1);
  });

  it('taktik ve transfer komutları motora ulaşır', async () => {
    const { cmd, query, errorOf } = setup();
    await cmd('newGame', { seed: 'komut', managerName: 'Ayşe', clubId: 0 });
    const tactic = (await query<TacticView>('tactic')).tactic;
    await cmd('setTactic', { tactic: { ...tactic, mentality: 4 } });
    expect((await query<TacticView>('tactic')).tactic.mentality).toBe(4);
    const eleven = tactic.slots.map((slot) => slot.player).sort();
    await cmd('setFormation', { formation: (tactic.formation + 1) % 5 });
    const changed = (await query<TacticView>('tactic')).tactic;
    expect(changed.formation).toBe((tactic.formation + 1) % 5);
    expect(changed.slots.map((slot) => slot.player).sort()).toEqual(eleven);
    expect(changed.bench).toEqual(tactic.bench);
    expect(changed.mentality).toBe(4);

    const squad = await query<SquadView>('squad');
    const own = squad.players[squad.players.length - 1]!;
    await cmd('setListed', { playerId: own.id, listed: true });
    expect((await query<PlayerView>('player', { id: own.id })).listed).toBe(true);
    expect(await errorOf('makeOffer', { playerId: own.id, terms: { fee: 1000 } })).toMatchObject({
      code: 'game.badCommand', params: { reason: 'ownPlayer' },
    });

    const found = await query<SearchView>('search', { scope: 'free', limit: 5 });
    const target = found.rows[0]!;
    expect(await cmd('toggleShortlist', { playerId: target.id })).toBe(true);
    expect((await query<SearchView>('search', { scope: 'shortlist' })).rows.map((p) => p.id)).toEqual([target.id]);

    // Faz 2 komutları: kiralık listesi, bilet fiyatı, kredi, tesis yatırımı.
    await cmd('setForLoan', { playerId: own.id, on: true });
    expect((await query<PlayerView>('player', { id: own.id })).forLoan).toBe(true);
    await cmd('setTicketPrice', { level: 3 });
    const before = await query<FinanceView>('finance');
    expect(before.ticket).toBe(3);
    await cmd('takeLoan', { amount: 100_000 });
    await cmd('repayLoan', { amount: 40_000 });
    const after = await query<FinanceView>('finance');
    expect(after.debt).toBe(60_000);
    expect(after.balance).toBe(before.balance + 60_000);
    expect(await errorOf('chooseSponsor', { index: 0 })).toMatchObject({ code: 'game.badCommand', params: { reason: 'noSponsorOffer' } });
    await cmd('startProject', { kind: 0 });
    const facilities = await query<FacilitiesView>('facilities');
    expect(facilities.rows[0]!.running).not.toBeNull();
    expect(await errorOf('startProject', { kind: 0 })).toMatchObject({ params: { reason: 'projectRunning' } });

    // Antrenman, altyapı ve scouting komutları.
    await cmd('setTraining', { intensity: 2, focus: 1 });
    await cmd('setPlayerFocus', { playerId: own.id, focus: 3 });
    expect(await query<TrainingView>('training')).toMatchObject({ intensity: 2, focus: 1 });
    const youth = await query<YouthView>('youth');
    const ready = youth.players.find((p) => p.canPromote)!;
    const promoted = await cmd('promoteYouth', { playerId: ready.id });
    expect((await query<PlayerView>('player', { id: promoted as number })).own).toBe(true);
    await cmd('releaseYouth', { playerId: youth.players.find((p) => p.id !== ready.id)!.id });
    expect((await query<YouthView>('youth')).players).toHaveLength(youth.players.length - 2);
    const mission = await cmd('startScouting', { kind: 0, target: target.id });
    expect((await query<ScoutingView>('scouting')).missions.map((m) => m.id)).toEqual([mission]);
    await cmd('cancelScouting', { id: mission as number });
    expect(await errorOf('cancelScouting', { id: 1 })).toMatchObject({ params: { reason: 'noMission' } });
    // Kariyer: menajeri olan kulübe geçilemez; sorgu yönetimin beklentisini verir.
    expect(await errorOf('takeJob', { clubId: 5 })).toMatchObject({ params: { reason: 'jobClosed' } });
    expect((await query<CareerView>('career')).board.target).toBeGreaterThan(0);
    // Taktik düzeni ve basın komutları.
    await cmd('savePreset', { slot: 2 });
    expect((await query<TacticView>('tactic')).presets[2]).not.toBeNull();
    await cmd('loadPreset', { slot: 2 });
    expect(await errorOf('loadPreset', { slot: 0 })).toMatchObject({ params: { reason: 'preset' } });
    expect(await errorOf('answerPress', { tones: [1, 1] })).toMatchObject({ params: { reason: 'noPress' } });
    expect(await query('news')).toEqual([]);
  });

  it('motor hatalarını kod ve parametreyle iletir', async () => {
    const { errorOf } = setup();
    expect(await errorOf('newGame', { seed: '', managerName: 'x', clubId: 0 })).toEqual({
      code: 'game.invalidOptions',
      params: { field: 'seed' },
    });
  });

  it('okundu işaretleme görünümleri bayatlatır', async () => {
    const { cmd, query, pushes } = setup();
    await cmd('newGame', { seed: 'host', managerName: 'Ayşe', clubId: 0 });
    pushes.length = 0;
    await cmd('markInboxRead', { id: 'all' });
    expect(pushes).toEqual([{ kind: 'invalidate' }]);
    expect((await query<ShellView>('shell')).unread).toBe(0);
    await cmd('markInboxRead', { id: 'all' });
    expect(pushes).toHaveLength(1); // değişiklik yoksa bildirim de yok
  });

  it('istekleri geliş sırasıyla işler', async () => {
    const { host } = setup();
    const results = await Promise.all([
      host.handle({ id: 1, kind: 'cmd', name: 'newGame', args: { seed: 's', managerName: 'm', clubId: 0 } }),
      host.handle({ id: 2, kind: 'cmd', name: 'advance', args: { maxDays: 2 } }),
      host.handle({ id: 3, kind: 'cmd', name: 'saveGame', args: {} }),
      host.handle({ id: 4, kind: 'cmd', name: 'advance', args: { maxDays: 2 } }),
      host.handle({ id: 5, kind: 'query', type: 'shell' }),
    ]);
    expect(results.map((r) => r.ok)).toEqual([true, true, true, true, true]);
    const saved = (results[2] as { data: SlotInfo }).data;
    expect(saved.date.day).toBe(3); // kayıt, ikinci ilerlemeden önceki anı tutar
    expect((results[4] as { data: ShellView }).data.daysPlayed).toBe(4);
  });
});

describe('EngineHost — kayıt', () => {
  it('kaydet → kapat → yükle durumu birebir geri getirir', async () => {
    const { cmd, query, errorOf } = setup();
    await cmd('newGame', { seed: 'kayit', managerName: 'Ömer', clubId: 0 });
    await cmd('advance', { maxDays: 4 });
    const before = await query<DebugView>('debug');
    const slot = await cmd('saveGame', { name: '  Benim kaydım  ' });
    expect(slot).toMatchObject({ name: 'Benim kaydım', kind: 'manual', managerName: 'Ömer', seed: 'kayit', season: 2026 });
    expect(slot.club.length).toBeGreaterThan(0);
    expect(slot.date).toMatchObject({ year: 2026, month: 7, day: 5 });

    await cmd('advance', { maxDays: 1 });
    await cmd('closeGame', {});
    expect((await errorOf('advance', {}))?.code).toBe('host.noGame');

    await cmd('loadGame', { slotId: slot.id });
    expect((await query<DebugView>('debug')).stateHash).toBe(before.stateHash);
    expect((await query<InboxItemView[]>('inbox')).map((i) => i.key)).toContain('inbox.welcome');
  });

  it('yükle → ilerle, kesintisiz ilerlemeyle aynı özeti verir', async () => {
    const a = setup();
    await a.cmd('newGame', { seed: 'ayni', managerName: 'x', clubId: 0 });
    for (let i = 0; i < 20; i++) await a.cmd('advance', { maxDays: 7 });

    const b = setup();
    await b.cmd('newGame', { seed: 'ayni', managerName: 'x', clubId: 0 });
    for (let i = 0; i < 20; i++) {
      const slot = await b.cmd('saveGame', {});
      await b.cmd('closeGame', {});
      await b.cmd('loadGame', { slotId: slot.id });
      await b.cmd('advance', { maxDays: 7 });
    }
    expect((await b.query<DebugView>('debug')).stateHash).toBe((await a.query<DebugView>('debug')).stateHash);
    // 20 kayıt + 20 yükleme + 2 × 140 gün: tek başına ~20 sn; tam koşuda (paralel dosyalar) varsayılan 30 sn'yi aşabiliyor.
  }, 90_000);

  it('adsız kayıt menajer adını alır; var olan yuvanın üzerine yazılır', async () => {
    const { cmd } = setup();
    await cmd('newGame', { seed: 's', managerName: 'Zeynep', clubId: 0 });
    const first = await cmd('saveGame', {});
    expect(first.name).toBe('Zeynep');
    await cmd('advance', { maxDays: 2 });
    const second = await cmd('saveGame', { slotId: first.id });
    expect(second.id).toBe(first.id);
    expect(second.name).toBe('Zeynep');
    expect(second.date.day).toBe(3);
    expect(second.updatedAt).toBeGreaterThan(first.updatedAt);
    expect(await cmd('listSlots', {})).toHaveLength(1);
    const third = await cmd('saveGame', {});
    expect(third.id).not.toBe(first.id);
    expect(await cmd('listSlots', {})).toHaveLength(2);
  });

  it('istek üzerine otomatik kayıt yuvasına yazar', async () => {
    const { cmd, errorOf } = setup();
    expect((await errorOf('autosave', {}))?.code).toBe('host.noGame');
    await cmd('newGame', { seed: 'oto', managerName: 'x', clubId: 0 });
    await cmd('advance', { maxDays: 2 });
    const slot = await cmd('autosave', {});
    expect(slot).toMatchObject({ id: AUTOSAVE_SLOT_ID, kind: 'auto', date: { day: 3 } });
    expect(await cmd('listSlots', {})).toHaveLength(1);
  });

  it('maçsız dönemde haftada bir kendiliğinden otomatik kayıt alır', async () => {
    const { cmd, pushes } = setup();
    await cmd('newGame', { seed: 'haftalik', managerName: 'x', clubId: 0 });
    await cmd('advance', { maxDays: 3 });
    expect(await cmd('listSlots', {})).toHaveLength(0);
    await cmd('advance', { maxDays: 3 });
    expect(await cmd('listSlots', {})).toHaveLength(0);
    await cmd('advance', { maxDays: 1 });
    const slots: SlotInfo[] = await cmd('listSlots', {});
    expect(slots).toHaveLength(1);
    expect(slots[0]).toMatchObject({ id: AUTOSAVE_SLOT_ID, kind: 'auto', date: { day: 8 } });
    expect(pushes.filter((p) => p.kind === 'slotsChanged')).toEqual([{ kind: 'slotsChanged', autosaved: true }]);
    // Araya giren ilk hazırlık maçı (11 Temmuz) bitince kaydedilir.
    expect(await cmd('advance', { maxDays: 6 })).toMatchObject({ daysAdvanced: 3, stop: 'match' });
    expect(pushes.filter((p) => p.kind === 'slotsChanged')).toHaveLength(1);
    await cmd('matchFinish', {});
    expect(pushes.filter((p) => p.kind === 'slotsChanged')).toHaveLength(2);
    // Sayaç son kayıttan başlar: sonraki kayıt yine bir hafta sonra.
    await cmd('advance', { maxDays: 6 });
    expect(pushes.filter((p) => p.kind === 'slotsChanged')).toHaveLength(2);
    await cmd('advance', { maxDays: 1 });
    expect(pushes.filter((p) => p.kind === 'slotsChanged')).toHaveLength(3);
  });

  it('bilinmeyen yuva için hata döner; silme listeden düşürür', async () => {
    const { cmd, errorOf } = setup();
    await cmd('newGame', { seed: 's', managerName: 'm', clubId: 0 });
    expect(await errorOf('loadGame', { slotId: 'yok' })).toEqual({ code: 'host.unknownSlot', params: { slotId: 'yok' } });
    expect((await errorOf('saveGame', { slotId: 'yok' }))?.code).toBe('host.unknownSlot');
    expect((await errorOf('exportSlot', { slotId: 'yok' }))?.code).toBe('host.unknownSlot');
    const slot = await cmd('saveGame', {});
    await cmd('deleteSlot', { slotId: slot.id });
    expect(await cmd('listSlots', {})).toEqual([]);
    expect((await errorOf('loadGame', { slotId: slot.id }))?.code).toBe('host.unknownSlot');
  });
});

describe('EngineHost — dışa/içe aktarma', () => {
  it('dışa aktarılan dosya başka bir cihazda içe aktarılıp aynı durumla açılır', async () => {
    const a = setup();
    await a.cmd('newGame', { seed: 'tasi', managerName: 'Şule Güneş', clubId: 0 });
    await a.cmd('advance', { maxDays: 5 });
    const hash = (await a.query<DebugView>('debug')).stateHash;
    const slot = await a.cmd('saveGame', {});
    const file: ExportedSave = await a.cmd('exportSlot', { slotId: slot.id });
    expect(file.fileName).toBe('teknik-direktor-sule-gunes-2026-07-06.tdsave');
    expect(file.bytes).toBeInstanceOf(Uint8Array);

    const b = setup(); // ayrı veritabanı = başka cihaz
    const imported = await b.cmd('importSave', { bytes: file.bytes });
    expect(imported).toMatchObject({ kind: 'manual', name: 'Şule Güneş', managerName: 'Şule Güneş', seed: 'tasi' });
    await b.cmd('loadGame', { slotId: imported.id });
    expect((await b.query<DebugView>('debug')).stateHash).toBe(hash);
  });

  it('bozuk, fazla büyük veya daha yeni sürümlü dosyayı reddeder ve yuva oluşturmaz', async () => {
    const { cmd, errorOf, store } = setup();
    expect((await errorOf('importSave', { bytes: new Uint8Array([1, 2, 3]) }))?.code).toBe('save.badFormat');
    expect((await errorOf('importSave', { bytes: 'metin' as unknown as Uint8Array }))?.code).toBe('host.badRequest');

    await cmd('newGame', { seed: 's', managerName: 'm', clubId: 0 });
    const slot = await cmd('saveGame', {});
    const envelope = (await store.read(slot.id))!;
    const future = await packSaveFile({ ...envelope, schemaVersion: 999 });
    expect(await errorOf('importSave', { bytes: future })).toMatchObject({ code: 'save.tooNew', params: { version: 999 } });
    const corrupt = await packSaveFile({ ...envelope, chunks: { meta: envelope.chunks.meta } });
    expect((await errorOf('importSave', { bytes: corrupt }))?.code).toBe('save.corrupt');
    expect(await cmd('listSlots', {})).toHaveLength(1);
  });
});
