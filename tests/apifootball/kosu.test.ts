/**
 * İş akışları ve kapılar (menü 2-5): doğrulama → pilot → kesinti/devam → kota durması → ertesi gün devam → kapılı tam indirme.
 * SENTETİK dünya sunucusu; gerçek API'ye hiçbir sorgu atılmaz. Burada geçen hiçbir şey "gerçek veride çalışıyor" anlamına gelmez.
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import { gecici, hepsiniOku, TEST_ANAHTAR, yukle } from './araclar';
import { dunyaSunucuBaslat, paketDok, type DunyaSunucu } from './dunyaSunucu';
import { atomikYazTest } from './yardimci';

let sunucu: DunyaSunucu;
let klasor: string;
let env: Record<string, string>;
let saat = Date.UTC(2026, 11, 18, 10);
const uyku = async (ms: number) => { saat += ms; };
const satirlar: string[] = [];
const log = (s: string) => { satirlar.push(s); };
afterEach(async () => { await sunucu?.kapat(); });

async function kur() {
  sunucu = await dunyaSunucuBaslat();
  klasor = gecici();
  saat = Date.UTC(2026, 11, 18, 10);
  satirlar.length = 0;
  env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor };
  atomikYazTest(join(klasor, 'oyun-paketi.json'), paketDok(sunucu.dunya));
}
const ek = () => ({ env, uyku, simdi: () => saat, log });
const cevap = (...c: string[]) => async () => c.shift() ?? 'H';
const json = (ad: string) => JSON.parse(readFileSync(join(klasor, ad), 'utf8'));
const raporYaz = (hesaplanan = 100) => {
  mkdirSync(join(klasor, 'rapor'), { recursive: true });
  writeFileSync(join(klasor, 'rapor', 'pilot.html'), '<html>sentetik pilot raporu</html>');
  // Pilot hedef özeti (pilotRaporu yazar): hedef = reytingi hesaplanan ve oyun verisi olan en az 100 oyuncu; eşleşen sayısı hedef değildir.
  writeFileSync(join(klasor, 'rapor', 'pilot-ozet.json'), JSON.stringify({ surum: 1, eslesen: 118, hesaplanan, enAz: 100, karsilandi: hesaplanan >= 100, eksik: Math.max(0, 100 - hesaplanan), oyunVerisiYok: 0, yetersizVeri: 118 - hesaplanan }));
};
const turUstTakimlari = () => sunucu.dunya.ligler.find((l) => l.kod === 'TUR' && l.kademe === 1)!.takimlar;
const metin = () => satirlar.join('\n');

describe('plan (sorgusuz, anahtarsız)', () => {
  it('pilot planı: kapsam, aşama sayıları, tahmini sorgu/süre, bugünkü hak ve doğrulama ön adımı; sunucuya hiç sorgu gitmez', async () => {
    await kur();
    const { planOlustur, planMetni } = await yukle('tahmin');
    const p = planOlustur({ env: { API_FOOTBALL_DIR: klasor }, mod: 'pilot', simdi: () => saat });
    const m = planMetni(p);
    expect(sunucu.istekler.length).toBe(0);
    expect(p.kalan).toBeGreaterThan(60);
    expect(p.kalan).toBeLessThan(160);
    expect(m).toContain('TAHMİNİ KALAN SORGU');
    expect(m).toContain('TAHMİNİ SÜRE');
    expect(m).toContain('BUGÜNKÜ HAK');
    expect(m).toContain('Kapsam:');
    expect(m).toContain('2026, 2025, 2024, 2023');
    expect(m).toContain('Türkiye 1. kademe doğrulama');
    expect(m).not.toContain(TEST_ANAHTAR);
  });

  it('CLI `plan` anahtar olmadan çalışır ve çıkış kodu 0 verir', async () => {
    await kur();
    const cli = new URL('../../scripts/apifootball/cli.mjs', import.meta.url).pathname;
    const s = await new Promise<{ kod: number; out: string }>((coz) => {
      execFile(process.execPath, [cli, 'plan', '--pilot-oto'], { env: { PATH: process.env.PATH ?? '', API_FOOTBALL_DIR: klasor }, encoding: 'utf8', timeout: 30_000 }, (h, out) => coz({ kod: h ? Number((h as { code?: number }).code ?? 1) : 0, out }));
    });
    expect(s.kod).toBe(0);
    expect(s.out).toContain('DÖRT KULÜPLÜK PİLOT ÇALIŞMA');
    expect(sunucu.istekler.length).toBe(0);
  }, 40_000);

  it('tam plan: doğrulama yokken uyarır; hiçbir lig indirilemez (0 sorgu)', async () => {
    await kur();
    const { planOlustur } = await yukle('tahmin');
    const p = planOlustur({ env: { API_FOOTBALL_DIR: klasor }, mod: 'tam', simdi: () => saat });
    expect(p.kalan).toBe(0);
    expect(p.uyarilar.join(' ')).toContain('menü 2');
  });
});

describe('menü 2: doğrulama', () => {
  it('H denirse hiçbir sorgu atılmaz; E denirse plan yazılır, doğrulama yapılır ve tablo basılır', async () => {
    await kur();
    const kos = await yukle('kosu');
    const r0 = await kos.dogrulaKos({ ...ek(), soru: cevap('H') });
    expect(r0.sebep).toBe('iptal');
    expect(sunucu.istekler.length).toBe(0);
    const r = await kos.dogrulaKos({ ...ek(), soru: cevap('E') });
    expect(r.sebep).toBe('bitti');
    expect(metin()).toContain('TAHMİNİ KALAN SORGU');
    expect(metin()).toContain('TUR-1');
    expect(metin()).toContain('dogrulandi');
    expect(metin()).toContain('UEFA kulüp yarışmaları: dogrulandi');
  });
});

describe('menü 3: pilot (kesinti, kota, ertesi gün)', () => {
  it('doğrula → dört kulüp → kesinti → devam → kota durması → ertesi gün devam → bitti; hiçbir istek ikinci kez atılmaz; yalnız pilot kulüpleri indirilir', async () => {
    await kur();
    const kos = await yukle('kosu');
    // 1) başla, 25 sorguda "kesil"
    const r1 = await kos.pilotKos({ ...ek(), soru: cevap('E'), enCok: 25 });
    expect(r1.sebep).toBe('en-cok');
    expect(json('calisma.json').pilot).toMatchObject({ bitti: false });
    const pilot = json('pilot.json');
    expect(pilot.teams).toEqual(turUstTakimlari().slice(0, 4)); // paketteki en yüksek itibarlı dört kulüp (kimlikler API'den)
    expect(pilot.seasons).toEqual([2026, 2025, 2024, 2023]);
    // 2) devam: yeni iş başlatmadan kaldığı yerden
    const r2 = await kos.devamKos({ ...ek(), evet: true, enCok: 20 });
    expect(r2.sebep).toBe('en-cok');
    // 3) kota: bugünün defteri neredeyse dolu
    const { Kota } = await yukle('depo');
    const k = new Kota(klasor, () => saat);
    k.d.kullanilan = 6993;
    k._yaz();
    const once = sunucu.istekler.length;
    const r3 = await kos.devamKos({ ...ek(), evet: true });
    expect(r3.sebep).toBe('kota');
    expect(sunucu.istekler.length - once).toBe(7);
    expect(metin()).toContain('Yarın aynı menü maddesiyle');
    // 4) ertesi gün
    saat += 24 * 3600 * 1000;
    sunucu.sifirla();
    const r4 = await kos.devamKos({ ...ek(), evet: true });
    expect(r4.sebep).toBe('bitti');
    expect(json('calisma.json').pilot.bitti).toBe(true);
    const tum = sunucu.istekler.filter((x) => x !== 'status');
    expect(new Set(tum).size).toBe(tum.length);
    // kapsam: yalnız dört kulüp ve dört sezon
    const pilotTakim = new Set<number>(pilot.teams);
    const takimIstek = tum.filter((x) => /team=(\d+)/.test(x) && !x.startsWith('teams?'));
    for (const x of takimIstek) expect(pilotTakim.has(Number(x.match(/team=(\d+)/)![1]))).toBe(true);
    for (const t of pilot.teams as number[]) {
      for (const y of [2026, 2025, 2024, 2023]) {
        expect(tum.some((x) => x.startsWith('players?') && x.includes(`team=${t}`) && x.includes(`season=${y}`) && x.includes('page=1'))).toBe(true);
        expect(tum).toContain(`teams/statistics?league=${pilot.league}&season=${y}&team=${t}`);
        expect(tum).toContain(`injuries?season=${y}&team=${t}`);
      }
      for (const e of ['players/squads', 'coachs', 'transfers']) expect(tum).toContain(`${e}?team=${t}`);
    }
    expect(tum.length).toBeLessThan(160);
    for (const d of hepsiniOku(klasor)) expect(d.icerik, d.yol).not.toContain(TEST_ANAHTAR);
  }, 60_000);

  it('doğrulanamayan pilot kulübü: pilot durur ve kulupler-elle.json önerir; indirme başlamaz', async () => {
    await kur();
    const dok = paketDok(sunucu.dunya);
    dok.nations.find((n) => n.code === 'TUR')!.leagues[0]!.clubs[0]!.name = 'Xqzvw Prtgh';
    atomikYazTest(join(klasor, 'oyun-paketi.json'), dok);
    const kos = await yukle('kosu');
    const r = await kos.pilotKos({ ...ek(), soru: cevap('E') });
    expect(r.sebep).toBe('dogrulanamadi');
    expect(metin()).toContain('kulupler-elle.json');
    expect(sunucu.istekler.some((x) => x.startsWith('players'))).toBe(false);
    expect(existsSync(join(klasor, 'pilot.json'))).toBe(false);
  });
});

describe('menü 4 ve 5: kapılar', () => {
  it('menü 4 pilot raporu ve onay ifadesi olmadan BAŞLAMAZ; menü 5 hiçbir yeni iş başlatamaz', async () => {
    await kur();
    const kos = await yukle('kosu');
    // Hiçbir şey yapılmamışken
    const t0 = await kos.tamKos({ ...ek(), soru: cevap('E', 'TAM INDIR') });
    expect(t0.sebep).toBe('kapi');
    expect(t0.engel.join(' ')).toContain('menü 2');
    expect(t0.engel.join(' ')).toContain('menü 3');
    const d0 = await kos.devamKos({ ...ek(), evet: true });
    expect(d0.sebep).toBe('is-yok');
    expect(sunucu.istekler.length).toBe(0);
    // Pilot bitti ama rapor yok
    await kos.dogrulaKos({ ...ek(), soru: cevap('E') });
    await kos.pilotKos({ ...ek(), soru: cevap('E') });
    expect(json('calisma.json').pilot.bitti).toBe(true);
    const once = sunucu.istekler.length;
    const t1 = await kos.tamKos({ ...ek(), soru: cevap('E', 'TAM INDIR') });
    expect(t1.sebep).toBe('kapi');
    expect(t1.engel.join(' ')).toContain('Pilot raporu yok');
    // Rapor var, 12 lig doğrulanmış, pilot bitti: menü 5 (görev zamanlayıcı) yine de TAM'ı başlatamaz
    raporYaz();
    const d1 = await kos.devamKos({ ...ek(), evet: true });
    expect(d1.sebep).toBe('is-yok');
    expect(sunucu.istekler.length).toBe(once);
    expect(json('calisma.json').tam).toBeNull();
    // Yanlış / eksik ifade: başlamaz
    const yanlis = await kos.tamKos({ ...ek(), soru: cevap('E', 'evet indir') });
    expect(yanlis.sebep).toBe('onay-yok');
    const hayir = await kos.tamKos({ ...ek(), soru: cevap('H') });
    expect(hayir.sebep).toBe('iptal');
    expect(sunucu.istekler.length).toBe(once);
    expect(json('calisma.json').tam).toBeNull();
  }, 60_000);

  it('pilot hedefi: 74 ve 99 hesaplanan oyuncuyla (118 eşleşmeyle) tam indirme BAŞLAMAZ; 100 ile geçer; neden, eksik sayı ve çözüm adımları yazılır', async () => {
    await kur();
    const kos = await yukle('kosu');
    await kos.dogrulaKos({ ...ek(), soru: cevap('E') });
    await kos.pilotKos({ ...ek(), soru: cevap('E') });
    const once = sunucu.istekler.length;
    for (const [hesaplanan, eksik] of [[74, 26], [99, 1]] as const) {
      raporYaz(hesaplanan);
      const k = kos.tamKapilari(env);
      expect(k.length, `kapı ${hesaplanan}`).toBeGreaterThan(0);
      expect(k.join(' ')).toContain(`${eksik} oyuncu eksik`);
      expect(k.join(' ')).toContain('pilot-tamamla');
      expect(k.join(' ')).toContain('--pilot-ek N');
      satirlar.length = 0;
      const r = await kos.tamKos({ ...ek(), soru: cevap('E', 'TAM INDIR', 'TAM INDIR') });
      expect(r.sebep).toBe('kapi');
      expect(metin()).toContain(`hesaplanan ${hesaplanan}`);
      expect(metin()).toContain('eşleşen 118 hedef sayılmaz');
      expect(json('calisma.json').tam).toBeNull();
    }
    expect(sunucu.istekler.length).toBe(once);
    raporYaz(100);
    expect(kos.tamKapilari(env)).toEqual([]);
  }, 60_000);

  it('hedef karşılanmadan tam indirme yalnız AYRI, açık onay ifadesiyle başlar (sessiz geçiş yok); yanlış ifade başlatmaz; devam bu onayı korur', async () => {
    await kur();
    const kos = await yukle('kosu');
    await kos.dogrulaKos({ ...ek(), soru: cevap('E') });
    await kos.pilotKos({ ...ek(), soru: cevap('E') });
    raporYaz(74);
    const once = sunucu.istekler.length;
    // Tam indirme ifadesi hedefsiz onay yerine geçmez.
    const yanlis = await kos.tamKos({ ...ek(), hedefsizOnay: 'TAM INDIR', soru: cevap('E', 'TAM INDIR') });
    expect(yanlis.sebep).toBe('kapi');
    expect(sunucu.istekler.length).toBe(once);
    // Hedefsiz onay verilse bile tam indirme onay ifadesi yine gerekir.
    const yarim = await kos.tamKos({ ...ek(), hedefsizOnay: 'hedefsiz  basla', soru: cevap('E', 'evet') });
    expect(yarim.sebep).toBe('onay-yok');
    expect(json('calisma.json').tam).toBeNull();
    // İkisi de doğru: başlar ve kayıt tutulur.
    const r = await kos.tamKos({ ...ek(), hedefsizOnay: 'HEDEFSIZ BASLA', soru: cevap('E', 'TAM INDIR'), enCok: 30 });
    expect(r.sebep).toBe('en-cok');
    expect(json('calisma.json').tam.hedefsizOnay).toBe(true);
    const d = await kos.devamKos({ ...ek(), evet: true, enCok: 20 });
    expect(d.sebep).toBe('en-cok');
    // Pilot özeti hiç yoksa bilinçli onay da yetmez: önce rapor üretilmeli.
    rmSync(join(klasor, 'rapor', 'pilot-ozet.json'));
    expect(kos.tamKapilari(env, { hedefsizOnay: true }).join(' ')).toContain('pilot-ozet.json');
  }, 60_000);

  it('doğru ifade ("tam indir", büyük/küçük harf önemsiz) tam indirmeyi başlatır; durum kaydedilir; menü 5 bunu sürdürür; ertesi gün de', async () => {
    await kur();
    const kos = await yukle('kosu');
    await kos.dogrulaKos({ ...ek(), soru: cevap('E') });
    await kos.pilotKos({ ...ek(), soru: cevap('E') });
    raporYaz();
    expect(kos.tamKapilari(env)).toEqual([]);
    const r = await kos.tamKos({ ...ek(), soru: cevap('E', ' tam   indir '), enCok: 60 });
    expect(r.sebep).toBe('en-cok');
    expect(metin()).toContain('BÜTÜN VERİTABANI İNDİRME');
    expect(json('calisma.json').tam.onayTarihi).toBeTruthy();
    const d = await kos.devamKos({ ...ek(), evet: true, enCok: 40 });
    expect(d.sebep).toBe('en-cok');
    const tum = sunucu.istekler.filter((x) => x !== 'status');
    expect(new Set(tum).size).toBe(tum.length);
  }, 60_000);

  it('etkileşimsiz ortamda (terminal yok) onay istenemez: soru sorulamıyorsa hata verir', async () => {
    const kos = await yukle('kosu');
    await expect(kos.terminalSoru()('x')).rejects.toThrow(/Etkileşimsiz/);
  });
});

describe('tam indirme (uçtan uca, sentetik)', () => {
  it('doğrulanmış 12 lig + havuz + UEFA yarışmaları tamamlanır; strateji yoklaması 1 sorguyla ölçülüp saklanır; bittiğinde kalan 0 ve ilerleme %100', async () => {
    await kur();
    const kos = await yukle('kosu');
    await kos.dogrulaKos({ ...ek(), soru: cevap('E') });
    await kos.pilotKos({ ...ek(), soru: cevap('E') });
    raporYaz();
    const r = await kos.tamKos({ ...ek(), soru: cevap('E', 'TAM INDIR') });
    expect(r.sebep).toBe('bitti');
    const tum = sunucu.istekler.filter((x) => x !== 'status');
    expect(new Set(tum).size).toBe(tum.length);
    const st = json('strateji.json');
    expect(['lig', 'takim']).toContain(st.karar);
    expect(st.tahminiLig).toBeGreaterThan(0);
    const dunya = sunucu.dunya;
    const kupalar = dunya.uefa;
    if (st.karar === 'lig') {
      for (const c of kupalar) for (const y of [2026, 2025, 2024, 2023]) expect(tum.some((x) => x.startsWith(`players?league=${c}&page=1&season=${y}`))).toBe(true);
    }
    // 12 lig × 4 sezon takım listeleri, havuz kulüpleri (yalnız doğrulananlar) için takım bazlı sayfalar
    const tamKodlar = new Set(paketDok(dunya).nations.filter((n) => n.leagues.some((l) => l.tier === 1 || l.tier === 2)).map((n) => n.code));
    for (const l of dunya.ligler.filter((x) => (x.kademe === 1 || x.kademe === 2) && tamKodlar.has(x.kod))) {
      for (const y of [2026, 2025, 2024, 2023]) expect(tum).toContain(`teams?league=${l.id}&season=${y}`);
    }
    const porUst = dunya.ligler.find((x) => x.kod === 'POR' && x.kademe === 1)!;
    for (const t of porUst.takimlar.slice(0, 3)) expect(tum.some((x) => x.startsWith('players?') && x.includes(`team=${t}`))).toBe(true);
    for (const t of porUst.takimlar.slice(3)) expect(tum.some((x) => x.includes(`team=${t}`))).toBe(false); // oyunda olmayan kulüpler indirilmez
    const { durumOzeti, durumMetni } = await yukle('calistir');
    const o = durumOzeti({ env, simdi: () => saat });
    expect(o.kalanSorgu).toBe(0);
    expect(o.yuzde).toBe(100);
    expect(durumMetni(o)).toContain('Aşama aşama');
    expect(sunucu.eszamanliMaks()).toBe(1);
  }, 120_000);
});
