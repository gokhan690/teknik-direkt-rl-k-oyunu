/** Oyunla gelen gerçek kupa adları: e2e beklentileri gömülü dosyadan okunur, teste ad yazılmaz. */
import { readFileSync } from 'node:fs';

const isimler = JSON.parse(readFileSync(new URL('../../src/worker/veri/isimler.json', import.meta.url), 'utf8')) as { kupalar: Record<string, { ad: string }> };

/** Üç kıta kupasının oyunda görünen adı (üstten alta). */
export const KITA_KUPALARI = ['2|-', '3|-', '4|-'].map((k) => isimler.kupalar[k]!.ad);
