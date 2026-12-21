/**
 * V4.1 (W1): dağıtıma uygun paket. Yerleşik paketten `distributionPack` ile kısıtlı lisanslı kaynakların değerleri
 * çıkarılır, sonuç doğrulanır, ne çıkarıldığı, kalan kısıtlı kaynak kimlikleri ve boyut raporlanır; oyun bu paketle başlar ve bir hafta oynanır.
 *
 * Rapor: `DAGITIM_RAPOR=<dosya.json>` verilirse çıkarılanlar ve boyutlar oraya yazılır (`npm run pack:dist`).
 * Paket dosyası: `DAGITIM_PAKET=<dosya.json>` verilirse dağıtım paketi oraya yazılır (depo dışına yazın).
 */
import { writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { distributionIssues, distributionPack } from '../../src/engine/datapack/licence';
import { validatePack } from '../../src/engine/datapack/schema';
import { createGame } from '../../src/engine/sim/newGame';
import { hashGame } from '../../src/engine/sim/queries';
import { play } from '../../src/engine/testkit';

const bytes = (x: unknown) => Buffer.byteLength(JSON.stringify(x), 'utf8');

describe('dağıtım paketi', () => {
  it('kurulur, doğrulanır, kısıtlı kaynak azalır; oyun bu paketle başlar ve bir hafta oynanır', () => {
    const { pack, report } = distributionPack(DEFAULT_PACK);
    expect(() => validatePack(pack)).not.toThrow();
    // Kalan kısıtlı kaynak kimlikleri yalnız yapısal kayıtlarda (geliş, kiralık, ayrılış, kaynak kimliği) kalır:
    // değerleri çıkarılmıştır, korunup korunmayacakları kullanıcı kararıdır (`report.kept`). Paket öncesinden azdır.
    const issues = distributionIssues(pack);
    expect(issues.length).toBeLessThan(distributionIssues(DEFAULT_PACK).length);
    const size = { before: bytes(DEFAULT_PACK), after: bytes(pack) };
    expect(size.after).toBeLessThan(size.before);
    if (process.env.DAGITIM_RAPOR) {
      const before = distributionIssues(DEFAULT_PACK).length;
      writeFileSync(process.env.DAGITIM_RAPOR, `${JSON.stringify({ size, issues: { before, after: issues.length, left: issues }, report }, null, 2)}\n`);
    }
    if (process.env.DAGITIM_PAKET) writeFileSync(process.env.DAGITIM_PAKET, JSON.stringify(pack));

    const g = createGame({ seed: 'v4-ayar-1', managerName: 'Dağıtım', clubId: 0, pack });
    const start = g.today;
    const hashStart = hashGame(g);
    play(g, 7);
    expect(g.today).toBeGreaterThanOrEqual(start + 7);
    expect(hashGame(g)).not.toBe(hashStart);
    // Kısıtlı kaynaktan gelen açıklanmış sözleşmeler çıkar: dağıtım paketinde açıklanmış sözleşme yerleşik paketten azdır.
    const full = createGame({ seed: 'v4-ayar-1', managerName: 'Dağıtım', clubId: 0 });
    const disclosed = (x: typeof g) => x.players.filter((p) => p.contract?.disclosed).length;
    expect(report.removed.deals).toBeGreaterThan(0);
    expect(disclosed(g)).toBeLessThan(disclosed(full));
  });
});
