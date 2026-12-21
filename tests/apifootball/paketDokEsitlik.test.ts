/**
 * Döküm ↔ motor eşitliği: motorsuz hesap (`deger-tahmin.mjs`) motorun kendi sayılarıyla karşılaştırılır.
 *  - Yeni genel güç: dökümdeki ağırlık tablosuyla hesaplanan CA, motorun `computeCa` sonucuyla ve oyuncunun CA'sıyla birebir aynı mı (bütün oyuncular).
 *  - Değer ve maaş tahmini: rastgele (oyuncu, CA farkı) çiftlerinde ızgara okuması, CA'sı değiştirilmiş oyuncunun motor hesabıyla birebir aynı mı.
 * Ölçülen en büyük hata test çıktısına yazılır (BEKLENEN: 0; ızgara tam sayı farklarda motorun kendi sayısıdır).
 */
import { appendFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { computeCa } from '../../src/engine/player/rating';
import { valueOf, withHeldMarket } from '../../src/engine/player/value';
import { estimateCurrentWage } from '../../src/engine/transfer/wages';
import type { Player } from '../../src/engine/model/state';
import { dokUret, GRID_MAX, GRID_MIN } from './paketDokUret';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Ölçümler `API_OLCUM` yoluna eklenir (vitest konsol çıktısını yutabilir). */
const yaz = (m: string) => { console.log(m); if (process.env.API_OLCUM) appendFileSync(process.env.API_OLCUM, `${m}\n`); };
let tohum = 7;
const rnd = () => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return tohum / 2147483648; };

describe('döküm ↔ motor eşitliği', () => {
  it('CA türetmesi: dökümdeki tablo ve doğal-mevki kuralıyla bütün oyuncularda motorun computeCa sonucuyla birebir aynı', async () => {
    const D = await yukle('deger-tahmin');
    const { out, g } = dokUret();
    const esit = out.esit as any;
    let say = 0;
    let fark = 0;
    let motorFarki = 0;
    for (const p of g.players) {
      const mevcut = D.caHesapla(p.attrs, p.pos, esit);
      const motor = computeCa(p.attrs, p.pos);
      say += 1;
      if (mevcut !== motor) fark += 1;
      if (motor !== p.ca) motorFarki += 1;
    }
    expect(say).toBeGreaterThan(8000);
    expect(fark).toBe(0);
    // Oyuncunun kayıtlı CA'sı da (kariyer başında) özelliklerden hesaplananla aynı mı: tutarsızlık sayısı yazılır
    yaz(`CA eşitliği: ${say} oyuncu, ${fark} fark (dökümdeki formül ↔ computeCa); kayıtlı p.ca ↔ computeCa farkı: ${motorFarki}`);
  }, 300_000);

  it('değer ve maaş tahmini: ızgara okuması, CA farkı verilmiş oyuncunun motor hesabıyla birebir (bütün farklar -15..+15)', async () => {
    const D = await yukle('deger-tahmin');
    const { out, g, nations } = dokUret();
    const esit = out.esit as any;
    expect(esit.gridDelta).toEqual([GRID_MIN, GRID_MAX]);
    const byKey = new Map<string, Player>();
    for (const p of g.players) if (p.data?.key) byKey.set(p.data.key, p);
    const adaylar: { o: any; p: Player }[] = [];
    for (const n of nations) for (const l of n.leagues) for (const c of l.clubs) for (const o of c.players) {
      const p = byKey.get(o.key);
      if (p && o.game && (o.game as any).gridV) adaylar.push({ o, p });
    }
    expect(adaylar.length).toBeGreaterThan(7000);
    let enBuyukDeger = 0;
    let enBuyukMaas = 0;
    let karsilastirma = 0;
    withHeldMarket(g, () => {
      for (let i = 0; i < 400; i++) {
        const { o, p } = adaylar[Math.floor(rnd() * adaylar.length)]!;
        const game = o.game as any;
        const fark = GRID_MIN + Math.floor(rnd() * (GRID_MAX - GRID_MIN + 1));
        const yeniCA = Math.max(1, Math.min(200, p.ca + fark));
        const motorDeger = valueOf(g, { ...p, ca: yeniCA } as Player);
        const motorMaas = estimateCurrentWage(g, { ...p, ca: yeniCA } as Player) ?? 0;
        const t = D.degerMaasTahmini(game, yeniCA, esit);
        enBuyukDeger = Math.max(enBuyukDeger, Math.abs(t.deger.sonra - motorDeger));
        enBuyukMaas = Math.max(enBuyukMaas, Math.abs(t.maas.tahminSonra - motorMaas));
        expect(t.deger.sonra).toBe(motorDeger);
        expect(t.maas.tahminSonra).toBe(motorMaas);
        expect(t.deger.once).toBe(valueOf(g, p));
        karsilastirma += 1;
      }
    });
    expect(karsilastirma).toBe(400);
    expect(enBuyukDeger).toBe(0);
    expect(enBuyukMaas).toBe(0);
    yaz(`Değer/maaş eşitliği: 400 örnek (oyuncu × CA farkı), en büyük mutlak hata değer ${enBuyukDeger}, maaş ${enBuyukMaas} (ızgara tam sayı farklarda motorun kendi sayısı)`);
  }, 300_000);

  it('ızgara dışı fark kenara bağlanır ve bayrak verir; kaynaklı maaş değişmez; kulüpsüz oyuncu için tahmin yok', async () => {
    const D = await yukle('deger-tahmin');
    const esit = { gridDelta: [-15, 15] };
    const grid = Array.from({ length: 31 }, (_, i) => 1000 * (i + 1));
    const g = { ca: 100, gridV: grid, gridW: grid.map((x) => x / 10), wage: 777, wageKaynak: 'kaynakli' };
    const t = D.degerMaasTahmini(g, 130, esit);
    expect(t.deger.sonra).toBe(31000);
    expect(t.deger.aralikDisi).toBe(true);
    expect(t.maas.sonra).toBe(777);
    expect(t.maas.degisti).toBe(false);
    expect(t.maas.tahminSonra).toBe(3100);
    const t2 = D.degerMaasTahmini({ ...g, wageKaynak: 'tahmin' }, 105, esit);
    expect(t2.deger.once).toBe(16000);
    expect(t2.deger.sonra).toBe(21000);
    expect(t2.deger.aralikDisi).toBe(false);
    expect(t2.maas.degisti).toBe(true);
    expect(D.degerMaasTahmini({ ca: 100, gridV: null, gridW: null }, 105, esit)).toBeNull();
  });
});
