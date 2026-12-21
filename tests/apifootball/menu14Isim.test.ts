/**
 * Menü 14 (kulüp editör ayarı) uçtan uca GERÇEK İSİM testi: sentetik oyun paketi + sentetik isim paketiyle terminal metni, CSV ve HTML raporu.
 * Doğrulanmış kaydı olan her oyuncu/kulübün kurgusal adı ANA gösterimde geçmez, "gerçek" ad geçer; mod kapalıyken tersi; eşleşmemiş kayıt kurgusal kalır.
 * Bütün adlar uydurmadır (gerçek kişi/kulüp adı YOKTUR); ayar dosyası ve anahtarlar mod/paketten bağımsız bayt bayt aynıdır.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { ATTR_KEYS, POS_KEYS, POS_NATURAL, POS_WEIGHTS, POS_WEIGHT_SUMS } from '../../src/engine/model/attrs';
import { computeCa } from '../../src/engine/player/rating';
import { gecici, yukle, type Modul } from './araclar';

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


// ---- test verisi -----------------------------------------------------------------------------------------------------------------------

/** Sentetik döküm: iki "Alfa" kulübü (belirsiz arama için), Beta ve Gama. Alfa Kulübü'nde tarihli ayrılışı olan bir oyuncu da vardır. */
function dokKur(): Modul {
  const dok = sentetikDok([{ ad: 'Alfa Kulübü', duzey: 118, paDolu: 0 }, { ad: 'Beta Spor', duzey: 124, paDolu: 0 }, { ad: 'Gama FK', duzey: 112, paDolu: 0 }, { ad: 'Alfa Atletik', duzey: 110, paDolu: 0 }]);
  const alfa = dok.nations[0].leagues[0].clubs[0];
  const ayrilan = alfa.players.find((o: Modul) => o.baslangic.durum === 'kadro' && !o.game.u19 && o.game.clubId === alfa.id && o.game.bestPos === 'DC' && o !== alfa.players[3]);
  ayrilan.baslangic.ayrilis = '2026-08-15';
  return dok;
}

const KURGUSAL_ADI = (o: Modul): string => `${o.first} ${o.last}`;
const oyunculariGez = (dok: Modul): Modul[] => dok.nations.flatMap((n: Modul) => n.leagues.flatMap((l: Modul) => l.clubs.flatMap((c: Modul) => c.players)));

interface Kur { env: NodeJS.ProcessEnv; ayar: string; rapor: string; isim: string; dok: Modul; eslesmeyen: Modul[]; gercekAd: Map<string, string>; kurgusalKulup: Map<string, string> }

/** Ortamı kurar. `paketYaz=false`: isim paketi dosyası hiç yazılmaz. Eşleşmeyen = ilk 11'den iki oyuncu (ilk 11 listesi paketsiz çalıştırmayla belirlenir). */
async function ortamKur(M: Modul, { paketYaz = true, takma = null }: { paketYaz?: boolean; takma?: Record<string, string> | null } = {}): Promise<Kur> {
  const P = await yukle('isim-paketi');
  const dok = dokKur();
  const kok = gecici();
  const env = { API_FOOTBALL_DIR: join(kok, 'ham'), API_FOOTBALL_YEREL: join(kok, 'yerel'), API_FOOTBALL_ISIM: join(kok, 'isimler') } as unknown as NodeJS.ProcessEnv;
  for (const d of [env.API_FOOTBALL_DIR!, env.API_FOOTBALL_YEREL!, env.API_FOOTBALL_ISIM!]) mkdirSync(d, { recursive: true });
  writeFileSync(join(env.API_FOOTBALL_DIR!, 'oyun-paketi.json'), JSON.stringify(dok));
  writeFileSync(join(env.API_FOOTBALL_YEREL!, 'kalibrasyon-katmani.json'), JSON.stringify({ surum: 1, kip: 'temmuz-2026', tur: 'kalibrasyon-katmani', oyuncular: {} }));
  writeFileSync(join(env.API_FOOTBALL_YEREL!, 'kalibrasyon-katmani-guncel.json'), JSON.stringify({ surum: 1, kip: 'guncel-2026-27', tur: 'kalibrasyon-katmani', oyuncular: {} }));
  // İlk 11'i paketsiz hesapla; ilk iki oyuncu "eşleşmemiş" kalır.
  const ilk = M.ayarHesapla({ dok, secici: 'Alfa Kulübü', hedef: 2.5 });
  const eslesmeyenAnahtar = new Set<string>(ilk.oyuncular.slice(0, 2).map((x: Modul) => x.anahtar));
  const oyuncular: Record<string, Modul> = {};
  const gercekAd = new Map<string, string>();
  let n = 0;
  for (const o of oyunculariGez(dok)) {
    n++;
    if (eslesmeyenAnahtar.has(o.key)) continue;
    const ad = `Gercek${n} Yazar${n}`;
    gercekAd.set(o.key, ad);
    oyuncular[P.oyuncuAnahtari(o.key)] = { ad: `Gercek${n}`, soyad: `Yazar${n}`, tam: `Gercek${n} Resmi Yazar${n}` };
  }
  const kulupler: Record<string, Modul> = {};
  const kurgusalKulup = new Map<string, string>();
  const gercekKulup: Record<string, string> = { 'Alfa Kulübü': 'Alfa Gercek Spor Kulubu', 'Beta Spor': 'Beta Gercek Kulubu', 'Alfa Atletik': 'Atletik Gercek Birligi' }; // Gama FK EŞLEŞMEMİŞ
  for (const [paketAd, gad] of Object.entries(gercekKulup)) { kulupler[P.kulupAnahtari('TUR', paketAd)] = { ad: gad, kod: paketAd.slice(0, 3).toUpperCase(), stadyum: `${gad} Stadi` }; kurgusalKulup.set(paketAd, gad); }
  const paket = { surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: '2026-12-20', oyuncular, kulupler, hocalar: {}, ligler: { 'TUR|1': { ad: 'Sentetik Birinci Lig' } }, kupalar: {} };
  if (paketYaz) writeFileSync(join(env.API_FOOTBALL_ISIM!, 'gercek-isimler.json'), JSON.stringify(paket));
  if (takma) writeFileSync(join(env.API_FOOTBALL_ISIM!, 'kulup-takma-adlari.json'), JSON.stringify(takma));
  return { env, ayar: join(env.API_FOOTBALL_YEREL!, 'kulup-ayari.json'), rapor: join(env.API_FOOTBALL_DIR!, 'rapor'), isim: env.API_FOOTBALL_ISIM!, dok, eslesmeyen: oyunculariGez(dok).filter((o) => eslesmeyenAnahtar.has(o.key)), gercekAd, kurgusalKulup };
}

/** Kurgusal adın (tam sözcük sınırıyla) metinde geçip geçmediği. */
const gecer = (metin: string, ad: string): boolean => new RegExp(`(?<![\\p{L}\\p{N}])${ad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'u').test(metin);

/** CSV'yi (";" ayırıcı, BOM'lu, tırnaksız sentetik veri) { başlık → sütun dizisi } yapar. */
function csvSutunlar(metin: string): Record<string, string[]> {
  const satirlar = metin.replace(/^\ufeff/, '').trim().split(/\r?\n/).map((s) => s.split(';'));
  const [baslik, ...govde] = satirlar;
  return Object.fromEntries(baslik!.map((b, i) => [b, govde.map((s) => s[i] ?? '')]));
}

let M: Modul;
beforeAll(async () => { M = await yukle('kulup-ayari'); });
const sessizLog = () => vi.spyOn(console, 'log').mockImplementation(() => {});
const calistir = (t: Kur, o: Modul = {}) => M.kulupAyari({ env: t.env, secici: 'Alfa Gercek Spor Kulubu', hedef: 2.5, evet: true, kalibrasyonsuzOnay: true, ...o });
const kadroKapsami = (t: Kur): Modul[] => oyunculariGez(t.dok).filter((o) => o.baslangic.ayrilis === '2026-08-15');

describe('menü 14: gerçek isim modu (terminal, CSV, HTML)', () => {
  it('gerçek isim modu AÇIK: eşleşmiş oyuncu ve kulübün kurgusal adı ana gösterimde YOKTUR, gerçek ad vardır (terminal metni)', async () => {
    const t = await ortamKur(M);
    const log = sessizLog();
    const r = await calistir(t);
    log.mockRestore();
    expect(r.durum).toBe('yazildi');
    const metin: string = r.metin;
    expect(metin).toContain('Gerçek isim modu: açık (paket var)');
    // Kulüp: gerçek ad var, kurgusal paket adı yok (Gama FK eşleşmemiş: kurgusal kalır)
    expect(gecer(metin, 'Alfa Kulübü')).toBe(false);
    expect(metin).toContain('Alfa Gercek Spor Kulubu');
    // İlk 11: eşleşmişlerin gerçek adı var, kurgusal adı yok; eşleşmeyen iki oyuncu kurgusal kalır
    const onbir = r.sonuc.oyuncular as Modul[];
    expect(onbir).toHaveLength(11);
    const eslesmeyen = new Set(t.eslesmeyen.map((o) => o.key));
    let eslesen = 0;
    for (const x of onbir) {
      if (eslesmeyen.has(x.anahtar)) { expect(metin).toContain(x.kurgusalAd); expect(x.adGercek).toBe(false); continue; }
      eslesen++;
      expect(x.adGercek).toBe(true);
      expect(gecer(metin, x.kurgusalAd), `kurgusal ad geçmemeli: ${x.kurgusalAd}`).toBe(false);
      expect(metin).toContain(x.ad);
      expect(x.ad).toBe(t.gercekAd.get(x.anahtar));
    }
    expect(eslesen).toBe(9);
    // Lig sırası: eşleşen kulüpler gerçek ad, eşleşmeyen (Gama FK) kurgusal
    expect(r.sonuc.ligSirali.map((x: Modul) => x.ad).sort()).toEqual(['Alfa Gercek Spor Kulubu', 'Atletik Gercek Birligi', 'Beta Gercek Kulubu', 'Gama FK']);
    expect(r.sonuc.ligSirali.filter((x: Modul) => x.biz)).toHaveLength(1);
    // Kadro kapsamı (tarihli ayrılış listesi) ve uyarılar da gerçek ad kullanır
    const ayrilan = kadroKapsami(t)[0]!;
    expect(r.sonuc.kadro.dogrulanmadi.map((x: Modul) => x.ad)).toContain(t.gercekAd.get(ayrilan.key));
    expect(gecer(metin, KURGUSAL_ADI(ayrilan))).toBe(false);
    expect(metin).toContain(t.gercekAd.get(ayrilan.key));
    // Kapsamdaki hiçbir eşleşmiş oyuncunun kurgusal adı terminal metninde geçmez
    for (const o of oyunculariGez(t.dok).filter((x) => t.gercekAd.has(x.key) && x.game)) expect(gecer(metin, KURGUSAL_ADI(o)), KURGUSAL_ADI(o)).toBe(false);
  });

  it('CSV: ana ad sütunu gerçek ad; kurgusal ad YALNIZ denetim sütunlarında (kurgusal_ad, paket_kimligi, ad_kaynagi)', async () => {
    const t = await ortamKur(M);
    const log = sessizLog();
    await calistir(t);
    log.mockRestore();
    const csv = readFileSync(join(t.rapor, 'kulup-ayari.csv'), 'utf8');
    const c = csvSutunlar(csv);
    expect(Object.keys(c).slice(-3)).toEqual(['kurgusal_ad', 'paket_kimligi', 'ad_kaynagi']);
    expect(Object.keys(c).indexOf('oyuncu')).toBe(1);
    const eslesmeyen = new Set(t.eslesmeyen.map((o) => KURGUSAL_ADI(o)));
    let gercek = 0;
    c.oyuncu!.forEach((ad, i) => {
      const kurgu = c.kurgusal_ad![i]!;
      if (eslesmeyen.has(kurgu)) { expect(ad).toBe(kurgu); expect(c.ad_kaynagi![i]).toBe('kurgusal'); return; }
      gercek++;
      expect(ad).not.toBe(kurgu);
      expect(ad).toMatch(/^Gercek\d+ Yazar\d+$/);
      expect(c.ad_kaynagi![i]).toBe('gercek');
    });
    expect(gercek).toBe(9);
    // Denetim sütunları dışındaki hiçbir sütunda eşleşmiş oyuncunun kurgusal adı geçmez
    const digerHucreler = Object.entries(c).filter(([b]) => b !== 'kurgusal_ad').flatMap(([, v]) => v).join('\n');
    for (const o of oyunculariGez(t.dok).filter((x) => t.gercekAd.has(x.key))) expect(gecer(digerHucreler, KURGUSAL_ADI(o))).toBe(false);
    // Kadro CSV'si: oyuncu sütunu gerçek ad, kurgusal ad ayrı denetim sütununda
    const kc = csvSutunlar(readFileSync(join(t.rapor, 'kulup-ayari-kadro.csv'), 'utf8'));
    const ayrilan = kadroKapsami(t)[0]!;
    expect(kc.oyuncu).toContain(t.gercekAd.get(ayrilan.key));
    expect(kc.kurgusal_ad).toContain(KURGUSAL_ADI(ayrilan));
    expect(kc.oyuncu!.join('\n')).not.toContain(KURGUSAL_ADI(ayrilan));
  });

  it('HTML raporu: başlık, oyuncu tablosu, kadro kapsamı ve lig tablosu gerçek adlarla; eşleşmiş kurgusal ad HİÇ geçmez', async () => {
    const t = await ortamKur(M);
    const log = sessizLog();
    await calistir(t);
    log.mockRestore();
    const html = readFileSync(join(t.rapor, 'kulup-ayari.html'), 'utf8');
    expect(html).toContain('<h1>Editör kulüp ayarı: Alfa Gercek Spor Kulubu</h1>');
    expect(html).toContain('Gerçek isim modu: açık (paket var)');
    expect(html).toContain('Beta Gercek Kulubu'); // lig tablosu
    expect(html).toContain('Gama FK'); // eşleşmemiş kulüp kurgusal
    expect(gecer(html, 'Alfa Kulübü')).toBe(false);
    expect(gecer(html, 'Beta Spor')).toBe(false);
    expect(gecer(html, 'Alfa Atletik')).toBe(false);
    for (const o of oyunculariGez(t.dok).filter((x) => t.gercekAd.has(x.key))) expect(gecer(html, KURGUSAL_ADI(o)), KURGUSAL_ADI(o)).toBe(false);
    for (const o of t.eslesmeyen) expect(html).toContain(KURGUSAL_ADI(o)); // eşleşmeyen: kurgusal kalır
    for (const o of oyunculariGez(t.dok).slice(0, 3)) if (t.gercekAd.has(o.key) && html.includes(t.gercekAd.get(o.key)!)) expect(html).toMatch(/Gercek\d+ Yazar\d+/);
    // "biz" satırı lig tablosunda tam olarak bir kez (ad değil kimlikle işaretlenir)
    expect(html.match(/<tr class="biz">/g)).toHaveLength(1);
  });

  it('gerçek isim modu KAPALI (--isim kurgusal): kurgusal ad ana gösterimde, gerçek ad hiçbir yerde yok; ayar dosyası mod/paketten bağımsız bayt bayt aynı', async () => {
    const acik = await ortamKur(M);
    const kapali = await ortamKur(M);
    const paketsiz = await ortamKur(M, { paketYaz: false });
    const log = sessizLog();
    const ra = await calistir(acik);
    const rk = await calistir(kapali, { isimModu: 'kurgusal' });
    const rp = await calistir(paketsiz, { secici: 'Alfa Kulübü' });
    log.mockRestore();
    expect(rk.metin).toContain('Gerçek isim modu: kapalı (paket var; kurgusal ad istendi)');
    expect(rp.metin).toContain('Gerçek isim modu: kapalı (paket yok)');
    for (const r of [rk, rp]) {
      expect(r.metin).not.toMatch(/Gercek\d+ Yazar\d+/);
      expect(r.metin).not.toContain('Gercek Spor');
      expect(r.metin).toContain('Alfa Kulübü');
      for (const x of r.sonuc.oyuncular) expect(r.metin).toContain(x.kurgusalAd);
    }
    for (const k of [kapali, paketsiz]) {
      const html = readFileSync(join(k.rapor, 'kulup-ayari.html'), 'utf8');
      expect(html).not.toMatch(/Gercek\d+ Yazar\d+/);
      expect(html).toContain('Alfa Kulübü');
      const csv = csvSutunlar(readFileSync(join(k.rapor, 'kulup-ayari.csv'), 'utf8'));
      expect(csv.oyuncu).toEqual(csv.kurgusal_ad);
      expect(new Set(csv.ad_kaynagi)).toEqual(new Set(['kurgusal']));
    }
    // Ayar dosyası: yalnız anahtarlar ve sayılar; gerçek ad içermez ve moddan bağımsız aynıdır (kullanıcının mevcut ayarı korunur)
    const a = readFileSync(acik.ayar, 'utf8');
    expect(a).toBe(readFileSync(kapali.ayar, 'utf8'));
    expect(a).not.toMatch(/Gercek|Yazar/);
    expect(JSON.parse(a).kulupler).toBeTruthy();
    // Sonuç hesapları (CA farkı) aynı: isim katmanı yalnız gösterimdir
    expect(ra.sonuc.takim.onbirFark).toBe(rk.sonuc.takim.onbirFark);
    expect(ra.sonuc.oyuncular.map((x: Modul) => [x.anahtar, x.kazanc])).toEqual(rk.sonuc.oyuncular.map((x: Modul) => [x.anahtar, x.kazanc]));
  });

  it('kulüp seçimi: gerçek ad, kurgusal ad, takma ad (FB) ve aksansız/küçük harfli arama aynı kulübü bulur', async () => {
    const t = await ortamKur(M, { takma: { FB: 'TUR|Alfa Kulübü' } });
    const log = sessizLog();
    const adlar: string[] = [];
    for (const secici of ['Alfa Gercek Spor Kulubu', 'ALFA GERCEK SPOR', 'Alfa Kulübü', 'alfa kulubu', 'FB', 'fb', 'Alfa K']) {
      const r = await calistir(t, { secici });
      expect(r.durum, secici).toBe('yazildi');
      adlar.push(r.sonuc.kulup.kurgusalAd);
    }
    log.mockRestore();
    expect(new Set(adlar)).toEqual(new Set(['Alfa Kulübü']));
  });

  it('belirsiz arama: etkileşimsizde hata (aday listesi mesajda, gerçek adlarla); etkileşimlide numaralı seçim; geçersiz numara iptal; sessizce kulüp seçilmez', async () => {
    const t = await ortamKur(M);
    await expect(calistir(t, { secici: 'Alfa' })).rejects.toThrow(/birden çok kulübe uyuyor: .*Alfa Gercek Spor Kulubu.*Atletik Gercek Birligi|birden çok kulübe uyuyor: .*Atletik Gercek Birligi.*Alfa Gercek Spor Kulubu/s);
    await expect(calistir(t, { secici: 'Alfa' })).rejects.not.toThrow(/Alfa Kulübü|Alfa Atletik/);
    expect(existsSync(t.ayar)).toBe(false); // hiçbir şey yazılmadı
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const sorular: string[] = [];
    const r = await calistir(t, { secici: 'Alfa', soru: async (m: string) => { sorular.push(m); return '2'; } });
    const liste = log.mock.calls.map((c) => String(c[0])).find((m) => /birden çok kulübe uyuyor/.test(m))!;
    log.mockRestore();
    expect(liste).toMatch(/1\) .* \(TUR, kademe 1\)/);
    expect(liste).toMatch(/2\) .* \(TUR, kademe 1\)/);
    expect(liste).not.toMatch(/Alfa Kulübü|Alfa Atletik/); // gerçek ad modu: kurgusal adlar listede yok
    expect(sorular[0]).toMatch(/Numara seçin/);
    const ikinci = /2\) (.*) \(TUR/.exec(liste)![1]!;
    expect(r.sonuc.kulup.ad).toBe(ikinci);
    await expect(calistir(t, { secici: 'Alfa', soru: async () => '9' })).rejects.toThrow(/Geçerli bir numara/);
    await expect(calistir(t, { secici: 'Alfa', soru: async () => '' })).rejects.toThrow(/Geçerli bir numara/);
  });

  it('"içinde geçen" tek aday sessizce seçilmez: etkileşimsizde hata, etkileşimlide onay sorusu', async () => {
    const t = await ortamKur(M);
    await expect(calistir(t, { secici: 'Gercek Birligi' })).rejects.toThrow(/yalnız bir kulübün adının içinde geçiyor/);
    const log = sessizLog();
    const r = await calistir(t, { secici: 'Gercek Birligi', soru: async () => 'e' });
    expect(r.sonuc.kulup.ad).toBe('Atletik Gercek Birligi');
    await expect(calistir(t, { secici: 'Gercek Birligi', soru: async () => 'h' })).rejects.toThrow(/onaylanmadı/);
    log.mockRestore();
  });

  it('takma ad kaydet: kulüp seçilince yerel dosyaya yazılır; sonraki aramada FB bulunur; çakışan takma ad ezilmez', async () => {
    const t = await ortamKur(M);
    const log = sessizLog();
    const r = await calistir(t, { takmaAd: 'FB' });
    expect(r.metin).toContain('Takma ad kaydedildi: "FB" → Alfa Gercek Spor Kulubu');
    const dosya = JSON.parse(readFileSync(join(t.isim, 'kulup-takma-adlari.json'), 'utf8'));
    expect(dosya).toEqual({ FB: 'TUR|Alfa Kulübü' });
    expect(JSON.stringify(dosya)).not.toContain('Gercek'); // dosya paket kimliğiyle anahtarlanır, gerçek ad yazmaz
    expect((await calistir(t, { secici: 'FB' })).sonuc.kulup.kurgusalAd).toBe('Alfa Kulübü');
    const r2 = await calistir(t, { secici: 'Beta Gercek Kulubu', takmaAd: 'FB' });
    expect(r2.metin).toContain('başka bir kulübe bağlı');
    expect(JSON.parse(readFileSync(join(t.isim, 'kulup-takma-adlari.json'), 'utf8'))).toEqual({ FB: 'TUR|Alfa Kulübü' });
    log.mockRestore();
  });

  it('geri alma (--kaldir) mesajı da gerçek adı kullanır', async () => {
    const t = await ortamKur(M);
    const log = sessizLog();
    await calistir(t);
    const r = await M.kulupAyari({ env: t.env, secici: 'Alfa Gercek Spor Kulubu', kaldir: true, evet: true });
    log.mockRestore();
    expect(r.durum).toBe('kaldirildi');
    expect(r.metin).toContain('Alfa Gercek Spor Kulubu');
    expect(r.metin).not.toContain('Alfa Kulübü');
  });

  it('bozuk isim paketi güvenli düşer: kurgusal ad, hata yok', async () => {
    const t = await ortamKur(M);
    writeFileSync(join(t.isim, 'gercek-isimler.json'), '{ bozuk');
    const uyar = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const log = sessizLog();
    const r = await calistir(t, { secici: 'Alfa Kulübü' });
    log.mockRestore();
    uyar.mockRestore();
    expect(r.durum).toBe('yazildi');
    expect(r.metin).toContain('Alfa Kulübü');
    expect(r.metin).toContain('kapalı (paket bozuk)');
  });
});

describe('cli: --isim bayrağı ve isim-modu komutu (menü 20)', () => {
  const CLI = new URL('../../scripts/apifootball/cli.mjs', import.meta.url).pathname;
  const kos = (t: Kur, ...arg: string[]) => spawnSync('node', [CLI, ...arg], { env: { ...process.env, API_FOOTBALL_DIR: t.env.API_FOOTBALL_DIR, API_FOOTBALL_YEREL: t.env.API_FOOTBALL_YEREL, API_FOOTBALL_ISIM: t.env.API_FOOTBALL_ISIM, API_FOOTBALL_ISIM_MODU: '' }, encoding: 'utf8' });

  it('isim-modu: durum, değiştir (yalnız yerel mod.json yazılır), paket yokken değiştirilemez', async () => {
    const t = await ortamKur(M);
    expect(kos(t, 'isim-modu').stdout).toContain('Gerçek isim modu: açık (paket var)');
    const d = kos(t, 'isim-modu', 'degistir');
    expect(d.status).toBe(0);
    expect(d.stdout).toContain('kapalı (paket var; kurgusal ad istendi)');
    expect(JSON.parse(readFileSync(join(t.isim, 'mod.json'), 'utf8'))).toEqual({ mod: 'kurgusal' });
    expect(kos(t, 'isim-modu').stdout).toContain('kapalı');
    expect(kos(t, 'isim-modu', 'gercek').stdout).toContain('açık (paket var)');
    expect(kos(t, 'isim-modu', 'saçma').status).not.toBe(0);
    const bos = await ortamKur(M, { paketYaz: false });
    const r = kos(bos, 'isim-modu', 'degistir');
    expect(r.status).toBe(1);
    expect(r.stdout).toContain('önce menü 9');
    expect(existsSync(join(bos.isim, 'mod.json'))).toBe(false);
  });

  it('kulup-ayari komutu: genel --isim kurgusal bayrağı bütün çıktıyı kurgusal yapar; bayraksız gerçek ad', async () => {
    const t = await ortamKur(M);
    const kalibrasyonsuz = ['kulup-ayari', '--kulup', 'FB', '--evet', '--kalibrasyonsuz-evet'];
    writeFileSync(join(t.isim, 'kulup-takma-adlari.json'), JSON.stringify({ FB: 'TUR|Alfa Kulübü' }));
    const a = kos(t, ...kalibrasyonsuz);
    expect(a.status, a.stderr).toBe(0);
    expect(a.stdout).toContain('Alfa Gercek Spor Kulubu');
    expect(a.stdout).not.toContain('Alfa Kulübü');
    const k = kos(t, ...kalibrasyonsuz, '--isim', 'kurgusal');
    expect(k.status, k.stderr).toBe(0);
    expect(k.stdout).toContain('Alfa Kulübü');
    expect(k.stdout).not.toMatch(/Gercek\d+ Yazar\d+|Alfa Gercek/);
    expect(kos(t, 'kulup-ayari', '--kulup', 'FB', '--evet', '--kalibrasyonsuz-evet', '--isim', 'belki').status).not.toBe(0);
  });
});
