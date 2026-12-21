/** hazirla'nın GERÇEK cli adımlarıyla uçtan uca provası (sentetik pilot klasörü; ağ yok, anahtar yok, gerçek ad yok). */
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { pilotSentetikKur } from '../apifootball/pilotSentetik';
import { gecici, REPO, yukleArac, yukleBeta } from './araclar';

function tumDosyalar(k: string, cikti: string[] = []): string[] {
  for (const a of readdirSync(k)) {
    const p = join(k, a);
    if (statSync(p).isDirectory()) tumDosyalar(p, cikti); else cikti.push(p);
  }
  return cikti;
}

describe('hazirla: gerçek cli ile uçtan uca (sentetik)', () => {
  it('yedek → kimlik → kulup-duzelt → guncelle gerçek komutlarla koşar; anahtar sızmaz; ham veri/kota değişmez; ikinci açılış atlar', async () => {
    const h = await yukleBeta('hazirla');
    const g = await yukleArac('guncelle');
    const kok = gecici('beta-e2e-');
    const veri = join(kok, 'teknik-direktor-api-araci-v8');
    const betaKok = join(kok, 'teknik-direktor-beta');
    const aracKok = join(betaKok, 'arac');
    const ham = join(veri, 'veri-ham', 'api-football');
    mkdirSync(ham, { recursive: true });
    await pilotSentetikKur(ham);
    // eski klasör: eski araç dosyaları; yeni araç: depodaki güncel dosyalar
    cpSync(join(REPO, 'scripts', 'apifootball'), join(veri, 'scripts', 'apifootball'), { recursive: true });
    cpSync(join(REPO, 'scripts', 'apifootball'), join(aracKok, 'scripts', 'apifootball'), { recursive: true });
    writeFileSync(join(veri, 'package.json'), '{"version":"8.2.0"}');
    writeFileSync(join(aracKok, 'package.json'), '{"version":"8.3.0"}');
    mkdirSync(join(veri, 'veri-yerel'), { recursive: true });
    // kimlik tablosu: gerçek kullanıcıda vardır; burada gerçek cli ile (sorgusuz) kurulur
    const arac = await h.aracModulu(aracKok, 'guncelle.mjs');
    const k0 = await h.betaCli({ arac, aracKok, veri, komut: ['kimlik', '--en-cok', '0'] });
    expect(k0.kod, k0.cikti.slice(-600)).toBe(0);
    expect(existsSync(join(ham, 'kimlik-tablosu.json'))).toBe(true);

    const hamOnce = g.hamOzeti(veri);
    const durumOnce = g.durumOzeti(veri);
    const eskiAnahtar = process.env.API_FOOTBALL_KEY;
    const eskiSorgusuz = process.env.API_FOOTBALL_SORGUSUZ;
    process.env.API_FOOTBALL_KEY = 'TESTANAHTAR-gizli-9f3a7c';
    delete process.env.API_FOOTBALL_SORGUSUZ;
    const satirlar: string[] = [];
    try {
      const ayar = join(kok, 'ayar.json');
      const r = await h.hazirla({ aracKok, betaKok, ayarDosyasi: ayar, log: (m: string) => satirlar.push(m), soru: null, bag: { kokler: [kok] } });
      expect(r.veriKoku).toBe(veri);
      expect(r.uyarilar, satirlar.join('\n')).toEqual([]);
      expect(r.durum, satirlar.join('\n')).toBe('hazir');
      expect(r.yedekAd).toMatch(/^yedek-/);
      expect(existsSync(join(veri, r.yedekAd))).toBe(true);
      // guncelle de kendi yedeğini alır: iki yedek (ön yedek + guncelle yedeği)
      expect(readdirSync(veri).filter((a) => a.startsWith('yedek-')).length).toBeGreaterThanOrEqual(1);
      // kurulum yapıldı: veri klasörüne yeni sürüm yazıldı
      expect(JSON.parse(readFileSync(join(veri, 'package.json'), 'utf8')).version).toBe('8.3.0');
      // damga + rapor
      const damga = JSON.parse(readFileSync(join(veri, 'veri-yerel/beta/hazirlik.json'), 'utf8'));
      expect(damga).toMatchObject({ betaSurumu: '1', aracSurumu: '8.3.0', sonuc: 'tamam' });
      const rapor = readFileSync(join(veri, 'veri-yerel/raporlar/beta-hazirlik.md'), 'utf8');
      expect(rapor).toContain(r.yedekAd);
      expect(rapor).toContain('Kalibrasyon katmanı (başlangıç): var');
      expect(existsSync(join(veri, 'veri-yerel/raporlar/kontrol.html'))).toBe(true);
      // ham veri + kota + ilerleme değişmedi
      expect(g.hamOzeti(veri)).toEqual(hamOnce);
      expect(g.durumOzeti(veri).kota).toEqual(durumOnce.kota);
      expect(g.durumOzeti(veri).ilerleme).toEqual(durumOnce.ilerleme);
      // anahtar hiçbir yerel dosyaya, rapora ya da ekran satırına girmedi
      for (const p of tumDosyalar(veri)) {
        if (p.includes(`${join('veri-ham', 'api-football', 'ham')}`)) continue;
        const b = readFileSync(p);
        expect(b.includes('TESTANAHTAR'), p).toBe(false);
      }
      expect(satirlar.join('\n')).not.toContain('TESTANAHTAR');
      // ayar.json yazıldı; ikinci açılışta hazırlık atlanır
      expect(JSON.parse(readFileSync(ayar, 'utf8')).veri).toBe(veri);
      const yedekSayisi = readdirSync(veri).filter((a) => a.startsWith('yedek-')).length;
      const r2 = await h.hazirla({ aracKok, betaKok, ayarDosyasi: ayar, log: () => {}, soru: null, bag: { kokler: [] } });
      expect(r2.durum).toBe('hazir');
      expect(readdirSync(veri).filter((a) => a.startsWith('yedek-')).length).toBe(yedekSayisi);
    } finally {
      if (eskiAnahtar === undefined) delete process.env.API_FOOTBALL_KEY; else process.env.API_FOOTBALL_KEY = eskiAnahtar;
      if (eskiSorgusuz !== undefined) process.env.API_FOOTBALL_SORGUSUZ = eskiSorgusuz;
    }
  }, 400000);
});
