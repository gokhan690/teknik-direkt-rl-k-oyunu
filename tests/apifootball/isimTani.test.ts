/**
 * V8.1 paket tanıları (SENTETİK; bütün adlar uydurmadır; SORGU YOK): pakete girmeyen kulüplerin neden kodları ve çözüm planı, hoca kök neden CSV'si,
 * lig/kupa tanı satırları, `tam` (resmi tam ad) alanı, menü 9 özeti ve motor doğrulayıcısından geçiş.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clubKey, playerKey } from '../../src/engine/datapack/localCalibration';
import { validateNamePack } from '../../src/engine/names/namePack';
import { YASAK_DOSYA_ADI } from '../veri/distTarama';
import { gecici, yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const yazJson = (p: string, v: unknown) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, JSON.stringify(v)); };
const yanit = (response: unknown[]) => ({ response, results: response.length, paging: { current: 1, total: 1 } });
const oyuncu = (key: string) => ({ key, first: 'Oyun', last: key, line: 'M', born: 2000, bd: '01-01', nat: 'TUR', game: null });
const kulupDok = (ad: string, oy: string[]) => ({ key: `TUR|1|${ad}`, name: ad, city: 'Sehir', rep: 5000, players: oy.map(oyuncu) });
const takim = (id: number, ad: string) => ({ team: { id, name: ad, code: null, country: 'Turkey' }, venue: {} });
const hoca = (id: number, ad: string, kariyer: [number, string, string | null][]) => ({ id, name: `${ad[0]}. Sentsoyad${id}`, firstname: ad, lastname: `Sentsoyad${id}`, career: kariyer.map(([t, s, e]) => ({ team: { id: t, name: 'x' }, start: s, end: e })) });
const kayit = (ad: string, takimId: number | null, ek: any = {}) => [`TUR|1|${ad}`, { anahtar: `TUR|1|${ad}`, ulkeKodu: 'TUR', kademe: 1, paketKulup: ad, apiTakimId: takimId, apiAd: takimId ? `Api ${ad}` : null, ligId: 1001, durum: 'dogrulandi', kaynak: 'ligler.json', kilitli: false, onaylar: [], kanit: { ad: 1, sehir: null, ulke: null, kurulus: null, kadro: null, gecmisLig: null }, ...ek }];

/** 8 kulüp: A onaylı + hoca kök nedeni; B..F zayıf kanıt (farklı nedenler); G kullanıcı onaylı; H lig bağlamıyla kabul. */
async function dunya(klasor: string) {
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  const adlar = ['Klub A', 'Klub B', 'Klub C', 'Klub D', 'Klub E', 'Klub F', 'Klub G', 'Klub H'];
  const dok = { format: 'td-oyun-paketi-dok', startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, nations: [
    { code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: adlar.map((a, i) => kulupDok(a, i === 0 ? ['a1', 'a2'] : [`x${i}`])) }] },
    { code: 'ZZZ', name: 'Bilinmeyen', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: [{ key: 'ZZZ|1|Klub Z', name: 'Klub Z', city: 'S', rep: 1, players: [oyuncu('z1')] }] }] },
  ] };
  yazJson(join(klasor, 'oyun-paketi.json'), dok);
  const zayif = (ad: string, id: number | null, ek: any = {}) => kayit(ad, id, ek);
  yazJson(join(klasor, 'kimlik-tablosu.json'), { surum: 1, kulupler: Object.fromEntries([
    kayit('Klub A', 11, { kaynak: 'oto', onaylar: ['sehir'] }),
    zayif('Klub B', 12), // takım kaydı (teams) diskte yok
    zayif('Klub C', 13), // lig takım listesinde yok
    zayif('Klub D', 14, { kanit: { ad: 0.5, sehir: null, ulke: null, kurulus: null, kadro: null, gecmisLig: null } }), // ad düşük (API adı çok farklı)
    zayif('Klub E', 15, { ligId: null }), // lig kimliği yok
    zayif('Klub F', 16, { kanit: { ad: 1, sehir: 0.2, ulke: null, kurulus: null, kadro: null, gecmisLig: null } }), // şehir çelişkisi
    kayit('Klub G', 17, { kaynak: 'elle', kilitli: true, onaylar: [], neden: 'elle' }), // kullanıcı onayı
    zayif('Klub H', 18), // lig bağlamıyla kabul
  ]) });
  yazJson(join(klasor, 'ligler.json'), { surum: 2, ligler: [{ ulke: 'Turkey', kod: 'TUR', kademe: 1, apiId: 1001, apiAd: 'Gerclig Bir', durum: 'dogrulandi', oran: 0.9, anahtar: 'TUR-1' }] });
  // Takım kayıtları: 12 (B) YOK. Lig 1001 takım listesinde 13 (C) YOK.
  depo.hamYaz('teams', { league: 1001, season: 2025 }, yanit([takim(11, 'Gerckulup Alfa'), takim(14, 'Zzzz Yyyy'), takim(15, 'Gerckulup Epsilon'), takim(16, 'Gerckulup Zeta'), takim(17, 'Gerckulup Eta'), takim(18, 'Klub H')]));
  depo.hamYaz('teams', { id: 13 }, yanit([takim(13, 'Klub C')]));
  depo.hamYaz('teams', { id: 12 + 100 }, yanit([takim(112, 'Baska')]));
  depo.hamYaz('leagues', { country: 'Turkey' }, yanit([
    { league: { id: 1001, name: 'Gerclig Bir', type: 'League' }, country: { name: 'Turkey' }, seasons: [{ year: 2025, start: '2025-08-01', end: '2026-05-30' }] },
    { league: { id: 206, name: 'Gerckupa Ulusal', type: 'Cup' }, country: { name: 'Turkey' }, seasons: [{ year: 2025, start: '2025-08-01', end: '2026-05-30' }] },
    { league: { id: 551, name: 'Gerckupa Super', type: 'Cup' }, country: { name: 'Turkey' }, seasons: [{ year: 2025, start: '2026-08-01', end: '2026-08-02' }] },
  ]));
  // Hocalar (A takımı 11): eski hocanın bitişsiz satırı + güncel hoca. Tam ad için firstname/lastname uzun.
  depo.hamYaz('coachs', { team: 11 }, yanit([
    hoca(1, 'Eskiad', [[11, '2015-07', '2017-05']]),
    hoca(2, 'Issizad', [[11, '2019-01', null]]),
    { id: 3, name: 'G. Guncelsoyad', firstname: 'Guncelad Ikinciad', lastname: 'Guncelsoyad', career: [{ team: { id: 11, name: 'x' }, start: '2023-06', end: null }] },
  ]));
  depo.hamYaz('players', { team: 11, season: 2025, page: 1 }, yanit([
    { player: { id: 9001, name: 'Fredo', firstname: 'Frederik Rodan', lastname: 'Santalsoyad' }, statistics: [] },
    { player: { id: 9002, name: 'Ab Cdefsoyad', firstname: 'Abel Ghijk', lastname: 'Cdefsoyad' }, statistics: [] },
  ]));
  yazJson(join(klasor, 'esleme.json'), { surum: 2, oyuncular: [{ oyunKimlik: 'a1', apiId: 9001, guven: 0.95 }, { oyunKimlik: 'a2', apiId: 9002, guven: 0.95 }] });
  return { klasor };
}

async function uret() {
  const k = gecici(); const i = gecici();
  await dunya(k);
  const m = await yukle('isim-paketi');
  const env = { API_FOOTBALL_DIR: k, API_FOOTBALL_ISIM: i };
  const r = m.isimUret({ env, simdi: () => Date.UTC(2026, 11, 20, 12) });
  return { m, r, i, paket: JSON.parse(readFileSync(r.dosya, 'utf8')) as any };
}
const csv = async (yolu: string) => { const { csvOku } = await yukle('metin'); const o = csvOku(readFileSync(yolu, 'utf8')); return o.satirlar.map((s: string[]) => Object.fromEntries(o.baslik.map((b: string, j: number) => [b, s[j]]))) as Record<string, string>[]; };

describe('kulüp tanısı: pakete girmeyen kulüpler (12 kulübün nedeni ayrı ayrı)', () => {
  it('her zayıf kanıt kulübü kodlu nedenle ve çözüm planıyla listelenir; kullanıcı onaylı ve lig bağlamlı kulüp girer', async () => {
    const { r, paket, i } = await uret();
    const kl = (ad: string) => clubKey('TUR', ad);
    expect(paket.kulupler[kl('Klub A')]).toBeDefined();
    expect(paket.kulupler[kl('Klub H')]).toBeDefined(); // yapısal lig bağlamıyla kabul (zayıf kanıt ama ölçütlerin hepsi sağlandı)
    expect(paket.kulupler[kl('Klub G')]).toBeDefined(); // kullanıcı onayı (elle, kilitli) bağımsız onay yerine geçer
    for (const ad of ['Klub B', 'Klub C', 'Klub D', 'Klub E', 'Klub F']) expect(paket.kulupler[kl(ad)], ad).toBeUndefined();
    const satir = await csv(join(i, 'gercek-isimler-kulup-tani.csv'));
    const harita = Object.fromEntries(satir.map((x) => [x.kurgusal_ad, x]));
    expect(Object.keys(harita).sort()).toEqual(['Klub B', 'Klub C', 'Klub D', 'Klub E', 'Klub F', 'Klub Z'].sort());
    expect(harita['Klub B']).toMatchObject({ neden: 'zayif-kanit', engelleyen_kodlar: expect.stringContaining('takim-kaydi-yok'), tahmini_sorgu: '2' }); // teams?id (takım kaydı + şehir/kuruluş kanıtı: aynı sorgu bir kez) + players/squads?team (kadro kanıtı)
    expect(harita['Klub B'].uc_nokta).toContain('teams?id=12');
    expect(harita['Klub B'].uc_nokta).toContain('players/squads?team=12');
    expect(harita['Klub C'].engelleyen_kodlar).toContain('lig-listesinde-yok');
    expect(harita['Klub C'].uc_nokta).toContain('teams?league=1001&season=');
    expect(harita['Klub D'].engelleyen_kodlar).toContain('ad-dusuk');
    expect(harita['Klub D'].tahmini_sorgu).toBe('2'); // ad çakışması sorguyla değil elle onayla çözülür; bağımsız onay (şehir/kadro) için teams?id + players/squads?team
    expect(harita['Klub D'].sorgusuz_yol).toContain('elle onay');
    expect(harita['Klub E'].engelleyen_kodlar).toContain('lig-kimligi-yok');
    expect(harita['Klub F'].engelleyen_kodlar).toContain('sehir-celiski');
    expect(harita['Klub F'].sorgusuz_yol).toContain('çelişki');
    expect(harita['Klub Z']).toMatchObject({ neden: 'kimlik-tablosunda-yok', tahmini_sorgu: '0' });
    for (const x of satir) { expect(x.kullanici_onayli).toBe('hayir'); expect(x.cozum_icin_gereken).not.toBe(''); }
    expect(r.ozet.kulup.nedenler).toMatchObject({ 'zayif-kanit': 5, 'kimlik-tablosunda-yok': 1 });
  });
  it('otomatik/zayıf öneri onay SAYILMAZ; yalnız kilitli elle kayıt sayılır', async () => {
    const m = await yukle('isim-kulup');
    expect(m.kullaniciOnayliMi({ kaynak: 'elle', kilitli: true, durum: 'dogrulandi', apiTakimId: 5 })).toBe(true);
    expect(m.kullaniciOnayliMi({ kaynak: 'ligler.json', kilitli: false, durum: 'dogrulandi', apiTakimId: 5 })).toBe(false);
    expect(m.kullaniciOnayliMi({ kaynak: 'oto', kilitli: false, durum: 'dogrulandi', apiTakimId: 5 })).toBe(false);
    expect(m.kullaniciOnayliMi({ kaynak: 'elle', kilitli: false, durum: 'dogrulandi', apiTakimId: 5 })).toBe(false);
    // kabul ölçütü: elle kayıt onaylı, ligler.json + onaysız kayıt yapısal ölçüt olmadan reddedilir
    const g = { kayit: { kaynak: 'elle', kilitli: true, onaylar: [], apiTakimId: 5, kanit: null }, kod: 'TUR', kademe: 1, paketAd: 'Ab', ligKayit: null, takim: null, ligTakimlari: null, takimAdi: () => null, benzerlik: () => 0 };
    expect(m.kulupKabulOlcutu(g)).toMatchObject({ kabul: true, sinif: 'onayli' });
    expect(m.kulupKabulOlcutu({ ...g, kayit: { ...g.kayit, kaynak: 'ligler.json', kilitli: false } })).toMatchObject({ kabul: false });
  });
});

describe('hoca tanı CSV: kök neden teyidi', () => {
  it('kulüp başına eski/yeni kural aday sayısı, sınıf ve satır ayrıntısı; seçilen hoca resmi tam adla paketlenir', async () => {
    const { r, i, paket } = await uret();
    const satir = await csv(join(i, 'gercek-isimler-hoca-tani.csv'));
    const a = satir.filter((x) => x.paket_kulup_adi === 'Klub A');
    expect(a).toHaveLength(3);
    for (const x of a) expect(x).toMatchObject({ karar: 'yazildi', sinif: 'acik-uc-cozuldu', eski_kural_aday: '2', yeni_kural_aday: '1', tarih_kipi: 'baslangic', paket_tarihi: '2026-07-01' });
    expect(a.find((x) => x.hoca_id === '2')).toMatchObject({ satir_bitis: '', takim_kapanisi: '2023-06', satirda_gorevde: 'hayir', eski_kuralda_gorevde: 'evet' });
    expect(a.find((x) => x.hoca_id === '3')).toMatchObject({ satirda_gorevde: 'evet' });
    expect(satir.filter((x) => x.paket_kulup_adi === 'Klub B')[0]).toMatchObject({ karar: 'atlandi', neden: 'kulup-yazilmadi' });
    expect(paket.hocalar[clubKey('TUR', 'Klub A')]).toEqual({ ad: 'Guncelad', soyad: 'Guncelsoyad', tam: 'Guncelad Ikinciad Guncelsoyad' });
    expect(r.ozet.hoca).toMatchObject({ yazilan: 1, eskiBelirsiz: 1, sinif: { 'acik-uc-cozuldu': 1 } });
    expect(r.ozet.hoca.yeniBelirsiz ?? 0).toBe(0);
  });
});

describe('lig/kupa tanı CSV', () => {
  it('her kayıt için neden, aranan/bulunan kanıt, gereken sorgu ve tahmini sayı; yapısal aday YAZILMAZ ama gösterilir', async () => {
    const { i, paket } = await uret();
    const satir = await csv(join(i, 'gercek-isimler-lig-kupa-tani.csv'));
    const ulusal = satir.find((x) => x.anahtar === '0|TUR')!;
    const super_ = satir.find((x) => x.anahtar === '1|TUR')!;
    // katılım kanıtı (oyuncu istatistik satırı) olmadığı için yazılmaz; ama ülkede tek uzun / tek kısa kupa yapısal aday olarak yalnız önerilir
    expect(ulusal).toMatchObject({ tur: 'ulusal-kupa', durum: 'yazilmadi', neden: 'katilim-kaniti-yok', tahmini_sorgu_alt: '4', tahmini_sorgu_ust: '6' });
    expect(ulusal.yapisal_aday_yazilmaz).toContain('206');
    expect(super_.yapisal_aday_yazilmaz).toContain('551');
    expect(ulusal.aranan_ham_kayit).toContain('ham/players');
    expect(ulusal.uc_nokta).toContain('players?team');
    expect(paket.kupalar['0|TUR']).toBeUndefined();
    expect(paket.kupalar['1|TUR']).toBeUndefined();
    const lig = satir.find((x) => x.anahtar === 'TUR|1')!;
    expect(lig.tur).toBe('lig');
    expect(lig.aranan_ham_kayit).toContain('ham/leagues');
    expect(lig.durum).toBe('yazildi'); // ligler.json eski doğrulaması
    expect(lig.tahmini_sorgu_ust).toBe('0');
  });
});

describe('oyuncu: bilinen ad + resmi tam ad; menü 9 özeti; motor doğrulayıcısı', () => {
  it('tek sözcüklü bilinen ad (tek adla anılan oyuncu) korunur, resmi ad `tam`a gider; iki sözcüklü bilinen ad da öyle; paketi motor atlamadan kabul eder', async () => {
    const { paket } = await uret();
    expect(paket.oyuncular[playerKey('a1')]).toEqual({ soyad: 'Fredo', tam: 'Frederik Rodan Santalsoyad' });
    expect(paket.oyuncular[playerKey('a2')]).toEqual({ ad: 'Ab', soyad: 'Cdefsoyad', tam: 'Abel Ghijk Cdefsoyad' });
    const { pack, counts } = validateNamePack(paket);
    expect(counts.skipped).toBe(0);
    expect(pack.oyuncular[playerKey('a1')]).toMatchObject({ ad: '', soyad: 'Fredo', tam: 'Frederik Rodan Santalsoyad' });
    expect(pack.hocalar[clubKey('TUR', 'Klub A')]).toMatchObject({ tam: 'Guncelad Ikinciad Guncelsoyad' });
  });
  it('`tam`: kısaltmalı, eksik ya da 100 karakteri aşan resmi ad yazılmaz; bilinen adla aynıysa yazılmaz', async () => {
    const m = await yukle('isim-paketi');
    const g = { ad: 'Ab', soyad: 'Cd' };
    expect(m.tamResmiAd({ first: 'Ab', last: 'Cd' }, g)).toBeNull();
    expect(m.tamResmiAd({ first: 'Abel', last: null }, g)).toBeNull();
    expect(m.tamResmiAd({ first: 'A.', last: 'Cd' }, g)).toBeNull();
    expect(m.tamResmiAd({ first: 'x'.repeat(60), last: 'y'.repeat(60) }, g)).toBeNull();
    expect(m.tamResmiAd({ first: 'Abel', last: 'Cd' }, g)).toBe('Abel Cd');
  });
  it('menü 9 özeti: kulüp/hoca/lig/kupa/oyuncu sayıları, neden dağılımı, tanı CSV yolları ve ek sorgu gerekenler (onay bekler)', async () => {
    const { m, r, i } = await uret();
    const metin = m.isimOzetMetni(r.ozet, { dosya: r.dosya, boyut: r.boyut });
    expect(metin).toContain('Hoca kök neden tanısı');
    expect(metin).toContain('acik-uc-cozuldu: 1');
    expect(metin).toContain('Ek sorgu gerekenler');
    expect(metin).toContain('onay bekler');
    expect(metin).toContain('gercek-isimler-hoca-tani.csv');
    expect(metin).toContain('gercek-isimler-kulup-tani.csv');
    expect(metin).toContain('gercek-isimler-lig-kupa-tani.csv');
    expect(metin).toContain('resmi tam ad taşıyan 2');
    expect(r.ozet.ekSorgu).toMatchObject({ kulupKayit: expect.any(Number), alt: expect.any(Number), ust: expect.any(Number) });
    expect(r.ozet.ekSorgu.alt).toBeLessThanOrEqual(r.ozet.ekSorgu.ust);
    // özet gerçek ad içermez: yazılan paketteki hiçbir ad özet metninde geçmez
    for (const ad of ['Fredo', 'Guncelsoyad', 'Gerckulup', 'Gerclig']) expect(metin).not.toContain(ad);
    // dosyalar yalnız isim klasörüne yazıldı ve dağıtım taramasının yasak ad kalıbına uyan adlarla
    for (const d of ['gercek-isimler-hoca-tani.csv', 'gercek-isimler-kulup-tani.csv', 'gercek-isimler-lig-kupa-tani.csv']) {
      expect(existsSync(join(i, d))).toBe(true);
      expect(YASAK_DOSYA_ADI.test(d), d).toBe(true); // dağıtım taraması bu adları yasaklı sayar
    }
  });
});

describe('lig/kupa tanı satırları: neden → gereken sorgu (saf işlev)', () => {
  const meta = (id: number, ad: string, tur: string, ulke: string, sezonlar: any[]) => ({ league: { id, name: ad, type: tur }, country: { name: ulke }, seasons: sezonlar });
  const gun = (a: string, b: string) => ({ year: 2025, start: a, end: b });
  async function toplayici(kur: (d: any) => void) {
    const m = await yukle('isim-kimlik');
    const d = m.diskToplayici();
    kur(d);
    return { m, disk: d.sonuc() };
  }
  const kayitLig = (neden: string, ek: any = {}) => ({ anahtar: 'TUR|1', kod: 'TUR', kademe: 1, tur: 'lig', durum: 'belirsiz', neden, apiId: null, ad: null, kanit: { gucluKulup: 3, toplamKulup: 5 }, ...ek });

  it('lig: aday-yok + ülke listesi yok → leagues?country; takım listesi olmayan aday lig → teams?league&season; yetersiz-kulup sorgusuz', async () => {
    const { m, disk } = await toplayici((d) => {
      d.ligKaydi({ response: [meta(1001, 'Sentlig', 'League', 'Turkey', [gun('2025-08-01', '2026-05-30')])] });
    });
    const bos = m.ligTaniSatiri({ anahtar: 'TUR|1', kod: 'TUR', kademe: 1, r: kayitLig('aday-yok'), eski: null, durum: 'yazilmadi', neden: 'kimlik-aday-yok', disk, ulkeListesiVar: new Set() });
    expect(bos).toMatchObject({ tur: 'lig', durum: 'yazilmadi', kimlikNedeni: 'aday-yok', sorguAlt: 1, sorguUst: 2 }); // leagues?country (1) + 1 takım listesi
    expect(bos.uc).toContain('leagues?country=Turkey');
    expect(bos.uc).toContain('teams?league=');
    const var_ = m.ligTaniSatiri({ anahtar: 'TUR|1', kod: 'TUR', kademe: 1, r: kayitLig('aday-yok'), eski: null, durum: 'yazilmadi', neden: 'kimlik-aday-yok', disk, ulkeListesiVar: new Set(['TUR']) });
    expect(var_).toMatchObject({ sorguAlt: 0, sorguUst: 1 });
    const az = m.ligTaniSatiri({ anahtar: 'TUR|1', kod: 'TUR', kademe: 1, r: kayitLig('yetersiz-kulup'), eski: null, durum: 'yazilmadi', neden: 'kimlik-yetersiz-kulup', disk, ulkeListesiVar: new Set(['TUR']) });
    expect(az).toMatchObject({ sorguAlt: 0, sorguUst: 0 });
    expect(az.gereken).toContain('sorguyla çözülmez');
    const yazilan = m.ligTaniSatiri({ anahtar: 'TUR|1', kod: 'TUR', kademe: 1, r: kayitLig('x', { durum: 'dogrulandi', apiId: 1001, ad: 'Sentlig' }), eski: null, durum: 'yazildi', neden: null, kaynak: 'kimlik', ad: 'Sentlig', disk, ulkeListesiVar: new Set(['TUR']) });
    expect(yazilan).toMatchObject({ durum: 'yazildi', neden: '', sorguAlt: 0, sorguUst: 0, apiAd: 'Sentlig' });
  });
  it('lig: aday-meta-diskte-yok → leagues sorgusu; sezon-kayitli-degil → leagues?id; orta-ortusme → isteğe bağlı başka sezon', async () => {
    const { m, disk } = await toplayici((d) => { d.takimListesi({ istek: { params: { league: 77, season: 2025 } }, response: [{ team: { id: 1 } }] }); });
    const a = (neden: string, ek: any = {}) => m.ligTaniSatiri({ anahtar: 'TUR|1', kod: 'TUR', kademe: 1, r: kayitLig(neden, ek), eski: null, durum: 'yazilmadi', neden: `kimlik-${neden}`, disk, ulkeListesiVar: new Set() });
    expect(a('aday-meta-diskte-yok')).toMatchObject({ sorguAlt: 1, sorguUst: 2 });
    expect(a('sezon-kayitli-degil', { apiId: 1001 }).uc).toBe('leagues?id=1001');
    expect(a('orta-ortusme', { apiId: 1001 })).toMatchObject({ sorguAlt: 0, sorguUst: 1 });
  });
  it('kupa: tur-diskte-yok → leagues?country; sure-diskte-yok → leagues?id; birden-cok-aday sorgusuz; yapısal aday yalnız gösterilir', async () => {
    const { m, disk } = await toplayici((d) => {
      d.ligKaydi({ response: [
        meta(206, 'Sentkupa', 'Cup', 'Turkey', [gun('2025-08-01', '2026-05-30')]),
        meta(207, 'Sentkupa Iki', 'Cup', 'Turkey', [gun('2025-08-01', '2026-05-30')]),
        meta(551, 'Sentsuper', 'Cup', 'Turkey', [gun('2026-08-01', '2026-08-02')]),
      ] });
    });
    const r = (anahtar: string, neden: string) => ({ anahtar, kod: 'TUR', tur: anahtar.startsWith('0') ? 'ulusal-kupa' : 'super-kupa', durum: 'belirsiz', neden, apiId: null, ad: null, kanit: { gucluKulup: 4 } });
    const ulusal = m.kupaTaniSatiri({ r: r('0|TUR', 'birden-cok-aday'), disk, yazildi: false, kaynak: '', ulkeListesiVar: new Set(['TUR']) });
    expect(ulusal).toMatchObject({ sorguAlt: 0, sorguUst: 0, yapisalAday: '' }); // iki uzun kupa: tek aday yok
    const super_ = m.kupaTaniSatiri({ r: r('1|TUR', 'katilim-kaniti-yok'), disk, yazildi: false, kaynak: '', ulkeListesiVar: new Set(['TUR']) });
    expect(super_.yapisalAday).toBe('551:Sentsuper');
    expect(m.kupaTaniSatiri({ r: r('0|TUR', 'tur-diskte-yok'), disk, yazildi: false, kaynak: '', ulkeListesiVar: new Set(['TUR']) })).toMatchObject({ sorguAlt: 1, sorguUst: 1 });
    expect(m.kupaTaniSatiri({ r: r('0|TUR', 'sure-diskte-yok'), disk, yazildi: false, kaynak: '', ulkeListesiVar: new Set(['TUR']) }).uc).toContain('leagues?id=');
    const yazildi = m.kupaTaniSatiri({ r: { ...r('0|TUR', ''), durum: 'dogrulandi', apiId: 206, ad: 'Sentkupa' }, disk, yazildi: true, kaynak: 'otomatik', ulkeListesiVar: new Set(['TUR']) });
    expect(yazildi).toMatchObject({ durum: 'yazildi', kaynak: 'otomatik', sorguUst: 0, yapisalAday: '' });
  });
  it('süre sınıfı yalnız yapıdan: uzun / kısa / ara / bilinmiyor', async () => {
    const m = await yukle('isim-kimlik');
    const s = (...g: [string, string][]) => ({ sezonlar: new Map(g.map(([a, b], i) => [2020 + i, { baslangic: a, bitis: b }])) });
    expect(m.sureSinifi(s(['2025-08-01', '2026-05-30']))).toBe('uzun');
    expect(m.sureSinifi(s(['2026-08-01', '2026-08-02']))).toBe('kisa');
    expect(m.sureSinifi(s(['2026-05-01', '2026-05-25']))).toBe('ara');
    expect(m.sureSinifi(s(['2026-08-01', '2026-08-02'], ['2025-08-01', '2026-05-30']))).toBe('ara');
    expect(m.sureSinifi({ sezonlar: new Map() })).toBe('bilinmiyor');
  });
});
