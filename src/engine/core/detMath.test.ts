import { describe, expect, it } from 'vitest';
import { clamp, exp, lerp, ln, pow, powInt, roundTo, sigmoid } from './detMath';

/* eslint-disable no-restricted-properties -- testte yerleşik Math ile karşılaştırma yapılır */

describe('detMath', () => {
  it('clamp ve lerp', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
    expect(clamp(2, 0, 3)).toBe(2);
    expect(lerp(10, 20, 0.25)).toBe(12.5);
  });

  it('powInt tam sayı üsleri kesin hesaplar', () => {
    expect(powInt(2, 0)).toBe(1);
    expect(powInt(2, 10)).toBe(1024);
    expect(powInt(3, 13)).toBe(1594323);
    expect(powInt(2, 52)).toBe(4503599627370496);
    expect(() => powInt(2, -1)).toThrow(RangeError);
    expect(() => powInt(2, 1.5)).toThrow(RangeError);
  });

  it('sigmoid monoton, simetrik ve (0,1) içinde', () => {
    expect(sigmoid(0)).toBe(0.5);
    let prev = 0;
    for (let x = -50; x <= 50; x += 0.25) {
      const y = sigmoid(x);
      expect(y).toBeGreaterThan(prev);
      expect(y).toBeLessThan(1);
      expect(y + sigmoid(-x)).toBeCloseTo(1, 12);
      prev = y;
    }
  });

  it('exp yerleşik fonksiyonla 1e-13 bağıl hata içinde örtüşür', () => {
    for (let x = -40; x <= 40; x += 0.137) {
      expect(Math.abs(exp(x) / Math.exp(x) - 1)).toBeLessThan(1e-13);
    }
    expect(exp(0)).toBe(1);
    expect(exp(1000)).toBe(Infinity);
    expect(exp(-1000)).toBe(0);
    expect(exp(NaN)).toBeNaN();
  });

  it('ln yerleşik fonksiyonla örtüşür', () => {
    for (let x = 1e-9; x < 1e9; x *= 1.37) {
      expect(Math.abs(ln(x) - Math.log(x))).toBeLessThan(1e-13);
    }
    expect(ln(1)).toBe(0);
    expect(ln(0)).toBe(-Infinity);
    expect(ln(-1)).toBeNaN();
  });

  it('pow kesirli üsleri hesaplar', () => {
    expect(pow(2, 3)).toBe(8);
    expect(pow(2, 0.5)).toBeCloseTo(Math.SQRT2, 12);
    expect(pow(1.07, 12.5)).toBeCloseTo(Math.pow(1.07, 12.5), 12);
  });

  it('dondurulmuş altın değerler (platformlar arası bit bit aynı olmalı)', () => {
    expect(exp(1)).toBe(2.7182818284590455);
    expect(ln(10)).toBe(2.3025850929940455);
    expect(exp(-3.3)).toBe(0.03688316740124001);
    expect(pow(1.07, 12.5)).toBe(2.329685094626073);
  });

  it('roundTo', () => {
    expect(roundTo(3.14159, 2)).toBe(3.14);
    expect(roundTo(2.5, 0)).toBe(3);
  });
});
