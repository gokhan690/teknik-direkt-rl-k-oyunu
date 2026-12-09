/**
 * Düz dizi üzerinde ikili min-yığın. Dizi oyun durumunun parçasıdır ve olduğu gibi kaydedilir;
 * bu yüzden sınıf değil, dizi alan fonksiyonlar kullanılır.
 * Karşılaştırıcı tam sıra vermelidir (eşitlik bırakmamalı), aksi halde çıkış sırası kararsız olur.
 */

export type Compare<T> = (a: T, b: T) => number;

export function heapPush<T>(heap: T[], item: T, compare: Compare<T>): void {
  heap.push(item);
  let i = heap.length - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    const p = heap[parent] as T;
    if (compare(item, p) >= 0) break;
    heap[i] = p;
    i = parent;
  }
  heap[i] = item;
}

export function heapPeek<T>(heap: readonly T[]): T | undefined {
  return heap[0];
}

export function heapPop<T>(heap: T[], compare: Compare<T>): T | undefined {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length === 0 || last === undefined) return top;
  const n = heap.length;
  let i = 0;
  for (;;) {
    const left = 2 * i + 1;
    if (left >= n) break;
    const right = left + 1;
    let child = left;
    if (right < n && compare(heap[right] as T, heap[left] as T) < 0) child = right;
    const c = heap[child] as T;
    if (compare(last, c) <= 0) break;
    heap[i] = c;
    i = child;
  }
  heap[i] = last;
  return top;
}
