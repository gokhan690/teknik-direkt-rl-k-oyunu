/**
 * API-Football aracı için yerleşik paketi Git dışı bir JSON'a döker (yalnız geliştirici aracı; oyunu değiştirmez).
 *
 *   API_PAKET_DOK=veri-ham/api-football/oyun-paketi.json npx vitest run tests/apifootball/paketDok.test.ts
 *
 * Çıktıda yalnızca paketteki (benzetilmiş) adlar ve oyun alanları vardır; API verisi yoktur. Ortam değişkeni verilmezse
 * hiçbir şey yazılmaz. Çıktı dosyası depoya eklenmez (`veri-ham/` .gitignore'dadır). Şema: `paketDokUret.ts`.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dokUret } from './paketDokUret';

const hedef = process.env.API_PAKET_DOK;

describe('paket dökümü (yalnız API_PAKET_DOK verilirse yazar)', () => {
  it('paket okunur ve (istenirse) JSON olarak yazılır', () => {
    const { out } = dokUret();
    expect(out.total as number).toBeGreaterThan(0);
    // Oyun durumuyla eşleşme kalıcı kimlikle (`data.key`) yapılır (ad eşleşmesine bağlı değil). Oyun başlangıç kadrosu paketin
    // bütün oyuncularını almaz (başlangıçtan sonra gelen ve eski kulübü pakette yazılı olmayanlar yok): bunların `game` alanı null kalır.
    expect(out.gameMatched as number).toBeGreaterThan((out.total as number) * 0.8);
    expect(out.gameMatched as number).toBeLessThanOrEqual(out.total as number);
    // V4.1: `game: null` her oyuncunun nedeni yazılıdır; oyunu olanda neden yoktur; her oyuncunun başlangıç (1 Temmuz) durumu vardır.
    // Kadro planına sığmayan gerçek oyuncu düşmez (yedek / U19): geriye yalnız başlangıçtan sonra gelenler kalır.
    const durumlar = new Set(['kadro', 'rezerv', 'u19', 'eski-kulupte', 'serbest', 'sonradan-katilir', 'kiralikta', 'kiraliktan-dondu', 'ayrildi', 'bilinmiyor']);
    let oyunsuz = 0;
    for (const n of out.nations as { leagues: { clubs: { players: { game: unknown; gameNeden: { kod: string } | null; baslangic: { durum: string } | null }[] }[] }[] }[]) {
      for (const l of n.leagues) for (const c of l.clubs) for (const p of c.players) {
        expect(p.baslangic !== null && durumlar.has(p.baslangic.durum)).toBe(true);
        if (p.game === null) {
          oyunsuz += 1;
          expect(p.gameNeden?.kod).toBe('sonradan-geldi');
          expect(p.baslangic!.durum).toBe('sonradan-katilir');
        } else expect(p.gameNeden).toBeNull();
      }
    }
    expect(oyunsuz).toBe((out.total as number) - (out.gameMatched as number));
    if (hedef === undefined) return;
    mkdirSync(dirname(hedef), { recursive: true });
    writeFileSync(hedef, JSON.stringify(out));
  }, 300_000);
});
