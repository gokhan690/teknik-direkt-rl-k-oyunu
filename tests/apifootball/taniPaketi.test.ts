/** V8.2 tanı paketi: sentetik dünyayla uçtan uca (ZIP üretilir, açılır), sızıntı kapısı, eksik/hatalı modül, sorgusuz koruma. Hepsi uydurma veri. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
type Girdi = { ad: string; veri: Buffer };
const ORNEK = new URL('./ornek/', import.meta.url).pathname;
const CLI = new URL('../../scripts/apifootball/cli.mjs', import.meta.url).pathname;
const yaz = (kok: string, rel: string, icerik: string | Buffer): void => {
  const p = join(kok, ...rel.split('/'));
  mkdirSync(join(p, '..'), { recursive: true });
  writeFileSync(p, icerik);
};
const anahtarSiz = (...a: string[]): string[] => a;

/** Sentetik kullanıcı klasörü: veri-ham/api-football (ham + durum + eşleşme) ve veri-yerel (katman, editör, isim, rapor). */
function dunyaKur(): { kok: string; env: Record<string, string> } {
  const kok = gecici();
  const V = 'veri-ham/api-football';
  // oyun-paketi.json bilerek YOK (kulüp anahtarı dökümde-yok denetimi ayrı testte); yokluğu uyarı üretir, katmanlar yine denetlenir
  yaz(kok, `${V}/kota.json`, JSON.stringify({ gun: '2026-12-20', kullanilan: 321, apiLimit: 7500, apiKalan: 7179 }));
  yaz(kok, `${V}/kuyruk.json`, JSON.stringify({ istekler: { a: { durum: 'tamam' }, b: { durum: 'tamam' }, c: { durum: 'bekliyor' } } }));
  // HAM yanıtlar: ZIP'e hiçbir biçimde girmemeli
  for (let i = 0; i < 3; i++) yaz(kok, `${V}/ham/players/p${i}.json`, JSON.stringify({ get: 'players', parameters: { id: i }, errors: [], results: 1, paging: { current: 1, total: 1 }, response: [{ player: { id: i, name: 'Sentetik Kisi' } }] }));
  yaz(kok, `${V}/ham/teams/t0.json`, JSON.stringify({ istek: { endpoint: 'teams' }, response: [] }));
  yaz(kok, `${V}/esleme.json`, JSON.stringify({
    surum: 2, tarih: '2026-12-20',
    kulupler: [{ ulke: 'Sentetikya', kademe: 1, oyunKulup: 'Takym Bir', oyunKulupKey: 'AAA|1|Takym Bir', apiTakimId: 11, skor: 1, kaynak: 'kimlik-tablosu', adBenzerligi: 0.9 }],
    oyuncular: [{ oyunKimlik: 'AAA|1|Takym Bir#1', apiId: 501, guven: 0.97, gerekce: { ad: 1 }, apiGuncelTakim: 11 }, { oyunKimlik: 'AAA|1|Takym Bir#2', apiId: 502, guven: 0.91, gerekce: {}, apiGuncelTakim: 12 }],
    eslesmeyenApi: [{ apiId: 9, ad: 'Eslesmeyen Uydurma Ad' }],
  }));
  const K = 'veri-yerel/kalibrasyon';
  yaz(kok, `${K}/kalibrasyon-katmani.json`, readFileSync(join(ORNEK, 'ornek-katman.json')));
  yaz(kok, `${K}/kalibrasyon-katmani-guncel.json`, readFileSync(join(ORNEK, 'ornek-katman-guncel.json')));
  yaz(kok, `${K}/MANIFEST.json`, JSON.stringify({ surum: 1, katmanlar: {} }));
  yaz(kok, `${K}/karsilastirma.csv`, 'id;caOnce\r\n1;100\r\n');
  yaz(kok, `${K}/kulup-ayari.json`, JSON.stringify({ surum: 1, tur: 'kulup-ayari', kulupler: {}, oyuncular: {} }));
  const I = 'veri-yerel/isimler';
  yaz(kok, `${I}/isim-raporu.csv`, 'tur;ad;durum\r\noyuncu;Uydurma Gercek Ad;yazildi\r\n');
  yaz(kok, `${I}/gercek-isimler-oyuncu-huni.csv`, 'h;neden\r\nh1;ok\r\n');
  yaz(kok, `${I}/gercek-isimler.json`, JSON.stringify({ surum: 1, uretim: '2026-12-20', oyuncular: { h1: { ad: 'PAKETE-ASLA-GIRMEMELI' }, h2: { ad: 'Baska' } }, kulupler: { k1: { ad: 'Uydurma SK', stadyum: 'Uydurma Arena' }, k2: { ad: 'Digeri' } }, hocalar: { k1: { ad: 'Hoca' } }, ligler: { 'AAA|1': { ad: 'Lig' } }, kupalar: {} }));
  yaz(kok, 'veri-yerel/raporlar/kontrol.html', '<html><body>kontrol 8035/9489</body></html>');
  yaz(kok, 'veri-yerel/guncelleme/20261220-1000/ozet.json', JSON.stringify({ tur: 'guncelleme', surum: '8.1' }));
  return {
    kok,
    env: { API_FOOTBALL_DIR: join(kok, V), API_FOOTBALL_YEREL: join(kok, K), API_FOOTBALL_ISIM: join(kok, I) },
  };
}

const csv = (s: string): string => `\uFEFF${s}`;
const SAHTE_MODULLER = {
  kalibrasyon: () => ({
    dosyalar: [{ ad: 'kalibrasyon/neden-dagilimi.csv', icerik: csv('neden;adet\r\napi-satiri-yok;482\r\n'), adIcerir: false }],
    ozet: { eslesmisOyuncu: 8419, katmanOyuncu: 6998 }, uyarilar: ['uyarı bir'],
    sorgular: [{ kategori: 'kalibrasyon', neden: 'profil eksik', ucNokta: 'players', parametre: { id: 1 }, adet: 12, kapsam: 'oyuncu' }],
  }),
  isim: () => ({
    dosyalar: [{ ad: 'isim/reddedilenler.csv', icerik: csv('ad;neden\r\nUydurma Ad;kisaltmali\r\n'), adIcerir: true }],
    ozet: { yazilan: 8035, kisaltmali: 384 }, uyarilar: [],
    sorgular: [{ kategori: 'isim', neden: 'tam ad', ucNokta: 'players/profiles', parametre: { search: 'x' }, adet: 30, kapsam: 'oyuncu' }],
  }),
  kurum: null,
  maliyet: vi.fn(({ sorgular }: { sorgular: any[] }) => ({ dosyalar: [{ ad: 'maliyet/plan.csv', icerik: csv('toplam\r\n42\r\n'), adIcerir: false }], ozet: { toplamSorgu: sorgular.reduce((t, s) => t + s.adet, 0), kalem: sorgular.length }, uyarilar: [], sorgular: [] })),
};

const zipAc = async (yol: string): Promise<Girdi[]> => (await yukle('zip-yap')).zipOku(readFileSync(yol)) as Girdi[];
const metin = (l: Girdi[], ad: string): string => l.find((x) => x.ad === ad)!.veri.toString('utf8');

afterEach(() => { vi.unstubAllGlobals(); delete process.env.API_FOOTBALL_SORGUSUZ; });

describe('tanı paketi: uçtan uca', () => {
  it('ZIP üretilir ve açılır; OZET.md + MANIFEST + katmanlar + eşleşme/kota var; ham/ ve anahtar yok; isim paketi yalnız sayım', async () => {
    const m = await yukle('tani-paketi');
    const { kok, env } = dunyaKur();
    const e = { ...env, API_FOOTBALL_KEY: TEST_ANAHTAR };
    const cikis = join(kok, 'ciktilar', 'tani.zip');
    const r = await m.taniPaketi({ env: e, cikis, moduller: SAHTE_MODULLER, simdi: () => new Date('2026-12-21T10:30:00Z') });
    expect(existsSync(cikis)).toBe(true);
    const liste = await zipAc(cikis);
    const adlar = liste.map((x) => x.ad);
    for (const gerek of ['OZET.md', 'TANI-MANIFEST.json', 'kalibrasyon/kalibrasyon-katmani.json', 'kalibrasyon/kalibrasyon-katmani-guncel.json', 'kalibrasyon/MANIFEST.json', 'kalibrasyon/karsilastirma.csv',
      'kalibrasyon/neden-dagilimi.csv', 'isim/reddedilenler.csv', 'maliyet/plan.csv', 'editor/kulup-ayari.json', 'isimler/isim-raporu.csv', 'isimler/gercek-isimler-oyuncu-huni.csv', 'isimler/isim-paketi-ozeti.json',
      'raporlar/kontrol.html', 'raporlar/guncelle-ozet-20261220-1000.json', 'esleme/kulup-eslesmeleri.csv', 'esleme/oyuncu-eslesmeleri.csv', 'durum/kota-ilerleme.json']) expect(adlar, gerek).toContain(gerek);
    for (const ad of adlar) {
      expect(ad, ad).not.toMatch(/(^|\/)ham\//);
      expect(ad, ad).not.toMatch(/(^|\/)gercek-isimler\.json$/);
    }
    for (const d of liste) {
      expect(d.veri.toString('latin1'), d.ad).not.toContain(TEST_ANAHTAR);
      expect(d.veri.toString('utf8'), d.ad).not.toContain('PAKETE-ASLA-GIRMEMELI');
    }
    // isim paketi: yalnız sayım
    expect(JSON.parse(metin(liste, 'isimler/isim-paketi-ozeti.json'))).toMatchObject({ oyuncu: 2, kulup: 2, hoca: 1, stadyum: 1, lig: 1, kupa: 0, surum: 1 });
    // eşleşme: alanlar seçilerek yazılır (gerekçe/ham kopya yok)
    const oy = metin(liste, 'esleme/oyuncu-eslesmeleri.csv');
    expect(oy).toContain('501');
    expect(oy).not.toContain('Eslesmeyen Uydurma Ad');
    expect(metin(liste, 'esleme/kulup-eslesmeleri.csv')).toContain('AAA|1|Takym Bir');
    // kota/ilerleme yalnız sayılar
    const kota = JSON.parse(metin(liste, 'durum/kota-ilerleme.json'));
    expect(kota.kota.bugunKullanilan).toBe(321);
    expect(kota.ilerleme.istek).toBe(3);
    expect(kota.hamDosyaSayisi).toMatchObject({ toplam: 4, ucNoktaBasina: { players: 3, teams: 1 } });
    // MANIFEST: boyut + sha256 + adIcerir doğru
    const man = JSON.parse(metin(liste, 'TANI-MANIFEST.json'));
    expect(man.surum).toBe('8.3');
    expect(man.sorgusuz).toBe(true);
    for (const f of man.dosyalar) {
      const d = liste.find((x) => x.ad === f.dosya)!;
      expect(d, f.dosya).toBeTruthy();
      expect(f.boyut).toBe(d.veri.length);
      expect(f.sha256).toBe(createHash('sha256').update(d.veri).digest('hex'));
    }
    expect(man.dosyalar.find((f: any) => f.dosya === 'isim/reddedilenler.csv').adIcerir).toBe(true);
    expect(man.dosyalar.find((f: any) => f.dosya === 'isimler/isim-raporu.csv').adIcerir).toBe(true);
    // OZET.md: kısa, modül özetleri, işaretli ad dosyaları, maliyet toplamı
    const ozet = metin(liste, 'OZET.md');
    expect(ozet.split('\n').length).toBeLessThanOrEqual(200);
    expect(ozet).toContain('eslesmisOyuncu: 8419');
    expect(ozet).toContain('⚠ isim/reddedilenler.csv');
    expect(ozet).toContain('toplam sorgu: 42');
    expect(ozet).toContain('uyarı bir');
    expect(ozet).toContain('kurum: tanı modülü bulunamadı');
    expect(SAHTE_MODULLER.maliyet).toHaveBeenCalled();
    expect(SAHTE_MODULLER.maliyet.mock.calls[0]![0].sorgular.map((s: any) => s.kategori)).toEqual(['kalibrasyon', 'isim']);
    expect(r.adIcerenSayisi).toBe(man.dosyalar.filter((f: any) => f.adIcerir).length);
    expect(r.adIcerenSayisi).toBeGreaterThanOrEqual(3);
    expect(r.cikis).toBe(cikis);
  });

  it('varsayılan çıktı yolu veri-yerel/tani/teknik-direktor-tani-<YYYYMMDD-HHMM>.zip', async () => {
    const m = await yukle('tani-paketi');
    const { kok, env } = dunyaKur();
    const d = new Date(2026, 11, 21, 9, 5);
    const r = await m.taniPaketi({ env, moduller: { kalibrasyon: null, isim: null, kurum: null, maliyet: null }, simdi: () => d });
    expect(r.cikis).toBe(join(kok, 'veri-yerel', 'tani', 'teknik-direktor-tani-20261221-0905.zip'));
    expect(existsSync(r.cikis)).toBe(true);
  });
});

describe('tanı paketi: sızıntı kapısı', () => {
  it('bilerek sızıntı eklenmiş örnek: dosya ZIP\'e girmez, MANIFEST\'e yazılır, ZIP yine üretilir; anahtar hiçbir yere sızmaz', async () => {
    const m = await yukle('tani-paketi');
    const { kok, env } = dunyaKur();
    const e = { ...env, API_FOOTBALL_KEY: TEST_ANAHTAR };
    const ham = { get: 'players', parameters: { id: 1 }, errors: [], results: 1, paging: { current: 1, total: 1 }, response: [{ player: { id: 1 } }] };
    const moduller = {
      ...SAHTE_MODULLER,
      kalibrasyon: () => ({
        dosyalar: [
          { ad: 'kalibrasyon/temiz.csv', icerik: csv('a;b\r\n1;2\r\n') },
          { ad: 'kalibrasyon/ham/kopya.json', icerik: '{"x":1}' },
          { ad: 'kalibrasyon\\ham\\ters.json', icerik: '{"x":1}' },
          { ad: 'kalibrasyon/anahtarli.txt', icerik: `not: ${TEST_ANAHTAR} sızdı` },
          { ad: 'kalibrasyon/ham-yanit.json', icerik: JSON.stringify(ham) },
          { ad: 'kalibrasyon/ham-yanit2.json', icerik: JSON.stringify({ response: [], paging: { current: 1 } }) },
          { ad: 'kalibrasyon/baslik.txt', icerik: `x-apisports-key: ${'a1b2c3d4'.repeat(4)}` },
          { ad: 'kalibrasyon/apikey.json', icerik: `{"apikey":"${'0123456789abcdef'.repeat(2)}"}` },
          { ad: '../kacak.txt', icerik: 'x' },
        ],
        ozet: { x: 1 }, uyarilar: [], sorgular: [],
      }),
    };
    const cikis = join(kok, 'sizinti.zip');
    const r = await m.taniPaketi({ env: e, cikis, moduller });
    const liste = await zipAc(cikis);
    const adlar = liste.map((x) => x.ad);
    expect(adlar).toContain('kalibrasyon/temiz.csv');
    for (const yasak of ['kalibrasyon/ham/kopya.json', 'kalibrasyon/ham/ters.json', 'kalibrasyon/anahtarli.txt', 'kalibrasyon/ham-yanit.json', 'kalibrasyon/ham-yanit2.json', 'kalibrasyon/baslik.txt', 'kalibrasyon/apikey.json', '../kacak.txt', 'kacak.txt']) expect(adlar, yasak).not.toContain(yasak);
    const man = JSON.parse(metin(liste, 'TANI-MANIFEST.json'));
    const disAd = man.disarida.map((x: any) => x.ad);
    for (const ad of ['kalibrasyon/ham/kopya.json', 'kalibrasyon/ham/ters.json', 'kalibrasyon/anahtarli.txt', 'kalibrasyon/ham-yanit.json', 'kalibrasyon/ham-yanit2.json', 'kalibrasyon/baslik.txt', 'kalibrasyon/apikey.json']) expect(disAd, ad).toContain(ad);
    expect(man.disarida.find((x: any) => x.ad === 'kalibrasyon/anahtarli.txt').neden).toMatch(/b:/);
    expect(man.disarida.find((x: any) => x.ad === 'kalibrasyon/ham-yanit.json').neden).toMatch(/c:/);
    expect(man.disarida.find((x: any) => x.ad === 'kalibrasyon/baslik.txt').neden).toMatch(/d:/);
    expect(r.disarida.length).toBeGreaterThanOrEqual(8);
    // anahtar değeri ZIP'te (OZET/MANIFEST dahil) hiçbir yerde yok
    expect(readFileSync(cikis).includes(Buffer.from(TEST_ANAHTAR))).toBe(false);
    for (const d of liste) expect(d.veri.toString('latin1'), d.ad).not.toContain(TEST_ANAHTAR);
    expect(metin(liste, 'OZET.md')).toContain('Dışarıda bırakılanlar');
  });

  it('sizintiNedeni: temiz dosya null; ham yanıt biçimi, apikey bağlamı, ham/ yolu ve anahtar değeri yakalanır; sıradan 32 hane (özet) yakalanmaz', async () => {
    const m = await yukle('tani-paketi');
    const t = (ad: string, icerik: string) => m.sizintiNedeni({ ad, veri: Buffer.from(icerik) }, [TEST_ANAHTAR]);
    expect(t('a.csv', 'x;y\r\n1;2')).toBeNull();
    expect(t('a.json', JSON.stringify({ response: 'kendi-alanimiz' }))).toBeNull(); // yalnız response var: ham yanıt değil
    expect(t('a.json', JSON.stringify({ sha256: 'ab'.repeat(32), ozet: 1 }))).toBeNull(); // bağlamsız onaltılık dizi
    expect(t('ham/a.json', '{}')).toMatch(/^a:/);
    expect(t('x/ham/a.json', '{}')).toMatch(/^a:/);
    expect(t('a.txt', `bir ${TEST_ANAHTAR}`)).toMatch(/^b:/);
    expect(t('a.json', JSON.stringify({ response: [], paging: {} }))).toMatch(/^c:/);
    expect(t('a.json', JSON.stringify({ response: [], parameters: {} }))).toMatch(/^c:/);
    expect(t('a.txt', `apikey=${'f'.repeat(32)}`)).toMatch(/^d:/);
    expect(t('a.txt', `"x-apisports-key": "${'e'.repeat(40)}"`)).toMatch(/^d:/);
    // neden metni anahtar değerini içermez
    expect(String(t('a.txt', `bir ${TEST_ANAHTAR}`))).not.toContain(TEST_ANAHTAR);
  });

  it('oyun-paketi.json varsa katman kulüp anahtarları dökümde bulunmalı: eşleşen katman girer, eşleşmeyen girmez', async () => {
    const m = await yukle('tani-paketi');
    const kat = await yukle('katman-oku');
    const { kok, env } = dunyaKur();
    const g = JSON.parse(readFileSync(join(ORNEK, 'ornek-katman-guncel.json'), 'utf8'));
    const dok = { startYear: 2026, nations: [{ code: 'AAA', name: 'Sentetikya', leagues: [{ tier: 1, name: 'x', clubs: [{ name: 'Takym Bir', players: [] }] }] }] };
    yaz(kok, 'veri-ham/api-football/oyun-paketi.json', JSON.stringify(dok));
    const iyi = { ...g, kadro: { h0123456789abcdef: { kulup: kat.kulupAnahtari('AAA', 'Takym Bir') } } };
    yaz(kok, 'veri-yerel/kalibrasyon/kalibrasyon-katmani-guncel.json', JSON.stringify(iyi));
    const r1 = await m.taniPaketi({ env, cikis: join(kok, 'a.zip'), moduller: { kalibrasyon: null, isim: null, kurum: null, maliyet: null } });
    expect((await zipAc(r1.cikis)).map((x) => x.ad)).toContain('kalibrasyon/kalibrasyon-katmani-guncel.json');
    yaz(kok, 'veri-yerel/kalibrasyon/kalibrasyon-katmani-guncel.json', JSON.stringify(g)); // örnekteki kulüp anahtarları bu dökümde yok
    const r2 = await m.taniPaketi({ env, cikis: join(kok, 'b.zip'), moduller: { kalibrasyon: null, isim: null, kurum: null, maliyet: null } });
    expect((await zipAc(r2.cikis)).map((x) => x.ad)).not.toContain('kalibrasyon/kalibrasyon-katmani-guncel.json');
    expect(r2.disarida.some((x: any) => /dökümde yok/.test(x.neden))).toBe(true);
  });

  it('adı sızdırabilecek katman (ad denetimini geçemeyen) pakete EKLENMEZ ve uyarı yazılır', async () => {
    const m = await yukle('tani-paketi');
    const { kok, env } = dunyaKur();
    const kat = JSON.parse(readFileSync(join(ORNEK, 'ornek-katman.json'), 'utf8'));
    kat.oyuncular = { h0123456789abcdef: { ad: 'Uydurma Kisi Adi', ca: 100 } };
    yaz(kok, 'veri-yerel/kalibrasyon/kalibrasyon-katmani.json', JSON.stringify(kat));
    const r = await m.taniPaketi({ env, cikis: join(kok, 'k.zip'), moduller: { kalibrasyon: null, isim: null, kurum: null, maliyet: null } });
    const adlar = (await zipAc(r.cikis)).map((x) => x.ad);
    expect(adlar).not.toContain('kalibrasyon/kalibrasyon-katmani.json');
    expect(adlar).toContain('kalibrasyon/kalibrasyon-katmani-guncel.json');
    expect(r.disarida.some((x: any) => x.ad === 'kalibrasyon/kalibrasyon-katmani.json' && /ad\/kimlik/.test(x.neden))).toBe(true);
    expect(r.uyarilar.some((u: string) => /katman EKLENMEDİ/.test(u))).toBe(true);
  });
});

describe('tanı paketi: eksik ve hatalı modüller', () => {
  it('hiç modül yokken ve girdi dosyaları da yokken paket yine üretilir; uyarılar OZET.md\'de', async () => {
    const m = await yukle('tani-paketi');
    const bos = gecici();
    const env = { API_FOOTBALL_DIR: join(bos, 'veri-ham', 'api-football'), API_FOOTBALL_YEREL: join(bos, 'veri-yerel', 'kalibrasyon'), API_FOOTBALL_ISIM: join(bos, 'veri-yerel', 'isimler') };
    const r = await m.taniPaketi({ env, cikis: join(bos, 'bos.zip'), moduller: { kalibrasyon: null, isim: null, kurum: null, maliyet: null } });
    const liste = await zipAc(r.cikis);
    expect(liste.map((x) => x.ad)).toEqual(expect.arrayContaining(['OZET.md', 'TANI-MANIFEST.json', 'maliyet/sorgular-ham.csv']));
    const ozet = metin(liste, 'OZET.md');
    expect(ozet).toContain('eksik girdi');
    expect(ozet).toContain('kalibrasyon: tanı modülü bulunamadı');
    expect(ozet).toContain('maliyet: maliyet-plani.mjs bulunamadı');
  });

  it('modül hata atarsa (anahtar metinde olsa bile) paket düşmez; hata HATALAR.md\'ye SANSÜRLÜ yazılır; diğer modüller çalışır', async () => {
    const m = await yukle('tani-paketi');
    const { kok, env } = dunyaKur();
    const e = { ...env, API_FOOTBALL_KEY: TEST_ANAHTAR };
    const moduller = {
      ...SAHTE_MODULLER,
      kalibrasyon: () => { throw new Error(`patladı: anahtar ${TEST_ANAHTAR} ve ${'ab'.repeat(20)}`); },
      kurum: async () => { throw new Error('asenkron hata'); },
      maliyet: () => ({ dosyalar: [], ozet: { toplamSorgu: 7 } }),
    };
    const r = await m.taniPaketi({ env: e, cikis: join(kok, 'h.zip'), moduller });
    const liste = await zipAc(r.cikis);
    const hata = metin(liste, 'HATALAR.md');
    expect(hata).toContain('kalibrasyon');
    expect(hata).toContain('asenkron hata');
    expect(hata).not.toContain(TEST_ANAHTAR);
    expect(hata).toContain('***');
    expect(liste.map((x) => x.ad)).toContain('isim/reddedilenler.csv'); // isim modülü yine çalıştı
    const ozet = metin(liste, 'OZET.md');
    expect(ozet).toContain('modül HATA verdi');
    expect(ozet).toContain('toplam sorgu: 7');
    for (const d of liste) expect(d.veri.toString('latin1'), d.ad).not.toContain(TEST_ANAHTAR);
  });

  it('geçersiz modül çıktısı (nesne değil / bozuk dosya girdisi) paketi düşürmez', async () => {
    const m = await yukle('tani-paketi');
    const { kok, env } = dunyaKur();
    const moduller = { kalibrasyon: () => null, isim: () => ({ dosyalar: [{ ad: 5 }, { ad: 'x.csv' }, { ad: 'iyi.csv', icerik: 'a' }], ozet: 'düz metin' }), kurum: () => 42, maliyet: null };
    const r = await m.taniPaketi({ env, cikis: join(kok, 'g.zip'), moduller });
    expect((await zipAc(r.cikis)).map((x) => x.ad)).toContain('iyi.csv');
    expect(r.uyarilar.some((u: string) => /geçerli bir sonuç döndürmedi/.test(u))).toBe(true);
  });
});

describe('tanı paketi: sorgusuz koruma', () => {
  it('API_FOOTBALL_SORGUSUZ=1 modüllere verilir; fetch hiç çağrılmaz; süreç ortamı geri yüklenir', async () => {
    const m = await yukle('tani-paketi');
    const { kok, env } = dunyaKur();
    const fetchSahte = vi.fn(() => { throw new Error('SORGU ATILDI'); });
    vi.stubGlobal('fetch', fetchSahte);
    const gorulen: (string | undefined)[] = [];
    const moduller = {
      ...SAHTE_MODULLER,
      kalibrasyon: ({ env: e }: any) => { gorulen.push(e.API_FOOTBALL_SORGUSUZ, process.env.API_FOOTBALL_SORGUSUZ); return { dosyalar: [], ozet: {} }; },
    };
    delete process.env.API_FOOTBALL_SORGUSUZ;
    await m.taniPaketi({ env: { ...env, API_FOOTBALL_KEY: TEST_ANAHTAR }, cikis: join(kok, 's.zip'), moduller });
    expect(gorulen).toEqual(['1', '1']);
    expect(fetchSahte).not.toHaveBeenCalled();
    expect(process.env.API_FOOTBALL_SORGUSUZ).toBeUndefined();
    // istemci aynı ortamda gerçekten sorgu atmayı reddeder
    const ist = await yukle('istemci');
    process.env.API_FOOTBALL_SORGUSUZ = '1';
    expect(ist.sorgusuzMu(process.env)).toBe(true);
  });

  it('kaynak kod ağ/istemci/kota çağrısı içermez (fetch, https, istek, Kota yok)', () => {
    const kod = readFileSync(new URL('../../scripts/apifootball/tani-paketi.mjs', import.meta.url), 'utf8').split('\n').filter((s) => !/^\s*\/\//.test(s)).join('\n');
    expect(kod).not.toMatch(/\bfetch\s*\(|node:https?|node:net|\bistek\s*\(|new Kota\b|from '\.\/(kosu|baglanti|probe|lig-turleri)\.mjs'/);
  });
});

describe('tanı komutu (cli.mjs tani)', () => {
  it('komut ZIP üretir, yolu ve "ad içeren dosya" sayısını yazar; çıkış 0; anahtarsız çalışır', () => {
    const { kok, env } = dunyaKur();
    const cikis = join(kok, 'cli-tani.zip');
    const out = execFileSync(process.execPath, [CLI, 'tani', '--cikis', cikis], { env: { PATH: process.env.PATH ?? '', ...env }, encoding: 'utf8', timeout: 60000 });
    expect(out).toMatch(/Tanı paketi hazır: /);
    expect(out).toContain(cikis);
    expect(out).toMatch(/ad içeren dosya: \d+/);
    expect(existsSync(cikis)).toBe(true);
    expect(anahtarSiz(out)).not.toContain(TEST_ANAHTAR);
  }, 70000);
});

describe('tanı paketi V8.2 aşama 2: sabit plan yolu ve iki hoca kipi', () => {
  it('maliyet/plan.json veri-yerel/tani/son-plan/maliyet/ altına da yazılır ve menü 22 (sonPlanBul) onu bulur; ad içeren dosya yazılmaz', async () => {
    const m = await yukle('tani-paketi');
    const pc = await yukle('plan-calistir');
    const { kok, env } = dunyaKur();
    const plan = { tur: 'maliyet-plani', planOzeti: 'deneme', sorgular: [] };
    const moduller = {
      ...SAHTE_MODULLER,
      maliyet: () => ({ dosyalar: [
        { ad: 'maliyet/plan.json', icerik: JSON.stringify(plan), adIcerir: false },
        { ad: 'maliyet/plan.csv', icerik: csv('toplam\r\n0\r\n'), adIcerir: false },
        { ad: 'maliyet/adli.csv', icerik: csv('ad\r\nUydurma Ad\r\n'), adIcerir: true },
      ], ozet: { toplamSorgu: 0 }, uyarilar: [], sorgular: [] }),
    };
    const r = await m.taniPaketi({ env, cikis: join(kok, 'p.zip'), moduller });
    const beklenen = join(kok, 'veri-yerel', 'tani', 'son-plan', 'maliyet', 'plan.json');
    expect(r.sonPlan).toBe(beklenen);
    expect(JSON.parse(readFileSync(beklenen, 'utf8'))).toEqual(plan);
    expect(existsSync(join(kok, 'veri-yerel', 'tani', 'son-plan', 'maliyet', 'plan.csv'))).toBe(true);
    expect(existsSync(join(kok, 'veri-yerel', 'tani', 'son-plan', 'maliyet', 'adli.csv'))).toBe(false);
    expect(pc.sonPlanBul(env)).toBe(beklenen);
  });

  it('plan.json üretilmezse sabit klasör yazılmaz (sonPlan null)', async () => {
    const m = await yukle('tani-paketi');
    const { kok, env } = dunyaKur();
    const r = await m.taniPaketi({ env, cikis: join(kok, 'q.zip'), moduller: SAHTE_MODULLER });
    expect(r.sonPlan).toBeNull();
    expect(existsSync(join(kok, 'veri-yerel', 'tani', 'son-plan'))).toBe(false);
  });

  it('isim özeti iki kipin hoca sayısını, etkin kipi ve kayıtlı tercihi taşır; iki paket ve tercih.json ZIP\'e GİRMEZ', async () => {
    const m = await yukle('tani-paketi');
    const { kok, env } = dunyaKur();
    const I = 'veri-yerel/isimler';
    const paket = (hoca: number, kip: string): string => JSON.stringify({ surum: 1, hocaKipi: kip, oyuncular: { h1: { ad: 'PAKETE-ASLA-GIRMEMELI' } }, kulupler: {}, hocalar: Object.fromEntries(Array.from({ length: hoca }, (_, i) => [`k${i}`, { ad: 'Hoca' }])), ligler: {}, kupalar: {} });
    yaz(kok, `${I}/gercek-isimler-baslangic.json`, paket(3, 'baslangic'));
    yaz(kok, `${I}/gercek-isimler-guncel.json`, paket(5, 'guncel'));
    yaz(kok, `${I}/gercek-isimler.json`, paket(5, 'guncel'));
    yaz(kok, `${I}/tercih.json`, JSON.stringify({ surum: 1, hocaKipi: 'guncel' }));
    const cikis = join(kok, 'h2.zip');
    await m.taniPaketi({ env, cikis, moduller: SAHTE_MODULLER });
    const liste = await zipAc(cikis);
    expect(JSON.parse(metin(liste, 'isimler/isim-paketi-ozeti.json')).hocaKipleri).toEqual({ baslangic: 3, guncel: 5, etkin: 'guncel', tercih: 'guncel' });
    for (const d of liste) {
      expect(d.ad).not.toMatch(/gercek-isimler(-baslangic|-guncel)?\.json$|tercih\.json$/);
      expect(d.veri.toString('utf8'), d.ad).not.toContain('PAKETE-ASLA-GIRMEMELI');
    }
  });
  it('V8.2.1 OZET.md öne çıkanlar: kulüp denetimi, güçlü isim önerilerinin doğum-tam kararı ve API\'de olmayan süper kupa ayrıca yazılır', async () => {
    const m = await yukle('tani-paketi');
    const ctx = { ozetler: { isim: { dogumTamGuclu: { 'kabul-edilir:gorunen': 3, 'red:tekillik': 1 } }, kurum: { kulupDenetim: { incelenen: 300, supheli: 1, dusukEslesme: 4 }, kupa: { beklenen: 66, yazilan: 40, eksik: 26, apideYok: 6 } } }, uyarilar: [] };
    const md = m.ozetYaz({ ctx, girenler: [], disarida: [], zaman: 'z', maliyet: { kalem: 0, toplam: 0, ozet: {} } });
    expect(md).toContain('### öne çıkanlar');
    expect(md).toContain('incelenen 300 · şüpheli 1 · düşük eşleşme 4');
    expect(md).toContain('menü 23');
    expect(md).toContain('kabul-edilir:gorunen');
    expect(md).toContain('yazılan 40/66 · eksik 26 (bunun 6 tanesi API\'de süper kupası olmayan ülke; eksik sayılmaz)');
    const bos = m.ozetYaz({ ctx: { ozetler: {}, uyarilar: [] }, girenler: [], disarida: [], zaman: 'z', maliyet: { kalem: 0, toplam: 0, ozet: {} } });
    expect(bos).not.toContain('öne çıkanlar');
  });
});
