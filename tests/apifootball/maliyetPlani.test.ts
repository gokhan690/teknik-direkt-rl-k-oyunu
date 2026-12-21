/**
 * V8.2 maliyet planı (SENTETİK; gerçek ad yok; SORGU YOK): tanı sorgularını birleştirir, çifti tekler, diskteki ham yanıtları saymaz, çalıştırıcı yoktur.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_ANAHTAR, gecici, yukle } from './araclar';
import { csvSatirlar, isimDunyasiKur } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const S = (kategori: string, ucNokta: string, parametre: any, adet = 1, kapsam = 'k') => ({ kategori, neden: 'n', ucNokta, parametre, adet, kapsam });
const SB = (kategori: string, ucNokta: string, parametre: any, ustSinir: number, kapsam = 'k') => ({ kategori, neden: 'n', ucNokta, parametre, sablon: true, ustSinir, kapsam });
const dosya = (r: any, ad: string) => String(r.dosyalar.find((x: any) => x.ad === ad).icerik);

describe('maliyet planı', () => {
  it('çiftleri birleştirir (parametre sırası/biçimi fark etmez), şablon adetlerini toplar', async () => {
    const { maliyetPlani } = await yukle('maliyet-plani');
    const k = gecici();
    const r = maliyetPlani({ env: { API_FOOTBALL_DIR: k, API_FOOTBALL_KEY: TEST_ANAHTAR } as any, planlayici: false, sorgular: [
      S('a', 'players', 'id=5&season=2024'),
      S('b', 'players', { season: 2024, id: 5 }),
      S('c', 'teams', 'id=7'),
      SB('d', 'leagues', 'country=<ülke>&season=<yıl>', 3),
      SB('e', 'leagues', 'season=<yıl>&country=<ülke>', 4),
      { kategori: 'x', ucNokta: '' },
    ] });
    expect(r.ozet).toMatchObject({ toplamSorgu: 9, somut: 2, sablon: 7, tekilSatir: 3, girdiSatiri: 6 });
    const satir = await csvSatirlar(dosya(r, 'maliyet/plan.csv'));
    expect(satir).toHaveLength(3);
    const p = satir.find((x) => x.uc_nokta === 'players')!;
    expect(p).toMatchObject({ parametre: 'id=5&season=2024', adet: '1', kategori: 'a+b' });
    expect(satir.find((x) => x.uc_nokta === 'leagues')!.adet).toBe('7');
    expect(r.plan.gecersizGirdi).toBe(1);
  });

  it('diskte ham yanıtı olan somut sorguyu saymaz; erişilemez/bekleyen ayrı sayılır', async () => {
    const { maliyetPlani } = await yukle('maliyet-plani');
    const { Depo } = await yukle('depo');
    const k = gecici();
    const depo = new Depo(k);
    depo.hamYaz('players', { id: 5, season: 2024 }, { get: 'players', parameters: {}, errors: [], results: 0, paging: { current: 1, total: 1 }, response: [] });
    const r = maliyetPlani({ env: { API_FOOTBALL_DIR: k } as any, planlayici: false, sorgular: [S('a', 'players', 'id=5&season=2024'), S('a', 'players', 'id=6&season=2024')] });
    expect(r.ozet).toMatchObject({ toplamSorgu: 1, tekilSatir: 1 });
    expect(r.ozet.dislanan).toMatchObject({ diskte: 1 });
    const satir = await csvSatirlar(dosya(r, 'maliyet/plan.csv'));
    expect(satir.map((x) => x.parametre)).toEqual(['id=6&season=2024']);
  });

  it('çalıştırılmadı/onay bekler; kota ve süre hesabı; çıktıda ham JSON ya da anahtar yok', async () => {
    const { maliyetPlani } = await yukle('maliyet-plani');
    const k = gecici();
    mkdirSync(k, { recursive: true });
    writeFileSync(join(k, 'paket.json'), JSON.stringify({ plan: 'pro', limitGun: 7500 }));
    const sorgular = Array.from({ length: 360 }, (_, i) => S('a', 'teams', { id: 1000 + i }));
    const r = maliyetPlani({ env: { API_FOOTBALL_DIR: k, API_FOOTBALL_KEY: TEST_ANAHTAR } as any, planlayici: false, sorgular });
    expect(r.ozet).toMatchObject({ toplamSorgu: 360, calistirildi: false });
    expect(r.ozet.sureDakika).toBeGreaterThanOrEqual(2);
    expect(r.plan.onay).toMatchObject({ durum: 'bekliyor', calistirildi: false });
    expect(dosya(r, 'maliyet/plan.md')).toMatch(/çalıştırılmadı/i);
    expect(dosya(r, 'maliyet/plan.md')).toMatch(/onay/i);
    expect(r.dosyalar.map((x: any) => x.ad)).toEqual(['maliyet/plan.csv', 'maliyet/plan.md', 'maliyet/plan.json']);
    for (const f of r.dosyalar) {
      const t = String(f.icerik);
      expect(f.adIcerir).toBe(false);
      expect(t).not.toContain(TEST_ANAHTAR);
      for (const yasak of ['"response"', '"parameters"', '"paging"']) expect(t).not.toContain(yasak);
    }
    expect(JSON.parse(dosya(r, 'maliyet/plan.json')).onay.calistirildi).toBe(false);
  });

  it('bugünkü kalan kota defterinden hesaplanır; defter yoksa uyarı', async () => {
    const { maliyetPlani } = await yukle('maliyet-plani');
    const k = gecici();
    const bos = maliyetPlani({ env: { API_FOOTBALL_DIR: k } as any, planlayici: false, sorgular: [] });
    expect(bos.uyarilar.some((u: string) => u.includes('paket.json yok'))).toBe(true);
    expect(bos.ozet.toplamSorgu).toBe(0);
    const { utcGun } = await yukle('ortak');
    writeFileSync(join(k, 'kota.json'), JSON.stringify({ gun: utcGun(Date.now()), kullanilan: 10, apiKalan: 50 }));
    const r = maliyetPlani({ env: { API_FOOTBALL_DIR: k } as any, planlayici: false, sorgular: [] });
    expect(r.plan.kota.bugunKullanilan).toBe(10);
    expect(r.plan.kota.bugunKalan).toBe(r.plan.kota.bugunSiniri - 10);
  });

  it('planlayıcı sorguları sentetik dünyada eklenir, tanı sorgularıyla birleşir ve hiçbir dosya yazılmaz', async () => {
    const { maliyetPlani } = await yukle('maliyet-plani');
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    const { taniOrg } = await yukle('tani-org');
    const org = taniOrg({ env: d.env });
    const solo = maliyetPlani({ env: d.env, sorgular: [] });
    const birlesik = maliyetPlani({ env: d.env, sorgular: org.sorgular });
    expect(solo.plan.kaynakSayisi.planlayici).toBeGreaterThan(0);
    expect(birlesik.ozet.girdiSatiri).toBe(solo.ozet.girdiSatiri + org.sorgular.length);
    // planlayıcı ile tanı aynı isteği isterse tek satıra iner
    expect(birlesik.ozet.tekilSatir).toBeLessThan(birlesik.ozet.girdiSatiri);
    expect(birlesik.ozet.toplamSorgu).toBeGreaterThanOrEqual(solo.ozet.toplamSorgu);
    const satir = await csvSatirlar(dosya(birlesik, 'maliyet/plan.csv'));
    const anahtarlar = satir.map((x) => `${x.uc_nokta}?${x.parametre}`);
    expect(new Set(anahtarlar).size).toBe(anahtarlar.length);
  });
});
