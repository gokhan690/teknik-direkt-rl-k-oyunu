/** V8.3 `dogum-tam` yolunda API "görünen ad" görünümü + red nedeni sayımı. SENTETİK (uydurma adlar); gerçek kişi/kulüp adı yoktur. */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TEST_ANAHTAR, gecici, yukle } from './araclar';
import { csvSatirlar, isimDunyasiKur } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const oy = (key: string, first: string, last: string, born: number | null, bd: string | null, extra: Record<string, unknown> = {}) => ({
  key, first, last, line: 'M', pos: 'MC', alt: [], nat: 'TUR', born, bd, no: null, ...extra, game: null,
});
const apiOy = (id: number, first: string | null, last: string | null, name: string, birthDate: string | null, extra: Record<string, unknown> = {}) => ({
  id, name, first, last, birthDate, birthYearApprox: null, uyrukKod: 'TUR', line: 'M', numara: null, takimlar: [777], transferTakim: [500], guncel: 777, ...extra,
});
const paket = (oyuncular: any[]) => ({
  nations: [{ code: 'TUR', name: 'x', leagues: [{ tier: 1, name: 'l', clubs: [{ name: 'Zentra Spor', players: oyuncular }] }] }],
});
const api = (oyuncular: any[]) => ({ takimlar: [{ ulke: 'Turkey', kademe: 1, takimId: 500, ad: 'Zentral Spor' }], oyuncular });
/** `dogumTamDenetle` doğrudan: aday havuzu doğum tarihine göre kurulur. */
const havuz = (adaylar: any[]) => {
  const m = new Map<string, any[]>();
  for (const a of adaylar) { if (!m.has(a.birthDate)) m.set(a.birthDate, []); m.get(a.birthDate)!.push(a); }
  return m;
};
const KUME = new Set([500]);

describe('dogum-tam: görünen ad görünümü', () => {
  it('(a) tek adlı oyuncu: profil soyadı başka, görünen ad "Ad" → kabul, görünüm gorunen', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Ad', 'Adx', 1995, '05-05')]);
    const s = esle(dok, api([apiOy(1, 'Ad İkinci', 'Başka', 'Ad', '1995-05-05')]));
    expect(s.eslesen).toHaveLength(1);
    expect(s.eslesen[0]).toMatchObject({ kanit: 'dogum-tam', kanitKaynak: 'transfer', kanitGorunum: 'gorunen' });
    expect(s.dogumTamGorunum).toEqual({ profil: 0, gorunen: 1 });
  });

  it('(b) "X. Soyad" görünen adı, soyad profilde ilk adın içinde → kabul, görünüm gorunen', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Iago', 'Thiaga', 1996, '06-06')]);
    const s = esle(dok, api([apiOy(1, 'Iago Thiago', 'Selvan', 'I. Thiago', '1996-06-06')]));
    expect(s.eslesen).toHaveLength(1);
    expect(s.eslesen[0]).toMatchObject({ kanit: 'dogum-tam', kanitGorunum: 'gorunen' });
  });

  it('(c) kısaltılmış ilk ad: baş harf uyumluysa kabul; profil ilk adıyla uyumsuzsa ilk-ad-uyumsuz', async () => {
    const { esle, dogumTamDenetle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Matt', 'Turnar', 1997, '07-07')]);
    const s = esle(dok, api([apiOy(1, 'Matthew Charles', 'Hendrix', 'M. Turner', '1997-07-07')]));
    expect(s.eslesen[0]).toMatchObject({ kanit: 'dogum-tam', kanitGorunum: 'gorunen' });
    const g = oy('a', 'Matt', 'Turnar', 1997, '07-07');
    // görünen ad baş harfi uyumlu ama profil ilk adı başka harflerle başlıyor: red
    const uyumsuzProfil = apiOy(2, 'Kevin Charles', 'Hendrix', 'M. Turner', '1997-07-07');
    expect(dogumTamDenetle(g, KUME, havuz([uyumsuzProfil]), new Set(), {})).toEqual({ red: 'ilk-ad-uyumsuz' });
    // paket ilk adı görünen adın baş harfiyle de uyumsuz
    const gK = oy('a', 'Kevin', 'Turnar', 1997, '07-07');
    expect(dogumTamDenetle(gK, KUME, havuz([apiOy(3, 'Matthew Charles', 'Hendrix', 'M. Turner', '1997-07-07')]), new Set(), {})).toEqual({ red: 'ilk-ad-uyumsuz' });
  });

  it('(d) aynı doğum tarihinde görünen adı benzeyen ikinci kişi varsa tekillik', async () => {
    const { dogumTamDenetle } = await yukle('eslestir');
    const g = oy('a', 'Matt', 'Turnar', 1997, '07-07');
    const bir = apiOy(1, 'Matthew', 'Turner', 'M. Turner', '1997-07-07');
    // ikinci kişinin profil soyadı farklı; yalnız görünen adı ("Turner") benzer: eski kural bunu görmezdi
    const iki = apiOy(2, 'Turner Aldo', 'Zzzzkq', 'Turner', '1997-07-07');
    expect(dogumTamDenetle(g, KUME, havuz([bir]), new Set(), {}).kabul?.a.id).toBe(1);
    expect(dogumTamDenetle(g, KUME, havuz([bir, iki]), new Set(), {})).toEqual({ red: 'tekillik' });
  });

  it('(e) profil görünümüyle zaten geçen durum: kabul, görünüm profil; red kodları', async () => {
    const { dogumTamDenetle } = await yukle('eslestir');
    const g = oy('a', 'Barlen', 'Vokteri', 1995, '05-05');
    const a = apiOy(1, 'Barlan', 'Vokturi', 'B. Vokturi', '1995-05-05');
    expect(dogumTamDenetle(g, KUME, havuz([a]), new Set(), {})).toMatchObject({ kabul: { gorunum: 'profil', kaynak: 'transfer' } });
    expect(dogumTamDenetle({ ...g, bd: null }, KUME, havuz([a]), new Set(), {})).toEqual({ red: 'dogum-eksik' });
    expect(dogumTamDenetle(g, new Set(), havuz([a]), new Set(), {})).toEqual({ red: 'kulup-kumesi-yok' });
    expect(dogumTamDenetle(g, KUME, havuz([apiOy(1, 'Cemal', 'Zzzz', 'C. Zzzz', '1995-05-05')]), new Set(), {})).toEqual({ red: 'soyad-adayi-yok' });
    expect(dogumTamDenetle(g, KUME, havuz([a]), new Set([1]), {})).toEqual({ red: 'api-kimligi-baska-oyuncuda' });
    expect(dogumTamDenetle(g, KUME, havuz([{ ...a, uyrukKod: 'GER' }]), new Set(), {})).toEqual({ red: 'milliyet-celiski' });
    expect(dogumTamDenetle(g, KUME, havuz([{ ...a, transferTakim: [] }]), new Set(), {})).toEqual({ red: 'kulup-kaniti-yok' });
    expect(dogumTamDenetle(g, KUME, havuz([apiOy(1, 'Cemal', 'Vokturi', 'C. Vokturi', '1995-05-05')]), new Set(), {})).toEqual({ red: 'ilk-ad-uyumsuz' });
  });

  it('(f) kabul edilmiş eşleşme değişmez; yeni yol yalnız ekler', async () => {
    const { esle } = await yukle('eslestir');
    const havuzOy = (id: number, first: string, last: string, dogum: string) => apiOy(id, first, last, `${first} ${last}`, dogum, { takimlar: [500], guncel: 500 });
    const temel = (ek: boolean) => ({
      dok: paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05'), oy('b', 'Kemal', 'Ardoz', 1999, '02-02'), ...(ek ? [oy('c', 'Ad', 'Adx', 2001, '03-03')] : [])]),
      oyuncular: [havuzOy(1, 'Barlan', 'Vokturi', '1995-05-05'), havuzOy(2, 'Kemal', 'Ardoz', '1999-02-02'), ...(ek ? [apiOy(3, 'Ad İkinci', 'Başka', 'Ad', '2001-03-03')] : [])],
    });
    const once = temel(false); const sonra = temel(true);
    const sOnce = esle(once.dok, api(once.oyuncular));
    const sSonra = esle(sonra.dok, api(sonra.oyuncular));
    const ozet = (s: any) => s.eslesen.filter((e: any) => !e.kanit).map((e: any) => [e.g.key, e.a.id, e.skor]);
    expect(ozet(sSonra)).toEqual(ozet(sOnce));
    expect(sSonra.eslesen.find((e: any) => e.g.key === 'c')).toMatchObject({ kanit: 'dogum-tam', kanitGorunum: 'gorunen' });
  });

  it('(g) esle() dönüşünde dogumTamRed sayıları ve dogumTamGorunum', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([
      oy('a', 'Ad', 'Adx', 1995, '05-05'), // kabul (gorunen)
      oy('b', 'Barlen', 'Vokteri', 1996, '06-06'), // kabul (profil)
      oy('c', 'Kevin', 'Turnar', 1997, '07-07'), // ilk-ad-uyumsuz
      oy('d', 'Cemil', 'Wxyzab', 1998, '08-08'), // soyad-adayi-yok
      oy('e', 'Dorukan', 'Zeybek', 1999, null), // dogum-eksik: bd yok
    ]);
    const s = esle(dok, api([
      apiOy(1, 'Ad İkinci', 'Başka', 'Ad', '1995-05-05'),
      apiOy(2, 'Barlan', 'Vokturi', 'B. Vokturi', '1996-06-06'),
      apiOy(3, 'Matthew Charles', 'Hendrix', 'M. Turner', '1997-07-07'),
    ]));
    expect(s.eslesen.map((e: any) => e.g.key).sort()).toEqual(['a', 'b']);
    expect(s.dogumTamGorunum).toEqual({ profil: 1, gorunen: 1 });
    expect(s.dogumTamRed).toEqual({ 'ilk-ad-uyumsuz': 1, 'soyad-adayi-yok': 1, 'dogum-eksik': 1 });
  });

  it('aynı kimliği isteyen iki paket oyuncusu: ayni-kimligi-isteyen-coklu sayılır', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Ad', 'Adx', 1995, '05-05'), oy('b', 'Ad', 'Adx', 1995, '05-05')]);
    const s = esle(dok, api([apiOy(1, 'Ad İkinci', 'Başka', 'Ad', '1995-05-05')]));
    expect(s.eslesen).toHaveLength(0);
    expect(s.dogumTamRed).toEqual({ 'ayni-kimligi-isteyen-coklu': 2 });
  });

  it('(i) ESIK değerleri değişmedi (anlık görüntü)', async () => {
    const { ESIK } = await yukle('eslestir');
    expect({ ...ESIK }).toEqual({ kabul: 0.8, adSoyad: 0.6, fark: 0.08, kulup: 0.55, kulupAd: 0.85, soyadFark: 0.05, ilkAd: 0.6 });
  });
});

describe('dogum-tam: tani-isim çıktısı', () => {
  it('(h) oneri.csv dogum_tam_karari sütunu, özet dağılımı, yeni-kabul.csv kanit_gorunum', async () => {
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    const env = { ...d.env, API_FOOTBALL_KEY: TEST_ANAHTAR } as NodeJS.ProcessEnv;
    const { taniIsim } = await yukle('tani-isim');
    const r = taniIsim({ env });
    const dosya = (ad: string) => r.dosyalar.find((x: any) => x.ad === ad);
    const oneri = await csvSatirlar(String(dosya('isim/oneri.csv').icerik));
    expect(oneri.length).toBeGreaterThan(0);
    const gecerli = /^(kabul-edilir:(profil|gorunen)|red:[a-z-]+|uygulanmaz:[a-z-]+)$/;
    for (const s of oneri) expect(s.dogum_tam_karari).toMatch(gecerli);
    const a9 = oneri.find((s) => s.oyun_kimligi === 'a9')!; // doğum tarihi yok
    expect(a9.dogum_tam_karari).toBe('uygulanmaz:dogum-eksik');
    const a5 = oneri.find((s) => s.oyun_kimligi === 'a5')!; // kulüp eşleşmedi: aday-yok değil
    expect(a5.dogum_tam_karari).toBe('uygulanmaz:kulup-eslesmedi');
    // özet: güçlü sınıftaki satırların karar dağılımı toplamı = güçlü satır sayısı
    const gucluSayi = oneri.filter((s) => s.oneri_sinifi === 'guclu').length;
    const dagilim = r.ozet.dogumTamGuclu as Record<string, number>;
    expect(Object.values(dagilim).reduce((x, y) => x + y, 0)).toBe(gucluSayi);
    for (const k of Object.keys(dagilim)) expect(k).toMatch(gecerli);
    const md = String(dosya('isim/oneri-ozet.md').icerik);
    expect(md).toContain('Güçlü önerilerin doğum-tam kararı');
    const yeni = await csvSatirlar(String(dosya('isim/yeni-kabul.csv').icerik));
    for (const s of yeni) expect(s).toHaveProperty('kanit_gorunum');
    expect(r.ozet.yeniKural.dogumTamGorunum).toBeDefined();
    expect(r.ozet.yeniKural.dogumTamRed).toBeDefined();
  });

  it('görünen ad ile kabul edilecek oyuncu: karar kabul-edilir:gorunen, yeni-kabul.csv kanit_gorunum gorunen', async () => {
    const klasor = gecici(); const yerel = gecici();
    const d = await isimDunyasiKur(klasor, yerel);
    // yeni paket oyuncusu (kulüp A): tek adlı; API'de profil soyadı başka, yalnız görünen adı benzer; takım 11 havuzunda
    const dp = join(klasor, 'oyun-paketi.json');
    const dok = JSON.parse(readFileSync(dp, 'utf8'));
    dok.nations[0].leagues[0].clubs[0].players.push(oy('a20', 'Ad', 'Adx', 1992, '02-02'));
    writeFileSync(dp, JSON.stringify(dok));
    const ep = join(klasor, 'esleme.json');
    const esl = JSON.parse(readFileSync(ep, 'utf8'));
    esl.eslesmeyenOyun.push({ oyunKimlik: 'a20', kulup: 'Klub A', kulupKey: 'TUR|1|Klub A', neden: 'aday-yok' });
    writeFileSync(ep, JSON.stringify(esl));
    const { Depo } = await yukle('depo');
    const depo = new Depo(klasor, () => Date.UTC(2026, 6, 10));
    const kayit = { player: { id: 7777, name: 'Ad', firstname: 'Ad Ikinci', lastname: 'Baska', birth: { date: '1992-02-02', place: 'Sehirx', country: 'Turkey' }, nationality: 'Turkey' }, statistics: [{ team: { id: 11, name: 'T11' }, league: { id: 1001, name: 'Lig', country: 'Turkey', season: 2024 }, games: { minutes: 1800, position: 'Midfielder' } }] };
    depo.hamYaz('players', { team: 11, season: 2024, page: 1 }, { response: [kayit], results: 1, paging: { current: 1, total: 1 } });
    const env = { ...d.env, API_FOOTBALL_KEY: TEST_ANAHTAR } as NodeJS.ProcessEnv;
    const { taniIsim } = await yukle('tani-isim');
    const r = taniIsim({ env });
    const oneri = await csvSatirlar(String(r.dosyalar.find((x: any) => x.ad === 'isim/oneri.csv').icerik));
    expect(oneri.find((x) => x.oyun_kimligi === 'a20')!.dogum_tam_karari).toBe('kabul-edilir:gorunen');
    const yeni = await csvSatirlar(String(r.dosyalar.find((x: any) => x.ad === 'isim/yeni-kabul.csv').icerik));
    expect(yeni.find((x) => x.oyun_kimligi === 'a20')).toMatchObject({ kanit_kodu: 'dogum-tam', kanit_gorunum: 'gorunen' });
    expect(r.ozet.yeniKural.dogumTamGorunum.gorunen).toBe(1); // dünyadaki başka kabul profil görünümüyle gelir
  });
});
