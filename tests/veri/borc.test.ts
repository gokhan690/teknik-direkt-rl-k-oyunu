/**
 * Gerçek kulüp borçlarının veri düzeni (`scripts/borc-veri.json` → paket, `scripts/borc-lib.mjs`). Birim testlerindeki tutarlar
 * uydurmadır; veri dosyası pakette gerçekten ne varsa onunla karşılaştırılır.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { packClubs } from '../../scripts/ad-lib.mjs';
import { avro, borcIsle, KAYNAK_ONEKI, TANIMLAR, type BorcVerisi } from '../../scripts/borc-lib.mjs';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { distributionPack } from '../../src/engine/datapack/licence';
import { validatePack, type DataPack } from '../../src/engine/datapack/schema';

const ROOT = join(__dirname, '../..');
const clone = (): DataPack => JSON.parse(JSON.stringify(DEFAULT_PACK)) as DataPack;
const veri = JSON.parse(readFileSync(join(ROOT, 'scripts/borc-veri.json'), 'utf8')) as BorcVerisi;
const debts = (pack: DataPack) => packClubs(pack).filter((c) => c.team.debt).map((c) => [c.key, c.team.debt]);

describe('borç veri dosyası', () => {
  it('avro tutarı: avro olduğu gibi, öteki birimler kurla; kursuz ya da geçersiz kayıt reddedilir', () => {
    expect(avro({ tutar: 1_000_000 })).toBe(1_000_000);
    expect(avro({ tutar: 1_000_000, birim: 'TRY', kur: 50 })).toBe(20_000);
    expect(avro({ tutar: 1_000_000, birim: 'TRY' })).toBeNull();
    expect(avro({ tutar: 1_000_000, kur: 50 })).toBeNull();
    expect(avro({ tutar: 0 })).toBeNull();
  });

  it('kayıtlar pakete işlenir, paket doğrulamadan geçer; dosyadan çıkan kulübün borcu ve kaynağı da çıkar', () => {
    const pack = clone();
    const league = packClubs(pack).find((c) => c.kind === 'lig')!;
    const light = packClubs(pack).find((c) => c.kind === 'light')!;
    const ornek: BorcVerisi = {
      kaynaklar: [{ id: 'borc-901', name: 'Örnek mali tablo', kind: 'press' }],
      kulupler: [
        { kulup: league.key, kisa: league.team.short, avro: 100_000, tutar: 5_000_000, birim: 'TRY', kur: 50, donem: '2026-05-31', tanim: 'toplam-yukumluluk', kaynak: 'borc-901' },
        { kulup: light.key, kisa: light.team.short, avro: 7_000_000, tutar: 7_000_000, donem: '2026-06-30', tanim: 'toplam-yukumluluk', kaynak: 'borc-901' },
      ],
    };
    expect(borcIsle(pack, ornek).hatalar).toEqual([]);
    const valid = validatePack(pack);
    expect(debts(valid)).toEqual([
      [league.key, { amount: 100_000, src: 'borc-901', date: '2026-05-31' }], [light.key, { amount: 7_000_000, src: 'borc-901', date: '2026-06-30' }],
    ]);
    // Koşulu bilinmeyen kaynaktan gelen borç dağıtım paketine girmez.
    const { pack: dist, report } = distributionPack(valid);
    expect(debts(dist)).toEqual([]);
    expect(report.removed.clubDebts).toBe(2);
    expect(dist.sources!.some((s) => s.id === 'borc-901')).toBe(false);
    expect(borcIsle(pack, { kaynaklar: [], kulupler: [] }).satirlar.map((s) => s.yeni)).toEqual([0, 0]);
    expect(debts(pack)).toEqual([]);
    expect(pack.sources!.some((s) => s.id.startsWith(KAYNAK_ONEKI))).toBe(false);
  });

  it('hatalı kayıtta paket değişmez ve neden söylenir', () => {
    const pack = clone();
    const before = JSON.stringify(debts(pack));
    const c = packClubs(pack)[0]!;
    const kaynaklar: BorcVerisi['kaynaklar'] = [{ id: 'borc-901', name: 'Örnek mali tablo', kind: 'press' }];
    const iyi = { kulup: c.key, kisa: c.team.short as string, avro: 10, tutar: 10, donem: '2026-05-31', tanim: 'toplam-yukumluluk', kaynak: 'borc-901' };
    for (const kotu of [{ ...iyi, kulup: 'YOK/L1/0' }, { ...iyi, kisa: 'yanlış' }, { ...iyi, tutar: -1 }, { ...iyi, avro: 11 }, { ...iyi, tanim: 'net-borc' }, { ...iyi, donem: '2026' }, { ...iyi, kaynak: 'borc-902' }]) {
      expect(borcIsle(pack, { kaynaklar, kulupler: [kotu] }).hatalar.length).toBeGreaterThan(0);
    }
    expect(borcIsle(pack, { kaynaklar, kulupler: [iyi, iyi] }).hatalar.length).toBeGreaterThan(0);
    expect(borcIsle(pack, { kaynaklar: [{ id: 'derleme', name: 'x', kind: 'press' }], kulupler: [] }).hatalar.length).toBeGreaterThan(0);
    expect(JSON.stringify(debts(pack))).toBe(before);
  });

  it('dört tanım kabul edilir; veri dosyasındaki her satır birini açıkça yazar ve kulüp başına tek satır vardır', () => {
    const c = packClubs(clone())[0]!;
    const kaynaklar: BorcVerisi['kaynaklar'] = [{ id: 'borc-901', name: 'Örnek mali tablo', kind: 'press' }];
    expect([...TANIMLAR]).toEqual(['toplam-yukumluluk', 'brut-borc', 'aciklanan-toplam-borc', 'finansal-borc']);
    for (const tanim of TANIMLAR) {
      const kulupler = [{ kulup: c.key, kisa: c.team.short as string, avro: 10, tutar: 10, donem: '2026-05-31', tanim, kaynak: 'borc-901' }];
      expect(borcIsle(clone(), { kaynaklar, kulupler }).hatalar).toEqual([]);
    }
    expect(new Set(veri.kulupler.map((k) => k.kulup)).size).toBe(veri.kulupler.length);
    expect(veri.kulupler.every((k) => TANIMLAR.has(k.tanim))).toBe(true);
    // Adresi yazılmayan kaynağın (bağlantısında kulüp adı geçen) parmak izi vardır.
    expect(veri.kaynaklar.filter((k) => k.url === undefined).every((k) => /^[0-9a-f]{64}$/.test(k.fp ?? ''))).toBe(true);
  });

  it('depodaki veri dosyası geçerlidir ve pakete işlenmiş hâliyle aynıdır', () => {
    const pack = clone();
    expect(borcIsle(pack, veri).hatalar).toEqual([]);
    expect(debts(pack)).toEqual(debts(DEFAULT_PACK));
    expect(pack.sources!.filter((s) => s.id.startsWith(KAYNAK_ONEKI))).toEqual(DEFAULT_PACK.sources!.filter((s) => s.id.startsWith(KAYNAK_ONEKI)));
  });
});
