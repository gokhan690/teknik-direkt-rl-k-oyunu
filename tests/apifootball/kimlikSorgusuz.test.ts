/**
 * V8.3 BETA: `cli.mjs kimlik` sorgusuz kipte (API_FOOTBALL_SORGUSUZ=1, stdin kapalı, --evet yok) yalnız diskteki veriyle yeniden değerlendirir, tabloyu yazar,
 * HİÇBİR istek göndermez (fetch çağrılırsa test kırılır), etkileşim beklemez ve çıkış kodu 0'dır. Doğrulanmış / elle / kilitli / oto-denetim kayıtları korunur; iki kez koşmak idempotenttir.
 * SENTETİK; gerçek ad yok.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { gecici } from './araclar';
import { isimDunyasiKur } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const cli = resolve(__dirname, '../../scripts/apifootball/cli.mjs');

describe('kimlik (sorgusuz kip): etkileşimsiz yeniden değerlendirme', () => {
  it('fetch ÇAĞRILMAZ, çıkış kodu 0, kayıtlar korunur, iki kez koşmak idempotent', async () => {
    const klasor = gecici(); const yerel = gecici(); const araci = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    // fetch'i yasaklayan ön yükleme: çağrılırsa işaret dosyası yazılır ve süreç hata verir
    const isaret = join(araci, 'fetch-cagrildi.txt');
    const onYukle = join(araci, 'fetch-yasak.mjs');
    writeFileSync(onYukle, `import { writeFileSync } from 'node:fs';\nglobalThis.fetch = () => { writeFileSync(${JSON.stringify(isaret)}, 'x'); throw new Error('fetch yasak (sorgusuz test)'); };\n`);
    // tabloya bir oto-denetim kaydı ve bir elle kayıt ekle
    const tYol = join(klasor, 'kimlik-tablosu.json');
    const t0 = JSON.parse(readFileSync(tYol, 'utf8'));
    t0.kulupler['TUR|1|Klub B'] = { ...t0.kulupler['TUR|1|Klub B'], apiTakimId: 12, durum: 'dogrulandi', kaynak: 'oto-denetim', neden: 'oto-denetim', kilitli: true, onceki: { apiTakimId: 77, apiAd: 'Eski Takim' }, onaylar: [] };
    writeFileSync(tYol, JSON.stringify(t0));
    const baslangic = JSON.parse(readFileSync(tYol, 'utf8')).kulupler;
    const kos = () => execFileSync('node', ['--import', pathToFileURL(onYukle).href, cli, 'kimlik'], {
      env: { ...process.env, ...d.env, API_FOOTBALL_SORGUSUZ: '1', API_FOOTBALL_KEY: '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000,
    });
    const c1 = kos();
    expect(c1).toContain('KIMLIK-SORGUSUZ');
    expect(c1).toContain('ek-sorgu=0');
    expect(existsSync(isaret)).toBe(false);
    const k1 = JSON.parse(readFileSync(tYol, 'utf8')).kulupler;
    // doğrulanmış kayıtların takım kimliği DEĞİŞMEZ
    for (const [a, b] of Object.entries(baslangic) as [string, any][]) if (b.durum === 'dogrulandi') expect(k1[a].apiTakimId, a).toBe(b.apiTakimId);
    // elle / kilitli / oto-denetim kayıtları korunur
    expect(k1['TUR|1|Klub B']).toMatchObject({ apiTakimId: 12, kaynak: 'oto-denetim', neden: 'oto-denetim', kilitli: true, onceki: { apiTakimId: 77 } });
    expect(k1['TUR|1|Klub D']).toMatchObject({ apiTakimId: 13, kaynak: 'elle', kilitli: true });
    // idempotent
    const c2 = kos();
    expect(c2).toContain('KIMLIK-SORGUSUZ');
    expect(existsSync(isaret)).toBe(false);
    expect(JSON.parse(readFileSync(tYol, 'utf8')).kulupler).toEqual(k1);
  });

  it('--evet verilse bile sorgusuz kipte soru sorulmaz/istek gitmez (ek-sorgu=0)', async () => {
    const klasor = gecici(); const d = await isimDunyasiKur(klasor, gecici());
    const araci = gecici();
    const isaret = join(araci, 'fetch-cagrildi.txt');
    const onYukle = join(araci, 'fetch-yasak.mjs');
    writeFileSync(onYukle, `import { writeFileSync } from 'node:fs';\nglobalThis.fetch = () => { writeFileSync(${JSON.stringify(isaret)}, 'x'); throw new Error('fetch yasak'); };\n`);
    const c = execFileSync('node', ['--import', pathToFileURL(onYukle).href, cli, 'kimlik', '--evet'], { env: { ...process.env, ...d.env, API_FOOTBALL_SORGUSUZ: '1', API_FOOTBALL_KEY: '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 });
    expect(c).toContain('ek-sorgu=0');
    expect(existsSync(isaret)).toBe(false);
  });
});
