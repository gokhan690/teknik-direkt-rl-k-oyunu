/**
 * Kulüp kabul ölçütü (V8): "doğrulandı ama zayıf kanıt" kulüpler. SENTETİK; bütün adlar uydurmadır.
 * 12 senaryo: biri lig bağlamıyla KABUL edilir, on biri kodlu nedenle REDDEDİLİR; hiçbir ret kodu kapalı kümenin dışına çıkmaz.
 */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const benzerlik = (a: string, b: string) => (a === b ? 1 : a.slice(0, 12) === b.slice(0, 12) ? 0.95 : a.slice(0, 4) === b.slice(0, 4) ? 0.5 : 0.2);
const adlar: Record<number, string> = { 11: 'Sentklub Alfa', 12: 'Sentklub Bravo', 13: 'Sentklub Alfx' };

const kayit = (ek: any = {}) => ({ kaynak: 'ligler.json', onaylar: [], apiTakimId: 11, ligId: 1001, kanit: { ad: 1, sehir: null, ulke: null, kurulus: null, kadro: null, gecmisLig: null }, ...ek });
const ligKayit = (ek: any = {}) => ({ durum: 'dogrulandi', oran: 0.9, kademe: 1, kod: 'TUR', ...ek });
const liste = (...ids: number[]) => new Map([[2025, new Set(ids)]]);

async function olc(ek: any = {}) {
  const m = await yukle('isim-kulup');
  const g = { kayit: kayit(ek.kayit), kod: 'TUR', kademe: 1, paketAd: 'Sentklub Alfa', ligKayit: ligKayit(ek.lig), takim: { ad: 'Sentklub Alfa' }, ligTakimlari: liste(11, 12, 14), takimAdi: (id: number) => adlar[id] ?? null, benzerlik, ...ek.girdi };
  if ('ligKayit' in (ek.girdi ?? {}) && ek.girdi.ligKayit === null) g.ligKayit = null;
  return { m, r: m.kulupKabulOlcutu(g) };
}

describe('kulüp kabul ölçütü: zayıf kanıt (ligler.json, bağımsız onay yok)', () => {
  it('1) onaylı kayıt (bağımsız onay var) doğrudan kabul', async () => {
    const { r } = await olc({ kayit: { onaylar: ['sehir'] } });
    expect(r).toMatchObject({ kabul: true, sinif: 'onayli' });
  });
  it('2) ligler.json kaydı: lig bağlamı güçlüyse (doğrulanmış lig, listede, ad ≥ 0,8, açık fark) kabul — sınıf lig-baglami', async () => {
    const { r } = await olc();
    expect(r).toMatchObject({ kabul: true, sinif: 'lig-baglami' });
    expect(r.ayrinti).toContain('lig-baglami');
    expect(r.eksik).toContain('sehir-verisi-yok'); // eksik kanıt gizlenmez
  });
  it('3) lig kimliği yok → ret', async () => {
    const { r } = await olc({ kayit: { ligId: null } });
    expect(r).toMatchObject({ kabul: false, sinif: 'zayif' });
    expect(r.ret).toContain('lig-kimligi-yok');
  });
  it('4) lig kaydı yok → ret', async () => {
    const { r } = await olc({ girdi: { ligKayit: null } });
    expect(r.ret).toContain('lig-kaydi-yok');
  });
  it('5) lig doğrulanmamış → ret', async () => {
    const { r } = await olc({ lig: { durum: 'supheli' } });
    expect(r.ret).toContain('lig-dogrulanmadi');
  });
  it('6) lig oranı eşik altı → ret (eşik gevşetilmez)', async () => {
    const { r } = await olc({ lig: { oran: 0.7 } });
    expect(r.ret).toContain('lig-orani-dusuk');
  });
  it('7) kademe ya da ülke uyumsuz → ret', async () => {
    expect((await olc({ lig: { kademe: 2 } })).r.ret).toContain('kademe-uyumsuz');
    expect((await olc({ lig: { kod: 'GER' } })).r.ret).toContain('ulke-uyumsuz');
  });
  it('8) takım API lig listesinde yok → ret', async () => {
    const { r } = await olc({ girdi: { ligTakimlari: liste(12, 14) } });
    expect(r.ret).toContain('lig-listesinde-yok');
  });
  it('9) ad benzerliği düşük → ret', async () => {
    const { r } = await olc({ kayit: { kanit: { ad: 0.5 } }, girdi: { takim: { ad: 'Baska Ad' } } });
    expect(r.ret).toContain('ad-dusuk');
  });
  it('10) aynı listede neredeyse aynı adlı başka takım var (açık fark yok) → ret', async () => {
    const { r } = await olc({ girdi: { ligTakimlari: liste(11, 13) } });
    expect(r.ret).toContain('fark-yetersiz');
  });
  it('11) saklı kanıt açıkça ters (ülke 0 / şehir çok düşük / kuruluş 0 / kadro 0) → kesin ret', async () => {
    expect((await olc({ kayit: { kanit: { ad: 1, ulke: 0 } } })).r.ret).toContain('ulke-celiski');
    expect((await olc({ kayit: { kanit: { ad: 1, sehir: 0.2 } } })).r.ret).toContain('sehir-celiski');
    expect((await olc({ kayit: { kanit: { ad: 1, kurulus: 0 } } })).r.ret).toContain('kurulus-celiski');
    expect((await olc({ kayit: { kanit: { ad: 1, kadro: { eslesen: 0, oran: 0, paketOyuncu: 12, apiOyuncu: 25 } } } })).r.ret).toContain('kadro-celiski');
  });
  it('12) kanıt hiç hesaplanmamış kayıt: eksik kodu kanit-hesaplanmamis; yine de lig bağlamı yapısal olarak güçlüyse kabul, değilse ret', async () => {
    const a = await olc({ kayit: { kanit: undefined } });
    expect(a.r.eksik).toEqual(['kanit-hesaplanmamis']);
    // kanıtsız kayıtta ad puanı kayıttan değil benzerlikten hesaplanır
    expect(a.r.kabul).toBe(true);
    const b = await olc({ kayit: { kanit: undefined }, girdi: { takim: { ad: 'Baska Ad' } } });
    expect(b.r.kabul).toBe(false);
    expect(b.r.ret).toContain('ad-dusuk');
  });
  it('bütün üretilen kodlar kapalı kümededir', async () => {
    const m = await yukle('isim-kulup');
    const senaryolar = [{ kayit: { ligId: null } }, { lig: { oran: 0.1 } }, { lig: { kademe: 3, kod: 'GER' } }, { girdi: { ligTakimlari: liste(13) } }, { kayit: { kanit: { ad: 1, ulke: 0, sehir: 0.1, kurulus: 0 } } }, {}];
    for (const s of senaryolar) {
      const { r } = await olc(s);
      for (const k of [...r.ayrinti, ...r.ret, ...r.eksik]) expect(m.KULUP_AYRINTI_KODLARI, k).toContain(k);
    }
  });
});
