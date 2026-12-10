import { describe, expect, it } from 'vitest';
import { parseCities, parseList } from './packText';

describe('paket editörü metin alanları', () => {
  it('liste: virgül ve satırla ayrılır, boşlar ve yinelenenler atılır', () => {
    expect(parseList(' Akın, Yıldız\nAkın ,, Doruk \n')).toEqual(['Akın', 'Yıldız', 'Doruk']);
    expect(parseList('')).toEqual([]);
  });

  it('şehirler: "ad; nüfus" satırları; okunamayan nüfus 100 sayılır, aynı ad bir kez', () => {
    expect(parseCities('İzmir; 4400\nBolu\nRize; x\nİzmir; 10\n\n; 5')).toEqual([
      { name: 'İzmir', pop: 10 },
      { name: 'Bolu', pop: 100 },
      { name: 'Rize', pop: 100 },
    ]);
    expect(parseCities('Van; 1,5')).toEqual([{ name: 'Van', pop: 1.5 }]);
  });
});
