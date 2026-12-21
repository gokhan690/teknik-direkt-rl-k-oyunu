/**
 * Menü 12 (kulüp inceleme) ve menü 13 (karar içe aktarma): gösterilen kulüp adı merkezi isim çözümleyiciden geçer; eşleştirme/inceleme mantığı, anahtarlar
 * ve karar dosyası DEĞİŞMEZ. Sentetik dünya (kimlikDunya) + sentetik isim paketi; gerçek ad yoktur.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';
import { kimlikDunyaKur } from './kimlikDunya';
import { atomikYazTest } from './yardimci';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function dunya() {
  const d = kimlikDunyaKur();
  const klasor = gecici();
  atomikYazTest(join(klasor, 'oyun-paketi.json'), d.dok);
  const isim = gecici();
  const env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: 'http://ornek.invalid/', API_FOOTBALL_DIR: klasor, API_FOOTBALL_ISIM: isim } as any;
  let saat = Date.UTC(2026, 11, 18, 10);
  const ortak = { env, fetchImpl: d.fetchImpl as any, uyku: async (ms: number) => { saat += ms; }, simdi: () => saat };
  const { dogrula } = await yukle('dogrula');
  await dogrula({ ...ortak, kapsam: 'tum', log: () => {} });
  const kim = await yukle('kimlik');
  await kim.kimlikCozumle({ ...ortak, evet: true, soru: async () => '0', log: () => {} });
  return { d, klasor, env, isim };
}

describe('menü 12/13: kulüp adı gösterimi', () => {
  it('çözülmemiş kulüp için paket kaydı yoksa kurgusal ad kalır (ad uydurulmaz); kayıt varsa gerçek ad gösterilir; anahtar ve aday mantığı aynıdır', async () => {
    const t = await dunya();
    const inc = await yukle('kulup-inceleme');
    const P = await yukle('isim-paketi');
    const taban = inc.incelemeKur({ env: t.env, enCokAday: 3 });
    expect(taban.satirlar.length).toBeGreaterThan(0);
    for (const s of taban.satirlar) expect(s.ad).toBe(s.kurgusalAd); // paket yok: kurgusal
    const hedef = taban.satirlar[0];
    // Sentetik paket: yalnız birinci satırın kulübü için kayıt var
    const paket = { surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: '2026-12-20', oyuncular: {}, kulupler: { [P.kulupAnahtari(hedef.ulke, hedef.kurgusalAd)]: { ad: 'Sentetik Gercek Ad' } }, hocalar: {}, ligler: {}, kupalar: {} };
    writeFileSync(join(t.isim, 'gercek-isimler.json'), JSON.stringify(paket));
    const gercek = inc.incelemeKur({ env: t.env, enCokAday: 3 });
    expect(gercek.satirlar.map((s: any) => s.anahtar)).toEqual(taban.satirlar.map((s: any) => s.anahtar));
    expect(gercek.satirlar.map((s: any) => s.adaylar.map((a: any) => a.id))).toEqual(taban.satirlar.map((s: any) => s.adaylar.map((a: any) => a.id)));
    expect(gercek.satirlar[0].ad).toBe('Sentetik Gercek Ad');
    expect(gercek.satirlar[0].kurgusalAd).toBe(hedef.kurgusalAd);
    for (const s of gercek.satirlar.slice(1)) expect(s.ad).toBe(s.kurgusalAd); // eşleşmeyene ad atanmaz
    const csv = inc.incelemeCsv(gercek.satirlar, 3);
    expect(csv).toContain('Sentetik Gercek Ad');
    expect(inc.incelemeHtml(gercek.satirlar)).toContain('Sentetik Gercek Ad');
    // mod kapalı: kurgusal
    const kapali = inc.incelemeKur({ env: t.env, enCokAday: 3, isimModu: 'kurgusal' });
    expect(kapali.satirlar[0].ad).toBe(hedef.kurgusalAd);
    // menü 13: özet metni gerçek adı kullanır; karar (anahtar → aday) aynı doğrulanır
    const aday = gercek.satirlar.find((s: any) => s.adaylar.length > 0 && s.anahtar === hedef.anahtar) ?? hedef;
    if (aday.adaylar.length > 0) {
      const dosya = join(t.klasor, 'kararlar.csv');
      writeFileSync(dosya, `\ufeffanahtar;karar\r\n${aday.anahtar};${aday.adaylar[0].id}\r\n`);
      const d = inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8'), listedeOlmayanOnayla: true });
      const dk = inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8'), listedeOlmayanOnayla: true, isimModu: 'kurgusal' });
      expect([...d.kabul, ...d.reddedilen].map((x: any) => x.anahtar)).toEqual([...dk.kabul, ...dk.reddedilen].map((x: any) => x.anahtar));
      expect(d.kabul.map((x: any) => x.id)).toEqual(dk.kabul.map((x: any) => x.id));
      if (d.kabul.length > 0) { expect(inc.ozetMetni(d)).toContain('Sentetik Gercek Ad'); expect(inc.ozetMetni(dk)).toContain(hedef.kurgusalAd); }
    }
  });
});
