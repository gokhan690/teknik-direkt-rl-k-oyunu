/**
 * V8.2 isim/organizasyon tanısı için SENTETİK dünya (bütün adlar uydurmadır; gerçek kişi/kulüp/lig adı YOKTUR).
 * Oyuncular: yazılan, kısaltmalı (yerelde tam ad var / yok), eşleşmedi (güçlü / orta / zayıf / aday yok / bağlı kimlik), inceleme, düşük güven.
 * Kulüpler: onaylı, zayıf kanıt, elle onaylı (ad yok), elle onaylı ama kilitsiz + metin kimlik, "yok" kararı, lig bağlamı yok.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { yukle } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const yaz = (p: string, v: unknown) => { mkdirSync(join(p, '..'), { recursive: true }); writeFileSync(p, typeof v === 'string' ? v : JSON.stringify(v)); };
const yanit = (response: unknown[]) => ({ response, results: response.length, paging: { current: 1, total: 1 } });
const oy = (key: string, first: string, last: string, born: number | null, bd: string | null, line = 'M', no: number | null = null) => ({ key, first, last, line, nat: 'TUR', born, bd, no, game: null });
const takimK = (id: number, ad: string, venue: any = {}) => ({ team: { id, name: ad, code: null, country: 'Turkey' }, venue });
const stat = (takim: number, sezon: number, dk = 1800) => ({ team: { id: takim, name: `T${takim}` }, league: { id: 1001, name: 'Lig', country: 'Turkey', season: sezon }, games: { minutes: dk, position: 'Midfielder' } });
const tabloKayit = (ad: string, takimId: number | null, ek: any = {}) => [`TUR|1|${ad}`, { anahtar: `TUR|1|${ad}`, ulkeKodu: 'TUR', kademe: 1, paketKulup: ad, apiTakimId: takimId, apiAd: takimId ? `Api ${ad}` : null, ligId: 1001, durum: 'dogrulandi', kaynak: 'oto', kilitli: false, onaylar: ['sehir'], kanit: { ad: 1, sehir: 1, ulke: null, kurulus: null, kadro: null, gecmisLig: null }, ...ek }];

export interface IsimDunyasi { klasor: string; yerel: string; env: NodeJS.ProcessEnv; paketOyuncu: string[] }

/** Bütün tanı testlerinin kullandığı dünya. `ek`: elle onay / menü 13 dosyaları için sapma ayarı. */
export async function isimDunyasiKur(klasor: string, yerel: string, ek: { menu13?: boolean } = {}): Promise<IsimDunyasi> {
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor, () => Date.UTC(2027, 5, 1));
  const eskiDepo = new Depo(klasor, () => Date.UTC(2026, 6, 10));
  const kulupA = [
    oy('a1', 'Birinci', 'Gercekli', 1999, '03-03'), oy('a2', 'Abel', 'Qrstov', 1996, '06-06'), oy('a3', 'Cemil', 'Wxyzab', 1997, '07-07'),
    oy('a4', 'Mert', 'Ulker', 1995, '05-05'), oy('a6', 'Kerem', 'Vural', 1998, '02-02'), oy('a7', 'Birincy', 'Gercekli', 1999, '03-03'),
    oy('a9', 'Tamam', 'Yalniz', null, null), oy('a10', 'Orta', 'Aday', 1993, '09-09'), oy('a8', 'Dusuk', 'Guvenli', 1994, '04-04'),
  ];
  const dok = { format: 'td-oyun-paketi-dok', startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, nations: [
    { code: 'TUR', name: 'Sentetik', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: [
      { key: 'TUR|1|Klub A', name: 'Klub A', city: 'Sehir', rep: 5000, players: kulupA },
      { key: 'TUR|1|Klub B', name: 'Klub B', city: 'Sehir', rep: 5000, players: [oy('b1', 'Bir', 'Yazilan', 1990, '01-01')] },
      { key: 'TUR|1|Klub C', name: 'Klub C', city: 'Sehir', rep: 5000, players: [oy('a5', 'Zeyd', 'Kalem', 1990, '01-01')] },
      { key: 'TUR|1|Klub D', name: 'Klub D', city: 'Sehir', rep: 5000, players: [oy('d1', 'Dee', 'Birinci', 1991, '01-01')] },
      { key: 'TUR|1|Klub E', name: 'Klub E', city: 'Sehir', rep: 5000, players: [oy('e1', 'Ee', 'Birinci', 1991, '02-01')] },
      { key: 'TUR|1|Klub F', name: 'Klub F', city: 'Sehir', rep: 5000, players: [oy('f1', 'Ef', 'Birinci', 1991, '03-01')] },
      { key: 'TUR|1|Klub G', name: 'Klub G', city: 'Sehir', rep: 5000, players: [oy('g1', 'Ge', 'Birinci', 1991, '04-01')] },
    ] }] },
    { code: 'ZZZ', name: 'Bilinmeyen', wealth: 1, leagues: [{ tier: 1, name: 'Lig', clubs: [{ key: 'ZZZ|1|Klub Z', name: 'Klub Z', city: 'S', rep: 1, players: [oy('z1', 'Zed', 'Bir', 2000, '01-01')] }] }] },
  ] };
  yaz(join(klasor, 'oyun-paketi.json'), dok);
  yaz(join(klasor, 'kimlik-tablosu.json'), { surum: 1, kulupler: Object.fromEntries([
    tabloKayit('Klub A', 11), tabloKayit('Klub B', 12),
    tabloKayit('Klub C', null, { durum: 'bulunamadi', neden: 'ikinci-kanit-yok' }),
    tabloKayit('Klub D', 13, { kaynak: 'elle', kilitli: true, onaylar: [], apiAd: null, neden: 'elle' }), // elle onaylı: takım kaydı (ad) diskte yok
    tabloKayit('Klub E', '14' as any, { kaynak: 'elle', kilitli: false, onaylar: [], apiAd: 'Gerckulup Epsilon', neden: 'elle' }), // kilitsiz + metin kimlik
    tabloKayit('Klub F', null, { kaynak: 'elle', kilitli: true, durum: 'bulunamadi', neden: 'elle-yok', onaylar: [] }), // "karşılığı yok" kararı
    tabloKayit('Klub G', 15, { kaynak: 'ligler.json', onaylar: [], ligId: null, kanit: { ad: 1, sehir: null, ulke: null, kurulus: null, kadro: null, gecmisLig: null } }), // zayıf kanıt
    ['ZZZ|1|Klub Z', { anahtar: 'ZZZ|1|Klub Z', ulkeKodu: 'ZZZ', kademe: 1, paketKulup: 'Klub Z', apiTakimId: null, apiAd: null, ligId: null, durum: 'bulunamadi', kaynak: 'oto', kilitli: false, onaylar: [] }],
  ]) });
  yaz(join(klasor, 'ligler.json'), { surum: 2, ligler: [{ ulke: 'Turkey', kod: 'TUR', kademe: 1, apiId: 1001, apiAd: 'Gerclig Bir', durum: 'dogrulandi', oran: 0.9, anahtar: 'TUR-1' }] });
  // takım kayıtları: 11 stadyumlu, 12 venue adı boş; 13, 14, 15 YOK
  eskiDepo.hamYaz('teams', { league: 1001, season: 2025 }, yanit([takimK(11, 'Gerckulup Alfa', { id: 1, name: 'Gercstadyum Bir' }), takimK(12, 'Gerckulup Bravo', { id: 2, name: null })]));
  eskiDepo.hamYaz('leagues', { country: 'Turkey' }, yanit([
    { league: { id: 1001, name: 'Gerclig Bir', type: 'League' }, country: { name: 'Turkey' }, seasons: [{ year: 2025, start: '2025-08-01', end: '2026-05-30' }] },
    { league: { id: 206, name: 'Gerckupa Ulusal', type: 'Cup' }, country: { name: 'Turkey' }, seasons: [{ year: 2025, start: '2025-08-01', end: '2026-05-30' }] },
  ]));
  // oyuncular
  const ad = (id: number, name: string, first: string | null, last: string | null, birth: string | null, nat: string | null, stats: any[]) => ({ player: { id, name, firstname: first, lastname: last, birth: birth ? { date: birth, place: 'Sehirx', country: 'Turkey' } : {}, nationality: nat }, statistics: stats });
  eskiDepo.hamYaz('players', { team: 11, season: 2025, page: 1 }, yanit([
    ad(9001, 'B. Gercekli', 'Birinci', 'Gercekli', '1999-03-03', 'Turkey', [stat(11, 2025)]),
    ad(9002, 'A. Qrstuv', null, null, '1996-06-06', 'Turkey', [stat(11, 2025)]),
    ad(9003, 'C. Wxyzab', null, null, '1997-07-07', 'Turkey', [stat(11, 2024)]),
    ad(8004, 'Kemal Vurat', 'Kemal', 'Vurat', '1998-02-02', 'Turkey', [stat(11, 2025)]),
  ]));
  eskiDepo.hamYaz('players', { team: 12, season: 2025, page: 1 }, yanit([
    ad(9010, 'B. Yazilan', 'Bir', 'Yazilan', '1990-01-01', 'Turkey', [stat(12, 2025)]),
    ad(8001, 'Mert Ulkir', 'Mert', 'Ulkir', '1995-05-05', 'Turkey', [stat(12, 2025)]),
    ad(8007, 'Mert Ulkor', 'Mert', 'Ulkor', '1995-05-06', 'Turkey', [stat(12, 2025)]), // doğum günü çelişir: aday olmamalı
  ]));
  eskiDepo.hamYaz('players', { team: 99, season: 2025, page: 1 }, yanit([ad(8006, 'Orta Adai', 'Orta', 'Adai', '1993-09-09', 'Turkey', [stat(99, 2025)])]));
  eskiDepo.hamYaz('players/squads', { team: 12 }, yanit([{ team: { id: 12, name: 'Gerckulup Bravo' }, players: [{ id: 8003, name: 'Zeyd Kalen', age: 36, number: 9, position: 'Midfielder' }] }]));
  eskiDepo.hamYaz('players/squads', { team: 11 }, yanit([{ team: { id: 11, name: 'Gerckulup Alfa' }, players: [{ id: 9002, name: 'A. Qrstuv', age: 30, number: 5, position: 'Midfielder' }] }]));
  // 9002 için başka uç noktada tam ad (transfers): boru hattı yalnız players + players/squads okur
  eskiDepo.hamYaz('transfers', { player: 9002 }, yanit([{ player: { id: 9002, name: 'Abel Qrstuv' }, transfers: [{ date: '2023-07-01', type: 'Free', teams: { in: { id: 11, name: 'x' }, out: { id: 12, name: 'y' } } }] }]));
  eskiDepo.hamYaz('transfers', { player: 8001 }, yanit([{ player: { id: 8001, name: 'M. Ulkir' }, transfers: [{ date: '2023-07-01', type: 'Free', teams: { in: { id: 12, name: 'x' }, out: { id: 11, name: 'y' } } }] }]));
  const hoca = (id: number, takim: number, bas: string) => ({ id, name: `H. Hocaad${id}`, firstname: `Hocaad${id}`, lastname: `Hocasoy${id}`, career: [{ team: { id: takim, name: 'x' }, start: bas, end: null }] });
  eskiDepo.hamYaz('coachs', { team: 11 }, yanit([hoca(1, 11, '2020-07')]));
  eskiDepo.hamYaz('coachs', { team: 15 }, yanit([hoca(2, 15, '2021-07')]));
  depo.hamYaz('coachs', { team: 12 }, yanit([hoca(3, 12, '2027-01')])); // alındı 2027-06: başlangıçta görevde değil, güncel kipte görevde
  // esleme.json (elle yazıldı; motor kararı DEĞİL, tanının girdisi)
  yaz(join(klasor, 'esleme.json'), {
    surum: 2,
    kulupler: [{ oyunKulup: 'Klub A', oyunKulupKey: 'TUR|1|Klub A', apiTakimId: 11 }, { oyunKulup: 'Klub B', oyunKulupKey: 'TUR|1|Klub B', apiTakimId: 12 }],
    oyuncular: [
      { oyunKimlik: 'a1', apiId: 9001, guven: 0.95, gerekce: { ad: 1, dogum: 1, mevki: 1, no: null, uyruk: 1 } },
      { oyunKimlik: 'a2', apiId: 9002, guven: 0.9, gerekce: { ad: 0.8, dogum: 1, mevki: 1, no: null, uyruk: 1 } },
      { oyunKimlik: 'a3', apiId: 9003, guven: 0.9, gerekce: { ad: 0.8, dogum: 1, mevki: 1, no: null, uyruk: 1 } },
      { oyunKimlik: 'b1', apiId: 9010, guven: 0.95, gerekce: { ad: 1, dogum: 1, mevki: 1, no: null, uyruk: 1 } },
      { oyunKimlik: 'a8', apiId: 9008, guven: 0.5, gerekce: { ad: 0.5, dogum: null, mevki: null, no: null, uyruk: null } },
    ],
    eslesmeyenOyun: [
      { oyunKimlik: 'a4', kulup: 'Klub A', kulupKey: 'TUR|1|Klub A', neden: 'aday-yok' },
      { oyunKimlik: 'a5', kulup: 'Klub C', kulupKey: 'TUR|1|Klub C', neden: 'kulup-eslesmedi' },
      { oyunKimlik: 'a7', kulup: 'Klub A', kulupKey: 'TUR|1|Klub A', neden: 'api-kimligi-baska-oyuncuda' },
      { oyunKimlik: 'a9', kulup: 'Klub A', kulupKey: 'TUR|1|Klub A', neden: 'aday-yok' },
      { oyunKimlik: 'a10', kulup: 'Klub A', kulupKey: 'TUR|1|Klub A', neden: 'aday-yok' },
      { oyunKimlik: 'z1', kulup: 'Klub Z', kulupKey: 'ZZZ|1|Klub Z', neden: 'kulup-api-verisi-yok' },
    ],
    inceleme: [{ oyunKimlik: 'a6', kulup: 'Klub A', kulupKey: 'TUR|1|Klub A', neden: 'dusuk-guven', adaylar: [{ apiId: 8004, ad: 'Kemal Vurat', skor: 0.7 }] }],
  });
  // elle dosyası: geçerli, metin kimlik, paket dışı anahtar, tabloya uygulanmamış
  yaz(join(klasor, 'kulupler-elle.json'), { 'TUR|1|Klub D': 13, 'TUR|1|Klub E': '14', 'TUR|1|Klub X': 99, 'TUR|1|Klub C': 16 });
  if (ek.menu13 !== false) {
    // menü 13: klasörde alan adı uyuşmuyor ("Anahtar"/"Karar"), yerelde doğru başlıklı ama geçersiz karar içeren dosya
    yaz(join(klasor, 'kulup-kararlari.csv'), '\uFEFFAnahtar;Karar\r\nTUR|1|Klub C;16\r\n');
    yaz(join(yerel, 'kulup-kararlari.csv'), '\uFEFFanahtar;karar\r\nTUR|1|Klub C;#16\r\nTUR|1|Klub Yok;5\r\n');
  }
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel, API_FOOTBALL_ISIM: join(klasor, 'isimler-yok') } as unknown as NodeJS.ProcessEnv;
  const paketOyuncu = dok.nations.flatMap((n) => n.leagues).flatMap((l) => l.clubs).flatMap((c: any) => c.players).map((p: any) => p.key);
  return { klasor, yerel, env, paketOyuncu };
}

export const csvSatirlar = async (metin: string): Promise<Record<string, string>[]> => {
  const { csvOku } = await yukle('metin');
  const o = csvOku(metin);
  return o.satirlar.map((s: string[]) => Object.fromEntries(o.baslik.map((b: string, j: number) => [b, s[j]])));
};
