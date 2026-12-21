/** guncelle testleri için sentetik klasörler (uydurma içerik; gerçek ad yok). */
import { mkdirSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const DOKUM = (ad: string): string => JSON.stringify({ [ad]: true, esit: { posWeights: {}, posWeightSums: {}, posKeys: [] }, attrKeys: [], nations: [] });

export const yaz = (kok: string, rel: string, icerik: string | Buffer): string => {
  const p = join(kok, ...rel.split('/'));
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, icerik);
  return p;
};

/** Eski (V8) klasör: araç işareti + durum dosyaları + ham veri + yerel raporlar. */
export function eskiKur(kok: string): void {
  yaz(kok, 'scripts/apifootball/windows/baslat.cmd', '@echo off\r\n');
  yaz(kok, 'scripts/apifootball/cli.mjs', '// eski cli\n');
  yaz(kok, 'scripts/apifootball/eski-arac.mjs', '// yeni sürümde yok\n');
  yaz(kok, 'package.json', '{"version":"8.0.0"}');
  yaz(kok, 'BASLAT.cmd', '@echo off\r\n');
  const V = 'veri-ham/api-football';
  yaz(kok, `${V}/kota.json`, JSON.stringify({ gun: '2026-01-02', kullanilan: 120, apiLimit: 7500 }));
  yaz(kok, `${V}/kuyruk.json`, JSON.stringify({ istekler: { a: { durum: 'tamam' }, b: { durum: 'bekliyor' } } }));
  yaz(kok, `${V}/kimlik-tablosu.json`, JSON.stringify({ kulupler: { k1: { durum: 'dogrulandi' }, k2: { durum: 'dogrulandi' }, k3: { durum: 'belirsiz' } } }));
  yaz(kok, `${V}/oyun-paketi.json`, DOKUM('eski'));
  for (let i = 0; i < 5; i++) yaz(kok, `${V}/ham/lig/${i}.json`, `{"ham":${i}}`);
  yaz(kok, 'veri-yerel/kalibrasyon/kalibrasyon-katmani.json', '{"katman":1}');
  yaz(kok, 'veri-yerel/kalibrasyon/kulup-ayari.json', JSON.stringify({ surum: 1, tur: 'kulup-ayari', tabanOzeti: 'x', kulupler: {}, oyuncular: {} }));
  yaz(kok, 'veri-yerel/isimler/gercek-isimler.json', JSON.stringify({ kulupler: { a: { ad: 'Uydurma SK' } }, oyuncular: { h: { ad: 'Kısa Ad', tam: 'Tam Uydurma Ad' } } }));
  yaz(kok, 'veri-yerel/raporlar/eski-rapor.html', '<html></html>');
}

/** Yeni (V8.1) açılmış klasör. */
export function yeniKur(kok: string): void {
  yaz(kok, 'scripts/apifootball/cli.mjs', '// yeni cli\n');
  yaz(kok, 'scripts/apifootball/guncelle.mjs', '// yeni\n');
  yaz(kok, 'scripts/apifootball/windows/baslat.cmd', '@echo off\r\n');
  yaz(kok, 'scripts/apifootball/windows/GUNCELLE.cmd', '@echo off\r\n');
  yaz(kok, 'package.json', '{"version":"8.1.0"}');
  yaz(kok, 'OKU-BENI.txt', 'oku');
  yaz(kok, 'BASLAT.cmd', '@echo off\r\n');
  yaz(kok, 'GUNCELLE.cmd', '@echo off\r\n');
  yaz(kok, 'veri-ham/api-football/oyun-paketi.json', DOKUM('yeni'));
}

export const zamanVer = (yol: string, ms: number): void => utimesSync(yol, ms / 1000, ms / 1000);
