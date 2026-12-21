/**
 * Windows başlatıcı menüsü: STATİK tutarlılık denetimi (PowerShell çalıştırılmaz).
 * Menü numaraları benzersiz; her menü maddesi bir `switch` koluna ve var olan bir işleve bağlı; her işlev tanımlı;
 * başlıktaki `-Komut` listesiyle `switch ($Komut)` kolları birebir aynı; Node'a giden her komut cli.mjs'te var.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ARAC = new URL('../../scripts/apifootball/', import.meta.url).pathname;
const ps = readFileSync(join(ARAC, 'windows', 'baslat.ps1'), 'utf8');
const cli = readFileSync(join(ARAC, 'cli.mjs'), 'utf8');

const menuBlok = ps.slice(ps.indexOf('function Menu {'), ps.indexOf('# ---- giriş ----'));
const girisBlok = ps.slice(ps.indexOf('# ---- giriş ----'));
const menuMaddeleri = [...menuBlok.matchAll(/Yaz '\s*(\d+)\s{2}([^']*)'/g)].map((m) => ({ no: m[1]!, ad: m[2]! }));
const menuKollari = [...menuBlok.matchAll(/^\s*'(\d+)' \{ (.*) \}\s*$/gm)].map((m) => ({ no: m[1]!, govde: m[2]! }));
const islevler = new Set([...ps.matchAll(/^function ([A-Za-z0-9-]+)/gm)].map((m) => m[1]!));
const cliKomutlari = new Set([...cli.matchAll(/case '([a-z-]+)':/g)].map((m) => m[1]!));

describe('Windows menüsü (statik tutarlılık)', () => {
  it('menü numaraları benzersizdir ve 0-23 aralığında kesintisizdir (23 kulüp eşleşmesi onaylı düzeltme, 22 onaylı maliyet planı yürütücüsü, 21 sorgusuz tanı paketi, 20 gerçek isim modu anahtarı, 11 ek kulüp, 12 inceleme, 13 içe aktar, 14 kulüp ayarı, 15 yarışma türleri, 16 ayrılış denetimi, 17 düşük dakika denetimi, 18 CA/PA dağılımı, 19 pilot raporu)', () => {
    const numaralar = menuMaddeleri.map((m) => m.no);
    expect(new Set(numaralar).size).toBe(numaralar.length);
    expect(numaralar.map(Number).sort((a, b) => a - b)).toEqual(Array.from({ length: 24 }, (_, i) => i));
    expect(menuMaddeleri.find((m) => m.no === '20')!.ad).toContain('isim modunu');
    const ad = (no: string) => menuMaddeleri.find((m) => m.no === no)!.ad;
    expect(ad('11')).toContain('ek kulüp');
    expect(ad('12')).toContain('inceleme');
    expect(ad('13')).toContain('içe aktar');
    expect(ad('18')).toContain('CA/PA');
    expect(ad('19')).toContain('Pilot raporunu');
    expect(ad('21')).toContain('Tanı paketi');
    expect(ad('22')).toContain('Maliyet planını çalıştır');
    expect(ad('23')).toContain('Kulüp eşleşmesini düzelt');
  });

  it('her menü maddesinin bir switch kolu vardır ve tersi; kollar benzersizdir', () => {
    const kolNo = menuKollari.map((k) => k.no);
    expect(new Set(kolNo).size).toBe(kolNo.length);
    expect([...kolNo].sort()).toEqual(menuMaddeleri.map((m) => m.no).sort());
  });

  it('her menü kolu var olan bir işlevi çağırır (ya da çıkış)', () => {
    for (const k of menuKollari) {
      if (k.no === '0') { expect(k.govde).toBe('return'); continue; }
      const ad = /\(([A-Za-z0-9-]+)(?:[ )])/.exec(k.govde)?.[1] ?? /^([A-Za-z0-9-]+)/.exec(k.govde)?.[1];
      expect(ad, `menü ${k.no}`).toBeTruthy();
      expect(islevler.has(ad!), `menü ${k.no}: ${ad} tanımlı değil`).toBe(true);
    }
  });

  it('başlıktaki -Komut listesi ile switch ($Komut) kolları birebir aynıdır; her kol var olan işleve ya da Node komutuna bağlıdır', () => {
    const baslik = /#\s+-Komut: ([^\n]+)/.exec(ps)![1]!.split('|').map((x) => x.trim());
    const kollar = [...girisBlok.matchAll(/^\s*'([a-z-]+)' \{ (.*) \}\s*$/gm)].map((m) => ({ ad: m[1]!, govde: m[2]! }));
    expect(new Set(kollar.map((k) => k.ad)).size).toBe(kollar.length);
    expect(kollar.map((k) => k.ad).sort()).toEqual([...baslik].sort());
    for (const k of kollar) {
      const islev = /exit \(([A-Za-z0-9-]+)[ )]/.exec(k.govde)?.[1];
      if (islev && islev !== 'Node-Calistir') expect(islevler.has(islev), `-Komut ${k.ad}: ${islev}`).toBe(true);
    }
  });

  it('PowerShell\'den Node\'a giden her komut cli.mjs içinde bir kola sahiptir', () => {
    const gidenler = new Set([...ps.matchAll(/@\('([a-z][a-z-]*)'/g)].map((m) => m[1]!));
    expect(gidenler.size).toBeGreaterThan(8);
    for (const g of gidenler) expect(cliKomutlari.has(g), `cli.mjs: '${g}' kolu yok`).toBe(true);
  });

  it('menü 22 sorgu atabilir: anahtar ister (Node-Calistir varsayılanı) ve her zaman --calistir ile Node\'un onay ifadesi sorusuna gider', () => {
    expect(ps).toMatch(/function Plan-Calistir-Calistir[\s\S]*?'--calistir'[\s\S]*?return \(Node-Calistir \$arg\)/);
    expect(ps).toContain("'plan-calistir' { exit (Plan-Calistir-Calistir) }");
  });

  it('menü 23 sorgusuzdur (anahtar istemez), Node\'a yalnız kulup-duzelt gider; -Komut kulup-duzelt de aynı işlevi çağırır', () => {
    expect(ps).toMatch(/function Kulup-Duzelt-Calistir[\s\S]*?return \(Node-Calistir @\('kulup-duzelt'\) \$false\)/);
    expect(ps).toContain("'23' { [void](Kulup-Duzelt-Calistir) }");
    expect(ps).toContain("'kulup-duzelt' { exit (Kulup-Duzelt-Calistir) }");
  });

  it('sorgu atan lig-turleri menüsü anahtar ister (Node-Calistir varsayılanı), sorgusuz incelemeler istemez', () => {
    expect(ps).toMatch(/function Lig-Turleri-Calistir[\s\S]*?Node-Calistir @\('lig-turleri'\)\)/);
    expect(ps).toContain("Node-Calistir @('kulup-inceleme') $false");
  });
});
