import { describe, expect, it } from 'vitest';
import { EngineError } from '../model/errors';
import { stateProblems } from '../model/integrity';
import { ATTR_KEYS, ATTR_MAX, ATTR_MIN } from '../model/attrs';
import type { GameState, Player } from '../model/state';
import { computeCa } from '../player/rating';
import { deserializeGame, serializeGame } from '../save/save';
import { hashGame } from '../sim/queries';
import { createGame, START_YEAR } from '../sim/newGame';
import { play } from '../testkit';
import { BALANCE } from '../balance';
import { ageOn } from '../core/gameDate';
import { calibratePlayer, clubKey, evidenceStrength, MAX_SURE_SEASONS, parseLocalLayer, performanceFactor, playerKey, type CalibrationKip } from './localCalibration';

// Katmanlar bu testte UYDURMA: gerçek paket kimliklerinden test anında kurulur; ad, gerçek veri ya da API verisi yoktur.
type Cand = number | { deger: number; uygulanir: boolean; olcek?: string };
function layer(kip: CalibrationKip | undefined, players: Record<string, Record<string, Cand>>, kadro?: Record<string, string | null>): Record<string, unknown> {
  const oyuncular: Record<string, unknown> = {};
  for (const [id, attrs] of Object.entries(players)) {
    const ozellikler: Record<string, unknown> = {};
    for (const [name, c] of Object.entries(attrs)) ozellikler[name] = typeof c === 'number' ? { deger: c, onceki: null, uygulanir: true, koken: 'api-olculen' } : { onceki: null, koken: 'api-olculen', ...c };
    oyuncular[playerKey(id)] = { durum: 'tamam', ozellikler, ca: { deger: 120, uygulanir: true } };
  }
  const out: Record<string, unknown> = { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: START_YEAR, oyuncular };
  if (kip) out.kip = kip;
  if (kadro) out.kadro = Object.fromEntries(Object.entries(kadro).map(([id, kulup]) => [playerKey(id), { kulup }]));
  return out;
}

const codeOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (e) {
    if (e instanceof EngineError) return `${e.code}:${String(e.params.reason ?? '')}`;
    throw e;
  }
  return '';
};

const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;

const make = (seed: string, calibration?: unknown, extra: Record<string, unknown> = {}): GameState =>
  createGame({ seed, managerName: 'Test Menajer', clubId: 0, ...(calibration === undefined ? {} : { calibration }), ...extra });

/** Katman testlerinde kullanılan oyuncular: yaşı ve kimliği olan adlı oyuncular (katmansız dünyadan). */
function named(g: GameState): Player[] {
  return g.players.filter((p) => p.data?.key && p.clubId !== null && p.contract !== null);
}

describe('parseLocalLayer: doğrulama', () => {
  it('sürüm, kip, kimlik kipi ve başlangıç yılı uyuşmazsa reddeder', () => {
    const ok = layer('temmuz-2026', {});
    expect(parseLocalLayer(ok, START_YEAR).kip).toBe('temmuz-2026');
    expect(codeOf(() => parseLocalLayer({ ...ok, surum: 2 }, START_YEAR))).toBe('game.invalidOptions:version');
    expect(codeOf(() => parseLocalLayer({ ...ok, kip: 'baska' }, START_YEAR))).toBe('game.invalidOptions:kip');
    expect(codeOf(() => parseLocalLayer({ ...ok, kimlikKipi: 'md5' }, START_YEAR))).toBe('game.invalidOptions:keyMode');
    expect(codeOf(() => parseLocalLayer({ ...ok, baslangicYili: 2025 }, START_YEAR))).toBe('game.invalidOptions:startYear');
    expect(codeOf(() => parseLocalLayer({ ...ok, tur: 'x' }, START_YEAR))).toBe('game.invalidOptions:type');
    expect(codeOf(() => parseLocalLayer([], START_YEAR))).toBe('game.invalidOptions:notObject');
    // Kipi olmayan eski katman 1 Temmuz kipi sayılır.
    expect(parseLocalLayer(layer(undefined, {}), START_YEAR).kip).toBe('temmuz-2026');
  });

  it('yalnız uygulanir: true adayları alır; sınırlar çekilir, geçersiz değer atlanır, ekran ölçeği ×10', () => {
    const id = 'x:deneme-bir:1999';
    const cal = parseLocalLayer(layer('temmuz-2026', {
      [id]: {
        finishing: 500, passing: 3, dribbling: { deger: 90, uygulanir: false }, tackling: { deger: Number.NaN, uygulanir: true },
        marking: { deger: 15, uygulanir: true, olcek: '1-20' }, heading: 120,
      },
    }), START_YEAR);
    const flat = cal.players.get(playerKey(id))!;
    const map = new Map<string, number>();
    for (let j = 0; j < flat.length; j += 2) map.set(ATTR_KEYS[flat[j]!]!, flat[j + 1]!);
    expect(Object.fromEntries(map)).toEqual({ finishing: ATTR_MAX, passing: ATTR_MIN, marking: 150, heading: 120 });
    expect(cal.counts).toMatchObject({ players: 1, attrs: 4 });
  });

  it('kimlik anahtarı biçimi bozuk kayıt atlanır; kadro yalnız güncel kipte okunur', () => {
    const raw = layer('guncel-2026-27', { 'x:a-b:1990': { finishing: 100 } }, { 'x:a-b:1990': 'kulup-1' });
    (raw.oyuncular as Record<string, unknown>).bozuk = { ozellikler: { finishing: { deger: 100, uygulanir: true } } };
    const g = parseLocalLayer(raw, START_YEAR);
    expect(g.counts.skipped).toBe(1);
    expect(g.squad?.get(playerKey('x:a-b:1990'))).toBe('kulup-1');
    const t = parseLocalLayer({ ...raw, kip: 'temmuz-2026' }, START_YEAR);
    expect(t.squad).toBeNull();
  });

  it('özet: JSON anahtar sırasından ve ek alanlardan bağımsız, içerik değişince değişir', () => {
    const a = layer('temmuz-2026', { 'x:a-b:1990': { finishing: 100, passing: 90 }, 'x:c-d:1991': { pace: 80 } });
    const b = layer('temmuz-2026', { 'x:c-d:1991': { pace: 80 }, 'x:a-b:1990': { passing: 90, finishing: 100 } });
    (b as { uretim?: string }).uretim = 'baska-gun';
    expect(parseLocalLayer(a, START_YEAR).digest).toBe(parseLocalLayer(b, START_YEAR).digest);
    const c = layer('temmuz-2026', { 'x:a-b:1990': { finishing: 101, passing: 90 }, 'x:c-d:1991': { pace: 80 } });
    expect(parseLocalLayer(c, START_YEAR).digest).not.toBe(parseLocalLayer(a, START_YEAR).digest);
    expect(parseLocalLayer(a, START_YEAR).digest).toMatch(/^[0-9a-f]{16}$/);
  });

  it('kulüp anahtarı: ülke|ad özeti (k + 16 hane)', () => {
    expect(clubKey('XXX', 'Deneme Kulubu')).toMatch(/^k[0-9a-f]{16}$/);
    expect(clubKey('XXX', 'Deneme Kulubu')).not.toBe(clubKey('XXX', 'Deneme Kulubu 2'));
  });
});

describe('parseLocalLayer: doğum tarihleri (`dogum`)', () => {
  const [a, b, c, d, e] = ['x:a-b:0', 'x:c-d:0', 'x:e-f:0', 'x:g-h:0', 'x:i-j:0'].map(playerKey) as [string, string, string, string, string];

  it('yalnız geçerli tarih okunur: takvimde olmayan gün, futbolcu yaşına uymayan yıl ve bozuk anahtar atlanır', () => {
    const cal = parseLocalLayer({ ...layer('guncel-2026-27', {}, {}), dogum: { [b]: '2008-02-29', [a]: '2007-11-05', [c]: '2007-02-29', [d]: '2015-01-01', [e]: '5 Mayıs', bozuk: '2000-01-01' } }, START_YEAR);
    expect([...cal.births!].sort()).toEqual([[a, { born: 2007, bd: '11-05' }], [b, { born: 2008, bd: '02-29' }]].sort());
    expect(cal.counts.skipped).toBe(4);
    expect(codeOf(() => parseLocalLayer({ ...layer('guncel-2026-27', {}, {}), dogum: [] }, START_YEAR))).toBe('game.invalidOptions:births');
  });

  it('alan yokken ya da boşken özet değişmez; tarih değişince özet değişir', () => {
    const base = layer('guncel-2026-27', { [a]: { finishing: 100 } }, {});
    const digest = (dogum?: Record<string, string>) => parseLocalLayer(dogum ? { ...base, dogum } : base, START_YEAR).digest;
    expect(parseLocalLayer(base, START_YEAR).births).toBeNull();
    expect(digest({})).toBe(digest());
    expect(digest({ [a]: '2007-11-05' })).not.toBe(digest());
    expect(digest({ [a]: '2007-11-05' })).not.toBe(digest({ [a]: '2007-11-06' }));
  });
});

describe('calibratePlayer: özellikler ve PA kuralı', () => {
  const base = make('kalibrasyon-birim');
  const p0 = named(base).find((p) => p.ca >= p.pa - 1 && p.ca > 60)!;

  it('PA\'ya ve gizli alanlara dokunmaz, kimlik ve mevki yatkınlığı değişmez; CA yeniden hesaplanır', () => {
    const p = clone(named(base)[3]!);
    const before = clone(p);
    const id = p.data!.key;
    const cal = parseLocalLayer(layer('temmuz-2026', { [id]: { finishing: 60, passing: 70 } }), START_YEAR);
    const r = calibratePlayer(p, id, cal)!;
    expect(p.attrs[0]).toBe(60);
    expect(p.attrs[2]).toBe(70);
    expect(r.changed).toBe(before.attrs[0] === 60 && before.attrs[2] === 70 ? 0 : [60 !== before.attrs[0], 70 !== before.attrs[2]].filter(Boolean).length);
    // Adayı olmayan özellikler aynı kalır (eksik veri sıfır sayılmaz).
    for (let i = 0; i < p.attrs.length; i++) if (i !== 0 && i !== 2) expect(p.attrs[i]).toBe(before.attrs[i]);
    expect(p.pa).toBe(before.pa);
    expect(p.id).toBe(before.id);
    expect(p.pos).toEqual(before.pos);
    expect(p.hidden).toEqual(before.hidden);
    expect(p.ca).toBe(computeCa(p.attrs, p.pos));
  });

  it('kalibre CA, PA\'yı aşacaksa değişiklikler küçültülür: CA ≤ PA, PA yükseltilmez', () => {
    const p = clone(p0);
    const old = p.attrs.slice();
    const pa = p.pa;
    const id = p.data!.key;
    const all: Record<string, Cand> = {};
    for (const k of ATTR_KEYS) all[k] = ATTR_MAX;
    const r = calibratePlayer(p, id, parseLocalLayer(layer('temmuz-2026', { [id]: all }), START_YEAR))!;
    expect(p.pa).toBe(pa);
    expect(p.ca).toBeLessThanOrEqual(pa);
    expect(computeCa(p.attrs, p.pos)).toBe(p.ca);
    if (pa < 195) expect(r.share).toBeLessThan(1000);
    // Küçültme yönü korunur: hiçbir özellik düşmez ve hedefi aşmaz.
    for (let i = 0; i < old.length; i++) {
      expect(p.attrs[i]).toBeGreaterThanOrEqual(old[i]!);
      expect(p.attrs[i]).toBeLessThanOrEqual(ATTR_MAX);
    }
    // Pay en büyüğüdür: bir binde fazlası PA'yı aşardı.
    if (r.share > 0 && r.share < 1000) {
      const over = old.map((v) => Math.min(ATTR_MAX, Math.max(ATTR_MIN, v + Math.round(((ATTR_MAX - v) * (r.share + 1)) / 1000))));
      expect(computeCa(over, p.pos)).toBeGreaterThan(pa);
    }
  });

  it('PA yeterliyse değişiklikler tamamen uygulanır (pay 1000)', () => {
    const p = clone(named(base).find((x) => x.pa - x.ca >= 30)!);
    const id = p.data!.key;
    const target = Math.min(ATTR_MAX, p.attrs[0]! + 20);
    const r = calibratePlayer(p, id, parseLocalLayer(layer('temmuz-2026', { [id]: { finishing: target } }), START_YEAR))!;
    expect(r.share).toBe(1000);
    expect(p.attrs[0]).toBe(target);
  });

  it('katmanda olmayan oyuncuya dokunmaz', () => {
    const p = clone(named(base)[0]!);
    const before = JSON.stringify(p);
    expect(calibratePlayer(p, p.data!.key, parseLocalLayer(layer('temmuz-2026', { 'x:baska-biri:1980': { finishing: 99 } }), START_YEAR))).toBeNull();
    expect(JSON.stringify(p)).toBe(before);
  });
});

/*
 * PA kuralı (kullanıcı kararı, 19 Aralık — B seçeneği; önceki "PA hiçbir koşulda değişmez" ve "CA artınca PA aynı miktarda kayar" önerisi YERİNE):
 * CA artınca PA otomatik kaymaz; ≥24 yaşta PA sabit; ≤23 yaşta yalnız güçlü kanıtla (düzenli süre + gözlenen CA kazancı) ve tavanla artar;
 * PA asla düşmez, CA hiçbir zaman PA'yı aşmaz; kanıt zayıfsa gencin gelişim alanı sıfırlanmaz.
 */
describe('calibratePlayer: PA kuralı (yaş, kanıt, gelişim alanı)', () => {
  const g = make('kalibrasyon-pa');
  const P = BALANCE.calibPotential;
  /** Düzenli süre kaydı: 3 sezon, her biri `mins` dakika. */
  const rec = (mins: number): number[] => [START_YEAR - 1, mins, 30, START_YEAR - 2, mins, 30, START_YEAR - 3, mins, 30];
  // Orta düzey, kaleci olmayan oyuncu: CA'sı 80..140 arası.
  const mid = named(g).find((x) => x.ca >= 80 && x.ca <= 140 && x.pos[0]! < 10)!;
  const make1 = (age: number, room: number, records?: number[]): Player => {
    const p = clone(mid);
    p.birth = g.today - age * 365 - 180;
    p.pa = p.ca + room;
    if (records) p.rec = records;
    else delete p.rec;
    return p;
  };
  /** Bütün özellikleri `delta` kadar yükselten katman. */
  const lift = (p: Player, delta: number) => {
    const attrs: Record<string, Cand> = {};
    ATTR_KEYS.forEach((k, i) => { attrs[k] = Math.min(ATTR_MAX, p.attrs[i]! + delta); });
    return parseLocalLayer(layer('temmuz-2026', { [p.data!.key]: attrs }), START_YEAR);
  };
  const fullCa = (p: Player, delta: number): number => computeCa(p.attrs.map((v) => Math.min(ATTR_MAX, v + delta)), p.pos);

  it('yaş doğrulaması: kurulan oyuncuların yaşı beklenen yaştır', () => {
    expect(ageOn(make1(20, 10).birth, g.today)).toBe(20);
    expect(ageOn(make1(24, 10).birth, g.today)).toBe(24);
  });

  it('≥24 yaş: güçlü kanıt ve büyük kazançta bile PA SABİT, CA ≤ PA (B kuralı)', () => {
    for (const age of [24, 27, 33]) {
      const p = make1(age, 3, rec(2800));
      const pa = p.pa;
      calibratePlayer(p, p.data!.key, lift(p, 40), g.today);
      expect(p.pa).toBe(pa);
      expect(p.ca).toBeLessThanOrEqual(p.pa);
    }
  });

  it('yaş bilinmiyorsa (today yok) PA sabit kalır', () => {
    const p = make1(19, 3, rec(2800));
    const pa = p.pa;
    calibratePlayer(p, p.data!.key, lift(p, 40));
    expect(p.pa).toBe(pa);
    expect(p.ca).toBeLessThanOrEqual(p.pa);
  });

  it('≤23 yaş, kanıt YOK (kayıt yok / bilinmeyen dakika / tek düzenli sezon): PA sabit, CA artışı PA\'ya dayanmaz, eski CA\'nın altına inmez', () => {
    const cases: (number[] | undefined)[] = [undefined, [START_YEAR - 1, -1, 30, START_YEAR - 2, -1, 30], [START_YEAR - 1, 2800, 30, START_YEAR - 2, 200, 4], [START_YEAR - 1, 0, 0]];
    for (const records of cases) {
      const p = make1(20, 30, records);
      const ca0 = p.ca;
      const pa = p.pa;
      calibratePlayer(p, p.data!.key, lift(p, 40), g.today);
      expect(p.pa).toBe(pa); // ham güçlü kazanç olsa da kanıt olmadan PA artmaz
      expect(p.ca).toBeLessThanOrEqual(p.pa - Math.floor((P.room[20 - P.roomFromAge]! * P.weakRoomShare) / 1000));
      expect(p.ca).toBeGreaterThanOrEqual(ca0);
    }
  });

  it('kanıt zayıfken gelişim alanı zaten en az alandan küçükse eski CA korunur (alan sıfırlanmış sayılmaz, olduğu gibi kalır)', () => {
    const p = make1(19, 2);
    const ca0 = p.ca;
    const pa = p.pa;
    calibratePlayer(p, p.data!.key, lift(p, 40), g.today);
    expect(p.pa).toBe(pa);
    expect(p.ca).toBe(ca0); // yükselme uygulanmadı: alan (PA − CA = 2) olduğu gibi
    expect(p.pa - p.ca).toBe(2);
  });

  it('≤23 yaş, güçlü kanıt: PA artar ama kalibre CA + beklenen alan × kanıt ve toplam tavanı aşmaz; CA artışı kadar kaymaz; CA ≤ PA', () => {
    const p = make1(20, 0, rec(2800)); // PA = CA: paket tahmini kalibrasyonun gösterdiği düzeyin altında kaldı
    const ca0 = p.ca;
    const pa0 = p.pa;
    const delta = 12;
    const cal = lift(p, delta);
    const caFull = fullCa(p, delta);
    const strength = evidenceStrength(p.rec, caFull - ca0);
    expect(strength).toBeGreaterThanOrEqual(P.strongMin);
    calibratePlayer(p, p.data!.key, cal, g.today);
    const room = P.room[20 - P.roomFromAge]!;
    expect(p.pa).toBeGreaterThan(pa0);
    expect(p.pa).toBeLessThanOrEqual(caFull + Math.floor((room * strength) / 1000));
    expect(p.pa).toBeLessThanOrEqual(pa0 + P.maxRaise);
    expect(p.pa - pa0).toBeLessThanOrEqual(p.ca - ca0 + room); // otomatik "CA artışı kadar" kayma değil: kanıtla sınırlı
    expect(p.ca).toBeLessThanOrEqual(p.pa);
  });

  it('toplam PA artışı tavanı (maxRaise) aşılmaz; PA hiçbir durumda düşmez', () => {
    const p = make1(17, 0, rec(3000));
    const pa0 = p.pa;
    calibratePlayer(p, p.data!.key, lift(p, 60), g.today);
    expect(p.pa - pa0).toBeLessThanOrEqual(P.maxRaise);
    expect(p.pa).toBeGreaterThanOrEqual(pa0);
    // Kalibrasyon CA'yı DÜŞÜRÜYORSA da PA düşmez.
    const q = make1(21, 20, rec(3000));
    const qa = q.pa;
    const down: Record<string, Cand> = {};
    ATTR_KEYS.forEach((k, i) => { down[k] = Math.max(ATTR_MIN, q.attrs[i]! - 30); });
    calibratePlayer(q, q.data!.key, parseLocalLayer(layer('temmuz-2026', { [q.data!.key]: down }), START_YEAR), g.today);
    expect(q.pa).toBe(qa);
    expect(q.ca).toBeLessThan(mid.ca);
  });

  it('geç gelişen (düşük CA, düzenli süre, hızlı gelişim kanıtı): PA artar; erken zirve (yüksek CA, durgun gelişim): PA artmaz', () => {
    // Geç gelişen: paket PA = CA (tavan tahmini düşük), düzenli üç sezon, kalibrasyon güçlü kazanç gösteriyor.
    const late = make1(22, 0, rec(2700));
    const late0 = late.pa;
    calibratePlayer(late, late.data!.key, lift(late, 14), g.today);
    expect(late.pa).toBeGreaterThan(late0);
    expect(late.ca).toBeLessThanOrEqual(late.pa);
    // Erken zirve: aynı süre, ama kalibrasyon kazanç göstermiyor (özellikler paket tahminine eşit ya da altında).
    const early = make1(22, 6, rec(2700));
    const early0 = early.pa;
    calibratePlayer(early, early.data!.key, lift(early, 0), g.today);
    expect(early.pa).toBe(early0);
    const down = make1(22, 6, rec(2700));
    calibratePlayer(down, down.data!.key, lift(down, -10), g.today);
    expect(down.pa).toBe(early0);
    // Düzenli süre olmadan aynı kazanç PA'yı artırmaz (22 yaş altı herkes umut vadeden sayılmaz).
    const nobody = make1(22, 0);
    calibratePlayer(nobody, nobody.data!.key, lift(nobody, 14), g.today);
    expect(nobody.pa).toBe(late0);
  });

  it('kaleci için kalan alan daha uzun yaşa yayılır (etkin yaş keeperAgeShift kadar küçük)', () => {
    const keeper = named(g).find((x) => x.pos[0]! >= 15)!;
    const p = clone(keeper);
    p.birth = g.today - 23 * 365 - 180;
    p.pa = p.ca;
    p.rec = rec(2800);
    const pa0 = p.pa;
    calibratePlayer(p, p.data!.key, lift(p, 14), g.today);
    expect(p.pa).toBeGreaterThanOrEqual(pa0);
    expect(p.ca).toBeLessThanOrEqual(p.pa);
  });

  it('evidenceStrength: kayıt yok / kazanç yok / bilinmeyen dakika = 0; düzenli süre ve kazanç arttıkça güç artar, 1000\'i aşmaz', () => {
    expect(evidenceStrength(undefined, 10)).toBe(0);
    expect(evidenceStrength(rec(2800), 0)).toBe(0);
    expect(evidenceStrength(rec(2800), -5)).toBe(0);
    expect(evidenceStrength([START_YEAR - 1, -1, 30, START_YEAR - 2, -1, 30], 10)).toBe(0);
    expect(evidenceStrength([START_YEAR - 1, 3000, 30], 10)).toBe(0); // tek düzenli sezon yetmez
    const a = evidenceStrength(rec(1300), 6);
    const b = evidenceStrength(rec(2700), 6);
    const c = evidenceStrength(rec(2700), 20);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(a);
    expect(c).toBeGreaterThan(b);
    expect(c).toBeLessThanOrEqual(1000);
  });

  it('CA ≤ PA her koşulda: yaş, süre ve kazanç ızgarası üzerinde', () => {
    const records: (number[] | undefined)[] = [undefined, rec(1500), rec(2800)];
    for (const age of [16, 18, 20, 22, 23, 24, 28, 33]) {
      for (const room of [0, 2, 8, 25]) {
        for (const r of records) {
          for (const delta of [-20, 0, 8, 25, 80]) {
            const p = make1(age, room, r);
            const ca0 = p.ca;
            const pa0 = p.pa;
            calibratePlayer(p, p.data!.key, lift(p, delta), g.today);
            expect(p.ca).toBeLessThanOrEqual(p.pa);
            expect(p.pa).toBeGreaterThanOrEqual(pa0);
            expect(p.ca).toBe(computeCa(p.attrs, p.pos));
            if (delta >= 0) expect(p.ca).toBeGreaterThanOrEqual(ca0); // yükseliş yönünde CA düşmez (gelişim alanı koruması CA'yı geri çekmez)
          }
        }
      }
    }
  });
});

describe('oynama kanıtı (`sure`): katman alanı, süre kaynağı önceliği ve reyting sürekliliği', () => {
  const g = make('kalibrasyon-sure');
  const P = BALANCE.calibPotential;
  const Y = START_YEAR;
  /** Üç sezon, her biri `mins` dakika ve `r` reytingi (binde). */
  const sure3 = (mins: number, r: number | [number, number, number]): number[] => {
    const rs: [number, number, number] = typeof r === 'number' ? [r, r, r] : r;
    return [Y - 1, mins, 30, rs[0]!, Y - 2, mins, 30, rs[1]!, Y - 3, mins, 30, rs[2]!];
  };
  const rec3 = (mins: number): number[] => [Y - 1, mins, 30, Y - 2, mins, 30, Y - 3, mins, 30];
  const mid = named(g).find((x) => x.ca >= 80 && x.ca <= 140 && x.pos[0]! < 10)!;
  const young = (room: number, records?: number[]): Player => {
    const p = clone(mid);
    p.birth = g.today - 20 * 365 - 180;
    p.pa = p.ca + room;
    if (records) p.rec = records;
    else delete p.rec;
    return p;
  };
  /** Bütün özellikleri `delta` kadar yükselten katman; `sure` verilirse oyuncu kaydına eklenir. */
  const lift = (p: Player, delta: number, sure?: unknown) => {
    const attrs: Record<string, Cand> = {};
    ATTR_KEYS.forEach((k, i) => { attrs[k] = Math.min(ATTR_MAX, p.attrs[i]! + delta); });
    const raw = layer('temmuz-2026', { [p.data!.key]: attrs });
    if (sure !== undefined) (raw.oyuncular as Record<string, Record<string, unknown>>)[playerKey(p.data!.key)]!.sure = sure;
    return parseLocalLayer(raw, START_YEAR);
  };

  it('ayrıştırıcı: geçerli alan okunur, sayılır ve oyuncuya göre saklanır; alan yoksa null', () => {
    const p = young(0);
    const cal = lift(p, 10, sure3(2800, 6900));
    expect(cal.sure?.get(playerKey(p.data!.key))).toEqual(sure3(2800, 6900));
    expect(cal.counts.sure).toBe(1);
    const none = lift(p, 10);
    expect(none.sure).toBeNull();
    expect(none.counts.sure).toBe(0);
    // Bilinmeyen değerler (−1) geçerlidir; kısa (tek sezonluk) alan da geçerlidir.
    expect(lift(p, 10, [Y - 1, -1, -1, -1]).sure?.size).toBe(1);
    expect(lift(p, 10, [Y - 1, 2400, 30, 6800]).sure?.size).toBe(1);
  });

  it('ayrıştırıcı: hatalı alan katmanı anahtar + parametreyle reddeder (sessizce yarım okunmaz)', () => {
    const p = young(0);
    const good = sure3(2800, 6900);
    const bads: unknown[] = [
      [], 'x', {}, null, 7, // biçim
      good.slice(0, 5), // dörtlü değil
      [...good, Y - 4, 2000, 30, 6800], // MAX_SURE_SEASONS aşıldı
      [Y - 1, 2800, 30, 6900.5], // kesirli
      [Y - 1, 2800, 30, '6900'], // sayı değil
      [Y, 2800, 30, 6900], // tamamlanmamış sezon (başlangıç yılı)
      [Y + 1, 2800, 30, 6900],
      [Y - 2, 2800, 30, 6900, Y - 1, 2800, 30, 6900], // en yeni önce değil
      [Y - 1, 2800, 30, 6900, Y - 1, 2000, 25, 6800], // aynı sezon iki kez
      [Y - 1, 6001, 30, 6900], // imkânsız dakika
      [Y - 1, -2, 30, 6900], [Y - 1, 2800, -2, 6900], [Y - 1, 2800, 101, 6900],
      [Y - 1, 2800, 30, 999], [Y - 1, 2800, 30, 10001], [Y - 1, 2800, 30, 0], // reyting aralığı
      [Y - 99, 2800, 30, 6900], // çok eski sezon
    ];
    for (const bad of bads) {
      expect(codeOf(() => lift(p, 10, bad)), JSON.stringify(bad)).toBe('game.invalidOptions:sure');
    }
    try { lift(p, 10, [Y - 1, 6001, 30, 6900]); } catch (e) {
      expect((e as EngineError).params).toMatchObject({ field: 'calibration', reason: 'sure' });
    }
    // Özellik adayı olmayan kayıtta bile bozuk alan reddedilir.
    const raw = layer('temmuz-2026', {});
    (raw.oyuncular as Record<string, unknown>)[playerKey('uydurma-oyuncu')] = { durum: 'tamam', ozellikler: {}, sure: [Y - 1, 6001, 30, 6900] };
    expect(codeOf(() => parseLocalLayer(raw, START_YEAR))).toBe('game.invalidOptions:sure');
    expect(MAX_SURE_SEASONS).toBe(3);
  });

  it('özet: alan yokken eskisiyle aynı; aynı içerik aynı özet; farklı içerik (dakika, reyting, sezon) farklı özet; anahtar sırasından bağımsız', () => {
    const p = young(0);
    const base = lift(p, 10);
    const same = lift(p, 10);
    const a = lift(p, 10, sure3(2800, 6900));
    const a2 = lift(p, 10, sure3(2800, 6900));
    expect(same.digest).toBe(base.digest);
    expect(a2.digest).toBe(a.digest);
    expect(a.digest).not.toBe(base.digest);
    expect(lift(p, 10, sure3(2801, 6900)).digest).not.toBe(a.digest);
    expect(lift(p, 10, sure3(2800, 6910)).digest).not.toBe(a.digest);
    expect(lift(p, 10, sure3(2800, [6900, 6900, -1])).digest).not.toBe(a.digest);
    expect(lift(p, 10, [Y - 1, 2800, 30, 6900]).digest).not.toBe(a.digest);
    // Ek bilinmeyen alan özeti değiştirmez; JSON anahtar sırası da.
    const raw = layer('temmuz-2026', {});
    const rec = { durum: 'tamam', ozellikler: { passing: { deger: 120, onceki: null, uygulanir: true, koken: 'x' } }, sure: sure3(2800, 6900) };
    const o1 = { ...raw, oyuncular: { [playerKey('a')]: rec } };
    const o2 = { ...raw, oyuncular: { [playerKey('a')]: { sure: sure3(2800, 6900), ek: 1, ozellikler: rec.ozellikler, durum: 'tamam' } } };
    expect(parseLocalLayer(o1, START_YEAR).digest).toBe(parseLocalLayer(o2, START_YEAR).digest);
  });

  it('alan yokken davranış bugünkü gibi: yalnız `rec` okunur (evidenceStrength üçüncü argümansız aynı sonucu verir)', () => {
    for (const mins of [0, 800, 1300, 2000, 2800]) {
      for (const gain of [-2, 0, 1, 3, 6, 12]) {
        expect(evidenceStrength(rec3(mins), gain), `${mins}/${gain}`).toBe(evidenceStrength(rec3(mins), gain, undefined));
      }
    }
    expect(evidenceStrength(undefined, 10)).toBe(0);
    expect(evidenceStrength(undefined, 10, undefined)).toBe(0);
    // Katmansız ve `sure`siz katman oyuncuda sonuç özdeş: PA ve CA aynı.
    const a = young(0, rec3(2800));
    const b = young(0, rec3(2800));
    calibratePlayer(a, a.data!.key, lift(a, 14), g.today);
    calibratePlayer(b, b.data!.key, lift(b, 14, undefined), g.today);
    expect([a.pa, a.ca]).toEqual([b.pa, b.ca]);
  });

  it('dakika kaynağı: önce `sure`, yoksa `rec`; `sure` tümüyle bilinmiyorsa `rec`e düşer', () => {
    const gain = 10;
    const fromRec = evidenceStrength(rec3(2800), gain);
    expect(fromRec).toBeGreaterThan(0);
    // `sure` (nötr reyting) aynı dakikalarda `rec` ile aynı gücü verir.
    expect(evidenceStrength(undefined, gain, sure3(2800, -1))).toBe(fromRec);
    // `rec` yokken `sure` kanıt sağlar (asıl eksik: pakette dakika bilinmiyordu).
    expect(evidenceStrength(undefined, gain, sure3(2800, 6900))).toBeGreaterThan(0);
    // `sure` öncelikli: `rec` güçlü olsa da `sure` tek düzenli sezonsa kanıt 0.
    expect(evidenceStrength(rec3(2800), gain, [Y - 1, 2800, 30, 6900, Y - 2, 400, 8, 6900])).toBe(0);
    // `sure`de hiç dakika bilinmiyorsa `rec` kullanılır.
    expect(evidenceStrength(rec3(2800), gain, [Y - 1, -1, -1, -1, Y - 2, -1, -1, -1])).toBe(fromRec);
    // `rec` bilinmeyen (−1), `sure` bilinen: `sure` kazanır.
    expect(evidenceStrength([Y - 1, -1, -1, Y - 2, -1, -1], gain, sure3(2800, -1))).toBe(fromRec);
    // Kazanç yoksa her kaynakta 0.
    expect(evidenceStrength(rec3(2800), 0, sure3(2800, 6900))).toBe(0);
    expect(evidenceStrength(rec3(2800), -4, sure3(2800, 6900))).toBe(0);
  });

  it('reyting sürekliliği: bilinmeyen/yetersiz reyting NÖTR (ceza yok); yüksek ve kararlı reyting güçlendirir; düşük ya da dalgalı zayıflatır', () => {
    expect(performanceFactor(sure3(2800, -1))).toBe(1000);
    expect(performanceFactor([Y - 1, 2800, 30, 7000])).toBe(1000); // tek sezon süreklilik değil
    expect(performanceFactor([Y - 1, 2800, 30, 7000, Y - 2, 500, 10, 6200])).toBe(1000); // az dakikalı sezonun reytingi sayılmaz
    expect(performanceFactor([Y - 1, 2800, 30, 7000, Y - 2, 2800, 30, -1])).toBe(1000);
    const steadyHigh = performanceFactor(sure3(2800, 7000));
    const steadyMid = performanceFactor(sure3(2800, 6600));
    const steadyLow = performanceFactor(sure3(2800, 6200));
    const erratic = performanceFactor(sure3(2800, [7000, 6200, 6900]));
    expect(steadyHigh).toBe(1000 + P.perfSwing);
    expect(steadyHigh).toBeGreaterThan(steadyMid);
    expect(steadyMid).toBeGreaterThan(steadyLow);
    expect(steadyLow).toBe(1000 - P.perfSwing * P.perfNeutral / 500 * 1); // düzey 0 → performans 0
    expect(erratic).toBeLessThan(1000); // düzey iyi ama kararsız
    expect(erratic).toBeLessThan(steadyHigh);
    // Aynı ortalama, daha kararlı olan daha güçlü (kararlılık düzeyden bağımsız etkili).
    expect(performanceFactor(sure3(2800, [6800, 6800, 6800]))).toBeGreaterThan(performanceFactor(sure3(2800, [7000, 6800, 6600])));
    // Çarpan her zaman ±salınım içinde.
    for (const r of [6200, 6500, 6800, 7100, 7600]) for (const d of [0, 100, 300, 800]) {
      const f = performanceFactor(sure3(2800, [r, r + d, r - d]));
      expect(f).toBeGreaterThanOrEqual(1000 - P.perfSwing);
      expect(f).toBeLessThanOrEqual(1000 + P.perfSwing);
    }
  });

  it('reyting sınırdaki kanıtı değiştirir ama süre/kazanç olmadan kanıt YARATMAZ ve 1000\'i aşmaz', () => {
    // Kazanç 3 → gelişim 375; tam süre → taban 375 (< strongMin). Kusursuz reyting ×1,2 = 450 → güçlü eşiği.
    expect(evidenceStrength(undefined, 3, sure3(2700, -1))).toBe(375);
    expect(evidenceStrength(undefined, 3, sure3(2700, 7000))).toBe(450);
    expect(evidenceStrength(undefined, 3, sure3(2700, 7000))).toBeGreaterThanOrEqual(P.strongMin);
    // Aynı süre/kazançta düşük reyting güçlüyü zayıf yapar: kazanç 4 → taban 500; en kötü çarpan 0,8 → 400.
    expect(evidenceStrength(undefined, 4, sure3(2700, -1))).toBe(500);
    expect(evidenceStrength(undefined, 4, sure3(2700, 6200))).toBe(400);
    expect(evidenceStrength(undefined, 4, sure3(2700, 6200))).toBeLessThan(P.strongMin);
    // Reyting tek başına kanıt yaratmaz: düzenli süre yok → 0, kazanç yok → 0.
    expect(evidenceStrength(undefined, 12, [Y - 1, 2800, 30, 7000, Y - 2, 800, 20, 7000, Y - 3, 700, 20, 7000])).toBe(0);
    expect(evidenceStrength(undefined, 0, sure3(2800, 7000))).toBe(0);
    for (const gain of [1, 5, 9, 30]) expect(evidenceStrength(undefined, gain, sure3(2800, 7000))).toBeLessThanOrEqual(1000);
  });

  it('calibratePlayer: `rec`i olmayan genç, katman `sure`siyle güçlü kanıt bulur ve PA artar; kanıt yoksa artmaz', () => {
    const withSure = young(0);
    const noSure = young(0);
    const pa0 = withSure.pa;
    calibratePlayer(withSure, withSure.data!.key, lift(withSure, 14, sure3(2800, 6900)), g.today);
    calibratePlayer(noSure, noSure.data!.key, lift(noSure, 14), g.today);
    expect(withSure.pa).toBeGreaterThan(pa0);
    expect(withSure.pa).toBeLessThanOrEqual(pa0 + P.maxRaise);
    expect(withSure.ca).toBeLessThanOrEqual(withSure.pa);
    expect(noSure.pa).toBe(pa0); // eski davranış: dakika kaydı yok → PA sabit
  });

  it('calibratePlayer: zayıf `sure` (tek düzenli sezon, bilinmeyen dakika, az dakika, ≥24 yaş) PA\'yı artırmaz; gelişim alanı korunur', () => {
    const cases: [string, number[]][] = [
      ['tek düzenli sezon', [Y - 1, 2800, 30, 7000, Y - 2, 500, 10, 7000]],
      ['bilinmeyen dakika', [Y - 1, -1, -1, 7000, Y - 2, -1, -1, 7000]],
      ['az dakika', sure3(900, 7000)],
    ];
    for (const [ad, sure] of cases) {
      const p = young(6);
      const pa0 = p.pa;
      calibratePlayer(p, p.data!.key, lift(p, 14, sure), g.today);
      expect(p.pa, ad).toBe(pa0);
      expect(p.ca, ad).toBeLessThanOrEqual(p.pa);
    }
    const old = young(0);
    old.birth = g.today - 26 * 365 - 180;
    const paOld = old.pa;
    calibratePlayer(old, old.data!.key, lift(old, 14, sure3(2800, 7000)), g.today);
    expect(old.pa).toBe(paOld); // ≥24 yaş: PA sabit
  });

  it('calibratePlayer: sınırdaki kazançta kusursuz reyting PA artışını AÇAR, bilinmeyen reyting açmaz (nötr), düşük reyting kapatır; CA ≤ PA ve PA düşmez', () => {
    // Paket tahminine göre CA kazancı tam 3 olan (gelişim 375/1000) bir yükseltme bul: taban kanıt 375 < strongMin, kusursuz reyting ×1,2 = 450.
    const probe = young(0);
    let delta = -1;
    for (let d = 1; d <= 20 && delta < 0; d++) {
      const gain = computeCa(probe.attrs.map((v) => Math.min(ATTR_MAX, v + d)), probe.pos) - probe.ca;
      if (gain === 3) delta = d;
    }
    expect(delta).toBeGreaterThan(0);
    const run = (sure: number[]): Player => {
      const p = young(0);
      calibratePlayer(p, p.data!.key, lift(p, delta, sure), g.today);
      expect(p.ca).toBeLessThanOrEqual(p.pa);
      expect(p.pa).toBeGreaterThanOrEqual(young(0).pa);
      return p;
    };
    const pa0 = young(0).pa;
    expect(run(sure3(2700, 7000)).pa).toBeGreaterThan(pa0); // güçlü: PA artar
    expect(run(sure3(2700, -1)).pa).toBe(pa0); // reyting bilinmiyor: nötr, eşik altı
    expect(run(sure3(2700, 6200)).pa).toBe(pa0); // düşük reyting: eşik altı
    expect(run(sure3(2700, [7000, 6200, 6900])).pa).toBe(pa0); // dalgalı reyting: eşik altı
  });

  it('yeni oyun: `sure` yalnız kurulumda uygulanır; kayıt şekli değişmez, kayıt aynı yüklenir ve aynı özeti verir', () => {
    const target = named(g).find((x) => x.ca >= 80 && x.ca <= 140 && x.pos[0]! < 10)!;
    const attrs: Record<string, Cand> = {};
    ATTR_KEYS.forEach((k, i) => { attrs[k] = Math.min(ATTR_MAX, target.attrs[i]! + 6); });
    const raw = layer('temmuz-2026', { [target.data!.key]: attrs });
    const withSure = clone(raw);
    (withSure.oyuncular as Record<string, Record<string, unknown>>)[playerKey(target.data!.key)]!.sure = sure3(2800, 6900);
    const a = make('kalibrasyon-sure-yeni', raw);
    const b = make('kalibrasyon-sure-yeni', withSure);
    const b2 = make('kalibrasyon-sure-yeni', withSure);
    expect(hashGame(b)).toBe(hashGame(b2)); // determinizm
    expect(stateProblems(b)).toEqual([]);
    // Kayıt şekli aynı: üst düzey anahtarlar ve `calib` yalnız { kip, digest }.
    const ka = JSON.stringify(Object.keys(JSON.parse(JSON.stringify(serializeGame(a))) as object).sort());
    const kb = JSON.stringify(Object.keys(JSON.parse(JSON.stringify(serializeGame(b))) as object).sort());
    expect(kb).toBe(ka);
    expect(Object.keys(b.meta.calib!).sort()).toEqual(['digest', 'kip']);
    expect(b.meta.calib!.digest).not.toBe(a.meta.calib!.digest);
    // Katman özeti dışında kayıtta `sure` izi yok; yükleme aynı durumu verir (katman yeniden uygulanmaz).
    const text = JSON.stringify(serializeGame(b));
    expect(text).not.toContain('"sure"');
    expect(hashGame(deserializeGame(serializeGame(b)))).toBe(hashGame(b));
  });
});

describe('yeni oyun: katman uygulaması ve determinizm', () => {
  const g0 = make('kalibrasyon-dunya');
  const picks = named(g0).slice(0, 4);
  const ids = picks.map((p) => p.data!.key);
  const raw = layer('temmuz-2026', Object.fromEntries(ids.map((id, i) => [id, { finishing: 40 + i, passing: 120 + i, pace: 150 }])));

  // Kullanıcı onaylı davranış değişikliği (19 Aralık): "PA hiçbir koşulda değişmez" yerine "güçlü kanıt yoksa PA aynı; kanıtla sınırlı artış;
    // ≥24 yaşta PA aynı". Bu dünyada seçilen oyuncuların süre kaydı (`rec`) yoktur: kanıt yok → PA aynıdır (kanıtlı artış ayrı testlerdedir).
  it('oyuncu kimlikleri, dizi sırası ve (kanıtsız oyuncuda) PA aynı; yalnız katmandaki oyuncuların adayı olan özellikleri değişir', () => {
    const g1 = make('kalibrasyon-dunya', raw);
    expect(g1.players.map((p) => p.id)).toEqual(g0.players.map((p) => p.id));
    expect(g1.players.map((p) => p.pa)).toEqual(g0.players.map((p) => p.pa));
    expect(g1.players.map((p) => p.hidden)).toEqual(g0.players.map((p) => p.hidden));
    expect(g1.meta.calib).toEqual({ kip: 'temmuz-2026', digest: parseLocalLayer(raw, START_YEAR).digest });
    const touched = new Set(picks.map((p) => p.id));
    let moved = 0;
    g0.players.forEach((p0, i) => {
      const p1 = g1.players[i]!;
      if (!touched.has(p0.id)) {
        expect(p1.attrs).toEqual(p0.attrs);
        return;
      }
      for (let k = 0; k < p0.attrs.length; k++) if (k !== 0 && k !== 2 && k !== 18) expect(p1.attrs[k]).toBe(p0.attrs[k]);
      if (p1.attrs.some((v, k) => v !== p0.attrs[k])) moved++;
      expect(p1.ca).toBeLessThanOrEqual(p1.pa);
      expect(p1.ca).toBe(computeCa(p1.attrs, p1.pos));
    });
    expect(moved).toBeGreaterThan(0);
    expect(stateProblems(g1)).toEqual([]);
  });

  it('ücret ve değer kalibre CA\'dan türer; doğrulanmış sözleşmeler değişmez', () => {
    const g1 = make('kalibrasyon-dunya', raw);
    const up = layer('temmuz-2026', { [ids[0]!]: { finishing: ATTR_MAX, passing: ATTR_MAX, ballControl: ATTR_MAX, technique: ATTR_MAX, vision: ATTR_MAX } });
    const g2 = make('kalibrasyon-dunya', up);
    const a = g0.players.find((p) => p.data?.key === ids[0])!;
    const b = g2.players.find((p) => p.data?.key === ids[0])!;
    if (b.ca !== a.ca) {
      expect(b.value).not.toBe(a.value);
      if (!a.contract!.disclosed) expect(b.contract!.wage).not.toBe(a.contract!.wage);
    }
    let fixed = 0;
    for (const p of g0.players) {
      // Sözleşme ücreti paketten gelen (kaynaklı ve çevrilebilen) oyuncular.
      if (!p.contract?.disclosed || p.data?.deal?.cost == null) continue;
      const q = g1.players.find((x) => x.id === p.id)!;
      expect(q.contract!.wage).toBe(p.contract.wage);
      fixed++;
    }
    expect(fixed).toBeGreaterThan(0);
  });

  it('aynı tohum + aynı katman = aynı özet; farklı katman farklı özet; katmansız dünya değişmez', () => {
    const a = hashGame(make('kalibrasyon-dunya', raw));
    const b = hashGame(make('kalibrasyon-dunya', JSON.parse(JSON.stringify(raw))));
    expect(a).toBe(b);
    const other = layer('temmuz-2026', Object.fromEntries(ids.map((id) => [id, { finishing: 77 }])));
    expect(hashGame(make('kalibrasyon-dunya', other))).not.toBe(a);
    expect(hashGame(make('kalibrasyon-dunya'))).toBe(hashGame(g0));
  });

  it('katmansız davranış bit bit aynı: boş katman (meta.calib hariç) katmansız özetle aynıdır — iki tohum, tek ve çok ülkeli dünya', () => {
    const configs: [string, Record<string, unknown>][] = [
      ['kalibrasyon-a', {}],
      ['kalibrasyon-b', { nations: [0, 1], active: [0], light: true }],
    ];
    for (const [seed, extra] of configs) {
      const plain = make(seed, undefined, extra);
      const empty = make(seed, layer('temmuz-2026', {}), extra);
      expect(empty.meta.calib).toBeDefined();
      delete empty.meta.calib;
      expect(hashGame(empty)).toBe(hashGame(plain));
    }
  }, 60_000);

  it('geçersiz katman yeni oyunu reddeder (sessizce başka şey kurulmaz)', () => {
    expect(codeOf(() => make('kalibrasyon-dunya', { ...raw, surum: 9 }))).toBe('game.invalidOptions:version');
  });
});

describe('eski kariyerler: katman yalnız yeni oyunda uygulanır', () => {
  it('katmanla kurulan kayıt, katman dosyası olmayan makinede aynı yüklenir ve aynı devam eder', () => {
    const g0 = make('kalibrasyon-kayit');
    const id = named(g0)[1]!.data!.key;
    const g = make('kalibrasyon-kayit', layer('temmuz-2026', { [id]: { finishing: 30, pace: 190 } }));
    // Kayıttan yükleme katmanı hiç görmez (deserializeGame katman parametresi almaz); durum özeti aynı kalır.
    const loaded = deserializeGame(JSON.parse(JSON.stringify(serializeGame(g))));
    expect(hashGame(loaded)).toBe(hashGame(g));
    expect(loaded.meta.calib).toEqual(g.meta.calib);
    play(g, 10);
    play(loaded, 10);
    expect(hashGame(loaded)).toBe(hashGame(g));
  }, 60_000);

  it('katmansız kayıtta calib alanı yoktur; eski kayıt değişmeden yüklenir', () => {
    const g = make('kalibrasyon-kayit-2');
    expect('calib' in g.meta).toBe(false);
    const loaded = deserializeGame(JSON.parse(JSON.stringify(serializeGame(g))));
    expect('calib' in loaded.meta).toBe(false);
    expect(hashGame(loaded)).toBe(hashGame(g));
  });
});

// Editör kulüp ayarı (`kulupAyari` bölümü): API kalibrasyonundan AYRI, sonra uygulanan, yokken durum-nötr bölüm.
// `pa`: açık seçenekle üretilen PA artışı (`paArtisi`); `eskiPa`: eski sürümün varsayılan alanı (`pa`; artık uygulanmaz).
function adjustSection(plan: Record<string, Record<string, number>>, pa: Record<string, number> = {}, eskiPa: Record<string, number> = {}): Record<string, unknown> {
  const oyuncular: Record<string, unknown> = {};
  for (const [id, artis] of Object.entries(plan)) oyuncular[playerKey(id)] = { artis, ...(pa[id] ? { paArtisi: pa[id] } : {}), ...(eskiPa[id] ? { pa: eskiPa[id] } : {}) };
  return { surum: 1, tur: 'kulup-ayari', kaynak: 'editor-kulup-ayari', kimlikKipi: 'sha256-16', baslangicYili: START_YEAR, oyuncular };
}

describe('editör kulüp ayarı: ayrı bölüm', () => {
  const g0 = make('kulup-ayari-dunya');
  const room = named(g0).filter((p) => p.pa - p.ca >= 20 && p.attrs[2]! < 150 && p.attrs[6]! < 150);
  const picks = room.slice(0, 3);
  const ids = picks.map((p) => p.data!.key);
  const plan = Object.fromEntries(ids.map((id) => [id, { passing: 8, tackling: 6 }]));

  it('bölüm yoksa ya da boşsa özet ve durum eskisiyle bit bit aynıdır (calib hariç boş katman)', () => {
    const noLayer = hashGame(g0);
    const g1 = make('kulup-ayari-dunya', layer('temmuz-2026', {}));
    const g2 = make('kulup-ayari-dunya', { ...layer('temmuz-2026', {}), kulupAyari: adjustSection({}) });
    expect(parseLocalLayer(layer('temmuz-2026', {}), START_YEAR).adjust).toBeNull();
    expect(hashGame(g2)).toBe(hashGame(g1));
    expect(g2.players.every((p, i) => JSON.stringify(p) === JSON.stringify(g1.players[i]))).toBe(true);
    expect(noLayer).toBe(hashGame(make('kulup-ayari-dunya')));
  });

  it('yalnız listedeki oyuncular değişir: yalnız listelenen özellikler artar, PA ve kimlik sabit, CA yeniden hesaplanır', () => {
    const g1 = make('kulup-ayari-dunya', { ...layer('temmuz-2026', {}), kulupAyari: adjustSection(plan) });
    expect(g1.players.map((p) => p.id)).toEqual(g0.players.map((p) => p.id));
    const clubs = new Set(picks.map((x) => x.clubId));
    g1.players.forEach((p, i) => {
      const o = g0.players[i]!;
      if (!ids.includes(o.data?.key ?? '')) {
        // Listede olmayan oyuncunun özellikleri/CA/PA değişmez. Ücret tahmini kulüp ücret bütçesine bağlı olduğundan YALNIZ listelenen
        // oyuncunun kulübündeki takım arkadaşlarının tahmini ücreti oynayabilir; başka kulüplerin oyuncuları bit bit aynıdır.
        expect(p.attrs).toEqual(o.attrs);
        expect([p.ca, p.pa]).toEqual([o.ca, o.pa]);
        if (!clubs.has(o.clubId)) expect(JSON.stringify(p)).toBe(JSON.stringify(o));
        return;
      }
      expect(p.pa).toBe(o.pa);
      expect(p.ca).toBe(computeCa(p.attrs, p.pos));
      expect(p.ca).toBeLessThanOrEqual(p.pa);
      for (let a = 0; a < p.attrs.length; a++) {
        if (a !== 2 && a !== 6) expect(p.attrs[a]).toBe(o.attrs[a]);
        else expect(p.attrs[a]! - o.attrs[a]!).toBe(a === 2 ? 8 : 6);
      }
    });
  });

  it('API kalibrasyonundan SONRA uygulanır: kalibre değerin üstüne artış eklenir ve kalibrasyon sonucu ayarsız kalibrasyonla aynıdır', () => {
    const id = ids[0]!;
    const cal = layer('temmuz-2026', { [id]: { passing: 100 } });
    const onlyCal = make('kulup-ayari-dunya', cal);
    const both = make('kulup-ayari-dunya', { ...cal, kulupAyari: adjustSection({ [id]: { passing: 9 } }) });
    const a = onlyCal.players.find((p) => p.data?.key === id)!;
    const b = both.players.find((p) => p.data?.key === id)!;
    expect(a.attrs[2]).toBe(100);
    expect(b.attrs[2]).toBe(109);
    // Ayarsız kalibrasyonlu oyuncular ve katmandaki diğer her oyuncu aynıdır.
    both.players.forEach((p, i) => {
      if (p.data?.key !== id) expect(JSON.stringify(p)).toBe(JSON.stringify(onlyCal.players[i]));
    });
  });

  it('PA aşılamaz: ayar pay küçültülerek uygulanır', () => {
    const p = clone(named(g0).find((x) => x.pa - x.ca <= 2 && x.ca > 60)!);
    const id = p.data!.key;
    const cal = parseLocalLayer({ ...layer('temmuz-2026', {}), kulupAyari: adjustSection({ [id]: { passing: 15, tackling: 15, marking: 15, positioning: 15 } }) }, START_YEAR);
    calibratePlayer(p, id, cal);
    expect(p.ca).toBeLessThanOrEqual(p.pa);
    expect(p.ca).toBe(computeCa(p.attrs, p.pos));
  });

  it('geçersiz artışlar atlanır (kesirli, sıfır, sınırı aşan, bilinmeyen özellik); biçimi bozuk bölüm yeni oyunu reddeder', () => {
    const id = ids[0]!;
    const raw = { ...layer('temmuz-2026', {}), kulupAyari: adjustSection({ [id]: { passing: 1.5, tackling: 0, marking: 99, uydurma: 3 } }) };
    expect(parseLocalLayer(raw, START_YEAR).adjust).toBeNull();
    expect(codeOf(() => parseLocalLayer({ ...raw, kulupAyari: { ...adjustSection({}), surum: 2 } }, START_YEAR))).toBe('game.invalidOptions:adjustVersion');
    expect(codeOf(() => parseLocalLayer({ ...raw, kulupAyari: { ...adjustSection({}), baslangicYili: 2025 } }, START_YEAR))).toBe('game.invalidOptions:adjustStartYear');
    expect(codeOf(() => parseLocalLayer({ ...raw, kulupAyari: [] }, START_YEAR))).toBe('game.invalidOptions:adjust');
  });

  it('aynı bölüm iki kez verilse bile artış birikmez (yalnız yeni oyun kurulurken bir kez uygulanır) ve aynı tohum aynı özeti verir', () => {
    const raw = { ...layer('temmuz-2026', {}), kulupAyari: adjustSection(plan) };
    expect(hashGame(make('kulup-ayari-dunya', raw))).toBe(hashGame(make('kulup-ayari-dunya', clone(raw))));
    expect(hashGame(make('kulup-ayari-dunya', raw))).not.toBe(hashGame(make('kulup-ayari-dunya', layer('temmuz-2026', {}))));
  });

  it('PA artışı: CA = PA oyuncuda PA yalnız gereken kadar (CA artışını aşmadan) yükselir; PA artışı olmadan aynı oyuncu pay ile kısılır', () => {
    const p = clone(named(g0).find((x) => x.pa - x.ca < 1 && x.ca > 60 && x.attrs[2]! < 150)!);
    const id = p.data!.key;
    const plan = { [id]: { passing: 15, tackling: 15, marking: 15, positioning: 15 } };
    const noPa = clone(p);
    calibratePlayer(noPa, id, parseLocalLayer({ ...layer('temmuz-2026', {}), kulupAyari: adjustSection(plan) }, START_YEAR));
    expect(noPa.ca).toBeLessThanOrEqual(noPa.pa);
    expect(noPa.pa).toBe(p.pa);
    const withPa = clone(p);
    calibratePlayer(withPa, id, parseLocalLayer({ ...layer('temmuz-2026', {}), kulupAyari: adjustSection(plan, { [id]: 15 }) }, START_YEAR));
    expect(withPa.ca).toBeGreaterThan(noPa.ca);
    expect(withPa.ca).toBeLessThanOrEqual(withPa.pa);
    // PA yalnız gerekli kadar: CA'ya eşit, CA artışından fazla değil.
    expect(withPa.pa).toBeGreaterThanOrEqual(p.pa);
    expect(withPa.pa - p.pa).toBeLessThanOrEqual(withPa.ca - p.ca);
    expect(withPa.pa).toBe(Math.max(p.pa, withPa.ca));
  });

  it('VARSAYILAN: PA alanı olmayan ayarda PA hiç değişmez, CA ≤ PA kalır; eski sürümün `pa` alanı UYGULANMAZ ve sayılır (sessizce değil: counts.adjustPaIgnored)', () => {
    const p = clone(named(g0).find((x) => x.pa - x.ca < 1 && x.ca > 60 && x.attrs[2]! < 150)!);
    const id = p.data!.key;
    const plan = { [id]: { passing: 15, tackling: 15, marking: 15, positioning: 15 } };
    const yok = parseLocalLayer({ ...layer('temmuz-2026', {}), kulupAyari: adjustSection(plan) }, START_YEAR);
    expect(yok.counts.adjustPaIgnored).toBe(0);
    const eski = parseLocalLayer({ ...layer('temmuz-2026', {}), kulupAyari: adjustSection(plan, {}, { [id]: 15 }) }, START_YEAR);
    expect(eski.counts.adjustPaIgnored).toBe(1);
    expect(eski.adjust?.get(playerKey(id))?.pa).toBe(0);
    expect(eski.digest).toBe(yok.digest); // eski `pa` uygulanmadığı için içerik özeti de aynıdır
    for (const cal of [yok, eski]) {
      const q = clone(p);
      calibratePlayer(q, id, cal);
      expect(q.pa).toBe(p.pa);
      expect(q.ca).toBeLessThanOrEqual(q.pa);
    }
    // Bütün dünya: eski `pa` alanı varken hiçbir oyuncunun PA'sı değişmez.
    const g1 = make('kulup-ayari-dunya', { ...layer('temmuz-2026', {}), kulupAyari: adjustSection(plan, {}, { [id]: 15 }) });
    expect(g1.players.map((x) => x.pa)).toEqual(g0.players.map((x) => x.pa));
  });

  it('PA artışı geçersizse (kesirli, sınır aşan) yok sayılır; ayar yokken PA hiç değişmez', () => {
    const id = ids[0]!;
    const cal = parseLocalLayer({ ...layer('temmuz-2026', {}), kulupAyari: adjustSection({ [id]: { passing: 3 } }, { [id]: 99 }) }, START_YEAR);
    expect(cal.adjust?.get(playerKey(id))?.pa).toBe(0);
    const g1 = make('kulup-ayari-dunya', { ...layer('temmuz-2026', {}), kulupAyari: adjustSection({ [id]: { passing: 3 } }) });
    expect(g1.players.map((p) => p.pa)).toEqual(g0.players.map((p) => p.pa));
  });
});
