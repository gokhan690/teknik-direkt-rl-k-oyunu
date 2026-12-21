/**
 * Kulüp kimlik tablosu: kanıt modeli, yanlış-pozitif engelleri, kalıcılık, aşamalı ek sorgu ve 306 kulüplük senaryo.
 * SENTETİK adlar, sahte yerel `fetchImpl`; gerçek API'ye sorgu yok. Burada geçen sayılar "gerçek veride şu kadar çözülür" ANLAMINA GELMEZ.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { PassThrough } from 'node:stream';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, hepsiniOku, TEST_ANAHTAR, yukle, type Modul } from './araclar';
import { kimlikDunyaKur } from './kimlikDunya';
import { atomikYazTest } from './yardimci';

/* eslint-disable @typescript-eslint/no-explicit-any */
let kim: Modul;
const hazir = async () => { kim ??= await yukle('kimlik'); return kim; };

const takim = (id: number, ad: string, ulke: string, sehir: string | null, uyelik: any[] = [], extra: any = {}) => ({ id, ad, kod: null, ulke, sehir, kurulus: null, ulusal: false, uyelik, ...extra });
function korpus(takimlar: any[], kadrolar: Map<number, any> = new Map()) {
  const ulkeIndeks = new Map<string, any[]>();
  for (const t of takimlar) { const k = String(t.ulke).toLowerCase(); if (!ulkeIndeks.has(k)) ulkeIndeks.set(k, []); ulkeIndeks.get(k)!.push(t); }
  return { takimlar: new Map(takimlar.map((t) => [t.id, t])), kadrolar, ulkeIndeks, ulkeListesi: new Set(), ligListesi: new Set(), ligUlke: new Map(), kademeOf: new Map() };
}
const kulup = (ad: string, sehir: string | null, o: any = {}) => ({ anahtar: `TUR|${o.kademe ?? 1}|${ad}`, kod: 'TUR', ulkeAdi: o.ulkeAdi ?? 'Turkey', kademe: o.kademe ?? 1, ad, sehir, kurulus: o.kurulus ?? null, rep: 1, oyuncular: o.oyuncular ?? [], kimlik: ad });
const oy = (soyad: string, yas: number) => ({ id: 0, last: soyad, first: 'Ad', born: 2026 - yas });
const apiKadro = (liste: [string, number][], yil = 2026) => ({ yil, ad: 'x', oyuncular: liste.map(([ad, age], i) => ({ id: i + 1, name: `A. ${ad}`, age })) });
const UYE = (ulke: string, kademe: number, sezonlar = [2023, 2024, 2025]) => sezonlar.map((sezon) => ({ lig: 1, sezon, ulke, kademe }));

describe('kanıt modeli: yanlış eşleşme yapmadan', () => {
  it('aynı şehirdeki ikiz kulüplerde doğru olanı seçer', async () => {
    const m = await hazir();
    const k = korpus([takim(1, 'Kaso Atlet', 'Turkey', 'Merkez'), takim(2, 'Kaso Gucu', 'Turkey', 'Merkez')]);
    const r = m.kulupKarar(kulup('Kaso Atlat', 'Merkez'), k);
    expect(r.durum).toBe('dogrulandi');
    expect(r.apiTakimId).toBe(1);
  });

  it('yalnız isim benzerliği yetmez: ikinci bağımsız kanıt yoksa şüpheli kalır', async () => {
    const m = await hazir();
    const k = korpus([takim(1, 'Kaso Atlet', 'Turkey', 'Baska Sehir')]);
    const r = m.kulupKarar(kulup('Kaso Atlat', 'Merkez'), k);
    expect(r.durum).toBe('supheli');
    expect(r.neden).toBe('ikinci-kanit-yok');
    expect(r.apiTakimId).toBeNull();
  });

  it('aynı adlı kulüp iki ülkede: yalnız kendi ülkesindeki takım aday olur; ülke bilgisi çelişen takım elenir', async () => {
    const m = await hazir();
    const k = korpus([takim(1, 'Kaso Atlet', 'Spain', 'Merkez'), takim(2, 'Kaso Atlet', 'Turkey', 'Merkez')]);
    const r = m.kulupKarar(kulup('Kaso Atlat', 'Merkez'), k);
    expect(r.apiTakimId).toBe(2);
    const yalniz = korpus([takim(1, 'Kaso Atlet', 'Spain', 'Merkez')]);
    const r2 = m.kulupKarar(kulup('Kaso Atlat', 'Merkez'), yalniz);
    expect(r2.durum).toBe('bulunamadi');
    expect(r2.neden).toBe('aday-yok');
  });

  it('yedek (B), kadın ve genç takımlar asıl kulübe EŞLEŞMEZ; asıl takım yoksa kulüp çözülmemiş kalır', async () => {
    const m = await hazir();
    const sadeceYan = korpus([takim(1, 'Kaso Atlet B', 'Turkey', 'Merkez'), takim(2, 'Kaso Atlet Women', 'Turkey', 'Merkez'), takim(3, 'Kaso Atlet U19', 'Turkey', 'Merkez')]);
    const r = m.kulupKarar(kulup('Kaso Atlat', 'Merkez'), sadeceYan);
    expect(r.apiTakimId).toBeNull();
    expect(r.durum).not.toBe('dogrulandi');
    const hepsi = korpus([takim(1, 'Kaso Atlet B', 'Turkey', 'Merkez'), takim(4, 'Kaso Atlet', 'Turkey', 'Merkez')]);
    expect(m.kulupKarar(kulup('Kaso Atlat', 'Merkez'), hepsi).apiTakimId).toBe(4);
    // paket adı kendisi yedek belirteci taşıyorsa yedek takım aday olabilir
    expect(m.kulupKarar(kulup('Kaso Atlat B', 'Merkez'), hepsi).apiTakimId).toBe(1);
  });

  it('API karşılığı olmayan kulüp: hiçbir takıma zorla eşlenmez', async () => {
    const m = await hazir();
    const k = korpus([takim(1, 'Wazanver Tepe', 'Turkey', 'Nena'), takim(2, 'Labo Tepe', 'Turkey', 'Yorola')]);
    const r = m.kulupKarar(kulup('Kitefi Tepe', 'Pazanqa'), k);
    expect(r.durum).not.toBe('dogrulandi');
    expect(r.apiTakimId).toBeNull();
  });

  it('kademe değiştiren takım: ad + geçmiş lig üyeliği (ülkenin lig piramidinde ≥2 sezon, kademe ±1) bağımsız onay sayılır', async () => {
    const m = await hazir();
    const kopya = korpus([takim(1, 'Kaso Atlet', 'Turkey', 'Merkez2', UYE('Turkey', 2))]);
    kopya.kademeOf = new Map();
    const t = kopya.takimlar.get(1);
    const r = m.kulupKarar(kulup('Kaso Atlat', 'Baska', { kademe: 1 }), kopya);
    expect(t.uyelik.length).toBe(3);
    expect(r.durum).toBe('dogrulandi');
    expect(r.onaylar).toContain('gecmisLig');
  });

  it('kadro kanıtı: soyad benzerliği + yaş uyumu; ağır benzetilmiş ad tek başına yetmez ama kadro kesinse çözer, rakip kadro da benzerse şüpheli kalır', async () => {
    const m = await hazir();
    const isimler: [string, number][] = [['Karolimu', 24], ['Zentavoru', 27], ['Bilogapani', 22], ['Hurasekimo', 30], ['Tevomalixo', 19], ['Lupidonare', 33], ['Moxeravuli', 25], ['Nasigoduko', 28], ['Ravelitonu', 21], ['Soduvekami', 26]];
    const paketOy = isimler.map(([ad, yas]) => oy(ad.replace('o', 'a'), yas));
    const kadrolar = new Map([[1, apiKadro(isimler)]]);
    const k = korpus([takim(1, 'Vodine Tepe', 'Turkey', 'Merkez'), takim(2, 'Nahe Tepe', 'Turkey', 'Baska')], kadrolar);
    const r = m.kulupKarar(kulup('Vodane Tipe', 'Yanlis', { oyuncular: paketOy }), k);
    expect(r.kanit.kadro.eslesen).toBeGreaterThanOrEqual(8);
    expect(r.apiTakimId).toBe(1);
    // aynı kadro iki takımda da varsa (yanlış listeleme) rakip örtüşmesi nedeniyle şüpheli
    const ikisi = korpus([takim(1, 'Vodine Tepe', 'Turkey', 'Merkez'), takim(2, 'Vodena Tepe', 'Turkey', 'Baska')], new Map([[1, apiKadro(isimler)], [2, apiKadro(isimler)]]));
    const r2 = m.kulupKarar(kulup('Vodane Tipe', 'Yanlis', { oyuncular: paketOy }), ikisi);
    expect(r2.durum).toBe('supheli');
    // yaş uyumsuzsa kadro eşleşmez
    const yasHatali = isimler.map(([ad, yas]) => oy(ad.replace('o', 'a'), yas + 8));
    expect(m.kadroKaniti(yasHatali, apiKadro(isimler)).eslesen).toBe(0);
  });

  it('küresel atama: bir API takımı iki kulübe verilmez (belirgin üstün olan alır, diğeri çakışma-şüpheli)', async () => {
    const m = await hazir();
    const k = korpus([takim(1, 'Kaso Atlet', 'Turkey', 'Merkez')]);
    const a = kulup('Kaso Atlat', 'Merkez');
    const b = kulup('Kasu Atlat', 'Merkez', { kademe: 2 });
    const tablo = { kulupler: { [a.anahtar]: { durum: 'bulunamadi' }, [b.anahtar]: { durum: 'bulunamadi' } } };
    m.degerlendir({ tablo, kulupler: [a, b], korpus: k, elle: new Map() });
    const durumlar = [tablo.kulupler[a.anahtar]!, tablo.kulupler[b.anahtar]!] as Array<{ durum: string; apiTakimId?: unknown }>;
    const sahip = durumlar.filter((d: any) => d.durum === 'dogrulandi');
    expect(sahip.length).toBeLessThanOrEqual(1);
    for (const d of durumlar) if (d.durum !== 'dogrulandi') expect(d.apiTakimId).toBeNull();
    const ayniSkor = [{ ...kulup('Kaso Atlat', 'Merkez') }, { ...kulup('Kaso Atlat', 'Merkez', { kademe: 2 }) }];
    const t2 = { kulupler: { [ayniSkor[0]!.anahtar]: { durum: 'bulunamadi' }, [ayniSkor[1]!.anahtar]: { durum: 'bulunamadi' } } };
    m.degerlendir({ tablo: t2, kulupler: ayniSkor, korpus: k, elle: new Map() });
    expect(Object.values<any>(t2.kulupler).filter((d) => d.durum === 'dogrulandi').length).toBe(0);
    expect(Object.values<any>(t2.kulupler).every((d) => d.neden === 'cakisma')).toBe(true);
  });

  it('kuruluş yılı yalnız iki tarafta da varsa kanıttır; pakette yoksa kanıt sayılmaz (uydurulmaz)', async () => {
    const m = await hazir();
    const t = takim(1, 'Kaso Atlet', 'Turkey', 'Baska', [], { kurulus: 1905 });
    const k = korpus([t]);
    expect(m.kanitHesapla(kulup('Kaso Atlat', 'Merkez'), t, k).kurulus).toBeNull();
    expect(m.kanitHesapla(kulup('Kaso Atlat', 'Merkez', { kurulus: 1905 }), t, k).kurulus).toBe(1);
    expect(m.kulupKarar(kulup('Kaso Atlat', 'Merkez', { kurulus: 1905 }), k).durum).toBe('dogrulandi');
    expect(m.kulupKarar(kulup('Kaso Atlat', 'Merkez', { kurulus: 1950 }), k).durum).toBe('supheli');
  });
});

describe('kalıcılık, elle çözüm ve ad içermeyen tanı', () => {
  it('göç: ligler.json içindeki doğrulanmış eşleşmeler tabloya taşınır, şüpheliler yeniden değerlendirilir; dogrulandi/elle kararı bir daha değişmez', async () => {
    const m = await hazir();
    const kl = gecici();
    const a = kulup('Kaso Atlat', 'Merkez');
    const b = kulup('Zeto Birlik', 'Yan');
    atomikYazTest(join(kl, 'ligler.json'), { ligler: [{ anahtar: 'TUR-1', kod: 'TUR', kademe: 1, apiId: 9, kulupler: [{ paketKulup: a.ad, paketKimlik: a.kimlik, apiTakimId: 77, apiAd: 'Eski Ad', durum: 'dogrulandi', skor: 0.9 }, { paketKulup: b.ad, paketKimlik: b.kimlik, apiTakimId: null, durum: 'supheli' }] }] });
    const tablo = m.gocEt(kl, [a, b]);
    expect(tablo.kulupler[a.anahtar].apiTakimId).toBe(77);
    expect(tablo.kulupler[a.anahtar].durum).toBe('dogrulandi');
    expect(tablo.kulupler[b.anahtar].durum).toBe('bulunamadi');
    // kanıt başka takımı gösterse de dogrulandi kayıt değişmez
    const k = korpus([takim(1, 'Kaso Atlet', 'Turkey', 'Merkez'), takim(77, 'Eski Ad', 'Turkey', 'Orta')]);
    m.degerlendir({ tablo, kulupler: [a, b], korpus: k, elle: new Map() });
    expect(tablo.kulupler[a.anahtar].apiTakimId).toBe(77);
  });

  it('paket yenilenip kulüp anahtarı değişirse eski kayıt SİLİNMEZ ("eski" bölümüne taşınır), yeni kulüp boş kayıtla eklenir', async () => {
    const m = await hazir();
    const kl = gecici();
    const a = kulup('Kaso Atlat', 'Merkez');
    const yeni = kulup('Kaso Atlot', 'Merkez');
    atomikYazTest(join(kl, 'oyun-paketi.json'), { nations: [{ code: 'TUR', name: 'Turkey', leagues: [{ tier: 1, clubs: [{ name: yeni.ad, city: 'Merkez', rep: 1, players: [] }] }] }] });
    atomikYazTest(join(kl, 'kimlik-tablosu.json'), { surum: 1, kulupler: { [a.anahtar]: { anahtar: a.anahtar, durum: 'dogrulandi', apiTakimId: 9, ulkeKodu: 'TUR', kademe: 1, paketKulup: a.ad, kaynak: 'oto' } } });
    const log: string[] = [];
    await m.kimlikCozumle({ env: { API_FOOTBALL_DIR: kl }, evet: false, soru: null, log: (x: string) => log.push(x) });
    const t = m.tabloOku(kl);
    expect(t.eski[a.anahtar].apiTakimId).toBe(9);
    expect(Object.keys(t.kulupler)).toEqual([yeni.anahtar]);
    expect(log.join('\n')).toContain('"eski" bölümüne');
  });

  it('elle atama: kulupler-elle.json ve CSV elle_takim_id sütunu kilitli ve doğrulanmış sayılır; sonraki değerlendirme bozmaz', async () => {
    const m = await hazir();
    const kl = gecici();
    const a = kulup('Zeto Birlik', 'Yan');
    const k = korpus([takim(5, 'Baska Ad', 'Turkey', 'Yan')]);
    writeFileSync(join(kl, 'kulupler-elle.json'), JSON.stringify({ [a.ad]: 5 }));
    const tablo = { kulupler: { [a.anahtar]: { durum: 'bulunamadi' } } };
    m.degerlendir({ tablo, kulupler: [a], korpus: k, elle: m.elleAtamalar(kl) });
    expect(tablo.kulupler[a.anahtar]).toMatchObject({ durum: 'dogrulandi', kaynak: 'elle', kilitli: true, apiTakimId: 5 });
    // CSV yolu
    const kl2 = gecici();
    m.eslesmeyenYaz(kl2, { kulupler: { [a.anahtar]: { anahtar: a.anahtar, durum: 'supheli', neden: 'ad-orta', paketKulup: a.ad, adaylar: [] , ulkeKodu: 'TUR', kademe: 1, sehir: 'Yan' } } });
    const ham = readFileSync(join(kl2, 'eslesmeyen-kulupler.csv'), 'utf8');
    expect(ham.startsWith('\uFEFF')).toBe(true); // Excel: UTF-8 BOM, ";" ayırıcı, CRLF
    const csv = ham.split('\r\n');
    expect(csv[0]).toContain('elle_takim_id');
    expect(csv[0]).toContain(';');
    const sat = csv[1]!.replace(/;$/, `;5`);
    writeFileSync(join(kl2, 'eslesmeyen-kulupler.csv'), `${csv[0]}\r\n${sat}\r\n`);
    expect(m.elleAtamalar(kl2).get(a.anahtar)).toBe(5);
  });

  it('esleme-tani.json AD İÇERMEZ (kulüp adı, şehir, API adı yok) ve anahtar sızmaz', async () => {
    const m = await hazir();
    const kl = gecici();
    const a = kulup('Kaso Atlat', 'Merkez');
    const tablo = { kulupler: { [a.anahtar]: { anahtar: a.anahtar, ulkeKodu: 'TUR', kademe: 1, durum: 'supheli', neden: 'ikinci-kanit-yok', paketKulup: a.ad, sehir: 'Merkez', apiAd: 'Kaso Atlet', toplam: 0.5, kanit: { ad: 0.9, sehir: 0 }, adaylar: [{ apiAd: 'Kaso Atlet', sehir: 'Merkez', kanit: { ad: 0.9, sehir: 0 } }], onaylar: [] } } };
    m.taniYaz(kl, tablo, { ekSorgu: 3 });
    const j = readFileSync(join(kl, 'esleme-tani.json'), 'utf8');
    for (const yasak of ['Kaso', 'Atlat', 'Atlet', 'Merkez', TEST_ANAHTAR]) expect(j, yasak).not.toContain(yasak);
    expect(JSON.parse(j).kulupler[0]).toMatchObject({ ulke: 'TUR', kademe: 1, durum: 'supheli', neden: 'ikinci-kanit-yok' });
  });
});

describe('306 kulüplük senaryo (sahte fetch; ağ yok)', () => {
  async function kos(opts: { soru?: (m: string) => Promise<string>; evet?: boolean; enCok?: number } = {}) {
    const d = kimlikDunyaKur();
    const klasor = gecici();
    atomikYazTest(join(klasor, 'oyun-paketi.json'), d.dok);
    const env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: 'http://ornek.invalid/', API_FOOTBALL_DIR: klasor };
    let saat = Date.UTC(2026, 11, 18, 10);
    const uyku = async (ms: number) => { saat += ms; };
    const ortak = { env, fetchImpl: d.fetchImpl, uyku, simdi: () => saat };
    const { dogrula } = await yukle('dogrula');
    const m = await hazir();
    const dr = await dogrula({ ...ortak, kapsam: 'tum', log: () => {} });
    const eskiIstek = d.istekler.length;
    const satirlar: string[] = [];
    const sonuc = await m.kimlikCozumle({ ...ortak, evet: opts.evet ?? true, soru: opts.soru ?? (async () => '0'), enCok: opts.enCok, log: (x: string) => satirlar.push(x) });
    return { d, klasor, ortak, m, dr, eskiIstek, sonuc, satirlar, simdi: () => saat };
  }
  const olc = (d: any, tablo: any) => {
    let dogrulandi = 0; let yanlis = 0; let kayip = 0; let karsiliksizCozulen = 0;
    for (const [a, v] of Object.entries<any>(tablo.kulupler)) {
      const gercek = d.dogru.get(a);
      if (v.durum === 'dogrulandi') { dogrulandi++; if (v.apiTakimId !== gercek) { yanlis++; if (gercek === null) karsiliksizCozulen++; } }
      else if (gercek !== null) kayip++;
    }
    return { dogrulandi, yanlis, kayip, karsiliksizCozulen };
  };

  it('eski yöntemin çözemediği kulüpler çözülür; SIFIR yanlış eşleşme; karşılığı olmayanlar çözülmemiş kalır; ek sorgu sınırlı', async () => {
    const t = await kos();
    const tablo = t.m.tabloOku(t.klasor);
    expect(Object.keys(tablo.kulupler).length).toBe(306);
    const eski = t.sonuc.sayim;
    const o = olc(t.d, tablo);
    console.log(`[senaryo] 306 kulüp; eski doğrulama sonrası taşınan: ${tablo.goc.tasinan}; yeni boru hattı: ${o.dogrulandi} doğrulandı, yanlış ${o.yanlis}, çözülebilirken kaçan ${o.kayip}; ek sorgu ${t.sonuc.harcanan}; sorgu toplamı ${t.d.istekler.length}; durum ${JSON.stringify(eski)}`);
    expect(o.yanlis).toBe(0);
    expect(o.karsiliksizCozulen).toBe(0);
    expect(o.dogrulandi).toBeGreaterThan(tablo.goc.tasinan + 40);
    expect(o.kayip).toBeLessThanOrEqual(5);
    expect(t.sonuc.harcanan).toBeLessThanOrEqual(150);
    // yükselen/düşenler (dogrula'nın tek lig listesiyle bulamadığı) çözülmüş olmalı
    const yd = [...t.d.kategori.entries()].filter(([, v]) => v.includes('yukselen/dusen') && !v.startsWith('karsiliksiz'));
    expect(yd.length).toBeGreaterThan(20);
    const coz = yd.filter(([a]) => tablo.kulupler[a].durum === 'dogrulandi').length;
    expect(coz / yd.length).toBeGreaterThan(0.9);
  });

  it('ikinci çalıştırma: sıfır sorgu, tablo aynı; ham dosyalar silinmez; anahtar ve ad sızıntısı yok', async () => {
    const t = await kos();
    const once = JSON.stringify(Object.values<any>(t.m.tabloOku(t.klasor).kulupler).map((k) => [k.anahtar, k.durum, k.apiTakimId]));
    const hamSay = (d: string) => (existsSync(d) ? readdirSync(d, { recursive: true }).length : 0);
    const h0 = hamSay(join(t.klasor, 'ham'));
    const n0 = t.d.istekler.length;
    const r2 = await t.m.kimlikCozumle({ ...t.ortak, evet: true, soru: async () => '0', log: () => {} });
    expect(r2.harcanan).toBe(0);
    expect(t.d.istekler.length).toBe(n0);
    expect(hamSay(join(t.klasor, 'ham'))).toBe(h0);
    expect(JSON.stringify(Object.values<any>(t.m.tabloOku(t.klasor).kulupler).map((k) => [k.anahtar, k.durum, k.apiTakimId]))).toBe(once);
    for (const f of hepsiniOku(t.klasor)) expect(f.icerik, f.yol).not.toContain(TEST_ANAHTAR);
    const tani = readFileSync(join(t.klasor, 'esleme-tani.json'), 'utf8');
    for (const k of Object.keys(t.m.tabloOku(t.klasor).kulupler).slice(0, 40)) expect(tani).not.toContain(k.split('|')[2]);
    expect(statSync(join(t.klasor, 'kimlik-tablosu.json')).size).toBeGreaterThan(1000);
  });

  it('onay verilmezse (H) ek sorgu atılmaz; üst sınır (enCok) aşılmaz', async () => {
    const h = await kos({ evet: false, soru: async () => 'H' });
    expect(h.sonuc.harcanan).toBe(0);
    expect(h.sonuc.sebep).toBe('iptal');
    const s = await kos({ evet: true, enCok: 5 });
    expect(s.sonuc.harcanan).toBeLessThanOrEqual(5);
    expect(s.sonuc.sebep).toBe('en-cok');
    // kaldığı yerden: sınırsız ikinci çalıştırma devam eder, ilk beşi yeniden sormaz
    const n = s.d.istekler.length;
    const devam = await s.m.kimlikCozumle({ ...s.ortak, evet: true, soru: async () => '0', log: () => {} });
    expect(devam.harcanan).toBeGreaterThan(0);
    expect(new Set(s.d.istekler.slice(n)).size).toBe(s.d.istekler.length - n);
    expect(s.d.istekler.slice(n).some((x: string) => s.d.istekler.slice(0, n).includes(x))).toBe(false);
  });

  it('etkileşimli seçim: çözülmemiş kulüp için 1. aday seçilince elle+kilitli olur ve sonraki çalıştırmada korunur', async () => {
    const t = await kos();
    const tablo = t.m.tabloOku(t.klasor);
    const sorunlu = Object.values<any>(tablo.kulupler).find((k) => k.durum !== 'dogrulandi' && (k.adaylar ?? []).length > 0);
    expect(sorunlu).toBeTruthy();
    const secilen = sorunlu.adaylar[0].apiTakimId;
    let sira = 0;
    const r = await t.m.kimlikCozumle({ ...t.ortak, evet: true, soru: async (m: string) => { if (!m.includes('Seçiminiz')) return 'E'; sira += 1; return m.length > 0 && sira === 1 ? '1' : 'q'; }, log: () => {} });
    expect(r.sebep).toBe('bitti');
    const k = t.m.tabloOku(t.klasor).kulupler;
    const degisen = Object.values<any>(k).filter((x) => x.kaynak === 'elle');
    expect(degisen.length).toBe(1);
    expect(degisen[0].kilitli).toBe(true);
    expect([secilen, ...Object.values<any>(tablo.kulupler).filter((x) => x.durum !== 'dogrulandi' && x.adaylar?.length).map((x) => x.adaylar[0].apiTakimId)]).toContain(degisen[0].apiTakimId);
    await t.m.kimlikCozumle({ ...t.ortak, evet: true, soru: async () => '0', log: () => {} });
    expect(Object.values<any>(t.m.tabloOku(t.klasor).kulupler).filter((x) => x.kaynak === 'elle').length).toBe(1);
  });
});

describe('PowerShell soru görünürlüğü ve başlatıcı', () => {
  it('terminalSoru: stdout terminal değilse (PowerShell boru) soru satır sonuyla ve cevaptan ÖNCE yazılır', async () => {
    const kos = await yukle('kosu');
    const giris = new PassThrough();
    const cikis = new PassThrough();
    const yazilan: string[] = [];
    cikis.on('data', (b) => yazilan.push(String(b)));
    const soru = kos.terminalSoru({ giris, cikis, tty: true });
    const p = soru('Başlasın mı? (E/H): ');
    await new Promise((r) => setTimeout(r, 30));
    expect(yazilan.join('')).toMatch(/Başlasın mı\? \(E\/H\):\n/); // cevap yazılmadan görünür ve satır sonu var
    giris.write('E\n');
    expect(await p).toBe('E');
  });

  it('terminalSoru: etkileşimsiz ortamda hata verir (sessizce onaylamaz)', async () => {
    const kos = await yukle('kosu');
    await expect(kos.terminalSoru({ giris: new PassThrough(), cikis: new PassThrough(), tty: false })('x?')).rejects.toThrow(/Etkileşimsiz/);
  });

  it('baslat.ps1: Node çıktısı boruya (| Out-Host) alınmaz; konsol devralınır ve çıkış kodu okunur', () => {
    const ps = readFileSync(new URL('../../scripts/apifootball/windows/baslat.ps1', import.meta.url), 'utf8');
    const kod = ps.split('\n').filter((s) => !s.trim().startsWith('#')).join('\n');
    expect(kod).not.toMatch(/node\s+\$cli[^\n]*\|\s*Out-Host/);
    expect(kod).toContain('Start-Process -FilePath \'node\'');
    expect(kod).toContain('-NoNewWindow -Wait -PassThru');
    expect(kod).toContain('$p.ExitCode');
  });
});
