/**
 * Kulüp kimlik: aynı sorgunun tekrar planlanması (Aşama 2 tekrarı), ortak sözcüklerle yanlış öneri, toplu inceleme ve içe aktarma.
 * SENTETİK adlar, sahte yerel `fetchImpl`; gerçek API'ye sorgu yok.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { gecici, TEST_ANAHTAR, yukle } from './araclar';
import { kimlikDunyaKur } from './kimlikDunya';
import { atomikYazTest } from './yardimci';

/* eslint-disable @typescript-eslint/no-explicit-any */
const kim = () => yukle('kimlik');

/** Plan sınırı hatası dönen sarmalayıcı: `teams?league&season` sorguları "erisilemez" olur (ham dosya yazılmaz). */
function planHatali(fetchImpl: (u: URL | string) => Promise<any>, ac: { acik: boolean; say: string[] }) {
  return async (url: URL | string) => {
    const u = new URL(String(url));
    if (ac.acik && u.pathname.endsWith('/teams') && u.searchParams.has('league')) {
      ac.say.push(`${u.pathname}?${u.searchParams.toString()}`);
      const govde = { get: 'teams', parameters: {}, errors: { plan: 'Free plans do not have access to this season, try from 2022 to 2024.' }, results: 0, paging: { current: 1, total: 1 }, response: [] };
      return { status: 200, headers: { get: (k: string) => ({ 'x-ratelimit-requests-limit': '7500', 'x-ratelimit-requests-remaining': '7000', 'x-ratelimit-limit': '300', 'x-ratelimit-remaining': '299' } as any)[k.toLowerCase()] ?? null }, json: async () => govde };
    }
    return fetchImpl(url);
  };
}

async function dunya() {
  const d = kimlikDunyaKur();
  const klasor = gecici();
  atomikYazTest(join(klasor, 'oyun-paketi.json'), d.dok);
  const env = { API_FOOTBALL_KEY: TEST_ANAHTAR, API_FOOTBALL_BASE: 'http://ornek.invalid/', API_FOOTBALL_DIR: klasor };
  let saat = Date.UTC(2026, 11, 18, 10);
  const uyku = async (ms: number) => { saat += ms; };
  const ac = { acik: false, say: [] as string[] };
  const ortak = { env, fetchImpl: planHatali(d.fetchImpl as any, ac), uyku, simdi: () => saat };
  return { d, klasor, env, ortak, ac };
}

describe('Aşama 2 tekrarı: cevaplanmış (erişilemez dahil) sorgu bir daha planlanmaz ve gönderilmez', () => {
  it('kök neden: erişilemez yanıtın ham dosyası yoktur; planlayıcı yalnız ham dosyaya bakardı. Şimdi kuyruk durumu da "soruldu" sayılır', async () => {
    const m = await kim();
    const { Depo } = await yukle('depo');
    const kl = gecici();
    const depo = new Depo(kl);
    expect(m.sorulduMu(depo, 'teams', { league: 9, season: 2025 })).toBeNull();
    depo.durumYaz('teams?league=9&season=2025', { s: 'erisilemez', neden: 'plan' });
    expect(depo.hamVar('teams', { league: 9, season: 2025 })).toBe(false); // eski planlayıcının baktığı yer: boş
    expect(m.sorulduMu(depo, 'teams', { league: 9, season: 2025 })).toBe('erisilemez');
    depo.durumYaz('teams?country=Turkey', { s: 'bekleyen', neden: 'beklenmedik-hata' });
    expect(m.sorulduMu(depo, 'teams', { country: 'Turkey' })).toBe('bekleyen');
    depo.hamYaz('teams', { league: 10, season: 2025 }, { response: [] });
    expect(m.sorulduMu(depo, 'teams', { league: 10, season: 2025 })).toBe('ham'); // boş yanıt da yanıttır
  });

  it('plan sınırı hatası dönen dünyada hiçbir sorgu iki kez gönderilmez; ikinci çalıştırmada 0 yeni sorgu', async () => {
    const t = await dunya();
    const { dogrula } = await yukle('dogrula');
    await dogrula({ ...t.ortak, kapsam: 'tum', log: () => {} });
    const m = await kim();
    t.ac.acik = true; // dogrula'dan sonra takım listesi sorguları plan sınırına takılır
    const n0 = t.d.istekler.length;
    const log: string[] = [];
    const r1 = await m.kimlikCozumle({ ...t.ortak, evet: true, soru: async () => '0', log: (x: string) => log.push(x) });
    const yeni = t.d.istekler.slice(n0).concat(t.ac.say.map((x) => x.replace(/^\//, '')));
    expect(t.ac.say.length).toBeGreaterThan(0); // senaryo gerçekten aşama 2 sorgularını üretti
    expect(new Set(t.ac.say).size).toBe(t.ac.say.length); // plan-hatalı sorguların HİÇBİRİ ikinci kez gönderilmedi
    expect(new Set(t.d.istekler.slice(n0)).size).toBe(t.d.istekler.length - n0);
    expect(yeni.length).toBeGreaterThan(0);
    expect(log.join('\n')).toMatch(/bir daha sorulmaz/);
    expect(log.join('\n')).toMatch(/yeni bilgi çıkmadı|YENİ sorgu kalmadı/);
    // Kuyrukta bu sorgular "erisilemez" olarak durur (kullanıcının diskindeki durumla aynı biçim) ve ham dosyaları yoktur.
    const kuyruk = JSON.parse(readFileSync(join(t.klasor, 'kuyruk.json'), 'utf8'));
    expect(Object.values<any>(kuyruk.istekler).filter((v) => v.s === 'erisilemez').length).toBeGreaterThan(0);

    // İKİNCİ çalıştırma (kullanıcının "Aşama 2'yi yine gösterdi" durumu): plan 0 sorgu, hiçbir istek gitmez.
    const n1 = t.d.istekler.length;
    const say1 = t.ac.say.length;
    const log2: string[] = [];
    const r2 = await m.kimlikCozumle({ ...t.ortak, evet: true, soru: async () => '0', log: (x: string) => log2.push(x) });
    expect(r2.harcanan).toBe(0);
    expect(t.d.istekler.length).toBe(n1);
    expect(t.ac.say.length).toBe(say1);
    expect(log2.join('\n')).not.toMatch(/Aşama 2:/);
    expect(r1.sayim.dogrulandi).toBe(r2.sayim.dogrulandi);
    // sorgusuz plan metni de "yeni sorgu 0" der
    const metin = m.kimlikPlaniMetni({ env: t.env });
    expect(metin).toMatch(/YENİ sorgu: 0|Ek sorgu gerekmiyor|Sıradaki aşama/);
    expect(metin).not.toMatch(/Aşama 2: Başka lig ve sezon takım listeleri/);
  });

  it('mevcut diskteki yanıtlar tanınır: ham dosyası olan ve kuyrukta erisilemez olan sorgular planda ASLA çıkmaz (yeniden indirme yok)', async () => {
    const t = await dunya();
    const { dogrula } = await yukle('dogrula');
    await dogrula({ ...t.ortak, kapsam: 'tum', log: () => {} });
    const m = await kim();
    const { Depo } = await yukle('depo');
    const paket = JSON.parse(readFileSync(join(t.klasor, 'oyun-paketi.json'), 'utf8'));
    const depo = new Depo(t.klasor);
    const tum = m.paketKulupleri(paket, null);
    const tablo = m.gocEt(t.klasor, tum);
    m.tabloHizala(tablo, tum);
    const korpus = m.korpusKur(depo, depo.ligler());
    m.degerlendir({ tablo, kulupler: tum, korpus, elle: new Map() });
    // Planlanan her sorguyu "soruldu" işaretle: sonra plan boş çıkmalı (sonsuz döngü yok)
    for (let tur = 0; tur < 40; tur++) {
      const as = m.sonrakiAsama({ depo, tablo, kulupler: tum, korpus });
      if (!as) break;
      for (const i of as.istekler) {
        const an = `${i.endpoint}?${Object.keys(i.params).sort().map((k) => `${k}=${i.params[k]}`).join('&')}`;
        depo.durumYaz(an, { s: 'erisilemez', neden: 'plan' });
      }
      expect(tur).toBeLessThan(39);
    }
    expect(m.sonrakiAsama({ depo, tablo, kulupler: tum, korpus })).toBeNull();
  });
});

describe('ortak sözcükler adı ayırt etmez: yalnız ayırt edici gövde sayılır', () => {
  const ad = async () => (await yukle('kulup-ad')) as any;
  it('yapışık "-spor" eki ve ortak sözcükler atılır; benzetilmiş ek de tanınır; hepsi ortaksa jetonlar boş kalmaz', async () => {
    const m = await ad();
    expect(m.ayirtedici('Zovedspor')).toEqual(['zoved']);
    expect(m.ayirtedici('Tuleyspor')).toEqual(['tuley']);
    expect(m.ayirtedici('Zovedsper')).toEqual(['zoved']); // benzetme eki bozmuş olabilir
    expect(m.ayirtedici('Kaso United')).toEqual(['kaso']);
    expect(m.ayirtedici('Kaso City FC')).toEqual(['kaso']);
    expect(m.ayirtedici('Sporting Club')).toEqual(['sporting', 'club']);
    expect(m.ayirtedici('Kasto Belediyespor')).toEqual(['kasto']);
    expect(m.ayirtedici('Dospor')).toEqual(['dospor']); // gövde < 3 harf kalacaksa dokunulmaz
  });

  it('liste yalnız ortak isimlerden oluşur: bilinen kulüp/şehir/kişi adı yok', async () => {
    const { GENEL_SOZCUK } = await ad();
    const yasak = ['fenerbahce', 'galatasaray', 'besiktas', 'arsenal', 'chelsea', 'barcelona', 'madrid', 'milan', 'juventus', 'bayern', 'liverpool', 'everton', 'istanbul', 'ankara', 'london', 'paris'];
    for (const y of yasak) expect(GENEL_SOZCUK.has(y), y).toBe(false);
    for (const s of GENEL_SOZCUK) expect(s).toMatch(/^[a-z]{2,10}$/);
  });

  it('adı yalnız "-spor" ekini paylaşan alakasız takımlar aday olarak ÖNERİLMEZ ("aday yok"); gerçek benzer ad hâlâ bulunur', async () => {
    const m = await kim();
    const takim = (id: number, ad: string, sehir: string | null) => ({ id, ad, kod: null, ulke: 'Turkey', sehir, kurulus: null, ulusal: false, uyelik: [] });
    const liste = [takim(1, 'Kirenspor', 'Sehira'), takim(2, 'Tuleyspor', 'Sehirb'), takim(3, 'Mapozspor', 'Sehirc'), takim(4, 'Zovedspor', 'Sehird')];
    const ulkeIndeks = new Map([['turkey', liste]]);
    const korpus = { takimlar: new Map(liste.map((t) => [t.id, t])), kadrolar: new Map(), ulkeIndeks, ulkeListesi: new Set(), ligListesi: new Set(), ligUlke: new Map(), kademeOf: new Map() };
    const k = (ad: string) => ({ anahtar: `TUR|1|${ad}`, kod: 'TUR', ulkeAdi: 'Turkey', kademe: 1, ad, sehir: 'Baska', kurulus: null, rep: 1, oyuncular: [], kimlik: ad });
    const a = m.adayTopla(k('Zovedspor'), { ...korpus, takimlar: new Map(liste.filter((t) => t.id !== 4).map((t) => [t.id, t])), ulkeIndeks: new Map([['turkey', liste.filter((t) => t.id !== 4)]]) });
    expect(a.map((x: any) => x.ad)).toEqual([]); // üç alakasız "-spor": hiçbiri önerilmez
    const r = m.kulupKarar(k('Zovedspor'), { ...korpus, ulkeIndeks: new Map([['turkey', liste.filter((t) => t.id !== 4)]]) });
    expect(r.durum).toBe('bulunamadi');
    expect(r.neden).toBe('aday-yok');
    expect(r.adaylar).toEqual([]);
    // gerçek (1-2 harf farklı) ad listede varsa hâlâ aday olur
    const b = m.adayTopla(k('Zovedspor'), korpus);
    expect(b.map((x: any) => x.id)).toEqual([4]);
    // ortak sözcüklerle benzeşen ama gövdesi farklı: "Kaso United" ↔ "Zuvo United"
    const t2 = [takim(7, 'Zuvo United', 'Sehira')];
    const c = m.adayTopla(k('Kaso United'), { ...korpus, takimlar: new Map(t2.map((t) => [t.id, t])), ulkeIndeks: new Map([['turkey', t2]]) });
    expect(c).toEqual([]);
  });

  it('bağımsız kanıt (aynı şehir) varsa zayıf ad bile aday kalır; ama KABUL için yine ad gövdesi güçlü olmalı', async () => {
    const m = await kim();
    const t = { id: 5, ad: 'Zibaspor', kod: null, ulke: 'Turkey', sehir: 'Merkez', kurulus: null, ulusal: false, uyelik: [] };
    const korpus = { takimlar: new Map([[5, t]]), kadrolar: new Map(), ulkeIndeks: new Map([['turkey', [t]]]), ulkeListesi: new Set(), ligListesi: new Set(), ligUlke: new Map(), kademeOf: new Map() };
    const k = { anahtar: 'TUR|1|Zobaspor', kod: 'TUR', ulkeAdi: 'Turkey', kademe: 1, ad: 'Zobaspor', sehir: 'Merkez', kurulus: null, rep: 1, oyuncular: [], kimlik: 'x' };
    expect(m.adayTopla(k, korpus).length).toBe(1);
    const r = m.kulupKarar(k, korpus);
    expect(r.apiTakimId === 5 ? r.onaylar.length > 0 : true).toBe(true);
  });
});

// --- toplu inceleme ve içe aktarma ---

async function incelemeDunyasi() {
  const t = await dunya();
  const { dogrula } = await yukle('dogrula');
  await dogrula({ ...t.ortak, kapsam: 'tum', log: () => {} });
  const m = await kim();
  await m.kimlikCozumle({ ...t.ortak, evet: true, soru: async () => '0', log: () => {} });
  return t;
}

describe('toplu kulüp inceleme (sorgusuz) ve karar içe aktarma', () => {
  it('inceleme dosyası: çözülmemiş her kulüp için aday + kanıt, boş karar sütunu; CSV Excel uyumlu (BOM, ;); HTML var; hiç sorgu atılmaz', async () => {
    const t = await incelemeDunyasi();
    const inc = await yukle('kulup-inceleme');
    const n0 = t.d.istekler.length;
    const r = inc.incelemeYaz({ env: t.env, enCokAday: 3 });
    expect(t.d.istekler.length).toBe(n0);
    expect(r.satirlar.length).toBeGreaterThan(0);
    const csv = readFileSync(r.csv, 'utf8');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    const ilk = csv.split('\r\n')[0]!;
    expect(ilk).toContain(';');
    expect(ilk).toContain('karar');
    const { csvOku } = await yukle('metin');
    const o = csvOku(csv);
    expect(o.ayirac).toBe(';');
    expect(o.satirlar.length).toBe(r.satirlar.length);
    const iK = o.baslik.indexOf('karar');
    for (const s of o.satirlar) expect(s[iK]).toBe(''); // karar sütunu boş
    // adaylı bir satır: kanıtlar listelenmiş
    const adayli = r.satirlar.find((s: any) => s.adaylar.length > 0);
    if (adayli) {
      const a = adayli.adaylar[0];
      expect(a).toHaveProperty('adBenzerlik');
      expect(a).toHaveProperty('sehirPuani');
      expect(a).toHaveProperty('kadro');
      expect(a).toHaveProperty('uyelik');
      expect(a.onaylar).toBeInstanceOf(Array);
    }
    for (const s of r.satirlar) expect(s.nedenMetni.length).toBeGreaterThan(5);
    expect(existsSync(r.html)).toBe(true);
    expect(readFileSync(r.html, 'utf8')).toContain('Kararları CSV olarak indir');
    // çözülmüş (dogrulandi) kulüp satır olmaz
    const tablo = (await kim()).tabloOku(t.klasor);
    const cozulmus = Object.values<any>(tablo.kulupler).filter((k) => k.durum === 'dogrulandi').map((k) => k.anahtar);
    for (const s of r.satirlar) expect(cozulmus).not.toContain(s.anahtar);
  });

  it('içe aktarma: yalnız listelenen aday ya da "yok"; duplicate, ülke çelişkisi ve liste dışı numara reddedilir; onay (E) olmadan dosya YAZILMAZ', async () => {
    const t = await incelemeDunyasi();
    const inc = await yukle('kulup-inceleme');
    const m = await kim();
    const r = inc.incelemeYaz({ env: t.env, enCokAday: 5 });
    const adayliSatirlar = r.satirlar.filter((s: any) => s.adaylar.length > 0);
    expect(adayliSatirlar.length).toBeGreaterThanOrEqual(1);
    const [a1, a2] = adayliSatirlar;
    const adaysiz = r.satirlar.find((s: any) => s.adaylar.length === 0);
    const kararSatir = (anahtar: string, karar: string) => `${anahtar};${karar}`;
    const dosya = join(t.klasor, 'kararlar.csv');
    const yaz = (satirlar: string[]) => writeFileSync(dosya, `\uFEFFanahtar;karar\r\n${satirlar.join('\r\n')}\r\n`);

    // 1) onay verilmezse hiçbir şey yazılmaz
    yaz([kararSatir(a1.anahtar, String(a1.adaylar[0].id))]);
    const log: string[] = [];
    const h = await inc.kararlariIceAktar({ env: t.env, dosya, soru: async () => 'H', log: (x: string) => log.push(x) });
    expect(h.durum).toBe('iptal');
    expect(existsSync(join(t.klasor, 'kulupler-elle.json'))).toBe(false);
    expect(log.join('\n')).toContain('Karar dosyası');
    // etkileşimsiz ve --evet yoksa da yazılmaz
    expect((await inc.kararlariIceAktar({ env: t.env, dosya, log: () => {} })).durum).toBe('etkilesimsiz');
    expect(existsSync(join(t.klasor, 'kulupler-elle.json'))).toBe(false);

    // 2) liste dışı numara reddedilir; bayrakla (ülke çelişmiyorsa) kabul edilir
    const ULKE: Record<string, string> = { TUR: 'Turkey', ENG: 'England', ESP: 'Spain', GER: 'Germany', ITA: 'Italy', FRA: 'France' };
    const baskaUlkeTakim = [...t.d.takimlar.values()].find((x: any) => ULKE[a1.ulke] !== undefined && x.ulke !== ULKE[a1.ulke] && ['Turkey', 'England', 'Spain', 'Germany', 'Italy', 'France'].includes(x.ulke));
    if (baskaUlkeTakim) {
      yaz([kararSatir(a1.anahtar, String((baskaUlkeTakim as any).id))]);
      const dU = inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8'), listedeOlmayanOnayla: true });
      expect(dU.kabul).toEqual([]);
      expect(dU.reddedilen[0].neden).toMatch(/ülkesi|zaten başka/);
    }
    const dis = Math.max(...a1.adaylar.map((a: any) => a.id)) + 777777;
    yaz([kararSatir(a1.anahtar, String(dis))]);
    const d1 = inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8') });
    expect(d1.kabul).toEqual([]);
    expect(d1.reddedilen[0].neden).toMatch(/listelenen adaylardan değil/);
    const d1b = inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8'), listedeOlmayanOnayla: true });
    expect(d1b.kabul.map((x: any) => x.id)).toEqual([dis]);

    // 3) aynı API takımı iki kulübe → ikisi de reddedilir
    if (a2) {
      yaz([kararSatir(a1.anahtar, String(a1.adaylar[0].id)), kararSatir(a2.anahtar, String(a1.adaylar[0].id))]);
      const d2 = inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8'), listedeOlmayanOnayla: true });
      expect(d2.kabul).toEqual([]);
      expect(d2.reddedilen.filter((x: any) => /birden çok kulübe/.test(x.neden)).length).toBe(2);
    }
    // 4) zaten doğrulanmış başka bir kulübün takımı verilemez
    const tablo = m.tabloOku(t.klasor);
    const sahipli = Object.values<any>(tablo.kulupler).find((k) => k.durum === 'dogrulandi' && k.apiTakimId);
    yaz([kararSatir(a1.anahtar, String(sahipli.apiTakimId))]);
    const d3 = inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8'), listedeOlmayanOnayla: true });
    expect(d3.kabul).toEqual([]);
    expect(d3.reddedilen[0].neden).toMatch(/zaten başka bir kulübe ait|ülkesi/);
    // 5) geçersiz karar metni
    yaz([kararSatir(a1.anahtar, 'belki')]);
    expect(inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8') }).reddedilen[0].neden).toMatch(/geçersiz/);
    // 6) bilinmeyen anahtar
    yaz([kararSatir('XXX|9|Yok Klup', '1')]);
    expect(inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8') }).reddedilen[0].neden).toMatch(/paket kulüpleri arasında yok/);

    // 7) geçerli karar + "yok": özet gösterilir, E ile yazılır; tablo sorgusuz yenilenir; yok denen kulüp artık ek sorgu almaz
    const satirlar = [kararSatir(a1.anahtar, String(a1.adaylar[0].id))];
    if (adaysiz) satirlar.push(kararSatir(adaysiz.anahtar, 'yok'));
    yaz(satirlar);
    const n0 = t.d.istekler.length;
    const log2: string[] = [];
    const w = await inc.kararlariIceAktar({ env: t.env, dosya, soru: async () => 'E', log: (x: string) => log2.push(x) });
    expect(w.durum).toBe('yazildi');
    expect(t.d.istekler.length).toBe(n0); // içe aktarma sorgu atmaz
    const elle = JSON.parse(readFileSync(join(t.klasor, 'kulupler-elle.json'), 'utf8'));
    expect(elle[a1.anahtar]).toBe(a1.adaylar[0].id);
    if (adaysiz) expect(elle[adaysiz.anahtar]).toBe('yok');
    const yeni = m.tabloOku(t.klasor).kulupler;
    expect(yeni[a1.anahtar]).toMatchObject({ durum: 'dogrulandi', kaynak: 'elle', apiTakimId: a1.adaylar[0].id });
    if (adaysiz) expect(yeni[adaysiz.anahtar]).toMatchObject({ neden: 'elle-yok', durum: 'bulunamadi' });
    expect(log2.join('\n')).toContain('doğrulandı');
    // yinelenen aktarma: aynı karar tekrar sorun çıkarmaz; farklı numara --degistir ister
    const baska = a1.adaylar[1]?.id;
    if (baska) {
      yaz([kararSatir(a1.anahtar, String(baska))]);
      const d4 = inc.kararlariDogrula({ env: t.env, metin: readFileSync(dosya, 'utf8') });
      expect(d4.kabul).toEqual([]); // zaten doğrulanmış başka takıma
    }
    // yeniden inceleme: çözülenler ve "yok" denenler listede değil
    const r2 = inc.incelemeKur({ env: t.env, enCokAday: 3 });
    expect(r2.satirlar.map((s: any) => s.anahtar)).not.toContain(a1.anahtar);
    if (adaysiz) expect(r2.satirlar.map((s: any) => s.anahtar)).not.toContain(adaysiz.anahtar);
  });

  it('Excel kaydı: BOM + ";" ayırıcılı ve tırnaklı karar dosyası okunur; virgüllü eski CSV de okunur', async () => {
    const { csvOku, csvYaz } = await yukle('metin');
    const m1 = csvOku('\uFEFFanahtar;karar;not\r\n"TUR|1|A;B";123;"x ""y"""\r\n');
    expect(m1.baslik).toEqual(['anahtar', 'karar', 'not']);
    expect(m1.satirlar[0]).toEqual(['TUR|1|A;B', '123', 'x "y"']);
    const m2 = csvOku('sep=;\r\nanahtar;karar\r\nA;1\r\n');
    expect(m2.satirlar).toEqual([['A', '1']]);
    const m3 = csvOku('anahtar,elle_takim_id\nA,5\n');
    expect(m3.ayirac).toBe(',');
    expect(csvYaz([['a', 'b;c']]).startsWith('\uFEFF')).toBe(true);
    expect(csvOku(csvYaz([['x', 'y'], ['1', 'a;b']])).satirlar).toEqual([['1', 'a;b']]);
  });

  it('elle dosyaları BOM ile (PowerShell/Excel) kaydedilse de okunur: kulupler-elle.json ve eslesmeyen-kulupler.csv (";" ayırıcılı)', async () => {
    const m = await kim();
    const kl = gecici();
    writeFileSync(join(kl, 'kulupler-elle.json'), `\uFEFF${JSON.stringify({ 'TUR|1|Kaso Atlat': 5, 'TUR|1|Zeto Birlik': 'yok' })}`);
    expect(m.elleAtamalar(kl).get('TUR|1|Kaso Atlat')).toBe(5);
    expect([...m.elleYok(kl)]).toEqual(['TUR|1|Zeto Birlik']);
    writeFileSync(join(kl, 'eslesmeyen-kulupler.csv'), '\uFEFFanahtar;elle_takim_id\r\nTUR|1|Baska;9\r\n');
    expect(m.elleAtamalar(kl).get('TUR|1|Baska')).toBe(9);
  });

  it('Aşama 4 (isteğe bağlı): hiç adayı olmayan kulüp için ad araması planlanır, maliyet gösterilir; sorulmuş arama tekrarlanmaz', async () => {
    const m = await kim();
    const { Depo } = await yukle('depo');
    const kl = gecici();
    const depo = new Depo(kl);
    const k = { anahtar: 'TUR|1|Zovedspor', kod: 'TUR', ulkeAdi: 'Turkey', kademe: 1, ad: 'Zovedspor', sehir: 'X', kurulus: null, rep: 1, oyuncular: [], kimlik: 'a' };
    const tablo = { kulupler: { [k.anahtar]: { durum: 'bulunamadi', neden: 'aday-yok', adaylar: [] } } };
    const korpus = { takimlar: new Map(), kadrolar: new Map(), ulkeIndeks: new Map(), ulkeListesi: new Set(['turkey']), ligListesi: new Set(), ligUlke: new Map(), kademeOf: new Map() };
    const as = m.sonrakiAsama({ depo, tablo, kulupler: [k], korpus });
    expect(as.no).toBe(4);
    expect(as.istekler).toEqual([{ endpoint: 'teams', params: { search: 'zov' }, tur: 'kimlik-ara' }]);
    depo.hamYaz('teams', { search: 'zov' }, { response: [] });
    expect(m.sonrakiAsama({ depo, tablo, kulupler: [k], korpus })).toBeNull();
    expect(m.aramaSozcugu('Xy FC')).toBeNull(); // çok kısa gövde aranmaz
  });
});
