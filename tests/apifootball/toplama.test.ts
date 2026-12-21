/**
 * API-Football veri toplama: kota, süreklilik, sayfalama, hata işleme, güvenlik. Gerçek API'ye gitmez; yalnız yerel sentetik sunucu.
 * Burada geçen hiçbir şey "gerçek veride çalışıyor" anlamına gelmez.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gecici, hepsiniOku, TEST_ANAHTAR, TEST_EPOSTA, yukle } from './araclar';
import { sunucuBaslat, type Sunucu } from './sahteSunucu';

let sunucu: Sunucu;
let klasor: string;
let env: Record<string, string>;
let t0 = Date.UTC(2026, 11, 17, 10, 0, 0);
const uykular: number[] = [];
const uyku = async (ms: number) => { uykular.push(ms); };

async function kur(ayar = {}) {
  sunucu = await sunucuBaslat(ayar);
  klasor = gecici();
  ligHazirla(klasor);
  env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor };
  uykular.length = 0;
}

/** Doğrulama yapılmış gibi ligler.json yazar (sahte sunucuda Türkiye: 1001 = 1. kademe, 1002 = 2. kademe). Doğrulama dogrula.test.ts'te sınanır. */
function ligHazirla(k: string) {
  const lig = (apiId: number, kademe: number) => ({ anahtar: `TUR-${kademe}`, kod: 'TUR', ulke: 'Turkey', kademe, apiId, durum: 'dogrulandi', eslesen: 18, toplam: 18, kulupler: [] });
  writeFileSync(join(k, 'ligler.json'), JSON.stringify({ surum: 3, ligler: [lig(1001, 1), lig(1002, 2)], avrupaKupalari: { durum: 'bulunamadi', kupalar: [] } }));
}

beforeEach(() => { t0 = Date.UTC(2026, 11, 17, 10, 0, 0); });
afterEach(async () => { await sunucu?.kapat(); });

const calis = async (extra: Record<string, unknown> = {}) => {
  const m = await yukle('calistir');
  return m.calistir({ env, bekleMs: 0, uyku, simdi: () => t0, ...extra });
};
const kota = () => JSON.parse(readFileSync(join(klasor, 'kota.json'), 'utf8')) as { gun: string; kullanilan: number };

describe('kota', () => {
  it('Kota sınıfı gün değişince sıfırlanır', async () => {
    const { Kota } = await yukle('depo');
    const k = gecici();
    let s = Date.UTC(2026, 11, 17, 23, 59, 0);
    const a = new Kota(k, () => s);
    a.say({ apiKalan: 40 });
    expect(a.d.kullanilan).toBe(1);
    s += 2 * 60 * 1000;
    const b = new Kota(k, () => s);
    expect(b.d.kullanilan).toBe(0);
    expect(b.d.apiKalan).toBeNull();
    expect(b.d.gun).toBe('2026-12-18');
  });
});

describe('sayfalama, hata ve erişilemez işleme', () => {
  it('paging.total kadar sayfa istenir; başarısız sayfa 3 denemeden sonra bekleyen olur ve atlanır', async () => {
    await kur({ http500: ['players?page=2&season=2025&team=10011'] });
    await calis({ enCok: 120, bekleMs: 0 });
    const p = sunucu.istekler.filter((x) => x.startsWith('players?') && x.includes('team=10011') && x.includes('season=2025'));
    expect(p).toContain('players?page=1&season=2025&team=10011');
    expect(p.filter((x) => x.includes('page=2')).length).toBe(3);
    const kuyruk = JSON.parse(readFileSync(join(klasor, 'kuyruk.json'), 'utf8'));
    expect(kuyruk.istekler['players?page=2&season=2025&team=10011'].s).toBe('bekleyen');
    const hatalar = readFileSync(join(klasor, 'hatalar.jsonl'), 'utf8').trim().split('\n').map((x) => JSON.parse(x));
    expect(hatalar.filter((h) => h.istek === 'players?page=2&season=2025&team=10011').length).toBe(3);
    // Eksik sayfa durum çıktısında görünür.
    const { durumOzeti } = await yukle('calistir');
    expect(durumOzeti({ env, simdi: () => t0 }).bekleyen).toBeGreaterThanOrEqual(1);
  });

  it('hata yanıtları da kotadan düşer', async () => {
    await kur({ http500: ['teams/statistics'] });
    await calis({ enCok: 60 });
    const hata = sunucu.istekler.filter((x) => x.startsWith('teams/statistics')).length;
    expect(hata).toBeGreaterThan(0);
    expect(kota().kullanilan).toBe(sunucu.istekler.length);
  });

  it('plan reddi kalıcı "erişilemez" olur, aynı sezon başka lig için de yeniden sorgulanmaz', async () => {
    await kur({ planYasakSezon: [2025] });
    await calis({ enCok: 80 });
    const k = JSON.parse(readFileSync(join(klasor, 'kuyruk.json'), 'utf8'));
    const yasak = Object.entries(k.istekler).filter(([, v]) => (v as { s: string }).s === 'erisilemez');
    expect(yasak.length).toBe(1); // yalnız ilk lig 2025'i denedi, kalanlar atladı
    expect((yasak[0]![1] as { ileti: string }).ileti).toContain('Free plans');
    const teams2025 = sunucu.istekler.filter((x) => x.startsWith('teams?') && x.includes('season=2025'));
    expect(teams2025.length).toBe(1);
    // Üç erişilebilir sezon: 2024, 2023, 2022.
    expect(sunucu.istekler.some((x) => x.startsWith('teams?') && x.includes('season=2022'))).toBe(true);
    // Yeniden çalıştırma erişilemez isteği tekrar atmaz.
    await calis({ enCok: 10 });
    expect(sunucu.istekler.filter((x) => x.startsWith('teams?') && x.includes('season=2025')).length).toBe(1);
  });

  it('--refresh-older-than yoksa var olan ham dosya sorgulanmaz; verilirse yenilenir', async () => {
    await kur();
    await calis({ enCok: 3 });
    expect(sunucu.istekler.length).toBe(3);
    t0 += 2 * 24 * 3600 * 1000;
    await calis({ enCok: 3, taze: 1 });
    // 1 günden eski ham dosyalar bayat sayılır; ilk üç yeniden sorgulanır.
    expect(sunucu.istekler.slice(3, 6)).toEqual(sunucu.istekler.slice(0, 3));
  });
});

describe('ücretsiz paket kısıtları (gerçek API bulgularına göre)', () => {
  it('plan iletisindeki sezon aralığı ayrıştırılır; sezon listesi ona göre kurulur (koda sabit değil)', async () => {
    await kur({ planYasakSezon: [2025] });
    await calis({ enCok: 40 });
    const ar = JSON.parse(readFileSync(join(klasor, 'sezon-araligi.json'), 'utf8'));
    expect(ar).toMatchObject({ ilk: 2022, son: 2024 });
    const sezonlar = new Set(sunucu.istekler.filter((x) => x.startsWith('teams?league=1001')).map((x) => x.match(/season=(\d+)/)![1]));
    expect([...sezonlar].sort()).toEqual(['2022', '2023', '2024', '2025']);
    const { sezonAdaylari } = await yukle('planlayici');
    expect(sezonAdaylari(2026, 6, { ilk: 2022, son: 2024 })).toEqual([2024, 2023, 2022]);
    expect(sezonAdaylari(2026, 6, { ilk: 2021, son: 2025 })).toEqual([2025, 2024, 2023, 2022, 2021]);
  });

  it('oyuncu sayfa 2+ plan nedeniyle reddedilirse "sayfa sınırı" olarak işaretlenir, başka sayfa denenmez ve durumda sayılır', async () => {
    await kur({ hataIletisi: { alt: 'page=2', ileti: { plan: 'Free plans are limited to page 1, upgrade your plan.' } } });
    await calis({ enCok: 70 });
    const sayfa2 = sunucu.istekler.filter((x) => x.startsWith('players?') && x.includes('page=2'));
    expect(sayfa2.length).toBe(1);
    const { durumOzeti } = await yukle('calistir');
    expect(durumOzeti({ env, simdi: () => t0 }).sayfaSiniri).toBe(1);
  });

  it('/status çağrısı da deftere sayılır; başlıktaki kalan hakka güvenilmez, defter esastır', async () => {
    await kur();
    const { probe } = await yukle('probe');
    await probe({ env, bekleMs: 0, uyku, simdi: () => t0, aranan: '' });
    expect(kota().kullanilan).toBe(sunucu.istekler.length);
    expect(sunucu.istekler[0]).toBe('status');
  });
});

describe('probe', () => {
  it('en çok 10 sorgu atar ve rapor yazar; erişilemeyen sezonun iletisi birebir kaydedilir', async () => {
    await kur({ planYasakSezon: [2026] });
    const { probe } = await yukle('probe');
    const r = await probe({ env, bekleMs: 0, uyku, simdi: () => t0, aranan: 'Takim 10' });
    expect(r.kullanilan).toBeLessThanOrEqual(10);
    expect(sunucu.istekler.length).toBeLessThanOrEqual(10);
    expect(r.sezon[2026]).toBe('erisilemez');
    expect(r.sezon[2025]).toBe('tamam');
    const md = readFileSync(join(klasor, 'probe-rapor.md'), 'utf8');
    expect(md).toContain('Free plans do not have access to this season, try from 2022 to 2024.');
    expect(md).toContain('player.birth.date');
    expect(md).toContain('Dolu');
    // Yeniden çalıştırma ham dosyaları yeniden sorgulamaz.
    const onceki = sunucu.istekler.length;
    await probe({ env, bekleMs: 0, uyku, simdi: () => t0 + 100, aranan: '' });
    expect(sunucu.istekler.length).toBe(onceki);
  });

  it('doluluk: dolu/boş/null oranlarını alan alan verir', async () => {
    const { doluluk } = await yukle('probe');
    const t = doluluk([{ a: 1, b: null, c: [] }, { a: 2, b: 'x', c: [1] }, { a: 0, b: '', c: [] }]);
    expect(t.get('a')).toMatchObject({ dolu: 3, toplam: 3 });
    expect(t.get('b')).toMatchObject({ dolu: 1, nul: 1, bos: 1 });
    expect(t.get('c')).toMatchObject({ bos: 2 });
    expect(t.get('c[]')).toMatchObject({ dolu: 1 });
  });
});

describe('güvenlik', () => {
  it('anahtar yokken anlaşılır hata ile durur', async () => {
    const m = await yukle('calistir');
    await expect(m.calistir({ env: { API_FOOTBALL_DIR: gecici() } })).rejects.toThrow(/API_FOOTBALL_KEY/);
    const p = await yukle('probe');
    await expect(p.probe({ env: { API_FOOTBALL_DIR: gecici() } })).rejects.toThrow(/API_FOOTBALL_KEY/);
  });

  it('anahtar başlıkta gider; URL, dosya, günlük, durum ve ham veride hiçbir yerde bulunmaz; hesap e-postası saklanmaz', async () => {
    await kur({ http500: ['teams/statistics'], planYasakSezon: [2023] });
    await calis({ enCok: 70 });
    const { probe } = await yukle('probe');
    await probe({ env, bekleMs: 0, uyku, simdi: () => t0, aranan: '' });
    expect(sunucu.basliklar.every((h) => h['x-apisports-key'] === TEST_ANAHTAR)).toBe(true);
    expect(sunucu.istekler.every((u) => !u.includes(TEST_ANAHTAR))).toBe(true);
    const dosyalar = hepsiniOku(klasor);
    expect(dosyalar.length).toBeGreaterThan(20);
    for (const d of dosyalar) {
      expect(d.icerik, d.yol).not.toContain(TEST_ANAHTAR);
      expect(d.icerik, d.yol).not.toContain(TEST_EPOSTA);
      expect(d.icerik.toLowerCase(), d.yol).not.toContain('x-apisports-key');
    }
  });

  it('ağ hatasında anahtar iletiye sızmaz ve art arda hatadan sonra durur', async () => {
    await kur();
    await sunucu.kapat();
    const r = await calis();
    expect(r.sebep).toBe('ag');
    for (const d of hepsiniOku(klasor)) expect(d.icerik).not.toContain(TEST_ANAHTAR);
    expect(existsSync(join(klasor, 'kota.json')) ? kota().kullanilan : 0).toBe(0); // sunucuya ulaşılamadı: kotadan düşmez
  });

  it('taban adres varsayılanı gerçek API adresidir', async () => {
    const { tabanAdres } = await yukle('ortak');
    expect(tabanAdres({})).toBe('https://v3.football.api-sports.io/');
  });
});
