import { describe, expect, it } from 'vitest';
import { suffixFor, withSuffix, type TrCase } from './trSuffix';

const table: [string, Record<TrCase, string>][] = [
  ['Ali', { genitive: "Ali'nin", dative: "Ali'ye", accusative: "Ali'yi", locative: "Ali'de", ablative: "Ali'den" }],
  ['Ahmet', { genitive: "Ahmet'in", dative: "Ahmet'e", accusative: "Ahmet'i", locative: "Ahmet'te", ablative: "Ahmet'ten" }],
  ['Burak', { genitive: "Burak'ın", dative: "Burak'a", accusative: "Burak'ı", locative: "Burak'ta", ablative: "Burak'tan" }],
  ['Ayşe', { genitive: "Ayşe'nin", dative: "Ayşe'ye", accusative: "Ayşe'yi", locative: "Ayşe'de", ablative: "Ayşe'den" }],
  ['Onur', { genitive: "Onur'un", dative: "Onur'a", accusative: "Onur'u", locative: "Onur'da", ablative: "Onur'dan" }],
  ['Gül', { genitive: "Gül'ün", dative: "Gül'e", accusative: "Gül'ü", locative: "Gül'de", ablative: "Gül'den" }],
  ['Ömer', { genitive: "Ömer'in", dative: "Ömer'e", accusative: "Ömer'i", locative: "Ömer'de", ablative: "Ömer'den" }],
  ['Utku', { genitive: "Utku'nun", dative: "Utku'ya", accusative: "Utku'yu", locative: "Utku'da", ablative: "Utku'dan" }],
  ['Ülkü', { genitive: "Ülkü'nün", dative: "Ülkü'ye", accusative: "Ülkü'yü", locative: "Ülkü'de", ablative: "Ülkü'den" }],
  ['Işık', { genitive: "Işık'ın", dative: "Işık'a", accusative: "Işık'ı", locative: "Işık'ta", ablative: "Işık'tan" }],
  ['Yusuf', { genitive: "Yusuf'un", dative: "Yusuf'a", accusative: "Yusuf'u", locative: "Yusuf'ta", ablative: "Yusuf'tan" }],
  ['Barış', { genitive: "Barış'ın", dative: "Barış'a", accusative: "Barış'ı", locative: "Barış'ta", ablative: "Barış'tan" }],
  ['Fatma', { genitive: "Fatma'nın", dative: "Fatma'ya", accusative: "Fatma'yı", locative: "Fatma'da", ablative: "Fatma'dan" }],
  ['Mehmet Öz', { genitive: "Mehmet Öz'ün", dative: "Mehmet Öz'e", accusative: "Mehmet Öz'ü", locative: "Mehmet Öz'de", ablative: "Mehmet Öz'den" }],
];

describe('Türkçe hâl ekleri', () => {
  it.each(table)('%s', (name, expected) => {
    for (const c of Object.keys(expected) as TrCase[]) expect(withSuffix(name, c)).toBe(expected[c]);
  });

  it('büyük harfle yazılmış adlarda da uyum doğru (I/İ ayrımı)', () => {
    expect(withSuffix('IŞIK', 'dative')).toBe("IŞIK'a");
    expect(withSuffix('İPEK', 'dative')).toBe("İPEK'e");
    expect(withSuffix('ALİ', 'genitive')).toBe("ALİ'nin");
  });

  it('kısaltmalar harf okunuşuna göre ek alır', () => {
    expect(withSuffix('Yıldırım SK', 'dative')).toBe("Yıldırım SK'ya");
    expect(withSuffix('Yıldırım SK', 'genitive')).toBe("Yıldırım SK'nın");
    expect(withSuffix('Deniz FK', 'ablative')).toBe("Deniz FK'dan");
    expect(withSuffix('TFF', 'dative')).toBe("TFF'ye");
    expect(withSuffix('Anadolu GSB', 'locative')).toBe("Anadolu GSB'de");
  });

  it('şapkalı ünlüler ve sondaki noktalama', () => {
    expect(withSuffix('Hilâl', 'genitive')).toBe("Hilâl'in");
    expect(withSuffix('Kâmil', 'dative')).toBe("Kâmil'e");
    expect(suffixFor('Demir Spor.', 'locative')).toBe('da');
  });

  it('ünlü içermeyen girdide varsayılan ince ünlü kullanılır', () => {
    expect(suffixFor('Krk', 'dative')).toBe('e');
    expect(suffixFor('', 'genitive')).toBe('in');
  });
});
