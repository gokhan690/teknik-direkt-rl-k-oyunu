/**
 * Oyunla gelen gerçek veri (`src/worker/veri/`) ve üreticisi (`scripts/beta/gomulu-veri.mjs`): dosyalar yalnız motorun okuduğu alanları taşır.
 * Üretici girdisi burada UYDURMADIR; depodaki iki dosya yalnız biçim ve kimlik açısından denetlenir (ad yazdırılmaz).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK, parseLocalLayer, START_YEAR, validateNamePack } from '../../src/engine';
import { clubKey, playerKey } from '../../src/engine/datapack/localCalibration';
import { packKeys, packSquadTeams } from '../../src/engine/datapack/schema';

type Nesne = Record<string, unknown>;
interface Uretici {
  isimleriSec(p: unknown): Nesne;
  katmaniSec(k: unknown, gencMi: (id: string) => boolean): Nesne;
}
const uretici = (await import(/* @vite-ignore */ new URL('../../scripts/beta/gomulu-veri.mjs', import.meta.url).href)) as Uretici;
const oku = (ad: string): Nesne => JSON.parse(readFileSync(join(__dirname, '../../src/worker/veri', ad), 'utf8')) as Nesne;
const isimler = oku('isimler.json');
const katman = oku('guncel-kadro.json');

const h = (n: number) => `h${n.toString(16).padStart(16, '0')}`;
const k = (n: number) => `k${n.toString(16).padStart(16, '0')}`;

describe('gömülü veri üreticisi (uydurma girdi)', () => {
  it('katman: yalnız üyelik, uygulanan özellik ve gençlerin süre kaydı kalır; 1-20 ölçeği ham ölçeğe çevrilir', () => {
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
      kulupAyari: { surum: 1 },
    }, (id) => id === h(1));
    const oz = { injuryProne: { uygulanir: true, deger: 82 }, passing: { uygulanir: true, deger: 120 } };
    expect(cikti).toEqual({
      surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', baslangicYili: 2026, kip: 'guncel-2026-27',
      kadro: { [h(1)]: { kulup: null }, [h(2)]: { kulup: k(1) } },
      oyuncular: { [h(1)]: { ozellikler: oz, sure: [2025, 800, 11, 6900] }, [h(2)]: { ozellikler: oz } },
    });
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
    const oyuncu = new Set([...packKeys(DEFAULT_PACK).values()].map(playerKey));
    const kulup = new Set(packSquadTeams(DEFAULT_PACK.nations).map((team) => clubKey(team.nation.code, team.name)));
    const yabanci = (liste: Iterable<string>, var_: Set<string>) => [...liste].filter((x) => !var_.has(x)).length;
    expect(yabanci(Object.keys(isimler.oyuncular as Nesne), oyuncu)).toBe(0);
    expect(yabanci(Object.keys(isimler.kulupler as Nesne), kulup)).toBe(0);
    expect(yabanci(kat.players.keys(), oyuncu)).toBe(0);
    expect(yabanci(kat.squad!.keys(), oyuncu)).toBe(0);
    expect(yabanci([...kat.squad!.values()].filter((c): c is string => c !== null), kulup)).toBe(0);
  });
});
