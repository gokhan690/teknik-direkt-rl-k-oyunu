import { describe, expect, it } from 'vitest';
import { sha256Hex } from '../core/sha256';
import { clubKey, playerKey } from './localCalibration';

// Beklenen değerler veri aracının `kimlikAnahtari` işlevi (Node `crypto`) ile üretilmiş sabitlerdir; motor `crypto`
// kullanmaz, `core/sha256.ts` saf tam sayı gerçeklemesidir. Kimlikler uydurmadır (gerçek oyuncu/kulüp değil).
describe('katman anahtarları (SHA-256, saf tam sayı)', () => {
  it('bilinen SHA-256 vektörleri', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    expect(sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq')).toBe('248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1');
    expect(sha256Hex('a'.repeat(1000))).toBe('41edece42d63e8d9bf515a9ba6932e1c20cbc9f5a5d134645adb5db1b9737ea3');
    expect(sha256Hex('x'.repeat(55))).toBe('d5e285683cd4efc02d021a5c62014694958901005d6f71e89e0989fac77e4072');
    expect(sha256Hex('x'.repeat(56))).toBe('04c26261370ee7541549d16dee320c723e3fd14671e66a099afe0a377c16888e');
    expect(sha256Hex('x'.repeat(64))).toBe('7ce100971f64e7001e8fe5a51973ecdfe1ced42befe7ee8d5fd6219506b5393c');
  });

  it('oyuncu anahtarı = kimlikAnahtari çıktısı (h + ilk 16 hane), Türkçe ve emoji dahil', () => {
    expect(playerKey('tr:ahmet-yilmaz:1999')).toBe('hfe6cd2983cc18f03');
    expect(playerKey('de:jose-mueller:2001~2')).toBe('hcc99ba65dfc7e470');
    expect(playerKey('')).toBe('he3b0c44298fc1c14');
    expect(playerKey('çğış-ÖÜ €😀 x')).toBe('h8e9a3b64d228c558');
  });

  it('kulüp anahtarı = k + SHA-256("ülke|ad") ilk 16 hane', () => {
    expect(clubKey('TUR', 'Altin Kartal')).toBe('k58392bc0be516369');
  });
});
