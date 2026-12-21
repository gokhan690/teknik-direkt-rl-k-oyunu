/**
 * Pilot: eski ve yeni (aday katmanıyla) CA/özelliklerin oyunun KENDİ değer ve maaş fonksiyonlarındaki karşılığı.
 * Motor kodu değiştirilmez; oyuncu kopyası üzerinde yalnız okuma yapılır. Sonuçlar "tahmin" etiketlidir.
 *
 *   API_PILOT_KATMAN=veri-ham/api-football/aday-katman.json npx vitest run tests/apifootball/pilot-deger.test.ts
 *   (çıktı: aynı klasörde pilot-deger.json, ya da API_PILOT_DEGER yolu; Git dışıdır)
 *
 * Katman ya da paket dökümü yoksa test "veri yok" notuyla GEÇER (atlanmaz); gerçek veriyle ancak katman varsa çalışmış olur.
 * Sözleşme ve doğrulanmış maaş değiştirilmez: yalnızca "bugünkü düzeyin istediği ücret" tahmini hesaplanır.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { ATTR_KEYS } from '../../src/engine/model/attrs';
import { createGame } from '../../src/engine/sim/newGame';
import { valueOf } from '../../src/engine/player/value';
import { wageDemandFor } from '../../src/engine/transfer/contract';

const katmanYolu = process.env.API_PILOT_KATMAN;

interface Aday { deger: number; onceki: number; uygulanir: boolean; olcek?: string }
interface KatmanOyuncu { oyunKimlik: string; durum: string; adaylar: Record<string, Aday>; ca: { aday: number; onceki: number; uygulanir: boolean } | null }

describe('pilot değer/maaş tahmini (yalnız API_PILOT_KATMAN verilirse çalışır)', () => {
  it('eski/yeni değer ve maaş istemi hesaplanır; sözleşme değişmez', () => {
    if (katmanYolu === undefined || !existsSync(katmanYolu)) {
      // Veri yok: sentetik kısa kontrol (fonksiyonlar çağrılabiliyor) ve not.
      const idx = DEFAULT_PACK.nations.map((_, i) => i).filter((i) => DEFAULT_PACK.nations[i]!.leagues.length > 0);
      const g = createGame({ seed: 'api-dok', managerName: 'Arac', clubId: 0, nations: idx.slice(0, 1), light: true });
      const p = g.players.find((x) => x.clubId !== null && x.clubId !== undefined)!;
      const club = g.clubs[p.clubId as number]!;
      expect(valueOf(g, p)).toBeGreaterThan(0);
      expect(wageDemandFor(g, p, club, true, false)).toBeGreaterThan(0);
      console.log('pilot-deger: veri yok (API_PILOT_KATMAN verilmedi ya da dosya yok); yalnız işlev kontrolü yapıldı.');
      return;
    }
    const klasor = dirname(katmanYolu);
    const katman = JSON.parse(readFileSync(katmanYolu, 'utf8')) as { oyuncular: KatmanOyuncu[] };
    const dokYolu = join(klasor, 'oyun-paketi.json');
    if (!existsSync(dokYolu)) {
      console.log('pilot-deger: veri yok (oyun-paketi.json bulunamadı; önce npm run api:paket).');
      return;
    }
    const dok = JSON.parse(readFileSync(dokYolu, 'utf8')) as { nations: { leagues: { clubs: { players: { key: string; game: { id: number } | null }[] }[] }[] }[] };
    const oyunId = new Map<string, number>();
    for (const n of dok.nations) for (const l of n.leagues) for (const c of l.clubs) for (const o of c.players) if (o.game) oyunId.set(o.key, o.game.id);

    // paketDok.test.ts ile aynı dünya (aynı tohum ve seçenekler → aynı oyuncu kimlikleri).
    const idx = DEFAULT_PACK.nations.map((_, i) => i).filter((i) => DEFAULT_PACK.nations[i]!.leagues.length > 0);
    const g = createGame({ seed: 'api-dok', managerName: 'Arac', clubId: 0, nations: idx, light: true });
    const byId = new Map(g.players.map((p) => [p.id, p]));

    const satirlar: Record<string, unknown>[] = [];
    for (const o of katman.oyuncular) {
      if (o.durum !== 'tamam') continue;
      const id = oyunId.get(o.oyunKimlik);
      const p = id === undefined ? undefined : byId.get(id);
      if (!p || p.clubId === null || p.clubId === undefined) continue;
      const club = g.clubs[p.clubId as number];
      if (!club) continue;
      const attrs = [...p.attrs];
      const degisen: string[] = [];
      for (const [ad, a] of Object.entries(o.adaylar)) {
        const i = (ATTR_KEYS as readonly string[]).indexOf(ad);
        if (i < 0 || !a.uygulanir || a.olcek !== undefined) continue;
        if (attrs[i] !== a.deger) { attrs[i] = a.deger; degisen.push(ad); }
      }
      const ca = o.ca?.uygulanir ? o.ca.aday : p.ca;
      if (degisen.length === 0 && ca === p.ca) continue;
      const yeni = { ...p, attrs, ca } as typeof p;
      satirlar.push({
        oyunKimlik: o.oyunKimlik, caOnce: p.ca, caSonra: ca, degerOnce: valueOf(g, p), degerSonra: valueOf(g, yeni),
        maasIstemiOnce: wageDemandFor(g, p, club, true, false), maasIstemiSonra: wageDemandFor(g, yeni, club, true, false),
        degisenOzellikler: degisen, etiket: 'tahmin', sozlesmeDegisti: yeni.contract !== p.contract,
      });
    }
    const cikti = process.env.API_PILOT_DEGER ?? join(klasor, 'pilot-deger.json');
    mkdirSync(dirname(cikti), { recursive: true });
    writeFileSync(cikti, JSON.stringify({ surum: 1, etiket: 'tahmin', not: 'Oyunun kendi değer/maaş işlevleriyle; doğrulanmış maaş ve sözleşme değişmez.', oyuncular: satirlar }, null, 1));
    expect(satirlar.every((s) => s.sozlesmeDegisti === false)).toBe(true);
  }, 300_000);
});
