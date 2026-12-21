/**
 * Gerçek tam ad (firstname + lastname) ve karakter onarımı. SENTETİK/uydurma adlar; gerçek kişi adı yoktur.
 * Denetlenenler: kısaltmalı adın "bilinen ad" biçimine çevrilmesi (çok adlı/çok soyadlı), ortak ad (tek sözcük) kuralı, elle düzeltme dosyası,
 * HTML varlıkları, UTF-8→Latin-1 bozulması, NFC, apostrof/tire, 60 karakter sınırı ve güven eşiği (≥ 0,80) aynen, `plan --isim` isteğe bağlı kalemi.
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { playerKey } from '../../src/engine/datapack/localCalibration';
import { validateNamePack } from '../../src/engine/names/namePack';
import { gecici, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const KOK = new URL('../../', import.meta.url).pathname;
const yaz = (p: string, v: unknown) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v)); };
/** UTF-8 baytlarını Windows-1252 sanıp yeniden kodlar (gerçek bozulmanın aynısı). */
const bozar = (s: string) => {
  const ters: Record<number, number> = { 0x20ac: 0x80, 0x201a: 0x82, 0x0192: 0x83, 0x201e: 0x84, 0x2026: 0x85, 0x2020: 0x86, 0x2021: 0x87, 0x02c6: 0x88, 0x2030: 0x89, 0x0160: 0x8a, 0x2039: 0x8b, 0x0152: 0x8c, 0x017d: 0x8e, 0x2018: 0x91, 0x2019: 0x92, 0x201c: 0x93, 0x201d: 0x94, 0x2022: 0x95, 0x2013: 0x96, 0x2014: 0x97, 0x02dc: 0x98, 0x2122: 0x99, 0x0161: 0x9a, 0x203a: 0x9b, 0x0153: 0x9c, 0x017e: 0x9e, 0x0178: 0x9f };
  const cp1252 = new Map(Object.entries(ters).map(([u, b]) => [b, Number(u)]));
  return [...Buffer.from(s, 'utf8')].map((b) => String.fromCharCode(cp1252.get(b) ?? b)).join('');
};

describe('karakter onarımı (metin.mjs)', () => {
  it('HTML varlıkları çözülür (adlandırılmış, onlu, onaltılı, çift kodlu); tanınmayan varlık ve düz & dokunulmaz', async () => {
    const m = await yukle('metin');
    expect(m.varlikCoz("N&apos;Zola")).toBe("N'Zola");
    expect(m.varlikCoz('Ab &amp; Cd')).toBe('Ab & Cd');
    expect(m.varlikCoz('&#39;x&#x27;')).toBe("'x'");
    expect(m.varlikCoz('Jos&eacute; &Ccedil;a&#287;lar &ouml;')).toBe('José Çağlar ö');
    expect(m.varlikCoz('&amp;apos;')).toBe("'");
    expect(m.varlikCoz('R&D &bilinmeyen; a&b')).toBe('R&D &bilinmeyen; a&b');
    expect(m.varlikCoz('&#99999999;')).toBe('&#99999999;');
  });

  it('mojibake: Türkçe ve yabancı harfler onarılır; doğru metne ve belirsiz parçaya dokunulmaz', async () => {
    const m = await yukle('metin');
    for (const s of ['Çağvel Söymaçü', 'Ağbaoğlu İsmir Şahmen Ünel', 'ç ğ ı İ ö ş ü Ç Ğ Ö Ş Ü', 'Joãu Ramelhão', 'Sørvensen Ødegren', 'Ćovič Łukmas Đorna', "N'Zola Saint-Mavrin", 'Zoë Mäller-Lündenfeld']) {
      expect(m.mojibakeOnar(bozar(s)), s).toBe(s);
      expect(m.mojibakeOnar(s), `${s} (zaten doğru)`).toBe(s);
    }
    expect(bozar('ş')).toBe('ÅŸ');
    expect(bozar('ı')).toBe('Ä±');
    expect(bozar('ç')).toBe('Ã§');
    expect(m.mojibakeOnar('Ã§aÄŸlar')).toBe('çağlar');
    // çift bozulma
    expect(m.mojibakeOnar(bozar(bozar('şahin')))).toBe('şahin');
    // yalnız tek başına aksanlı harf (geçerli UTF-8 oluşturmayan dizi): dokunulmaz
    expect(m.mojibakeOnar('Ã')).toBe('Ã');
    expect(m.mojibakeOnar('Ãx')).toBe('Ãx');
    expect(m.mojibakeOnar('Ångström')).toBe('Ångström');
  });

  it('adTemizle: varlık + mojibake + NFC + boşluk/yön karakteri; bozuk karakter (U+FFFD) ya da boş → null; kırpma yok', async () => {
    const m = await yukle('metin');
    expect(m.adTemizle('Ça\u011Flar'.normalize('NFD'))).toBe('Çağlar'); // NFD → NFC
    expect(m.adTemizle('  Ab\u200E  \u00A0Cd\t')).toBe('Ab Cd');
    expect(m.adTemizle('x\uFFFDy')).toBeNull();
    expect(m.adTemizle('   ')).toBeNull();
    expect(m.adTemizle(5)).toBeNull();
    expect(m.adTemizle('Ã§aÄŸlar &amp; Åžahin')).toBe('çağlar & Şahin');
    expect(m.adTemizle('a'.repeat(200))).toHaveLength(200);
  });

  it('BOM: jsonOkuBom BOM\'lu dosyayı okur', async () => {
    const m = await yukle('metin');
    const kl = gecici();
    yaz(join(kl, 'a.json'), `\uFEFF${JSON.stringify({ x: 'Çağvel' })}`);
    expect(m.jsonOkuBom(join(kl, 'a.json'))).toEqual({ x: 'Çağvel' });
    expect(m.jsonOkuBom(join(kl, 'yok.json'), 7)).toBe(7);
  });
});

describe('adSoyad: firstname + lastname + name → bilinen tam ad', () => {
  const ad = async () => (await yukle('isim-paketi')).adSoyad as (x: any) => any;
  it('çok adlı ve çok soyadlı: baş harfi uyan verilen ad + name\'de geçen soyad parçası', async () => {
    const f = await ad();
    expect(f({ name: 'A. Bcd', first: 'Xavi Ader', last: 'Bcd Efg' })).toEqual({ ad: 'Ader', soyad: 'Bcd' });
    expect(f({ name: 'V. Ozinrak', first: 'Vedor Jam', last: 'Ozinrak' })).toEqual({ ad: 'Vedor', soyad: 'Ozinrak' });
    expect(f({ name: 'E. E. Soyad', first: 'Ali Emre Ece', last: 'Soyad' })).toEqual({ ad: 'Emre', soyad: 'Soyad' });
    // soyad parçacığı korunur
    expect(f({ name: 'K. Dijka', first: 'Karel', last: 'van Dijka' })).toEqual({ ad: 'Karel', soyad: 'van Dijka' });
    expect(f({ name: 'L. De Bruna', first: 'Lev', last: 'De Bruna' })).toEqual({ ad: 'Lev', soyad: 'De Bruna' });
    // tireli bileşik soyad bütün alınır
    expect(f({ name: 'M. Rovak', first: 'Marek', last: 'Rovak-Tolun' })).toEqual({ ad: 'Marek', soyad: 'Rovak-Tolun' });
  });

  it('apostrof, tire, aksan ve yabancı harfler korunur; baş harf aksan farkını tolere eder', async () => {
    const f = await ad();
    expect(f({ name: "N. Kandro", first: "N'Zola", last: 'Kandro' })).toEqual({ ad: "N'Zola", soyad: 'Kandro' });
    expect(f({ name: 'Ç. Söymaçü', first: 'Çağvel Ali', last: 'Söymaçü' })).toEqual({ ad: 'Çağvel', soyad: 'Söymaçü' });
    expect(f({ name: 'İ. Gündoğdu', first: 'İlka Yusuf', last: 'Gündoğdu' })).toEqual({ ad: 'İlka', soyad: 'Gündoğdu' });
    expect(f({ name: 'O. Ødeg', first: 'Øyvind Aksel', last: 'Ødeg' })).toEqual({ ad: 'Øyvind', soyad: 'Ødeg' });
    expect(f({ name: 'J. Ćosa', first: 'João Marko', last: 'Ćosa-Łuka' })).toEqual({ ad: 'João', soyad: 'Ćosa-Łuka' });
    expect(f({ name: 'J. Sa', first: 'Jos&eacute;', last: 'Sa&apos;n' }).ad).toBe('José');
  });

  it('bozuk kodlanmış girdi onarılır; onarılamayan (U+FFFD) YAZILMAZ', async () => {
    const f = await ad();
    expect(f({ name: bozar('Ç. Söymaçü'), first: bozar('Çağvel Ali'), last: bozar('Söymaçü') })).toEqual({ ad: 'Çağvel', soyad: 'Söymaçü' });
    expect(f({ name: 'A. B\uFFFDc', first: 'Ali', last: 'B\uFFFDc' })).toEqual({ neden: 'bozuk-karakter' });
  });

  it('tam ad (kısaltmasız) aynen korunur; soyad sınırı lastname\'e göre', async () => {
    const f = await ad();
    expect(f({ name: 'Lukas Perkal', first: 'Lukas Dane', last: 'Perkal' })).toEqual({ ad: 'Lukas', soyad: 'Perkal' });
    expect(f({ name: 'Marek van Basta', first: 'Marek', last: 'van Basta' })).toEqual({ ad: 'Marek', soyad: 'van Basta' });
    expect(f({ name: 'Ab Cd', first: null, last: null })).toEqual({ ad: 'Ab', soyad: 'Cd' }); // firstname/lastname yoksa da tam ad
  });

  it('tek sözcüklü ad (soyadın parçası değil): boş ad + sözcük soyadda (uydurma yok); soyadın tek sözcük hâli "Ad Soyad" olur; kısaltma yazılmaz', async () => {
    const f = await ad();
    expect(f({ name: 'Fredo', first: 'Frederik Rodan', last: 'Santal' })).toEqual({ ad: '', soyad: 'Fredo', tek: true });
    expect(f({ name: 'Frederik', first: 'Frederik Rodan', last: 'Santal' })).toEqual({ ad: '', soyad: 'Frederik', tek: true });
    expect(f({ name: 'Ozinrak', first: 'Vedor Jam', last: 'Ozinrak' })).toEqual({ ad: 'Vedor', soyad: 'Ozinrak' });
    expect(f({ name: 'Fredo', first: null, last: null })).toEqual({ ad: '', soyad: 'Fredo', tek: true });
    expect(f({ name: 'F.', first: 'Frederik', last: 'Santal' })).toEqual({ neden: 'kisaltmali' });
    expect(f({ name: bozar('Çağvel'), first: null, last: null })).toEqual({ ad: '', soyad: 'Çağvel', tek: true });
  });

  it('kısaltmalı ad ama firstname/lastname yok ya da kısaltmalı: YAZILMAZ (ad uydurulmaz); uyuşmazlıkta API\'nin resmî ad+soyadı aynen', async () => {
    const f = await ad();
    expect(f({ name: 'A. Bcd', first: null, last: null })).toEqual({ neden: 'kisaltmali' });
    expect(f({ name: 'A. Bcd', first: 'A.', last: 'Bcd' })).toEqual({ neden: 'kisaltmali' });
    expect(f({ name: 'A. Bcd', first: 'Ali', last: null })).toEqual({ neden: 'kisaltmali' });
    // baş harf uyuşmuyor: API'nin kendi alanları (uydurma yok)
    expect(f({ name: 'J. Smit', first: 'Robert', last: 'Smit' })).toMatchObject({ ad: 'Robert', soyad: 'Smit', resmi: true });
    expect(f({ name: null, first: null, last: null })).toEqual({ neden: 'ad-yok' });
  });

  it('60 karakter sınırı: uzun ad KIRPILMAZ, atlanır', async () => {
    const f = await ad();
    const uzun = 'Uzunadlar'.repeat(8);
    expect(f({ name: 'U. Soyadx', first: uzun, last: 'Soyadx' })).toEqual({ neden: 'gecersiz-ya-da-uzun' });
    const tam = 'x'.repeat(59);
    expect(f({ name: 'X. Soyadx', first: tam, last: 'Soyadx' })).toEqual({ ad: tam, soyad: 'Soyadx' });
  });

  it('gorunenAd: raporlar için "Ad Soyad" ya da null', async () => {
    const m = await yukle('isim-paketi');
    expect(m.gorunenAd({ name: 'V. Ozinrak', first: 'Vedor Jam', last: 'Ozinrak' })).toBe('Vedor Ozinrak');
    expect(m.gorunenAd({ name: 'Fredo', first: null, last: null })).toBe('Fredo'); // tek sözcüklü ad: başta boşluk yok
    expect(m.gorunenAd({ name: 'F.', first: null, last: null })).toBeNull(); // kısaltma tam ad değildir
    expect(m.gorunenAd({ name: 'Fredo', first: 'Frederik Rodan', last: 'Santal' })).toBe('Fredo');
    expect(m.tamAd({ ad: '', soyad: 'Tek' })).toBe('Tek');
    expect(m.kisiKaydi({ ad: '', soyad: 'Tek' })).toEqual({ soyad: 'Tek' });
    expect(m.kisiKaydi({ ad: 'Ad', soyad: 'Soyad' })).toEqual({ ad: 'Ad', soyad: 'Soyad' });
  });
});

// --- paket düzeyinde: ham veriden isimler-elle.json'a ---

function dunyaKur(klasor: string, oyuncular: { key: string; apiId: number; guven: number; name: string; first: string | null; last: string | null }[]) {
  const dok = { format: 'td-oyun-paketi-dok', startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, nations: [{ code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: [{ key: 'TUR|1|Klub Alfa', name: 'Klub Alfa', city: 'Sehir', rep: 5000, players: oyuncular.map((o) => ({ key: o.key, first: 'Oyun', last: o.key, line: 'M', born: 2000, bd: '01-01', nat: 'TUR', game: null })) }] }] }] };
  yaz(join(klasor, 'oyun-paketi.json'), dok);
  yaz(join(klasor, 'kimlik-tablosu.json'), { surum: 1, kulupler: { 'TUR|1|Klub Alfa': { anahtar: 'TUR|1|Klub Alfa', ulkeKodu: 'TUR', kademe: 1, paketKulup: 'Klub Alfa', apiTakimId: 11, apiAd: 'x', ligId: 1001, durum: 'dogrulandi', kaynak: 'oto', kilitli: false, onaylar: ['sehir'] } } });
  const kayit = { istek: { endpoint: 'players', params: { team: 11, season: 2025, page: 1 } }, alindi: '2026-01-01T00:00:00.000Z', results: 1, paging: null, errors: [], response: oyuncular.map((o) => ({ player: { id: o.apiId, name: o.name, firstname: o.first, lastname: o.last }, statistics: [] })) };
  yaz(join(klasor, 'ham', 'players', 'team=11&season=2025&page=1.json'), kayit);
  yaz(join(klasor, 'esleme.json'), { surum: 2, oyuncular: oyuncular.map((o) => ({ oyunKimlik: o.key, apiId: o.apiId, guven: o.guven })) });
  yaz(join(klasor, 'ligler.json'), { surum: 2, ligler: [] });
}

describe('isim paketi: tam ad, elle düzeltme ve karakterler uçtan uca', () => {
  const O = [
    { key: 'p1', apiId: 1, guven: 0.95, name: 'V. Ozinrak', first: 'Vedor Jam', last: 'Ozinrak' },
    { key: 'p2', apiId: 2, guven: 0.95, name: bozar('Ç. Söymaçü'), first: bozar('Çağvel Ali'), last: bozar('Söymaçü') },
    { key: 'p3', apiId: 3, guven: 0.95, name: 'N. Kandro', first: 'N&apos;Zola', last: 'Kandro' },
    { key: 'p4', apiId: 4, guven: 0.95, name: 'Fredo', first: 'Frederik Rodan', last: 'Santal' },
    { key: 'p5', apiId: 5, guven: 0.79, name: 'Z. Dusuk', first: 'Zeki', last: 'Dusuk' }, // eşik altı
    { key: 'p6', apiId: 6, guven: 0.8, name: 'A. Bcd', first: 'Xavi Ader', last: 'Bcd Efg' }, // tam eşik: kabul
    { key: 'p7', apiId: 7, guven: 0.95, name: 'Ø. Ødeg', first: 'Øyvind', last: 'Ødeg' },
  ];
  async function uret(elle?: unknown) {
    const kl = gecici(); const isim = gecici();
    dunyaKur(kl, O);
    if (elle !== undefined) yaz(join(kl, 'isimler-elle.json'), typeof elle === 'string' ? elle : `\uFEFF${JSON.stringify(elle)}`);
    const m = await yukle('isim-paketi');
    const env = { API_FOOTBALL_DIR: kl, API_FOOTBALL_ISIM: isim };
    const r = m.isimUret({ env, simdi: () => Date.UTC(2026, 11, 18, 12) });
    return { r, paket: JSON.parse(readFileSync(r.dosya, 'utf8')) as any, kl, isim };
  }

  it('API firstname/lastname ile tam ad yazılır; bozuk kodlama ve varlıklar onarılır; güven 0,80 eşiği aynen; motor doğrulayıcısı hepsini kabul eder', async () => {
    const { paket, r } = await uret();
    const o = paket.oyuncular;
    expect(o[`h${playerKeyHash('p1')}`]).toEqual({ ad: 'Vedor', soyad: 'Ozinrak', tam: 'Vedor Jam Ozinrak' }); // V8.1: resmi tam ad (`tam`) bilinen addan farklıysa yazılır
    expect(o[`h${playerKeyHash('p2')}`]).toEqual({ ad: 'Çağvel', soyad: 'Söymaçü', tam: 'Çağvel Ali Söymaçü' });
    expect(o[`h${playerKeyHash('p3')}`]).toEqual({ ad: "N'Zola", soyad: 'Kandro' });
    expect(o[`h${playerKeyHash('p6')}`]).toEqual({ ad: 'Ader', soyad: 'Bcd', tam: 'Xavi Ader Bcd Efg' });
    expect(o[`h${playerKeyHash('p7')}`]).toEqual({ ad: 'Øyvind', soyad: 'Ødeg' });
    expect(o[playerKey('p5')]).toBeUndefined(); // 0,79 < 0,80
    expect(o[playerKey('p4')]).toEqual({ soyad: 'Fredo', tam: 'Frederik Rodan Santal' }); // tek sözcüklü ad: `ad` alanı yok; resmi tam ad `tam`da
    expect(r.ozet.oyuncu.nedenler['ortak-ad']).toBeUndefined();
    expect(r.ozet.oyuncu.tekSozcuk).toBe(1);
    expect(r.ozet.oyuncu.nedenler['guven-dusuk']).toBe(1);
    const { counts } = validateNamePack(paket);
    expect(counts.skipped).toBe(0);
    // V8.1: resmi uzun ad yalnız `tam` alanında; ad/soyad (bilinen ad) tek sözcük kalır; rapor CSV'sinde ad sütunu bilinen addır
    const rapor = readFileSync(r.rapor, 'utf8');
    expect(rapor).toContain('Fredo');
    expect(rapor).not.toContain('Frederik');
  });

  it('isimler-elle.json (BOM\'lu): ortak ad ve düzeltme; yalnız eşleşmiş (güven ≥ 0,80) oyuncuya uygulanır; geçersiz değer atlanır', async () => {
    const { paket, r } = await uret({ p4: { ad: 'Frederik', soyad: 'Santal' }, 'api:1': 'Vedor Ozinrak Jr', p5: 'Zeki Dusuk', p2: 'Tek', p3: 7 });
    const o = paket.oyuncular;
    expect(o[playerKey('p4')]).toEqual({ ad: 'Frederik', soyad: 'Santal' });
    expect(o[playerKey('p1')]).toEqual({ ad: 'Vedor Ozinrak', soyad: 'Jr' }); // dize: son sözcük soyad (açık biçim: {"ad","soyad"})
    expect(o[playerKey('p5')]).toBeUndefined(); // eşleşme güveni düşük: elle ad da yazılmaz
    expect(o[playerKey('p2')]).toEqual({ soyad: 'Tek' }); // elle tek sözcük = tek sözcüklü ad
    expect(o[playerKey('p3')]).toBeUndefined(); // geçersiz elle değer (sayı): oyuncu yazılmaz
    expect(r.ozet.oyuncu.nedenler['elle-ad-gecersiz']).toBe(1);
    expect(r.ozet.oyuncu.elle).toBe(3);
    expect(validateNamePack(paket).counts.skipped).toBe(0); // `ad` alanı olmayan kayıt motor doğrulayıcısından geçer
  });

  it('isimler-elle.json yoksa/bozuksa isim paketi yine üretilir', async () => {
    const { paket } = await uret('{bozuk json');
    expect(Object.keys(paket.oyuncular).length).toBeGreaterThan(0);
  });

  it('isim paketi dosyası NFC ve geçerli UTF-8 yazılır; zip-yap isimler-elle.json dosyasını içermez', async () => {
    const { r } = await uret({ p4: { ad: 'Fre\u0306derik', soyad: 'Santal' } });
    const metin = readFileSync(r.dosya, 'utf8');
    expect(metin).toBe(metin.normalize('NFC'));
    expect(metin).not.toContain('\uFFFD');
    const zy = readFileSync(join(KOK, 'scripts/apifootball/zip-yap.mjs'), 'utf8');
    expect(zy).not.toContain('isimler-elle');
  });

  it('plan --isim: ulusal kupa adayı İSTEĞE BAĞLI kalem olarak ayrı gösterilir ve toplama katılmaz; isim komutu sorgu atmaz', async () => {
    const kl = gecici(); const isim = gecici();
    dunyaKur(kl, O);
    // kulübü olmayan "hafif" ülkeler sayıma katılmaz; kulübü olan ve listesi diskte olmayan ülke 1
    const dok = JSON.parse(readFileSync(join(kl, 'oyun-paketi.json'), 'utf8'));
    for (let i = 0; i < 40; i++) dok.nations.push({ code: `H${String(i).padStart(2, '0')}`, name: `Hafif ${i}`, wealth: 1, leagues: [{ tier: 0, name: 'x', clubs: [] }] });
    yaz(join(kl, 'oyun-paketi.json'), dok);
    const m = await yukle('isim-paketi');
    const p = m.isimPlani({ env: { API_FOOTBALL_DIR: kl, API_FOOTBALL_ISIM: isim } });
    const istege = p.kalemler.filter((x: any) => x.istege);
    expect(istege).toHaveLength(1);
    expect(istege[0].adet).toBe(1); // 41 ülkeden yalnız kulübü olan 1'i
    expect(p.envanter.kulupsuzUlke).toBe(40);
    expect(p.alt).toBeLessThanOrEqual(p.ust);
    expect(p.ust).toBe(p.kalemler.filter((x: any) => !x.istege).reduce((s: number, x: any) => s + x.ust, 0));
    const metin = m.isimPlanMetni(p);
    expect(metin).toContain('İsteğe bağlı');
    expect(metin).toContain('kendisi hiçbir sorgu atmaz');
    expect(metin).toMatch(/Toplam: \d+–\d+ sorgu \(yalnız gerekli kalemler/);
  });
});

function playerKeyHash(k: string) { return playerKey(k).slice(1); }

describe('başlatıcı ve CLI bağlantıları (statik)', () => {
  it('baslat.ps1: UTF-8 giriş/çıkış ve kod sayfası 65001; kulüp inceleme menüsü; baslat.cmd chcp 65001', () => {
    const ps = readFileSync(join(KOK, 'scripts/apifootball/windows/baslat.ps1'), 'utf8');
    expect(ps).toContain('[Console]::OutputEncoding = [System.Text.Encoding]::UTF8');
    expect(ps).toContain('[Console]::InputEncoding = [System.Text.Encoding]::UTF8');
    expect(ps).toMatch(/chcp\.com"? 65001/);
    expect(ps).toContain("Node-Calistir @('kulup-inceleme') $false");
    expect(ps).toContain("'kulup-ice-aktar', $yolu");
    expect(ps).toContain("'kulup-ice-aktar' { exit (Kulup-Ice-Aktar) }");
    expect(readFileSync(join(KOK, 'scripts/apifootball/windows/baslat.cmd'), 'utf8')).toContain('chcp 65001');
    const cli = readFileSync(join(KOK, 'scripts/apifootball/cli.mjs'), 'utf8');
    expect(cli).toContain("case 'kulup-inceleme'");
    expect(cli).toContain("case 'kulup-ice-aktar'");
  });
});
