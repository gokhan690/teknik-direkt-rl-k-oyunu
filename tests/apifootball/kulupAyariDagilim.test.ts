/**
 * Kulüp ayarı (V8): oyuncu başına sınır ve dengeli dağılım, ulaşılamayan hedefin açıkça raporlanması, isteğe bağlı PA artışının oyuncu başı sınırı,
 * gerçek API kalibrasyonu yoksa işlemden ÖNCE uyarı ve başlangıç/güncel kadro kipi. Bütün veri sentetiktir (uydurma ad ve kimlikler); API sorgusu yoktur.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { ATTR_KEYS, POS_KEYS, POS_NATURAL, POS_WEIGHTS, POS_WEIGHT_SUMS } from '../../src/engine/model/attrs';
import { computeCa } from '../../src/engine/player/rating';
import { gecici, yukle, type Modul } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ONBIR = ['GK', 'DL', 'DC', 'DC', 'DR', 'DM', 'MC', 'AMC', 'AML', 'AMR', 'ST'];
const lcg = (tohum: number) => { let s = tohum >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/**
 * İki kulüplü sentetik döküm. Alfa'nın ilk 11'i (her yuvada bir oyuncu) güçlüdür; ilk `paDolu` yuvadaki oyuncunun PA'sı CA'ya EŞİTTİR (artış alanı yok),
 * kalanın PA'sı CA + 14. Alfa'nın 5 yedeği (zayıf, PA = CA + 20) ilk 11'e girmez: alanları olsa da güçlendirmeye alınmamalıdır.
 */
function dok(paDolu: number): Modul {
  const rnd = lcg(5);
  let sayac = 0;
  const oyuncu = (ad: string, mevki: string, duzey: number, kn: number, pa: (ca: number) => number): Modul => {
    const p = POS_KEYS.indexOf(mevki as (typeof POS_KEYS)[number]);
    const w = POS_WEIGHTS[p]!;
    const attrs = ATTR_KEYS.map((_, i) => Math.max(10, Math.min(200, Math.round(duzey + w[i]! * 2.5 - 12 + (rnd() - 0.5) * 12))));
    const posFam = POS_KEYS.map((m) => (m === mevki ? 20 : 3));
    const ca = computeCa(attrs, posFam);
    sayac++;
    return {
      key: `syn:${ad}`, first: `Ad${sayac}`, last: `Soy${sayac}`, born: 1996, givenAttrs: [], baslangic: { durum: 'kadro', ayrilis: null },
      game: { id: sayac, ca, pa: pa(ca), attrs, clubId: kn, posFam, bestPos: mevki, wage: 100000, wageKaynak: 'tahmin', value: ca * 100000, gridV: Array.from({ length: 31 }, (_, d) => (ca + d - 15) * 100000), gridW: Array.from({ length: 31 }, (_, d) => 100000 + (ca + d - 15) * 1000) },
    };
  };
  const alfa: Modul[] = ONBIR.map((m, i) => oyuncu(`Alfa:${m}${i}`, m, 118, 0, (ca) => (i < paDolu ? ca : ca + 14)));
  for (const m of ['GK', 'DC', 'MC', 'AMC', 'ST']) alfa.push(oyuncu(`Alfa:yedek${m}`, m, 90, 0, (ca) => ca + 20));
  const beta: Modul[] = ONBIR.map((m, i) => oyuncu(`Beta:${m}${i}`, m, 124, 1, (ca) => ca + 14));
  return {
    startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, attrKeys: [...ATTR_KEYS],
    esit: { posKeys: [...POS_KEYS], posWeights: POS_WEIGHTS.map((w) => [...w]), posWeightSums: [...POS_WEIGHT_SUMS], posNatural: POS_NATURAL },
    nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [{ name: 'Alfa Kulübü', key: 'TUR|1|Alfa Kulübü', id: 0, gameId: 0, players: alfa }, { name: 'Beta Spor', key: 'TUR|1|Beta Spor', id: 1, gameId: 1, players: beta }] }] }],
  };
}

let M: Modul; let K: Modul; let I: Modul;
beforeAll(async () => { M = await yukle('kulup-ayari'); K = await yukle('katman-oku'); I = await yukle('iceaktar'); });

const anahtarlar = (r: Modul): string[] => r.oyuncular.map((x: Modul) => x.anahtar);
const kazanclar = (r: Modul): number[] => r.oyuncular.map((x: Modul) => x.kazanc);
const topla = (l: number[]): number => l.reduce((a, b) => a + b, 0);

describe('dağılım: oyuncu başına sınır ve yığılma yok (11 oyuncudan 7\'si CA = PA, hedef +2)', () => {
  const d = dok(7);
  // ESKİ davranış (V7): oyuncu başı sınır 6, pay sınırı yok. YENİ: sabitler.
  let eski: Modul; let yeni: Modul;
  beforeAll(() => {
    eski = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 2.0, oyuncuSiniri: 6, paySiniri: 1 });
    yeni = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 2.0 });
  });

  it('önce/sonra tablosu (rapor için konsola yazılır)', () => {
    const satir = (ad: string, r: Modul) => `${ad}: hedef +${r.ulasma.hedefToplam} (ort +${r.ulasma.hedefOrt}) → ulaşılan +${r.ulasma.ulasilanToplam} (ort +${r.ulasma.ulasilanOrt}); oyuncu başı artışlar [${kazanclar(r).join(', ')}]; en çok pay ${Math.max(...kazanclar(r))}`;
    console.info(`\n${satir('ESKİ (sınır 6, pay sınırı yok)', eski)}\n${satir('YENİ (sınır 4, pay %25)', yeni)}`);
    expect(yeni.ulasma.caPaDoluAdet).toBe(7);
    expect(eski.ulasma.caPaDoluAdet).toBe(7);
  });

  it('eski davranış: hedefe ulaşılır ama artış alanı olan 4 oyuncuya yığılır (oyuncu başı sınırın üstünde)', () => {
    expect(Math.max(...kazanclar(eski))).toBeGreaterThan(M.OYUNCU_CA_SINIRI);
    expect(kazanclar(eski).filter((k) => k > 0)).toHaveLength(4);
  });

  it('yeni davranış: hiçbir oyuncu sınırı aşmaz; tek oyuncunun payı toplamın %25\'inden fazla değil; yığılma yok', () => {
    for (const k of kazanclar(yeni)) expect(k).toBeLessThanOrEqual(M.OYUNCU_CA_SINIRI);
    // Pay sınırı İSTENEN toplama göre tanımlıdır (hedef × ilk 11): tek oyuncu istenen toplamın en çok %25'ini alır.
    expect(topla(kazanclar(yeni))).toBeGreaterThan(0);
    for (const k of kazanclar(yeni)) expect(k / yeni.ulasma.hedefToplam).toBeLessThanOrEqual(M.OYUNCU_PAY_SINIRI + 1e-9);
    expect(yeni.ulasma.payTavani).toBe(5);
    expect(Math.max(...kazanclar(yeni))).toBeLessThan(Math.max(...kazanclar(eski)));
  });

  it('hedefe ulaşılamadığı GİZLENMEZ: ulaşılan < hedef, neden = 7 oyuncuda CA=PA, seçenekler a/b/c; uyarı ve metin bunu açıkça yazar', () => {
    const u = yeni.ulasma;
    expect(u.tamam).toBe(false);
    expect(u.hedefToplam).toBe(22);
    expect(u.ulasilanToplam).toBeLessThan(u.hedefToplam);
    expect(u.ulasilanToplam).toBe(topla(kazanclar(yeni)));
    expect(u.ulasilanOrt).toBeCloseTo(yeni.takim.onbirFark, 1);
    expect(u.caPaDoluAdet).toBe(7);
    expect(u.nedenler.pa).toBe(7);
    // Artış alanı olan 4 oyuncunun her biri ya oyuncu başı sınıra ya da özellik kapasitesine dayanır; hiçbiri sınırı aşmaz.
    expect(u.nedenler.oyuncuSiniri + u.nedenler.kapasite).toBe(4);
    expect(u.secenekler).toEqual(['devam', 'iptal', 'pa-artir']);
    const uyari = yeni.uyarilar.join(' ');
    expect(uyari).toMatch(/Hedefin tamamına ulaşılamadı/);
    expect(uyari).toMatch(/7\/11 oyuncuda CA = PA/);
    expect(uyari).toMatch(/--pa-artir/);
    const metin = M.ozetMetni(yeni) as string;
    expect(metin).toMatch(/HEDEF \/ ULAŞILAN: hedef \+2 CA \(toplam \+22\)/);
    expect(metin).toMatch(/ULAŞILAMADI/);
    expect(M.htmlMetni(yeni)).toContain('HEDEFE ULAŞILAMADI');
  });

  it('PA değişmez (varsayılan): paArtis 0, paSonra = paOnce, CA ≤ PA, ayar dosyasında paArtisi yok', () => {
    for (const x of yeni.oyuncular) { expect(x.paArtis).toBe(0); expect(x.paSonra).toBe(x.paOnce); expect(x.caSonra).toBeLessThanOrEqual(x.pa); }
    expect(Object.values(yeni.ayar.oyuncular).every((v: any) => v.paArtisi === undefined)).toBe(true);
  });

  it('yalnız ilk 11 güçlendirilir ve ilk 11 seçimi seçeneklerden bağımsız aynıdır (yedeklerden alan açılmaz)', () => {
    const paAcik = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 2.0, paArtir: true });
    expect(anahtarlar(yeni)).toEqual(anahtarlar(eski));
    expect(anahtarlar(yeni)).toEqual(anahtarlar(paAcik));
    expect(yeni.oyuncular.map((x: Modul) => x.yuva)).toEqual(ONBIR);
    const yedek = new Set(d.nations[0].leagues[0].clubs[0].players.filter((o: Modul) => o.key.includes('yedek')).map((o: Modul) => K.kimlikAnahtari(o.key)));
    for (const h of Object.keys(yeni.ayar.oyuncular)) expect(yedek.has(h)).toBe(false);
  });

  it('alanı herkeste varsa (hedef +2,5) artış eşit dağılır: her oyuncu 2-3 CA, hedefe ulaşılır, ulaşılamama uyarısı yok', () => {
    const r = M.ayarHesapla({ dok: dok(0), secici: 'Alfa', hedef: 2.5 });
    expect(r.ulasma.tamam).toBe(true);
    expect(r.ulasma.secenekler).toEqual([]);
    for (const k of kazanclar(r)) { expect(k).toBeGreaterThanOrEqual(2); expect(k).toBeLessThanOrEqual(3); }
    expect(r.uyarilar.join(' ')).not.toMatch(/Hedefin tamamına ulaşılamadı/);
  });
});

describe('isteğe bağlı --pa-artir: oyuncu başına PA artış sınırı', () => {
  const d = dok(7);

  it('varsayılan sınır: hedefe ulaşılır, hiçbir oyuncunun PA artışı sınırı aşmaz, CA ≤ yeni PA, PA artışı yalnız gereken kadar', () => {
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 2.0, paArtir: true });
    expect(M.PA_ARTIS_SINIRI).toBe(3);
    expect(r.ulasma.tamam).toBe(true);
    expect(topla(kazanclar(r))).toBeGreaterThanOrEqual(22);
    const yuk = r.oyuncular.filter((x: Modul) => x.paArtis > 0);
    expect(yuk.length).toBeGreaterThan(0);
    for (const x of r.oyuncular) {
      expect(x.paArtis).toBeLessThanOrEqual(M.PA_ARTIS_SINIRI);
      expect(x.caSonra).toBeLessThanOrEqual(x.paSonra);
      expect(x.paArtis).toBe(Math.max(0, Math.ceil(x.caSonra - x.paOnce)));
      expect(x.kazanc).toBeLessThanOrEqual(M.OYUNCU_CA_SINIRI);
    }
    expect(r.takim.paArtir).toBe(true);
  });

  it('daha sıkı PA sınırı (1): PA artışı oyuncu başına en çok 1; hedefe yetmezse bu AÇIKÇA yazılır (PA zorla artırılmaz)', () => {
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 3.0, paArtir: true, paArtisSiniri: 1 });
    for (const x of r.oyuncular) expect(x.paArtis).toBeLessThanOrEqual(1);
    expect(r.ulasma.tamam).toBe(false);
    expect(r.ulasma.nedenler.paArtis).toBeGreaterThan(0);
    expect(r.ulasma.secenekler).toEqual(['devam', 'iptal']);
    expect(r.uyarilar.join(' ')).toMatch(/PA artışının oyuncu başı sınırına \(\+1 PA\)/);
    for (const x of r.oyuncular) expect(x.caSonra).toBeLessThanOrEqual(x.paSonra);
  });

  it('PA önizlemesi: varsayılan çalışma, --pa-artir ile ne olacağını (ulaşılan, tamam) bilgi olarak taşır', () => {
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 2.0 });
    expect(r.paOnizleme.tamam).toBe(true);
    expect(r.paOnizleme.ulasilanToplam).toBeGreaterThan(r.ulasma.ulasilanToplam);
  });

  it('geçersiz sınırlar reddedilir', () => {
    expect(() => M.ayarHesapla({ dok: d, secici: 'Alfa', oyuncuSiniri: 0 })).toThrow(/Oyuncu başına CA sınırı/);
    expect(() => M.ayarHesapla({ dok: d, secici: 'Alfa', paySiniri: 1.5 })).toThrow(/pay sınırı/);
    expect(() => M.ayarHesapla({ dok: d, secici: 'Alfa', paArtisSiniri: -1 })).toThrow(/PA artış sınırı/);
  });
});

describe('V7 korunur: ayrılacak / doğrulanmamış ayrılışlı oyuncu ilk 11 adayı değildir', () => {
  const denetim = (o: Modul, guven: string) => ({ satirlar: [{ anahtar: K.kimlikAnahtari(o.key), oyunKimlik: o.key, kulup: 'Alfa Kulübü', yon: 'ayrilis', tarih: '2026-07-20', tur: 'kalici', kaynak: 'paket+api', guven, celiskiler: [] }] });

  it('doğrulanmış ve doğrulanmamış tarihli ayrılış: oyuncu güçlendirilmez, yeni dağılım kuralları altında da', () => {
    for (const guven of ['dogrulanmis', 'tek-kaynak']) {
      const d = dok(0);
      const gk = d.nations[0].leagues[0].clubs[0].players[0];
      gk.baslangic.ayrilis = '2026-07-20';
      const r = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 2.5, denetim: denetim(gk, guven) });
      expect(anahtarlar(r)).not.toContain(gk.key);
      expect(r.disi).toContainEqual({ ad: `${gk.first} ${gk.last}`, neden: guven === 'dogrulanmis' ? 'yakinda-ayrilacak' : 'ayrilis-dogrulanmadi' });
      expect(r.ayar.oyuncular[K.kimlikAnahtari(gk.key)]).toBeUndefined();
      for (const x of r.oyuncular) expect(x.kazanc).toBeLessThanOrEqual(M.OYUNCU_CA_SINIRI);
    }
  });
});

// ---- kalibrasyon uyarısı ------------------------------------------------------------------------------------------------------------------

function ortam(paketYaz = true) {
  const kok = gecici();
  const env = { API_FOOTBALL_DIR: join(kok, 'ham'), API_FOOTBALL_YEREL: join(kok, 'yerel') } as unknown as NodeJS.ProcessEnv;
  mkdirSync(env.API_FOOTBALL_DIR!, { recursive: true });
  mkdirSync(env.API_FOOTBALL_YEREL!, { recursive: true });
  if (paketYaz) writeFileSync(join(env.API_FOOTBALL_DIR!, 'oyun-paketi.json'), JSON.stringify(dok(7)));
  const yazilanlar = (): string[] => [...readdirSync(env.API_FOOTBALL_YEREL!), ...(existsSync(join(env.API_FOOTBALL_DIR!, 'rapor')) ? readdirSync(join(env.API_FOOTBALL_DIR!, 'rapor')).map((x) => `rapor/${x}`) : [])];
  return { env, yerel: env.API_FOOTBALL_YEREL!, ham: env.API_FOOTBALL_DIR!, yazilanlar };
}

/** Gerçek üretici (`katmanUret`) ile bir katman: durumu "gerçek" sayılmalıdır. */
function gercekKatman(kip: 'temmuz-2026' | 'guncel-2026-27' = 'temmuz-2026', ek: Modul = {}): Modul {
  const sonuc = [{ oyunKimlik: 'syn:Alfa:GK0', apiGuncelTakim: null, reyting: { durum: 'tamam', adaylar: { passing: { deger: 120, koken: 'olculen', guven: 'orta' } }, grup: 'M', dakika: 900, sezonlar: [] } }];
  const k = I.katmanUret({ sonuc, baslangicYili: 2026, baslangicGunu: '2026-07-01', tarih: '2026-12-01', kip });
  return { ...k, ...ek };
}

describe('kalibrasyon katmanı gerçek mi (kalibrasyonDurumu)', () => {
  it('gerçek üretici çıktısı gerçek sayılır; yok, boş, sentetik, kaynağı farklı, özeti tutarsız ve kip uyuşmayan katman sayılmaz', () => {
    const g = gercekKatman();
    expect(M.kalibrasyonDurumu(g, 'temmuz-2026')).toMatchObject({ gercek: true, neden: null, oyuncuSayisi: 1 });
    expect(M.kalibrasyonDurumu(null)).toMatchObject({ gercek: false, neden: 'yok' });
    expect(M.kalibrasyonDurumu({ ...g, oyuncular: {}, ozet: { ...g.ozet, katmandakiOyuncu: 0 } })).toMatchObject({ gercek: false, neden: 'bos' });
    expect(M.kalibrasyonDurumu({ surum: 1, kip: 'temmuz-2026', tur: 'kalibrasyon-katmani', oyuncular: {} })).toMatchObject({ gercek: false });
    expect(M.kalibrasyonDurumu({ ...g, sentetik: true })).toMatchObject({ gercek: false, neden: 'sentetik-isaret' });
    expect(M.kalibrasyonDurumu({ ...g, kaynak: 'test verisi' })).toMatchObject({ gercek: false, neden: 'sentetik-isaret' });
    expect(M.kalibrasyonDurumu({ ...g, kaynak: 'baska' })).toMatchObject({ gercek: false, neden: 'kaynak' });
    expect(M.kalibrasyonDurumu({ ...g, ozet: { ...g.ozet, katmandakiOyuncu: 9 } })).toMatchObject({ gercek: false, neden: 'ozet-uyusmuyor' });
    expect(M.kalibrasyonDurumu(g, 'guncel-2026-27')).toMatchObject({ gercek: false, neden: 'tur' });
    expect(M.kalibrasyonDurumu('x')).toMatchObject({ gercek: false, neden: 'okunamadi' });
  });
});

describe('kalibrasyon uyarısı işlemden ÖNCE gelir; hayır = hiçbir şey yazılmaz', () => {
  function yakala<T>(f: () => Promise<T>): Promise<{ sonuc?: T; hata?: Error; cikti: string[] }> {
    const cikti: string[] = [];
    const log = console.log;
    console.log = (...a: unknown[]) => { cikti.push(a.join(' ')); };
    return f().then((sonuc) => ({ sonuc, cikti }), (hata: Error) => ({ hata, cikti })).finally(() => { console.log = log; });
  }

  it('katman YOK + soru "H": uyarı yazılır, hesap yapılmaz (paket dosyası olmasa bile hata değil iptal), hiçbir dosya yazılmaz', async () => {
    const t = ortam(false); // oyun-paketi.json YOK: hesap/okuma başlasaydı "oyun-paketi.json yok" hatası verirdi
    const sorular: string[] = [];
    const { sonuc, hata, cikti } = await yakala<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', soru: async (m: string) => { sorular.push(m); return 'h'; } }));
    expect(hata).toBeUndefined();
    expect(sonuc!.durum).toBe('iptal');
    expect(sorular).toHaveLength(1);
    expect(sorular[0]).toMatch(/kalibrasyonu OLMADAN/);
    expect(cikti.join('\n')).toMatch(/GERÇEK API KALİBRASYONU YOK/);
    expect(cikti.join('\n')).toMatch(/dosyası yok/);
    expect(t.yazilanlar()).toEqual([]);
  });

  it('katman YOK + soru "E": uyarı önce gelir, SONRA hesap başlar (paket dosyası yoksa şimdi hata verir) — sıra kanıtı', async () => {
    const t = ortam(false);
    const { hata, cikti } = await yakala<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', soru: async () => 'e' }));
    expect(cikti.join('\n')).toMatch(/GERÇEK API KALİBRASYONU YOK/);
    expect(hata?.message).toMatch(/oyun-paketi\.json yok/);
    expect(t.yazilanlar()).toEqual([]);
  });

  it('katman BOŞ ya da SENTETİK: aynı uyarı; --evet uyarıyı GEÇMEZ (etkileşimsiz çalıştırmada hata, hiçbir şey yazılmaz)', async () => {
    for (const icerik of [{ surum: 1, kip: 'temmuz-2026', tur: 'kalibrasyon-katmani', oyuncular: {} }, { ...gercekKatman(), sentetik: true }]) {
      const t = ortam();
      writeFileSync(join(t.yerel, 'kalibrasyon-katmani.json'), JSON.stringify(icerik));
      const once = t.yazilanlar();
      const { hata, cikti } = await yakala<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', evet: true }));
      expect(hata?.message).toMatch(/--kalibrasyonsuz-evet/);
      expect(cikti.join('\n')).toMatch(/GERÇEK API KALİBRASYONU YOK/);
      expect(t.yazilanlar()).toEqual(once);
      expect(existsSync(join(t.yerel, 'kulup-ayari.json'))).toBe(false);
    }
  });

  it('bozuk katman dosyası "okunamadı" sayılır ve uyarı verilir', async () => {
    const t = ortam();
    writeFileSync(join(t.yerel, 'kalibrasyon-katmani.json'), '{bozuk');
    const { sonuc, cikti } = await yakala<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', soru: async () => 'h' }));
    expect(sonuc!.durum).toBe('iptal');
    expect(cikti.join('\n')).toMatch(/okunamadı ya da bozuk/);
    expect(t.yazilanlar()).toEqual(['kalibrasyon-katmani.json']);
  });

  it('GERÇEK katman: uyarı ve kalibrasyon sorusu YOK; yalnız yazma onayı sorulur ve yazılır', async () => {
    const t = ortam();
    writeFileSync(join(t.yerel, 'kalibrasyon-katmani.json'), JSON.stringify(gercekKatman()));
    const sorular: string[] = [];
    const { sonuc, cikti } = await yakala<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.0, soru: async (m: string) => { sorular.push(m); return /D\/İ/.test(m) ? 'D' : 'e'; } }));
    expect(cikti.join('\n')).not.toMatch(/GERÇEK API KALİBRASYONU YOK/);
    expect(sorular.some((m) => /kalibrasyonu OLMADAN/.test(m))).toBe(false);
    expect(sonuc!.durum).toBe('yazildi');
    expect(existsSync(join(t.yerel, 'kulup-ayari.json'))).toBe(true);
  });

  it('--kalibrasyonsuz-evet: sorusuz devam eder ve çıktıda "gerçek kalibrasyon OLMADAN" notu durur', async () => {
    const t = ortam();
    const { sonuc, cikti } = await yakala<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.0, evet: true, kalibrasyonsuzOnay: true }));
    expect(sonuc!.durum).toBe('yazildi');
    expect(cikti.join('\n')).toMatch(/GERÇEK API KALİBRASYONU YOK/);
    expect(sonuc!.metin).toMatch(/OLMADAN devam edildi/);
  });

  it('komutSatiri --kalibrasyon-denetle: yalnız okur; katman yoksa çıkış kodu 10 ve uyarı, gerçekse 0; hiçbir dosya yazmaz', async () => {
    const t = ortam();
    const a = await yakala<Modul>(() => M.komutSatiri(['--kalibrasyon-denetle'], t.env));
    expect(a.sonuc).toBe(10);
    expect(a.cikti.join('\n')).toMatch(/GERÇEK API KALİBRASYONU YOK/);
    expect(t.yazilanlar()).toEqual([]);
    writeFileSync(join(t.yerel, 'kalibrasyon-katmani.json'), JSON.stringify(gercekKatman()));
    const b = await yakala<Modul>(() => M.komutSatiri(['--kalibrasyon-denetle'], t.env));
    expect(b.sonuc).toBe(0);
    expect(M.kipCoz('guncel')).toBe('guncel-2026-27');
  });
});

describe('hedefe ulaşılamadığında üç yollu soru (a devam / b iptal / c --pa-artir)', () => {
  const gercekOrtam = () => {
    const t = ortam();
    writeFileSync(join(t.yerel, 'kalibrasyon-katmani.json'), JSON.stringify(gercekKatman()));
    return t;
  };
  const sessiz = async <T>(f: () => Promise<T>): Promise<T> => { const log = console.log; console.log = () => undefined; try { return await f(); } finally { console.log = log; } };

  it('(b) İ = iptal: hiçbir dosya yazılmaz; ulaşılan/hedef sorunun içinde yazar', async () => {
    const t = gercekOrtam();
    const sorular: string[] = [];
    const r = await sessiz<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.0, soru: async (m: string) => { sorular.push(m); return 'i'; } }));
    expect(r.durum).toBe('iptal');
    expect(sorular[0]).toMatch(/Hedefe ulaşılamadı \(ulaşılan \+1,\d+ \/ hedef \+2 CA\)/);
    expect(existsSync(join(t.yerel, 'kulup-ayari.json'))).toBe(false);
  });

  it('(a) D = ulaşılan kadarla devam: yazılır, PA artışı yok, ulaşılan hedefin altında', async () => {
    const t = gercekOrtam();
    const r = await sessiz<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.0, soru: async (m: string) => (/D\/İ/.test(m) ? 'D' : 'e') }));
    expect(r.durum).toBe('yazildi');
    expect(r.sonuc.ulasma.tamam).toBe(false);
    expect(Object.values(JSON.parse(readFileSync(join(t.yerel, 'kulup-ayari.json'), 'utf8')).oyuncular).every((v: any) => v.paArtisi === undefined)).toBe(true);
  });

  it('(c) P = isteğe bağlı --pa-artir: yeniden hesaplanır (oyuncu başı PA sınırı), hedefe ulaşılır ve ayar dosyasında paArtisi ≤ sınır yazılır', async () => {
    const t = gercekOrtam();
    const r = await sessiz<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.0, soru: async (m: string) => (/D\/İ/.test(m) ? 'P' : 'e') }));
    expect(r.durum).toBe('yazildi');
    expect(r.sonuc.takim.paArtir).toBe(true);
    expect(r.sonuc.ulasma.tamam).toBe(true);
    const dosya = JSON.parse(readFileSync(join(t.yerel, 'kulup-ayari.json'), 'utf8'));
    const pa = Object.values(dosya.oyuncular).map((v: any) => v.paArtisi ?? 0) as number[];
    expect(Math.max(...pa)).toBeGreaterThan(0);
    expect(Math.max(...pa)).toBeLessThanOrEqual(M.PA_ARTIS_SINIRI);
  });

  it('varsayılan yanıt (boş / başka) iptaldir: PA kendiliğinden artırılmaz', async () => {
    const t = gercekOrtam();
    const r = await sessiz<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.0, soru: async () => '' }));
    expect(r.durum).toBe('iptal');
    expect(existsSync(join(t.yerel, 'kulup-ayari.json'))).toBe(false);
  });

  it('--evet (etkileşimsiz): ulaşılan kadarla devam (a) edilir, PA artırılmaz ve not düşülür', async () => {
    const t = gercekOrtam();
    const r = await sessiz<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.0, evet: true }));
    expect(r.durum).toBe('yazildi');
    expect(r.metin).toMatch(/ULAŞILAMAYAN sonuç/);
    expect(r.sonuc.takim.paArtir).toBe(false);
  });
});

// ---- başlangıç / güncel kadro kipi ----------------------------------------------------------------------------------------------------------

describe('başlangıç / güncel kadro seçimi bayrağı doğru kadroyu kullanır', () => {
  /** Beta'nın GK'sı Alfa'ya geliyor, Alfa'nın GK'sı Beta'ya gidiyor (güncel katman kadro tablosu). */
  function kadroKatmani() {
    const d = dok(0);
    const alfa = d.nations[0].leagues[0].clubs[0].players;
    const beta = d.nations[0].leagues[0].clubs[1].players;
    const gelen = beta.find((o: Modul) => o.key === 'syn:Beta:GK0')!;
    gelen.game.attrs = gelen.game.attrs.map((a: number) => a + 25); // güçlü gelen: Alfa'nın ilk 11'ine girer
    gelen.game.ca = computeCa(gelen.game.attrs, gelen.game.posFam);
    gelen.game.pa = gelen.game.ca + 14;
    const giden = alfa.find((o: Modul) => o.key === 'syn:Alfa:GK0')!;
    const katman = gercekKatman('guncel-2026-27', { kadro: { [K.kimlikAnahtari(gelen.key)]: { kulup: K.kulupAnahtari('TUR', 'Alfa Kulübü') }, [K.kimlikAnahtari(giden.key)]: { kulup: K.kulupAnahtari('TUR', 'Beta Spor') } } });
    return { d, gelen, giden, katman };
  }
  const sessiz = async <T>(f: () => Promise<T>): Promise<T> => { const log = console.log; console.log = () => undefined; try { return await f(); } finally { console.log = log; } };

  it('kipCoz: başlangıç/temmuz/boş = 1 Temmuz başlangıç kadrosu, guncel = güncel kadro; bilinmeyen değer hata', () => {
    expect(M.kipCoz(undefined)).toBe('temmuz-2026');
    expect(M.kipCoz('baslangic')).toBe('temmuz-2026');
    expect(M.kipCoz('temmuz')).toBe('temmuz-2026');
    expect(M.kipCoz('guncel')).toBe('guncel-2026-27');
    expect(() => M.kipCoz('yarin')).toThrow(/Bilinmeyen --kip/);
  });

  it('kulupAyari: güncel kip gelen oyuncuyu dahil edip giden oyuncuyu çıkarır; başlangıç kipi tersine (dosyaya yazılan oyuncular)', async () => {
    const { d, gelen, giden, katman } = kadroKatmani();
    const t = ortam(false);
    writeFileSync(join(t.ham, 'oyun-paketi.json'), JSON.stringify(d));
    writeFileSync(join(t.yerel, 'kalibrasyon-katmani-guncel.json'), JSON.stringify(katman));
    writeFileSync(join(t.yerel, 'kalibrasyon-katmani.json'), JSON.stringify(gercekKatman()));
    const dosyada = (): string[] => Object.keys(JSON.parse(readFileSync(join(t.yerel, 'kulup-ayari.json'), 'utf8')).oyuncular);
    const g = await sessiz<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.5, evet: true, kip: 'guncel-2026-27' }));
    expect(g.durum).toBe('yazildi');
    expect(g.sonuc.kadro.guncelKatman).toBe(true);
    expect(anahtarlar(g.sonuc)).toContain(gelen.key);
    expect(anahtarlar(g.sonuc)).not.toContain(giden.key);
    expect(dosyada()).toContain(K.kimlikAnahtari(gelen.key));
    expect(dosyada()).not.toContain(K.kimlikAnahtari(giden.key));
    expect(g.metin).toMatch(/GÜNCEL kadro/);
    const b = await sessiz<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.5, evet: true, kip: 'temmuz-2026' }));
    expect(b.sonuc.kadro.guncelKatman).toBe(false);
    expect(anahtarlar(b.sonuc)).toContain(giden.key);
    expect(anahtarlar(b.sonuc)).not.toContain(gelen.key);
    expect(dosyada()).toContain(K.kimlikAnahtari(giden.key));
    expect(dosyada()).not.toContain(K.kimlikAnahtari(gelen.key));
    expect(b.metin).toMatch(/BAŞLANGIÇ kadrosu/);
  });

  it('güncel kipte güncel katman yoksa uyarı gelir (gerçek katman olmadan sessizce devam edilmez)', async () => {
    const { d } = kadroKatmani();
    const t = ortam(false);
    writeFileSync(join(t.ham, 'oyun-paketi.json'), JSON.stringify(d));
    const sorular: string[] = [];
    const r = await sessiz<Modul>(() => M.kulupAyari({ env: t.env, secici: 'Alfa', kip: 'guncel-2026-27', soru: async (m: string) => { sorular.push(m); return 'h'; } }));
    expect(r.durum).toBe('iptal');
    expect(sorular[0]).toMatch(/kalibrasyonu OLMADAN/);
    expect(existsSync(join(t.yerel, 'kulup-ayari.json'))).toBe(false);
  });
});

// ---- kulüp eşleşmesi ve indirilen veriye dokunulmadı ------------------------------------------------------------------------------------------

describe('kulüp eşleşme dosyalarına ve indirilen veriye dokunulmaz', () => {
  it('ayar komutu yalnız kendi dosyalarını yazar: kimlik-tablosu.json, esleme.json, ham klasörü ve API katmanları bayt bayt aynı kalır', async () => {
    const t = ortam();
    const korunan: Record<string, string> = {};
    const yaz = (yol: string, icerik: string) => { mkdirSync(join(yol, '..'), { recursive: true }); writeFileSync(yol, icerik); korunan[yol] = icerik; };
    yaz(join(t.ham, 'kimlik-tablosu.json'), JSON.stringify({ kulupler: { 'TUR|Alfa Kulübü': { durum: 'dogrulandi' } } }));
    yaz(join(t.ham, 'esleme.json'), JSON.stringify({ oyuncular: {} }));
    yaz(join(t.ham, 'ham', 'teams', '1.json'), JSON.stringify({ response: [] }));
    yaz(join(t.yerel, 'kalibrasyon-katmani.json'), JSON.stringify(gercekKatman()));
    yaz(join(t.yerel, 'kalibrasyon-katmani-guncel.json'), JSON.stringify(gercekKatman('guncel-2026-27', { kadro: {} })));
    const log = console.log; console.log = () => undefined;
    try { await M.kulupAyari({ env: t.env, secici: 'Alfa', hedef: 2.0, evet: true }); } finally { console.log = log; }
    for (const [yol, icerik] of Object.entries(korunan)) expect(readFileSync(yol, 'utf8'), yol).toBe(icerik);
    expect(existsSync(join(t.yerel, 'kulup-ayari.json'))).toBe(true);
  });
});

describe('Windows menüsü 14: kadro seçimi ve kalibrasyon uyarısı kulüp sorulmadan ÖNCE', () => {
  const ps = readFileSync(new URL('../../scripts/apifootball/windows/baslat.ps1', import.meta.url).pathname, 'utf8');
  const govde = ps.slice(ps.indexOf('function Kulup-Ayari-Calistir'), ps.indexOf('function Lig-Turleri-Calistir'));

  it('sıra: kadro (B/G) → kalibrasyon denetimi → E/H → kulüp adı; seçim --kip bayrağına bağlanır; hayır = çıkış, dosya yazımı yok', () => {
    const sira = ['Kadro (B/G)', "'--kalibrasyon-denetle'", 'Gerçek API kalibrasyonu OLMADAN', 'Kulüp adı (oyun paketindeki', "Kulup-Ayari-Betik $a"].map((x) => govde.indexOf(x));
    expect(sira.every((i) => i >= 0)).toBe(true);
    expect([...sira].sort((a, b) => a - b)).toEqual(sira);
    expect(govde).toContain("$kip = 'baslangic'");
    expect(govde).toContain("$kip = 'guncel'");
    expect(govde).toContain("@('--kip', $kip)");
    expect(govde).toContain("'--kalibrasyonsuz-evet'");
    expect(govde).toMatch(/notmatch '\^\[EeYy\]'\) \{ Yaz 'İptal edildi; hesap yapılmadı, hiçbir dosya yazılmadı\.' 'Yellow'; return 0 \}/);
    expect(ps).toContain("'scripts\\apifootball\\kulup-ayari.mjs'");
  });
});
