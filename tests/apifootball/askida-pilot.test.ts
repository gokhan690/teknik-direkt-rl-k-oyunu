/**
 * Askıya alma, sayfa sınırı, eksik tamamlama, pilot, Pro geçişi ve defter tohumlama. SENTETİK sunucu; gerçek API'ye gidilmez.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gecici, hepsiniOku, TEST_ANAHTAR, yukle } from './araclar';
import { sunucuBaslat, type Sunucu } from './sahteSunucu';

let sunucu: Sunucu;
let klasor: string;
let env: Record<string, string>;
const t0 = Date.UTC(2026, 11, 17, 10, 0, 0);
const uyku = async () => {};
afterEach(async () => { await sunucu?.kapat(); });

/** Doğrulama yapılmış gibi ligler.json yazar (sahte sunucuda Türkiye: 1001 = 1. kademe, 1002 = 2. kademe). Doğrulama dogrula.test.ts'te sınanır. */
function ligHazirla(k: string) {
  const lig = (apiId: number, kademe: number) => ({ anahtar: `TUR-${kademe}`, kod: 'TUR', ulke: 'Turkey', kademe, apiId, durum: 'dogrulandi', eslesen: 18, toplam: 18, kulupler: [] });
  writeFileSync(join(k, 'ligler.json'), JSON.stringify({ surum: 3, ligler: [lig(1001, 1), lig(1002, 2)], avrupaKupalari: { durum: 'bulunamadi', kupalar: [] } }));
}

async function kur(ayar = {}, ekEnv: Record<string, string> = {}) {
  sunucu = await sunucuBaslat(ayar);
  klasor = gecici();
  ligHazirla(klasor);
  env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor, ...ekEnv };
}
const calis = async (extra: Record<string, unknown> = {}) => (await yukle('calistir')).calistir({ env, bekleMs: 0, uyku, simdi: () => t0, ...extra });
const oku = (ad: string) => JSON.parse(readFileSync(join(klasor, ad), 'utf8'));

describe('hesap askıda', () => {
  it('errors.access görülünce hemen durur: yeniden deneme yok, yanıt veri olarak kaydedilmez, deftere sayılır, iş "bekliyor" kalır', async () => {
    await kur({ askidaSonra: 4 });
    const r = await calis();
    expect(r.sebep).toBe('askida');
    expect(sunucu.istekler.length).toBe(4); // 4. istek askı yanıtı; sonrası yok
    expect(oku('kota.json').kullanilan).toBe(4);
    expect(oku('askida.json').askida).toBe(true);
    const son = sunucu.istekler[3] ?? '';
    const { Depo } = await yukle('depo');
    const d = new Depo(klasor);
    const sonUc = son.split('?')[0];
    const sonPar = Object.fromEntries((son.split('?')[1] ?? '').split('&').filter(Boolean).map((x) => x.split('=')).map(([a, b]) => [a, /^\d+$/.test(b ?? '') ? Number(b) : b]));
    expect(d.hamVar(sonUc, sonPar)).toBe(false); // askı yanıtı ham veri olarak yazılmadı
    expect(Object.keys(d.durum().istekler).includes(son)).toBe(false); // iş bekliyor: ne tamam ne erişilemez
  });

  it('ertesi çalıştırmanın ilk işi tek /status olur; hesap açıksa işaret temizlenir ve toplama sürer', async () => {
    await kur({ askidaSonra: 4 });
    await calis();
    sunucu.ayar.askidaSonra = undefined;
    const once = sunucu.istekler.length;
    await calis({ enCok: 3 });
    expect(sunucu.istekler[once]).toBe('status');
    expect(oku('askida.json').askida).toBe(false);
    expect(sunucu.istekler.length).toBeGreaterThan(once + 1);
  });

  it('hesap hâlâ askıdaysa yalnız /status atılır ve tekrar durulur', async () => {
    await kur({ askidaSonra: 4 });
    await calis();
    const once = sunucu.istekler.length;
    const r = await calis();
    expect(r.sebep).toBe('askida');
    expect(sunucu.istekler.length).toBe(once + 1);
    expect(sunucu.istekler[once]).toBe('status');
  });
});

describe('sayfa sınırı ve eksik tamamlama', () => {
  it('"maximum value of 3" ayrıştırılır; >3 sayfalar eksik sayılır, hiç sorulmaz; eksik oyuncular tek tek istenir', async () => {
    await kur({ maxSayfa: 3, sayfaToplam: 4, oyuncuSayi: 80 });
    const pilot = { league: 1001, season: 2024, teams: [10011], ulke: 'Turkey', kademe: 1 };
    await calis({ enCok: 60, sec: { pilot } });
    expect(oku('sayfa-siniri.json').maks).toBe(3);
    const s4 = () => sunucu.istekler.filter((x) => x.startsWith('players?') && x.includes('page=4')).length;
    expect(s4()).toBeLessThanOrEqual(1); // en çok bir deneme: sınır öğrenilirken
    await calis({ enCok: 60, sec: { pilot } });
    expect(s4()).toBeLessThanOrEqual(1); // sınır öğrenildikten sonra yeniden sorulmaz
    const tek = sunucu.istekler.filter((x) => /^players\?id=\d+&season=\d{4}$/.test(x));
    expect(tek).toEqual(['players?id=1001170&season=2024']); // yalnız sayfa 4'te kalan, güncel kadrodaki oyuncu
    const { durumOzeti } = await yukle('calistir');
    const o = durumOzeti({ env, simdi: () => t0 });
    expect(o.sayfaSiniri).toBe(1); // eksik sayfa sayısı (tek takım, tek sezon, sayfa 4)
  });

  it('strateji "lig" yalnız sayfa sınırı yoksa lig geneli sorgu atar', async () => {
    await kur();
    await calis({ enCok: 40, sec: { strateji: 'lig' } });
    expect(sunucu.istekler.some((x) => x.startsWith('players?') && x.includes('league=') && !x.includes('team='))).toBe(true);
  });
});

describe('pilot', () => {
  it('--pilot yalnız verilen takımların işini kuyruğa alır', async () => {
    await kur();
    const takimlar = [10011, 10012];
    await calis({ enCok: 60, sec: { pilot: { league: 1001, season: 2024, teams: takimlar, ulke: 'Turkey', kademe: 1 } } });
    const hedef = sunucu.istekler.filter((x) => /team=/.test(x));
    expect(hedef.length).toBeGreaterThan(0);
    for (const x of hedef) expect(takimlar.some((t) => x.includes(`team=${t}`))).toBe(true);
    expect(sunucu.istekler.some((x) => x.startsWith('players/squads?team=10011'))).toBe(true);
    expect(sunucu.istekler.some((x) => x.includes('team=10013'))).toBe(false);
    expect(sunucu.istekler.some((x) => x.includes('league=2001'))).toBe(false); // başka ülke ligine dokunulmadı
  });
});

describe('Pro geçişi: --yalniz-eksik-sezonlar', () => {
  it('önce /status, sezon yoklaması, yalnız eksik olanı açar; var olan hiçbir şey yeniden sorulmaz; günlük limit /status’tan okunur, pay en az 5', async () => {
    await kur({ planYasakSezon: [2025, 2026] });
    await calis({ enCok: 60 });
    const sonraki = [...sunucu.istekler];
    const durum = oku('kuyruk.json').istekler;
    expect((Object.values(durum) as { s: string; neden?: string }[]).some((v) => v.s === 'erisilemez' && v.neden === 'plan')).toBe(true);
    // Pro'ya geç: yasak kalktı, günlük limit 7500
    sunucu.ayar.planYasakSezon = [];
    sunucu.ayar.limitGun = 7500;
    sunucu.sifirla();
    const once = sunucu.istekler.length;
    await calis({ yalnizEksikSezonlar: true, enCok: 15 });
    expect(sunucu.istekler[once]).toBe('status');
    const yeni = sunucu.istekler.slice(once);
    expect(yeni.some((x) => x.startsWith('teams?') && x.includes('season=2025'))).toBe(true);
    for (const x of yeni.slice(1)) expect(sonraki.includes(x) && !/season=202[56]/.test(x)).toBe(false); // eski, inmiş istek tekrarlanmadı
    const paket = oku('paket.json');
    expect(paket.limitGun).toBe(7500);
    const { Kota } = await yukle('depo');
    expect(Kota).toBeDefined();
  });
});

describe('defter tohumlama', () => {
  it('API_FOOTBALL_USED_TODAY ile başlayan gün, kalan hakka göre durur', async () => {
    await kur({}, { API_FOOTBALL_USED_TODAY: '90' });
    const r = await calis();
    expect(r.sebep).toBe('kota');
    expect(sunucu.istekler.length).toBe(5);
  });

  it('kota.json elle düzenlenebilir: bugünün kullanılan sayısı yazılırsa o kadar eksiltilir', async () => {
    await kur();
    const { utcGun } = await yukle('ortak');
    writeFileSync(join(klasor, 'kota.json'), JSON.stringify({ gun: utcGun(t0), kullanilan: 92 }));
    await calis();
    expect(sunucu.istekler.length).toBe(3);
  });
});

describe('sızıntı', () => {
  it('askı ve pilot akışında anahtar hiçbir dosyada yok', async () => {
    await kur({ askidaSonra: 5 });
    await calis();
    for (const d of hepsiniOku(klasor)) expect(d.icerik.includes(TEST_ANAHTAR)).toBe(false);
  });

  it('probe: hesap askıdaysa ilk askı yanıtında durur (başka sorgu yok) ve defter tohumunu dikkate alır', async () => {
    await kur({ askidaSonra: 2 }, { API_FOOTBALL_USED_TODAY: '40' });
    const { probe } = await yukle('probe');
    const r = await probe({ env, bekleMs: 0, uyku, simdi: () => t0, aranan: '' });
    expect(r.askida).toBe(true);
    expect(sunucu.istekler.length).toBe(2);
    expect(oku('kota.json').kullanilan).toBe(42);
  });
});
