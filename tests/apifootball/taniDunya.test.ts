/**
 * Tanı dünyası çalıştırıcısı (V82D). `API_TANI_KLASOR` verilirse (ZIP'ten açılmış klasör ya da `veri-yerel`; `kalibrasyon/` ve `editor/` alt klasörleri de aranır) gerçek
 * girdilerle çalışır ve çıktıyı `API_TANI_CIKIS` klasörüne yazar. Verilmezse sentetik katmanla kısa öz-test yapar (gerçek ad yok).
 *   API_TANI_KLASOR=<klasör> API_TANI_CIKIS=<çıkış> [API_TANI_GUN=45] [API_TANI_TOHUM=...] npx vitest run tests/apifootball/taniDunya.test.ts
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_PACK } from '../../src/engine/datapack/defaultPack';
import { packKeys } from '../../src/engine/datapack/schema';
import { playerKey } from '../../src/engine/datapack/localCalibration';
import { createGame } from '../../src/engine/sim/newGame';
import { ATTR_KEYS } from '../../src/engine/model/attrs';
import { DOSYA_ADLARI, taniDunya, type DunyaGirdi } from './taniDunya';

const klasor = process.env.API_TANI_KLASOR;
const cikis = process.env.API_TANI_CIKIS;

function oku(k: string, ad: string): unknown {
  // Tanı ZIP'i kulup-ayari.json'u `editor/` altına koyar; katmanlar `kalibrasyon/` ya da kökte.
  for (const yol of [join(k, 'kalibrasyon', ad), join(k, 'editor', ad), join(k, ad)]) if (existsSync(yol)) return JSON.parse(readFileSync(yol, 'utf8').replace(/^\uFEFF/, ''));
  return undefined;
}

describe.skipIf(klasor === undefined)('tanı dünyası: gerçek girdi', () => {
  it('katmanlar + ayar okunur, dünya kurulur, çıktı yazılır', async () => {
    const k = klasor!;
    const girdi: DunyaGirdi = {
      temmuz: oku(k, DOSYA_ADLARI['temmuz-2026']), guncel: oku(k, DOSYA_ADLARI['guncel-2026-27']), ayar: oku(k, DOSYA_ADLARI.ayar),
      tohum: process.env.API_TANI_TOHUM ?? 'tani-dunya', simGun: Number(process.env.API_TANI_GUN ?? 45),
    };
    const r = await taniDunya(girdi);
    const hedef = cikis ?? join(k, 'tani-dunya-cikti');
    mkdirSync(hedef, { recursive: true });
    for (const d of r.dosyalar) writeFileSync(join(hedef, d.ad), d.icerik);
    writeFileSync(join(hedef, 'OZET-dunya.json'), JSON.stringify({ ozet: r.ozet, uyarilar: r.uyarilar }, null, 2));
    console.log(JSON.stringify({ ozet: r.ozet, uyarilar: r.uyarilar }, null, 2));
    expect(r.dosyalar.length).toBeGreaterThan(0);
  }, 3_600_000);
});

describe.skipIf(klasor !== undefined)('tanı dünyası: sentetik öz-test', () => {
  it('dünyada olmayan kimlik uygulanmaz; dünyadaki uygulanır; editör ayarı PA\'yı değiştirmez; çıktıda gerçek ad yok', async () => {
    // Tek ülkeli küçük dünya (hızlı): ilk ligi olan ülke. Katman, o dünyadaki bazı paket oyuncularının kimliklerinden kurulur (hepsi sentetik değerler).
    const ulke = DEFAULT_PACK.nations.findIndex((n) => n.leagues.length > 0);
    const ayni = { ulkeler: [ulke], hafif: false, tohum: 'tani-sentetik' };
    const taban = createGame({ seed: ayni.tohum, managerName: 'Tani', clubId: 0, nations: [ulke] });
    const dunyadaki = taban.players.filter((p) => p.data?.key !== undefined && p.clubId !== null);
    expect(dunyadaki.length).toBeGreaterThan(30);
    const secili = dunyadaki.slice(0, 6);
    const aday = (p: (typeof secili)[number], artis: number) => {
      const oz: Record<string, unknown> = {};
      for (const i of [0, 1, 2, 3]) oz[ATTR_KEYS[i]!] = { uygulanir: true, deger: Math.min(200, p.attrs[i]! + artis) };
      return { ozellikler: oz };
    };
    // Dünyada olmayan paket oyuncusu: bütün paket kimliklerinden, tek ülkeli dünyada bulunmayan biri (başka ülkenin oyuncusu).
    const dunyaAnahtar = new Set(taban.players.map((p) => p.data?.key).filter(Boolean));
    for (const c of taban.clubs) for (const p of [...c.reserve, ...c.u19]) if (p.data?.key) dunyaAnahtar.add(p.data.key);
    const disarida = [...packKeys(DEFAULT_PACK).values()].find((k) => !dunyaAnahtar.has(k))!;
    expect(disarida).toBeDefined();
    const oyuncular: Record<string, unknown> = {};
    secili.forEach((p, i) => { oyuncular[playerKey(p.data!.key)] = aday(p, 6 + i); });
    oyuncular[playerKey(disarida)] = { ozellikler: { finishing: { uygulanir: true, deger: 150 } } };
    oyuncular['h' + '0'.repeat(16)] = { ozellikler: { finishing: { uygulanir: true, deger: 150 } } };
    const temmuz = { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip: 'temmuz-2026', oyuncular };
    const ayarKey = playerKey(secili[0]!.data!.key);
    const ayar = { surum: 1, tur: 'kulup-ayari', oyuncular: { [ayarKey]: { artis: { passing: 8, vision: 8 } } } };

    const r = await taniDunya({ ...ayni, temmuz, ayar, simGun: 0 });
    const csv = r.dosyalar.find((d) => d.ad === 'uygulama-kaniti.csv')!.icerik.split(/\r?\n/).filter(Boolean).map((s) => s.split(';'));
    const baslik = csv[0]!.map((x) => x.replace(/^\uFEFF/, ''));
    const satir = (h: string) => { const s = csv.find((x) => x[1] === h)!; return Object.fromEntries(baslik.map((b, i) => [b, s[i]])); };
    // dünyada olmayan kimlik: uygulanmadı
    expect(satir(playerKey(disarida))).toMatchObject({ durum: 'uygulanmadi-dunyada-yok', dunyadaVar: 'hayır', uygulananOzellik: '' });
    expect(satir('h' + '0'.repeat(16)).durum).toBe('paket-disi-kimlik');
    // dünyadaki: uygulandı, yeniden hesap eşit, CA ≤ PA
    for (const p of secili) {
      const s = satir(playerKey(p.data!.key));
      expect(s.dunyadaVar).toBe('evet');
      expect(Number(s.uygulananOzellik)).toBeGreaterThan(0);
      expect(s.yenidenHesapEsit).toBe('evet');
      expect(s.caLePa).toBe('hayır');
    }
    expect(r.ozet['temmuz-2026: dünyada yok ama uygulandı (0 olmalı)']).toBe(0);
    expect(r.ozet['temmuz-2026: katmanda var + dünyada yok → uygulanmadı (beklenen)']).toBe(1);
    expect(r.ozet['temmuz-2026: CA>PA (0 olmalı)']).toBe(0);
    // editör ayarı: PA değişmedi
    const ay = r.dosyalar.find((d) => d.ad === 'editor-ayari.csv')!.icerik.split(/\r?\n/).filter(Boolean).map((s) => s.split(';'));
    expect(ay.length).toBe(2);
    const ab = ay[0]!.map((x) => x.replace(/^\uFEFF/, ''));
    expect(ay[1]![ab.indexOf('paOnce')]).toBe(ay[1]![ab.indexOf('paSonra')]);
    expect(ay[1]![ab.indexOf('paDegisti')]).toBe('hayır');
    expect(r.ozet['temmuz-2026: ayarda PA değişen (0 olmalı)']).toBe(0);
    // editör bölümü: üç ölçü yan yana (araç yöntemi, bu kipte kulüpte kalanlar, motorun ilk 11 farkı)
    const mdAyar = r.dosyalar.find((d) => d.ad === 'editor-ayari.md')!.icerik;
    expect(mdAyar).toContain('### Üç ölçü yan yana');
    expect(mdAyar).toContain('Araç yöntemi: kazanç/11');
    expect(mdAyar).toContain('Motor: ilk 11 farkı');
    expect(Object.keys(r.ozet).some((k) => k.startsWith('temmuz-2026: araç yöntemi kazanç/11'))).toBe(true);
    // veritabanı denetimi: her oyuncu satırı var, CA>PA yok
    const db = r.dosyalar.find((d) => d.ad === 'veritabani-denetim-baslangic.csv')!.icerik.split(/\r?\n/).filter(Boolean);
    expect(db.length - 1).toBeGreaterThan(300);
    expect(r.dosyalar.some((d) => d.ad === 'veritabani-ozet.md')).toBe(true);
    // güncel katman yok: kip atlanır, uyarı verilir
    expect(r.uyarilar.some((u) => u.startsWith('guncel-2026-27'))).toBe(true);
    // çıktıda gerçek ad yok: yalnız oyun paketinin kurgusal adları; katman girdisinde ad alanı yok
    expect(JSON.stringify(temmuz)).not.toMatch(/"(ad|first|last|name)"/);
    for (const d of r.dosyalar) expect(d.adIcerir).toBe(false);
  }, 300_000);

  it('ayar dosyası yoksa editor-ayari.md bunu yazar', async () => {
    const ulke = DEFAULT_PACK.nations.findIndex((n) => n.leagues.length > 0);
    const r = await taniDunya({ ulkeler: [ulke], hafif: false, tohum: 'tani-sentetik', temmuz: { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip: 'temmuz-2026', oyuncular: {} } });
    expect(r.dosyalar.find((d) => d.ad === 'editor-ayari.md')!.icerik).toContain('YOK');
  }, 300_000);

  it('motor sınırını aşan katman reddedilir: neden ve reddettiren oyuncu özeti md ve özet içinde; ad yok', async () => {
    const ulke = DEFAULT_PACK.nations.findIndex((n) => n.leagues.length > 0);
    const taban = createGame({ seed: 'tani-sentetik', managerName: 'Tani', clubId: 0, nations: [ulke] });
    const p0 = taban.players.find((p) => p.data?.key !== undefined)!;
    const h = playerKey(p0.data!.key);
    const temmuz = { surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip: 'temmuz-2026', oyuncular: { [h]: { ozellikler: { finishing: { uygulanir: true, deger: 100 } }, sure: [2025, 7740, 86, 6900] } } };
    const r = await taniDunya({ ulkeler: [ulke], hafif: false, tohum: 'tani-sentetik', temmuz, simGun: 0 });
    const md = r.dosyalar.find((d) => d.ad === 'uygulama-kaniti.md')!.icerik;
    expect(md).toContain('katman reddedildi: sure');
    expect(md).toContain(h);
    expect(md).toContain('[2025,7740,86,6900]');
    expect(md).toContain('BÜTÜNÜYLE reddeder');
    expect(r.ozet['temmuz-2026: reddettiren oyuncu']).toBe(h);
    expect(r.uyarilar.some((u) => u.startsWith('temmuz-2026: dünya kurulmadı') && u.includes(h))).toBe(true);
  }, 300_000);
});
