/**
 * V83C — ulusal / süper kupa kapsama paydası (SENTETİK; bütün adlar ve kimlikler uydurmadır). Sorgu yok: bellekte kurulan "disk" verisi.
 * Lig bazlı indirilen oyuncu satırları kupayı içermez; payda yalnız TAM kapsamlı (kimlik/takım bazlı) satırı olan takımlardan ya da takım listesinden kurulur.
 */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const meta = (id: number, ad: string, tur: 'League' | 'Cup', ulke: string, sezonlar: any[]) => ({ league: { id, name: ad, type: tur }, country: { name: ulke }, seasons: sezonlar });
const UZUN = [{ year: 2025, start: '2025-08-20', end: '2026-05-25' }];
const KISA = [{ year: 2025, start: '2025-08-03', end: '2025-08-03' }];
const aralik = (a: number, b: number) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const satir = (lig: number, ad: string, sezon: number, takim: number, mac = 3) => ({ statistics: [{ league: { id: lig, name: ad, country: 'Turkey', season: sezon }, team: { id: takim }, games: { appearences: mac } }] });
const liste = (lig: number, sezon: number, ...takim: number[]) => ({ istek: { params: { league: lig, season: sezon } }, response: takim.map((id) => ({ team: { id } })) });
const LIG = { tamKapsam: false };
const TAM = { tamKapsam: true };
const ulke = { kod: 'TUR', takimlar: new Set(aralik(1, 10)) };

async function disk(kur: (d: any) => void) {
  const m = await yukle('isim-kimlik');
  const d = m.diskToplayici();
  kur(d);
  return { m, sonuc: d.sonuc() };
}
const bul = (r: any[], a: string) => r.find((x) => x.anahtar === a);
const ligSatirlari = (d: any) => { for (const t of aralik(1, 10)) d.oyuncuKaydi(satir(1001, 'Sentlig Bir', 2025, t, 30), LIG); };

describe('V83C kupa kapsaması', () => {
  it('(a) lig bazlı satırlar paydaya girmez: 10 kulüp lig satırı + 5 kulüp kimlik bazlı (4 kupa satırlı) → doğrulandı (eskiden kapsama-dusuk)', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(1001, 'Sentlig Bir', 'League', 'Turkey', UZUN), meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN), meta(551, 'Sentsuper Kupa', 'Cup', 'Turkey', KISA)] });
      ligSatirlari(d);
      for (const t of aralik(1, 5)) d.oyuncuKaydi(satir(1001, 'Sentlig Bir', 2025, t, 30), TAM);
      for (const t of aralik(1, 4)) d.oyuncuKaydi(satir(206, 'Sentulusal Kupa', 2025, t), TAM);
    });
    // Eski payda (o sezon herhangi satırı olan 10 kulüp): 4/10 = 0,4 < 0,6.
    expect(sonuc.takimSezon.get(2025).size).toBe(10);
    const k = bul(m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc }), '0|TUR');
    expect(k).toMatchObject({ durum: 'dogrulandi', apiId: 206 });
    expect(k.kanit.sezonlar[0]).toMatchObject({ katilimci: 4, kapsama: 0.8, kanit: 'oyuncu-satiri' });
  });

  it('tam kapsamlı satırlarda gerçekten düşük katılım → kapsama-dusuk (gerçek; sorgu fayda etmez)', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN)] });
      for (const t of aralik(1, 8)) d.oyuncuKaydi(satir(1001, 'Sentlig Bir', 2025, t, 30), TAM);
      for (const t of [1, 2]) d.oyuncuKaydi(satir(206, 'Sentulusal Kupa', 2025, t), TAM);
    });
    const k = bul(m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc }), '0|TUR');
    expect(k).toMatchObject({ durum: 'belirsiz', neden: 'kapsama-dusuk' });
    const t = m.kupaTaniSatiri({ r: k, disk: sonuc, yazildi: false, kaynak: '', ulkeListesiVar: new Set(['TUR']) });
    expect(t.uc).toBe('(sorgu yok)');
    expect(t.gereken).toContain('sorgu fayda etmez');
    expect(t.gereken).toContain('kupalar-elle.json');
  });

  it('(b) takım listesi kanıtı (T): oyuncu satırı payda kanıtı vermese bile takım listesiyle doğrulanır; liste varsa (O) yerine kullanılır', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN)] });
      ligSatirlari(d);
      d.oyuncuKaydi(satir(206, 'Sentulusal Kupa', 2025, 1), TAM); // tek tam kapsamlı takım: (O) tek başına kanıt değil
      d.takimListesi(liste(206, 2025, ...aralik(1, 8), 90, 91)); // 8 doğrulanmış + 2 yabancı
    });
    const k = bul(m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc }), '0|TUR');
    expect(k).toMatchObject({ durum: 'dogrulandi', apiId: 206 });
    expect(k.kanit.sezonlar[0]).toMatchObject({ katilimci: 8, kapsama: 0.8, kanit: 'takim-listesi' });
  });

  it('(b2) takım listesi düşük kapsama gösteriyorsa (T) kararı verir → kapsama-dusuk', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN)] });
      for (const t of aralik(1, 10)) d.oyuncuKaydi(satir(206, 'Sentulusal Kupa', 2025, t), TAM); // (O) tek başına %100 derdi
      d.takimListesi(liste(206, 2025, 1, 2, 3));
    });
    expect(bul(m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc }), '0|TUR')).toMatchObject({ durum: 'belirsiz', neden: 'kapsama-dusuk' });
  });

  it('(c) iki uzun kupa da kapsamayı geçerse → birden-cok-aday (değişmez)', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN), meta(207, 'Sentikinci Kupa', 'Cup', 'Turkey', UZUN)] });
      d.takimListesi(liste(206, 2025, ...aralik(1, 9)));
      d.takimListesi(liste(207, 2025, ...aralik(1, 8)));
    });
    expect(bul(m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc }), '0|TUR')).toMatchObject({ durum: 'belirsiz', neden: 'birden-cok-aday', apiId: null });
  });

  it('(d) gençlik kupası (farklı takım kimlikleri) aday olmaz; gerçek kupa seçilir', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN), meta(208, 'Sentgenclik Kupa', 'Cup', 'Turkey', UZUN)] });
      d.takimListesi(liste(206, 2025, ...aralik(1, 8)));
      d.takimListesi(liste(208, 2025, ...aralik(501, 520))); // doğrulanmış kulüplerin yaş grubu takımları: başka kimlikler
      for (const t of aralik(501, 520)) d.oyuncuKaydi(satir(208, 'Sentgenclik Kupa', 2025, t), TAM);
    });
    expect(bul(m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc }), '0|TUR')).toMatchObject({ durum: 'dogrulandi', apiId: 206 });
  });

  it('(e) hiç kanıt yok → kapsama-verisi-yok + somut teams?league=&season= sorguları (ucAyir çözer); adayın en yeni sezonu', async () => {
    const { m, sonuc } = await disk((d) => {
      const iki = [...UZUN, { year: 2024, start: '2024-08-20', end: '2025-05-25' }];
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', iki), meta(207, 'Sentikinci Kupa', 'Cup', 'Turkey', UZUN)] });
      ligSatirlari(d);
      for (const t of aralik(1, 6)) d.oyuncuKaydi(satir(206, 'Sentulusal Kupa', 2024, t), LIG); // lig bazlı etiketli; tam kapsamlı satır hiç yok
      for (const t of aralik(1, 6)) d.oyuncuKaydi(satir(206, 'Sentulusal Kupa', 2025, t), LIG);
      for (const t of aralik(1, 6)) d.oyuncuKaydi(satir(207, 'Sentikinci Kupa', 2025, t), LIG);
    });
    const k = bul(m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc }), '0|TUR');
    expect(k).toMatchObject({ durum: 'belirsiz', neden: 'kapsama-verisi-yok', apiId: null });
    const t = m.kupaTaniSatiri({ r: k, disk: sonuc, yazildi: false, kaynak: '', ulkeListesiVar: new Set(['TUR']) });
    expect(t.uc.split(' | ')).toEqual(['teams?league=206&season=2025', 'teams?league=207&season=2025']);
    expect(t.sorguAlt).toBe(2);
    expect(t.sorguUst).toBe(2);
    // tani-org.mjs `ucAyir` dışa açık değil; çözdüğü biçim aynen doğrulanır: `<uç>?<parametre>` ve yer tutucu (`<`) yok → somut.
    for (const parca of t.uc.split(' | ')) {
      const mm = /^([a-z]+(?:\/[a-z]+)?)\?(.+)$/.exec(parca.replace(/\s*\(.*$/s, '').trim());
      expect(mm?.[1]).toBe('teams');
      expect(mm?.[2]).toMatch(/^league=\d+&season=\d{4}$/);
    }
  });

  it('(f) ülkede hiç kısa yarışma yok → süper kupa kisa-yarisma-yok, sorgu yok; kısa yarışma varsa eski neden kalır', async () => {
    const yok = await disk((d) => {
      d.ligKaydi({ response: [meta(1001, 'Sentlig Bir', 'League', 'Turkey', UZUN), meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN)] });
      d.takimListesi(liste(206, 2025, ...aralik(1, 8)));
    });
    const r = yok.m.kupaKimligiKur({ ulkeler: [ulke], disk: yok.sonuc });
    expect(bul(r, '0|TUR')).toMatchObject({ durum: 'dogrulandi', apiId: 206 });
    const s = bul(r, '1|TUR');
    expect(s).toMatchObject({ durum: 'belirsiz', neden: 'kisa-yarisma-yok' });
    expect(yok.m.KUPA_NEDENLERI).toContain('kisa-yarisma-yok');
    const t = yok.m.kupaTaniSatiri({ r: s, disk: yok.sonuc, yazildi: false, kaynak: '', ulkeListesiVar: new Set(['TUR']) });
    expect(t).toMatchObject({ uc: '(sorgu yok)', sorguAlt: 0, sorguUst: 0 });
    expect(t.gereken).toBe("API'de bu ülkede süper kupa yok; eksik sayılmaz");
    // Kısa yarışma listede var ama kimse katılmamış → eski neden.
    const var_ = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN), meta(551, 'Sentsuper Kupa', 'Cup', 'Turkey', KISA)] });
      d.takimListesi(liste(206, 2025, ...aralik(1, 8)));
    });
    expect(bul(var_.m.kupaKimligiKur({ ulkeler: [ulke], disk: var_.sonuc }), '1|TUR').neden).toBe('aday-yok');
    // Ülke listesi diskte hiç yoksa yokluk kanıtlanamaz.
    const bos = await disk(() => undefined);
    expect(bul(bos.m.kupaKimligiKur({ ulkeler: [ulke], disk: bos.sonuc }), '1|TUR').neden).toBe('katilim-kaniti-yok');
  });

  it('(f2) ara süreli (karışık) bir kupa varsa süper kupanın yokluğu kanıtlanmaz', async () => {
    const ARA = [{ year: 2024, start: '2024-08-03', end: '2024-08-03' }, { year: 2025, start: '2025-08-01', end: '2025-10-30' }];
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN), meta(552, 'Sentkarisik Kupa', 'Cup', 'Turkey', ARA)] });
      d.takimListesi(liste(206, 2025, ...aralik(1, 8)));
    });
    expect(bul(m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc }), '1|TUR').neden).not.toBe('kisa-yarisma-yok');
  });

  it('(f3) uzun adaya özgü red (kapsama) süper kupaya, kısa adaya özgü red (katılımcı) ulusal kupaya yazılmaz', async () => {
    const { m, sonuc } = await disk((d) => {
      d.ligKaydi({ response: [meta(206, 'Sentulusal Kupa', 'Cup', 'Turkey', UZUN), meta(551, 'Sentsuper Kupa', 'Cup', 'Turkey', KISA)] });
      for (const t of aralik(1, 8)) d.oyuncuKaydi(satir(1001, 'Sentlig Bir', 2025, t, 30), TAM);
      for (const t of [1, 2]) d.oyuncuKaydi(satir(206, 'Sentulusal Kupa', 2025, t), TAM);
      for (const t of aralik(1, 6)) d.oyuncuKaydi(satir(551, 'Sentsuper Kupa', 2025, t, 1), TAM);
    });
    const r = m.kupaKimligiKur({ ulkeler: [ulke], disk: sonuc });
    expect(bul(r, '0|TUR')).toMatchObject({ durum: 'belirsiz', neden: 'kapsama-dusuk' });
    expect(bul(r, '1|TUR')).toMatchObject({ durum: 'belirsiz', neden: 'katilimci-celiski' });
  });

  it('(g) eşik değişmedi', async () => {
    const m = await yukle('isim-kimlik');
    expect(m.KIMLIK_ESIKLERI.kupaKapsama).toBe(0.6);
    expect(m.KIMLIK_ESIKLERI.kupaEnAz).toBe(2);
  });

  it('diskToplayici: tamKapsam yalnız ayrı kümeyi besler; eski takimSezon aynen kalır', async () => {
    const { sonuc } = await disk((d) => {
      d.oyuncuKaydi(satir(1001, 'x', 2025, 1));
      d.oyuncuKaydi(satir(1001, 'x', 2025, 2), { tamKapsam: true });
    });
    expect([...sonuc.takimSezon.get(2025)]).toEqual([1, 2]);
    expect([...sonuc.takimSezonTam.get(2025)]).toEqual([2]);
  });
});
