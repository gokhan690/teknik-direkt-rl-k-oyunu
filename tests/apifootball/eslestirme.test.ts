/** Eşleştirme: sentetik (uydurma) adlarla. Gerçek kişi ya da kulüp adı yoktur. */
import { describe, expect, it } from 'vitest';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const oy = (key: string, first: string, last: string, born: number | null, extra: Record<string, unknown> = {}) => ({
  key, first, last, line: 'M', pos: 'MC', alt: [], nat: 'TUR', born, bd: null, no: null, ...extra, game: null,
});
const apiOy = (id: number, first: string | null, last: string | null, name: string, birthDate: string | null, extra: Record<string, unknown> = {}) => ({
  id, name, first, last, birthDate, birthYearApprox: null, uyrukKod: 'TUR', line: 'M', numara: null, takimlar: [500], guncel: 500, ...extra,
});
const paket = (oyuncular: any[], kulupAd = 'Zentra Spor') => ({
  nations: [{ code: 'TUR', name: 'x', leagues: [{ tier: 1, name: 'l', clubs: [{ name: kulupAd, players: oyuncular }] }] }],
});
const api = (oyuncular: any[], takimAd = 'Zentral Spor') => ({ takimlar: [{ ulke: 'Turkey', kademe: 1, takimId: 500, ad: takimAd }], oyuncular });

describe('eşleştirme', () => {
  it('benzetilmiş (bir iki harfi değişik) ad eşleşir; kulüp adı da bulanık eşleşir', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995)]);
    const s = esle(dok, api([apiOy(1, 'Barlan', 'Vokturi', 'Barlan Vokturi', '1995-05-05')]));
    expect(s.kulupler).toHaveLength(1);
    expect(s.eslesen).toHaveLength(1);
    expect(s.eslesen[0].a.id).toBe(1);
    expect(s.inceleme).toHaveLength(0);
  });

  it('adaşlar otomatik birleştirilmez: yakın iki aday inceleme listesine düşer', async () => {
    const { esle } = await yukle('eslestir');
    // Aynı soyad ve ad, doğum bilgisi oyunda yok: iki API oyuncusu da eşit uyuyor.
    const dok = paket([oy('a', 'Kemal', 'Ardoz', null)]);
    const s = esle(dok, api([apiOy(1, 'Kemal', 'Ardoz', 'Kemal Ardoz', null), apiOy(2, 'Kemal', 'Ardoz', 'Kemal Ardoz', null)]));
    expect(s.eslesen).toHaveLength(0);
    expect(s.inceleme).toHaveLength(1);
    expect(s.inceleme[0].neden).toBe('adas-ya-da-yakin-adaylar');
  });

  it('adaşlar doğum yılıyla ayrılabiliyorsa doğru kişiye bağlanır', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Kemal', 'Ardoz', 1999)]);
    const s = esle(dok, api([apiOy(1, 'Kemal', 'Ardoz', 'Kemal Ardoz', '1991-01-01'), apiOy(2, 'Kemal', 'Ardoz', 'Kemal Ardoz', '1999-02-02')]));
    expect(s.eslesen.map((x: any) => x.a.id)).toEqual([2]);
  });

  it('bir API kimliği yalnız bir oyun oyuncusuna bağlanır (mükerrer oluşmaz)', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Tolgar', 'Besim', 2000), oy('b', 'Tolgar', 'Besim', 2000)]);
    const s = esle(dok, api([apiOy(1, 'Tolgar', 'Besim', 'Tolgar Besim', '2000-01-01')]));
    expect(s.eslesen.length).toBeLessThanOrEqual(1);
    const idler = s.eslesen.map((x: any) => x.a.id);
    expect(new Set(idler).size).toBe(idler.length);
    // İki aday birbirinden ayrılamıyorsa ikisi de incelemeye gider.
    expect(s.eslesen.length + s.inceleme.length).toBe(2);
  });

  it('eşleşmeyen API oyuncusu pakete eklenmez; yalnız raporlanır. Girdi değişmez', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995)]);
    const donmus = JSON.stringify(dok);
    const a = api([apiOy(1, 'Barlan', 'Vokturi', 'Barlan Vokturi', '1995-05-05'), apiOy(9, 'Ozel', 'Yabanci', 'Ozel Yabanci', '1990-01-01')]);
    const s = esle(dok, a);
    expect(s.eslesmeyenAPI.map((x: any) => x.id)).toEqual([9]);
    expect(JSON.stringify(dok)).toBe(donmus);
    expect(dok.nations[0]!.leagues[0]!.clubs[0]!.players).toHaveLength(1);
  });

  it('eksik alanlar (doğum, forma, uyruk, mevki yok) mevcut veriyi silmez ve eşleşmeyi engellemez', async () => {
    const { esle } = await yukle('eslestir');
    const g = oy('a', 'Barlan', 'Vokturi', null, { nat: null, no: null, line: null, pos: null });
    const dok = paket([g]);
    const s = esle(dok, api([apiOy(1, 'Barlan', 'Vokturi', 'Barlan Vokturi', null, { uyrukKod: null, line: null })]));
    expect(s.eslesen).toHaveLength(1);
    expect(dok.nations[0]!.leagues[0]!.clubs[0]!.players[0]).toEqual(g);
    expect(g.first).toBe('Barlan');
  });

  it('kısaltılmış API adı ("A. Soyad") soyad ve baş harfle eşleşir', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995)]);
    const s = esle(dok, api([apiOy(1, null, null, 'B. Vokturi', null, { birthYearApprox: 1995 })]));
    expect(s.eslesen).toHaveLength(1);
  });

  it('düşük güvenli aday inceleme listesine gider', async () => {
    const { esle } = await yukle('eslestir');
    const dok = paket([oy('a', 'Barlen', 'Vokteri', 1995)]);
    const s = esle(dok, api([apiOy(1, 'Barlan', 'Vokturi', 'x', '1985-05-05')]));
    expect(s.eslesen).toHaveLength(0);
  });

  it('aynı API oyuncusu iki kulüpte görünürse tek kimliktir; oyun kulübüyle uyan seçilir', async () => {
    const { esle } = await yukle('eslestir');
    const dok = {
      nations: [{ code: 'TUR', name: 'x', leagues: [{ tier: 1, name: 'l', clubs: [
        { name: 'Zentra Spor', players: [oy('a', 'Barlen', 'Vokteri', 1995)] },
        { name: 'Morkan Kulubu', players: [] },
      ] }] }],
    };
    const ap = {
      takimlar: [{ ulke: 'Turkey', kademe: 1, takimId: 500, ad: 'Zentral Spor' }, { ulke: 'Turkey', kademe: 1, takimId: 600, ad: 'Morkan Kulubu' }],
      oyuncular: [apiOy(1, 'Barlan', 'Vokturi', 'Barlan Vokturi', '1995-05-05', { takimlar: [500, 600], guncel: 600 })],
    };
    const s = esle(dok, ap);
    expect(s.eslesen.filter((x: any) => x.a.id === 1)).toHaveLength(1);
  });

  describe('gerçek biçimli (kadro uç noktası) durumlar; adlar uydurmadır', () => {
    const kadroOy = (id: number, name: string, age: number, numara: number, line: string, extra: Record<string, unknown> = {}) =>
      apiOy(id, null, null, name, null, { birthYearApprox: 2026 - age, numara, line, uyrukKod: null, ...extra });
    const oyun = (key: string, first: string, last: string, born: number | null, bd: string | null, no: number | null, line: string) =>
      oy(key, first, last, born, { bd, no, line, nat: null });

    it('kısaltılmış ad, çift baş harf, aksansız yazım, çok parçalı soyad ve benzetilmiş soyad eşleşir; kulüp örtüşmesi sıfır olsa da ad benzerliği yüksekse kabul edilir', async () => {
      const { esle } = await yukle('eslestir');
      const dok = paket([
        oyun('k', 'Zekeriya', 'Balkıç', 1996, '04-05', 1, 'G'), // API: "Z. Balkır"
        oyun('c', 'Emre Cem', 'Torgun', 2006, null, 70, 'G'), // API: "E. C. Torgan"
        oyun('i', 'Ömür', 'Çalışkon', 1999, '08-17', 4, 'D'), // API aksansız: "O. Caliskan"
        oyun('p', 'Mert', 'Dalmaz', 2000, '01-02', 9, 'F'), // API: kısaltma + çok parçalı soyad
        oyun('t', 'Vedat', 'Zorlu', 1998, '03-04', 11, 'M'), // API baş harfi değişik: "N. Zorlu"
      ]);
      const ap = api([
        kadroOy(1, 'Z. Balkır', 30, 1, 'G'), kadroOy(2, 'E. C. Torgan', 20, 70, 'G'), kadroOy(3, 'O. Caliskan', 27, 4, 'D'),
        kadroOy(4, 'M. Dalmas Veltrin', 26, 9, 'F', { last: 'Dalmas Veltrin', first: 'Mert' }), kadroOy(5, 'N. Zorlu', 28, 11, 'M'),
        kadroOy(6, 'R. Aksar', 22, 30, 'M'),
      ]);
      // Hiç ortak oyuncu yokmuş gibi görünse de ad benzerliği ≥ 0,85 olan kulüp reddedilmez.
      const s = esle(dok, ap);
      expect(s.kulupler).toHaveLength(1);
      const eslesen = new Map(s.eslesen.map((x: any) => [x.g.key, x.a.id]));
      expect(eslesen.get('k')).toBe(1);
      expect(eslesen.get('c')).toBe(2);
      expect(eslesen.get('i')).toBe(3);
      expect(eslesen.get('p')).toBe(4);
      expect(eslesen.get('t')).toBe(5);
      expect(s.eslesen.every((x: any) => x.a.id !== 6)).toBe(true); // yanlış eşleşme yok
      expect(s.kulupler[0].guncelKadroOrtusmesi).toBeGreaterThan(0.9);
    });

    it('yaştan türetilen doğum yılı ±1 yanılsa da kabul edilir; ±2 ya da kesin tarih çelişkisi reddedilir', async () => {
      const { esle } = await yukle('eslestir');
      const dok = paket([oyun('a', 'Kerem', 'Dolmaç', 1995, '05-05', 8, 'M'), oyun('b', 'Selim', 'Parkun', 1990, '06-06', 10, 'M')]);
      const ap = api([
        kadroOy(1, 'K. Dolmaz', 30, 8, 'M'), // 2026 − 30 = 1996 (1 fazla)
        apiOy(2, 'Selim', 'Parkan', 'S. Parkan', '1992-06-06', { numara: 10 }), // kesin tarih yıl çelişkisi
      ]);
      const s = esle(dok, ap);
      expect(s.eslesen.map((x: any) => x.g.key)).toEqual(['a']);
      expect(s.eslesen.some((x: any) => x.g.key === 'b')).toBe(false);
    });

    it('kesin tarih uyumu orta soyad benzerliğini taşır; gün-ay farkı reddeder', async () => {
      const { esle } = await yukle('eslestir');
      const dok = paket([oyun('a', 'Deniz', 'Gil', 2004, '07-02', null, 'M'), oyun('b', 'Arda', 'Fen', 2003, '07-02', null, 'M')]);
      const ap = api([
        apiOy(1, 'Deniz', 'Gul', 'D. Gul', '2004-07-02'),
        apiOy(2, 'Arda', 'Fan', 'A. Fan', '2003-09-09'), // gün-ay çelişir
      ]);
      const s = esle(dok, ap);
      expect(s.eslesen.map((x: any) => x.g.key)).toEqual(['a']);
    });

    it('doğum bilgisi olmayan oyun oyuncusu yalnız forma numarası da uyarsa otomatik eşleşir; uymazsa incelemeye gider', async () => {
      const { esle } = await yukle('eslestir');
      const dok = paket([oyun('a', 'Arda', 'Yelmaz', null, null, 60, 'G'), oyun('b', 'Enes', 'Buyuk', null, null, 70, 'G')]);
      const ap = api([kadroOy(1, 'A. Yilmaz', 17, 1, 'G'), kadroOy(2, 'E. Buyuk', 20, 70, 'G')]);
      const s = esle(dok, ap);
      expect(s.eslesen.map((x: any) => x.g.key)).toEqual(['b']);
      expect(s.inceleme.map((x: any) => x.g.key)).toEqual(['a']);
    });

    it('adaş kuralı: aynı kısaltmalı iki yakın aday inceleme listesine düşer', async () => {
      const { esle } = await yukle('eslestir');
      const dok = paket([oyun('a', 'Kemal', 'Ardiz', null, null, null, 'M')]);
      const ap = api([kadroOy(1, 'K. Ardoz', 24, 5, 'M', { birthYearApprox: null }), kadroOy(2, 'K. Ardaz', 28, 6, 'M', { birthYearApprox: null })]);
      const s = esle(dok, ap);
      expect(s.eslesen).toHaveLength(0);
      expect(s.inceleme).toHaveLength(1);
    });
  });
});
