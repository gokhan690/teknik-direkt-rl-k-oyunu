/**
 * Pilot hedefi: reytingi GERÇEKTEN hesaplanan ve oyun verisi olan en az 100 oyuncu (eşleşen sayısı hedef DEĞİL).
 * 118 eşleşme ile 74 / 99 / 100 hesaplanan: HTML metni, özet JSON, CLI çıktısı ve tam indirme kapısı aynı sonucu verir. SENTETİK veri; gerçek ad yok.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ESLESEN = 118;
const oyunVerisi = { attrs: Array.from({ length: 53 }, () => 100), injuryProne: 5 };

/** `hesaplanan` oyuncu "tamam" + oyun verisi var; 3 oyuncu "tamam" ama game: null; kalanı veri yetersiz. Toplam eşleşen = 118. */
function klasorKur(hesaplanan: number, oyunsuzTamam = 3) {
  const klasor = gecici();
  const oyuncular: any[] = [];
  const sonuc: any[] = [];
  for (let i = 0; i < ESLESEN; i++) {
    const hesapli = i < hesaplanan;
    const oyunsuz = !hesapli && i < hesaplanan + oyunsuzTamam;
    const key = `p${i}`;
    oyuncular.push({ key, name: `Oyuncu ${i}`, game: oyunsuz ? null : oyunVerisi });
    sonuc.push({
      oyunKimlik: key, ad: `Oyuncu ${i}`, kulup: 'Klub Ornek', ulke: 'TUR', tier: 1, apiId: 1000 + i, yas: 25,
      kategori: oyunsuz ? 'oyun-verisi-yok' : 'normal',
      reyting: { durum: hesapli || oyunsuz ? 'tamam' : 'yetersiz-veri', yetersizNeden: hesapli || oyunsuz ? null : 'dakika-az', adaylar: {}, degismeyen: {}, dakika: 2000, sezonlar: [] },
    });
  }
  const yaz = (ad: string, v: unknown) => writeFileSync(join(klasor, ad), JSON.stringify(v));
  yaz('oyun-paketi.json', { nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [{ name: 'Klub Ornek', key: 'TUR|1|Klub Ornek', players: oyuncular }] }] }] });
  yaz('esleme.json', { kulupler: [], oyuncular: [] });
  yaz('reyting-sonuc.json', { sonuc });
  mkdirSync(join(klasor, 'rapor'), { recursive: true });
  return klasor;
}

const DURUMLAR: [number, boolean][] = [[74, false], [99, false], [100, true]];

describe('pilot hedefi tek işlevi', () => {
  it('hesaplanan = tamam VE oyun verisi var; game: null "tamam" satır sayılmaz; eşleşen ≠ hesaplanan', async () => {
    const H = await yukle('pilot-hedef');
    for (const [n, ok] of DURUMLAR) {
      const satirlar = Array.from({ length: ESLESEN }, (_, i) => ({ durum: i < n + 3 ? 'tamam' : 'yetersiz-veri', kategori: i >= n && i < n + 3 ? 'oyun-verisi-yok' : 'normal', oyunVar: !(i >= n && i < n + 3) }));
      const h = H.pilotHedefi(satirlar, 100);
      expect(h.eslesen).toBe(118);
      expect(h.hesaplanan).toBe(n);
      expect(h.karsilandi).toBe(ok);
      expect(h.eksik).toBe(Math.max(0, 100 - n));
    }
    expect(H.hesaplananSatir({ durum: 'tamam', kategori: 'normal', oyunVar: false })).toBe(false);
    expect(H.hesaplananSatir({ durum: 'tamam', kategori: 'oyun-verisi-yok' })).toBe(false);
    expect(H.hesaplananSatir({ durum: 'tamam', kategori: 'normal', oyunVar: true })).toBe(true);
    expect(H.hesaplananSatir({ durum: 'yetersiz-veri', kategori: 'normal', oyunVar: true })).toBe(false);
  });

  it('metinler eşleşen ve hesaplananı karıştırmaz', async () => {
    const H = await yukle('pilot-hedef');
    const h = H.pilotHedefi(Array.from({ length: ESLESEN }, (_, i) => ({ durum: i < 74 ? 'tamam' : 'yetersiz-veri', kategori: 'normal', oyunVar: true })), 100);
    const m = H.pilotEksikMetni(h);
    expect(m).toContain('hesaplanan 74');
    expect(m).toContain('26 oyuncu eksik');
    expect(m).toContain('eşleşen 118 hedef sayılmaz');
    expect(m).toContain('pilot-tamamla');
    expect(m).toContain('plan --pilot-ek N');
    expect(H.pilotHedefMetni(h)).toContain('KARŞILANMADI');
  });
});

describe.each(DURUMLAR)('118 eşleşme, %i hesaplanan', (n, ok) => {
  it(`HTML raporu, özet JSON, CLI çıktısı ve tam indirme kapısı: hedef ${ok ? 'KARŞILANDI' : 'KARŞILANMADI'}`, async () => {
    const klasor = klasorKur(n);
    const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: gecici() };
    const r = (await yukle('raporlar')).pilotRaporu({ env });
    expect(r.oyuncu).toBe(118);
    expect(r.hesaplanan).toBe(n);
    expect(r.hedefKarsilandi).toBe(ok);

    // 1) HTML
    const html = readFileSync(join(klasor, 'rapor', 'pilot.html'), 'utf8');
    if (ok) expect(html).not.toContain('PİLOT HEDEFİ KARŞILANMADI');
    else {
      expect(html).toContain('PİLOT HEDEFİ KARŞILANMADI');
      expect(html).toContain(`Reytingi hesaplanan (oyun verisi olan) oyuncu: ${n}`);
      expect(html).toContain('Eşleşen oyuncu: 118');
    }
    expect(html).toContain(`${n}`);

    // 2) özet JSON (ad içermez)
    const ozet = JSON.parse(readFileSync(join(klasor, 'rapor', 'pilot-ozet.json'), 'utf8'));
    expect(ozet).toMatchObject({ eslesen: 118, hesaplanan: n, enAz: 100, karsilandi: ok, eksik: Math.max(0, 100 - n) });
    expect(JSON.stringify(ozet)).not.toContain('Klub Ornek');
    expect(JSON.stringify(ozet)).not.toContain('Oyuncu 1');

    // 3) CLI çıktısı (pilot-rapor): aynı karar
    const cli = spawnSync(process.execPath, [join(process.cwd(), 'scripts', 'apifootball', 'cli.mjs'), 'pilot-rapor'], { env: { ...process.env, ...env, API_FOOTBALL_KEY: '' }, encoding: 'utf8' });
    expect(cli.status).toBe(0);
    const cikti = cli.stdout + cli.stderr;
    expect(cikti).toContain(`reytingi hesaplanan ${n}`);
    expect(cikti).toContain(`hedef ${ok ? 'KARŞILANDI' : 'KARŞILANMADI'}`);
    if (!ok) { expect(cikti).toContain('pilot-tamamla'); expect(cikti).toContain('plan --pilot-ek N'); }

    // 4) tam indirme kapısı
    const P = await yukle('pilot-hedef');
    const engel = P.pilotHedefEngeli(klasor);
    if (ok) expect(engel).toEqual([]);
    else {
      expect(engel.length).toBeGreaterThan(0);
      expect(engel.join(' ')).toContain(`hesaplanan ${n}`);
      expect(P.pilotHedefEngeli(klasor, { bilincliOnay: true })).toEqual([]); // yalnız AÇIK bilinçli onayla
    }
    // durum metni (menü 6) aynı sayıyı söyler
    const { durumOzeti, durumMetni } = await yukle('calistir');
    const metin = durumMetni(durumOzeti({ env }));
    expect(metin).toContain(String(n));
  }, 60_000);
});
