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

  // Uydurma adlar: aksanlı son harf silinmez, Türkçedeki ses karşılığıyla sayılır.
  it.each([
    ['Doré', "Doré'nin", "Doré'ye", "Doré'yi", "Doré'de", "Doré'den"],
    ['Banté', "Banté'nin", "Banté'ye", "Banté'yi", "Banté'de", "Banté'den"],
    ['Molè', "Molè'nin", "Molè'ye", "Molè'yi", "Molè'de", "Molè'den"],
    ['Tuzê', "Tuzê'nin", "Tuzê'ye", "Tuzê'yi", "Tuzê'de", "Tuzê'den"],
    ['Kerá', "Kerá'nın", "Kerá'ya", "Kerá'yı", "Kerá'da", "Kerá'dan"],
    ['Melà', "Melà'nın", "Melà'ya", "Melà'yı", "Melà'da", "Melà'dan"],
    ['Tenã', "Tenã'nın", "Tenã'ya", "Tenã'yı", "Tenã'da", "Tenã'dan"],
    ['Tordå', "Tordå'nın", "Tordå'ya", "Tordå'yı", "Tordå'da", "Tordå'dan"],
    ['Hovä', "Hovä'nin", "Hovä'ye", "Hovä'yi", "Hovä'de", "Hovä'den"],
    ['Varí', "Varí'nin", "Varí'ye", "Varí'yi", "Varí'de", "Varí'den"],
    ['Gelsó', "Gelsó'nun", "Gelsó'ya", "Gelsó'yu", "Gelsó'da", "Gelsó'dan"],
    ['Merlô', "Merlô'nun", "Merlô'ya", "Merlô'yu", "Merlô'da", "Merlô'dan"],
    ['Betancõ', "Betancõ'nun", "Betancõ'ya", "Betancõ'yu", "Betancõ'da", "Betancõ'dan"],
    ['Tefú', "Tefú'nun", "Tefú'ya", "Tefú'yu", "Tefú'da", "Tefú'dan"],
    ['Halvø', "Halvø'nün", "Halvø'ye", "Halvø'yü", "Halvø'de", "Halvø'den"],
    ['Radoš', "Radoš'un", "Radoš'a", "Radoš'u", "Radoš'ta", "Radoš'tan"],
    ['Belović', "Belović'in", "Belović'e", "Belović'i", "Belović'te", "Belović'ten"],
    ['Hromač', "Hromač'ın", "Hromač'a", "Hromač'ı", "Hromač'ta", "Hromač'tan"],
    ['Dubraž', "Dubraž'ın", "Dubraž'a", "Dubraž'ı", "Dubraž'da", "Dubraž'dan"],
    ['Zawał', "Zawał'ın", "Zawał'a", "Zawał'ı", "Zawał'da", "Zawał'dan"],
    ['Korbuń', "Korbuń'un", "Korbuń'a", "Korbuń'u", "Korbuń'da", "Korbuń'dan"],
    ['Peliñ', "Peliñ'in", "Peliñ'e", "Peliñ'i", "Peliñ'de", "Peliñ'den"],
    ['Großmaß', "Großmaß'ın", "Großmaß'a", "Großmaß'ı", "Großmaß'ta", "Großmaß'tan"],
    ['Tomař', "Tomař'ın", "Tomař'a", "Tomař'ı", "Tomař'da", "Tomař'dan"],
    ['Codruț', "Codruț'un", "Codruț'a", "Codruț'u", "Codruț'ta", "Codruț'tan"],
    // "x" ve "q" sert okunur.
    ['Norvax', "Norvax'ın", "Norvax'a", "Norvax'ı", "Norvax'ta", "Norvax'tan"],
    ['Belrix', "Belrix'in", "Belrix'e", "Belrix'i", "Belrix'te", "Belrix'ten"],
    ['Samruq', "Samruq'un", "Samruq'a", "Samruq'u", "Samruq'ta", "Samruq'tan"],
    // Aksan sondan bir önceki seste: uyumu o ünlü belirler.
    ['Belaún', "Belaún'un", "Belaún'a", "Belaún'u", "Belaún'da", "Belaún'dan"],
    ['Tamés', "Tamés'in", "Tamés'e", "Tamés'i", "Tamés'te", "Tamés'ten"],
    ['Skaldør', "Skaldør'ün", "Skaldør'e", "Skaldør'ü", "Skaldør'de", "Skaldør'den"],
    ['Fromægd', "Fromægd'in", "Fromægd'e", "Fromægd'i", "Fromægd'de", "Fromægd'den"],
    // Ünlüye komşu olmayan "y" ünlüdür; ünlünün yanındaki "y" ünsüz kalır.
    ['Novorský', "Novorský'nin", "Novorský'ye", "Novorský'yi", "Novorský'de", "Novorský'den"],
    ['Ferny', "Ferny'nin", "Ferny'ye", "Ferny'yi", "Ferny'de", "Ferny'den"],
    ['Belkoy', "Belkoy'un", "Belkoy'a", "Belkoy'u", "Belkoy'da", "Belkoy'dan"],
  ])('yabancı harf: %s', (name, genitive, dative, accusative, locative, ablative) => {
    expect((['genitive', 'dative', 'accusative', 'locative', 'ablative'] as const).map((c) => withSuffix(name, c))).toEqual([genitive, dative, accusative, locative, ablative]);
    // Ayrışık yazım (harf + birleşen aksan) aynı eki alır.
    expect(suffixFor(name.normalize('NFD'), 'genitive')).toBe(suffixFor(name, 'genitive'));
  });

  it('aksanlı büyük harf ve aksanlı kısaltma', () => {
    expect(withSuffix('DORÉ', 'genitive')).toBe("DORÉ'nin");
    expect(withSuffix('Radovan ŠK', 'dative')).toBe("Radovan ŠK'ya");
  });

  it('ünlü içermeyen girdide varsayılan ince ünlü kullanılır', () => {
    expect(suffixFor('Krk', 'dative')).toBe('e');
    expect(suffixFor('', 'genitive')).toBe('in');
  });
});
