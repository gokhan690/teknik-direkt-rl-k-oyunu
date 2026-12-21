/**
 * Oyuncu hunisi (V8): eşleşme → isim → reyting → kalibrasyon aşamalarında düşen HER oyuncunun kapalı kümeden bir neden kodu vardır;
 * katman dosyasıyla çapraz kontrol; yeni çıktı dosya adları dağıtım taramasının yasak ad kalıbına uyar. SENTETİK; adlar uydurmadır.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { tara, YASAK_DOSYA_ADI } from '../veri/distTarama';
import { gecici, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const yazJson = (p: string, v: unknown) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, JSON.stringify(v)); };
const temizle: string[] = [];
afterEach(() => { for (const d of temizle.splice(0)) rmSync(d, { recursive: true, force: true }); });

const oyuncu = (key: string) => ({ key, first: 'Sentad', last: key, line: 'M', born: 2000, bd: '01-01', nat: 'TUR', game: null });
const ADAY = { ozellik: 70 };
const sonuc = (oyunKimlik: string, apiId: number, reyting: any, ek: any = {}) => ({ oyunKimlik, apiId, reyting, ...ek });
const tamam = { durum: 'tamam', adaylar: ADAY, dakika: 900, sezonlar: [2025] };

/** 10 eşleme satırı; her biri bir aşamada düşer ya da hepsinden geçer. */
function kur() {
  const k = gecici(); const y = gecici();
  temizle.push(k, y);
  const kimlikler = ['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7', 'p8', 'p9'];
  yazJson(join(k, 'oyun-paketi.json'), { nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [{ name: 'Sentklub', players: kimlikler.map(oyuncu) }] }] }] });
  const esleme = [...kimlikler.map((x, i) => ({ oyunKimlik: x, apiId: 100 + i, guven: 0.95 })), { oyunKimlik: 'yok', apiId: 199, guven: 0.95 }];
  yazJson(join(k, 'esleme.json'), { surum: 2, oyuncular: esleme });
  yazJson(join(k, 'reyting-sonuc.json'), { sonuc: [
    sonuc('p1', 100, tamam), // her aşamadan geçer
    sonuc('p2', 101, tamam), // isim yazılmaz (güven düşük)
    sonuc('p3', 102, { durum: 'yetersiz-veri', yetersizNeden: 'dakika-az' }),
    sonuc('p4', 103, { durum: 'yetersiz-veri', yetersizNeden: 'api-satiri-yok' }),
    sonuc('p5', 104, { durum: 'tamam', adaylar: {}, ca: null, dakika: 900, sezonlar: [2025] }), // reyting tamam ama aday yok → kalibrasyona geçmez
    sonuc('p6', 105, tamam, { kategori: 'oyun-verisi-yok' }),
    sonuc('p7', 106, { durum: 'yetersiz-veri', yetersizNeden: 'yalniz-hazirlik-ya-da-milli-takim' }),
    sonuc('p8', 107, tamam), sonuc('p9', 108, tamam),
  ] });
  const isimSatirlari = [
    ...kimlikler.map((x, i) => (x === 'p2' ? { tur: 'oyuncu', oyunKimlik: x, apiId: 100 + i, durum: 'yazilmadi', neden: 'guven-dusuk' } : { tur: 'oyuncu', oyunKimlik: x, apiId: 100 + i, durum: 'yazildi', ad: 'Gerad Gersoyad' })),
    { tur: 'oyuncu', oyunKimlik: 'yok', apiId: 199, durum: 'yazilmadi', neden: 'dokumde-yok' },
  ];
  return { k, y, env: { API_FOOTBALL_DIR: k, API_FOOTBALL_YEREL: y } as NodeJS.ProcessEnv, isimSatirlari };
}

describe('oyuncu hunisi', () => {
  it('her düşen oyuncu için kapalı kümeden neden kodu; sayılar aşama aşama tutarlı', async () => {
    const m = await yukle('isim-huni');
    const { env, isimSatirlari } = kur();
    const { satirlar, ozet } = m.oyuncuHunisiKur({ env, isimSatirlari });
    expect(ozet).toMatchObject({ toplam: 10, eslesti: 9, isimYazildi: 8, reytingHesaplandi: 5 });
    for (const s of satirlar) {
      if (!s.eslesti) expect(m.HUNI_KODLARI.eslesme).toContain(s.eslesmeNeden);
      if (!s.isim) expect(m.HUNI_KODLARI.isim, s.oyunKimlik).toContain(s.isimNeden);
      if (!s.reyting) expect(m.HUNI_KODLARI.reyting, s.oyunKimlik).toContain(s.reytingNeden);
      if (!s.kalibrasyon) expect(m.HUNI_KODLARI.kalibrasyon, s.oyunKimlik).toContain(s.kalibrasyonNeden);
      if (!s.eslesti || !s.isim || !s.reyting || !s.kalibrasyon) expect(s.dusus, s.oyunKimlik).not.toBe('');
    }
    const n = Object.fromEntries(satirlar.map((s: any) => [s.oyunKimlik, s]));
    expect(n.p3.reytingNeden).toBe('dakika-yetersiz');
    expect(n.p4.reytingNeden).toBe('api-satiri-yok');
    expect(n.p6.reytingNeden).toBe('oyun-verisi-yok');
    expect(n.p7.reytingNeden).toBe('yalniz-hazirlik-ya-da-milli-takim');
    expect(n.p5).toMatchObject({ reyting: true, kalibrasyon: false, kalibrasyonNeden: 'aday-yok' }); // reyting var ama kalibrasyona geçmedi
    expect(n.p2).toMatchObject({ isim: false, isimNeden: 'guven-dusuk', reyting: true });
    expect(n.yok).toMatchObject({ eslesti: false, eslesmeNeden: 'dokumde-yok' });
    expect(n.p1.dusus).toBe('');
  });
  it('katman dosyası varsa çapraz kontrol: beklenen-var-dosyada-yok tutarsızlığı işaretlenir', async () => {
    const m = await yukle('isim-huni');
    const kat = await yukle('katman-oku');
    const { env, isimSatirlari, y } = kur();
    yazJson(join(y, kat.KATMAN_DOSYASI), { oyuncular: { [kat.kimlikAnahtari('p1')]: {} } }); // yalnız p1 katmanda
    const { satirlar, ozet } = m.oyuncuHunisiKur({ env, isimSatirlari });
    const n = Object.fromEntries(satirlar.map((s: any) => [s.oyunKimlik, s]));
    expect(n.p1.kalibrasyon).toBe(true);
    expect(n.p8).toMatchObject({ kalibrasyon: false, kalibrasyonNeden: 'katmanda-yok-neden-bilinmiyor' });
    expect(ozet.tutarsiz).toBeGreaterThan(0);
  });
  it('anahtar çakışması: aynı oyun kimliği iki satırda ise yalnız sonraki katmanda kalır, ilki kodlanır', async () => {
    const m = await yukle('isim-huni');
    const { k, env, isimSatirlari } = kur();
    yazJson(join(k, 'reyting-sonuc.json'), { sonuc: [sonuc('p1', 100, tamam), sonuc('p1', 150, tamam)] });
    yazJson(join(k, 'esleme.json'), { surum: 2, oyuncular: [{ oyunKimlik: 'p1', apiId: 100, guven: 0.9 }, { oyunKimlik: 'p1', apiId: 150, guven: 0.9 }] });
    const isim = [100, 150].map((a) => ({ tur: 'oyuncu', oyunKimlik: 'p1', apiId: a, durum: 'yazildi', ad: 'Gerad Gersoyad' }));
    const { satirlar } = m.oyuncuHunisiKur({ env, isimSatirlari: isim });
    expect(satirlar.map((s: any) => [s.kalibrasyon, s.kalibrasyonNeden])).toEqual([[false, 'anahtar-cakismasi'], [true, '']]);
    void isimSatirlari;
  });
  it('reyting dosyası yoksa hata değil kodlu nedenle raporlanır', async () => {
    const m = await yukle('isim-huni');
    const { k, env, isimSatirlari } = kur();
    rmSync(join(k, 'reyting-sonuc.json'));
    const { satirlar, ozet } = m.oyuncuHunisiKur({ env, isimSatirlari });
    expect(ozet.reytingDosyasi.temmuz).toBe(false);
    for (const s of satirlar.filter((x: any) => x.eslesti)) expect(s.reytingNeden).toBe('reyting-dosyasi-yok');
  });
  it('CSV: oyuncu başına bir satır, başlık sabit, her düşen satırda neden dolu; konsol özeti AD İÇERMEZ', async () => {
    const m = await yukle('isim-huni');
    const { env, isimSatirlari, y } = kur();
    const hedef = join(y, 'isimler');
    const r = m.huniYaz({ env, isimSatirlari, hedef });
    const metin = readFileSync(r.dosya, 'utf8').replace(/^\uFEFF/, '');
    const satirlar = metin.trim().split(/\r?\n/);
    expect(satirlar).toHaveLength(11);
    expect(satirlar[0]).toContain('oyuncu_anahtari');
    expect(satirlar[0]).toContain('kalibrasyon_neden');
    expect(metin).toContain('Gerad Gersoyad'); // gerçek ad yalnız yerel CSV'de
    const ozet = m.huniOzetMetni(r.ozet, { dosya: r.dosya });
    expect(ozet).not.toContain('Gerad');
    expect(ozet).not.toContain('Gersoyad');
    expect(ozet).toMatch(/10 eşleşme satırı → eşleşti 9 → isim yazıldı 8 → reyting hesaplandı 5/);
  });
});

describe('yeni çıktı dosyaları: dağıtıma girmez', () => {
  it('dosya adları dağıtım taramasının yasak ad kalıbına uyar', async () => {
    const m = await yukle('isim-huni');
    const p = await yukle('isim-paketi');
    expect(YASAK_DOSYA_ADI.test(m.HUNI_DOSYASI)).toBe(true);
    expect(YASAK_DOSYA_ADI.test(p.KIMLIK_DOSYASI)).toBe(true);
    expect(YASAK_DOSYA_ADI.test(p.ISIM_DOSYASI)).toBe(true);
  });
  it('sahte dist içine sızdırılmış kopya taramada bulgu üretir; temiz dist üretmez', async () => {
    const m = await yukle('isim-huni');
    const p = await yukle('isim-paketi');
    const temiz = mkdtempSync(join(tmpdir(), 'dist-huni-')); temizle.push(temiz);
    writeFileSync(join(temiz, 'index.html'), '<html></html>');
    expect(tara(temiz).bulgular).toEqual([]);
    for (const ad of [m.HUNI_DOSYASI, p.KIMLIK_DOSYASI]) {
      const d = mkdtempSync(join(tmpdir(), 'dist-huni-')); temizle.push(d);
      writeFileSync(join(d, 'index.html'), '<html></html>');
      writeFileSync(join(d, ad), 'x');
      expect(tara(d).bulgular.some((b) => b.tur === 'dosya-adi'), ad).toBe(true);
    }
  });
  it('zip-yap araç ZIP\'ine veri-yerel altındaki yeni dosyaları almaz', async () => {
    const z = await yukle('zip-yap');
    const m = await yukle('isim-huni');
    const p = await yukle('isim-paketi');
    const kok = gecici(); temizle.push(kok);
    const arac = join(kok, 'scripts', 'apifootball');
    const yerel = join(arac, 'veri-yerel', 'isimler');
    mkdirSync(yerel, { recursive: true });
    for (const ad of [m.HUNI_DOSYASI, p.KIMLIK_DOSYASI]) writeFileSync(join(yerel, ad), 'sizinti');
    writeFileSync(join(arac, 'a.mjs'), '// bos\n');
    const dokum = join(kok, 'd.json');
    yazJson(dokum, { nations: [] });
    const r = z.zipHazirla({ cikis: join(kok, 'o.zip'), dokum, arac });
    expect(r.dosyalar.filter((x: string) => /veri-yerel|gercek-isimler/.test(x))).toEqual([]);
  });
});
