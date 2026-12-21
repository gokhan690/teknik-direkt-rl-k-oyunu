/** Reyting motoru: sentetik istatistiklerle (gerçek veride sınanmamıştır; öncüller varsayımdır). Gerçek ad yoktur. */
import { describe, expect, it } from 'vitest';
import { ATTR_COUNT, ATTR_KEYS as OYUN_ATTR, DISPLAY_COUNT } from '../../src/engine/model/attrs';
import { yukle } from './araclar';
import { BASLANGIC, duzOyun, ham, havuz, kayit } from './reytingYardim';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ORTA = 120; // havuz({A:[60,180]}) eğrisinin ortancası
const attrs = (v: number) => Array.from({ length: 53 }, () => v);
const kur = async (aralik: Record<string, [number, number]> = { A: [60, 180] }) => {
  const R = await yukle('reyting');
  return { R, dag: R.dagilimKur(havuz(aralik)), ref: R.referansKur([]) };
};
const sutlu = (min: number, sut90 = 2.6, isabet90 = 1.0) => ({ sut: Math.round((min / 90) * sut90), isabet: Math.round((min / 90) * isabet90) });
const forvet = (R: any, ref: any, dag: any, g90: number, { min = 2700, yas = 26, oyun = {}, sinif = 'A', sut = sutlu(min), yillar = [2025, 2024] }: any = {}) =>
  R.oyuncuReyting({ kayitlar: yillar.map((y: number) => kayit(R, y, min, g90, sut, sinif)), yas, oyun: duzOyun({ attrs: attrs(ORTA), ...oyun }), baslangic: BASLANGIC }, ref, dag);
const bitiricilik = (r: any) => r.adaylar.finishing?.deger ?? r.degismeyen.finishing?.onceki ?? null;

describe('reyting motoru', () => {
  it('54 özellik listesi oyundaki attrs.ts ile aynıdır (53 + gizli sakatlık yatkınlığı = 54); köken sayıları ölçülür', async () => {
    const R = await yukle('reyting');
    expect(R.ATTR_KEYS).toEqual([...OYUN_ATTR]);
    expect(R.OZELLIKLER.length).toBe(DISPLAY_COUNT);
    expect(R.OZELLIKLER.length).toBe(ATTR_COUNT + 1);
    for (const k of R.OZELLIKLER) expect(['olculen', 'dolayli', 'tahmin']).toContain(R.KOKEN[k].k);
    const s = R.kokenSayilari();
    expect(s.olculen.toplam + s.dolayli.toplam + s.tahmin.toplam).toBe(54);
    expect(s).toMatchObject({ olculen: { toplam: 8 }, dolayli: { toplam: 16 }, tahmin: { toplam: 30 } });
  });

  it('istatistikler 90 dakikaya çevrilir; penaltı golü bitiricilik hacmine girmez', async () => {
    const R = await yukle('reyting');
    const o = R.oranlar(R.topla([ham(R, { min: 1800, gol: 12, penGol: 2, sut: 60 })]));
    expect(o.npGol90).toBeCloseTo(0.5, 5);
    expect(o.sut90).toBeCloseTo(3, 5);
  });

  it('sezon ağırlıkları güncele daha çok verir, toplamı 1; erişilen sezon sayısına göre yeniden normalize edilir', async () => {
    const R = await yukle('reyting');
    const w3 = R.sezonAgirliklari(26, 3);
    expect(w3[0]).toBeGreaterThan(w3[1]);
    expect(w3[1]).toBeGreaterThan(w3[2]);
    expect(w3.reduce((a: number, b: number) => a + b, 0)).toBeCloseTo(1, 10);
    expect(R.sezonAgirliklari(26, 2).reduce((a: number, b: number) => a + b, 0)).toBeCloseTo(1, 10);
    expect(R.sezonAgirliklari(19, 3)[0]).toBeGreaterThan(R.sezonAgirliklari(33, 3)[0]);
  });

  it('30 dakikada 2 gol atan oyuncu yüksek bitiricilik almaz (yetersiz veri) ve nedeni yazılır', async () => {
    const { R, ref, dag } = await kur();
    const r = R.oyuncuReyting({ kayitlar: [kayit(R, 2025, 30, 6)], yas: 23, oyun: duzOyun(), baslangic: BASLANGIC }, ref, dag);
    expect(r.durum).toBe('yetersiz-veri');
    expect(r.yetersizNeden).toBe('dakika-az');
    expect(r.adaylar.finishing).toBeUndefined();
    expect(R.oyuncuReyting({ kayitlar: [], yas: 23, oyun: duzOyun(), baslangic: BASLANGIC }, ref, dag).yetersizNeden).toBe('api-satiri-yok');
  });

  describe('vaka: 5.530 dakikada 55 gol atan santrfor (A: önce çalışmayan davranış, sonra düzeltme)', () => {
    // Eski tasarım: referans yalnız indirilen (dört kulüp) satırlardan, hedef tüm saha oyuncularının karışık dağılımından, z sıfıra büzülür ve ±60 sınırı vardır.
    // Elit golcü, çok güçlü bir örnekte "ortalama" görünür, karışık dağılımın düşük yüzdeliğine eşlenir ve mevcut değerinden 60 aşağı çekilir.
    it('elit golcünün bitiriciliği düşmez; daha çok gol hiçbir zaman daha düşük bitiricilik vermez (tekdüzelik)', async () => {
      const { R, ref, dag } = await kur();
      const elit = (g90: number) => forvet(R, ref, dag, g90, { min: 2765, oyun: { attrs: attrs(184) }, sut: sutlu(2765, 4.2, 1.8) });
      const r = elit(0.9);
      // V4.2: elit oyuncu zaten beklenen düzeyde olduğundan değişmeyebilir (aday yok); kural yine "[170,184] içinde kalır".
      expect(bitiricilik(r)).toBeGreaterThanOrEqual(170);
      expect(bitiricilik(r)).toBeLessThanOrEqual(184);
      let onceki = -1;
      for (const g of [0.05, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.1]) {
        const d = elit(g).adaylar.finishing?.deger ?? 184;
        expect(d).toBeGreaterThanOrEqual(onceki);
        onceki = d;
      }
    });

    it('örneğin gücü sonucu değiştirmez: dört güçlü kulüp ile geniş örnek aynı adayı verir (dünya genelinde tutarlı ölçek)', async () => {
      const { R, dag } = await kur();
      const satirlar = (n: number, takim: number, golAra: [number, number]) => Array.from({ length: n }, (_, i) => {
        const k = kayit(R, 2025, 1800 + ((i * 97) % 1000), golAra[0] + ((i * 31) % 100) / 100 * (golAra[1] - golAra[0]), sutlu(2000));
        return { grup: 'F', sinif: 'A', takimId: (i % takim) + 1, oranlar: R.oranlar(R.topla([k.ham])) };
      });
      const dort = R.referansKur(satirlar(40, 4, [0.4, 1.0])); // yalnız dört güçlü kulübün forvetleri
      const genis = R.referansKur(satirlar(400, 40, [0.1, 0.75])); // 40 takımlı geniş örnek
      expect(dort.durum).toBe('onsel'); // 40 satır / 4 takım: ölçek düzeltmesi için yetersiz → sabit öncül
      const a = forvet(R, dort, dag, 0.8, { min: 2765 });
      const b = forvet(R, genis, dag, 0.8, { min: 2765 });
      const c = forvet(R, R.referansKur([]), dag, 0.8, { min: 2765 });
      expect(a.adaylar.finishing.deger).toBe(c.adaylar.finishing.deger);
      expect(Math.abs(a.adaylar.finishing.deger - b.adaylar.finishing.deger)).toBeLessThanOrEqual(6); // genişte ölçek ≤ ±%40 sınırıyla düzeltilir
    });

    it('penaltı golleri bitiricilik hacmini şişirmez; penaltı özelliği kendi dönüşümüyle ölçülür', async () => {
      const { R, ref, dag } = await kur();
      const g = (penGol: number, penKac: number) => R.oyuncuReyting({
        kayitlar: [2025, 2024].map((y) => kayit(R, y, 2700, 0.5, { ...sutlu(2700), penGol, penKac })), yas: 26, oyun: duzOyun({ attrs: attrs(ORTA) }), baslangic: BASLANGIC,
      }, ref, dag);
      // Toplam gol aynı; birinde 6'sı penaltı: penaltısız bitiricilik daha düşük.
      const temiz = R.oranlar(R.topla([kayit(R, 2025, 2700, 0.5, { ...sutlu(2700) }).ham]));
      const penli = R.oranlar(R.topla([kayit(R, 2025, 2700, 0.5, { ...sutlu(2700), penGol: 6 }).ham]));
      expect(penli.npGol90).toBeLessThan(temiz.npGol90);
      const iyi = g(10, 0).adaylar.penalties;
      const kotu = g(5, 5).adaylar.penalties;
      expect(iyi.deger).toBeGreaterThan(kotu.deger);
      expect(g(0, 0).adaylar.penalties).toBeUndefined(); // atış yoksa uydurma yok
    });
  });

  it('mevkiye göre: aynı ham şut sayısı forvette sıradan, savunmacıda olağanüstüdür', async () => {
    const { R, ref, dag } = await kur();
    const sut = { sut: 160, isabet: 60 };
    const fw = R.oyuncuReyting({ kayitlar: [2025, 2024].map((y) => kayit(R, y, 2700, 0.2, sut, 'A', 'Attacker')), yas: 26, oyun: duzOyun({ attrs: attrs(ORTA) }), baslangic: BASLANGIC }, ref, dag);
    const df = R.oyuncuReyting({ kayitlar: [2025, 2024].map((y) => kayit(R, y, 2700, 0.2, sut, 'A', 'Defender')), yas: 26, oyun: { line: 'D', bestPos: 'DC', attrs: attrs(ORTA), ca: 100, profBasis: null, givenAttrs: [], imported: [], olculenPaket: [] }, baslangic: BASLANGIC }, ref, dag);
    expect(df.zler.sut90).toBeGreaterThan(fw.zler.sut90);
  });

  it('beklenen: ortalama performans ≈ mevkinin ortancası; yüksek performans yüksek, düşük performans düşük (aynı mevki, aynı lig)', async () => {
    const { R, ref, dag } = await kur();
    const orta = forvet(R, ref, dag, 0.42);
    expect(Math.abs((bitiricilik(orta) as number) - ORTA)).toBeLessThanOrEqual(5);
    expect(forvet(R, ref, dag, 0.9, { sut: sutlu(2700, 3.6, 1.6) }).adaylar.finishing.deger).toBeGreaterThan(ORTA + 10);
    expect(forvet(R, ref, dag, 0.08, { sut: sutlu(2700, 1.4, 0.4) }).adaylar.finishing.deger).toBeLessThan(ORTA - 10);
  });

  it('az dakikada büzme: aynı 90 dakika oranı, az dakikada çok dakikadan daha az uç değer verir', async () => {
    const { R, ref, dag } = await kur();
    const yap = (min: number) => R.oyuncuReyting({ kayitlar: [kayit(R, 2025, min, 0.9, sutlu(min, 4, 2))], yas: 25, oyun: duzOyun({ attrs: attrs(ORTA) }), baslangic: BASLANGIC }, ref, dag);
    const az = yap(300);
    const cok = yap(2700);
    expect(az.durum).toBe('tamam');
    expect(cok.adaylar.finishing.deger).toBeGreaterThan(ORTA + 10);
    expect(az.adaylar.finishing?.deger ?? ORTA).toBeLessThan(cok.adaylar.finishing.deger - 5);
  });

  it('köken etiketleri: ölçülen / dolaylı; ölçülemeyen (tahmin) özelliklere aday üretilmez', async () => {
    const { R, ref, dag } = await kur();
    const r = forvet(R, ref, dag, 0.9, { min: 2700, sut: { ...sutlu(2700, 3.6, 1.6), kilit: 70, pasAcc: 85, cal: 150, calB: 100, faul: 40, mud: 60, pasArasi: 20, ikili: 400, ikiliK: 260 } });
    expect(r.adaylar.finishing.koken).toBe('olculen');
    for (const k of ['pace', 'acceleration', 'jumping', 'decisions', 'composure', 'leadership', 'setPieces', 'heading', 'longShots', 'crossing', 'stamina', 'longPassing', 'throughBalls', 'slidingTackle', 'firstTouch']) expect(r.adaylar[k], k).toBeUndefined();
    for (const [k, a] of Object.entries<any>(r.adaylar)) { expect(['olculen', 'dolayli'], k).toContain(a.koken); expect(a.seviye, k).not.toBe('yok'); }
    for (const k of R.GK_OZELLIKLER) expect(r.adaylar[k]).toBeUndefined();
    for (const [k, d] of Object.entries<any>(r.degismeyen)) expect(typeof d.neden, k).toBe('string'); // her değişmeyen özellik için neden
  });

  it('kaleciler ayrı değerlendirilir: yalnız kaleci özellikleri; kurtarış oranı çoksa yüksek, azsa düşük', async () => {
    const { R, ref, dag } = await kur();
    const kal = (kurt: number, yen: number) => R.oyuncuReyting({
      kayitlar: [2025, 2024].map((y) => kayit(R, y, 2700, 0, { kurt, yen, pas: 1000, pasAcc: 78, poz: 'Goalkeeper' }, 'A', 'Goalkeeper')), yas: 28,
      oyun: duzOyun({ line: 'G', bestPos: 'GK', attrs: attrs(ORTA), ca: 110 }), baslangic: BASLANGIC,
    }, ref, dag);
    const iyi = kal(130, 20);
    const kotu = kal(70, 55);
    expect(iyi.grup).toBe('G');
    expect(iyi.adaylar.reflexes.koken).toBe('olculen');
    expect(Object.keys(iyi.adaylar).every((k) => R.GK_OZELLIKLER.includes(k) || k === 'injuryProne' || k === 'naturalFitness')).toBe(true);
    expect(iyi.adaylar.finishing).toBeUndefined();
    expect(iyi.adaylar.reflexes.deger).toBeGreaterThan(kotu.adaylar.reflexes.deger);
    // Dört kaleci özelliği tek istatistikten türer: aynı kanıt yenilenmez, tahmin sınıfındakiler (örn. birebir) aday olmaz.
    expect(iyi.adaylar.oneOnOnes).toBeUndefined();
    expect(iyi.adaylar.gkPositioning).toBeUndefined();
  });

  describe('özellik bazlı koruma (paketteki özellikler üretilmiştir; kaynaklı ölçüm ayrıdır)', () => {
    const vurgulu = { ...sutlu(2700, 3.6, 1.6) };
    it('editör/atıflı PROFİL özellik değerlerini engellemez: profil oyun tarzıdır; üretilmiş değer kanıtla değişir', async () => {
      const { R, ref, dag } = await kur();
      for (const basis of [null, 'editor', 'cited']) {
        const r = forvet(R, ref, dag, 0.9, { sut: vurgulu, oyun: { profBasis: basis } });
        expect(r.adaylar.finishing.uygulanir, String(basis)).toBe(true);
        expect(r.adaylar.finishing.koruma.kaynak).toBe('uretilmis');
        expect(r.adaylar.finishing.koruma.karar).toBe('uygulanir');
      }
    });

    it('kaynaklı ölçüm: kanıtla çelişmiyorsa korunur; kanıt aralığının dışındaysa güncellenir; dolaylı aday kaynaklı değerin üzerine yazmaz', async () => {
      const { R, ref, dag } = await kur();
      // Mevcut 168, kanıt ≈ 170 civarı → çelişmez: korunur.
      const uyumlu = forvet(R, ref, dag, 0.9, { sut: vurgulu, oyun: { attrs: attrs(168), givenAttrs: ['finishing'] } });
      if (uyumlu.adaylar.finishing) { expect(uyumlu.adaylar.finishing.uygulanir).toBe(false); expect(uyumlu.adaylar.finishing.koruma.karar).toBe('korundu'); }
      // Kaynaklı 60 ama 2 sezon elit çıktı: kanıt aralığının dışında → güncellenir.
      const celisen = forvet(R, ref, dag, 1.0, { sut: sutlu(2700, 4, 1.8), oyun: { attrs: attrs(60), givenAttrs: ['finishing'] } });
      expect(celisen.adaylar.finishing.uygulanir).toBe(true);
      expect(celisen.adaylar.finishing.koruma.karar).toBe('kanitla-celisti-guncellendi');
      // Dolaylı kanıt kaynaklı değeri değiştirmez.
      const defans = R.oyuncuReyting({
        kayitlar: [2025, 2024].map((y) => kayit(R, y, 2700, 0, { pasArasi: 120, blok: 30, mud: 100, ikili: 300, ikiliK: 180, poz: 'Defender' }, 'A', 'Defender')), yas: 26,
        oyun: { line: 'D', bestPos: 'DC', attrs: attrs(60), ca: 100, profBasis: null, givenAttrs: ['marking'], imported: [], olculenPaket: [] }, baslangic: BASLANGIC,
      }, ref, dag);
      if (defans.adaylar.marking) { expect(defans.adaylar.marking.uygulanir).toBe(false); expect(defans.adaylar.marking.neden).toBe('kaynakli-deger-dolayli-aday-gecmez'); }
    });

    it('pakette ölçülmüş (olculenPaket) özellik de kaynaklı sayılır', async () => {
      const { R, ref, dag } = await kur();
      const r = forvet(R, ref, dag, 0.9, { sut: vurgulu, oyun: { attrs: attrs(150), olculenPaket: [R.ATTR_KEYS.indexOf('finishing')] } });
      if (r.adaylar.finishing) expect(r.adaylar.finishing.koruma.kaynak).toBe('kaynakli-olcum');
    });
  });

  it('eksik (null/0) API alanı aday üretmez ve mevcut değeri silmez; neden kaydedilir', async () => {
    const { R, ref, dag } = await kur();
    const r = R.oyuncuReyting({
      kayitlar: [{ sezon: 2025, ligId: 1, sinif: 'A', tur: 'lig', grupApi: 'Attacker', ham: R.hamSayilar({ games: { minutes: 2000, appearences: 25 } }) }], yas: 25,
      oyun: duzOyun({ attrs: attrs(ORTA) }), baslangic: BASLANGIC,
    }, ref, dag);
    expect(r.adaylar.passing).toBeUndefined();
    expect(r.adaylar.dribbling).toBeUndefined();
    expect(['ana-metrik-verisi-yok', 'veri-seyrek']).toContain(r.degismeyen.dribbling.neden);
  });

  it('çalım başarı oranı: en az 15 deneme gerekir ve oran mevki öncülüne büzülür', async () => {
    const { R, ref, dag } = await kur();
    const ad = (deneme: number, basari: number) => {
      const r = R.oyuncuReyting({ kayitlar: [{ sezon: 2025, ligId: 1, sinif: 'A', tur: 'lig', grupApi: 'Attacker', takimId: 1, ham: R.hamSayilar({ games: { minutes: 2400, appearences: 28, lineups: 27, position: 'Attacker' }, goals: { total: 12, assists: 3 }, shots: { total: 60, on: 25 }, passes: { total: 600, key: 30 }, dribbles: { attempts: deneme, success: basari }, tackles: { total: 20 }, duels: { total: 200, won: 100 } }) }], yas: 26, oyun: duzOyun({ attrs: attrs(ORTA) }), baslangic: BASLANGIC }, ref, dag);
      return ((r.adaylar.dribbling ?? r.degismeyen.dribbling)?.gerekce?.metrikler ?? []).map((m: any) => m.ad);
    };
    expect(ad(10, 10)).not.toContain('calimOrani'); // 10 deneme < 15
    expect(ad(60, 30)).toContain('calimOrani');
  });

  it('boş (null) şut alanı sıfır sayılmaz; bilinen 0 şut gerçek bilgidir', async () => {
    const { R, ref, dag } = await kur();
    const satir = (sut: number | null) => ({ sezon: 2025, ligId: 1, sinif: 'A', tur: 'lig', grupApi: 'Attacker', takimId: 1, ham: R.hamSayilar({ games: { minutes: 2400, appearences: 28, lineups: 27, position: 'Attacker' }, goals: { total: 12, assists: 3 }, shots: { total: sut, on: sut === null ? null : 0 }, passes: { total: 600, key: 30 }, dribbles: { attempts: 40, success: 20 }, tackles: { total: 20 }, duels: { total: 200, won: 100 } }) });
    const g = (v: number | null) => R.oyuncuReyting({ kayitlar: [satir(v)], yas: 26, oyun: duzOyun({ attrs: attrs(ORTA) }), baslangic: BASLANGIC }, ref, dag);
    const adlar = (r: any) => (r.adaylar.finishing?.gerekce.metrikler ?? []).map((m: any) => m.ad);
    expect(adlar(g(null))).not.toContain('isabetliSut90');
    expect(g(null).adaylar.offTheBall?.gerekce.metrikler.map((m: any) => m.ad) ?? []).not.toContain('sut90');
    expect(adlar(g(0))).toContain('isabetliSut90');
  });

  it('pas isabeti boşsa pas isabetine dayanan özellikler pas isabetini UYDURMAZ: passing aday ÜRETMEZ (kilit pas alternatif sayılmaz); ballControl yalnız çalımla düşük güvenilirlikli alternatif; yardımcı ayrıştırıcılar', async () => {
    const { R, ref, dag } = await kur();
    const r = forvet(R, ref, dag, 0.5, { sut: { ...sutlu(2400), pas: 700, kilit: 20, pasAcc: 0, cal: 40, calB: 20 }, min: 2400 });
    expect(r.adaylar.passing).toBeUndefined(); // pas isabeti seyrekken kilit pasla ikame edilmez
    expect(r.degismeyen.passing.neden).toBe('veri-seyrek');
    expect(r.adaylar.technique).toBeUndefined();
    if (r.adaylar.ballControl) {
      expect(r.adaylar.ballControl.gerekce.alternatifTanim).toBe(true);
      expect(r.adaylar.ballControl.seviye).toBe('düşük');
      expect(r.adaylar.ballControl.gerekce.metrikler.map((m: any) => m.ad).sort()).toEqual(['calimBasarili90', 'calimOrani']);
    }
    expect(r.adaylar.firstTouch).toBeUndefined();
    expect(R.grupOf('Forward', null)).toBe('F');
    expect(R.bedelTuru('Back from Loan')).toBe('kiralik-donus');
    expect(R.bedelTuru('€ 12M')).toBe('bedelli');
    expect(R.bedelAyikla('€ 12M').eur).toBe(12000000);
    expect(R.bedelAyikla('Back from Loan').eur).toBeNull();
  });

  it('PA performanstan türetilmez ve çıktılara sızmaz; öneri sınırları korunur', async () => {
    const { R, ref, dag } = await kur();
    const r = forvet(R, ref, dag, 0.8, { yas: 21, oyun: { pa: 170 } });
    expect(JSON.stringify(r)).not.toMatch(/"pa"|potansiyel|potential/i);
    if (r.ca) expect(Object.keys(r.ca)).not.toContain('pa');
    const p = R.paOnerisi({ yas: 20, ca: 150, pa: 160 });
    expect(p.oneri).toBeGreaterThanOrEqual(160);
    expect(p.oneri).toBeLessThanOrEqual(170);
    expect(p.koken).toBe('tahmin');
    expect(R.paOnerisi({ yas: 31, ca: 120, pa: 140 }).oneri).toBe(140);
    expect(R.paOnerisi({ yas: 31, ca: 150, pa: 140 }).oneri).toBeGreaterThanOrEqual(140);
  });

  it('CA bileşiği yalnız bilgi amaçlıdır (uygulanmaz): motor CA\'yı özelliklerden hesaplar', async () => {
    const { R, ref, dag } = await kur();
    const r = forvet(R, ref, dag, 0.9);
    if (r.ca) { expect(r.ca.uygulanir).toBe(false); expect(r.ca.neden).toContain('bilgi'); }
  });

  it('kariyer başlangıcından SONRA biten sezon performansı geçmişe uygulanmaz', async () => {
    const { R, ref, dag } = await kur();
    const oyun = duzOyun({ attrs: attrs(ORTA) });
    const sadeceSon = R.oyuncuReyting({ kayitlar: [kayit(R, 2026, 3000, 1.2)], yas: 25, oyun, baslangic: BASLANGIC }, ref, dag);
    expect(sadeceSon.durum).toBe('yetersiz-veri');
    expect(sadeceSon.dislananSezonlar).toEqual([{ sezon: 2026, neden: 'kariyer-baslangicindan-sonra' }]);
    expect(sadeceSon.yetersizNeden).toBe('yalniz-kariyer-sonrasi-sezon');
    const karma = R.oyuncuReyting({ kayitlar: [kayit(R, 2026, 3000, 1.2), kayit(R, 2025, 2400, 0.85)], yas: 25, oyun, baslangic: BASLANGIC }, ref, dag);
    const sade = R.oyuncuReyting({ kayitlar: [kayit(R, 2025, 2400, 0.85)], yas: 25, oyun, baslangic: BASLANGIC }, ref, dag);
    expect(karma.sezonlar).toEqual([2025]);
    expect(karma.adaylar.finishing?.deger).toBe(sade.adaylar.finishing?.deger);
    expect(R.sezonKullanilabilir(2025, '2026-05-25', BASLANGIC)).toBe(true);
    expect(R.sezonKullanilabilir(2025, '2026-12-25', BASLANGIC)).toBe(false);
    expect(R.sezonKullanilabilir(2026, null, BASLANGIC)).toBe(false);
  });

  it('güncel sezon daha çok ağırlık taşır', async () => {
    const { R, ref, dag } = await kur();
    const g = (yeni: number, eski: number) => R.oyuncuReyting({ kayitlar: [kayit(R, 2025, 2400, yeni, sutlu(2400)), kayit(R, 2024, 2400, eski, sutlu(2400))], yas: 26, oyun: duzOyun({ attrs: attrs(ORTA) }), baslangic: BASLANGIC }, ref, dag).adaylar.finishing?.deger ?? ORTA;
    expect(g(0.9, 0.1)).toBeGreaterThan(g(0.1, 0.9));
  });

  it('lig kalitesi: aynı performans, güçlü ligde (sınıf A eğrisi) zayıf ligden (D) yüksek aday verir', async () => {
    const { R, ref, dag } = await kur({ A: [60, 180], D: [40, 120] });
    const g = (sinif: string) => forvet(R, ref, dag, 0.9, { sinif, sut: sutlu(2700, 3.6, 1.6), oyun: { attrs: attrs(100) } }).adaylar.finishing.deger;
    expect(g('A')).toBeGreaterThan(g('D'));
  });

  it('yarışma türü: hazırlık maçı ana hesaba girmez; ulusal kupa lig dakikasından az ağırlıklıdır', async () => {
    const { R, ref, dag } = await kur();
    const oyun = duzOyun({ attrs: attrs(ORTA) });
    const lig = (g90: number) => kayit(R, 2025, 2400, g90, sutlu(2400));
    const tur = (k: any, t: string) => ({ ...k, tur: t });
    const yalniz = R.oyuncuReyting({ kayitlar: [lig(0.5)], yas: 26, oyun, baslangic: BASLANGIC }, ref, dag);
    const hazirlikli = R.oyuncuReyting({ kayitlar: [lig(0.5), tur(kayit(R, 2025, 3000, 1.5, sutlu(3000, 6, 3)), 'hazirlik')], yas: 26, oyun, baslangic: BASLANGIC }, ref, dag);
    expect(JSON.stringify(hazirlikli.adaylar)).toBe(JSON.stringify(yalniz.adaylar));
    const kupaIyi = R.oyuncuReyting({ kayitlar: [lig(0.1), tur(kayit(R, 2025, 2400, 0.9, sutlu(2400, 3.6, 1.6)), 'kupa')], yas: 26, oyun, baslangic: BASLANGIC }, ref, dag);
    const ligIyi = R.oyuncuReyting({ kayitlar: [lig(0.9), tur(kayit(R, 2025, 2400, 0.1, sutlu(2400, 1.4, 0.4)), 'kupa')], yas: 26, oyun, baslangic: BASLANGIC }, ref, dag);
    expect(R.TUR_AGIRLIK.kupa).toBeLessThan(R.TUR_AGIRLIK.lig);
    expect(R.TUR_AGIRLIK.hazirlik).toBe(0);
    expect(ligIyi.adaylar.finishing?.deger ?? ORTA).toBeGreaterThan(kupaIyi.adaylar.finishing?.deger ?? ORTA);
  });

  it('takım gücü: zayıf takımın golcüsü aynı sayıyla daha yüksek değerlendirilir', async () => {
    const { R, ref, dag } = await kur();
    const k = (hucum: number) => ({ ...kayit(R, 2025, 2700, 0.5, sutlu(2700)), takimF: { hucum, savunma: 1 } });
    const g = (h: number) => R.oyuncuReyting({ kayitlar: [k(h), { ...k(h), sezon: 2024 }], yas: 26, oyun: duzOyun({ attrs: attrs(ORTA) }), baslangic: BASLANGIC }, ref, dag);
    expect(g(0.9).zler.npGol90).toBeGreaterThan(g(1.2).zler.npGol90);
  });

  it('bayatlık: veri yaşlandıkça aynı performansın adımı küçülür (katsayı tablosu AYAR.bayatlik)', async () => {
    const { R, ref, dag } = await kur();
    expect(R.AYAR.bayatlik[1]).toBeGreaterThan(R.AYAR.bayatlik[2]);
    expect(R.AYAR.bayatlik[2]).toBeGreaterThan(R.AYAR.bayatlik[4]);
    const g = (yil: number) => forvet(R, ref, dag, 0.9, { yillar: [yil], sut: sutlu(2700, 3.6, 1.6) });
    const taze = g(2025);
    const eski = g(2023);
    expect(taze.bayatlikCarpani).toBeGreaterThan(eski.bayatlikCarpani);
    expect(Math.abs(taze.adaylar.finishing.deger - ORTA)).toBeGreaterThan(Math.abs((eski.adaylar.finishing?.deger ?? ORTA) - ORTA));
  });

  it('yaş eğrisi: genç oyuncu eski veriyle aşağı çekilmez, yaşlı oyuncu eski veriyle yukarı çekilmez', async () => {
    const { R, ref, dag } = await kur();
    const dusuk = (yas: number, yil: number) => forvet(R, ref, dag, 0.03, { yas, yillar: [yil], sut: sutlu(2700, 1.0, 0.3) });
    const yuksek = (yas: number, yil: number) => forvet(R, ref, dag, 0.95, { yas, yillar: [yil], sut: sutlu(2700, 3.8, 1.8) });
    expect(dusuk(20, 2024).adaylar.finishing?.deger ?? ORTA).toBeGreaterThanOrEqual(ORTA);
    expect(dusuk(20, 2025).adaylar.finishing.deger).toBeLessThan(ORTA);
    expect(yuksek(33, 2024).adaylar.finishing?.deger ?? ORTA).toBeLessThanOrEqual(ORTA);
    expect(yuksek(33, 2025).adaylar.finishing.deger).toBeGreaterThan(ORTA);
  });

  it('az dakika (sakat/yedek): özellik düşürülmez; yeterli dakikada düşer', async () => {
    const { R, ref, dag } = await kur();
    const g = (min: number) => forvet(R, ref, dag, 0.03, { min, yillar: [2025], sut: sutlu(min, 1.0, 0.3), yas: 27 });
    expect(g(500).adaylar.finishing?.deger ?? ORTA).toBeGreaterThanOrEqual(ORTA);
    expect(g(2800).adaylar.finishing.deger).toBeLessThan(ORTA);
  });

  it('değişmeyen her özellik için neden kaydı vardır; fark eşiğin altındaysa değişiklik yazılmaz', async () => {
    const { R, ref, dag } = await kur();
    const r = forvet(R, ref, dag, 0.42);
    const hepsi = new Set([...Object.keys(r.adaylar), ...Object.keys(r.degismeyen)]);
    for (const k of R.ATTR_KEYS) expect(hepsi.has(k), k).toBe(true);
    expect(R.AYAR.degisimEsigi).toBeGreaterThanOrEqual(2);
  });

  it('her değişikliğin gerekçe kaydı vardır: istatistik, sezon, 90 dakika değeri, yüzdelik, eğri, koruma kararı', async () => {
    const { R, ref, dag } = await kur();
    const r = forvet(R, ref, dag, 0.9, { sut: sutlu(2700, 3.6, 1.6) });
    const a = r.adaylar.finishing;
    const m = a.gerekce.metrikler[0];
    expect(m.sezonlar.map((x: any) => x.sezon)).toEqual([2025, 2024]);
    expect(typeof m.sezonlar[0].deger90).toBe('number');
    expect(m.apiAlan.length).toBeGreaterThan(0);
    expect(a.gerekce.yuzdelik).toBeGreaterThan(0.5);
    expect(a.gerekce.egri.A).toContain('ST');
    expect(a.gerekce.R).toBeGreaterThan(0);
    expect(a.koruma.karar).toBeTruthy();
    expect(a.seviye).toBeTruthy();
    expect(JSON.stringify(r)).not.toMatch(/"pa"|paOnerisi/i);
  });

  it('değer girdileri: bedel ayrıştırma, "tahmin" etiketi ve kaynak uydurulmaz', async () => {
    const R = await yukle('reyting');
    expect(R.bedelAyikla('€ 2.5M')).toEqual({ metin: '€ 2.5M', eur: 2500000 });
    expect(R.bedelAyikla('€ 750K').eur).toBe(750000);
    expect(R.bedelAyikla('Free').eur).toBeNull();
    expect(R.bedelAyikla(null).metin).toBeNull();
    const d = R.degerGirdisi({ reyting: { durum: 'tamam' }, kayitlar: [kayit(R, 2025, 2000, 0.4), kayit(R, 2024, 2000, 0.4)], transferler: [{ tarih: '2025-07-01', bedelEUR: 1 }] });
    expect(d.etiket).toBe('tahmin');
    expect(d.transferler[0].etiket).toBe('API-nin-bildirdigi');
    expect(JSON.stringify(d)).not.toMatch(/maas|maaş|wage|salary|marketValue|piyasaDegeri/i);
  });

  describe('54 özellik tablosu', () => {
    it('54 satır; her satırda API alanı, formül, köken, güvenilirlik; ölçülemeyen satır neden taşır, uydurma formül yok', async () => {
      const R = await yukle('reyting');
      const satirlar = R.ozellikSatirlari();
      expect(satirlar.length).toBe(54);
      for (const s of satirlar) { expect(typeof s.formul, s.ad).toBe('string'); expect(s.koken, s.ad).toBeTruthy(); }
      const md: string = R.ozellikTablosu();
      const tablo = md.split('\n').filter((x) => x.startsWith('| ') && !x.startsWith('| Özellik'));
      expect(tablo.length).toBe(54);
      expect(tablo.find((x) => x.startsWith('| finishing '))).toContain('ölçülen');
      expect(tablo.find((x) => x.startsWith('| pace '))).toMatch(/ölçülemez|tahmin/i);
      expect(tablo.find((x) => x.startsWith('| passing '))).toMatch(/seyrek/);
      const n = R.etkinSayilar();
      expect(n.olculen + n.dolayli + n.hesaplanamaz).toBe(54);
      expect(n.seyrek).toBeGreaterThan(0);
    });
  });
});
