/**
 * Pilot tamamlama (eşleşmiş oyuncuların diskte olmayan sezonları) ve "pilota N kulüp daha" maliyet planı.
 * Sentetik dünya sunucusu; gerçek API'ye sorgu yok.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';
import { dunyaSunucuBaslat, paketDok, type DunyaSunucu } from './dunyaSunucu';
import { atomikYazTest } from './yardimci';

let sunucu: DunyaSunucu;
let klasor: string;
let env: Record<string, string>;
let saat = Date.UTC(2026, 11, 18, 10);
const uyku = async (ms: number) => { saat += ms; };
const satirlar: string[] = [];
const ek = () => ({ env, uyku, simdi: () => saat, log: (s: string) => { satirlar.push(s); } });
const cevap = (...c: string[]) => async () => c.shift() ?? 'H';
afterEach(async () => { await sunucu?.kapat(); });

async function pilotBitir() {
  sunucu = await dunyaSunucuBaslat();
  klasor = gecici();
  saat = Date.UTC(2026, 11, 18, 10);
  satirlar.length = 0;
  env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor };
  atomikYazTest(join(klasor, 'oyun-paketi.json'), paketDok(sunucu.dunya));
  const kos = await yukle('kosu');
  const r = await kos.pilotKos({ ...ek(), soru: cevap('E') });
  expect(r.sebep).toBe('bitti');
  return kos;
}
const pilotTakimlar = (): number[] => JSON.parse(readFileSync(join(klasor, 'pilot.json'), 'utf8')).teams;
/** Pilot kadrosundaki (squads: takim*100+1..5) oyuncuları "eşleşmiş" yazar. */
const eslemeYaz = () => atomikYazTest(join(klasor, 'esleme.json'), { surum: 2, oyuncular: pilotTakimlar().flatMap((t) => [1, 2, 3, 4, 5].map((n) => ({ oyunKimlik: `o${t}-${n}`, apiId: t * 100 + n, guven: 0.9 }))), profilEksik: [] });

describe('pilot tamamlama', () => {
  it('kimlik tablosu pilot kulüplerini doğrulanmış verir (pilot tablodan beslenir)', async () => {
    await pilotBitir();
    const tablo = JSON.parse(readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8'));
    const ids = Object.values<{ durum: string; apiTakimId: number; kademe: number; ulkeKodu: string }>(tablo.kulupler).filter((k) => k.ulkeKodu === 'TUR' && k.kademe === 1 && k.durum === 'dogrulandi').map((k) => k.apiTakimId);
    for (const t of pilotTakimlar()) expect(ids).toContain(t);
  }, 60_000);

  it('plan kesin sayı verir (diskte olmayan oyuncu-sezon sayısı); H = sorgu yok; E = tam o kadar sorgu; ikinci çalıştırma sıfır', async () => {
    const kos = await pilotBitir();
    eslemeYaz();
    const once = sunucu.istekler.length;
    const h = await kos.pilotTamamlaKos({ ...ek(), soru: cevap('H'), sezonlar: [2022] });
    expect(h.sebep).toBe('iptal');
    expect(sunucu.istekler.length).toBe(once);
    expect(satirlar.join('\n')).toContain('PİLOT TAMAMLAMA');
    expect(satirlar.join('\n')).toContain('TAHMİNİ KALAN SORGU: 20');
    const e = await kos.pilotTamamlaKos({ ...ek(), soru: cevap('E'), sezonlar: [2022] });
    expect(e.sebep).toBe('bitti');
    const yeni = sunucu.istekler.slice(once).filter((x) => x !== 'status');
    expect(yeni.length).toBe(20);
    expect(yeni.every((x) => /^players\?id=\d+&season=2022$/.test(x))).toBe(true);
    const n = sunucu.istekler.length;
    const t = await kos.pilotTamamlaKos({ ...ek(), soru: cevap('E'), sezonlar: [2022] });
    expect(t.sebep).toBe('is-yok');
    expect(sunucu.istekler.length).toBe(n);
  }, 60_000);

  it('varsayılan 2025-2023: pilot sayfalarında satırı olan sezonlar yeniden sorulmaz (0 hedef); --tam-sezon hepsini id ile sorar', async () => {
    const kos = await pilotBitir();
    eslemeYaz();
    const { planOlustur } = await yukle('tahmin');
    expect(planOlustur({ env, mod: 'pilot-tamamla', simdi: () => saat }).kalan).toBe(0);
    expect(planOlustur({ env, mod: 'pilot-tamamla', tamSezon: true, tamamlaSezonlar: [2025], simdi: () => saat }).kalan).toBe(20);
    const r = await kos.pilotTamamlaKos({ ...ek(), soru: cevap('E') });
    expect(r.sebep).toBe('is-yok');
  }, 60_000);

  it('eşleşme yoksa uyarır ve sorgu atmaz', async () => {
    const kos = await pilotBitir();
    const once = sunucu.istekler.length;
    const r = await kos.pilotTamamlaKos({ ...ek(), soru: cevap('E') });
    expect(r.sebep).toBe('is-yok');
    expect(satirlar.join('\n')).toContain('menü 7');
    expect(sunucu.istekler.length).toBe(once);
  }, 60_000);
});

describe('pilota N kulüp daha: yalnız maliyet planı', () => {
  it('sorgu göndermeden sıradaki kulüpleri ve tahmini sorguyu gösterir; pilot genişletilince önceki veri yeniden sorulmaz', async () => {
    const kos = await pilotBitir();
    const { planOlustur, planMetni } = await yukle('tahmin');
    const once = sunucu.istekler.length;
    const p = planOlustur({ env, mod: 'pilot-ek', pilotEk: 3, simdi: () => saat });
    const m = planMetni(p);
    expect(sunucu.istekler.length).toBe(once);
    expect(m).toContain('PİLOTA EK KULÜP');
    expect(m).toContain('3 kulüp DAHA');
    expect((m.match(/kimlik durumu: dogrulandi/g) ?? []).length).toBe(3);
    expect(p.kalan).toBeGreaterThan(30);
    expect(p.kalan).toBeLessThan(120);
    // yürütme: 7 kulüp; mevcut dört kulübün sorguları tekrarlanmaz
    const r = await kos.pilotKos({ ...ek(), soru: cevap('E'), pilotEk: 3 });
    expect(r.sebep).toBe('bitti');
    expect(pilotTakimlar().length).toBe(7);
    const yeni = sunucu.istekler.slice(once).filter((x) => x !== 'status');
    expect(new Set(yeni).size).toBe(yeni.length);
    const eskiler = new Set(pilotTakimlar().slice(0, 4));
    for (const x of yeni) { const t = x.match(/team=(\d+)/); if (t && !x.startsWith('teams?')) expect(eskiler.has(Number(t[1]))).toBe(false); }
    writeFileSync(join(klasor, 'x.txt'), '');
  }, 90_000);
});
