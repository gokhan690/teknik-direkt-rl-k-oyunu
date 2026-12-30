import { describe, expect, it } from 'vitest';
import { NamePackError, cleanText, namePackForStorage, personFull, validateNamePack } from './namePack';

const HEAD = { surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: '2026-12-18' };
const P1 = 'h0123456789abcdef';
const P2 = 'hfedcba9876543210';
const K1 = 'k0123456789abcdef';

function reason(raw: unknown): string {
  try {
    validateNamePack(raw);
  } catch (e) {
    if (e instanceof NamePackError) return e.reason;
    throw e;
  }
  return 'ok';
}

describe('isim paketi doğrulama', () => {
  it('geçerli uydurma paketi kabul eder ve sayar', () => {
    const { pack, counts } = validateNamePack({
      ...HEAD,
      oyuncular: { [P1]: { ad: 'Örnekad', soyad: 'Örneksoyad' }, [P2]: { ad: 'Bir', soyad: 'İki' } },
      kulupler: { [K1]: { ad: 'Örnek Kulübü', kisa: 'Örnek', kod: 'orn', stadyum: 'Örnek Arena' } },
      hocalar: { [K1]: { ad: 'Örnekhoca', soyad: 'Soyad' } },
      ligler: { 'TUR|1': { ad: 'Örnek Lig', kisa: 'ÖL' }, 'LUX|0': { ad: 'Hafif Lig' } },
      kupalar: { '0|TUR': { ad: 'Ulusal' }, '2|-': { ad: 'Kıta' } },
    });
    expect(counts).toEqual({ players: 2, clubs: 1, coaches: 1, leagues: 2, cups: 2, stadiums: 1, skipped: 0 });
    expect(pack.kulupler[K1]!.kod).toBe('ORN');
    expect(pack.oyuncular[P1]).toEqual({ ad: 'Örnekad', soyad: 'Örneksoyad' });
  });

  it('başlığı doğrular: sürüm, tür, kimlik kipi, nesne', () => {
    expect(reason(null)).toBe('notObject');
    expect(reason([])).toBe('notObject');
    expect(reason({ ...HEAD, surum: 2, oyuncular: {} })).toBe('version');
    expect(reason({ ...HEAD, tur: 'kalibrasyon-katmani' })).toBe('type');
    expect(reason({ ...HEAD, kimlikKipi: 'duz' })).toBe('keyMode');
  });

  it('boş paketi ve bölüm tipi bozuk paketi reddeder', () => {
    expect(reason({ ...HEAD })).toBe('empty');
    expect(reason({ ...HEAD, oyuncular: {} })).toBe('empty');
    expect(reason({ ...HEAD, oyuncular: [1, 2] })).toBe('section');
    expect(reason({ ...HEAD, oyuncular: 'x' })).toBe('section');
  });

  it('geçersiz tek kaydı atlar ve sayar, dosyayı reddetmez', () => {
    const { pack, counts } = validateNamePack({
      ...HEAD,
      oyuncular: {
        [P1]: { ad: 'Geçerli', soyad: 'Kayıt' },
        'h123': { ad: 'Kısa', soyad: 'Anahtar' },
        'H0123456789abcdef': { ad: 'Büyük', soyad: 'Harf' },
        [P2]: { ad: '', soyad: 'Boş' },
        hAAAAAAAAAAAAAAAA: { ad: 'Büyük', soyad: 'Onaltılık' },
        h1111111111111111: 'metin',
        h2222222222222222: { ad: 'Uzun', soyad: 'x'.repeat(61) },
        h3333333333333333: { ad: 5, soyad: 'sayı' },
      },
      kulupler: { 'plain|name': { ad: 'Düz Anahtar' }, [K1]: { ad: 'Kodlu', kod: 'AB' } },
      ligler: { 'tur|1': { ad: 'Küçük' }, 'TUR|1000': { ad: 'Kademe' } },
      kupalar: { '10|TUR': { ad: 'Tür' }, '0|': { ad: 'Boş ülke' } },
    });
    expect(Object.keys(pack.oyuncular)).toEqual([P1]);
    expect(pack.kulupler[K1]).toBeUndefined();
    expect(counts.skipped).toBe(7 + 2 + 2 + 2);
  });

  it('tek sözcüklü ad: `ad` alanı yok ya da null ise kabul edilir (ad boş dizi); açık boş ad ya da metin olmayan ad hâlâ geçersiz', () => {
    const { pack, counts } = validateNamePack({
      ...HEAD,
      oyuncular: {
        [P1]: { soyad: 'Tekad' },
        [P2]: { ad: null, soyad: '  Ortakad ' },
        h3333333333333333: { ad: '', soyad: 'Boş' },
        h4444444444444444: { ad: 5, soyad: 'Sayı' },
        h5555555555555555: { soyad: '' },
        h6666666666666666: { ad: 'Yalnız' },
      },
      hocalar: { [K1]: { soyad: 'Hocaad' } },
    });
    expect(pack.oyuncular[P1]).toEqual({ ad: '', soyad: 'Tekad' });
    expect(pack.oyuncular[P2]).toEqual({ ad: '', soyad: 'Ortakad' });
    expect(Object.keys(pack.oyuncular)).toEqual([P1, P2]);
    expect(pack.hocalar[K1]).toEqual({ ad: '', soyad: 'Hocaad' });
    expect(counts.skipped).toBe(4);
  });

  it('saklama biçimi: doğrulanmış paket saklanıp yeniden doğrulanınca tek sözcüklü adlar KAYBOLMAZ (cihazdan yeniden okuma)', () => {
    const ilk = validateNamePack({ ...HEAD, oyuncular: { [P1]: { soyad: 'Tekad' }, [P2]: { ad: 'Iki', soyad: 'Parca' } }, hocalar: { [K1]: { soyad: 'Hocaad' } } });
    // Doğrudan yeniden doğrulama boş `ad`'ı geçersiz sayar (girdi kuralı); saklama biçimi bunu önler.
    const ikinci = validateNamePack(JSON.parse(JSON.stringify(namePackForStorage(ilk.pack))));
    expect(ikinci.pack).toEqual(ilk.pack);
    expect(ikinci.counts).toEqual(ilk.counts);
    expect(namePackForStorage(ilk.pack).oyuncular[P1]).toEqual({ soyad: 'Tekad' });
  });

  it('personFull: tek sözcüklü adda başta boşluk yok; iki parçalı adda ad + soyad', () => {
    expect(personFull({ ad: '', soyad: 'Tekad' })).toBe('Tekad');
    expect(personFull({ ad: 'Örnekad', soyad: 'Örneksoyad' })).toBe('Örnekad Örneksoyad');
  });

  it('metni temizler: denetim, yön ve sıfır genişlik karakterleri, boşluklar', () => {
    expect(cleanText('  Ali\u0000\u202E  Veli\u200B\n', 20)).toBe('Ali Veli');
    expect(cleanText('\u202E\u2066', 20)).toBeNull();
    expect(cleanText('x'.repeat(21), 20)).toBeNull();
    expect(cleanText(42, 20)).toBeNull();
  });

  it('çeviri söz dizimi taşıyan metni reddeder', () => {
    expect(cleanText('Ad {{x}}', 20)).toBeNull();
    expect(cleanText('$t(common.ok)', 20)).toBeNull();
    expect(cleanText('Kulüp (A)', 20)).toBe('Kulüp (A)');
  });

  it('biçim işaretini düz metin olarak saklar (HTML çözümlenmez, yalnız metin düğümü olarak çizilir)', () => {
    const { pack } = validateNamePack({ ...HEAD, oyuncular: { [P1]: { ad: '<b>Ad</b>', soyad: '<img src=x onerror=1>' } } });
    expect(pack.oyuncular[P1]).toEqual({ ad: '<b>Ad</b>', soyad: '<img src=x onerror=1>' });
  });

  it('kayıt sayısı sınırını uygular ve yetenek dışı alanı yok sayar', () => {
    const oyuncular: Record<string, unknown> = {};
    for (let i = 0; i < 5; i++) oyuncular[`h${String(i).padStart(16, '0')}`] = { ad: 'A', soyad: 'B' };
    const { pack } = validateNamePack({ ...HEAD, oyuncular, bilinmeyen: { x: 1 }, __proto__: { zararli: true } });
    expect(Object.keys(pack.oyuncular)).toHaveLength(5);
    expect((pack as unknown as Record<string, unknown>).bilinmeyen).toBeUndefined();
  });
});
