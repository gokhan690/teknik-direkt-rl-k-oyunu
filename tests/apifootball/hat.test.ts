/**
 * Uçtan uca boru hattı (SENTETİK sunucu ve sentetik paket): run → match → rate → pilot → report.
 * Bu test yalnız dosya akışının bağlandığını gösterir; gerçek API verisiyle sınanmış sayılmaz.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { atomikYazTest } from './yardimci';
import { egriDolgusuEkle, gecici, hepsiniOku, TEST_ANAHTAR, yukle } from './araclar';
import { sahteHamYaz } from './sentetikHam';
import { sunucuBaslat, type Sunucu } from './sahteSunucu';

let sunucu: Sunucu;
afterEach(async () => { await sunucu?.kapat(); });

describe('boru hattı (sentetik)', () => {
  it('toplama → eşleştirme → reyting → pilot → rapor; aday katman PA içermez ve Git dışı klasöre yazılır', async () => {
    sunucu = await sunucuBaslat();
    const klasor = gecici();
    const env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor };
    // Toplayıcıdan bağımsız: ham veri doğrudan yazılır (toplayıcı kendi testlerinde sınanır).
    await sahteHamYaz(klasor);

    const oyuncu = (takim: number, i: number) => ({
      key: `tur:t${takim}-${i}`, first: 'Ad', last: `Soyad${takim}y${i}`, line: i % 2 ? 'M' : 'F', pos: null, alt: [], nat: 'TUR', born: 2006 - (i % 15), bd: '03-04', no: null,
      givenAttrs: i === 1 ? ['finishing'] : [], profBasis: i === 2 ? 'editor' : null, imported: [], game: { attrs: Array.from({ length: 53 }, () => 100), ca: 100, pa: 150 },
    });
    const takimlar = [10011, 10012, 10013].map((t) => ({ name: `Takym ${t}`, players: Array.from({ length: 12 }, (_, i) => oyuncu(t, i + 1)) }));
    // Takım adı "Takim 1001-1" biçimindedir; paket adı bir harf değişik.
    takimlar.forEach((k, i) => { k.name = `Takym 1001-${i + 1}`; });
    atomikYazTest(join(klasor, 'oyun-paketi.json'), egriDolgusuEkle({
      startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, gameMatched: 36, total: 36,
      nations: [{ code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'x', clubs: takimlar }] }],
    }));

    const { eslestir } = await yukle('eslestir');
    const e = eslestir({ env });
    expect(e.kulup).toBe(3);
    expect(e.eslesen).toBeGreaterThan(20);

    const { reytingHesapla, pilot, teslimRaporu } = await yukle('cikti');
    const o = reytingHesapla({ env });
    expect(o.esleseOyuncu).toBe(e.eslesen);
    expect(o.hesaplanan).toBeGreaterThan(0);
    expect(o.adayOzellikSayisi).toBeGreaterThan(0);
    const katman = readFileSync(join(klasor, 'aday-katman.json'), 'utf8');
    expect(katman).not.toMatch(/"pa"|"pa0"|potansiyel/);
    expect(JSON.parse(katman).uyari).toContain('lisans');
    const p = pilot({ env });
    expect(p.veriYok === true || typeof p.oyuncu === 'number').toBe(true);
    const md = teslimRaporu({ env });
    expect(md).toContain('Eşleştirilen futbolcu sayısı');
    expect(md).toContain('Kalan günlük hak');
    for (const d of hepsiniOku(klasor)) expect(d.icerik).not.toContain(TEST_ANAHTAR);
  }, 60_000);

  it('pilot hattı: yalnız pilot takımlar toplanır; eşleştirme `teams` sorgusu olmadan çalışır; rapor oyuncu başına CA, değer/maaş (veri yok notu) ve gerekçe içerir', async () => {
    sunucu = await sunucuBaslat();
    const klasor = gecici();
    const env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor };
    const t0 = Date.UTC(2026, 11, 17, 10);
    const pilotSec = { league: 1001, season: 2024, teams: [10011, 10012], ulke: 'Turkey', kademe: 1 };
    atomikYazTest(join(klasor, 'pilot.json'), pilotSec);
    const { calistir } = await yukle('calistir');
    await calistir({ env, bekleMs: 0, uyku: async () => {}, simdi: () => t0, enCok: 90, sec: { pilot: pilotSec } });
    expect(sunucu.istekler.some((x) => x.startsWith('teams?'))).toBe(false);
    const oyuncu = (takim: number, i: number) => ({
      key: `tur:t${takim}-${i}`, first: 'Ad', last: `Soyad${takim}x${i}`, line: i % 2 ? 'M' : 'F', pos: null, alt: [], nat: 'TUR', born: 2006 - (i % 15), bd: '03-04', no: null,
      givenAttrs: [], profBasis: null, imported: [], game: { attrs: Array.from({ length: 53 }, () => 100), ca: 100, pa: 150 },
    });
    const takimlar = [10011, 10012].map((t, k) => ({ name: `Takym 1001-${k + 1}`, players: Array.from({ length: 20 }, (_, i) => oyuncu(t, i + 1)) }));
    atomikYazTest(join(klasor, 'oyun-paketi.json'), egriDolgusuEkle({
      startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, gameMatched: 40, total: 40,
      nations: [{ code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'x', clubs: takimlar }] }],
    }));
    const { eslestir } = await yukle('eslestir');
    const e = eslestir({ env });
    expect(e.kulup).toBe(2);
    expect(e.eslesen).toBeGreaterThan(10);
    const { reytingHesapla, pilot } = await yukle('cikti');
    reytingHesapla({ env });
    const p = pilot({ env });
    expect(p.oyuncu).toBeGreaterThan(10);
    const md = readFileSync(join(klasor, 'pilot-100.md'), 'utf8');
    expect(md).toContain('Oyuncu ayrıntısı');
    expect(md).toContain('veri yok'); // pilot-deger çıktısı yokken değer/maaş "veri yok" yazar
    expect(md).not.toMatch(/Takim 100\d-3/);
  }, 60_000);

  it('veri yokken pilot "veri yok" der', async () => {
    const klasor = gecici();
    const { pilot } = await yukle('cikti');
    expect(pilot({ env: { API_FOOTBALL_DIR: klasor } }).veriYok).toBe(true);
    expect(readFileSync(join(klasor, 'pilot-100.md'), 'utf8')).toContain('Veri yok');
  });
});
