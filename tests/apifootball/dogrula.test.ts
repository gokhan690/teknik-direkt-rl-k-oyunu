/**
 * Lig ve kulüp doğrulama (SENTETİK dünya sunucusu; gerçek API'ye hiçbir sorgu atılmaz). Kademe KANITLA belirlenir (ülke + tür + takım listesi ↔ paket kulüpleri);
 * kimlik büyüklüğü hiçbir yerde kullanılmaz: dünya sunucusunda 3. kademe en küçük, 1. kademe en büyük kimliği taşır.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gecici, hepsiniOku, TEST_ANAHTAR, yukle } from './araclar';
import { benzet, dunyaSunucuBaslat, paketDok, type DunyaAyar, type DunyaSunucu } from './dunyaSunucu';
import { atomikYazTest } from './yardimci';

let sunucu: DunyaSunucu;
let klasor: string;
let env: Record<string, string>;
const t0 = Date.UTC(2026, 11, 18, 10);
const uyku = async () => {};
afterEach(async () => { await sunucu?.kapat(); });

async function kur(ayar: DunyaAyar = {}, dokDegis?: (d: ReturnType<typeof paketDok>) => void) {
  sunucu = await dunyaSunucuBaslat(ayar);
  klasor = gecici();
  env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: sunucu.adres, API_FOOTBALL_DIR: klasor };
  const dok = paketDok(sunucu.dunya);
  dokDegis?.(dok);
  atomikYazTest(join(klasor, 'oyun-paketi.json'), dok);
}
const json = (ad: string) => JSON.parse(readFileSync(join(klasor, ad), 'utf8'));
const dogrula = async (extra: Record<string, unknown> = {}) => (await yukle('dogrula')).dogrula({ env, uyku, simdi: () => t0, ...extra });

describe('kulupEsle', () => {
  it('benzetilmiş (1 harf farklı) adları eşler; ilgisiz adı eşlemez; bir takım yalnız bir kulübe gider', async () => {
    const { kulupEsle } = await yukle('dogrula');
    const kul = (ad: string, sehir: string | null = null) => ({ ad, sehir, kimlik: ad });
    const takim = (id: number, ad: string, sehir: string | null = null) => ({ id, ad, sehir, ulke: 'X', ulusal: false });
    const m = kulupEsle([kul('Aksa Atlet'), kul('Berat Gucu'), kul('Zzzz Qqqq')], [takim(1, 'Aksu Atlet'), takim(2, 'Berat Gucu'), takim(3, 'Cevat Kale')]);
    expect(m.get('Aksa Atlet')).toMatchObject({ apiTakimId: 1, durum: 'dogrulandi' });
    expect(m.get('Berat Gucu')).toMatchObject({ apiTakimId: 2, durum: 'dogrulandi' });
    expect(m.get('Zzzz Qqqq')).toMatchObject({ apiTakimId: null, durum: 'bulunamadi' });
    // aynı takıma iki kulüp: yüksek skorlu kazanır, diğeri eşleşmez
    const m2 = kulupEsle([kul('Aksa Atlet'), kul('Aksu Atlex')], [takim(1, 'Aksu Atlet')]);
    expect([...m2.values()].filter((x: { apiTakimId: number | null }) => x.apiTakimId === 1).length).toBe(1);
  });

  it('orta bant (0,62-0,80): yalnız şehir de uyuyor ve rakipten yeterince önde ise güvenle kabul; yoksa şüpheli; elle atama önceliklidir', async () => {
    const { kulupEsle, ESIK } = await yukle('dogrula');
    expect(ESIK.kulupKabul).toBe(0.8);
    const kul = (ad: string, sehir: string | null) => ({ ad, sehir, kimlik: ad });
    const takim = (id: number, ad: string, sehir: string | null) => ({ id, ad, sehir, ulke: 'X', ulusal: false });
    const sehirli = kulupEsle([kul('Istanbul Basakshr', 'Istanbul')], [takim(1, 'Istanbul Basaksehir FK Genc', 'Istanbul'), takim(2, 'Cevat Kale', 'Ankara')]);
    const sehirsiz = kulupEsle([kul('Istanbul Basakshr', null)], [takim(1, 'Istanbul Basaksehir FK Genc', 'Istanbul'), takim(2, 'Cevat Kale', 'Ankara')]);
    const a = [...sehirli.values()][0]!;
    const b = [...sehirsiz.values()][0]!;
    expect(a.apiTakimId).toBe(1);
    if (a.skor < 0.8) { expect(a.durum).toBe('dogrulandi'); expect(b.durum).toBe('supheli'); }
    const elle = kulupEsle([kul('Aksa Atlet', null)], [takim(1, 'Aksu Atlet', null), takim(2, 'Cevat Kale', null)], { 'Aksa Atlet': 2 });
    expect([...elle.values()][0]).toMatchObject({ apiTakimId: 2, elle: true, durum: 'dogrulandi' });
  });

  it('lig durumu eşikleri: ≥%75 (en az 2 kulüp) doğrulandı, ≥%45 şüpheli, altı bulunamadı; küçük listeli aday lig reddedilir', async () => {
    const { ligDurumu } = await yukle('dogrula');
    expect(ligDurumu(14, 18, 18)).toBe('dogrulandi');
    expect(ligDurumu(13, 18, 18)).toBe('supheli');
    expect(ligDurumu(9, 18, 18)).toBe('supheli');
    expect(ligDurumu(8, 18, 18)).toBe('bulunamadi');
    expect(ligDurumu(3, 3, 14)).toBe('dogrulandi');
    expect(ligDurumu(2, 3, 14)).toBe('supheli');
    expect(ligDurumu(1, 1, 14)).toBe('dogrulandi');
    expect(ligDurumu(8, 8, 4)).toBe('bulunamadi');
    expect(ligDurumu(0, 0, 18)).toBe('bulunamadi');
  });
});

describe('doğrulama (Türkiye 1. kademe)', () => {
  it('kademeyi kimlik büyüklüğüyle değil takım kanıtıyla seçer: en küçük iki kimlik 3. kademe ve 2. kademedir, 1. kademe en büyük kimliktir', async () => {
    await kur();
    const r = await dogrula({ kapsam: 'tur1' });
    expect(r.sebep).toBe('bitti');
    const tur = sunucu.dunya.ligler.filter((l) => l.kod === 'TUR' && l.tur === 'League' && l.kademe !== null);
    expect(Math.min(...tur.map((l) => l.id))).toBe(tur.find((l) => l.kademe === 3)!.id); // "küçük kimlik" tahmini yanlış lige giderdi
    const l = json('ligler.json');
    const t1 = l.ligler.find((x: { anahtar: string }) => x.anahtar === 'TUR-1');
    expect(t1).toMatchObject({ durum: 'dogrulandi', apiId: tur.find((x) => x.kademe === 1)!.id, tur: 'League', apiUlke: 'Turkey', eslesen: 8, toplam: 8, kademe: 1 });
    expect(t1.kulupler.length).toBe(8);
    expect(t1.kulupler.every((k: { durum: string; apiTakimId: number; skor: number }) => k.durum === 'dogrulandi' && k.apiTakimId > 0 && k.skor >= 0.8)).toBe(true);
    // kayıt: paket kulübü ↔ API takımı
    const ilkTakim = sunucu.dunya.ligler.find((x) => x.id === t1.apiId)!.takimlar[0]!;
    expect(t1.kulupler[0]).toMatchObject({ paketKulup: benzet(sunucu.dunya.takimlar.get(ilkTakim)!.ad), apiTakimId: ilkTakim });
    expect(t1.adaylar).toBeUndefined();
  });

  it('sorgu tasarrufu: pilot kapsamı yalnız /status + 1 lig listesi + en çok ilk adaylar kadar takım listesi; oyuncu sorgusu yok; güvenli eşleşmede kalan adaylara bakılmaz', async () => {
    await kur();
    await dogrula({ kapsam: 'tur1' });
    const q = sunucu.istekler;
    expect(q[0]).toBe('status');
    expect(q.filter((x) => x.startsWith('leagues?')).length).toBe(1);
    const takimSorgu = q.filter((x) => x.startsWith('teams?'));
    expect(takimSorgu.length).toBeLessThanOrEqual(3); // 3 aday lig var (2 kademe + 3. kademe); kapsam puanı eşit olduğundan API sırasıyla bakılır
    expect(q.some((x) => x.startsWith('players'))).toBe(false);
    expect(q.length).toBeLessThanOrEqual(6);
    // aynı sorguyu ikinci kez atmaz
    expect(new Set(q).size).toBe(q.length);
  });

  it('yeniden çalıştırma zaten doğrulanmış ülkeler için sorgu atmaz', async () => {
    await kur();
    await dogrula({ kapsam: 'tur1' });
    const once = sunucu.istekler.length;
    const r = await dogrula({ kapsam: 'tur1' });
    expect(r.harcanan).toBe(0);
    expect(sunucu.istekler.length).toBe(once);
  });
});

describe('doğrulama (tam kapsam)', () => {
  it('12 lig ve havuz ligleri doğrulanır; 1. kademe/2. kademe karışık kimlikli ülkelerde de doğru; ulkeler görünümü eşleştirme için kademe → kimlik verir', async () => {
    await kur();
    const r = await dogrula();
    expect(r.sebep).toBe('bitti');
    const l = json('ligler.json');
    for (const u of sunucu.dunya.ulkeler.filter((x) => !x.havuz)) {
      for (const k of [1, 2]) {
        const kayit = l.ligler.find((x: { anahtar: string }) => x.anahtar === `${u.kod}-${k}`);
        const beklenen = sunucu.dunya.ligler.find((x) => x.ulke === u.ad && x.kademe === k)!.id;
        expect(kayit, `${u.kod}-${k}`).toMatchObject({ durum: 'dogrulandi', apiId: beklenen, eslesen: 8, toplam: 8 });
        expect(l.ulkeler[u.ad].kademe[k]).toBe(beklenen);
      }
    }
    for (const u of sunucu.dunya.ulkeler.filter((x) => x.havuz)) {
      const kayit = l.ligler.find((x: { anahtar: string }) => x.anahtar === `${u.kod}-0`);
      expect(kayit).toMatchObject({ durum: 'dogrulandi', apiId: u.ust, eslesen: 3, toplam: 3, kademe: 0 });
      expect(l.ulkeler[u.ad].kademe[1]).toBe(u.ust);
    }
    expect(l.ligler.length).toBe(14);
    expect(sunucu.istekler.filter((x) => x.startsWith('players')).length).toBe(0);
    expect(readFileSync(join(klasor, 'ligler-dogrulama.md'), 'utf8')).toContain('TUR-1');
    // sorgu tahmini üst sınırı içinde
    const { dogrulamaTahmini } = await yukle('tahmin');
    expect(sunucu.istekler.length).toBeLessThanOrEqual(dogrulamaTahmini({ ligler: () => null, hamVar: () => false }, JSON.parse(readFileSync(join(klasor, 'oyun-paketi.json'), 'utf8')), 'tum').ust);
  });

  it('UEFA kulüp yarışmaları yapısal kuralla bulunur: Cup + 2023-2025 hepsinde kapsam + ulusal takım yok + oyundan ≥5 kulüp; hazırlık, süper kupa ve ulusal turnuva elenir', async () => {
    await kur();
    await dogrula();
    const k = json('ligler.json').avrupaKupalari;
    expect(k.durum).toBe('dogrulandi');
    expect(k.kupalar.map((x: { id: number }) => x.id).sort((a: number, b: number) => a - b)).toEqual([2, 3, 848]);
    for (const x of k.kupalar) expect(x.katilanPaketKulubu).toBeGreaterThanOrEqual(5);
    expect(k.adaylar.map((x: { id: number }) => x.id)).not.toContain(10); // kapsamı olmayan hazırlık
    expect(k.adaylar.map((x: { id: number }) => x.id)).not.toContain(1); // ulusal takımlar
  });

  it('tam üç yarışma çıkmazsa şüpheli: indirme yapılmaz; ligler-elle.json "_uefa" ile elle verilebilir', async () => {
    await kur();
    // dördüncü bir yapısal aday: aynı koşulları sağlayan fazladan yarışma
    const ek = { ...sunucu.dunya.ligler.find((l) => l.id === 3)!, id: 900, ad: 'Avrupa Kupasi Dort' };
    sunucu.dunya.ligler.push(ek);
    await dogrula();
    expect(json('ligler.json').avrupaKupalari.durum).toBe('supheli');
    writeFileSync(join(klasor, 'ligler-elle.json'), JSON.stringify({ _uefa: [2, 3, 848] }));
    await dogrula({ yeniden: true });
    const k = json('ligler.json').avrupaKupalari;
    expect(k).toMatchObject({ durum: 'dogrulandi', elle: true });
    expect(k.kupalar.map((x: { id: number }) => x.id)).toEqual([2, 3, 848]);
  });
});

describe('doğrulanamayan ligler indirilmez', () => {
  it('paket kulüpleri API takımlarıyla eşleşmeyen lig bulunamadı olur ve toplamada hiç sorgu almaz; eşleşmeyen kulüp (şüpheli/bulunamadı) indirilmez', async () => {
    await kur({}, (dok) => {
      // Türkiye 1. kademe kulüpleri tamamen uydurma adlara çevrildi: hiçbir aday lig eşleşmez.
      const lig = dok.nations.find((n) => n.code === 'TUR')!.leagues[0]!;
      lig.clubs.forEach((c, i) => { c.name = `Xqzvw Prtgh ${i}`; });
      // Havuzda (POR) bir kulüp eşleşmez.
      const por = dok.nations.find((n) => n.code === 'POR')!.leagues[0]!;
      por.clubs[2]!.name = 'Qwxyz Zvbnm';
      // dördüncü havuz kulübü: 3/4 eşleşme = %75 → lig doğrulanır, eşleşmeyen kulüp tek başına elenir
      const dortuncu = sunucu.dunya.ligler.find((x) => x.kod === 'POR' && x.kademe === 1)!.takimlar[3]!;
      por.clubs.push({ ...por.clubs[0]!, name: benzet(sunucu.dunya.takimlar.get(dortuncu)!.ad) });
    });
    await dogrula();
    const l = json('ligler.json');
    const t1 = l.ligler.find((x: { anahtar: string }) => x.anahtar === 'TUR-1');
    expect(t1.durum).not.toBe('dogrulandi');
    expect(l.ligler.find((x: { anahtar: string }) => x.anahtar === 'TUR-2').durum).toBe('dogrulandi');
    expect(l.ulkeler.Turkey.kademe[1]).toBeUndefined();
    const por = l.ligler.find((x: { anahtar: string }) => x.anahtar === 'POR-0');
    expect(por.kulupler.filter((k: { durum: string }) => k.durum !== 'dogrulandi').length).toBe(1);
    // toplama: TUR-1 ve şüpheli kulüp için hiçbir istek atılmaz
    const { calistir } = await yukle('calistir');
    const onceki = sunucu.istekler.length;
    await calistir({ env, uyku, simdi: () => t0, durumOnce: true, otoHiz: true, enCok: 20000, sec: { strateji: 'takim' } });
    const yeni = sunucu.istekler.slice(onceki);
    const turUst = sunucu.dunya.ligler.find((x) => x.kod === 'TUR' && x.kademe === 1)!;
    expect(yeni.some((x) => x.includes(`league=${turUst.id}`))).toBe(false);
    for (const t of turUst.takimlar) expect(yeni.some((x) => x.includes(`team=${t}&`) || x.endsWith(`team=${t}`))).toBe(false);
    const porLig = sunucu.dunya.ligler.find((x) => x.kod === 'POR' && x.kademe === 1)!;
    const kotu = sunucu.dunya.takimlar.get(porLig.takimlar[2]!)!;
    expect(kotu.ad).toBeTruthy();
    expect(yeni.some((x) => x.includes(`team=${porLig.takimlar[2]}`))).toBe(false);
    expect(yeni.some((x) => x.includes(`team=${porLig.takimlar[0]}`))).toBe(true); // doğrulanmış havuz kulübü indirilir
  }, 60_000);

  it('elle düzeltme: ligler-elle.json kimliği doğrulandı sayar (elle işaretli), kulupler-elle.json kulüp atar', async () => {
    await kur({}, (dok) => { dok.nations.find((n) => n.code === 'ENG')!.leagues[0]!.clubs.forEach((c, i) => { c.name = `Xqzvw Prtgh ${i}`; }); });
    const eng = sunucu.dunya.ligler.find((x) => x.kod === 'ENG' && x.kademe === 1)!;
    writeFileSync(join(klasor, 'ligler-elle.json'), JSON.stringify({ England: { 1: eng.id } }));
    const bir = sunucu.dunya.takimlar.get(eng.takimlar[0]!)!;
    writeFileSync(join(klasor, 'kulupler-elle.json'), JSON.stringify({ 'Xqzvw Prtgh 0': bir.id }));
    await dogrula();
    const t = json('ligler.json').ligler.find((x: { anahtar: string }) => x.anahtar === 'ENG-1');
    expect(t).toMatchObject({ durum: 'dogrulandi', elle: true, apiId: eng.id });
    expect(t.kulupler.find((k: { paketKulup: string }) => k.paketKulup === 'Xqzvw Prtgh 0')).toMatchObject({ apiTakimId: bir.id, elle: true, durum: 'dogrulandi' });
  });
});

describe('güvenlik', () => {
  it('doğrulama çıktılarında (ligler.json, md, ham, kuyruk) anahtar yok', async () => {
    await kur();
    await dogrula();
    for (const d of hepsiniOku(klasor)) expect(d.icerik, d.yol).not.toContain(TEST_ANAHTAR);
  });
});
