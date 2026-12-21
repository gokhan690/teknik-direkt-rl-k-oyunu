/**
 * `game: null` (oyun verisi olmayan) eşleşmiş oyuncunun nedeni: rapor satırında, HTML'de ve CSV'de görünür; eski döküm (neden alanı yok) uydurma
 * neden yazmaz. Adlar uydurmadır.
 */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('oyun verisi olmayan oyuncunun nedeni', () => {
  it('neden metni koda ve tarihli olguya göre; eski dökümde "bilinmiyor"', async () => {
    const V: any = await yukle('rapor-veri');
    expect(V.oyunNedenMetni({ game: { ca: 100 } })).toBeNull();
    const sonra = V.oyunNedenMetni({ game: null, gameNeden: { kod: 'sonradan-geldi', katilis: '2026-08-20', katilisKaynak: 'kaynak-1' }, baslangic: { durum: 'sonradan-katilir' } });
    expect(sonra).toContain('2026-08-20');
    expect(sonra).toContain('SONRA');
    const boy = V.oyunNedenMetni({ game: null, gameNeden: { kod: 'kadro-boyu-siniri', kadroOnce: 39, boy: 26, cekirdek: 30, cekirdekDolu: true, ovr: 80, ovrSira: 4, ayrilis: '2026-08-14', ayrilisKaynak: 'k2' } });
    expect(boy).toContain('2026-08-14');
    expect(boy).toContain('1 Temmuz');
    expect(V.oyunNedenMetni({ game: null })).toContain('eski sürüm');
  });

  it('HTML ve CSV "oyun-verisi-yok" satırının nedenini taşır', async () => {
    const V: any = await yukle('rapor-veri');
    const H: any = await yukle('rapor-html');
    const s = V.raporSatiri(
      { oyunKimlik: 'k1', ad: 'Ali Uydurma', kategori: 'oyun-verisi-yok', reyting: { durum: 'yetersiz-veri', adaylar: {}, degismeyen: {} }, kulup: 'Uydurmaspor', ulke: 'TUR', tier: 1, yas: 28 },
      { game: null, gameNeden: { kod: 'sonradan-geldi', katilis: '2026-07-09', katilisKaynak: 'k3' }, baslangic: { durum: 'sonradan-katilir' } },
    );
    expect(s.baslangicDurumu).toBe('sonradan-katilir');
    expect(s.oyunNedeni).toContain('2026-07-09');
    const ozet = V.raporOzeti([s]);
    const html: string = H.htmlUret({ baslik: 't', gruplar: [{ ad: 'g', satirlar: [s] }], ozet, eslesmeyen: { oyun: [], api: [] } });
    expect(html).toContain('tek tek neden');
    expect(html).toContain('sonradan-geldi');
    const csv: string = H.csvUret([s]);
    expect(csv.split('\n')[0]).toContain('oyunVerisiNedeni');
    expect(csv).toContain('2026-07-09');
  });
});
