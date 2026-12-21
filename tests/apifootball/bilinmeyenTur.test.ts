/**
 * Yarışma türü bilinmeyen satırlar: raporda ve status'ta GÖRÜNÜR uyarı (sayılar + tek sorgulu çözüm), pilot raporuna gömülü CA dökümü.
 * Sentetik (uydurma) veri; gerçek ad yok.
 */
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { pilotSentetikKur } from './pilotSentetik';

/* eslint-disable @typescript-eslint/no-explicit-any */
const satir = (ad: string, istatistik: any[]) => ({ ad, apiAd: `${ad} Gerçek`, istatistik });
const r = (tur: string, min: number, ligId: number, kullanildi = true) => ({ tur, min, ligId, lig: `Yarışma ${ligId}`, kullanildi });

describe('bilinmeyenTurOzeti', () => {
  it('yalnız tür bilinmeyen ve hesaba giren satırları sayar; oyuncu, dakika, yarışma toplamı', async () => {
    const { bilinmeyenTurOzeti } = await yukle('rapor-veri');
    const o = bilinmeyenTurOzeti([
      satir('Oyuncu A', [r('lig', 900, 1), r('bilinmiyor', 300, 77), r('bilinmiyor', 200, 78)]),
      satir('Oyuncu B', [r('bilinmiyor', 450, 77)]),
      satir('Oyuncu C', [r('lig', 1000, 1), r('bilinmiyor', 999, 79, false)]), // hesaba girmeyen: sayılmaz
      satir('Oyuncu D', []),
    ]);
    expect(o.oyuncu).toBe(2);
    expect(o.dakika).toBe(950);
    expect(o.yarisma).toBe(2);
    expect(o.liste.map((x: any) => x.ad)).toEqual(['Oyuncu A', 'Oyuncu B']); // dakikaya göre azalan: 500, 450
  });

  it('metin: yarışma, oyuncu, dakika ve tek sorgulu çözüm adı; yoksa null', async () => {
    const { bilinmeyenTurOzeti, bilinmeyenTurMetni } = await yukle('rapor-veri');
    expect(bilinmeyenTurMetni(bilinmeyenTurOzeti([satir('X', [r('lig', 90, 1)])]))).toBeNull();
    const m = bilinmeyenTurMetni(bilinmeyenTurOzeti([satir('X', [r('bilinmiyor', 120, 5)])]));
    expect(m).toContain('1 yarışmanın TÜRÜ bilinmiyor');
    expect(m).toContain('1 oyuncunun 120 dakikası');
    expect(m).toContain('lig-turleri');
    expect(m).toContain('atılmadı');
  });

  it('HTML bölümü: belirgin uyarı kutusu, sayılar ve komut; yoksa boş', async () => {
    const { bilinmeyenTurOzeti } = await yukle('rapor-veri');
    const { bilinmeyenTurBolumu } = await yukle('rapor-html');
    expect(bilinmeyenTurBolumu(bilinmeyenTurOzeti([]))).toBe('');
    const h = bilinmeyenTurBolumu(bilinmeyenTurOzeti([satir('Oyuncu <A>', [r('bilinmiyor', 300, 77)])]));
    expect(h).toContain('class="uyari"');
    expect(h).toContain('id="bilinmeyen-tur"');
    expect(h).toContain('lig-turleri');
    expect(h).toContain('&lt;A&gt;'); // kaçışlı
  });
});

describe('status: bilinmeyen tür satırı', () => {
  it('pilot-ozet.json bilinmeyenTur taşıyorsa durum metninde görünür; taşımıyorsa yok', async () => {
    const { durumOzeti, durumMetni } = await yukle('calistir');
    const kl = gecici();
    const env = { API_FOOTBALL_DIR: kl, API_FOOTBALL_YEREL: gecici() };
    expect(durumMetni(durumOzeti({ env }))).not.toContain('türü bilinmiyor');
    const { pilotOzetYaz } = await yukle('pilot-hedef');
    pilotOzetYaz(kl, { karsilandi: true, eslesen: 5, hesaplanan: 5, enAz: 5, eksik: 0, oyunVerisiYok: 0, yetersizVeri: 0 }, '2026-12-18', { bilinmeyenTur: { oyuncu: 3, dakika: 1234, yarisma: 2 } });
    const m = durumMetni(durumOzeti({ env }));
    expect(m).toContain('2 yarışmanın türü bilinmiyor (3 oyuncu, 1234 dk');
    expect(m).toContain('lig-turleri (1 sorgu)');
  });
});

describe('pilot raporu: gömülü CA dökümü', () => {
  let klasor: string;
  let html: string;
  beforeAll(async () => {
    klasor = gecici();
    const yerel = gecici();
    await pilotSentetikKur(klasor);
    const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
    (await yukle('eslestir')).eslestir({ env });
    (await yukle('cikti')).reytingHesapla({ env });
    (await yukle('raporlar')).pilotRaporu({ env });
    html = readFileSync(join(klasor, 'rapor', 'pilot.html'), 'utf8');
  }, 120_000);

  it('katlanmış CA bölümü + tam döküme bağlantı; ca-dokum.html/.csv yazılır; bilinmeyen tür yoksa yanlış alarm yok', () => {
    expect(html).toContain('id="ca-dokum"');
    expect(html).toContain('href="ca-dokum.html"');
    expect(existsSync(join(klasor, 'rapor', 'ca-dokum.html'))).toBe(true);
    expect(existsSync(join(klasor, 'rapor', 'ca-dokum.csv'))).toBe(true);
    expect(html).not.toContain('id="bilinmeyen-tur"');
  });
});
