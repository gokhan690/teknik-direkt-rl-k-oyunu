/**
 * Pro paket yolu (SENTETİK yerel sunucu; gerçek API'ye hiçbir istek atılmaz): bağlantı testi (≤20 sorgu), limit doğrulama,
 * güvenlik payı, dakikalık hız sınırlayıcı, dört sezon, kaldığı yerden devam, Pro geçişi ve anahtar sızıntısı.
 * Gerçek Pro hesabıyla sınanmamıştır.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { gecici, hepsiniOku, TEST_ANAHTAR, yukle } from './araclar';
import { sunucuBaslat, type Sunucu, type SunucuAyar } from './sahteSunucu';

let sunucu: Sunucu;
let klasor: string;
let env: Record<string, string>;
let t0: number;
const uykular: number[] = [];
const uyku = async (ms: number) => { uykular.push(ms); };

async function kur(ayar: SunucuAyar = {}) {
  sunucu = await sunucuBaslat({ plan: 'Pro', limitGun: 7500, dakikaLimit: 300, oyuncuSayi: 80, sayfaToplam: 4, ...ayar });
  klasor = gecici();
  ligHazirla(klasor);
  env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor };
}
beforeEach(() => { t0 = Date.UTC(2026, 11, 18, 10); uykular.length = 0; });
afterEach(async () => { await sunucu?.kapat(); });

/** Doğrulama yapılmış gibi ligler.json yazar (sahte sunucuda Türkiye: 1001 = 1. kademe, 1002 = 2. kademe). Doğrulama mantığı dogrula.test.ts'te sınanır. */
function ligHazirla(k: string) {
  const lig = (apiId: number, kademe: number) => ({ anahtar: `TUR-${kademe}`, kod: 'TUR', ulke: 'Turkey', kademe, apiId, durum: 'dogrulandi', eslesen: 18, toplam: 18, kulupler: [] });
  writeFileSync(join(k, 'ligler.json'), JSON.stringify({ surum: 3, ligler: [lig(1001, 1), lig(1002, 2)], avrupaKupalari: { durum: 'bulunamadi', kupalar: [] } }));
}

const json = (ad: string) => JSON.parse(readFileSync(join(klasor, ad), 'utf8'));

describe('bağlantı testi', () => {
  it('Pro: en çok 20 sorgu, dört sezon ve 3. sayfa sonrası açık; limitler /status, başlık ve defterle doğrulanır', async () => {
    await kur();
    const { baglantiTesti, BAGLANTI_SINIRI } = await yukle('baglanti');
    expect(BAGLANTI_SINIRI).toBe(20);
    const r = await baglantiTesti({ env, bekleMs: 0, uyku, simdi: () => t0 });
    expect(sunucu.istekler.length).toBeLessThanOrEqual(20);
    expect(r.kullanilan).toBe(sunucu.istekler.length);
    expect(r.proDogrulandi).toBe(true);
    expect(r.sezon).toEqual({ 2026: 'açık', 2025: 'açık', 2024: 'açık', 2023: 'açık' });
    expect(r.sayfa).toEqual({ 1: 'açık', 3: 'açık', 4: 'açık' });
    // Uçlar: durum, sezon, kayıt sayısı tablosu
    for (const uc of ['/status', '/players/squads', '/injuries', '/transfers', '/coachs']) expect(r.satirlar.some((s: { uc: string }) => s.uc.startsWith(uc))).toBe(true);
    expect(r.satirlar.filter((s: { uc: string }) => s.uc.startsWith('/teams')).map((s: { sezon: number }) => s.sezon)).toEqual([2026, 2025, 2024, 2023]);
    expect(sunucu.istekler.some((x) => /players\?league=\d+&page=4&season=2026/.test(x))).toBe(true);
    expect(r.metin).toContain('Pro erişimi doğrulandı');
    expect(r.metin).toContain('Güvenlik payı %5: günlük en çok 7000 sorgu kullanılır, 500 sorgu payı bırakılır');
    expect(r.metin).toContain('Dakikalık sınır (başlık): 300');
    // Paket bilgisi toplamaya aktarılır (koda sabit değil)
    expect(json('paket.json')).toMatchObject({ plan: 'Pro', limitGun: 7500 });
  });

  it('ücretsiz sunucuda reddedilen sezon ve sayfa raporlanır; Pro doğrulanmış sayılmaz', async () => {
    await kur({ plan: 'Free', limitGun: 100, dakikaLimit: 10, planYasakSezon: [2026, 2025], maxSayfa: 3 });
    const { baglantiTesti } = await yukle('baglanti');
    const r = await baglantiTesti({ env, bekleMs: 0, uyku, simdi: () => t0 });
    expect(sunucu.istekler.length).toBeLessThanOrEqual(20);
    expect(r.proDogrulandi).toBe(false);
    expect(r.sezon[2026]).toBe('kapalı');
    expect(r.sezon[2024]).toBe('açık');
    expect(r.sayfa[4]).toBe('kapalı');
    expect(r.metin).toContain('reddedildi');
    expect(r.metin).toContain('Pro erişimi tam doğrulanamadı');
    expect(r.metin).toContain('ücretsiz paketin sınırları');
  });

  it('hesap askıdaysa ilk askı yanıtında durur, kalan uçlar "sınanmadı" olur ve askı işareti yazılır', async () => {
    await kur({ askidaSonra: 3 });
    const { baglantiTesti } = await yukle('baglanti');
    const r = await baglantiTesti({ env, bekleMs: 0, uyku, simdi: () => t0 });
    expect(sunucu.istekler.length).toBe(3);
    expect(r.askida).toBe(true);
    expect(r.satirlar.some((s: { durum: string }) => s.durum === 'sınanmadı')).toBe(true);
    expect(json('askida.json').askida).toBe(true);
  });

  it('defter ↔ API: API bugün defterden fazla sorgu görüyorsa fark raporlanır ve deftere yansıtılır', async () => {
    await kur({ statusCurrent: 500 });
    const { baglantiTesti } = await yukle('baglanti');
    const r = await baglantiTesti({ env, bekleMs: 0, uyku, simdi: () => t0 });
    expect(r.metin).toContain('defter dışı 499 sorgu');
    expect(json('kota.json').kullanilan).toBeGreaterThanOrEqual(500);
  });
});

describe('Pro toplama', () => {
  it('limit /status\'tan okunur: günlük sınır koda sabit değildir; güvenlik payı yüzdeyle ayarlanır (varsayılan %5, burada %20)', async () => {
    await kur({ plan: 'Pro', limitGun: 100, dakikaLimit: 300 });
    const { calistir } = await yukle('calistir');
    const r = await calistir({ env, uyku, simdi: () => t0, durumOnce: true, payYuzde: '20', otoHiz: true });
    expect(r.sebep).toBe('kota');
    expect(sunucu.istekler.length).toBe(80); // 100 sınır − %20 pay
    expect(json('kota.json').kullanilan).toBe(80);
  });

  it('7500 paket sınırında defter en çok 7000\'de durur (sert sınır; pay 500)', async () => {
    await kur();
    const { kotaSiniri } = await yukle('ortak');
    expect(kotaSiniri(7500, 5)).toEqual({ kullan: 7000, pay: 500 });
    expect(kotaSiniri(100, 5)).toEqual({ kullan: 95, pay: 5 });
  });

  it('dakikalık hız sınırlayıcı başlıktan hesaplanır (300/dk → en az 334 ms sert alt sınır; 10/dk → 7500 ms); --bekle verilmezse otomatik', async () => {
    await kur({ dakikaLimit: 300 });
    const { calistir } = await yukle('calistir');
    let gercekBekle = 0;
    const sahteSimdi = () => t0 + gercekBekle;
    await calistir({ env, bekleMs: 7000, otoHiz: true, uyku: async (ms: number) => { uykular.push(ms); gercekBekle += ms; }, simdi: sahteSimdi, durumOnce: true, enCok: 6 });
    // İlk istek bekletmez; sonrakiler ~250 ms (7000 değil).
    const beklemeler = uykular.filter((x) => x > 0);
    expect(beklemeler.length).toBeGreaterThan(0);
    expect(Math.max(...beklemeler)).toBeLessThanOrEqual(334);
    await sunucu.kapat();
    uykular.length = 0;
    await kur({ plan: 'Free', limitGun: 100, dakikaLimit: 10 });
    await calistir({ env, bekleMs: 7000, otoHiz: true, uyku: async (ms: number) => { uykular.push(ms); gercekBekle += ms; }, simdi: sahteSimdi, enCok: 4 });
    expect(Math.max(...uykular.filter((x) => x > 0))).toBe(7500);
  });

  it('API_FOOTBALL_DAKIKA_LIMIT ayarı, başlık yoksa hız sınırını belirler', async () => {
    const { bekleHesapla, dakikaLimitAyari } = await yukle('ortak');
    expect(dakikaLimitAyari({ API_FOOTBALL_DAKIKA_LIMIT: '300' })).toBe(300);
    expect(bekleHesapla(300)).toBe(334);
    expect(bekleHesapla(undefined)).toBeNull();
  });

  it('Pro: 2026, 2025, 2024 ve 2023 sezonları sorgulanır; ilerleme yüzdesi ve kalan hak durumda görünür', async () => {
    await kur();
    const { calistir, durumOzeti, durumMetni } = await yukle('calistir');
    await calistir({ env, bekleMs: 0, uyku, simdi: () => t0, durumOnce: true, enCok: 70 });
    for (const y of [2026, 2025, 2024, 2023]) expect(sunucu.istekler.some((x) => new RegExp(`^teams\\?league=1001&season=${y}$`).test(x))).toBe(true);
    // Strateji yoklaması: karar verilmeden önce ilk ligin lig+sezon 1. sayfası bir kez ölçülür
    expect(sunucu.istekler.filter((x) => /^players\?league=1001&page=1&season=2025$/.test(x)).length).toBe(1);
    const o = durumOzeti({ env, simdi: () => t0 });
    expect(o.yuzde).toBeGreaterThan(0);
    expect(o.yuzde).toBeLessThan(100);
    expect(o.plan).toBe('Pro');
    const m = durumMetni(o);
    expect(m).toContain('İLERLEME: %');
    expect(m).toContain('bugün kalan hak');
    expect(m).toContain('tahmini gün');
  });

  it('kesintiden sonra kaldığı yerden devam eder: aynı istek ikinci kez atılmaz', async () => {
    await kur();
    const { calistir } = await yukle('calistir');
    await calistir({ env, bekleMs: 0, uyku, simdi: () => t0, durumOnce: true, enCok: 25 });
    const ilk = sunucu.istekler.length;
    await calistir({ env, bekleMs: 0, uyku, simdi: () => t0 + 1000, durumOnce: true, enCok: 25 });
    const tum = sunucu.istekler.filter((x) => x !== 'status');
    expect(new Set(tum).size).toBe(tum.length);
    expect(sunucu.istekler.length).toBeGreaterThan(ilk);
  });

  it('ücretsizden Pro\'ya geçiş: plan reddi alan sezon ve sayfalar yeniden yoklanıp yalnız eksikler indirilir', async () => {
    await kur({ plan: 'Free', limitGun: 100, dakikaLimit: 10, planYasakSezon: [2026, 2025], maxSayfa: 3 });
    const { calistir } = await yukle('calistir');
    await calistir({ env, bekleMs: 0, uyku, simdi: () => t0, enCok: 40 });
    expect(Object.values(json('kuyruk.json').istekler as Record<string, { neden?: string }>).some((v) => v.neden === 'plan')).toBe(true);
    // Hesap Pro oldu
    sunucu.ayar.plan = 'Pro';
    sunucu.ayar.limitGun = 7500;
    sunucu.ayar.dakikaLimit = 300;
    delete sunucu.ayar.planYasakSezon;
    delete sunucu.ayar.maxSayfa;
    sunucu.ayar.sayfaToplam = 4;
    sunucu.ayar.oyuncuSayi = 80;
    sunucu.sifirla();
    const onceki = sunucu.istekler.length;
    await calistir({ env, bekleMs: 0, uyku, simdi: () => t0 + 86400000, durumOnce: true, enCok: 40 });
    const yeni = sunucu.istekler.slice(onceki);
    expect(yeni[0]).toBe('status');
    expect(json('paket.json').plan).toBe('Pro');
    // 2026 sezonu artık indirilir; daha önce inmiş ham dosyalar yeniden sorulmaz.
    expect(yeni.some((x) => /^teams\?league=1001&season=2026$/.test(x))).toBe(true);
    const eskiler = new Set(sunucu.istekler.slice(0, onceki));
    for (const x of yeni.filter((q) => q !== 'status')) if (eskiler.has(x)) expect(x).toMatch(/season=2026|season=2025|page=/);
  });
});

describe('anahtar sızıntısı', () => {
  it('bağlantı testi, toplama ve durum çıktılarında; ilerleme, kuyruk, kota, hata, rapor ve ham dosyalarda anahtar bulunmaz', async () => {
    await kur();
    const logsatirlari: string[] = [];
    const { baglantiTesti } = await yukle('baglanti');
    const { calistir, durumOzeti, durumMetni } = await yukle('calistir');
    const bt = await baglantiTesti({ env, bekleMs: 0, uyku, simdi: () => t0, log: (s: string) => logsatirlari.push(s) });
    await calistir({ env, bekleMs: 0, uyku, simdi: () => t0, durumOnce: true, enCok: 40, ilerlemeAralik: 10, log: (s: string) => logsatirlari.push(s) });
    logsatirlari.push(bt.metin, durumMetni(durumOzeti({ env, simdi: () => t0 })));
    for (const s of logsatirlari) expect(s).not.toContain(TEST_ANAHTAR);
    for (const d of hepsiniOku(klasor)) expect(d.icerik, d.yol).not.toContain(TEST_ANAHTAR);
    // Hesap e-postası saklanmaz
    for (const d of hepsiniOku(klasor)) expect(d.icerik, d.yol).not.toContain('ornek.invalid');
    // Anahtar yalnız istek başlığında gitti, URL'de değil
    expect(sunucu.basliklar.every((b) => b['x-apisports-key'] === TEST_ANAHTAR)).toBe(true);
    expect(sunucu.istekler.every((x) => !x.includes(TEST_ANAHTAR))).toBe(true);
  });

  it('CLI süreci: test ve durum çıktısı (stdout/stderr) anahtar içermez; anahtar komut satırında yoktur', async () => {
    await kur({ dakikaLimit: 6000 });
    // Eşzamansız çalıştırılır: spawnSync olay döngüsünü kilitler ve süreç içi sahte sunucu yanıt veremezdi.
    const { execFile } = await import('node:child_process');
    const cli = new URL('../../scripts/apifootball/cli.mjs', import.meta.url).pathname;
    const calis = (...args: string[]) => new Promise<{ kod: number; stdout: string; stderr: string }>((coz) => {
      execFile(process.execPath, [cli, ...args], { env: { ...process.env, ...env }, encoding: 'utf8', timeout: 60_000 }, (hata, stdout, stderr) => coz({ kod: hata ? Number((hata as { code?: number }).code ?? 1) : 0, stdout, stderr }));
    });
    const a = await calis('test');
    expect(a.kod).toBe(0);
    expect(a.stdout).toContain('Pro erişimi doğrulandı');
    const b = await calis('status');
    expect(b.kod).toBe(0);
    for (const x of [a.stdout, a.stderr, b.stdout, b.stderr]) expect(x).not.toContain(TEST_ANAHTAR);
    expect(sunucu.istekler.length).toBeLessThanOrEqual(20);
  }, 90_000);
});
