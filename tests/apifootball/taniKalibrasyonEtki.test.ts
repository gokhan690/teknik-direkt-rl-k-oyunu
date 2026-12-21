/**
 * V82E: tanı çıktıları (SENTETİK; gerçek ad/veri yok): motor uyumu raporu, yüksek dakika ham satır tanısı, mükerrer etkisi (alternatif kararla reyting),
 * yeni sorgu sözleşmesi (somut istek, 17 yaş elemesi, aşama) ve uzlaşma özetindeki üç ayrı sayı.
 * Gerçek veride ÇALIŞTIRILMADI (bulutta ham veri yok): kurallar sentetik ham kayıtlarla kanıtlanır.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';
import { parseLocalLayer } from '../../src/engine/datapack/localCalibration';
import { gecici, yukle } from './araclar';
import { pilotSentetikKur } from './pilotSentetik';

/* eslint-disable @typescript-eslint/no-explicit-any */
let klasor: string;
let yerel: string;
let env: Record<string, string>;
let T: any;
let CSV: any;
let cikti: any;
let ciktiRed: any;
let sonuc: any[];
let apiId: Record<string, number>;
const csv: Record<string, { baslik: string[]; satirlar: string[][] }> = {};

const stat = (takim: number, lig: number, sezon: number, dk: number, ek: Record<string, any> = {}) => ({
  team: { id: takim, name: `Klup ${takim}` }, league: { id: lig, name: 'Lig Bir', country: 'Turkey', season: sezon },
  games: { appearences: Math.round(dk / 90), lineups: Math.round(dk / 90), minutes: dk, position: 'Defender', rating: '6.80', captain: false },
  goals: { total: Math.round(dk / 700), assists: Math.round(dk / 900), saves: null, conceded: null }, shots: { total: Math.round(dk / 60), on: Math.round(dk / 150) },
  passes: { total: dk, key: Math.round(dk / 90), accuracy: 80 }, tackles: { total: Math.round(dk / 50), interceptions: Math.round(dk / 80), blocks: null },
  duels: { total: Math.round(dk / 12), won: Math.round(dk / 25) }, dribbles: { attempts: Math.round(dk / 70), success: Math.round(dk / 140), past: null },
  fouls: { drawn: Math.round(dk / 80), committed: Math.round(dk / 70) }, cards: { yellow: Math.round(dk / 400), yellowred: 0, red: 0 }, penalty: { scored: 0, missed: 0, saved: 0 }, ...ek,
});
const kolon = (ad: string, k: string) => csv[ad]!.baslik.indexOf(k);
const al = (ad: string, k: string, s: string[]) => s[kolon(ad, k)];

beforeAll(async () => {
  klasor = gecici();
  yerel = gecici();
  env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel };
  await pilotSentetikKur(klasor);
  const { Depo } = await yukle('depo');
  const depo = new Depo(klasor);
  // Kariyer öncesi eleme için genç oyuncu (2007 doğumlu; 1 Temmuz'da 2024'te 17, 2023'te 16): yalnız 0 dakikalı 2025 satırı var.
  const dok = JSON.parse(readFileSync(join(klasor, 'oyun-paketi.json'), 'utf8'));
  const alfa = dok.nations[0].leagues[0].clubs[0];
  const genc = JSON.parse(JSON.stringify(alfa.players[0]));
  Object.assign(genc, { key: 'tur:ek-9:2007', first: 'Ek', last: 'Gencoyuncu', born: 2007, no: 49 });
  genc.game.id = 880109;
  alfa.players.push(genc);
  writeFileSync(join(klasor, 'oyun-paketi.json'), JSON.stringify(dok));
  const g = { id: 710009, name: 'X. GencoyuncuApi', firstname: 'Ek', lastname: 'GencoyuncuApi', birth: { date: `2007-${genc.bd ?? '03-04'}` }, nationality: 'Turkey' };
  depo.hamYaz('players', { team: 5001, season: 2025, page: 2 }, { response: [{ player: g, statistics: [stat(5001, 1001, 2025, 0, { games: { appearences: 0, lineups: 0, minutes: 0, position: 'Midfielder', rating: null, captain: false } })] }], results: 1, paging: { current: 1, total: 1 } });
  const sq = depo.hamOku('players/squads', { team: 5001 });
  sq.response[0].players.push({ id: g.id, name: g.name, age: 19, number: 49, position: 'Midfielder' });
  depo.hamYaz('players/squads', { team: 5001 }, { response: sq.response, results: 1, paging: { current: 1, total: 1 } });
  (await yukle('eslestir')).eslestir({ env });
  const C = await yukle('cikti');
  C.reytingHesapla({ env });
  const oku = () => JSON.parse(readFileSync(join(klasor, 'reyting-sonuc.json'), 'utf8')).sonuc as any[];
  const bul = (rs: any[], c: number, i: number) => rs.find((x) => x.oyunKimlik.startsWith(`tur:oyuncu-${c}-${i}:`));
  let rs = oku();
  const pl = (c: number, i: number) => { const x = bul(rs, c, i); return { id: x.apiId, name: 'A. X', firstname: 'Ad', lastname: `Soyad${c}y${i}`, birth: { date: `${x.oyunKimlik.split(':').pop()}-03-04` }, nationality: 'Turkey' }; };
  const orijinal = (c: number, i: number, sezon: number) => {
    const x = bul(rs, c, i);
    const o = depo.hamOku('players', { team: 5001 + c, season: 2025, page: 1 }).response.find((q: any) => q.player.id === x.apiId);
    return JSON.parse(JSON.stringify(o.statistics.find((q: any) => q.league.season === sezon)));
  };
  const yaz = (c: number, i: number, params: Record<string, any>, satirlar: any[]) => depo.hamYaz('players', params, { response: [{ player: pl(c, i), statistics: satirlar }], results: 1, paging: { current: 1, total: 1 } });
  apiId = { toplam: bul(rs, 0, 2).apiId, yakin: bul(rs, 0, 3).apiId, gercek: bul(rs, 0, 4).apiId, tekrar: bul(rs, 1, 4).apiId, kulup: bul(rs, 0, 8).apiId, mukerrer: bul(rs, 2, 8).apiId };
  // A) toplam satırı: 2024'te aynı ligde iki takım satırı + bunların toplamı olan üçüncü satır
  yaz(0, 2, { id: apiId.toplam, season: 2024, ek: 'a' }, [stat(5002, 1001, 2024, 2000), stat(5003, 1001, 2024, 2200), stat(5004, 1001, 2024, 4200, { games: { appearences: 46, lineups: 46, minutes: 4200, position: 'Defender', rating: '6.80', captain: false } })]);
  // B) yakın özdeş: iki takım satırı bir tek alanda (kilit pas) farklı
  const b1 = stat(5002, 1001, 2024, 3200);
  const b2 = stat(5003, 1001, 2024, 3200); b2.passes.key += 1;
  yaz(0, 3, { id: apiId.yakin, season: 2024, ek: 'b' }, [b1, b2]);
  // C) gerçek yüksek: toplam 5.000 dakikayı aşar ama kopya kanıtı ve motor sınırı aşımı yok
  yaz(0, 4, { id: apiId.gercek, season: 2024, ek: 'c' }, [stat(5002, 1001, 2024, 3200, { games: { appearences: 38, lineups: 30, minutes: 3200, position: 'Defender', rating: '7.10', captain: false } })]);
  // D) farklı değerli tekrar: aynı (oyuncu, sezon, takım, lig) anahtarı başka sorgudan, değerler farklı
  const t0 = orijinal(1, 4, 2025);
  yaz(1, 4, { id: apiId.tekrar, season: 2025, ek: 't' }, [{ ...t0, games: { ...t0.games, minutes: t0.games.minutes - 200 }, goals: { ...t0.goals, total: (t0.goals.total ?? 0) + 3 } }]);
  // E) kulüp belirsiz şüpheli kopya: özdeş vektör başka takım kimliğiyle; komşu sezonlarda iki aday da görünür (kanıt ayırt etmez)
  yaz(0, 8, { id: apiId.kulup, season: 2024, ek: 'k' }, [{ ...orijinal(0, 8, 2024), team: { id: 5002, name: 'Klup 5002' } }]);
  yaz(0, 8, { id: apiId.kulup, season: 2023, ek: 'k' }, [stat(5002, 1001, 2023, 700)]);
  // F) mükerrer-belirsiz: 2025 satırının özdeşi 2022'de başka takımla
  const o25 = orijinal(2, 8, 2025);
  yaz(2, 8, { id: apiId.mukerrer, season: 2022, ek: 'm' }, [{ ...o25, team: { id: 5004, name: 'Klup 5004' }, league: { ...o25.league, season: 2022 } }]);
  C.reytingHesapla({ env });
  C.reytingHesapla({ env, kip: 'guncel-2026-27' });
  (await yukle('iceaktar')).iceAktar({ env, simdi: () => Date.UTC(2026, 11, 21, 12), enAz: 5 });
  rs = oku();
  sonuc = rs;
  T = await yukle('tani-kalibrasyon');
  CSV = await yukle('metin');
  cikti = T.taniKalibrasyon({ env });
  for (const d of cikti.dosyalar) if (d.ad.endsWith('.csv')) csv[d.ad] = CSV.csvOku(String(d.icerik));
  // Reddedilen katman: bir oyuncunun sezonuna motor sınırını aşan dakika yazılır (eski araç sürümünün ürettiği katman).
  const yp = join(yerel, 'kalibrasyon-katmani.json');
  const kt = JSON.parse(readFileSync(yp, 'utf8'));
  const h = Object.keys(kt.oyuncular).find((k) => kt.oyuncular[k].sure)!;
  kt.oyuncular[h].sure = [2025, 7740, 86, 6900];
  writeFileSync(yp, JSON.stringify(kt));
  ciktiRed = T.taniKalibrasyon({ env });
  ciktiRed.hRed = h;
  writeFileSync(yp, JSON.stringify({ ...kt, oyuncular: { ...kt.oyuncular, [h]: { ...kt.oyuncular[h], sure: [2025, 3000, 38, 6900] } } })); // geri al (kimlik aynı)
}, 300_000);

describe('motor uyumu raporu', () => {
  it('geçerli katmanlar: iki kip de "evet"; reddedilen katman: neden, oyuncu ve sezon CSV ile md içinde', () => {
    expect(cikti.ozet.motorKabulBaslangic).toBe('evet');
    expect(cikti.ozet.motorKabulGuncel).toBe('evet');
    const md = cikti.dosyalar.find((d: any) => d.ad === 'kalibrasyon/motor-uyumu.md').icerik as string;
    expect(md).toContain('**evet**');
    expect(csv['kalibrasyon/motor-uyumu.csv']!.satirlar.length).toBe(0);
    // reddedilen
    expect(ciktiRed.ozet.motorKabulBaslangic).toBe('hayir');
    expect(ciktiRed.ozet.motorKabulGuncel).toBe('evet');
    expect(ciktiRed.ozet.motorRedOyuncuBaslangic).toBe(1);
    expect(ciktiRed.ozet.oyundaUygulanacakBaslangic).toBe(0);
    const mdRed = ciktiRed.dosyalar.find((d: any) => d.ad === 'kalibrasyon/motor-uyumu.md').icerik as string;
    expect(mdRed).toContain('**hayır**');
    expect(mdRed).toContain(ciktiRed.hRed);
    expect(mdRed).toContain('dakika 7740 (üst sınır 6000)');
    const c = CSV.csvOku(String(ciktiRed.dosyalar.find((d: any) => d.ad === 'kalibrasyon/motor-uyumu.csv').icerik));
    expect(c.satirlar.length).toBe(1);
    expect(c.satirlar[0]![c.baslik.indexOf('h')]).toBe(ciktiRed.hRed);
    expect(c.satirlar[0]![c.baslik.indexOf('sezon')]).toBe('2025');
    expect(c.satirlar[0]![c.baslik.indexOf('alan')]).toBe('sure.dakika');
  });

  it('uzlaşma özeti: hesaplanan / katmana yazılan / motora girecek / motor kabulü / gerçekte uygulanacak ayrı ayrı', () => {
    const md = cikti.dosyalar.find((d: any) => d.ad === 'kalibrasyon/uzlasma-ozet.md').icerik as string;
    expect(md).toContain('## Üç ayrı sayı');
    for (const s of ['Reytingi HESAPLANAN', 'Katmana YAZILAN', 'motora GİRECEK', 'Motor katmanı KABUL ediyor mu', 'GERÇEKTE uygulanacak']) expect(md).toContain(s);
    expect(cikti.ozet.oyundaUygulanacakBaslangic).toBe(cikti.ozet.motoraGirenOyuncuBaslangic);
    const mdRed = ciktiRed.dosyalar.find((d: any) => d.ad === 'kalibrasyon/uzlasma-ozet.md').icerik as string;
    expect(mdRed).toContain('0 (katman reddedilir)');
  });
});

describe('katman oynama kanıtı: motor sınırını aşan sezon bilinmiyor', () => {
  it('toplam satırı ve yakın özdeş satırlı oyuncuların sınır dışı sezonu −1; katman motorca kabul edilir', () => {
    const k = JSON.parse(readFileSync(join(yerel, 'kalibrasyon-katmani.json'), 'utf8'));
    expect(k.ozet.sureSinirDisi.sezon).toBeGreaterThanOrEqual(2);
    expect(k.ozet.sureSinirDisi.oyuncu).toBeGreaterThanOrEqual(2);
    expect(() => parseLocalLayer(k, k.baslangicYili)).not.toThrow();
  });
});

describe('yüksek dakika tanısı', () => {
  const D = 'kalibrasyon/yuksek-dakika.csv';
  const satirlar = (id: number) => csv[D]!.satirlar.filter((s) => al(D, 'apiId', s) === String(id));

  it('toplam satırı: tüm ham satırlar yan yana, sınıf ayni-lig-toplam-satiri, toplam/parça rolleri, motor sınırı işaretli', () => {
    const l = satirlar(apiId.toplam!).filter((s) => al(D, 'sezon', s) === '2024');
    expect(l.length).toBe(4);
    expect(l.every((s) => al(D, 'sezonSinifi', s) === 'ayni-lig-toplam-satiri' && al(D, 'motorSiniriAsiyor', s) === 'evet')).toBe(true);
    expect(l.map((s) => al(D, 'satirRolu', s)).sort()).toEqual(['parca', 'parca', 'toplam-satiri', ''].sort());
    const toplam = l.find((s) => al(D, 'satirRolu', s) === 'toplam-satiri')!;
    expect(al(D, 'dakika', toplam)).toBe('4200');
    expect(al(D, 'takimId', toplam)).toBe('5004');
    expect(al(D, 'sorguIzi', toplam)).toContain(`id=${apiId.toplam}`);
    expect(Number(al(D, 'sezonDakikaIstatistik', toplam))).toBeGreaterThan(6000);
    for (const a of ['ligId', 'ligTuru', 'takimId', 'dakika', 'mac', 'ilk11', 'gol', 'asist', 'reyting', 'sorguIzi', 'esitAlanlar', 'farkliAlanlar']) expect(csv[D]!.baslik).toContain(a);
  });

  it('yakın özdeş çift: en yakın eş ve eşit/farklı sayım alanları yazılır; kopya adayı düşük dakikalı satır', () => {
    const l = satirlar(apiId.yakin!).filter((s) => al(D, 'sezon', s) === '2024');
    expect(l.length).toBe(4); // 2 eski takım satırı (pilot) + 2 eklenen
    expect(l.some((s) => al(D, 'sezonSinifi', s) === 'ayni-lig-farkli-takim-yakin-ozdes')).toBe(true);
    const yakin = l.filter((s) => al(D, 'takimId', s) === '5002' || al(D, 'takimId', s) === '5003');
    for (const s of yakin) { expect(al(D, 'farkliAlanlar', s)).toBe('passes'); expect(al(D, 'esitAlanlar', s)).toContain('games'); }
  });

  it('gerçek yüksek: kopya kanıtı yok ve motor sınırı içinde; motorSiniriAsiyor hayır', () => {
    const l = satirlar(apiId.gercek!).filter((s) => al(D, 'sezon', s) === '2024');
    expect(l.length).toBe(2);
    expect(l.every((s) => al(D, 'sezonSinifi', s) === 'gercek-yuksek' && al(D, 'motorSiniriAsiyor', s) === 'hayir')).toBe(true);
  });

  it('md: aday ve motor sınırı sayıları, sınıf dağılımı; ad ve ham JSON yok', () => {
    const md = cikti.dosyalar.find((d: any) => d.ad === 'kalibrasyon/yuksek-dakika.md').icerik as string;
    expect(md).toContain('ayni-lig-toplam-satiri');
    expect(md).toContain('gercek-yuksek');
    expect(cikti.ozet.yuksekDakikaMotorSiniriAsan).toBeGreaterThanOrEqual(2);
    expect(md).not.toMatch(/"response"|"parameters"/);
  });
});

describe('mükerrer etkisi (alternatif kararla reyting)', () => {
  const E = 'kalibrasyon/mukerrer-etki.csv';
  const ara = (kategori: string, id: number) => csv[E]!.satirlar.find((s) => al(E, 'kategori', s) === kategori && al(E, 'apiId', s) === String(id));

  it('taban yeniden hesabı reyting-sonuc.json ile birebir (0 uyuşmazlık); dört kategori üretilir', () => {
    expect(cikti.ozet.mukerrerEtki.tabanUyumsuz).toBe(0);
    const kat = new Set(csv[E]!.satirlar.map((s) => al(E, 'kategori', s)));
    for (const k of ['farkli-degerli-tekrar', 'supheli-kopya-kulup-belirsiz', 'mukerrer-belirsiz', 'yuksek-dakika']) expect(kat.has(k), k).toBe(true);
    for (const a of ['caMevcut', 'caAlternatif', 'caFark', 'degisenOzellik', 'enBuyukOzellikFarki_1_20', 'katmanaEtkisi', 'degisenDakika']) expect(csv[E]!.baslik).toContain(a);
  });

  it('her kategori: alternatif uygulandı, değişen dakika doğru; CA farkı = alternatif − mevcut', () => {
    const t = ara('farkli-degerli-tekrar', apiId.tekrar!)!;
    expect(al(E, 'alternatifUygulandi', t)).toBe('evet');
    expect(al(E, 'degisenDakika', t)).toBe('200');
    const u = ara('yuksek-dakika', apiId.toplam!)!;
    expect(al(E, 'alternatifUygulandi', u)).toBe('evet');
    expect(al(E, 'degisenDakika', u)).toBe('4200'); // toplam satırı sayılmaz
    const k = ara('supheli-kopya-kulup-belirsiz', apiId.kulup!)!;
    expect(al(E, 'alternatifUygulandi', k)).toBe('evet');
    for (const s of csv[E]!.satirlar) {
      const m = al(E, 'caMevcut', s); const a = al(E, 'caAlternatif', s); const f = al(E, 'caFark', s);
      if (m !== '' && a !== '') expect(Number(a) - Number(m)).toBe(Number(f));
    }
  });

  it('özet md: |ΔCA| ≥ 1 / ≥ 2, en büyük fark, katmana etkisi ve dakika payı sütunları; yeniden hesap olmasa da dakika payı bölümü var', () => {
    const md = cikti.dosyalar.find((d: any) => d.ad === 'kalibrasyon/mukerrer-etki.md').icerik as string;
    for (const s of ['|ΔCA| ≥ 1', '|ΔCA| ≥ 2', 'En büyük', 'Katmana girer', 'Katmandan çıkar', 'Etkilenen oyuncuların dakikasına payı', 'Taban doğrulaması', '## Dakika payı', 'basitleştirildi']) expect(md).toContain(s);
    const z = cikti.ozet.mukerrerEtki['yuksek-dakika'];
    expect(z.oyuncu).toBeGreaterThanOrEqual(2);
    expect(z.caFarkli2).toBeGreaterThanOrEqual(0);
  });

  it('ham veri yoksa yeniden hesap atlanır, nedeni yazılır ve dakika payı yine üretilir (çökmez)', async () => {
    const bos = gecici();
    // yalnız paket + esleme + reyting-sonuc: ham/ yok
    for (const ad of ['oyun-paketi.json', 'esleme.json', 'reyting-sonuc.json', 'reyting-sonuc-guncel.json']) writeFileSync(join(bos, ad), readFileSync(join(klasor, ad)));
    const r = T.taniKalibrasyon({ env: { API_FOOTBALL_DIR: bos, API_FOOTBALL_YEREL: gecici() } });
    const md = r.dosyalar.find((d: any) => d.ad === 'kalibrasyon/mukerrer-etki.md').icerik as string;
    expect(md).toContain('YAPILAMADI');
    expect(md).toContain('ham/players yok');
    expect(md).toContain('## Dakika payı');
    expect(r.dosyalar.find((d: any) => d.ad === 'kalibrasyon/yuksek-dakika.md').icerik).toContain('YOK');
  });
});

describe('sorgu sözleşmesi', () => {
  it('sezonYasi ve eleme: 1 Temmuz yaşı; doğum günü 1 Temmuz sonrası ise bir yaş küçük', () => {
    expect(T.KARIYER_YAS).toBe(17);
    expect(T.sezonYasi({ born: 2007, bd: '03-04' }, 2024)).toBe(17);
    expect(T.sezonYasi({ born: 2007, bd: '07-01' }, 2024)).toBe(17);
    expect(T.sezonYasi({ born: 2007, bd: '07-02' }, 2024)).toBe(16);
    expect(T.sezonYasi({ born: 2007, bd: '03-04' }, 2023)).toBe(16);
    expect(T.sezonYasi({ born: 2007 }, 2023)).toBe(16);
    expect(T.sezonYasi({ born: null }, 2023)).toBeNull();
  });

  it('her eleman tek somut istek: nesne parametre, adet 1, liste/yer tutucu yok; uç nokta başına zorunlu parametre; fayda ve aşama dolu; tekilleştirilmiş', () => {
    const anahtar = (q: any) => `${q.ucNokta}?${Object.keys(q.parametre).sort().map((k) => `${k}=${q.parametre[k]}`).join('&')}`;
    expect(cikti.sorgular.length).toBeGreaterThan(3);
    const gor = new Map<string, number>();
    for (const q of cikti.sorgular) {
      expect(typeof q.parametre).toBe('object');
      expect(q.adet).toBe(1);
      for (const v of Object.values(q.parametre)) { expect(typeof v === 'number' || typeof v === 'string').toBe(true); expect(String(v)).not.toMatch(/[,<>]/); }
      if (q.ucNokta === 'players') { expect(Object.keys(q.parametre).sort()).toEqual(['id', 'season']); expect(Number.isInteger(q.parametre.id) && Number.isInteger(q.parametre.season)).toBe(true); }
      else if (q.ucNokta === 'transfers') expect(Object.keys(q.parametre)).toEqual(['player']);
      else throw new Error(`beklenmeyen uç nokta ${q.ucNokta}`);
      expect([0, 1, 2]).toContain(q.asama);
      expect(['reyting', 'isim', 'kulup', 'hoca', 'lig', 'kupa', 'mukerrer']).toContain(q.fayda.tur);
      expect(q.fayda.hedef).toMatch(/^h[0-9a-f]{16}$/);
      expect(q.kapsam).toBe(`oyuncu:${q.fayda.hedef}`);
      gor.set(`${q.kategori}|${anahtar(q)}`, (gor.get(`${q.kategori}|${anahtar(q)}`) ?? 0) + 1);
    }
    expect([...gor.values()].every((n) => n === 1)).toBe(true); // kategori içinde aynı istek bir kez
  });

  it('17 yaş altı sezon elenir; en yeni eksik sezon aşama 1, eskiler aşama 2; "hayır" kararlı oyuncu plana girmez', () => {
    const gh = 'kalibrasyon/grup-api-satiri-yok.csv';
    const satir = csv[gh]!.satirlar.find((s) => s[0] === 'tur:ek-9:2007');
    expect(satir, 'genç oyuncu api-satiri-yok grubunda').toBeDefined();
    expect(satir![csv[gh]!.baslik.indexOf('kurtarilabilir')]).toBe('olasi');
    const h = satir![csv[gh]!.baslik.indexOf('h')]!;
    const q = cikti.sorgular.filter((x: any) => x.fayda.hedef === h);
    // 2025'in 0 dakikalı satırı var (eksik sezon değil); 2024 (17 yaş) planlanır ve en yeni eksik sezon olduğu için aşama 1; 2023 (16 yaş) ve öncesi elenir.
    expect(q.map((x: any) => [x.parametre.season, x.asama])).toEqual([[2024, 1]]);
    const md = cikti.dosyalar.find((d: any) => d.ad === 'kalibrasyon/gruplar-ozet.md').icerik as string;
    expect(md).toContain('17 yaş altı elenen');
    expect(md).toContain('Aşama 1');
    expect(md).toContain('Benzersiz istek');
    expect(cikti.ozet.kalibrasyonSorgu.yasElenen).toBeGreaterThanOrEqual(1);
    expect(cikti.ozet.kalibrasyonSorgu.asama1 + cikti.ozet.kalibrasyonSorgu.asama2).toBe(cikti.ozet.kalibrasyonSorgu.kalan);
    const hayir = csv[gh]!.satirlar.filter((s) => s[csv[gh]!.baslik.indexOf('kurtarilabilir')] === 'hayir').map((s) => s[csv[gh]!.baslik.indexOf('h')]);
    for (const x of hayir) expect(cikti.sorgular.some((q2: any) => q2.fayda.hedef === x && q2.kategori.startsWith('kalibrasyon-'))).toBe(false);
  });

  it('mükerrer sorguları ve özetleri yeni sayıları gösterir', () => {
    const md = cikti.dosyalar.find((d: any) => d.ad === 'kalibrasyon/mukerrer-ozet.md').icerik as string;
    expect(md).toContain('her eleman tek somut istek');
    expect(md).toContain('transfers?player=');
    expect(md).toContain('players?id=<id>&season=<yıl>');
    for (const d of cikti.dosyalar) expect(d.adIcerir).toBe(false);
    void sonuc;
  });
});
