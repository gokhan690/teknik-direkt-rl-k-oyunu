/**
 * V8.3 şehir karşılaştırmasında HTML varlığı: API şehir alanı "Be&apos;er Sheva" gibi gelebilir; iki taraf da `adTemizle` ile temizlenir. Sentetik/coğrafya adları;
 * kulüp ve kişi adı yoktur. Tek engeli varlık yüzünden `sehir-celiski` olan kulüp artık `kadro-kanitli` ile kabul edilir (eşikler değişmeden).
 */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('şehir eşdeğerliği: HTML varlığı', () => {
  it('"Be&apos;er Sheva" ↔ tablodaki eşdeğer yazımlar eşdeğerdir ve çelişki sayılmaz', async () => {
    const S = await yukle('sehir-esdeger');
    for (const paket of ['Beerşeba', 'Beersheba', "Be'er Sheva", 'Beer Sheva', 'Beersheva']) {
      const k = S.sehirKarar(paket, 'Be&apos;er Sheva', 'ISR');
      expect(['ayni', 'esdeger'], paket).toContain(k.karar);
      expect(S.sehirCelisiyorMu(k), paket).toBe(false);
    }
    // varlık YOKKEN de aynı karar (tutarlılık): temizlenmiş ve ham yazım eşit sonuç verir
    expect(S.sehirKarar('Beerşeba', "Be'er Sheva", 'ISR').karar).toBe(S.sehirKarar('Beerşeba', 'Be&apos;er Sheva', 'ISR').karar);
  });

  it('gerçekten farklı şehir varlık çözülse de "farkli" ve çelişkidir', async () => {
    const S = await yukle('sehir-esdeger');
    const k = S.sehirKarar('Beerşeba', 'Zorvan&apos;ta Kale', 'ISR');
    expect(k.karar).toBe('farkli');
    expect(S.sehirCelisiyorMu(k)).toBe(true);
  });

  it('ilçe adlarında varlık: ham benzerlik doğru hesaplanır ("d&apos;Ascq" ≡ "d\'Ascq")', async () => {
    const S = await yukle('sehir-esdeger');
    const k = S.sehirKarar("Villeneuve d'Ascq", 'Villeneuve d&apos;Ascq', 'FRA');
    expect(k).toMatchObject({ karar: 'ayni', ham: 1 });
    expect(S.sehirKarar('Villeneuve d&#39;Ascq', "Villeneuve d'Ascq", 'FRA').ham).toBe(1); // sayısal varlık
    expect(S.sehirKarar("Villeneuve d'Ascq", 'Villeneuve d&amp;apos;Ascq', 'FRA').ham).toBe(1); // çift kodlama
    expect(S.sehirKarar('Saint-Ouen-l&apos;Aumône', "Saint-Ouen-l'Aumône", 'FRA').karar).toBe('ayni');
  });

  it('sehirAdaylari ve sehirTemizle: varlık çözülür; metin değilse/çözülemezse ham değer kullanılır', async () => {
    const S = await yukle('sehir-esdeger');
    expect(S.sehirTemizle('Be&apos;er Sheva')).toBe("Be'er Sheva");
    expect(S.sehirTemizle(null)).toBeNull();
    expect(S.sehirTemizle('')).toBe(''); // adTemizle boş için null döner → ham değer
    expect(S.sehirAdaylari('Be&apos;er Sheva')).toEqual(S.sehirAdaylari("Be'er Sheva"));
    expect(S.sehirKarar('Beerşeba', null, 'ISR').karar).toBe('bilinmiyor');
    expect(S.sehirKarar('', 'Be&apos;er Sheva', 'ISR').karar).toBe('bilinmiyor');
  });

  it('kulüp kabulü: tek engeli (yalnız varlıktan) sehir-celiski olan, kadro örtüşmesi eşiği geçen kulüp kadro-kanitli kabul edilir', async () => {
    const K = await yukle('isim-kulup');
    const kayit = { kaynak: 'ligler.json', onaylar: [], apiTakimId: 7, ligId: null, kanit: { ad: 0.88, sehir: 0.3, ulke: 1, kurulus: null, kadro: null, gecmisLig: null } };
    const kadro = { eslesen: 23, oran: 0.82, paketOyuncu: 28, apiOyuncu: 30, dogumKanitliEslesen: 23 };
    const girdi = (apiSehir: string): any => ({ kayit, kod: 'ISR', kademe: 1, paketAd: 'Klub Sentetik', ligKayit: null, takim: { ad: 'Api Sentetik' }, ligTakimlari: null, takimAdi: () => null, benzerlik: () => 0.88, kadro, ulkeUyumu: true, sehirBilgi: { paket: 'Beerşeba', api: apiSehir } });
    const o = K.kulupKabulOlcutu(girdi('Be&apos;er Sheva'));
    expect(o.ret).not.toContain('sehir-celiski');
    expect(o).toMatchObject({ kabul: true, sinif: 'kadro-kanitli' });
    expect(o.sehir.karar === 'esdeger' || o.sehir.karar === 'ayni').toBe(true);
    // kontrol: gerçekten farklı şehir hâlâ kesin ret (çelişki), kadro yolu kapalı
    const r = K.kulupKabulOlcutu(girdi('Zorvan&apos;ta Kale'));
    expect(r.kabul).toBe(false);
    expect(r.ret).toContain('sehir-celiski');
  });

  it('kadro eşiği gevşetilmedi: eşleşen 7 (< 8) ile varlık kulübü kabul ETMEZ', async () => {
    const K = await yukle('isim-kulup');
    const kayit = { kaynak: 'ligler.json', onaylar: [], apiTakimId: 7, ligId: null, kanit: { ad: 0.88, sehir: 0.3, ulke: 1, kurulus: null, kadro: null, gecmisLig: null } };
    const o = K.kulupKabulOlcutu({ kayit, kod: 'ISR', kademe: 1, paketAd: 'Klub Sentetik', ligKayit: null, takim: { ad: 'Api Sentetik' }, ligTakimlari: null, takimAdi: () => null, benzerlik: () => 0.88, kadro: { eslesen: 7, oran: 0.5, paketOyuncu: 14, apiOyuncu: 30, dogumKanitliEslesen: 7 }, ulkeUyumu: true, sehirBilgi: { paket: 'Beerşeba', api: 'Be&apos;er Sheva' } });
    expect(o.kabul).toBe(false);
    expect(o.ret).not.toContain('sehir-celiski');
  });
});
