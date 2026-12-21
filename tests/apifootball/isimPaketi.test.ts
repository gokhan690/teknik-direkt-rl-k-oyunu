/**
 * Gerçek isim paketi (`isim` komutu): SENTETİK veriyle; bütün adlar uydurmadır (gerçek ad yoktur).
 * Denetlenenler: motor doğrulayıcısına (`validateNamePack`) uygunluk, anahtar türetiminin motorla birebirliği, şüpheli/eşleşmeyen kaydın pakete
 * girmemesi, belirsiz hocanın yazılmaması, şüpheli kupanın yazılmaması, kalibrasyon katmanında ve ZIP'te ad bulunmaması, uzun adın kırpılmaması
 * (atlanması) ve `plan --isim` komutunun sorgu atmaması. Gerçek API verisiyle SINANMAMIŞTIR.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { clubKey, playerKey } from '../../src/engine/datapack/localCalibration';
import { validateNamePack } from '../../src/engine/names/namePack';
import { gecici, hepsiniOku, yukle } from './araclar';
import { sentetikKur } from './sentetikHam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const KOK = new URL('../../', import.meta.url).pathname;
const CLI = join(KOK, 'scripts/apifootball/cli.mjs');
const yazJson = (p: string, v: unknown) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, JSON.stringify(v)); };
const oku = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const UZUN = 'Uzunad'.repeat(12); // 72 harf: sınırı (60) aşar

const oyuncu = (key: string) => ({ key, first: 'Oyun', last: key, line: 'M', born: 2000, bd: '01-01', nat: 'TUR', game: null });
const kulupDok = (name: string, anahtar: string, oyuncular: string[]) => ({ key: anahtar, name, city: 'Sehir', rep: 5000, players: oyuncular.map(oyuncu) });
const tablo = (anahtar: string, ad: string, kod: string, kademe: number, takim: number | null, ek: any = {}) => ({ anahtar, ulkeKodu: kod, kademe, paketKulup: ad, apiTakimId: takim, apiAd: takim ? `Api ${ad}` : null, ligId: kademe === 0 ? 3001 : 1001, durum: 'dogrulandi', kaynak: 'oto', kilitli: false, onaylar: ['sehir'], ...ek });
const takimYanit = (id: number, ad: string, kod: string | null, stadyum: string | null) => ({ team: { id, name: ad, code: kod, country: 'Turkey' }, venue: stadyum === null ? {} : { name: stadyum, city: 'Sehir' } });
const oyuncuYanit = (id: number, first: string | null, last: string | null, name: string) => ({ player: { id, name, firstname: first, lastname: last }, statistics: [] });
const hoca = (id: number, first: string, last: string, kariyer: { takim: number; start: string | null; end: string | null }[]) => ({ id, name: `${first[0]}. ${last}`, firstname: first, lastname: last, career: kariyer.map((k) => ({ team: { id: k.takim, name: 'x' }, start: k.start, end: k.end })) });
const yanit = (response: unknown[]) => ({ response, results: response.length, paging: { current: 1, total: 1 } });

/** Küçük, elle kurulmuş dünya: her kulüp ve oyuncu belli bir senaryoyu temsil eder. */
async function kucukDunya(klasor: string, secenek: { kupaSinifDurum?: string; kitaElle?: boolean; kupaElle?: boolean } = {}) {
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  const dok = {
    format: 'td-oyun-paketi-dok', startYear: 2026, startDay: { year: 2026, month: 7, day: 1 },
    nations: [
      { code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: [
        kulupDok('Klub Alfa', 'TUR|1|Klub Alfa', ['a1', 'a2', 'a3', 'a4']),
        kulupDok('Klub Bravo', 'TUR|1|Klub Bravo', ['b1', 'b2', 'b3', 'b4']),
        kulupDok('Klub Supheli', 'TUR|1|Klub Supheli', ['s1']),
        kulupDok('Klub Yok', 'TUR|1|Klub Yok', ['y1']),
        kulupDok('Klub Zayif', 'TUR|1|Klub Zayif', ['z1']),
        kulupDok(`Klub ${UZUN}`, `TUR|1|Klub ${UZUN}`, ['u1']),
      ] }] },
      { code: 'POR', name: 'Sentetik Iki', wealth: 1, leagues: [{ tier: 0, name: 'Havuz', clubs: [kulupDok('Klub Havuz', 'POR|0|Klub Havuz', ['h1'])] }] },
    ],
  };
  yazJson(join(klasor, 'oyun-paketi.json'), dok);
  const t = (anahtar: string, ad: string, kod: string, kademe: number, takim: number | null, ek: any = {}) => [anahtar, tablo(anahtar, ad, kod, kademe, takim, ek)];
  yazJson(join(klasor, 'kimlik-tablosu.json'), { surum: 1, kulupler: Object.fromEntries([
    t('TUR|1|Klub Alfa', 'Klub Alfa', 'TUR', 1, 11),
    t('TUR|1|Klub Bravo', 'Klub Bravo', 'TUR', 1, 12, { kaynak: 'elle', kilitli: true, onaylar: [] }),
    t('TUR|1|Klub Supheli', 'Klub Supheli', 'TUR', 1, null, { durum: 'supheli' }),
    t('TUR|1|Klub Yok', 'Klub Yok', 'TUR', 1, null, { durum: 'bulunamadi' }),
    t('TUR|1|Klub Zayif', 'Klub Zayif', 'TUR', 1, 15, { kaynak: 'ligler.json', onaylar: [] }),
    t(`TUR|1|Klub ${UZUN}`, `Klub ${UZUN}`, 'TUR', 1, 16),
    t('POR|0|Klub Havuz', 'Klub Havuz', 'POR', 0, 21),
  ]) });
  depo.hamYaz('teams', { league: 1001, season: 2025 }, yanit([
    takimYanit(11, 'Gerckulup Birinci', 'gkb', 'Gercarena Bir'),
    takimYanit(12, 'Gerckulup Ikinci', null, UZUN),
    takimYanit(15, 'Gerckulup Zayif', 'gkz', null),
    takimYanit(16, UZUN, 'gku', null),
  ]));
  depo.hamYaz('teams', { league: 3001, season: 2025 }, yanit([takimYanit(21, 'Gerckulup Havuz', 'hvz', 'Gercarena Havuz')]));
  // Hocalar: 11 tek net aday; 12 iki aday (belirsiz); 21 için kayıt yok; 15/16 kullanılmaz.
  depo.hamYaz('coachs', { team: 11 }, yanit([
    hoca(1, 'Gercad', 'Gercsoyad', [{ takim: 11, start: '2024-06', end: null }]),
    hoca(2, 'Eskihoca', 'Eskisoyad', [{ takim: 11, start: '2020-01', end: '2024-05' }]),
    hoca(3, 'Gelecekhoca', 'Gelecksoyad', [{ takim: 11, start: '2026-09', end: null }]),
    hoca(4, 'Aysonu', 'Aysonsoyad', [{ takim: 11, start: '2022-01', end: '2026-07' }]),
  ]));
  depo.hamYaz('coachs', { team: 12 }, yanit([
    hoca(5, 'Ikiliad', 'Ikilisoyad', [{ takim: 12, start: '2025-01', end: null }]),
    hoca(6, 'Ikilibir', 'Ikilibsoyad', [{ takim: 12, start: '2025-02', end: '2027-01-01' }]),
  ]));
  // Oyuncular: apiId → ad kaydı.
  depo.hamYaz('players', { team: 11, season: 2025, page: 1 }, yanit([
    oyuncuYanit(9001, 'Gerceka', 'Gercoyunsoyad', 'G. Gercoyunsoyad'),
    oyuncuYanit(9002, 'Dusukguven', 'Dusuksoyad', 'D. Dusuksoyad'),
    oyuncuYanit(9003, 'A.', 'Kisasoyad', 'A. Kisasoyad'),
    oyuncuYanit(9004, UZUN, 'Uzunsoyad', 'U. Uzunsoyad'),
    oyuncuYanit(9005, 'Ciftad', 'Ciftsoyad', 'C. Ciftsoyad'),
    oyuncuYanit(9006, 'Havuzad', 'Havuzsoyad', 'H. Havuzsoyad'),
    oyuncuYanit(9008, '{{kod}}', 'Sozdizimsoyad', 'S. Sozdizimsoyad'),
  ]));
  depo.hamYaz('players/squads', { team: 11 }, { response: [{ team: { id: 11, name: 'Gerckulup Birinci' }, players: [{ id: 9003, name: 'A. Kisasoyad', age: 25, position: 'Midfielder' }, { id: 9010, name: 'Tektek', age: 25, position: 'Midfielder' }] }] });
  yazJson(join(klasor, 'esleme.json'), { surum: 2, oyuncular: [
    { oyunKimlik: 'a1', apiId: 9001, guven: 0.95 },
    { oyunKimlik: 'a2', apiId: 9002, guven: 0.7 }, // eşik altı
    { oyunKimlik: 'a3', apiId: 9003, guven: 0.95 }, // yalnız kısaltmalı ad
    { oyunKimlik: 'a4', apiId: 9007, guven: 0.95 }, // adı diskte yok
    { oyunKimlik: 'b1', apiId: 9004, guven: 0.95 }, // 60 harfi aşan ad
    { oyunKimlik: 'b2', apiId: 9005, guven: 0.9 }, // aynı API kimliği iki oyuncuda
    { oyunKimlik: 'b3', apiId: 9005, guven: 0.9 },
    { oyunKimlik: 'h1', apiId: 9006, guven: 0.99 },
    { oyunKimlik: 'u1', apiId: 9008, guven: 0.99 }, // çeviri söz dizimi
    { oyunKimlik: 'bilinmeyen', apiId: 9012, guven: 0.99 }, // dökümde yok
    { oyunKimlik: 'b4', apiId: 9010, guven: 0.99 }, // tek sözcük
  ] });
  // Ligler ve kupalar
  const sinif = secenek.kupaSinifDurum ?? 'dogrulandi';
  yazJson(join(klasor, 'ligler.json'), { surum: 2, ligler: [
    { ulke: 'Turkey', kod: 'TUR', kademe: 1, apiId: 1001, apiAd: 'Gerclig Bir', durum: 'dogrulandi', anahtar: 'TUR-1' },
    { ulke: 'Turkey', kod: 'TUR', kademe: 2, apiId: 1002, apiAd: 'Gerclig Iki', durum: 'supheli', anahtar: 'TUR-2' },
    { ulke: 'Portugal', kod: 'POR', kademe: 0, apiId: 3001, apiAd: 'Gerclig Havuz', durum: 'dogrulandi', anahtar: 'POR-0' },
    { ulke: 'Atlantis', kod: 'ATL', kademe: 1, apiId: 4001, apiAd: 'Gerclig Yok', durum: 'dogrulandi', anahtar: 'ATL-1' },
  ], avrupaKupalari: { durum: 'dogrulandi', sinifDurum: sinif, kupalar: [
    { id: 2, ad: 'Gerckita Bir', ...(sinif === 'dogrulandi' ? { sinif: 'KA' } : {}) },
    { id: 3, ad: 'Gerckita Iki', ...(sinif === 'dogrulandi' ? { sinif: 'KB' } : {}) },
    { id: 848, ad: 'Gerckita Uc', ...(sinif === 'dogrulandi' ? { sinif: 'KC' } : {}) },
  ] } });
  if (secenek.kitaElle) yazJson(join(klasor, 'kita-ligleri.json'), { 2: 'KA', 3: 'KB', 848: 'KC' });
  depo.hamYaz('leagues', { country: 'Turkey' }, yanit([
    { league: { id: 1001, name: 'Gerclig Bir', type: 'League' }, country: { name: 'Turkey' }, seasons: [] },
    { league: { id: 206, name: 'Gerckupa Ulusal', type: 'Cup' }, country: { name: 'Turkey' }, seasons: [] },
    { league: { id: 551, name: 'Gerckupa Super', type: 'Cup' }, country: { name: 'Turkey' }, seasons: [] },
  ]));
  if (secenek.kupaElle) yazJson(join(klasor, 'kupalar-elle.json'), { '0|TUR': 206, '1|TUR': 551, '0|ZZZ': 206, '5|TUR': 1001, '1|POR': 99999 });
  return dok;
}

async function uret(klasor: string, isim: string, secenek: Parameters<typeof kucukDunya>[1] = {}, zayif = false) {
  await kucukDunya(klasor, secenek);
  const m = await yukle('isim-paketi');
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_ISIM: isim };
  const r = m.isimUret({ env, simdi: () => Date.UTC(2026, 11, 18, 12), zayifKanitDahil: zayif });
  return { m, env, r, paket: oku(r.dosya) as any };
}

describe('isim paketi: şema ve anahtarlar', () => {
  it('üretilen dosya motorun doğrulayıcısından atlanan kayıt olmadan geçer; sayılar beklenenle birebir', async () => {
    const k = gecici(); const i = gecici();
    const { paket, r } = await uret(k, i);
    const { pack, counts } = validateNamePack(paket);
    expect(counts.skipped).toBe(0);
    expect(counts).toMatchObject({ players: 3, clubs: 3, coaches: 1, leagues: 2, cups: 3, stadiums: 2 });
    expect(Object.keys(pack.oyuncular)).toHaveLength(3);
    expect(pack.oyuncular[playerKey('b4')]).toEqual({ ad: '', soyad: 'Tektek' });
    expect(paket).toMatchObject({ surum: 1, tur: 'isim-paketi', kimlikKipi: 'sha256-16', uretim: '2026-12-18' });
    expect(r.dosya.startsWith(i)).toBe(true); // yalnız isim klasörüne yazıldı
    expect(existsSync(join(i, 'isim-raporu.csv'))).toBe(true);
  });

  it('anahtarlar motorun playerKey ve clubKey işleviyle birebir; kupa ve lig anahtarları şemaya uyar', async () => {
    const k = gecici(); const i = gecici();
    const { paket } = await uret(k, i);
    expect(Object.keys(paket.oyuncular).sort()).toEqual([playerKey('a1'), playerKey('b4'), playerKey('h1')].sort());
    expect(paket.oyuncular[playerKey('b4')]).toEqual({ soyad: 'Tektek' }); // tek sözcüklü ad: `ad` alanı yok
    expect(paket.oyuncular[playerKey('a1')]).toEqual({ ad: 'Gerceka', soyad: 'Gercoyunsoyad' });
    expect(Object.keys(paket.kulupler).sort()).toEqual([clubKey('TUR', 'Klub Alfa'), clubKey('TUR', 'Klub Bravo'), clubKey('POR', 'Klub Havuz')].sort());
    expect(paket.kulupler[clubKey('TUR', 'Klub Alfa')]).toEqual({ ad: 'Gerckulup Birinci', kod: 'GKB', stadyum: 'Gercarena Bir' });
    expect(paket.hocalar).toEqual({ [clubKey('TUR', 'Klub Alfa')]: { ad: 'Gercad', soyad: 'Gercsoyad' } });
    expect(paket.ligler).toEqual({ 'TUR|1': { ad: 'Gerclig Bir' }, 'POR|0': { ad: 'Gerclig Havuz' } });
    expect(paket.kupalar).toEqual({ '2|-': { ad: 'Gerckita Bir' }, '3|-': { ad: 'Gerckita Iki' }, '4|-': { ad: 'Gerckita Uc' } });
  });
});

describe('isim paketi: yalnız güvenli kayıt yazılır', () => {
  it('şüpheli, eşleşmeyen ve zayıf kanıtlı kulüp pakete girmez; zayıf kanıt yalnız açık seçenekle dahil olur', async () => {
    const k = gecici(); const i = gecici();
    const { paket, r } = await uret(k, i);
    for (const ad of ['Klub Supheli', 'Klub Yok', 'Klub Zayif']) expect(paket.kulupler[clubKey('TUR', ad)]).toBeUndefined();
    expect(JSON.stringify(paket)).not.toContain('Gerckulup Zayif');
    expect(r.ozet.kulup.nedenler).toMatchObject({ supheli: 1, eslesmedi: 1, 'zayif-kanit': 1 });
    const k2 = gecici(); const i2 = gecici();
    const { paket: p2 } = await uret(k2, i2, {}, true);
    expect(p2.kulupler[clubKey('TUR', 'Klub Zayif')]).toEqual({ ad: 'Gerckulup Zayif', kod: 'GKZ' });
  });

  it('düşük güvenli, kısaltmalı, çeviri söz dizimi taşıyan, adı olmayan ve çift API kimlikli oyuncu girmez; tek sözcüklü ad girer', async () => {
    const k = gecici(); const i = gecici();
    const { paket, r } = await uret(k, i);
    expect(Object.keys(paket.oyuncular)).toHaveLength(3);
    expect(r.ozet.oyuncu.nedenler).toMatchObject({
      'guven-dusuk': 1, kisaltmali: 1, 'ad-diskte-yok': 1, 'gecersiz-ya-da-uzun': 2, 'ayni-api-kimligi-birden-cok-oyuncuda': 2, 'dokumde-yok': 1,
    });
    expect(r.ozet.oyuncu.nedenler['tek-sozcuk']).toBeUndefined();
    expect(r.ozet.oyuncu.tekSozcuk).toBe(1);
    expect(r.ozet.oyuncu.toplam).toBe(13);
    expect(r.ozet.oyuncu.kurgusal).toBe(10);
  });

  it('uzun ad kırpılmaz, kayıt atlanır (kulüp ve oyuncu)', async () => {
    const k = gecici(); const i = gecici();
    const { paket } = await uret(k, i);
    const metin = JSON.stringify(paket);
    expect(metin).not.toContain('Uzunad');
    expect(paket.kulupler[clubKey('TUR', `Klub ${UZUN}`)]).toBeUndefined();
    expect(paket.kulupler[clubKey('TUR', 'Klub Bravo')]).toEqual({ ad: 'Gerckulup Ikinci' }); // 72 harflik stadyum atılır, kulüp kalır; kod yok
  });

  it('hoca: paket tarihinde tek net başantrenör yazılır; belirsiz (iki aday), gelecekte başlayan, ay sonu biten ve indirilmemiş yazılmaz', async () => {
    const k = gecici(); const i = gecici();
    const { paket, r } = await uret(k, i);
    expect(Object.keys(paket.hocalar)).toEqual([clubKey('TUR', 'Klub Alfa')]);
    expect(JSON.stringify(paket)).not.toMatch(/Ikili|Gelecek|Aysonu|Eskihoca/);
    expect(r.ozet.hoca.nedenler).toMatchObject({ 'hoca-belirsiz': 1, 'hoca-indirilmedi': 1 });
  });

  it('V8: isimUret lig kimliği tablosunu ve oyuncu hunisini yerel isim klasörüne yazar; kimlik tablosunda kanıt ve güven vardır', async () => {
    const k = gecici(); const i = gecici();
    const { r } = await uret(k, i);
    expect(r.kimlikDosyasi.startsWith(i)).toBe(true);
    const kim = oku(r.kimlikDosyasi);
    expect(Array.isArray(kim.ligDegerlendirmeleri)).toBe(true);
    expect(Array.isArray(kim.kupaDegerlendirmeleri)).toBe(true);
    for (const d of [...kim.ligDegerlendirmeleri, ...kim.kupaDegerlendirmeleri]) {
      expect(['dogrulandi', 'belirsiz']).toContain(d.durum);
      if (d.durum === 'dogrulandi') expect(d.guven).toBe('yuksek');
      else expect(d.neden).toBeTruthy(); // yazılmayan her kayıtta neden kodu
    }
    expect(r.huniHata ?? null).toBeNull();
    expect(r.huni.dosya.startsWith(i)).toBe(true);
    expect(r.huni.ozet.toplam).toBe(11); // esleme.json satır sayısı = huni satır sayısı
    expect(r.ozet.huniMetni).toBeTruthy();
  });

  it('hocaSec ve gorevde: tarih kuralları', async () => {
    const m = await yukle('isim-paketi');
    const paket = { y: 2026, mo: 7, d: 1 };
    expect(m.gorevde({ start: '2026-07', end: null }, paket)).toBe(true);
    expect(m.gorevde({ start: '2026-07-02', end: null }, paket)).toBe(false);
    expect(m.gorevde({ start: '2020-01', end: '2026-08' }, paket)).toBe(true);
    expect(m.gorevde({ start: '2020-01', end: '2026-07' }, paket)).toBe(false);
    expect(m.gorevde({ start: '2020-01', end: '2026-07-01' }, paket)).toBe(false);
    expect(m.gorevde({ start: '2020-01', end: '2026-07-15' }, paket)).toBe(true);
    expect(m.gorevde({ start: null, end: null }, paket)).toBeNull();
    // tarihsiz kariyer: yazılmaz
    expect(m.hocaSec([{ response: [{ id: 1, firstname: 'Ad', lastname: 'Soyad', career: [] }] }], 5, paket)).toEqual({ neden: 'tarih-yok' });
    expect(m.hocaSec([], 5, paket)).toEqual({ neden: 'hoca-indirilmedi' });
  });

  it('lig: yalnız doğrulanmış ve dökümde bulunan ligler; şüpheli ve dökümde olmayan girmez', async () => {
    const k = gecici(); const i = gecici();
    const { paket, r } = await uret(k, i);
    expect(Object.keys(paket.ligler).sort()).toEqual(['POR|0', 'TUR|1']);
    expect(r.ozet.lig.nedenler).toMatchObject({ dogrulanmadi: 1, 'dokumde-yok': 1 });
  });
});

describe('isim paketi: kupalar', () => {
  it('sınıfı şüpheli kıta kupası yazılmaz; kullanıcı kıta sınıflarını elle verirse yazılır', async () => {
    const k = gecici(); const i = gecici();
    const { paket, r } = await uret(k, i, { kupaSinifDurum: 'supheli' });
    expect(paket.kupalar).toEqual({});
    expect(r.ozet.kitaKupa.nedenler).toEqual({ 'sinif-supheli': 3 });
    const k2 = gecici(); const i2 = gecici();
    const { paket: p2 } = await uret(k2, i2, { kupaSinifDurum: 'supheli', kitaElle: true });
    expect(Object.keys(p2.kupalar).sort()).toEqual(['2|-', '3|-', '4|-']);
  });

  it('ulusal kupa ve süper kupa: veri yoksa YAZILMAZ ve eksik sayılır; yalnız kullanıcı seçimi + diskte türü Cup olan yazılır', async () => {
    const k = gecici(); const i = gecici();
    const { paket, r } = await uret(k, i);
    expect(Object.keys(paket.kupalar).some((x) => /^[015]\|/.test(x))).toBe(false);
    expect(r.ozet.ulusalKupa).toMatchObject({ yazilan: 0, eksik: 4, beklenen: 4 });
    // adaylar yalnız yerel rapora gider; pakete girmez
    expect(readFileSync(join(i, 'isim-raporu.csv'), 'utf8')).toContain('kupa-adayi');
    const k2 = gecici(); const i2 = gecici();
    const { paket: p2, r: r2 } = await uret(k2, i2, { kupaElle: true });
    expect(p2.kupalar['0|TUR']).toEqual({ ad: 'Gerckupa Ulusal' });
    expect(p2.kupalar['1|TUR']).toEqual({ ad: 'Gerckupa Super' });
    expect(p2.kupalar['5|TUR']).toBeUndefined(); // türü Cup değil
    expect(p2.kupalar['0|ZZZ']).toBeUndefined();
    expect(p2.kupalar['1|POR']).toBeUndefined(); // diskte yok
    expect(r2.ozet.ulusalKupa.nedenler).toMatchObject({ 'anahtar-gecersiz': 1, 'tur-kupa-degil': 1, 'kupa-diskte-yok': 1 });
    expect(validateNamePack(p2).counts.skipped).toBe(0);
  });
});

describe('isim paketi: yerel kalma ve sızıntı', () => {
  it('özet konsol metni ve plan metni ad içermez', async () => {
    const k = gecici(); const i = gecici();
    const { m, r, env } = await uret(k, i);
    const metin = m.isimOzetMetni(r.ozet, { dosya: r.dosya, boyut: r.boyut }) + m.isimPlanMetni(m.isimPlani({ env }));
    expect(metin).not.toMatch(/Gerc|Uzunad|Klub|Ikili/);
    expect(metin).toContain('Oyuncu: 3 yazıldı');
  });

  it('.gitignore veri-yerel/ içerir; ZIP veri-yerel içeriğini ve adları almaz', async () => {
    expect(readFileSync(join(KOK, '.gitignore'), 'utf8').split('\n').map((s) => s.trim())).toContain('veri-yerel/');
    const k = gecici(); const i = gecici();
    const { paket } = await uret(k, i);
    const z = await yukle('zip-yap');
    const cikis = join(gecici(), 'arac.zip');
    z.zipHazirla({ cikis, dokum: join(k, 'oyun-paketi.json') });
    const liste = z.zipOku(readFileSync(cikis)) as { ad: string; veri: Buffer }[];
    const adlar = liste.map((x) => x.ad);
    expect(adlar).toContain('scripts/apifootball/isim-paketi.mjs');
    for (const ad of adlar) expect(ad, ad).not.toMatch(/veri-yerel|gercek-isimler|isim-raporu/);
    const ornekler = ['Gerckulup', 'Gercoyunsoyad', 'Gercsoyad', 'Gerclig', 'Gerckita', 'Gercarena'];
    for (const d of liste) {
      if (d.ad === 'veri-ham/api-football/oyun-paketi.json') continue; // döküm kurgusal adları taşır; gerçek ad değil
      const icerik = d.veri.toString('utf8');
      for (const o of ornekler) expect(icerik, `${d.ad}: ${o}`).not.toContain(o);
    }
    expect(JSON.stringify(paket)).toContain('Gerckulup'); // sınama: paketin kendisi ad taşır
    const oku = liste.find((x) => x.ad === 'OKU-BENI.txt')!.veri.toString('utf8');
    expect(oku).toContain('gercek-isimler.json');
    expect(oku.split(/\r?\n/).filter((s) => /^[1-5]\) /.test(s))).toHaveLength(5);
  });

  it('araç klasörü altında veri-yerel bulunsa bile zip-yap onu almaz', async () => {
    const z = await yukle('zip-yap');
    const kok = gecici();
    const arac = join(kok, 'scripts', 'apifootball');
    yazJson(join(arac, 'veri-yerel', 'isimler', 'gercek-isimler.json'), { sizinti: 'Gerckulup' });
    writeFileSync(join(arac, 'a.mjs'), '// bos\n');
    const dokum = join(kok, 'd.json');
    yazJson(dokum, { nations: [] });
    const r = z.zipHazirla({ cikis: join(kok, 'o.zip'), dokum, arac });
    expect(r.dosyalar.some((x: string) => x.includes('veri-yerel') || x.includes('gercek-isimler'))).toBe(false);
    expect(r.dosyalar).toContain('scripts/apifootball/a.mjs');
  });

  it('kalibrasyon katmanları (import) ad içermez; aynı veriden üretilen isim paketi ayrı klasördedir', async () => {
    const k = gecici(); const yerel = gecici(); const i = gecici();
    const { dok } = await sentetikKur(k);
    const env = { API_FOOTBALL_DIR: k, API_FOOTBALL_YEREL: yerel, API_FOOTBALL_ISIM: i };
    const { eslestir } = await yukle('eslestir');
    eslestir({ env });
    const { Depo } = await yukle('depo');
    const depo = new Depo(k);
    const esl = oku(join(k, 'esleme.json'));
    const ilk = esl.oyuncular[0];
    depo.hamYaz('players', { id: ilk.apiId, season: 2025 }, yanit([oyuncuYanit(ilk.apiId, 'Gerceksyn', 'Gercentegre', 'X. Y')]));
    depo.hamYaz('teams', { league: 1001, season: 2025 }, yanit([takimYanit(5001, 'Gerckulup Sentetik', 'gks', 'Gercarena Sentetik'), takimYanit(5002, 'Gerckulup Sentetik Iki', 'gki', null)]));
    // kimlik tablosu: yalnız Klub Alfa doğrulanmış
    yazJson(join(k, 'kimlik-tablosu.json'), { surum: 1, kulupler: { 'TUR|1|Klub Alfa': tablo('TUR|1|Klub Alfa', 'Klub Alfa', 'TUR', 1, 5001) } });
    const { iceAktar } = await yukle('iceaktar');
    iceAktar({ env, simdi: () => Date.UTC(2026, 11, 18, 12), enAz: 5 });
    const m = await yukle('isim-paketi');
    const r = m.isimUret({ env, simdi: () => Date.UTC(2026, 11, 18, 12) });
    const paket = oku(r.dosya);
    // gerçek eşleme çıktısıyla uyumlu: doğrulayıcı kabul eder
    const { counts } = validateNamePack(paket);
    expect(counts.skipped).toBe(0);
    expect(paket.oyuncular[playerKey(ilk.oyunKimlik)]).toEqual({ ad: 'Gerceksyn', soyad: 'Gercentegre' });
    expect(paket.kulupler[clubKey('TUR', 'Klub Alfa')]).toMatchObject({ ad: 'Gerckulup Sentetik', kod: 'GKS' });
    expect(paket.kulupler[clubKey('TUR', 'Klub Bravo')]).toBeUndefined();
    expect(dok.nations.length).toBe(2);
    for (const d of hepsiniOku(yerel)) for (const o of ['Gerceksyn', 'Gercentegre', 'Gerckulup', 'Gercarena']) expect(d.icerik, `${d.yol}: ${o}`).not.toContain(o);
    expect(i.startsWith(yerel)).toBe(false);
  }, 120000);
});

describe('isim paketi: komut satırı ve plan', () => {
  it('plan --isim sorgu atmaz: ağ koduna bağlı değildir, anahtarsız çalışır ve maliyeti yazar', async () => {
    const kaynak = readFileSync(join(KOK, 'scripts/apifootball/isim-paketi.mjs'), 'utf8');
    const icerilen = [...kaynak.matchAll(/from '([^']+)'/g)].map((x) => x[1]).sort();
    expect(icerilen).toEqual(['./depo.mjs', './eslestir.mjs', './isim-huni.mjs', './isim-kimlik.mjs', './isim-kulup.mjs', './metin.mjs', './ortak.mjs', './sehir-esdeger.mjs', './ulkeler.mjs', 'node:crypto', 'node:fs', 'node:path']);
    // V8: yeni yardımcı modüller de ağ koduna bağlanamaz (yalnız yerel ve saf modüller).
    for (const m of ['isim-huni', 'isim-kimlik', 'isim-kulup', 'sehir-esdeger']) {
      const k2 = readFileSync(join(KOK, `scripts/apifootball/${m}.mjs`), 'utf8');
      expect(k2, m).not.toMatch(/fetch\(|anahtarOku|API_FOOTBALL_KEY|istemci\.mjs|https?:\/\//);
    }
    expect(kaynak).not.toMatch(/fetch\(|anahtarOku|process\.env\.API_FOOTBALL_KEY/);
    const k = gecici(); const i = gecici();
    await kucukDunya(k);
    const env: NodeJS.ProcessEnv = { ...process.env, API_FOOTBALL_DIR: k, API_FOOTBALL_ISIM: i, API_FOOTBALL_BASE: 'http://127.0.0.1:9/' };
    delete env.API_FOOTBALL_KEY;
    const once = hepsiniOku(k).map((d) => d.yol).sort();
    const cikti = execFileSync('node', [CLI, 'plan', '--isim'], { env, encoding: 'utf8' });
    expect(cikti).toContain('SORGU GÖNDERMEZ');
    expect(cikti).toContain('hiçbir sorgu atılmadı');
    expect(cikti).toMatch(/Toplam: \d+–\d+ sorgu/);
    expect(cikti).toContain('coachs?team');
    expect(cikti).not.toMatch(/Gerc|Klub/);
    expect(hepsiniOku(k).map((d) => d.yol).sort()).toEqual(once); // diske hiçbir şey eklenmedi (kota defteri, ham yanıt yok)
    expect(existsSync(join(k, 'kota.json'))).toBe(false);
    expect(existsSync(join(i, 'gercek-isimler.json'))).toBe(false);
  });

  it('plan maliyeti: indirilmemiş hoca ve takım kaydı sayılır', async () => {
    const k = gecici();
    await kucukDunya(k);
    const m = await yukle('isim-paketi');
    const p = m.isimPlani({ env: { API_FOOTBALL_DIR: k } });
    const hocaKalemi = p.kalemler.find((x: any) => x.ad.startsWith('Hoca'));
    expect(hocaKalemi).toMatchObject({ adet: 1, alt: 1, ust: 1 }); // yalnız havuz kulübünün coachs kaydı yok
    expect(p.kalemler.find((x: any) => x.ad.startsWith('Oyuncu adı')).adet).toBeGreaterThan(0);
    expect(p.ust).toBeGreaterThanOrEqual(p.alt);
  });

  it('isim komutu dosyayı yalnız isim klasörüne yazar; veri yoksa açık Türkçe hata verir ve dosya yazmaz', async () => {
    const k = gecici(); const i = gecici();
    await kucukDunya(k);
    const env: NodeJS.ProcessEnv = { ...process.env, API_FOOTBALL_DIR: k, API_FOOTBALL_ISIM: i };
    delete env.API_FOOTBALL_KEY;
    const cikti = execFileSync('node', [CLI, 'isim'], { env, encoding: 'utf8' });
    expect(cikti).toContain('Oyuncu: 3 yazıldı');
    expect(cikti).toContain('Ayarlar → gerçek isim paketi yükle');
    expect(cikti).not.toMatch(/Gerc/);
    expect(existsSync(join(i, 'gercek-isimler.json'))).toBe(true);
    const bos = gecici(); const bosIsim = gecici();
    yazJson(join(bos, 'oyun-paketi.json'), { nations: [] });
    expect(() => execFileSync('node', [CLI, 'isim'], { env: { ...env, API_FOOTBALL_DIR: bos, API_FOOTBALL_ISIM: bosIsim }, encoding: 'utf8', stdio: 'pipe' })).toThrow();
    expect(existsSync(join(bosIsim, 'gercek-isimler.json'))).toBe(false);
  });

  it('başlatıcı: menü 9 katmanlardan sonra isim paketini üretir ve yolu ile uyarıyı gösterir; npm komutu tanımlıdır', () => {
    const ps = readFileSync(join(KOK, 'scripts/apifootball/windows/baslat.ps1'), 'utf8');
    expect(ps).toContain("@('isim')");
    expect(ps).toContain('veri-yerel\\isimler\\gercek-isimler.json');
    expect(ps).toContain('Bu dosya gerçek adlar içerir; yalnız kendi cihazınızda kullanın, paylaşmayın/depoya eklemeyin. Oyunda: Ayarlar → gerçek isim paketi yükle');
    expect(ps).toMatch(/'9' \{ \[void\]\(Paket-Olustur\) \}/);
    expect(ps.indexOf("@('import')")).toBeLessThan(ps.indexOf("@('isim')"));
    expect(JSON.parse(readFileSync(join(KOK, 'package.json'), 'utf8')).scripts['api:isim']).toBe('node scripts/apifootball/cli.mjs isim');
  });
});
