/**
 * V8.2 maliyet planı REGRESYONU (SENTETİK; gerçek ad yok; SORGU YOK).
 * Eski hata: kalibrasyon üreticisi `parametre: 'id,season'` / `'player'` (eşittirsiz metin) + `adet: 833` yazıyordu; planlayıcı bunu boş parametre sayıp
 * `players` / `transfers` TEK satırına indiriyordu (3.344 sorgu → 1). Sözleşme doğrulayıcısı artık bunları geçersiz sayar.
 */
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { csvSatirlar } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const kos = async (sorgular: any[]) => {
  const { maliyetPlani } = await yukle('maliyet-plani');
  const k = gecici();
  return maliyetPlani({ env: { API_FOOTBALL_DIR: k } as any, planlayici: false, sorgular });
};
const S = (kategori: string, ucNokta: string, parametre: any, ek: any = {}) => ({ kategori, neden: 'n', ucNokta, parametre, adet: 1, kapsam: 'k', ...ek });
const csv = async (r: any) => csvSatirlar(String(r.dosyalar.find((x: any) => x.ad === 'maliyet/plan.csv').icerik));

describe('maliyet planı regresyonu', () => {
  it('eski hatalı girdi (eşittirsiz metin + toplu adet) plana GİRMEZ, geçersiz sayılır, toplam 1 olmaz', async () => {
    const r = await kos([
      { kategori: 'kalibrasyon-api-satiri-yok', neden: 'n', ucNokta: 'players', parametre: 'id,season', adet: 833, kapsam: 'k' },
      { kategori: 'mukerrer-kulup-belirsiz', neden: 'n', ucNokta: 'transfers', parametre: 'player', adet: 37, kapsam: 'k' },
    ]);
    expect(r.ozet.toplamSorgu).toBe(0);
    expect(r.ozet.tekilSatir).toBe(0);
    expect(r.ozet.toplamSorgu).not.toBe(1);
    expect(r.plan.gecersizGirdi).toBe(2);
    expect(r.plan.gecersizAdet).toBe(870);
    expect(r.plan.gecersiz.map((g: any) => g.neden).sort()).toEqual(['parametre-metin-esittirsiz', 'parametre-metin-esittirsiz']);
    expect(r.uyarilar.some((u: string) => u.startsWith('GEÇERSİZ'))).toBe(true);
    const md = String(r.dosyalar.find((x: any) => x.ad === 'maliyet/plan.md').icerik);
    expect(md).toContain('Geçersiz (plana alınmadı)');
    expect(md).toContain('kalibrasyon-api-satiri-yok');
  });

  it('geçerli nesne parametreli ama adet ≠ 1, boş parametre, eksik zorunlu parametre ve şablon işaretsiz kalemler geçersizdir', async () => {
    const { sorguDogrula } = await yukle('maliyet-plani');
    const neden = (s: any) => sorguDogrula(s).neden;
    expect(neden(S('a', 'players', { id: 1, season: 2024 }, { adet: 5 }))).toBe('adet-1-degil');
    expect(neden(S('a', 'players', {}))).toBe('parametre-bos');
    expect(neden(S('a', 'players', ''))).toBe('parametre-bos');
    expect(neden(S('a', 'players', undefined))).toBe('parametre-yok');
    expect(neden(S('a', 'players', { id: 1 }))).toBe('zorunlu-parametre-eksik');
    expect(neden(S('a', 'transfers', { season: 2024 }))).toBe('zorunlu-parametre-eksik');
    expect(neden(S('a', 'players', { team: '<takım>', season: 2025 }))).toBe('deger-sablon-isaretsiz');
    expect(neden(S('a', 'players', { id: '1,2', season: 2025 }))).toBe('deger-liste');
    expect(neden(S('a', 'players', { id: '', season: 2025 }))).toBe('deger-bos');
    expect(neden(S('a', 'players', { team: 5, season: 2025, page: '<n>' }, { sablon: true }))).toBe('ust-sinir-yok');
    expect(neden(S('a', 'bilinmeyen', { id: 1 }))).toBe('bilinmeyen-uc-nokta');
    expect(sorguDogrula(S('a', 'players', { id: 1, season: 2025 })).gecerli).toBe(true);
    expect(sorguDogrula(S('a', 'players', 'season=2025&id=1')).gecerli).toBe(true); // eski biçim somutsa kabul
    expect(sorguDogrula(S('a', 'players', { team: 5, season: 2025, page: '<n>' }, { sablon: true, ustSinir: 4 })).gecerli).toBe(true);
  });

  it('3 kategoriden gelen aynı {id, season} TEK satırdır; kategoriler ve faydalar birleşir', async () => {
    const r = await kos([
      S('kalibrasyon-api-satiri-yok', 'players', { id: 7, season: 2024 }, { fayda: { tur: 'reyting', hedef: 'h01' } }),
      S('mukerrer-sezon-belirsiz', 'players', { season: 2024, id: 7 }, { fayda: { tur: 'mukerrer', hedef: 'g01' } }),
      S('isim-kisaltma', 'players', 'id=7&season=2024', { fayda: { tur: 'isim', hedef: 'h01' } }),
    ]);
    expect(r.ozet).toMatchObject({ toplamSorgu: 1, tekilSatir: 1, girdiSatiri: 3, gecersiz: 0 });
    const satir = await csv(r);
    expect(satir).toHaveLength(1);
    expect(satir[0]!.kategori!.split('+').sort()).toEqual(['isim-kisaltma', 'kalibrasyon-api-satiri-yok', 'mukerrer-sezon-belirsiz']);
    expect(r.plan.fayda.toplam.enCokHedef).toBe(3);
    expect(r.plan.fayda.tur.isim).toMatchObject({ enCokHedef: 1, kesin: 1 }); // kısaltmalı ad → kesine yakın
    expect(r.plan.fayda.tur.reyting).toMatchObject({ enCokHedef: 1, kesin: 0, olasi: 1 });
  });

  it('hiçbir plan satırında players/transfers parametresiz değildir (karışık geçerli+geçersiz girdi)', async () => {
    const r = await kos([
      S('a', 'players', {}), S('a', 'transfers', {}), S('a', 'players', 'id,season', { adet: 9 }), S('a', 'transfers', { player: 3 }), S('a', 'players', { id: 3, season: 2023 }),
    ]);
    expect(r.plan.sorgular.length).toBe(2);
    for (const q of r.plan.sorgular) {
      if (q.ucNokta === 'players' || q.ucNokta === 'transfers') expect(Object.keys(q.parametre).length).toBeGreaterThan(0);
    }
    for (const x of await csv(r)) expect(x.parametre).not.toBe('');
  });

  it('1.572 oyuncu × ortalama 2,1 sezon sentetik somut girdi → toplam = tekil çift sayısı (3.3xx), tek satıra inmez', async () => {
    const girdi: any[] = [];
    const cift = new Set<string>();
    let n = 0;
    for (let o = 0; o < 1572; o += 1) {
      const sezon = o % 10 < 2 ? 3 : o % 10 < 9 ? 2 : 1; // ortalama ≈ 2,1
      for (let j = 0; j < sezon; j += 1) { const id = 5000 + o; const se = 2025 - j; cift.add(`${id}|${se}`); girdi.push(S('kalibrasyon-api-satiri-yok', 'players', { id, season: se })); n += 1; }
    }
    // üç kategori aynı çiftleri yeniden ister (tekilleşmeli)
    for (let i = 0; i < 300; i += 1) girdi.push(S('mukerrer-sezon-belirsiz', 'players', { season: girdi[i].parametre.season, id: girdi[i].parametre.id }));
    const r = await kos(girdi);
    expect(cift.size).toBe(n);
    expect(cift.size / 1572).toBeGreaterThan(2.0);
    expect(r.ozet.toplamSorgu).toBe(cift.size);
    expect(r.ozet.tekilSatir).toBe(cift.size);
    expect(r.ozet.girdiSatiri).toBe(n + 300);
    expect(r.plan.gecersizGirdi).toBe(0);
  });

  it('şablon ile somut birleşmez; şablon üst sınırı ayrı sayılır ve somut toplamı etkilemez', async () => {
    const r = await kos([
      S('a', 'players', { team: 5, season: 2025, page: 2 }),
      S('b', 'players', { team: 5, season: 2025, page: '<sayfa>' }, { sablon: true, ustSinir: 6, kapsam: 'k1' }),
      S('c', 'players', { page: '<sayfa>', season: 2025, team: 5 }, { sablon: true, ustSinir: 4, kapsam: 'k2' }),
    ]);
    expect(r.ozet).toMatchObject({ somut: 1, sablon: 10, toplamSorgu: 11, tekilSatir: 2 });
    const somutlar = r.plan.sorgular.filter((x: any) => x.somut);
    expect(somutlar).toHaveLength(1);
    expect(somutlar[0].parametre).toEqual({ page: '2', season: '2025', team: '5' });
    expect(r.plan.sorgular.find((x: any) => x.sablon).ustSinir).toBe(10);
  });

  it('aşama toplamları doğru: 0/1/2 ayrı, kümülatif; aşama 0 yoksa kalibrasyon satırlarından deterministik ≤100 örnek (alt küme)', async () => {
    const mk = (kat: string, i: number, asama?: number) => S(kat, 'players', { id: 100 + i, season: 2025 }, asama === undefined ? {} : { asama });
    const kal = Array.from({ length: 250 }, (_, i) => mk('kalibrasyon-api-satiri-yok', i));
    const isim = Array.from({ length: 30 }, (_, i) => mk('isim-kisaltma', 1000 + i));
    const iki = Array.from({ length: 12 }, (_, i) => mk('kalibrasyon-api-satiri-yok', 2000 + i, 2));
    const r1 = await kos([...kal, ...isim, ...iki]);
    expect(r1.plan.asamalar['0'].sorgu).toBe(100);
    expect(r1.plan.asamalar['1'].sorgu).toBe(250 - 100 + 30);
    expect(r1.plan.asamalar['2'].sorgu).toBe(12);
    expect(r1.plan.asamalar['2'].kumulatif).toBe(292);
    expect(r1.ozet).toMatchObject({ asama0: 100, asama1: 180, asama2: 12, toplamSorgu: 292 });
    const ornek = r1.plan.sorgular.filter((x: any) => x.orneklem);
    expect(ornek).toHaveLength(100);
    expect(ornek.every((x: any) => x.asama === 0 && x.kategori.every((k: string) => k.startsWith('kalibrasyon')))).toBe(true);
    // deterministik: girdi sırası değişse de aynı örnek, aynı plan özeti
    const r2 = await kos([...iki, ...[...isim].reverse(), ...[...kal].reverse()]);
    expect(r2.plan.planOzeti).toBe(r1.plan.planOzeti);
    expect(r2.plan.sorgular.filter((x: any) => x.orneklem).map((x: any) => x.parametre.id).sort()).toEqual(ornek.map((x: any) => x.parametre.id).sort());
    const md = String(r1.dosyalar.find((x: any) => x.ad === 'maliyet/plan.md').icerik);
    expect(md).toMatch(/Önerilen ilk adım:\*\* aşama 0 örneği \(100 sorgu/);
    // üreticiden aşama 0 gelirse örnek işaretlenmez
    const r3 = await kos([mk('kalibrasyon-api-satiri-yok', 1, 0), ...kal]);
    expect(r3.plan.sorgular.filter((x: any) => x.orneklem)).toHaveLength(0);
    expect(r3.plan.asamalar['0'].sorgu).toBe(1);
  });

  it('kota: aşama başına süre ve gün; kesin/olası fayda ayrımı kısaltmalı adı kesin sayar', async () => {
    const mk = (i: number) => S('isim-kisaltma', 'players', { id: i, season: 2025 }, { fayda: { tur: 'isim', hedef: `h${i}` } });
    const r = await kos([...Array.from({ length: 400 }, (_, i) => mk(i)), S('kalibrasyon-api-satiri-yok', 'players', { id: 9999, season: 2024 }, { fayda: { tur: 'reyting', hedef: 'hx' } })]);
    expect(r.plan.asamalar['1'].sureDakika).toBe(Math.ceil(r.plan.asamalar['1'].sorgu / 180));
    expect(r.plan.asamalar['1'].gunSayisi).toBeGreaterThanOrEqual(1);
    expect(r.plan.fayda.tur.isim).toMatchObject({ enCokHedef: 400, kesin: 400, olasi: 0 });
    expect(r.plan.fayda.tur.reyting).toMatchObject({ enCokHedef: 1, kesin: 0, olasi: 1 });
    expect(r.plan.sinirlar).toMatchObject({ dakikada: 180, gunde: 7000 });
  });
});
