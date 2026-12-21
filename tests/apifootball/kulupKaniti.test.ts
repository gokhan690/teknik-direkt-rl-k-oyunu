/**
 * Özdeş istatistik + FARKLI takım kimliği: doğru kulüp kanıtla seçilir (kadro, transfer, süreklilik, takım-lig); çelişki ya da kanıt yokken satır
 * hiçbir takıma yazılmaz ("kulüp belirsiz"); sonuç diske yazılma sırasına bağlı değildir. SENTETİK veri; gerçek ad yok.
 */
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { sahteHamYaz } from './sentetikHam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const A = 20011;
const B = 20012;
const LIG = 1001; // sentetik ham veride 2024 sezonu: 2024-08-10 .. 2025-05-25
const SEZON = 2024;

const satir = (takim: number, sezon: number, min: number, gol: number, sut = 40) => ({
  team: { id: takim, name: `Takim ${takim}` }, league: { id: LIG, name: 'Turkey Birinci Lig', country: 'Turkey', season: sezon },
  games: { appearences: Math.round(min / 90), lineups: Math.round(min / 90), minutes: min, position: 'Attacker', rating: '6.9' },
  goals: { total: gol, assists: 2 }, shots: { total: sut, on: Math.round(sut / 2) }, passes: { total: 500, key: 10, accuracy: 80 },
  tackles: { total: 10, interceptions: 5 }, duels: { total: 100, won: 50 }, dribbles: { attempts: 20, success: 10 }, fouls: { drawn: 5, committed: 6 }, cards: { yellow: 1, red: 0 }, penalty: { scored: 0, missed: 0 },
});
const oyuncu = (id: number, ...stats: any[]) => ({ player: { id, name: `Oyuncu ${id}`, firstname: 'Ad', lastname: `Soyad${id}`, birth: { date: '2000-01-01' }, nationality: 'Turkey' }, statistics: stats });
const sayfa = (response: any[]) => ({ response, results: response.length, paging: { current: 1, total: 1 } });

interface Kanit {
  /** `players/squads` anlık kadroları (sezon içi bir günde alınmış): takım → oyuncu kimlikleri */
  kadro?: Record<number, number[]>;
  /** `transfers?player=` kayıtları */
  transfer?: { tarih: string; giren: number; cikan: number }[];
  /** komşu sezon (2023) satırının takımı */
  komsu?: number;
  /** `teams?league=&season=` listesi */
  ligTakimlari?: number[];
  /** tam inmiş takım-sezon sayfası: takım → oyuncular */
  takimSayfasi?: Record<number, number[]>;
}

/** Özdeş vektörlü iki satırı (A ve B takım kimliğiyle) yazar; kanıtları ekler. `ters`: diske yazma sırası tersine çevrilir. */
async function kur(id: number, kanit: Kanit, ters = false) {
  const klasor = gecici();
  await sahteHamYaz(klasor);
  const { Depo } = await yukle('depo');
  const gun = Date.UTC(2025, 0, 15);
  const depo = new Depo(klasor, () => gun);
  const islemler: (() => void)[] = [];
  const s = (t: number) => satir(t, SEZON, 3060, 7);
  islemler.push(() => depo.hamYaz('players', { league: LIG, season: SEZON, page: 1, x: 'a' }, sayfa([oyuncu(id, s(A))])));
  islemler.push(() => depo.hamYaz('players', { league: LIG, season: SEZON, page: 1, x: 'b' }, sayfa([oyuncu(id, s(B))])));
  for (const [t, liste] of Object.entries(kanit.kadro ?? {})) {
    islemler.push(() => depo.hamYaz('players/squads', { team: Number(t) }, sayfa([{ team: { id: Number(t), name: `Takim ${t}` }, players: liste.map((p) => ({ id: p, name: `Oyuncu ${p}` })) }])));
  }
  if (kanit.transfer) {
    islemler.push(() => depo.hamYaz('transfers', { player: id }, sayfa([{ player: { id }, transfers: kanit.transfer!.map((t) => ({ date: t.tarih, teams: { in: { id: t.giren }, out: { id: t.cikan } } })) }])));
  }
  if (kanit.komsu) {
    islemler.push(() => depo.hamYaz('players', { league: LIG, season: SEZON - 1, page: 1, x: 'k' }, sayfa([oyuncu(id, satir(kanit.komsu!, SEZON - 1, 2500, 5, 33))])));
  }
  if (kanit.ligTakimlari) {
    islemler.push(() => depo.hamYaz('teams', { league: LIG, season: SEZON }, sayfa(kanit.ligTakimlari!.map((t) => ({ team: { id: t, name: `Takim ${t}` } })))));
  }
  for (const [t, liste] of Object.entries(kanit.takimSayfasi ?? {})) {
    islemler.push(() => depo.hamYaz('players', { team: Number(t), season: SEZON, page: 1 }, sayfa(liste.map((p) => oyuncu(p, satir(Number(t), SEZON, 1000, 1, 12))))));
  }
  for (const f of ters ? [...islemler].reverse() : islemler) f();
  const { ligKesfet } = await yukle('planlayici');
  const { kayitlariYukle } = await yukle('cikti');
  const ligler = ligKesfet(depo, {});
  const o = kayitlariYukle(depo, ligler, { klasor, hazirlikDahil: false }).oyuncular.get(id);
  return o;
}
/** Yalnız sınanan sezonun kayıtları (komşu sezon satırı süreklilik kanıtı olarak ayrıca bulunabilir). */
const sezonKayit = (o: any): [string, any][] => [...o.kayitlar.entries()].filter(([, k]: any) => k.sezon === SEZON);
const dakika = (o: any) => sezonKayit(o).reduce((a: number, [, k]: any) => a + k.ham.min, 0);
const anahtarlar = (o: any) => [...o.kayitlar.entries()].map(([a, k]: any) => `${a}|${k.takimId}|${k.kulupBelirsiz ? 'B' : '-'}`).sort();

/** Her senaryo iki yönde (kanıt A'yı / B'yi gösterir) ve iki yazma sırasında denenir: sonuç takım kimliği büyüklüğüne ya da sıraya bağlı değildir. */
function secildi(o: any, takim: number) {
  expect(dakika(o)).toBe(3060); // dakika yine BİR kez sayılır
  expect(sezonKayit(o).length).toBe(1);
  const k = sezonKayit(o)[0]![1];
  expect(k.takimId).toBe(takim);
  expect(k.kulupBelirsiz).toBeUndefined();
  expect(o.denetim.belirsiz.length).toBe(0);
  expect(o.denetim.supheli.length).toBe(1);
  expect(o.denetim.supheli[0]).toMatchObject({ karar: 'secildi', dakika: 3060 });
  expect(o.denetim.supheli[0].kanit.length).toBeGreaterThan(0);
}
function belirsiz(o: any, neden: string) {
  expect(dakika(o)).toBe(3060); // dakika yine BİR kez sayılır
  expect(sezonKayit(o).length).toBe(1);
  const [anahtar, k] = sezonKayit(o)[0]!;
  expect(anahtar).toBe(`${LIG}|${SEZON}|kulup-belirsiz`);
  expect(k.takimId).toBeNull();
  expect(k.takimAdi).toBeNull();
  expect(k.takimF).toBeNull(); // takım gücü düzeltmesi nötr
  expect(k.kulupBelirsiz).toBe(true);
  expect(k.adayTakimlar).toEqual([A, B]);
  expect(o.denetim.belirsiz.length).toBe(1);
  expect(o.denetim.belirsiz[0]).toMatchObject({ dakika: 3060, neden });
  expect(o.denetim.belirsizDk).toBe(3060);
  expect(o.denetim.supheli.every((x: any) => x.karar === 'belirsiz')).toBe(true);
}

describe('kulüp kanıtı: her kanıt türü tek başına doğru kulübü seçer', () => {
  it.each([[A], [B]])('(a) kadro: oyuncu yalnız %i kadrosunda → o seçilir (takım kimliği büyüklüğüne bağlı değil)', async (hedef) => {
    const diger = hedef === A ? B : A;
    const o = await kur(910001, { kadro: { [hedef]: [910001, 5], [diger]: [7, 8] } });
    secildi(o, hedef);
    expect(o.denetim.supheli[0].kanit.some((k: any) => k.tur === 'kadro')).toBe(true);
  });

  it.each([[A], [B]])('(a2) tam inmiş takım-sezon sayfasında oyuncu yoksa o aday elenir (%i kalır)', async (hedef) => {
    const diger = hedef === A ? B : A;
    const o = await kur(910002, { takimSayfasi: { [diger]: [7, 8] } });
    secildi(o, hedef);
  });

  it.each([[A], [B]])('(b) transfer tarihi: sezonun başından beri %i ile → o seçilir', async (hedef) => {
    const diger = hedef === A ? B : A;
    const o = await kur(910003, { transfer: [{ tarih: '2024-08-01', giren: hedef, cikan: diger }] });
    secildi(o, hedef);
    expect(o.denetim.supheli[0].kanit.some((k: any) => k.tur === 'transfer')).toBe(true);
  });

  it.each([[A], [B]])('(c) süreklilik: komşu sezonda yalnız %i görünüyorsa o seçilir', async (hedef) => {
    const o = await kur(910004, { komsu: hedef });
    secildi(o, hedef);
    expect(o.denetim.supheli[0].kanit.some((k: any) => k.tur === 'süreklilik')).toBe(true);
  });

  it.each([[A], [B]])('(d) takım-lig üyeliği: o lig-sezon listesinde yalnız %i varsa o seçilir', async (hedef) => {
    const diger = hedef === A ? B : A;
    const o = await kur(910005, { ligTakimlari: [hedef, 99999] });
    secildi(o, hedef);
    expect(diger).not.toBe(hedef);
    expect(o.denetim.supheli[0].kanit.some((k: any) => k.tur === 'takım-lig')).toBe(true);
  });
});

describe('kulüp kanıtı: çelişki ve kanıtsızlık', () => {
  it('çelişen kanıt (kadro A der, takım-lig listesi A yı dışlar) → kulüp belirsiz; satır hiçbir takıma yazılmaz', async () => {
    const o = await kur(910006, { kadro: { [A]: [910006], [B]: [7] }, ligTakimlari: [B] });
    belirsiz(o, 'celisen-kanit');
  });

  it('iki farklı kanıt farklı kulüpleri destekliyorsa (kadro A, süreklilik B) → belirsiz', async () => {
    const o = await kur(910007, { kadro: { [A]: [910007], [B]: [7] }, komsu: B });
    belirsiz(o, 'celisen-kanit');
  });

  it('hiç kanıt yoksa → belirsiz; kayıt alınma tarihi ve takım kimliği kanıt sayılmaz (en küçük kimlik de seçilmez)', async () => {
    const o = await kur(910008, {});
    belirsiz(o, 'kanit-yok');
    expect(o.kayitlar.get(`${LIG}|${SEZON}|${A}`)).toBeUndefined();
    expect(o.kayitlar.get(`${LIG}|${SEZON}|${B}`)).toBeUndefined();
  });

  it('kanıt ayırt etmiyorsa (iki aday da kadroda) → belirsiz', async () => {
    const o = await kur(910009, { kadro: { [A]: [910009], [B]: [910009] } });
    belirsiz(o, 'kanit-yok');
  });

  it('gerçek sezon içi geçiş (aynı lig, farklı takım, FARKLI istatistik) hâlâ iki satır olarak korunur ve belirsiz sayılmaz', async () => {
    const klasor = gecici();
    await sahteHamYaz(klasor);
    const { Depo } = await yukle('depo');
    const depo = new Depo(klasor);
    depo.hamYaz('players', { id: 910010, season: SEZON }, sayfa([oyuncu(910010, satir(A, SEZON, 1200, 3, 20), satir(B, SEZON, 1500, 6, 31))]));
    const { ligKesfet } = await yukle('planlayici');
    const { kayitlariYukle } = await yukle('cikti');
    const o = kayitlariYukle(depo, ligKesfet(depo, {}), { klasor, hazirlikDahil: false }).oyuncular.get(910010);
    expect(dakika(o)).toBe(2700);
    expect(o.kayitlar.size).toBe(2);
    expect(o.denetim.supheli.length).toBe(0);
    expect(o.denetim.belirsiz.length).toBe(0);
  });
});

describe('kulüp kanıtı: diske yazılma sırasından bağımsızlık', () => {
  const senaryolar: [string, Kanit][] = [
    ['kadro', { kadro: { [A]: [910020], [B]: [7] } }],
    ['transfer', { transfer: [{ tarih: '2024-08-01', giren: B, cikan: A }] }],
    ['süreklilik', { komsu: A }],
    ['takım-lig', { ligTakimlari: [B] }],
    ['çelişki', { kadro: { [A]: [910020], [B]: [7] }, ligTakimlari: [B] }],
    ['kanıtsız', {}],
  ];
  it.each(senaryolar)('%s: iki yazma sırasında aynı karar, aynı kayıt anahtarı, aynı gerekçe', async (_ad, kanit) => {
    const duz = await kur(910020, kanit, false);
    const ters = await kur(910020, kanit, true);
    expect(anahtarlar(ters)).toEqual(anahtarlar(duz));
    expect(ters.denetim.supheli.map((x: any) => [x.karar, x.neden, x.dakika])).toEqual(duz.denetim.supheli.map((x: any) => [x.karar, x.neden, x.dakika]));
    expect(ters.denetim.belirsiz.map((x: any) => x.neden)).toEqual(duz.denetim.belirsiz.map((x: any) => x.neden));
  });
});

describe('kulüp kanıtı: işlev düzeyi', () => {
  it('transferKalisOrani: sezonun tamamını bir takımda geçiren için 1, hiç geçirmeyen için 0, kayıt yoksa null', async () => {
    const K = await yukle('kulup-kaniti');
    const gun = (t: string) => Math.floor(Date.parse(`${t}T00:00:00Z`) / 86400000);
    const pencere = { bas: gun('2024-08-10'), bit: gun('2025-05-25') };
    const kay = [{ gun: gun('2024-08-01'), giren: B, cikan: A }];
    expect(K.transferKalisOrani(kay, B, pencere)).toBe(1);
    expect(K.transferKalisOrani(kay, A, pencere)).toBe(0);
    expect(K.transferKalisOrani([], A, pencere)).toBeNull();
    const ortada = [{ gun: gun('2024-12-01'), giren: B, cikan: A }];
    const a = K.transferKalisOrani(ortada, A, pencere);
    const b = K.transferKalisOrani(ortada, B, pencere);
    expect(a).toBeGreaterThan(0.2);
    expect(b).toBeGreaterThan(0.2);
    expect(a + b).toBeCloseTo(1, 5);
  });
});
