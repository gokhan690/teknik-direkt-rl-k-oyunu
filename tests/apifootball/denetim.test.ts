/**
 * Mükerrer istatistik denetimi, hazırlık maçları ve dakika toplamları (SENTETİK ham veri; gerçek ad yok).
 * Düzeltilen sorun: aynı oyuncu-sezon-lig satırı iki takım sorgusundan birebir aynı gelip iki kez sayılıyordu.
 */
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { sahteHamYaz } from './sentetikHam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const satir = (takim: number, lig: number, sezon: number, min: number, gol: number, { ligAdi = 'Lig Bir', ulke = 'Turkey', sut = 40 }: any = {}) => ({
  team: { id: takim, name: `Takim ${takim}` }, league: { id: lig, name: ligAdi, country: ulke, season: sezon },
  games: { appearences: Math.round(min / 90), lineups: Math.round(min / 90), minutes: min, position: 'Attacker', rating: '6.9' },
  goals: { total: gol, assists: 2 }, shots: { total: sut, on: Math.round(sut / 2) }, passes: { total: 500, key: 10, accuracy: 80 },
  tackles: { total: 10, interceptions: 5 }, duels: { total: 100, won: 50 }, dribbles: { attempts: 20, success: 10 }, fouls: { drawn: 5, committed: 6 }, cards: { yellow: 1, red: 0 }, penalty: { scored: 0, missed: 0 },
});
const oyuncu = (id: number, ...stats: any[]) => ({ player: { id, name: `Oyuncu ${id}`, firstname: 'Ad', lastname: `Soyad${id}`, birth: { date: '2000-01-01' }, nationality: 'Turkey' }, statistics: stats });

async function kur(kayitlar: { sorgu: Record<string, unknown>; oyuncular: any[] }[]) {
  const klasor = gecici();
  await sahteHamYaz(klasor);
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  depo.hamYaz('leagues', { id: 667 }, { response: [{ league: { id: 667, name: 'Club Friendlies', type: 'Cup' }, country: { name: 'World', code: null }, seasons: [{ year: 2024, start: '2024-07-01', end: '2025-06-30', current: false, coverage: {} }] }], results: 1, paging: { current: 1, total: 1 } });
  let n = 0;
  for (const k of kayitlar) depo.hamYaz('players', { ...k.sorgu, x: n++ }, { response: k.oyuncular, results: k.oyuncular.length, paging: { current: 1, total: 1 } });
  const { ligKesfet } = await yukle('planlayici');
  const { kayitlariYukle } = await yukle('cikti');
  const ligler = ligKesfet(depo, {});
  return { yukle: (hazirlikDahil = false) => kayitlariYukle(depo, ligler, { klasor, hazirlikDahil }) };
}
const toplamDk = (o: any) => [...o.kayitlar.values()].reduce((a: number, k: any) => a + k.ham.min, 0);

describe('mükerrer istatistik denetimi', () => {
  it('aynı oyuncu-sezon-takım-lig satırı iki farklı takım sorgusundan gelirse BİR kez sayılır (önce/sonra dakika)', async () => {
    const s = satir(10011, 1001, 2024, 2880, 9);
    const k = await kur([
      { sorgu: { team: 10011, season: 2024 }, oyuncular: [oyuncu(900001, s)] },
      { sorgu: { team: 10012, season: 2024 }, oyuncular: [oyuncu(900001, s)] }, // başka takım sorgusu aynı satırı döndürdü
    ]);
    const o = k.yukle().oyuncular.get(900001);
    expect(toplamDk(o)).toBe(2880);
    expect(o.denetim.tekrar.length).toBe(1);
    expect(o.denetim.tekrarDk).toBe(2880);
    expect(o.denetim.onceDk).toBe(5760);
    expect(o.denetim.sonraDk).toBe(2880);
  });

  it('aynı lig-sezonda özdeş istatistik farklı takım kimliğiyle gelirse tek sayılır ve ŞÜPHELİ olarak raporlanır; sessizce silinmez', async () => {
    const k = await kur([
      { sorgu: { team: 10011, season: 2023 }, oyuncular: [oyuncu(900002, satir(10011, 1001, 2023, 3060, 7))] },
      { sorgu: { team: 10012, season: 2023 }, oyuncular: [oyuncu(900002, satir(10012, 1001, 2023, 3060, 7))] },
    ]);
    const o = k.yukle().oyuncular.get(900002);
    expect(toplamDk(o)).toBe(3060);
    expect(o.denetim.supheli.length).toBe(1);
    expect(o.denetim.supheli[0]).toMatchObject({ sezon: 2023, dakika: 3060 });
    expect(o.denetim.supheli[0].sayilanTakim).toBeTruthy();
    expect(o.denetim.supheli[0].atilanTakim).toBeTruthy();
    expect(o.denetim.supheliDk).toBe(3060);
  });

  it('gerçek sezon içi transfer (aynı lig, farklı takım, FARKLI istatistik) iki satır da korunur', async () => {
    const k = await kur([
      { sorgu: { id: 900003, season: 2024 }, oyuncular: [oyuncu(900003, satir(10011, 1001, 2024, 1200, 3, { sut: 20 }), satir(10012, 1001, 2024, 1500, 6, { sut: 31 }))] },
    ]);
    const o = k.yukle().oyuncular.get(900003);
    expect(toplamDk(o)).toBe(2700);
    expect(o.kayitlar.size).toBe(2);
    expect(o.denetim.supheli.length).toBe(0);
    expect(o.denetim.tekrar.length).toBe(0);
  });

  it('pilot tamamlama (players?id=&season=) ve takım sayfası aynı satırı verirse tek sayılır', async () => {
    const s = satir(10011, 1001, 2024, 2000, 5);
    const k = await kur([
      { sorgu: { team: 10011, season: 2024, page: 1 }, oyuncular: [oyuncu(900004, s)] },
      { sorgu: { id: 900004, season: 2024 }, oyuncular: [oyuncu(900004, s, satir(10019, 1001, 2023, 900, 1, { sut: 12 }))] },
    ]);
    const o = k.yukle().oyuncular.get(900004);
    expect(toplamDk(o)).toBe(2900); // 2000 (bir kez) + 900 (yalnız tamamlama kaydında bulunan ek sezon)
    expect(o.kayitlar.size).toBe(2);
  });

  it('bir sezonda 5.400 dakikayı aşan toplam şüpheli olarak işaretlenir', async () => {
    const k = await kur([{ sorgu: { id: 900005, season: 2024 }, oyuncular: [oyuncu(900005, satir(10011, 1001, 2024, 3000, 3, { sut: 10 }), satir(10012, 1001, 2024, 3100, 4, { sut: 11 }))] }]);
    const o = k.yukle().oyuncular.get(900005);
    expect(o.denetim.dakikaSupheli).toEqual([{ sezon: 2024, dakika: 6100 }]);
  });
});

describe('hazırlık maçları', () => {
  const kayitlar = (min: number) => [{ sorgu: { id: 900006, season: 2024 }, oyuncular: [oyuncu(900006, satir(10011, 1001, 2024, 2000, 5), satir(10011, 667, 2024, min, 4, { ligAdi: 'Club Friendlies', ulke: 'World', sut: 15 }))] }];

  it('varsayılan: hazırlık satırı dışlanır, dakikası ve satır sayısı denetimde görünür; bayrakla dahil edilir', async () => {
    const k = await kur(kayitlar(400));
    const varsayilan = k.yukle().oyuncular.get(900006);
    expect(toplamDk(varsayilan)).toBe(2000);
    expect(varsayilan.denetim.hazirlikSatir).toBe(1);
    expect(varsayilan.denetim.hazirlikDk).toBe(400);
    const dahil = k.yukle(true).oyuncular.get(900006);
    expect(toplamDk(dahil)).toBe(2400);
    expect([...dahil.kayitlar.values()].some((x: any) => x.tur === 'hazirlik')).toBe(true);
  });

  it('hazırlık satırı reyting hesabına varsayılan olarak girmez; yalnız hazırlık oynayan oyuncuda neden yazılır', async () => {
    const R = await yukle('reyting');
    const hz = { sezon: 2025, ligId: 667, sinif: 'E', tur: 'hazirlik', grupApi: 'Attacker', takimId: 1, ham: R.hamSayilar({ games: { minutes: 900, appearences: 10, lineups: 10 }, goals: { total: 6 }, shots: { total: 30, on: 15 } }) };
    const ref = R.referansKur([]);
    const r = R.oyuncuReyting({ kayitlar: [hz], yas: 25, oyun: { line: 'F', bestPos: 'ST', attrs: Array.from({ length: 53 }, () => 100), ca: 100, profBasis: null, givenAttrs: [], imported: [], olculenPaket: [] }, baslangic: new Date(Date.UTC(2026, 6, 1)), denetim: { hazirlikDk: 900, disiDk: 0 } }, ref, null);
    expect(r.durum).toBe('yetersiz-veri');
    expect(r.yetersizNeden).toBe('yalniz-hazirlik-ya-da-milli-takim');
  });
});
