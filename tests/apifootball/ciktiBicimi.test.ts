/**
 * Bütün CSV yazıcıları aynı Excel biçimini kullanır (UTF-8 BOM, ";" ayırıcı, CRLF); `jsonOku` BOM'u atar; eşleştirme CSV'lerinde
 * API adı tam ad olarak ve API tarafının nedeni iki ayrı etiketle yazılır. Sentetik (uydurma) adlar.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { atomikYazTest } from './yardimci';
import { egriDolgusuEkle, gecici, yukle } from './araclar';
import { sahteHamYaz } from './sentetikHam';

const excelBicimi = (metin: string) => {
  expect(metin.startsWith('\uFEFF')).toBe(true);
  expect(metin.endsWith('\r\n')).toBe(true);
  expect(metin.replaceAll('\r\n', '')).not.toContain('\n'); // yalnız CRLF
  const ilk = metin.slice(1).split('\r\n')[0]!;
  expect(ilk.split(';').length).toBeGreaterThan(1); // ";" ayırıcı
  expect(ilk).not.toContain(',');
};

describe('ortak.mjs jsonOku', () => {
  it('BOM\'lu JSON dosyasını okur (PowerShell/Excel BOM ekler); yoksa ve bozuksa varsayılan', async () => {
    const { jsonOku } = await yukle('ortak');
    const kl = gecici();
    writeFileSync(join(kl, 'a.json'), `\uFEFF${JSON.stringify({ x: 1 })}`);
    writeFileSync(join(kl, 'b.json'), JSON.stringify({ y: 2 }));
    writeFileSync(join(kl, 'c.json'), '\uFEFF{bozuk');
    expect(jsonOku(join(kl, 'a.json'), null)).toEqual({ x: 1 });
    expect(jsonOku(join(kl, 'b.json'), null)).toEqual({ y: 2 });
    expect(jsonOku(join(kl, 'c.json'), 'v')).toBe('v');
    expect(jsonOku(join(kl, 'yok.json'), 'v')).toBe('v');
  });
});

describe('CSV yazıcıları: tek biçim', () => {
  it('kulüp elle çözüm, isim raporu, CA dökümü, değer denetimi ve mükerrer denetimi Excel biçimindedir', async () => {
    const kimlik = await yukle('kimlik');
    const kl = gecici();
    kimlik.eslesmeyenYaz(kl, { kulupler: { k: { anahtar: 'k', durum: 'supheli', neden: 'n', paketKulup: 'Klub; Ek', adaylar: [], ulkeKodu: 'TUR', kademe: 1, sehir: 'Yan' } } });
    const ek = readFileSync(join(kl, 'eslesmeyen-kulupler.csv'), 'utf8');
    excelBicimi(ek);
    expect(ek).toContain('"Klub; Ek"'); // ayırıcı içeren hücre alıntılanır

    const isim = await yukle('isim-paketi');
    excelBicimi(isim.raporCsv([{ tur: 'oyuncu', anahtar: 'h1', durum: 'yazildi', neden: '', ad: 'Ad Soyad', paketAd: '', ulke: '', kademe: '' }]));

    const ca = await yukle('ca-dokum');
    excelBicimi(ca.caDokumCsv([{ oyunKimlik: 'x', ad: 'Ad Soyad', mevki: 'M', caHamFark: 0, paylarToplami: 0, mevkiDegisimi: null, ozellikler: [{ ozellik: 'passing', once: 10, sonra: 9, metrikler: [] }] }]));

    const dd = await yukle('deger-denetim');
    excelBicimi(dd.degerDenetimCsv([{ oyunKimlik: 'x', ad: 'Ad', maas: { kaynak: 'tahmin' }, etkenLn: {} }]));

    const mk = await yukle('mukerrer');
    const kl2 = gecici();
    mk.mukerrerDenetimiYaz({ gruplar: [{ tur: 't', karar: 'k', kayitlar: [{ oyuncu: 'o', sezon: 2025, ligId: 1, dakika: 90, kaynaklar: ['a', 'b'] }] }] }, kl2);
    excelBicimi(readFileSync(join(kl2, 'rapor', 'mukerrer-denetim.csv'), 'utf8'));
  });

  it('eşleştirme CSV\'leri: BOM, ";", CRLF; API adı tam ad; API tarafı nedeni iki ayrı etiket (eski "oyunda-karsiligi-yok" etiketi yok)', async () => {
    const klasor = gecici();
    await sahteHamYaz(klasor);
    const oyuncu = (takim: number, i: number) => ({
      key: `tur:t${takim}-${i}`, first: 'Ad', last: `Soyad${takim}y${i}`, line: i % 2 ? 'M' : 'F', pos: null, alt: [], nat: 'TUR', born: 2006 - (i % 15), bd: '03-04', no: null,
      givenAttrs: [], profBasis: null, imported: [], game: { attrs: Array.from({ length: 53 }, () => 100), ca: 100, pa: 150 },
    });
    const takimlar = [10011, 10012, 10013].map((t, i) => ({ name: `Takym 1001-${i + 1}`, players: Array.from({ length: 12 }, (_, j) => oyuncu(t, j + 1)) }));
    atomikYazTest(join(klasor, 'oyun-paketi.json'), egriDolgusuEkle({
      startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, gameMatched: 36, total: 36,
      nations: [{ code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'x', clubs: takimlar }] }],
    }));
    const { eslestir } = await yukle('eslestir');
    eslestir({ env: { API_FOOTBALL_DIR: klasor } });
    const em = readFileSync(join(klasor, 'eslesmeyen.csv'), 'utf8');
    excelBicimi(em);
    excelBicimi(readFileSync(join(klasor, 'inceleme.csv'), 'utf8'));
    expect(em).not.toContain('oyunda-karsiligi-yok');
    const apiSatirlari = em.slice(1).split('\r\n').filter((s) => s.startsWith('api;'));
    for (const s of apiSatirlari) expect(s).toMatch(/api-guncel-kadroda-pakette-baslangic-kadrosunda-yok|yalniz-gecmis-sezon-oyuncusu-guncel-kadroda-degil/);
  });

  it('eşleştirme: API oyuncusunun görünen adı firstname/lastname\'den tam ad; tek sözcüklü ad olduğu gibi; belirlenemezse API name', async () => {
    const { apiGorunenAd } = await yukle('eslestir');
    expect(apiGorunenAd({ name: 'A. Soyadx', first: 'Adx Bdx', last: 'Soyadx' })).toBe('Adx Soyadx');
    expect(apiGorunenAd({ name: 'Tekadx', first: 'Adx', last: 'Bsoyad' })).toBe('Tekadx');
    expect(apiGorunenAd({ name: 'A. Soyadx', first: null, last: null })).toBe('A. Soyadx');
    expect(apiGorunenAd({ name: '', first: 'Adx', last: 'Soyadx' })).toBe('Adx Soyadx');
  });
});
