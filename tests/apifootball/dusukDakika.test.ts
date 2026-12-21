/**
 * Düşük dakika denetimi (`dusuk-dakika.mjs`): SENTETİK döküm + reyting sonucu; uydurma kimlikler. Hiçbir değeri değiştirmez, yalnız dayanağı raporlar.
 */
import { describe, expect, it } from 'vitest';
import { yukle, type Modul } from './araclar';

const oyuncu = (key: string, line: string, ca: number, value: number, vParts: number[] | null = [5000, 0, 0, 0, 0, 100, 0, 0]) => ({ key, line, game: { ca, pa: ca + 5, value, vParts, wageKaynak: 'tahmin', posFam: [], attrs: [] } });
const istatistik = (sezon: number, min: number) => ({ sezon, tur: 'lig', min, kullanildi: true });

function kur(): { dok: Modul; sonuc: Modul[] } {
  // Aynı lig düzeyi ve hat: 8 oyuncu, yüksek CA/değer 'yuksek*' olanlar.
  const dok = {
    startYear: 2026, esit: { valueParts: ['development', 'form', 'minutes', 'contract', 'injury', 'level', 'intl', 'market'] },
    nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [{ name: 'Alfa Kulübü', players: [
      oyuncu('syn:yuksekAz', 'M', 150, 30_000_000), oyuncu('syn:yuksekEski', 'M', 148, 28_000_000), oyuncu('syn:yuksekYok', 'M', 149, 29_000_000), oyuncu('syn:yuksekOynayan', 'M', 151, 31_000_000),
      oyuncu('syn:dusukAz', 'M', 100, 1_000_000), oyuncu('syn:orta1', 'M', 110, 2_000_000), oyuncu('syn:orta2', 'M', 112, 2_500_000), oyuncu('syn:orta3', 'M', 111, 2_200_000),
      ...Array.from({ length: 12 }, (_, i) => oyuncu(`syn:dolgu${i}`, 'M', 101 + i, 1_000_000 + i * 50_000)),
    ] }] }] }],
  };
  const s = (oyunKimlik: string, istat: Modul[], reyting: Modul) => ({ oyunKimlik, ad: `Sentetik Oyuncu ${oyunKimlik.slice(4)}`, kulup: 'Alfa Kulübü', tier: 1, yas: 27, istatistik: istat, reyting });
  const sonuc = [
    s('syn:yuksekAz', [istatistik(2025, 200), istatistik(2024, 300), istatistik(2023, 100)], { durum: 'tamam', sezonlar: [2025, 2024, 2023], etkinDakika: 220, guven: 0.2, eskiVeri: false, veriYasi: 1 }),
    s('syn:yuksekEski', [istatistik(2023, 2800)], { durum: 'tamam', sezonlar: [2023], etkinDakika: 2800, guven: 0.4, eskiVeri: true, veriYasi: 3 }),
    s('syn:yuksekYok', [], { durum: 'yetersiz-veri', sezonlar: [], yetersizNeden: 'api-satiri-yok' }),
    s('syn:yuksekOynayan', [istatistik(2025, 2900), istatistik(2024, 3000)], { durum: 'tamam', sezonlar: [2025, 2024], etkinDakika: 2900, guven: 0.7 }),
    s('syn:dusukAz', [istatistik(2025, 50)], { durum: 'tamam', sezonlar: [2025], etkinDakika: 50, guven: 0.05 }),
    s('syn:orta1', [istatistik(2025, 100)], { durum: 'tamam', sezonlar: [2025], etkinDakika: 100, guven: 0.1 }),
    s('syn:orta2', [istatistik(2025, 2000)], { durum: 'tamam', sezonlar: [2025], etkinDakika: 2000, guven: 0.6 }),
    s('syn:orta3', [istatistik(2025, 2000)], { durum: 'tamam', sezonlar: [2025], etkinDakika: 2000, guven: 0.6 }),
    ...Array.from({ length: 12 }, (_, i) => s(`syn:dolgu${i}`, [istatistik(2025, 2000)], { durum: 'tamam', sezonlar: [2025], etkinDakika: 2000, guven: 0.6 })),
  ];
  return { dok, sonuc };
}

describe('düşük dakika denetimi', () => {
  it('son 3 sezonun her birinde < 900 dk olup yüksek CA/değerli oyuncular listelenir; oynayan ve düşük-CA\'lı oyuncu listelenmez', async () => {
    const D = await yukle('dusuk-dakika');
    const { dok, sonuc } = kur();
    const r = D.dusukDakikaKur({ sonuc, dok });
    const anahtarlar = r.satirlar.map((x: Modul) => x.oyunKimlik);
    expect(anahtarlar).toContain('syn:yuksekAz');
    expect(anahtarlar).toContain('syn:yuksekEski'); // 2024-25'te satır yok, reyting yalnız 2023'e dayanıyor → eski-sezon-kaniti
    expect(anahtarlar).toContain('syn:yuksekYok');
    expect(anahtarlar).not.toContain('syn:yuksekOynayan'); // 2900/3000 dk
    expect(anahtarlar).not.toContain('syn:dusukAz'); // az dakika ama düşük CA/değer: bu denetimin konusu değil
  });

  it('"satır yok" ile "bilinen düşük dakika" ayrı sayılır; bilinmeyen dakika sıfır SAYILMAZ; eski sezon kanıtı ve CA artışı işaretlenir', async () => {
    const D = await yukle('dusuk-dakika');
    const { dok, sonuc } = kur();
    sonuc[0]!.yeni = { caOnce: 150, caYeni: 152 };
    const r = D.dusukDakikaKur({ sonuc, dok });
    const bul = (k: string) => r.satirlar.find((x: Modul) => x.oyunKimlik === k);
    expect(bul('syn:yuksekAz').dayanak).toEqual(expect.arrayContaining(['bilinen-dusuk-dakika', 'az-dakika-dusurme-yok', 'ca-arttirildi-api']));
    expect(bul('syn:yuksekYok').dayanak).toContain('son-3-sezonda-satir-yok');
    expect(bul('syn:yuksekYok').dakika1).toBeNull(); // 0 değil: bilinmiyor
    // yalnız 2023 satırı olan oyuncu: 2023 = 2800 dk (bilinen, eşiğin üstünde); 2024-25 satır yok → bilinmiyor, sıfır SAYILMAZ; eski sezon kanıtı ve bayat veri işaretlenir
    const eski = bul('syn:yuksekEski');
    expect([eski.dakika1, eski.dakika2, eski.dakika3]).toEqual([null, null, 2800]);
    expect(eski.dayanak).toEqual(expect.arrayContaining(['eski-sezon-kaniti', 'bayat-veri']));
    expect(eski.dayanak).not.toContain('bilinen-dusuk-dakika');
    expect(r.ozet.apiVerisiYok).toBe(1);
  });

  it('değer etkenleri raporlanır (dakika etkeni nötr, düzey/gelişim artışı); CSV ana ad sütunu ve denetim sütunları taşır, sıralıdır; girdi nesneleri DEĞİŞMEZ', async () => {
    const D = await yukle('dusuk-dakika');
    const { dok, sonuc } = kur();
    const once = JSON.stringify({ dok, sonuc });
    const r = D.dusukDakikaKur({ sonuc, dok });
    expect(JSON.stringify({ dok, sonuc })).toBe(once);
    const x = r.satirlar.find((q: Modul) => q.oyunKimlik === 'syn:yuksekAz');
    expect(x.dayanak).toEqual(expect.arrayContaining(['deger-dakika-etkeni-notr', 'deger-lig-duzeyi-artisi', 'deger-ana-kalem-pozitif']));
    const csv = D.dusukDakikaCsv(r.satirlar);
    expect(csv).toContain('satir-yok');
    // V8.1 (bilinçli değişiklik): rapor artık oyuncu adı taşır. Çözümleyici yokken (varsayılan) ana ad kurgusaldır; denetim sütunları sonda.
    // Eski beklenti ("CSV ad içermez") kullanıcının 'düşük dakika raporlarında da gerçek ad' isteğiyle çeliştiği için kaldırıldı; gerçek ad davranışı isimRaporDiger testinde.
    const ilk = csv.split('\n')[0]!;
    expect(ilk).toContain('oyunKimlik;ad;kulup');
    expect(ilk).toMatch(/kurgusal_ad;paket_kimligi;ad_kaynagi;kurgusal_kulup\s*$/);
    expect(csv).toContain('Sentetik Oyuncu yuksekAz');
    const degerler = r.satirlar.map((q: Modul) => q.deger);
    expect([...degerler].sort((a: number, b: number) => b - a)).toEqual(degerler);
  });
});
