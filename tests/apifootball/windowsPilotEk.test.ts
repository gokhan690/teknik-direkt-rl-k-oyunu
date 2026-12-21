/** Windows menüsü 11: pilota 2-4 ek kulüp. STATİK denetim (PowerShell bu ortamda çalıştırılamaz). */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ps = readFileSync(join(new URL('../../scripts/apifootball/windows/', import.meta.url).pathname, 'baslat.ps1'), 'utf8');

describe('menü 11: pilota ek kulüp', () => {
  it('menüde var, yalnız 2-4 kabul eder, önce sorgusuz plan gösterir, E/H onayından sonra çalışır; indirme deseni korunur', () => {
    expect(ps).toMatch(/Yaz '\s+11 {2}Pilota 2-4 ek kulüp ekle/);
    expect(ps).toContain("'11' { [void](Pilot-Ek-Calistir) }");
    expect(ps).toContain("'^[234]$'");
    const gov = ps.slice(ps.indexOf('function Pilot-Ek-Calistir'), ps.indexOf('function Karsilastir'));
    const plan = gov.indexOf("@('plan', '--pilot-ek', $n) $false");
    const onay = gov.indexOf("eklensin mi (E/H)")
    const kos = gov.indexOf("@('run', '--pilot-oto', '--pilot-ek', $n)");
    expect(plan).toBeGreaterThan(-1);
    expect(plan).toBeLessThan(onay);
    expect(onay).toBeLessThan(kos);
    expect(gov).not.toContain('--evet'); // Node tarafı da ayrıca sorar; sessiz onay yok
    expect(ps).toContain("-FilePath 'node' -ArgumentList $arg -NoNewWindow -Wait -PassThru");
    expect(ps).toContain("'pilot-ek' { exit (Pilot-Ek-Calistir) }");
  });
  it('pilot hedefi (en az 100) bu dosyada gevşetilmez', () => {
    expect(ps).not.toMatch(/PILOT_ENAZ|--en-az\s+\d/);
  });
});
