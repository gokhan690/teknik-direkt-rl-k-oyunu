/**
 * Oyunla gelen gerçek veri (`src/worker/veri/`) ve üreticisi (`scripts/beta/gomulu-veri.mjs`): dosyalar yalnız motorun okuduğu alanları taşır.
 * Üretici girdisi burada UYDURMADIR; depodaki iki dosya yalnız biçim ve kimlik açısından denetlenir (ad yazdırılmaz).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { OUTER_ALL, parseLocalLayer, START_YEAR, validateNamePack, withOuter } from '../../src/engine';
import { clubKey, playerKey } from '../../src/engine/datapack/localCalibration';
import { packKeys, packSquadTeams } from '../../src/engine/datapack/schema';

type Nesne = Record<string, unknown>;
interface Uretici {
  isimleriSec(p: unknown): Nesne;
  katmaniSec(k: unknown, gencMi: (id: string) => boolean): Nesne;
  isimleriBirlestir(mevcut: unknown, yeni: unknown): Nesne;
  degerleriBirlestir(mevcut?: unknown, yeni?: unknown): Nesne;
  ayariSec(a: unknown, yil: number): Nesne | null;
}
const uretici = (await import(/* @vite-ignore */ new URL('../../scripts/beta/gomulu-veri.mjs', import.meta.url).href)) as Uretici;
const oku = (ad: string): Nesne => JSON.parse(readFileSync(join(__dirname, '../../src/worker/veri', ad), 'utf8')) as Nesne;
/** Ana paket ve Avrupa dışı ligler: gömülü dosyalar ikisinin oyuncularını da taşır. */
const PAKET = withOuter(OUTER_ALL);
const isimler = oku('isimler.json');
const katman = oku('guncel-kadro.json');

const h = (n: number) => `h${n.toString(16).padStart(16, '0')}`;
const k = (n: number) => `k${n.toString(16).padStart(16, '0')}`;

describe('gömülü veri üreticisi (uydurma girdi)', () => {
  it('katman: yalnız üyelik, uygulanan özellik, gençlerin süre kaydı ve kulüp ayarının oyuncu artışları kalır; 1-20 ölçeği ham ölçeğe çevrilir', () => {
    const kayit = (sure: number[]) => ({
      durum: 'tamam', dakika: 2000, guven: 0.7, ca: { deger: 100 }, degerGirdisi: { etiket: 'tahmin' }, sure,
      ozellikler: {
        passing: { deger: 120, onceki: 110, aralik: [115, 125], guven: 0.7, koken: 'olculen', uygulanir: true },
        injuryProne: { deger: 8.2, uygulanir: true, olcek: '1-20' },
        finishing: { deger: 90, uygulanir: false, neden: 'guven' },
      },
    });
    const cikti = uretici.katmaniSec({
      surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: 2026, kip: 'guncel-2026-27', uyari: 'YEREL', kaynak: 'api',
      kadro: { [h(2)]: { kulup: k(1), apiKimlik: 7 }, [h(1)]: { kulup: null } },
      oyuncular: { [h(2)]: kayit([2025, 900, 12, 7000]), [h(1)]: kayit([2025, 800, 11, 6900]), [h(3)]: { ozellikler: { pace: { deger: 5, uygulanir: false } } } },
      kulupAyari: {
        surum: 1, tur: 'kulup-ayari', kaynak: 'editor', kimlikKipi: 'sha256-16', baslangicYili: 2026, tabanOzeti: 'x', kulupler: { [k(1)]: { hedefCA: 2, oyuncular: [h(2)] } },
        oyuncular: { [h(2)]: { artis: { vision: 3, passing: 2, pace: 0 }, pa: 150 }, [h(1)]: { artis: {} } },
      },
    }, (id) => id === h(1));
    const oz = { injuryProne: { uygulanir: true, deger: 82 }, passing: { uygulanir: true, deger: 120 } };
    expect(cikti).toEqual({
      surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: 2026, kip: 'guncel-2026-27',
      kadro: { [h(1)]: { kulup: null }, [h(2)]: { kulup: k(1) } },
      oyuncular: { [h(1)]: { ozellikler: oz, sure: [2025, 800, 11, 6900] }, [h(2)]: { ozellikler: oz } },
      kulupAyari: { surum: 1, tur: 'kulup-ayari', baslangicYili: 2026, oyuncular: { [h(2)]: { artis: { passing: 2, vision: 3 } } } },
    });
    expect(uretici.katmaniSec({ surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: 2026, kip: 'guncel-2026-27', dogum: { [h(2)]: '2007-01-02', [h(1)]: '2006-03-04', [h(3)]: 2005 } }, () => true).dogum)
      .toEqual({ [h(1)]: '2006-03-04', [h(2)]: '2007-01-02' });
    const temel = { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: 2026, kip: 'guncel-2026-27' };
    expect(uretici.katmaniSec(temel, () => true).kulupAyari).toBeUndefined();
    expect(uretici.katmaniSec(temel, () => true).dogum).toBeUndefined();
    // Sonradan bulunan tarihler ayrı bölümdedir; ilk bölümde olan oyuncu ikinciye yalnız tarihi farklıysa yazılır (yaşını o düzeltir).
    const ek = uretici.katmaniSec({ ...temel, dogum: { [h(1)]: '2006-03-04', [h(5)]: '2001-02-03' }, dogumEk: { [h(3)]: '2005-01-02', [h(2)]: '2004-05-06', [h(1)]: '2006-03-04', [h(4)]: 'mayıs', [h(5)]: '2002-02-03' } }, () => true);
    expect(JSON.stringify(ek.dogumEk)).toBe(JSON.stringify({ [h(2)]: '2004-05-06', [h(3)]: '2005-01-02', [h(5)]: '2002-02-03' }));
    expect(ek.dogum).toEqual({ [h(1)]: '2006-03-04', [h(5)]: '2001-02-03' });
    expect(uretici.katmaniSec(temel, () => true).dogumEk).toBeUndefined();
    expect(() => uretici.katmaniSec({ ...temel, kulupAyari: { surum: 1, tur: 'baska' } }, () => true)).toThrow();
  });

  it('isim paketi birleştirme: var olan ad silinmez ve değişmez, yalnız eksik olan eklenir; anahtarlar sıralıdır', () => {
    const paket = (oyuncular: Nesne) => ({ surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: '', oyuncular, kulupler: {}, hocalar: {}, ligler: {}, kupalar: {} });
    const cikti = uretici.isimleriBirlestir(paket({ [h(3)]: { soyad: 'Tamamlanan' }, [h(1)]: { ad: 'Eldeki', soyad: 'Ad' } }), paket({ [h(1)]: { ad: 'Yeni', soyad: 'Ad' }, [h(2)]: { ad: 'Eklenen', soyad: 'Ad' } }));
    expect(JSON.stringify(cikti.oyuncular)).toBe(JSON.stringify({ [h(1)]: { ad: 'Eldeki', soyad: 'Ad' }, [h(2)]: { ad: 'Eklenen', soyad: 'Ad' }, [h(3)]: { soyad: 'Tamamlanan' } }));
    expect(uretici.isimleriBirlestir(null, paket({ [h(1)]: { soyad: 'X' } })).oyuncular).toEqual({ [h(1)]: { soyad: 'X' } });
  });

  it('piyasa değerleri: yalnız tam sayı değer ve gün kalır; birleştirmede var olan silinmez, tarihi yeni olan kazanır', () => {
    const temel = { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: 2026, kip: 'guncel-2026-27' };
    const cikti = uretici.katmaniSec({ ...temel, deger: { [h(2)]: [15_000_000, '2026-12-20'], [h(1)]: [400_000, '2026-05-28', 'kaynak'], [h(3)]: [1.5, '2026-05-28'], [h(4)]: [500_000, 'mayıs'], [h(5)]: [70_000, '2026-06-01'] } }, () => true);
    expect(JSON.stringify(cikti.deger)).toBe(JSON.stringify({ [h(2)]: [15_000_000, '2026-12-20'], [h(5)]: [70_000, '2026-06-01'] }));
    expect(uretici.katmaniSec(temel, () => true).deger).toBeUndefined();
    expect(uretici.degerleriBirlestir({ [h(1)]: [10, '2026-12-01'], [h(2)]: [20, '2026-05-01'] }, { [h(1)]: [11, '2026-06-01'], [h(2)]: [21, '2026-12-01'], [h(3)]: [31, '2026-12-01'] }))
      .toEqual({ [h(1)]: [10, '2026-12-01'], [h(2)]: [21, '2026-12-01'], [h(3)]: [31, '2026-12-01'] });
    expect(uretici.degerleriBirlestir(undefined, undefined)).toEqual({});
  });

  it('eski değerler, bu sezonun maçları ve mevkiler: yalnız biçimi doğru satır kalır, bölümü olmayan katman değişmez', () => {
    const temel = { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: 2026, kip: 'guncel-2026-27' };
    const cikti = uretici.katmaniSec({
      ...temel,
      eski: { [h(2)]: [900_000, '2024-06-01'], [h(1)]: [1.5, '2024-06-01'] },
      mac: { [h(3)]: 11, [h(1)]: 0, [h(2)]: 7.5 },
      mevki: { [h(2)]: 'AML AMR ST', [h(1)]: 'GK', [h(3)]: 'LW', [h(4)]: 'DC DC', [h(5)]: 'GK DC', [h(6)]: 'DC DL DR MC' },
    }, () => true);
    expect(JSON.stringify(cikti.eski)).toBe(JSON.stringify({ [h(2)]: [900_000, '2024-06-01'] }));
    expect(JSON.stringify(cikti.mac)).toBe(JSON.stringify({ [h(1)]: 0, [h(3)]: 11 }));
    expect(JSON.stringify(cikti.mevki)).toBe(JSON.stringify({ [h(1)]: 'GK', [h(2)]: 'AML AMR ST' }));
    for (const ad of ['eski', 'mac', 'mevki']) expect(uretici.katmaniSec(temel, () => true)[ad]).toBeUndefined();
  });

  it('kadro günü, sözleşme bitişi, kiralık, ayak/boy ve güç hedefi: yalnız biçimi doğru satır kalır, bölümü olmayan katman değişmez', () => {
    const temel = { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: 2026, kip: 'guncel-2026-27' };
    const cikti = uretici.katmaniSec({
      ...temel, gun: '2026-12-25',
      sozlesme: { [h(2)]: 2029, [h(1)]: 2027, [h(3)]: '2028', [h(4)]: 28 },
      kira: { [h(2)]: [k(1), 2027], [h(1)]: [null, 2027], [h(3)]: ['Uydurma SK', 2027], [h(4)]: [k(1)], [h(5)]: 2027 },
      beden: { [h(2)]: 'R185', [h(1)]: 'L', [h(3)]: '190', [h(4)]: 'X', [h(5)]: '', [h(6)]: 'B18' },
      guc: { [h(2)]: 118, [h(1)]: 95, [h(3)]: 118.5, [h(4)]: 0, [h(5)]: 201 },
    }, () => true);
    expect(cikti.gun).toBe('2026-12-25');
    expect(JSON.stringify(cikti.sozlesme)).toBe(JSON.stringify({ [h(1)]: 2027, [h(2)]: 2029 }));
    expect(JSON.stringify(cikti.kira)).toBe(JSON.stringify({ [h(1)]: [null, 2027], [h(2)]: [k(1), 2027] }));
    expect(JSON.stringify(cikti.beden)).toBe(JSON.stringify({ [h(1)]: 'L', [h(2)]: 'R185', [h(3)]: '190' }));
    expect(JSON.stringify(cikti.guc)).toBe(JSON.stringify({ [h(1)]: 95, [h(2)]: 118 }));
    for (const ad of ['gun', 'sozlesme', 'kira', 'beden', 'guc']) expect(uretici.katmaniSec(temel, () => true)[ad]).toBeUndefined();
    expect(uretici.katmaniSec({ ...temel, gun: 'aralık' }, () => true).gun).toBeUndefined();
  });

  it('kulüp ayarı: açık seçenekle verilmiş potansiyel artışı (`paArtisi`) korunur, eski `pa` alanı düşer', () => {
    const ayar = uretici.ayariSec({ surum: 1, tur: 'kulup-ayari', oyuncular: { [h(1)]: { artis: { pace: 2 }, paArtisi: 2 }, [h(2)]: { artis: { pace: 2 }, paArtisi: 0, pa: 9 }, [h(3)]: { artis: {}, paArtisi: 3 } } }, 2026);
    expect(ayar!.oyuncular).toEqual({ [h(1)]: { artis: { pace: 2 }, paArtisi: 2 }, [h(2)]: { artis: { pace: 2 } } });
  });

  it('isim paketi: şema dışı alanlar ve ad olmayan kupa kayıtları ("Super Cup") düşer; yanlış tür reddedilir', () => {
    const cikti = uretici.isimleriSec({
      surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: '2026-12-21', uyari: 'x',
      oyuncular: { [h(1)]: { ad: 'Uydurma', soyad: 'Ad', apiId: 5, dogum: '2000-01-01' } }, kulupler: { [k(1)]: { ad: 'Uydurma SK', kod: '' } }, hocalar: {}, ligler: {},
      kupalar: { '0|AAA': { ad: 'Cup' }, '1|AAA': { ad: 'Super Cup' }, '1|BBB': { ad: 'Uydurma Super Cup' } },
    });
    expect(cikti).toEqual({ surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: '2026-12-21', oyuncular: { [h(1)]: { ad: 'Uydurma', soyad: 'Ad' } }, kulupler: { [k(1)]: { ad: 'Uydurma SK' } }, hocalar: {}, ligler: {}, kupalar: { '1|BBB': { ad: 'Uydurma Super Cup' } } });
    expect(() => uretici.isimleriSec({ surum: 1, tur: 'baska' })).toThrow();
    expect(() => uretici.katmaniSec({ surum: 1, tur: 'kalibrasyon-katmani', kip: 'temmuz-2026', kimlikKipi: 'sha256-16' }, () => true)).toThrow();
  });
});

describe('depodaki gömülü veri', () => {
  it('izinli alanların dışında hiçbir şey taşımaz (üreticiden yeniden geçince aynı kalır)', () => {
    expect(JSON.stringify(uretici.isimleriSec(isimler)) === JSON.stringify(isimler)).toBe(true);
    expect(JSON.stringify(uretici.katmaniSec(katman, () => true)) === JSON.stringify(katman)).toBe(true);
  });

  it('motor doğrulamasından kayıpsız geçer ve bütün kimlikler oyun paketinde vardır', () => {
    const ad = validateNamePack(isimler);
    const kat = parseLocalLayer(katman, START_YEAR);
    expect(ad.counts.skipped).toBe(0);
    expect(kat.counts.skipped).toBe(0);
    expect(kat.kip).toBe('guncel-2026-27');
    const oyuncu = new Set([...packKeys(PAKET).values()].map(playerKey));
    const kulup = new Set(packSquadTeams(PAKET.nations).map((team) => clubKey(team.nation.code, team.name)));
    const yabanci = (liste: Iterable<string>, var_: Set<string>) => [...liste].filter((x) => !var_.has(x)).length;
    expect(yabanci(Object.keys(isimler.oyuncular as Nesne), oyuncu)).toBe(0);
    expect(yabanci(Object.keys(isimler.kulupler as Nesne), kulup)).toBe(0);
    expect(kat.adjust?.size ?? 0).toBe(8); // Fenerbahça ilk 11'inin güç ayarı
    // Güncel piyasa değerleri: her kayıt pakette olan bir oyuncunundur; bozuk kayıt yoktur (`skipped` 0).
    expect(kat.counts.worth).toBe(10_679); // ana paket 8.169, Avrupa dışı ligler 1.739, kıta kupalarının havuzu 771
    expect(yabanci(kat.worth!.keys(), oyuncu)).toBe(0);
    // Güncel değeri bulunamayanın eski gerçek rakamı ayrı bölümdedir: güncelmiş gibi sayılmaz, ikisi birden olmaz.
    expect(kat.past!.size).toBe(93);
    expect(yabanci(kat.past!.keys(), oyuncu)).toBe(0);
    expect([...kat.past!.keys()].filter((x) => kat.worth!.has(x))).toEqual([]);
    expect(yabanci(kat.apps!.keys(), oyuncu)).toBe(0);
    expect(yabanci(kat.places!.keys(), oyuncu)).toBe(0);
    expect(kat.places!.size).toBeGreaterThan(1200);
    expect(yabanci(kat.adjust?.keys() ?? [], oyuncu)).toBe(0);
    expect(yabanci(kat.players.keys(), oyuncu)).toBe(0);
    expect(yabanci(kat.squad!.keys(), oyuncu)).toBe(0);
    expect(yabanci([...kat.squad!.values()].filter((c): c is string => c !== null), kulup)).toBe(0);
    // İlk bölümün doğum tarihi yalnız pakette tam tarihi (yıl + gün) olmayan oyuncuda bulunur; paketteki tam tarihi yalnız ek bölüm düzeltir.
    const tarihsiz = new Set([...packKeys(PAKET)].filter(([p]) => p.born === undefined || p.bd === undefined).map(([, key]) => playerKey(key)));
    expect(kat.births?.size ?? 0).toBe(1199);
    expect([...kat.births!.values()].filter((b) => b.late).length).toBe(654); // yalnız yaşı düzeltir, potansiyele dokunmaz
    expect(yabanci([...kat.births!].filter(([, b]) => !b.late || b.first !== undefined).map(([key]) => key), tarihsiz)).toBe(0);
    expect(yabanci(kat.births!.keys(), oyuncu)).toBe(0);
    // İki kaynağı çeliştiği için boş bırakılmış tarih, federasyonun kişi kaydıyla kesinleşti: yalnız ek bölümdedir.
    expect(kat.births!.get(playerKey('tur:yunus-kosa:0'))?.late).toBe(true);
    // Kadro günü, sözleşme bitişleri, kiralıklar, ayak/boy ve tek tek güç hedefleri: oyuncusu da kiralığın sahibi de pakettedir.
    expect(kat.asOf).toBe('2026-12-25');
    for (const bolum of [kat.ends!, kat.loans!, kat.body!, kat.level!]) expect(yabanci(bolum.keys(), oyuncu)).toBe(0);
    expect([kat.ends!.size, kat.loans!.size, kat.body!.size, kat.level!.size]).toEqual([8542 + 493, 808 + 58, 4097, 386]);
    expect(yabanci([...kat.loans!.values()].map((l) => l.owner).filter((c): c is string => c !== null), kulup)).toBe(0);
    expect(Math.min(...kat.ends!.values(), ...[...kat.loans!.values()].map((l) => l.until))).toBeGreaterThan(START_YEAR);
    // Kiralık oyuncu sahibinde değil, kiralandığı kulüptedir.
    expect([...kat.loans!].filter(([key, l]) => l.owner !== null && kat.squad!.get(key) === l.owner)).toEqual([]);
    // Paketteki her oyuncunun gerçek adı vardır: kimse ekranda uydurma adla görünmez.
    expect(oyuncu.size - Object.keys(isimler.oyuncular as Nesne).length).toBeLessThanOrEqual(1);
    // İki kez yazılmış oyuncuların kaynaksız kopyası ne pakette ne katmandadır; kulübünün yayımladığı kadroda bulunmayan, hiçbir kaynağı
    // olmayan bir kayıt (Kızılyıldız) güncel dünyaya girmez.
    for (const kopya of ['sui:giacomo-kolato:0', 'wal:josh-ezen:0', 'esp:joaquin-osu:2003']) {
      expect(oyuncu.has(playerKey(kopya))).toBe(false);
      expect(kat.squad!.has(playerKey(kopya))).toBe(false);
    }
    expect(kat.squad!.get(playerKey('rou:miodrag-belodedeci:0'))).toBeNull();
  });
});
