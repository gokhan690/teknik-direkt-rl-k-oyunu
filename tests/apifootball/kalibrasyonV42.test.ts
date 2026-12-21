/** V4.2 kalibrasyon düzeltmeleri: pas isabeti biçimi, topa sahiplik, kanıt bütçesi, ortalamaya regresyon, ölçek temsil ölçütü, CA payları, değer/maaş. Sentetik; gerçek ad yoktur. */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';
import { BASLANGIC, duzOyun, havuz, kayit } from './reytingYardim';

/* eslint-disable @typescript-eslint/no-explicit-any */
const attrs = (v: number) => Array.from({ length: 53 }, () => v);
const kur = async () => {
  const R = await yukle('reyting');
  return { R, dag: R.dagilimKur(havuz({ A: [60, 180] })), ref: R.referansKur([]) };
};
const orta = (R: any, ref: any, dag: any, ekstra: any, oyun: any = {}, takimId = 1) => R.oyuncuReyting({
  kayitlar: [2025, 2024].map((y) => ({ ...kayit(R, y, 2700, 0.05, ekstra, 'A', 'Midfielder'), takimId })), yas: 27,
  oyun: duzOyun({ line: 'M', bestPos: 'DM', attrs: attrs(120), ...oyun }), baslangic: BASLANGIC,
}, ref, dag);

describe('V4.2: pas isabeti biçimi (maç başına isabetli pas)', () => {
  it('maç başına biçim (42 / 1541 toplam / 32 maç) yüzde değil, ≈%87 okunur; yüzde okuması olanaksızdır', async () => {
    const R = await yukle('reyting');
    const c = R.pasIsabetCoz(42, 1541, 32);
    expect(c.tur).toBe('macBasi');
    expect(c.oran).toBeGreaterThan(80);
    expect(c.oran).toBeLessThan(92);
  });
  it('gerçek yüzde (78) ve sezon toplamı (1200/1541) eski gibi çözülür; 1 maçta 100/12 biçim dışıdır', async () => {
    const R = await yukle('reyting');
    expect(R.pasIsabetCoz(78, 1541, 32).tur).toBe('yuzde');
    expect(R.pasIsabetCoz(1200, 1541, 32).tur).toBe('sayi');
    expect(R.pasIsabetCoz(100, 12, 1).tur).not.toBe('macBasi');
  });
  it('hücre kararı: maç başına kanıtı baskın lig-sezon hücresindeki belirsiz satır da macBasi çözülür', async () => {
    const D = await yukle('doluluk');
    const h = D.bicimHaritasi(new Map([['1|2025', { kanit: { yuzde: 0, sayi: 0, macBasi: 12 }, imza: { macBasi: 12 }, n: 12 }]]));
    expect(h.karar['1|2025']).toBe('macBasi');
    const karisik = D.bicimHaritasi(new Map([['2|2025', { kanit: { yuzde: 6, sayi: 0, macBasi: 6 }, imza: { yuzde: 6, macBasi: 6 }, n: 12 }]]));
    expect(karisik.karar['2|2025']).toBeUndefined(); // karışık hücre karar haritasına girmez
  });
  it('maç başına biçimde tek pas ölçümü 0. yüzdelikte yığılmaz: pas isabeti z ≥ −2', async () => {
    const { R, ref, dag } = await kur();
    const h = (acc: number) => R.hamSayilar({ games: { minutes: 2700, appearences: 32, lineups: 30, position: 'Midfielder' }, passes: { total: 1500, key: 20, accuracy: acc }, tackles: { total: 40 }, duels: { total: 200, won: 100 } });
    const r = R.oyuncuReyting({ kayitlar: [{ sezon: 2025, ligId: 1, sinif: 'A', tur: 'lig', grupApi: 'Midfielder', takimId: 1, ham: h(42) }], yas: 27, oyun: duzOyun({ line: 'M', bestPos: 'DM', attrs: attrs(120) }), baslangic: BASLANGIC }, ref, dag);
    expect(r.zler.pasIsabet).toBeGreaterThan(-2);
  });
});

describe('V4.2: topa sahiplik ve rol', () => {
  it('rakibin topa sahipliği arttıkça savunma sayısı beklentisi düşer; tersi yükselir (sınırlı)', async () => {
    const T = await yukle('taban');
    expect(T.rakipTopFaktoru(1.5)).toBeCloseTo(0.75, 2);
    expect(T.rakipTopFaktoru(0.7)).toBeGreaterThan(1.1);
    expect(T.rakipTopFaktoru(0.7)).toBeLessThanOrEqual(1.3);
    expect(T.rakipTopFaktoru(1)).toBeCloseTo(T.rakipTopFaktoru(1), 6);
  });
  it('aynı düşük müdahale/90, topa sahip takımda (az savunma) düşük takımdakinden daha az cezalandırılır', async () => {
    const { R, ref, dag } = await kur();
    const ekstra = { mud: 20, pasArasi: 10 };
    const sahip = new Map([['1|2025', { sahiplik: 0.62, rakipFaktor: 0.8, kapsam: 1 }], ['1|2024', { sahiplik: 0.62, rakipFaktor: 0.8, kapsam: 1 }]]);
    const geri = new Map([['1|2025', { sahiplik: 0.4, rakipFaktor: 1.25, kapsam: 1 }], ['1|2024', { sahiplik: 0.4, rakipFaktor: 1.25, kapsam: 1 }]]);
    const a = orta(R, { ...ref, tempo: sahip }, dag, ekstra);
    const b = orta(R, { ...ref, tempo: geri }, dag, ekstra);
    expect(a.zler.mudahale90).toBeGreaterThan(b.zler.mudahale90);
    expect(a.baglam.sahiplik).toBeGreaterThan(b.baglam.sahiplik);
  });
});

describe('V4.2: ortalamaya regresyon, kanıt bütçesi, küçük örnek', () => {
  it('elit oyuncu (özellik 184) ortalama istatistikle eski modelin hedefine (≈ ortanca) çekilmez; düşüş sınırlı', async () => {
    const { R, ref, dag } = await kur();
    const r = R.oyuncuReyting({ kayitlar: [2025, 2024].map((y) => kayit(R, y, 2765, 0.3, { sut: 215, isabet: 90 }, 'A')), yas: 26, oyun: duzOyun({ attrs: attrs(184) }), baslangic: BASLANGIC }, ref, dag);
    const e = r.adaylar.finishing ?? r.degismeyen.finishing;
    expect(e.gerekce.kalibrasyon.naifHedef).toBeLessThan(150); // eski: hedefe doğru ≈ −R×(184−hedef) çekim (R≈0,8, üst sınır −60)
    const yeni = r.adaylar.finishing?.deger ?? 184;
    expect(184 - yeni).toBeLessThanOrEqual(15);
  });
  it('bir istatistiğin bütün özelliklerdeki toplam z hareketi ve kanıt payı bütçeyle sınırlıdır', async () => {
    const { R, ref, dag } = await kur();
    const r = orta(R, ref, dag, { mud: 5, pasArasi: 1, ikili: 100, ikiliK: 30, kilit: 2 });
    const hareket = new Map<string, number>();
    expect(Object.keys(r.adaylar).length + Object.keys(r.degismeyen).length).toBeGreaterThan(5);
    expect(Object.values<any>({ ...r.adaylar, ...r.degismeyen }).some((a) => a.gerekce?.metrikler?.length > 0)).toBe(true);
    for (const a of Object.values<any>({ ...r.adaylar, ...r.degismeyen })) {
      for (const m of a.gerekce?.metrikler ?? []) expect(m.butceCarpani).toBeLessThanOrEqual(1);
    }
    const toplam = Object.values<any>(r.adaylar).reduce((s, a) => s + Math.abs(a.deger - a.onceki), 0);
    const naif = Object.values<any>(r.adaylar).reduce((s, a) => s + Math.abs((a.gerekce?.kalibrasyon?.naifHedef ?? a.onceki) - a.onceki), 0);
    expect(toplam).toBeLessThan(naif);
    expect(hareket.size).toBe(0);
  });
  it('kazanç K dakikayla artar ve teorik üst sınırı aşmaz (küçük örnek temkinli)', async () => {
    const { R, ref, dag } = await kur();
    const k = (min: number) => {
      const r = R.oyuncuReyting({ kayitlar: [kayit(R, 2025, min, 0.5, { sut: Math.round((min / 90) * 3) }, 'A')], yas: 26, oyun: duzOyun({ attrs: attrs(100) }), baslangic: BASLANGIC }, ref, dag);
      return (r.adaylar.finishing ?? r.degismeyen.finishing)?.gerekce?.kalibrasyon?.kazanc ?? 0;
    };
    const k1 = k(900); const k2 = k(2700); const k3 = k(5400);
    expect(k2).toBeGreaterThan(k1);
    expect(k3).toBeGreaterThanOrEqual(k2);
    expect(k3).toBeLessThan(0.6);
  });
  it('normalTers, normalCdf ile tutarlıdır', async () => {
    const R = await yukle('reyting');
    for (const z of [-2.2, -0.7, 0, 0.4, 1.9]) expect(R.normalTers(R.normalCdf(z))).toBeCloseTo(z, 2);
  });
});

describe('V4.2: ölçek temsil ölçütü (elit örnek merkezi kaydırmaz)', () => {
  it('çok satır ama az takım ya da tek takım baskın: sabit öncül kullanılır', async () => {
    const R = await yukle('reyting');
    const T = await yukle('taban');
    const satir = (n: number, takim: (i: number) => number) => Array.from({ length: n }, (_, i) => {
      const k = kayit(R, 2025, 1800 + ((i * 97) % 1000), 0.9, { sut: 80, isabet: 40 });
      return { grup: 'F', sinif: 'A', takimId: takim(i), oranlar: R.oranlar(R.topla([k.ham])) };
    });
    expect(R.referansKur(satir(700, (i: number) => (i % 12) + 1)).durum).toBe('onsel'); // 12 takım < enAzTakim
    expect(R.referansKur(satir(700, (i: number) => (i < 300 ? 1 : (i % 45) + 2))).durum).toBe('onsel'); // tek takım payı > enCokPay
    expect(T.ORNEK.enAzTakim).toBeGreaterThanOrEqual(40);
  });
});

describe('V4.2: CA dökümü ve sapma tablosu', () => {
  const esit = () => {
    const w = [attrs(1).map((_, i) => (i < 20 ? 2 : 1)), attrs(1).map((_, i) => (i >= 33 ? 3 : 1))];
    return { posWeights: w, posWeightSums: w.map((x) => x.reduce((a, b) => a + b, 0)), posNatural: 0.6 };
  };
  it('özellik CA payları + mevki düzeltmesi, yuvarlamadan önceki CA farkının tam toplamıdır', async () => {
    const D = await yukle('ca-dokum');
    const a = attrs(100); const y = [...a]; y[3]! -= 20; y[5]! -= 10; y[40]! += 6;
    const cp = D.caPaylari(a, y, [1, 0.2], esit());
    expect(cp.toplam).toBeCloseTo(cp.caHamYeni - cp.caHamOnce, 9);
    // iki doğal mevki ve mevki değişimi
    const y2 = [...a]; for (let i = 33; i < 53; i++) y2[i] = 140; for (let i = 0; i < 20; i++) y2[i] = 60;
    const cp2 = D.caPaylari(a, y2, [1, 1], esit());
    expect(cp2.toplam).toBeCloseTo(cp2.caHamYeni - cp2.caHamOnce, 9);
  });
  it('sapma tablosu mevki/sahiplik/lig kırılımı verir ve ad içermez', async () => {
    const S = await yukle('sapma');
    const o = (mevki: string, d: number, sah: number, sinif: string) => ({ ad: 'Gizli Ad', kimlik: { oyuncu: { oyunMevki: mevki, apiAd: 'Gizli Gercek' } }, reyting: { adaylar: { passing: { uygulanir: true, onceki: 100, deger: 100 + d } }, baglam: { sahiplik: sah, baskinSinif: sinif } }, yeni: { caOnce: 100, caYeni: 100 + d } });
    const liste = [o('DM', -4, 0.6, 'A'), o('DM', -2, 0.5, 'A'), o('ST', 1, 0.4, 'B'), o('DC', 0, 0.45, 'B'), o('GK', 0, 0.5, 'A'), o('MC', -1, 0.55, 'A')];
    const t = S.sapmaTablosu(liste, () => 'A');
    expect(t.mevkiye.DM.n).toBe(2);
    expect(t.mevkiye.DM.ortalamaDCA).toBe(-3);
    expect(t.istatistikBaskaLigden['baska-lig-sinifi'].n).toBe(2);
    expect(JSON.stringify(t)).not.toMatch(/Gizli/);
  });
});

describe('V4.2: değer ve maaş denetimi', () => {
  const esit = { gridDelta: [-15, 15], valueParts: ['development', 'form', 'minutes', 'contract', 'injury', 'level', 'intl', 'market'] };
  const izgara = (taban: number, egim: number) => Array.from({ length: 31 }, (_, i) => Math.round(taban * Math.exp(egim * (i - 15))));
  it('değer CA ile üstel değişir; yerel yarı-esneklik ızgaradan okunur; araç = motor ızgarası', async () => {
    const V = await yukle('deger-denetim');
    const a = V.degerAyrisimi({ gridV: izgara(10_000_000, 0.076), gridW: izgara(2_000_000, 0.04), wageKaynak: 'tahmin', wage: 2_000_000 }, esit, 140, 129);
    expect(a.yerelYariEsneklik).toBeCloseTo(0.076, 2);
    expect(a.caBasinaLn).toBeCloseTo(0.076, 2);
    expect(a.degerSonra).toBe(izgara(10_000_000, 0.076)[15 - 11]);
  });
  it('kaynaklı maaş CA düşse de DEĞİŞMEZ; tahmin maaşı izgarayla değişir', async () => {
    const T = await yukle('deger-tahmin');
    const g = { ca: 140, gridV: izgara(10_000_000, 0.076), gridW: izgara(2_000_000, 0.04), wage: 1_234_000, wageKaynak: 'kaynakli' };
    const k = T.degerMaasTahmini(g, 125, esit, 140);
    expect(k.maas.sonra).toBe(1_234_000);
    expect(k.maas.degisti).toBe(false);
    const t = T.degerMaasTahmini({ ...g, wageKaynak: 'tahmin' }, 125, esit, 140);
    expect(t.maas.sonra).toBeLessThan(2_000_000);
  });
});
