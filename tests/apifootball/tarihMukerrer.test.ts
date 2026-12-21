/**
 * V8 / TARIH: yakın tarihli mükerrer transferlerin tekilleştirilmesi, sezon toplamı dakikasının ayrılıştan sonra sayılmaması (`tarih-dogrulanamadi`),
 * maç tarihli kanıt ve katmana doğrulanmış tarihli işlem yazımı. Bütün veri SENTETİKTİR (uydurma ad ve kimlik); sorgu yok.
 */
import { describe, expect, it } from 'vitest';
import { gecici, yukle, type Modul } from './araclar';

const T = 51001;
const T2 = 51003;
const DIGER = 51002;
const ALFA = 'TUR|1|Alfa Kulübü';
const BETA = 'TUR|1|Beta Spor';
const sarmal = (response: unknown) => ({ response, results: 1, paging: { current: 1, total: 1 } });
const ALINDI = '2027-01-01T00:00:00Z';

interface Tr { date: string; type: string; in: number | null; out: number | null }
const tr = (x: Tr) => ({ date: x.date, type: x.type, teams: { in: x.in === null ? {} : { id: x.in, name: `Takim ${x.in}` }, out: x.out === null ? {} : { id: x.out, name: `Takim ${x.out}` } } });

async function dunya(opts: { oyuncular: { ad: string; apiId: number }[]; transferler: { id: number; liste: Tr[]; ek?: Tr[][] }[]; istatistikler?: { id: number; takim: number; sezon: number; dk: number }[]; macler?: { fixture: number; tarih: string; takim: number; id: number; dk: number }[]; kadroT?: number[] }) {
  const klasor = gecici();
  const { Depo } = await yukle('depo');
  let zaman = Date.parse(ALINDI);
  const depo = new Depo(klasor, () => zaman);
  depo.hamYaz('players/squads', { team: T }, sarmal([{ team: { id: T, name: 'Takim T' }, players: (opts.kadroT ?? [900]).map((id) => ({ id, name: `Oyuncu ${id}` })) }]));
  for (const t of opts.transferler) {
    depo.hamYaz('transfers', { player: t.id }, sarmal([{ player: { id: t.id, name: `Oyuncu ${t.id}` }, transfers: t.liste.map(tr) }]));
    // Aynı oyuncu için ikinci (ayrı zamanlı) ham kayıt: aynı olayın başka uçtan gelen kopyası.
    for (const [i, ek] of (t.ek ?? []).entries()) {
      zaman += 1000 * (i + 1);
      depo.hamYaz('transfers', { player: t.id, kopya: i + 1 }, sarmal([{ player: { id: t.id, name: `Oyuncu ${t.id}` }, transfers: ek.map(tr) }]));
    }
  }
  for (const s of opts.istatistikler ?? []) depo.hamYaz('players', { team: s.takim, season: s.sezon, page: s.id }, sarmal([{ player: { id: s.id, name: `Oyuncu ${s.id}` }, statistics: [{ team: { id: s.takim, name: `Takim ${s.takim}` }, league: { id: 1, season: s.sezon }, games: { minutes: s.dk, appearences: 10 } }] }]));
  for (const m of opts.macler ?? []) {
    depo.hamYaz('fixtures', { id: m.fixture }, sarmal([{ fixture: { id: m.fixture, date: `${m.tarih}T18:00:00+00:00` } }]));
    depo.hamYaz('fixtures/players', { fixture: m.fixture }, sarmal([{ team: { id: m.takim }, players: [{ player: { id: m.id }, statistics: [{ games: { minutes: m.dk } }] }] }]));
  }
  const klup = (key: string, ad: string, id: number) => ({
    key, name: ad, id, gameId: id,
    players: opts.oyuncular.filter(() => key === ALFA).map((o) => ({ key: `syn:${o.ad}:1999`, first: o.ad, last: 'Deneme', born: 1999, baslangic: { durum: 'kadro' }, game: null })),
  });
  const dok = { startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [klup(ALFA, 'Alfa Kulübü', 0), klup(BETA, 'Beta Spor', 1)] }] }] };
  const esleme = { kulupler: [{ oyunKulupKey: ALFA, apiTakimId: T }, { oyunKulupKey: BETA, apiTakimId: T2 }], oyuncular: opts.oyuncular.map((o) => ({ oyunKimlik: `syn:${o.ad}:1999`, apiId: o.apiId })) };
  const D = await yukle('ayrilis-denetim');
  const K = await yukle('kadro-durumu');
  const r = D.ayrilisKanitlari({ dok, esleme, depo });
  const bul = (ad: string, yon = 'ayrilis') => r.satirlar.filter((x: Modul) => x.oyunKimlik === `syn:${ad}:1999` && x.yon === yon);
  return { D, K, r, bul, depo, dok, esleme };
}

describe('mükerrer transfer: yakın tarihli ikizler', () => {
  it('1 gün farklı ikiz → tek işlem; 2 gün → tek işlem; seçilen/atılan tarih raporlanır', async () => {
    const { K, depo } = await dunya({
      oyuncular: [{ ad: 'Bir', apiId: 201 }],
      transferler: [
        { id: 201, liste: [{ date: '2026-08-12', type: '€ 3M', in: DIGER, out: T }, { date: '2026-08-13', type: '€ 3M', in: DIGER, out: T }] },
        { id: 202, liste: [{ date: '2026-08-12', type: 'Free', in: DIGER, out: T }, { date: '2026-08-14', type: 'Free', in: DIGER, out: T }] },
      ],
    });
    const k = K.kadroKaynaklariKur(depo);
    expect(k.transfer.get(201)).toHaveLength(1);
    expect(k.transfer.get(202)).toHaveLength(1);
    const g = k.mukerrer.find((x: Modul) => x.oyuncu === 201);
    expect(g).toMatchObject({ kayit: 2, secilen: '2026-08-12', atilan: ['2026-08-13'], neden: 'en-erken' });
    expect(k.mukerrer).toHaveLength(2);
  });

  it('3 gün fark → birleşmez (iki ayrı işlem kalır)', async () => {
    const { K, depo } = await dunya({ oyuncular: [], transferler: [{ id: 203, liste: [{ date: '2026-08-12', type: '€ 3M', in: DIGER, out: T }, { date: '2026-08-15', type: '€ 3M', in: DIGER, out: T }] }] });
    const k = K.kadroKaynaklariKur(depo);
    expect(k.transfer.get(203)).toHaveLength(2);
    expect(k.mukerrer).toHaveLength(0);
  });

  it('farklı tür (kiralık / kalıcı) ve farklı yön birleşmez', async () => {
    const { K, depo } = await dunya({
      oyuncular: [],
      transferler: [
        { id: 204, liste: [{ date: '2026-08-12', type: 'Loan', in: DIGER, out: T }, { date: '2026-08-13', type: '€ 3M', in: DIGER, out: T }] },
        { id: 205, liste: [{ date: '2026-08-12', type: '€ 3M', in: DIGER, out: T }, { date: '2026-08-13', type: '€ 3M', in: T, out: DIGER }] },
      ],
    });
    const k = K.kadroKaynaklariKur(depo);
    expect(k.transfer.get(204)).toHaveLength(2);
    expect(k.transfer.get(205)).toHaveLength(2);
    expect(k.mukerrer).toHaveLength(0);
  });

  it('gidiş-dönüş-gidiş (A→B, B→A, A→B) birleşmez', async () => {
    const { K, depo } = await dunya({
      oyuncular: [],
      transferler: [{ id: 206, liste: [{ date: '2026-08-10', type: 'Loan', in: DIGER, out: T }, { date: '2026-08-11', type: 'Loan', in: T, out: DIGER }, { date: '2026-08-12', type: 'Loan', in: DIGER, out: T }] }],
    });
    // Dönüş farklı (giren, çıkan) çiftidir ve iki gidişin arasındadır: üç kayıt korunur.
    const k = K.kadroKaynaklariKur(depo);
    expect(k.transfer.get(206)).toHaveLength(3);
    expect(k.mukerrer).toHaveLength(0);
  });

  it('üç kopya (gün, +1, +2) tek işlem olur; en çok tekrar eden tarih seçilir, eşitlikte en erken', async () => {
    const { K, depo } = await dunya({
      oyuncular: [],
      transferler: [
        // Aynı olayın ikinci ham kaydı 08-13'ü de içerir: 08-13 iki kez görülür → çoğunluk.
        { id: 207, liste: [{ date: '2026-08-12', type: '€ 3M', in: DIGER, out: T }, { date: '2026-08-13', type: '€ 3M', in: DIGER, out: T }, { date: '2026-08-14', type: '€ 3M', in: DIGER, out: T }], ek: [[{ date: '2026-08-13', type: '€ 3M', in: DIGER, out: T }]] },
        { id: 208, liste: [{ date: '2026-08-12', type: '€ 3M', in: DIGER, out: T }, { date: '2026-08-13', type: '€ 3M', in: DIGER, out: T }, { date: '2026-08-14', type: '€ 3M', in: DIGER, out: T }] },
      ],
    });
    const k = K.kadroKaynaklariKur(depo);
    expect(k.transfer.get(207)).toHaveLength(1);
    expect(k.transfer.get(207)[0].tarih).toBe('2026-08-13');
    expect(k.mukerrer.find((x: Modul) => x.oyuncu === 207)).toMatchObject({ kayit: 3, neden: 'cogunluk', secilen: '2026-08-13', atilan: ['2026-08-12', '2026-08-14'] });
    expect(k.transfer.get(208)[0].tarih).toBe('2026-08-12');
    expect(k.mukerrer.find((x: Modul) => x.oyuncu === 208)).toMatchObject({ kayit: 3, neden: 'en-erken' });
  });

  it('ayrılış denetimi: mükerrer tek satır olur; JSON grubu ad içermeden gösterir, CSV gerçek adı yerelde taşır', async () => {
    const { D, r } = await dunya({
      oyuncular: [{ ad: 'Fredx', apiId: 209 }],
      transferler: [{ id: 209, liste: [{ date: '2026-08-12', type: '€ 3M', in: DIGER, out: T }, { date: '2026-08-13', type: '€ 3M', in: DIGER, out: T }] }],
    });
    expect(r.satirlar.filter((x: Modul) => x.apiId === 209)).toHaveLength(1);
    expect(r.ozet.mukerrer).toMatchObject({ grup: 1, birlesenKayit: 2, oyunOyuncusuGrup: 1 });
    const json = JSON.stringify(D.ayrilisJson(r));
    expect(json).toContain('mukerrerGruplar');
    expect(json).toContain('2026-08-13');
    expect(json).not.toContain('Oyuncu 209');
    expect(json).not.toContain('209');
    expect(D.mukerrerCsv(r.mukerrer)).toContain('Oyuncu 209');
    expect(D.ayrilisMetni(r)).toContain('Mükerrer transfer: 1 grup');
  });
});

describe('ayrılış sonrası dakika: sezon toplamı tarih kanıtı değildir', () => {
  const liste: Tr[] = [{ date: '2026-08-12', type: '€ 3M', in: DIGER, out: T }];
  it('ayrılış sezonunun toplamı ayrıldığı takımda → tarih-dogrulanamadi (celiskili DEĞİL)', async () => {
    const { bul } = await dunya({ oyuncular: [{ ad: 'Sezon', apiId: 301 }], transferler: [{ id: 301, liste }], istatistikler: [{ id: 301, takim: T, sezon: 2026, dk: 231 }] });
    const s = bul('Sezon')[0];
    expect(s.guven).toBe('tarih-dogrulanamadi');
    expect(s.celiskiler).toEqual([]);
    expect(s.gecmisTutarli).toBe('tarih-dogrulanamadi');
  });
  it('ayrılıştan SONRA başlayan sezonda aynı takımda dakika → celiskili (sezon sınırı kanıt)', async () => {
    const { bul } = await dunya({ oyuncular: [{ ad: 'Sonra', apiId: 302 }], transferler: [{ id: 302, liste }], istatistikler: [{ id: 302, takim: T, sezon: 2027, dk: 400 }] });
    expect(bul('Sonra')[0]).toMatchObject({ guven: 'celiskili', celiskiler: ['ayrildiktan-sonra-ayni-takimda-oynadi'] });
  });
  it('dakika yoksa etkilenmez (doğrulanmış kalır)', async () => {
    const { bul } = await dunya({ oyuncular: [{ ad: 'Yok', apiId: 303 }], transferler: [{ id: 303, liste }] });
    expect(bul('Yok')[0].guven).toBe('dogrulanmis');
  });
  it('maç tarihli kanıt: ayrılıştan SONRA oynanmış maç → celiskili; yalnız ÖNCE oynanmış maç → tarih belirsizliği kalkar (doğrulanmış)', async () => {
    const sonra = await dunya({
      oyuncular: [{ ad: 'MacS', apiId: 304 }], transferler: [{ id: 304, liste }], istatistikler: [{ id: 304, takim: T, sezon: 2026, dk: 231 }],
      macler: [{ fixture: 1, tarih: '2026-08-02', takim: T, id: 304, dk: 90 }, { fixture: 2, tarih: '2026-08-30', takim: T, id: 304, dk: 90 }],
    });
    expect(sonra.bul('MacS')[0]).toMatchObject({ guven: 'celiskili', celiskiler: ['ayrildiktan-sonra-ayni-takimda-oynadi'] });
    const once = await dunya({
      oyuncular: [{ ad: 'MacO', apiId: 305 }], transferler: [{ id: 305, liste }], istatistikler: [{ id: 305, takim: T, sezon: 2026, dk: 231 }],
      macler: [{ fixture: 3, tarih: '2026-08-02', takim: T, id: 305, dk: 90 }],
    });
    expect(once.bul('MacO')[0]).toMatchObject({ guven: 'dogrulanmis', celiskiler: [] });
  });
});

describe('katmana doğrulanmış tarihli işlem yazımı', () => {
  it('yalnız doğrulanmış, başlangıçtan sonraki işlem yazılır; ad ve API kimliği yoktur; bedel yalnız açık yazılıysa', async () => {
    const { D, r } = await dunya({
      oyuncular: [{ ad: 'Katman', apiId: 401 }, { ad: 'Belirsiz', apiId: 402 }, { ad: 'Eski', apiId: 403 }],
      transferler: [
        { id: 401, liste: [{ date: '2026-08-12', type: '€ 3.5M', in: DIGER, out: T }, { date: '2026-08-13', type: '€ 3.5M', in: DIGER, out: T }] },
        { id: 402, liste: [{ date: '2026-08-12', type: 'Loan', in: DIGER, out: T }] },
        { id: 403, liste: [{ date: '2026-05-01', type: '€ 1M', in: DIGER, out: T }] },
      ],
      istatistikler: [{ id: 402, takim: T, sezon: 2026, dk: 120 }],
    });
    const harita = new Map([[T, 'k0000000000000001'], [DIGER, 'k0000000000000002']]);
    const l = D.katmanIslemleri(r, { kulupHaritasi: harita, baslangicGunu: '2026-07-01' });
    expect(l).toHaveLength(1); // 402: tarih-dogrulanamadi → yazılmaz; 403: başlangıçtan önce → yazılmaz; 401: ikiz tek işlem
    expect(l[0]).toMatchObject({ t: '2026-08-12', tur: 'kalici', cikan: 'k0000000000000001', giren: 'k0000000000000002', ucret: 3_500_000, guven: 'dogrulanmis' });
    expect(JSON.stringify(l)).not.toMatch(/Oyuncu|Katman|401/);
  });
});
