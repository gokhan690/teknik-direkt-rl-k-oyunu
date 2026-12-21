/**
 * V8.1 gerçek isim: menü 7 (eşleştirme CSV'leri), 16 (ayrılış denetimi), 17 (düşük dakika), 2 (lig/kulüp doğrulama + eşleşmeyen kulüpler), pilot ek kulüp planı (menü 11),
 * değer denetimi ve ortak yardımcılar. Sentetik oyun paketi + sentetik isim paketi (gerçek ad YOK). Eşleşmiş kayıtta kurgusal ad ana gösterimde geçmez; mod kapalıyken/paketsizken
 * kurgusal; paketi olmayan kayıt kurgusal kalır; denetim sütunları son sütunlardadır.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { yukle, type Modul } from './araclar';
import { icerir, isimOrtamiKur, type IsimOrtami } from './isimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
let o: IsimOrtami;
let gercekCozucu: any;
let kurgusalCozucu: any;

const oku = (klasor: string, ...yol: string[]) => readFileSync(join(klasor, ...yol), 'utf8');
let metinModul: Modul;
const csvOku = (csv: string) => (metinModul.csvOku as (c: string) => unknown)(csv);
const tablo = (csv: string): Record<string, string>[] => { const { baslik, satirlar } = csvOku(csv) as { baslik: string[]; satirlar: string[][] }; return satirlar.map((x) => Object.fromEntries(baslik.map((h, i) => [h, x[i] ?? '']))); };
const baslik = (csv: string): string[] => (csvOku(csv) as { baslik: string[] }).baslik;

beforeAll(async () => {
  metinModul = await yukle('metin');
  o = await isimOrtamiKur();
  const C = await yukle('isim-coz');
  gercekCozucu = C.isimCozucu({ env: o.envGercek });
  kurgusalCozucu = C.isimCozucu({ env: o.envKurgusal });
}, 240_000);

describe('menü 7 eşleştirme CSV (inceleme.csv, eslesmeyen.csv)', () => {
  it('gerçek mod: oyun tarafında kulüp gerçek ad (paketliyse), ad kurgusal (eşleşmeyen oyuncuya ad uydurulmaz); denetim sütunları sonda; kimlik/neden aynı', async () => {
    const E = await yukle('eslestir');
    E.eslestir({ env: o.envGercek });
    const gc = oku(o.klasor, 'eslesmeyen.csv');
    expect(baslik(gc).slice(-4)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup']);
    const oyun = tablo(gc).filter((x) => x.taraf === 'oyun');
    expect(oyun.length).toBeGreaterThan(0);
    for (const s of oyun) {
      expect(s.ad_kaynagi).toBe('kurgusal');
      expect(s.ad).toBe(s.kurgusal_ad);
      expect(s.kulup).toBe(o.gercekKulup.get(s.kurgusal_kulup!) ?? s.kurgusal_kulup);
    }
    // inceleme.csv (paketli kulüplerin eşleşmeyen oyuncuları): kulüp gerçek ad, oyuncu kurgusal, aday API adı (zaten gerçek) dokunulmaz
    expect(baslik(oku(o.klasor, 'inceleme.csv')).slice(-4)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup']);
    const inc = tablo(oku(o.klasor, 'inceleme.csv'));
    expect(inc.length).toBeGreaterThan(0);
    for (const s of inc) {
      expect(s.ad_kaynagi).toBe('kurgusal');
      expect(s.oyunAd).toBe(s.kurgusal_ad);
      expect(s.kulup).toBe(o.gercekKulup.get(s.kurgusal_kulup!) ?? s.kurgusal_kulup);
      expect(s.aday1Ad).toMatch(/^Ad Soyad\d+y\d+$/);
    }
    expect(inc.some((s) => o.gercekKulup.has(s.kurgusal_kulup!))).toBe(true);
    for (const k of o.gercekKulup.keys()) expect(inc.some((x) => x.kulup === k)).toBe(false);
    // Kimlik ve neden sütunları mod fark etmeksizin aynı.
    const once = tablo(gc).map((x) => [x.taraf, x.kimlik, x.neden].join('|'));
    E.eslestir({ env: o.envKurgusal });
    const kc = oku(o.klasor, 'eslesmeyen.csv');
    expect(tablo(kc).map((x) => [x.taraf, x.kimlik, x.neden].join('|'))).toEqual(once);
    for (const s of tablo(kc).filter((x) => x.taraf === 'oyun')) expect(s.kulup).toBe(s.kurgusal_kulup); // mod kapalı: kurgusal
    for (const gk of o.gercekKulupAdlari) expect(kc).not.toContain(gk);
  });
});

describe('menü 16 ayrılış denetimi (CSV / HTML / terminal)', () => {
  let r: any; let satirlar: any[]; let modifiye: any;
  beforeAll(async () => {
    const { Depo } = await yukle('depo');
    const A = await yukle('ayrilis-denetim');
    modifiye = JSON.parse(JSON.stringify(o.dok));
    const gercek: string[] = [];
    let paketsiz = '';
    for (const c of modifiye.nations[0].leagues[0].clubs) for (const p of c.players) {
      if (o.gercekOyuncu.has(p.key) && gercek.length < 3) { p.baslangic = { durum: 'kadro', ayrilis: '2026-08-01' }; gercek.push(p.key); }
      if (o.paketsizOyuncu.has(p.key) && paketsiz === '') { p.baslangic = { durum: 'kadro', ayrilis: '2026-08-02' }; paketsiz = p.key; }
    }
    writeFileSync(join(o.klasor, 'oyun-paketi.json'), JSON.stringify(modifiye));
    r = A.ayrilisKanitlari({ dok: modifiye, esleme: o.esleme, depo: new Depo(o.klasor) });
    satirlar = r.satirlar;
    expect(satirlar.length).toBe(4);
  });
  it('CSV: oyuncu sütunu gerçek ad, kulüp gerçek ad; kurgusal ad yalnız denetim sütunlarında; paketsiz oyuncu kurgusal', async () => {
    const A = await yukle('ayrilis-denetim');
    const csv = A.ayrilisCsv(satirlar, { isim: gercekCozucu });
    expect(baslik(csv).slice(-4)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup']);
    for (const s of tablo(csv)) {
      if (o.gercekOyuncu.has(s.paket_kimligi!)) { expect(s.oyuncu).toBe(o.gercekOyuncu.get(s.paket_kimligi!)); expect(s.ad_kaynagi).toBe('gercek'); }
      else { expect(s.oyuncu).toBe(s.kurgusal_ad); expect(s.ad_kaynagi).toBe('kurgusal'); }
      expect(s.kulup).toBe(o.gercekKulup.get(s.kurgusal_kulup!) ?? s.kurgusal_kulup);
    }
    const kurgusalVar = A.ayrilisCsv(satirlar, { isim: kurgusalCozucu });
    for (const s of tablo(kurgusalVar)) { expect(s.oyuncu).toBe(s.kurgusal_ad); expect(s.kulup).toBe(s.kurgusal_kulup); }
    for (const gad of o.gercekOyuncu.values()) expect(kurgusalVar).not.toContain(gad);
  });
  it('HTML bölümü ve sayfa ile terminal metni: eşleşmiş oyuncu/kulüp kurgusal adı geçmez, gerçek ad geçer', async () => {
    const A = await yukle('ayrilis-denetim');
    const html = A.ayrilisHtml(r, { isim: gercekCozucu });
    const metin = A.ayrilisMetni(r, { isim: gercekCozucu });
    const eslesenKurgusal = satirlar.filter((s) => o.gercekOyuncu.has(s.oyunKimlik)).map((s) => s.oyunAd);
    expect(eslesenKurgusal.length).toBe(3);
    for (const k of eslesenKurgusal) { expect(icerir(html, k), k).toBe(false); expect(icerir(metin, k), k).toBe(false); }
    for (const gk of ['Kulupgerc Alfaspor']) expect(html).toContain(gk);
    expect(icerir(html, 'Klub Alfa')).toBe(false);
    const ilkGercek = o.gercekOyuncu.get(satirlar.find((s) => o.gercekOyuncu.has(s.oyunKimlik)).oyunKimlik)!;
    expect(html).toContain(ilkGercek);
    // Paketsiz oyuncu kurgusal kalır
    const paketsizSatir = satirlar.find((s) => o.paketsizOyuncu.has(s.oyunKimlik));
    expect(html).toContain(paketsizSatir.oyunAd);
    // Varsayılan (çözümleyici verilmez) = kurgusal
    expect(A.ayrilisHtml(r)).toContain(eslesenKurgusal[0]);
  });
  it('komut (ayrilisDenetimiYaz): gerçek mod CSV/HTML/terminal gerçek ad; ayrilis-denetim.json (kulup-ayari girdisi) mod fark etmeksizin AYNI ve gerçek ad içermez; mükerrer CSV', async () => {
    const A = await yukle('ayrilis-denetim');
    const g = A.ayrilisDenetimiYaz({ env: o.envGercek });
    const jsonG = oku(o.klasor, 'rapor', 'ayrilis-denetim.json');
    const csvG = oku(o.klasor, 'rapor', 'ayrilis-denetim.csv');
    const htmlG = oku(o.klasor, 'rapor', 'ayrilis-denetim.html');
    const k = A.ayrilisDenetimiYaz({ env: o.envKurgusal });
    const jsonK = oku(o.klasor, 'rapor', 'ayrilis-denetim.json');
    expect(jsonG).toBe(jsonK);
    for (const gad of o.gercekOyuncu.values()) expect(jsonG).not.toContain(gad);
    for (const gk of o.gercekKulupAdlari) expect(jsonG).not.toContain(gk);
    for (const s of tablo(csvG).filter((x) => o.gercekOyuncu.has(x.paket_kimligi!))) expect(s.oyuncu).toBe(o.gercekOyuncu.get(s.paket_kimligi!));
    for (const s of tablo(oku(o.klasor, 'rapor', 'ayrilis-denetim.csv'))) expect(s.oyuncu).toBe(s.kurgusal_ad);
    const eslesenKurgusal = satirlar.filter((x) => o.gercekOyuncu.has(x.oyunKimlik)).map((x) => x.oyunAd);
    for (const kad of eslesenKurgusal) { expect(icerir(g.metin, kad), kad).toBe(false); expect(icerir(k.metin, kad), kad).toBe(true); }
    expect(g.metin).toContain(satirlar.find((x) => o.paketsizOyuncu.has(x.oyunKimlik)).oyunAd); // paketsiz oyuncu kurgusal
    expect(htmlG).toContain('Kulupgerc');
    // mükerrer CSV
    const grup = [{ anahtar: 'h1', oyunKimlik: satirlar[0].oyunKimlik, oyunAd: satirlar[0].oyunAd, gercekAd: null, apiId: 1, tur: 'kalici', giren: 1, cikan: 2, kayit: 2, secilen: '2026-08-01', atilan: [], neden: 'x' }];
    const mg = A.mukerrerCsv(grup, { isim: gercekCozucu });
    expect(baslik(mg).slice(-3)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi']);
    const m = tablo(mg)[0]!;
    expect(m.oyuncu).toBe(o.gercekOyuncu.get(satirlar[0].oyunKimlik));
    expect(m.kurgusal_ad).toBe(satirlar[0].oyunAd);
    expect(tablo(A.mukerrerCsv(grup))[0]!.oyuncu).toBe(satirlar[0].oyunAd);
    writeFileSync(join(o.klasor, 'oyun-paketi.json'), JSON.stringify(o.dok)); // sonraki testler için eski döküm
  });
});

describe('menü 17 düşük dakika raporu', () => {
  it('CSV: ana ad sütunu çözümleyiciden (eşleşmişte gerçek, eşleşmeyende kurgusal, mod kapalıyken kurgusal); kulüp gerçek; denetim sütunları sonda', async () => {
    // Gerekçe: kullanıcı V8.1'de düşük dakika raporlarında da gerçek adı istiyor; önceki "bilinçli adsız rapor" beklentisi bu isteğe göre değiştirildi.
    const D = await yukle('dusuk-dakika');
    const r = D.dusukDakikaYaz({ env: o.envGercek, esik: 99999 });
    expect(r.satirlar.length).toBeGreaterThan(0);
    const csv = oku(o.klasor, 'rapor', 'dusuk-dakika-denetim.csv');
    const g = tablo(csv);
    expect(baslik(csv).slice(-4)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup']);
    expect(baslik(csv)[1]).toBe('ad');
    const eslesen = g.filter((s) => s.ad_kaynagi === 'gercek');
    expect(eslesen.length).toBeGreaterThan(0);
    for (const s of eslesen) { expect(s.ad).not.toBe(s.kurgusal_ad); expect(icerir(s.ad!, s.kurgusal_ad!)).toBe(false); }
    expect(g.some((s) => o.gercekKulup.has(s.kurgusal_kulup!))).toBe(true);
    for (const s of g) expect(s.kulup).toBe(o.gercekKulup.get(s.kurgusal_kulup!) ?? s.kurgusal_kulup);
    for (const s of g.filter((x) => x.ad_kaynagi === 'kurgusal')) expect(s.ad).toBe(s.kurgusal_ad);
    D.dusukDakikaYaz({ env: o.envKurgusal, esik: 99999 });
    const k = tablo(oku(o.klasor, 'rapor', 'dusuk-dakika-denetim.csv'));
    for (const s of k) { expect(s.kulup).toBe(s.kurgusal_kulup); expect(s.ad).toBe(s.kurgusal_ad); expect(s.ad_kaynagi).toBe('kurgusal'); }
    expect(oku(o.klasor, 'rapor', 'dusuk-dakika-denetim.csv')).not.toContain('Kulupgerc');
  });
});

describe('değer denetimi (menü 7 sonrası deger-denetim.csv)', () => {
  it('ad sütunu gerçek ad; denetim sütunları sonda; mod kapalı kurgusal; JSON özeti değişmez', async () => {
    const V = await yukle('deger-denetim');
    V.degerDenetimiYaz({ env: o.envGercek });
    const csv = oku(o.klasor, 'rapor', 'deger-denetim.csv');
    const jsonG = oku(o.klasor, 'rapor', 'deger-denetim.json');
    expect(baslik(csv).slice(-3)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi']);
    const s = tablo(csv);
    expect(s.length).toBeGreaterThan(0);
    for (const x of s) { if (o.gercekOyuncu.has(x.paket_kimligi!)) expect(x.ad).toBe(o.gercekOyuncu.get(x.paket_kimligi!)); else expect(x.ad).toBe(x.kurgusal_ad); }
    V.degerDenetimiYaz({ env: o.envKurgusal });
    for (const x of tablo(oku(o.klasor, 'rapor', 'deger-denetim.csv'))) expect(x.ad).toBe(x.kurgusal_ad);
    expect(oku(o.klasor, 'rapor', 'deger-denetim.json')).toBe(jsonG);
  });
});

describe('menü 2 lig/kulüp doğrulama metni, eşleşmeyen kulüpler CSV ve pilot ek kulüp planı', () => {
  const kayit = () => ({ ligler: [{ anahtar: 'TUR-1', kod: 'TUR', durum: 'bulunamadi', gerekce: 'x', eslesen: 0, toplam: 2, tur: null, apiUlke: null, apiId: null, apiAd: null, kulupler: [
    { paketKulup: 'Klub Alfa', durum: 'bulunamadi', skor: 0, apiAd: null }, { paketKulup: 'Klub Gamma', durum: 'bulunamadi', skor: 0, apiAd: null }] }], avrupaKupalari: null });
  it('dogrulamaMetni: kulüp adı çözümleyiciden (paketsiz kurgusal); elle düzeltme ipucu paket adıyla kalır (işlevsel anahtar)', async () => {
    const D = await yukle('dogrula');
    const g = D.dogrulamaMetni(kayit(), { isim: gercekCozucu });
    expect(g).toContain('Kulupgerc Alfaspor');
    expect(g).toContain('Klub Gamma');
    expect(g).toContain('{"Klub Alfa": <takım kimliği>}'); // kulupler-elle.json anahtarı paket adıdır
    expect(g).not.toMatch(/TUR-1 {2}Klub Alfa/);
    const k = D.dogrulamaMetni(kayit(), { isim: kurgusalCozucu });
    expect(k).toMatch(/TUR-1 {2}Klub Alfa/);
    expect(k).not.toContain('Kulupgerc');
    expect(D.dogrulamaMetni(kayit())).not.toContain('Kulupgerc'); // çözümleyici verilmezse kurgusal
  });
  it('eşleşmeyen-kulupler.csv: paket_kulup gösterim adı, kurgusal_kulup denetim sütunu, elle_takim_id SON sütun kalır', async () => {
    const K = await yukle('kimlik');
    const dizin = (await import('node:os')).tmpdir();
    const klasor = join(dizin, `isim-kimlik-${Date.now()}`);
    (await import('node:fs')).mkdirSync(klasor, { recursive: true });
    const tablo0 = { kulupler: { a: { anahtar: 'TUR|1|Klub Alfa', ulkeKodu: 'TUR', kademe: 1, sehir: 'S', paketKulup: 'Klub Alfa', durum: 'supheli', neden: 'x', adaylar: [] }, b: { anahtar: 'TUR|1|Klub Gamma', ulkeKodu: 'TUR', kademe: 1, sehir: 'S', paketKulup: 'Klub Gamma', durum: 'bulunamadi', neden: 'y', adaylar: [] } } };
    K.eslesmeyenYaz(klasor, tablo0, gercekCozucu);
    const csv = oku(klasor, 'eslesmeyen-kulupler.csv');
    const b = baslik(csv);
    expect(b[b.length - 1]).toBe('elle_takim_id');
    expect(b[b.length - 2]).toBe('kurgusal_kulup');
    const s = tablo(csv);
    expect(s.find((x) => x.anahtar === 'TUR|1|Klub Alfa')).toMatchObject({ paket_kulup: 'Kulupgerc Alfaspor', kurgusal_kulup: 'Klub Alfa' });
    expect(s.find((x) => x.anahtar === 'TUR|1|Klub Gamma')).toMatchObject({ paket_kulup: 'Klub Gamma', kurgusal_kulup: 'Klub Gamma' });
    K.eslesmeyenYaz(klasor, tablo0);
    expect(tablo(oku(klasor, 'eslesmeyen-kulupler.csv')).every((x) => x.paket_kulup === x.kurgusal_kulup)).toBe(true);
  });
  it('pilota ek kulüp planı (menü 11): kulüp gerçek adıyla; paketsiz kulüp ve mod kapalı kurgusal', async () => {
    const T = await yukle('tahmin');
    const D = await yukle('dogrula');
    const P = await yukle('isim-paketi');
    const bes = D.pilotKulupleri(o.dok, null, 5)[4];
    expect(bes).toBeTruthy();
    const yol = join(o.isimDizini, 'gercek-isimler.json');
    const paket = JSON.parse(readFileSync(yol, 'utf8'));
    paket.kulupler[P.kulupAnahtari('TUR', bes.ad)] = { ad: 'Kulupgerc Besinci Birlik', kod: 'KBB' };
    writeFileSync(yol, JSON.stringify(paket));
    const g = T.planMetni(T.planOlustur({ env: o.envGercek, mod: 'pilot-ek', pilotEk: 1 }));
    expect(g).toContain('Kulupgerc Besinci Birlik (itibar');
    expect(icerir(g, bes.ad)).toBe(false);
    const k = T.planMetni(T.planOlustur({ env: o.envKurgusal, mod: 'pilot-ek', pilotEk: 1 }));
    expect(k).toContain(`${bes.ad} (itibar`);
    expect(k).not.toContain('Kulupgerc');
  });
});

describe('ortak yardımcılar (gosterim-ad.mjs)', () => {
  it('dokIndeksi / kulupGosterAdla: aynı kulüp adı iki ülkede varsa belirsiz → paket adı; paket adı kimlikten ülke ile çözülür', async () => {
    const G = await yukle('gosterim-ad');
    const dok = { nations: [{ code: 'TUR', leagues: [{ clubs: [{ name: 'Klub Alfa', players: [{ key: 'p1', first: 'A', last: 'B' }] }] }] }, { code: 'ENG', leagues: [{ clubs: [{ name: 'Klub Alfa', players: [] }, { name: 'Tek', players: [] }] }] }] };
    const d = G.dokIndeksi(dok);
    expect(d.kulupUlke.get('Klub Alfa')).toBeNull();
    expect(d.kulupUlke.get('Tek')).toBe('ENG');
    expect(d.oyuncu.get('p1').ulke).toBe('TUR');
    expect(G.kulupGosterAdla(gercekCozucu, d, 'Klub Alfa')).toBe('Klub Alfa'); // belirsiz → uydurulmaz
    expect(G.kulupGoster(gercekCozucu, 'TUR', 'Klub Alfa')).toBe('Kulupgerc Alfaspor');
    expect(G.kulupGoster(gercekCozucu, 'ENG', 'Klub Alfa')).toBe('Klub Alfa'); // başka ülkenin aynı adlı kulübüne gerçek ad atanmaz
    expect(G.kulupGoster(gercekCozucu, 'TUR', '')).toBe('');
  });
});

describe('menü 14 etki özeti (guncelle.ayarMetni): kulüp gösterim adı', () => {
  it('gosterimAd varsa özet onu kullanır (kurgusal ad görünmez); yoksa eski davranış', async () => {
    const G = await yukle('guncelle');
    const k = (gosterimAd?: string) => ({ anahtar: 'kAnahtar', ad: 'Klub Sentetik', ...(gosterimAd ? { gosterimAd } : {}), kip: { baslangic: { onbirOrtalama: 1, uygulanan: 3 } } });
    const m1 = G.ayarMetni({ once: { var: true, kulupler: [k('Gercek Sentetik')] }, sonra: { var: true, kulupler: [k('Gercek Sentetik')] } });
    expect(m1).toContain('Gercek Sentetik [baslangic]');
    expect(m1).not.toContain('Klub Sentetik');
    expect(G.ayarMetni({ once: { var: true, kulupler: [k()] }, sonra: { var: true, kulupler: [k()] } })).toContain('Klub Sentetik [baslangic]');
  });
});
