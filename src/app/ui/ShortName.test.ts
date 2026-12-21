import { describe, expect, it } from 'vitest';
import { shortName } from './ShortName';

describe('kısa oyuncu adı', () => {
  it('ad + soyadda baş harf ve nokta', () => {
    expect(shortName('Örnekad', 'Örneksoyad')).toBe('Ö. Örneksoyad');
  });

  it('tek sözcüklü adda (first boş) başta nokta ya da boşluk yok', () => {
    expect(shortName('', 'Tekad')).toBe('Tekad');
  });
});
