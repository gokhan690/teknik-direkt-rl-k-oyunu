/** GUNCELLE'nin GERÇEK cli adımlarıyla uçtan uca provası (sentetik pilot klasörü; ağ yok, anahtar yok). */
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { pilotSentetikKur } from './pilotSentetik';

/* eslint-disable @typescript-eslint/no-explicit-any */
const REPO = new URL('../../', import.meta.url).pathname;

describe('guncelle: gerçek cli ile uçtan uca (sentetik)', () => {
  it('bütün adımlar sorgusuz çalışır; kota/ilerleme/ham veri değişmez; kontrol ekranı yazılır; geri alma eski hâle döner', async () => {
    const g = await yukle('guncelle');
    const k = await yukle('kontrol-ekrani');
    const kok = gecici();
    const eski = join(kok, 'V8');
    const yeni = join(kok, 'V81');
    const veri = join(eski, 'veri-ham', 'api-football');
    mkdirSync(veri, { recursive: true });
    await pilotSentetikKur(veri);
    // eski klasörde eski araç sürümü: yeni araç dosyalarının kopyası + işaret dosyası
    cpSync(join(REPO, 'scripts', 'apifootball'), join(eski, 'scripts', 'apifootball'), { recursive: true });
    cpSync(join(REPO, 'scripts', 'apifootball'), join(yeni, 'scripts', 'apifootball'), { recursive: true });
    writeFileSync(join(eski, 'package.json'), '{"version":"8.0.0"}');
    writeFileSync(join(yeni, 'package.json'), '{"version":"8.1.0"}');
    mkdirSync(join(eski, 'veri-yerel'), { recursive: true });
    const hamOnce = g.hamOzeti(eski);
    const durumOnce = g.durumOzeti(eski);
    const eskiAnahtar = process.env.API_FOOTBALL_KEY;
    const eskiSorgusuz = process.env.API_FOOTBALL_SORGUSUZ;
    process.env.API_FOOTBALL_KEY = 'TESTANAHTAR-gizli-9f3a7c'; // alt süreç ortamından çıkarılmalı
    delete process.env.API_FOOTBALL_SORGUSUZ;
    try {
      const r = await g.guncelle({ yeniKok: yeni, kok: eski, log: () => {}, kontrolYaz: (m: any) => k.kontrolEkraniYaz({ kok: eski, model: m, env: {} }) });
      const ozet = r.model.adimlar.map((a: any) => `${a.id}:${a.durum}:${(a.ozet ?? []).slice(-1)[0] ?? ''}`).join('\n');
      expect(r.model.adimlar.filter((a: any) => a.durum === 'kaldi').map((a: any) => `${a.id}: ${(a.ozet ?? []).join(' | ')}`), ozet).toEqual([]);
      expect(r.model.korunan.hepsiEsit).toBe(true);
      expect(g.hamOzeti(eski)).toEqual(hamOnce);
      expect(g.durumOzeti(eski).kota).toEqual(durumOnce.kota);
      expect(g.durumOzeti(eski).ilerleme).toEqual(durumOnce.ilerleme);
      expect(existsSync(join(eski, 'veri-yerel/raporlar/kontrol.html'))).toBe(true);
      // hiçbir günlükte anahtar yok
      const html = readFileSync(join(eski, 'veri-yerel/raporlar/kontrol.html'), 'utf8');
      expect(html).not.toContain('TESTANAHTAR');
      expect(existsSync(join(eski, 'veri-yerel/kalibrasyon/kalibrasyon-katmani.json'))).toBe(true);
      const s = g.geriAl({ kok: eski, yedek: g.yedekleriListele(eski)[0] });
      expect(s.bozuk).toEqual([]);
      expect(s.ham.esit).toBe(true);
    } finally {
      if (eskiAnahtar === undefined) delete process.env.API_FOOTBALL_KEY; else process.env.API_FOOTBALL_KEY = eskiAnahtar;
      if (eskiSorgusuz !== undefined) process.env.API_FOOTBALL_SORGUSUZ = eskiSorgusuz;
    }
  }, 240000);
});
