/**
 * V8.2 isim tanısı (SENTETİK; gerçek ad yok; SORGU YOK): oyuncu hunisi, öneri analizi (güçlü/orta/zayıf kuralı), kısaltma çözümü, sorgu listesi,
 * mevcut isim paketinin DEĞİŞMEMESİ ve çıktıda ham yanıt/anahtar bulunmaması.
 */
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_ANAHTAR, gecici, yukle } from './araclar';
import { csvSatirlar, isimDunyasiKur } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const agac = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? agac(p) : [`${p}:${statSync(p).size}`]; }).sort();

async function kos() {
  const klasor = gecici(); const yerel = gecici();
  const d = await isimDunyasiKur(klasor, yerel);
  const env = { ...d.env, API_FOOTBALL_KEY: TEST_ANAHTAR } as NodeJS.ProcessEnv;
  const { taniIsim } = await yukle('tani-isim');
  const r = taniIsim({ env });
  const dosya = (ad: string) => r.dosyalar.find((x: any) => x.ad === ad);
  const huni = await csvSatirlar(String(dosya('isim/oyuncu-huni.csv').icerik));
  const oneri = await csvSatirlar(String(dosya('isim/oneri.csv').icerik));
  return { d, env, r, huni, oneri, dosya, klasor };
}
const bul = (satirlar: Record<string, string>[], key: string) => satirlar.find((s) => s.oyun_kimligi === key)!;

describe('isim tanısı: oyuncu hunisi', () => {
  it('her paket oyuncusu için bir satır; karar, neden, api alanları ve gösterim adı doğru', async () => {
    const { d, huni, r } = await kos();
    expect(r.dosyalar.map((x: any) => x.ad)).toEqual(['isim/oyuncu-huni.csv', 'isim/oneri.csv', 'isim/yeni-kabul.csv', 'isim/cakisma-denetim.csv', 'isim/oneri-ozet.md']);
    expect(r.dosyalar.filter((x: any) => x.adIcerir).map((x: any) => x.ad)).toEqual(['isim/oyuncu-huni.csv', 'isim/oneri.csv', 'isim/yeni-kabul.csv', 'isim/cakisma-denetim.csv']);
    expect(huni).toHaveLength(d.paketOyuncu.length);
    const { oyuncuAnahtari } = await yukle('isim-paketi');
    const a1 = bul(huni, 'a1');
    expect(a1.oyuncu_ozeti).toBe(oyuncuAnahtari('a1'));
    expect(a1).toMatchObject({ isim_karari: 'yazildi', esleme_durumu: 'eslesti', api_oyuncu_id: '9001', api_firstname: 'Birinci', api_dogum_tarihi: '1999-03-03', api_milliyet: 'Turkey', gosterim_adi: 'Birinci Gercekli', dogum_tarihi: '1999-03-03', kulup_dokum_anahtari: 'TUR|1|Klub A' });
    expect(a1.esleme_guveni).toBe('0.95');
    expect(bul(huni, 'a2')).toMatchObject({ isim_karari: 'kisaltmali', isim_neden: 'kisaltmali', gosterim_adi: '' });
    expect(bul(huni, 'a8')).toMatchObject({ isim_karari: 'diger', isim_neden: 'guven-dusuk' });
    expect(bul(huni, 'a6')).toMatchObject({ isim_karari: 'inceleme', isim_neden: 'dusuk-guven', api_oyuncu_id: '8004' });
    expect(bul(huni, 'a4')).toMatchObject({ isim_karari: 'eslesmedi', isim_neden: 'aday-yok', esleme_durumu: 'eslesmedi' });
    expect(r.ozet.isimKarari).toEqual({ yazildi: 2, kisaltmali: 2, inceleme: 1, eslesmedi: 6, diger: 5 });
  });
});

describe('isim tanısı: öneri analizi', () => {
  it('doğum + milliyet + kariyer (transfer / kulüp örtüşmesi) kanıtlı aday GÜÇLÜ; kanıtsız orta; yalnız ad zayıf; aday yok', async () => {
    const { oneri, r } = await kos();
    const a4 = bul(oneri, 'a4');
    expect(a4).toMatchObject({ kategori: 'eslesmedi', oneri_sinifi: 'guclu', aday1_api_id: '8001', aday1_dogum_kaniti: 'tam', aday1_milliyet_kaniti: 'uyumlu', aday1_transfer_kaniti: 'evet', aday1_kulup_ortusme: '' });
    expect(a4.mevcut_kural_reddi).toContain('aday-yok');
    expect(bul(oneri, 'a6')).toMatchObject({ kategori: 'inceleme', oneri_sinifi: 'guclu', aday1_api_id: '8004', aday1_kulup_ortusme: '11' });
    expect(bul(oneri, 'a6').mevcut_kural_reddi).toContain('esleme-neden=dusuk-guven');
    expect(bul(oneri, 'a10')).toMatchObject({ oneri_sinifi: 'orta', aday1_api_id: '8006', aday1_dogum_kaniti: 'tam' });
    expect(bul(oneri, 'a5')).toMatchObject({ oneri_sinifi: 'zayif', aday1_api_id: '8003', aday1_dogum_kaniti: 'yaklasik-yil' });
    expect(bul(oneri, 'a9')).toMatchObject({ oneri_sinifi: 'aday-yok', aday_sayisi: '0' });
    expect(r.ozet.esigiDusurmedenKurtarilabilir).toBe(2);
    expect(r.ozet.adaySiz).toBeGreaterThanOrEqual(1);
  });

  it('doğum günü çelişen aday hiç listelenmez; API kimliği başka oyuncuya bağlıysa en fazla orta', async () => {
    const { oneri } = await kos();
    const a4 = bul(oneri, 'a4');
    const idler = [1, 2, 3].map((i) => a4[`aday${i}_api_id`]);
    expect(idler).not.toContain('8007');
    const a7 = bul(oneri, 'a7');
    expect(a7).toMatchObject({ oneri_sinifi: 'orta', aday1_api_id: '9001', aday1_dogum_kaniti: 'tam' });
    expect(a7.aday1_not).toContain('api-kimligi-baska-oyuncuda');
    expect(a7.mevcut_kural_reddi).toContain('aynı API kimliğini');
  });

  it('kısaltmalı: yerelde tam ad varsa yerelde-var (+ ad), yoksa sorgu-gerekir ve sorgu listesinde', async () => {
    const { oneri, r } = await kos();
    expect(bul(oneri, 'a2')).toMatchObject({ kategori: 'kisaltmali', kisaltma_cozumu: 'yerelde-var', kisaltma_cozum_ad: 'Abel Qrstuv', kisaltma_cozum_kaynagi: 'transfers' });
    expect(bul(oneri, 'a3')).toMatchObject({ kisaltma_cozumu: 'sorgu-gerekir', kisaltma_cozum_ad: '' });
    expect(r.sorgular).toContainEqual({ kategori: 'isim-kisaltma', neden: 'kisaltmali-ad-tam-ad-yerelde-yok', ucNokta: 'players', parametre: { id: 9003, season: 2024 }, adet: 1, asama: 1, fayda: { tur: 'isim', hedef: expect.stringMatching(/^h[0-9a-f]{16}$/) }, kapsam: expect.stringMatching(/^oyuncu:h[0-9a-f]{16}$/) });
    expect(r.sorgular.some((s: any) => s.parametre.id === 9002)).toBe(false);
    // doğum tarihi yerelde olmayan en iyi aday için doğrulama sorgusu
    expect(r.sorgular.some((s: any) => s.kategori === 'isim-aday-dogrulama' && s.parametre.id === 8003 && s.parametre.season === 2025)).toBe(true);
    expect(r.ozet.kisaltmaCozumu).toEqual({ 'yerelde-var': 1, 'sorgu-gerekir': 1 });
  });

  it('özet metni sınıf kurallarını ve sayıları yazar, ad içermez', async () => {
    const { dosya } = await kos();
    const md = String(dosya('isim/oneri-ozet.md').icerik);
    expect(md).toContain('GÜÇLÜ');
    expect(md).toContain('Eşiği düşürmeden');
    expect(md).toContain('guclu:');
    expect(md).not.toMatch(/Ulkir|Vurat|Gercekli/);
  });
});

describe('isim tanısı: kararlar değişmez, sızıntı yok', () => {
  it('isim paketi tanı öncesi ve sonrası BAYT BAYT aynı; klasörde hiçbir dosya oluşmaz/değişmez', async () => {
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    const M = await yukle('isim-paketi');
    const once = JSON.stringify(M.isimPaketiKur({ env: d.env }).paket);
    const dizinOnce = agac(klasor).concat(agac(yerel));
    const { taniIsim } = await yukle('tani-isim');
    taniIsim({ env: d.env });
    const sonra = JSON.stringify(M.isimPaketiKur({ env: d.env }).paket);
    expect(sonra).toBe(once);
    expect(agac(klasor).concat(agac(yerel))).toEqual(dizinOnce);
    const { ESIK } = await yukle('eslestir');
    expect(ESIK.kabul).toBe(0.8);
  });

  it('hiçbir çıktıda ham API yanıtı biçimi ya da anahtar yok; ham klasör dosyası kopyalanmaz', async () => {
    const { r } = await kos();
    for (const f of r.dosyalar) {
      const t = String(f.icerik);
      expect(t).not.toContain(TEST_ANAHTAR);
      for (const yasak of ['"response"', '"parameters"', '"paging"', '"errors"', '"get":']) expect(t).not.toContain(yasak);
      expect(f.ad.startsWith('ham/')).toBe(false);
    }
  });

  it('girdi yoksa çökmez: uyarı verir', async () => {
    const { taniIsim } = await yukle('tani-isim');
    const bos = gecici();
    const r = taniIsim({ env: { API_FOOTBALL_DIR: bos, API_FOOTBALL_YEREL: bos } as unknown as NodeJS.ProcessEnv });
    expect(r.dosyalar).toEqual([]);
    expect(r.uyarilar[0]).toContain('oyun-paketi.json');
    // eşleme/kimlik tablosu yok: yine de huni üretilir
    const k = gecici();
    const d = await isimDunyasiKur(k, gecici());
    const fs = await import('node:fs');
    fs.rmSync(join(k, 'esleme.json'));
    fs.rmSync(join(k, 'kimlik-tablosu.json'));
    const r2 = taniIsim({ env: d.env });
    expect(r2.uyarilar.some((u: string) => u.includes('esleme.json'))).toBe(true);
    const huni = await csvSatirlar(String(r2.dosyalar[0].icerik));
    expect(huni.every((s) => s.isim_karari === 'diger' && s.isim_neden === 'esleme-kaydi-yok')).toBe(true);
  });
});
