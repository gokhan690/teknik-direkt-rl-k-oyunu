import { describe, expect, it } from 'vitest';
import { heapPeek, heapPop, heapPush } from './heap';
import { Rng } from './rng';

const byNumber = (a: number, b: number) => a - b;

describe('heap', () => {
  it('boş yığın', () => {
    const heap: number[] = [];
    expect(heapPeek(heap)).toBeUndefined();
    expect(heapPop(heap, byNumber)).toBeUndefined();
  });

  it('rastgele eklenenleri sıralı çıkarır', () => {
    const rng = Rng.fromSeed('heap');
    const heap: number[] = [];
    const values: number[] = [];
    for (let i = 0; i < 2000; i++) {
      const v = rng.int(0, 500);
      values.push(v);
      heapPush(heap, v, byNumber);
    }
    const out: number[] = [];
    for (let v = heapPop(heap, byNumber); v !== undefined; v = heapPop(heap, byNumber)) out.push(v);
    expect(out).toEqual(values.sort(byNumber));
    expect(heap).toHaveLength(0);
  });

  it('araya ekleme ve çıkarma karışınca da en küçük hep tepededir', () => {
    const rng = Rng.fromSeed('heap2');
    const heap: number[] = [];
    const mirror: number[] = [];
    for (let i = 0; i < 3000; i++) {
      if (mirror.length > 0 && rng.chance(0.4)) {
        mirror.sort(byNumber);
        expect(heapPop(heap, byNumber)).toBe(mirror.shift());
      } else {
        const v = rng.int(0, 10_000);
        mirror.push(v);
        heapPush(heap, v, byNumber);
      }
      if (mirror.length > 0) expect(heapPeek(heap)).toBe(Math.min(...mirror));
    }
  });

  it('eşit anahtarlarda tam sıra veren karşılaştırıcıyla ekleme sırası korunur', () => {
    interface Ev { day: number; seq: number }
    const cmp = (a: Ev, b: Ev) => a.day - b.day || a.seq - b.seq;
    const heap: Ev[] = [];
    let seq = 0;
    for (const day of [5, 3, 5, 3, 5, 1, 3]) heapPush(heap, { day, seq: seq++ }, cmp);
    const out: Ev[] = [];
    for (let e = heapPop(heap, cmp); e; e = heapPop(heap, cmp)) out.push(e);
    expect(out.map((e) => `${e.day}:${e.seq}`)).toEqual(['1:5', '3:1', '3:3', '3:6', '5:0', '5:2', '5:4']);
  });
});
