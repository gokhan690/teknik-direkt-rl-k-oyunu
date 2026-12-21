/** `referansParcalari`: her parça sezonunu taşır; takım tempo vekili `takimId|sezon` anahtarıyla kurulur. Sentetik veri. */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';
import { kayit } from './reytingYardim';

/* eslint-disable @typescript-eslint/no-explicit-any */
describe('referans parçaları ve takım tempo anahtarı', () => {
  it('her parça sezon alanını taşır (yalnız tamamlanmış sezonlar; hazırlık hariç)', async () => {
    const R = await yukle('reyting');
    const C = await yukle('cikti');
    const kayitlar = [kayit(R, 2025, 2000, 0.3), kayit(R, 2024, 1800, 0.2), kayit(R, 2026, 900, 0.2), kayit(R, 2023, 900, 0.2, {}, 'A', 'Attacker', 'hazirlik')];
    const out = C.referansParcalari(kayitlar, 2026);
    expect(out.map((p: any) => p.sezon).sort()).toEqual([2024, 2025]);
    for (const p of out) expect(p).toMatchObject({ grup: 'F', sinif: 'A', takimId: 1 });
  });

  it('sezon taşıyan parçalar takım tempo haritasını `takim|sezon` anahtarıyla kurar; sezonsuz parça eski anahtarı kullanır', async () => {
    const R = await yukle('reyting');
    const C = await yukle('cikti');
    const T = await yukle('taban');
    // Takım-sezon başına birden çok oyuncu satırı gerekir (en az satır ve dakika kuralı): 8 oyuncu × 2 sezon.
    const parcalar: any[] = [];
    for (let i = 0; i < 8; i++) parcalar.push(...C.referansParcalari([kayit(R, 2025, 2000, 0.3, { pas: 1200 }, 'A', 'Midfielder'), kayit(R, 2024, 2000, 0.3, { pas: 600 }, 'A', 'Midfielder')], 2026));
    expect(parcalar).toHaveLength(16);
    const sezonlu = T.takimTempoKur(parcalar);
    expect([...sezonlu.keys()].sort()).toEqual(['1', '1|2024', '1|2025']); // 'takim' = bütün sezonlar (yedek anahtar)
    expect(sezonlu.get('1').satir).toBe(16);
    expect(sezonlu.get('1|2025').satir).toBe(8);
    const sezonsuz = T.takimTempoKur(parcalar.map(({ sezon: _s, ...q }: any) => q));
    expect([...sezonsuz.keys()]).toEqual(['1']);
  });
});
