/**
 * Yarışma ayrımı ve özdeş istatistik denetimi (SENTETİK ham veri; uydurma adlar). Gerçek pilotta görülen hatalar:
 *  - lig + ulusal kupa + süper kupa aynı (sezon, tür, sınıf, takım) anahtarında tek satıra toplanıyor, etiket ilk yarışmanın adı oluyordu;
 *  - kapsam dışı ülkenin kupaları, aynı takımın lig satırı yoksa "lig" sayılıyordu;
 *  - aynı oyuncunun aynı istatistik satırı başka sezon/yarışma kimliği altında tekrar ediyor, dakika çift sayılıyordu.
 */
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { sahteHamYaz } from './sentetikHam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const LIG_DISI_LIG = 7001; // kapsam dışı ülkede LİG (türü veriden: League)
const LIG_DISI_KUPA = 7002; // kapsam dışı ülkede ulusal kupa (türü veriden: Cup)
const SUPER_KUPA = 7003; // türü veriden: Cup
const TURSUZ = 7004; // tür verisi yok, adında genel sözcük yok
const TURSUZ_KUPA_ADLI = 7005; // tür verisi yok, adında genel "cup" sözcüğü var
const TUR_LIG = 1001; // paket ligi

type Opt = { ligAdi?: string; ulke?: string; sut?: number; gol?: number; rating?: string; mac?: number };
const satir = (takim: number, lig: number, sezon: number, min: number, { ligAdi = 'Lig', ulke = 'Spain', sut = 40, gol = 3, rating = '6.9', mac }: Opt = {}) => ({
  team: { id: takim, name: `Takim ${takim}` }, league: { id: lig, name: ligAdi, country: ulke, season: sezon },
  games: { appearences: mac ?? Math.max(1, Math.round(min / 90)), lineups: mac ?? Math.max(1, Math.round(min / 90)), minutes: min, position: 'Midfielder', rating },
  goals: { total: gol, assists: 2 }, shots: { total: sut, on: Math.round(sut / 2) }, passes: { total: 500 + sut, key: 10, accuracy: 80 },
  tackles: { total: 10, interceptions: 5 }, duels: { total: 100, won: 50 }, dribbles: { attempts: 20, success: 10 }, fouls: { drawn: 5, committed: 6 }, cards: { yellow: 1, red: 0 }, penalty: { scored: 0, missed: 0 },
});
const oyuncu = (id: number, ...stats: any[]) => ({ player: { id, name: `Oyuncu ${id}`, firstname: 'Ad', lastname: `Soyad${id}`, birth: { date: '1995-01-01' }, nationality: 'Spain' }, statistics: stats });

async function kur(oyuncular: any[], { tipVerisi = true }: { tipVerisi?: boolean } = {}) {
  const klasor = gecici();
  await sahteHamYaz(klasor);
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  if (tipVerisi) {
    depo.hamYaz('leagues', { country: 'Spain' }, {
      response: [
        { league: { id: LIG_DISI_LIG, name: 'Lig Alfa', type: 'League' }, country: { name: 'Spain' }, seasons: [] },
        { league: { id: LIG_DISI_KUPA, name: 'Ulusal Kupa Alfa', type: 'Cup' }, country: { name: 'Spain' }, seasons: [] },
        { league: { id: SUPER_KUPA, name: 'Birinci Mac Alfa', type: 'Cup' }, country: { name: 'Spain' }, seasons: [] }, // adında genel sözcük YOK: tür yalnız veriden
      ], results: 3, paging: { current: 1, total: 1 },
    });
  }
  oyuncular.forEach((o, i) => depo.hamYaz('players', { id: o.player.id, season: 2025, x: i }, { response: [o], results: 1, paging: { current: 1, total: 1 } }));
  const { ligKesfet } = await yukle('planlayici');
  const cikti = await yukle('cikti');
  const ligler = ligKesfet(depo, {});
  const sonuc = cikti.kayitlariYukle(depo, ligler, { klasor, hazirlikDahil: false });
  return { klasor, depo, cikti, sonuc };
}
const toplamDk = (o: any) => [...o.kayitlar.values()].reduce((a: number, k: any) => a + k.ham.min, 0);

describe('yarışma anahtarı ve türü', () => {
  it('aynı takım+sezonda lig, ulusal kupa, süper kupa ve türü bilinmeyen yarışma AYRI satırdır; tür ve maç sayıları doğru', async () => {
    const { sonuc, cikti } = await kur([oyuncu(910001,
      satir(1, TUR_LIG, 2025, 2700, { ligAdi: 'Pack Lig', ulke: 'Turkey', sut: 80, mac: 30 }),
      satir(1, LIG_DISI_KUPA, 2025, 300, { ligAdi: 'Ulusal Kupa Alfa', sut: 11, mac: 4 }),
      satir(1, SUPER_KUPA, 2025, 90, { ligAdi: 'Birinci Mac Alfa', sut: 3, mac: 1 }),
      satir(1, TURSUZ, 2025, 450, { ligAdi: 'Turnuva Beta', sut: 17, mac: 6 }),
    )]);
    const o = sonuc.oyuncular.get(910001);
    const satirlar = cikti.istatistikSatirlari([...o.kayitlar.values()], { startY: 2026 });
    expect(satirlar.length).toBe(4);
    const by = (id: number) => satirlar.find((s: any) => s.ligId === id);
    expect(by(TUR_LIG)).toMatchObject({ tur: 'lig', min: 2700, mac: 30 });
    expect(by(LIG_DISI_KUPA)).toMatchObject({ tur: 'kupa', min: 300, mac: 4, yarismaTipi: 'Cup', tipKaynak: 'veri' });
    expect(by(SUPER_KUPA)).toMatchObject({ tur: 'kupa', min: 90, mac: 1, yarismaTipi: 'Cup', tipKaynak: 'veri' });
    expect(by(TURSUZ)).toMatchObject({ tur: 'bilinmiyor', min: 450, mac: 6, yarismaTipi: 'bilinmiyor', tipKaynak: 'yok' });
    expect(satirlar.reduce((a: number, s: any) => a + s.min, 0)).toBe(2700 + 300 + 90 + 450); // dakika kaybolmaz, çift sayılmaz
    expect(toplamDk(o)).toBe(3540);
  });

  it('kapsam dışı ülkenin kupası tür verisi "Cup" ise LİG sayılmaz (aynı takımın lig satırı olmasa bile); "League" ise lig', async () => {
    const { sonuc } = await kur([oyuncu(910002,
      satir(2, LIG_DISI_KUPA, 2025, 1500, { sut: 30, mac: 17 }), // yalnız kupa satırı: eskiden "kapsam dışı lig" olurdu
      satir(3, LIG_DISI_LIG, 2024, 2000, { sut: 55, mac: 25 }),
    )]);
    const k = [...sonuc.oyuncular.get(910002).kayitlar.values()] as any[];
    expect(k.find((x) => x.ligId === LIG_DISI_KUPA)).toMatchObject({ tur: 'kupa', yarismaTipi: 'Cup' });
    expect(k.find((x) => x.ligId === LIG_DISI_LIG)).toMatchObject({ tur: 'lig', yarismaTipi: 'League', tipKaynak: 'veri' });
  });

  it('tür verisi yok: genel "cup" sözcüğü kupa sayar ve "ad ile tahmin" işaretlenir; sözcüksüz ad "bilinmiyor" ve raporlanır (lig sayılmaz)', async () => {
    const { sonuc } = await kur([oyuncu(910003,
      satir(4, TURSUZ_KUPA_ADLI, 2025, 800, { ligAdi: 'Zeta Cup', sut: 21, mac: 9 }),
      satir(4, TURSUZ, 2025, 1200, { ligAdi: 'Turnuva Beta', sut: 25, mac: 14 }),
    )], { tipVerisi: false });
    const k = [...sonuc.oyuncular.get(910003).kayitlar.values()] as any[];
    expect(k.find((x) => x.ligId === TURSUZ_KUPA_ADLI)).toMatchObject({ tur: 'kupa', yarismaTipi: 'Cup', tipKaynak: 'ad' });
    expect(k.find((x) => x.ligId === TURSUZ)).toMatchObject({ tur: 'kupa', yarismaTipi: 'bilinmiyor', tipKaynak: 'yok' }); // kupa ağırlığı, lig DEĞİL
    expect(sonuc.bilinmeyenYarisma).toEqual([{ ligId: TURSUZ, ulke: 'Spain', satir: 1, dakika: 1200, oyuncu: 1 }]);
  });

  it('eski disk verisi (leagues kaydı hiç yok) yüklenir; pakette olan lig etkilenmez', async () => {
    const { sonuc } = await kur([oyuncu(910004, satir(5, TUR_LIG, 2025, 2000, { ulke: 'Turkey', mac: 22 }))], { tipVerisi: false });
    const k = [...sonuc.oyuncular.get(910004).kayitlar.values()] as any[];
    expect(k).toHaveLength(1);
    expect(k[0]).toMatchObject({ tur: 'lig', yarismaTipi: 'League', tipKaynak: 'paket' });
    expect(sonuc.bilinmeyenYarisma).toEqual([]);
  });
});

describe('özdeş istatistik: farklı yarışma ve sezon', () => {
  it('lig satırı ile birebir aynı vektörlü kupa satırı kopyadır: dakika tek kez sayılır, lig satırı kalır, kanıt kayıtlıdır', async () => {
    const lig = satir(6, LIG_DISI_LIG, 2025, 1563, { sut: 64, gol: 1, mac: 19 });
    const kupa = satir(6, LIG_DISI_KUPA, 2025, 1563, { sut: 64, gol: 1, mac: 19 });
    const { sonuc } = await kur([oyuncu(910005, lig, kupa)]);
    const o = sonuc.oyuncular.get(910005);
    expect(toplamDk(o)).toBe(1563);
    expect([...o.kayitlar.values()].map((k: any) => k.ligId)).toEqual([LIG_DISI_LIG]);
    expect(o.denetim.mukerrerDk).toBe(1563);
    const g = sonuc.mukerrerGruplar.find((x: any) => x.oyuncu === 910005);
    expect(g).toMatchObject({ tur: 'ayni-sezon-farkli-yarisma', karar: 'secildi', sayilanDk: 1563, atilanDk: 1563 });
    expect(g.kayitlar.map((k: any) => [k.ligId, k.tutuldu])).toEqual([[LIG_DISI_LIG, true], [LIG_DISI_KUPA, false]].sort((a, b) => Number(a[0]) - Number(b[0])));
    expect(g.kayitlar.every((k: any) => k.parmakIzi === g.kayitlar[0].parmakIzi && k.kaynaklar.length > 0)).toBe(true);
  });

  it('aynı satır üç sezonda ve iki yarışmada (türü bilinmeyen lig + ad-kupa) tekrarlarsa tek sayılır; gerçek satır yarışma türü makullüğüyle seçilir', async () => {
    const v = { sut: 64, gol: 1, mac: 19 };
    const { sonuc } = await kur([oyuncu(910006,
      satir(7, TURSUZ, 2023, 1563, { ligAdi: 'Turnuva Beta', ...v }),
      satir(7, TURSUZ_KUPA_ADLI, 2023, 1563, { ligAdi: 'Zeta Cup', ...v }),
      satir(7, TURSUZ_KUPA_ADLI, 2024, 1563, { ligAdi: 'Zeta Cup', ...v }),
      satir(7, TURSUZ_KUPA_ADLI, 2025, 1563, { ligAdi: 'Zeta Cup', ...v }),
    )], { tipVerisi: false });
    const o = sonuc.oyuncular.get(910006);
    expect(toplamDk(o)).toBe(1563);
    expect([...o.kayitlar.values()].map((k: any) => [k.sezon, k.ligId])).toEqual([[2023, TURSUZ]]);
    expect(o.denetim.mukerrerDk).toBe(3 * 1563);
    expect(o.denetim.mukerrerBelirsiz).toEqual([]);
    const g = sonuc.mukerrerGruplar.find((x: any) => x.oyuncu === 910006);
    expect(g.kayitlar).toHaveLength(4);
    expect(g.kayitlar.filter((k: any) => k.tutuldu)).toHaveLength(1);
    expect(g.kayitlar.find((k: any) => k.sezon === 2025).sebep).toBe('ligle-ozdes-kopya-yarisma');
  });

  it('kanıt karar veremezse (iki kupa, iki sezon) dakika yine tek kez sayılır, en eski sezon tutulur ve KARAR "belirsiz" işaretlenip raporlanır', async () => {
    const v = { sut: 33, gol: 0, mac: 8 };
    const { sonuc } = await kur([oyuncu(910007, satir(8, LIG_DISI_KUPA, 2024, 520, v), satir(8, LIG_DISI_KUPA, 2023, 520, v))]);
    const o = sonuc.oyuncular.get(910007);
    expect(toplamDk(o)).toBe(520);
    const k = [...o.kayitlar.values()] as any[];
    expect(k).toHaveLength(1);
    expect(k[0]).toMatchObject({ sezon: 2023, mukerrerBelirsiz: 'sezon' });
    expect(o.denetim.mukerrerBelirsiz).toHaveLength(1);
    expect(o.denetim.mukerrerBelirsizDk).toBe(520);
    expect(sonuc.mukerrerGruplar.find((x: any) => x.oyuncu === 910007)).toMatchObject({ karar: 'belirsiz', belirsizTur: 'sezon', tur: 'farkli-sezon' });
  });

  it('kanıt (takımın o lig-sezonda oynadığı maç sayısı) seçer: oyuncunun maçı takım maçını aşan sezon kopyadır', async () => {
    const klasor = gecici();
    await sahteHamYaz(klasor);
    const { Depo } = await yukle('depo');
    const depo = new Depo(klasor);
    const v = { sut: 41, gol: 2, mac: 30 };
    depo.hamYaz('players', { id: 910008, season: 2025 }, { response: [oyuncu(910008, satir(9, TUR_LIG, 2024, 2600, { ulke: 'Turkey', ...v }), satir(9, TUR_LIG, 2023, 2600, { ulke: 'Turkey', ...v }))], results: 1, paging: { current: 1, total: 1 } });
    const ts = (sezon: number, oynanan: number) => depo.hamYaz('teams/statistics', { team: 9, league: TUR_LIG, season: sezon }, { response: { team: { id: 9 }, league: { id: TUR_LIG, season: sezon }, fixtures: { played: { total: oynanan } }, goals: { for: { total: { total: 50 } }, against: { total: { total: 40 } } } } });
    ts(2023, 20); // 2023'te takım yalnız 20 maç oynamış: 30 maçlık satır imkânsız
    ts(2024, 34);
    const { ligKesfet } = await yukle('planlayici');
    const cikti = await yukle('cikti');
    const sonuc = cikti.kayitlariYukle(depo, ligKesfet(depo, {}), { klasor, hazirlikDahil: false });
    const o = sonuc.oyuncular.get(910008);
    expect([...o.kayitlar.values()].map((k: any) => k.sezon)).toEqual([2024]);
    expect(sonuc.mukerrerGruplar.find((x: any) => x.oyuncu === 910008)).toMatchObject({ karar: 'secildi' });
    expect(o.denetim.mukerrerBelirsiz).toEqual([]);
  });

  it('yalnız puan (rating) farkı olan kopya (aynı lig-sezon, iki takım kimliği) özdeş sayılır: 1324 dk iki kez sayılmaz', async () => {
    const { sonuc } = await kur([oyuncu(910009,
      satir(10, TUR_LIG, 2025, 1324, { ulke: 'Turkey', sut: 50, mac: 15, rating: '7.300000' }),
      satir(11, TUR_LIG, 2025, 1324, { ulke: 'Turkey', sut: 50, mac: 15, rating: '7.29' }),
    )]);
    expect(toplamDk(sonuc.oyuncular.get(910009))).toBe(1324);
    expect(sonuc.oyuncular.get(910009).denetim.supheli.length).toBe(1);
  });

  it('gerçekten farklı satırlar (farklı istatistik) hiçbir dakika kaybettirmez', async () => {
    const { sonuc } = await kur([oyuncu(910010,
      satir(12, TUR_LIG, 2025, 2000, { ulke: 'Turkey', sut: 50, mac: 25 }),
      satir(12, LIG_DISI_KUPA, 2025, 400, { sut: 12, mac: 5 }),
      satir(12, TUR_LIG, 2024, 2000, { ulke: 'Turkey', sut: 51, mac: 25 }), // dakika aynı, istatistik farklı
    )]);
    const o = sonuc.oyuncular.get(910010);
    expect(toplamDk(o)).toBe(4400);
    expect(o.denetim.mukerrerDk).toBe(0);
    expect(sonuc.mukerrerGruplar.filter((x: any) => x.oyuncu === 910010)).toEqual([]);
  });
});

describe('denetim dosyası', () => {
  it('mukerrer-denetim.json ve .csv yazılır, AD İÇERMEZ, ham kayıtlar yan yana ve kaynak sorgu/alınma zamanı görünür', async () => {
    const v = { sut: 64, gol: 1, mac: 19 };
    const { sonuc, klasor } = await kur([oyuncu(910011, satir(13, LIG_DISI_LIG, 2025, 1563, v), satir(13, LIG_DISI_KUPA, 2025, 1563, v))]);
    const M = await yukle('mukerrer');
    const d = M.mukerrerDenetimiKur(sonuc.mukerrerGruplar, { uretim: 'test' });
    const y = M.mukerrerDenetimiYaz(d, klasor);
    expect(existsSync(y.json) && existsSync(y.csv)).toBe(true);
    const json = readFileSync(y.json, 'utf8');
    const csv = readFileSync(y.csv, 'utf8');
    for (const yasak of ['Takim', 'Oyuncu', 'Soyad', 'Lig Alfa', 'Ulusal Kupa']) { expect(json).not.toContain(yasak); expect(csv).not.toContain(yasak); }
    expect(JSON.parse(json).ozet).toMatchObject({ grup: 1, secildi: 1, belirsiz: 0, atilanDakika: 1563 });
    expect(csv.split('\r\n')[0]).toContain('parmakIzi');
    expect(csv).toContain('players?id=910011');
    expect(M.mukerrerOzetMetni(d)).toContain('1 şüpheli grup');
  });
});

describe('mukerrer komutu ve tür doldurma', () => {
  it('mukerrer komutu sorgusuz çalışır, dosyaları yazar ve tür verisi eksik yarışmayı uyarıyla listeler', async () => {
    const klasor = gecici();
    await sahteHamYaz(klasor);
    const { Depo } = await yukle('depo');
    const depo = new Depo(klasor);
    const v = { sut: 64, gol: 1, mac: 19 };
    depo.hamYaz('players', { id: 910012, season: 2025 }, { response: [oyuncu(910012, satir(14, TURSUZ, 2025, 1563, v), satir(14, TURSUZ_KUPA_ADLI, 2025, 1563, { ligAdi: 'Zeta Cup', ...v }))], results: 1, paging: { current: 1, total: 1 } });
    const { mukerrerKos } = await yukle('mukerrer-kos');
    const r = mukerrerKos({ env: { API_FOOTBALL_DIR: klasor } });
    expect(existsSync(r.yollar.json)).toBe(true);
    expect(r.denetim.ozet.grup).toBe(1);
    expect(r.metin).toContain(`${TURSUZ} (Spain`);
    expect(r.metin).toContain('lig-turleri');
  });

  it('lig-turleri: plan 1 sorgu gösterir, kayıt varsa 0; onay verilmezse sorgu atılmaz', async () => {
    const klasor = gecici();
    await sahteHamYaz(klasor);
    const L = await yukle('lig-turleri');
    const env = { API_FOOTBALL_DIR: klasor };
    expect(L.ligTurleriPlanMetni(env)).toContain('TAHMİNİ SORGU: 1');
    const log: string[] = [];
    const r = await L.ligTurleriDoldur({ env, soru: async () => 'H', log: (m: string) => log.push(m) });
    expect(r).toMatchObject({ sebep: 'iptal', harcanan: 0 });
    expect(log.join('\n')).toContain('hiçbir sorgu gönderilmedi');
    const { Depo } = await yukle('depo');
    new Depo(klasor).hamYaz('leagues', {}, { response: [], results: 0 });
    expect(L.ligTurleriPlanMetni(env)).toContain('TAHMİNİ SORGU: 0');
    expect(await L.ligTurleriDoldur({ env, soru: async () => 'E', log: () => {} })).toMatchObject({ sebep: 'zaten-var' });
  });
});
