/**
 * V8.3 kulüp eşleşme denetimi (SENTETİK; gerçek ad yok; SORGU YOK): bütün kimlik tablosunu tarar, kadrosu başka bir takımda görünen kulüpleri `supheli` işaretler,
 * hiçbir kaydı değiştirmez, CSV'yi ve tanı entegrasyonunu (org/kulup-denetim.csv, özet, kullanıcı karar listesi) üretir.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { denetimDunyasiKur, denetimModulu } from './kulupDenetimOrtam';
import { csvSatirlar, isimDunyasiKur } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
async function kos() {
  const M = await denetimModulu();
  const d = await denetimDunyasiKur();
  const onceki = JSON.stringify(d.tablo);
  const r = M.kulupDenetimi({ kulupler: d.kulupler, tablo: d.tablo, api: d.api, eslesme: d.eslesme });
  const sat = (ad: string) => r.satirlar.find((s: any) => s.anahtar === d.anahtar(ad));
  return { M, d, r, sat, onceki };
}

describe('kulüp denetimi: sınıflar', () => {
  it('doğru bağlı kulüp tamam; bütün oyuncular bağlı takıma oy verir', async () => {
    const { sat } = await kos();
    expect(sat('Klub Alfa')).toMatchObject({ sinif: 'tamam', bagliOy: 14, dogumTamOyuncu: 14, alternatifTakimId: null, alternatifOy: 0, eslesmeOrani: 1 });
  });

  it('yanlış bağlı kulüp şüpheli, doğru alternatif önerilir; öneri menü 23 / kulup-duzelt komutunu içerir', async () => {
    const { sat } = await kos();
    const b = sat('Klub Bravo');
    expect(b).toMatchObject({ sinif: 'supheli', bagliTakimId: 202, bagliOy: 1, alternatifTakimId: 301, alternatifOy: 14, dogumTamOyuncu: 14 });
    expect(b.oneri).toContain('menü 23');
    expect(b.oneri).toContain('kulup-duzelt "TUR|1|Klub Bravo" 301');
  });

  it('az veri: alternatif eşiğe (8 oy) ulaşamayan kulüp şüpheli sayılmaz (veri-az), öneri yazılmaz', async () => {
    const { sat } = await kos();
    expect(sat('Klub Charlie')).toMatchObject({ sinif: 'veri-az', alternatifTakimId: 401, alternatifOy: 5, oneri: '' });
  });

  it('eşitlikte küçük kimlik kazanır (deterministik); ülkesi bilinen BAŞKA ülke takımı alternatif olamaz', async () => {
    const { sat } = await kos();
    expect(sat('Klub Delta')).toMatchObject({ sinif: 'supheli', alternatifTakimId: 501, alternatifOy: 8, bagliOy: 0 });
    expect(sat('Klub Echo')).toMatchObject({ sinif: 'supheli', alternatifTakimId: 602, alternatifOy: 8 });
  });

  it('ülkesi bilinmeyen alternatif işaretlenir', async () => {
    const { sat } = await kos();
    const h = sat('Klub Hotel');
    expect(h).toMatchObject({ sinif: 'supheli', alternatifTakimId: 801, alternatifUlkeBilinmiyor: true });
    expect(h.oneri).toContain('ülkesi bilinmiyor');
    expect(sat('Klub Bravo').alternatifUlkeBilinmiyor).toBe(false);
  });

  it('düşük eşleşme oranı bilgi sınıfıdır (şüpheli değil); bağlı takımı olmayan kulüp analiz edilmez', async () => {
    const { sat, r } = await kos();
    expect(sat('Klub Foxtrot')).toMatchObject({ sinif: 'dusuk-eslesme', eslesen: 3, eslesmeOrani: 0.214, bagliOy: 14 });
    expect(sat('Klub Golf')).toMatchObject({ sinif: 'bagli-degil', bagliTakimId: null });
    expect(r.ozet).toEqual({ incelenen: 7, supheli: 4, dusukEslesme: 1, veriAz: 1, bagliDegil: 1 });
  });

  it('esleme.json yoksa oran boş, sınıf dusuk-eslesme olmaz; tablo ve girdiler DEĞİŞMEZ', async () => {
    const { M, d, onceki } = await kos();
    const r = M.kulupDenetimi({ kulupler: d.kulupler, tablo: d.tablo, api: d.api, eslesme: null });
    expect(r.satirlar.find((s: any) => s.anahtar === d.anahtar('Klub Foxtrot'))).toMatchObject({ sinif: 'tamam', eslesmeOrani: null, eslesen: null });
    expect(JSON.stringify(d.tablo)).toBe(onceki);
  });

  it('eşikler isim-kulup.mjs KADRO_KESIN_ESIK ile aynıdır (kopya değil: 8 / 0,4) ve gevşetilmemiştir', async () => {
    const M = await denetimModulu();
    const K = await yukle('isim-kulup');
    expect(M.DENETIM_ESIK).toMatchObject({ altOy: K.KADRO_KESIN_ESIK.eslesen, altOran: K.KADRO_KESIN_ESIK.oran, kat: 2, dusukEslesme: 0.5 });
    expect([M.DENETIM_ESIK.altOy, M.DENETIM_ESIK.altOran]).toEqual([8, 0.4]);
  });

  it('oy sınırı: bir oyuncu bir takıma en fazla 1 oy verir (aynı kişinin iki API kimliği aynı takımda olsa da)', async () => {
    const { M, d } = await kos();
    const ek = d.api.oyuncular.filter((a: any) => a.takimlar.includes(101)).map((a: any, i: number) => ({ ...a, id: 90000 + i })); // her Alfa oyuncusunun ikinci API kimliği
    const r = M.kulupDenetimi({ kulupler: d.kulupler, tablo: d.tablo, api: { ...d.api, oyuncular: [...d.api.oyuncular, ...ek] }, eslesme: d.eslesme });
    expect(r.satirlar.find((s: any) => s.anahtar === d.anahtar('Klub Alfa')).bagliOy).toBe(14);
  });

  it('soyadı benzemeyen aday oy vermez; doğum tarihi eşit olmayan aday oy vermez', async () => {
    const { M, d } = await kos();
    const ham = d.api.oyuncular.map((a: any) => (a.takimlar.includes(101) ? { ...a, name: 'Q. Zzzzzzzz', last: 'Zzzzzzzz' } : a));
    const r1 = M.kulupDenetimi({ kulupler: d.kulupler, tablo: d.tablo, api: { ...d.api, oyuncular: ham }, eslesme: d.eslesme });
    expect(r1.satirlar.find((s: any) => s.anahtar === d.anahtar('Klub Alfa')).bagliOy).toBe(0);
    const ham2 = d.api.oyuncular.map((a: any) => (a.takimlar.includes(101) ? { ...a, birthDate: '1970-01-01' } : a));
    const r2 = M.kulupDenetimi({ kulupler: d.kulupler, tablo: d.tablo, api: { ...d.api, oyuncular: ham2 }, eslesme: d.eslesme });
    expect(r2.satirlar.find((s: any) => s.anahtar === d.anahtar('Klub Alfa')).bagliOy).toBe(0);
  });

  it('tek adlı API oyuncusu ({name}) soyad ölçütünü sağlar (görünen ad ile)', async () => {
    const { M, d } = await kos();
    const ham = d.api.oyuncular.map((a: any) => (a.takimlar.includes(101) ? { ...a, name: a.last, first: `Ad Birinci ${a.last}`, last: 'Baskasoyad' } : a));
    const r = M.kulupDenetimi({ kulupler: d.kulupler, tablo: d.tablo, api: { ...d.api, oyuncular: ham }, eslesme: d.eslesme });
    expect(r.satirlar.find((s: any) => s.anahtar === d.anahtar('Klub Alfa')).bagliOy).toBeGreaterThanOrEqual(12);
  });
});

describe('kulüp denetimi: CSV ve sıralama', () => {
  it('şüpheliler üstte (alternatif oyu çok olan önce), sonra düşük eşleşme, sonra tamam, veri-az, bağlı-değil; başlık ve satır sayısı', async () => {
    const { M, r, d } = await kos();
    const csv = M.denetimCsv(r.satirlar);
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const satirlar = await csvSatirlar(csv);
    expect(satirlar).toHaveLength(d.kulupler.length);
    expect(Object.keys(satirlar[0]!)).toEqual(M.DENETIM_BASLIK);
    expect(satirlar.map((s) => s.sinif)).toEqual(['supheli', 'supheli', 'supheli', 'supheli', 'dusuk-eslesme', 'tamam', 'veri-az', 'bagli-degil']);
    expect(satirlar[0]!.kurgusal_ad).toBe('Klub Bravo'); // 14 oy: en çok
    expect(satirlar.slice(0, 4).map((s) => s.alternatif_takim_id)).toEqual(['301', '801', '501', '602']);
    expect(satirlar[0]).toMatchObject({ bagli_takim_id: '202', bagli_oy: '1', alternatif_oy: '14', dogum_tam_oyuncu: '14', paket_oyuncusu: '14' });
  });

  it('özet bölümü sayıları taşır ve eşiği anlatır', async () => {
    const { M, r } = await kos();
    const metin = M.denetimOzetSatirlari(r.ozet).join('\n');
    expect(metin).toContain('Kulüp eşleşme denetimi');
    expect(metin).toContain('ŞÜPHELİ (kadro başka bir takımda görünüyor): 4');
    expect(metin).toContain('menü 23');
  });
});

describe('kulüp denetimi: tanı entegrasyonu (taniOrg)', () => {
  it('org/kulup-denetim.csv her kulüp için bir satır; adIcerir; özet ve kullanıcı karar listesi; kimlik tablosu ve diğer dosyalar DEĞİŞMEZ', async () => {
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    const once = readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8');
    const { taniOrg } = await yukle('tani-org');
    const r = taniOrg({ env: d.env });
    const f = r.dosyalar.find((x: any) => x.ad === 'org/kulup-denetim.csv');
    expect(f.adIcerir).toBe(true);
    const sat = await csvSatirlar(String(f.icerik));
    expect(sat).toHaveLength(d.paketOyuncu.length > 0 ? 8 : 0); // sentetik dünyada 8 kulüp (7 TUR + 1 ZZZ)
    expect(sat.find((s) => s.kurgusal_ad === 'Klub A')).toMatchObject({ bagli_takim_id: '11', kulup_dokum_anahtari: 'TUR|1|Klub A' });
    expect(sat.find((s) => s.kurgusal_ad === 'Klub C')!.sinif).toBe('bagli-degil');
    expect(r.ozet.kulupDenetim).toMatchObject({ supheli: 0 });
    expect(r.ozet.kulupDenetim.incelenen).toBeGreaterThan(0);
    const md = String(r.dosyalar.find((x: any) => x.ad === 'org/org-ozet.md').icerik);
    expect(md).toContain('Kulüp eşleşme denetimi');
    expect(readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8')).toBe(once);
  });

  it('şüpheli kulüp kullanıcı karar listesine kulup-duzeltme satırı (otomatik_kabul: hayir) ve org/kulup-denetim.csv öneri satırı olarak girer; tablo DEĞİŞMEZ', async () => {
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    const { writeFileSync } = await import('node:fs');
    const { Depo } = await yukle('depo');
    // Klub H: 10 oyuncu (doğum tarihi tam); API'de hepsi takım 77'de, kimlik tablosunda ise takım 12'ye bağlı (yanlış).
    const dok = JSON.parse(readFileSync(join(klasor, 'oyun-paketi.json'), 'utf8'));
    const oyuncular = Array.from({ length: 10 }, (_, i) => ({ key: `h${i}`, first: 'Hh', last: `Hsoyad${'abcdefghij'[i]}x`, line: 'M', nat: 'TUR', born: 1980 + i, bd: '05-05', no: null, game: null }));
    dok.nations[0].leagues[0].clubs.push({ key: 'TUR|1|Klub H', name: 'Klub H', city: 'Sehir', rep: 5000, players: oyuncular });
    writeFileSync(join(klasor, 'oyun-paketi.json'), JSON.stringify(dok));
    const t = JSON.parse(readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8'));
    t.kulupler['TUR|1|Klub H'] = { ...t.kulupler['TUR|1|Klub B'], anahtar: 'TUR|1|Klub H', paketKulup: 'Klub H', apiTakimId: 12, apiAd: 'Api Klub H' };
    writeFileSync(join(klasor, 'kimlik-tablosu.json'), JSON.stringify(t));
    const depo = new Depo(klasor, () => Date.UTC(2026, 6, 10));
    depo.hamYaz('players', { team: 77, season: 2025, page: 1 }, { response: oyuncular.map((g, i) => ({ player: { id: 7000 + i, name: `H. ${g.last}`, firstname: 'Hh', lastname: g.last, birth: { date: `${g.born}-${g.bd}` }, nationality: 'Turkey' }, statistics: [{ team: { id: 77, name: 'T77' }, league: { id: 1001, name: 'Lig', country: 'Turkey', season: 2025 }, games: { minutes: 1800, position: 'Midfielder' } }] })), results: 10, paging: { current: 1, total: 1 } });
    const once = readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8');
    const { taniOrg } = await yukle('tani-org');
    const r = taniOrg({ env: d.env });
    const sat = await csvSatirlar(String(r.dosyalar.find((x: any) => x.ad === 'org/kulup-denetim.csv').icerik));
    expect(sat[0]).toMatchObject({ kurgusal_ad: 'Klub H', sinif: 'supheli', bagli_takim_id: '12', alternatif_takim_id: '77', alternatif_oy: '10', dogum_tam_oyuncu: '10' });
    expect(sat[0]!.oneri).toContain('kulup-duzelt "TUR|1|Klub H" 77');
    expect(r.ozet.kulupDenetim.supheli).toBe(1);
    const karar = await csvSatirlar(String(r.dosyalar.find((x: any) => x.ad === 'org/kullanici-karar-listesi.csv').icerik));
    const satir = karar.filter((x) => x.tur === 'kulup-duzeltme');
    expect(satir).toHaveLength(1);
    expect(satir[0]).toMatchObject({ otomatik_kabul: 'hayir', neden: 'supheli-baglanti', adaylar: '77=' });
    expect(satir[0]!.karar_nasil_verilir).toContain('DUZELT 77');
    for (const x of karar) expect(x.otomatik_kabul).toBe('hayir');
    expect(readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8')).toBe(once);
  });
});
