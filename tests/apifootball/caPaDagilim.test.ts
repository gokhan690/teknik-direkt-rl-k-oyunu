/** `ca-pa-dagilim` aracı: yaş × mevki CA/PA dağılımı, kalibrasyon kuralları. Tamamen sentetik; gerçek ad ve veri yoktur. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, hepsiniOku, yukle } from './araclar';

const GUN = (y: number, m: number, d: number): number => Math.round((Date.UTC(y, m - 1, d) - Date.UTC(2000, 0, 1)) / 86400000);

const oyuncu = (key: string, yas: number, bestPos: string, ca: number, pa: number) => ({
  key, first: 'Ad', last: key, game: { id: 1, ca, pa, attrs: [], clubId: 0, birth: GUN(2026 - yas, 1, 1), posFam: [], bestPos },
});
const dok = (oyuncular: unknown[]) => ({ startDay: { year: 2026, month: 7, day: 1 }, nations: [{ code: 'XXX', leagues: [{ tier: 1, clubs: [{ key: 'XXX|1|Kulup', players: oyuncular }] }] }] });

describe('ca-pa-dagilim', () => {
  it('oyun günü takvimle uyumlu; yaş başlangıç gününden hesaplanır', async () => {
    const M = await yukle('ca-pa-dagilim');
    expect(M.oyunGunu(2000, 1, 1)).toBe(0);
    expect(M.oyunGunu(2026, 7, 1)).toBe(GUN(2026, 7, 1));
    const s = M.satirlariCikar({ dok: dok([oyuncu('a', 20, 'ST', 100, 120)]), sonuc: [] });
    expect(s[0].yas).toBe(20);
    expect(s[0].g).toBe(5);
  });

  it('b-kurali: yükselen CA PA\'yı aynı miktarda KAYDIRMAZ; kanıtsız genç PA\'da durur, düşüşte PA korunur; eski-kural PA\'da yapıştırır', async () => {
    const M = await yukle('ca-pa-dagilim');
    const o = [oyuncu('genc', 22, 'MC', 100, 112), oyuncu('dusen', 22, 'MC', 100, 112), oyuncu('eski', 30, 'DC', 110, 110)];
    const sonuc = [
      { oyunKimlik: 'genc', reyting: { durum: 'tamam' }, yeni: { caOnce: 100, caYeni: 120 } },
      { oyunKimlik: 'dusen', reyting: { durum: 'tamam' }, yeni: { caOnce: 100, caYeni: 94 } },
    ];
    const tablo = M.dagilimKur(M.satirlariCikar({ dok: dok(o), sonuc }));
    const h = (durum: string, yas: string, mevki = 'Tümü') => tablo.find((t: any) => t.durum === durum && t.yas === yas && t.mevki === mevki);
    expect(h('paket', '21-23').aciOrt).toBe(12);
    // Eski kural (V7): yükselen CA PA'da (112) durur: alan (0 + 18) / 2 = 9; CA=PA oranı 1/2.
    expect(h('eski-kural', '21-23').aciOrt).toBe(9);
    expect(h('eski-kural', '21-23').caEsitPa).toBe(0.5);
    // B kuralı: dakika kaydı yok → kanıt zayıf: PA sabit (112); yükselen oyuncunun CA'sı PA − (22 yaşta alan 11 × %50 = 5) = 107'de kalır
    // (alan 5: A kuralındaki gibi 12 DEĞİL ve 0 da değil); düşen oyuncu 94'e iner (alan 18). Ortalama (5 + 18) / 2 = 11,5; hiçbiri PA'ya yapışmaz.
    expect(h('b-kurali', '21-23').paOrt).toBe(112);
    expect(h('b-kurali', '21-23').aciOrt).toBe(11.5);
    expect(h('b-kurali', '21-23').caEsitPa).toBe(0);
    expect(h('b-kurali', '21-23').paArtan).toBe(0);
    expect(h('b-kurali', '21-23').kisilan).toBe(1); // yükselen genç: kalibrasyonu kanıt zayıf diye kısıldı
    expect(h('b-kurali', '21-23').recYok).toBe(2);
    expect(h('b-kurali', '21-23').recVar).toBe(0);
    // Katmansız ve eski oyuncu etkilenmez.
    expect(h('b-kurali', '30+').aciOrt).toBe(0);
    expect(h('b-kurali', '30+', 'DC').n).toBe(1);
    expect(tablo.some((t: any) => t.durum === 'onerilen-kural' || t.durum === 'mevcut-kural')).toBe(false);
  });

  it('b-kurali: dakika kaydı (game.rec) güçlü kanıt verirse PA sınırlı artar; artış istatistiği ve kayıt sayısı yazılır; CA hiçbir zaman PA\'yı aşmaz', async () => {
    const M = await yukle('ca-pa-dagilim');
    const rec = [2025, 2800, 32, 2024, 2800, 32, 2023, 2800, 32];
    const genc = { ...oyuncu('guclu', 20, 'ST', 100, 100), };
    (genc.game as any).rec = rec;
    const sonuc = [{ oyunKimlik: 'guclu', reyting: { durum: 'tamam' }, yeni: { caOnce: 100, caYeni: 112 } }];
    const satirlar = M.satirlariCikar({ dok: dok([genc]), sonuc });
    expect(satirlar[0].rec).toEqual(rec);
    const tablo = M.dagilimKur(satirlar);
    const c = tablo.find((t: any) => t.durum === 'b-kurali' && t.yas === '19-20' && t.mevki === 'Tümü');
    expect(c.recVar).toBe(1);
    expect(c.recYok).toBe(0);
    expect(c.paArtan).toBe(1);
    expect(c.artisMax).toBeGreaterThan(0);
    expect(c.artisMax).toBeLessThanOrEqual(12); // maxRaise
    expect(c.artisP50).toBe(c.artisMax);
    expect(c.kisilan).toBe(0);
    expect(c.paOrt).toBeGreaterThan(100);
    expect(c.caOrt).toBeLessThanOrEqual(c.paOrt);
    // eski kural aynı oyuncuda PA'yı artırmaz (PA 100'de, CA 100'de durur).
    expect(tablo.find((t: any) => t.durum === 'eski-kural' && t.yas === '19-20' && t.mevki === 'Tümü').paArtan).toBe(0);
  });

  it('dosyaları yazar; çıktıda ad, kulüp ya da oyuncu anahtarı yoktur', async () => {
    const M = await yukle('ca-pa-dagilim');
    const klasor = gecici();
    const ham = join(klasor, 'ham');
    mkdirSync(ham, { recursive: true });
    writeFileSync(join(ham, 'oyun-paketi.json'), JSON.stringify(dok([oyuncu('gizli-oyuncu-anahtari', 21, 'ST', 90, 105), oyuncu('b', 26, 'GK', 100, 103)])));
    writeFileSync(join(ham, 'reyting-sonuc.json'), JSON.stringify({ sonuc: [{ oyunKimlik: 'gizli-oyuncu-anahtari', reyting: { durum: 'tamam' }, yeni: { caOnce: 90, caYeni: 99 } }] }));
    const r = M.caPaDagilimYaz({ env: { API_FOOTBALL_DIR: ham, API_FOOTBALL_YEREL: join(klasor, 'veri-yerel', 'kalibrasyon') } });
    const csv = readFileSync(r.csv, 'utf8');
    expect(csv.split('\n').length).toBeGreaterThan(100);
    for (const f of hepsiniOku(join(klasor, 'veri-yerel'))) {
      expect(f.icerik).not.toContain('gizli-oyuncu-anahtari');
      expect(f.icerik).not.toContain('Kulup');
    }
    expect(r.metin).toContain('21-23');
  });
});
