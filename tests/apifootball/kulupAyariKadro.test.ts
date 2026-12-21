/**
 * Kulüp ayarı: GÜNCEL ve KALICI kadro kapsamı, tarihli ayrılışlar, PA varsayılanı ve üç veri grubunun ayrılığı.
 * Bütün veri sentetiktir (uydurma oyuncu/kulüp adları, uydurma kimlikler); API sorgusu yoktur.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { ATTR_KEYS, POS_KEYS, POS_NATURAL, POS_WEIGHTS, POS_WEIGHT_SUMS } from '../../src/engine/model/attrs';
import { computeCa } from '../../src/engine/player/rating';
import { gecici, yukle, type Modul } from './araclar';

/* eslint-disable @typescript-eslint/no-explicit-any */
const DIZILIM: [string, number][] = [['GK', 2], ['DL', 2], ['DC', 3], ['DR', 2], ['DM', 2], ['MC', 3], ['AMC', 2], ['AML', 2], ['AMR', 2], ['ST', 3]];
const lcg = (tohum: number) => { let s = tohum >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

/** İki kulüplü sentetik döküm; Alfa'nın ilk kalecisi (anahtar `syn:kaleci1`) en iyi kaleci olacak biçimde güçlüdür. */
function dok(): Modul {
  const rnd = lcg(11);
  let sayac = 0;
  const kulupKur = (ad: string, kn: number, duzey: number) => {
    const players: Modul[] = [];
    for (const [mevki, adet] of DIZILIM) {
      for (let j = 0; j < adet; j++) {
        const p = POS_KEYS.indexOf(mevki as (typeof POS_KEYS)[number]);
        const w = POS_WEIGHTS[p]!;
        const attrs = ATTR_KEYS.map((_, i) => Math.max(10, Math.min(200, Math.round(duzey + w[i]! * 2.5 - 12 + (rnd() - 0.5) * 12 - (j > 0 ? 14 : 0)))));
        const posFam = POS_KEYS.map((m) => (m === mevki ? 20 : 3));
        const ca = computeCa(attrs, posFam);
        sayac++;
        players.push({
          key: `syn:${ad}:${mevki}${j}`, first: `Ad${sayac}`, last: `Soy${sayac}`, born: 1996, givenAttrs: [], baslangic: { durum: 'kadro', ayrilis: null },
          game: { id: sayac, ca, pa: ca + 12, attrs, clubId: kn, posFam, bestPos: mevki, wage: 100000, wageKaynak: 'tahmin', value: ca * 100000, gridV: Array.from({ length: 31 }, (_, d) => (ca + d - 15) * 100000), gridW: Array.from({ length: 31 }, (_, d) => 100000 + (ca + d - 15) * 1000) },
        });
      }
    }
    return { name: ad, key: `TUR|1|${ad}`, id: kn, gameId: kn, players };
  };
  return {
    startYear: 2026, startDay: { year: 2026, month: 7, day: 1 }, attrKeys: [...ATTR_KEYS],
    esit: { posKeys: [...POS_KEYS], posWeights: POS_WEIGHTS.map((w) => [...w]), posWeightSums: [...POS_WEIGHT_SUMS], posNatural: POS_NATURAL },
    nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [kulupKur('Alfa Kulübü', 0, 118), kulupKur('Beta Spor', 1, 124)] }] }],
  };
}

let M: Modul; let K: Modul;
beforeAll(async () => { M = await yukle('kulup-ayari'); K = await yukle('katman-oku'); });

const alfa = (d: Modul) => d.nations[0].leagues[0].clubs[0];
const sec = (d: Modul, mevki: string, j = 0) => alfa(d).players.find((o: Modul) => o.key === `syn:Alfa Kulübü:${mevki}${j}`);
const denetimSatiri = (o: Modul, guven: string, tarih = '2026-07-20', tur = 'kalici', yon = 'ayrilis') => ({ anahtar: K.kimlikAnahtari(o.key), oyunKimlik: o.key, kulup: 'Alfa Kulübü', yon, tarih, tur, kaynak: 'paket+api', guven, celiskiler: guven === 'celiskili' ? ['guncel-kadroda-hala-var'] : [] });
const onbirde = (r: Modul, o: Modul) => r.oyuncular.some((x: Modul) => x.anahtar === o.key);

describe('kulüp ayarı: tarihli ayrılış ve güncel/kalıcı kadro', () => {
  it('kaynağı DOĞRULANMIŞ tarihli ayrılış: ilk 11 adayı değil, güçlendirilmez; neden yakinda-ayrilacak (tarih ve güvenle raporlanır); yerine ikinci kaleci girer', () => {
    const d = dok();
    const gk = sec(d, 'GK');
    gk.baslangic.ayrilis = '2026-07-20'; // oyun bunu İŞLEMEZ: oyuncu 1 Temmuz kadrosundadır
    const taban = M.ayarHesapla({ dok: d, secici: 'Alfa' });
    expect(taban.oyuncular.some((x: Modul) => x.yuva === 'GK')).toBe(true);
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa', denetim: { satirlar: [denetimSatiri(gk, 'dogrulanmis')] } });
    expect(onbirde(r, gk)).toBe(false);
    expect(r.disi).toContainEqual({ ad: `${gk.first} ${gk.last}`, neden: 'yakinda-ayrilacak' });
    expect(r.kadro.ayrilacak).toHaveLength(1);
    expect(r.kadro.ayrilacak[0]).toMatchObject({ tarih: '2026-07-20', guven: 'dogrulanmis', tur: 'kalici', neden: 'yakinda-ayrilacak' });
    expect(r.oyuncular.find((x: Modul) => x.yuva === 'GK').anahtar).toBe(sec(d, 'GK', 1).key);
    expect(r.ayar.oyuncular[K.kimlikAnahtari(gk.key)]).toBeUndefined(); // ayar dosyasına girmez
  });

  it('tek-kaynak / çelişkili / eski-tarihli ayrılış: ayrılmış SAYILMAZ ama güçlendirilmez (ayrilis-dogrulanmadi)', () => {
    for (const guven of ['tek-kaynak', 'celiskili', 'eski-tarihli']) {
      const d = dok();
      const gk = sec(d, 'GK');
      gk.baslangic.ayrilis = '2026-07-20';
      const r = M.ayarHesapla({ dok: d, secici: 'Alfa', denetim: { satirlar: [denetimSatiri(gk, guven)] } });
      expect(onbirde(r, gk), guven).toBe(false);
      expect(r.disi).toContainEqual({ ad: `${gk.first} ${gk.last}`, neden: 'ayrilis-dogrulanmadi' });
      expect(r.kadro.ayrilacak, guven).toHaveLength(0);
      expect(r.kadro.dogrulanmadi, guven).toHaveLength(1);
    }
  });

  it('denetim dosyası yoksa paketin kendi tarihi tek-kaynak sayılır ve uyarı verilir (sessizce dahil edilmez)', () => {
    const d = dok();
    const gk = sec(d, 'GK');
    gk.baslangic.ayrilis = '2026-08-01';
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa' });
    expect(onbirde(r, gk)).toBe(false);
    expect(r.kadro.dogrulanmadi[0]).toMatchObject({ guven: 'tek-kaynak', kaynak: 'paket' });
    expect(r.uyarilar.join(' ')).toMatch(/Kaynak denetimi .* bulunamadı/);
  });

  it('--ayrilisi-yok-say <anahtar>: kullanıcı kararıyla oyuncu dahil edilir ve raporda ayrıca görünür; eşleşmeyen anahtar uyarılır', () => {
    const d = dok();
    const gk = sec(d, 'GK');
    gk.baslangic.ayrilis = '2026-07-20';
    const anahtar = K.kimlikAnahtari(gk.key);
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa', denetim: { satirlar: [denetimSatiri(gk, 'celiskili')] }, yokSay: [anahtar, 'hYOKBOYLEBIRANAHTAR'] });
    expect(onbirde(r, gk)).toBe(true);
    expect(r.kadro.yokSayilan.map((x: Modul) => x.anahtar)).toEqual([anahtar]);
    expect(r.uyarilar.join(' ')).toContain('hYOKBOYLEBIRANAHTAR');
  });

  it('1 Temmuz sonrası ayrılışı geçmiş bir tarihle karıştırılmaz: başlangıç gününden ÖNCEKİ paket tarihi adayı elemez', () => {
    const d = dok();
    const gk = sec(d, 'GK');
    gk.baslangic.ayrilis = '2026-06-15';
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa' });
    expect(onbirde(r, gk)).toBe(true);
  });

  it('güncel kip: güncel katman kadro tablosu bu kulübe yazdığı oyuncuyu dahil eder, başka kulübe yazdığını çıkarır; geliş çelişkiliyse dahil edilmez', () => {
    const d = dok();
    const betaGk = d.nations[0].leagues[0].clubs[1].players.find((o: Modul) => o.key === 'syn:Beta Spor:GK0');
    betaGk.game.attrs = betaGk.game.attrs.map((a: number) => a + 20); // güçlü gelen
    const alfaKey = K.kulupAnahtari('TUR', 'Alfa Kulübü');
    const betaKey = K.kulupAnahtari('TUR', 'Beta Spor');
    const gk = sec(d, 'GK');
    const katman = { surum: 1, kip: 'guncel-2026-27', oyuncular: {}, kadro: { [K.kimlikAnahtari(betaGk.key)]: { kulup: alfaKey }, [K.kimlikAnahtari(gk.key)]: { kulup: betaKey } } };
    const r = M.ayarHesapla({ dok: d, katman, secici: 'Alfa', kip: 'guncel-2026-27' });
    expect(r.kadro.guncelKatman).toBe(true);
    expect(onbirde(r, gk)).toBe(false);
    expect(r.disi).toContainEqual({ ad: `${gk.first} ${gk.last}`, neden: 'guncel-katmanda-baska-kulupte' });
    expect(r.kadro.gelen.map((x: Modul) => x.anahtar)).toContain(K.kimlikAnahtari(betaGk.key));
    // geliş kaydı çelişkili → dahil edilmez
    const celiskili = M.ayarHesapla({ dok: d, katman, secici: 'Alfa', kip: 'guncel-2026-27', denetim: { satirlar: [{ ...denetimSatiri(betaGk, 'celiskili', '2026-08-05', 'gelis-kalici', 'gelis'), kulup: 'Alfa Kulübü' }] } });
    expect(celiskili.kadro.gelen).toHaveLength(0);
    expect(celiskili.kadro.gelisDogrulanmadi).toHaveLength(1);
  });

  it('1 Temmuz kipinde geliş kaydı olan oyuncu dahil EDİLMEZ (başka kulüpte başlıyor); kullanıcıya uyarı verilir', () => {
    const d = dok();
    const betaGk = d.nations[0].leagues[0].clubs[1].players.find((o: Modul) => o.key === 'syn:Beta Spor:GK0');
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa', denetim: { satirlar: [{ ...denetimSatiri(betaGk, 'dogrulanmis', '2026-08-05', 'gelis-kalici', 'gelis'), kulup: 'Alfa Kulübü' }] } });
    expect(onbirde(r, betaGk)).toBe(false);
    expect(r.uyarilar.join(' ')).toMatch(/1 Temmuz'dan sonra geliyor/);
  });
});

describe('kulüp ayarı: PA varsayılanı korur, artış isteğe bağlıdır', () => {
  it('varsayılan: hiçbir oyuncunun PA değeri değişmez, ayar dosyasında paArtisi yok, metinde "PA (potansiyel): DEĞİŞMEDİ"; CA PA\'yı aşmaz', () => {
    const d = dok();
    for (const o of alfa(d).players) o.game.pa = o.game.ca + 1; // PA'ya yakın: CA artışı PA'da durur
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 2.5 });
    for (const x of r.oyuncular) { expect(x.paSonra).toBe(x.paOnce); expect(x.paArtis).toBe(0); expect(x.caSonra).toBeLessThanOrEqual(x.pa); }
    expect(Object.values(r.ayar.oyuncular).every((v: any) => v.pa === undefined && v.paArtisi === undefined)).toBe(true);
    expect(r.takim.paArtir).toBe(false);
    expect(r.takim.paYukselenOyuncu).toBe(0);
    expect(M.ozetMetni(r)).toContain('PA (potansiyel): DEĞİŞMEDİ');
    expect(M.ozetMetni(r)).not.toContain('PA da +');
  });

  it('--pa-artir: yalnızca açıkça istenirse PA yükselir; artış ayrı alanda (paArtisi) ve ayrı rapor sütunu/bölümünde; varsayılan çalışma "ne olurdu" önizlemesini taşır', () => {
    const d = dok();
    for (const o of alfa(d).players) o.game.pa = o.game.ca + 1;
    const varsayilan = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 2.5 });
    const acik = M.ayarHesapla({ dok: d, secici: 'Alfa', hedef: 2.5, paArtir: true });
    expect(acik.takim.paArtir).toBe(true);
    expect(acik.takim.paYukselenOyuncu).toBeGreaterThan(0);
    expect(acik.takim.onbirFark).toBeGreaterThan(varsayilan.takim.onbirFark);
    expect(Object.values(acik.ayar.oyuncular).some((v: any) => v.paArtisi > 0)).toBe(true);
    expect(M.ozetMetni(acik)).toContain('PA da +');
    expect(M.htmlMetni(acik)).toContain('PA da +');
    // Varsayılan çalışmada önizleme: açık çalışmanın aynı sayıları (yalnız bilgi).
    expect(varsayilan.paOnizleme).toMatchObject({ paYukselenOyuncu: acik.takim.paYukselenOyuncu, paArtisToplam: acik.takim.paArtisToplam });
  });

  it('eski `--pa-dokunma` bayrağı varsayılanla aynıdır; `--pa-artir` ile birlikte verilirse PA\'ya dokunulmaz kazanır', () => {
    const d = dok();
    for (const o of alfa(d).players) o.game.pa = o.game.ca + 1;
    const r = M.ayarHesapla({ dok: d, secici: 'Alfa', paArtir: true, paDokunma: true });
    expect(r.takim.paArtir).toBe(false);
    expect(r.takim.paYukselenOyuncu).toBe(0);
  });
});

describe('üç veri grubu ayrı: başlangıç kadrosu / API güncel kadrosu / geçmiş sezon', () => {
  it('geçmişte A kulübünde oynamış ama şimdi başka kulüpte olan oyuncu: A\'nın başlangıç ve güncel kadrosuna girmez; geçmiş performansı ise reyting kanıtında durur', async () => {
    const { Depo } = await yukle('depo');
    const KD = await yukle('kadro-durumu');
    const R = await yukle('reyting');
    const TA = 61001; const TB = 61002; const GEZGIN = 777;
    const klasor = gecici();
    let zaman = Date.parse('2026-09-01T00:00:00Z');
    const depo = new Depo(klasor, () => zaman);
    const sar = (response: unknown) => ({ response, results: 1, paging: { current: 1, total: 1 } });
    depo.hamYaz('players/squads', { team: TA }, sar([{ team: { id: TA, name: 'Takim A' }, players: [{ id: 1 }, { id: 2 }] }]));
    depo.hamYaz('players/squads', { team: TB }, sar([{ team: { id: TB, name: 'Takim B' }, players: [{ id: GEZGIN }] }]));
    zaman = Date.parse('2026-09-02T00:00:00Z');
    depo.hamYaz('transfers', { player: GEZGIN }, sar([{ player: { id: GEZGIN }, transfers: [{ date: '2025-06-10', type: '€ 2M', teams: { in: { id: TB }, out: { id: TA } } }] }]));
    const kay = KD.kadroKaynaklariKur(depo);
    // (1) başlangıç kadrosu: paket oyuncusu B kulübünde başlar (A'nın paket listesinde yok); (2) güncel kadro: B'de; (3) geçmiş: 2023-24 A satırları.
    const fark = KD.kulupKadroFarki(TA, new Set([1, 2]), new Map([[GEZGIN, new Set([TA, TB])]]), kay);
    expect(fark.yalnizGecmisSezonOyuncusu).toEqual([{ apiId: GEZGIN }]);
    expect(fark.guncelKadrodaPaketteYok.map((x: Modul) => x.apiId)).not.toContain(GEZGIN);
    const d = KD.oyuncuKadroDurumu({ apiId: GEZGIN, takimId: TA, kayitlar: [{ takimId: TA, sezon: 2023 }, { takimId: TA, sezon: 2024 }], baslangic: '2026-07-01' }, kay);
    expect(d.apiGuncelKadro).toBe(false);
    expect(d.durum).not.toBe('kadroda');
    // Kulüp ayarı: oyuncu paketin B kulübündedir; A'nın ilk 11 adaylarında bulunamaz.
    const dk = dok();
    const gezgin = { key: 'syn:gezgin', first: 'Gezgin', last: 'Deneme', born: 1996, givenAttrs: [], baslangic: { durum: 'kadro' }, game: { ...dk.nations[0].leagues[0].clubs[1].players[0].game, id: 9999, clubId: 1 } };
    dk.nations[0].leagues[0].clubs[1].players.push(gezgin);
    const r = M.ayarHesapla({ dok: dk, secici: 'Alfa' });
    expect(r.oyuncular.some((x: Modul) => x.anahtar === 'syn:gezgin')).toBe(false);
    // Geçmiş sezon performansı: sezon seçimi A takımındaki 2023-24 dakikaları ve B'deki 2025 dakikalarını BİRLİKTE kanıt sayar (takım fark etmez).
    const satir = (sezon: number, takimId: number, min: number) => ({ sezon, takimId, ham: { min } });
    const sc = R.sezonlariSec({ kayitlar: [satir(2023, TA, 2400), satir(2024, TA, 2000), satir(2025, TB, 1500)], baslangic: new Date(Date.UTC(2026, 6, 1)) });
    expect(sc.secilen.map((x: Modul) => x.yil)).toEqual([2025, 2024, 2023]);
    expect(sc.secilen.flatMap((x: Modul) => x.kayitlar.map((k: Modul) => k.takimId)).sort()).toEqual([TA, TA, TB]);
  });
});
