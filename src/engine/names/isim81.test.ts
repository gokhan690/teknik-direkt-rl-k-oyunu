/**
 * V8.1 / ISIM81D: isim katmanının tamamlanması — resmi tam ad (`tam`), aramada gerçek/kurgusal/tam ad, komut sonuçlarının
 * çevrilmesi, kimlikle çözüm (aynı kurgusal ad iki oyuncuda), kısa ad/kod yedekleri. Gerçek ad YOKTUR: paket uydurma ("Zz" işaretli).
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { playerKey } from '../datapack/localCalibration';
import type { GameState } from '../model/state';
import { hashGame, runQuery } from '../sim/queries';
import { serializeGame } from '../save/save';
import { createGame } from '../sim/newGame';
import { newGame, playToFirstMatch } from '../testkit';
import { finishUserMatch, startUserMatch, stepUserMatch } from '../sim/userMatch';
import type { ReportView } from '../views/matchView';
import type { PlayerView } from '../views/squad';
import type { ClubView } from '../views/comp';
import type { SearchView } from '../views/squad';
import { NameBook } from './book';
import { fakeNamePack } from './fakePack';
import { validateNamePack } from './namePack';

const MARK = 'Zz';

function makeBook(options: Parameters<typeof fakeNamePack>[1] = {}): NameBook {
  return new NameBook(validateNamePack(fakeNamePack(DEFAULT_PACK, options)).pack, DEFAULT_PACK);
}

describe('isim paketi: resmi tam ad (`tam`)', () => {
  const base = (person: object) => ({
    surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: 't',
    oyuncular: { h0123456789abcdef: person },
  });

  it('geçerli tam ad saklanır; eski paket (tam yok) geçerlidir', () => {
    const withFull = validateNamePack(base({ ad: 'Aa', soyad: 'Bb', tam: '  Aa  Cc Bb ' })).pack.oyuncular.h0123456789abcdef;
    expect(withFull).toEqual({ ad: 'Aa', soyad: 'Bb', tam: 'Aa Cc Bb' });
    const old = validateNamePack(base({ ad: 'Aa', soyad: 'Bb' })).pack.oyuncular.h0123456789abcdef;
    expect(old).toEqual({ ad: 'Aa', soyad: 'Bb' });
  });

  it('geçersiz tam ad kaydı düşürmez, yalnız tam yok sayılır; bilinen adla aynı olan tam yazılmaz', () => {
    for (const bad of ['x'.repeat(101), '{{x}}', '$t(a)', '', 5, {}]) {
      const { pack, counts } = validateNamePack(base({ ad: 'Aa', soyad: 'Bb', tam: bad }));
      expect(pack.oyuncular.h0123456789abcdef).toEqual({ ad: 'Aa', soyad: 'Bb' });
      expect(counts.skipped).toBe(0);
    }
    expect(validateNamePack(base({ ad: 'Aa', soyad: 'Bb', tam: 'Aa Bb' })).pack.oyuncular.h0123456789abcdef).toEqual({ ad: 'Aa', soyad: 'Bb' });
    // Tek sözcüklü bilinen ad: sözcük soyad'da, tam ad ondan uzun.
    expect(validateNamePack(base({ soyad: 'Bb', tam: 'Aa Cc Bb' })).pack.oyuncular.h0123456789abcdef).toEqual({ ad: '', soyad: 'Bb', tam: 'Aa Cc Bb' });
    // 100 karakter sınırdır, geçerlidir.
    expect(validateNamePack(base({ ad: 'Aa', soyad: 'Bb', tam: 'y'.repeat(100) })).pack.oyuncular.h0123456789abcdef!.tam).toHaveLength(100);
  });

  it('hoca kaydında da tam ad geçerlidir', () => {
    const raw = { surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', hocalar: { k0123456789abcdef: { ad: 'Aa', soyad: 'Bb', tam: 'Aa Cc Bb' } } };
    expect(validateNamePack(raw).pack.hocalar.k0123456789abcdef).toEqual({ ad: 'Aa', soyad: 'Bb', tam: 'Aa Cc Bb' });
  });
});

describe('isim katmanı: tam ad görünümü, arama, komut sonuçları', () => {
  let g: GameState;
  let book: NameBook;
  let plainBook: NameBook;

  beforeAll(() => {
    g = newGame('isim81', 0);
    book = makeBook({ full: true });
    plainBook = makeBook();
  });

  const named = () => g.players.filter((p) => p.data?.key && p.clubId !== g.user.clubId && p.clubId !== null);

  it('oyuncu profili: gerçek modda ve paket verdiyse fullName; kurgusal modda ve tam yoksa yok', () => {
    const p = named()[0]!;
    const fictional = runQuery(g, 'player', { id: p.id }) as PlayerView;
    expect(fictional.fullName).toBeUndefined();
    const real = book.withDisplay(g, () => runQuery(g, 'player', { id: p.id }) as PlayerView);
    expect(real.first.startsWith(MARK)).toBe(true);
    expect(real.fullName).toBe(`${MARK}${p.first} Resmi ${p.last} Tam`);
    const noTam = plainBook.withDisplay(g, () => runQuery(g, 'player', { id: p.id }) as PlayerView);
    expect(noTam.first.startsWith(MARK)).toBe(true);
    expect(noTam.fullName).toBeUndefined();
    // Eşleşmeyen (paketsiz) oyuncu: kurgusal, tam yok.
    const generated = g.players.find((x) => !x.data)!;
    const view = book.withDisplay(g, () => runQuery(g, 'player', { id: generated.id }) as PlayerView);
    expect(view.first).toBe(generated.first);
    expect(view.fullName).toBeUndefined();
  });

  it('hoca: kulüp görünümünde fullName (rakip kulüpte), kurgusal modda yok', () => {
    const rival = g.clubs.find((c) => c.id !== g.user.clubId && g.managers.some((m) => m.id === c.manager && m.since === g.meta.startDay))!;
    const fict = runQuery(g, 'club', { id: rival.id }) as ClubView;
    expect(fict.manager?.fullName).toBeUndefined();
    const real = book.withDisplay(g, () => runQuery(g, 'club', { id: rival.id }) as ClubView);
    expect(real.manager?.name.startsWith(MARK)).toBe(true);
    expect(real.manager?.fullName).toBe(`${MARK}Hoca Resmi ${rival.name}`);
    // Tek sözcüklü ad başında boşluk bırakmaz.
    expect(real.manager!.name).toBe(real.manager!.name.trim());
  });

  it('arama: gerçek mod gerçek adı, kurgusal adı, resmi tam adı bulur; kurgusal modda yalnız kurgusal', () => {
    const p = named().find((x) => x.last.length > 3)!;
    const search = (b: NameBook | null, text: string) => {
      const run = () => (runQuery(g, 'search', { text, limit: 100 }) as SearchView).rows.map((r) => r.id);
      return b === null ? run() : b.withDisplay(g, run);
    };
    // Kurgusal mod: kurgusal ad bulunur, işaretli gerçek ad bulunmaz.
    expect(search(null, `${p.first} ${p.last}`)).toContain(p.id);
    expect(search(null, `${MARK}${p.last}`)).not.toContain(p.id);
    // Gerçek mod: gerçek ad, kurgusal ad ve tam ad.
    expect(search(book, `${MARK}${p.last}`)).toContain(p.id);
    expect(search(book, `${p.first} ${p.last}`)).toContain(p.id);
    expect(search(book, 'Resmi')).toContain(p.id);
    expect(search(book, `${MARK}${p.first} Resmi ${p.last} Tam`)).toContain(p.id);
    // Tam adı olmayan pakette "Resmi" hiçbir oyuncuyu bulmaz.
    expect(search(plainBook, 'Resmi')).toEqual([]);
    // Büyük/küçük harf ve Türkçe katlama: "I"/"İ", aksan.
    expect(search(book, `${MARK}${p.last}`.toLocaleUpperCase('tr'))).toContain(p.id);
    expect(search(book, `${MARK}${p.last}`.toLocaleLowerCase('tr'))).toContain(p.id);
  });

  it('arama katlaması: aksan ve noktasız ı farkı aranan adı kaçırmaz', () => {
    const p = named()[0]!;
    const orig = [p.first, p.last];
    p.first = 'Cağrı';
    p.last = 'Serné';
    try {
      const run = (text: string) => (runQuery(g, 'search', { text, limit: 100 }) as SearchView).rows.map((r) => r.id);
      expect(run('serne')).toContain(p.id);
      expect(run('SERNE')).toContain(p.id);
      expect(run('cagri')).toContain(p.id);
      expect(run('ÇAĞRI')).not.toContain(undefined);
    } finally {
      [p.first, p.last] = orig as [string, string];
    }
  });

  it('kimlikle çözüm: aynı kurgusal adı taşıyan iki oyuncuda gelen kutusu parametresi bağlı oyuncunun gerçek adına çevrilir', () => {
    const s = newGame('isim81-ikiz', 0);
    const b = makeBook();
    const [a, c] = s.players.filter((p) => p.data?.key);
    // Ortak kurgusal ad: ikinci oyuncu birincinin adını taşır → ters çözümleme belirsiz.
    c!.first = a!.first;
    c!.last = a!.last;
    s.inbox.push({ id: 9101, day: s.today, key: 'inbox.recovered', params: { player: `${a!.first} ${a!.last}` }, read: false, ref: { t: 'player', id: a!.id } });
    s.inbox.push({ id: 9102, day: s.today, key: 'inbox.recovered', params: { player: `${a!.first} ${a!.last}` }, read: false, ref: null });
    const fictionalName = `${a!.first} ${a!.last}`;
    const realName = `${MARK}${a!.first} ${MARK}${a!.last}`;
    b.withDisplay(s, () => {
      expect(s.inbox.find((i) => i.id === 9101)!.params.player).toBe(realName);
      // Bağsız kayıtta belirsiz ad çevrilmez.
      expect(s.inbox.find((i) => i.id === 9102)!.params.player).toBe(fictionalName);
    });
    expect(s.inbox.find((i) => i.id === 9101)!.params.player).toBe(fictionalName);
  });

  it('komut sonucu çevirisi: oyuncu+ad ve kulüp+ad çiftleri kimlikle; gazeteci/flips ve eşleşmeyenler dokunulmaz; durum değişmez', () => {
    const s = newGame('isim81-sonuc', 0);
    const b = makeBook();
    const p = s.players.find((x) => x.data?.key && x.clubId !== null)!;
    const club = s.clubs[p.clubId!]!;
    const generated = s.players.find((x) => !x.data)!;
    // Gazeteci adı eşlenmiş bir oyuncunun kurgusal adıyla aynı olsa bile çevrilmez.
    const other = s.players.find((x) => x.data?.key && x.id !== p.id)!;
    const jName = `${other.first} ${other.last}`;
    const before = hashGame(s);
    const outcome = {
      morale: 3,
      reactions: [{ player: p.id, name: `${p.first} ${p.last}`, delta: 2, key: 'x', group: 0 }, { player: generated.id, name: `${generated.first} ${generated.last}`, delta: 1, key: 'y', group: 0 }],
      pledge: { player: p.id, name: `${p.first} ${p.last}`, due: 5, date: null },
      flips: [jName],
      rival: { club: club.id, name: club.name, why: 1 },
    };
    const snapshot = JSON.stringify(outcome);
    const out = b.translate(s, outcome);
    expect(JSON.stringify(outcome)).toBe(snapshot);
    expect(out.reactions[0]!.name).toBe(`${MARK}${p.first} ${MARK}${p.last}`);
    expect(out.reactions[1]!.name).toBe(`${generated.first} ${generated.last}`);
    expect(out.pledge.name).toBe(out.reactions[0]!.name);
    expect(out.flips).toEqual([jName]);
    expect(out.rival.name).toBe(`${MARK}${club.name}`);
    expect(out.rival.club).toBe(club.id);
    expect(hashGame(s)).toBe(before);
    expect(p.first.startsWith(MARK)).toBe(false);
    // Özel paketle başlayan kariyerde çeviri yok.
    const custom = { ...s, pack: DEFAULT_PACK } as GameState;
    expect(b.translate(custom, outcome)).toBe(outcome);
  });

  it('adı sayıyla başlayan kulübün üç harfli kodu harflerden türetilir', () => {
    const s = newGame('isim81-rakam', 0);
    const club = s.clubs[s.user.clubId]!;
    const names = makeBook({ noShort: true, mark: '1907 ' });
    names.withDisplay(s, () => {
      expect(club.name.startsWith('1907 ')).toBe(true);
      expect(club.code).toMatch(/^\p{L}{3}$/u);
    });
  });

  it('kod türetilirken "i" yalnız Türk kulübünde "İ" olur, yabancı kulüpte "I"', () => {
    const s = createGame({ seed: 'isim81-buyuk', managerName: 'Deneme', clubId: 0, nations: [0, 1], active: [0] });
    makeBook({ noShort: true, mark: 'Virgo ' }).withDisplay(s, () => {
      const codes = (turkish: boolean) => new Set(s.clubs.filter((c) => c.name.startsWith('Virgo ') && (s.nations[c.nation]!.code === 'TUR') === turkish).map((c) => c.code));
      expect([...codes(true)]).toEqual(['VİR']);
      expect([...codes(false)]).toEqual(['VIR']);
    });
  });

  it('kısa ad ve kod pakette yoksa kurgusal kısa ad/kod KALMAZ: kısa ad gerçek ad, kod gerçek adın ilk üç harfi', () => {
    const s = newGame('isim81-kisa', 0);
    const bare = makeBook({ noShort: true });
    const club = s.clubs[s.user.clubId]!;
    const fictShort = club.short;
    const fictCode = club.code;
    const comp = s.comps.find((c) => c.kind === 'league' && c.clubs.includes(club.id))!;
    const fictComp = comp.short;
    bare.withDisplay(s, () => {
      expect(club.name.startsWith(MARK)).toBe(true);
      expect(club.short).toBe(club.name);
      expect(club.short).not.toBe(fictShort);
      expect(club.code).toBe(club.name.replace(/[^\p{L}\p{N}]/gu, '').slice(0, 3).toLocaleUpperCase('tr'));
      expect(club.code).not.toBe(fictCode);
      expect(comp.short).toBe(comp.name);
      expect(comp.short).not.toBe(fictComp);
    });
    expect(club.short).toBe(fictShort);
    expect(club.code).toBe(fictCode);
    expect(comp.short).toBe(fictComp);
  });

  it('son maç raporu: oyuncu satırlarındaki pişmiş ad gerçek modda gerçek ad; kurgusalda aynı; durum değişmez', () => {
    const s = newGame('isim81-rapor', 5);
    const b = makeBook();
    playToFirstMatch(s);
    const ms = startUserMatch(s);
    for (let k = 0; k < 40 && ms.period !== 4; k++) stepUserMatch(s, 600);
    finishUserMatch(s);
    const lines = s.lastMatch!.players.map((rp) => ({ ...rp }));
    expect(lines.length).toBeGreaterThan(10);
    const before = hashGame(s);
    const fict = runQuery(s, 'report', {}) as ReportView;
    expect(fict.players.map((p) => p.name)).toEqual(lines.map((l) => l.name));
    const fictNames = new Map(s.players.map((x) => [x.id, { first: x.first, last: x.last }]));
    const real = b.withDisplay(s, () => runQuery(s, 'report', {}) as ReportView);
    let matched = 0;
    real.players.forEach((rp, i) => {
      const pl = { ...s.players.find((x) => x.id === rp.id)!, ...fictNames.get(rp.id)! };
      if (pl.data?.key) {
        matched++;
        expect(rp.name).toBe(`${MARK}${pl.first} ${MARK}${pl.last}`);
      } else expect(rp.name).toBe(lines[i]!.name);
    });
    expect(matched).toBeGreaterThan(5);
    // Sorgu bitince pişmiş ad geri yazılır; durum özeti aynı.
    expect(s.lastMatch!.players.map((p) => p.name)).toEqual(lines.map((l) => l.name));
    expect(hashGame(s)).toBe(before);
  }, 60_000);

  it('stadyum: gerçek adı olan kulüpte pakette stadyum yoksa kurgusal stadyum adı gösterilmez; eşleşmeyen kulüpte kurgusal kalır', () => {
    const s = newGame('isim81-stadyum', 0);
    const noGround = makeBook({ extras: false });
    const id = s.user.clubId;
    const fict = runQuery(s, 'club', { id }) as ClubView;
    expect(fict.ground).not.toBe('');
    expect(noGround.withDisplay(s, () => (runQuery(s, 'club', { id }) as ClubView).ground)).toBe('');
    // Eşleşmeyen kulüp (boş paket kaydı yok): kurgusal ad kalır.
    const partial = makeBook({ extras: false });
    const p = partial.pack;
    const key = Object.keys(p.kulupler)[0]!;
    delete p.kulupler[key];
    const other = new NameBook(p, DEFAULT_PACK);
    const unmatchedClub = s.clubs.find((c) => !other.withDisplay(s, () => c.name.startsWith(MARK)))!;
    expect((other.withDisplay(s, () => runQuery(s, 'club', { id: unmatchedClub.id }) as ClubView)).ground).toBe((runQuery(s, 'club', { id: unmatchedClub.id }) as ClubView).ground);
  });

  it('paket tam ad taşıyınca kayıt baytları ve durum özeti değişmez (yalnız gösterim)', () => {
    const s = newGame('isim81-bayt', 0);
    const b = makeBook({ full: true });
    const h = hashGame(s);
    const bytes = JSON.stringify(serializeGame(s)).length;
    b.withDisplay(s, () => runQuery(s, 'squad'));
    expect(hashGame(s)).toBe(h);
    expect(JSON.stringify(serializeGame(s)).length).toBe(bytes);
  });

  it('paket anahtarı: oyuncu kaydı `playerKey` ile eşlenir (tam ad taşıyan kayıt da)', () => {
    const p = named()[0]!;
    expect(book.pack.oyuncular[playerKey(p.data!.key)]?.tam).toBeDefined();
  });
});
