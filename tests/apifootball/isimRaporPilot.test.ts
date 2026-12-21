/**
 * V8.1 gerçek isim: menü 7 (eşleştir + reyting), menü 8 (karşılaştırma), menü 19 (pilot raporu), menü 3/11 (pilot-100 raporu) çıktıları.
 * Sentetik oyun paketi + sentetik isim paketi (gerçek ad YOK). Eşleşmiş varlığın kurgusal adı ANA gösterimde (ad sütunu, terminal/HTML/CSV) geçmez,
 * sentetik "gerçek" ad geçer; mod kapalıyken ya da paket yokken kurgusal; paketi olmayan kayıt kurgusal kalır; saklanan JSON katmanları mod fark etmeksizin aynıdır.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { yukle, type Modul } from './araclar';
import { icerir, isimOrtamiKur, type IsimOrtami } from './isimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
let o: IsimOrtami;
const g: Record<string, any> = {}; // mod → çıktılar

const oku = (klasor: string, ...yol: string[]) => readFileSync(join(klasor, ...yol), 'utf8');
/** Statik HTML (gömülü JSON betikleri hariç): kullanıcının doğrudan gördüğü kısım. */
const gorunenHtml = (h: string) => h.replace(/<script type="application\/json"[^>]*>[\s\S]*?<\/script>/g, '').replace(/<script>[\s\S]*?<\/script>/g, '');
/** Gömülü JSON satırları (istemci tablosunun veri kaynağı): g0, g1… */
const gomuluSatirlar = (h: string): any[] => [...h.matchAll(/<script type="application\/json" id="g\d+">([\s\S]*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1]!.replace(/\\u003c/g, '<').replace(/\\u003e/g, '>').replace(/\\u0026/g, '&')));

async function uret(env: NodeJS.ProcessEnv) {
  const R = await yukle('raporlar');
  const C = await yukle('cikti');
  const pilot = R.pilotRaporu({ env });
  const karsi = R.karsilastirmaRaporu({ env });
  C.pilot({ env });
  const k = env.API_FOOTBALL_DIR!;
  return {
    pilot, karsi,
    pilotHtml: oku(k, 'rapor', 'pilot.html'), pilotCsv: oku(k, 'rapor', 'pilot.csv'),
    karsiHtml: oku(k, 'rapor', 'karsilastirma.html'), karsiCsv: oku(k, 'rapor', 'karsilastirma.csv'),
    p100Md: oku(k, 'pilot-100.md'), p100Csv: oku(k, 'pilot-100.csv'),
    caCsv: oku(k, 'rapor', 'ca-dokum.csv'), caHtml: oku(k, 'rapor', 'ca-dokum.html'),
  };
}

beforeAll(async () => {
  metinModul = await yukle('metin');
  o = await isimOrtamiKur();
  g.gercek = await uret(o.envGercek);
  g.kurgusal = await uret(o.envKurgusal);
}, 240_000);

const kurgusalAdlar = () => [...o.gercekOyuncu.keys()].map((k) => { const p = oyuncuBul(k); return `${p.first} ${p.last}`; });
const oyuncuBul = (key: string) => { for (const n of o.dok.nations) for (const l of n.leagues) for (const c of l.clubs) for (const p of c.players) if (p.key === key) return p; throw new Error(key); };
/** CSV'yi başlıkla sözlük satırlarına çevirir. */
let metinModul: Modul;
const csvOku = (csv: string) => (metinModul.csvOku as (c: string) => unknown)(csv);
const tablo = (csv: string): Record<string, string>[] => { const { baslik, satirlar } = csvOku(csv) as { baslik: string[]; satirlar: string[][] }; return satirlar.map((x) => Object.fromEntries(baslik.map((h, i) => [h, x[i] ?? '']))); };
const baslik = (csv: string): string[] => (csvOku(csv) as { baslik: string[] }).baslik;

describe('menü 19 pilot raporu (HTML + CSV)', () => {
  it('CSV: ad sütunu gerçek ad; kurgusal ad YALNIZ son denetim sütununda; eşleşmeyen kurgusal kalır', () => {
    const satirlar = tablo(g.gercek.pilotCsv);
    expect(satirlar.length).toBeGreaterThan(100);
    const bas = baslik(g.gercek.pilotCsv);
    expect(bas.slice(-4)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup']);
    let gercekSayisi = 0;
    for (const s of satirlar) {
      const key = s.paket_kimligi!;
      if (o.gercekOyuncu.has(key)) {
        expect(s.ad).toBe(o.gercekOyuncu.get(key));
        expect(s.ad_kaynagi).toBe('gercek');
        expect(s.kurgusal_ad).toBe(`${oyuncuBul(key).first} ${oyuncuBul(key).last}`);
        gercekSayisi++;
      } else {
        expect(s.ad_kaynagi).toBe('kurgusal');
        expect(s.ad).toBe(s.kurgusal_ad); // eşleşmeyene gerçek ad uydurulmaz
      }
      const k = s.kulup!;
      if (o.gercekKulup.has(s.kurgusal_kulup!)) expect(k).toBe(o.gercekKulup.get(s.kurgusal_kulup!));
      else expect(k).toBe(s.kurgusal_kulup); // paketsiz kulüp kurgusal
    }
    expect(gercekSayisi).toBeGreaterThan(50);
    // Ana sütunlarda (kurgusal_* denetim sütunları hariç) hiçbir eşleşmiş kurgusal ad geçmez.
    for (const s of satirlar) for (const [kol, deger] of Object.entries(s)) {
      if (kol === 'kurgusal_ad' || kol === 'paket_kimligi' || kol === 'kurgusal_kulup') continue;
      for (const ad of kurgusalAdlar()) if (o.gercekOyuncu.has(s.paket_kimligi!)) expect(icerir(deger, ad), `${kol}: ${deger}`).toBe(false);
    }
  });

  it('HTML: görünen (statik) kısımda eşleşmiş kurgusal oyuncu/kulüp adı YOK; gerçek ad ve kulüp var; gömülü satırlarda ad = gerçek ad, kurgusal ad denetim alanında', () => {
    const gor = gorunenHtml(g.gercek.pilotHtml);
    for (const k of o.gercekKulupAdlari) expect(gor.includes(k) || g.gercek.pilotHtml.includes(k)).toBe(true);
    for (const [pk] of o.gercekKulup) expect(icerir(gor, pk), `kulüp ${pk}`).toBe(false);
    for (const ad of kurgusalAdlar()) expect(icerir(gor, ad), ad).toBe(false);
    const satirlar = gomuluSatirlar(g.gercek.pilotHtml);
    expect(satirlar.length).toBeGreaterThan(100);
    for (const s of satirlar) {
      if (o.gercekOyuncu.has(s.paketKimligi)) { expect(s.ad).toBe(o.gercekOyuncu.get(s.paketKimligi)); expect(s.adKaynagi).toBe('gercek'); expect(s.kurgusalAd).toBeTruthy(); }
      else { expect(s.ad).toBe(s.kurgusalAd); expect(s.adKaynagi).toBe('kurgusal'); }
    }
    // Arama kutusu kurgusal adı da kabul eder (kullanıcı eski adla da arayabilsin).
    expect(g.gercek.pilotHtml).toContain("(x.kurgusalAd||'')");
    // Başlık etiketleri artık "Oyun adı" değil (ana ad gerçek olabilir).
    expect(g.gercek.pilotHtml).not.toContain('Oyun adı');
  });

  it('eşleşmeyen oyuncu tablosunda: gerçek isimli kulüpte oyuncu kurgusal ad (paketi yok), kulüp adı gerçek; paketsiz kulüp kurgusal', () => {
    const em = g.gercek.pilot; // özet; eşleşmeyen tablo HTML'de
    expect(em.eslesmeyenOyun).toBeGreaterThan(0);
    const gor = gorunenHtml(g.gercek.pilotHtml);
    const bolum = gor.slice(gor.indexOf('Eşleşmeyen oyun oyuncuları'));
    expect(bolum).toContain('Eşleşmeyen oyun oyuncuları');
    for (const k of o.gercekKulup.keys()) expect(icerir(bolum, k)).toBe(false);
  });

  it('mod KAPALI (kurgusal): ana gösterim kurgusal ad ve kulüp, gerçek (sentetik) ad hiçbir yerde yok', () => {
    const satirlar = tablo(g.kurgusal.pilotCsv);
    for (const s of satirlar) {
      expect(s.ad).toBe(s.kurgusal_ad);
      expect(s.ad_kaynagi).toBe('kurgusal');
      expect(s.kulup).toBe(s.kurgusal_kulup);
    }
    for (const gad of o.gercekOyuncu.values()) { expect(g.kurgusal.pilotCsv).not.toContain(gad); expect(g.kurgusal.pilotHtml).not.toContain(gad); }
    for (const gk of o.gercekKulupAdlari) { expect(g.kurgusal.pilotCsv).not.toContain(gk); expect(g.kurgusal.pilotHtml).not.toContain(gk); }
  });

  it('paket yok: kurgusal ad, hata yok', async () => {
    const R = await yukle('raporlar');
    const r = R.pilotRaporu({ env: o.envPaketsiz });
    expect(r.oyuncu).toBeGreaterThan(100);
    const s = tablo(oku(o.klasor, 'rapor', 'pilot.csv'));
    for (const x of s) { expect(x.ad).toBe(x.kurgusal_ad); expect(x.ad_kaynagi).toBe('kurgusal'); }
    await uret(o.envGercek); // sonraki testler için raporu gerçek modda yeniden yaz
  });
});

describe('menü 8 karşılaştırma raporu', () => {
  it('CSV ve HTML: gerçek mod = gerçek ad/kulüp ana gösterim; gruplar gerçek kulüp adıyla; kurgusal ad yalnız denetim alanında', () => {
    const satirlar = tablo(g.gercek.karsiCsv);
    expect(satirlar.length).toBeGreaterThan(100);
    for (const s of satirlar) {
      if (o.gercekOyuncu.has(s.paket_kimligi!)) expect(s.ad).toBe(o.gercekOyuncu.get(s.paket_kimligi!));
      else expect(s.ad).toBe(s.kurgusal_ad);
    }
    const gor = gorunenHtml(g.gercek.karsiHtml);
    for (const [pk, gk] of o.gercekKulup) { expect(icerir(gor, pk), pk).toBe(false); expect(g.gercek.karsiHtml).toContain(gk); }
    for (const ad of kurgusalAdlar()) expect(icerir(gor, ad)).toBe(false);
    const meta = JSON.parse(g.gercek.karsiHtml.match(/<script type="application\/json" id="meta">([\s\S]*?)<\/script>/)![1]);
    const grupAdlari = meta.gruplar.map((x: any) => x.ad).join('|');
    for (const pk of o.gercekKulup.keys()) expect(grupAdlari).not.toContain(pk);
    expect(grupAdlari).toContain(o.paketsizKulup); // paketsiz kulüp kurgusal
  });
  it('mod kapalı: kurgusal', () => {
    for (const gad of o.gercekOyuncu.values()) expect(g.kurgusal.karsiCsv).not.toContain(gad);
    const meta = JSON.parse(g.kurgusal.karsiHtml.match(/<script type="application\/json" id="meta">([\s\S]*?)<\/script>/)![1]);
    expect(meta.gruplar.map((x: any) => x.ad).join('|')).toContain('Klub Alfa');
  });
});

describe('menü 3/11 pilot-100 raporu (cikti.mjs pilot)', () => {
  it('markdown ve CSV: oyuncu ve kulüp ana ad gerçek; kurgusal ad yalnız denetim sütunlarında', () => {
    const bas = baslik(g.gercek.p100Csv);
    expect(bas.slice(-4)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi', 'kurgusal_kulup']);
    const satirlar = tablo(g.gercek.p100Csv);
    expect(satirlar.length).toBeGreaterThan(10);
    let gercek = 0;
    for (const s of satirlar) {
      if (o.gercekOyuncu.has(s.paket_kimligi!)) { expect(s.ad).toBe(o.gercekOyuncu.get(s.paket_kimligi!)); expect(s.ad_kaynagi).toBe('gercek'); gercek++; }
      else expect(s.ad).toBe(s.kurgusal_ad);
      if (o.gercekKulup.has(s.kurgusal_kulup!)) expect(s.kulup).toBe(o.gercekKulup.get(s.kurgusal_kulup!));
    }
    expect(gercek).toBeGreaterThan(0);
    for (const ad of kurgusalAdlar()) expect(icerir(g.gercek.p100Md, ad), ad).toBe(false);
    for (const pk of o.gercekKulup.keys()) expect(icerir(g.gercek.p100Md, pk), pk).toBe(false);
    expect([...o.gercekOyuncu.values()].some((gad) => g.gercek.p100Md.includes(gad))).toBe(true);
  });
  it('mod kapalı: kurgusal', () => {
    for (const gad of o.gercekOyuncu.values()) { expect(g.kurgusal.p100Md).not.toContain(gad); expect(g.kurgusal.p100Csv).not.toContain(gad); }
    expect(g.kurgusal.p100Md).toContain('Klub Alfa');
  });
});

describe('CA dökümü (menü 7 sonrası ca-dokum.csv/html)', () => {
  it('ad sütunu gerçek ad (eşleşmişse), denetim sütunları sonda; HTML başlıkları gerçek ad', () => {
    const bas = baslik(g.gercek.caCsv);
    expect(bas.slice(-3)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi']);
    const satirlar = tablo(g.gercek.caCsv);
    expect(satirlar.length).toBeGreaterThan(0);
    for (const s of satirlar) {
      if (o.gercekOyuncu.has(s.paket_kimligi!)) expect(s.ad).toBe(o.gercekOyuncu.get(s.paket_kimligi!));
      else expect(s.ad).toBe(s.kurgusal_ad);
    }
    for (const ad of kurgusalAdlar()) expect(icerir(g.gercek.caHtml, ad), ad).toBe(false);
    for (const gad of o.gercekOyuncu.values()) expect(g.kurgusal.caCsv).not.toContain(gad);
  });
});

describe('saklanan veri değişmez (mod/paket fark etmez)', () => {
  it('esleme.json ve reyting-sonuc.json: gerçek mod, kurgusal mod ve paketsiz çalıştırmada ad/kimlik alanları aynı (kurgusal paket adları saklı kalır)', async () => {
    const sakla = (k: string) => {
      const e = JSON.parse(oku(k, 'esleme.json')); delete e.tarih;
      const r = JSON.parse(oku(k, 'reyting-sonuc.json'));
      return { e, r };
    };
    const once = sakla(o.klasor);
    // Raporlar gerçek modda yeniden üretilince kayıt dosyaları değişmemiş olmalı.
    await uret(o.envGercek);
    const sonra = sakla(o.klasor);
    expect(sonra.e).toEqual(once.e);
    expect(JSON.stringify(sonra.r)).toBe(JSON.stringify(once.r));
    // Saklanan adlar kurgusal paket adıdır (gerçek ad dosyaya yazılmaz).
    const ham = oku(o.klasor, 'reyting-sonuc.json') + oku(o.klasor, 'esleme.json');
    for (const gad of o.gercekOyuncu.values()) expect(ham).not.toContain(gad);
    for (const gk of o.gercekKulupAdlari) expect(ham).not.toContain(gk);
    // Eşleştirmeyi gerçek modda yeniden çalıştırmak (CSV'ler değişir) esleme.json'u değiştirmez.
    (await yukle('eslestir')).eslestir({ env: o.envGercek });
    const e2 = JSON.parse(oku(o.klasor, 'esleme.json')); delete e2.tarih;
    expect(e2).toEqual(once.e);
    for (const gad of o.gercekOyuncu.values()) expect(oku(o.klasor, 'esleme.json')).not.toContain(gad);
  });
});
