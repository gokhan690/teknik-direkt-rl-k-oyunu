/** V8.2 "dogum-tam" kabul yolu + kimlik kümesi: sentetik (uydurma) adlarla. Gerçek kişi/kulüp adı yoktur. */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const oy = (key: string, first: string, last: string, born: number | null, bd: string | null, extra: Record<string, unknown> = {}) => ({
  key, first, last, line: 'M', pos: 'MC', alt: [], nat: 'TUR', born, bd, no: null, ...extra, game: null,
});
const apiOy = (id: number, first: string | null, last: string | null, name: string, birthDate: string | null, extra: Record<string, unknown> = {}) => ({
  id, name, first, last, birthDate, birthYearApprox: null, uyrukKod: 'TUR', line: 'M', numara: null, takimlar: [777], transferTakim: [500], guncel: 777, ...extra,
});
const paket = (oyuncular: any[], kulupAd = 'Zentra Spor') => ({
  nations: [{ code: 'TUR', name: 'x', leagues: [{ tier: 1, name: 'l', clubs: [{ name: kulupAd, players: oyuncular }] }] }],
});
/** Eşleşen kulüp (500) + başka bir takım (777): adaylar yalnız 777 havuzundadır, 500 ile yalnız transfer bağı vardır (eski kural 'aday-yok' der). */
const api = (oyuncular: any[], kume: any = null) => ({
  takimlar: [{ ulke: 'Turkey', kademe: 1, takimId: 500, ad: 'Zentral Spor' }],
  oyuncular,
  ...(kume ? { kumeOf: kume.kumeOf } : {}),
});
const kumeKur = async (kayitlar: { id: number; first: string; last: string; dogum: string; uyruk?: string; satirlar: [number, number, number, number][] }[]) => {
  const { KumeBirikim } = await yukle('kimlik-kume');
  const b = new KumeBirikim();
  for (const k of kayitlar) {
    b.ekle({ player: { id: k.id, firstname: k.first, lastname: k.last, birth: { date: k.dogum }, nationality: k.uyruk ?? 'Turkey' }, statistics: k.satirlar.map(([t, l, s, dk]) => ({ team: { id: t }, league: { id: l, season: s }, games: { minutes: dk } })) });
  }
  return b.kur();
};

describe('dogum-tam kabul yolu', () => {
  it('eski kural aday bulamaz; tam doğum + soyad + ilk ad + transfer kanıtı + tekillik ile kabul edilir', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05')]);
    const s = esle(dok, api([apiOy(1, 'Barlan', 'Vokturi', 'B. Vokturi', '1995-05-05')]));
    expect(s.eslesen).toHaveLength(1);
    expect(s.eslesen[0]).toMatchObject({ kanit: 'dogum-tam', kanitKaynak: 'transfer' });
    expect(s.eslesen[0].a.id).toBe(1);
    expect(s.eslesen[0].skor).toBeGreaterThanOrEqual(0.8); // tüketiciler (isim paketi `guven >= ESIK.kabul`) yeni kaydı aynen kabul eder
    expect(s.eslesmeyenOyun).toHaveLength(0);
    expect(s.eslesmeyenAPI).toHaveLength(0);
  });

  it('doğum tarihi bir gün farklıysa kabul edilmez', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05')]);
    const s = esle(dok, api([apiOy(1, 'Barlan', 'Vokturi', 'B. Vokturi', '1995-05-06')]));
    expect(s.eslesen).toHaveLength(0);
  });

  it('kulüp kanıtı (takım havuzu ya da transfer) yoksa kabul edilmez', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05')]);
    const s = esle(dok, api([apiOy(1, 'Barlan', 'Vokturi', 'B. Vokturi', '1995-05-05', { transferTakim: [] })]));
    expect(s.eslesen).toHaveLength(0);
  });

  it('milliyet çelişiyorsa ya da ilk ad baş harfi farklıysa kabul edilmez', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05')]);
    expect(esle(dok, api([apiOy(1, 'Barlan', 'Vokturi', 'B. Vokturi', '1995-05-05', { uyrukKod: 'GER' })])).eslesen).toHaveLength(0);
    expect(esle(dok, api([apiOy(1, 'Cemal', 'Vokturi', 'C. Vokturi', '1995-05-05')])).eslesen).toHaveLength(0);
  });

  it('ilkAdUyumu: baş harf, tam ad benzerliği ve tek sözcüklü (mononim) ad', async () => {
    const { ilkAdUyumu, ESIK } = await yukle('eslestir');
    expect(ESIK.ilkAd).toBe(0.6);
    const g = { first: 'Barlen', last: 'Vokteri' };
    expect(ilkAdUyumu(g, { first: 'Barlan', last: 'x', name: '' })).toBe(true);
    expect(ilkAdUyumu(g, { first: null, last: null, name: 'B. Vokturi' })).toBe(true);
    expect(ilkAdUyumu(g, { first: null, last: null, name: 'Barlan Vokturi' })).toBe(true);
    expect(ilkAdUyumu(g, { first: 'Bzzzzzzzzz', last: 'x', name: '' })).toBe(false); // baş harf eşit, tam ad uzak
    expect(ilkAdUyumu(g, { first: 'Cemal', last: 'x', name: '' })).toBe(false);
    expect(ilkAdUyumu({ first: 'Juvan', last: 'Juven' }, { first: null, last: null, name: 'Juvan' })).toBe(true);
    expect(ilkAdUyumu({ first: 'Pedro', last: 'Juven' }, { first: null, last: null, name: 'Juven' })).toBe(false);
  });

  it('ikiz (aynı doğum + soyad, farklı ilk ad): yanlış eşleşme olmaz', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Mertan', 'Kalemci', 1999, '01-01'), oy('b', 'Velican', 'Kalemci', 1999, '01-01')]);
    const s = esle(dok, api([apiOy(1, 'Mertan', 'Kalemci', 'M. Kalemci', '1999-01-01'), apiOy(2, 'Velican', 'Kalemci', 'V. Kalemci', '1999-01-01')]));
    for (const e of s.eslesen) expect(e.a.id).toBe(e.g.key === 'a' ? 1 : 2); // kabul varsa doğru kişidir
    expect(s.eslesen.length + s.inceleme.length + s.eslesmeyenOyun.length).toBe(2);
  });

  it('aynı kişi iki API kimliği (küme): tek eşleşme, temsilci kimlik + ekKimlikler; kümesiz belirsizdir', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05')]);
    const adaylar = [apiOy(11, 'Barlan', 'Vokturi', 'B. Vokturi', '1995-05-05'), apiOy(12, 'Barlan', 'Vokturi', 'Barlan Vokturi', '1995-05-05')];
    // küme bilgisi yok: iki aday aynı doğum + soyad → tekillik ihlali, kabul yok
    expect(esle(dok, api(adaylar)).eslesen).toHaveLength(0);
    // küme: 11'in iki, 12'nin bir dakikalı satırı var (ortak takım-lig-sezon yok)
    const k = await kumeKur([
      { id: 11, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [[777, 1, 2024, 900], [777, 1, 2025, 900]] },
      { id: 12, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [[888, 2, 2020, 500]] },
    ]);
    expect(k.ozet).toMatchObject({ kume: 1, uyeToplam: 2, cakisanGrup: 0 });
    const s = esle(dok, api(adaylar, k));
    expect(s.eslesen).toHaveLength(1);
    expect(s.eslesen[0].a.id).toBe(11);
    expect(s.eslesen[0].kume.uyeler).toEqual([11, 12]);
    expect(s.eslesmeyenAPI.map((x: any) => x.id)).not.toContain(12); // ek kimlik "eşleşmeyen API oyuncusu" sayılmaz
  });

  it('küme koşulu: iki kimlik aynı takım-lig-sezonda dakikalıysa ya da milliyet farklıysa küme OLUŞMAZ', async () => {
    const ayni = await kumeKur([
      { id: 21, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [[777, 1, 2024, 900]] },
      { id: 22, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [[777, 1, 2024, 300]] },
    ]);
    expect(ayni.ozet).toMatchObject({ kume: 0, cakisanGrup: 1, adayGrup: 1 });
    const uyruk = await kumeKur([
      { id: 31, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [] },
      { id: 32, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', uyruk: 'Germany', satirlar: [] },
    ]);
    expect(uyruk.ozet.kume).toBe(0);
    const farkliAd = await kumeKur([
      { id: 41, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [] },
      { id: 42, first: 'Cemil', last: 'Vokturi', dogum: '1995-05-05', satirlar: [] },
    ]);
    expect(farkliAd.ozet).toMatchObject({ kume: 0, adayGrup: 0 });
    const kisaltma = await kumeKur([
      { id: 51, first: 'B.', last: 'Vokturi', dogum: '1995-05-05', satirlar: [] },
      { id: 52, first: 'B.', last: 'Vokturi', dogum: '1995-05-05', satirlar: [] },
    ]);
    expect(kisaltma.ozet.kume).toBe(0);
  });

  it('küme çakışırsa (iki ayrı kişi) aday tek kişiye indirgenmez: kabul yok', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05')]);
    const adaylar = [apiOy(21, 'Barlan', 'Vokturi', 'B. Vokturi', '1995-05-05'), apiOy(22, 'Barlan', 'Vokturi', 'Barlan Vokturi', '1995-05-05')];
    const k = await kumeKur([
      { id: 21, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [[777, 1, 2024, 900]] },
      { id: 22, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [[777, 1, 2024, 300]] },
    ]);
    expect(esle(dok, api(adaylar, k)).eslesen).toHaveLength(0);
  });

  it('API kimliği başka oyuncuya bağlıysa kabul yok; mevcut eşleşme değişmez', async () => {
    const { esle } = await yukle('eslestir');
    // 'x' havuzda (takım 500) birebir eşleşir; 'a' aynı doğum tarihli, bir iki harf farklı ad: aynı kimliği ancak başka oyuncuda bulabilir
    const dok = paket([oy('x', 'Barlan', 'Vokturi', 1995, '05-05'), oy('a', 'Barlon', 'Voktoru', 1995, null)]);
    const adaylar = [apiOy(1, 'Barlan', 'Vokturi', 'Barlan Vokturi', '1995-05-05', { takimlar: [500], guncel: 500 })];
    const s = esle(dok, api(adaylar));
    expect(s.eslesen.map((e: any) => [e.g.key, e.a.id])).toEqual([['x', 1]]);
    expect(s.eslesen[0].kanit).toBeUndefined();
    expect(s.eslesmeyenOyun.map((e: any) => [e.g.key, e.neden])).toEqual([['a', 'api-kimligi-baska-oyuncuda']]);
  });

  it('aynı kimliği isteyen ikinci paket oyuncusu varsa (dogum-tam) ikisi de olduğu yerde kalır', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05'), oy('b', 'Barlen', 'Vokteri', 1995, '05-05')]);
    const s = esle(dok, api([apiOy(1, 'Barlan', 'Vokturi', 'B. Vokturi', '1995-05-05')]));
    expect(s.eslesen).toHaveLength(0);
  });

  it('önceki kabul edilmiş eşleşmeler birebir aynı kalır (yeni yol yalnız ekler)', async () => {
    const { esle } = await yukle('eslestir');
    const havuzOy = (id: number, first: string, last: string, dogum: string) => apiOy(id, first, last, `${first} ${last}`, dogum, { takimlar: [500], guncel: 500 });
    const temel = () => ({
      dok: paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05'), oy('b', 'Kemal', 'Ardoz', 1999, '02-02')]),
      oyuncular: [havuzOy(1, 'Barlan', 'Vokturi', '1995-05-05'), havuzOy(2, 'Kemal', 'Ardoz', '1999-02-02')],
    });
    const once = temel();
    const sOnce = esle(once.dok, api(once.oyuncular));
    const sonra = temel();
    sonra.dok.nations[0]!.leagues[0]!.clubs[0]!.players.push(oy('c', 'Dorukan', 'Zeybek', 2001, '03-03'));
    sonra.oyuncular.push(apiOy(3, 'Dorukan', 'Zeybek', 'D. Zeybek', '2001-03-03'));
    const sSonra = esle(sonra.dok, api(sonra.oyuncular));
    const ozet = (s: any) => s.eslesen.filter((e: any) => !e.kanit).map((e: any) => [e.g.key, e.a.id, e.skor]);
    expect(sOnce.eslesen).toHaveLength(2);
    expect(ozet(sSonra)).toEqual(ozet(sOnce));
    expect(sSonra.eslesen.find((e: any) => e.g.key === 'c')).toMatchObject({ kanit: 'dogum-tam' });
  });

  it('kümedeki yakın adaylar eskiden "adaş" incelemesiydi: küme varsa temsilci kimlikle eşleşir', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995, '05-05')]);
    const adaylar = [apiOy(11, 'Barlan', 'Vokturi', 'Barlan Vokturi', '1995-05-05', { takimlar: [500], guncel: 500 }), apiOy(12, 'Barlan', 'Vokturi', 'Barlan Vokturi', '1995-05-05', { takimlar: [500], guncel: 500 })];
    const sKumesiz = esle(dok, api(adaylar));
    expect(sKumesiz.inceleme[0]?.neden).toBe('adas-ya-da-yakin-adaylar');
    const k = await kumeKur([
      { id: 11, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [[500, 1, 2024, 900]] },
      { id: 12, first: 'Barlan', last: 'Vokturi', dogum: '1995-05-05', satirlar: [[500, 1, 2018, 900], [500, 1, 2019, 900]] },
    ]);
    const s = esle(dok, api(adaylar, k));
    expect(s.eslesen).toHaveLength(1);
    expect(s.eslesen[0].a.id).toBe(12); // en çok dakikalı satır
    expect(s.eslesen[0].kume.uyeler).toEqual([11, 12]);
    expect(s.inceleme).toHaveLength(0);
  });
});
