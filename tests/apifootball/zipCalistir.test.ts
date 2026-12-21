/**
 * ZIP kuru deneme: üretilen ZIP BOŞ bir klasöre açılır ve ANAHTARSIZ çalıştırılır. Sorgusuz komutların her biri ya çalışır ya da
 * "yerel veri yok, sorgu gönderilmedi" der; hiçbiri içe aktarma hatasıyla (eksik modül) çökmez, ağa çıkmaz. Sentetik (boş) oyun paketi.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const ARAC = new URL('../../scripts/apifootball/', import.meta.url).pathname;
let kok: string;
let zipYol: string;
let liste: string[];

beforeAll(async () => {
  const taban = mkdtempSync(join(tmpdir(), 'zipdeneme-'));
  const dokum = join(taban, 'oyun-paketi.json');
  writeFileSync(dokum, JSON.stringify({ format: 'td-oyun-paketi-dok', surum: 2, nations: [] }));
  zipYol = join(taban, 'paket.zip');
  // @ts-expect-error saf .mjs araç
  const { zipHazirla, zipOku } = await import('../../scripts/apifootball/zip-yap.mjs');
  const r = zipHazirla({ cikis: zipYol, dokum, anahtarlar: [] });
  liste = r.dosyalar;
  kok = join(taban, 'acilan');
  for (const { ad, veri } of zipOku(readFileSync(zipYol))) {
    const hedef = join(kok, ad);
    mkdirSync(dirname(hedef), { recursive: true });
    writeFileSync(hedef, veri);
  }
}, 60_000);

afterAll(() => { if (kok) rmSync(dirname(kok), { recursive: true, force: true }); });

const calistir = (...args: string[]) => {
  const env: Record<string, string> = { ...(process.env as Record<string, string>) };
  for (const k of ['API_FOOTBALL_KEY', 'API_FOOTBALL_DIR', 'API_FOOTBALL_YEREL', 'HTTPS_PROXY', 'https_proxy']) delete env[k];
  return spawnSync(process.execPath, [join(kok, 'scripts', 'apifootball', 'cli.mjs'), ...args], { cwd: kok, env, encoding: 'utf8', timeout: 60_000, input: '' });
};

describe('ZIP dosya listesi', () => {
  it('araç klasöründeki her modül (yeni olanlar dahil) ZIP içindedir; anahtar/ham veri yok', () => {
    const kaynak = readdirSync(ARAC).filter((x) => x.endsWith('.mjs'));
    for (const m of kaynak) expect(liste, m).toContain(`scripts/apifootball/${m}`);
    for (const m of ['ca-dokum.mjs', 'deger-denetim.mjs', 'mukerrer.mjs', 'mukerrer-kos.mjs', 'lig-turleri.mjs', 'kulup-inceleme.mjs', 'kulup-ayari.mjs', 'ayrilis-denetim.mjs', 'dusuk-dakika.mjs', 'kadro-durumu.mjs', 'metin.mjs', 'isim-paketi.mjs']) expect(liste).toContain(`scripts/apifootball/${m}`);
    expect(liste.some((x) => /^veri-ham\/(?!api-football\/oyun-paketi\.json)/.test(x))).toBe(false);
  });
});

describe('ZIP kuru deneme (anahtarsız, yerel veri yok)', () => {
  it('yardım listesi yeni komutları ve sorgu maliyetini gösterir', () => {
    const r = calistir();
    expect(r.status).toBe(0);
    for (const k of ['ca-dokum', 'deger-denetim', 'mukerrer', 'lig-turleri', 'kulup-inceleme', 'kulup-ice-aktar', 'kulup-ayari', 'ayrilis-denetim', 'dusuk-dakika']) expect(r.stdout).toContain(k);
    expect(r.stdout).toContain('sorgu maliyeti: 0');
    expect(r.stdout).toContain('TEK sorgu');
  });

  const SORGUSUZ: [string, string[]][] = [
    ['status', ['status']],
    ['plan --pilot-oto', ['plan', '--pilot-oto']],
    ['plan --pilot-ek 2', ['plan', '--pilot-ek', '2']],
    ['mukerrer', ['mukerrer']],
    ['doluluk', ['doluluk']],
    ['kulup-inceleme', ['kulup-inceleme']],
    ['ca-dokum', ['ca-dokum']],
    ['deger-denetim', ['deger-denetim']],
    ['ayrilis-denetim', ['ayrilis-denetim']],
    ['dusuk-dakika', ['dusuk-dakika']],
  ];
  it.each(SORGUSUZ)('%s: çökmez (içe aktarma hatası yok), ağa çıkmaz, düz Türkçe çıktı verir', (_ad, args) => {
    const r = calistir(...args);
    const cikti = `${r.stdout}\n${r.stderr}`;
    expect(cikti).not.toMatch(/ERR_MODULE_NOT_FOUND|Cannot find module|SyntaxError|at file:\/\/|at async |TypeError|ReferenceError/);
    expect(cikti).not.toMatch(/ECONNREFUSED|ENOTFOUND|api-football\.com/i);
    expect(cikti.trim().length).toBeGreaterThan(0);
    expect(r.signal).toBeNull();
    if (r.status !== 0) expect(cikti).toMatch(/Yerel veri yok|Sorgu gönderilmedi|yok|gerekli/i); // başarısızsa nedeni açıkça söylenir
  });

  it('sorgu atan lig-turleri anahtarsız/etkileşimsiz ortamda önce maliyeti (1 sorgu) gösterir, hiçbir şey göndermez', () => {
    const r = calistir('lig-turleri');
    expect(r.stdout).toContain('TAHMİNİ SORGU: 1');
    expect(`${r.stdout}${r.stderr}`).toMatch(/onay istenemez|API_FOOTBALL_KEY/);
    expect(`${r.stdout}${r.stderr}`).not.toMatch(/Cannot find module|ERR_MODULE_NOT_FOUND/);
  });
});
