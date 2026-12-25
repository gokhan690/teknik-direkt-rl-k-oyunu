/**
 * Ad tamamlama kuralları (`scripts/beta/ad-tamamla.mjs`): yalnız kaynakta bulunan ve oyundaki kayda benzeyen TEK aday yazılır.
 * Bütün adlar UYDURMADIR.
 */
import { describe, expect, it } from 'vitest';

interface Aday { kaynak: string; ad: string; dogum?: string; kulup?: boolean; tc?: boolean; not?: string; elle?: boolean; adSayisi?: number }
interface Kayit { ad: string; soyad: string; dogum: string | null; adaylar: Aday[] }
interface Ad { ad?: string; soyad: string }
interface Arac {
  adSec(k: Kayit): Ad | string;
  kisalt(mevcut: Ad, k: Kayit): Ad | null;
  dogrulanmisAd(k: Kayit, mevcut?: Ad): Ad | null;
  tamamla(isimler: { oyuncular: Record<string, Ad> }, adaylar: Record<string, Kayit>): { isimler: { oyuncular: Record<string, Ad> }; sayim: Record<string, number>; neden: Record<string, number> };
}
const M = (await import(/* @vite-ignore */ new URL('../../scripts/beta/ad-tamamla.mjs', import.meta.url).href)) as Arac;
const kayit = (ad: string, soyad: string, adaylar: Aday[], dogum: string | null = null): Kayit => ({ ad, soyad, dogum, adaylar });

describe('ad tamamlama', () => {
  it('kaynak sırası: madde başlığı, federasyon kaydı, veri kaydı', () => {
    const viki = { kaynak: 'vikipedi', ad: 'Deneme Örnekov' };
    const tff = { kaynak: 'tff', ad: 'DENEME ALİ ÖRNEKOĞLI', tc: true };
    expect(M.adSec(kayit('Deneme', 'Örnakov', [tff, viki]))).toEqual({ ad: 'Deneme', soyad: 'Örnekov' });
    expect(M.adSec(kayit('Deneme', 'Örnakoğlı', [tff]))).toEqual({ ad: 'Deneme', soyad: 'Örnekoğlı' });
    expect(M.adSec(kayit('Deneme', 'Örnakov', []))).toBe('kaynak-yok');
  });

  it('resmî yazım Türk vatandaşında Türkçe harfle küçülür; yabancı harfli adda "I" noktalı kalır; soyadı eki soyadında kalır', () => {
    expect(M.adSec(kayit('Işık', 'Kırmazı', [{ kaynak: 'tff', ad: 'IŞIK KIRMIZI', tc: true }]))).toEqual({ ad: 'Işık', soyad: 'Kırmızı' });
    expect(M.adSec(kayit('Işık', 'Zimanić', [{ kaynak: 'tff', ad: 'ISIK ZIMONIC', tc: true }]))).toEqual({ ad: 'Isik', soyad: 'Zimonic' });
    expect(M.adSec(kayit('Da', 'Teste', [{ kaynak: 'tff', ad: 'UYDURMA DA TESTA' }]))).toEqual({ soyad: 'Da Testa' });
  });

  it('yalnız baş harf ve soyad biliniyorsa "D. Soyad"; kaynağın aksansız yazdığı harf oyundaki kayıttan geri gelir, belirsizse dokunulmaz', () => {
    expect(M.adSec(kayit('Deneme', 'Tüzmam', [{ kaynak: 'api', ad: 'D. Tuzmem' }]))).toEqual({ ad: 'D.', soyad: 'Tüzmem' });
    expect(M.adSec(kayit('Deneme', 'Çazak', [{ kaynak: 'api', ad: 'D. Cizak' }]))).toEqual({ ad: 'D.', soyad: 'Cizak' });
    expect(M.adSec(kayit('Deneme', 'Tüzmam', [{ kaynak: 'api', ad: 'K. Tuzmem' }]))).toBe('benzemiyor');
  });

  it('kabul edilmemiş veri adayı yalnız aynı kulüpte, ad ve soyadı tutuyorsa ve tekse yazılır', () => {
    const aday = (ad: string, ek: Partial<Aday> = {}): Aday => ({ kaynak: 'api-aday', ad, kulup: true, ...ek });
    expect(M.adSec(kayit('Deneme', 'Ornak', [aday('Deneme Ali Ornek')]))).toEqual({ ad: 'Deneme', soyad: 'Ornek' });
    expect(M.adSec(kayit('Deneme', 'Ornak', [aday('Deneme Ornek', { kulup: false })]))).toBe('benzemiyor');
    expect(M.adSec(kayit('Deneme', 'Ornak', [aday('Deneme Ornek', { not: 'baska-oyuncuda' })]))).toBe('benzemiyor');
    expect(M.adSec(kayit('Deneme', 'Ornak', [aday('Deneme Ornek', { dogum: '1990-01-01' })], '2005'))).toBe('benzemiyor');
    expect(M.adSec(kayit('Deneme', 'Ornak', [aday('Deneme Ornek'), aday('Deneme Ornik')]))).toBe('celiski');
    expect(M.adSec(kayit('Deneme', 'Ornak', [aday('Baska Kisi')]))).toBe('benzemiyor');
  });

  it('uzun resmî ad başlıktaki yaygın ada iner; başlık farklı kişiyse ya da aksan kaybedecekse dokunulmaz', () => {
    const v = (ad: string) => kayit('Deneme', 'Örnak', [{ kaynak: 'vikipedi', ad }]);
    expect(M.kisalt({ ad: 'Deneme', soyad: 'Örnek Uzunsoyad' }, v('Deneme Örnek'))).toEqual({ ad: 'Deneme', soyad: 'Örnek' });
    expect(M.kisalt({ ad: 'Deneme', soyad: 'Ali-Can' }, v('Deneme Ali-can'))).toEqual({ ad: 'Deneme', soyad: 'Ali-can' });
    expect(M.kisalt({ ad: 'Deneme', soyad: 'Örnek' }, v('Deneme Ornek'))).toBeNull();
    expect(M.kisalt({ ad: 'Deneme', soyad: 'Örnek' }, v('Başka Örnek'))).toBeNull();
  });

  it('kimliği doğrulanmış yaygın ad var olan adın yerine geçer; benzemeyen ad yalnız elle denetlenmişse yazılır', () => {
    const v = (ad: string, ek: Partial<Aday> = {}) => kayit('Denemekan', 'Örnak', [{ kaynak: 'dogrulanmis', ad, ...ek }]);
    const eski = { ad: 'Denemekan Uzunad', soyad: 'Örnek' };
    expect(M.dogrulanmisAd(v('Deno Örnek'), eski)).toEqual({ ad: 'Deno', soyad: 'Örnek' });
    expect(M.dogrulanmisAd(v('Deno Ara Örnek'), eski)).toEqual({ ad: 'Deno Ara', soyad: 'Örnek' });
    expect(M.dogrulanmisAd(v('Deno van Örnek Ek'), eski)).toEqual({ ad: 'Deno', soyad: 'van Örnek Ek' });
    expect(M.dogrulanmisAd(v('Deno Örnek Ek', { adSayisi: 2 }), eski)).toEqual({ ad: 'Deno Örnek', soyad: 'Ek' });
    expect(M.dogrulanmisAd(v('Bambaşka Kişi'), eski)).toBeNull();
    expect(M.dogrulanmisAd(v('Bambaşka Kişi', { elle: true }), eski)).toEqual({ ad: 'Bambaşka', soyad: 'Kişi' });
    expect(M.dogrulanmisAd(v('Örnek <ref>', { elle: true }), eski)).toBeNull();
    const s = M.tamamla({ oyuncular: { h1: eski } }, { h1: v('Deno Örnek'), h2: v('Deno Örnek') });
    expect(s.isimler.oyuncular).toEqual({ h1: { ad: 'Deno', soyad: 'Örnek' }, h2: { ad: 'Deno', soyad: 'Örnek' } });
    expect(s.sayim).toMatchObject({ dogrulanan: 1, eklenen: 1 });
  });

  it('tamamla: var olan ad silinmez, anahtarlar sıralıdır, ikinci çalıştırma sonucu değiştirmez', () => {
    const adaylar = { h2: kayit('Deneme', 'Örnakov', [{ kaynak: 'vikipedi', ad: 'Deneme Örnekov' }]), h1: kayit('Kaynaksız', 'Kişi', []) };
    const ilk = M.tamamla({ oyuncular: { h9: { ad: 'Eldeki', soyad: 'Ad' } } }, adaylar);
    expect(Object.keys(ilk.isimler.oyuncular)).toEqual(['h2', 'h9']);
    expect(ilk.sayim.eklenen).toBe(1);
    expect(ilk.neden).toEqual({ 'kaynak-yok': 1 });
    expect(M.tamamla(ilk.isimler, adaylar).isimler).toEqual(ilk.isimler);
  });
});
