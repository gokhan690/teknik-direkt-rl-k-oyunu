import { describe, expect, it } from 'vitest';
import {
  base64ToBytes, bytesToBase64, canonicalParse, canonicalStringify, fnv1a32, hashHex, hashValue, plainStringify,
} from './hash';
import { Rng } from './rng';

describe('hash', () => {
  it('fnv1a32 bilinen test vektörleri', () => {
    expect(fnv1a32('')).toBe(0x811c9dc5);
    expect(fnv1a32('a')).toBe(0xe40c292c);
    expect(fnv1a32('foobar')).toBe(0xbf9cf968);
  });

  it('hashHex dondurulmuş değerler', () => {
    expect(hashHex('')).toBe('027ae52ecfc796215593990d4b41437c');
    expect(hashHex('abc')).toBe('4664cddf317f7918ec487c9f600d8b09');
    expect(hashHex('abd')).not.toBe(hashHex('abc'));
  });

  it('base64 gidiş-dönüş (her uzunluk kalanı için)', () => {
    expect(bytesToBase64(new Uint8Array([]))).toBe('');
    expect(bytesToBase64(new Uint8Array([102]))).toBe('Zg==');
    expect(bytesToBase64(new Uint8Array([102, 111]))).toBe('Zm8=');
    expect(bytesToBase64(new Uint8Array([102, 111, 111]))).toBe('Zm9v');
    const rng = Rng.fromSeed('b64');
    for (let len = 0; len < 70; len++) {
      const bytes = Uint8Array.from({ length: len }, () => rng.int(0, 255));
      expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
    }
    expect(() => base64ToBytes('abc')).toThrow(RangeError);
    expect(() => base64ToBytes('ab!d')).toThrow(RangeError);
  });

  it('kanonik metin anahtar sırasından bağımsızdır', () => {
    const a = { b: 1, a: [1, { y: 2, x: 1 }], c: 'ş' };
    const b = { c: 'ş', a: [1, { x: 1, y: 2 }], b: 1 };
    expect(canonicalStringify(a)).toBe('{"a":[1,{"x":1,"y":2}],"b":1,"c":"ş"}');
    expect(canonicalStringify(b)).toBe(canonicalStringify(a));
    expect(hashValue(a)).toBe(hashValue(b));
    expect(hashValue({ ...a, b: 2 })).not.toBe(hashValue(a));
  });

  it('undefined alanları atlar, -0 değerini 0 yazar', () => {
    expect(canonicalStringify({ a: undefined, b: -0, c: null })).toBe('{"b":0,"c":null}');
  });

  it('serileştirilemeyen değerleri yol bilgisiyle reddeder', () => {
    expect(() => canonicalStringify({ a: [1, NaN] })).toThrow(/\$\.a\[1\]/);
    expect(() => canonicalStringify({ a: Infinity })).toThrow(TypeError);
    expect(() => canonicalStringify([undefined])).toThrow(TypeError);
    expect(() => canonicalStringify({ m: new Map() })).toThrow(/\$\.m/);
    expect(() => canonicalStringify(() => 1)).toThrow(TypeError);
  });

  it('ikili diziler etiketli base64 olarak gidip gelir', () => {
    const value = { attrs: new Uint8Array([1, 2, 250]), name: 'x', list: [new Uint8Array([9])] };
    const text = canonicalStringify(value);
    expect(text).toBe('{"attrs":{"$u8":"AQL6"},"list":[{"$u8":"CQ=="}],"name":"x"}');
    expect(canonicalParse(text)).toEqual(value);
  });

  it('hızlı metin aynı değere açılır, aynı değerleri aynı hatayla reddeder', () => {
    const value = { b: [1, -0, 2.5, 'ş"', null, true], a: { z: undefined, y: [] as number[], x: {} } };
    expect(plainStringify(value)).toBe('{"b":[1,0,2.5,"ş\\"",null,true],"a":{"y":[],"x":{}}}');
    expect(canonicalParse(plainStringify(value))).toEqual(canonicalParse(canonicalStringify(value)));
    for (const bad of [{ a: [1, NaN] }, { a: Infinity }, [undefined], { m: new Map() }, () => 1]) {
      expect(() => plainStringify(bad)).toThrow(TypeError);
    }
    expect(() => plainStringify({ a: { b: [0, NaN] } })).toThrow(/\$\.a\.b\[1\]/);
    // İkili dizi yavaş yola düşer ve yine geri gelir.
    const binary = { attrs: new Uint8Array([1, 2, 250]) };
    expect(canonicalParse(plainStringify(binary))).toEqual(binary);
  });
});
