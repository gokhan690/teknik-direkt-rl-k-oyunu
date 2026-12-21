/**
 * V8.3 BETA kanıtlı OTOMATİK kulüp düzeltmesi (`kulupOtoDuzelt`, `kulup-duzelt --otomatik`; SENTETİK; SORGU YOK): yalnız sıkı koşulların hepsi sağlanırsa uygular,
 * kullanıcı kararını ezmez, kalanı raporlar, idempotenttir ve sonraki kimlik değerlendirmesi kaydı geri çevirmez. Bütün adlar uydurmadır.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, yukle } from './araclar';
import { denetimDunyasiKur, denetimModulu } from './kulupDenetimOrtam';
import { isimDunyasiKur } from './taniIsimOrtam';

/* eslint-disable @typescript-eslint/no-explicit-any */
const ZAMAN = new Date(2026, 0, 2, 3, 4, 5).getTime();
const EK = '20260102-030405';

interface KurSecenek { elle?: Record<string, unknown>; csv?: string; degistir?: (d: any, tablo: Record<string, any>) => void }

async function kur(o: KurSecenek = {}) {
  const M = await denetimModulu();
  const d = await denetimDunyasiKur();
  o.degistir?.(d, d.tablo.kulupler);
  const klasor = gecici();
  const yerelKok = gecici();
  const yerel = join(yerelKok, 'veri-yerel', 'kalibrasyon');
  writeFileSync(join(klasor, 'kimlik-tablosu.json'), JSON.stringify(d.tablo));
  if (o.elle) writeFileSync(join(klasor, 'kulupler-elle.json'), `${JSON.stringify(o.elle, null, 2)}\n`);
  if (o.csv !== undefined) writeFileSync(join(klasor, 'eslesmeyen-kulupler.csv'), o.csv);
  const t = (id: number, ad: string, ulke: string, ulusal = false) => [id, { id, ad, ulke, ulusal, uyelik: [{ lig: 1001, sezon: 2025, ulke }] }] as const;
  const korpus = { takimlar: new Map([t(301, 'Api 301', 'Turkey'), t(602, 'Api 602', 'Turkey'), t(101, 'Api 101', 'Turkey'), t(601, 'Api 601', 'Spain'), t(999, 'Milli Takim', 'Turkey', true)]), kadrolar: new Map() };
  const tablo = JSON.parse(readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8'));
  const takimBilgi = M.takimBilgiKur(d.api, korpus);
  const denetim = M.kulupDenetimi({ kulupler: d.kulupler, tablo, api: d.api, eslesme: d.eslesme, takimBilgi });
  const girdi = { klasor, tablo, kulupler: d.kulupler, api: d.api, korpus, takimBilgi, denetim };
  const env = { API_FOOTBALL_DIR: klasor, API_FOOTBALL_YEREL: yerel } as unknown as NodeJS.ProcessEnv;
  const oku = (ad: string) => readFileSync(join(klasor, ad), 'utf8');
  const kayit = (ad: string) => JSON.parse(oku('kimlik-tablosu.json')).kulupler[d.anahtar(ad)];
  const calistir = (extra: Record<string, unknown> = {}) => {
    const log: string[] = [];
    const r = M.kulupOtoDuzelt({ env, girdi, simdi: () => ZAMAN, log: (x: string) => log.push(x), ...extra });
    return { r, log: log.join('\n') };
  };
  return { M, d, klasor, yerelKok, env, girdi, oku, kayit, calistir, once: oku('kimlik-tablosu.json') };
}
type Kur = Awaited<ReturnType<typeof kur>>;
const yedekler = (klasor: string) => readdirSync(klasor).filter((f) => f.includes('onceki')).sort();
const nedenler = (r: any, ad: string, k: Kur) => r.atlananlar.find((a: any) => a.anahtar === k.d.anahtar(ad))?.nedenler;

describe('kulup-oto-duzelt: koşulları sağlayanı uygular', () => {
  it('Bravo ve Echo uygulanır: kilitli, oto-denetim, önceki korunur; TEK yedek; kulupler-elle.json oluşmaz; diğer kayıtlar bayt bayt aynı', async () => {
    const k = await kur();
    const { r, log } = k.calistir();
    expect(r).toMatchObject({ durum: 'tamam', uygulanan: 2 });
    expect(yedekler(k.klasor)).toEqual([`kimlik-tablosu.onceki-${EK}.json`]);
    expect(k.oku(`kimlik-tablosu.onceki-${EK}.json`)).toBe(k.once); // yedek bayt bayt eski tablo
    expect(existsSync(join(k.klasor, 'kulupler-elle.json'))).toBe(false); // kullanıcı kararı dosyasına YAZILMAZ
    expect(k.kayit('Klub Bravo')).toMatchObject({ apiTakimId: 301, durum: 'dogrulandi', kaynak: 'oto-denetim', neden: 'oto-denetim', kilitli: true, onceki: { apiTakimId: 202, apiAd: 'Api 202' }, kanit: { otoDenetim: true, denetim: { alternatifOy: 14, dogumTamOyuncu: 14 } } });
    expect(k.kayit('Klub Echo')).toMatchObject({ apiTakimId: 602, kaynak: 'oto-denetim', kilitli: true, onceki: { apiTakimId: 603 } });
    const eski = JSON.parse(k.once).kulupler;
    const yeni = JSON.parse(k.oku('kimlik-tablosu.json')).kulupler;
    for (const a of Object.keys(eski)) if (![k.d.anahtar('Klub Bravo'), k.d.anahtar('Klub Echo')].includes(a)) expect(JSON.stringify(yeni[a])).toBe(JSON.stringify(eski[a]));
    expect(log).toContain('UYGULANAN 2');
    expect(log).toContain('menü 7');
  });

  it('rapor: veri-yerel/raporlar/kulup-oto-duzeltme.json + .md (uygulananlar ve atlananlar nedenleriyle)', async () => {
    const k = await kur();
    const { r } = k.calistir();
    const raporKlasor = join(k.yerelKok, 'veri-yerel', 'raporlar');
    expect(r.rapor).toEqual({ json: join(raporKlasor, 'kulup-oto-duzeltme.json'), md: join(raporKlasor, 'kulup-oto-duzeltme.md') });
    const j = JSON.parse(readFileSync(r.rapor.json, 'utf8'));
    expect(j).toMatchObject({ tur: 'kulup-oto-duzeltme', sorgusuz: true, esik: { altOy: 8, altOran: 0.5, kat: 3 }, ozet: { uygulanan: 2, atlanan: 3 }, yedek: `kimlik-tablosu.onceki-${EK}.json` });
    expect(j.uygulananlar.map((u: any) => [u.kurgusalAd, u.onceki.apiTakimId, u.yeni.apiTakimId])).toEqual([['Klub Bravo', 202, 301], ['Klub Echo', 603, 602]]);
    const md = readFileSync(r.rapor.md, 'utf8');
    expect(md).toContain('Uygulananlar');
    expect(md).toContain('Klub Bravo');
    expect(md).toContain('birden-fazla-alternatif');
    expect(md).toContain('menü 7');
  });

  it('koşulu sağlamayanlar YALNIZ raporlanır: Delta (iki güçlü aday), Hotel (ülke bilinmiyor), Foxtrot (düşük eşleşme; kadro başka takımı göstermiyor)', async () => {
    const k = await kur();
    const { r } = k.calistir();
    expect(nedenler(r, 'Klub Delta', k)).toEqual(['birden-fazla-alternatif']);
    expect(nedenler(r, 'Klub Hotel', k)).toEqual(['alternatif-ulke-bilinmiyor']);
    expect(nedenler(r, 'Klub Foxtrot', k)).toEqual(['sinif-dusuk-eslesme']);
    for (const ad of ['Klub Delta', 'Klub Hotel', 'Klub Foxtrot']) expect(JSON.stringify(k.kayit(ad))).toBe(JSON.stringify(JSON.parse(k.once).kulupler[k.d.anahtar(ad)])); // dokunulmadı
    expect(r.atlanan).toBe(3);
  });

  it('idempotent: ikinci çalıştırma hiçbir şey uygulamaz, yeni yedek ya da tablo değişikliği yok (kayıt artık kilitli)', async () => {
    const k = await kur();
    k.calistir();
    const sonra = k.oku('kimlik-tablosu.json');
    const yedekSayisi = yedekler(k.klasor).length;
    // denetimi diskteki YENİ tablodan yeniden kur (ikinci çalıştırma gerçek yaşamda yeniden yükler)
    const tablo2 = JSON.parse(sonra);
    const denetim2 = k.M.kulupDenetimi({ kulupler: k.d.kulupler, tablo: tablo2, api: k.d.api, eslesme: k.d.eslesme, takimBilgi: k.girdi.takimBilgi });
    const { r } = k.calistir({ girdi: { ...k.girdi, tablo: tablo2, denetim: denetim2 } });
    expect(r.uygulanan).toBe(0);
    expect(k.oku('kimlik-tablosu.json')).toBe(sonra);
    expect(yedekler(k.klasor)).toHaveLength(yedekSayisi);
    // eski (uygulanmamış) denetimle bile: kayıt kilitli olduğundan yeniden uygulanmaz
    const { r: r3 } = k.calistir({ girdi: { ...k.girdi, tablo: tablo2 } });
    expect(r3.uygulanan).toBe(0);
    expect(nedenler(r3, 'Klub Bravo', k)).toEqual(expect.arrayContaining(['kayit-kilitli']));
  });

  it('sonraki kimlik değerlendirmesi (degerlendir) ve elle atamalar oto kaydı GERİ ÇEVİRMEZ (menü 2/7, GUNCELLE aynı çekirdeği kullanır)', async () => {
    const k = await kur();
    k.calistir();
    const K = await yukle('kimlik');
    const tablo = JSON.parse(k.oku('kimlik-tablosu.json'));
    const kulup = k.d.kulupler.find((x: any) => x.anahtar === k.d.anahtar('Klub Bravo'));
    for (let tur = 0; tur < 2; tur++) K.degerlendir({ tablo, kulupler: [kulup], korpus: { takimlar: k.girdi.korpus.takimlar }, elle: K.elleAtamalar(k.klasor), yok: K.elleYok(k.klasor) });
    expect(tablo.kulupler[k.d.anahtar('Klub Bravo')]).toMatchObject({ apiTakimId: 301, durum: 'dogrulandi', kaynak: 'oto-denetim', neden: 'oto-denetim', kilitli: true, onceki: { apiTakimId: 202 } });
    // paketten çıkıp geri gelme (tabloHizala) kaydı silmez
    expect(K.tabloHizala(tablo, k.d.kulupler)).toBe(0);
  });
});

describe('kulup-oto-duzelt: kullanıcı kararı asla ezilmez', () => {
  it('kayıt elle + kilitli (kullanıcı onaylı) → uygulanmaz', async () => {
    const k = await kur({ degistir: (d, t) => { Object.assign(t[d.anahtar('Klub Bravo')], { kaynak: 'elle', kilitli: true }); } });
    const { r } = k.calistir();
    expect(nedenler(r, 'Klub Bravo', k)).toEqual(['kayit-elle', 'kayit-kilitli', 'kayit-kullanici-onayli']);
    expect(k.kayit('Klub Bravo')).toMatchObject({ apiTakimId: 202, kaynak: 'elle' });
    expect(r.uygulanan).toBe(1); // yalnız Echo
  });
  it('yalnız kilitli (kaynak oto) → uygulanmaz', async () => {
    const k = await kur({ degistir: (d, t) => { t[d.anahtar('Klub Bravo')].kilitli = true; } });
    const { r } = k.calistir();
    expect(nedenler(r, 'Klub Bravo', k)).toEqual(['kayit-kilitli']);
  });
  it('kulupler-elle.json ya da eslesmeyen-kulupler.csv bu kulübe atama içeriyorsa uygulanmaz', async () => {
    const k0 = await denetimDunyasiKur();
    const a = await kur({ elle: { [k0.anahtar('Klub Bravo')]: 202 } });
    expect(nedenler(a.calistir().r, 'Klub Bravo', a)).toEqual(['elle-dosyasinda-atama-var']);
    const b = await kur({ csv: `anahtar;elle_takim_id\r\n${k0.anahtar('Klub Bravo')};202\r\n` });
    expect(nedenler(b.calistir().r, 'Klub Bravo', b)).toEqual(['elle-dosyasinda-atama-var']);
  });
});

describe('kulup-oto-duzelt: eşikler (hepsi gerekli; gevşetme yok)', () => {
  /** Bravo'nun oyuncuları (API karşılıkları `last` ile bulunur). */
  const bravoApi = (d: any) => {
    const soyadlar = new Set(d.kulupler.find((x: any) => x.anahtar === d.anahtar('Klub Bravo')).oyuncular.map((g: any) => g.last));
    return d.api.oyuncular.filter((a: any) => soyadlar.has(a.last));
  };

  it('bağlı takımın oyu yüksekse (alternatif < 3 × bağlı oy) uygulanmaz ama şüpheli kalır', async () => {
    const k = await kur({ degistir: (d) => { bravoApi(d).slice(0, 5).forEach((a: any) => { a.takimlar = [301, 202]; }); } }); // bağlı oy 5 → 14 < 15
    const bravo = k.girdi.denetim.satirlar.find((s: any) => s.anahtar === k.d.anahtar('Klub Bravo'));
    expect(bravo).toMatchObject({ sinif: 'supheli', bagliOy: 5, alternatifOy: 14 });
    const { r } = k.calistir();
    expect(nedenler(r, 'Klub Bravo', k)).toEqual(['alternatif-kat-yetersiz']);
    expect(k.kayit('Klub Bravo').apiTakimId).toBe(202);
  });

  it('alternatif oy doğum-tam oyuncuların yarısından azsa (oran) uygulanmaz', async () => {
    const k = await kur({
      degistir: (d) => {
        const api = bravoApi(d);
        api.slice(9).forEach((a: any) => { a.takimlar = []; }); // alternatif oy 9
        const kulup = d.kulupler.find((x: any) => x.anahtar === d.anahtar('Klub Bravo'));
        for (let i = 0; i < 5; i++) kulup.oyuncular.push({ key: `ek-${i}`, first: 'Ad', last: `Yoksoy${i}`, line: 'M', nat: 'TUR', born: 1960 + i, bd: '01-01', no: null }); // doğum-tam 19 → 9/19 < 0,5
      },
    });
    const bravo = k.girdi.denetim.satirlar.find((s: any) => s.anahtar === k.d.anahtar('Klub Bravo'));
    expect(bravo).toMatchObject({ sinif: 'supheli', alternatifOy: 9, dogumTamOyuncu: 19 });
    const { r } = k.calistir();
    expect(nedenler(r, 'Klub Bravo', k)).toEqual(['alternatif-oran-dusuk']);
  });

  it('alternatif takım başka bir kulübe zaten bağlıysa uygulanmaz', async () => {
    const k = await kur({ degistir: (d, t) => { t[d.anahtar('Klub Alfa')].apiTakimId = 301; } });
    const { r } = k.calistir();
    expect(nedenler(r, 'Klub Bravo', k)).toEqual(['alternatif-baska-kulupte']);
  });

  it('aynı çalıştırmada iki kulüp aynı takıma düşerse yalnız ilki (daha çok kanıtlı) uygulanır', async () => {
    const k = await kur({
      degistir: (d) => {
        const echoSoyad = new Set(d.kulupler.find((x: any) => x.anahtar === d.anahtar('Klub Echo')).oyuncular.slice(8).map((g: any) => g.last));
        d.api.oyuncular.filter((a: any) => echoSoyad.has(a.last)).forEach((a: any) => { a.takimlar = [301]; }); // Echo'nun 8 oyuncusu da 301'de görünür
      },
    });
    const { r } = k.calistir();
    expect(r.uygulananlar.map((u: any) => u.kurgusalAd)).toEqual(['Klub Bravo']);
    expect(nedenler(r, 'Klub Echo', k)).toEqual(['alternatif-bu-calistirmada-baska-kulube-verildi']);
  });

  it('milli takım alternatif olamaz (denetim de elemiş: alternatif yok)', async () => {
    const k = await kur({ degistir: (d) => { bravoApi(d).forEach((a: any) => { a.takimlar = [999, 202]; }); } });
    const { r } = k.calistir();
    expect(r.uygulananlar.map((u: any) => u.kurgusalAd)).not.toContain('Klub Bravo');
  });
});

describe('kulup-oto-duzelt: girdi yok', () => {
  it('kimlik tablosu / paket yoksa çökmez: durum girdi-yok, hiçbir dosya yazılmaz', async () => {
    const klasor = gecici();
    const M = await denetimModulu();
    const log: string[] = [];
    const r = M.kulupOtoDuzelt({ env: { API_FOOTBALL_DIR: klasor } as any, log: (x: string) => log.push(x) });
    expect(r).toMatchObject({ durum: 'girdi-yok', uygulanan: 0 });
    expect(log.join('\n')).toContain('atlandı');
    expect(readdirSync(klasor)).toEqual([]);
  });
});

describe('kulup-duzelt --otomatik: komut satırı (SORGUSUZ, etkileşimsiz, çıkış kodu 0)', () => {
  const cli = new URL('../../scripts/apifootball/cli.mjs', import.meta.url).pathname;

  it('hiçbir şey uygulanmasa da çıkış kodu 0; özet satırı basılır; elle dosyası ve tablo değişmez; rapor yazılır', async () => {
    const klasor = gecici(); const yerel = join(gecici(), 'veri-yerel', 'kalibrasyon');
    const d = await isimDunyasiKur(klasor, yerel);
    const tablo0 = readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8');
    const cikti = execFileSync('node', [cli, 'kulup-duzelt', '--otomatik'], { env: { ...process.env, ...d.env, API_FOOTBALL_YEREL: yerel, API_FOOTBALL_KEY: '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    expect(cikti).toMatch(/KULUP-OTO-DUZELTME uygulanan=0 raporlanan=\d+ durum=tamam/);
    expect(readFileSync(join(klasor, 'kimlik-tablosu.json'), 'utf8')).toBe(tablo0);
    expect(existsSync(join(yerel, '..', 'raporlar', 'kulup-oto-duzeltme.md'))).toBe(true);
  });

  it('veri klasörü boşsa da çıkış kodu 0 ("girdi-yok")', async () => {
    const klasor = gecici();
    const cikti = execFileSync('node', [cli, 'kulup-duzelt', '--otomatik'], { env: { ...process.env, API_FOOTBALL_DIR: klasor, API_FOOTBALL_KEY: '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    expect(cikti).toContain('KULUP-OTO-DUZELTME uygulanan=0');
    expect(cikti).toContain('durum=girdi-yok');
  });

  it('menü 23 yazılı onaylı yol aynen durur: argümansız (etkileşimsiz) şüphelileri yazmaz', async () => {
    const klasor = gecici();
    const d = await isimDunyasiKur(klasor, gecici());
    const cikti = execFileSync('node', [cli, 'kulup-duzelt'], { env: { ...process.env, ...d.env, API_FOOTBALL_KEY: '' }, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    expect(cikti).toContain('şüpheli kulüp yok');
    expect(cikti).not.toContain('KULUP-OTO-DUZELTME');
  });
});
