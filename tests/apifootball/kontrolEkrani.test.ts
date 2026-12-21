import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { eskiKur, yaz, yeniKur } from './guncelleKur';

/* eslint-disable @typescript-eslint/no-explicit-any */
const sessiz = () => {};

async function modelUret(): Promise<{ eski: string; model: any; k: any; g: any }> {
  const g = await yukle('guncelle');
  const k = await yukle('kontrol-ekrani');
  const kok = gecici();
  const eski = join(kok, 'V8');
  const yeni = join(kok, 'V81');
  eskiKur(eski);
  yeniKur(yeni);
  yaz(eski, 'veri-yerel/isimler/isim-raporu.csv', ['tur,anahtar,durum,neden', 'kulup,a,yazildi,', 'kulup,b,eslesmedi,kanit-yok', 'kulup,c,eslesmedi,kanit-yok', 'hoca,d,eslesmedi,hoca-belirsiz', 'oyuncu,e,yazildi,'].join('\n'));
  yaz(eski, 'veri-ham/api-football/rapor/pilot-rapor.html', '<html></html>');
  const r = await g.guncelle({
    yeniKok: yeni, kok: eski, log: sessiz,
    adimCalistir: async ({ id }: any) => (id === 'plan-isim' ? { kod: 0, cikti: 'Plan: 12 sorgu <b>gerekir</b>\n' } : id === 'durum' ? { kod: 2, cikti: 'uyarı\n' } : { kod: 0, cikti: 'tamam\n' }),
    kontrolYaz: async (m: any) => k.kontrolEkraniYaz({ kok: eski, model: m, env: {} }),
  });
  return { eski, model: r.model, k, g };
}

describe('kontrol ekranı (HTML)', () => {
  it('geçti/kaldı rozetleri, sürüm, sayılar, korunanlar ve bağlantılar yazılır', async () => {
    const { eski, model } = await modelUret();
    const html = readFileSync(join(eski, 'veri-yerel/raporlar/kontrol.html'), 'utf8');
    expect(html).toContain('V8.3');
    expect(html).toContain('GÜNCELLEME GEÇTİ');
    expect(html).toMatch(/GEÇTİ/);
    expect(html).toContain('UYARI'); // durum adımı
    expect(html).toContain('ONAY BEKLİYOR');
    expect(html).toContain('8.0.0');
    expect(html).toContain('8.1.0');
    // kulüp eşleşmesi önce/sonra
    expect(html).toMatch(/2\s*\/\s*3/);
    // ham veri adedi
    expect(html).toContain('Kota defteri');
    // isim paketi sayıları ve eksik nedenleri
    expect(html).toContain('kanit-yok');
    expect(html).toContain('hoca-belirsiz');
    // bağlantılar göreli ve kodlanmış
    expect(html).toContain('href="../../veri-ham/api-football/rapor/pilot-rapor.html"');
    expect(model.adimlar.length).toBeGreaterThan(15);
    for (const a of model.adimlar) expect(html, a.id).toContain(a.ad.replace(/&/g, '&amp;'));
  });

  it('dış kaynak yüklemez, betik içermez; sorgu çıktısındaki HTML kaçırılır', async () => {
    const { eski } = await modelUret();
    const html = readFileSync(join(eski, 'veri-yerel/raporlar/kontrol.html'), 'utf8');
    expect(html).not.toMatch(/<script/i);
    expect(html).not.toMatch(/(src|href)="https?:/i);
    expect(html).not.toMatch(/url\(\s*['"]?https?:/i);
    expect(html).not.toMatch(/@import/);
    expect(html).toContain('&lt;b&gt;gerekir&lt;/b&gt;');
    expect(html).not.toContain('<b>gerekir</b>');
  });

  it('başarısız güncelleme: KALDI ve GERI-AL önerisi; eksik rapor dosyaları "yok" işaretlenir', async () => {
    const g = await yukle('guncelle');
    const k = await yukle('kontrol-ekrani');
    const kok = gecici();
    eskiKur(join(kok, 'V8'));
    yeniKur(join(kok, 'V81'));
    const r = await g.guncelle({
      yeniKok: join(kok, 'V81'), kok: join(kok, 'V8'), log: sessiz,
      adimCalistir: async ({ id }: any) => (id === 'isim' ? { kod: 1, cikti: 'hata\n' } : { kod: 0, cikti: '' }),
      kontrolYaz: async (m: any) => k.kontrolEkraniYaz({ kok: join(kok, 'V8'), model: m, env: {} }),
    });
    expect(r.basari).toBe(false);
    const html = readFileSync(join(kok, 'V8', 'veri-yerel/raporlar/kontrol.html'), 'utf8');
    expect(html).toContain('GÜNCELLEME KALDI');
    expect(html).toContain('KALDI');
    expect(html).toContain('ATLANDI');
    expect(html).toContain('GERI-AL.cmd');
  });

  it('isimOzeti: paket yoksa kapalı; varsa bölüm sayıları, tam adlı oyuncu sayısı ve mod; kurgusal mod kapatır', async () => {
    const k = await yukle('kontrol-ekrani');
    const kok = gecici();
    expect(k.isimOzeti(kok, {}).paketVar).toBe(false);
    eskiKur(kok);
    const o = k.isimOzeti(kok, {});
    expect(o.paketVar).toBe(true);
    expect(o.sayilar.kulupler).toBe(1);
    expect(o.tamAdli).toBe(1);
    expect(o.mod.arac).toBe('acik');
    expect(k.isimOzeti(kok, { API_FOOTBALL_ISIM_MODU: 'kurgusal' }).mod.arac).toBe('kapali');
  });

  it('geri alma sayfası: geçti ve sorunlu durumlar', async () => {
    const k = await yukle('kontrol-ekrani');
    const ham = { adet: 5, boyut: 10, iz: 'x' };
    const yedek = { ad: 'yedek-1', manifest: { zaman: '2026-01-01T00:00:00Z', dosyaSayisi: 3 } };
    const iyi = k.geriAlHtml({ yedek, sonuc: { bozuk: [], ham: { once: ham, sonra: ham, esit: true }, dogrulanan: 3, geriYazilan: ['a'], silinen: [], korunan: [] } });
    expect(iyi).toContain('GERİ ALMA GEÇTİ');
    const kotu = k.geriAlHtml({ yedek, sonuc: { bozuk: ['b'], ham: { once: ham, sonra: ham, esit: true }, dogrulanan: 2, geriYazilan: [], silinen: [], korunan: [] } });
    expect(kotu).toContain('GERİ ALMA SORUNLU');
  });
});
