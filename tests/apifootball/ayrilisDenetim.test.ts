/**
 * Tarihli ayrılış/geliş kaynak denetimi (`ayrilis-denetim.mjs`) ve bunun kulüp ayarına (`kulup-ayari.mjs`) etkisi.
 * Bütün veri SENTETİKTİR: uydurma oyuncu/kulüp adları, uydurma kimlikler. Gerçek API sorgusu yoktur; ham kayıtlar `Depo.hamYaz` ile (enjekte edilmiş saatle) yazılır.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle, type Modul } from './araclar';

const T = 51001; // Alfa Kulübü
const T2 = 51003; // Beta Spor
const DIGER = 51002;
const ALFA = 'TUR|1|Alfa Kulübü';
const BETA = 'TUR|1|Beta Spor';

interface Oy { ad: string; apiId: number | null; baslangic?: Modul; kulup?: string }

const sarmal = (response: unknown) => ({ response, results: 1, paging: { current: 1, total: 1 } });

/** Sentetik dünya: iki kulüp, verilen oyuncular; ham kayıtlar `zaman` saatiyle yazılır. */
async function dunya(opts: {
  oyuncular: Oy[];
  kadrolar?: { takim: number; alindi: string; idler: number[] }[];
  transferler?: { id: number; alindi: string; liste: { date: string; type: string; in: number | null; out: number | null }[] }[];
  istatistikler?: { id: number; takim: number; sezon: number; dk: number }[];
}) {
  const klasor = gecici();
  const { Depo } = await yukle('depo');
  let zaman = Date.parse('2026-07-02T00:00:00Z');
  const depo = new Depo(klasor, () => zaman);
  for (const k of opts.kadrolar ?? []) {
    zaman = Date.parse(k.alindi);
    depo.hamYaz('players/squads', { team: k.takim }, sarmal([{ team: { id: k.takim, name: `Takim ${k.takim}` }, players: k.idler.map((id) => ({ id, name: `Oyuncu ${id}` })) }]));
  }
  for (const t of opts.transferler ?? []) {
    zaman = Date.parse(t.alindi);
    depo.hamYaz('transfers', { player: t.id }, sarmal([{ player: { id: t.id, name: `Oyuncu ${t.id}` }, transfers: t.liste.map((x) => ({ date: x.date, type: x.type, teams: { in: x.in === null ? {} : { id: x.in, name: `Takim ${x.in}` }, out: x.out === null ? {} : { id: x.out, name: `Takim ${x.out}` } } })) }]));
  }
  for (const s of opts.istatistikler ?? []) {
    depo.hamYaz('players', { team: s.takim, season: s.sezon, page: s.id }, sarmal([{ player: { id: s.id, name: `Oyuncu ${s.id}` }, statistics: [{ team: { id: s.takim, name: `Takim ${s.takim}` }, league: { id: 1, season: s.sezon }, games: { minutes: s.dk, appearences: 10 } }] }]));
  }
  const klup = (key: string, ad: string, id: number) => ({
    key, name: ad, id, gameId: id,
    players: opts.oyuncular.filter((o) => (o.kulup ?? ALFA) === key).map((o) => ({ key: `syn:${o.ad}:1999`, first: o.ad, last: 'Deneme', born: 1999, baslangic: { durum: 'kadro', ...(o.baslangic ?? {}) }, game: null })),
  });
  const dok = { startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [klup(ALFA, 'Alfa Kulübü', 0), klup(BETA, 'Beta Spor', 1)] }] }] };
  const esleme = {
    kulupler: [{ oyunKulupKey: ALFA, apiTakimId: T }, { oyunKulupKey: BETA, apiTakimId: T2 }],
    oyuncular: opts.oyuncular.filter((o) => o.apiId !== null).map((o) => ({ oyunKimlik: `syn:${o.ad}:1999`, apiId: o.apiId })),
  };
  const D = await yukle('ayrilis-denetim');
  const r = D.ayrilisKanitlari({ dok, esleme, depo });
  const bul = (ad: string, yon = 'ayrilis') => r.satirlar.filter((x: Modul) => x.oyunKimlik === `syn:${ad}:1999` && x.yon === yon);
  return { D, r, bul, dok, esleme, klasor };
}

describe('ayrılış denetimi: güven düzeyleri', () => {
  it('doğrulanmış: transfer kaydı + olaydan SONRA alınmış güncel kadro kaydı birlikte; paket ve API tek satırda birleşir', async () => {
    const { bul } = await dunya({
      oyuncular: [{ ad: 'Birinci', apiId: 101, baslangic: { ayrilis: '2026-07-20', ayrilisKaynak: 'sentetik' } }],
      kadrolar: [{ takim: T, alindi: '2026-09-01T00:00:00Z', idler: [900] }],
      transferler: [{ id: 101, alindi: '2026-09-01T00:00:00Z', liste: [{ date: '2026-07-22', type: '€ 3M', in: DIGER, out: T }] }],
    });
    const s = bul('Birinci');
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ guven: 'dogrulanmis', tur: 'kalici', kaynak: 'paket+api', celiskiler: [], paketTarih: '2026-07-20', tarih: '2026-07-22' });
  });

  it('tek kaynak: yalnız paket tarihi (API eşleşmesi yok) → tek-kaynak, tür belirsiz', async () => {
    const { bul } = await dunya({ oyuncular: [{ ad: 'Ikinci', apiId: null, baslangic: { ayrilis: '2026-08-10' } }] });
    expect(bul('Ikinci')[0]).toMatchObject({ guven: 'tek-kaynak', tur: 'belirsiz', kaynak: 'paket', apiId: null });
  });

  it('çelişkili: transfer kaydı var ama güncel kadro (olaydan sonra alınmış) oyuncuyu hâlâ listeliyor', async () => {
    const { bul } = await dunya({
      oyuncular: [{ ad: 'Ucuncu', apiId: 103 }],
      kadrolar: [{ takim: T, alindi: '2026-09-01T00:00:00Z', idler: [103] }],
      transferler: [{ id: 103, alindi: '2026-09-01T00:00:00Z', liste: [{ date: '2026-07-25', type: '€ 1M', in: DIGER, out: T }] }],
    });
    const s = bul('Ucuncu')[0];
    expect(s.guven).toBe('celiskili');
    expect(s.celiskiler).toContain('guncel-kadroda-hala-var');
  });

  it('eski tarihli: kadro kaydı olaydan ÖNCE alınmış → olayı doğrulayamaz', async () => {
    const { bul } = await dunya({
      oyuncular: [{ ad: 'Besinci', apiId: 105, kulup: BETA }],
      kadrolar: [{ takim: T2, alindi: '2026-07-10T00:00:00Z', idler: [900] }],
      transferler: [{ id: 105, alindi: '2026-07-10T00:00:00Z', liste: [{ date: '2026-07-18', type: 'Loan', in: DIGER, out: T2 }] }],
    });
    expect(bul('Besinci')[0]).toMatchObject({ guven: 'eski-tarihli', tur: 'kiralik-giden' });
  });

  it('aynı gün kayıt alınmışsa "olaydan sonra" sayılmaz (kayıt olaydan önceki durumu gösterebilir)', async () => {
    const { bul } = await dunya({
      oyuncular: [{ ad: 'Altinci', apiId: 106 }],
      kadrolar: [{ takim: T, alindi: '2026-07-22T12:00:00Z', idler: [900] }],
      transferler: [{ id: 106, alindi: '2026-07-22T12:00:00Z', liste: [{ date: '2026-07-22', type: '€ 2M', in: DIGER, out: T }] }],
    });
    expect(bul('Altinci')[0].guven).toBe('eski-tarihli');
  });
});

describe('ayrılış denetimi: tür sınıfları', () => {
  it('"Back from loan" çıkışı kalıcı ayrılış DEĞİL kiralık bitişidir; hedefsiz sezon sonu çıkışı sözleşme bitişi, geç hedefsiz çıkış serbest', async () => {
    const { bul } = await dunya({
      oyuncular: [{ ad: 'Yedinci', apiId: 107 }, { ad: 'Sekizinci', apiId: 108 }, { ad: 'Dokuzuncu', apiId: 109 }],
      kadrolar: [{ takim: T, alindi: '2027-01-01T00:00:00Z', idler: [900] }],
      transferler: [
        { id: 107, alindi: '2027-01-01T00:00:00Z', liste: [{ date: '2026-07-15', type: 'Back from loan', in: DIGER, out: T }] },
        { id: 108, alindi: '2027-01-01T00:00:00Z', liste: [{ date: '2026-07-05', type: 'N/A', in: null, out: T }] },
        { id: 109, alindi: '2027-01-01T00:00:00Z', liste: [{ date: '2026-12-05', type: 'N/A', in: null, out: T }] },
      ],
    });
    expect(bul('Yedinci')[0].tur).toBe('kiralik-bitisi');
    expect(bul('Sekizinci')[0].tur).toBe('sozlesme-bitisi');
    expect(bul('Dokuzuncu')[0].tur).toBe('serbest');
  });
});

describe('ayrılış denetimi: çelişki işaretleri', () => {
  it('paket tarihi ile API tarihi birleşemeyecek kadar ayrık (> 45 gün) → iki satır, ikisi de paket-api-tarih-farki ile çelişkili', async () => {
    const { bul } = await dunya({
      oyuncular: [{ ad: 'Onuncu', apiId: 110, baslangic: { ayrilis: '2026-07-20' } }],
      kadrolar: [{ takim: T, alindi: '2027-01-01T00:00:00Z', idler: [900] }],
      transferler: [{ id: 110, alindi: '2027-01-01T00:00:00Z', liste: [{ date: '2026-10-30', type: '€ 1M', in: DIGER, out: T }] }],
    });
    const s = bul('Onuncu');
    expect(s).toHaveLength(2);
    for (const x of s) { expect(x.guven).toBe('celiskili'); expect(x.celiskiler).toContain('paket-api-tarih-farki'); }
  });

  it('aynı gün iki farklı hedef → ayni-gun-iki-hedef; ayrıldığı takımda sonraki sezon dakika → ayrildiktan-sonra-ayni-takimda-oynadi', async () => {
    const { bul } = await dunya({
      oyuncular: [{ ad: 'Onbirinci', apiId: 111 }, { ad: 'Onikinci', apiId: 112 }],
      kadrolar: [{ takim: T, alindi: '2027-01-01T00:00:00Z', idler: [900] }],
      transferler: [
        { id: 111, alindi: '2027-01-01T00:00:00Z', liste: [{ date: '2026-08-01', type: '€ 1M', in: DIGER, out: T }, { date: '2026-08-01', type: '€ 2M', in: T2, out: T }] },
        { id: 112, alindi: '2027-01-01T00:00:00Z', liste: [{ date: '2026-08-01', type: '€ 1M', in: DIGER, out: T }] },
      ],
      // Ayrılıştan SONRA başlayan sezonda (2027) aynı takımda dakika: sezon sınırı tarih kanıtıdır → çelişki.
      istatistikler: [{ id: 112, takim: T, sezon: 2027, dk: 900 }],
    });
    expect(bul('Onbirinci').every((x: Modul) => x.celiskiler.includes('ayni-gun-iki-hedef'))).toBe(true);
    expect(bul('Onikinci')[0].celiskiler).toContain('ayrildiktan-sonra-ayni-takimda-oynadi');
  });

  it('aynı giren/çıkan/tür çifti ~1 yıl arayla iki kez kayıtlı → iki-yil-ayni-cift (olası yinelenen kayıt)', async () => {
    const { bul } = await dunya({
      oyuncular: [{ ad: 'Onucuncu', apiId: 113 }],
      kadrolar: [{ takim: T, alindi: '2027-09-01T00:00:00Z', idler: [900] }],
      transferler: [{ id: 113, alindi: '2027-09-01T00:00:00Z', liste: [{ date: '2026-08-01', type: 'Loan', in: DIGER, out: T }, { date: '2027-08-01', type: 'Loan', in: DIGER, out: T }] }],
    });
    expect(bul('Onucuncu').some((x: Modul) => x.celiskiler.includes('iki-yil-ayni-cift'))).toBe(true);
  });

  it('geliş: güncel kadro olaydan sonra oyuncuyu listelemiyorsa çelişkili; listeliyorsa doğrulanmış', async () => {
    const { bul } = await dunya({
      oyuncular: [{ ad: 'Ondorduncu', apiId: 114 }, { ad: 'Onbesinci', apiId: 115 }],
      kadrolar: [{ takim: T, alindi: '2026-12-01T00:00:00Z', idler: [115] }],
      transferler: [
        { id: 114, alindi: '2026-12-01T00:00:00Z', liste: [{ date: '2026-08-05', type: '€ 4M', in: T, out: DIGER }] },
        { id: 115, alindi: '2026-12-01T00:00:00Z', liste: [{ date: '2026-08-06', type: '€ 4M', in: T, out: DIGER }] },
      ],
    });
    expect(bul('Ondorduncu', 'gelis')[0]).toMatchObject({ guven: 'celiskili', tur: 'gelis-kalici' });
    expect(bul('Onbesinci', 'gelis')[0]).toMatchObject({ guven: 'dogrulanmis', tur: 'gelis-kalici' });
  });
});

describe('ayrılış denetimi: çıktılar', () => {
  it('CSV gerçek (API) adı taşır ve formül enjeksiyonuna karşı korunur; JSON AD İÇERMEZ; sorgu yok', async () => {
    const { D, r, klasor } = await dunya({
      oyuncular: [{ ad: 'Birinci', apiId: 101, baslangic: { ayrilis: '2026-07-20' } }],
      kadrolar: [{ takim: T, alindi: '2026-09-01T00:00:00Z', idler: [900] }],
      transferler: [{ id: 101, alindi: '2026-09-01T00:00:00Z', liste: [{ date: '2026-07-22', type: '=cmd', in: DIGER, out: T }] }],
    });
    const csv = D.ayrilisCsv(r.satirlar);
    expect(csv).toContain('Oyuncu 101'); // yerel CSV: API'deki ad
    expect(csv).toContain("'=cmd");
    const json = JSON.stringify(D.ayrilisJson(r));
    expect(json).not.toContain('Oyuncu 101');
    expect(json).not.toContain('Birinci Deneme'); // oyun adı da yok (anahtar test kimliğinden gelir)
    expect(json).toContain('dogrulanmis');
    expect(D.ayrilisMetni(r)).toContain('SORGU GÖNDERİLMEDİ');
    expect(klasor.length).toBeGreaterThan(0);
  });

  it('kaynak kodunda ağ çağrısı yok (fetch/http/istemci içe aktarılmaz)', () => {
    const kod = readFileSync(join(new URL('../../scripts/apifootball/', import.meta.url).pathname, 'ayrilis-denetim.mjs'), 'utf8');
    expect(kod).not.toMatch(/\bfetch\s*\(|from 'node:https?'|istemci\.mjs|baglanti\.mjs/);
  });
});
