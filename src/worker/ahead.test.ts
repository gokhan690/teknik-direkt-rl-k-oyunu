import { describe, expect, it } from 'vitest';
import {
  createGame, deserializeGame, digestChunk, envelopeTexts, fakeNamePack, OUTER_NATIONS, parseChunk, SAVE_FORMAT, withOuter, type DebugView, type InboxItemView, type SearchView, type ShellView, type SquadView, type TacticView,
} from '../engine';
import { Ahead } from './ahead';
import { AUTOSAVE_SLOT_ID, EngineHost } from './host';
import { MemoryNameStore } from './nameStore';
import type { SaveStore, SlotRecord } from './persistence';
import type { CommandName, Commands, Push, QueryType } from './protocol';

/** Bellekte duran kayıt deposu: bu testler yazmanın kendisini değil, neyin ne zaman yazıldığını sınar. */
function memoryStore(): SaveStore {
  const slots = new Map<string, { record: SlotRecord; texts: Record<string, string> }>();
  return {
    list: async () => [...slots.values()].map((s) => s.record),
    get: async (id) => slots.get(id)?.record,
    write: async (target, save, now) => {
      const { texts, ...head } = 'texts' in save ? save : envelopeTexts(save);
      const sizeBytes = Object.values(texts).reduce((sum, text) => sum + digestChunk(text).size, 0);
      const { schemaVersion, engineVersion, seed, packId, summary } = head;
      const record: SlotRecord = { ...target, schemaVersion, engineVersion, seed, packId, summary, updatedAt: now, sizeBytes, chunkHashes: {} };
      slots.set(target.id, { record, texts });
      return { record, chunksWritten: Object.keys(texts).length, chunksDeleted: 0 };
    },
    read: async (id) => {
      const slot = slots.get(id);
      if (!slot) return undefined;
      const { schemaVersion, engineVersion, seed, packId, summary } = slot.record;
      const chunks = Object.fromEntries(Object.entries(slot.texts).map(([key, text]) => [key, parseChunk(text)]));
      return { format: SAVE_FORMAT, schemaVersion, engineVersion, seed, packId, summary, chunks };
    },
    remove: async (id) => void slots.delete(id),
  };
}

/** Boş zaman işlerini elle çalıştıran (`idle`) ya da hazırlaması hiç olmayan (`later` verilmemiş) sunucu. */
function open(prepared: boolean, extra: Partial<ConstructorParameters<typeof EngineHost>[0]> = {}) {
  const store = memoryStore();
  const pushes: Push[] = [];
  const jobs: (() => void)[] = [];
  let at = 1_000_000;
  let id = 0;
  const host = new EngineHost({
    store, emit: (p) => pushes.push(p), now: () => at, ...(prepared ? { later: (run: () => void) => void jobs.push(run) } : {}), ...extra,
  });
  const send = async (kind: 'cmd' | 'query', body: object): Promise<unknown> => {
    const res = await host.handle({ id: ++id, kind, ...body } as Parameters<EngineHost['handle']>[0]);
    if (!res.ok) throw new Error(res.error.code);
    return res.data;
  };
  const cmd = <K extends CommandName>(name: K, args: Commands[K]['args']) => send('cmd', { name, args }) as Promise<Commands[K]['result']>;
  const query = <T>(type: QueryType, args: object = {}) => send('query', { type, args }) as Promise<T>;
  /** Boş zaman: en çok `slices` dilim çalışır (iş biterse daha az); `wait` ms aralıkla. */
  const idle = async (slices = 200, wait = 1000) => {
    for (let i = 0; i < slices && jobs.length > 0; i++) {
      at += wait;
      for (const run of jobs.splice(0)) run();
      await new Promise((done) => setTimeout(done, 0));
      await (host as unknown as { queue: Promise<unknown> }).queue;
      await (host as unknown as { writing: Promise<void> }).writing;
    }
  };
  const hash = async () => (await query<DebugView>('debug')).stateHash;
  return { host, store, pushes, jobs, cmd, query, idle, hash, game: () => (host as unknown as { game: Parameters<typeof Ahead.useful>[0] }).game };
}

/** Yinelenebilir rastgele sayı (test akışı için; oyunun rastgeleliğinden bağımsız). */
function dice(seed: number) {
  let s = seed;
  return (n: number) => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return (s >> 8) % n;
  };
}

/** İki durumun ayrıldığı ilk yer; birebir aynıysalar null (alan sırası dahil). Özet hesabından çok daha hızlıdır. */
function difference(a: unknown, b: unknown, path = ''): string | null {
  if (Object.is(a, b)) return null;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return `${path}: ${String(a)} ≠ ${String(b)}`;
  const [keys, others] = [Object.keys(a), Object.keys(b)];
  if (keys.length !== others.length || Array.isArray(a) !== Array.isArray(b)) return `${path}: ${keys.length} ≠ ${others.length} alan`;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i]!;
    if (key !== others[i]) return `${path}.${key}: alan sırası`;
    const found = difference((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`);
    if (found !== null) return found;
  }
  return null;
}

type Host = ReturnType<typeof open>;

/** Oyuncunun ekranlarda yaptığı işlerden biri; iki sunucuya da aynısı verilir. */
async function meddle(s: Host, pick: number, n: number): Promise<void> {
  const squad = () => s.query<SquadView>('squad');
  switch (pick) {
    case 0: return void (await s.cmd('setTraining', { intensity: n % 3, focus: n % 4 }));
    case 1: return void (await s.cmd('markInboxRead', { id: 'all' }));
    case 2: {
      const inbox = await s.query<{ items?: InboxItemView[] } | InboxItemView[]>('inbox');
      const items = Array.isArray(inbox) ? inbox : (inbox.items ?? []);
      if (items.length > 0) await s.cmd('markInboxRead', { id: items[n % items.length]!.id });
      return;
    }
    case 3: {
      const players = (await squad()).players;
      return void (await s.cmd('setListed', { playerId: players[n % players.length]!.id, listed: n % 2 === 0 }));
    }
    case 4: {
      const { tactic } = await s.query<TacticView>('tactic');
      return void (await s.cmd('setTactic', { tactic: { ...tactic, mentality: n % 5 } }));
    }
    case 5: {
      const found = await s.query<SearchView>('search', {});
      if (found.rows.length > 0) await s.cmd('toggleShortlist', { playerId: found.rows[n % found.rows.length]!.id });
      return;
    }
    case 6: return void (await s.cmd('saveGame', {}));
    case 7: return void (await s.cmd('autoPick', {}));
    default: {
      await s.query('home');
      await s.query('table', {});
      await squad();
    }
  }
}

describe('önden hazırlama', () => {
  const small = { nations: [0], active: [0], background: [], light: false };
  // Altı dünya, birer sezon: arada rastgele komutlar, rastgele uzunlukta boş zamanlar; ikisinde boş zaman dilimleri de rastgele bölünür.
  const worlds: { seed: string; clubId: number; options: object; sliced: boolean }[] = [
    { seed: 'onden-1', clubId: 0, options: small, sliced: false },
    { seed: 'onden-2', clubId: 5, options: small, sliced: true },
    { seed: 'onden-3', clubId: 11, options: small, sliced: false },
    { seed: 'onden-4', clubId: 20, options: small, sliced: true },
    { seed: 'onden-5', clubId: 2, options: { nations: [0, 1], active: [0], background: [], light: true }, sliced: false },
    { seed: 'onden-6', clubId: 7, options: { nations: [0, 1, 2], active: [0, 1], background: [], light: true }, sliced: true },
  ];
  it.each(worlds)('$seed: hazırlıkla ve hazırlıksız her durakta aynı dünya', async ({ seed, clubId, options, sliced }) => {
    const roll = dice(clubId * 977 + 13);
    let tick = 0;
    const plain = open(false);
    const ahead = open(true, sliced ? { clock: () => (tick += roll(20)) } : {});
    const both = [plain, ahead];
    for (const s of both) await s.cmd('newGame', { seed, managerName: 'Ayşe', clubId, ...options });
    const start = (await plain.query<ShellView>('shell')).date.dayNumber;
    let used = 0;
    for (let round = 0; ; round++) {
      const shell = await plain.query<ShellView>('shell');
      if (shell.date.dayNumber - start > 372) break;
      for (let i = roll(3); i > 0; i--) {
        await ahead.idle(roll(6));
        const [pick, n] = [roll(11), roll(1000)];
        // Reddedilen komut da (ör. liste dolu) iki sunucuda aynı biçimde reddedilir.
        const [a, b] = await Promise.all(both.map((s) => meddle(s, pick, n).then(() => 'oldu', (error: Error) => error.message)));
        expect(b).toBe(a);
      }
      await ahead.idle(roll(4) === 0 ? roll(5) : 200);
      const before = ahead.game();
      if (shell.pending === 'match') for (const s of both) await s.cmd('matchFinish', {});
      else if (shell.pending === 'seasonEnd') for (const s of both) await s.cmd('ackSeasonEnd', {});
      else if (shell.pending === 'fired') break;
      else {
        const [a, b] = [await plain.cmd('advance', { maxDays: 7 }), await ahead.cmd('advance', { maxDays: 7 })];
        expect(b).toEqual(a);
        if (ahead.game() !== before) used++;
      }
      const path = difference(plain.game(), ahead.game());
      if (path !== null) expect.fail(`${seed}: ${round}. turda dünyalar ayrıldı: ${path}`);
    }
    expect(await ahead.hash()).toBe(await plain.hash());
    // Hazırlık gerçekten kullanıldı: oyun nesnesi hazırlanmış dünyayla değişti.
    expect(used).toBeGreaterThan(20);
  }, 240_000);

  it('hazır günler ilerleme çubuğunu sırayla doldurur; sonuç bütün günleri sayar', async () => {
    const s = open(true);
    await s.cmd('newGame', { seed: 'cubuk', managerName: 'x', clubId: 0, ...small });
    expect(s.jobs).toHaveLength(1);
    await s.idle(4); // kopya ve ilk günler
    s.pushes.length = 0;
    const result = await s.cmd('advance', { maxDays: 7 });
    const done = s.pushes.filter((p) => p.kind === 'progress').map((p) => p.done);
    expect(done.at(-1)).toBe(result.daysAdvanced);
    expect(done).toEqual([...done].sort((a, b) => a - b));
    expect(done.length).toBeLessThan(result.daysAdvanced);
  });

  it('sezon devri gününde çubuk günün içinde de ilerler', async () => {
    const s = open(false);
    await s.cmd('newGame', { seed: 'devir-cubuk', managerName: 'x', clubId: 0, ...small });
    const game = s.game();
    // Sezon devri yarına alınır: yılın en ağır günü tek başına ölçülür.
    game.queue = [{ day: game.today + 1, priority: 0, seq: 0, type: 'newSeason', arg: 0 }];
    s.pushes.length = 0;
    await s.cmd('advance', { maxDays: 2 });
    const done = s.pushes.flatMap((p) => (p.kind === 'progress' ? [p.done] : []));
    expect(done.filter((d) => d < 1).length).toBeGreaterThan(5);
    expect(done).toEqual([...done].sort((a, b) => a - b));
    expect(done).toContain(1);
  });

  it('kayda hazırlık değil oyuncunun günü yazılır; oyunu değiştiren komut hazırlığı atar', async () => {
    const s = open(true);
    await s.cmd('newGame', { seed: 'kayit', managerName: 'x', clubId: 0, ...small });
    await s.cmd('advance', { maxDays: 7 });
    const [hash, today] = [await s.hash(), s.game().today];
    await s.idle();
    expect(s.jobs).toHaveLength(0);
    expect(await s.hash()).toBe(hash);
    const saved = deserializeGame((await s.store.read(AUTOSAVE_SLOT_ID))!);
    expect(saved.today).toBe(today);
    // Komut hazırlığı atar, boş zamanda yeniden hazırlanır.
    await s.cmd('setTraining', { intensity: 2, focus: 1 });
    expect(s.jobs).toHaveLength(1);
    await s.cmd('loadGame', { slotId: AUTOSAVE_SLOT_ID });
    expect(await s.hash()).toBe(hash);
  });

  it('"hepsini okundu yap" hazırlanan günlerin yeni iletilerini okunmuş saymaz', async () => {
    const [plain, ahead] = [open(false), open(true)];
    for (const s of [plain, ahead]) await s.cmd('newGame', { seed: 'okundu', managerName: 'x', clubId: 0, ...small });
    let fresh = 0;
    for (let i = 0; i < 25; i++) {
      await ahead.idle();
      for (const s of [plain, ahead]) await s.cmd('markInboxRead', { id: 'all' });
      const pending = (await plain.query<ShellView>('shell')).pending;
      for (const s of [plain, ahead]) await (pending === 'match' ? s.cmd('matchFinish', {}) : s.cmd('advance', { maxDays: 7 }));
      const [a, b] = [plain, ahead].map((s) => s.game().inbox.filter((m) => !m.read).length);
      expect(b).toBe(a);
      fresh += a!;
    }
    expect(fresh).toBeGreaterThan(5);
  }, 60_000);

  it('uygulama gizlenince durur, sonraki istekle sürer; boşa giden hazırlık seyrekleşir', async () => {
    const s = open(true);
    await s.cmd('newGame', { seed: 'gizli', managerName: 'x', clubId: 0, ...small });
    await s.cmd('autosave', {});
    // Arayüz, kaydın bildirimine kayıt listesini sorarak karşılık verir: oyuncu dönmüş sayılmaz.
    await s.cmd('listSlots', {});
    await s.idle();
    expect(s.jobs).toHaveLength(0);
    await s.query('shell');
    expect(s.jobs).toHaveLength(1);
    // Üst üste atılan hazırlık: çeyrek saniyelik sessizlik artık yetmez.
    for (let i = 0; i < 4; i++) {
      await s.idle();
      await s.cmd('setTraining', { intensity: i % 3, focus: 0 });
    }
    await s.idle(3, 300);
    const waited = s.game();
    await s.cmd('advance', { maxDays: 1 });
    expect(s.game()).toBe(waited);
  });

  it('hazırlanan günde hata olursa yarım gün devredilmez, hazırlık yinelenmez', () => {
    const game = createGame({ seed: 'hata', managerName: 'x', clubId: 0, ...small });
    let calls = 0;
    let broken = false;
    const ahead = new Ahead(() => {
      if (broken && ++calls === 2) throw new Error('gün yarıda kaldı');
      return 0;
    });
    ahead.step(game, 7, 1000);
    ahead.step(game, 7, 1000);
    expect(ahead.world(game)!.today).toBe(game.today + 1);
    broken = true;
    ahead.step(game, 7, 1000);
    expect(calls).toBe(2);
    expect(ahead.pending(game)).toBe(false);
    expect(ahead.world(game)).toBeNull();
    expect(ahead.take(game, 7)).toBeNull();
  });

  /** Saati her soruşta 30 ms atlatan kurulum: boş zamanın her dilimi kaydın tek bir parçasını yazar. */
  const slow = () => {
    let tick = 0;
    return open(true, { clock: () => (tick += 30) });
  };
  const partial = (s: Host) => (s.host as unknown as { saving: object | null }).saving !== null;

  it('kayıt yazılırken okunan iletiler kayda okunmuş geçer', async () => {
    for (const parts of [1, 4, 8]) {
      const s = slow();
      await s.cmd('newGame', { seed: 'okundu-kayit', managerName: 'x', clubId: 0, ...small });
      await s.cmd('advance', { maxDays: 7 });
      expect(s.game().inbox.some((m) => !m.read)).toBe(true);
      for (let i = 0; i < 400 && !partial(s); i++) await s.idle(1, 250);
      await s.idle(parts, 250);
      expect(partial(s)).toBe(true);
      await s.cmd('markInboxRead', { id: 'all' });
      await s.idle(400);
      const saved = deserializeGame((await s.store.read(AUTOSAVE_SLOT_ID))!);
      expect(saved.inbox.length).toBe(s.game().inbox.length);
      expect(saved.inbox.every((m) => m.read)).toBe(true);
    }
  });

  it('komutlar hiç kesilmese de kayıt sonunda yazılır (canlı maçın adımları yarım metni atar)', async () => {
    const s = slow();
    await s.cmd('newGame', { seed: 'kesintisiz', managerName: 'x', clubId: 0, ...small });
    await s.cmd('advance', { maxDays: 7 });
    let rounds = 0;
    while ((await s.store.list()).length === 0 && rounds < 60) {
      await s.cmd('setTraining', { intensity: rounds % 3, focus: 0 });
      await s.idle(2, 225);
      rounds++;
    }
    expect(rounds * 450).toBeGreaterThan(4_000);
    expect(rounds * 450).toBeLessThan(10_000);
  });

  it('sezon devri ve bekleyen maç önden başlatılmaz', () => {
    const game = createGame({ seed: 'devir', managerName: 'x', clubId: 0, ...small });
    expect(Ahead.useful(game)).toBe(true);
    game.queue.push({ day: game.today + 1, priority: 0, seq: 9_999_999, type: 'newSeason', arg: 0 });
    expect(Ahead.useful(game)).toBe(false);
    game.queue.pop();
    game.pending = { kind: 'fired' };
    expect(Ahead.useful(game)).toBe(false);
  });

  it('gerçek ad kipinde açık kalan gösterim oyuna, hazırlığa ve kayda sızmaz', async () => {
    const pack = fakeNamePack(withOuter(OUTER_NATIONS));
    const [plain, ahead] = [open(false), open(true, { names: new MemoryNameStore(), embeddedNames: async () => pack })];
    for (const s of [plain, ahead]) await s.cmd('newGame', { seed: 'gosterim', managerName: 'x', clubId: 0, ...small });
    for (let i = 0; i < 12; i++) {
      expect((await ahead.query<ShellView>('shell')).club.name.startsWith('Zz')).toBe(true);
      expect((await ahead.query<SquadView>('squad')).players.some((p) => p.last.startsWith('Zz'))).toBe(true);
      await ahead.idle(i % 3 === 0 ? 3 : 200);
      await ahead.query('home');
      const pending = (await plain.query<ShellView>('shell')).pending;
      for (const s of [plain, ahead]) await (pending === 'match' ? s.cmd('matchFinish', {}) : s.cmd('advance', { maxDays: 7 }));
      await ahead.query('squad');
      expect(await ahead.hash()).toBe(await plain.hash());
    }
    await ahead.query('squad');
    await ahead.idle();
    expect(JSON.stringify(await ahead.store.read(AUTOSAVE_SLOT_ID))).not.toContain('Zz');
  }, 60_000);
});
