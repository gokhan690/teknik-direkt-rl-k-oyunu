import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, packSquadTeams, type PackSquadPlayer } from '../datapack/schema';
import { START_YEAR } from '../sim/newGame';
import { ovrToCa } from '../player/scale';
import { createNamedPlayer, idleEstimate, namedBirth, namedPosition, type NamedSpec } from './packPlayer';

// Oyuncular UYDURMA: yalnız kuralların girdisi olan alanlar yazılır.
const today = fromYmd(START_YEAR, 7, 1);
const spec: NamedSpec = { id: 1, nation: 0, today, startYear: START_YEAR, levelCa: 100 };
const guess = (extra: Partial<PackSquadPlayer> = {}): PackSquadPlayer => ({ first: 'Deneme', last: 'Oyuncu', pos: 'M', p: 'MC', ovr: 76, est: { by: ['club', 'role'], conf: 1 }, ...extra }) as PackSquadPlayer;
const key = 'syn:deneme-oyuncu:0';
const lig = (season: number, apps: number) => ({ season, comp: 'lig', src: 'x', date: '2026-10-01', conf: 2 as const, m: { apps } });
const make = (entry: PackSquadPlayer, more: Partial<NamedSpec> = {}) => createNamedPlayer(entry, key, { ...spec, ...more }).player;

describe('doğum tarihi: yerel katman', () => {
  it('pakette tam tarihi olmayan oyuncuda kullanılır; paketin yılı ve günü birlikte biliniyorsa o önce gelir', () => {
    const layer = { born: 2007, bd: '11-05' };
    expect(namedBirth(guess(), key, START_YEAR, layer)).toBe(fromYmd(2007, 11, 5));
    expect(namedBirth(guess({ born: 1999, bd: '03-04' }), key, START_YEAR, layer)).toBe(fromYmd(1999, 3, 4));
    // Yalnız yılı yazılı kayıtta gün tahmindi: kaynaklı tam tarih onun yerine geçer.
    expect(namedBirth(guess({ born: 1999 }), key, START_YEAR, layer)).toBe(fromYmd(2007, 11, 5));
  });

  it('hiçbir kaynakta tarihi olmayan oyuncunun yaşı güncel kadroda tarihi sonradan bulunanların dağılımındadır; katmansız dünyada paketin ilk tahminidir', () => {
    for (const [layer, G] of [[null, BALANCE.world.guessAge], [undefined, BALANCE.world.firstGuessAge]] as const) {
      const ages = Array.from({ length: 400 }, (_, i) => ageOn(namedBirth(guess(), `syn:deneme-${i}:0`, START_YEAR, layer), today));
      expect(Math.min(...ages)).toBeGreaterThanOrEqual(G.min - 1);
      expect(Math.max(...ages)).toBeLessThanOrEqual(G.max);
      expect(Math.abs(ages.reduce((a, b) => a + b, 0) / ages.length - G.mean)).toBeLessThan(1);
      expect(namedBirth(guess(), key, START_YEAR, layer)).toBe(namedBirth(guess(), key, START_YEAR, layer));
    }
  });

  it('yaş düzelince potansiyel oynamaz: tarihi sonradan bulunan (`late`) ya da yaş tahmini değişen oyuncu ilk potansiyelinde kalır', () => {
    let farkli = 0;
    for (let i = 0; i < 60; i++) {
      const k = `syn:deneme-${i}:0`;
      const of = (birth?: NamedSpec['birth'], extra: Partial<PackSquadPlayer> = {}) => createNamedPlayer(guess(extra), k, { ...spec, birth }).player;
      const none = of();
      const guessed = of(null); // güncel kadroda tarihi bilinmeyen: yaşı yeni tahminden, potansiyeli ilk tahminden
      expect(guessed.pa).toBe(none.pa);
      expect(guessed.pa).toBeGreaterThanOrEqual(guessed.ca);
      for (const born of [2010, 2008, 2004, 1996]) {
        const late = of({ born, bd: '03-04', late: true });
        const early = of({ born, bd: '03-04' });
        expect(late.birth).toBe(fromYmd(born, 3, 4));
        expect(late.ca).toBe(early.ca); // güç kuralı gerçek yaşı görür
        expect(late.pa).toBeGreaterThanOrEqual(late.ca);
        expect(late.pa).toBe(none.pa);
        if (early.pa !== late.pa) farkli++;
      }
      // Pakette yılı yazılı oyuncuda potansiyel o yıldan gelir; sonradan bulunan gün onu da oynatmaz.
      expect(of({ born: 2007, bd: '12-30', late: true }, { born: 2006 }).pa).toBe(of(undefined, { born: 2006 }).pa);
      // Tarihi hiç bilinmeyenin potansiyeli ilk yaş tahmininden gelir: 27 ve üstü tahminde gelişme payı yoktur.
      expect(none.pa).toBeGreaterThanOrEqual(Math.round(ovrToCa(76)));
    }
    expect(farkli).toBeGreaterThan(100); // ilk katmandaki tarihler (`dogum`) potansiyele de işler
  });

  it('katmanda tarihi olmayan oyuncu bit bit eskisi gibi kurulur', () => {
    expect(make(guess(), { birth: undefined })).toEqual(make(guess()));
    expect(make(guess({ born: 1999, bd: '03-04' }), { birth: null })).toEqual(make(guess({ born: 1999, bd: '03-04' })));
  });
});

describe('mevki: yerel katman', () => {
  const [DC, AML, AMR, ST] = [2, 10, 12, 13];

  it('katmanın ana ve yan mevkisi paketinkinin yerine geçer; satırı olmayan oyuncu aynı kalır', () => {
    expect(namedPosition(guess({ p: 'MC' }), key, [AML!, AMR!])).toBe(AML);
    const p = make(guess({ p: 'MC' }), { place: [AML!, AMR!] });
    const pack = make(guess({ p: 'MC' }));
    expect(p.pos[AML!]).toBe(Math.max(...p.pos));
    expect(p.pos[AMR!]!).toBeGreaterThanOrEqual(p.pos[AML!]! * 0.8);
    expect(p.pos[AMR!]!).toBeGreaterThan(p.pos[DC!]!);
    expect(p.birth).toBe(pack.birth);
    expect(Math.abs(p.ca - pack.ca)).toBeLessThanOrEqual(1);
    expect(make(guess({ p: 'MC' }), { place: undefined })).toEqual(pack);
  });

  it('kaleci saha oyuncusuna, saha oyuncusu kaleciye çevrilmez', () => {
    expect(make(guess({ pos: 'G', p: 'GK' }), { place: [ST!] })).toEqual(make(guess({ pos: 'G', p: 'GK' })));
    expect(make(guess({ p: 'MC' }), { place: [0] })).toEqual(make(guess({ p: 'MC' })));
  });
});

describe('kulüp + rol tahminli genç', () => {
  const level = Math.round(ovrToCa(76));
  const of = (born: number, extra: Partial<PackSquadPlayer> = {}) => make(guess(extra), { birth: { born, bd: '01-01' } });

  it('yaşı bilinen 19 ve altı, yaşa göre iner; 20 ve üstü ile yaşı bilinmeyen inmez', () => {
    const cut = BALANCE.world.youngEstimateCut;
    for (const [age, drop] of [[16, cut[0]!], [17, cut[1]!], [18, cut[2]!], [19, cut[3]!], [20, 0], [27, 0]] as const) {
      const p = of(START_YEAR - age);
      expect(ageOn(p.birth, today)).toBe(age);
      expect(Math.abs(p.ca - (level - drop)), `${age} yaş`).toBeLessThanOrEqual(1);
      expect(p.pa).toBeGreaterThanOrEqual(p.ca);
    }
    expect(Math.abs(make(guess()).ca - level)).toBeLessThanOrEqual(1);
  });

  it('kişisel kanıtı olan genç inmez', () => {
    const p = of(START_YEAR - 17, { est: { by: ['club', 'age', 'apps'], conf: 2 } } as Partial<PackSquadPlayer>);
    expect(Math.abs(p.ca - level)).toBeLessThanOrEqual(1);
  });
});

describe('kanıtsız gücün tavanı (`capCa`)', () => {
  const level = Math.round(ovrToCa(76));
  const known = { by: ['club', 'age', 'caps', 'apps', 'career'], conf: 2 } as PackSquadPlayer['est'];

  it('yalnız kulüp + rol tahminlisi tavana iner; PA değişmez; tavanın altındaki yükselmez', () => {
    const free = make(guess({ born: 1998 }));
    const capped = make(guess({ born: 1998 }), { capCa: level - 10 });
    expect(Math.abs(capped.ca - (level - 10))).toBeLessThanOrEqual(1);
    expect(capped.pa).toBe(free.pa);
    expect(make(guess({ born: 1998 }), { capCa: level + 10 })).toEqual(free);
  });

  it('oynayan, kaydı eksik, genç ya da gücü tahmin olmayan oyuncuya tavan uygulanmaz', () => {
    const idle = [lig(2023, 7), lig(2024, 12), lig(2025, 0), lig(2026, 0)];
    const cases: [string, Partial<PackSquadPlayer>, boolean][] = [
      ['iki yıldır oynamıyor', { born: 1994, est: known, seasons: idle }, true],
      ['son sezon oynamadı, bu sezon başladı', { born: 1994, est: known, seasons: [lig(2024, 37), lig(2025, 3), lig(2026, 0)] }, true],
      ['geçen sezon 30 maç', { born: 1994, est: known, seasons: [lig(2023, 0), lig(2024, 0), lig(2025, 30), lig(2026, 0)] }, false],
      ['bu sezon oynuyor', { born: 1994, est: known, seasons: [lig(2023, 20), lig(2024, 10), lig(2025, 2), lig(2026, 14)] }, false],
      ['satır eksik: bilinmiyor', { born: 1994, est: known, seasons: [lig(2024, 2), lig(2025, 4)] }, false],
      ['hiç satır yok', { born: 1994, est: known }, false],
      ['21 yaşında', { born: 2005, est: known, seasons: idle }, false],
      ['gücü tahmin değil', { born: 1994, est: undefined, pot: 76, seasons: idle }, false],
    ];
    for (const [name, extra, hit] of cases) {
      const entry = guess(extra as Partial<PackSquadPlayer>);
      expect(idleEstimate(entry, START_YEAR, START_YEAR - entry.born!), name).toBe(hit);
      const p = make(entry, { capCa: level - 10 });
      expect(Math.abs(p.ca - (hit ? level - 10 : level)), name).toBeLessThanOrEqual(1);
    }
  });
});

describe('milli takım geçmişi', () => {
  it('paketteki A milli maç ve gol sayısı başlangıçta oyuncudadır; yoksa 0', () => {
    expect(make(guess({ born: 1995, intl: { a: 41, g: 7 } }))).toMatchObject({ caps: 41, intGoals: 7 });
    expect(make(guess({ born: 1995 }))).toMatchObject({ caps: 0, intGoals: 0 });
  });
});

describe('sonradan eklenen doğum yılları (paket)', () => {
  it('yılı eklenen kaydın kimliği eskisi gibidir (":0"): ad, kadro ve kayıt eşleşmeleri kopmaz', () => {
    const keys = packKeys(DEFAULT_PACK);
    const late = packSquadTeams(DEFAULT_PACK.nations).flatMap((t) => t.players).filter((p) => p.id?.endsWith(':0') === true);
    expect(late.length).toBeGreaterThanOrEqual(215);
    for (const p of late) {
      expect(p.born, p.id).toBeDefined();
      expect(keys.get(p)).toBe(p.id);
    }
  });
});
