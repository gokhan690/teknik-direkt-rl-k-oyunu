/**
 * Katmanın isteğe bağlı oynama kanıtı alanı `sure` (KANIT8): araç tarafı. Alan AD İÇERMEZ: düz dörtlüler [sezon, dakika, maç, reyting×1000],
 * en yeni önce, en çok 3 sezon; yalnız lig ve resmi kulüp yarışmaları; bilinmeyen değer −1 (sıfır değil); satır başına tek sayım.
 * SENTETİK ham veri (gerçek ad/veri yok); kuralları sınar, gerçek dağılımla doğrulanmış sayılmaz.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseLocalLayer } from '../../src/engine/datapack/localCalibration';
import { gecici, yukle } from './araclar';
import { sentetikKur } from './sentetikHam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const oku = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
let I: any;
let K: any;

beforeAll(async () => {
  I = await yukle('iceaktar');
  const klasor = gecici();
  const yerel = gecici();
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
  const { dok } = await sentetikKur(klasor, { ekSezon2026: true });
  const { eslestir } = await yukle('eslestir');
  eslestir({ env });
  const { iceAktar } = await yukle('iceaktar');
  iceAktar({ env, simdi: () => Date.UTC(2026, 11, 18, 12), enAz: 5 });
  K = {
    dok, temmuz: oku(join(yerel, 'kalibrasyon-katmani.json')), guncel: oku(join(yerel, 'kalibrasyon-katmani-guncel.json')),
    sonuc: oku(join(klasor, 'reyting-sonuc.json')).sonuc as any[], sonucGuncel: oku(join(klasor, 'reyting-sonuc-guncel.json')).sonuc as any[],
  };
}, 120000);

const kk = (id: string) => `h${createHash('sha256').update(id).digest('hex').slice(0, 16)}`;
const satir = (sezon: number, tur: string, min: number, mac: number, puan: number | null, ek: Record<string, unknown> = {}) => ({ sezon, tur, min, mac, puan, kullanildi: true, ...ek });

describe('oynamaKaniti: birim', () => {
  it('sezon başına dakika, maç ve dakika ağırlıklı reyting; en yeni önce; lig ve resmi yarışmalar toplanır', () => {
    const r = I.oynamaKaniti([
      satir(2025, 'lig', 2000, 25, 6.8), satir(2025, 'kupa', 400, 5, 7.2), satir(2025, 'kita', 600, 8, 6.4), satir(2024, 'lig', 1800, 22, 6.5),
    ], 2026);
    // 2025: 3000 dk, 38 maç, reyting = (6,8×2000 + 7,2×400 + 6,4×600)/3000 = 6,7733 → binde 6773
    expect(r).toEqual([2025, 3000, 38, 6773, 2024, 1800, 22, 6500]);
  });

  it('hazırlık, türü doğrulanmamış ("bilinmiyor"), belirsiz mükerrer, kullanılmayan ve kariyer sonrası sezon sayılmaz', () => {
    const r = I.oynamaKaniti([
      satir(2025, 'lig', 1000, 15, 6.7), satir(2025, 'hazirlik', 900, 10, 7.5), satir(2025, 'bilinmiyor', 700, 9, 7.0),
      satir(2025, 'kupa', 500, 6, 7.0, { mukerrerBelirsiz: 'ozdes' }), satir(2025, 'lig', 800, 9, 6.0, { kullanildi: false }),
      satir(2026, 'lig', 1500, 20, 7.1), satir(2027, 'lig', 100, 2, 6.0),
    ], 2026);
    expect(r).toEqual([2025, 1000, 15, 6700]);
  });

  it('en çok 3 sezon (son üç); satırı olmayan sezon dörtlüye girmez (bilinmiyor), sıfır dakikalı sezon uydurulmaz', () => {
    const r = I.oynamaKaniti([satir(2025, 'lig', 900, 10, 6.6), satir(2023, 'lig', 1000, 12, 6.7), satir(2022, 'lig', 1100, 14, 6.8), satir(2021, 'lig', 1200, 15, 6.9)], 2026);
    expect(r).toEqual([2025, 900, 10, 6600, 2023, 1000, 12, 6700, 2022, 1100, 14, 6800]);
    expect(r).toHaveLength(12);
  });

  it('bilinmeyen değer −1: reytingsiz sezon, maç sayısı bilinmeyen satır, dakikasız sezon', () => {
    expect(I.oynamaKaniti([satir(2025, 'lig', 1500, 20, null)], 2026)).toEqual([2025, 1500, 20, -1]);
    expect(I.oynamaKaniti([satir(2025, 'lig', 1500, Number.NaN, 6.5)], 2026)).toEqual([2025, 1500, -1, 6500]);
    expect(I.oynamaKaniti([satir(2025, 'lig', 0, 12, 6.5)], 2026)).toEqual([2025, -1, -1, -1]);
    // Reytingi olan satır ağırlığa girer, olmayan girmez (eksik reyting sıfır sayılmaz).
    expect(I.oynamaKaniti([satir(2025, 'lig', 1000, 15, 7.0), satir(2025, 'kupa', 1000, 15, null)], 2026)).toEqual([2025, 2000, 30, 7000]);
  });

  it('veri yok ya da geçersiz girdi: alan yazılmaz (null)', () => {
    expect(I.oynamaKaniti([], 2026)).toBeNull();
    expect(I.oynamaKaniti(undefined, 2026)).toBeNull();
    expect(I.oynamaKaniti([satir(2026, 'lig', 1000, 10, 6.5)], 2026)).toBeNull(); // yalnız tamamlanmamış sezon
    expect(I.oynamaKaniti([satir(2025, 'lig', 1000, 10, 6.5)], null)).toBeNull();
  });

  it('iki kez sayma yok: aynı satır listesi tek sayımdır; girdi değişmez', () => {
    const satirlar = [satir(2025, 'lig', 1000, 15, 6.7), satir(2024, 'lig', 1200, 18, 6.6)];
    const kopya = JSON.parse(JSON.stringify(satirlar));
    const a = I.oynamaKaniti(satirlar, 2026);
    expect(I.oynamaKaniti(satirlar, 2026)).toEqual(a);
    expect(satirlar).toEqual(kopya);
    expect(a).toEqual([2025, 1000, 15, 6700, 2024, 1200, 18, 6600]);
  });
});

describe('iceaktar çıktısı: `sure` alanı', () => {
  it('oyuncu kaydında düz tam sayı dörtlüleri olarak bulunur; sezonlar azalan, tamamlanmış sezonlar; alan yoksa kayıt eskisi gibi', () => {
    const kayitlar = Object.values<any>(K.temmuz.oyuncular);
    const surelu = kayitlar.filter((o) => o.sure !== undefined);
    expect(surelu.length).toBeGreaterThan(0);
    for (const o of surelu) {
      expect(Array.isArray(o.sure)).toBe(true);
      expect(o.sure.length % 4).toBe(0);
      expect(o.sure.length).toBeLessThanOrEqual(12);
      expect(o.sure.every((x: unknown) => Number.isInteger(x))).toBe(true);
      for (let i = 0; i < o.sure.length; i += 4) {
        expect(o.sure[i]).toBeLessThan(K.temmuz.baslangicYili); // yalnız tamamlanmış sezon
        if (i > 0) expect(o.sure[i]).toBeLessThan(o.sure[i - 4]);
        expect(o.sure[i + 1] === -1 || o.sure[i + 1] > 0).toBe(true);
        expect(o.sure[i + 3] === -1 || (o.sure[i + 3] >= 1000 && o.sure[i + 3] <= 10000)).toBe(true);
      }
    }
    // `oyuncuKaydi` yıl verilmezse alan yazmaz (eski çağrı biçimi).
    const s = K.sonuc.find((x: any) => x.reyting.durum === 'tamam');
    expect('sure' in I.oyuncuKaydi(s)).toBe(false);
    expect('sure' in I.oyuncuKaydi(s, K.temmuz.baslangicYili)).toBe(true);
  });

  it('değerler ham istatistik satırlarının toplamıdır (lig + resmi kupa/kıta; mükerrer ikinci kez sayılmaz)', () => {
    let kontrol = 0;
    for (const s of K.sonuc) {
      const kayit = K.temmuz.oyuncular[kk(s.oyunKimlik)];
      if (!kayit) continue;
      const beklenen = I.oynamaKaniti(s.istatistik, K.temmuz.baslangicYili);
      expect(kayit.sure ?? null, s.oyunKimlik).toEqual(beklenen);
      if (beklenen) {
        kontrol++;
        // Toplam dakika, tamamlanmış sezonda lig + kupa + kıta satırlarının dakikalarıdır.
        for (let i = 0; i < beklenen.length; i += 4) {
          const dk = s.istatistik.filter((r: any) => r.sezon === beklenen[i] && ['lig', 'kita', 'kupa'].includes(r.tur) && r.kullanildi !== false && !r.mukerrerBelirsiz).reduce((t: number, r: any) => t + r.min, 0);
          expect(beklenen[i + 1]).toBe(dk > 0 ? Math.round(dk) : -1);
        }
      }
    }
    expect(kontrol).toBeGreaterThan(3);
  });

  it('kıta kupası satırı olan oyuncuda dakikalar yarışmalar arasında toplanır', () => {
    const s = K.sonuc.find((x: any) => x.oyunKimlik === 'por:havuz-bir:2000');
    const kayit = K.temmuz.oyuncular[kk('por:havuz-bir:2000')];
    expect(kayit?.sure).toBeDefined();
    const sezon25 = s.istatistik.filter((r: any) => r.sezon === 2025 && r.tur !== 'hazirlik' && r.tur !== 'bilinmiyor');
    expect(sezon25.length).toBeGreaterThan(1);
    expect(kayit.sure[0]).toBe(2025);
    expect(kayit.sure[1]).toBe(sezon25.reduce((t: number, r: any) => t + r.min, 0));
  });

  it('2026/27 satırı temmuz katmanındaki `sure`yi değiştirmez; güncel katmanda da yalnız tamamlanmış sezonlar bulunur', () => {
    for (const o of Object.values<any>(K.guncel.oyuncular)) {
      if (!o.sure) continue;
      for (let i = 0; i < o.sure.length; i += 4) expect(o.sure[i]).toBeLessThan(K.guncel.baslangicYili);
    }
    for (const o of Object.values<any>(K.temmuz.oyuncular)) {
      if (!o.sure) continue;
      for (let i = 0; i < o.sure.length; i += 4) expect(o.sure[i]).toBeLessThanOrEqual(2025);
    }
  });

  it('katman doğrulaması: geçerli alan kabul; ad, kesirli sayı, yanlış sıra, uzunluk ve fazla sezon reddedilir; alan ad taşımaz', () => {
    expect(I.katmanDogrula(K.temmuz, K.dok).ok).toBe(true);
    expect(I.katmanDogrula(K.guncel, K.dok).ok).toBe(true);
    const h = Object.keys(K.temmuz.oyuncular).find((k) => K.temmuz.oyuncular[k].sure)!;
    const dene = (sure: unknown) => { const k = JSON.parse(JSON.stringify(K.temmuz)); k.oyuncular[h].sure = sure; return I.katmanDogrula(k, K.dok); };
    expect(dene([2025, 1500, 20, 6800]).ok).toBe(true);
    expect(dene([2025, 1500, 20, 6800, 2024, -1, -1, -1]).ok).toBe(true);
    expect(dene('Ad Soyad').ok).toBe(false);
    expect(dene(['2025', 1500, 20, 6800]).ok).toBe(false);
    expect(dene([2025, 1500, 20, 6800.5]).ok).toBe(false);
    expect(dene([2025, 1500, 20]).ok).toBe(false);
    expect(dene([]).ok).toBe(false);
    expect(dene([2024, 1500, 20, 6800, 2025, 1500, 20, 6800]).ok).toBe(false);
    expect(dene([2025, 1, 1, 1, 2024, 1, 1, 1, 2023, 1, 1, 1, 2022, 1, 1, 1]).ok).toBe(false);
    expect(dene({ a: 1 }).ok).toBe(false);
    // Başka alan adı hâlâ reddedilir (izinli anahtar listesi yalnız `sure` kadar genişledi).
    const k = JSON.parse(JSON.stringify(K.temmuz));
    k.oyuncular[h].dakikalar = [1, 2, 3, 4];
    expect(I.katmanDogrula(k, K.dok).ok).toBe(false);
  });

  it('motor ayrıştırıcısı aracın ürettiği katmanı reddetmeden okur ve `sure` alanlarını taşır', () => {
    const cal = parseLocalLayer(K.temmuz, K.temmuz.baslangicYili);
    const beklenen = Object.values<any>(K.temmuz.oyuncular).filter((o) => o.sure && Object.values<any>(o.ozellikler).some((a) => a.uygulanir === true)).length;
    expect(cal.counts.sure).toBe(beklenen);
    expect(beklenen).toBeGreaterThan(0);
  });

  it('boyut ölçümü: `sure` alanı katman dosyasını küçük bir oranda büyütür (oyuncu başına ≤ 85 bayt (3 sezon üst sınırı))', () => {
    const tam = JSON.stringify(K.temmuz).length;
    const k = JSON.parse(JSON.stringify(K.temmuz));
    let adet = 0;
    for (const o of Object.values<any>(k.oyuncular)) if (o.sure) { delete o.sure; adet++; }
    const sade = JSON.stringify(k).length;
    expect(adet).toBeGreaterThan(0);
    expect((tam - sade) / adet).toBeLessThanOrEqual(85);
    expect((tam - sade) / tam).toBeLessThan(0.2);
  });
});
