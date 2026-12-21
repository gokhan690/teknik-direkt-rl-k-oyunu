/**
 * V8.2 aşama 2 (SENTETİK; gerçek ad YOK; SORGU YOK): 'kadro-kanitli' kulüp sınıfı, şehir eşdeğerliği, iki hoca kipli paket + tercih önceliği,
 * güncellemenin tercihi koruması ve kulüp ayarı ölçümünün (kulüpte olmayan ayarlı oyuncuyu ayırması) doğruluğu.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const yazJson = (p: string, v: unknown) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, JSON.stringify(v)); };
const yanit = (response: unknown[]) => ({ response, results: response.length, paging: { current: 1, total: 1 } });

// ---- şehir eşdeğerliği ----------------------------------------------------------------------------------------------------------------
describe('şehir eşdeğerliği (sehir-esdeger.mjs)', () => {
  it('Türkçe ad ↔ yerel/İngilizce ad "esdeger"; il ⊃ ilçe "il-ilce"; aynı yazım "ayni"; gerçekten farklı şehir "farkli"', async () => {
    const S = await yukle('sehir-esdeger');
    expect(S.sehirKarar('Sofya', 'Sofia').karar).toBe('esdeger');
    expect(S.sehirKarar('Erivan', 'Yerevan').karar).toBe('esdeger');
    expect(S.sehirKarar('Brüksel', 'Brussels').karar).toBe('esdeger');
    expect(S.sehirKarar('Baf', 'Paphos').karar).toBe('esdeger');
    expect(S.sehirKarar('Muğla', 'Bodrum', 'TUR').karar).toBe('il-ilce');
    expect(S.sehirKarar('Balıkesir', 'Bandırma', 'TUR').karar).toBe('il-ilce');
    expect(S.sehirKarar('Iğdır', 'Iğdır').karar).toBe('ayni');
    expect(S.sehirKarar('Ankara', 'Istanbul', 'TUR').karar).toBe('farkli');
    expect(S.sehirKarar('Sofya', 'Plovdiv').karar).toBe('farkli');
    expect(S.sehirKarar(null, 'Sofia').karar).toBe('bilinmiyor');
  });
  it('ülkeye bağlı il-ilçe: aynı ilçe adı başka ülkede il-ilçe SAYILMAZ; yalnız "farkli" çelişki sayılır', async () => {
    const S = await yukle('sehir-esdeger');
    expect(S.sehirKarar('Brüksel', 'Forest', 'TUR').karar).toBe('farkli');
    for (const k of ['ayni', 'esdeger', 'il-ilce', 'bilinmiyor']) expect(S.sehirCelisiyorMu({ karar: k }, 0.1), k).toBe(false);
    expect(S.sehirCelisiyorMu({ karar: 'farkli' }, 0.1)).toBe(true);
    expect(S.sehirCelisiyorMu({ karar: 'farkli' }, 0.9)).toBe(false); // ham benzerlik yüksekse çelişki değil
  });
});

// ---- kadro-kanitli --------------------------------------------------------------------------------------------------------------------
const oyuncuCifti = (n: number, dogum = 1) => {
  const g: any[] = []; const h: any[] = [];
  for (let i = 0; i < n; i++) { g.push({ id: `g${i}` }); h.push({ id: i + 1 }); }
  const skorla = (a: any, b: any) => {
    const ayni = a.id === `g${b.id - 1}`;
    return { soyad: ayni ? 1 : 0, skor: ayni ? 0.9 : 0, kesinTarihCeliski: false, parca: { dogum: ayni ? dogum : 0 } };
  };
  return { g, h, skorla };
};
const kayitKur = (ek: any = {}) => ({ kaynak: 'ligler.json', apiTakimId: 77, ligId: 5, onaylar: [], kanit: { ad: 0.5, sehir: null, ulke: null, kurulus: null, kadro: null, gecmisLig: null }, ...ek });
const girdi = (kadro: any, ek: any = {}) => ({
  kayit: kayitKur(ek.kayit), kod: 'XXX', kademe: 1, paketAd: 'Klub X', ligKayit: null, takim: { ad: 'Klubx Api' }, ligTakimlari: null, takimAdi: null, benzerlik: () => 0.5,
  kadro, ulkeUyumu: true, sehirBilgi: null, ...ek.girdi,
});

describe("'kadro-kanitli' kulüp sınıfı", () => {
  it('eşik, kimlik.mjs kadroKesin ile aynıdır (yeni gevşek eşik yok)', async () => {
    const K = await yukle('isim-kulup'); const Kim = await yukle('kimlik');
    expect(K.KADRO_KESIN_ESIK).toEqual({ eslesen: Kim.KIMLIK_ESIK.kadroKesin.eslesen, oran: Kim.KIMLIK_ESIK.kadroKesin.oran, enAzAd: Kim.KIMLIK_ESIK.kadroKesin.enAzAd });
  });
  it('kadroOrtusmesiSay: yalnız doğum kanıtlı çiftler sayılır, bire bir eşleşir; havuz yoksa null', async () => {
    const K = await yukle('isim-kulup');
    const a = oyuncuCifti(10);
    expect(K.kadroOrtusmesiSay(a.g, a.h, a.skorla)).toMatchObject({ eslesen: 10, oran: 1, paketOyuncu: 10, apiOyuncu: 10 });
    const b = oyuncuCifti(10, 0.5); // doğum kanıtı zayıf (yalnız yaştan türetilmiş)
    expect(K.kadroOrtusmesiSay(b.g, b.h, b.skorla)?.eslesen).toBe(0);
    expect(K.kadroOrtusmesiSay(a.g, [], a.skorla)).toBeNull();
    expect(K.kadroOrtusmesiSay([], a.h, a.skorla)).toBeNull();
  });
  it('eşik üstü kadro örtüşmesi + ülke uyumu → kabul (kadro-kanitli); lig yolu kapalı olsa da', async () => {
    const K = await yukle('isim-kulup');
    const r = K.kulupKabulOlcutu(girdi({ eslesen: 8, oran: 0.4, paketOyuncu: 20, apiOyuncu: 25 }));
    expect(r).toMatchObject({ kabul: true, sinif: 'kadro-kanitli' });
    expect(r.ayrinti).toContain('kadro-kanitli');
  });
  it('eşik altı → ret; yanlış "kadro-verisi-yok" kodu yerel havuz varken yazılmaz', async () => {
    const K = await yukle('isim-kulup');
    const r = K.kulupKabulOlcutu(girdi({ eslesen: 7, oran: 0.5, paketOyuncu: 14, apiOyuncu: 25 }));
    expect(r.kabul).toBe(false);
    expect(r.ayrinti).not.toContain('kadro-verisi-yok');
    expect(r.ayrinti).toContain('kadro-kesin-esik-alti');
    const r2 = K.kulupKabulOlcutu(girdi({ eslesen: 8, oran: 0.3, paketOyuncu: 27, apiOyuncu: 25 }));
    expect(r2.kabul).toBe(false);
  });
  it('ülke çelişkisi kesin ret; ülke uyumu doğrulanamazsa/uyumsuzsa kadro yolu kapalı', async () => {
    const K = await yukle('isim-kulup');
    const kadro = { eslesen: 12, oran: 0.6, paketOyuncu: 20, apiOyuncu: 25 };
    const c = K.kulupKabulOlcutu(girdi(kadro, { kayit: { kanit: { ad: 0.5, sehir: null, ulke: 0, kurulus: null, kadro: null, gecmisLig: null } } }));
    expect(c.kabul).toBe(false); expect(c.ret).toContain('ulke-celiski');
    expect(K.kulupKabulOlcutu(girdi(kadro, { girdi: { ulkeUyumu: false } })).kabul).toBe(false);
    expect(K.kulupKabulOlcutu(girdi(kadro, { girdi: { ulkeUyumu: null } })).kabul).toBe(false);
  });
  it('şehir çelişkisi yalnız "farkli" kararda engeller: eşdeğer şehir kadro yolunu AÇIK bırakır, gerçekten farklı şehir kapatır', async () => {
    const K = await yukle('isim-kulup');
    const kadro = { eslesen: 12, oran: 0.6, paketOyuncu: 20, apiOyuncu: 25 };
    const sehirli = { kayit: { kanit: { ad: 0.5, sehir: 0.2, ulke: null, kurulus: null, kadro: null, gecmisLig: null } } };
    expect(K.kulupKabulOlcutu(girdi(kadro, { ...sehirli, girdi: { sehirBilgi: { paket: 'Sofya', api: 'Sofia' } } })).kabul).toBe(true);
    const r = K.kulupKabulOlcutu(girdi(kadro, { ...sehirli, girdi: { sehirBilgi: { paket: 'Ankara', api: 'Istanbul' } } }));
    expect(r.kabul).toBe(false); expect(r.ret).toContain('sehir-celiski');
    // şehir bilgisi hiç verilmezse eski kural (ham benzerlik < 0,5 çelişki)
    expect(K.kulupKabulOlcutu(girdi(kadro, sehirli)).ret).toContain('sehir-celiski');
  });
  it('önceden onaylı/elle kulüp aynen onaylı kalır (sınıf değişmez)', async () => {
    const K = await yukle('isim-kulup');
    expect(K.kulupKabulOlcutu(girdi(null, { kayit: { onaylar: ['sehir'] } }))).toMatchObject({ kabul: true, sinif: 'onayli' });
  });
});

// ---- iki hoca kipli paket + tercih ---------------------------------------------------------------------------------------------------
async function dunya(klasor: string) {
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  const oy = { key: 'a1', first: 'Oyun', last: 'a1', line: 'M', born: 2000, bd: '01-01', nat: 'TUR', game: null };
  yazJson(join(klasor, 'oyun-paketi.json'), { format: 'td-oyun-paketi-dok', startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, nations: [
    { code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: [{ key: 'TUR|1|Klub G', name: 'Klub G', city: 'Sehir', rep: 5000, players: [oy] }] }] },
  ] });
  yazJson(join(klasor, 'kimlik-tablosu.json'), { surum: 1, kulupler: { 'TUR|1|Klub G': { anahtar: 'TUR|1|Klub G', ulkeKodu: 'TUR', kademe: 1, paketKulup: 'Klub G', apiTakimId: 17, apiAd: 'Gerckulup Eta', ligId: 1001, durum: 'dogrulandi', kaynak: 'elle', kilitli: true, onaylar: [], neden: 'elle', kanit: {} } } });
  yazJson(join(klasor, 'ligler.json'), { surum: 2, ligler: [{ ulke: 'Turkey', kod: 'TUR', kademe: 1, apiId: 1001, apiAd: 'Gerclig Bir', durum: 'dogrulandi', oran: 0.9, anahtar: 'TUR-1' }] });
  depo.hamYaz('teams', { league: 1001, season: 2025 }, yanit([{ team: { id: 17, name: 'Gerckulup Eta', code: null, country: 'Turkey' }, venue: {} }]));
  depo.hamYaz('coachs', { team: 17 }, yanit([
    { id: 1, name: 'E. Eskisoyad', firstname: 'Eskiad', lastname: 'Eskisoyad', career: [{ team: { id: 17, name: 'x' }, start: '2019-01', end: null }] },
  ]));
}
const hamKimlikHazir = async () => { const k = gecici(); const i = gecici(); await dunya(k); return { k, i, m: await yukle('isim-paketi') }; };
const tarih = () => Date.UTC(2026, 11, 20, 12);

describe('iki hoca kipli isim paketi + tercih önceliği', () => {
  it('her üretim baslangic + guncel + gercek-isimler.json (tercih kopyası) yazar; hocaKipi üst verisi vardır; tercih yoksa varsayılan başlangıç', async () => {
    const { k, i, m } = await hamKimlikHazir();
    const r = m.isimUret({ env: { API_FOOTBALL_DIR: k, API_FOOTBALL_ISIM: i }, simdi: tarih });
    for (const ad of ['gercek-isimler-baslangic.json', 'gercek-isimler-guncel.json', 'gercek-isimler.json']) expect(existsSync(join(i, ad)), ad).toBe(true);
    const oku = (ad: string) => JSON.parse(readFileSync(join(i, ad), 'utf8'));
    expect(oku('gercek-isimler-baslangic.json').hocaKipi).toBe('baslangic');
    expect(oku('gercek-isimler-guncel.json').hocaKipi).toBe('guncel');
    expect(oku('gercek-isimler.json').hocaKipi).toBe('baslangic');
    expect(existsSync(join(i, 'tercih.json'))).toBe(false); // açık seçim yok → tercih dosyası yazılmaz
    expect(r.tercih.kip).toBe('baslangic');
  });
  it('açık ortam seçimi tercih.json dosyasına YAZILIR ve etkin kipi belirler; sonraki üretim ortamsız aynı tercihi kullanır', async () => {
    const { k, i, m } = await hamKimlikHazir();
    m.isimUret({ env: { API_FOOTBALL_DIR: k, API_FOOTBALL_ISIM: i, API_FOOTBALL_HOCA_KIPI: 'guncel' }, simdi: tarih });
    expect(JSON.parse(readFileSync(join(i, 'tercih.json'), 'utf8')).hocaKipi).toBe('guncel');
    expect(JSON.parse(readFileSync(join(i, 'gercek-isimler.json'), 'utf8')).hocaKipi).toBe('guncel');
    m.isimUret({ env: { API_FOOTBALL_DIR: k, API_FOOTBALL_ISIM: i }, simdi: tarih });
    expect(JSON.parse(readFileSync(join(i, 'gercek-isimler.json'), 'utf8')).hocaKipi).toBe('guncel'); // tercih korundu
    // açık seçim tercihi değiştirir
    m.isimUret({ env: { API_FOOTBALL_DIR: k, API_FOOTBALL_ISIM: i, API_FOOTBALL_HOCA_KIPI: 'baslangic' }, simdi: tarih });
    expect(JSON.parse(readFileSync(join(i, 'tercih.json'), 'utf8')).hocaKipi).toBe('baslangic');
  });
  it('öncelik: ortam > tercih.json > eski paketin hocaKipi > baslangic', async () => {
    const { m } = await hamKimlikHazir();
    const d = gecici();
    expect(m.hocaKipiTercihi({ env: {}, klasor: d })).toMatchObject({ kip: 'baslangic' });
    writeFileSync(join(d, 'gercek-isimler.json'), JSON.stringify({ hocaKipi: 'guncel' }));
    expect(m.hocaKipiTercihi({ env: {}, klasor: d }).kip).toBe('guncel'); // eski paket
    writeFileSync(join(d, 'tercih.json'), JSON.stringify({ surum: 1, hocaKipi: 'baslangic' }));
    expect(m.hocaKipiTercihi({ env: {}, klasor: d })).toMatchObject({ kip: 'baslangic', kaynak: 'tercih' }); // tercih > eski paket
    expect(m.hocaKipiTercihi({ env: { API_FOOTBALL_HOCA_KIPI: 'guncel' }, klasor: d })).toMatchObject({ kip: 'guncel', kaynak: 'ortam' }); // ortam > tercih
    expect(m.hocaKipiTercihi({ env: { API_FOOTBALL_HOCA_KIPI: 'saçma' }, klasor: d }).kip).toBe('baslangic'); // geçersiz ortam yok sayılır
  });
});

describe('güncelleme kullanıcının hoca kipi tercihine dokunmaz', () => {
  it('alt süreç ortamı geçici hoca kipini siler; tercih.json korunan dosyalar arasındadır', async () => {
    const G = await yukle('guncelle');
    const e = G.altOrtam('/kok', { API_FOOTBALL_HOCA_KIPI: 'guncel', API_FOOTBALL_KEY: 'x' });
    expect(e.API_FOOTBALL_HOCA_KIPI).toBeUndefined();
    expect(G.KORUNAN_DOSYALAR.map((d: any) => d.rel)).toContain('veri-yerel/isimler/tercih.json');
  });
  it('hocaKipiDurumu iki kipin hoca sayısını ve etkin kipi okur', async () => {
    const G = await yukle('guncelle');
    const kok = gecici(); const d = join(kok, 'veri-yerel', 'isimler');
    yazJson(join(d, 'gercek-isimler-baslangic.json'), { hocaKipi: 'baslangic', hocalar: { a: 1, b: 2 } });
    yazJson(join(d, 'gercek-isimler-guncel.json'), { hocaKipi: 'guncel', hocalar: { a: 1, b: 2, c: 3 } });
    yazJson(join(d, 'gercek-isimler.json'), { hocaKipi: 'guncel', hocalar: { a: 1, b: 2, c: 3 } });
    yazJson(join(d, 'tercih.json'), { hocaKipi: 'guncel' });
    expect(G.hocaKipiDurumu(kok)).toEqual({ baslangic: 2, guncel: 3, etkinSayi: 3, etkin: 'guncel', tercih: 'guncel' });
  });
});

// ---- kulüp ayarı ölçümü ---------------------------------------------------------------------------------------------------------------
describe('kulüp ayarı ölçümü: kulüpte olmayan ayarlı oyuncu ayrı sayılır', () => {
  it('kulüpteki kazanç ÷ 11 ile başka kulüpteki oyuncu ayrı satırdır; toplam ÷ 11 ayrıca verilir', async () => {
    const A = await yukle('kulup-ayari');
    const o = A.ayarOlcumu([
      { kulupte: true, kazanc: 2 }, { kulupte: true, kazanc: 2 }, { kulupte: true, kazanc: 2 },
      { kulupte: false, kazanc: 2 }, { kulupte: false, kazanc: 2 }, { kulupte: false, kazanc: 2 },
    ]);
    expect(o).toMatchObject({ ayarliOyuncu: 6, kulupteOyuncu: 3, kulupteKazanc: 6, baskaKulupteOyuncu: 3, baskaKulupteKazanc: 6, tumKazanc: 12 });
    expect(o.kulupteOnbirOrtalama).toBeCloseTo(0.55, 2);
    expect(o.tumOnbirOrtalama).toBeCloseTo(1.09, 2);
    expect(A.AYAR_OLCUM_ETIKETI).not.toMatch(/^ilk 11 ortalaması/);
  });
  it('ölçüm ayar dosyasını DEĞİŞTİRMEZ (SHA aynı); ayar dosyası yoksa ölçüm çökmez', async () => {
    const A = await yukle('kulup-ayari');
    const d = gecici(); const p = join(d, 'kulup-ayari.json');
    writeFileSync(p, JSON.stringify({ surum: 1, kulupler: [] }));
    const once = createHash('sha256').update(readFileSync(p)).digest('hex');
    A.ayarOlcumu([{ kulupte: true, kazanc: 1 }]);
    expect(createHash('sha256').update(readFileSync(p)).digest('hex')).toBe(once);
    expect(A.ayarOlcumu([])).toMatchObject({ ayarliOyuncu: 0, kulupteOyuncu: 0, tumKazanc: 0 });
  });
});
