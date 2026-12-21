/**
 * Editör kulüp ayarı aracı (`kulup-ayari.mjs`): hedef, sınırlar, PA, kaynaklı ücret, geri alma, idempotentlik, bağımsız kulüpler ve API
 * kalibrasyonundan ayrılık. Bütün veri sentetiktir; kulüp ve oyuncu adları uydurmadır.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { BALANCE } from '../../src/engine/balance';
import { ATTR_KEYS, POS_KEYS, POS_NATURAL, POS_WEIGHTS, POS_WEIGHT_SUMS } from '../../src/engine/model/attrs';
import { calibratePlayer, parseLocalLayer } from '../../src/engine/datapack/localCalibration';
import { computeCa } from '../../src/engine/player/rating';
import { gecici, yukle, type Modul } from './araclar';

const ONBIR = ['GK', 'DL', 'DC', 'DC', 'DR', 'DM', 'MC', 'AMC', 'AML', 'AMR', 'ST'];
const DIZILIM: [string, number][] = [['GK', 2], ['DL', 2], ['DC', 3], ['DR', 2], ['DM', 2], ['MC', 3], ['AMC', 2], ['AML', 2], ['AMR', 2], ['ST', 3]];

/** Deterministik küçük sayı üreteci (yalnız test verisi için). */
function lcg(tohum: number): () => number {
  let s = tohum >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

interface KulupSpec { ad: string; duzey: number; paDolu: number }

/** Üç kulüplü sentetik döküm: `paDolu` = her kulüpte PA'sı CA'ya eşit (boşluksuz) oyuncu sayısı. */
function sentetikDok(kulupler: KulupSpec[]): Modul {
  const rnd = lcg(7);
  const sahte = (i: number) => `Ad${String.fromCharCode(97 + (i % 26))}${i}`;
  let sayac = 0;
  const klupler = kulupler.map((k, kn) => {
    const oyuncular: Modul[] = [];
    let n = 0;
    for (const [mevki, adet] of DIZILIM) {
      for (let j = 0; j < adet; j++, n++) {
        const p = POS_KEYS.indexOf(mevki as (typeof POS_KEYS)[number]);
        const w = POS_WEIGHTS[p]!;
        const attrs = ATTR_KEYS.map((_, i) => Math.max(10, Math.min(200, Math.round(k.duzey + w[i]! * 2.5 - 12 + (rnd() - 0.5) * 24 - (j > 0 ? 10 : 0)))));
        const posFam = POS_KEYS.map((m) => (m === mevki ? 20 : 3));
        const ca = computeCa(attrs, posFam);
        const dolu = n < k.paDolu;
        const pa = dolu ? ca : ca + 14;
        const key = `syn:${sahte(sayac)}:${1990 + (sayac % 12)}`;
        sayac++;
        oyuncular.push({
          key, first: sahte(sayac), last: `Soy${sayac}`, born: 1990 + (sayac % 12), givenAttrs: sayac % 7 === 0 ? ['passing', 'tackling'] : [],
          baslangic: { durum: 'kadro', ayrilis: null },
          game: {
            id: sayac, ca, pa, attrs, clubId: kn, posFam, bestPos: mevki, wage: 100000 + ca * 1000, wageKaynak: sayac % 5 === 0 ? 'kaynakli' : 'tahmin', value: ca * 100000,
            gridV: Array.from({ length: 31 }, (_, d) => (ca + d - 15) * 100000), gridW: Array.from({ length: 31 }, (_, d) => 100000 + (ca + d - 15) * 1000),
          },
        });
      }
    }
    // Dışarıda tutulması gerekenler: başka kulüpte başlayan, rezerv listesindeki, U19.
    const ek = (ad: string, g: Modul, baslangic: Modul) => oyuncular.push({ key: `syn:${ad}:2000`, first: ad, last: 'Dis', born: 2000, givenAttrs: [], baslangic, game: { ...oyuncular[0]!.game, id: 9000 + sayac++, ...g } });
    ek('yabanci', { clubId: 99 }, { durum: 'eski-kulupte' });
    ek('ayrilacak', {}, { durum: 'rezerv', ayrilis: '2026-08-01' });
    ek('genc', { u19: true }, { durum: 'kadro' });
    return { name: k.ad, key: `TUR|1|${k.ad}`, id: kn, gameId: kn, players: oyuncular };
  });
  return {
    startYear: 2026, attrKeys: [...ATTR_KEYS],
    esit: { posKeys: [...POS_KEYS], posWeights: POS_WEIGHTS.map((w) => [...w]), posWeightSums: [...POS_WEIGHT_SUMS], posNatural: POS_NATURAL },
    nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: klupler }] }],
  };
}

let M: Modul;
beforeAll(async () => { M = await yukle('kulup-ayari'); });

const ortalamaFark = (r: Modul): number => r.takim.onbirOrtSonra - r.takim.onbirOrtOnce;

describe('kulüp ayarı: hesap', () => {
  const dok = sentetikDok([{ ad: 'Alfa Kulübü', duzey: 118, paDolu: 0 }, { ad: 'Beta Spor', duzey: 124, paDolu: 0 }, { ad: 'Gama FK', duzey: 112, paDolu: 0 }]);

  it('araç aynası motorla aynıdır: CA hesabı ve yatkınlık tabanı', () => {
    const E = { w: dok.esit.posWeights, s: dok.esit.posWeightSums, keys: dok.esit.posKeys, dogal: dok.esit.posNatural, attr: dok.attrKeys };
    for (const o of dok.nations[0].leagues[0].clubs[0].players) expect(M.hesaplaCA(E, o.game.attrs, o.game.posFam)).toBe(computeCa(o.game.attrs, o.game.posFam));
    expect(BALANCE.player.familiarityFloor).toBe(0.55);
    expect(M.ADIM_SINIRI).toBe(15);
  });

  it('hedefe ±0,3 CA içinde ulaşılır; oyuncu başına ve özellik başına sınırlar korunur; PA aşılmaz', () => {
    for (const hedef of [2.0, 2.5, 3.0]) {
      const r = M.ayarHesapla({ dok, secici: 'Alfa', hedef });
      expect(Math.abs(ortalamaFark(r) - hedef)).toBeLessThanOrEqual(0.3);
      expect(r.takim.onbirFark).toBeCloseTo(ortalamaFark(r), 1);
      for (const x of r.oyuncular) {
        expect(x.caSonra).toBeLessThanOrEqual(x.pa);
        expect(x.kazanc).toBeLessThanOrEqual(6);
        expect(Object.keys(x.artis).length).toBeLessThanOrEqual(5);
        for (const [ad, n] of Object.entries(x.artis) as [string, number][]) {
          expect(n).toBeGreaterThanOrEqual(1);
          expect(n).toBeLessThanOrEqual(15);
          expect(ATTR_KEYS).toContain(ad);
        }
        for (const a of x.ozellikler) expect(a.sonra).toBeLessThanOrEqual(200);
      }
    }
  });

  it('ilk 11 doğru seçilir: başka kulüpte başlayan, rezerv listesindeki ve U19 oyuncu hiç yer almaz; 11 farklı oyuncu', () => {
    const r = M.ayarHesapla({ dok, secici: 'Alfa', hedef: 2.5 });
    expect(r.oyuncular.map((x: Modul) => x.yuva)).toEqual(ONBIR);
    expect(new Set(r.oyuncular.map((x: Modul) => x.anahtar)).size).toBe(11);
    expect(r.disi.map((d: Modul) => d.neden).sort()).toEqual(['baslangicta-baska-kulupte', 'rezerv-listesinde', 'u19']);
    expect(Object.keys(r.ayar.oyuncular).length).toBeLessThanOrEqual(11);
  });

  it('dokunulmaz özellikler, verilmiş özellikler ve kaleci dışına kaleci özellikleri değişmez; kaleci yalnız kaleci özelliğiyle artar', () => {
    const r = M.ayarHesapla({ dok, secici: 'Beta', hedef: 3.0 });
    const verilmis = new Map(dok.nations[0].leagues[0].clubs[1].players.map((o: Modul) => [o.key, new Set(o.givenAttrs)]));
    for (const x of r.oyuncular) {
      for (const ad of Object.keys(x.artis)) {
        expect(M.DOKUNULMAZ).not.toContain(ad);
        expect((verilmis.get(x.anahtar) as Set<string>).has(ad)).toBe(false);
        if (x.mevki !== 'GK') expect(M.KALECI_OZELLIKLERI).not.toContain(ad);
      }
    }
  });

  it('--pa-artir (İSTEĞE BAĞLI): PA yalnız gereken kadar yükselir (CA ≤ PA, PA artışı ≤ CA artışı); hedef tutar; pay on bire yayılır; artış ayrı alanda (paArtisi)', () => {
    const dar = sentetikDok([{ ad: 'Alfa Kulübü', duzey: 118, paDolu: 8 }, { ad: 'Beta Spor', duzey: 124, paDolu: 0 }]);
    const r = M.ayarHesapla({ dok: dar, secici: 'Alfa', hedef: 2.5, paArtir: true });
    expect(Math.abs(ortalamaFark(r) - 2.5)).toBeLessThanOrEqual(0.3);
    const yukselen = r.oyuncular.filter((x: Modul) => x.paArtis > 0);
    expect(yukselen.length).toBeGreaterThan(3);
    for (const x of r.oyuncular) {
      expect(x.caSonra).toBeLessThanOrEqual(x.paSonra);
      expect(x.paSonra).toBeGreaterThanOrEqual(x.paOnce);
      expect(x.paSonra - x.paOnce).toBeLessThanOrEqual(x.kazanc);
      expect(x.paArtis).toBe(Math.max(0, Math.ceil(x.caSonra - x.paOnce)));
      expect(x.kazanc).toBeGreaterThanOrEqual(2);
      expect(x.kazanc).toBeLessThanOrEqual(3);
      if (x.paArtis > 0) expect(r.ayar.oyuncular[x.kimlik].paArtisi).toBe(x.paArtis);
      else expect(r.ayar.oyuncular[x.kimlik]?.paArtisi).toBeUndefined();
      expect(r.ayar.oyuncular[x.kimlik]?.pa).toBeUndefined(); // eski `pa` alanı artık yazılmaz
    }
    expect(r.takim.paYukselenOyuncu).toBe(yukselen.length);
    expect(M.ozetMetni(r)).toContain('PA da +');
    expect(M.htmlMetni(r)).toContain('PA da +');
    expect(M.csvMetni(r)).toContain('pa_artis');
  });

  it('VARSAYILAN (--pa-artir yok): PA hiç değişmez: PA\'ya dayalı oyuncular atlanır, pay kayar, yetmezse hedefe ulaşılamadığı AÇIKÇA uyarılır', () => {
    const dar = sentetikDok([{ ad: 'Alfa Kulübü', duzey: 118, paDolu: 4 }, { ad: 'Beta Spor', duzey: 124, paDolu: 0 }]);
    const r = M.ayarHesapla({ dok: dar, secici: 'Alfa', hedef: 2.5 });
    const dolu = r.oyuncular.filter((x: Modul) => x.pa <= x.caOnce);
    expect(dolu.length).toBeGreaterThan(0);
    for (const x of dolu) expect(x.kazanc).toBe(0);
    for (const x of r.oyuncular) { expect(x.paArtis).toBe(0); expect(x.paSonra).toBe(x.paOnce); expect(x.caSonra).toBeLessThanOrEqual(x.pa); }
    expect(Math.abs(ortalamaFark(r) - 2.5)).toBeLessThanOrEqual(0.3);
    const tikali = sentetikDok([{ ad: 'Alfa Kulübü', duzey: 118, paDolu: 99 }]);
    const t = M.ayarHesapla({ dok: tikali, secici: 'Alfa', hedef: 2.5 });
    expect(ortalamaFark(t)).toBe(0);
    expect(t.uyarilar.join(' ')).toMatch(/Hedefin tamamına ulaşılamadı/);
    expect(Object.keys(t.ayar.oyuncular)).toHaveLength(0);
    // Açık seçenekle (--pa-artir) aynı tıkalı kulüpte hedefe ulaşılır.
    expect(Math.abs(ortalamaFark(M.ayarHesapla({ dok: tikali, secici: 'Alfa', hedef: 2.5, paArtir: true })) - 2.5)).toBeLessThanOrEqual(0.3);
  });

  it('kaynaklı ücret değişmez; tahmini ücret ve değer CA ile ızgaradan hareket eder; sıra önce/sonra verilir', () => {
    const r = M.ayarHesapla({ dok, secici: 'Alfa', hedef: 2.5 });
    const kaynakli = r.oyuncular.filter((x: Modul) => x.ucretKaynakli);
    expect(kaynakli.length).toBeGreaterThan(0);
    for (const x of kaynakli) expect(x.ucretSonra).toBe(x.ucretOnce);
    const tahmin = r.oyuncular.filter((x: Modul) => !x.ucretKaynakli && x.kazanc > 0);
    expect(tahmin.length).toBeGreaterThan(0);
    for (const x of tahmin) { expect(x.ucretSonra).toBeGreaterThan(x.ucretOncekiTahmin); expect(x.degerSonra).toBeGreaterThan(x.degerOnce); }
    expect(r.takim.ligSiraOnce).toBeGreaterThanOrEqual(1);
    expect(r.takim.ligSiraSonra).toBeLessThanOrEqual(r.takim.ligSiraOnce);
    expect(r.takim.ligKulupSayisi).toBe(3);
  });

  it('hedef izinli aralığın dışında reddedilir; belirsiz ya da bulunamayan kulüp hata verir; aynı girdi aynı sonuç', () => {
    expect(() => M.ayarHesapla({ dok, secici: 'Alfa', hedef: 1.5 })).toThrow(/izinli aralığın dışında/);
    expect(() => M.ayarHesapla({ dok, secici: 'Alfa', hedef: 3.5 })).toThrow(/izinli aralığın dışında/);
    expect(() => M.ayarHesapla({ dok, secici: 'Yok' })).toThrow(/eşleşen paket kulübü yok/);
    expect(() => M.ayarHesapla({ dok, secici: '' })).toThrow(/Kulüp belirtilmedi/);
    const a = JSON.stringify(M.ayarHesapla({ dok, secici: 'Alfa', hedef: 2.5 }));
    expect(JSON.stringify(M.ayarHesapla({ dok, secici: 'alfa kulubu', hedef: 2.5 }))).toBe(a);
  });

  it('kalibrasyon katmanı varsa ayar kalibre değerlerin ÜSTÜNDE hesaplanır (kalibre CA PA altına inince boşluk açılır)', async () => {
    const paDoluDok = sentetikDok([{ ad: 'Alfa Kulübü', duzey: 118, paDolu: 99 }]);
    expect(ortalamaFark(M.ayarHesapla({ dok: paDoluDok, secici: 'Alfa' }))).toBe(0);
    // Sentetik katman: her oyuncunun 'positioning' özelliği 20 puan düşürülür (aday, ekran ölçeği olmadan ham değer).
    const katman = { surum: 1, kip: 'temmuz-2026', oyuncular: {} as Record<string, unknown> };
    const K = await yukle('katman-oku');
    for (const o of paDoluDok.nations[0].leagues[0].clubs[0].players) {
      const i = ATTR_KEYS.indexOf('positioning');
      katman.oyuncular[K.kimlikAnahtari(o.key)] = { ozellikler: { positioning: { deger: Math.max(10, o.game.attrs[i] - 40), uygulanir: true } } };
    }
    const r = M.ayarHesapla({ dok: paDoluDok, katman, secici: 'Alfa', hedef: 2.5 });
    expect(r.takim.onbirOrtOnce).toBeLessThan(M.ayarHesapla({ dok: paDoluDok, secici: 'Alfa' }).takim.onbirOrtOnce);
    expect(r.takim.onbirFark).toBeGreaterThan(0);
    for (const x of r.oyuncular) expect(x.caSonra).toBeLessThanOrEqual(x.pa);
  });
});

describe('kulüp ayarı: dosya, geri alma ve ayrılık', () => {
  const dok = sentetikDok([{ ad: 'Alfa Kulübü', duzey: 118, paDolu: 2 }, { ad: 'Beta Spor', duzey: 124, paDolu: 0 }, { ad: 'Gama FK', duzey: 112, paDolu: 0 }]);

  function ortam() {
    const kok = gecici();
    const env = { API_FOOTBALL_DIR: join(kok, 'ham'), API_FOOTBALL_YEREL: join(kok, 'yerel') } as unknown as NodeJS.ProcessEnv;
    mkdirSync(env.API_FOOTBALL_DIR!, { recursive: true });
    mkdirSync(env.API_FOOTBALL_YEREL!, { recursive: true });
    writeFileSync(join(env.API_FOOTBALL_DIR!, 'oyun-paketi.json'), JSON.stringify(dok));
    // Sentetik API katmanı dosyaları: ayarın var olup olmamasından bağımsız kalmalıdır.
    writeFileSync(join(env.API_FOOTBALL_YEREL!, 'kalibrasyon-katmani.json'), JSON.stringify({ surum: 1, kip: 'temmuz-2026', tur: 'kalibrasyon-katmani', oyuncular: {} }));
    writeFileSync(join(env.API_FOOTBALL_YEREL!, 'kalibrasyon-katmani-guncel.json'), JSON.stringify({ surum: 1, kip: 'guncel-2026-27', tur: 'kalibrasyon-katmani', oyuncular: {} }));
    return { env, ayar: join(env.API_FOOTBALL_YEREL!, 'kulup-ayari.json'), katman: join(env.API_FOOTBALL_YEREL!, 'kalibrasyon-katmani.json'), guncel: join(env.API_FOOTBALL_YEREL!, 'kalibrasyon-katmani-guncel.json') };
  }
  const oku = (p: string): string => readFileSync(p, 'utf8');
  const sessiz = () => { /* konsola yazma */ };

  it('yazar, API katmanlarına DOKUNMAZ (bayt bayt aynı); ad içermez; motor ayrıştırıcısı kabul eder', async () => {
    const t = ortam();
    const k0 = oku(t.katman);
    const g0 = oku(t.guncel);
    const r = await M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.5, evet: true, kalibrasyonsuzOnay: true });
    expect(r.durum).toBe('yazildi');
    expect(oku(t.katman)).toBe(k0);
    expect(oku(t.guncel)).toBe(g0);
    const dosya = JSON.parse(oku(t.ayar));
    expect(dosya.kaynak).toBe('editor-kulup-ayari');
    const metin = oku(t.ayar);
    for (const o of dok.nations[0].leagues[0].clubs[0].players) { expect(metin).not.toContain(o.first); expect(metin).not.toContain(o.last); }
    expect(metin).not.toContain('Alfa');
    expect(metin).not.toContain('Kulübü');
    const motor = parseLocalLayer({ surum: 1, kip: 'temmuz-2026', baslangicYili: 2026, oyuncular: {}, kulupAyari: dosya }, 2026);
    expect(motor.adjust?.size).toBe(Object.keys(dosya.oyuncular).length);
    expect(existsSync(join(t.env.API_FOOTBALL_DIR!, 'rapor', 'kulup-ayari.html'))).toBe(true);
    expect(existsSync(join(t.env.API_FOOTBALL_DIR!, 'rapor', 'kulup-ayari.csv'))).toBe(true);
  });

  it('ikinci kez çalıştırmak birikmez (idempotent: aynı bayt); ikinci kulüp bağımsız eklenir ve birincisi değişmez', async () => {
    const t = ortam();
    await M.kulupAyari({ env: t.env, secici: 'Alfa', evet: true, kalibrasyonsuzOnay: true });
    const bir = oku(t.ayar);
    await M.kulupAyari({ env: t.env, secici: 'Alfa', evet: true, kalibrasyonsuzOnay: true });
    expect(oku(t.ayar)).toBe(bir);
    await M.kulupAyari({ env: t.env, secici: 'Beta', hedef: 2.0, evet: true, kalibrasyonsuzOnay: true });
    const iki = JSON.parse(oku(t.ayar));
    const a = JSON.parse(bir);
    expect(Object.keys(iki.kulupler)).toHaveLength(2);
    for (const [h, v] of Object.entries(a.oyuncular)) expect(iki.oyuncular[h]).toEqual(v);
    // Birinci kulüp yeniden hesaplanınca ikincinin kayıtları durur.
    await M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 3.0, evet: true, kalibrasyonsuzOnay: true });
    const uc = JSON.parse(oku(t.ayar));
    const betaAnahtarlari = iki.kulupler[Object.keys(iki.kulupler).find((k) => iki.kulupler[k].hedefCA === 2.0)!].oyuncular as string[];
    for (const h of betaAnahtarlari) expect(uc.oyuncular[h]).toEqual(iki.oyuncular[h]);
  });

  it('geri alma: tek kulüp kaldırılır, diğeri kalır; son kulüp kalkınca dosya silinir ve API katmanları değişmeden kalır', async () => {
    const t = ortam();
    const k0 = oku(t.katman);
    await M.kulupAyari({ env: t.env, secici: 'Alfa', evet: true, kalibrasyonsuzOnay: true });
    await M.kulupAyari({ env: t.env, secici: 'Beta', evet: true, kalibrasyonsuzOnay: true });
    const r1 = await M.kulupAyari({ env: t.env, secici: 'Alfa', kaldir: true, evet: true });
    expect(r1.durum).toBe('kaldirildi');
    const kalan = JSON.parse(oku(t.ayar));
    expect(Object.keys(kalan.kulupler)).toHaveLength(1);
    // Kalan dosya, yalnız Beta için hiç Alfa yokmuş gibi üretilen dosyayla aynıdır.
    const t2 = ortam();
    await M.kulupAyari({ env: t2.env, secici: 'Beta', evet: true, kalibrasyonsuzOnay: true });
    expect(oku(t.ayar)).toBe(oku(t2.ayar));
    const r2 = await M.kulupAyari({ env: t.env, kaldir: true, evet: true });
    expect(r2.durum).toBe('kaldirildi');
    expect(existsSync(t.ayar)).toBe(false);
    expect(oku(t.katman)).toBe(k0);
    expect((await M.kulupAyari({ env: t.env, kaldir: true, evet: true })).durum).toBe('yok');
  });

  it('onay verilmezse hiçbir dosya yazılmaz; onay istenemeyen ortamda --evet gerekir', async () => {
    const t = ortam();
    const r = await M.kulupAyari({ env: t.env, secici: 'Alfa', soru: async () => 'h', kalibrasyonsuzOnay: true });
    expect(r.durum).toBe('iptal');
    expect(existsSync(t.ayar)).toBe(false);
    await expect(M.kulupAyari({ env: t.env, secici: 'Alfa', kalibrasyonsuzOnay: true })).rejects.toThrow(/--evet/);
    const log = console.log;
    console.log = sessiz;
    try {
      expect((await M.kulupAyari({ env: t.env, secici: 'Alfa', soru: async () => 'e', kalibrasyonsuzOnay: true })).durum).toBe('yazildi');
    } finally { console.log = log; }
    expect(existsSync(t.ayar)).toBe(true);
  });

  it('çıktılar: CSV Excel için BOM + noktalı virgül; HTML kaçışlıdır ve önce/sonra tablosu ile uyarıyı taşır', () => {
    const r = M.ayarHesapla({ dok, secici: 'Alfa', hedef: 2.5 });
    const csv = M.csvMetni(r) as string;
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.split('\r\n')[0]).toContain('ca_once;ca_sonra');
    const html = M.htmlMetni(r) as string;
    expect(html).toContain('ÖLÇÜLMEDİ');
    expect(html).toContain('İlk 11 ortalama CA');
    expect(html).not.toMatch(/<script/i);
    expect(M.ozetMetni(r)).toContain('Sportif etki');
  });
});

describe('kulüp ayarı: motorla uyum', () => {
  it('aracın ürettiği dosya motorda (calibratePlayer) aynı özellikleri ve aynı CA değerini verir', () => {
    const dok = sentetikDok([{ ad: 'Alfa Kulübü', duzey: 118, paDolu: 6 }]);
    const r = M.ayarHesapla({ dok, secici: 'Alfa', hedef: 2.5 });
    const dosya = M.dosyayaIsle(null, r.ayar);
    const cal = parseLocalLayer({ surum: 1, kip: 'temmuz-2026', baslangicYili: 2026, kulupAyari: dosya }, 2026);
    let uygulanan = 0;
    for (const x of r.oyuncular) {
      const o = dok.nations[0].leagues[0].clubs[0].players.find((q: Modul) => q.key === x.anahtar);
      const p = { attrs: [...o.game.attrs], pos: o.game.posFam, pa: o.game.pa, ca: o.game.ca } as never as Parameters<typeof calibratePlayer>[0];
      calibratePlayer(p, o.key, cal);
      expect(p.ca).toBe(x.caSonra);
      expect(p.pa).toBe(x.paSonra);
      expect(p.ca).toBeLessThanOrEqual(p.pa);
      if (x.kazanc > 0) uygulanan++;
    }
    expect(uygulanan).toBeGreaterThan(0);
  });
});

describe('kulüp ayarı: komut satırı ve Windows menüsü', () => {
  const ARAC = new URL('../../scripts/apifootball/', import.meta.url).pathname;
  const ps = readFileSync(join(ARAC, 'windows', 'baslat.ps1'), 'utf8');
  const cli = readFileSync(join(ARAC, 'cli.mjs'), 'utf8');

  it('cli.mjs komutu tanır ve yardımda yer alır; menü 14 doğru komuta bağlı, Start-Process deseni korunur', () => {
    expect(cli).toContain("case 'kulup-ayari'");
    expect(cli).toContain('kulup-ayari --kulup');
    expect(ps).toMatch(/Yaz '\s+14 {2}Kulüp editör ayarı/);
    expect(ps).toContain("'14' { [void](Kulup-Ayari-Calistir) }");
    expect(ps).toContain("'kulup-ayari' { exit (Kulup-Ayari-Calistir) }");
    expect(ps).toContain("@('kulup-ayari', '--kaldir')");
    expect(ps).toContain('Start-Process -FilePath \'node\' -ArgumentList $arg -NoNewWindow -Wait -PassThru');
  });
});
