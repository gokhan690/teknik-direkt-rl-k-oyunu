import { beforeAll, describe, expect, it } from 'vitest';
import { cloneTree } from '../core/clone';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { playerKey } from '../datapack/localCalibration';
import { deserializeGame, serializeGame } from '../save/save';
import { advance } from '../sim/advance';
import { demoteToReserve } from '../youth/reserve';
import { hashGame, QUERY_TYPES, runQuery, type QueryType } from '../sim/queries';
import { newGame, playToFirstMatch } from '../testkit';
import type { GameState } from '../model/state';
import { fullName } from '../views/common';
import { displayClubText } from './active';
import { NameBook } from './book';
import { fakeNamePack } from './fakePack';
import { validateNamePack } from './namePack';

const MARK = 'Zz';

function makeBook(options: Parameters<typeof fakeNamePack>[1] = {}): NameBook {
  return new NameBook(validateNamePack(fakeNamePack(DEFAULT_PACK, options)).pack, DEFAULT_PACK);
}

let state: GameState;
let book: NameBook;

beforeAll(() => {
  state = newGame('isim-defteri', 0);
  book = makeBook();
});

describe('isim defteri: çözümleme', () => {
  it('eşlenen oyuncu gerçek adla, üretilen oyuncu kurgusal adla görünür; sorgu bitince geri yazılır', () => {
    const mapped = state.players.find((p) => p.data?.key);
    const generated = state.players.find((p) => !p.data);
    expect(mapped && generated).toBeTruthy();
    const before = { first: mapped!.first, last: mapped!.last, gFirst: generated!.first, gLast: generated!.last };
    book.withDisplay(state, () => {
      expect(mapped!.first).toBe(`${MARK}${before.first}`);
      expect(mapped!.last).toBe(`${MARK}${before.last}`);
      expect(generated!.first).toBe(before.gFirst);
      expect(generated!.last).toBe(before.gLast);
    });
    expect(mapped!.first).toBe(before.first);
    expect(mapped!.last).toBe(before.last);
  });

  it('hata fırlatılsa da her şeyi geri yazar', () => {
    const p = state.players.find((x) => x.data?.key)!;
    const club = state.clubs[0]!;
    const names = [p.first, club.name];
    expect(() => book.withDisplay(state, () => { throw new Error('x'); })).toThrow('x');
    expect([p.first, club.name]).toEqual(names);
    expect(runQuery(state, 'shell').club.name).toBe(club.name);
  });

  it('paketteki ham kulüp adı (biyografi kariyer satırı) gösterimde gerçek ada çevrilir; bilinmeyen ad olduğu gibi kalır', () => {
    const club = state.clubs.find((c) => c.id !== state.user.clubId)!;
    const fictional = club.name;
    book.withDisplay(state, () => {
      expect(displayClubText(fictional)).toBe(`${MARK}${fictional}`);
      expect(displayClubText('Hiç Olmayan Kulüp')).toBe('Hiç Olmayan Kulüp');
    });
    expect(displayClubText(fictional)).toBe(fictional);
  });

  it('kulüp, lig, stadyum ve hoca adları: kulüp ve lig gerçek; stadyum kulüp kaydından; hoca yalnız başlangıç görevinde', () => {
    const club = state.clubs.find((c) => c.id !== state.user.clubId)!;
    const fictionalClub = club.name;
    const league = state.comps[club.comp]!;
    const fictionalLeague = league.name;
    const manager = state.managers.find((m) => m.id === club.manager)!;
    const fictionalManager = `${manager.first} ${manager.last}`;
    const free = state.managers.find((m) => m.clubId === null)!;
    book.withDisplay(state, () => {
      expect(club.name).toBe(`${MARK}${fictionalClub}`);
      expect(league.name).toBe(`${MARK} ${fictionalLeague}`);
      expect(manager.first).toBe(`${MARK}Hoca`);
      expect(manager.last).toBe(`${MARK}${fictionalClub}`);
      expect(free.first).not.toContain(MARK);
      const view = runQuery(state, 'club', { id: club.id });
      expect(view.ground).toBe(`${MARK} Arena ${fictionalClub}`);
      expect(view.president).toBe('');
      expect(view.club.name).toBe(`${MARK}${fictionalClub}`);
    });
    expect(`${manager.first} ${manager.last}`).toBe(fictionalManager);
    expect(runQuery(state, 'club', { id: club.id }).ground).not.toContain(MARK);
  });

  it('hoca değişince (başlangıç görevi bitince) yeni hoca kurgusal kalır; eski eşleşme oturum boyunca korunur', () => {
    const g = newGame('hoca-degisimi', 0);
    const b = makeBook();
    const club = g.clubs.find((c) => c.id !== g.user.clubId)!;
    const old = g.managers.find((m) => m.id === club.manager)!;
    b.withDisplay(g, () => expect(old.first).toBe(`${MARK}Hoca`));
    // Görevden alınmış gibi: kulüpten ayrılır, başlangıç gününden sonra bir güne taşınır.
    old.clubId = null;
    club.manager = null;
    old.since = g.today + 3;
    b.withDisplay(g, () => expect(old.first).toBe(`${MARK}Hoca`));
    const fresh = g.managers.find((m) => m.clubId === null && m !== old)!;
    b.withDisplay(g, () => expect(fresh.first).not.toContain(MARK));
  });

  it('paketle eşleşmeyen kayıt kurgusal kalır: boş paket, kısmi paket, yanlış anahtar', () => {
    const partial = makeBook({ maxPlayers: 3 });
    // Paket oyuncuları A takımda, rezervde ya da U19 listesinde olabilir: isim katmanı üçünü de kapsar.
    const p = [...state.players, ...state.clubs.flatMap((c) => [...c.u19, ...c.reserve])].filter((x) => x.data?.key);
    let marked = 0;
    partial.withDisplay(state, () => { marked = p.filter((x) => x.first.startsWith(MARK)).length; });
    expect(marked).toBe(3);
    const none = new NameBook(validateNamePack({
      surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', oyuncular: { h0000000000000000: { ad: 'Yok', soyad: 'Yok' } },
    }).pack, DEFAULT_PACK);
    const names = p.map((x) => x.first);
    none.withDisplay(state, () => expect(p.map((x) => x.first)).toEqual(names));
  });

  it('özel paketle başlayan kariyerde uygulanmaz', () => {
    const custom = newGame('ozel-paket', 0);
    custom.pack = DEFAULT_PACK;
    const p = custom.players.find((x) => x.data?.key)!;
    const first = p.first;
    book.withDisplay(custom, () => expect(p.first).toBe(first));
    expect(book.worldMatch(custom).players.matched).toBe(0);
  });

  it('dünya sayımı: tanınan ve dünyada bulunan kayıtlar', () => {
    const m = book.worldMatch(state);
    expect(m.players.matched).toBe(m.players.present);
    expect(m.players.matched).toBeGreaterThan(500);
    expect(m.clubs).toEqual({ matched: 36, present: 36 });
    expect(m.coaches.matched).toBeGreaterThan(30);
    expect(m.leagues.matched).toBe(2);
    expect(m.stadiums.matched).toBe(36);
  });

  it('gelen kutusu ve haber parametreleri kimlikle çevrilir; kullanıcının adına dokunulmaz; belirsiz ad çevrilmez', () => {
    const g = newGame('pisirilmis', 0);
    const b = makeBook();
    const club = g.clubs[g.user.clubId]!;
    const welcome = g.inbox.find((i) => i.key === 'inbox.welcome')!;
    expect(welcome.params.club).toBe(club.name);
    const players = g.players.filter((p) => p.data?.key);
    const a = players[0]!;
    const c = players[1]!;
    g.inbox.push({ id: 9001, day: g.today, key: 'inbox.recovered', params: { player: `${a.first} ${a.last}`, who: g.meta.managerName, list: `${club.name}, ${c.first} ${c.last}` }, read: false, ref: null });
    // Çakışma: aynı kurgusal adı taşıyan ikinci oyuncu → belirsiz, çevrilmez.
    const twin = g.players.find((p) => !p.data)!;
    twin.first = c.first;
    twin.last = c.last;
    b.withDisplay(g, () => {
      const item = g.inbox.find((i) => i.id === 9001)!;
      expect(item.params.player).toBe(`${MARK}${a.first.replace(MARK, '')} ${MARK}${a.last.replace(MARK, '')}`);
      expect(item.params.who).toBe(g.meta.managerName);
      expect(item.params.list).toBe(`${MARK}${club.name.replace(MARK, '')}, ${c.first.replace(MARK, '')} ${c.last.replace(MARK, '')}`.replace(`${MARK}${c.first.replace(MARK, '')}`, c.first.replace(MARK, '')));
      expect(g.inbox.find((i) => i.key === 'inbox.welcome')!.params.club).toBe(club.name);
    });
    const item = g.inbox.find((i) => i.id === 9001)!;
    expect(item.params.player).toBe(`${a.first} ${a.last}`);
  });

  it('dünyadan çıkan (emekli) paket oyuncusunun pişmiş adı paketten çevrilir; ad havuzundan üretilebilecek ad çevrilmez', () => {
    const g = newGame('emekli-ad', 0);
    const b = makeBook();
    const gone = g.players.filter((p) => p.data?.key && p.clubId !== g.user.clubId)[0]!;
    const name = `${gone.first} ${gone.last}`;
    g.players.splice(g.players.indexOf(gone), 1);
    g.inbox.push({ id: 9101, day: g.today, key: 'inbox.retired', params: { player: name }, read: false, ref: { t: 'player', id: gone.id } });
    g.records.push({ key: 'seasonGoals', value: 40, name, club: '', season: 1 });
    b.withDisplay(g, () => {
      const item = g.inbox.find((i) => i.id === 9101)!;
      expect(item.params.player).toBe(`${MARK}${gone.first} ${MARK}${gone.last}`);
      expect(g.records[g.records.length - 1]!.name).toBe(`${MARK}${gone.first} ${MARK}${gone.last}`);
    });
    expect(g.inbox.find((i) => i.id === 9101)!.params.player).toBe(name);
    // Aynı ad ad havuzlarından da üretilebiliyorsa (emekli üretilmiş oyuncu olabilir) çevrilmez.
    const base = JSON.parse(JSON.stringify(DEFAULT_PACK)) as typeof DEFAULT_PACK;
    base.nations[0]!.firstNames.push(gone.first);
    base.nations[0]!.lastNames.push(gone.last);
    const guarded = new NameBook(validateNamePack(fakeNamePack(DEFAULT_PACK)).pack, base);
    guarded.withDisplay(g, () => {
      expect(g.clubs[0]!.name.startsWith(MARK)).toBe(true); // gösterim etkin
      expect(g.inbox.find((i) => i.id === 9101)!.params.player).toBe(name);
    });
  });

  it('kullanıcının yönetici adı bir oyuncu adıyla aynı olsa da çevrilmez', () => {
    const g = newGame('ayni-ad', 0);
    const b = makeBook();
    const p = g.players.find((x) => x.data?.key)!;
    g.meta.managerName = `${p.first} ${p.last}`;
    g.inbox.push({ id: 9002, day: g.today, key: 'inbox.newJob', params: { manager: g.meta.managerName }, read: false, ref: null });
    b.withDisplay(g, () => expect(g.inbox.find((i) => i.id === 9002)!.params.manager).toBe(g.meta.managerName));
  });
});

describe('isim defteri: tek sözcüklü ad (ad alanı yok, sözcük soyad alanında)', () => {
  function monoBook(g: GameState, who: number): NameBook {
    const raw = JSON.parse(JSON.stringify(fakeNamePack(DEFAULT_PACK, {}))) as { oyuncular: Record<string, { ad?: string; soyad: string }> };
    const key = playerKey(g.players.find((p) => p.id === who)!.data!.key);
    raw.oyuncular[key] = { soyad: 'Zztekad' };
    return new NameBook(validateNamePack(raw).pack, DEFAULT_PACK);
  }

  it('bütün gösterim yollarında ara boşluk ve nokta kalmaz: tam ad, kadro satırı, gelen kutusu parametresi, kısa gösterim', () => {
    const g = newGame('tek-sozcuk', 0);
    const p = g.players.find((x) => x.clubId === g.user.clubId && x.data?.key)!;
    const fictional = `${p.first} ${p.last}`;
    g.inbox.push({ id: 9100, day: g.today, key: 'inbox.recovered', params: { player: fictional }, read: false, ref: null });
    const b = monoBook(g, p.id);
    const hashBefore = hashGame(g);
    const bytesBefore = JSON.stringify(serializeGame(g));
    b.withDisplay(g, () => {
      expect(p.first).toBe('');
      expect(p.last).toBe('Zztekad');
      expect(fullName(p)).toBe('Zztekad');
      const row = runQuery(g, 'squad', {}).players.find((r) => r.id === p.id)!;
      expect(row.first).toBe('');
      expect(row.last).toBe('Zztekad');
      expect(g.inbox.find((i) => i.id === 9100)!.params.player).toBe('Zztekad');
      expect(JSON.stringify(runQuery(g, 'player', { id: p.id }))).toContain('Zztekad');
    });
    // gösterim yalnız görünümdür: durum, özet ve kayıt baytları değişmez, ad geri yazılır
    expect(`${p.first} ${p.last}`).toBe(fictional);
    expect(hashGame(g)).toBe(hashBefore);
    expect(JSON.stringify(serializeGame(g))).toBe(bytesBefore);
    expect(bytesBefore).not.toContain('Zztekad');
  });

  it('iki parçalı adlar yanında tek sözcüklü ad: diğer oyuncular etkilenmez', () => {
    const g = newGame('tek-sozcuk-2', 0);
    const mapped = g.players.filter((x) => x.data?.key);
    const mono = mapped[0]!;
    const other = mapped[1]!;
    const b = monoBook(g, mono.id);
    const before = `${other.first} ${other.last}`;
    b.withDisplay(g, () => {
      expect(fullName(other)).toBe(`${MARK}${other.first.replace(MARK, '')} ${MARK}${other.last.replace(MARK, '')}`);
      expect(fullName(mono)).toBe('Zztekad');
    });
    expect(`${other.first} ${other.last}`).toBe(before);
  });
});

describe('isim defteri: rezerv ve U19 listeleri', () => {
  it('rezervdeki ve U19 listesindeki eşlenen oyuncular gerçek adla görünür, üretilenler kurgusal kalır; durum, özet ve kayıt baytları değişmez', () => {
    const g = newGame('isim-rezerv', 0);
    const b = makeBook();
    // Kullanıcı kulübünden eşlenen bir oyuncu rezerve indirilir (kimliği korunur, `players` içinden çıkar).
    const user = g.clubs[g.user.clubId]!;
    const down = g.players.find((p) => p.clubId === user.id && p.data?.key && p.id === user.squad[user.squad.length - 1])
      ?? g.players.find((p) => p.clubId === user.id && p.data?.key)!;
    demoteToReserve(g, user, down);
    expect(user.reserve).toContain(down);
    const reserve = g.clubs.flatMap((c) => c.reserve);
    const u19 = g.clubs.flatMap((c) => c.u19);
    const keyedReserve = reserve.filter((p) => p.data?.key);
    const generated = [...reserve, ...u19].filter((p) => !p.data?.key);
    expect(keyedReserve.length).toBeGreaterThan(5);
    expect(generated.length).toBeGreaterThan(5);
    const names = (list: typeof reserve) => list.map((p) => `${p.first} ${p.last}`);
    const before = { reserve: names(keyedReserve), generated: names(generated) };
    const hashBefore = hashGame(g);
    const bytesBefore = JSON.stringify(serializeGame(g));
    b.withDisplay(g, () => {
      for (const p of keyedReserve) {
        expect(p.first.startsWith(MARK), `rezerv ${p.id}`).toBe(true);
        expect(p.last.startsWith(MARK)).toBe(true);
      }
      expect(names(generated)).toEqual(before.generated);
      // Kadro görünümü: rezerv satırı da gerçek adla gelir.
      const row = runQuery(g, 'squad', {}).reserveList.find((r) => r.id === down.id)!;
      expect(row.first.startsWith(MARK)).toBe(true);
    });
    // Geri alma birebir: adlar, durum özeti ve kayıt baytları.
    expect(names(keyedReserve)).toEqual(before.reserve);
    expect(names(generated)).toEqual(before.generated);
    expect(hashGame(g)).toBe(hashBefore);
    expect(JSON.stringify(serializeGame(g))).toBe(bytesBefore);
    expect(bytesBefore).not.toContain(MARK);
  });

  it('U19 listesinde paket anahtarı taşıyan oyuncu varsa o da eşlenir; rezervden A takıma çıkınca yeni kimlikle de gerçek ad görünür', () => {
    const g = newGame('isim-u19', 0);
    const b = makeBook();
    const youth = g.clubs.flatMap((c) => c.u19).filter((p) => p.data?.key);
    for (const p of youth) {
      const fictional = `${p.first} ${p.last}`;
      b.withDisplay(g, () => expect(p.first.startsWith(MARK)).toBe(true));
      expect(`${p.first} ${p.last}`).toBe(fictional);
    }
    const club = g.clubs.find((c) => c.reserve.some((p) => p.data?.key))!;
    const r = club.reserve.find((p) => p.data?.key)!;
    b.withDisplay(g, () => expect(r.first.startsWith(MARK)).toBe(true));
    // Dizin yeniden kurulur: kimlik sayacı ve liste boyları değişince eski eşleşme kalmaz.
    club.reserve = club.reserve.filter((p) => p !== r);
    b.withDisplay(g, () => expect(r.first.startsWith(MARK)).toBe(false));
  });
});

describe('isim defteri: oyun durumu ve kayıt bozulmaz', () => {
  function run(mode: 'none' | 'real'): { hash: string; bytes: string } {
    const g = newGame('ayni-tohum', 0);
    const b = makeBook();
    const view = () => { for (const t of ['shell', 'squad', 'table', 'inbox', 'news', 'player'] as const) {
      const args = t === 'player' ? { id: g.players[40]!.id } : undefined;
      if (mode === 'real') b.withDisplay(g, () => runQuery(g, t, args as never));
      else runQuery(g, t, args as never);
    } };
    view();
    for (let i = 0; i < 6; i++) {
      advance(g, { maxDays: 10 });
      view();
      if (g.pending) break;
    }
    return { hash: hashGame(g), bytes: JSON.stringify(serializeGame(g)) };
  }

  it('aynı tohum + aynı komutlar: paket yok / paket + gerçek mod → aynı özet ve aynı kayıt baytları', () => {
    const plain = run('none');
    const real = run('real');
    expect(real.hash).toBe(plain.hash);
    expect(real.bytes).toBe(plain.bytes);
  });

  it('gerçek mod açıkken seri hale getirilen oyun uydurma paketteki hiçbir adı içermez', () => {
    const g = newGame('kayit-baytlari', 0);
    const b = makeBook();
    playToFirstMatch(g);
    b.withDisplay(g, () => { runQuery(g, 'squad'); runQuery(g, 'inbox'); });
    const bytes = JSON.stringify(serializeGame(g));
    expect(bytes).not.toContain(MARK);
    // Duyarlılık: gösterim İÇİNDE seri hale getirilirse gerçek ad görülür (test gerçekten ayırt eder).
    let inside = '';
    b.withDisplay(g, () => { inside = JSON.stringify(serializeGame(g)); });
    expect(inside).toContain(MARK);
    // Eski kariyer: kayıttan açılır, mod değişimi göç gerektirmez.
    const reopened = deserializeGame(serializeGame(g));
    b.withDisplay(reopened, () => expect(runQuery(reopened, 'shell').club.name).toContain(MARK));
    expect(runQuery(reopened, 'shell').club.name).not.toContain(MARK);
  });

  it('debug (durum özeti) sorgusu gösterim dışında hesaplanır: özet iki modda aynı', () => {
    const g = newGame('debug-ozeti', 0);
    expect(hashGame(g)).toBe(runQuery(g, 'debug').stateHash);
  });
});

/** Sıralamaya ve dizi sırasına bakmadan karşılaştırma için: nesne anahtarları ve dizi elemanları kanonik sıraya girer. */
function canon(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canon).map((v) => JSON.stringify(v)).sort();
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const key of Object.keys(value).sort()) out[key] = canon((value as Record<string, unknown>)[key]);
    return out;
  }
  return value;
}

/** A takım + serbestler + her kulübün U19 ve rezerv listeleri. */
const everyone = (g: GameState) => [...g.players, ...g.clubs.flatMap((c) => [...c.u19, ...c.reserve])];

describe('isim defteri: bütün sorgularda yapı eşitliği', () => {
  it('her sorgu gerçek modda, gerçek adlar kurgusala geri çevrilince kurgusal modla aynı yapıyı verir', () => {
    const g = newGame('esitlik', 0);
    const b = makeBook();
    playToFirstMatch(g);
    advance(g, { maxDays: 20 });
    // Çevirilecek adlar: gerçek metin → kurgusal metin (uzun olan önce).
    const pairs: [string, string][] = [];
    const managerFull = g.managers.map((m) => `${m.first} ${m.last}`);
    b.withDisplay(g, () => {
      for (const p of everyone(g)) if (p.first.startsWith(MARK)) pairs.push([p.first, p.first.slice(MARK.length)], [p.last, p.last.slice(MARK.length)]);
      g.managers.forEach((m, i) => pairs.push([`${m.first} ${m.last}`, managerFull[i]!]));
    });
    const fict = new Map<string, string>();
    for (const [real, f] of pairs) fict.set(real, f);
    for (const c of g.clubs) { fict.set(`${MARK}${c.name}`, c.name); fict.set(`${MARK}${c.short}`, c.short); fict.set(`${MARK} Arena ${c.name}`, ''); }
    for (const c of g.comps) { fict.set(`${MARK} ${c.name}`, c.name); fict.set(`${MARK}${c.short}`, c.short); }
    const tokens = [...fict.keys()].sort((x, y) => y.length - x.length);
    const back = (json: string): string => {
      let out = json;
      for (const t of tokens) out = out.split(t).join(fict.get(t)!);
      return out;
    };
    const stripGround = (v: unknown): unknown => JSON.parse(JSON.stringify(v, (k, val) => (k === 'ground' || k === 'president' || k === 'code' ? undefined : val)));
    const player = g.players.find((p) => p.clubId === g.user.clubId)!;
    const args: Partial<Record<QueryType, object>> = {
      squad: {}, player: { id: player.id }, search: {}, wageInfo: { id: player.id }, table: {}, fixtures: {}, stats: {}, club: {}, cup: {}, match: {}, intl: {}, seasonSummary: {},
    };
    const failures: string[] = [];
    let compared = 0;
    for (const type of QUERY_TYPES) {
      if (type === 'debug') continue;
      let fictional: unknown;
      try {
        fictional = JSON.parse(JSON.stringify(runQuery(g, type, args[type] as never) ?? null));
      } catch {
        continue;
      }
      const real = b.withDisplay(g, () => JSON.parse(JSON.stringify(runQuery(g, type, args[type] as never) ?? null)) as unknown);
      const restored = stripGround(JSON.parse(back(JSON.stringify(real))));
      compared++;
      const want = JSON.stringify(canon(stripGround(fictional)));
      const got = JSON.stringify(canon(restored));
      if (want !== got) {
        failures.push(type);
      }
    }
    expect(compared).toBeGreaterThan(25);
    expect(failures).toEqual([]);

    // Sızıntı denetimi: gerçek moddaki hiçbir görünümde eşlenmiş varlığın KURGUSAL adı kalmaz.
    const fictFull: string[] = [];
    const fictPairs: string[] = [];
    for (const p of everyone(g)) {
      if (!p.data?.key) continue;
      fictFull.push(`${p.first} ${p.last}`);
      fictPairs.push(`"first":"${p.first}","last":"${p.last}"`);
    }
    const leaks: string[] = [];
    for (const type of QUERY_TYPES) {
      if (type === 'debug') continue;
      let json: string;
      try {
        json = b.withDisplay(g, () => JSON.stringify(runQuery(g, type, args[type] as never) ?? null));
      } catch {
        continue;
      }
      for (const full of fictFull) if (json.includes(`"${full}"`) || json.includes(`${full} `) || json.includes(` ${full}`)) leaks.push(`${type}: ${full}`);
      for (const pair of fictPairs) if (json.includes(pair)) leaks.push(`${type}: ${pair}`);
      for (const c of g.clubs) {
        if (new RegExp(`"(name|short|compName|clubName)":"${c.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`).test(json)) leaks.push(`${type}: club ${c.name}`);
      }
    }
    expect(leaks.slice(0, 10)).toEqual([]);
    // Duyarlılık: gösterimsiz sorguda aynı denetim sızıntı bulur.
    const plain = JSON.stringify(runQuery(g, 'squad'));
    expect(fictPairs.some((pair) => plain.includes(pair))).toBe(true);
  });
});

describe('isim defteri: dünyadan bağımsız yardımcılar', () => {
  it('kupa adları: ulusal kupalar ülke adıyla, kıta kupaları ülkesiz', () => {
    const cups = book.cupNames();
    expect(cups['0|Türkiye']).toBe(`${MARK} Türkiye Ulusal Kupası`);
    expect(cups['2|']).toBe(`${MARK} Kıta Şampiyonlar`);
    // Üç Avrupa kupası, üç kıta kupası (Asya, Güney ve Kuzey Amerika) ve ulusal kupalar.
    expect(Object.keys(cups).length).toBe(24);
    for (const kind of [7, 8, 9]) expect(cups[`${kind}|`], String(kind)).toBeDefined();
  });

  it('kayıt yuvası kulüp etiketi: tek bir pakete ait ad gerçeğe, bilinmeyen ad aynen çevrilir', () => {
    const real = DEFAULT_PACK.nations[0]!.leagues[0]!.teams![0]!.name;
    expect(book.slotClub(real)).toBe(`${MARK}${real}`);
    expect(book.slotClub('Bilinmeyen Kulüp')).toBe('Bilinmeyen Kulüp');
    expect(book.slotClub('')).toBe('');
  });

  it('yeni oyun kulüp listesi (ClubChoice): paketteki kulüp ve lig adları gerçeğe çevrilir, sıra ve kimlik korunur', () => {
    const t = DEFAULT_PACK.nations[0]!;
    const team = t.leagues[0]!.teams![0]!;
    const rows = [
      { id: 0, name: team.name, compName: t.leagues[0]!.name, tier: 1, nationCode: t.code },
      { id: 1, name: 'Üretilmiş FK', compName: t.leagues[0]!.name, tier: 1, nationCode: t.code },
    ];
    const out = book.clubChoices(rows);
    expect(out[0]).toEqual({ ...rows[0], name: `${MARK}${team.name}`, compName: `${MARK} ${t.leagues[0]!.name}` });
    expect(out[1]!.name).toBe('Üretilmiş FK');
    expect(rows[0]!.name).toBe(team.name);
  });
});

describe('isim defteri: açık tutulan gösterim', () => {
  it('kapatana kadar gerçek ad görünür, kapatınca kurgusal ad birebir döner; ikinci kapatış zararsızdır', () => {
    const before = hashGame(state);
    const mapped = state.players.find((p) => p.data?.key)!;
    const last = mapped.last;
    const close = book.openDisplay(state);
    expect(mapped.last).toBe(`${MARK}${last}`);
    close();
    expect(mapped.last).toBe(last);
    close();
    expect(hashGame(state)).toBe(before);
  });

  it('dünya kopyasıyla değişince eşleşmeler taşınır', () => {
    const copy = cloneTree(state);
    const own = makeBook();
    const shown = (g: GameState) => own.withDisplay(g, () => g.players.slice(0, 200).map(fullName));
    const names = shown(state);
    own.carry(state, copy);
    expect(shown(copy)).toEqual(names);
    expect(hashGame(copy)).toBe(hashGame(state));
  });
});
