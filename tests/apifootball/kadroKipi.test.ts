/**
 * Başlangıç / güncel kadro kipi (`--kip baslangic|temmuz|guncel`): ayrilis-denetim, dusuk-dakika, import özeti, karsilastir, pilot-rapor ve Windows menüsü.
 * Hangi kipin hangi dosyayı okuduğu ve hangisini YAZMADIĞI doğrulanır. Bütün veri SENTETİKTİR (uydurma ad/kimlik); API sorgusu yoktur.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle, type Modul } from './araclar';

const KOK = new URL('../../', import.meta.url).pathname;
const CLI = join(KOK, 'scripts/apifootball/cli.mjs');
const KIP_T = 'temmuz-2026';
const KIP_G = 'guncel-2026-27';

const yaz = (klasor: string, ad: string, v: unknown) => writeFileSync(join(klasor, ad), JSON.stringify(v));
const cli = (args: string[], env: Record<string, string>) => spawnSync(process.execPath, [CLI, ...args], { env: { ...process.env, ...env, API_FOOTBALL_KEY: '' }, encoding: 'utf8' });

// ---- ortak kip çözücü ---------------------------------------------------------------------------------------------------------------------------

describe('kipCoz (ortak): bayrak yoksa eski davranış, bilinmeyen değer hata', () => {
  it('başlangıç/temmuz/boş = 1 Temmuz kipi; guncel = güncel kip; kulup-ayari aynı işlevi dışa verir', async () => {
    const K = await yukle('katman-oku');
    expect(K.kipCoz(undefined)).toBe(KIP_T);
    expect(K.kipCoz(true)).toBe(KIP_T); // "--kip" değersiz
    expect(K.kipCoz('baslangic')).toBe(KIP_T);
    expect(K.kipCoz('temmuz')).toBe(KIP_T);
    expect(K.kipCoz('guncel')).toBe(KIP_G);
    expect(() => K.kipCoz('yarin')).toThrow(/Bilinmeyen --kip/);
    expect((await yukle('kulup-ayari')).kipCoz).toBe(K.kipCoz);
    expect(K.REYTING_SONUC_DOSYALARI[KIP_T]).toBe('reyting-sonuc.json');
    expect(K.REYTING_SONUC_DOSYALARI[KIP_G]).toBe('reyting-sonuc-guncel.json');
    expect(K.kipEki(KIP_T)).toBe('');
    expect(K.kipEki(KIP_G)).toBe('-guncel');
  });

  it('cli.mjs: bilinmeyen --kip her komutta hata verir (sessizce başlangıca düşmez); kulup-ayari de kipCoz kullanır', () => {
    const env = { API_FOOTBALL_DIR: gecici(), API_FOOTBALL_YEREL: gecici() };
    for (const komut of ['karsilastir', 'pilot-rapor', 'ayrilis-denetim', 'dusuk-dakika', 'import', 'kulup-ayari']) {
      const r = cli([komut, '--kip', 'yarin'], env);
      expect(r.status, komut).toBe(1);
      expect(r.stdout + r.stderr, komut).toContain('Bilinmeyen --kip');
    }
  });

  it('cli.mjs kulup-ayari: --kalibrasyon-denetle ve --kalibrasyonsuz-evet artık tanınır (komutSatiri); yardım metni kipleri ve yeni bayrakları anlatır', () => {
    const kaynak = readFileSync(CLI, 'utf8');
    expect(kaynak).toContain('komutSatiri');
    const yardim = cli([], {}).stdout;
    for (const s of ['--kip baslangic|temmuz|guncel', '--kalibrasyonsuz-evet', 'API_FOOTBALL_HOCA_KIPI=baslangic|guncel', 'tercih.json', 'gercek-isimler-baslangic.json', 'gercek-isimler-guncel.json', 'reyting-sonuc-guncel.json']) expect(yardim, s).toContain(s);
    // kalibrasyon denetimi yalnız okur: boş katman → çıkış 10, hiçbir dosya yazılmaz
    const yerel = gecici();
    const r = cli(['kulup-ayari', '--kalibrasyon-denetle', '--kip', 'guncel'], { API_FOOTBALL_DIR: gecici(), API_FOOTBALL_YEREL: yerel });
    expect(r.status).toBe(10);
  });
});

// ---- düşük dakika -------------------------------------------------------------------------------------------------------------------------------

const oyuncu = (key: string, ca: number, value: number) => ({ key, line: 'M', game: { ca, pa: ca + 5, value, vParts: [5000, 0, 0, 0, 0, 100, 0, 0], wageKaynak: 'tahmin', posFam: [], attrs: [] } });
const ist = (sezon: number, min: number) => ({ sezon, tur: 'lig', min, kullanildi: true });

function dakikaKlasoru({ guncelVar = true } = {}) {
  const klasor = gecici();
  const dok = {
    startYear: 2026, esit: { valueParts: ['development', 'form', 'minutes', 'contract', 'injury', 'level', 'intl', 'market'] },
    nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [{ name: 'Alfa Kulübü', players: [
      oyuncu('syn:yuksek', 150, 30_000_000), ...Array.from({ length: 12 }, (_, i) => oyuncu(`syn:dolgu${i}`, 100 + i, 1_000_000 + i * 50_000)),
    ] }] }] }],
  };
  const satir = (oyunKimlik: string, istatistik: Modul[]) => ({ oyunKimlik, kulup: 'Alfa Kulübü', tier: 1, yas: 27, istatistik, reyting: { durum: 'tamam', sezonlar: [2025], etkinDakika: 100, guven: 0.2 } });
  const dolgu = Array.from({ length: 12 }, (_, i) => satir(`syn:dolgu${i}`, [ist(2025, 2000)]));
  yaz(klasor, 'oyun-paketi.json', dok);
  // Başlangıç dosyası: 2025/2024/2023 sezonları (düşük). Güncel dosya: ek olarak süren 2026 sezonu (yüksek dakika = oynuyor).
  yaz(klasor, 'reyting-sonuc.json', { kip: KIP_T, sonuc: [satir('syn:yuksek', [ist(2025, 100), ist(2024, 120), ist(2023, 80)]), ...dolgu] });
  if (guncelVar) yaz(klasor, 'reyting-sonuc-guncel.json', { kip: KIP_G, sonuc: [satir('syn:yuksek', [ist(2026, 1800), ist(2025, 100), ist(2024, 120)]), ...dolgu] });
  return klasor;
}

describe('dusuk-dakika --kip', () => {
  it('kip yok = eski davranış: reyting-sonuc.json okunur, dusuk-dakika-denetim.csv yazılır, güncel dosya yazılmaz', async () => {
    const klasor = dakikaKlasoru();
    const D = await yukle('dusuk-dakika');
    const r = D.dusukDakikaYaz({ env: { API_FOOTBALL_DIR: klasor } });
    expect(r.kip).toBe(KIP_T);
    expect(r.satirlar.map((x: Modul) => x.oyunKimlik)).toContain('syn:yuksek');
    expect(r.satirlar.find((x: Modul) => x.oyunKimlik === 'syn:yuksek').dakika1).toBe(100); // 2025
    expect(r.metin).toContain('BAŞLANGIÇ');
    expect(existsSync(join(klasor, 'rapor', 'dusuk-dakika-denetim.csv'))).toBe(true);
    expect(existsSync(join(klasor, 'rapor', 'dusuk-dakika-denetim-guncel.csv'))).toBe(false);
  });

  it('guncel: reyting-sonuc-guncel.json okunur, son üç sezon 2026/27 dahil kayar (süren sezonda çok oynayan listeden düşer), çıktı -guncel ekiyle yazılır', async () => {
    const klasor = dakikaKlasoru();
    const D = await yukle('dusuk-dakika');
    const r = D.dusukDakikaYaz({ env: { API_FOOTBALL_DIR: klasor }, kip: KIP_G });
    expect(r.kip).toBe(KIP_G);
    expect(r.metin).toContain('GÜNCEL');
    expect(r.ozet.kip).toBe(KIP_G);
    // 2026'da 1800 dk oynadığı için "her sezonda < 900" koşulu bozulur: güncel kipte listede yok (başlangıçta vardı)
    expect(r.satirlar.map((x: Modul) => x.oyunKimlik)).not.toContain('syn:yuksek');
    expect(existsSync(join(klasor, 'rapor', 'dusuk-dakika-denetim-guncel.csv'))).toBe(true);
    expect(existsSync(join(klasor, 'rapor', 'dusuk-dakika-denetim.csv'))).toBe(false); // başlangıç dosyasının üzerine yazılmaz
  });

  it('guncel dosya yoksa başlangıç dosyasına SESSİZCE düşülmez: hata, ve dosya adı mesajda', async () => {
    const klasor = dakikaKlasoru({ guncelVar: false });
    const D = await yukle('dusuk-dakika');
    expect(() => D.dusukDakikaYaz({ env: { API_FOOTBALL_DIR: klasor }, kip: KIP_G })).toThrow(/reyting-sonuc-guncel\.json/);
    const r = cli(['dusuk-dakika', '--kip', 'guncel'], { API_FOOTBALL_DIR: klasor });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('reyting-sonuc-guncel.json');
    const ok = cli(['dusuk-dakika', '--kip', 'baslangic'], { API_FOOTBALL_DIR: klasor });
    expect(ok.status).toBe(0);
  });
});

// ---- pilot-rapor ve karsilastir -----------------------------------------------------------------------------------------------------------------

const oyunVerisi = { attrs: Array.from({ length: 53 }, () => 100), injuryProne: 5 };

/** Başlangıç dosyasında `nT`, güncel dosyada `nG` hesaplanan oyuncu (toplam 8 eşleşen). */
function raporKlasoru(nT: number, nG: number | null) {
  const klasor = gecici();
  const oyuncular = Array.from({ length: 8 }, (_, i) => ({ key: `p${i}`, name: `Oyuncu ${i}`, game: oyunVerisi }));
  const sonucDosyasi = (n: number, kip: string) => ({
    kip,
    sonuc: oyuncular.map((o, i) => ({
      oyunKimlik: o.key, ad: o.name, kulup: 'Klub Ornek', ulke: 'TUR', tier: 1, apiId: 1000 + i, yas: 25, kategori: 'normal',
      reyting: { durum: i < n ? 'tamam' : 'yetersiz-veri', yetersizNeden: i < n ? null : 'dakika-az', adaylar: {}, degismeyen: {}, dakika: 2000, sezonlar: [] },
    })),
  });
  yaz(klasor, 'oyun-paketi.json', { nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [{ name: 'Klub Ornek', key: 'TUR|1|Klub Ornek', players: oyuncular }] }] }] });
  yaz(klasor, 'esleme.json', { kulupler: [], oyuncular: [] });
  yaz(klasor, 'reyting-sonuc.json', sonucDosyasi(nT, KIP_T));
  if (nG !== null) yaz(klasor, 'reyting-sonuc-guncel.json', sonucDosyasi(nG, KIP_G));
  mkdirSync(join(klasor, 'rapor'), { recursive: true });
  return klasor;
}

describe('pilot-rapor ve karsilastir --kip', () => {
  it('pilot-rapor: kip yok = başlangıç (eski adlar, pilot-ozet.json yazılır); guncel = güncel sonuç, -guncel dosyaları, pilot-ozet.json DEĞİŞMEZ', async () => {
    const klasor = raporKlasoru(5, 7);
    const R = await yukle('raporlar');
    const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: gecici() };
    const g = R.pilotRaporu({ env, enAz: 6, kip: KIP_G });
    expect(g.kip).toBe(KIP_G);
    expect(g.hesaplanan).toBe(7); // güncel dosyadaki sayı
    expect(g.hedefKarsilandi).toBe(true);
    expect(g.uyarilar.join(' ')).toContain('Kadro kipi: GÜNCEL');
    expect(existsSync(join(klasor, 'rapor', 'pilot-guncel.html'))).toBe(true);
    expect(existsSync(join(klasor, 'rapor', 'pilot-guncel.csv'))).toBe(true);
    expect(existsSync(join(klasor, 'rapor', 'pilot.html'))).toBe(false);
    expect(existsSync(join(klasor, 'rapor', 'pilot-ozet.json'))).toBe(false); // tam indirme kapısı başlangıç kipine aittir

    const t = R.pilotRaporu({ env, enAz: 6 });
    expect(t.hesaplanan).toBe(5); // başlangıç dosyası
    expect(t.hedefKarsilandi).toBe(false);
    expect(existsSync(join(klasor, 'rapor', 'pilot.html'))).toBe(true);
    const ozet = JSON.parse(readFileSync(join(klasor, 'rapor', 'pilot-ozet.json'), 'utf8'));
    expect(ozet).toMatchObject({ hesaplanan: 5, karsilandi: false });

    // güncel kipi tekrar çalıştırmak başlangıç özetini bozmaz
    R.pilotRaporu({ env, enAz: 6, kip: KIP_G });
    expect(JSON.parse(readFileSync(join(klasor, 'rapor', 'pilot-ozet.json'), 'utf8'))).toMatchObject({ hesaplanan: 5, karsilandi: false });
  });

  it('karsilastir: kip yok = karsilastirma.html; guncel = karsilastirma-guncel.html ve güncel sonuç; güncel dosya yoksa hata', async () => {
    const klasor = raporKlasoru(5, 7);
    const R = await yukle('raporlar');
    const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: gecici() };
    const g = R.karsilastirmaRaporu({ env, kip: KIP_G });
    expect(g.hesaplanan).toBe(7);
    expect(existsSync(join(klasor, 'rapor', 'karsilastirma-guncel.html'))).toBe(true);
    expect(existsSync(join(klasor, 'rapor', 'karsilastirma.html'))).toBe(false);
    const t = R.karsilastirmaRaporu({ env });
    expect(t.hesaplanan).toBe(5);
    expect(existsSync(join(klasor, 'rapor', 'karsilastirma.html'))).toBe(true);

    const yok = raporKlasoru(5, null);
    expect(() => R.karsilastirmaRaporu({ env: { API_FOOTBALL_DIR: yok }, kip: KIP_G })).toThrow(/reyting-sonuc-guncel\.json/);
    expect(() => R.pilotRaporu({ env: { API_FOOTBALL_DIR: yok }, kip: KIP_G })).toThrow(/reyting-sonuc-guncel\.json/);
    expect(cli(['karsilastir', '--kip', 'guncel'], { API_FOOTBALL_DIR: yok }).status).toBe(1);
    expect(cli(['karsilastir', '--kip', 'baslangic'], { API_FOOTBALL_DIR: yok }).status).toBe(0);
  });
});

// ---- ayrılış denetimi ---------------------------------------------------------------------------------------------------------------------------

const sarmal = (response: unknown) => ({ response, results: 1, paging: { current: 1, total: 1 } });
const ALFA = 'TUR|1|Alfa Kulübü';
const BETA = 'TUR|1|Beta Spor';
const T = 51001;
const T2 = 51003;

/** Sentetik dünya: ayrılışı kadroya işlenmiş (101), kadroda hâlâ görünen (102), kadro kaydı olaydan önce alınmış (103), kadro kaydı olmayan kulüp (104). */
async function ayrilisDunyasi() {
  const klasor = gecici();
  const { Depo } = await yukle('depo');
  let zaman = Date.parse('2026-09-01T00:00:00Z');
  const depo = new Depo(klasor, () => zaman);
  depo.hamYaz('players/squads', { team: T }, sarmal([{ team: { id: T, name: 'Takim A' }, players: [{ id: 102, name: 'X' }, { id: 900, name: 'Y' }] }]));
  zaman = Date.parse('2026-07-05T00:00:00Z');
  depo.hamYaz('players/squads', { team: T2 }, sarmal([{ team: { id: T2, name: 'Takim B' }, players: [{ id: 103, name: 'Z' }] }]));
  zaman = Date.parse('2026-09-01T00:00:00Z');
  for (const [id, takim] of [[101, T], [102, T], [103, T2], [104, 77777]] as [number, number][]) {
    depo.hamYaz('transfers', { player: id }, sarmal([{ player: { id, name: `Oyuncu ${id}` }, transfers: [{ date: id === 103 ? '2026-07-20' : '2026-07-22', type: '€ 3M', teams: { in: { id: 51002, name: 'Digər' }, out: { id: takim, name: 'Takim' } } }] }]));
  }
  const oy = (ad: string) => ({ key: `syn:${ad}:1999`, first: ad, last: 'Deneme', born: 1999, baslangic: { durum: 'kadro' }, game: null });
  const dok = {
    startYear: 2026, startDay: { year: 2026, month: 7, day: 1 },
    nations: [{ code: 'TUR', leagues: [{ tier: 1, clubs: [
      { key: ALFA, name: 'Alfa Kulübü', id: 0, gameId: 0, players: [oy('Bir'), oy('Iki')] },
      { key: BETA, name: 'Beta Spor', id: 1, gameId: 1, players: [oy('Uc')] },
      { key: 'TUR|1|Gama', name: 'Gama', id: 2, gameId: 2, players: [oy('Dort')] },
    ] }] }],
  };
  const esleme = {
    kulupler: [{ oyunKulupKey: ALFA, apiTakimId: T }, { oyunKulupKey: BETA, apiTakimId: T2 }, { oyunKulupKey: 'TUR|1|Gama', apiTakimId: 77777 }],
    oyuncular: [['Bir', 101], ['Iki', 102], ['Uc', 103], ['Dort', 104]].map(([ad, apiId]) => ({ oyunKimlik: `syn:${ad}:1999`, apiId })),
  };
  yaz(klasor, 'oyun-paketi.json', dok);
  yaz(klasor, 'esleme.json', esleme);
  return klasor;
}

describe('ayrilis-denetim --kip', () => {
  it('guncelKadroDurumu: işlenmiş / hâlâ var / bekliyor / kadro kaydı yok sınıfları', async () => {
    const D = await yukle('ayrilis-denetim');
    const g = D.guncelKadroDurumu;
    expect(g({ yon: 'ayrilis', kadroKaydiKonum: 'olaydan-sonra', kadroda: false })).toBe('guncel-kadroya-islenmis');
    expect(g({ yon: 'ayrilis', kadroKaydiKonum: 'olaydan-sonra', kadroda: true })).toBe('guncel-kadroda-hala-var');
    expect(g({ yon: 'gelis', kadroKaydiKonum: 'olaydan-sonra', kadroda: true })).toBe('guncel-kadroya-islenmis');
    expect(g({ yon: 'gelis', kadroKaydiKonum: 'olaydan-sonra', kadroda: false })).toBe('guncel-kadroda-yok');
    expect(g({ yon: 'ayrilis', kadroKaydiKonum: 'olaydan-once', kadroda: true })).toBe('bekliyor');
    expect(g({ yon: 'ayrilis', kadroKaydiKonum: 'yok', kadroda: null })).toBe('kadro-kaydi-yok');
  });

  it('kip yok = eski dosyalar (ayrilis-denetim.*); güncel kip -guncel dosyalarını yazar, eski dosyaya (kulüp ayarının okuduğu json) dokunmaz; satır kümesi aynı, ek sütun var', async () => {
    const klasor = await ayrilisDunyasi();
    const D = await yukle('ayrilis-denetim');
    const env = { API_FOOTBALL_DIR: klasor };
    const g = D.ayrilisDenetimiYaz({ env, kip: KIP_G });
    expect(g.kip).toBe(KIP_G);
    expect(existsSync(join(klasor, 'rapor', 'ayrilis-denetim-guncel.csv'))).toBe(true);
    expect(existsSync(join(klasor, 'rapor', 'ayrilis-denetim.json'))).toBe(false); // başlangıç denetimi hiç koşulmadıysa güncel kip onu OLUŞTURMAZ
    expect(existsSync(join(klasor, 'rapor', 'ayrilis-mukerrer-guncel.csv'))).toBe(true);
    const durum = Object.fromEntries(g.satirlar.map((x: Modul) => [x.oyunKimlik.split(':')[1], x.guncelKadroDurumu]));
    expect(durum).toEqual({ Bir: 'guncel-kadroya-islenmis', Iki: 'guncel-kadroda-hala-var', Uc: 'bekliyor', Dort: 'kadro-kaydi-yok' });
    expect(g.ozet.guncelKadroSayilari).toEqual({ 'guncel-kadroya-islenmis': 1, 'guncel-kadroda-hala-var': 1, bekliyor: 1, 'kadro-kaydi-yok': 1 });
    expect(g.metin).toContain('Kadro kipi: GÜNCEL');
    const csv = readFileSync(join(klasor, 'rapor', 'ayrilis-denetim-guncel.csv'), 'utf8');
    expect(csv.split('\n')[0]).toContain('guncel_kadro_durumu');
    const json = JSON.parse(readFileSync(join(klasor, 'rapor', 'ayrilis-denetim-guncel.json'), 'utf8'));
    expect(json).toMatchObject({ kip: KIP_G, guncelKadroSayilari: { bekliyor: 1 } });

    const t = D.ayrilisDenetimiYaz({ env });
    expect(t.satirlar).toHaveLength(g.satirlar.length);
    expect(t.satirlar.every((x: Modul) => x.guncelKadroDurumu === undefined)).toBe(true);
    expect(existsSync(join(klasor, 'rapor', 'ayrilis-denetim.json'))).toBe(true);
    expect(readFileSync(join(klasor, 'rapor', 'ayrilis-denetim.csv'), 'utf8').split('\n')[0]).not.toContain('guncel_kadro_durumu');
    expect(JSON.parse(readFileSync(join(klasor, 'rapor', 'ayrilis-denetim.json'), 'utf8')).kip).toBeUndefined();
  });
});

// ---- import özeti -------------------------------------------------------------------------------------------------------------------------------

describe('import --kip: yalnız konsol özeti daralır', () => {
  it('cli.mjs kaynağı: kip yoksa iki özet satırı (eski), kip varsa yalnız seçilen kadro; iki katman her zaman üretilir (iceAktar kip almaz)', () => {
    const kaynak = readFileSync(CLI, 'utf8');
    const blok = kaynak.slice(kaynak.indexOf("case 'import'"), kaynak.indexOf("case 'isim'"));
    expect(blok).toContain('kipVar');
    expect(blok).toContain('`${temmuzOzet} ${guncelOzet}`');
    expect(blok).toContain("iceAktar({ enAz");
    expect(blok).not.toContain('kip,'); // iceAktar'a kip geçirilmez: ikisi birden yazılır
  });
});

// ---- Windows menüsü -----------------------------------------------------------------------------------------------------------------------------

describe('Windows menüsü: kadro seçimi ve yeni girdiler (statik)', () => {
  const ps = readFileSync(join(KOK, 'scripts/apifootball/windows/baslat.ps1'), 'utf8');
  const fonk = (ad: string) => ps.slice(ps.indexOf(`function ${ad}`), ps.indexOf('\nfunction ', ps.indexOf(`function ${ad}`) + 10));

  it('menü 8, 9, 16, 17 ve 19 kadro sorar (B/G) ve kipi --kip olarak geçirir; boş cevap bayrak eklemez (eski davranış)', () => {
    expect(fonk('Kadro-Sec')).toContain("Read-Host -Prompt (\"Kadro (B/G; boş = \"");
    expect(fonk('Kadro-Sec')).toContain('if ($Sessiz) { return \'\' }');
    expect(fonk('Kip-Argumani')).toContain("'--kip', $Kadro");
    for (const f of ['Karsilastir', 'Pilot-Rapor-Calistir', 'Paket-Olustur', 'Ayrilis-Denetim-Calistir', 'Dusuk-Dakika-Calistir']) expect(fonk(f), f).toContain('Kadro-Sec');
    expect(fonk('Karsilastir')).toContain("Kip-Argumani @('karsilastir') $kadro");
    expect(fonk('Pilot-Rapor-Calistir')).toContain("Kip-Argumani @('pilot-rapor') $kadro");
    expect(fonk('Paket-Olustur')).toContain("Kip-Argumani @('import') $kadro");
    expect(fonk('Ayrilis-Denetim-Calistir')).toContain("Kip-Argumani @('ayrilis-denetim') $kadro");
    expect(fonk('Dusuk-Dakika-Calistir')).toContain("Kip-Argumani @('dusuk-dakika') $kadro");
    expect(fonk('Kulup-Ayari-Calistir')).toContain('Kip-Normallestir $Kip'); // menü 14 de -Kip'i kabul eder
  });

  it('menü 9: hoca kipi seçilebilir (API_FOOTBALL_HOCA_KIPI=guncel, yalnız bu çalıştırma için geri alınır) ve yeni yerel çıktı dosyaları listelenir', () => {
    const p = fonk('Paket-Olustur');
    expect(p).toContain("$env:API_FOOTBALL_HOCA_KIPI = 'guncel'");
    expect(p).toContain('finally');
    expect(p).toContain('Remove-Item -Path Env:\\API_FOOTBALL_HOCA_KIPI');
    for (const d of ['gercek-isimler.json', 'isim-raporu.csv', 'gercek-isimler-lig-kimligi.json', 'gercek-isimler-oyuncu-huni.csv', 'ayrilis-mukerrer.csv', 'mukerrer-denetim.csv', 'kalibrasyon-katmani-guncel.json']) expect(p, d).toContain(d);
    for (const kod of ['o-tarihte-gorevde-degil', 'hoca-kariyerinde-takim-yok']) expect(p, kod).toContain(kod);
    expect(p).toContain('tercih.json'); // V8.2: seçim kalıcıdır; boş Enter = kayıtlı tercih
    expect(ps).toContain('[string]$HocaKipi');
    expect(ps).toContain('[string]$Kip');
  });

  it('menü 18 = ca-pa-dagilim, menü 19 = pilot-rapor; -Komut olarak da çalışır', () => {
    expect(ps).toMatch(/Yaz '\s+18 {2}CA\/PA dağılım denetimi/);
    expect(ps).toMatch(/Yaz '\s+19 {2}Pilot raporunu yeniden üret/);
    expect(ps).toContain("'18' { [void](Ca-Pa-Dagilim-Calistir) }");
    expect(ps).toContain("'19' { [void](Pilot-Rapor-Calistir) }");
    expect(ps).toContain("'ca-pa-dagilim' { exit (Ca-Pa-Dagilim-Calistir) }");
    expect(ps).toContain("'pilot-rapor' { exit (Pilot-Rapor-Calistir) }");
    expect(fonk('Ca-Pa-Dagilim-Calistir')).toContain("Node-Calistir @('ca-pa-dagilim') $false"); // sorgusuz: anahtar istemez
  });

  it('hoca atlanma nedenleri okunur açıklamayla yazılır (kod yanında kalır)', async () => {
    const P = await yukle('isim-paketi');
    const m = P.isimOzetMetni({
      oyuncu: { yazilan: 1, toplam: 1, kurgusal: 0, eslesmeyen: 0, eslesipYazilmayan: 0, nedenler: {} }, kulup: { yazilan: 1, nedenler: {} }, stadyum: { yazilan: 0 }, kod: { yazilan: 0 },
      hoca: { yazilan: 4, nedenler: { 'o-tarihte-gorevde-degil': 3, 'hoca-kariyerinde-takim-yok': 2 }, ayrinti: { 'sonra-basladi': 3 } },
      lig: { yazilan: 0, nedenler: {} }, kitaKupa: { yazilan: 0, nedenler: {} }, ulusalKupa: { yazilan: 0, eksik: 0, beklenen: 0 },
    });
    const satir = m.split('\n').find((x: string) => x.includes('Hoca:'))!;
    expect(satir).toContain('Hoca: 4 yazıldı');
    expect(satir).toContain('o-tarihte-gorevde-degil (seçilen tarihte görevde olan hoca yok): 3');
    expect(satir).toContain('hoca-kariyerinde-takim-yok (hocaların kariyerinde bu takım hiç geçmiyor');
    expect(satir).toContain('sonra-basladi (görev seçilen tarihten sonra başlamış): 3');
  });
});
