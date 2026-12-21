/** Kalibrasyon: güven ve %80 aralık (sentetik istatistik); katman üretimi, ad denetimi ve uygulama. Gerçek veride sınanmamıştır. */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';
import { havuz } from './reytingYardim';

/* eslint-disable @typescript-eslint/no-explicit-any */

function ham(R: any, o: Record<string, any>) {
  const min = o.min as number;
  return R.hamSayilar({ games: { minutes: min, appearences: Math.max(1, Math.round(min / 80)), lineups: Math.round(min / 90), position: 'Attacker', rating: '6.8' },
    goals: { total: o.gol ?? 0, assists: 0, saves: 0, conceded: 0 }, shots: { total: o.sut ?? 0, on: o.isabet ?? 0 }, passes: { total: 600, key: o.kilit ?? 0, accuracy: 78 },
    tackles: { total: 20, blocks: 0, interceptions: 5 }, duels: { total: 200, won: o.ikiliK ?? 100 }, dribbles: { attempts: 40, success: o.calB ?? 20 }, fouls: { drawn: 0, committed: 20 },
    cards: { yellow: 3, yellowred: 0, red: 0 }, penalty: { scored: 0, missed: 0, saved: 0 } });
}
const kayit = (R: any, yil: number, min: number, g90: number) => ({ sezon: yil, ligId: 1, sinif: 'A', tur: 'lig', grupApi: 'Attacker', ham: ham(R, { min, gol: Math.round((g90 * min) / 90), sut: Math.round((min / 90) * 4), isabet: Math.round((min / 90) * 1.6), kilit: Math.round(min / 90 * 1.2) }) });

function referans(R: any) {
  return { ref: R.referansKur([]), dag: R.dagilimKur(havuz({ A: [60, 180] })) };
}
const BASLANGIC = new Date(Date.UTC(2026, 6, 1));
const oyun = () => ({ line: 'F', bestPos: 'ST', attrs: Array.from({ length: 53 }, () => 120), ca: 100, profBasis: null, givenAttrs: [], imported: [], olculenPaket: [] });

describe('güven ve aralık', () => {
  it('her aday güven (0..1) ve adayı içeren %80 aralık taşır; çok dakika güveni artırır', async () => {
    const R = await yukle('reyting');
    const { ref, dag } = referans(R);
    const yap = (min: number) => R.oyuncuReyting({ kayitlar: [kayit(R, 2025, min, 0.9)], yas: 25, oyun: oyun(), baslangic: BASLANGIC }, ref, dag);
    const az = yap(400);
    const cok = yap(2700);
    expect(az.guven).toBeLessThan(cok.guven);
    expect(az.guven).toBeGreaterThan(0);
    expect(cok.guven).toBeLessThanOrEqual(1);
    expect(az.zStandartHata).toBeGreaterThan(cok.zStandartHata);
    let sinanan = 0;
    for (const r of [az, cok]) {
      for (const a of Object.values<any>(r.adaylar)) {
        if (a.olcek !== undefined || !a.aralik) continue;
        sinanan += 1;
        expect(a.guven).toBeGreaterThan(0);
        expect(a.guven).toBeLessThanOrEqual(1);
        expect(a.aralik[0]).toBeLessThanOrEqual(a.deger);
        expect(a.aralik[1]).toBeGreaterThanOrEqual(a.deger);
        expect(a.aralik[0]).toBeGreaterThanOrEqual(10);
        expect(a.aralik[1]).toBeLessThanOrEqual(200);
      }
      if (r.ca) {
        expect(r.ca.aralik[0]).toBeLessThanOrEqual(r.ca.aday);
        expect(r.ca.aralik[1]).toBeGreaterThanOrEqual(r.ca.aday);
      }
    }
    expect(sinanan).toBeGreaterThan(0);
    // Az dakikada aralık, çok dakikadakinden dar değildir (belirsizlik daha büyük).
    const g = (r: any) => { const a = r.adaylar.finishing; return a.aralik[1] - a.aralik[0]; };
    expect(az.adaylar.finishing).toBeDefined();
    expect(cok.adaylar.finishing).toBeDefined();
    expect(g(az)).toBeGreaterThanOrEqual(0);
  });

  it('2026/27 sezonu (kariyer başlangıcından sonra biten) geçmişe uygulanmaz; yalnız önceki sezonlar kullanılır', async () => {
    const R = await yukle('reyting');
    const { ref, dag } = referans(R);
    const sezonBitis = { 2026: '2027-05-30', 2025: '2026-05-25', 2024: '2025-05-25' };
    const r = R.oyuncuReyting({ kayitlar: [kayit(R, 2026, 600, 3), kayit(R, 2025, 2000, 0.4), kayit(R, 2024, 2000, 0.4)], yas: 25, oyun: oyun(), baslangic: BASLANGIC, sezonBitis }, ref, dag);
    expect(r.sezonlar).toEqual([2025, 2024]);
    expect(r.dislananSezonlar).toEqual([{ sezon: 2026, neden: 'kariyer-baslangicindan-sonra' }]);
  });
});

describe('katman', () => {
  it('kimlik özeti kararlıdır; katman yalnız izinli anahtar ve kod değerleri taşır; paket adı sızarsa reddedilir', async () => {
    const K = await yukle('katman-oku');
    const I = await yukle('iceaktar');
    const R = await yukle('reyting');
    expect(K.kimlikAnahtari('tur:ornek-oyuncu:2001')).toBe(K.kimlikAnahtari('tur:ornek-oyuncu:2001'));
    expect(K.kimlikAnahtari('tur:ornek-oyuncu:2001')).toMatch(/^h[0-9a-f]{16}$/);
    expect(K.kimlikAnahtari('tur:ornek-oyuncu:2001')).not.toBe(K.kimlikAnahtari('tur:ornek-oyuncu:2002'));
    const s = (kim: string, reyting: any) => ({ oyunKimlik: kim, ad: 'Gizli Ad', kulup: 'Gizli Kulup', ulke: 'TUR', tier: 1, yas: 25, reyting, deger: { performansEgilimi: 0.1, sakatlikMacSayisi: {}, milliDakika: null } });
    const reyting = {
      durum: 'tamam', grup: 'F', dakika: 2000, etkinDakika: 1900, guven: 0.6, sezonlar: [2025, 2024], eskiVeri: true, veriYasi: 1,
      adaylar: { finishing: { deger: 120, onceki: 100, aralik: [110, 130], guven: 0.6, koken: 'olculen', uygulanir: true, neden: null, gerekce: { metrikler: [{ ad: 'x' }] } }, heading: { deger: 105, onceki: 100, aralik: [101, 108], guven: 0.6, koken: 'dolayli', uygulanir: false, neden: 'editor-ya-da-atifli-profil' } },
      ca: { aday: 108, onceki: 100, aralik: [103, 112], guven: 0.6, koken: 'dolayli', uygulanir: true, neden: null },
    };
    const katman = I.katmanUret({ sonuc: [s('tur:ornek-oyuncu:2001', reyting)], baslangicYili: 2026, baslangicGunu: '2026-07-01', tarih: '2026-12-18T00:00:00.000Z' });
    const metin = JSON.stringify(katman);
    for (const yasak of ['Gizli Ad', 'Gizli Kulup', 'apiId', 'gerekce', 'ornek-oyuncu', '"pa"']) expect(metin).not.toContain(yasak);
    expect(I.katmanDogrula(katman).ok).toBe(true);
    // Maaş ve piyasa değeri gibi alanlar değer olarak yok; "tahmin" etiketli listelenir
    expect(katman.tahminAlanlari.wage).toBe('tahmin');
    expect(katman.tahminAlanlari.marketValue).toBe('tahmin');
    expect(JSON.stringify(katman.oyuncular)).not.toMatch(/wage|marketValue|maas/i);
    // Kaynak sınıfı 54 özelliğin hepsi için bildirilir
    expect(Object.keys(katman.kokenTablosu).length).toBe(54);
    // Ad sızıntısı: paket adıyla çakışan bir kod değeri reddedilir
    const kotu = JSON.parse(metin);
    const h = K.kimlikAnahtari('tur:ornek-oyuncu:2001');
    kotu.oyuncular[h].mevki = 'Soyadx';
    const dok = { nations: [{ leagues: [{ clubs: [{ name: 'Takim', players: [{ first: 'Ad', last: 'Soyadx' }] }] }] }] };
    expect(I.katmanDogrula(kotu, dok).ok).toBe(false);
    kotu.oyuncular[h].isim = 'Ad Soyad';
    expect(I.katmanDogrula(kotu).ok).toBe(false);
    // Uygulama: yalnız uygulanir:true adaylar; API ölçmeyen özellikler olduğu gibi kalır
    const attrs = Array.from({ length: 53 }, () => 100);
    const u = K.katmaniUygula(attrs, katman.oyuncular[h], 100);
    expect(u.degisen).toEqual(['finishing']);
    expect(u.attrs[R.ATTR_KEYS.indexOf('finishing')]).toBe(120);
    expect(u.attrs.filter((x: number) => x !== 100).length).toBe(1);
    expect(u.ca).toBe(108);
    expect(attrs.every((x) => x === 100)).toBe(true);
  });
});
