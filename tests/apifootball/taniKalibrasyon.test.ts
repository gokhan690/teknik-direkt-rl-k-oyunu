/**
 * Kalibrasyon tanısı (V82A; SENTETİK dünya, gerçek ad/veri yok): sayı tanımlarının kod yoluyla birebir aynılığı, `game: null` + 'tamam' oyuncunun
 * "katman var, hesaplanan değil" sınıfı, beş grup dosyasının içeriği, şüpheli kopya listesi; çıktıda ham JSON/anahtar/gerçek ad yok.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';
import { pilotSentetikKur } from './pilotSentetik';

/* eslint-disable @typescript-eslint/no-explicit-any */
let klasor: string;
let yerel: string;
let beklenen: any;
let ozetle: any;
let T: any;
let dok: any;
const csv: Record<string, { baslik: string[]; satirlar: string[][] }> = {};
let CSV: any;
let kalibrasyonCikti: any;

const bornOf = (c: number, i: number) => 1990 + ((c * 5 + i * 3) % 14);
const anahtar = (c: number, i: number) => `tur:oyuncu-${c}-${i}:${bornOf(c, i)}`;

function ekOyuncu(taban: any, no: number, last: string, born: number) {
  const p = JSON.parse(JSON.stringify(taban));
  p.key = `tur:ek-${no}:${born}`; p.first = 'Ek'; p.last = last; p.born = born; p.game.id = 880100 + no; p.no = 40 + no;
  return p;
}

function statSatiri(takim: number, lig: number, sezon: number, dk: number, ligAdi: string) {
  return {
    team: { id: takim, name: `Klup ${takim}` }, league: { id: lig, name: ligAdi, country: 'Turkey', season: sezon },
    games: { appearences: Math.round(dk / 90), lineups: Math.round(dk / 90), minutes: dk, position: 'Midfielder', rating: '6.90', captain: false },
    goals: { total: 2, assists: 1, saves: null, conceded: null }, shots: { total: 20, on: 8 }, passes: { total: 500, key: 10, accuracy: 80 },
    tackles: { total: 30, interceptions: 12, blocks: null }, duels: { total: 100, won: 50 }, dribbles: { attempts: 10, success: 5, past: null },
    fouls: { drawn: 10, committed: 10 }, cards: { yellow: 2, yellowred: 0, red: 0 }, penalty: { scored: 0, missed: 0, saved: 0 },
  };
}

beforeAll(async () => {
  klasor = gecici();
  yerel = gecici();
  beklenen = await pilotSentetikKur(klasor);
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  // Ek paket oyuncuları: yalnız kariyer sonrası sezon (2026) ve yalnız hazırlık satırı olanlar.
  dok = JSON.parse(readFileSync(join(klasor, 'oyun-paketi.json'), 'utf8'));
  const alfa = dok.nations[0].leagues[0].clubs[0];
  const ks = ekOyuncu(alfa.players[0], 1, 'Karsonra', 1999);
  const hm = ekOyuncu(alfa.players[0], 2, 'Hazirlik', 1998);
  const sifir = ekOyuncu(alfa.players[0], 3, 'Sifirdakika', 1997);
  alfa.players.push(ks, hm, sifir);
  // game: null oyuncuya neden kodu ve U19 bayrağı (döküm alanları).
  for (const k of dok.nations[0].leagues[0].clubs.slice(0, 4)) {
    const n = k.players.find((p: any) => p.game === null);
    if (n) n.gameNeden = { kod: 'sonradan-geldi', katilis: '2026-08-20', katilisKaynak: 'k1' };
  }
  writeFileSync(join(klasor, 'oyun-paketi.json'), JSON.stringify(dok));
  const apiOy = (no: number, last: string, born: number) => ({ id: 710000 + no, name: `X. ${last}Api`, firstname: 'Ek', lastname: `${last}Api`, birth: { date: `${born}-03-04` }, nationality: 'Turkey' });
  const a1 = apiOy(1, 'Karsonra', 1999);
  const a2 = apiOy(2, 'Hazirlik', 1998);
  const a3 = apiOy(3, 'Sifirdakika', 1997);
  depo.hamYaz('players', { team: 5001, season: 2026, page: 1 }, { response: [{ player: a1, statistics: [statSatiri(5001, 1001, 2026, 900, 'Lig Bir')] }], results: 1, paging: { current: 1, total: 1 } });
  depo.hamYaz('players', { team: 5001, season: 2025, page: 2 }, { response: [{ player: a2, statistics: [statSatiri(5001, 667, 2025, 600, 'Club Friendlies')] }, { player: a3, statistics: [statSatiri(5001, 1001, 2025, 0, 'Lig Bir')] }], results: 2, paging: { current: 1, total: 1 } });
  const sq = depo.hamOku('players/squads', { team: 5001 });
  sq.response[0].players.push({ id: a1.id, name: a1.name, age: 27, number: 41, position: 'Midfielder' }, { id: a2.id, name: a2.name, age: 28, number: 42, position: 'Midfielder' }, { id: a3.id, name: a3.name, age: 29, number: 43, position: 'Midfielder' });
  depo.hamYaz('players/squads', { team: 5001 }, { response: sq.response, results: 1, paging: { current: 1, total: 1 } });
  // Sakatlık kapsamı: lig-sezonda herhangi bir kayıt varsa her oyuncunun sezon sayacı (0 dahil) bilinir → `injuryProne` adayı `game: null` oyuncuda da üretilir.
  depo.hamYaz('injuries', { league: 1001, season: 2025 }, { response: [{ player: { id: 999999, name: 'Sakat' }, fixture: { id: 1 }, league: { season: 2025 } }], results: 1, paging: { current: 1, total: 1 } });
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
  (await yukle('eslestir')).eslestir({ env });
  const C = await yukle('cikti');
  ozetle = C.reytingHesapla({ env });
  C.reytingHesapla({ env, kip: 'guncel-2026-27' });
  (await yukle('iceaktar')).iceAktar({ env, simdi: () => Date.UTC(2026, 11, 21, 12), enAz: 5 });
  T = await yukle('tani-kalibrasyon');
  CSV = await yukle('metin');
  kalibrasyonCikti = T.taniKalibrasyon({ env });
  for (const d of kalibrasyonCikti.dosyalar) if (d.ad.endsWith('.csv')) csv[d.ad] = CSV.csvOku(String(d.icerik));
}, 180_000);

const kolon = (ad: string, k: string) => csv[ad]!.baslik.indexOf(k);
const satirOf = (ad: string, oyunKimlik: string) => csv[ad]!.satirlar.find((s) => s[0] === oyunKimlik);
const kimlikler = (ad: string) => csv[ad]!.satirlar.map((s) => s[0]);

describe('kalibrasyon tanısı (sentetik)', () => {
  it('sözleşme şekli: dosyalar, özet, uyarılar, sorgular; beklenen dosya adları ve ad içermeme bayrağı', () => {
    const adlar = kalibrasyonCikti.dosyalar.map((d: any) => d.ad);
    for (const a of ['kalibrasyon/oyuncu-uzlasma.csv', 'kalibrasyon/uzlasma-ozet.md', 'kalibrasyon/grup-api-satiri-yok.csv', 'kalibrasyon/grup-dakika-yetersiz.csv', 'kalibrasyon/grup-oyun-verisi-yok.csv', 'kalibrasyon/grup-yalniz-kariyer-sonrasi-sezon.csv', 'kalibrasyon/grup-yalniz-hazirlik-milli.csv', 'kalibrasyon/gruplar-ozet.md', 'kalibrasyon/mukerrer-ozet.md', 'kalibrasyon/supheli-kopya.csv', 'kalibrasyon/mukerrer-tur.csv']) expect(adlar).toContain(a);
    expect(kalibrasyonCikti.dosyalar.every((d: any) => d.adIcerir === false)).toBe(true);
    expect(Array.isArray(kalibrasyonCikti.uyarilar)).toBe(true);
    expect(Array.isArray(kalibrasyonCikti.sorgular)).toBe(true);
    for (const s of kalibrasyonCikti.sorgular) for (const a of ['kategori', 'neden', 'ucNokta', 'parametre', 'adet', 'kapsam']) expect(s[a]).toBeDefined();
  });

  it('(a) sayı tanımları kod yoluyla birebir aynı: eşleşmiş, hesaplanan, katmandaki oyuncu', async () => {
    const o = kalibrasyonCikti.ozet;
    const sonuc = JSON.parse(readFileSync(join(klasor, 'reyting-sonuc.json'), 'utf8')).sonuc;
    expect(o.eslesmis).toBe(ozetle.esleseOyuncu);
    expect(o.reytingSatiriBaslangic).toBe(sonuc.length);
    expect(o.reytingHesaplananBaslangic).toBe(ozetle.hesaplanan);
    const PH = await yukle('pilot-hedef');
    expect(o.reytingHesaplananBaslangic).toBe(sonuc.filter((s: any) => PH.hesaplananSatir({ durum: s.reyting.durum, kategori: s.kategori })).length);
    const katman = JSON.parse(readFileSync(join(yerel, 'kalibrasyon-katmani.json'), 'utf8'));
    expect(o.katmanOyuncuBaslangic).toBe(Object.keys(katman.oyuncular).length);
    expect(o.katmanOyuncuBaslangic).toBe(katman.ozet.katmandakiOyuncu);
    expect(o.katmanOzetBaslangic).toBe(katman.ozet.katmandakiOyuncu);
    const katmanG = JSON.parse(readFileSync(join(yerel, 'kalibrasyon-katmani-guncel.json'), 'utf8'));
    expect(o.katmanOyuncuGuncel).toBe(Object.keys(katmanG.oyuncular).length);
    // Fark kimlik düzeyinde açıklanır: katman − hesaplanan = (yalnız katmanda) − (yalnız hesaplananda).
    expect(o.katmanOyuncuBaslangic - o.reytingHesaplananBaslangic).toBe(o.katmanVarHesaplananDegilBaslangic - o.hesaplananKatmanYokBaslangic);
    expect(o.katmanOyuncuGuncel - o.reytingHesaplananGuncel).toBe(o.katmanVarHesaplananDegilGuncel - o.hesaplananKatmanYokGuncel);
    // Reyting dışı beş neden toplamı = eşleşmiş − hesaplanan.
    const topGrup = Object.values(o.gruplar).reduce((a: number, b: any) => a + b, 0);
    expect(topGrup + Object.values(o.grupDiger).reduce((a: number, b: any) => a + b, 0)).toBe(o.eslesmis - o.reytingHesaplananBaslangic);
    expect(o.gruplar['oyun-verisi-yok']).toBe(ozetle.oyunVerisiYok);
    expect(o.gruplar['api-satiri-yok']).toBe(ozetle.neden.yetersiz['api-satiri-yok'] ?? 0);
    expect(o.gruplar['dakika-yetersiz']).toBe(ozetle.neden.yetersiz['dakika-az'] ?? 0);
    expect(o.gruplar['yalniz-kariyer-sonrasi-sezon']).toBe(ozetle.neden.yetersiz['yalniz-kariyer-sonrasi-sezon'] ?? 0);
    expect(o.gruplar['yalniz-hazirlik-ya-da-milli-takim']).toBe(ozetle.neden.yetersiz['yalniz-hazirlik-ya-da-milli-takim'] ?? 0);
    expect(o.gruplar['yalniz-kariyer-sonrasi-sezon']).toBeGreaterThanOrEqual(1);
    expect(o.gruplar['yalniz-hazirlik-ya-da-milli-takim']).toBeGreaterThanOrEqual(1);
    // Mükerrer / şüpheli: cikti.mjs özetindeki sayaçlarla aynı.
    expect(o.mukerrerSatir).toBe(ozetle.denetim.tekrarKaydi);
    expect(o.supheliKopya).toBe(ozetle.denetim.supheliKayit);
    expect(o.belirsizGrup).toBe(ozetle.denetim.belirsizKayit);
    expect(o.mukerrerSatir).toBeGreaterThanOrEqual(beklenen.tekrar);
    expect(o.supheliKopya).toBeGreaterThanOrEqual(beklenen.supheli);
  });

  it('(b) game:null + durum tamam oyuncu katman-var-hesaplanan-degil:oyun-verisi-yok sınıfında; yalnız injuryProne, motora girmez', () => {
    const k = 'kalibrasyon/oyuncu-uzlasma.csv';
    const anahtarlar = [0, 1, 2, 3].map((c) => anahtar(c, 31));
    const durum = kolon(k, 'temmuz_durum');
    const fark = kolon(k, 'temmuz_farkSinifi');
    const inj = kolon(k, 'temmuz_yalnizInjuryProne');
    const motor = kolon(k, 'temmuz_motoraGirenOzellik');
    const cakisan = anahtarlar.map((a) => satirOf(k, a)).filter(Boolean) as string[][];
    expect(cakisan.length).toBe(beklenen.oyunYok);
    for (const s of cakisan) {
      expect(s[kolon(k, 'game')]).toBe('yok');
      expect(s[durum]).toBe('tamam');
      expect(s[fark]).toBe('katman-var-hesaplanan-degil:oyun-verisi-yok');
      expect(s[kolon(k, 'temmuz_hesaplandi')]).toBe('hayir');
      expect(s[kolon(k, 'temmuz_katmanda')]).toBe('evet');
      expect(s[inj]).toBe('evet');
      expect(s[motor]).toBe('0');
      expect(s[kolon(k, 'gameNedenKod')]).toBe('sonradan-geldi');
    }
    const o = kalibrasyonCikti.ozet;
    expect(o.oyunVerisiYokKatmandaBaslangic).toBe(beklenen.oyunYok);
    expect(o.oyunVerisiYokKatmandaMotoraGirenBaslangic).toBe(0);
    expect(o.oyunVerisiYokKatmandaYalnizInjuryBaslangic).toBe(beklenen.oyunYok);
    // Normal hesaplanan oyuncu uyumlu.
    const normal = satirOf(k, anahtar(0, 1))!;
    expect(normal[fark]).toBe('uyumlu');
    // Dökümde eşleşmeyen (API'de yok) oyuncu: eşleşmedi, ikisi de yok.
    const yok = satirOf(k, anahtar(0, 29))!;
    expect(yok[kolon(k, 'esleme')]).toBe('eslesmedi');
    expect(yok[fark]).toBe('eslesmedi');
    const md = String(kalibrasyonCikti.dosyalar.find((d: any) => d.ad === 'kalibrasyon/uzlasma-ozet.md').icerik);
    expect(md).toContain('katman-var-hesaplanan-degil:oyun-verisi-yok');
    expect(md).toContain('iceaktar.mjs:90-92');
    expect(md).toContain('sonradan-geldi');
  });

  it('(c) beş grup dosyası doğru oyuncuları içerir', () => {
    const f = (ad: string) => kimlikler(`kalibrasyon/${ad}`);
    const api = f('grup-api-satiri-yok.csv');
    const dk = f('grup-dakika-yetersiz.csv');
    const oy = f('grup-oyun-verisi-yok.csv');
    const ks = f('grup-yalniz-kariyer-sonrasi-sezon.csv');
    const hm = f('grup-yalniz-hazirlik-milli.csv');
    for (let c = 0; c < 4; c++) {
      for (const i of [25, 26, 27]) expect(dk).toContain(anahtar(c, i));
      expect(oy).toContain(anahtar(c, 31));
    }
    expect(api).toContain('tur:ek-3:1997'); // oyuncu sayfası var, yalnız 0 dakikalı satır: kullanılabilir satır yok
    expect(ks).toContain('tur:ek-1:1999');
    expect(hm).toContain('tur:ek-2:1998');
    // Gruplar birbirinden ayrık ve hesaplanan oyuncu hiçbirinde yok.
    const hepsi = [...api, ...dk, ...oy, ...ks, ...hm];
    expect(new Set(hepsi).size).toBe(hepsi.length);
    expect(hepsi).not.toContain(anahtar(0, 1));
    // Grup alanları: sezon listesi ve dakika, hazırlık dakikası, kariyer sonrası dakika.
    const g = 'kalibrasyon/grup-yalniz-kariyer-sonrasi-sezon.csv';
    const s = satirOf(g, 'tur:ek-1:1999')!;
    expect(s[kolon(g, 'sezonDakikalari')]).toBe('2026:900');
    expect(s[kolon(g, 'kariyerSonrasiSezonDakika')]).toBe('900');
    const h = 'kalibrasyon/grup-yalniz-hazirlik-milli.csv';
    const sh = satirOf(h, 'tur:ek-2:1998')!;
    expect(sh[kolon(h, 'hazirlikDakika')]).toBe('600');
    expect(sh[kolon(h, 'temmuz_neden')]).toBe('yalniz-hazirlik-ya-da-milli-takim');
    const d = 'kalibrasyon/grup-dakika-yetersiz.csv';
    const sd = satirOf(d, anahtar(0, 25))!;
    expect(sd[kolon(d, 'temmuz_neden')]).toBe('dakika-az');
    expect(sd[kolon(d, 'sezonDakikalari')]).toMatch(/^2025:\d+$/);
    expect(sd[kolon(d, 'eksikSezonlar')]).toBe('2024 2023');
    expect(sd[kolon(d, 'kurtarilabilir')]).toBe('olasi');
    // Sorgu planı: api-satiri-yok = 1 oyuncu × 2 eksik sezon; oyun-verisi-yok için sorgu önerilmez.
    // Yeni sözleşme (V82E): her eksik (oyuncu, sezon) için AYRI somut istek; parametre nesne; adet hep 1; en yeni eksik sezon aşama 1, eskiler aşama 2.
    const ql = kalibrasyonCikti.sorgular.filter((x: any) => x.kategori === 'kalibrasyon-api-satiri-yok');
    expect(ql.length).toBe(2); // 2025 satırı diskte var; 2024 ve 2023 sorulmamış
    expect(ql.every((x: any) => x.adet === 1 && x.ucNokta === 'players' && typeof x.parametre === 'object' && Number.isInteger(x.parametre.id) && Number.isInteger(x.parametre.season))).toBe(true);
    expect(ql.map((x: any) => [x.parametre.season, x.asama]).sort()).toEqual([[2023, 2], [2024, 1]]);
    expect(new Set(ql.map((x: any) => x.parametre.id)).size).toBe(1);
    expect(ql.every((x: any) => /^oyuncu:h[0-9a-f]{16}$/.test(x.kapsam) && x.fayda.tur === 'reyting' && x.fayda.hedef === x.kapsam.slice(7))).toBe(true);
    expect(satirOf('kalibrasyon/grup-api-satiri-yok.csv', 'tur:ek-3:1997')![kolon('kalibrasyon/grup-api-satiri-yok.csv', 'hamSifirDakikaSatir')]).toBe('1');
    expect(kalibrasyonCikti.sorgular.some((x: any) => x.kategori === 'kalibrasyon-oyun-verisi-yok')).toBe(false);
    const go = 'kalibrasyon/grup-oyun-verisi-yok.csv';
    expect(satirOf(go, anahtar(0, 31))![kolon(go, 'kurtarilabilir')]).toBe('hayir');
  });

  it('şüpheli kopya ve mükerrer tür dosyaları: alanlar var, ham JSON yok', () => {
    const s = csv['kalibrasyon/supheli-kopya.csv']!;
    expect(s.satirlar.length).toBe(kalibrasyonCikti.ozet.supheliKopya);
    const satir = s.satirlar[0]!;
    const ix = (k: string) => s.baslik.indexOf(k);
    expect(satir[ix('apiId')]).toBe('700006');
    expect(satir[ix('tumTakimIdleri')]).toBe('5001|5002');
    expect(['5001', '5002']).toContain(satir[ix('atilanTakimId')]);
    expect(satir[ix('atilanReyting')]).not.toBe('');
    expect(satir[ix('kanitKodlari')]).toMatch(/kadro:|transfer:|süreklilik:|takım-lig:/);
    const t = csv['kalibrasyon/mukerrer-tur.csv']!;
    const turler = t.satirlar.map((r) => r[0]);
    for (const a of ['ozdes-tekrar-birebir', 'ozdes-tekrar-farkli-deger', 'supheli-kopya-kanitla-secildi', 'supheli-kopya-kulup-belirsiz', 'mukerrer-yarisma-sezon-kopyasi', 'hazirlik-satiri']) expect(turler).toContain(a);
    const topTekrar = t.satirlar.filter((r) => r[0]!.startsWith('ozdes-tekrar')).reduce((a, r) => a + Number(r[2]), 0);
    expect(topTekrar).toBe(kalibrasyonCikti.ozet.mukerrerSatir);
    const md = String(kalibrasyonCikti.dosyalar.find((d: any) => d.ad === 'kalibrasyon/mukerrer-ozet.md').icerik);
    expect(md).toContain('cli.mjs:226');
    expect(md).toContain('denetim.tekrarKaydi');
    expect(md).toContain('denetim.supheli');
  });

  it('(d)(e) çıktıda ham API JSON biçimi, anahtar ve gerçek (API) ad yok', () => {
    for (const d of kalibrasyonCikti.dosyalar) {
      const m = String(d.icerik);
      expect(/"response"\s*:/.test(m) && /"parameters"\s*:/.test(m), d.ad).toBe(false);
      expect(m, d.ad).not.toMatch(/"(get|errors|paging)"\s*:/);
      expect(m, d.ad).not.toContain(TEST_ANAHTAR);
      expect(m, d.ad).not.toMatch(/x-apisports|API_FOOTBALL_KEY/i);
      // API tarafı sentetik "gerçek" adlar ve takım adları (kurgusal paket adları Soyad{c}x{i}, API adları Soyad{c}y{i}/…Api)
      expect(m, d.ad).not.toMatch(/Soyad\d+y\d+/);
      expect(m, d.ad).not.toMatch(/Klup (Alfa|Bravo|Delta|Gamma) (SK|FK)/);
      expect(m, d.ad).not.toMatch(/A\. Soyad|KarsonraApi|HazirlikApi|Sakat\b/);
    }
  });

  it('girdi dosyası yoksa çökmez: uyarı yazar', () => {
    const bos = gecici();
    const r = T.taniKalibrasyon({ env: { API_FOOTBALL_DIR: bos, API_FOOTBALL_YEREL: gecici() }, klasor: bos, yerel: gecici() });
    expect(r.dosyalar).toEqual([]);
    expect(r.uyarilar.some((u: string) => u.includes('oyun-paketi.json'))).toBe(true);
    // Yalnız katman eksik: çökmez, katmansız uzlaşma çıkar.
    const yarim = gecici();
    for (const f of ['oyun-paketi.json', 'esleme.json', 'reyting-sonuc.json']) writeFileSync(join(yarim, f), readFileSync(join(klasor, f)));
    const r2 = T.taniKalibrasyon({ env: {}, klasor: yarim, yerel: gecici() });
    expect(r2.uyarilar.some((u: string) => u.includes('kalibrasyon-katmani.json'))).toBe(true);
    expect(r2.dosyalar.length).toBeGreaterThan(5);
  });
});
