/**
 * Sert sınırlar ve otomatik durma (SENTETİK dünya sunucusu; gerçek API'ye hiçbir sorgu atılmaz):
 * günde en çok 7000, dakikada en çok 180 sorgu, SIRALI (paralel yok); askı, anahtar reddi, hız sınırı tekrarı, kota, 5 ağ hatası ve
 * beklenmedik hata gövdesinde durur (kör yeniden deneme yok); inmiş ham dosya ikinci kez istenmez ve silinmez.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gecici, hepsiniOku, TEST_ANAHTAR, yukle } from './araclar';
import { dunyaSunucuBaslat, paketDok, type DunyaAyar, type DunyaSunucu } from './dunyaSunucu';
import { atomikYazTest } from './yardimci';

let sunucu: DunyaSunucu;
let klasor: string;
let env: Record<string, string>;
let saat = Date.UTC(2026, 11, 18, 10);
const uykular: number[] = [];
const uyku = async (ms: number) => { uykular.push(ms); saat += ms; };
afterEach(async () => { await sunucu?.kapat(); });

async function kur(ayar: DunyaAyar = {}, ekEnv: Record<string, string> = {}) {
  sunucu = await dunyaSunucuBaslat(ayar);
  klasor = gecici();
  saat = Date.UTC(2026, 11, 18, 10);
  uykular.length = 0;
  env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor, ...ekEnv };
  atomikYazTest(join(klasor, 'oyun-paketi.json'), paketDok(sunucu.dunya));
}
/** Türkiye 1. kademe doğrulanmış olarak hazırlar (toplama yalnız doğrulanmış ligleri indirir). */
const hazirla = async (kapsam = 'tur1') => { await (await yukle('dogrula')).dogrula({ env, kapsam, uyku, simdi: () => saat }); };
const calis = async (extra: Record<string, unknown> = {}) => (await yukle('calistir')).calistir({ env, uyku, simdi: () => saat, otoHiz: true, ...extra });
const json = (ad: string) => JSON.parse(readFileSync(join(klasor, ad), 'utf8'));
const hamSayisi = () => (existsSync(join(klasor, 'ham')) ? readdirSync(join(klasor, 'ham'), { recursive: true }).filter((f) => String(f).endsWith('.json')).length : 0);

describe('sert sınırlar (kodda sabit)', () => {
  it('sabitler: günde 7000, dakikada 180, en az 334 ms aralık', async () => {
    const o = await yukle('ortak');
    expect(o.SERT_GUNLUK).toBe(7000);
    expect(o.SERT_DAKIKA).toBe(180);
    expect(o.MIN_ARALIK_MS).toBe(334);
  });

  it('günlük sınır paketin sınırından pay düşülerek hesaplanır ve ASLA 7000\'i aşmaz; pay yüzdesiyle yukarı çıkarılamaz', async () => {
    const { kotaSiniri, payYuzdeOku } = await yukle('ortak');
    expect(kotaSiniri(7500, 5).kullan).toBe(7000);
    expect(kotaSiniri(7500, 0).kullan).toBe(7000); // pay 0 da olsa sert sınır
    expect(kotaSiniri(75000, 5).kullan).toBe(7000);
    expect(kotaSiniri(3000, 5)).toEqual({ kullan: 2850, pay: 150 });
    expect(kotaSiniri(100, 5)).toEqual({ kullan: 95, pay: 5 });
    expect(kotaSiniri(7500, 5).pay).toBeGreaterThanOrEqual(375);
    expect(payYuzdeOku({ API_FOOTBALL_PAY_YUZDE: '-5' })).toBe(5);
    expect(payYuzdeOku({ API_FOOTBALL_PAY_YUZDE: '99' })).toBe(5);
  });

  it('bekleme dakikalık sınır büyük olsa da 334 ms\'nin altına inemez', async () => {
    const { bekleHesapla } = await yukle('ortak');
    expect(bekleHesapla(300)).toBe(334);
    expect(bekleHesapla(100000)).toBe(334);
    expect(bekleHesapla(10)).toBe(7500);
    expect(bekleHesapla(300, { enAzMs: 1 })).toBe(334);
  });

  it('hız sınırlayıcı: iki başlangıç arası ≥334 ms ve kayan 60 sn penceresinde en çok 180 başlangıç (181. sorgu 60 sn dolmadan başlayamaz)', async () => {
    const { HizSinirlayici } = await yukle('islem');
    let t = 0;
    const h = new HizSinirlayici({ uyku: async (ms: number) => { t += ms; }, simdi: () => t });
    const baslar: number[] = [];
    for (let i = 0; i < 400; i++) baslar.push(await h.sirala());
    for (let i = 1; i < baslar.length; i++) expect(baslar[i]! - baslar[i - 1]!).toBeGreaterThanOrEqual(334);
    for (let i = 0; i + 180 < baslar.length; i++) expect(baslar[i + 180]! - baslar[i]!).toBeGreaterThanOrEqual(60000);
    // Pencere kuralı aralıktan bağımsız da çalışır: 10'luk pencere (yalnız sıkılaştırılabilir) 11. başlangıcı 60 sn'ye kadar bekletir.
    let t2 = 0;
    const k = new HizSinirlayici({ adet: 10, uyku: async (ms: number) => { t2 += ms; }, simdi: () => t2 });
    const b2: number[] = [];
    for (let i = 0; i < 35; i++) b2.push(await k.sirala());
    for (let i = 0; i + 10 < b2.length; i++) expect(b2[i + 10]! - b2[i]!).toBeGreaterThanOrEqual(60000);
    // Gevşetme denemesi etkisizdir.
    const g = new HizSinirlayici({ aralikMs: 1, adet: 100000, pencereMs: 1 });
    expect(g.aralikMs).toBe(334);
    expect(g.adet).toBe(180);
    expect(g.pencereMs).toBe(60000);
  });

  it('paralel sorgu yok: yürütücü aynı anda ikinci sorguya izin vermez', async () => {
    const { Yurutucu } = await yukle('islem');
    const { Depo, Kota } = await yukle('depo');
    const d = gecici();
    let yolda = 0;
    let maks = 0;
    const istemci = { istek: async () => { yolda += 1; maks = Math.max(maks, yolda); await new Promise((r) => setTimeout(r, 15)); yolda -= 1; return { ag: false, http: 200, baslik: {}, govde: { errors: [], response: [], paging: { total: 1 } } }; } };
    const y = new Yurutucu({ depo: new Depo(d), kota: new Kota(d), istemci, uyku: async () => {}, bekleMs: 0 });
    const a = y.calistir({ endpoint: 'teams', params: { league: 1, season: 2025 } });
    await expect(y.calistir({ endpoint: 'teams', params: { league: 2, season: 2025 } })).rejects.toThrow(/Paralel/);
    await a;
    await y.calistir({ endpoint: 'teams', params: { league: 3, season: 2025 } });
    expect(maks).toBe(1);
  });
});

describe('toplama döngüsü sınırları', () => {
  it('gerçek toplama: sunucuda aynı anda en çok 1 sorgu; başlangıçlar arası ≥334 ms; her 180\'lik pencere ≥60 sn; 400 sorgu', async () => {
    await kur();
    await hazirla('tum');
    const baslar: number[] = [];
    const fetchImpl = (u: URL | string, o: RequestInit) => { baslar.push(saat); return fetch(u, o); };
    await calis({ enCok: 400, fetchImpl });
    expect(baslar.length).toBe(400);
    expect(sunucu.eszamanliMaks()).toBe(1);
    for (let i = 1; i < baslar.length; i++) expect(baslar[i]! - baslar[i - 1]!).toBeGreaterThanOrEqual(334);
    for (let i = 0; i + 180 < baslar.length; i++) expect(baslar[i + 180]! - baslar[i]!).toBeGreaterThanOrEqual(60000);
  }, 120_000);

  it('günlük sınır: paket 7500 → bugün en çok 7000; defter 6995\'ten başlayınca 5 sorgudan sonra durur', async () => {
    await kur({}, {});
    await hazirla();
    const once = sunucu.istekler.length;
    const g = await yukle('ortak');
    const { Kota } = await yukle('depo');
    const k = new Kota(klasor, () => saat);
    k.d.kullanilan = 6995;
    k._yaz();
    expect(g.kotaSiniri(json('paket.json').limitGun).kullan).toBe(7000);
    const r = await calis({ enCok: 100 });
    expect(r.sebep).toBe('kota');
    expect(sunucu.istekler.length - once).toBe(5);
    expect(json('kota.json').kullanilan).toBe(7000);
    // ertesi gün aynı yerden sürer, aynı isteği ikinci kez atmaz
    saat += 24 * 3600 * 1000;
    sunucu.sifirla();
    const r2 = await calis({ enCok: 10 });
    expect(r2.sebep).toBe('en-cok');
    const tum = sunucu.istekler.filter((x) => x !== 'status');
    expect(new Set(tum).size).toBe(tum.length);
  });

  it('API_FOOTBALL_USED_TODAY yalnız artırır (başka oturum harcamışsa)', async () => {
    await kur({}, { API_FOOTBALL_USED_TODAY: '6998' });
    await hazirla();
    const r = await calis({ enCok: 100, durumOnce: true });
    expect(r.sebep).toBe('kota');
    expect(json('kota.json').kullanilan).toBeLessThanOrEqual(7000);
  });
});

describe('otomatik durma', () => {
  it('hesap askıda: durur, yeniden deneme yok, ertesi çalıştırmanın ilk işi tek /status', async () => {
    await kur();
    await hazirla();
    const once = sunucu.istekler.length;
    sunucu.ayar.askidaSonra = once + 4;
    const r = await calis({ enCok: 50 });
    expect(r.sebep).toBe('askida');
    expect(sunucu.istekler.length - once).toBe(4);
    expect(json('askida.json').askida).toBe(true);
    const onceki = sunucu.istekler.length;
    const r2 = await calis({ enCok: 50 });
    expect(r2.sebep).toBe('askida');
    expect(sunucu.istekler.length).toBe(onceki + 1);
    expect(sunucu.istekler[onceki]).toBe('status');
  });

  it('anahtar reddi: durur', async () => {
    await kur();
    await hazirla();
    sunucu.ayar.hataGovdesi = { alt: 'teams?', errors: { token: 'Error/Missing application key.' } };
    const r = await calis({ enCok: 50 });
    expect(r.sebep).toBe('anahtar');
  });

  it('hız sınırı (429) tekrarı: 3 art arda 429\'dan sonra durur; her seferinde dakikalık bekleme yapılır', async () => {
    await kur();
    await hazirla();
    sunucu.ayar.http429 = ['players/squads'];
    uykular.length = 0;
    const r = await calis({ enCok: 50 });
    expect(r.sebep).toBe('hiz');
    expect(uykular.filter((x) => x === 62000).length).toBeGreaterThanOrEqual(2);
    expect(sunucu.istekler.filter((x) => x.startsWith('players/squads')).length).toBe(3);
  });

  it('günlük kota yanıtı (errors.requests): gün biter, defter doldurulur', async () => {
    await kur();
    await hazirla();
    sunucu.ayar.hataGovdesi = { alt: 'players/squads', errors: { requests: 'You have reached the request limit for the day, Go to https://dashboard.api-football.com/ to upgrade your plan.' } };
    const r = await calis({ enCok: 50 });
    expect(r.sebep).toBe('kota');
    expect(json('kota.json').kullanilan).toBeGreaterThanOrEqual(7500);
  });

  it('5 art arda ağ hatası: durur, kotadan düşmez, ilerleme saklanır', async () => {
    await kur();
    await hazirla();
    const kullanilan = json('kota.json').kullanilan;
    const ham = hamSayisi();
    sunucu.ayar.baglantiKopar = true;
    const once = sunucu.istekler.length;
    const r = await calis({ enCok: 50 });
    expect(r.sebep).toBe('ag');
    expect(sunucu.istekler.length - once).toBe(5);
    expect(json('kota.json').kullanilan).toBe(kullanilan);
    expect(hamSayisi()).toBe(ham);
    for (const d of hepsiniOku(klasor)) expect(d.icerik, d.yol).not.toContain(TEST_ANAHTAR);
  });

  it('beklenmedik hata gövdesi: ilk görüldüğünde durur, o istek park edilir (yeniden denenmez), sonraki çalıştırma diğer işleri sürdürür; anahtar iletiye sızmaz', async () => {
    await kur();
    await hazirla();
    sunucu.ayar.hataGovdesi = { alt: 'players/squads?team=', errors: { garip: `Something odd happened with ${TEST_ANAHTAR}` } };
    const once = sunucu.istekler.length;
    const r = await calis({ enCok: 80 });
    expect(r.sebep).toBe('beklenmedik');
    const garip = sunucu.istekler.slice(once).filter((x) => x.startsWith('players/squads'));
    expect(garip.length).toBe(1); // kör yeniden deneme yok
    const k = json('kuyruk.json').istekler[garip[0]!];
    expect(k).toMatchObject({ s: 'bekleyen', neden: 'beklenmedik-hata' });
    const { durmaMesaji } = await yukle('kosu');
    expect(durmaMesaji(r)).toContain('beklenmedik');
    expect(durmaMesaji(r)).not.toContain(TEST_ANAHTAR);
    for (const d of hepsiniOku(klasor)) expect(d.icerik, d.yol).not.toContain(TEST_ANAHTAR);
    // aynı istek ikinci kez atılmaz; çalışma kaldığı yerden (diğer takım kadroları) sürer
    sunucu.ayar.hataGovdesi = undefined;
    const r2 = await calis({ enCok: 30 });
    expect(r2.sebep).toBe('en-cok');
    expect(sunucu.istekler.filter((x) => x === garip[0]).length).toBe(1);
  });
});

describe('inmiş veri korunur', () => {
  it('yeniden çalıştırma hiçbir ham dosyayı ikinci kez istemez ve silmez', async () => {
    await kur();
    await hazirla();
    await calis({ enCok: 60 });
    const sayi = hamSayisi();
    const ilk = [...sunucu.istekler];
    await calis({ enCok: 60 });
    expect(hamSayisi()).toBeGreaterThanOrEqual(sayi);
    const tum = sunucu.istekler.filter((x) => x !== 'status');
    expect(new Set(tum).size).toBe(tum.length);
    expect(sunucu.istekler.slice(0, ilk.length)).toEqual(ilk);
  });
});
