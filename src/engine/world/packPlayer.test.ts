import { describe, expect, it } from 'vitest';
import { BALANCE } from '../balance';
import { ageOn, fromYmd } from '../core/gameDate';
import { DEFAULT_PACK } from '../datapack/defaultPack';
import { packKeys, packSquadTeams, type PackSquadPlayer } from '../datapack/schema';
import { START_YEAR } from '../sim/newGame';
import { ovrToCa } from '../player/scale';
import { createNamedPlayer, idleEstimate, namedBirth, type NamedSpec } from './packPlayer';

// Oyuncular UYDURMA: yalnız kuralların girdisi olan alanlar yazılır.
const today = fromYmd(START_YEAR, 7, 1);
const spec: NamedSpec = { id: 1, nation: 0, today, startYear: START_YEAR, levelCa: 100 };
const guess = (extra: Partial<PackSquadPlayer> = {}): PackSquadPlayer => ({ first: 'Deneme', last: 'Oyuncu', pos: 'M', p: 'MC', ovr: 76, est: { by: ['club', 'role'], conf: 1 }, ...extra }) as PackSquadPlayer;
const key = 'syn:deneme-oyuncu:0';
const lig = (season: number, apps: number) => ({ season, comp: 'lig', src: 'x', date: '2026-10-01', conf: 2 as const, m: { apps } });
const make = (entry: PackSquadPlayer, more: Partial<NamedSpec> = {}) => createNamedPlayer(entry, key, { ...spec, ...more }).player;

describe('doğum tarihi: yerel katman', () => {
  it('yalnız pakette yılı olmayan oyuncuda kullanılır; paketin yılı ve günü önce gelir', () => {
    const layer = { born: 2007, bd: '11-05' };
    expect(namedBirth(guess(), key, START_YEAR, layer)).toBe(fromYmd(2007, 11, 5));
    expect(namedBirth(guess({ born: 1999, bd: '03-04' }), key, START_YEAR, layer)).toBe(fromYmd(1999, 3, 4));
    expect(namedBirth(guess({ born: 1999 }), key, START_YEAR, layer)).toBe(namedBirth(guess({ born: 1999 }), key, START_YEAR));
  });

  it('katmanda tarihi olmayan oyuncu bit bit eskisi gibi kurulur', () => {
    expect(make(guess(), { birth: undefined })).toEqual(make(guess()));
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
