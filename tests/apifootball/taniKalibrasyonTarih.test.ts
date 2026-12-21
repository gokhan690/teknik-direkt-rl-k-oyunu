/**
 * Kalibrasyon tanısı: katmanda olup başlangıçta dünyada olmayan (game: null) oyuncunun tarihli işlemle sonradan girebilmesi ve katman-hesaplanan
 * uyumsuzluğu sınıfları (SENTETİK dünya; tarihli işlem katmana elle eklenir).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { pilotSentetikKur } from './pilotSentetik';

/* eslint-disable @typescript-eslint/no-explicit-any */
let sonuc: any;
let CSV: any;
let hOyunYok: string;
let kulupK: string;

beforeAll(async () => {
  const klasor = gecici();
  const yerel = gecici();
  await pilotSentetikKur(klasor);
  const { Depo } = await yukle('depo');
  new Depo(klasor).hamYaz('injuries', { league: 1001, season: 2025 }, { response: [{ player: { id: 999999, name: 'Sakat' }, fixture: { id: 1 }, league: { season: 2025 } }], results: 1, paging: { current: 1, total: 1 } });
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
  (await yukle('eslestir')).eslestir({ env });
  const C = await yukle('cikti');
  C.reytingHesapla({ env });
  C.reytingHesapla({ env, kip: 'guncel-2026-27' });
  (await yukle('iceaktar')).iceAktar({ env, simdi: () => Date.UTC(2026, 11, 21, 12), enAz: 5 });
  const K = await yukle('katman-oku');
  hOyunYok = K.kimlikAnahtari('tur:oyuncu-0-31:' + (1990 + ((0 * 5 + 31 * 3) % 14)));
  kulupK = K.kulupAnahtari('TUR', 'Klub Bravo');
  // Katman: tarihli işlem ekle (doğrulanmış; game:null oyuncu Bravo'ya 2026-08-20'de katılır) ve bir hesaplananı katmandan çıkar (yalnız hesaplanan sınıfı).
  const yol = join(yerel, 'kalibrasyon-katmani.json');
  const katman = JSON.parse(readFileSync(yol, 'utf8'));
  katman.tarihliIslemler = [{ o: hOyunYok, t: '2026-08-20', tur: 'kalici', cikan: null, giren: kulupK, guven: 'dogrulanmis' }];
  const hHesap = K.kimlikAnahtari('tur:oyuncu-0-1:' + (1990 + ((0 * 5 + 1 * 3) % 14)));
  delete katman.oyuncular[hHesap];
  writeFileSync(yol, JSON.stringify(katman));
  // Belirsiz kulüp ve belirsiz sezon kayıtları (reyting-sonuc denetim alanları): ek sorgu planına girmeli.
  const rp = join(klasor, 'reyting-sonuc.json');
  const rs = JSON.parse(readFileSync(rp, 'utf8'));
  const satir = rs.sonuc.find((x: any) => x.reyting.durum === 'tamam' && x.kategori !== 'oyun-verisi-yok');
  satir.denetim.belirsiz = [{ sezon: 2025, ligId: 1001, dakika: 1000, adaylar: [{ takimId: 5001, ad: 'x' }, { takimId: 5002, ad: 'y' }], neden: 'kanit-yok', kanit: [] }];
  satir.denetim.mukerrerBelirsiz = [{ tur: 'sezon', sezon: 2024, ligId: 1001, dakika: 500, adaylar: [{ sezon: 2024, ligId: 1001, takimId: 5001 }, { sezon: 2023, ligId: 1001, takimId: 5001 }] }];
  writeFileSync(rp, JSON.stringify(rs));
  const T = await yukle('tani-kalibrasyon');
  CSV = await yukle('metin');
  sonuc = { r: T.taniKalibrasyon({ env }), hHesap };
}, 180_000);

describe('kalibrasyon tanısı: tarihli işlem ve uyumsuzluk sınıfları', () => {
  it('belirsiz kulüp ve sezon kayıtları ek sorgu planına girer (çalıştırılmaz)', () => {
    const k = sonuc.r.sorgular.filter((x: any) => x.kategori === 'mukerrer-kulup-belirsiz');
    expect(k.length).toBe(1);
    expect(k[0].ucNokta).toBe('transfers');
    expect(k[0].adet).toBe(1);
    expect(Object.keys(k[0].parametre)).toEqual(['player']);
    expect(Number.isInteger(k[0].parametre.player)).toBe(true);
    expect(k[0].fayda.tur).toBe('mukerrer');
    // Sezon belirsiz: her (oyuncu, sezon) çifti ayrı somut istek; id sorgusu diskte görülen çift çıkarılır (aday çift 2, biri zaten sorgulanmış).
    const s = sonuc.r.sorgular.filter((x: any) => x.kategori === 'mukerrer-sezon-belirsiz');
    expect(s.length).toBeGreaterThanOrEqual(1);
    expect(s.length).toBeLessThanOrEqual(2);
    for (const x of s) {
      expect(x.ucNokta).toBe('players');
      expect(x.adet).toBe(1);
      expect(Object.keys(x.parametre).sort()).toEqual(['id', 'season']);
      expect([2023, 2024]).toContain(x.parametre.season);
    }
    expect(sonuc.r.ozet.belirsizGrup).toBe(1);
  });

  it('game:null katman oyuncusunun tarihli girişi CSV ve özette görünür', () => {
    const d = sonuc.r.dosyalar.find((x: any) => x.ad === 'kalibrasyon/oyuncu-uzlasma.csv');
    const t = CSV.csvOku(String(d.icerik));
    const k = (a: string) => t.baslik.indexOf(a);
    const s = t.satirlar.find((x: string[]) => x[1] === hOyunYok);
    expect(s[k('tarihliIslemSayisi')]).toBe('1');
    expect(s[k('ilkTarihliGirisTarihi')]).toBe('2026-08-20');
    expect(s[k('ilkTarihliGirisTuru')]).toBe('kalici');
    expect(sonuc.r.ozet.oyunVerisiYokTarihliGiren).toBe(1);
    const md = String(sonuc.r.dosyalar.find((x: any) => x.ad === 'kalibrasyon/uzlasma-ozet.md').icerik);
    expect(md).toContain('2026-08');
    expect(md).toContain('tarihli işlemle');
  });

  it('hesaplanan ama katmanda olmayan oyuncu hesaplanan-katman-yok sınıfına düşer; fark denklemi tutar', () => {
    const d = sonuc.r.dosyalar.find((x: any) => x.ad === 'kalibrasyon/oyuncu-uzlasma.csv');
    const t = CSV.csvOku(String(d.icerik));
    const k = (a: string) => t.baslik.indexOf(a);
    const s = t.satirlar.find((x: string[]) => x[1] === sonuc.hHesap);
    expect(s[k('temmuz_hesaplandi')]).toBe('evet');
    expect(s[k('temmuz_katmanda')]).toBe('hayir');
    expect(s[k('temmuz_farkSinifi')]).toMatch(/^hesaplanan-katman-yok:/);
    const o = sonuc.r.ozet;
    expect(o.hesaplananKatmanYokBaslangic).toBe(1);
    expect(o.katmanOyuncuBaslangic - o.reytingHesaplananBaslangic).toBe(o.katmanVarHesaplananDegilBaslangic - o.hesaplananKatmanYokBaslangic);
  });
});
