/**
 * İki kalibrasyon katmanı + raporlar (SENTETİK ham veri; gerçek ad/veri yok). Değerlendirme kuralları, boru hattı düzeyinde:
 * 90 dakika, mevkiye göre, Avrupa dakikası kendi sınıfında, boş ≠ sıfır, az dakika büzmesi, eski sezon daha az, 1 Temmuz katmanında 2026/27 etkisiz,
 * PA yazılmaz/türetilmez (bayrak), kimlikler değişmez, adaşlar otomatik birleşmez, XSS ve anahtar sızıntısı.
 * Bu testler yalnız kodun kurallarını sınar; gerçek API verisinin dağılımıyla SINANMAMIŞTIR.
 */
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { gecici, hepsiniOku, TEST_ANAHTAR, yukle } from './araclar';
import { createHash } from 'node:crypto';
import { HOSTILE, KULUPLAR, sahteEsit, sentetikKur } from './sentetikHam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const oku = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
let K: any; // ana senaryo (2026 satırı yok)
let K26: any; // aynı veri + 2026/27 satırları
let kk: any;
// Motorun clubKey türetimi (src/engine/datapack/localCalibration.ts): 'k' + sha256(`ülke|ad`) ilk 16 hane.
const kul = (ulke: string, ad: string) => `k${createHash('sha256').update(`${ulke}|${ad}`).digest('hex').slice(0, 16)}`;
const oyuncuAnahtari = (id: string) => `h${createHash('sha256').update(id).digest('hex').slice(0, 16)}`;

async function calistir(ekSezon2026: boolean) {
  const klasor = gecici();
  const yerel = gecici();
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
  const { dok } = await sentetikKur(klasor, { ekSezon2026 });
  const { eslestir } = await yukle('eslestir');
  const em = eslestir({ env });
  const { iceAktar } = await yukle('iceaktar');
  const ic = iceAktar({ env, simdi: () => Date.UTC(2026, 11, 18, 12), enAz: 5 });
  return {
    klasor, yerel, env, dok, em, ic, esleme: oku(join(klasor, 'esleme.json')),
    temmuz: oku(join(yerel, 'kalibrasyon-katmani.json')), guncel: oku(join(yerel, 'kalibrasyon-katmani-guncel.json')),
    sonuc: oku(join(klasor, 'reyting-sonuc.json')).sonuc as any[], sonucGuncel: oku(join(klasor, 'reyting-sonuc-guncel.json')).sonuc as any[],
  };
}
const satir = (sonuc: any[], anahtar: string) => sonuc.find((s) => s.oyunKimlik === anahtar);

beforeAll(async () => {
  kk = await yukle('katman-oku');
  K = await calistir(false);
  K26 = await calistir(true);
}, 120000);

describe('eşleştirme', () => {
  it('adaşlar (aynı ad, aynı doğum yılı) otomatik birleştirilmez; inceleme listesine düşer', () => {
    expect(K.esleme.oyuncular.some((o: any) => o.oyunKimlik === 'tur:ali-ornek:1999')).toBe(false);
    expect(K.esleme.inceleme.some((x: any) => x.oyunKimlik === 'tur:ali-ornek:1999')).toBe(true);
  });
  it('eşleşmeyen API oyuncusu pakete eklenmez; eşleşmeyenler raporlanır', () => {
    expect(K.esleme.eslesmeyenApi.length).toBeGreaterThan(0);
    expect(JSON.stringify(K.dok)).not.toContain('Disari');
  });
});

describe('değerlendirme kuralları', () => {
  it('90 dakikaya çevirir: dakika başına oran, toplam sayı değil (aynı oranlı iki dakika değeri aynı 90 dakika değeri)', () => {
    const s = satir(K.sonuc, 'tur:ayni-sutlu-fw:2000');
    const sut = s.istatistik.find((x: any) => x.sezon === 2025).p[2]; // ISTATISTIK_ALANLARI: gol, asist, sut
    expect(sut).toBeCloseTo((60 / 1800) * 90, 1);
  });
  it('mevkiye göre: aynı ham şut/90 savunmacıda forvetten daha yüksek z verir', () => {
    const fw = satir(K.sonuc, 'tur:ayni-sutlu-fw:2000').reyting;
    const df = satir(K.sonuc, 'tur:ayni-sutlu-df:2000').reyting;
    expect(fw.mevkiGrubu).toBe('F');
    expect(df.mevkiGrubu).toBe('D');
    expect(df.zler.sut90).toBeGreaterThan(fw.zler.sut90);
  });
  it('boş (null) alan sıfır sayılmaz: şut/çalım "veri yok" kalır, o metriklere aday üretilmez', () => {
    const s = satir(K.sonuc, 'tur:bos-veri:2001');
    const son = s.istatistik.find((x: any) => x.sezon === 2025);
    expect(son.a[2]).toBeNull(); // şut
    expect(son.p[2]).toBeNull();
    expect(son.a[11]).toBeNull(); // çalım denemesi
    expect(s.reyting.zler.sut90).toBeUndefined();
    expect(s.reyting.zler.calimDeneme90).toBeUndefined();
  });
  it('az dakikalı oyuncu: yetersiz veri; katmana girmez, özellik değişmez', () => {
    const s = satir(K.sonuc, 'tur:az-dakika:2003');
    expect(s.reyting.durum).not.toBe('tamam');
    expect(K.temmuz.oyuncular[kk.kimlikAnahtari('tur:az-dakika:2003')]).toBeUndefined();
  });
  it('Avrupa kupası dakikaları kendi sınıfıyla (KA) ayrı satırda sayılır; ulusal lig satırı ulusal sınıfla', () => {
    const s = satir(K.sonuc, 'por:havuz-bir:2000');
    const kita = s.istatistik.filter((x: any) => x.tur === 'kita');
    expect(kita.length).toBe(1);
    expect(kita[0].sinif).toBe('KA');
    expect(s.istatistik.some((x: any) => x.tur === 'lig' && x.sinif !== 'KA')).toBe(true);
    expect(s.reyting.kitaDakika).toBeGreaterThan(0);
  });
  it('sınıfı bilinmeyen kıta kupası dakikası hesaba girmez, rapor için ayrıca sayılır; ad desenine bakılmaz', () => {
    const s = satir(K.sonuc, 'por:havuz-bir:2000');
    expect(s.kitaBilinmeyenDk).toBe(400);
    expect(s.istatistik.filter((x: any) => x.tur === 'kita').map((x: any) => x.sinif)).toEqual(['KA']);
  });
  it('dogrula: kupa sınıfı ad kullanmadan ortalama itibardan yazılır; belirsizse yazılmaz (şüpheli)', async () => {
    const { kupaSiniflari } = await yukle('dogrula');
    const k = [{ id: 1, ortItibar: 5000 }, { id: 2, ortItibar: 7000 }, { id: 3, ortItibar: 3000 }];
    expect(kupaSiniflari(k)).toBe('dogrulandi');
    expect(k.map((x: any) => x.sinif)).toEqual(['KB', 'KA', 'KC']);
    const yakin: any[] = [{ id: 1, ortItibar: 5000 }, { id: 2, ortItibar: 5050 }, { id: 3, ortItibar: 3000 }];
    expect(kupaSiniflari(yakin)).toBe('supheli');
    expect(yakin.some((x) => x.sinif)).toBe(false);
    expect(kupaSiniflari([{ id: 1, ortItibar: null }, { id: 2, ortItibar: 1 }, { id: 3, ortItibar: 9000 }])).toBe('supheli');
  });
  it('eski sezon daha az ağırlıklıdır (yeni sezon ağırlığı eskisinden büyük)', async () => {
    const { sezonAgirliklari } = await yukle('reyting');
    const w = sezonAgirliklari(25, 3);
    expect(w[0]).toBeGreaterThan(w[1]);
    expect(w[1]).toBeGreaterThan(w[2]);
  });
  it('kaleci ayrı değerlendirilir; alan oyuncusu özelliklerine aday üretilmez', () => {
    const g = satir(K.sonuc, 'tur:kaleci-bir:1996').reyting;
    expect(g.mevkiGrubu).toBe('G');
    expect(g.adaylar.finishing).toBeUndefined();
  });
});

describe('katman 1: temmuz-2026 (kariyer başlangıcı 1 Temmuz 2026)', () => {
  it('kip alanı var; 2026/27 sezonu hiçbir oyuncuda kullanılmaz', () => {
    expect(K.temmuz.kip).toBe('temmuz-2026');
    for (const o of Object.values<any>(K.temmuz.oyuncular)) for (const y of o.sezonlar) expect(y).toBeLessThan(2026);
    expect(K.temmuz.kadro).toBeUndefined();
  });
  it('2026/27 satırları eklenince temmuz-2026 katmanı DEĞİŞMEZ (oyuncular bire bir aynı)', () => {
    expect(JSON.stringify(K26.temmuz.oyuncular)).toBe(JSON.stringify(K.temmuz.oyuncular));
    // Sonuç satırları da aynı; tek fark "dislananSezonlar" bilgi alanıdır (2026 satırı dışlandı diye kayıtlıdır).
    const sade = (l: any[]) => JSON.stringify(l.map((s) => ({ ...s.reyting, dislananSezonlar: undefined, denetim: undefined })));
    expect(sade(K26.sonuc)).toBe(sade(K.sonuc));
  });
  it('yalnız 2026 satırı olan oyuncu temmuz katmanında yok (veri yetersiz)', () => {
    expect(K.temmuz.oyuncular[kk.kimlikAnahtari('tur:yeni-gelen:2002')]).toBeUndefined();
  });
});

describe('katman 2: guncel-2026-27', () => {
  it('2026/27 verisini en az dakika kuralıyla kullanır: yalnız 2026 satırlı oyuncu artık katmanda', () => {
    expect(K.guncel.kip).toBe('guncel-2026-27');
    // 900 dk ≥ guncelMin(270): güncel kipte hesaba girer; temmuz kipinde aynı oyuncu hesaba girmez (yalnız 2026/27 verisi var).
    const s = satir(K26.sonucGuncel, 'tur:yeni-gelen:2002');
    expect(s.reyting.durum).toBe('tamam');
    expect(s.reyting.sezonlar).toEqual([2026]);
    expect(satir(K26.sonuc, 'tur:yeni-gelen:2002').reyting.durum).toBe('yetersiz-veri');
  });
  it('2026 satırı güncel katmanda hesaba girer (sonuç, 2026 satırsız hâlinden farklıdır)', () => {
    const a = satir(K.sonucGuncel, 'tur:deneme-golcu:2000').reyting;
    const b = satir(K26.sonucGuncel, 'tur:deneme-golcu:2000').reyting;
    expect(b.sezonlar).toContain(2026);
    expect(a.sezonlar).not.toContain(2026);
  });
  it('kadro: kulüp değiştiren oyuncu yeni kulübüne, oyun dünyası dışına giden null; kadro kimlikleri eşleşmiş oyunculara aittir', () => {
    const h = (k: string) => kk.kimlikAnahtari(k);
    expect(K.guncel.kadro[h('tur:gezgin:1998')]).toEqual({ kulup: kul('TUR', KULUPLAR.bravo.ad) });
    expect(K.guncel.kadro[h('tur:giden:1997')]).toEqual({ kulup: null });
    const eslesen = new Set(K.esleme.oyuncular.map((o: any) => h(o.oyunKimlik)));
    for (const a of Object.keys(K.guncel.kadro)) expect(eslesen.has(a)).toBe(true);
    // adaş çifti eşleşmediği için kadroda yok
    expect(K.guncel.kadro[h('tur:ali-ornek:1999')]).toBeUndefined();
  });
});

describe('PA, kimlik, sızıntı', () => {
  it('PA hiçbir katmanda ve raporda yok; "CA > PA" yalnız bayrak', () => {
    for (const k of [K.temmuz, K.guncel]) {
      const m = JSON.stringify({ o: k.oyuncular, k: k.kadro });
      expect(m).not.toMatch(/"(pa|pa0|paOneri|potentialAbility)"/);
    }
    const pd = K.temmuz.oyuncular[kk.kimlikAnahtari('tur:pa-dar:2001')];
    expect(pd).toBeDefined();
    expect(pd.caAsiyorPA === undefined || pd.caAsiyorPA === true).toBe(true);
    for (const o of Object.values<any>(K.temmuz.oyuncular)) expect(typeof o.caAsiyorPA === 'undefined' || typeof o.caAsiyorPA === 'boolean').toBe(true);
  });
  it('mevcut oyuncu kimlikleri değişmez: katman anahtarı paket kimliğinin özetidir, ad/API kimliği yok', () => {
    const m = JSON.stringify(K.temmuz) + JSON.stringify(K.guncel);
    for (const yasak of ['Golcu', 'Deneme', 'Klub Alfa', '1000', 'apiId', 'x-apisports', 'Disari']) {
      if (yasak === 'Klub Alfa') continue; // kadro kulüp kimliği dökümdeki kulüp anahtarıdır (pakette zaten var)
      expect(m, yasak).not.toContain(yasak);
    }
    for (const h of Object.keys(K.temmuz.oyuncular)) expect(h).toMatch(/^h[0-9a-f]{16}$/);
  });
  it('doğrulayıcı iki katmanı kabul eder; kadroda dökümde olmayan kulüp, kip uyuşmazlığı ve PA alanı reddedilir', async () => {
    const { katmanDogrula } = await yukle('iceaktar');
    expect(katmanDogrula(K.temmuz, K.dok).ok).toBe(true);
    expect(katmanDogrula(K.guncel, K.dok).ok).toBe(true);
    const kotu = JSON.parse(JSON.stringify(K.guncel));
    kotu.kadro[Object.keys(kotu.kadro)[0]!] = { kulup: 'k0000000000000000' };
    expect(katmanDogrula(kotu, K.dok).ok).toBe(false);
    const kotu2 = JSON.parse(JSON.stringify(K.temmuz));
    kotu2.kadro = {};
    expect(katmanDogrula(kotu2, K.dok).ok).toBe(false);
    const kotu3 = JSON.parse(JSON.stringify(K.temmuz));
    Object.values<any>(kotu3.oyuncular)[0].pa = 150;
    expect(katmanDogrula(kotu3, K.dok).ok).toBe(false);
  });
  it('okuyucu iki dosyayı da okur; kip uyuşmazlığında hata verir', () => {
    expect(kk.katmanYukle(K.env, 'temmuz-2026').kip).toBe('temmuz-2026');
    expect(kk.katmanYukle(K.env, 'guncel-2026-27').kip).toBe('guncel-2026-27');
    expect(kk.kadroKaydi(kk.katmanYukle(K.env, 'guncel-2026-27'), 'tur:gezgin:1998')).toEqual({ kulup: kul('TUR', KULUPLAR.bravo.ad) });
  });
  it('anahtar hiçbir dosyada yok (ortamda anahtar zaten verilmez)', () => {
    for (const d of [...hepsiniOku(K.klasor), ...hepsiniOku(K.yerel)]) expect(d.icerik, d.yol).not.toContain(TEST_ANAHTAR);
  });
});

describe('örnek katman dosyaları (motor tarafı için sözleşme örneği)', () => {
  it('ornek-katman.json ve ornek-katman-guncel.json doğrulayıcıdan geçer; kip/kadro kuralları örneklerde de geçerli', async () => {
    const { katmanDogrula } = await yukle('iceaktar');
    const t = oku(join(__dirname, 'ornek', 'ornek-katman.json'));
    const g = oku(join(__dirname, 'ornek', 'ornek-katman-guncel.json'));
    expect(katmanDogrula(t).ok).toBe(true);
    expect(katmanDogrula(g).ok).toBe(true);
    expect(t.kip).toBe('temmuz-2026');
    expect(g.kip).toBe('guncel-2026-27');
    expect(t.kadro).toBeUndefined();
    expect(Object.keys(g.kadro).length).toBeGreaterThan(0);
    expect(JSON.stringify(t.degisiklik)).toContain('DEĞİŞİKLİK');
    expect(JSON.stringify([t.oyuncular, g.oyuncular, g.kadro])).not.toMatch(/"(pa|pa0|potentialAbility)":/);
  });
});

describe('motor anahtar türetimi (localCalibration.ts ile aynı)', () => {
  it('örnek katmanlar motorun oyuncu/kulüp anahtar biçimini taşır; araç türetimi motor formülüyle aynı', async () => {
    const t = oku(join(__dirname, 'ornek', 'ornek-katman.json'));
    const g = oku(join(__dirname, 'ornek', 'ornek-katman-guncel.json'));
    for (const l of [t, g]) { expect(l.surum).toBe(1); for (const h of Object.keys(l.oyuncular)) expect(h).toMatch(/^h[0-9a-f]{16}$/); }
    for (const [h, x] of Object.entries<any>(g.kadro)) { expect(h).toMatch(/^h[0-9a-f]{16}$/); if (x.kulup !== null) expect(x.kulup).toMatch(/^k[0-9a-f]{16}$/); }
    expect(kk.kimlikAnahtari('tur:ornek:2000')).toBe(oyuncuAnahtari('tur:ornek:2000'));
    expect(kk.kulupAnahtari('TUR', 'Klub Alfa')).toBe(kul('TUR', 'Klub Alfa'));
    // Özellik adları motorun ATTR_KEYS adlarıdır
    const { ATTR_KEYS } = await import('../../src/engine/model/attrs');
    for (const o of [...Object.values<any>(t.oyuncular), ...Object.values<any>(g.oyuncular)]) for (const a of Object.keys(o.ozellikler)) expect(ATTR_KEYS as readonly string[]).toContain(a);
    // Gerçek katmanlarda da: bütün kadro kulüpleri dökümdeki (ülke kodu|ad) özetlerinden biridir
    const kume = new Set(K.dok.nations.flatMap((n: any) => n.leagues.flatMap((l: any) => l.clubs.map((c: any) => kul(n.code, c.name)))));
    for (const x of Object.values<any>(K.guncel.kadro)) if (x.kulup !== null) expect(kume.has(x.kulup)).toBe(true);
  });
});

describe('değer tahmini ızgarası', () => {
  it('aralık içi ΔCA asla aralikDisi olmaz ve ızgaradaki motor değerine eşittir; kayıtlı CA formülden farklı olsa da fark formül CA\'sından ölçülür', async () => {
    const { degerMaasTahmini } = await yukle('deger-tahmin');
    const esit = sahteEsit();
    const gridV = Array.from({ length: 31 }, (_, k) => 1000000 + (k - 15) * 50000);
    const gridW = Array.from({ length: 31 }, (_, k) => 20000 + (k - 15) * 500);
    const g = { ca: 100, gridV, gridW, wage: 20000, wageKaynak: 'tahmin' };
    for (let d = -15; d <= 15; d++) {
      const r = degerMaasTahmini(g, 100 + d, esit);
      expect(r.deger.aralikDisi).toBe(false);
      expect(r.deger.sonra).toBe(gridV[d + 15]);
      expect(r.maas.tahminSonra).toBe(gridW[d + 15]);
    }
    expect(degerMaasTahmini(g, 100 + 16, esit).deger.aralikDisi).toBe(true);
    // kayıtlı ca 100, formül CA'sı 119 → 123: fark +4 (aralık içi), 100→123 değil
    const r4 = degerMaasTahmini(g, 123, esit, 119);
    expect(r4.deger.aralikDisi).toBe(false);
    expect(r4.deger.sonra).toBe(gridV[19]);
  });
  it('raporda eski/yeni CA motor formülüdür; bileşik aday "bilgi amaçlı" etiketlidir ve "uygulanır" demez', async () => {
    const { pilotRaporu } = await yukle('raporlar');
    const html = readFileSync(pilotRaporu({ env: K.env, tarih: '2026-12-18' }).yol, 'utf8');
    expect(html).toContain('bilgi amaçlı');
    expect(() => new Function(html.split('<script>')[1]!.split('</script>')[0]!)).not.toThrow(); // istemci betiği sözdizimi geçerli
    expect(html).not.toContain("' (uygulanır)'");
    const g0 = JSON.parse(html.match(/id="g0">([\s\S]*?)<\/script>/)![1]!);
    const gol = g0.find((x: any) => x.ad === 'Deneme Golcu');
    if (gol.caSonra - gol.caOnce >= -15 && gol.caSonra - gol.caOnce <= 15) expect(gol.degerAralikDisi).toBe(false);
  });
});

describe('alışkanlık adayları', () => {
  const esit = sahteEsit();
  const r = (z: Record<string, number>, grup = 'M') => ({ durum: 'tamam', mevkiGrubu: grup, zler: z, etkinDakika: 3000 });
  it('yüksek güvende, kaynaksız etikette aday uygulanır; editör/atıflı etiket üzerine yazılmaz; yeterli kanıt yoksa yalnız rapor', async () => {
    const { aliskanlikAdaylari } = await yukle('aliskanlik');
    const yuksek = aliskanlikAdaylari({ r: r({ calimDeneme90: 2.2 }), p90: { calimDeneme90: 5 }, ref: {}, oyun: { habits: [], prof: null }, esit });
    const a = yuksek.adaylar.find((x: any) => x.k === 'tightDribble');
    expect(a.guven).toBe(3);
    expect(a.uygulanir).toBe(true);
    const editor = aliskanlikAdaylari({ r: r({ calimDeneme90: 2.2 }), p90: {}, ref: {}, oyun: { habits: [], prof: { basis: 'editor' } }, esit });
    expect(editor.adaylar.find((x: any) => x.k === 'tightDribble').uygulanir).toBe(false);
    const dusuk = aliskanlikAdaylari({ r: { ...r({ calimDeneme90: 1.1 }), etkinDakika: 1000 }, p90: {}, ref: {}, oyun: { habits: [], prof: null }, esit });
    expect(dusuk.adaylar.find((x: any) => x.k === 'tightDribble').uygulanir).toBe(false);
  });
  it('mevcut etiketi API desteklemiyorsa çelişen olarak raporlanır (silinmez); veri yoksa aday yok', async () => {
    const { aliskanlikAdaylari } = await yukle('aliskanlik');
    const idx = esit.habitKeys.indexOf('tightDribble');
    const c = aliskanlikAdaylari({ r: r({ calimDeneme90: -1.5 }), p90: {}, ref: {}, oyun: { habits: [idx], prof: { basis: 'editor' } }, esit });
    expect(c.celisenMevcut.map((x: any) => x.k)).toContain('tightDribble');
    expect(aliskanlikAdaylari({ r: r({}), p90: {}, ref: {}, oyun: { habits: [], prof: null }, esit }).adaylar).toEqual([]);
  });
});

describe('raporlar', () => {
  it('pilot raporu: tek dosya HTML + CSV; hedefin altında GÖRÜNÜR uyarı; düşmanca ad kaçışlıdır; anahtar yok', async () => {
    const { pilotRaporu } = await yukle('raporlar');
    const klasor = K.klasor;
    const tum = K.esleme.kulupler.map((k: any) => k.apiTakimId);
    const { writeFileSync } = await import('node:fs');
    writeFileSync(join(klasor, 'pilot.json'), JSON.stringify({ league: 1001, season: 2025, teams: tum.filter((t: number) => t === KULUPLAR.alfa.id || t === KULUPLAR.bravo.id), ulke: 'Turkey', kademe: 1 }));
    const r = pilotRaporu({ env: K.env, tarih: '2026-12-18', enAz: 100000 });
    expect(r.hedefKarsilandi).toBe(false);
    expect(r.oyuncu).toBeGreaterThanOrEqual(100); // sentetik dolgu oyuncuları sayesinde gerçek hedef (100) karşılanır
    const r100 = pilotRaporu({ env: K.env, tarih: '2026-12-18' });
    expect(r100.hedefKarsilandi).toBe(true);
    // Elle inceleme için örnek çıktı (yalnız API_ORNEK_HTML verilirse; sentetik veri). Hedef karşılanmış hâlidir.
    if (process.env.API_ORNEK_HTML) copyFileSync(r100.yol, process.env.API_ORNEK_HTML);
    pilotRaporu({ env: K.env, tarih: '2026-12-18', enAz: 100000 });
    const html = readFileSync(r.yol, 'utf8');
    expect(html).toContain('PİLOT HEDEFİ KARŞILANMADI'); // uyarı eşleşen ve hesaplanan sayıları AYRI yazar
    expect(html).toContain('Reytingi hesaplanan (oyun verisi olan) oyuncu');
    expect(html).toContain('<table');
    expect(existsSync(join(klasor, 'rapor', 'pilot.csv'))).toBe(true);
    // Dış kaynak yok (çevrimdışı)
    expect(html).not.toMatch(/(src|href)="https?:/);
    // Düşmanca ad ham olarak HTML'e girmez (JSON içinde \u003c olarak ve tabloda kaçışlı)
    expect(html).not.toContain(HOSTILE);
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<script>alert');
    expect(html).toContain('&lt;img src=x');
    expect(html).not.toContain(TEST_ANAHTAR);
    // İçerik: 54 özellik, köken etiketleri, istatistik, eşleşmeyen tabloları
    for (const s of ['ölçülen', 'tahmin-değişmedi', 'veri yok', 'Eşleşmeyen oyun oyuncuları', 'Eşleşmeyen API oyuncuları']) expect(html).toContain(s);
    const gom = JSON.parse(html.match(/<script type="application\/json" id="g0">([\s\S]*?)<\/script>/)![1]!);
    const golcu = gom.find((x: any) => x.ad === 'Deneme Golcu');
    expect(golcu.ozellikler.length).toBe(54);
    expect(golcu.istatistik.length).toBeGreaterThan(0);
    expect(typeof golcu.caOnce).toBe('number'); // motorun computeCa değeri (sentetik pakette kayıtlı ca ile aynı olması gerekmez)
    expect(golcu.ozellikler.some((o: any) => o.koken === 'ölçülen' && o.aday !== null)).toBe(true);
    const bos = gom.find((x: any) => x.ad === 'Bos Veri');
    expect(bos.istatistik.find((x: any) => x.sezon === 2025).p[2]).toBeNull();
    // CSV formül enjeksiyonuna karşı
    const csv = readFileSync(join(klasor, 'rapor', 'pilot.csv'), 'utf8');
    expect(csv.startsWith('\uFEFFid;')).toBe(true); // Excel: UTF-8 BOM, ";" ayırıcı, CRLF
    expect(csv).toContain('\r\n');
    expect(csv.replaceAll('\r\n', '')).not.toContain('\n');
  });
  it('karşılaştırma raporu: gruplar tembel yüklenir; kulüp grupları var', async () => {
    const { karsilastirmaRaporu } = await yukle('raporlar');
    const r = karsilastirmaRaporu({ env: K.env, tarih: '2026-12-18' });
    expect(r.grup).toBeGreaterThanOrEqual(3);
    const html = readFileSync(r.yol, 'utf8');
    expect((html.match(/<script type="application\/json" id="g\d+">/g) ?? []).length).toBe(r.grup);
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain(TEST_ANAHTAR);
  });
});
