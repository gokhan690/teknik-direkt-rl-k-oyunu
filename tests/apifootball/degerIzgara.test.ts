/**
 * Değer/maaş ızgarası: değer monoton ve sürekli; maaşta motorun kadro-sırası basamakları bilinen davranıştır ve raporda "tarife basamağı" diye işaretlenir.
 * Gerçek dökümde (API_PAKET_DOK=…/oyun-paketi.json) CA başına en büyük göreli maaş sıçraması ölçülüp yazdırılır; döküm yoksa yalnız sentetik sınanır.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

 
const dokum = (gridW: number[], gridV: number[]) => ({ esit: { gridDelta: [-2, 2] }, nations: [{ leagues: [{ clubs: [{ players: [{ key: 'x', game: { gridW, gridV, wage: 1, wageKaynak: 'tahmin' } }] }] }] }] });

describe('ızgara sıçramaları', () => {
  it('en büyük göreli sıçrama ve monotonluk ihlalleri doğru sayılır', async () => {
    const D = await yukle('deger-tahmin');
    const r = D.izgaraSicramalari(dokum([40000, 42500, 59000, 59000, 64000], [100, 110, 120, 130, 140]));
    expect(r.enBuyuk.oran).toBeCloseTo((59000 - 42500) / 42500, 3);
    expect(r.enBuyuk.fark).toBe(-1);
    expect(r.esikAsan).toBe(1);
    expect(r.monoton).toEqual({ deger: 0, maas: 0 });
    expect(D.izgaraSicramalari(dokum([40000, 39000, 41000, 41000, 42000], [100, 90, 120, 130, 140])).monoton).toEqual({ deger: 1, maas: 1 });
  });

  it('küçük CA farkında büyük maaş sıçraması "tarife basamağı" olarak işaretlenir; kaynaklı maaş değişmez ve basamak sayılmaz', async () => {
    const D = await yukle('deger-tahmin');
    const esit = { gridDelta: [-2, 2] };
    const g = (kaynak: string) => ({ gridV: [1, 2, 3, 4, 5], gridW: [42500, 42500, 59000, 59000, 70000], wage: 59000, wageKaynak: kaynak });
    const t = D.degerMaasTahmini(g('tahmin'), 119, esit, 121);
    expect(t.maas.tahminOnce).toBe(59000);
    expect(t.maas.tahminSonra).toBe(42500);
    expect(t.maas.tarifeBasamagi).toBe(true);
    const k = D.degerMaasTahmini(g('kaynakli'), 119, esit, 121);
    expect(k.maas.sonra).toBe(59000);
    expect(k.maas.tarifeBasamagi).toBe(false);
  });

  it('gerçek dökümde değer ızgarası monotondur ve CA başına sıçrama %15\'i aşmaz (döküm varsa)', async () => {
    const yolu = process.env.API_PAKET_DOK ?? '';
    if (!yolu || !existsSync(yolu)) return;
    const D = await yukle('deger-tahmin');
    const dok = JSON.parse(readFileSync(yolu, 'utf8'));
    const v = D.izgaraSicramalari(dok, { alan: 'gridV' });
    expect(v.monoton.deger).toBe(0);
    expect(v.enBuyuk.oran).toBeLessThanOrEqual(0.15);
  });
});
