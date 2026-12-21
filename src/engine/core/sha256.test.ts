import { describe, expect, it } from 'vitest';
import { sha256Hex } from './sha256';

describe('sha256Hex', () => {
  it('bilinen değerleri üretir', () => {
    expect(sha256Hex('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('node:crypto ile üretilmiş özetlerle aynıdır (UTF-8, blok sınırları, uzun girdi)', () => {
    const samples: [string, string][] = [
    ['a'.repeat(55), '9f4390f8d30c2dd92ec9f095b65e2b9ae9b0a925a5258e241c9f1e910f734318'],
    ['a'.repeat(56), 'b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a'],
    ['a'.repeat(63), '7d3e74a05d7db15bce4ad9ec0658ea98e3f06eeecf16b4c6fff2da457ddc2f34'],
    ['a'.repeat(64), 'ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb'],
    ['a'.repeat(65), '635361c48bb9eab14198e76ea8ab7f1a41685d6ad62aa9146d301d4f17eb0ae0'],
    ['https://örnek.test/ğüşiöç/İ?x=1&y=€', '41b407f887481d249ad6f14cd966139b5c5f4a4aeaca0a8f685ce4fab612f2f7'],
    ['😀 emoji', 'c5db20e64d86b693d8e312b379cfdd211311f63f3743831e6f4139344b39d762'],
    ['x'.repeat(1000), '44f8354494a5ba03ba1792a8d3e9c534c47a9181980fde7a3f44b06ef2ae7c7f'],
    ];
    for (const [text, hex] of samples) expect(sha256Hex(text), text.slice(0, 20)).toBe(hex);
  });
});
