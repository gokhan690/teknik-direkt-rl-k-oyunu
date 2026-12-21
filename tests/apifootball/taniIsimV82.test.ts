/**
 * V8.2 isim tanısı, aşama 2 (SENTETİK; gerçek ad yok; SORGU YOK): "API kimliği başka oyuncuda" denetimi, yeni kuralın önizlemesi (yeni-kabul.csv),
 * kimlik kümesi sayısı ve somut sorgu sözleşmesi.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_ANAHTAR, gecici, yukle } from './araclar';
import { csvSatirlar, isimDunyasiKur } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function kos(degistir?: (esleme: any) => void) {
  const klasor = gecici(); const yerel = gecici();
  const d = await isimDunyasiKur(klasor, yerel);
  if (degistir) {
    const p = join(klasor, 'esleme.json');
    const e = JSON.parse(readFileSync(p, 'utf8'));
    degistir(e);
    writeFileSync(p, JSON.stringify(e));
  }
  const env = { ...d.env, API_FOOTBALL_KEY: TEST_ANAHTAR } as NodeJS.ProcessEnv;
  const { taniIsim } = await yukle('tani-isim');
  const r = taniIsim({ env });
  const dosya = (ad: string) => r.dosyalar.find((x: any) => x.ad === ad);
  const cakisma = await csvSatirlar(String(dosya('isim/cakisma-denetim.csv').icerik));
  const yeni = await csvSatirlar(String(dosya('isim/yeni-kabul.csv')?.icerik ?? ''));
  return { r, dosya, cakisma, yeni };
}

describe('isim tanısı (aşama 2): kimlik çakışma denetimi', () => {
  it('iki paket oyuncusu aynı doğum + benzer ad ise paket-kopyasi-olasi; dosya gerçek ad içerir diye işaretlidir', async () => {
    const { r, dosya, cakisma } = await kos();
    expect(dosya('isim/cakisma-denetim.csv').adIcerir).toBe(true);
    expect(dosya('isim/yeni-kabul.csv').adIcerir).toBe(true);
    const a7 = cakisma.find((s) => s.oyun_kimligi === 'a7')!;
    expect(a7).toMatchObject({ api_oyuncu_id: '9001', mevcut_bagli_oyun_kimligi: 'a1', sinif: 'paket-kopyasi-olasi', mevcut_dogum_kaniti: 'tam' });
    expect(r.ozet.cakisma.sinif['paket-kopyasi-olasi']).toBeGreaterThanOrEqual(1);
  });

  it('bağlı eşleşmenin doğum kanıtı zayıf, yeni aday tam doğum + soyad + ilk ad uyumluysa mevcut-zayif-yeni-guclu (otomatik değişmez)', async () => {
    const { cakisma, r } = await kos((e) => { const b1 = e.oyuncular.find((o: any) => o.oyunKimlik === 'b1'); b1.apiId = 8001; b1.gerekce.dogum = 0.9; });
    const a4 = cakisma.find((s) => s.oyun_kimligi === 'a4' && s.api_oyuncu_id === '8001')!;
    expect(a4).toMatchObject({ mevcut_bagli_oyun_kimligi: 'b1', mevcut_dogum_kaniti: 'yil', yeni_dogum_kaniti: 'tam', yeni_ilk_ad_uyumu: 'evet', sinif: 'mevcut-zayif-yeni-guclu' });
    expect(a4.aciklama).toContain('DEĞİŞTİRİLMEZ');
    expect(r.ozet.cakisma.sinif['mevcut-zayif-yeni-guclu']).toBeGreaterThanOrEqual(1);
  });

  it('bağlı eşleşmenin doğum kanıtı da tam ise mevcut-guclu', async () => {
    const { cakisma } = await kos((e) => { const b1 = e.oyuncular.find((o: any) => o.oyunKimlik === 'b1'); b1.apiId = 8001; });
    expect(cakisma.find((s) => s.oyun_kimligi === 'a4' && s.api_oyuncu_id === '8001')).toMatchObject({ mevcut_dogum_kaniti: 'tam', sinif: 'mevcut-guclu' });
  });
});

describe('isim tanısı (aşama 2): yeni kural önizlemesi, küme sayısı, sorgu sözleşmesi', () => {
  it('önizleme yazılı eşleşmeleri değiştirmez; özet küme ve huni sayılarını taşır', async () => {
    const { r, yeni } = await kos();
    const y = r.ozet.yeniKural;
    expect(y).not.toBeNull();
    expect(y.degisen).toBe(0);
    expect(y.eklenen).toBe(yeni.length);
    expect(y.huniSonra.eslesti).toBe(y.huniOnce.eslesti + y.eklenen);
    expect(r.ozet.kimlikKumesi).toMatchObject({ kume: expect.any(Number), cakisanGrup: expect.any(Number) });
    const md = String(r.dosyalar.find((x: any) => x.ad === 'isim/oneri-ozet.md').icerik);
    expect(md).toContain('kimlik kümesi');
    expect(md).toContain('YAZILMADI');
  });

  it('bütün sorgular somut: parametre nesne, adet 1, aşama 1, fayda var; `,` ya da `<` yok', async () => {
    const { r } = await kos();
    expect(r.sorgular.length).toBeGreaterThan(0);
    for (const s of r.sorgular) {
      expect(typeof s.parametre).toBe('object');
      expect(s.adet).toBe(1);
      expect(s.asama).toBe(1);
      expect(['isim', 'kulup']).toContain(s.fayda.tur);
      for (const v of Object.values(s.parametre)) { expect(typeof v).toBe('number'); expect(String(v)).not.toMatch(/[,<>]/); }
      if (s.ucNokta === 'players') expect(Object.keys(s.parametre).sort()).toEqual(['id', 'season']);
    }
    const anahtar = r.sorgular.map((s: any) => `${s.ucNokta}?${JSON.stringify(s.parametre)}`);
    expect(new Set(anahtar).size).toBe(anahtar.length);
  });
});
