/**
 * `distTarama.ts` negatif kontrolü: tarayıcı, BİLEREK sızıntı eklenmiş sahte paketlerde BAŞARISIZ olmalı (bulgu üretmeli),
 * temiz pakette ve yalnız izin listesindeki tür etiketinde bulgu üretmemeli. Sahte paketler os tmp altında kurulur
 * (depoda değil); içerik tamamen uydurmadır (gerçek ad yok).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { tara } from './distTarama';

const gecici: string[] = [];
afterEach(() => {
  for (const d of gecici.splice(0)) rmSync(d, { recursive: true, force: true });
});

function paket(dosyalar: Record<string, string>): string {
  const kok = mkdtempSync(join(tmpdir(), 'dist-tarama-'));
  gecici.push(kok);
  for (const [ad, icerik] of Object.entries(dosyalar)) {
    const p = join(kok, ad);
    mkdirSync(join(p, '..'), { recursive: true });
    writeFileSync(p, icerik);
  }
  return kok;
}

const hex = (i: number, ek: string) => ek + i.toString(16).padStart(16, '0');
const TEMIZ_JS = 'export const a=1;const KIPLER=[`temmuz-2026`,`guncel-2026-27`];const R=/^h[0-9a-f]{16}$/;if(e.kimlikKipi!==`sha256-16`)throw 1;';
/** Motorun gerçek ayrıştırıcısındaki biçim: tür etiketi karşılaştırması. */
const IZINLI_JS = 'if(e.tur!==void 0&&e.tur!==`kalibrasyon-katmani`)return rt(`type`);if(e.tur!==void 0&&e.tur!==`kulup-ayari`)return rt(`adjustType`);';

function turler(dizin: string, ...ek: Parameters<typeof tara>[1][]): string[] {
  return [...new Set(tara(dizin, ek[0]).bulgular.map((b) => b.tur))].sort();
}

describe('dist tarayıcısı: negatif kontrol', () => {
  it('(i) temiz örnek: bulgu yok', () => {
    const d = paket({ 'index.html': '<html></html>', 'assets/a.js': TEMIZ_JS });
    expect(tara(d).bulgular).toEqual([]);
  });

  it('(ii) gömülü sentetik katman içeriği (JSON ve düz anahtar yoğunluğu) yakalanır', () => {
    const oy: Record<string, unknown> = {};
    for (let i = 0; i < 20; i++) oy[hex(i, 'h')] = { ozellikler: { pas: { deger: 120, uygulanir: true, olcek: '1-20' } } };
    const json = JSON.stringify({ surum: 1, tur: 'kalibrasyon-katmani', kimlikKipi: 'sha256-16', kip: 'temmuz-2026', oyuncular: oy });
    const d1 = paket({ 'assets/a.js': `${TEMIZ_JS}const L=${json};` });
    expect(turler(d1)).toContain('katman-icerik');
    // Yapısal imza olmadan yalnız anahtar yoğunluğu (JS nesne sabiti biçimi) da yakalanır.
    const yalin = Array.from({ length: 12 }, (_, i) => `"${hex(i, 'h')}":[1,2]`).join(',');
    const d2 = paket({ 'assets/b.js': `const L={${yalin}};` });
    expect(tara(d2).bulgular.some((b) => b.tur === 'katman-icerik' && /kimlik anahtarı/.test(b.ayrinti))).toBe(true);
    // Tek anahtar eşik altıdır (ayrıştırıcı kodu/test sabiti tek anahtar taşıyabilir): bulgu değil.
    const d3 = paket({ 'assets/c.js': `const x="${hex(1, 'h')}";` });
    expect(tara(d3).bulgular).toEqual([]);
  });

  it('(iii) gömülü sentetik isim paketi yakalanır', () => {
    const kayit = Array.from({ length: 8 }, (_, i) => `"${hex(i, 'h')}":{"ad":"Ornekad${i}","soyad":"Orneksoyad${i}"}`).join(',');
    const json = `{"surum":1,"tur":"isim-paketi","kimlikKipi":"sha256-16","oyuncular":{${kayit}},"hocalar":{"${hex(1, 'h')}":{"soyad":"Deneme"}}}`;
    const d = paket({ 'assets/n.js': `const N=${json};` });
    const t = turler(d);
    expect(t).toContain('isim-icerik');
    // Yalnız kişi kaydı yoğunluğu (imzasız biçim) de yakalanır.
    const yalinKisi = Array.from({ length: 8 }, (_, i) => `{"ad":"Deneme${i}","soyad":"Sahte${i}"}`).join(',');
    const d2 = paket({ 'assets/m.js': `const N=[${yalinKisi}];` });
    expect(tara(d2).bulgular.some((b) => b.tur === 'isim-icerik' && /kişi kaydı/.test(b.ayrinti))).toBe(true);
  });

  it('(iv) gömülü sentetik kulüp ayarı yakalanır', () => {
    const json = JSON.stringify({ surum: 1, tur: 'kulup-ayari', kimlikKipi: 'sha256-16', baslangicYili: 2026, tabanOzeti: 'x', kulupler: { [hex(3, 'k')]: { hedefCA: 140, oyuncular: [hex(1, 'h')] } }, oyuncular: { [hex(1, 'h')]: { artis: { pas: 3 } } } });
    const d = paket({ 'assets/k.js': `const K=${json};` });
    expect(turler(d)).toContain('ayar-icerik');
    const gomulu = paket({ 'assets/g.js': 'const K={"kulupAyari":{}};' });
    expect(tara(gomulu).bulgular.some((b) => b.tur === 'ayar-icerik')).toBe(true);
  });

  it('(v) yükleyici yolu, bayrak adı ve yerel klasör adı yakalanır', () => {
    for (const parca of ['fetch(`/__yerel-katman/x`)', 'import.meta.env.VITE_YEREL_KATMAN', '"veri-yerel/kalibrasyon"', '"veri-ham"', '"kulup-ayari.json"', '"gercek-isimler.json"']) {
      const d = paket({ 'assets/y.js': `${TEMIZ_JS}${parca};` });
      expect(turler(d), parca).toContain('yukleyici');
    }
    // Dosya adı kanıtı: içeriği temiz olsa bile dosya adı yakalanır.
    const dosyaAdi = paket({ 'assets/kalibrasyon-katmani-guncel.json': '{}' });
    expect(turler(dosyaAdi)).toContain('dosya-adi');
  });

  it('(vi) yalnız izin listesindeki tür etiketi karşılaştırması yakalanmaz', () => {
    const d = paket({ 'assets/w.js': TEMIZ_JS + IZINLI_JS });
    expect(tara(d).bulgular).toEqual([]);
  });

  it('(vii) tür etiketi .json dosya adı biçiminde ya da başka bağlamda geçerse yakalanır', () => {
    for (const parca of ['const f=`kalibrasyon-katmani.json`;', 'const f=`kalibrasyon-katmani-guncel.json`;', 'const t=`kalibrasyon-katmani`;', 'x.tur=`kulup-ayari`;', 'const f=`kulup-ayari.json`;', 'if(e.tur!==`kalibrasyon-katmani.json`)1;']) {
      const d = paket({ 'assets/z.js': IZINLI_JS + parca });
      const b = tara(d).bulgular;
      expect(b.length, parca).toBeGreaterThan(0);
      expect(b.every((x) => x.tur === 'yukleyici'), parca).toBe(true);
    }
  });

  it('(viii) ham API-Football yanıtı yakalanır', () => {
    const d = paket({ 'assets/r.js': 'const R={"response":[{"player":{"id":1,"name":"Sahte"}}]};' });
    expect(turler(d)).toContain('ham-veri');
    expect(turler(paket({ 'assets/h.js': 'headers["x-apisports-key"]=1' }))).toContain('ham-veri');
  });

  it('(ix) yerel dosyalardan okunan gerçek değerler pakette bulunursa yakalanır; yerel dosya yoksa atlanır ve söylenir', () => {
    const yerel = mkdtempSync(join(tmpdir(), 'yerel-tarama-'));
    gecici.push(yerel);
    const ad = Array.from({ length: 4 }, (_, i) => ({ ad: `Sahteadi${i}`, soyad: `Sahtesoyadi${i}` }));
    const isimPaketi = { surum: 1, tur: 'isim-paketi', oyuncular: Object.fromEntries(ad.map((a, i) => [hex(i, 'h'), a])), kulupler: { [hex(1, 'k')]: { ad: 'Sahtekulup' } }, hocalar: {} };
    mkdirSync(join(yerel, 'isimler'), { recursive: true });
    writeFileSync(join(yerel, 'isimler', 'a.json'), JSON.stringify(isimPaketi));
    writeFileSync(join(yerel, 'k.json'), JSON.stringify({ oyuncular: { [hex(9, 'h')]: {} }, kulupler: { [hex(2, 'k')]: {} } }));
    // Yapı imzası ve eşik altı: yalnız anahtar değeri (1 oyuncu anahtarı) içeren paket yine de yerel-deger ile yakalanır.
    const tek = paket({ 'assets/a.js': `const x="${hex(9, 'h')}";` });
    expect(tara(tek).bulgular).toEqual([]);
    const s1 = tara(tek, { yerelKok: yerel });
    expect(s1.bulgular.map((b) => b.tur)).toEqual(['yerel-deger']);
    expect(s1.yerelOrnek.anahtar).toBe(5);
    // Kulüp anahtarı.
    expect(tara(paket({ 'assets/a.js': `x="${hex(2, 'k')}"` }), { yerelKok: yerel }).bulgular.map((b) => b.tur)).toEqual(['yerel-deger']);
    // Ad dizgileri: ≥ 3 farklı ad tırnak içinde → yakalanır; 1 ad ya da tırnaksız → yakalanmaz.
    const adlar = paket({ 'assets/a.js': 'x=["Sahtesoyadi0","Sahtesoyadi1","Sahteadi2"]' });
    expect(tara(adlar, { yerelKok: yerel }).bulgular.some((b) => /ad dizgisi/.test(b.ayrinti))).toBe(true);
    const tekAd = paket({ 'assets/a.js': 'x=["Sahtesoyadi0"]; Sahtesoyadi1 Sahteadi2' });
    expect(tara(tekAd, { yerelKok: yerel }).bulgular).toEqual([]);
    // Yerel dosya yok: atlanır ve nedeni yazılır.
    const bos = mkdtempSync(join(tmpdir(), 'yerel-bos-'));
    gecici.push(bos);
    const s2 = tara(tek, { yerelKok: bos });
    expect(s2.bulgular).toEqual([]);
    expect(s2.atlanan.join(' ')).toMatch(/yerel değer araması/);
    // Bulgu metinleri gerçek değer taşımaz.
    expect(JSON.stringify(s1.bulgular)).not.toContain(hex(9, 'h'));
  });
});
